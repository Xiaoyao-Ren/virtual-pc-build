"""Type 4 motherboard cable, 18-pin main PSU end."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import empty, export_glb, parse_args, render_preview, reset_scene
from eps_connector import build_plug

out, preview = parse_args()
reset_scene()
build_plug(empty('PART_ROOT'), 'HANDLE_atx24Psu.body', 'CABLE_atx24Psu.out', columns=9,
           branch_outlet='CABLE_atx24Psu.split')
export_glb(out)
render_preview(preview, (.65, -1, -.85))
