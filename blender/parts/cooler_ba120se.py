"""Thermalright Burst Assassin 120 SE, datum at the direct-touch face."""
import sys
from math import atan, cos, degrees, pi, sin
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from cooler_hardware import FAN_CENTER_Z, FAN_FACE_X, FIN_CENTER_X, SPRING_PITCH, SPRING_X, TOWER_HEIGHT, screw, tube
from profiles import circle, label, patches, rect, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
tilt = empty('PIVOT_cooler.tilt', parent=root)
tilt['tiltDegPerTurn'] = degrees(atan(SPRING_PITCH / (2 * SPRING_X)))
al = material('Brushed aluminium fins', (.62, .65, .67), .82, .32)
nickel = material('Nickel plating', (.76, .78, .77), .85, .24)
copper = material('Ground copper', (.80, .38, .22), .8, .29)
steel = material('Spring steel', (.29, .30, .32), .84, .31)
mark = material('Thermalright screen print', (.12, .13, .13), .25)

# Narrow stamped waists form the two clip grooves on each end. Sawteeth on both faces.


def fin_outline():
    end = [(26, 60), (24, 62), (11, 62), (10, 59.9), (-10, 59.9), (-11, 62), (-24, 62), (-26, 60)]
    outline = end + [(-26 + (1.0 if j % 2 else 0), 60 - j * 2) for j in range(1, 60)]
    outline += [(-x, -y) for x, y in end] + [(26 - (1.0 if j % 2 else 0), -60 + j * 2) for j in range(1, 60)]
    return [(FIN_CENTER_X + x, y) for x, y in outline]


profile = fin_outline()
body = slab('HANDLE_cooler.body', profile, 27, .36, al, tilt)
for i in range(1, 50):
    slab('Fin', profile, 27 + i * 2.30, .36, al, body)

# Six U tubes run longitudinally through the base to twelve sealed tips. The stagger
# of the tips on either side is traced from the top view of the manufacturer's drawing.
ends = [(-15, 35), (-9, 25), (-2, 45), (4, 25), (11, 45), (17, 35)]
for i, (dx, dy) in enumerate(ends):
    x = (i - 2.5) * 6

    def leg(sign, endpoint):
        ex, ey = endpoint
        return [(x, sign * 16.8, 2.2), (x, sign * 19.4, 3.1), ((3 * x + ex) / 4, sign * 22, 6.7),
                ((x + ex) / 2, sign * (22 + (ey - 22) * .55), 12.5), (ex, sign * ey, 23), (ex, sign * ey, 143.0)]
    # Reverse stagger at the opposite end, as seen in plan.
    north = leg(1, (FIN_CENTER_X + dx, dy))
    sx, sy = ends[5 - i]
    south = leg(-1, (FIN_CENTER_X - sx, sy))
    tube('Bent 6 mm heat pipe', list(reversed(south)) + north, 3, nickel, body, 16, flatten=.06)
    for end in (north[-1], south[-1]):
        # Closed stepped, swaged tips. All twelve top flats support the inverted cooler.
        ex, ey, _ = end
        for z, r, height in [(142.2, 3.25, 1.8), (144, 2.9, 2.4), (146.4, 2.35, TOWER_HEIGHT - 146.4)]:
            cylinder('Swaged tip', r, height, (ex, ey, z + height / 2), mat=nickel, parent=body, sides=16)

slab('Aluminium base', rounded(rect(0, 0, 38.8, 38), 1), .08, 6.15, nickel, body, .25)
# The six ground flats and narrow aluminium webs share one plane. Keep the complete
# footprint for ray measurements, including points landing in a web between tubes.
lands = []
for i in range(6):
    x = (i - 2.5) * 6
    lands.append([(a, b, 0) for a, b in reversed(rect(x, 0, 5.85, 37.9))])
    if i < 5:
        lands.append([(a, b, 0) for a, b in reversed(rect(x + 3, 0, .15, 37.9))])
contact = patches('Direct contact lands', lands, copper, body)
contact.data.materials.append(nickel)
for face in contact.data.polygons:
    face.material_index = face.index % 2

# Raised middle section and lower bored ears of the pressure bar.
box('Bridge crown', (43, 12, 2.2), (0, 0, 7.2), .75, nickel, body)
for sign, end in [(1, 'E'), (-1, 'W')]:
    x = sign * SPRING_X
    outline = rounded(rect(sign * 29.7, 0, 27.6, 11.5), 2.4)
    slab('Pressure arm', outline, 5.7, 1.55, nickel, body, .20, holes=[circle(x, 0, 2.25)])
    pivot = screw('cooler.spring' + end, (x, 0, 12.15), 3.8, 2.7,
                  2.10, 8.4, SPRING_PITCH, 4, nickel, tilt, bore=1.84)
    points = []
    for j in range(65):
        a = 2 * pi * 4 * j / 64
        points.append((2.85 * cos(a), 2.85 * sin(a), -4.35 + j * 3.86 / 64))
    tube('Compression spring', points, .49, steel, pivot, 8)
cylinder('Bridge centre screw', 2.75, 1.0, (0, 0, 8.6), mat=steel, parent=body)
for x, y, w, h in [(-10, 0, 2.6, 11), (-5.7, -2.95, 3.4, 5.1), (-5.7, 2.95, 3.4, 5.1)]:
    box('TR emblem', (w, h, .10), (x, y, 140.14), .08, mark, body)
label('Top plate legend', 'THERMALRIGHT', 3, (4, -11, 140.145), mark, body, (0, 0, 90))

film = empty('PIVOT_cooler.film', parent=tilt)
blue = material('Tinted protective liner', (.25, .58, .67), .18, .28)
blue.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value = .62
sheet = slab('HANDLE_cooler.film', rounded([(-19.5, -19), (19.5, -19), (19.5, 19), (16.5, 19),
             (16.5, 24), (10.5, 24), (10.5, 19), (-19.5, 19)], .65), -.045, .035, blue, film)
for v in sheet.data.vertices:
    v.co.z -= max(0, v.co.y - .019) * .26
empty('SLOT_cooler.fan', (FAN_FACE_X + .02 + 12.5, 0, FAN_CENTER_Z), parent=tilt)
export_glb(out, keep={'Direct contact lands'})
render_preview(preview, (.8, -1.8, .82))
