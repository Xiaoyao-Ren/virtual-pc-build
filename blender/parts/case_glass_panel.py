"""Bare smoked glass, bonded rails, lower ears and two captive rear-facing thumbscrews."""
import sys
from math import cos, pi, sin
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
xl = globals().get('north_xl', False)
if xl:
    import north_xl_dimensions as d
else:
    import case_dimensions as d
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import circle, rect, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
hinge = empty('PIVOT_glass.panel', (0, -d.GLASS_HEIGHT/2, 0), parent=root)
glass_rgb = (.79, .87, .88) if xl else (.103, .154, .166)
alpha = .12 if xl else .34
tint = material('Clear tempered glass' if xl else 'Smoked tempered glass', glass_rgb, .08, .13)
tint.diffuse_color = (*glass_rgb, alpha)
tint.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = alpha
tint.surface_render_method = 'BLENDED'
steel = material('Bonded white steel' if xl else 'Bonded black steel', (.75, .76, .73) if xl else (.042, .049, .057), .68, .38)
fastener = material('Thumbscrew graphite', (.135, .145, .151), .76, .31)
slab('HANDLE_glass.panel', rounded(rect(0, d.GLASS_HEIGHT/2, d.GLASS_DEPTH, d.GLASS_HEIGHT), d.SKIN),
     0, d.GLASS_THICK, tint, hinge)
for y in (d.RAIL_W/2, d.GLASS_HEIGHT-d.RAIL_W/2):
    box('Bonded rail', (d.GLASS_DEPTH, d.RAIL_W, d.RAIL_DROP), (0, y, -d.RAIL_DROP/2), mat=steel, parent=hinge)
for x in (-d.GLASS_DEPTH/2+d.RAIL_W/2, d.GLASS_DEPTH/2-d.RAIL_W/2):
    box('End rail', (d.RAIL_W, d.GLASS_HEIGHT-2*d.RAIL_W, d.GLASS_FLANGE),
        (x, d.GLASS_HEIGHT/2, -d.GLASS_FLANGE/2), mat=steel, parent=hinge)
for x in (-d.GLASS_DEPTH/3, 0, d.GLASS_DEPTH/3):
    box('Lower locating ear', (d.TAB_W, d.TAB_DROP, d.GLASS_FLANGE),
        (x, -d.TAB_DROP/2, -d.RAIL_DROP+d.GLASS_FLANGE/2), mat=steel, parent=hinge)
rear_x = -d.GLASS_DEPTH/2-d.GLASS_REAR
for end, y in [('T', d.GLASS_HEIGHT-d.THUMB_INSET), ('B', d.THUMB_INSET)]:
    axis_z = d.THUMB_Y-d.GLASS_FLOOR
    # A folded tab carries the screw when the panel is removed from the chassis.
    tab = empty('Rear bracket '+end, (rear_x, y, axis_z), (0, -90, 0), hinge)
    slab('Captive flange', rect(0, 0, 2*d.THUMB_RADIUS, d.TAB_W), d.PANEL_FIT, d.GLASS_FLANGE-d.PANEL_FIT, steel, tab,
         holes=[circle(0, 0, d.THUMB_HOLE)])
    box('Bracket return', (d.GLASS_REAR+d.RAIL_W, d.TAB_W, d.GLASS_FLANGE),
        (rear_x+(d.GLASS_REAR+d.RAIL_W)/2, y, -d.GLASS_FLANGE/2), mat=steel, parent=hinge)
    # Both the screw's axis and its parent's translation frame face outwards.
    pivot = empty('PIVOT_glass.screw'+end, (0, 0, d.GLASS_FLANGE), parent=tab)
    pivot['pitchMm'], pivot['turns'] = d.THUMB_PITCH, d.TURNS
    # Fluted head profile lets the user distinguish it from the board's PH2 screws.
    outline = []
    for i in range(64):
        a = 2*pi*i/64
        r = d.THUMB_RADIUS*(.90 if i%4 == 2 else 1)
        outline.append((r*cos(a), r*sin(a)))
    head = slab('HANDLE_glass.screw'+end, outline, 0, d.THUMB_LENGTH, fastener, pivot, d.THUMB_BEVEL)
    cylinder('Captive shank', d.THUMB_SHAFT, d.THUMB_SHANK_LEN, (0, 0, -d.THUMB_SHANK_LEN/2),
             mat=fastener, parent=head)
export_glb(out)
render_preview(preview, (-1.25, -.55, .94))
