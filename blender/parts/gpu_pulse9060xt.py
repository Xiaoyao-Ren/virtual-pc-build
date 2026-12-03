"""Sapphire PULSE RX 9060 XT 16 GB, 11350-03-20G, measured from Sapphire's dimension drawing."""
import sys
from math import cos, hypot, pi, sin
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import case_dimensions as d
from common import cylinder, material, parse_args, reset_scene
from graphics_card import auxiliary_power, circuit_board, export_card, fan_rotor, mounting_frames, plate_x, rear_bracket
from profiles import circle, label, mesh_object, patches, rect, rounded, slab

out, preview = parse_args()
reset_scene()
seat, card, face = mounting_frames()
pcb = material('Dark FR4 board', (.033, .040, .037), .12)
steel = material('Nickel plated I-O', (.50, .53, .55), .79, .30)
fin = material('Aluminium fins', (.39, .43, .46), .82, .32)
metal = material('Graphite metal backplate', (.065, .070, .075), .60, .39)
shell = material('Graphite PULSE shroud', (.049, .050, .056), .22, .4)
facet = material('Raised charcoal mouldings', (.072, .073, .079), .26, .40)
black = material('Black keyed nylon', (.021, .024, .028), .05, .43)
rotor = material('Black axial fan blades', (.038, .040, .046), .20, .34)
red = material('PULSE crimson print', (.67, .012, .018), .20, .40)
silver = material('Silver spun hub cap', (.64, .65, .66), .85, .28)
white = material('White print', (.81, .82, .83), .08, .45)
gold = material('Gold edge contacts', (.86, .56, .15), .78, .29)
keep = {'PCIe gold fingers', 'PCIe 8 pin receptacle', 'Flow-through backplate', 'Dual fan shroud'}

# At the I/O plane x=plate_x. The casing is 240 x 111.25 x 46.08 mm.
tail = plate_x + 240
low, high = 12.75, 124
back, front = -3.5, 42.58
fan_x = (plate_x + 62.8, plate_x + 179)
fan_h = 68
power_x = plate_x + 140.5
outer = [(plate_x+2, low+3), (plate_x+5, low), (tail-3, low), (tail, low+3),
         (tail, high-2), (tail-1.4, high), (plate_x+3.5, high), (plate_x+2, high-2)]


def stroke(name, path, width, z, mat, reverse=False):
    """Flat strips for the printed graphics. Extend joints across the next segment."""
    quads = []
    for (x, h), (u, v) in zip(path, path[1:]):
        dx, dy = u-x, v-h
        length = hypot(dx, dy)
        nx, ny = -.5*width*dy/length, .5*width*dx/length
        points = [(x-nx, h-ny, z), (u-nx, v-ny, z), (u+nx, v+ny, z), (x+nx, h+ny, z)]
        quads.append(points[::-1] if reverse else points)
    patches(name, quads, mat, face)


def backplate():
    # Clipped throat around the board power socket, plus a large open window
    # beyond the PCB. The diagonal braces in the window are actual metal.
    profile = [*outer[:6], (169, high), (169, 110), (164, 104),
               (139, 104), (134, 110), (134, high), *outer[6:]]
    window = [(185, 28), (192, 21), (230, 21), (237, 28),
              (237, 105), (229, 112), (193, 112), (185, 104)]
    small = rounded(rect(81, 113, 85, 5.5), 2.0)
    screws = [(26, 22), (26, 114), (242, 22), (242, 114), (81, 28), (124, 28),
              (81, 65), (124, 65), (102, 17), (178, 83)]
    slab('Flow-through backplate', profile, back, 1.9, metal, face, .15,
         holes=[window, small, *[circle(x, h, 2.35, 12) for x, h in screws]])
    for x, h in screws:
        cylinder('Recessed backplate fastener', 2.15, .45, (x, h, back+.30),
                 mat=black, parent=face, sides=12)
    for x1, h1, x2, h2 in [(185, 61, 230, 112), (185, 44, 237, 99),
                            (194, 21, 237, 66), (211, 21, 237, 48)]:
        slab('Window diagonal brace', [(x1, h1+2), (x1, h1-1), (x2, h2-2), (x2, h2+1)],
             back, 1.9, metal, face)
    for x in range(43, 119, 12):
        slab('Small vent rib', [(x, 116), (x+3, 116), (x+8, 110), (x+5, 110)], back, 1.9, metal, face)
    stroke('Backplate pulse trace', [(105, high), (125, 102), (118, 87), (146, 101),
                                    (133, 73), (141, 78), (128, 51), (166, 72),
                                    (162, 62), (189, low)], 1.65, back-.015, red, True)
    for name, caption, size, loc in [
        ('Radeon print', 'AMD', 12, (23, 58, back-.02)),
        ('Radeon print', 'RADEON', 7, (23, 69, back-.02)),
        ('PULSE print', 'PULSE', 8, (43, 103, back-.02)),
    ]:
        label(name, caption, size, loc, white, face, (180, 0, 0))


def heatsink():
    # The leading fins start behind the output cans; the pocket under the
    # eight-pin socket leaves room for its floor, clip and cable head.
    for x in range(15, int(tail)-2, 2):
        top = 95 if power_x-14 < x < power_x+14 else 117
        inner = 13.3 if x <= plate_x+8 else 4.2
        slab('Fin stack', rect(x, (top+20)/2, .43, top-20), inner, 29-inner, fin, face)
    for h in (41, 87):
        cylinder('Nickel heat pipe', 2.6, 229, (132, h, 12), (0, 90, 0), fin, face, sides=12)


def fan(cx, number):
    pivot = fan_rotor(face, number, (cx, fan_h, 36.8))
    cylinder('Motor hub', 13.8, 5.4, (0, 0, 0), mat=rotor, parent=pivot)
    cylinder('Red hub surround', 13.25, .45, (0, 0, 2.85), mat=red, parent=pivot)
    cylinder('Silver hub cap', 12.1, .28, (0, 0, 3.2), mat=silver, parent=pivot)
    label('Hub print', 'PULSE', 4.75, (-7.4, -1.7, 3.36), black, pivot)
    for i in range(7):
        vertices = []
        for j in range(11):
            t = j/10
            radius = 12.7 + 32.7*t
            lead = i*2*pi/7 + 1.12*t*t - .20*t
            chord = .55 + .30*sin(t*pi) - .22*t**4
            for f in (0, .5, 1):
                a = lead + chord*f
                vertices.append((radius*cos(a), radius*sin(a),
                                 2.8-6.4*f+1.4*sin(pi*f)+.55*sin(pi*t)))
        faces = [(3*j+k, 3*j+3+k, 3*j+4+k, 3*j+k+1) for j in range(10) for k in range(2)]
        blade = mesh_object('Swept fan blade', vertices, faces, rotor, pivot)
        for polygon in blade.data.polygons:
            polygon.use_smooth = True
        blade.modifiers.new('Blade thickness', 'SOLIDIFY').thickness = .00065


def shroud():
    openings = [circle(x, fan_h, 46.45, 72) for x in fan_x]
    slab('Dual fan shroud', rounded(outer, 1), 30, front-30-.17, shell, face, .25, holes=openings)
    panels = [
        [(14,122.5),(79,122.5),(112,90),(107,85),(73,118),(14,118)],
        [(15,45),(104,45),(117,33),(162,33),(169,39),(249,39),(249,45),(15,51)],
        [(18,14),(92,14),(102,23),(172,23),(183,14),(225,14),(246,35),(242,35),(221,18),
         (185,18),(174,27),(99,27),(88,18),(18,18)],
        [(92,121.5),(181,121.5),(171,111),(104,111)],
    ]
    for poly in panels:
        slab('Moulded shroud facets', poly, front-.17, .17, facet, face, holes=openings)
    accents = [[(15,113),(42,113),(47,108)],[(104,106),(137,106),(149,94)],
               [(123,77),(145,54),(151,54)],[(209,113),(225,113),(248,89)],
               [(236,68),(247,58),(238,49),(236,49)]]
    for path in accents:
        stroke('Crimson shroud graphic', path, .52, front-.145, red)
    # Edge branding is visible after horizontal installation in a tower.
    for text, x in [('SAPPHIRE', 108), ('RADEON', 211)]:
        label('Edge lettering', text, 5.25, (x, high+.012, 39), red, face, (-90, 0, 0))
    for number, x in enumerate(fan_x, start=1):
        fan(x, number)


circuit_board(face, pcb, gold, [(178, 10), (183, 16), (183, 103), (164, 103),
                                (163, 100), (140, 100), (140, 110), (plate_x+2, 110)])
row = -d.PCI_PCB_OFFSET-d.PCI_PITCH
vents = [[(row-7, h), (row+6, h+8), (row+6, h+14), (row-7, h+6)] for h in (15, 35, 55, 75, 95)]
rear_bracket(card, seat, keep, steel, fin, black, pcb, [('hdmi', 22), ('hdmi2', 53), ('dp', 85)], vents)
backplate()
heatsink()
shroud()
auxiliary_power(card, seat, steel, black, power_x, -6, 110.5, backplate_latch=True)
export_card(out, preview, seat, keep, 91, high-2.7, 1.35, -front+1.95)
