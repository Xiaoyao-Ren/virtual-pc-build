"""Full-size, single-chamfer DisplayPort cable with a two-hook release."""
from common import box, cylinder, empty
from case_dimensions import dp_profile
from profiles import rect, rounded, slab


def cable_head(root, jacket, metal):
    handle = slab('HANDLE_plug.body', rounded(rect(0, 0, 18, 8), 1), .25, 18, jacket, root, .3)
    slab('Single-chamfer shield', dp_profile(), -6.3, 6.55, metal, handle, holes=[dp_profile(-.32)])
    for x in (-4.8, 4.8):
        box('Spring catch', (1.15, .35, 1.6), (x, 2.38, -3.9), .10, metal, handle)
    button = box('HANDLE_plug.release', (10, 1, 8), (0, 4, 9), .4, jacket, handle)
    for z in (7, 9, 11):
        box('Thumb rib', (7, .45, .65), (0, .6, z - 9), .12, jacket, button)
    cylinder('Strain relief', 3.45, 8, (0, 0, 22.25), mat=jacket, parent=handle, sides=16)
    empty('CABLE_plug.out', (0, 0, 26.25), parent=root)
