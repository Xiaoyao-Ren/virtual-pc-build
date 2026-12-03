"""Common full-height graphics-card installation interfaces in millimetres."""
import case_dimensions as d
from common import box, empty, export_glb, material, render_preview
from eps_connector import keyed_profile, pcie_square
from profiles import circle, patches, rect, rounded, slab

# The rearmost edge of the folded ears is the length datum. The I/O plate
# sits one fold depth farther into the case.
plate_x = d.PCI_EAR_DEPTH - d.PCI_GAUGE
seat_x = d.BOARD_REAR + d.PCIE_X - (d.PCI_FACE_DEPTH - d.PCI_EAR_DEPTH)


def mounting_frames():
    root = empty('PART_ROOT')
    seat = empty('PIVOT_gpu.seat', parent=root)
    seat['raisedMm'] = 10
    card = empty('Card datum', (-seat_x, 0, 0), parent=seat)
    face = empty('Cooler face', rot_deg=(90, 0, 0), parent=card)
    return seat, card, face


def fan_rotor(face, number, center, direction=1):
    """Keep the impeller in the local frame of its bearing during mesh batching."""
    pivot = empty(f'PIVOT_gpu.fan{number}.rotor', center, parent=face)
    pivot['axis'] = [0, direction, 0]  # glTF Y is the Blender Z shaft axis.
    return pivot


def circuit_board(face, pcb, gold, outline_tail):
    # The two tongues fit between the end stops and the off-centre key.
    bottom = [(-43, 6.5), (-43, .55), (-42.6, 0), (-32.4, 0), (-32.4, 5.8),
              (-30, 5.8), (-30, 0), (42.5, 0), (42.9, .5), (42.9, 6.5),
              (45.2, 6.5), (45.2, .4), (50, .4), (50, 1.3), (45.8, 1.3), (45.8, 7.5)]
    outline = [(plate_x+1, 8), (seat_x-43, 8), *[(seat_x+x, h) for x, h in bottom],
               (seat_x+45.8, 10), *outline_tail]
    slab('FR4 card', outline, -.8, 1.6, pcb, face)
    pads = []
    for start, pitch, n in [(-42.9, .98, 11), (-29.8, 1, 71)]:
        for i in range(n):
            x = seat_x + start+i*pitch
            for side in (-1, 1):
                shape = [(x, .32), (x+.60, .32), (x+.60, 4.6), (x, 4.6)]
                pads.append([(u, v, side*.811) for u, v in (shape if side > 0 else reversed(shape))])
    patches('PCIe gold fingers', pads, gold, face)


def rear_bracket(card, seat, keep, steel, fin, black, pcb, outputs, vents, slots=2):
    # The rear face lies in the row/height plane. A drilled fold rests on the
    # horizontal screw shelf and two narrow lower tongues enter the locating strip.
    bracket = empty('I-O plate face', (plate_x, 0, 0), (90, 0, 90), card)
    centers = [-d.PCI_PCB_OFFSET-i*d.PCI_PITCH for i in range(slots)]
    ports = []
    for connector, h in outputs:
        if connector.startswith("hdmi"):
            empty('SLOT_gpu.'+connector, (plate_x-seat_x, centers[0], h), (0, -90, 0), seat)
            # Slot X follows card height. Its Y in this drawing points along rows.
            ports.append([(centers[0]+y, h+x) for x, y in d.hdmi_profile(.25)])
        elif connector.startswith('dp') and connector[2:].isdigit():
            empty('SLOT_gpu.'+connector, (plate_x-seat_x, centers[0], h), (0, -90, 0), seat)
            ports.append([(centers[0]+y, h+x) for x,y in d.dp_profile(.25)])
        else:
            mouth = [(-2.5, -7.5), (2.5, -7.5), (2.5, 6.0), (1.0, 7.5), (-2.5, 7.5)]
            ports.append([(centers[0]+u, h+v) for u, v in mouth])
    width = (slots-1)*d.PCI_PITCH+d.PCI_COVER_WIDTH
    slab('Dual slot I-O plate' if slots == 2 else 'Triple slot I-O plate', rect(sum(centers)/slots, 62.5, width, 110), 0, 1, steel, bracket,
         holes=ports+vents)
    for profile, (connector, h) in zip(ports, outputs):
        slab('Output socket shell', rect(centers[0], h, 7, 17), 1, 6.5, fin, bracket, holes=[profile])
        slab('Output cavity', rect(centers[0], h, 7, 17), 7.5, .35, black, bracket)
        tongue_offset = .35 if connector.startswith("hdmi") else .85
        slab('Output contact tongue', rect(centers[0]+tongue_offset, h, .7, 11.8), 2.6, 4.9, pcb, bracket)
    for index, y in enumerate(centers, 2):
        tongue = 'Bracket tongue '+str(index)
        slab(tongue, rect(y, 2.5, 7.6, 10), 0, 1, steel, bracket)
        ear = 'Bracket ear '+str(index)
        slab(ear, rect(6, y, 12, 13.8), 116.5, 1, steel, card, holes=[circle(4, y, 2.1)])
        keep.update((tongue, ear))


def auxiliary_power(card, seat, steel, black, x, y, lip, slot='gpu.pcie8', backplate_latch=False):
    angle = 180 if backplate_latch else 0
    origin = (x-seat_x, y, lip-8.95)
    if backplate_latch:
        card = empty('8-pin housing datum', (x, y, lip), (0, 0, angle), card)
        x, y, lip = 0, 0, 0
    holes = [keyed_profile(x+(col-1.5)*4.2, y+(row-.5)*4.2, 3.5, pcie_square(col, row))
             for row in range(2) for col in range(4)]
    box('Receptacle floor', (18, 9.6, 1), (x, y, lip-9.5), mat=black, parent=card)
    slab('PCIe 8 pin receptacle', rounded(rect(x, y, 18, 9.6), .1), lip-9, 9, black, card, holes=holes)
    for col in range(4):
        for row in range(2):
            box('Power terminal', (.9, .9, 5), (x+(col-1.5)*4.2, y+(row-.5)*4.2, lip-6), mat=steel, parent=card)
    box('Plug catch', (6.2, 1.3, 1.5), (x, y-5.25, lip-3), .2, black, card)
    empty('SLOT_'+slot, origin, (0, 0, angle), seat)


def export_card(out, preview, seat, keep, center_x, height, back, front):
    grip_material = material('Invisible edge grips', (0, 0, 0))
    grip_material.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = 0
    grip_material.surface_render_method = 'BLENDED'
    grips = [box('HANDLE_gpu.grip'+end, (132, 4.3, 6), (center_x-seat_x, y, height), mat=grip_material, parent=seat)
             for end, y in [('N', back), ('S', front)]]
    export_glb(out, keep=keep)
    for grip in grips:
        grip.hide_render = True
    render_preview(preview, (-.48, -1.65, .28))
