"""Pack dist/ into the trial zip. Build first: npm run build && python3 scripts/trial/pack.py"""
import datetime
import pathlib
import zipfile

here = pathlib.Path(__file__).resolve().parent
root = here.parents[1]
out = root / '虚拟装机台-试用版.zip'
today = datetime.date.today().isoformat()
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for name in ['serve.py', '使用说明.txt', 'Windows启动.bat', 'Windows启动-手机可访问.bat']:
        data = (here / name).read_bytes()
        if name.endswith('.txt'):
            data = b'\xef\xbb\xbf' + data.decode().replace('@DATE@', today).replace('\n', '\r\n').encode()
        z.writestr('virtual-pc-share/' + name, data)
    for file in sorted((root / 'dist').rglob('*')):
        if file.is_file() and file.name != '.DS_Store':
            z.write(file, 'virtual-pc-share/site/' + file.relative_to(root / 'dist').as_posix())
print(out, out.stat().st_size)
