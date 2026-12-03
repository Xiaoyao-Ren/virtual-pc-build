"""TUF GAMING Z790-PLUS WIFI DDR5, ASUS E21279 figs. 1-2, 2-2, 2-19 and 2-21.
Connector centres scaled from the 244 × 305 mm drawing. Armour is simplified.
"""

import sys
from pathlib import Path
from math import cos, pi, radians, sin

sys.path.insert(0, str(Path(__file__).resolve().parent))
import motherboard_am5_atx as b
from motherboard_am5_atx import (
    at,
    island,
    root,
    box,
    cylinder,
    empty,
    mm,
    material,
    rect,
    rounded,
    slab,
    circle,
    label,
    flat,
    black,
    gray,
    alloy,
    iron,
    steel,
    gold,
    silk,
    ochre,
    case,
)
from lga1700 import IHS_TOP, KEYS

CX, ROW, SEAT = 128, 82.5, 4.35


def intel_socket():
    mount = island('LGA1700 socket', CX, ROW)
    # The stock ILM reinforcement stays on the back when the user adds the
    # Corsair bracket. The shallow stamped margins pass under its raised frame.
    stock = slab(
        'Factory ILM backplate',
        rounded(rect(0, 0, 47, 67), 3),
        -0.31,
        0.28,
        alloy,
        mount,
        0.05,
        holes=[rounded(rect(0, 0, 21, 30), 2)]
        + [circle(x, y, 1.45, 14) for x in (-20.3, 20.3) for y in (-30.5, 30.5)],
    )
    slab(
        'Pressed reinforcement rib',
        rounded(rect(0, 0, 42, 46), 4),
        -1.05,
        0.75,
        steel,
        stock,
        0.12,
        holes=[rounded(rect(0, 0, 22, 31), 2)],
    )
    slot = empty('SLOT_mb.cpuSocket', (0, 0, SEAT), parent=mount)
    slot['packageMm'] = [37.5, 45]
    for side,x in [('E', 39), ('W',-39)]:
        empty('SLOT_mb.cooler.bracket'+side,(x,0,1.68+8.5+.012),(0,0,0 if x>0 else 180),mount)
    empty('SLOT_mb.cooler.spacers',(0,0,1.68),parent=mount)
    empty('SLOT_mb.aioBackplate', parent=mount)
    empty('SLOT_mb.aioStandoffs', (0, 0, 1.68), parent=mount)
    empty('SLOT_mb.cooler.tower', (0, 0, SEAT + IHS_TOP), parent=mount)
    slab(
        'Socket frame',
        rounded(rect(0, 0, 49.6, 72), 1.8),
        1.6,
        1.3,
        alloy,
        mount,
        0.23,
        holes=[rect(0, 0, 38.6, 46.1)],
    )
    slab(
        'Black LGA insulator',
        rounded(rect(0, 0, 43, 52), 1.2),
        1.6,
        3.8,
        black,
        mount,
        0.15,
        holes=[rounded(rect(0, 0, 37.85, 45.35), 0.3)],
    )
    pins = []
    for row in range(47):
        for col in range(39):
            x, y = (col - 19) * 0.87, (row - 23) * 0.89
            if abs(x) < 5 and abs(y) < 9:
                continue
            pins.append(
                [
                    (x - 0.23, y - 0.22, 3.85),
                    (x + 0.18, y - 0.2, 3.85),
                    (x + 0.26, y + 0.2, SEAT),
                    (x - 0.16, y + 0.22, SEAT),
                ]
            )
    b.patches('LGA contacts', pins, gold, mount)
    box('Contact carrier', (36.9, 44.3, 1.25), (0, 0, 3.04), mat=black, parent=mount)
    for x, y in KEYS:
        box('Package key', (1.33, 1.32, 1.05), (x, y, SEAT + 0.47), 0.16, black, mount)
    flat('Socket pin one', [[(-21.8, -25.5), (-18.4, -25.5), (-21.8, -22.1)]], 5.43, ochre, mount)
    for x in (-20.3, 20.3):
        for y in (-30.5, 30.5):
            b.screw(x, y, 3, 2.8, mount)

    # Reverse the hinge from the AM5 reference: the hinge and lever grip point
    # to the PCIe side; the lever axle is on the EPS side.
    mech = empty('Intel ILM motion frame', rot_deg=(0, 0, 180), parent=mount)
    hinge, level = 31.3, 6.37
    plate = empty('PIVOT_mb.socket.plateOpen', (0, hinge, level), parent=mech)
    # Estimated first contact between the cover underside and the near edge of the IHS.
    plate['restingDeg'], plate['restingBareDeg'] = -6.4, 0
    edge = [
        (-22, 27),
        (-9, 27),
        (-8, 32),
        (8, 32),
        (9, 27),
        (22, 27),
        (22, -24),
        (18, -27),
        (7, -27),
        (6, -31),
        (-6, -31),
        (-7, -27),
        (-18, -27),
        (-22, -24),
    ]
    throat = [
        (-17, 20),
        (17, 20),
        (17, 7),
        (15.65, 5.6),
        (15.65, -5.6),
        (17, -7),
        (17, -20),
        (-17, -20),
        (-17, -7),
        (-15.65, -5.6),
        (-15.65, 5.6),
        (-17, 7),
    ]

    def local(points):
        return rounded([(x, y - hinge) for x, y in points], 0.8)

    slab('HANDLE_mb.socket.plate', local(edge), 0, 0.85, steel, plate, 0.13, holes=[local(throat)])
    cylinder('Hinge barrel', 1.1, 31, (0, 0, 0), (0, 90, 0), steel, plate)
    for x in [-16, 16]:
        box('Hinge bearing', (3, 4, 4.7), (x, hinge, 4.65), 0.8, alloy, mech)
    lift = empty('PIVOT_mb.socket.coverRaised', (0, -hinge, 0), parent=plate)
    store = empty('PIVOT_mb.socket.coverStored', parent=lift)
    cap = slab(
        'HANDLE_mb.socket.storeCover', rounded(rect(0, 0, 38.6, 48), 1.4), 0.86, 2.1, black, store, 0.24
    )
    label('Cover legend', 'LGA1700', 3.3, (-9, 1, 3.02), black, cap)
    for y in (-18, 17):
        for i in range(3):
            box('Moulded ribs', (20, 0.5, 0.37), (0, y + 0.9 * i, 3.12), 0.12, black, cap)
    yaw = empty('PIVOT_mb.socket.leverUnhook', (0, -34.8, 7.85), parent=mech)
    lever = empty('PIVOT_mb.socket.leverOpen', parent=yaw)
    b.bent_rod(
        [
            (10, 0, 0),
            (6, 0, 0),
            (4.5, 5.2, 1.1),
            (-4.5, 5.2, 1.1),
            (-6, 0, 0),
            (-25.6, 0, 0),
            (-27.0, 1.8, 0),
            (-27, 58, -0.6),
            (-28, 67, -0.2),
            (-30, 72, 0.5),
            (-26, 75, 0.8),
            (-22, 70, 0.8),
        ],
        0.92,
        lever,
    )
    box('Lever journal', (24, 3.2, 3.3), (8, -34.8, 5.9), 0.45, alloy, mech)
    box('Retention tab stem', (2.3, 4, 6.5), (-23, 26, 5.6), 0.34, alloy, mech)
    box('Lever catch', (6.6, 4, 1.5), (-25.8, 26, 8.95), 0.28, alloy, mech)
    sleeve = empty('PIVOT_mb.socket.leverSleeve', (-27, 36, -0.4), parent=lever)
    # The opening clears the wire sideways along the full grip length.
    # The mouth and wall thickness are teaching-model estimates.
    angles = [radians(70 + i * 220 / 24) for i in range(25)]
    profile = [(r * cos(a), r * sin(a)) for r, arc in [(1.6, angles), (1.04, reversed(angles))] for a in arc]
    tube = slab(
        'HANDLE_mb.socket.leverSleeve',
        profile,
        -12,
        24,
        gray,
        sleeve,
        0.12,
    )
    tube.rotation_euler.x = pi / 2


def rear_io():
    face = empty('Integrated shield datum', at(-case.BOARD_REAR, case.IO_ROW), (90, 0, -90), root)
    apertures = []

    def mouth(title, shape, outer, lining, depth=8):
        apertures.append(shape)
        slab(title + ' sleeve', outer, -depth, depth - 0.5, steel, face, holes=[shape])
        slab(title + ' lining', outer, -depth - 0.5, 0.48, lining, face)

    u = -case.TOP_CAN_ROW_OFFSET
    for title, v, shape in [
        ('HDMI', 10.7, case.hdmi_profile(0.25)),
        ('DP', 24.5, [(-8, 2.6), (-8, -0.6), (-6, -2.6), (8, -2.6), (8, 2.6)]),
    ]:
        mouth(title, [(x + u, y + v) for x, y in shape], rect(u, v, 17.4, 6.6), black)
        slab(title + ' tongue', rect(u, v + 0.4, 11.3, 0.69), -7.9, 5.9, black, face)
    empty('SLOT_mb.dp', (u, 24.5, case.IO_SHEET / 2), parent=face)
    empty('SLOT_mb.hdmi', (u, 10.7, case.IO_SHEET / 2), parent=face)
    blue = material('USB 5 Gbps insert', (0.05, 0.29, 0.43))
    teal = material('USB 10 Gbps insert', (0.04, 0.39, 0.36))
    for x, heights, lining in [(-38, [18, 27], blue), (-16, [10.5, 19.5], blue), (5, [10.5, 19.5], teal)]:
        for y in heights:
            mouth('USB A', rect(x, y, 12.4, 4.7), rect(x, y, 14.2, 6.2), black)
            slab('USB A tongue', rect(x, y - 0.75, 10.1, 1.1), -7.9, 6.1, lining, face)
    for x in [-38, 24]:
        mouth('USB C', rounded(rect(x, 9.9, 8.6, 3.15), 1.3), rounded(rect(x, 9.9, 10.1, 4.65), 1.55), black)
        slab('USB C tongue', rect(x, 9.9, 6.7, 0.53), -5.7, 4.2, gray, face)
    mouth('2.5 GbE', rect(5, 30.4, 14, 10.2), rect(5, 30.4, 16.3, 12.1), black)
    # Fig. 1-2 places the Wi-Fi and audio cans at board rows 114/133 mm.
    # The audio stack ends at 145.5 mm, ahead of the C screw at row 164.
    for y in [13, 35]:
        apertures.append(circle(34, y, 3.32))
        slab(
            'Antenna bulkhead', circle(34, y, 3.25, 6), -0.45, 3.8, gold, face, holes=[circle(34, y, 1.3, 12)]
        )
    for x, y, rgb in [
        (47, 35, (0.76, 0.32, 0.06)),
        (59, 35, (0.13, 0.43, 0.74)),
        (47, 23, (0.03, 0.03, 0.03)),
        (59, 23, (0.31, 0.61, 0.12)),
        (59, 11, (0.71, 0.25, 0.46)),
    ]:
        apertures.append(circle(x, y, 3.45))
        slab(
            'Audio jack',
            circle(x, y, 3.42),
            -3,
            3.7,
            material('Audio jack finish', rgb),
            face,
            holes=[circle(x, y, 1.83)],
        )
    mouth('Optical S-PDIF', rect(47, 11, 8, 8), rect(47, 11, 9.4, 9.4), black)
    slab(
        'Integrated I-O shield',
        rect(0, case.IO_CENTER, case.IO_SPAN - 2 * case.IO_MARGIN, case.IO_HEIGHT - 2 * case.IO_MARGIN),
        -case.IO_SHEET / 2,
        case.IO_SHEET,
        iron,
        face,
        holes=apertures,
    )
    # Grounded stamped cans span the rear overhang and terminate on the PCB.
    # Leave the forward 8 mm hollow so the mating HDMI plug can enter the sleeve.
    for x, width, height in [
        (u, 18, 27),
        (-38, 16.5, 30),
        (-16, 16.5, 21.8),
        (5, 18.4, 37),
        (24, 13, 11.8),
        (34, 13, 40.3),
        (53, 25, 40.3),
    ]:
        slab(
            'I-O grounded can',
            rect(x, case.PCB_THICK + height / 2, width, height),
            -38,
            29.4,
            steel,
            face,
            0.38,
        )
    hood = island('TUF I-O armour', 17, 79)
    slab(
        'I-O shroud',
        [(-17, -69), (6, -69), (16, -57), (16, 67), (10, 73), (-17, 73)],
        19,
        3.6,
        iron,
        hood,
        0.5,
    )
    label('Shroud marking', 'TUF GAMING', 5.1, (-4, -28, 22.62), silk, hood, (0, 0, 90))


def storage():
    # M.2_1 points from x=44 mm towards the right-hand 2280/22110 posts.
    # Group the connector, latch, pad and moving spreader in one rotated frame.
    prior = set(root.children)
    b.m2_socket()
    b.m2_heatsink(intel=True)
    additions = set(root.children) - prior
    old = b.Vector(tuple(map(mm, at(153, 161))))
    new = b.Vector(tuple(map(mm, at(44, 161))))
    frame = empty('M.2_1 left connector frame', parent=root)
    frame.rotation_euler.z = pi
    frame.location = (new.x + old.x, new.y + old.y, 0)
    for obj in additions:
        obj.parent = frame
    # M.2_2 is bare. Its left-facing mouth and the 2242/2260/2280 rings
    # remain visible above the one long M.2_3/4 cover.
    mouth = island('M.2_2 exposed socket', 165, 236)
    box('M.2_2 floor', (5.4, 22.3, 1.1), (0, 0, 2.15), .15, black, mouth)
    box('M.2_2 roof', (5.4, 22.3, 1), (0, 0, 4.65), .15, gray, mouth)
    box('M.2_2 back', (1.2, 22.3, 2), (2.1, 0, 3.45), .15, black, mouth)
    for length in (42, 60, 80):
        slab('M.2_2 fixing ring', circle(-length, 0, 3), 1.62, 2.1, steel, mouth,
             holes=[circle(-length, 0, 1.4)])
        label('M.2 length', '22' + str(length), 1.65, (-length-2.5, -5.2, 1.72), silk, mouth)
    for x in (143, 155):
        box('Additional M.2 connector', (5.4, 22.3, 3.3), at(x, 264, 3.25), .32, black, root)
    cover = island('Chipset M.2 cooling', 125, 264)
    slab('Aluminium heat spreader', rounded(rect(0, 0, 212, 19), 2), 2.5, 5.1, iron, cover, .38)
    flat('Machined stripes', [rect(0, u, 205, .45) for u in (-7, -5.6, 5.8)], 7.61, alloy, cover)
    pch = island('Z790 chipset heatsink', 201, 215)
    outline = [(-20, -19), (-14, -24), (17, -24), (22, -16), (22, 20), (16, 24), (-19, 24)]
    slab('PCH cooler', outline, 2.3, 8.6, iron, pch, 0.62)
    for i in range(5):
        u = -17 + i * 2
        flat('Chipset groove', [[(u, -18), (u + 0.7, -18), (u + 9, 19), (u + 8.3, 19)]], 10.93, alloy, pch)
    label('PCH marking', 'TUF', 6, (-1, -5, 10.95), ochre, pch)
    for number, (x, row, side) in enumerate([(243.6, 190, True), (243.6, 206, True),
                                              (177.5, 300, False), (194.7, 300, False)], 1):
        b.board_port(root, number, at(x, row, 5.45 if side else 8.5), side, black, gold, silk)


b.board_blank(CX, ROW, 39, 39, alternate_pitch=75)
intel_socket()
for name, x, col in [('A1', 181, black), ('A2', 190, gray), ('B1', 199, black), ('B2', 208, gray)]:
    b.dimm_slot(name, x, col, 85.7)
rear_io()
b.vrm()
for n, x in [(1, 72), (2, 52)]:
    eps = b.power_connector('ATX_12V_' + str(n), x, 7.2, 4, True)
    empty('SLOT_mb.atx12v' + str(n), (0, 0, 3.35), parent=eps)
atx = b.power_connector('ATX_PWR', 235.4, 85.3, 12, False)
empty('SLOT_mb.atxPwr', (0, 0, 3.35), parent=atx)
b.pcie('PCIEX16_1', case.PCIE_ROW, 90, True)
for name, row, length in [
    ('PCIEX1(G3)_1', 203, 24),
    ('PCIEX4(G4)', 224, 38),
    ('PCIEX1(G3)_2', 244, 24),
    ('PCIEX16(G4)', 284, 90),
]:
    b.pcie(name, row, length, False)
# The press pad lies between B2 and the 19-pin USB header. Its arm turns
# toward the top slot tail at the round fulcrum (ASUS component-side photo).
release = island('PCIe Slot Q-Release', 224, 154)
arm = [(-2.9, 3), (3.5, 3), (3.5, -30.8), (-80, -30.8), (-80, -25.2), (-6.5, -25.2), (-2.9, -21)]
slab('Q-Release linkage', rounded(arm, .8), 2.1, 2.6, black, release)
cylinder('Linkage pivot', 4.6, 3.2, (0, -10.4, 6.1), mat=black, parent=release)
pad = slab('HANDLE_mb.pcieRelease', rounded(rect(0, 0, 7.4, 14.4), .8), 4.8, 3.9, gray, release)
for y in (-3.8, 0, 3.8):
    flat('Moulded arrow', [[(-2.8, y+1.8), (0, y-.8), (2.8, y+1.8),
                            (2.8, y+.5), (0, y-2.1), (-2.8, y+.5)]], 8.72, black, pad)
label('Q-Release marking', 'Q-RELEASE', 1.65, (-70, -28.7, 4.72), silk, release)
storage()
b.board_controllers(led_layout=[(205, 5.5), (208, 5.5), (211, 5.5), (214, 5.5)])
battery = island('CMOS cell', 27, 216)
cylinder('Cell holder', 11.2, 3.5, (0, 0, 3.35), mat=black, parent=battery)
cylinder('CR2032', 10, 2.2, (0, 0, 5.7), mat=steel, parent=battery)
label('Coin cell positive', '+', 5, (-1.3, -1.5, 6.83), gray, battery)
label('Board model', 'TUF GAMING Z790-PLUS WIFI', 4.7, at(64, 197, 1.72), silk, root)
label('Socket legend', 'LGA1700', 2.8, at(92, 124, 1.72), silk, root)
b.add_headers(
    root, at, black, steel, gold, silk, usb3=('U32G1_78', 236, 145), usbc=('U32G2_C9', 236, 123), panel_x=229
)
b.fan_headers(
    [
        ('CPU_FAN', 142, 4, 0),
        ('AIO_PUMP', 153, 4, 0),
        ('CPU_OPT', 225, 4, 0),
        ('CHA_FAN1', 96, 143, -90),
        ('CHA_FAN2', 83, 300, 180),
        ('CHA_FAN3', 163, 300, 180),
        ('CHA_FAN4', 209, 300, 180),
    ]
)
b.finish_board({'ATX_12V_1 keyed shroud', 'ATX_12V_2 keyed shroud'})
