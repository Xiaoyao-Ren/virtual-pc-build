"""Dual-fan RTX 5060 Ti. X runs from rear I/O to the tail; Blender Z is insertion height."""
import sys
from math import cos, pi, sin
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import case_dimensions as d
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from eps_connector import keyed_profile, pcie_square
from profiles import circle, mesh_object, patches, rect, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
seat = empty('PIVOT_gpu.seat', parent=root)
seat['raisedMm'] = 10
# The rearmost edge of the folded ears is the length datum. The I/O plate
# sits one fold depth farther into the case.
plate_x = d.PCI_EAR_DEPTH - d.PCI_GAUGE
seat_x = d.BOARD_REAR + d.PCIE_X - (d.PCI_FACE_DEPTH - d.PCI_EAR_DEPTH)
card = empty('Card datum', (-seat_x, 0, 0), parent=seat)
face = empty('Cooler face', rot_deg=(90, 0, 0), parent=card)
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


def circuit_board():
    # The two tongues fit between the end stops and the off-centre key.
    bottom = [(-43, 6.5), (-43, .55), (-42.6, 0), (-32.4, 0), (-32.4, 5.8),
              (-30, 5.8), (-30, 0), (42.5, 0), (42.9, .5), (42.9, 6.5),
              (45.2, 6.5), (45.2, .4), (50, .4), (50, 1.3), (45.8, 1.3), (45.8, 7.5)]
    outline = [(plate_x+1, 8), (seat_x-43, 8), *[(seat_x+x, h) for x, h in bottom],
               (seat_x+45.8, 10), (191, 10), (194, 13), (194, 102), (184, 102),
               (184, 109), (164, 109), (164, 113), (plate_x+3, 113), (plate_x+1, 111)]
    slab('FR4 card', outline, -.8, 1.6, pcb, face)
    pads = []
    for start, pitch, n in [(-42.9, .98, 11), (-29.8, 1, 71)]:
        for i in range(n):
            x = seat_x + start+i*pitch
            for side in (-1, 1):
                shape = [(x, .32), (x+.60, .32), (x+.60, 4.6), (x, 4.6)]
                pads.append([(u, v, side*.811) for u, v in (shape if side > 0 else reversed(shape))])
    patches('PCIe gold fingers', pads, gold, face)


def rear_bracket():
    # The rear face lies in the row/height plane. A drilled fold rests on the
    # horizontal screw shelf and two narrow lower tongues enter the locating strip.
    bracket = empty('I-O plate face', (plate_x, 0, 0), (90, 0, 90), card)
    centers = [-d.PCI_PCB_OFFSET, -d.PCI_PCB_OFFSET-d.PCI_PITCH]
    ports = []
    port_heights = (18, 40, 62, 84)
    for i, h in enumerate(port_heights):
        if i == 0:
            # Slot X follows card height. Its Y in this drawing points along rows.
            ports.append([(centers[0]+y, h+x) for x, y in d.hdmi_profile(.25)])
        else:
            mouth = [(-2.5, -7.5), (2.5, -7.5), (2.5, 6.0), (1.0, 7.5), (-2.5, 7.5)]
            ports.append([(centers[0]+u, h+v) for u, v in mouth])
    empty('SLOT_gpu.hdmi', (plate_x-seat_x, centers[0], port_heights[0]), (0, -90, 0), seat)
    vents = [rounded(rect(centers[1]+u, h, 4, 12), 1.5, steps=2)
             for u in (-4, 4) for h in (17, 33, 49, 65, 81, 97)]
    width = d.PCI_PITCH+d.PCI_COVER_WIDTH
    slab('Dual slot I-O plate', rect(sum(centers)/2, 62.5, width, 110), 0, 1, steel, bracket,
         holes=ports+vents)
    for profile, h in zip(ports, port_heights):
        slab('Output socket shell', rect(centers[0], h, 7, 17), 1, 6.5, fin, bracket, holes=[profile])
        slab('Output cavity', rect(centers[0], h, 7, 17), 7.5, .35, black, bracket)
        tongue_offset = .35 if h == port_heights[0] else .85
        slab('Output contact tongue', rect(centers[0]+tongue_offset, h, .7, 11.8), 2.6, 4.9, pcb, bracket)
    for index, y in enumerate(centers, 2):
        tongue = 'Bracket tongue '+str(index)
        slab(tongue, rect(y, 2.5, 7.6, 10), 0, 1, steel, bracket)
        ear = 'Bracket ear '+str(index)
        slab(ear, rect(6, y, 12, 13.8), 116.5, 1, steel, card, holes=[circle(4, y, 2.1)])
        keep.update((tongue, ear))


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
    for x in centers:
        slab('Machined fan surround', circle(x, 65, 46, 64), 46.0, .5, trim, face,
             holes=[circle(x, 65, 44, 64)])
        cylinder('Motor hub', 13, 6.2, (x, 65, 42), mat=fan, parent=face)
        cylinder('Axle cap', 8.3, .45, (x, 65, 45.2), mat=black, parent=face)
        slab('Blade tip ring', circle(x, 65, 43, 64), 40, 3.1, fan, face,
             holes=[circle(x, 65, 42.3, 64)])
        slab('Hub trim', circle(x, 65, 12.0, 36), 45.1, .25, trim, face,
             holes=[circle(x, 65, 11.1, 36)])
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
                    vertices.append((x+r*cos(a), 65+r*sin(a), 43.8 - 4*fraction + sin(pi*fraction)))
            faces = [(j*3+k, (j+1)*3+k, (j+1)*3+k+1, j*3+k+1) for j in range(6) for k in range(2)]
            blade = mesh_object('Twisted axial blade', vertices, faces, fan, face)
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


def auxiliary_power():
    x, y, lip = 174, -6.0, 115.5
    holes = [keyed_profile(x+(col-1.5)*4.2, y+(row-.5)*4.2, 3.5,
                           pcie_square(col, row))
             for row in range(2) for col in range(4)]
    box('Receptacle floor', (18, 9.6, 1), (x, y, lip-9.5), mat=black, parent=card)
    slab('PCIe 8 pin receptacle', rounded(rect(x, y, 18, 9.6), .1), lip-9, 9, black, card, holes=holes)
    for col in range(4):
        for row in range(2):
            box('Power terminal', (.9, .9, 5), (x+(col-1.5)*4.2, y+(row-.5)*4.2, lip-6),
                mat=steel, parent=card)
    box('Plug catch', (6.2, 1.3, 1.5), (x, y-5.25, lip-3), .2, black, card)
    empty('SLOT_gpu.pcie8', (x-seat_x, y, lip-8.95), parent=seat)


circuit_board()
rear_bracket()
cooling()
auxiliary_power()
grip_material = material('Invisible edge grips', (0, 0, 0))
grip_material.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = 0
grip_material.surface_render_method = 'BLENDED'
grips = [box('HANDLE_gpu.grip'+end, (132, 4.3, 6), (91-seat_x, y, 114.55), mat=grip_material, parent=seat)
         for end, y in [('N', 1.35), ('S', -43.8)]]
export_glb(out, keep=keep)
for grip in grips:
    grip.hide_render = True
render_preview(preview, (-.48, -1.65, .28))
