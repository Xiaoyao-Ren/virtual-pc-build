"""Corsair RMx 2024 modular PSUs. AC face at z=0, body along Blender -Z."""
from math import cos, pi, radians, sin

import case_dimensions as d
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from eps_connector import peripheral_profile, atx_square, keyed_profile
from native_12v import receptacle
from profiles import circle, label, rect, rounded, slab


def build_rmx(watts):
    out, preview = parse_args()
    reset_scene()
    root = empty('PART_ROOT')
    empty('SLOT_psu.bracket', parent=root)
    empty('SLOT_psu.screws', parent=root)
    w, h, depth = d.PSU_WIDTH, d.PSU_HEIGHT, d.PSU_DEPTH
    steel = material('Anthracite powder coat', (.064, .072, .080), .64, .42)
    moulding = material('Black connector housing', (.026, .029, .033), .08, .44)
    dark = material('Recess graphite', (.011, .013, .016), .08, .65)
    rotor = material('Fan impeller', (.108, .118, .127), .22, .46)
    tin = material('Tinned contacts', (.47, .49, .50), .82, .31)
    ink = material('Panel legends', (.68, .70, .71), .05, .57)

    def vent(x, y, radius, angle=0):
        """Stamped three-arm opening, repeated across the intake and exhaust sheets."""
        points = []
        for arm in range(3):
            a = angle + arm*2*pi/3
            for r, t in [(radius, a-.25), (radius, a+.25), (radius*.33, a+pi/3)]:
                points.append((x+r*cos(t), y+r*sin(t)))
        return points

    def ac_panel():
        fixings = [d.psu_ac_point(u, v) for u, v in d.PSU_HOLES]
        # The inscribed flats of the simplified bore clear the nominal 32-sided shank.
        bore_radius = (d.SCREW_DIAMETER/2 + .001) / cos(pi/24)
        holes = [circle(x, y, bore_radius, 24) for x, y in fixings]
        ix, iy = 54, -1
        sx, sy = 29, 8
        kx, ky = sx, -17
        for row in range(10):
            for col in range(18):
                x, y = w/2-5-col*8-4*(row%2), 10+row*7-h/2
                if (x < 12 or y > 24) and all((x-a)**2+(y-b)**2 > 7**2 for a, b in fixings):
                    holes.append(vent(x, y, 3.55, pi/2))
        inlet = [(ix+x, iy+y) for x, y in d.iec_profile(1.5)]
        well = [(ix+x, iy+y) for x, y in d.iec_profile(.3)]
        switch_hole = rounded(rect(sx, sy, 19.2, 12.8), .85)
        holes.extend([inlet, switch_hole, circle(kx, ky, 4.5)])
        slab('PSU AC plate', rounded(rect(0, 0, w, h), 2.5), -1, 1, steel, root, holes=holes)
        slab('IEC flange', rounded(rect(ix, iy, 23, 35), 2.4), 0, .9, moulding, root, holes=[well])
        slab('IEC inlet walls', inlet, -14, 14, moulding, root, holes=[well])
        slab('IEC floor', well, -14.5, .5, dark, root)
        for dx, dy in d.C14_BLADES:
            box('IEC blade', (3.8, 1.5, 9.5), (ix+dx, iy+dy, -9.25), .15, tin, root)
        empty('SLOT_psu.ac', (ix, iy, .9), parent=root)

        slab('Power switch bezel', rounded(rect(sx, sy, 22.2, 15.7), 1.7), 0, 1.15, moulding, root,
             holes=[switch_hole])
        slab('Switch well', rect(sx, sy, 19.6, 13.3), -4.4, .5, dark, root)
        # The local glTF Z axis is Blender -Y. O is depressed in the shipped pose.
        pivot = empty('PIVOT_psu.rocker', (sx, sy, 1.05), (0, -8, 0), root)
        pivot['offDeg'], pivot['onDeg'] = 8, -8
        for state, side in [('on', 1), ('off', -1)]:
            # The two halves meet on the hinge. Only the outer corners are rounded.
            half = rounded(rect(0, 0, 18.6, 12.2), .85)
            half = [(side*(x-4.65), y) for x, y in half if x > 0]
            half += [(-side*4.65, 6.1), (-side*4.65, -6.1)]
            cap = slab('HANDLE_psu.rocker.'+state, half, -1.45, 2.35, dark, pivot)
            cap.location.x = side*.00465
            if state == 'on':
                box('On mark', (3.7, .58, .06), (0, 0, .94), mat=ink, parent=cap)
            else:
                ring = slab('Off mark', circle(0, 0, 1.7), 0, .06, ink, cap, holes=[circle(0, 0, 1.14)])
                ring.location.z = .00091
        cylinder('Fan control collar', 8.4, 1.3, (kx, ky, .65), mat=moulding, parent=root)
        flutes = []
        for i in range(64):
            r = 7.5 if i%2 else 7.8
            flutes.append((kx+r*cos(i*pi/32), ky+r*sin(i*pi/32)))
        slab('Knurled fan control', flutes, 1.3, 4.4, moulding, root, .25)
        box('Dial index', (.75, 2.7, .09), (kx, ky-5.25, 5.72), mat=ink, parent=root)

    def fan_panel():
        fan = empty('Fan panel', (0, h/2, -depth/2), (-90, 0, 0), root)
        radius = d.PSU_FAN/2
        square = watts == 1000
        grille = rounded(rect(0, 0, 2*radius, 2*radius), 2) if square else circle(0, 0, radius, 80)
        slab('Folded fan surround', rect(0, 0, w, depth), -1, 1, steel, fan, holes=[grille])
        perforations = []
        screws = [(x, y) for x in (-62,62) for y in (-62,62)] if square else []
        for row in range(-8, 9):
            for col in range(-8, 9):
                x, y = 8.8*(col+.5*(row%2)), 7.65*row
                inside = max(abs(x), abs(y)) < radius-5 if square else x*x+y*y < (radius-5)**2
                if inside and all((x-u)**2 + (y-v)**2 > 7**2 for u, v in screws):
                    perforations.append(vent(x, y, 4.1, pi/2))
        perforations.extend(circle(x, y, 2.6, 16) for x, y in screws)
        slab('PSU fan grille', grille, -1, 1, steel, fan, holes=perforations)
        for x, y in screws:
            cylinder('Fan frame screw', 2.38, .8, (x, y, -.54), mat=dark, parent=fan, sides=16)
        cylinder('Fan hub', 19, 6, (0, 0, -7), mat=rotor, parent=fan)
        for i in range(9):
            a = 2*pi*i/9
            blade = [(r*cos(a+t), r*sin(a+t)) for r, t in
                     [(15, -.23), (42, -.07), (68, .20), (68, .46), (49, .49), (17, .21)]]
            slab('Swept blade', rounded(blade, 3), -8.3, 1.8, rotor, fan)
        slab('Fan well', circle(0, 0, radius, 64), -15, 1, dark, fan)

    def modular_panel():
        # Face-on manufacturer view, +X to the reader's right, +Y up in this drawing.
        panel = empty('Modular panel', (0, 0, -depth), (180, 0, 0), root)
        ports = [(27, 23, 40, 10, 9, 2), (59, 23, 23, 10, 5, 2), (81, 22, 20, 10, 6, 2)]
        cpu_pcie = [(99,22), (116,22), (135,22), (116,43), (135,43)]
        sata_x = (13, 27, 42)
        if watts == 1000:
            cpu_pcie.insert(3, (99, 43))
            sata_x = (13, 27, 42, 57, 72)
        ports += [(u, v, 11, 19, 2, 4) for u, v in cpu_pcie]
        ports += [(u, 41, 14, 10, 3, 2) for u in sata_x]
        windows = []
        for u, v, width, height, cols, rows in ports:
            x, y = u-w/2, h/2-v
            outline = rounded(rect(x, y, width, height), .6)
            shared = (u, v) in cpu_pcie
            motherboard = cols in (9, 5)
            if shared:
                number = cpu_pcie.index((u, v)) + 1
                empty(f'SLOT_psu.cpuPcie{number}', (x, y, 0), (0, 0, 90), panel)
                # In the upright panel photo the latch windows open to the right.
                left, right = x-width/2, x+width/2
                low, high = y-height/2, y+height/2
                windows.append(rounded([(left, low), (right, low), (right, y-3.4), (right+2.3, y-3.4),
                                        (right+2.3, y+3.4), (right, y+3.4), (right, high), (left, high)], .35))
                box('CPU PCIe latch lip', (.75, 5.8, 1.5), (right+.35, y, -3.45), .09, moulding, panel)
            else:
                # All horizontal latches face up except the SATA/PATA latches.
                if motherboard:
                    empty(f'SLOT_psu.mb{2*cols}', (x, y, 0), (0, 0, 180), panel)
                else:
                    socket = f'sata{sata_x.index(u)+1}' if cols == 3 else '12v2x6'
                    empty('SLOT_psu.'+socket, (x, y, 0), parent=panel)
                side = -1 if cols == 3 else 1
                rim = rect(0, 0, width, height)
                top = height/2
                rim[3:3] = [(3.4, top), (3.4, top+2.6), (-3.4, top+2.6), (-3.4, top)]
                windows.append(rounded([(x+a, y+side*b) for a, b in rim], .35))
                box('Horizontal latch lip', (5.8, .75, 1.5), (x, y+side*(top+.35), -3.45), .09, moulding, panel)
            if cols == 6:
                receptacle(empty('Native socket datum', (x, y, 0), parent=panel), moulding, tin, dark)
                continue
            pitch = 3.0 if cols == 6 else 4.2
            cell = 3.60 if shared or motherboard else (2.05 if cols == 6 else 2.95)
            cavities = []
            pins = []
            for col in range(cols):
                for row in range(rows):
                    px, py = x+(col-(cols-1)/2)*pitch, y+(row-(rows-1)/2)*pitch
                    pins.append((px, py))
                    if motherboard:
                        # The installed plug is turned 180 degrees about the panel normal.
                        square = atx_square(cols-1-col, 1-row)
                        cavities.append([(px-u, py-v) for u, v in keyed_profile(0, 0, cell, square)])
                    elif cols == 3:
                        cavities.append(peripheral_profile(px, py, cell, col, row))
                    else:
                        cavities.append(rect(px, py, cell, cell))
            if cols == 6:  # Native 12V-2x6, four sideband contacts below the power rows.
                signals = [(x+(i-1.5)*2, y-3.65) for i in range(4)]
                pins.extend(signals)
                cavities.extend(rect(px, py, 1.0, .8) for px, py in signals)
            well = 9.4 if shared or motherboard or cols == 3 else 2.8
            slab('Receptacle', outline, -well, well, moulding, panel, holes=cavities)
            slab('Socket well', outline, -well-.3, .3, dark, panel)
            for px, py in pins:
                pin = 5.1 if shared or motherboard or cols == 3 else .4
                box('Contact', (.55, .55, pin), (px, py, -well+pin/2), mat=tin, parent=panel)
        slab('Modular end plate', rounded(rect(0, 0, w, h), 2.5), -1.4, 1, steel, panel, holes=windows)
        if watts == 1000:
            # The face-on artwork groups the sockets by the cable supplied with the PSU.
            for u, v, width, height in [(37, 19, 66, 21), (80, 19, 20, 21), (120, 33, 55, 49), (41, 46, 75, 22)]:
                x, y = u-w/2, h/2-v
                slab('Printed connector group', rect(x, y, width, height), -.37, .01, ink, panel,
                     holes=[rect(x, y, width-.36, height-.36)])
        for caption, u, v in [('MOTHERBOARD', 18, 13), ('12V-2x6', 72, 13), ('CPU / PCIe', 111, 8), ('SATA / PATA', 15, 52)]:
            label('Connector legend', caption, 2.5, (u-w/2, h/2-v, -.36), ink, panel)

    ac_panel()
    fan_panel()
    modular_panel()
    for sign in (-1, 1):
        box('Long side cover', (1, h, depth), (sign*(w-1)/2, 0, -depth/2), .4, steel, root)
        if watts == 1000:
            # The long-side badge sits just above the stamped panel, on either side.
            side = empty('Side badge', (sign*w/2, 0, -depth/2), (0, 90*sign, 0), root)
            slab('Inset label', rounded(rect(0, 0, 147, 48), 1.6), .01, .06, dark, side)
            label('Maker', 'CORSAIR', 5.8, (-60, -2, .075), ink, side)
            label('Model', 'RM1000x', 12, (10, -4.8, .075), ink, side)
    box('Upper cover', (w, 1, depth), (0, (1-h)/2, -depth/2), .4, steel, root)
    grip_mat = material('Invisible edge grip', (0, 0, 0))
    grip_mat.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = 0
    grip_mat.surface_render_method = 'BLENDED'
    grips = [box('HANDLE_psu.grip'+end, (7, h+.002, depth), (sign*(w/2-3.48), 0, -depth/2+.01),
                 mat=grip_mat, parent=root) for end, sign in [('N', -1), ('S', 1)]]
    export_glb(out, keep={'PSU fan grille', 'PSU AC plate', 'On mark', 'Off mark', 'Knurled fan control'})
    for grip in grips:
        grip.hide_render = True
    root.rotation_euler.x = radians(90)
    render_preview(preview, (.85, -1.4, 1.0))
