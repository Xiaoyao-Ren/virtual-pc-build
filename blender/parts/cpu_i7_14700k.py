import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import label, patches, rect, rounded, slab
from cpu_paste import add_paste, hide_paste_in_preview
from lga1700 import IHS_TOP, package_outline

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
green = material('Organic package substrate', (0.025, 0.125, 0.093), 0.15)
gold = material('Gold land finish', (0.82, 0.51, 0.12), 0.78)
nickel = material('Nickel plated copper', (0.62, 0.65, 0.65), 0.81, 0.32)
dark = material('Laser etching', (0.13, 0.15, 0.15), 0.35)
slab('Keyed substrate', package_outline(), 0, 1.12, green, root, 0.08)
flange = [
    (-14.1, 20.1),
    (14.1, 20.1),
    (15.8, 18.4),
    (15.8, 7),
    (17.2, 5.4),
    (17.2, -5.4),
    (15.8, -7),
    (15.8, -18.4),
    (14.1, -20.1),
    (-14.1, -20.1),
    (-15.8, -18.4),
    (-15.8, -7),
    (-17.2, -5.4),
    (-17.2, 5.4),
    (-15.8, 7),
    (-15.8, 18.4),
]
slab('IHS flange', rounded(flange, 0.65), 1.12, 0.76, nickel, root, 0.13)
slab(
    'Integrated heat spreader', rounded(rect(0, 0, 30.4, 38.3), 2.0), 1.88, IHS_TOP - 1.88, nickel, root, 0.36
)
patches('Triangle pin one', [[(-18.2, -21.9, 1.13), (-15.6, -21.9, 1.13), (-18.2, -19.3, 1.13)]], gold, root)
sku = globals().get('processor_sku', 'i7-14700K')
for word, x, y, height in [
    ('INTEL® CORE™ ' + sku[:2], -12, 7, 2.6),
    (sku, -11, 2, 3.1),
]:
    label('Laser marking', word, height, (x, y, IHS_TOP + 0.008), dark, root)
patches('Lid pin one', [[(-11, -15, IHS_TOP + .008), (-8, -15, IHS_TOP + .008),
                         (-11, -12, IHS_TOP + .008)]], dark, root)
# Four contact fields on the underside surround the central decoupling array.
lands = []
for row in range(49):
    for col in range(40):
        x, y = (col - 19.5) * 0.85, (row - 24) * 0.85
        if abs(x) < 5 and abs(y) < 9:
            continue
        lands.append([(u, v, 0) for u, v in reversed(rect(x, y, 0.54, 0.56))])
patches('Underside land fields', lands, gold, root)
pads = [
    [(u, v, -0.05) for u, v in reversed(rect(x, y, 1.03, 0.58))]
    for x in (-3.6, -1.8, 0, 1.8, 3.6)
    for y in range(-7, 9, 2)
]
patches('Underside passives', pads, dark, root)
add_paste(root, IHS_TOP)
export_glb(out, keep={'IHS flange', 'Integrated heat spreader'})
hide_paste_in_preview(root)
render_preview(preview, (0.24, -0.9, 1.65))
