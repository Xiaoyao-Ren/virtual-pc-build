"""Serve the bundled site on this computer. Run with --lan to open it from a phone on the same Wi-Fi."""
import functools
import http.server
import ipaddress
import pathlib
import socket
import sys
import threading
import webbrowser

# The Windows registry can map .js to text/plain, and browsers refuse module scripts served that way.
TYPES = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.gz': 'application/octet-stream'}


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    # A page load opens dozens of requests. The default queue of 5 resets some of them.
    request_queue_size = 128


def lan_addresses():
    """Private addresses of this computer. A proxy's virtual adapter is not one a phone can reach."""
    found = []
    candidates = []
    try:
        candidates += socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError:
        pass
    for target in ['192.168.0.1', '192.168.1.1', '10.0.0.1', '172.16.0.1']:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
            try:
                probe.connect((target, 9))  # UDP connect sends nothing. It only picks the local adapter.
                candidates.append(probe.getsockname()[0])
            except OSError:
                pass
    private = [ipaddress.ip_network(n) for n in ['192.168.0.0/16', '10.0.0.0/8', '172.16.0.0/12']]
    for address in candidates:
        if address not in found and any(ipaddress.ip_address(address) in n for n in private):
            found.append(address)
    return found


def main():
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    lan = '--lan' in sys.argv
    site = pathlib.Path(__file__).resolve().parent / 'site'
    handler = functools.partial(Handler, directory=str(site))
    server = None
    for port in range(8765, 8785):
        try:
            server = Server(('0.0.0.0' if lan else '127.0.0.1', port), handler)
            break
        except OSError:
            continue
    if server is None:
        sys.exit('8765-8784 端口都被占用，请先关闭其他程序。')
    url = f'http://127.0.0.1:{server.server_port}/'
    print('虚拟装机台已启动：', url)
    if lan:
        addresses = lan_addresses()
        for address in addresses:
            print('手机连同一个 Wi-Fi 后打开：', f'http://{address}:{server.server_port}/')
        if not addresses:
            print('没有找到局域网地址。请在系统的网络设置里查看本机 IP，手机打开 http://本机IP:%d/' % server.server_port)
    print('用完后关闭这个窗口即可。', flush=True)
    threading.Timer(.5, webbrowser.open, [url]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


main()
