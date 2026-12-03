"""Drive envelopes in mm. Seagate 100807728 §2.3 and 100817550 §2.4, Samsung 870 EVO data sheet.
North carrier folds, labels and fastener outlines are estimated from Fractal's exploded views.
Local XY is the drive footprint, +Z the cover side, +Y the connector end.
"""

from math import pi, cos, sin
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import rect, rounded, slab, circle, label

DRIVES = {'870': (69.85, 100.0, 6.8), 'lm048': (69.85, 100.35, 7.0), 'dm008': (101.6, 146.99, 20.17)}
# 2.5 inch base threads: 61.72 mm span, 76.60 mm pitch, 14.00 mm from connector end.
BOTTOM = [(x, y) for x in (-30.86, 30.86) for y in (36.0, -40.6)]
# 3.5 inch side holes: 101.60 mm separation, 6.35 mm above the base.
SIDE = [(s, y) for s in (-1, 1) for y in (45.0, -56.6)]


def screw(obj, name, p, rot, radius, length, steel, thumb=False):
    axis = empty('Fastener datum ' + name, p, rot, obj)
    pivot = empty('PIVOT_' + name, parent=axis)
    rim = [
        (
            radius * (1 if not thumb or i % 2 else 0.91) * cos(pi * i / 20),
            radius * (1 if not thumb or i % 2 else 0.91) * sin(pi * i / 20),
        )
        for i in range(40)
    ]
    a, b = radius * 0.60, radius * 0.15
    cross = [
        (-b, a),
        (b, a),
        (b, b),
        (a, b),
        (a, -b),
        (b, -b),
        (b, -a),
        (-b, -a),
        (-b, -b),
        (-a, -b),
        (-a, b),
        (-b, b),
    ]
    h = 3.8 if thumb else 1.6
    handle = slab('HANDLE_' + name, rim, 0, h, steel, pivot, holes=[cross])
    cylinder('Driver recess', a + 0.1, 0.5, (0, 0, 0.25), mat=steel, parent=handle, sides=12)
    cylinder(
        'Shank', 1.45 if not thumb else 1.7, length, (0, 0, -length / 2), mat=steel, parent=handle, sides=12
    )
    return pivot


def legend(text, pos, size, ink, root):

    label(text + ' legend', text, size, pos, ink, root)


def contact_wafer(face, pins, dark, gold, rear=-2.4):
    # The cable's female cutout accepts one thin L-keyed blade. The 15-power
    # and 7-data plugs share the 1.27 mm contact pitch, but different widths.
    half = (5.4 if pins == 7 else 10.8) - 0.18
    nose = [
        (-half, -1.45),
        (half, -1.45),
        (half, 1.46),
        (half - 1.14, 1.46),
        (half - 1.14, -0.34),
        (-half, -0.34),
    ]
    slab('L keyed wafer', nose, rear, -0.30 - rear, dark, face)
    for k in range(pins):
        box(
            'SATA contact', (0.60, 0.10, 1.7), ((k - (pins - 1) / 2) * 1.27, -1.46, -1.3), mat=gold, parent=face
        )

        box('Contact leading edge', (0.60, 0.24, 0.15),
            ((k - (pins - 1) / 2) * 1.27, -1.35, -0.34), mat=gold, parent=face)


def board_port(root, number, position, side, dark, gold, silk):
    face = empty('SLOT_mb.sata' + str(number), position, (90, 0, 90) if side else (0, 0, 0), root)
    # Shell mouth and male contact blade face the motherboard edge or rise from
    # the PCB. The removable data plug shroud enters the cavity by 2.45 mm.
    slab(
        'SATA receptacle',
        rounded(rect(0, 0, 15.4, 7.3), 0.45),
        -7,
        7,
        dark,
        face,
        0.15,
        holes=[rounded(rect(0, 0, 13.7, 5.9), 0.5)],
    )
    # A closed rear wall supports the blade. The seven plated contacts wrap
    # around its leading edge and remain identifiable when viewed into the mouth.
    box('SATA rear wall', (15.1, 7.0, 0.75), (0, 0, -6.65), mat=dark, parent=face)
    contact_wafer(face, 7, dark, gold, rear=-6.6)
    x, y, _ = position
    if side:
        legend_pos = (x - 9.0, y - 6.8, 1.63)
        rot = (0, 0, 90)
    else:
        legend_pos = (x - 6.8, y + 4.6, 1.63)
        rot = (0, 0, 0)
    label('Port legend ' + str(number), 'SATA6G_' + str(number), 2.2, legend_pos, silk, root, rotation=rot)


def receiver(parent, pos, pins, dark, gold):
    face = empty('SLOT_drive.' + ('data7' if pins == 7 else 'power15'), pos, (-90, 0, 0), parent)
    # The drive casting stops 5.4 mm behind the face. Carry each blade back to
    # its moulded support while leaving the two independent plug shrouds accessible.
    box('SATA connector base', (13.2 if pins == 7 else 24.0, 5.5, 1.0), (0, 0, -5.25),
        mat=dark, parent=face)
    contact_wafer(face, pins, dark, gold, rear=-5.3)


def disk(kind, root, dark, ink, steel, alloy, gold):
    w, l, h = DRIVES[kind]
    hdd = kind != '870'
    # A cut back at the plug mouths leaves the connector contacts exposed.
    outline = rounded(rect(0, -2.7, w, l - 5.4), 1.3)
    grip = slab('HANDLE_drive.body', outline, 0, h - 1, dark, root, 0.45)
    for x in (-w / 2 + 2.9, w / 2 - 2.9):
        box('Side casting', (5.8, 5.8, h - 1), (x, l / 2 - 2.9, (h - 1) / 2), 0.38, dark, grip)
    if hdd:
        cover = rounded(rect(0, -2.8, w - 1.2, l - 6.8), 3)
        slab('Stamped steel cover', cover, h - 1, 0.95, steel, grip, 0.32)
        cylinder('Motor spindle emboss', w * 0.164, 0.3, (0, -l * 0.15, h - 0.03), mat=alloy, parent=grip)
        slab('Product label', rounded(rect(0, l * 0.10, w * 0.76, l * 0.40), 1), h, 0.09, ink, grip)
        legend('BARRACUDA', (-w * 0.25, l * 0.21, h + 0.12), 3.3, dark, grip)
        legend(
            'ST1000LM048' if kind == 'lm048' else 'ST2000DM008',
            (-w * 0.25, l * 0.12, h + 0.12),
            2.4,
            dark,
            grip,
        )
        for x in (-w * 0.43, w * 0.43):
            for y in (-l * 0.42, l * 0.38):
                cylinder('Cover Torx', 1.4, 0.24, (x, y, h + 0.02), mat=dark, parent=grip, sides=12)
    else:
        slab('Black aluminium lid', outline, h - 1, 1, dark, grip, 0.36)
        legend('SAMSUNG', (-17, 4, h + 0.03), 5.2, ink, grip)
        legend('Solid State Drive', (-15, -5, h + 0.03), 2.9, alloy, grip)
        box('EVO colour mark', (10, 1.25, 0.10), (0, -16, h + 0.035), mat=alloy, parent=grip)
    receiver(root, (-w / 2 + 14, l / 2, 3.0), 7, dark, gold)
    receiver(root, (-w / 2 + 35.2, l / 2, 3.0), 15, dark, gold)
    if kind != 'dm008':
        for x, y in BOTTOM:
            cylinder('M3 base thread', 1.25, 0.3, (x, y, 0.05), mat=alloy, parent=grip, sides=14)


def tray(large, root, dark, alloy, rubber):
    body = empty('PIVOT_carrier.roll', parent=root)
    if large:
        recess = [circle(x, y, 3.2) for x, y in BOTTOM]
        recess += [rounded(rect(0, 0, 65, 55), 7)]
        grip = slab(
            'HANDLE_carrier.body', rounded(rect(0, 0, 105.8, 151), 2.3), -1, 1, dark, body, holes=recess
        )
        for sign in (-1, 1):
            face = empty('Folded flange ' + str(sign), (sign * 53, 0, 0), (0, 90 * sign, 0), body)
            holes = [circle(-sign * 6.35, y, 4.4) for s, y in SIDE if s == sign]
            slab(
                'Carrier steel flange',
                rounded(rect(-sign * 8.5, 0, 17, 148), 2),
                -0.55,
                1.1,
                dark,
                face,
                holes=holes,
            )
        for k, (s, y) in enumerate(SIDE, 1):
            empty('SLOT_carrier.pad' + str(k), (s * 53, y, 6.35), (0, s * 90, 0), body)
            screw(body, 'carrier.fix' + str(k), (s * 54.5, y, 6.35), (0, s * 90, 0), 3.6, 3.3, alloy)
        drivepos = (0, 0, 0.45)
        box('HANDLE_carrier.pull', (21, 3, 7), (28, 76, 5), 0.6, dark, body)
        lock = (44, 77, 5.0)
    else:
        # Dedicated two-drive plate, populated at the first position.
        xoff = -36
        holes = [circle(x + xoff, y, 1.8) for x, y in BOTTOM] + [circle(x - xoff, y, 1.8) for x, y in BOTTOM]
        holes.extend(rounded(rect(x, 0, 25, 58), 3) for x in (-36, 36))
        grip = slab('HANDLE_carrier.body', rounded(rect(0, 0, 149, 105), 2), -1, 1, dark, body, holes=holes)
        for x in (-73.5, 73.5):
            box('Stamped return', (1.1, 102, 7), (x, 0, 3.5), mat=dark, parent=body)
        for k, (x, y) in enumerate(BOTTOM, 1):
            screw(body, 'carrier.fix' + str(k), (x + xoff, y, -1), (180, 0, 0), 2.9, 2.7, alloy)
        drivepos = (xoff, 0, 0.12)
        box('HANDLE_carrier.flip', (6.0, 19, 9.0), (72.9, 27, 3.5), 0.55, dark, body)
        box('HANDLE_carrier.pull', (6.0, 18, 7.0), (-75.2, -21, 2.9), 0.45, dark, body)
        lock = (-80, 0, -1)
    if large:
        box('Carrier lock ear', (16, 1.0, 10), (lock[0], lock[1] - 0.8, lock[2]), mat=dark, parent=body)
    else:
        box('Carrier lock ear', (17, 14, 1.0), (lock[0], lock[1], lock[2] + 0.5), mat=dark, parent=body)
    screw(body, 'carrier.lock', lock, (180, 0, 0) if not large else (-90, 0, 0), 4.1, 3.3, alloy, True)
    empty('SLOT_carrier.drive', drivepos, parent=body)


def plug(kind, root, dark, alloy):
    ispsu = kind == 'psu'
    power = kind == 'power'
    w = 14.2 if ispsu else 24.0 if power else 13.2
    h = 9.6 if ispsu else 5.5
    handle = slab(
        'HANDLE_sataPlug.body',
        rounded(rect(0, 0, w + 1.2, h + 1.0), 0.75),
        0,
        14 if ispsu else 10.8,
        dark,
        root,
        0.35,
    )
    holes = []
    if ispsu:
        holes = [rect((col - 1) * 4.2, (row - 0.5) * 4.2, 2.7, 2.65) for col in range(3) for row in range(2)]
        box('Peripheral latch', (4.4, 1.6, 8), (0, -h / 2 - 1.2, 5), 0.25, dark, handle)
    else:
        a = w / 2 - 1.2
        holes = [[(-a, -1.65), (a, -1.65), (a, 1.72), (a - 1.5, 1.72), (a - 1.5, -0.10), (-a, -0.10)]]
    slab('Mating shell', rounded(rect(0, 0, w, h), 0.46), -2.45, 2.45, dark, handle, holes=holes)
    if kind == 'data':
        box('Spring latch', (6.5, 0.55, 8), (0, h / 2 + 0.48, 4.5), 0.18, alloy, handle)
    empty('CABLE_plug.out', (0, 0, 14 if ispsu else 10.8), parent=root)


def make(name):
    out, preview = parse_args()
    reset_scene()
    root = empty('PART_ROOT')
    dark = material('Black anodized', (0.066, 0.074, 0.079), 0.52, 0.39)
    alloy = material('Fastener steel', (0.26, 0.28, 0.30), 0.72, 0.3)
    ink = material('Drive label', (0.78, 0.80, 0.78), 0.12, 0.57)
    steel = material('Stamped steel', (0.53, 0.54, 0.55), 0.68, 0.33)
    gold = material('SATA contacts', (0.62, 0.43, 0.14), 0.62, 0.3)
    rubber = material('Grommet', (0.038, 0.04, 0.042), 0.08, 0.72)
    if name in DRIVES:
        disk(name, root, dark, ink, steel, alloy, gold)
    elif name.startswith('tray'):
        tray(name == 'tray35', root, dark, alloy, rubber)
    elif name in ('data', 'power', 'psu'):
        plug(name, root, dark, alloy)
    elif name == 'grommet':
        for z, r, t in [(-0.95, 6.2, 0.85), (-0.1, 4.15, 1.2), (1.1, 6.2, 0.9)]:
            slab(
                'Rubber isolation ring', circle(0, 0, r, 20), z, t, rubber, root, holes=[circle(0, 0, 2.0, 16)]
            )
    elif name.startswith('panel'):
        import north_xl_dimensions as xl
        import case_dimensions as std

        d = xl if name == 'panelxl' else std
        color = material('Side panel', (0.79, 0.80, 0.79) if d is xl else (0.042, 0.05, 0.056), 0.56, 0.4)
        # Origin at the center of the outer surface, oriented as the chassis slot.
        grip = slab(
            'HANDLE_steel.body',
            rounded(rect(0, 0, d.BODY_DEPTH - 1, d.BODY_HEIGHT - 1), 1.4),
            0,
            d.SKIN,
            color,
            root,
        )
        for k, y in enumerate((d.BODY_HEIGHT / 2 - 28, -d.BODY_HEIGHT / 2 + 28), 1):
            box('Captive tab', (1.1, 17, 9), (-d.BODY_DEPTH / 2 + 0.55, y, 4.5), mat=color, parent=grip)
            screw(root, 'steel.thumb' + str(k), (-d.BODY_DEPTH / 2, y, 6), (0, -90, 0), 4.0, 4, alloy, True)
    export_glb(out)
    render_preview(preview, (-0.8, 1.25, 0.9))
