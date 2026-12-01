"""Assembled 4+4 equipment end of the EPS cable, with both latches on the board catch."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import empty, export_glb, parse_args, render_preview, reset_scene
from eps_connector import build_plug

out, preview = parse_args()
reset_scene()
build_plug(empty('PART_ROOT'), 'HANDLE_epsCpu.body', 'CABLE_plug.out', split=True)
export_glb(out)
render_preview(preview, (.65, -1, -.85))
