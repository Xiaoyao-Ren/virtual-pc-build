"""North TG, right side down. The rear, fan, tray and PSU apertures are open geometry."""
import sys
from math import cos, pi, sin
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
sys.path.insert(0, str(Path(__file__).resolve().parent))
xl = globals().get('north_xl', False)
if xl:
    import north_xl_dimensions as d
else:
    import case_dimensions as d
from am5_dimensions import PWM_RUNNERS_X
from pci_cover import cover
from front_harness import front_harness
from psu_harness import psu_harness
from common import box, cylinder, empty, export_glb, material, mm, parse_args, render_preview, reset_scene
from profiles import label as silk_label, circle, rect, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PIVOT_case.storageStand', parent=empty('PART_ROOT'))
chassis = empty('Chassis', parent=root)
coat = material('Chalk white' if xl else 'Graphite powder coat', (.76, .77, .75) if xl else (.066, .074, .082), .65, .42)
outer = material('Satin white panels' if xl else 'Charcoal panels', (.82, .83, .80) if xl else (.037, .043, .049), .58, .38)
edge = material('Folded steel', (.125, .143, .153), .72, .35)
rubber = material('Grommet rubber', (.024, .028, .031), .05, .78)
rotor = material('Fan impeller', (.085, .097, .106), .18, .44)


def block(name, size, depth, row, height, mat=coat, parent=chassis):
    return box(name, size, d.case_point(depth, row, height), mat=mat, parent=parent)


def cross_plane(name, depth, row, height):
    # U follows drawing rows; V is bench height; extrusion points towards the rear.
    return empty(name, d.case_point(depth, row, height), (90, 0, -90), chassis)


def horiz_rect(depth, row, width, length):
    return rect(*d.case_point(depth, row, 0)[:2], width, length)


def frames():
    front_harness(root, d)
    psu_harness(root)
    from fan_routes import add_fan_routes
    add_fan_routes(root, d, xl)
    pivot_pos = d.case_point(d.CARRIER_DEPTH, d.BOARD_TOP+d.BOARD_H/2, d.BOARD_SEAT+d.IO_CENTER)
    carrier = empty('PIVOT_case.boardCarrier', pivot_pos, parent=root)
    empty('SLOT_case.tray', (d.BOARD_REAR+d.BOARD_W/2-d.CARRIER_DEPTH, 0, -d.IO_CENTER), parent=carrier)
    ac = d.case_point(0, d.PSU_ROW, d.PSU_Y)
    empty('SLOT_case.psuBracket', ac, d.PSU_CASE_ROT, root)
    psu_carrier = empty('PIVOT_case.psuCarrier', ac, parent=root)
    psu_carrier['stagedMm'] = d.PSU_STAGED
    empty('SLOT_case.psu', rot_deg=d.PSU_CASE_ROT, parent=psu_carrier)
    # North pp. 13, 25: return through the rear/top EPS window from behind the tray.
    depth, row, _, _ = d.EPS_WINDOW
    empty('ROUTE_case.epsTop', d.case_point(depth, row, d.TRAY_TOP-7), parent=root)
    for (suffix, inset), (x, row) in zip((('Upper', 7), ('Lower', 5)), d.GROMMETS):
        pos = d.case_point(d.BOARD_REAR+x, d.BOARD_TOP+row, d.TRAY_TOP-inset)
        empty('ROUTE_case.grommet'+suffix, pos, parent=root)['certainty'] = 'hint'
    for suffix, depth, row, height in d.FAN_ROUTES:
        pos = d.case_point(depth, row, height)
        guide = empty('ROUTE_case.frontFan' + suffix, pos, parent=root)
        guide['certainty'] = 'hint'
        if suffix == 'Fork' and not xl:
            fan_chain(guide)
    for letter, (x, row) in (d.BOARD_DRILLS | d.EXTRA_HOLES).items():
        empty('SLOT_case.hole.'+letter, d.case_point(d.BOARD_REAR+x, d.BOARD_TOP+row, d.TRAY_TOP), parent=root)
    empty('SLOT_case.side', d.case_point(d.GLASS_REAR+d.GLASS_DEPTH/2, d.GLASS_ROW, d.GLASS_FLOOR), parent=root)


def tray():
    stock = empty('PIVOT_case.stockSteel', parent=chassis)
    block('Right steel side', (d.BODY_DEPTH, d.BODY_HEIGHT, d.SKIN), d.BODY_DEPTH/2, d.BODY_HEIGHT/2, d.SKIN/2, outer, stock)
    if xl:
        block('HANDLE_hub.panel',(10,34,2),9,100,0,edge,stock)
    empty('SLOT_case.steel', d.case_point(d.BODY_DEPTH/2, d.BODY_HEIGHT/2, 0), parent=root)
    # Dedicated plate is on the cable side. Its disk points down toward the shroud.
    empty('SLOT_case.sataCarrier25', d.case_point(140,d.SHROUD_ROW-83,8.6), (0,0,180), root)
    # A is the forward location: rear clearance 281 mm in North, 315 mm in XL.
    rear_a = d.BAY_A
    empty('SLOT_case.sataCarrier35', d.case_point(rear_a+53,d.BODY_HEIGHT-6,105),(-90,0,0),root)
    # Each two-ended lead meets at a hidden tie point. Opposite outlet axes
    # give its two rendered halves a continuous tangent through that point.
    for label, depth, row, height, yaw in [
        ('Data', d.BOARD_REAR+240, d.BOARD_TOP+272, 5, 45), ('Power', 222, d.PSU_ROW, 18, 180),
    ]:
        for suffix, turn in [('', yaw), ('Drive', yaw+180)]:
            end = empty('CABLE_case.sata'+label+suffix, d.case_point(depth, row, height), (0,90,turn), root)
            end['cableFloorMm'] = 1.0
    for tag,depth,row,h in [
        ('DrivePass', d.SHROUD_WINDOWS[1][0]+25, d.SHROUD_ROW+4, 5),
        ('BoardEdge', d.BOARD_REAR+278,d.BOARD_TOP+207,42),
        ('DiskData25',197,d.SHROUD_ROW-7,5),('DiskPower25',181,d.SHROUD_ROW-1,11),
        ('DiskData35',rear_a+36,d.BODY_HEIGHT-33,12),('DiskPower35',rear_a+58,d.BODY_HEIGHT-33,16),
        ('SupplyBend',223,d.PSU_ROW-3,80),('DataBend',d.BOARD_REAR+257,d.BOARD_TOP+306,55),
    ]:
        empty('ROUTE_case.sata'+tag,d.case_point(depth,row,h), (0,0,180 if tag == 'DiskPower25' else 0), root)

    x, row, w, h = d.CPU_WINDOW
    holes = [rounded(horiz_rect(d.BOARD_REAR+x, d.BOARD_TOP+row, w, h), d.GROMMET_RIM),
             rounded(horiz_rect(*d.EPS_WINDOW), d.GROMMET_RIM)]
    if xl:
        holes.append(rounded(horiz_rect(187,55,94,18),d.GROMMET_RIM))
    for x, row in d.GROMMETS:
        center = (d.BOARD_REAR+x, d.BOARD_TOP+row)
        w, h = d.GROMMET_SIZE
        outline = rounded(horiz_rect(*center, w, h), d.LIP)
        inside = rounded(horiz_rect(*center, w-2*d.GROMMET_RIM, h-2*d.GROMMET_RIM), d.LIP)
        holes.append(inside)
        slab('Cable grommet', outline, d.TRAY_TOP, d.SKIN, rubber, chassis, holes=[inside])
    for x, row in d.BOARD_DRILLS.values():
        holes.append(circle(*d.case_point(d.BOARD_REAR+x, d.BOARD_TOP+row, 0)[:2], d.POST_BORE/2))
    # The drawn collars extend behind the sheet, leaving the standoff seating faces flush.
    for letter, (x, row) in d.EXTRA_HOLES.items():
        center = d.case_point(d.BOARD_REAR+x, d.BOARD_TOP+row, 0)[:2]
        rim = circle(*center, d.TRAY_BOSS_DIAMETER/2)
        if letter.startswith('E'):
            silk_label('XL hole marking '+letter, 'E', 4, (center[0]+4,center[1],d.TRAY_TOP+.05), edge, chassis)
        holes.append(rim)
        slab('Threaded boss '+letter, rim, d.TRAY_TOP-d.TRAY_BOSS_DEPTH, d.TRAY_BOSS_DEPTH,
             edge, chassis, holes=[circle(*center, d.POST_BORE/2)])
    first, last = d.TRAY_ROWS
    outline = horiz_rect((d.TRAY_INSET+d.TRAY_DEPTH)/2, (first+last)/2, d.TRAY_DEPTH-d.TRAY_INSET, last-first)
    slab('Motherboard tray', outline, d.TRAY_TOP-d.SKIN, d.SKIN, coat, chassis, holes=holes)


def rear_panel():
    face = cross_plane('Rear sheet datum', 0, 0, 0)
    io = rect(d.BOARD_TOP+d.IO_ROW, d.BOARD_SEAT+d.IO_CENTER, d.IO_SPAN, d.IO_HEIGHT)
    fan = circle(d.REAR_FAN_ROW, d.REAR_FAN_Y, d.REAR_FAN/2-d.FAN_RIM, 48)
    adapter = rect(d.PSU_ROW, d.PSU_Y, d.PSU_HEIGHT+d.PSU_FRAME_BORDER, d.PSU_WIDTH+d.PSU_FRAME_BORDER)
    expansion = [rect(d.PCI_ROW+i*d.PCI_PITCH, d.PCI_CENTER_Y, d.PCI_COVER_W, d.PCI_SPAN) for i in range(7)]
    thumbs = [circle(d.GLASS_ROW+sign*(d.GLASS_HEIGHT/2-d.THUMB_INSET), d.THUMB_Y, d.THUMB_HOLE)
              for sign in (-1, 1)]
    thumbs.extend(circle(d.PSU_ROW, d.PSU_Y+sign*d.PSU_THUMB_OFFSET, d.THUMB_HOLE)
                  for sign in (-1, 1))
    mount_holes = [circle(d.REAR_FAN_ROW+u, d.REAR_FAN_Y+v, d.FAN_BORE) for u, v in d.REAR_MOUNT_HOLES]
    # Stepped return along the open side: the pane and its bonded rails must slide
    # past the rear sheet. Only the two narrow pierced tabs rise to the screw axes.
    top = d.GLASS_ROW - d.GLASS_HEIGHT/2
    bottom = d.GLASS_ROW + d.GLASS_HEIGHT/2
    cut = d.GLASS_FLOOR - d.RAIL_DROP - d.LOWER_GROOVE
    lip = d.GLASS_FLOOR - d.GLASS_FLANGE - d.PANEL_FIT
    outline = [(0, 0), (0, d.WIDTH), (top-d.LIP, d.WIDTH), (top-d.LIP, cut)]
    for row in (top+d.THUMB_INSET, bottom-d.THUMB_INSET):
        a, b = row-(d.THUMB_RADIUS-d.PANEL_FIT*3), row+(d.THUMB_RADIUS-d.PANEL_FIT*3)
        outline.extend([(a, cut), (a, lip), (b, lip), (b, cut)])
    outline += [(bottom+d.LIP, cut), (bottom+d.LIP, d.WIDTH), (d.BODY_HEIGHT, d.WIDTH), (d.BODY_HEIGHT, 0)]
    slab('Rear bulkhead', outline,
         -d.SKIN, d.SKIN, coat, face, holes=[io, fan, adapter, *expansion, *thumbs, *mount_holes])
    # In glTF the fan's X follows bench height, Y follows case rows and −Z exhausts to the rear.
    center = d.case_point(d.SKIN + d.FAN_THICK/2, d.REAR_FAN_ROW, d.REAR_FAN_Y)
    empty('SLOT_case.rearFan', center, (90, -90, 0), root)
    empty('SLOT_case.rearFan.screws', d.case_point(0, d.REAR_FAN_ROW, d.REAR_FAN_Y), (90, 0, -90), root)
    # The lead exits toward the expansion slots in either orientation. Bend past the tower's lower edge.
    empty('ROUTE_case.rearFanLower', d.case_point(31, 199, d.REAR_FAN_Y), parent=root)['certainty'] = 'hint'
    # The bottom headers can be reached over the long edge of the installed graphics card.
    empty('ROUTE_case.rearFanGpu', d.case_point(237, 285, 195), parent=root)['certainty'] = 'hint'
    # The taller PULSE backplate needs the rear lead to cross the card closer to the top of the board.
    empty('ROUTE_case.rearFanGpuHigh', d.case_point(237, 265, 203), parent=root)['certainty'] = 'hint'
    mount = cross_plane('Rear fan mount', d.SKIN, d.REAR_FAN_ROW, d.REAR_FAN_Y)
    radius = d.REAR_FAN/2 - d.FAN_RIM
    for r in range(d.REAR_GRILLE_PITCH, int(radius), d.REAR_GRILLE_PITCH):
        slab('Grille ring', circle(0, 0, r, 48), -d.SKIN, d.SKIN, edge, mount,
             holes=[circle(0, 0, r-d.SKIN, 48)])
    for angle in (0, pi/3, 2*pi/3):
        bar = rect(0, 0, 2*radius, d.SKIN)
        slab('Grille rib', [(x*cos(angle)-y*sin(angle), x*sin(angle)+y*cos(angle)) for x, y in bar],
             -2*d.SKIN, d.SKIN, edge, mount)
    expansion_slots()


def expansion_slots():
    # Use drawing coordinates throughout. Z-up on the folding ear is glTF +Y.
    covers = empty('PCI covers', parent=chassis)
    mid = d.PCI_ROW + 3*d.PCI_PITCH
    span = 6*d.PCI_PITCH + d.PCI_COVER_WIDTH
    rows = [d.PCI_ROW+i*d.PCI_PITCH for i in range(7)]
    guide_z = d.PCI_CENTER_Y - 55
    slit_depth = d.PCI_FACE_DEPTH - d.PCI_GAUGE/2
    guide_holes = [horiz_rect(slit_depth, row, d.PCI_GAUGE+.4, 8) for row in rows]
    slab('PCI tongue guide', horiz_rect(8.6, mid, 14.8, span), guide_z, 1, edge, covers,
         holes=guide_holes)
    ledge_z = d.PCI_EAR_HEIGHT - d.PCI_GAUGE - .05
    shelf_holes = [circle(*d.case_point(d.PCI_SCREW_DEPTH, row, 0)[:2], 2.0) for row in rows]
    slab('PCI screw rail', horiz_rect(6.975, mid, 11.55, span), ledge_z-d.SKIN, d.SKIN, edge, covers,
         holes=shelf_holes)
    for index, row in enumerate(rows, 1):
        removable = index in (2, 3, 4)
        pose = d.case_point(d.PCI_FACE_DEPTH, row, d.PCI_CENTER_Y)
        if removable:
            empty('SLOT_case.pci'+str(index), pose, (90, 0, -90), root)
        if index == 4:
            # Two-slot installations keep this sheet. Three-slot cards displace
            # the copy with an independently grippable cover in this same datum.
            frame = empty('PIVOT_case.cover4', pose, (90, 0, -90), root)
            cover('Fourth PCI cover', edge, frame)
        elif not removable:
            frame = empty('Fixed PCI cover '+str(index), pose, (90, 0, -90), covers)
            cover('Vented sheet', edge, frame)
        name = 'case.pciScrew'+str(index)
        screw = empty(('PIVOT_'+name) if removable else 'Fixed screw '+str(index),
                      d.case_point(d.PCI_SCREW_DEPTH, row, d.PCI_EAR_HEIGHT+.025), parent=root if removable else covers)
        if removable:
            screw['pitchMm'], screw['turns'] = d.UNC_PITCH, d.TURNS
            screw['parkedMm'] = d.PCI_SCREW_PARKED
        rim = []
        for i in range(48):
            radius = 3.8 if i % 2 else 4.15
            rim.append((radius*cos(i*pi/24), radius*sin(i*pi/24)))
        a, b = 2.05, .53
        cross = [(-b, a), (b, a), (b, b), (a, b), (a, -b), (b, -b), (b, -a), (-b, -a),
                 (-b, -b), (-a, -b), (-a, b), (-b, b)]
        head = slab('HANDLE_'+name if removable else 'Knurled screw head', rim, 0, 4.1, coat, screw,
                    holes=[cross])
        cylinder('PH2 floor', 2.3, .5, (0, 0, 2.7), mat=coat, parent=head)
        cylinder('Screw shank', d.SCREW_DIAMETER/2, 4, (0, 0, -2), mat=coat, parent=head)

    # Bake the five stationary assemblies into the existing per-material batch.
    # Only the two working screw handles need their own pickable meshes.
    bpy.context.view_layer.update()
    for obj in list(covers.children_recursive):
        if obj.type == 'MESH' and obj.parent != covers:
            world = obj.matrix_world.copy()
            obj.parent = covers
            obj.matrix_world = world
    for obj in list(covers.children):
        if obj.type == 'EMPTY':
            bpy.data.objects.remove(obj, do_unlink=True)


def psu_bay():
    shroud = empty('PSU shroud', parent=chassis)
    cover = empty('Shroud roof datum', d.case_point(0, d.SHROUD_ROW, 0), (90, 0, 0), shroud)
    holes = []
    for index, (x, length) in enumerate(d.SHROUD_WINDOWS):
        low = d.SHROUD_PASS_Y-d.SHROUD_PASS_WIDTH/2
        high = d.SHROUD_PASS_Y+d.SHROUD_PASS_WIDTH/2
        if xl and index == 1:
            # Carry the hub lead behind the board, around the tray return and
            # out through the wide central opening near CHA_FAN2.
            for tag, row, height in [('Behind', 8, 21), ('Bend', 8, 30), ('Exit', -5, 36)]:
                empty('ROUTE_case.hub'+tag, d.case_point(x-31, d.SHROUD_ROW+row, height),
                      parent=root)['certainty'] = 'hint'
        if index == 1:
            # The central passage also serves the cable-management space behind the tray.
            low = 4  # estimated rear lip, measured from the right side panel
            # Bend on the bay side of the opening to clear the lower return of the tray.
            empty('ROUTE_case.shroud', d.case_point(x, d.SHROUD_ROW+7, (low+d.TRAY_TOP)/2), parent=root)
            # The hanging 6+2 points toward the card; its wire entry faces this opening.
            empty('ROUTE_case.shroudGpu', d.case_point(x, d.SHROUD_ROW+2, d.TRAY_TOP+5), (0, 0, 180), parent=root)
            # Both chassis accept the narrower 5070 FE with a native cable.
            empty('ROUTE_case.nativeGpuExit', d.case_point(x, d.SHROUD_ROW-8, d.TRAY_TOP+22),
                  (0, 0, 180), parent=root)['certainty'] = 'hint'
            # The two independent PCIe leads share an opening but use separate lanes.
            for side, dx in [('A', -12), ('B', 12)]:
                for suffix, row, height in [('Entry', 2, 5), ('Exit', -8, 22)]:
                    empty('ROUTE_case.pcie'+side+suffix, d.case_point(x+dx, d.SHROUD_ROW+row, d.TRAY_TOP+height),
                          (0, 0, 180), parent=root)
        if index == 2:
            # Front opening next to the board's bottom-right corner. At rest, the
            # wire end faces back toward the opening, as on the PCIe branch.
            # Keep the incoming harness inside the lower grommet as it crosses
            # the thickness of the tray, including the 3.6 mm audio cable.
            pos = d.case_point(x-2, d.SHROUD_ROW-2, d.SHROUD_PASS_Y-4.5)
            empty('ROUTE_case.shroudPanel', pos, (0, 0, 180), root)['certainty'] = 'hint'
        holes.append(rounded(rect(x, (low+high)/2, length, high-low), d.GROMMET_RIM))
    outer_y = d.GLASS_FLOOR - d.RAIL_DROP - d.LOWER_GROOVE
    slab('PSU compartment roof', rect(d.SHROUD_END/2, (outer_y+d.SKIN)/2, d.SHROUD_END, outer_y-d.SKIN),
         0, d.SKIN, outer, cover, holes=holes)
    # A side inspection cutout exposes the fixed drive carrier at the front of the bay.
    wall = horiz_rect(d.SHROUD_END/2, (d.BODY_HEIGHT+d.SHROUD_ROW)/2, d.SHROUD_END, d.BODY_HEIGHT-d.SHROUD_ROW)
    cut = rounded(horiz_rect(*d.BAY_INSPECTION), d.LIP)
    slab('PSU bay side', wall, outer_y-d.SKIN, d.SKIN, outer, shroud, holes=[cut])
    stock_drive = empty('PIVOT_case.stockDriveTray', parent=chassis)
    drive = empty('Drive tray A',d.case_point(d.BAY_A,d.BODY_HEIGHT-d.SKIN-d.BAY_HEIGHT/2,d.PSU_Y),(90,0,-90),stock_drive)
    # One folded tray sits on the case floor. The fixed and removable trays share the rear-edge datum BAY_A.
    box('Drive carrier bed', (d.DRIVE_TRAY_SKIN, d.BAY_WIDTH, d.BAY_DEPTH),
        ((d.BAY_HEIGHT-d.DRIVE_TRAY_SKIN)/2, 0, -d.BAY_DEPTH/2), mat=edge, parent=drive)
    for sign in (-1, 1):
        box('Drive carrier side', (d.BAY_HEIGHT, d.DRIVE_TRAY_SKIN, d.BAY_DEPTH),
            (0, sign*(d.BAY_WIDTH-d.DRIVE_TRAY_SKIN)/2, -d.BAY_DEPTH/2), mat=edge, parent=drive)
    slab('Drive carrier lip', rect((d.BAY_HEIGHT-d.DRIVE_TRAY_LIP)/2, 0, d.DRIVE_TRAY_LIP, d.BAY_WIDTH),
         -d.DRIVE_TRAY_SKIN, d.DRIVE_TRAY_SKIN, edge, drive)


def fan_chain(fork):
    wire = bpy.data.curves.new('PWM pigtail', 'CURVE')
    wire.dimensions = '3D'
    wire.bevel_depth = mm(1.2)
    wire.bevel_resolution = 2
    points = rounded(d.FAN_CHAIN_PATH, 7, closed=False)
    spline = wire.splines.new('POLY')
    spline.points.add(len(points)-1)
    for point, co in zip(spline.points, points):
        point.co = (*map(mm, co), 1)
    # Start the branch at the jacket surface; its root widens as it leaves the main lead.
    spline.points[0].radius = .08
    lead = bpy.data.objects.new('Chain branch', wire)
    bpy.context.collection.objects.link(lead)
    lead.parent = fork
    wire.materials.append(rubber)
    bpy.ops.object.select_all(action='DESELECT')
    lead.select_set(True)
    bpy.context.view_layer.objects.active = lead
    bpy.ops.object.convert(target='MESH')

    socket = empty('Chain socket', d.FAN_CHAIN_PATH[-1], (90, 0, -90), fork)
    shell = rounded(rect(0, .35, 13, 8), .6)
    # Two notches admit the moulded runners on the shared four-pin plug.
    mouth = rect(0, 0, 11, 5.1)
    notches = []
    for x in reversed(PWM_RUNNERS_X):
        notches.extend([(x+.53, 2.55), (x+.53, 3.23), (x-.53, 3.23), (x-.53, 2.55)])
    mouth[3:3] = notches
    slab('Chain socket floor', shell, 0, 4, outer, socket)
    slab('Keyed PWM shroud', shell, 4, 6, outer, socket, holes=[mouth])
    for i in (-1.5, -.5, .5, 1.5):
        box('Chain contact', (.64, .64, 5.6), (i*2.54, 0, 6.8), mat=edge, parent=socket)
    empty('SLOT_case.frontFan.chain', (0, 0, 4.05), parent=socket)['certainty'] = 'hint'


def front_fan(suffix, row):
    fan = cross_plane('Front fan ' + suffix.lower(), (d.PCI_FACE_DEPTH + 413 if xl else d.BODY_DEPTH-d.FAN_THICK), row, d.FAN_Y)
    radius = d.FRONT_FAN/2-d.FAN_RIM
    half_pitch = 62.5 if xl else radius-d.FAN_RIM
    holes = [circle(0, 0, radius, 56)]
    for x in (-1, 1):
        for y in (-1, 1):
            holes.append(circle(x*half_pitch, y*half_pitch, d.FAN_BORE))
    slab('Fan housing', rounded(rect(0, 0, d.FRONT_FAN, d.FRONT_FAN), d.FAN_RIM),
         -d.FAN_THICK, d.FAN_THICK, outer, fan, holes=holes)
    if xl:
        # Perimeter mounting strips on the front sheet share the fan hole axes.
        for sign in (-1,1):
            slab('Front mount strip',rect(0,sign*half_pitch,140,9),-d.FAN_THICK-d.SKIN,d.SKIN,coat,fan,
                 holes=[circle(u*half_pitch,sign*half_pitch,d.FAN_BORE) for u in (-1,1)])
    pivot = empty('PIVOT_case.frontFan' + suffix + '.rotor', parent=fan)
    pivot['axis'] = [0, 1, 0]
    slab('Axle hub', circle(0, 0, d.FAN_HUB, 32), -d.FAN_THICK+.4, d.FAN_THICK-d.SKIN-.6, rotor, pivot)
    for i in range(7):
        turn = 2*pi*i/7
        # Rounded backward-swept blade, seven per rotor (visual estimate).
        profile = [(d.FAN_HUB*.82, -.20), (radius*.72, -.05), (radius*.98, .20),
                   (radius*.97, .52), (radius*.74, .47), (d.FAN_HUB*.82, .25)]
        outline = [(r*cos(turn+t), r*sin(turn+t)) for r, t in profile]
        slab('Swept blade', rounded(outline, d.FAN_RIM), -d.FAN_THICK/2, d.FAN_RIM, rotor, pivot)
    for i in range(4):
        turn = pi/4+i*pi/2
        points = [(x*cos(turn)-y*sin(turn), x*sin(turn)+y*cos(turn))
                  for x, y in rect(radius/2, 0, radius, d.FAN_RIM)]
        slab('Hub support', points, -d.SKIN, d.SKIN, outer, fan)
    exit_row = d.FAN_EXIT_ROW if suffix == 'Upper' else -d.FAN_EXIT_ROW
    slab('PWM strain relief', circle(exit_row, d.FAN_EXIT_HEIGHT, 2.4, 12), 0, d.FAN_RELIEF, rubber, fan)
    outlet = empty('CABLE_case.frontFan' + suffix, (exit_row, d.FAN_EXIT_HEIGHT, d.FAN_RELIEF), parent=fan)
    outlet['certainty'] = 'hint'


def audio_icon(kind, depth, height):
    # Marks read upright from the wood front, toward the vented top.
    def arc(radius, thick, direction):
        angles = [i*pi/12 for i in range(13)]
        return [(r*cos(a), direction*r*sin(a)) for r, steps in
                [(radius, angles), (radius-thick, reversed(angles))] for a in steps]

    if kind == 'headphones':
        strokes = [arc(1.7, .32, 1), rect(-1.5, -.4, .48, 1.2), rect(1.5, -.4, .48, 1.2)]
    else:
        strokes = [rounded(rect(0, .35, 1.25, 2.35), .60), arc(1.34, .30, -1),
                   rect(0, -1.56, .32, .62), rect(0, -1.90, 1.35, .30)]
    return [[(depth-v, height-u) for u, v in stroke] for stroke in strokes]


def top_io(top):
    # Top-local XY reads as depth from rear / width from steel side, +Z into case.
    io = empty('Top I-O module', parent=top)
    x = d.TOP_IO_DEPTH
    holes = []
    for kind, h in d.TOP_IO_JACKS:
        if kind in ('power', 'headphones', 'microphone'):
            radius = 8 if kind == 'power' else 3.45
            outer = circle(x, h, radius)
            inner = circle(x, h, radius-.65 if kind == 'power' else 1.85)
        else:
            depth, width = (6.2, 14.2) if kind == 'typeA' else (3.6, 9.2)
            bend = .55 if kind == 'typeA' else 1.7
            outer = rounded(rect(x, h, depth, width), bend)
            inner = rounded(rect(x, h, depth-.75, width-.75), bend-.25)
        holes.append(outer)
        slab('Port bezel', outer, 0, 6, edge, io, holes=[inner])
        if kind == 'power':
            pivot = empty('PIVOT_case.powerButton', (x, h, .20), parent=io)
            pivot['travelMm'] = 1.1  # local glTF +Y points into the case
            cylinder('HANDLE_case.powerButton', 7.1, 4.1, (0, 0, 2.05), mat=coat, parent=pivot)
        elif kind in ('headphones', 'microphone'):
            for mark in audio_icon(kind, x+7.7, h):
                holes.append(mark)
                slab('Audio mark', mark, 0, .04, edge, io)
        else:
            slab('USB tongue', rect(x+(1 if kind == 'typeA' else 0), h, .70,
                                     10.6 if kind == 'typeA' else 6.6), 1.8, 4.2, rubber, io)
    lamp_center = 51  # estimated from the top photo, measured from the steel side
    lens = rounded(rect(0, 0, 1.2, 32), .55)
    holes.append([(x+u, lamp_center+v) for u, v in lens])
    diffuser = material('Power LED lens', (.22, .20, .15))
    diffuser['litColor'] = '#ffddaa'
    window = slab('LED_case.power', lens, 0, .9, diffuser, io)
    window.location = tuple(map(mm, (x, lamp_center, .06)))
    window['certainty'] = 'hint'
    # A closed underside assembly carries the five fixed harness branches to
    # the back-tray side. The board-facing outlets lie on the ends of the reliefs.
    slab('I-O underside', rounded(rect(x, 93.5, 36, 184), 1.5), 6, d.TOP_IO_FLOOR-6, coat, io)
    for kind, offset, height, radius in d.TOP_IO_LEADS:
        depth = x+offset
        slab('Harness strain relief', circle(depth, height, radius+.4, 12), d.TOP_IO_FLOOR, 3, rubber, io)
        outlet = empty('CABLE_case.fp.'+kind, (depth, height, d.TOP_IO_FLOOR+3), parent=io)
        outlet['certainty'] = 'hint'
    return holes


def enclosure():
    # Top and bottom panels span the bench height, perpendicular to the board.
    top = empty('Top cover', d.case_point(0, 0, 0), (90, 0, 0), chassis)
    top_slots = [rounded(rect(x, y, d.TOP_VENT_WIDTH, d.TOP_VENT_LENGTH), d.SKIN)
                 for x in d.TOP_SLOT_DEPTHS for y in d.TOP_SLOT_RAILS]
    if xl:
        from north_xl_roof import roof
        top_slots = roof(top, root, chassis, d, edge, rubber)
    else:
        from north_mesh_lid import standard_roof
        top_slots = standard_roof(top, root, chassis, d, edge)
    slab('Top vent', rect(d.BODY_DEPTH/2, d.WIDTH/2, d.BODY_DEPTH, d.WIDTH), 0, d.SKIN,
         outer, top, holes=top_slots+top_io(top))
    bottom = empty('Bottom inlet', d.case_point(0, d.BODY_HEIGHT, 0), (90, 0, 0), chassis)
    bottom_slots = [rounded(rect(x, d.PSU_Y, d.TOP_VENT_WIDTH, d.TOP_VENT_LENGTH*2), d.SKIN)
                    for x in d.BOTTOM_SLOT_DEPTHS]
    slab('Filtered inlet', rect(d.BODY_DEPTH/2, d.WIDTH/2, d.BODY_DEPTH, d.WIDTH), -d.SKIN, d.SKIN,
         outer, bottom, holes=bottom_slots)
    for x in (d.FEET_INSET, d.BODY_DEPTH-d.FEET_INSET):
        for h in (d.FOOT_EDGE+d.FOOT_WIDTH/2, d.WIDTH-d.FOOT_EDGE-d.FOOT_WIDTH/2):
            block('Case foot', (d.FOOT_DEPTH, d.HEIGHT-d.BODY_HEIGHT, d.FOOT_WIDTH), x,
                  (d.BODY_HEIGHT+d.HEIGHT)/2, h, rubber)
    # North product sheet, cover photo: ten walnut slats across the black front.
    # Their profile is estimated within the existing 447 mm exterior envelope.
    slat_depth = 4.5
    front = d.BODY_DEPTH+d.FRONT_OVERHANG
    fascia = cross_plane('Front intake', front-slat_depth, 0, 0)
    holes = [rounded(rect(row, h, d.FRONT_VENT_HEIGHT, d.FRONT_VENT_WIDTH), d.SKIN)
             for row in d.FASCIA_ROWS for h in d.FASCIA_RAILS]
    slab('Perforated metal face', rect(d.BODY_HEIGHT/2, d.WIDTH/2, d.BODY_HEIGHT, d.WIDTH),
         0, d.FRONT_OVERHANG-slat_depth, outer, fascia, holes=holes)
    walnut = material('Natural oak' if xl else 'Oiled walnut', (.64, .43, .24) if xl else (.26, .133, .078), .02, .52)
    for i in range(10):
        outline = rect(d.BODY_HEIGHT/2, 16+i*(d.WIDTH-32)/9, d.BODY_HEIGHT-19, 8.8)
        slab('Walnut slat', outline, -slat_depth, slat_depth, walnut, fascia, bevel=.65)
    start = d.GLASS_REAR+d.GLASS_DEPTH+d.FRONT_STRIP_GAP
    block('HANDLE_case.stand', (d.BODY_DEPTH-start, d.BODY_HEIGHT, d.SKIN),
          (start+d.BODY_DEPTH)/2, d.GLASS_ROW, d.WIDTH-d.SKIN/2, coat)
    for row in (d.LIP/2, d.BODY_HEIGHT-d.LIP/2):
        block('Glass sill', (start, d.LIP, d.SKIN), start/2, row, d.WIDTH-d.SKIN/2, edge)
    for sign in (-1, 1):
        row = d.GLASS_ROW + sign*(d.GLASS_HEIGHT-d.RAIL_W)/2
        block('Rail return', (d.GLASS_DEPTH, d.RAIL_W, d.SKIN), d.GLASS_REAR+d.GLASS_DEPTH/2, row,
              d.GLASS_FLOOR-d.RAIL_DROP-d.LOWER_GROOVE-d.SKIN/2, edge)
    for suffix, row in zip(('Upper', 'Middle', 'Lower') if xl else ('Upper', 'Lower'), d.FAN_ROWS):
        front_fan(suffix, row)


frames()
tray()
rear_panel()
psu_bay()
enclosure()
export_glb(out, keep={'Rear bulkhead', 'PCI tongue guide', 'LED_case.power'})
render_preview(preview, (-1.18, -.52, 1.07))
