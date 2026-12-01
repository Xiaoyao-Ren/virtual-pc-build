"""PCIe 6+2 card end. The removable fourth column slides parallel to the six-pin shell."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import empty, export_glb, parse_args, render_preview, reset_scene
from eps_connector import build_plug

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
two = empty('PIVOT_pcieGpu.two', parent=root)
two['raisedMm'] = 10  # estimated teaching stroke: both auxiliary noses clear the socket
build_plug(root, 'HANDLE_pcieGpu.body', 'CABLE_plug.out', movable_two=('HANDLE_pcieGpu.two', two))
export_glb(out)
render_preview(preview, (.65, -1, -.85))
