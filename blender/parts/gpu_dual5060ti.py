"""Dual-fan RTX 5060 Ti. X runs from rear I/O to the tail; Blender Z is insertion height."""
import sys
from math import cos, pi, sin
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import case_dimensions as d
from common import cylinder, material, parse_args, reset_scene
from graphics_card import auxiliary_power, circuit_board, export_card, fan_rotor, mounting_frames, plate_x, rear_bracket
from profiles import circle, mesh_object, patches, rect, rounded, slab

out, preview = parse_args()
reset_scene()
seat, card, face = mounting_frames()
pcb = material('Charcoal PCB', (.035, .052, .049), .15)
alloy = material('Graphite backplate', (.115, .135, .15), .7, .36)
steel = material('Bright stamped steel', (.51, .56, .60), .79, .27)
fin = material('Heatsink aluminium', (.33, .37, .40), .80, .36)
shell = material('Anthracite shroud', (.055, .063, .075), .22, .37)
trim = material('Brushed shroud trim', (.165, .182, .20), .60, .33)
black = material('Black nylon', (.022, .025, .029), .04, .45)
fan = material('Rotor graphite', (.073, .084, .094), .19, .36)
gold = material('Edge gold', (.86, .56, .15), .78, .29)
keep = {'PCIe gold fingers', 'PCIe 8 pin receptacle'}


def cooling():
    # Axial fan openings expose the fin stack. The tail vent is open through
    # the backplate beyond the shorter PCB.
    outline = [(14, 18), (19, 11.5), (214, 11.5), (229, 24), (229, 106),
               (216, 117.5), (18, 117.5), (14, 112)]
    vents = [[(197+i, 37), (200+i, 37), (212+i, 86), (209+i, 86)] for i in (0, 5, 10)]
    fixings = [(x, h) for x in (26, 104, 142, 186, 216) for h in (20, 107)]
    bores = [circle(x, h, 2.05, 12) for x, h in fixings]
    slab('Slotted backplate', outline, -3.5, 2, alloy, face, .35, holes=vents+bores)
    for x, h in fixings:
        cylinder('Backplate fastener', 1.9, .55, (x, h, -3.22), mat=black, parent=face, sides=12)
    # Lower rail is high enough to clear the motherboard chipset and slot latch.
    for x in range(16, 226, 3):
        top = 109.5 if x < 216 else 104.5
        if 163 <= x <= 185:
            top = 101  # notch immediately under the eight-pin socket
        # The leading fins end behind the row of metal output sockets.
        inner = 13.2 if x <= plate_x+8 else 5
        slab('Cooling fin', rect(x, (top+18.5)/2, .7, top-18.5), inner, 34-inner, fin, face)
    for h in (37, 87):
        cylinder('Heat pipe', 2.1, 203, (120, h, 13), (0, 90, 0), fin, face, sides=12)
    centers = (67, 174)
    slab('Dual fan shroud', rounded(outline, 2), 34, 12, shell, face, .35,
         holes=[circle(x, 65, 44, 64) for x in centers])
    for number, x in enumerate(centers, start=1):
        pivot = fan_rotor(face, number, (x, 65, 42))
        slab('Machined fan surround', circle(x, 65, 46, 64), 46.0, .5, trim, face,
             holes=[circle(x, 65, 44, 64)])
        cylinder('Motor hub', 13, 6.2, (0, 0, 0), mat=fan, parent=pivot)
        cylinder('Axle cap', 8.3, .45, (0, 0, 3.2), mat=black, parent=pivot)
        slab('Blade tip ring', circle(0, 0, 43, 64), -2, 3.1, fan, pivot,
             holes=[circle(0, 0, 42.3, 64)])
        slab('Hub trim', circle(0, 0, 12.0, 36), 3.1, .25, trim, pivot,
             holes=[circle(0, 0, 11.1, 36)])
        for i in range(9):
            # Each section twists from the high leading edge to the low trailing
            # edge. The outer ring connects the blade tips, as on the Dual rotor.
            vertices = []
            for j in range(7):
                t = j/6
                r = 11 + 31.65*t
                lead = i*2*pi/9 + .52*t*t
                width = .39 + .25*sin(pi*t)
                for fraction in (0, .5, 1):
                    a = lead + width*fraction
                    vertices.append((r*cos(a), r*sin(a), 1.8 - 4*fraction + sin(pi*fraction)))
            faces = [(j*3+k, (j+1)*3+k, (j+1)*3+k+1, j*3+k+1) for j in range(6) for k in range(2)]
            blade = mesh_object('Twisted axial blade', vertices, faces, fan, pivot)
            for polygon in blade.data.polygons:
                polygon.use_smooth = True
            skin = blade.modifiers.new('Blade thickness', 'SOLIDIFY')
            skin.thickness = .00075
    # Form the silver inset around the fan rims, with the diagonal breaks of
    # the two mouldings visible in ASUS's front view.
    fascia = [(15, 88), (225, 88), (225, 25), (218, 18), (143, 18),
              (115, 42), (128, 18), (43, 18), (15, 48)]
    slab('Brushed fascia', fascia, 46.02, .35, trim, face,
         holes=[circle(x, 65, 46.35, 64) for x in centers])
    facets = [[(17, 104),(40, 114),(62, 114),(36, 109)], [(111, 114),(117, 114),(137, 95),(132, 95)],
              [(203, 16),(217, 24),(227, 44),(223, 24)]]
    patches('Shroud facets', [[(x,h,46.01) for x,h in poly] for poly in facets], trim, face)


circuit_board(face, pcb, gold, [(191, 10), (194, 13), (194, 102), (184, 102), (184, 109),
                                (164, 109), (164, 113), (plate_x+3, 113), (plate_x+1, 111)])
vents = [rounded(rect(-d.PCI_PCB_OFFSET-d.PCI_PITCH+u, h, 4, 12), 1.5, steps=2)
         for u in (-4, 4) for h in (17, 33, 49, 65, 81, 97)]
rear_bracket(card, seat, keep, steel, fin, black, pcb, [('hdmi', 18), ('dp', 40), ('dp', 62), ('dp', 84)], vents)
cooling()
auxiliary_power(card, seat, steel, black, 174, -6.0, 115.5)
export_card(out, preview, seat, keep, 91, 114.55, 1.35, -43.8)
