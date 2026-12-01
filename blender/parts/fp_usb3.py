"""North front I/O cable, usb3 motherboard end."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import export_glb, parse_args, render_preview, reset_scene
from front_panel import build_plug

out, preview = parse_args()
reset_scene()
root = build_plug('usb3', 'HANDLE_fpUsb3.body')
export_glb(out)
render_preview(preview, (.65, -1, -.80))
