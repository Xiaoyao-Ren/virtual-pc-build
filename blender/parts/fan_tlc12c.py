"""TL-C12C. Axial direction is +X towards the open, RAM-facing intake."""
import sys
from math import cos, pi, radians, sin
from pathlib import Path

from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from cooler_hardware import tube
from profiles import circle, label, mesh_object, rect, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
black = material('Fan charcoal PBT', (.024, .026, .029), roughness=.38)
rubber = material('Corner isolators', (.043, .044, .047), roughness=.76)
blade = material('Impeller black', (.047, .049, .052), roughness=.31)
silver = material('Wire stainless', (.57, .60, .62), .8, .27)
ink = material('Hub printing', (.64, .66, .65))
# Draw profiles in YZ. Baking the mapping into vertices keeps the handle axes at identity.
plane = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def frame(name, outer, x, depth, mat, parent, holes=()):
    obj = slab(name, outer, x, depth, mat, parent, .12, holes=holes)
    obj.data.transform(plane)
    return obj


holes = [circle(0, 0, 57.7, 96)] + [circle(y, z, 2.25) for y in (-52.5, 52.5) for z in (-52.5, 52.5)]
outline = rounded(rect(0, 0, 120, 120), 4.5)
body = frame('HANDLE_fan.body', outline, -12.1, 3.6, black, root, holes)
frame('Intake rail', outline, 8.5, 3.6, black, body, holes)
frame('Impeller duct', circle(0, 0, 59.85, 96), -8.5, 17, black, body, [holes[0]])
for y in (-1, 1):
    for z in (-1, 1):
        pad = [(y * a, z * b) for a, b in [(34, 59.6), (56.7, 59.6),
                                           (59.6, 56.7), (59.6, 34), (57.8, 35), (35, 57.8)]]
        for x in (-12.5, 12.1):
            frame('Vibration pad', rounded(pad, 1), x, .4, rubber, body, [circle(y * 52.5, z * 52.5, 2.32)])
        frame('Mount boss', circle(y * 52.5, z * 52.5, 3.65), -8.5, 17, black, body,
              [circle(y * 52.5, z * 52.5, 2.25)])

pivot = empty('PIVOT_fan.rotor', parent=body)
pivot['axis'] = [1, 0, 0]  # glTF local axis
cylinder('Rotor hub', 19.8, 18.2, (1, 0, 0), (0, 90, 0), blade, pivot, 64)
# Nine swept vanes in the front photograph. Both spanwise sweep and chordwise pitch vary.
verts, faces = [], []
for i in range(9):
    start = len(verts)
    for j in range(9):
        s = j / 8
        for k in range(6):
            t = k / 5
            r = 18 + s * (38.2 - 1.6 * (2 * t - 1)**4)
            a = 2 * pi * i / 9 + radians(32 * s * s + t * (45 - 13 * s))
            verts.append((6.8 - 13 * t + 1.5 * sin(pi * t) - 1.1 * s, r * cos(a), r * sin(a)))
            p = start + j * 6 + k
            if j and k:
                faces.append((p - 7, p - 1, p, p - 6))
rotor = mesh_object('Swept vanes', verts, faces, blade, pivot)
for face in rotor.data.polygons:
    face.use_smooth = True
mod = rotor.modifiers.new('Blade skin', 'SOLIDIFY')
mod.thickness = .00065
cylinder('Stator label', 17.8, 1.4, (-11.3, 0, 0), (0, 90, 0), rubber, body, 64)
for i in range(4):
    a = i * pi / 2 + .46
    yz = [(r * cos(a + b), r * sin(a + b))
          for r, b in [(17, 0), (37, .22), (59, .47), (59, .58), (36, .36), (17, .28)]]
    frame('Motor support', yz, -11.7, 2.15, black, body)
for y, z, w, h in [(0, 3.9, 11, 3.4), (-2.9, -1.9, 5.2, 5.2), (2.9, -1.9, 5.2, 5.2)]:
    frame('Intake emblem', rect(y, z, w, h), 10.12, .045, ink, pivot)
for name, text, size, loc, rot in [('Motor label', 'TL-C12C PWM', 3.2, (-12.04, 10, 2), (90, 0, -90)),
                                   ('Motor rating', 'DC 12V  0.20A', 2.4, (-12.04, 9, -3), (90, 0, -90))]:
    label(name, text, size, loc, ink, body, rot)
# A short bundle follows the exhaust strut to the strain relief on the bottom edge.
for i in range(4):
    y = (i - 1.5) * .85
    tube('Stator lead', [(-11.9, -12 + y, -10), (-11.9, -30 + y, -24), (-11.9, -46 + y, -42),
                         (-10, -46 + y, -59), (-10, -46 + y, -61)], .43, black, body, 8)
empty('CABLE_fan.out', (-10, -46, -61.5), rot_deg=(180, 0, 90), parent=root)

# Hinge line joins the two holes on each side. Local glTF Y is this vertical line.
# Geometry is authored in the latched shape first, then swung away to the loose rest angle.
for sign, end in [(1, 'E'), (-1, 'W')]:
    close = sign * 17
    pivot = empty('PIVOT_fan.clip' + end, (10, sign * 52.5, 0), parent=root)
    pivot['closedDeg'] = close
    half = [(0, 0, 52.5), (4.5, 0, 52.5), (4.5, sign * 9.6, 52.5), (-12, sign * 9.6, 51.8),
            (-17, sign * 10.4, 37), (-27, sign * 10.4, 29), (-39, sign * 10.4, 27),
            (-41, sign * 8.08, 25), (-41, sign * 8.08, 9), (-43, sign * 10.0, 6)]
    path = half + [(x, y, -z) for x, y, z in reversed(half)]
    wire = tube('HANDLE_fan.clip' + end, rounded(path, 1.15, closed=False), .62, silver, pivot, 10)
    wire.data.transform(Matrix.Rotation(radians(-close), 4, 'Z'))
export_glb(out)
render_preview(preview, (1.55, -.55, .3))
