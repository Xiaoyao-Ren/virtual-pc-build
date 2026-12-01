from math import cos, pi, sin

from am5_dimensions import CPU_KEY_X
from profiles import rounded, slab


def package_substrate(material, parent):
    # Front view: the two indexing scallops are offset towards the pin-one side.
    top_key = [(CPU_KEY_X + 1.12*cos(a*pi/12), 20 - 1.12*sin(a*pi/12)) for a in range(13)]
    bottom_key = [(x, -y) for x, y in reversed(top_key)]
    outline = [(-20, -20), *bottom_key, (20, -20), (20, 20), *top_key, (-20, 20)]
    return slab('Organic substrate', outline, 0.025, 1.35, material, parent, 0.06)


def heat_spreader(lip, nickel, parent):
    # Lower flange and stepped, eight-cutout IHS. Four corner feet wrap around the passives.
    quarter = [(1.8, 19.0), (1.8, 15.6), (12.1, 15.6), (12.1, 19.0),
               (16.6, 19.0), (19.0, 16.6), (19.0, 12.2), (14.25, 12.2),
               (14.25, 4.5), (19.0, 4.5)]
    outline = (quarter + [(x, -y) for x, y in reversed(quarter)] +
               [(-x, -y) for x, y in quarter] + [(-x, y) for x, y in reversed(quarter)])
    outer = rounded(outline, 0.95)
    flange = slab('IHS flange', outer, 1.375, 1.35, lip, parent, 0.17)
    top = [(0.93*x, 0.94*y) for x, y in outer]
    cap = slab('Integrated heat spreader', top, 2.725, 1.6, nickel, parent, 0.23)
    return flange, cap
