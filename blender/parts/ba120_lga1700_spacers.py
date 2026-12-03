import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import empty, export_glb, material, parse_args, render_preview, reset_scene
from cooler_hardware import SPACER_HEIGHT
from profiles import circle, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
red = material('Blue M nylon', (.025, .14, .68), roughness=.42)
for i, (x, y) in enumerate((x, y) for x in [-39, 39] for y in [-39, 39]):
    post = slab('M spacer' if i else 'HANDLE_spacers.body', circle(x, y, 4.45), 0,
                SPACER_HEIGHT, red, body if i else root, .17, holes=[circle(x, y, 2.8)])
    if not i:
        body = post
export_glb(out)
render_preview(preview)
