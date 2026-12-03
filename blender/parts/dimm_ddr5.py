import sys
from math import cos, pi, sin
from pathlib import Path

from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from am5_dimensions import DIMM_FINGER_X, DIMM_HEIGHT, DIMM_KEY_DEPTH, DIMM_KEY_WIDTH, DIMM_KEY_X, DIMM_WIDTH
from common import empty, export_glb, material, mm, parse_args, render_preview, reset_scene
from profiles import label, patches, rect, rounded, slab


out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
half = DIMM_WIDTH / 2
lift = empty('PIVOT_dimm.lift', parent=root)
tilt_a = empty('PIVOT_dimm.tiltA', (half, 0, 0), parent=lift)
tilt_b = empty('PIVOT_dimm.tiltB', (-DIMM_WIDTH, 0, 0), parent=tilt_a)
pcb = material('Solder mask', (0.018, 0.089, 0.064), 0.15)
gold = material('Contact gold', (0.88, 0.53, 0.11), 0.72, 0.25)
case = material('Memory package', (0.025, 0.026, 0.029))
alloy = material('Anodized graphite', (0.095, 0.12, 0.145), 0.64, 0.36)
plate = material('Brushed aluminium', (0.23, 0.27, 0.30), 0.72, 0.32)
accent = material('Copper inlay', (0.78, 0.40, 0.10), 0.65)
print_ink = material('Light screen print', (0.81, 0.85, 0.83), 0.23)
# Draft the outline from the KVR populated-face drawing, then orient it in
# the press-pivot frame. The mounted +X end remains the active-latch end.
key_from_front = -DIMM_KEY_X
key_r = DIMM_KEY_WIDTH/2
key = [(key_from_front + key_r*cos(a*pi/12), DIMM_KEY_DEPTH-key_r + key_r*sin(a*pi/12))
       for a in range(12, -1, -1)]
# Slight taper of the contact edge, rounded key, and two latch recesses at each end.
right = [(half, 0.9), (half, 8.1), (half-1.9, 8.1), (half-1.9, 11.0),
         (half, 11.0), (half, 14.7), (half-1.9, 14.7), (half-1.9, 17.6),
         (half, 17.6), (half, DIMM_HEIGHT-0.8), (half-0.8, DIMM_HEIGHT)]
outline = [(-half+0.55, 0.5), (-30.6, 0.5), (-21.25, 0), (key_from_front-key_r, 0),
           *key, (key_from_front+key_r, 0), (34.85, 0), (44.2, 0.5), (half-0.55, 0.5),
           *right, *[(-x, y) for x, y in reversed(right)]]
# Keep the PCB handle centred and axis-aligned; all hittable surfaces follow it.
body = slab('HANDLE_dimm.body', outline, -0.69, 1.38, pcb, tilt_b, 0.04)
body.location.x = mm(half)
body.data.transform(Matrix.Rotation(pi, 4, 'Z') @ Matrix.Rotation(pi / 2, 4, 'X'))
face = empty('Module profile', rot_deg=(90, 0, 180), parent=body)

# 75 + 69 contacts on each side, stopping either side of the physical key.
contacts = []
for installed_x in DIMM_FINGER_X:
    x = -installed_x
    taper = max(0, min(1, (-21.25-x)/9.35), min(1, (x-34.85)/9.35))
    bottom = 0.12 + taper*0.5
    poly = [(x-0.31, bottom), (x+0.31, bottom), (x+0.31, 3.15),
            (x+0.20, 3.34), (x-0.20, 3.34), (x-0.31, 3.15)]
    contacts.extend([[(a, b, 0.70) for a, b in poly], [(a, b, -0.70) for a, b in reversed(poly)]])
patches('288 gold fingers', contacts, gold, face)

module_gb = globals().get('fury_module_gb')
if module_gb:
    # KF560C30BBEK2 dimension drawing, page 2. Both kits have the same stamped shell.
    from fury_beast import add_spreader
    brand_face = empty('FURY badge face', rot_deg=(0, 180, 0), parent=face)
    add_spreader(brand_face, module_gb)
else:
    armor = [(-64.4, 29.8), (-60.0, DIMM_HEIGHT), (-25, DIMM_HEIGHT), (-22.8, 30.1),
             (23.3, 30.1), (25.3, DIMM_HEIGHT), (59.0, DIMM_HEIGHT), (64.4, 28.0),
             (64.4, 12.8), (60.2, 8.4), (20, 8.4), (17.8, 7.3), (-58.5, 7.3), (-64.4, 12.3)]
    panel = [(-61, 25.4), (-58.5, 28.1), (-27, 28.1), (-24.7, 27.0), (49.6, 27.0),
             (41.6, 17.0), (11.3, 17.0), (6.4, 11.1), (-56, 11.1), (-61, 16.1)]
    # The reference 1Rx8 module has eight packages on its front face.
    for x in (-55, -43, -31, -19, 19, 31, 43, 55):
        slab('DRAM package', rect(x, 12.8, 9.2, 13), 0.7, 1.05, case, face, 0.18)
    for side in (-1, 1):
        slab('Heat spreader', rounded(armor, 0.8), min(side*1.75, side*2.35),
             0.60, alloy, face, 0.16)
        slab('Stamped face', rounded(panel, 0.65), min(side*2.35, side*2.57),
             0.22, plate, face, 0.08)
        ribs = []
        for x in (22, 26, 30, 34, 38):
            ribs.append([(x, 9.2), (x+1.4, 9.2), (x+6.5, 15.6), (x+5.1, 15.6)])
        for x in (49, 53, 57):
            ribs.append([(x-2.8, 20.1), (x-1.2, 20.1), (x+4.8, 27.7), (x+3.2, 27.7)])
        patches('Embossed ribs', [[(a, b, side*2.38) for a, b in (p if side > 0 else p[::-1])]
                                  for p in ribs], plate, face)
        stripe = [(-59, 24.5), (-56.5, 27), (-33, 27), (-34.2, 25.9), (-56.3, 25.9), (-58, 24.1)]
        patches('Trim inlay', [[(a, b, side*2.59) for a, b in (stripe if side > 0 else stripe[::-1])]],
                accent, face)
    label('Memory family', 'DDR5', 8.1, (-50, 14.7, 2.60), print_ink, face)
    label('Module type', 'UDIMM', 2.9, (-24, 17.5, 2.60), print_ink, face)
    label('Contact count', '288 PIN', 2.0, (-24, 14.9, 2.60), print_ink, face)

export_glb(out)
render_preview(preview, (0.50, -1.8, 0.83) if module_gb else (-0.50, 1.8, 0.83))
