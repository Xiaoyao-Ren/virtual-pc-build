import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from am5_package import heat_spreader, package_substrate
from common import empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import label, patches, rect, rounded, slab


out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
substrate = material('Package substrate', (0.012, 0.090, 0.068))
nickel = material('Nickel plated copper', (0.66, 0.70, 0.72), 0.76, 0.32)
lip = material('Nickel flange', (0.42, 0.47, 0.48), 0.80, 0.28)
gold = material('Gold finish', (0.95, 0.62, 0.18), 0.65, 0.30)
ceramic = material('Ceramic passives', (0.24, 0.16, 0.075), 0.25)
ink = material('Laser marking', (0.13, 0.15, 0.16), 0.35, 0.60)

package_substrate(substrate, root)
triangle = [(-19.55, 19.55, 1.39), (-19.55, 17.25, 1.39), (-17.25, 19.55, 1.39)]
patches('Pin one', [triangle], gold, root)

heat_spreader(lip, nickel, root)

# Surface-mount capacitors in the exposed windows. Each contact and ceramic body
# is a separate island in a batch, keeping the arrays inexpensive to draw.
components = [(side*x, band*y) for side in (-1, 1) for band in (-1, 1)
              for x in (15.25, 16.6, 17.95) for y in (6.5, 8.0, 9.5)]
components += [(x, -17.9) for x in (-9.4, -7.9, -6.4, 5.5, 7.0, 8.5, 10.0)]
for name, width, height, z, surface in [
        ('Capacitor terminations', 0.75, 1.18, 1.53, gold),
        ('Capacitor bodies', 0.80, 0.65, 1.55, ceramic)]:
    patches(name, [[(a, b, z) for a, b in rect(x, y, width, height)] for x, y in components],
            surface, root)

# Underside lands reach the installation plane. The pattern is a visual simplification.
lands = []
for row in range(43):
    for col in range(40):
        x = (col-19.5)*0.94 + (row % 2 - 0.5)*0.32
        y = (row-21)*0.86
        if row in (0, 42) and col == 0:
            continue
        lands.append([(a, b, 0) for a, b in reversed(rect(x, y, 0.62, 0.59))])
patches('LGA contact lands', lands, gold, root)
label('Manufacturer etch', 'AMD', 2.9, (-10, 5.3, 4.3252), ink, root)
label('Processor etch', 'RYZEN', 5.5, (-10, 0.1, 4.3252), ink, root)
label('Package etch', 'SOCKET AM5', 1.65, (-10, -4.1, 4.3252), ink, root)
label('Land count etch', 'LGA 1718', 1.25, (-10, -6.2, 4.3252), ink, root)

paste = material('Grey thermal compound', (.39, .40, .405), roughness=.90)
for i, name in enumerate(['stroke1', 'stroke2', 'used']):
    pivot = empty('PIVOT_cpu.paste.' + name, parent=root)
    pivot['defaultVisible'] = False
    if name == 'used':
        outline = [(-13, -10), (-9, -13), (-3, -12), (2, -13), (11, -11), (13, -5), (12, 0),
                   (13, 8), (9, 12), (4, 11), (-2, 13), (-11, 12), (-13, 6), (-12, -1)]
    else:
        sign = 1 if i == 0 else -1
        outline = [(x, sign * y) for x, y in [(-8.6, -8.1), (-8, -8.7), (-6.8, -8.1),
                   (7.8, 6.7), (8.7, 8.1), (8, 8.6), (6.8, 8.2), (-8, -6.8)]]
    slab('Paste ' + name, rounded(outline, .65), 4.34 + i * .02, .16 if i < 2 else .045, paste, pivot, .03)

export_glb(out, keep={'IHS flange', 'Integrated heat spreader'})
for obj in root.children_recursive:
    if obj.parent and obj.parent.name.startswith('PIVOT_cpu.paste.'):
        obj.hide_render = True
render_preview(preview, (0.35, -1, 1.55))
