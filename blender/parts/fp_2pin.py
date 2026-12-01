"""North front I/O cable, 2pin motherboard end."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import export_glb, parse_args, render_preview, reset_scene
from front_panel import build_plug

out, preview = parse_args()
reset_scene()
root = build_plug('2pin', 'HANDLE_fp2pin.body')
export_glb(out)
for obj in root.children_recursive:
    if obj.get('defaultVisible') is False:
        for mesh in obj.children_recursive:
            mesh.hide_render = True
render_preview(preview, (.65, -1, -.80))
