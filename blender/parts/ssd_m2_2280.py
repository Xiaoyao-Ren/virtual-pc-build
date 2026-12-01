"""Single-sided Lexar NM790 1 TB. Dimensions in mm, root at the seated contact edge."""
import sys
from math import cos, pi, sin
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import empty, export_glb, material, parse_args, render_preview, reset_scene
from m2_dimensions import KEY_WIDTH, KEY_X, LENGTH, PCB_THICKNESS, TAIL_RADIUS, TONGUE_WIDTH
from profiles import label, patches, rect, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
# Both a positive local X turn and a positive local glTF Z slide lift/withdraw the card.
tilt = empty('PIVOT_ssd.tilt', rot_deg=(180, 0, 0), parent=root)
tilt['insertDeg'] = 20.0
slide = empty('PIVOT_ssd.slide', parent=tilt)
slide['mouthMm'] = 3.5

mask = material('Graphite PCB', (0.032, 0.035, 0.036), 0.16)
gold = material('Edge plating', (0.82, 0.54, 0.17), 0.62)
chip = material('IC encapsulant', (0.022, 0.024, 0.026), roughness=0.69)
silver = material('Silver printing', (0.53, 0.55, 0.57), 0.35)
ink = material('Black label', (0.014, 0.015, 0.017))
solder = material('SMT terminals', (0.39, 0.39, 0.35), 0.65)
ceramic = material('Ceramic', (0.32, 0.23, 0.16))

def arc(x, y, radius, start, end, steps=20):
    return [(x + radius*cos(start + (end-start)*i/steps),
             y + radius*sin(start + (end-start)*i/steps)) for i in range(steps+1)]

half = TONGUE_WIDTH / 2
outline = [(-half, 0), (KEY_X-KEY_WIDTH/2, 0),
           *arc(KEY_X, 2.9, KEY_WIDTH/2, pi, 0), (KEY_X+KEY_WIDTH/2, 0),
           (half, 0), (half, 3.6), (10.3, 4), (11, 4), (11, LENGTH-0.5),
           (10.5, LENGTH), *arc(0, LENGTH, TAIL_RADIUS, 0, -pi),
           (-10.5, LENGTH), (-11, LENGTH-0.5), (-11, 4), (-10.3, 4), (-half, 3.6)]
body = slab('HANDLE_ssd.body', outline, 0, PCB_THICKNESS, mask, slide)
body.rotation_euler.x = pi  # Restore component-side-up coordinates for the PCB and its details.
detail = empty('SSD populated face', parent=body)

# Numbering runs in opposite order to local X. 59–66 are absent on the two faces.
fingers = []
for pin in range(1, 76):
    if 59 <= pin <= 66:
        continue
    x = 9.25 - (pin-1)*0.25
    top = pin % 2 == 1
    pad = rect(x, 1.3, 0.35, 2.0)
    fingers.append([(u, v, PCB_THICKNESS+0.003 if top else -0.003)
                    for u, v in (pad if top else pad[::-1])])
patches('Gold fingers', fingers, gold, body)

for z, r in ((PCB_THICKNESS+0.004, 2.75), (-0.004, 3.0)):
    inside, outside = (arc(0, LENGTH, r0, 0, -pi) for r0 in (TAIL_RADIUS, r))
    rim = [[(*inside[i], z), (*inside[i+1], z), (*outside[i+1], z), (*outside[i], z)]
           for i in range(len(inside)-1)]
    patches('Tail ground pad', [face if z > 0 else face[::-1] for face in rim], gold, detail)

# Positions under the factory label are approximate. There are no backside packages.
for name, y, width, length in [('Controller', 13, 9.5, 10), ('NAND package', 46, 14, 18)]:
    slab(name, rounded(rect(0, y, width, length), 0.18), PCB_THICKNESS, 1.53, chip, detail, 0.09)
pads, bodies = [], []
for x in (-9.5, 8.9):
    for y in (8, 10, 12, 14, 24, 26, 30, 32, 48, 50, 65, 67, 73):
        pads.append([(u, v, 0.84) for u, v in rect(x, y, 1.3, 0.62)])
        bodies.append([(u, v, 0.90) for u, v in rect(x, y, 0.72, 0.64)])
patches('SMT pads', pads, solder, detail)
patches('Bypass capacitors', bodies, ceramic, detail)
slab('Factory label', rounded(rect(0, 40, 18.2, 69), 0.8), 2.33, 0.10, ink, detail)
patches('Label silver field', [[(u, v, 2.439) for u, v in rect(3.6, 40, 10.4, 68)]], silver, detail)
# Read left to right when the connector is on the right, as on the product sheet.
label('Series numeral', '790', 9.5, (0, 30, 2.45), ink, detail, (0, 0, -90))
label('Manufacturer', 'Lexar', 3.5, (-7, 72, 2.45), silver, detail, (0, 0, -90))
label('Model and capacity', 'NM790   1TB', 2.6, (-6.8, 31, 2.45), silver, detail, (0, 0, -90))

export_glb(out, keep={'Gold fingers'})
render_preview(preview, (-1.5, -0.50, 2.4))
