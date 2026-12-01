"""Generic 16:9 bench display. The screen's glTF UV origin is its upper left."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import box, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import mesh_object, rect, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
matte = material('Matte graphite enclosure', (.047, .053, .061), roughness=.52)
stand = material('Stand alloy', (.16, .17, .18), .68, .36)
panel = material('LCD surface', (.007, .009, .013), roughness=.72)
slab('Foot', rounded(rect(0, 30, 190, 124), 12), 0, 7, stand, root, 1.4)
box('Upright', (39, 23, 264), (0, 41, 139), 2, stand, root)
box('Rear enclosure', (488, 27, 283), (0, 13.6, 298), 3, matte, root)
box('Display mount', (79, 24, 64), (0, 34, 257), 2, matte, root)
corners = rect(0, 0, 480, 270)
screen = mesh_object('SCREEN_monitor', [(x, 0, z) for x, z in corners], [(0, 1, 2, 3)], panel, root)
screen.location.z = .300
uv = screen.data.uv_layers.new(name='Panel')
for loop in screen.data.loops:
    x, z = corners[loop.vertex_index]
    uv.data[loop.index].uv = (x/480+.5, z/270+.5)
# The permanently connected display end comes out of the rear housing.
box('HDMI port collar', (20, 3, 10), (-106, 28, 202), .6, stand, root)
box('Fixed HDMI head', (16, 19, 7), (-106, 38, 202), 1, matte, root)
empty('CABLE_monitor.hdmi', (-106, 47.5, 202), (-90, 0, 0), root)
export_glb(out, keep={'SCREEN_monitor'})
render_preview(preview, (.40, -1.70, .36))
