"""Fractal Aspect 12 PWM Black. The open intake faces glTF +Z, the struts face −Z."""
import sys
from math import cos, pi, radians, sin
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import case_dimensions as d
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from cooler_hardware import tube
from profiles import circle, label, mesh_object, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
# Profiles are drawn in the fan's glTF XY plane, with their depth measured towards the intake.
plane = empty('Fan moulding plane', rot_deg=(90, 0, 0), parent=root)
plastic = material('Nozzle charcoal', (.033, .036, .039), roughness=.48)
rotor = material('Satin black impeller', (.057, .060, .063), roughness=.33)
jacket = material('Lead and motor badge', (.024, .026, .029), roughness=.59)
ink = material('Hub lettering', (.67, .70, .71))
radius, half = d.REAR_FAN/2, d.FAN_THICK/2
frame = slab('HANDLE_rearFan.frame', circle(0, 0, radius, 96), -half, d.FAN_THICK, plastic, plane,
             .22, holes=[circle(0, 0, radius-2.4, 96)])
# The product has a circular nozzle and separate triangular mounting ears on both faces.
inner_arc = [(59.3*cos(radians(a)), 59.3*sin(radians(a))) for a in range(66, 23, -3)]
ear = rounded([(59, 30), (60, 32), (60, 56.5), (56.5, 60), (32, 60), (30, 59), *inner_arc], 2.5)
for u, v in d.REAR_MOUNT_HOLES:
    sx, sy = (1 if u > 0 else -1), (1 if v > 0 else -1)
    outline = [(sx*x, sy*y) for x, y in ear]
    bore = [circle(u, v, 2.05)]
    for z in (-half, half-2.7):
        slab('Mounting ear', outline, z, 2.7, plastic, frame, .18, holes=bore)
    slab('Pierced mount boss', circle(u, v, 3.7), -half+2.7, d.FAN_THICK-5.4, plastic, frame, holes=bore)

# A moulded arrow on the outside of one corner bridge points through the thickness to the struts.
box('Corner bridge', (1.8, 9, 20), (58, 38, 0), mat=plastic, parent=frame)
arrow = [(0, -6), (2.4, -2), (.7, -2), (.7, 5), (-.7, 5), (-.7, -2), (-2.4, -2)]
arrow_plane = empty('Corner arrow plane', (58.9, 38, 0), (90, 0, 90), plane)
slab('Moulded airflow arrow', arrow, 0, .18, rotor, arrow_plane)

# Seven swept blades. Pitch and curvature vary from the hub to the tip.
verts, faces = [], []
for i in range(7):
    start = len(verts)
    for j in range(8):
        span = j/7
        for k in range(6):
            chord = k/5
            r = 18.6 + span*(38.2 - 1.25*(2*chord-1)**4)
            a = 2*pi*i/7 + radians(32*span**2 + chord*(48-12*span))
            z = 6.2 - 12.2*chord + 1.7*sin(pi*chord) - .7*span
            verts.append((r*cos(a), r*sin(a), z))
            p = start+j*6+k
            if j and k:
                faces.append((p-7, p-1, p, p-6))
pivot = empty('PIVOT_rearFan.rotor', parent=plane)
pivot['axis'] = [0, 1, 0]  # glTF local axis
blades = mesh_object('Swept impeller', verts, faces, rotor, pivot)
for poly in blades.data.polygons:
    poly.use_smooth = True
blades.modifiers.new('Blade skin', 'SOLIDIFY').thickness = .00055
cylinder('Rotor hub', 20.2, 15.4, (0, 0, .9), mat=rotor, parent=pivot, sides=64)
cylinder('Motor seat', 19.8, 2.4, (0, 0, -7.9), mat=plastic, parent=frame, sides=64)
for i in range(4):
    angle = i*pi/2
    width = 5.0 if i == 0 else 2.8  # one wider support carries the motor leads
    strut = [(7, 14), (7+width, 14), (-36+width, 48), (-37.6, 48.3)]
    outline = [(x*cos(angle)-y*sin(angle), x*sin(angle)+y*cos(angle)) for x, y in strut]
    slab('Stator support', outline, -9.1, 1.9, plastic, frame, .12)
cylinder('Motor badge', 18.7, .35, (0, 0, -9.28), mat=jacket, parent=plane, sides=48)
label('Motor designation', 'ASPECT 12 PWM', 2.7, (10.7, -1.4, -9.48), ink, plane, (0, 180, 0))
# Two offset folds form the Fractal mark on the product's intake badge.
mark = [(-3.1, 1.3), (1.7, 4.6), (3.3, 3.5), (-.9, .6), (-.9, -1.4), (-3.1, .1)]
for y in (0, -4.7):
    slab('Intake badge', [(u, v+y) for u, v in mark], 8.6, .06, ink, pivot)

for i in range(4):
    offset = (i-1.5)*.8
    path = [(6+offset, 17, -9.48), (-34+offset, 47.5, -9.48),
            (-47+offset, 56, -8.1), (-47+offset, 59.5, -7.8)]
    tube('Motor lead', path, .38, jacket, plane, 8)
box('Strain relief', (4.7, 3.5, 2.3), (-47, 58.25, -7.8), .45, jacket, plane)
empty('CABLE_rearFan.out', (-47, 60, -7.8), (-90, 0, 0), plane)['certainty'] = 'hint'
# Keep the sleeved lead moving outward before it bends toward the case guide.
empty('ROUTE_rearFan.exit', (-47, 65, -7.8), parent=plane)['certainty'] = 'hint'
export_glb(out)
render_preview(preview, (.58, 1.75, .40))
