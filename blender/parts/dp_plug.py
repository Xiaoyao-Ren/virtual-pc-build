import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import empty, export_glb, material, parse_args, render_preview, reset_scene
from displayport import cable_head

out, preview = parse_args()
reset_scene()
cable_head(empty('PART_ROOT'), material('Black overmould', (.047,.051,.057)),
           material('Nickel shield', (.47,.50,.53), .85,.31))
export_glb(out, keep={'HANDLE_plug.body', 'HANDLE_plug.release'})
render_preview(preview, (.62, -1, -.78))
