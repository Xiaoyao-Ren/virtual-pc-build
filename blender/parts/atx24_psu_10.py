"""Type 4 motherboard cable, 10-pin PSU branch."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import empty, export_glb, parse_args, render_preview, reset_scene
from eps_connector import build_plug

out, preview = parse_args()
reset_scene()
build_plug(empty('PART_ROOT'), 'HANDLE_atx10.body', 'CABLE_plug.out', columns=5)
export_glb(out)
render_preview(preview, (.65, -1, -.85))
