import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from cooler_hardware import AMD_PITCH, BRACKET_THICKNESS, FIT, HOLE_X, HOLE_Y, SPRING_X, screw
from profiles import circle, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
steel = material('Zinc plated steel', (.52, .55, .57), .79, .3)
# Local X=0 at the AM5 holes. Identical D stampings turn end for end for the west side.
d = SPRING_X - HOLE_X
half = [(-4.3, 49), (1.7, 50), (d + 4, 43), (d + 4, 0)]
outline = half + [(x, -y) for x, y in reversed(half[:-1])] + [(-4.8, -42), (d - 4, -36), (d - 4, 36), (-4.8, 42)]
body = slab('HANDLE_bracket.body', rounded(outline, 1.2), 0, BRACKET_THICKNESS, steel, root, .18,
            holes=[circle(x, s * y, r) for s in (-1, 1) for x, y, r in [(0, HOLE_Y, 2.05), (6.3, 39.2, 1.9)]])
cylinder('Central threaded post', 1.75, 6.4, (d, 0, BRACKET_THICKNESS + 3.2), mat=steel, parent=body)
for end, y in [('N', HOLE_Y), ('S', -HOLE_Y)]:
    screw('bracket.screw' + end, (0, y, BRACKET_THICKNESS + FIT),
          3.45, 1.55, 1.63, 10.8, AMD_PITCH, 2, steel, root)
export_glb(out)
render_preview(preview)
