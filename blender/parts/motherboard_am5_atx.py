import sys
from math import asin, atan2, cos, degrees, pi, radians, sin
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from am5_dimensions import CPU_KEY_X, DIMM_FINGER_X, DIMM_KEY_X, DIMM_WIDTH, PWM_TONGUE_X
from am5_package import heat_spreader, package_substrate
import case_dimensions as case
from front_panel import add_headers
from sata_storage import board_port
from eps_connector import atx_square, keyed_profile
from cooler_hardware import AMD_PITCH, FIT, HOLE_X, HOLE_Y, SPACER_HEIGHT, screw as mounting_screw
from mesh_contact import world_bvh
from m2_dimensions import KEY_X, PAD_SIZE, PAD_THICKNESS, PCB_THICKNESS
from common import RESERVED_NODE_PREFIXES, box, cylinder, empty, export_glb, material, mm, parse_args, render_preview, reset_scene
from profiles import circle, label, patches, rect, rounded, slab


out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
pcb = material('Charcoal solder mask', (0.042, 0.047, 0.048), 0.18, 0.52)
trace = material('Masked copper', (0.073, 0.081, 0.080), 0.28)
silk = material('Silkscreen', (0.64, 0.66, 0.60))
black = material('Connector resin', (0.019, 0.021, 0.024), 0.09)
gray = material('Alternate DIMM bank', (0.114, 0.123, 0.122), 0.15)
iron = material('Graphite heatsink', (0.080, 0.088, 0.094), 0.67, 0.37)
alloy = material('Machined gunmetal', (0.160, 0.173, 0.185), 0.72, 0.30)
steel = material('Stamped steel', (0.58, 0.62, 0.64), 0.78, 0.27)
gold = material('Plated contacts', (0.74, 0.47, 0.14), 0.69, 0.30)
ochre = material('Amber silkscreen', (0.89, 0.43, 0.035), 0.19)
ceramic = material('SMD ceramic', (0.29, 0.23, 0.15), 0.19)


def at(x, row, z=0):
    """ASUS drawing coordinates measured from the upper left edge of the PCB."""
    return case.board_point(x, row, z)


def island(name, x, row):
    return empty(name, at(x, row), parent=root)


def flat(name, outlines, z, mat, parent):
    return patches(name, [[(x, y, z) for x, y in loop] for loop in outlines], mat, parent)


def screw(x, y, z, radius, parent):
    cylinder('Screw head', radius, 0.70, (x, y, z+0.35), mat=steel, parent=parent, sides=16)
    flat('Cross recess', [rect(x, y, radius*1.48, radius*0.27),
                          rect(x, y, radius*0.27, radius*1.48)], z+0.71, black, parent)


def ring(outside, inside):
    return [[outside[i-1], outside[i], inside[i], inside[i-1]] for i in range(len(outside))]


def strokes(points, width):
    strips = []
    for (x, y), (u, v) in zip(points, points[1:]):
        length = ((u-x)**2 + (v-y)**2)**0.5
        dx, dy = (y-v)*width/(2*length), (u-x)*width/(2*length)
        strips.append([(x-dx, y-dy), (u-dx, v-dy), (u+dx, v+dy), (x+dx, y+dy)])
    return strips


def join_meshes(objects, active):
    """Bake bevels and keep the active object's name, origin and parent."""
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
        for modifier in obj.modifiers:
            if modifier.type == 'BEVEL':
                modifier.segments = 1
    bpy.context.view_layer.objects.active = active
    bpy.ops.object.convert(target='MESH')
    if len(objects) > 1:
        bpy.ops.object.join()
    for uvs in list(active.data.uv_layers):
        active.data.uv_layers.remove(uvs)


def bent_rod(points, radius, parent):
    # A single continuous click surface including the cam shaft and bent finger grip.
    curve = bpy.data.curves.new('Bent wire', 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 1
    curve.bevel_depth = mm(radius)
    curve.bevel_resolution = 3
    curve.use_fill_caps = True
    spline = curve.splines.new('POLY')
    spline.use_smooth = True
    points = rounded(points, 1.65, closed=False)
    spline.points.add(len(points)-1)
    for point, co in zip(spline.points, points):
        point.co = (*map(mm, co), 1)
    obj = bpy.data.objects.new('HANDLE_mb.socket.lever', curve)
    bpy.context.collection.objects.link(obj)
    curve.materials.append(steel)
    obj.parent = parent
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')


def board_blank(cpu_x=128, cpu_row=91, hole_x=HOLE_X, hole_y=HOLE_Y, alternate_pitch=None):
    drills = [at(x, row)[:2] for x, row in case.BOARD_DRILLS.values()]
    cooler_holes = [circle(*at(cpu_x+x, cpu_row+y)[:2], 2.15)
                    for x in (-hole_x, hole_x) for y in (-hole_y, hole_y)]
    if alternate_pitch is not None:
        half = alternate_pitch / 2
        cooler_holes.extend(circle(*at(cpu_x+x, cpu_row+y)[:2], 2.15)
                            for x in (-half, half) for y in (-half, half))
    empty('SLOT_mb.screws', parent=root)
    slab('ATX PCB', rounded(rect(0, 0, case.BOARD_W, case.BOARD_H), 2.5), 0, case.PCB_THICK, pcb, root, 0.13,
         holes=[circle(x, y, 2.05) for x, y in drills] + cooler_holes)
    pads, ticks = [], []
    for x, y in drills:
        pads.extend(ring(circle(x, y, 4.2), circle(x, y, 2.05)))
        for i in range(12):
            a = i*pi/6
            ticks.append(rect(x+3.25*cos(a), y+3.25*sin(a), 0.51, 0.51))
    flat('Standoff annuli', pads, 1.62, steel, root)
    flat('Stitching vias', ticks, 1.64, gold, root)

    lanes = []
    # Route groups emerge from the socket, memory controller, PCIe and chipset.
    for x, y, length, diagonal, tail in [(98, 111, 14, -20, 24), (124, 131, 12, 18, 17),
            (155, 107, 14, 8, 19), (92, 183, 9, -19, 18), (144, 192, 9, 29, 28),
            (151, 243, 5, 16, 17), (22, 259, 9, 9, 22), (214, 225, 8, -20, 14)]:
        for i in range(11):
            start = x+i*0.83
            points = [(start, y), (start, y+length), (start+diagonal, y+length+abs(diagonal)),
                      (start+diagonal, y+length+abs(diagonal)+tail)]
            lanes.extend(strokes([at(u, v)[:2] for u, v in points], 0.25))
    flat('Signal traces', lanes, 1.625, trace, root)
    bodies, ends = [], []
    for x, y, columns, rows in [(75, 40, 3, 12), (172, 60, 2, 13), (225, 14, 3, 6),
            (15, 195, 4, 10), (115, 195, 10, 4), (145, 235, 3, 9), (58, 215, 3, 5),
            (190, 282, 9, 2), (53, 277, 4, 6), (33, 146, 9, 3), (170, 179, 7, 4)]:
        for i in range(columns):
            for j in range(rows):
                u, v, _ = at(x+i*2.55, y+j*1.75)
                ends.append(rect(u, v, 1.52, 0.78))
                bodies.append(rect(u, v, 0.83, 0.80))
    flat('Solder terminations', ends, 1.66, steel, root)
    flat('SMD bodies', bodies, 1.68, ceramic, root)
    alignment = []
    for i in range(15):
        y = 62 + i*3.2
        alignment.append([at(x, row)[:2] for x, row in
                          [(165, y), (166.8, y+1.8), (166.8, y+2.5), (165, y+0.7)]])
    flat('Socket silkscreen', alignment, 1.66, ochre, root)


def flange_gap_mm(moving, flange_bvh):
    # At flat, the underside vertices on the retaining ears lie directly above the flange.
    graph = bpy.context.evaluated_depsgraph_get()
    gaps = []
    for obj in moving:
        mesh = obj.evaluated_get(graph)
        for vertex in mesh.data.vertices:
            point = mesh.matrix_world @ vertex.co
            gaps.append(flange_bvh.find_nearest(point)[3])
    return min(gaps) / mm(1)


def resting_angle(plate, cpu_slot, cover=None):
    # Lower the selected plate assembly onto the same CPU package used in the GLB.
    moving = [obj for obj in plate.children if obj.type == 'MESH']
    if cover is not None:
        moving.append(cover)
    flange, lid = heat_spreader(steel, steel, cpu_slot)
    cpu_surfaces = [flange, lid, package_substrate(pcb, cpu_slot)]
    bpy.context.view_layer.update()
    cpu = {obj: world_bvh(obj) for obj in cpu_surfaces}

    def touches(deg):
        plate.rotation_euler.x = radians(deg)
        bpy.context.view_layer.update()
        for obj in moving:
            surface = world_bvh(obj)
            if any(surface.overlap(component) for component in cpu.values()):
                return True
        return False

    clear, touching = -95.0, 0.0
    if touches(clear):
        raise ValueError('载板全开时与 CPU 重叠')
    detail = ''
    if cover is None:
        # Bracket the first contact along the bare stroke, which can also be clear at flat.
        for deg in range(int(clear) + 1, 1):
            if touches(deg):
                clear, touching = deg - 1.0, float(deg)
                break
        else:
            clear = 0.0
            detail = f' (bare plate clears IHS flange by {flange_gap_mm(moving, cpu[flange]):.5f} mm)'
    elif not touches(touching):
        raise ValueError('有盖载板开合区间内找不到 CPU 接触点')
    while touching - clear > 0.0001:
        mid = (clear + touching) / 2
        if touches(mid):
            touching = mid
        else:
            clear = mid
    plate.rotation_euler.x = 0
    for obj in cpu_surfaces:
        bpy.data.objects.remove(obj, do_unlink=True)
    label = 'restingBareDeg' if cover is None else 'restingDeg'
    print(f'AM5 plate {label} = {clear:.5f}{detail}', flush=True)
    return clear


def cooler_mounts(assembly, cpu_seat):
    seat = 1.68  # Mask and artwork top out at 1.68 mm above the PCB datum.
    empty('SLOT_mb.aioStandoffs', (0, 0, seat), parent=assembly)
    empty('SLOT_mb.cooler.spacers', (0, 0, seat), parent=assembly)
    for side, x in [('E', HOLE_X), ('W', -HOLE_X)]:
        empty('SLOT_mb.cooler.bracket' + side, (x, 0, seat + SPACER_HEIGHT + FIT),
              (0, 0, 180 if side == 'W' else 0), assembly)
    empty('SLOT_mb.cooler.tower', (0, 0, cpu_seat + 4.325 + .0004), parent=assembly)
    for end, y, desk_x, desk_z in [('N', HOLE_Y, 16, -206), ('S', -HOLE_Y, 18, -192)]:
        name = 'mb.cooler.hook' + end
        pivot = empty('PIVOT_' + name, (0, y, seat), parent=assembly)
        holes = [circle(x, 0, 2.85) for x in (-HOLE_X, HOLE_X)]
        outline = [(-31, -2.8), (-27, -4.3), (-12, -3.1), (-5, -5.4), (5, -5.4),
                   (12, -3.1), (27, -4.3), (31, -2.8), (31, 2.8), (27, 4.3), (-27, 4.3), (-31, 2.8)]
        if end == 'S':
            outline = [(x, -v) for x, v in outline]
        hook = slab('HANDLE_' + name, rounded(outline, 1.1), 0, 6.7, black, pivot, .32, holes=holes)
        box('Retention lug', (11.2, 4.2, 3.1), (0, (-1 if y > 0 else 1) * 3, 7.8), .55, black, hook)
        screws = []
        for side, x in [('E', HOLE_X), ('W', -HOLE_X)]:
            slab('Backplate threaded boss', circle(x, y, 2.59), 1.60, 2.3, steel, assembly, .1,
                 holes=[circle(x, y, 1.78)])
            fixing = mounting_screw(name + '.screw' + side, (x, 0, 6.7 + FIT), 3.3,
                                    1.35, 1.63, 8.22, AMD_PITCH, 2, steel, pivot)
            screws.append((fixing, fixing.location.z))
        # Store the translation taking the actual lowest vertex, with both screws
        # loose, to the bench. The solid's flat underside surrounds its mass centre.
        for fixing, z in screws:
            fixing.location.z = z + mm(fixing['turns'] * fixing['pitchMm'])
        bpy.context.view_layer.update()
        graph = bpy.context.evaluated_depsgraph_get()
        evaluated = [obj.evaluated_get(graph) for obj in pivot.children_recursive if obj.type == 'MESH']
        lowest = min((obj.matrix_world @ v.co).z for obj in evaluated for v in obj.data.vertices)
        origin = pivot.matrix_world.translation
        pivot['desk'] = {'pos': [mm(desk_x) - origin.x, mm(-.2) - lowest, mm(desk_z) + origin.y], 'rot': []}
        for fixing, z in screws:
            fixing.location.z = z


def fan_headers(headers=None):
    # Centres and tongue directions estimated from the component-side layout, ASUS 1-2.
    headers = headers or [('CPU_FAN', 172, 18, 0), ('CPU_OPT', 172, 26, 0), ('AIO_PUMP', 179, 4, 0),
               ('CHA_FAN1', 50, 165, -90), ('CHA_FAN2', 236, 174, 0),
               ('CHA_FAN3', 112, 299, 180), ('CHA_FAN4', 209, 299, 180)]
    # Estimated cooler lead bends in board drawing coordinates. A lead going to the
    # bottom edge passes below the card, clear of the PCIe slot and the backplate.
    guides = [('Ram', 157, 164.5, 25), ('Io', 97, 155.5, 19),
              ('DimmCorner', 182, 172.5, 10), ('UnderCard', 155, 183.5, 6),
              ('IoFins', 101.2, 95.2, 21.3), ('IoPipes', 107.9, 116.9, 12.3),
              ('M2Edge', 146.1, 172.1, 13.5)]
    for name, x, row, height in guides:
        empty('ROUTE_mb.fan.' + name, at(x, row, height), parent=root)['certainty'] = 'hint'
    cpu_header = next((h for h in headers if h[0] == 'CPU_FAN'), None)
    if cpu_header:
        # A loose PWM lead parks beside the primary header, upstream of the DIMM bank.
        _, cx, row, _ = cpu_header
        intel = row < 10
        park_x = cx + 24 if intel else cx - 12
        park_row = max(row - 7, 3)
        empty('ROUTE_mb.fan.CpuPark', at(park_x, park_row + 5, 32), parent=root)['certainty'] = 'hint'
        # A pump lead follows the outer edge of the upper VRM bank before
        # turning in to the CPU header. This datum travels with the board.
        empty('ROUTE_mb.fan.PumpEdge',
              at(park_x - 47 if intel else park_x - 41, park_row + (27 if intel else 19), 34),
              parent=root)['certainty'] = 'hint'
    for name, x, row, turn in headers:
        base = empty(name + ' header', at(x, row), (0, 0, turn), root)
        box('Header base', (10.7, 5.4, 2.0), (0, 0, 2.60), .18, black, base)
        box('Polarising tongue', (5.7, .68, 5.5), (PWM_TONGUE_X, 2.98, 5.65), .18, black, base)
        for i in (-1.5, -.5, .5, 1.5):
            box('PWM pin', (.64, .64, 5.8), (i * 2.54, 0, 6.5), .12, gold, base)
        empty('SLOT_mb.fan.' + name, (0, 0, 3.6 + FIT), parent=base)['certainty'] = 'hint'
        # Read bottom-edge legends left to right and CHA_FAN1 from bottom to top.
        label('Fan header legend', name, 1.52, (5.4 if turn else -5.4, -4.2, 1.65),
              silk, base, (0, 0, 180 if turn else 0))


def socket():
    assembly = island('Socket hardware', 128, 91)
    seat = 5.35
    cpu_slot = empty('SLOT_mb.cpuSocket', (0, 0, seat), parent=assembly)
    slab('Socket base', rounded(rect(0, 0, 52, 64), 2), 1.6, 2.4, iron, assembly, 0.3)
    slab('Socket insulator', rounded(rect(0, 0, 45, 49), 1.4), 3.9, 2.65, black, assembly,
         0.12, holes=[rounded(rect(0, 0, 40.65, 40.65), 0.6)])
    box('LGA bed', (39.9, 39.9, 1.1), (0, 0, 4.53), 0.2, black, assembly)
    pins = []
    for row in range(42):
        for col in range(40):
            x, y = (col-19.5)*0.9, (row-20.5)*0.86
            if abs(y) < 0.8:
                continue
            pins.append([(x-0.29, y-0.19, 5.10), (x+0.17, y-0.21, 5.10),
                         (x+0.29, y+0.20, seat), (x-0.13, y+0.22, seat)])
    patches('LGA spring contacts', pins, gold, assembly)
    for sign in (-1, 1):
        cylinder('Index boss', 0.79, 1.30, (CPU_KEY_X, sign*20.1, 5.96), mat=black, parent=assembly)
    flat('Socket pin one', [[(-22.3, 23.9), (-22.3, 21.0), (-19.4, 23.9)]], 6.57, ochre, assembly)
    for x in (-21.3, 21.3):
        for y in (-28.3, 28.3):
            # Six-lobe socket-frame fasteners remain fixed when the Phillips hook screws lift.
            lobe = [(x + (1.29+.24*cos(6*a))*cos(a), y + (1.29+.24*cos(6*a))*sin(a))
                    for i in range(48) for a in [2*pi*i/48]]
            slab('Socket frame fastener', circle(x,y,2.6),4.0,.7,steel,assembly,.08,holes=[lobe])
    cooler_mounts(assembly, seat)

    # The plate points south from the north hinge. Its binding rotates -95° about X.
    hinge_y = 26.3
    hinge_z = seat+2.74
    plate = empty('PIVOT_mb.socket.plateOpen', (0, hinge_y, hinge_z), parent=assembly)
    edge = [(-22.6, 21.9), (-18, 23.3), (-7.5, 23.3), (-7.5, 27.6),
            (7.5, 27.6), (7.5, 23.3), (18, 23.3), (22.6, 21.9),
            (22.6, -21.5), (17.8, -25.0), (6, -25.0), (4.8, -28.1),
            (-4.8, -28.1), (-6, -25.0), (-17.8, -25.0), (-22.6, -21.5)]
    half_aperture = [(19.5, 19.6), (19.5, 5.1), (18.05, 3.7),
                     (18.05, -3.7), (19.5, -5.1), (19.5, -19.6)]
    aperture = half_aperture + [(-x, y) for x, y in reversed(half_aperture)]
    def in_plate(points):
        return [(x, y-hinge_y) for x, y in rounded(points, 1.1)]
    slab('HANDLE_mb.socket.plate', in_plate(edge), 0, 1.15, steel, plate, 0.14,
         holes=[in_plate(aperture)])
    cylinder('Plate pin', 1.15, 35, (0, 0, 0), (0, 90, 0), steel, plate)
    for x in (-15.5, 15.5):
        bearing = slab('Hinge bearing', rounded(rect(0, -1.2, 4.7, 6.4), 0.7),
                       -1.8, 3.6, alloy, assembly, 0.12, holes=[circle(0, 0, 1.36)])
        bearing.rotation_euler = (pi/2, 0, pi/2)
        bearing.location = tuple(map(mm, (x, hinge_y, hinge_z)))
    lift = empty('PIVOT_mb.socket.coverRaised', (0, -hinge_y, 0), parent=plate)
    visible = empty('PIVOT_mb.socket.coverStored', parent=lift)
    cap = slab('HANDLE_mb.socket.storeCover', rounded(rect(0, 0, 39.6, 41.1), 2.8),
               1.15, 2.1, gray, visible, 0.27)
    decoration = [label('Moulded legend', 'SOCKET AM5', 4.4, (-13, -1.4, 3.29), gray, visible)]
    legend = decoration[0]
    emboss = legend.modifiers.new('Raised lettering', 'SOLIDIFY')
    emboss.thickness = mm(0.28)
    emboss.offset = 1
    for y in (-13.8, 13.8):
        for i in range(3):
            decoration.append(box('Grip ridge', (20-i*1.2, 0.5, 0.45), (0, y+i*0.9, 3.33),
                                  0.14, gray, visible))
    join_meshes([cap, *decoration], cap)
    label('Stationary socket legend', 'AM5', 2.5, (-4.2, -30.5, 4.02), silk, assembly)
    plate['restingDeg'] = resting_angle(plate, cpu_slot, cover=cap)
    plate['restingBareDeg'] = resting_angle(plate, cpu_slot)

    # The eccentric nose reaches over the tongue when locked, and swings aft
    # of its path when open. The fixed journal supports the short end of the shaft.
    shaft_x, shaft_y, shaft_z = -8.4, -33.0, 10.65
    journal = slab('Cam journal', rounded(rect(0, -2.9, 5.4, 10.1), 0.8),
                   -1.7, 1.7, alloy, assembly, 0.12, holes=[circle(0, 0, 1.32)])
    journal.location = tuple(map(mm, (-7.5, shaft_y, shaft_z)))
    journal.rotation_euler = (pi/2, 0, pi/2)
    box('Journal foot', (6.1, 6.3, 1.5), (-8.35, -32.2, 2.35), 0.35, alloy, assembly)
    yaw = empty('PIVOT_mb.socket.leverUnhook', (shaft_x, shaft_y, shaft_z), parent=assembly)
    lever = empty('PIVOT_mb.socket.leverOpen', parent=yaw)
    # Points in socket X, relative to shaft Y/Z. Jog down along the arm so the
    # wire can sit in the throat of the hook, leaving room for the press stroke.
    # Raised shoulders clear the tongue as the 18° spring return lets the plate rise.
    wire = [(-11, 0, 0), (-6.8, 0, 0), (-5.5, 4.2, 1.55), (-3.4, 8.65, 0.02),
            (3.4, 8.65, 0.02), (5.7, 4.2, 1.55), (7.0, 0, 0), (24.5, 0, 0), (26.3, 1.9, -0.1), (26.3, 7, -1.4),
            (26.3, 50, -1.4), (26.7, 53, -1.2), (30.5, 57, 0.2), (31.1, 60, 0.8)]
    bent_rod([(x-shaft_x, y, z) for x, y, z in wire], 1.0, lever)

    # Stamped hook in X/Z. The roof takes the upward load and the turned-down
    # lip blocks the side exit until the user depresses the wire.
    profile = [(22.95, 3.8), (24.65, 3.8), (24.65, 10.40), (27.5, 10.40),
               (27.64, 9.05), (28.55, 9.05), (28.9, 11.42), (28.35, 12.05),
               (23.75, 12.05), (22.95, 11.25)]
    catch = slab('Lever catch', rounded(profile, 0.28), -1.45, 2.9, alloy, assembly, 0.11)
    catch.rotation_euler.x = pi/2
    catch.location.y = mm(14.8)

    # Keep the production socket frame and hook individually addressable for
    # the GLB collision check; batch all other stationary board details as usual.
    frame = [obj for obj in assembly.children if obj.type == 'MESH' and obj != catch]
    join_meshes(frame, frame[0])
    frame[0].name = 'Socket frame'


def dimm_slot(name, x, color, row=84):
    slot = island('DIMM ' + name, x, row)
    slot_id = 'mb.dimm.' + name
    seat = 4.10
    empty('SLOT_' + slot_id, (0, 0, seat), (0, 0, 90), slot)
    length = DIMM_WIDTH+1.2
    box('Channel floor', (5.8, length, seat-1.6), (0, 0, (seat+1.6)/2), 0.25, color, slot)
    for side in (-1, 1):
        box('Socket wall', (1.98, length, 5.1), (side*1.89, 0, seat+2.55), 0.19, color, slot)
    box('Polarizing rib', (2.00, 1.14, 3.45), (0, DIMM_KEY_X, seat+1.725), 0.09, gray, slot)
    pads = [rect(side*0.79, y, 0.12, 0.43) for side in (-1, 1)
            for y in DIMM_FINGER_X]
    flat('Channel contacts', pads, seat+0.03, gold, slot)
    # End profiles in Y/Z, extruded across the slot. The toe enters the PCB's lower side notch.
    end = DIMM_WIDTH/2+1.3
    fixed = [(0, 0), (3.3, 0), (3.5, 8.8), (0.5, 11.7), (-2.95, 9.9),
             (-2.95, 8.6), (-0.75, 7.9), (-0.75, 2.5)]
    detent = slab('Fixed detent', [(-u, v) for u, v in fixed], -2.75, 5.5, color, slot, 0.22)
    detent.location = (0, mm(-end), mm(seat))
    detent.rotation_euler = (pi/2, 0, pi/2)
    latch = empty('PIVOT_' + slot_id + '.latchOpen', (0, end, seat), parent=slot)
    clip = [(0, -1.5), (3.0, 0), (4.4, 5.4), (5.55, 10.0), (3.55, 12.0),
            (0, 11.1), (-2.78, 10.2), (-2.78, 9.60), (-0.72, 8.70), (-0.72, 2.5)]
    handle = slab('HANDLE_' + slot_id + '.latch', rounded(clip, 0.48), -2.8, 5.6,
                  color, latch, 0.15)
    handle.rotation_euler = (pi/2, 0, pi/2)
    label('Bank legend', name, 3.6, (-2.6, -76.2, 1.70), silk, slot)


def power_connector(name, x, row, n, horizontal):
    part = island(name, x, row)
    # ASUS E21902 V3, 1-2: EPS catches face the top edge; ATX_PWR faces the right edge.
    part.rotation_euler.z = pi if horizontal else pi/2
    pitch = 4.2
    width = pitch*n+1
    box('Power base', (width, 10.0, 1.7), (0, 0, 2.45), 0.16, black, part)
    # ASUS board drawing 1-2: DSSD / SDDS for the eight-pin socket, viewed
    # in the plug frame with the latch up. The four-pin socket uses its first half.
    cavities = [keyed_profile((i-(n-1)/2)*pitch, (row-.5)*pitch, 3.60, atx_square(i, row))
                for i in range(n) for row in range(2)]
    slab(name+' keyed shroud', rounded(rect(0, 0, width, 10), .16), 3.3, 9.2, black, part, holes=cavities)
    for i in range(n):
        for y in (-pitch/2, pitch/2):
            box('Power pin', (0.9, 0.9, 5.1), ((i-(n-1)/2)*pitch, y, 5.8), mat=steel, parent=part)
    box('Power latch', (8.8, 1.4, 1.75), (0, -5.5, 9.0), 0.16, black, part)
    return part


def rear_io_vrm():
    io = island('Rear I-O', 16, case.IO_ROW)
    # ATX integrated shield at the rear, with through-openings facing the connector cans.
    face = empty('Shield datum', at(-case.BOARD_REAR, case.IO_ROW), (90, 0, -90), root)
    ports = [
        (44, 15, gray), (24, 16, black),
        (3, 17, gray), (-18, 18, black), (-49, 18, black)]
    # ASUS E21902 p. 1-8: the leftmost stack has a two-corner HDMI mouth
    # below a one-corner DisplayPort. Both are open through the shield.
    u, v = -case.TOP_CAN_ROW_OFFSET, 10.7
    slot = empty('SLOT_mb.hdmi', (u, v, case.IO_SHEET/2), parent=face)
    slot['certainty'] = 'hint'
    hdmi = [(u+x, v+y) for x, y in case.hdmi_profile(.25)]
    dp_v = v+13.8
    empty('SLOT_mb.dp', (u, dp_v, case.IO_SHEET/2), parent=face)
    dp = [(u+x, dp_v+y) for x, y in [(-8, 2.6), (-8, -.6), (-6, -2.6), (8, -2.6), (8, 2.6)]]
    apertures = [hdmi, dp]
    for aperture, h in [(hdmi, v), (dp, dp_v)]:
        rim = rect(u, h, 17.4, 6.4)
        slab('Video socket sleeve', rim, -8.6, 8.1, steel, face, holes=[aperture])
        slab('Video socket floor', rim, -9, .4, black, face)
        slab('Video contact tongue', rect(u, h+.35, 11.5, .72), -8.6, 6.3, black, face)
    # The two video sockets share one can. Its stepped back meets the PCB under the I/O armour.
    slab('Stacked video can', rect(u, (dp_v+3.2+case.PCB_THICK)/2, 17.4, dp_v+3.2-case.PCB_THICK),
         -case.BOARD_REAR, case.BOARD_REAR-9, steel, face)
    box('Video can foot', (25, 17.4, 16.5), (-3.5, case.TOP_CAN_ROW_OFFSET, case.PCB_THICK+8.25), .35, steel, io)
    for y, height, resin in ports:
        # Estimated receptacle envelope, extended to the factory-fitted shield.
        center = (-y, case.PCB_THICK + height * .73)
        apertures.append(rounded(rect(*center, *case.PORT_OPENING), case.PORT_ROUND))
        slab('I-O receptacle sleeve', rect(*center, *case.PORT_SLEEVE), -case.BOARD_REAR-case.IO_SHEET, case.BOARD_REAR,
             steel, face, holes=[rect(*center, *case.PORT_MOUTH)])
        slab('I-O receptacle tongue', rect(center[0], center[1]-case.TONGUE_DROP, *case.PORT_TONGUE),
             -case.TONGUE_RECESS, case.TONGUE_DEPTH, resin, face)
    shield = rect(0, case.IO_CENTER, case.IO_SPAN-2*case.IO_MARGIN, case.IO_HEIGHT-2*case.IO_MARGIN)
    slab('Integrated I-O shield', shield, -case.IO_SHEET/2, case.IO_SHEET, alloy, face, holes=apertures)
    # Individual connector cans under the shroud, with their ports facing the rear panel.
    for y, height, insert in ports:
        box('I-O shield', (30, 17.7, height), (0, y, 1.6+height/2), 0.64, steel, io)
        for level in (0.34, 0.73):
            box('Connector opening', (0.4, 12.0, 4.0), (-15.1, y, 1.6+height*level),
                0.25, insert, io)
    hood = [(-15.8, -66), (5.3, -66), (13.6, -54), (13.6, 65),
            (4.9, 73), (-15.8, 73)]
    slab('I-O armour', hood, 19.7, 2.6, iron, io, 0.58)
    label('I-O legend', 'TUF GAMING', 5.4, (-5.4, -35, 22.34), silk, io, (0, 0, 90))
    flat('Armour accent', [[(-12, -56), (-9, -60), (-9, -36), (-12, -32)]], 22.34, ochre, io)
    vrm()


def vrm():
    for name, x, row, across, length, count, turn in [
            ('West VRM', 48, 83, 26, 127, 7, 0), ('North VRM', 123, case.NORTH_VRM_ROW, 24, 84, 5, 90)]:
        part = island(name, x, row)
        part.rotation_euler.z = radians(turn)
        box('VRM base', (across, length, 6), (0, 0, 4.7), 0.55, iron, part)
        for h in range(3):
            box('Cooling fin', (across+1.9+h*0.7, length-1.2, 0.74),
                (0, 0, 4.8+h*1.4), mat=alloy, parent=part)
        for i in range(count):
            y = (i-(count-1)/2)*length/count
            w, h = across/2, length/(count*2)-0.9
            fin = [(-w, y-h), (w-5.0, y-h), (w, y-h+4), (w, y+h),
                   (-w+4.5, y+h), (-w, y+h-3.9)]
            slab('Segmented VRM block', fin, 7.4, 13.6-i%2, iron, part, 0.42)
            grooves = [[(-w+1.2, y-h+2.7+j*1.4), (-w+1.2, y-h+3.2+j*1.4),
                        (w-6.8, y+h-3.8+j*1.4), (w-6.8, y+h-4.3+j*1.4)] for j in range(3)]
            flat('Fin grooves', grooves, 21.03-i%2, black, part)
            flat('Machined bevel', [[(w-4, y-h+1.5), (w-1, y-h+4.0),
                                    (w-1, y+h-1.5), (w-4, y+h-4.0)]], 21.02-i%2, alloy, part)
    for x, y, step_x, step_y, count in [(68, 49, 0, 9, 10), (90, 38, 10, 0, 8)]:
        for i in range(count):
            u, v, _ = at(x+i*step_x, y+i*step_y)
            box('Power choke', (6.6, 6.4, 5.0), (u, v, 4.1), 0.36, alloy, root)

    for row in (55, 65, 75, 85, 95, 105, 115):
        u, v, _ = at(82, row)
        cylinder('VRM capacitor', 2.75, 5.4, (u, v, 4.3), mat=gray, parent=root, sides=16)
        cylinder('Aluminium can', 2.55, 0.4, (u, v, 7.1), mat=steel, parent=root, sides=16)


def pcie(name, row, length, armored):
    part = island(name, case.PCIE_X if armored else 42+length/2, row)
    box(name+' floor' if armored else 'PCIe floor', (length, 8.6, 3.1), (0, 0, 3.15), 0.2, black, part)
    for y in (-2.95, 2.95):
        rail = name+(' north' if y > 0 else ' south') if armored else 'Expansion slot rail'
        box(rail, (length, 2.0, 6.4), (0, y, 6.8), 0.25,
            steel if armored else black, part)
    key_offset = 13.8 if armored else 12.2
    for x in (-length/2+0.9, -length/2+key_offset, length/2-0.9):
        box('Expansion key', (1.8, 6.4, 6.0), (x, 0, 6.6), 0.2, black, part)
    if armored:
        empty('SLOT_mb.pcie16_1', (0, 0, case.PCIE_SEAT), parent=part)
        # Across the slot, glTF +Z = Blender -Y. A negative turn lowers
        # the paddle extending toward the card tail (+X).
        pivot = empty('PIVOT_mb.pcieLatch', (length/2+4.5, 0, 2.1), parent=part)
        pivot['closedDeg'], pivot['openDeg'] = 0, -19
        # The tooth reaches sideways into the PCB retention notch. The longer
        # north wing remains accessible beside the card backplate.
        wing = [(2.0, -2.7), (5.0, -3.7), (10.0, -3.0), (12.0, 3.0),
                (10.8, 8.9), (6.2, 8.9), (3.0, 4.8), (2.0, 2.8)]
        slab('HANDLE_mb.pcieLatch', rounded(wing, .7), 5.2, 2.6, black, pivot, .12)
        box('Retention tooth', (5.1, 2.6, 1.5), (1.45, 0, 7.75), .2, black, pivot)
        # Off-centre cheeks join the paddle to its axle while the centre
        # stays clear of the thin PCB hook as it travels to the slot floor.
        for side in (-1, 1):
            cheek = slab('Pivot cheek', [(0, -.4), (2, -.4), (5, 5.4), (2.2, 6.5), (0, 1.4)],
                         0, 1, black, pivot)
            cheek.rotation_euler.x = pi/2
            cheek.location.y = mm(side*2.0 + .5)
    elif length > 50:
        hook = [(length/2-1, -2.9), (length/2+3, -2.9), (length/2+8, -5.1),
                (length/2+10, -5.1), (length/2+10, 4.5), (length/2+6, 4.5), (length/2, 2.5)]
        slab('PCIe release', hook, 5.0, 4.2, black, part, 0.35)


def m2_socket():
    # The M.2_1 connector is on the RIGHT in the full board layout (manual 1-2).
    # Local +Y runs from the contact edge towards the 2280 post on the left.
    seat = 4.4
    slot = empty('SLOT_mb.m2_1', at(153, 161, seat), (0, 0, 90), root)
    housing = box('M.2_1 housing', (23.5, 4.8, 1.85), (0, 0.7, -0.98), 0.10, gray, slot)
    shell = [housing, box('Back stop', (23.5, 1.3, 2.7), (0, -1, 0.44), 0.09, gray, slot)]
    for sign in (-1, 1):
        shell.append(box('Tongue guide', (1.68, 4.8, 3.2), (sign*10.92, 0.7, 0.54),
                         0.1, gray, slot))
    # Slot lead-in widens towards the mouth to admit the pitched card.
    roof = slab('Angled socket roof', [(-0.55, 1.04), (3.2, 2.20), (3.2, 2.53), (-0.55, 2.53)],
                -10.45, 20.9, gray, slot)
    roof.rotation_euler = (pi/2, 0, pi/2)
    shell.extend([roof, box('M-key rib', (0.72, 2.43, 2.38), (KEY_X, 0.83, 1.11),
                            0.06, gray, slot)])
    join_meshes(shell, housing)
    # Gold spring tips in the floor, solder tails visible behind the moulding.
    contact_x = [9.25-i*0.50 for i in range(38) if not 29 <= i <= 32]
    flat('M.2 contacts', [rect(x, 1.6, 0.30, 2.5) for x in contact_x], -0.045, gold, slot)
    flat('M.2 solder tails', [rect(x, -2.2, 0.30, 1.4) for x in contact_x], -2.7, steel, slot)

    for length in (42, 60):
        slab('Threaded length mount', circle(0, length, 2.7, 6), 1.6-seat, 1.05, steel,
             slot, 0.08, holes=[circle(0, length, 1.06)])
    for length in (42, 60, 80):
        label('M.2 length legend', '22'+str(length), 1.7, at(153-length-2.2, 166.6, 1.70), silk, root)
    label('M.2 slot legend', 'M.2_1(SOCKET3)', 1.55, at(155.5, 146.5, 1.70), silk, root)
    pad_z = seat - PAD_THICKNESS - 0.015
    box('Factory M.2 rubber', (PAD_SIZE+0.35, PAD_SIZE+0.35, pad_z-1.6),
        at(102, 161, (pad_z+1.6)/2), 0.16, black, root)
    empty('SLOT_mb.m2_1.pad', at(102, 161, pad_z), parent=root)

    # The heatsink's left screw passes through the centre of the 2280 Q-Latch post.
    tail_x, tail_y, _ = at(73, 161)
    def post(name, radius, bore, bottom, top):
        slab(name, circle(tail_x, tail_y, radius), bottom, top-bottom, steel, root,
             0.04, holes=[circle(tail_x, tail_y, bore)])

    post('2280 shoulder', 2.65, 0.86, 1.6, seat-0.025)
    post('2280 threaded hub', 1.40, 0.86, seat-0.025, seat+1.75)
    pivot = empty('PIVOT_mb.m2_1.latch', (tail_x, tail_y, seat+PCB_THICKNESS+0.045), parent=root)
    pivot['openDeg'] = 90.0
    # A half collar. When open its flat side faces the end of the card. When closed
    # its curved lip overlaps one side of the copper annulus around the end cutout.
    arc = [radians(4+i*172/32) for i in range(33)]
    collar = [(2.95*cos(a), 2.95*sin(a)) for a in arc]
    collar.extend((1.45*cos(a), 1.45*sin(a)) for a in reversed(arc))
    handle = slab('HANDLE_mb.m2_1.latch', collar, 0, 0.76, gray, pivot, 0.06)
    slab('Latch thumb', rounded([(-1.1, 2.4), (-0.67, 4), (-0.65, 5.55),
                                 (0.65, 5.55), (0.67, 4), (1.1, 2.4)], 0.20),
         0.06, 0.96, gray, handle, 0.07)


def m2_desk_pose(pivot, plate, heads):
    # Roll the flipped cover towards its centre of mass until its long edge and
    # both loose screw rims touch the same plane. Use the actual bevelled vertices.
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    inv = pivot.matrix_world.inverted()

    def vertices(obj, lift=0):
        mesh = obj.evaluated_get(graph)
        local = inv @ mesh.matrix_world
        offset = Vector((0, 0, lift))
        return [local @ vertex.co + offset for vertex in mesh.data.vertices]

    edge = vertices(plate)
    rims = [vertices(head, mm(head.parent['turns'] * head.parent['pitchMm'])) for head in heads]
    axis = heads[1].parent.location - heads[0].parent.location
    outward = Vector((axis.y, -axis.x, 0)).normalized()
    # The two identical screw heads have equal support height for any normal
    # perpendicular to the line joining their axes. Find the third contact.
    lo, hi = 0.0, 1.0
    def heights(slope):
        normal = Vector((0, 0, 1)) + slope*outward
        return max(map(normal.dot, edge)), max(map(normal.dot, rims[0]))
    level_edge, level_rim = heights(lo)
    tipped_edge, tipped_rim = heights(hi)
    if level_edge >= level_rim or tipped_edge <= tipped_rim:
        raise ValueError('散热片边缘与螺丝支点未夹住桌面平衡姿态')
    for _ in range(28):
        mid = (lo+hi)/2
        lip, screw = heights(mid)
        if lip < screw:
            lo = mid
        else:
            hi = mid
    normal = (Vector((0, 0, 1)) + outward*((lo+hi)/2)).normalized()
    level = max(normal.dot(v) for v in edge + rims[0] + rims[1])
    # Ordered glTF X/Z turns take the supporting plane's outward normal to -Y.
    # Lay the cover parallel to the board's top edge, beyond the CPU power sockets.
    return {'pos': [mm(-5), mm(-0.2) + level - pivot.matrix_world.translation.z, mm(-183)],
            'rot': [{'axis': 'x', 'deg': 180 + degrees(asin(normal.y))},
                    {'axis': 'z', 'deg': degrees(atan2(normal.x, normal.z))}]}


def m2_heatsink(intel=False):
    # Keep the movable frame at identity; the fixed mount carries the board datum.
    base = empty('M.2_1 cover seat', at(122, 161, 8.15), parent=root)
    pivot = empty('PIVOT_mb.m2_1.heatsink', parent=base)
    screws = [(-49, 0), (51, 4)]
    mounting_hole = (43.1, -3)
    outline = [(-55, -8.5), (-52.5, -11), (53, -11), (56, -8),
               (56, 10.5), (-54.2, 10.5), (-55, 9.7)]
    if intel:
        # Z790 M.2_1 also accepts a 22110. The 2280 Q-Latch is independent
        # of the heatsink screws. This frame is turned 180° by the Z790 builder.
        screws = [(-82, 0), (43, 4)]
        mounting_hole = (-89.1, -4)
        outline = [(-86,-10),(-83,-11),(46,-11),(49,-8),(49,10),(-83,10),(-86,7)]
    plate = slab('HANDLE_mb.m2_1.heatsink', rounded(outline, 0.65), 0, 3.6, iron, pivot, 0.25,
                 holes=[circle(x, y, 1.15) for x, y in screws] + ([] if intel else [circle(*mounting_hole, 4.35)]))
    trim = empty('M.2 cover finish', parent=plate)
    # Broken grid and machined rails follow the factory short cover.
    grid = []
    for x in range(-52, 55, 5):
        for y in (-7.5, -2.5, 2.5, 7.5):
            if (x < -22 and abs(y) < 5 or
                    any((x-u)**2+(y-v)**2 < r*r for u, v, r in
                        [(*mounting_hole, 7), (*screws[0], 4.8), (*screws[1], 4.8)])):
                continue
            grid.extend([rect(x, y, 0.20, 3.75), rect(x, y, 3.75, 0.20)])
    flat('Engraved grid', grid, 3.605, alloy, trim)
    label('Upper M.2 legend', 'M.2', 3.0, (-43, -1.2, 3.61), silk, trim)
    flat('M.2 stripes', [[(x, 1.2), (x+1.1, 1.2), (x+3.0, -1.15), (x+1.9, -1.15)]
                          for x in (-35, -32.6, -30.2, -27.8)], 3.61, silk, trim)

    pad_mat = material('Thermal compound', (0.48, 0.55, 0.56), roughness=0.92)
    film_mat = material('Peel liner', (0.23, 0.55, 0.70), roughness=0.23)
    slab('Thermal pad', rounded(rect(-8, 0, 69, 17.8), 0.45), -1.25, 1.25, pad_mat, pivot)
    peel = empty('PIVOT_mb.m2_1.film', parent=pivot)
    # Bend the integral pull tab beyond the factory SSD label; the rest lies flat.
    liner = [(-42.7, -9.05), (26.7, -9.05), (26.7, 9.05), (-38.35, 9.05),
             (-38.35, 9.65), (-38.5, 12.2), (-42.35, 12.2), (-42.55, 9.65),
             (-42.55, 9.05), (-42.7, 9.05)]
    film = slab('HANDLE_mb.m2_1.film', rounded(liner, 0.24), -1.287, 0.035, film_mat, peel)
    for vertex in film.data.vertices:
        vertex.co.z -= max(0, vertex.co.y-mm(9.65)) * 0.21

    heads = []
    for suffix, (x, y) in zip(('A', 'B'), screws):
        screw_pivot = empty('PIVOT_mb.m2_1.screw'+suffix, (x, y, 3.6), parent=pivot)
        screw_pivot['pitchMm'] = 0.4
        screw_pivot['turns'] = 3
        # Countersunk Phillips drive cut into the top face; no painted cross.
        cross = [(-0.32, 1.55), (0.32, 1.55), (0.32, 0.32), (1.55, 0.32),
                 (1.55, -0.32), (0.32, -0.32), (0.32, -1.55), (-0.32, -1.55),
                 (-0.32, -0.32), (-1.55, -0.32), (-1.55, 0.32), (-0.32, 0.32)]
        head = slab('HANDLE_mb.m2_1.screw'+suffix, circle(0, 0, 2.35), 0.02, 0.68,
                    black, screw_pivot, 0.09, holes=[cross])
        cylinder('Drive floor', 1.9, 0.12, (0, 0, 0.10), mat=black, parent=head)
        cylinder('Captive shank', 0.69, 7.4, (0, 0, -3.65), mat=black, parent=head)
        heads.append(head)
    desk = m2_desk_pose(pivot, plate, heads)
    if intel:
        # The entire Z790 mount faces the opposite direction. Its parking
        # translation is in this frame, while the desk remains north of the PCB.
        desk['pos'][0], desk['pos'][2] = mm(-42), mm(183)
    pivot['desk'] = desk
    if intel:
        x,y,_ = at(40,161)
        slab('22110 standoff',circle(x,y,2.45),1.6,6.52,steel,root,.08,holes=[circle(x,y,.90)])
    rx, ry, _ = at(165 if intel else 173, 157)
    slab('Right cover standoff', circle(rx, ry, 2.45), 1.6, 6.52, steel, root, 0.08,
         holes=[circle(rx, ry, 0.90)])


def storage():
    m2_socket()
    m2_heatsink()
    row, x, width = 268, 129, 203
    part = island('M.2 heatsink', x, row)
    slab('SSD cover', rounded(rect(0, 0, width, 15.5), 2.0), 2.8, 5.5, iron, part, 0.45)
    lines = [rect(0, -5, width-12, 0.32), rect(0, 4.8, width-12, 0.32)]
    for i in range(int(width/6)-3):
        u = -width/2+10+i*6
        lines.append([(u, -6.4), (u+0.34, -6.4), (u+4.8, 6.2), (u+4.46, 6.2)])
    flat('Heat spreader milling', lines, 8.32, alloy, part)
    for u in (-width/2+3.8, width/2-3.8):
        screw(u, 0, 8.32, 1.75, part)
    label('M.2 legend', 'M.2', 3.4, (-width/2+9, -1.8, 8.35), silk, part)
    pch = island('B650 chipset', 193, 216)
    shell = [(-17, -28), (12, -28), (19, -20), (19, 23), (13, 29),
             (-12, 29), (-19, 22), (-19, -23)]
    slab('Chipset sink', shell, 2.4, 8.5, iron, pch, 0.65)
    for i in range(5):
        x = -16+i*2.2
        flat('Chipset milling', [[(x, 18), (x+0.9, 18.9), (x+0.9, -18), (x, -17)]],
             10.92, alloy, pch)
    chevron = [(-11, 10), (0, 4.9), (11, 10), (11, 6.8), (0, 1.5), (-11, 6.8)]
    flat('Chipset insignia', [chevron], 10.94, ochre, pch)
    label('Chipset legend', 'B650', 6.2, (-8.5, -7.5, 10.95), silk, pch)
    for number, row in enumerate((197, 214, 231, 248), 1):
        board_port(root, number, at(243.7, row, 5.45), True, black, gold, silk)


def board_controllers(led_layout=None):
    for x, row, size, turn in [(127, 208, 13.8, 0), (34, 218, 8.4, 45),
                              (67, 147, 6, 0), (152, 282, 7.6, 0), (31, 255, 7, 0)]:
        chip = island('Controller IC', x, row)
        chip.rotation_euler.z = radians(turn)
        box('IC package', (size, size, 1.1), (0, 0, 2.19), 0.24, black, chip)
        pins = []
        for i in range(15):
            u = (i-7)*size/18
            for side in (-1, 1):
                v = side*(size/2+0.44)
                pins.extend([rect(u, v, 0.24, 1.05), rect(v, u, 1.05, 0.24)])
        flat('Gullwing leads', pins, 1.78, steel, chip)
        flat('Pin one dot', [circle(-size*0.34, size*0.34, 0.44, 8)], 2.75, gray, chip)
    for x, row, width, height in [(59, 165, 7, 12), (151, 263, 7, 12)]:
        connector = island('Internal header', x, row)
        shell = rect(0, 0, width, height)
        slab('Header shroud', shell, 1.6, 5.6, black, connector, 0.18,
             holes=[rect(0, 0, width-2, height-2)])
        for y in range(2-height//2, height//2-1, 2):
            for u in (-1.0, 1.0):
                box('Contact pin', (0.47, 0.47, 3.0), (u, y, 3.2), mat=steel, parent=connector)
    # Untinted lenses at rest. Keep the four POST emission colours on their materials.
    lights = [('CPU', '#ff3024'), ('DRAM', '#ffc600'), ('VGA', '#ffffff'), ('BOOT', '#baff32')]
    for i, (name, color) in enumerate(lights):
        if led_layout is None:
            u, v, _ = at(235.5, 20+i*2.3)
            lamp, legend, turn = (u+3.6, v, 1.95), (u-4.2, v-0.63, 1.72), 0
        else:
            x, row = led_layout[i]
            lamp, legend, turn = at(x, row, 1.95), at(x+.5, row-1.1, 1.72), 90
        lens = material('Q-LED ' + name, (.22, .23, .20), roughness=.30)
        lens['litColor'] = color
        box('LED_mb.qled.' + name, (1.9, 1.05, .6), lamp, mat=lens, parent=root)
        label('LED legend', name, 1.63, legend, silk, root, (0, 0, turn))


def lower_board():
    battery = island('CMOS battery', 85, 226)
    cylinder('Coin cell socket', 12.0, 3.9, (0, 0, 3.55), mat=black, parent=battery)
    cylinder('CR2032', 10.0, 2.1, (0, 0, 5.45), mat=steel, parent=battery)
    label('Battery polarity', '+', 6.9, (-2.0, -1.8, 6.52), gray, battery)
    label('Battery type', 'CR2032', 2.5, (-4.7, -4.2, 6.52), gray, battery)
    box('Battery clip', (5.5, 3.0, 1.1), (0, 9.1, 6.55), 0.25, alloy, battery)
    for x, row in [(12, 248), (18, 254), (12, 265), (18, 271), (12, 282)]:
        cylinder('Audio capacitor', 2.4, 6.4, at(x, row, 4.8), mat=gold, parent=root)
        cylinder('Capacitor top', 1.95, 0.25, at(x, row, 8.1), mat=steel, parent=root)
    for x, row, count in [(65, 299, 4), (135, 298, 5), (184, 298, 5)]:
        header = island('Pin header', x, row)
        box('Header base', (count*2.54+1.2, 5.9, 2.5), (0, 0, 2.85), 0.15, black, header)
        for i in range(count):
            for y in (-1.27, 1.27):
                if i == 0 and y < 0:
                    continue
                box('Header pin', (0.62, 0.62, 3.15), ((i-(count-1)/2)*2.54, y, 5.67),
                    mat=gold, parent=header)
    label('Board model', 'TUF GAMING  B650-PLUS WIFI', 4.1, at(44, 192, 1.72), silk, root)
    label('Board socket', 'SOCKET AM5', 2.7, at(92, 147, 1.72), silk, root)
    label('Memory channels', 'DDR5', 3.3, at(225, 151, 1.72), silk, root, (0, 0, 90))
    label('PCIe legend', 'PCIEX16_1', 2.4, at(43, 175, 1.72), silk, root)


def pack_fixed_geometry(keep):
    # All fixed components of the same material can share a draw call. Keep the
    # positioning and animation empties intact and each moving mechanism selectable.
    def protected(obj):
        return obj.name.startswith((*RESERVED_NODE_PREFIXES, 'ROUTE_')) or obj.name in keep

    fixed = {}
    for obj in list(root.children_recursive):
        if obj.type != 'MESH' or obj.children or protected(obj) or len(obj.material_slots) != 1:
            continue
        ancestor = obj.parent
        while ancestor != root and ancestor.type == 'EMPTY' and not protected(ancestor):
            ancestor = ancestor.parent
        if ancestor == root:
            fixed.setdefault(obj.data.materials[0], []).append(obj)
    bpy.context.view_layer.update()
    for mat, objects in fixed.items():
        for obj in objects:
            world = obj.matrix_world.copy()
            obj.parent = root
            obj.matrix_world = world
        active = objects[0]
        join_meshes(objects, active)
        active.name = 'Board - ' + mat.name
    for obj in list(root.children):
        if obj.type == 'EMPTY' and not obj.children and not protected(obj):
            bpy.data.objects.remove(obj, do_unlink=True)


def finish_board(extra_keep=()):
    collision_meshes = {'EPS 8 pin keyed shroud', 'ATX PCB', 'Integrated I-O shield', 'Socket frame', 'Lever catch', 'M.2_1 housing',
                        'PCIEX16_1 floor', 'PCIEX16_1 north', 'PCIEX16_1 south'}
    collision_meshes.update('LED_mb.qled.' + name for name in ('CPU', 'DRAM', 'VGA', 'BOOT'))
    collision_meshes.update(extra_keep)
    pack_fixed_geometry(collision_meshes)
    # Raise the pick surfaces 0.01 mm above the mask to avoid coincident ray hits.
    grip_material = material('Invisible edge grip', (0, 0, 0))
    grip_material.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = 0
    grip_material.surface_render_method = 'BLENDED'
    grips = [box('HANDLE_mb.grip' + side, (4, 130, 1.6), (x, y, 0.81), mat=grip_material, parent=root)
             for side, x, y in [('W', -120, -68), ('E', 120, 50)]]
    export_glb(out, keep=collision_meshes)
    for grip in grips:
        grip.hide_render = True  # Workbench previews ignore the material alpha.
    render_preview(preview, (0.78, -0.70, 1.65))


if __name__ == '__main__':
    board_blank()
    socket()
    for bank, x, color in [('A1', 185, black), ('A2', 194, gray), ('B1', 204, black), ('B2', 213, gray)]:
        dimm_slot(bank, x, color)
    rear_io_vrm()
    eps_header = power_connector('EPS 8 pin', 59, 8, 4, True)
    empty('SLOT_mb.atx12v1', (0, 0, 3.35), parent=eps_header)  # 0.05 mm above the socket floor
    power_connector('EPS 4 pin', 42.5, 8, 2, True)
    atx_header = power_connector('ATX 24 pin', 236.5, 83, 12, False)
    empty('SLOT_mb.atxPwr', (0, 0, 3.35), parent=atx_header)
    pcie('PCIEX16_1', case.PCIE_ROW, 90, True)
    pcie('PCIEX1_1', 224, 24, False)
    pcie('PCIEX16_2', 244, 90, False)
    pcie('PCIEX1_2', 284, 24, False)
    storage()
    board_controllers()
    lower_board()
    add_headers(root, at, black, steel, gold, silk)
    fan_headers()
    finish_board()
