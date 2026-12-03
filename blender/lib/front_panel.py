"""Front I/O mating profiles, in mm. Plug roots sit at the tips, Blender +Z toward the wire."""
from common import box, empty, material
from profiles import circle, label, mesh_object, rect, rounded, slab


def grid(columns, pitch, rows=2):
    """Numbering for PANEL/AAFP starts at lower left, then alternates rows."""
    for col in range(columns):
        for row in range(rows):
            yield col*rows + row + 1, (col-(columns-1)/2)*pitch, (row-(rows-1)/2)*pitch


def usb3_profile(clearance=0):
    # The long-side rib fits the notch in the 19-pin shroud (Intel fig. 3-2).
    x, y, key = 10.0+clearance, 2.18+clearance, 1.15+clearance
    return [(-x, -y), (x, -y), (x, y), (key, y), (key, y+.76),
            (-key, y+.76), (-key, y), (-x, y)]


def key_a_profile(clearance=0):
    # Mating view of fig. 2-5 mirrored into the board frame: one C0.8 corner.
    x, y = 5.5+clearance, 1.875+clearance
    return [(-x, -y), (x, -y), (x, y), (-x+.8, y), (-x, y-.8)]


def add_headers(root, board_point, resin, metal, gold, silk, *, usb3=('U32G1_89', 236.5, 127),
                usbc=('U32_C10', 236.5, 147.5), panel_x=231):
    def header(name, x, row, rotation=0):
        part = empty(name, board_point(x, row), (0, 0, rotation), root)
        part['certainty'] = 'hint'  # centres estimated from ASUS 1-2
        return part

    def pins(part, sites, missing, floor, height, side):
        for n, x, y in sites:
            if n not in missing:
                box('Header pin', (side, side, height), (x, y, floor+height/2), mat=gold, parent=part)

    for name, x, cols, missing in [('PANEL', panel_x, 10, {10, 13, 17}), ('AAFP', 46, 5, {8})]:
        part = header(name, x, 300)
        width = cols*2.54
        slab('Pin carrier', rounded(rect(0, 0, width, 5.08), .25), 1.6, 2.4, resin, part)
        pins(part, grid(cols, 2.54), missing, 4, 5.5, .62)
        label('Header legend', name, 1.7, (-width/2, 4.60, 1.69), silk, part)
        if name == 'AAFP':
            empty('SLOT_mb.aafp', (0, 0, 4.05), parent=part)
        else:
            # Board +X points from PLED+ (2) to PLED− (4); odd row faces the PCB edge.
            for slot, col, row in [('pled', 0, 1), ('pwr', 2, 1), ('hdd', 0, 0), ('reset', 2, 0)]:
                empty('SLOT_mb.panel.'+slot, ((col-4)*2.54, (row-.5)*2.54, 4.05), parent=part)
            # Four short legends follow the actual pairs; the triangle identifies pin 1.
            slab('Pin one marker', [(-14.1, -1.8), (-13.2, -1.27), (-14.1, -.74)], 1.69, .015, silk, part)
            for text, x, y in [('PLED', -12.7, 2.85), ('PWRSW', -7.62, 2.85),
                               ('HDD', -12.7, -3.60), ('RESET', -7.62, -3.60)]:
                label('Pair legend', text, 1.02, (x, y, 1.70), silk, part)

    usb_name = usb3[0]
    usb = header(*usb3, -90)
    outer = rounded(rect(0, 0, 22.65, 7.0), .24)
    slab('USB 3.0 floor', outer, 1.6, 1.2, resin, usb)
    slab('USB 3.0 keyed shroud', outer, 2.8, 5.1, resin, usb, holes=[usb3_profile(.16)])
    # In this frame site 1 is the absent corner (USB pin 20), upper left in ASUS 1-4.
    pins(usb, grid(10, 2.0), {1}, 2.8, 3.8, .5)
    empty('SLOT_mb.usb3', (0, 0, 2.85), parent=usb)
    label('USB header legend', usb_name, 1.55, (-8, -5.1, 1.69), silk, usb)

    usbc_name = usbc[0]
    usbc = header(*usbc, -90)
    mating = empty('Key-A mating frame', rot_deg=(0, 0, 180), parent=usbc)
    outer = rounded(rect(0, 0, 13.1, 5.55), .27)
    slab('Key-A floor', outer, 1.6, 1.2, resin, mating)
    slab('Key-A shell', outer, 2.8, 6.7, metal, mating, holes=[key_a_profile(.13)])
    # Opposed insulator rails reach into the recesses on either side of the blade.
    for sign in (-1, 1):
        slab('Key-A contact carrier', rect(0, sign*1.48, 8.55, .80), 2.8, 2.75, resin, mating)
        for i in range(10):
            x = (i-4.5)*.8 + sign*.2
            box('Key-A contact', (.38, .17, 2.25), (x, sign*1.015, 4.18), mat=gold, parent=mating)
    empty('SLOT_mb.usbc', (0, 0, 2.85), parent=usbc)
    label('Key-A legend', usbc_name, 1.55, (-5.8, -4.25, 1.69), silk, usbc)


def build_plug(kind, handle):
    root = empty('PART_ROOT')
    resin = material('Connector nylon', (.035, .040, .045), .05, .46)
    tin = material('Plated terminals', (.56, .54, .45), .77, .3)
    jacket = material('Insulated cable', (.022, .025, .030), .03, .65)
    ink = material('Connector legend', (.76, .77, .74), .02, .60)
    if kind == 'usbc':
        # USB-IF fig. 2-5: 1.6 mm contact blade with protective ribs at the two ends.
        body = slab(handle, rounded(rect(0, 0, 13, 6.6), .52), 6.8, 10.0, resin, root, .1)
        mating = empty('Mating sleeve', rot_deg=(0, 0, 180), parent=body)
        nose = key_a_profile()
        slab('Key-A mating shell', nose, 2.95, 3.85, tin, mating)
        blade = [(-5.5, -1.875), (-4.35, -1.875), (-4.35, -.8), (4.35, -.8),
                 (4.35, -1.325), (5.5, -1.325), (5.5, 1.875), (4.35, 1.875),
                 (4.35, .8), (-4.35, .8), (-4.35, 1.875), (-4.7, 1.875), (-5.5, 1.075)]
        slab('Key-A contact blade', blade, 0, 2.95, resin, mating)
        terminals = empty('Plug terminals', parent=mating)
        for sign in (-1, 1):
            for i in range(10):
                x = (i-4.5)*.8 + sign*.2
                box('Blade pad', (.38, .055, 2.35), (x, sign*.82, 1.55), mat=tin, parent=terminals)
        back, radius = 16.8, 2.35
    else:
        usb = kind == 'usb3'
        if usb:
            sites = [(x, y) for n, x, y in grid(10, 2) if n != 1]
            outline, depth, back = usb3_profile(), 5.3, 16
        else:
            two = kind == '2pin'
            cols, rows = (2, 1) if two else (5, 2)
            sites = [(x, y) for n, x, y in grid(cols, 2.54, rows) if two or n != 8]
            # A 5.00 mm shell fits two adjacent pairs on their 5.08 mm centres.
            outline = rounded(rect(0, 0, 5.00 if two else 12.70, 2.50 if two else 5.10), .16)
            depth, back = 7.8, 14
        holes = [rect(x, y, 1.36, 1.36) for x, y in sites]
        body = slab(handle, outline, 0, depth, resin, root, .05, holes=holes)
        terminals = empty('Plug terminals', parent=body)
        for x, y in sites:
            slab('Crimp terminal', rect(x, y, 1.30, 1.30), .8, min(6, depth-1), tin, terminals,
                 holes=[rect(x, y, .92, .92)])
        grip = rounded(rect(0, 0, 23.5, 7.7), .75) if usb else outline
        slab('Cable entry housing', grip, depth, back-depth, resin, body, .08)
        radius = 2.9 if usb else 1.8
    leads = empty('Wire entry', parent=body)
    if kind == '2pin':
        for x in (-1.27, 1.27):
            rings = [circle(x, 0, .59, 12), circle(x*.43, 0, .53, 12)]
            verts = [(u, v, z) for ring, z in zip(rings, (back, back+3)) for u, v in ring]
            sides = [(i, (i+1)%12, (i+1)%12+12, i+12) for i in range(12)]
            mesh_object('Wire', verts, [*sides, tuple(range(12, 24))], jacket, leads)
        # Instance-specific silk on the broad face. SW is the default; the LED instance
        # exchanges the two legend poses. + is printed over the negative-X cavity.
        for name, word in [('Pwr', 'POWER SW'), ('Pled', '+ LED -')]:
            legend = empty('PIVOT_fp2pin.legend'+name, parent=body)
            legend['defaultVisible'] = name == 'Pwr'
            legend['certainty'] = 'hint'
            label('Estimated silk', word, .78 if name == 'Pwr' else 1.04,
                  (-2.1, -1.26, 9.6), ink, legend, (90, 0, 0))
        end = back+3
    else:
        word, half_depth = {'usb3': ('USB 3.0', 3.85), 'usbc': ('USB-C', 3.30), 'hda': ('HD AUDIO', 2.55)}[kind]
        legend = empty('Estimated plug legend', parent=body)
        legend['certainty'] = 'hint'
        label('Plug marking', word, 1.65, (-3.90, -half_depth-.015, back-5), ink, legend, (90, 0, 0))
        slab('Strain relief', circle(0, 0, radius, 16), back, 4, jacket, leads)
        end = back+4
    empty('CABLE_plug.out', (0, 0, end), parent=root)
    return root
