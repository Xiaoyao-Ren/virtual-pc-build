import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import empty, export_glb, material, parse_args, render_preview, reset_scene
from cooler_hardware import HOLE_X, HOLE_Y, SPACER_HEIGHT
from profiles import circle, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
red = material('Red AM5 nylon', (.55, .019, .014), roughness=.42)
for i, (x, y) in enumerate((x, y) for x in [-HOLE_X, HOLE_X] for y in [-HOLE_Y, HOLE_Y]):
    post = slab('H spacer' if i else 'HANDLE_spacers.body', circle(x, y, 4.45), 0,
                SPACER_HEIGHT, red, body if i else root, .17, holes=[circle(x, y, 2.8)])
    if not i:
        body = post
export_glb(out)
render_preview(preview)
