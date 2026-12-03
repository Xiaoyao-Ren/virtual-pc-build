"""Drive envelopes in mm. Seagate 100807728 Rev.H §2.4, §3.4 figs 6–7, §6.2 table 12;
100817550 Rev.N §2.5, §3.4 fig 2 and DS1900 (ST2000DM008 column); Samsung 870 EVO data sheet.
North carrier folds, labels and fastener outlines are estimated from Fractal's exploded views.
Local XY is the drive footprint, +Z the cover side, +Y the connector end.
"""

from math import pi, cos, sin
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from eps_connector import peripheral_profile
from profiles import rect, rounded, slab, circle, label

DRIVES = {'870': (69.85, 100.0, 6.8), 'lm048': (69.85, 100.35, 7.0), 'dm008': (101.6, 146.99, 20.17)}
# 2.5 inch base threads: 61.72 mm span, 76.60 mm pitch, 14.00 mm from connector end.
BOTTOM = [(x, y) for x in (-30.86, 30.86) for y in (36.0, -40.6)]
# 3.5 inch side holes: 101.60 mm separation, 6.35 mm above the base.
SIDE_Y = [DRIVES['dm008'][1] / 2 - d for d in (28.50, 70.11, 130.10)]
SIDE = [(s, y) for s in (-1, 1) for y in (SIDE_Y[0], SIDE_Y[-1])]
DRIVE_LIFT = 0.45
PAD_Z = DRIVE_LIFT + 6.35


def screw(obj, name, p, rot, radius, length, steel, thumb=False, shoulder=0):
    axis = empty('Fastener datum ' + name, p, rot, obj)
    pivot = empty('PIVOT_' + name, parent=axis)
    rim = [
        (
            radius * (1 if not thumb or i % 2 else 0.91) * cos(pi * i / 16),
            radius * (1 if not thumb or i % 2 else 0.91) * sin(pi * i / 16),
        )
        for i in range(32)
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
    if shoulder:
        cylinder('Isolation shoulder', 2.08, shoulder, (0, 0, -shoulder / 2), mat=steel, parent=handle, sides=18)
    shaft = length - shoulder
    cylinder('6-32 thread' if shoulder else 'Shank', 1.74 if thumb or shoulder else 1.45, shaft,
             (0, 0, -shoulder - shaft / 2), mat=steel, parent=handle, sides=16)
    return pivot


def legend(text, pos, size, ink, root):

    label(text + ' legend', text, size, pos, ink, root)


def sata_key(pins, clearance=0):
    # Data's return is on +X; power's faces it on -X. The plug aperture
    # expands on every side of the male L, including its inside corner.
    half = (5.4 if pins == 7 else 10.8) - .18
    c = clearance
    contour = [(-half-c, -1.45-c), (half+c, -1.45-c), (half+c, 1.46+c),
               (half-1.14-c, 1.46+c), (half-1.14-c, -.34+c), (-half-c, -.34+c)]
    return contour if pins == 7 else [(-x, y) for x, y in reversed(contour)]


def contact_wafer(face, pins, dark, gold, rear=-2.4):
    nose = sata_key(pins)
    slab('L keyed wafer', nose, rear, -0.30 - rear, dark, face)
    for k in range(pins):
        box(
            'SATA contact', (0.60, 0.10, 1.7), ((k - (pins - 1) / 2) * 1.27, -1.46, -1.3), mat=gold, parent=face
        )

        box('Contact leading edge', (0.60, 0.24, 0.15),
            ((k - (pins - 1) / 2) * 1.27, -1.35, -0.34), mat=gold, parent=face)


def board_port(root, number, position, side, dark, gold, silk):
    face = empty('SLOT_mb.sata' + str(number), position, (90, 0, 90) if side else (0, 0, 180), root)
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
    if kind == 'dm008':
        # The two side castings end against a solid core behind each blind bore.
        wall = 4.2
        grip = slab('HANDLE_drive.body', rect(0, -2.7, w-2*wall, l-5.4), 0, h-1, dark, root)
        for side in (-1, 1):
            face = empty('Drive side casting', (side*w/2, 0, 0), (0, 90*side, 0), grip)
            slab('Tapped casting', rounded(rect(-side*(h-1)/2, -2.7, h-1, l-5.4), .6),
                 -wall, wall, dark, face, holes=[circle(-side*6.35, y, 1.88, 18) for y in SIDE_Y])
    else:
        grip = slab('HANDLE_drive.body', outline, 0, h - 1, dark, root, 0.45)
    for x in (-w / 2 + 2.9, w / 2 - 2.9):
        box('Side casting', (5.8, 5.8, h - 1), (x, l / 2 - 2.9, (h - 1) / 2), 0 if kind == 'dm008' else 0.38, dark, grip)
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
    # Datum B is left of the drive centre when facing the connector (+Y).
    datum = 20.68 if kind == 'dm008' else 4.80
    receiver(root, (datum - 13.30, l / 2, 3.0), 7, dark, gold)
    receiver(root, (datum + 7.90, l / 2, 3.0), 15, dark, gold)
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
            holes = []
            for y in (SIDE_Y[0], SIDE_Y[-1]):
                holes.extend([circle(-sign * PAD_Z, y, 4.35), circle(-sign * PAD_Z, y+9, 6.35),
                              rect(-sign * PAD_Z, y+4.5, 8.5, 9)])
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
            empty('SLOT_carrier.pad' + str(k), (s * 53, y, PAD_Z), (0, s * 90, 0), body)
            screw(body, 'carrier.fix' + str(k), (s * 54.5, y, PAD_Z), (0, s * 90, 0),
                  4.0, 6.3, alloy, shoulder=3.55)
        drivepos = (0, 0, DRIVE_LIFT)
        box('HANDLE_carrier.pull', (21, 3, 7), (28, 76, 5), 0.6, dark, body)
        # A-bay datum sits 6 mm above the outer floor. The inner face is 1.2 mm higher.
        floor = -4.8
        box('Lock ear return', (17, 1, -floor), (44, 74, floor/2), mat=dark, parent=body)
        for x in (-38, 38):
            box('Floor hook return', (9, 1, -floor), (x, -73, floor/2), mat=dark, parent=body)
            box('Floor locating foot', (9, 6, 1), (x, -75.5, floor+.5), mat=dark, parent=body)
        lock = (44, 81, floor + 1)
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
        box('HANDLE_carrier.pull', (6.0, 18, 7.0), (75.2, -21, 2.9), 0.45, dark, body)
        # This plate is rotated 180 degrees in both chassis: +X is the rear screw side.
        for y in (-32, 32):
            box('Locating tongue', (8, 9, 1), (-77, y, -1.5), mat=dark, parent=body)
            box('Hooked tip', (1, 9, 3), (-80.5, y, -2.5), mat=dark, parent=body)
        lock = (80, 0, -1)
    footprint = rect(lock[0], lock[1] - (2 if large else 0), 17, 18 if large else 14)
    slab('Carrier lock ear', rounded(footprint, 1.5), floor if large else -1, 1, dark, body,
         holes=[circle(lock[0], lock[1], 1.95, 16)])
    screw(body, 'carrier.lock', lock, (0, 0, 0) if large else (180, 0, 0), 4.1, 3.3, alloy, True)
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
    if ispsu:
        # Six independent noses enter the six RMx cells. Axial shoulder at z=0.
        for col in range(3):
            for row in range(2):
                x, y = (col-1)*4.2, (row-.5)*4.2
                slab('Peripheral nose', peripheral_profile(x, y, 2.74, col, row), -7.5, 7.5,
                     dark, handle, holes=[rect(x, y, 1.57, 1.57)])
                if (col, row) != (1, 1):
                    slab('Peripheral crimp', rect(x, y, 1.51, 1.51), -7.15, 6.9, alloy, handle,
                         holes=[rect(x, y, 1.02, 1.02)])
        box('Peripheral latch', (4.2, .8, 12), (0, -6.35, 1.2), 0, dark, handle)
        box('Peripheral latch bridge', (4.2, 1.8, 2), (0, -5.65, 6.5), 0, dark, handle)
        box('Peripheral latch hook', (4.2, .7, .8), (0, -5.94, -4.8), 0, dark, handle)
    else:
        slab('Mating shell', rounded(rect(0, 0, w, h), .46), -2.45, 2.45, dark, handle,
             holes=[sata_key(15 if power else 7, .24)])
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
        for z, r, t in [(-1.5, 6.2, .93), (-.57, 4.12, 1.14), (.57, 6.2, .93)]:
            slab(
                'Rubber isolation ring', circle(0, 0, r, 20), z, t, rubber, root, holes=[circle(0, 0, 2.16, 16)]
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
        for x in (-d.BODY_DEPTH*.32, 0, d.BODY_DEPTH*.32):
            box('Lower locating hem', (32, 1, 5), (x, -d.BODY_HEIGHT/2+1.7, 2.8), 0, color, grip)
            box('Lower locating tongue', (24, 3.8, 1), (x, -d.BODY_HEIGHT/2+.45, 4.8), 0, color, grip)
        for k, y in enumerate((d.BODY_HEIGHT / 2 - 28, -d.BODY_HEIGHT / 2 + 28), 1):
            box('Captive tab', (1.1, 17, 9), (-d.BODY_DEPTH / 2 + 0.55, y, 4.5), mat=color, parent=grip)
            screw(root, 'steel.thumb' + str(k), (-d.BODY_DEPTH / 2, y, 6), (0, -90, 0), 4.0, 4, alloy, True)
    export_glb(out)
    render_preview(preview, (-0.8, 1.25, 0.9))
