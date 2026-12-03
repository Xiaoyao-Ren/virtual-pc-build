"""RM850x EPS, ATX and PCIe plug geometry in mm, viewed from the mating tips with the latch up (-Y)."""
from common import box, empty, material
from profiles import circle, mesh_object, rect, rounded, slab


def housing_profiles(columns, split_after=None):
    width = columns*4.2 + 1.2
    if split_after is None:
        return [(0, rect(0, 0, width, 9.6))]
    # A sliding dovetail holds the shells parallel, with a visible 0.2 mm seam.
    seam = (split_after - columns/2)*4.2
    # A shallow tongue on the six-pin shell clears the 2-pin noses as they slide.
    tongue = .30 if split_after == 3 else .75
    groove = tongue + .20
    left_x, right_x = (-width/2 + seam-.10)/2, (seam+.10 + width/2)/2
    left = rect(left_x, 0, width/2 + seam-.10, 9.6)
    left[2:2] = [(seam+x, y) for x, y in [(-.10, 1.4), (tongue, 1.05), (tongue, 2.95), (-.10, 2.60)]]
    right = rect(right_x, 0, width/2 - seam-.10, 9.6)
    right.extend((seam+x, y) for x, y in [(.10, 2.80), (groove, 3.15), (groove, .85), (.10, 1.20)])
    return [(left_x, left), (right_x, right)]


def eps_cable_square(col, row):
    # CP-8920354: the left four-pin half has two squares, the other half all chamfers.
    return (row, col) in ((0, 1), (1, 0))


def pcie_square(col, row):
    # PCI-SIG CEM 3.0, fig. 8-9: latch row = pins 5..8, other row = 1..4.
    return col >= 2 if row == 0 else col == 0


def atx_square(col, row):
    # Long side with latch = row 0. Columns run from the PCB bottom on the ASUS
    # layout, or from the right on the upright RM panel (mating faces are mirrored).
    latch_row_square = col % 4 in (1, 2)
    return latch_row_square if row == 0 else not latch_row_square


def keyed_profile(x, y, side, square):
    outline = rect(x, y, side, side)
    if square:
        return outline
    left, right = x-side/2, x+side/2
    high = y+side/2
    return [*outline[:2], (right, high-.8), (right-.8, high), (left+.8, high), (left, high-.8)]


def peripheral_profile(x, y, size, col, row):
    # RMx Type 4 socket seen from the cable side, latch down. The latch row
    # has D/S/S and the opposite row S/D/D. Chamfer depths are estimates.
    square = col > 0 if row == 0 else col == 0
    return keyed_profile(x, y, size, square)


def build_plug(root, handle_name, outlet_name, split=False, *, columns=4, branch_outlet=None, movable_two=None):
    """movable_two optionally supplies the PCIe two-pin grip name and its sliding pivot."""
    resin = material('Graphite connector nylon', (.040, .044, .050), .06, .40)
    tin = material('Crimp tin', (.49, .51, .53), .82, .31)
    jacket = material('Black insulated leads', (.023, .027, .031), .04, .70)
    # Board-end datum is the tips of the noses (also the resting face on the bench).
    # PSU datum is its flush modular panel. The same noses sit inside that panel.
    split_after = 2 if split else None
    key_at = eps_cable_square if columns == 4 else atx_square
    if movable_two:
        split_after = 3
        key_at = pcie_square
    shoulder = 9.18 if split_after or columns == 12 else .04
    tip, back = shoulder - 9.18, shoulder + 10
    shells = []
    for center, profile in housing_profiles(columns, split_after):
        if not shells:
            name, parent = handle_name, root
        elif movable_two:
            name, parent = movable_two
        else:
            name, parent = 'Second 4-pin half', shells[0]
        housing = slab(name, rounded(profile, .24), shoulder, 10, resin, parent, .09)
        shells.append(housing)
        if movable_two and len(shells) == 2:
            continue  # the six-pin shell carries the single latch
        # Each spring reaches down the long side to catch the socket's moulded lip.
        # The hook spans back towards the housing below the lip when fully seated.
        arm_width = 3.8 if split else 5.2
        latch_x = center * .65
        box('Latch fulcrum', (arm_width, 2.0, 1.5), (latch_x, -5.6, shoulder+4.6), .18, resin, shells[0])
        box('Spring arm', (arm_width, .85, 14.2), (latch_x, -6.75, shoulder+2.1), .22, resin, shells[0])
        box('Retaining tooth', (arm_width, 1.3, .70), (latch_x, -6.2, shoulder-4.92), .13, resin, shells[0])
        box('Thumb pad', (arm_width+.45, 1.15, 3.0), (latch_x, -6.85, shoulder+7.7), .23, resin, shells[0])

    body = shells[0]
    contacts = empty('Crimp contacts', parent=body)
    pin_groups = [(body, contacts)] * columns
    if movable_two:
        pin_groups[-1] = (shells[1], empty('Two-pin contacts', parent=shells[1]))
    leads = empty('Wire entry', parent=body)
    # Estimated exposed leads. Start the main ATX bundle farther out so that its
    # turn towards the PSU shroud clears the adjacent 10-pin tail in either orientation.
    tail = 20 if branch_outlet else max(9, 1.6*columns)
    # The two-wire leg stays straight through the moving shell's full stroke.
    # Both wire entries then converge at the same fixed cable outlet.
    straight = 2
    if movable_two:
        _, pivot = movable_two
        straight += pivot['raisedMm']
        tail = straight + 9
    for col, (pin_body, pin_contacts) in enumerate(pin_groups):
        for row in range(2):
            x, y = (col-(columns-1)/2)*4.2, (row-.5)*4.2
            outline = keyed_profile(x, y, 3.30, key_at(col, row))
            slab('Polarized nose', outline, tip, shoulder-tip, resin, pin_body, .06,
                 holes=[rect(x, y, 2.16, 2.16)])
            # Intel fig. 4-1 leaves ATX_PWR pin 20 unconnected.
            if columns == 12 and (row, col) == (0, 7):
                continue
            slab('Female terminal', rect(x, y, 2.08, 2.08), tip+.75, 6.8, tin, pin_contacts,
                 holes=[rect(x, y, 1.54, 1.54)])
            # Type 4 wire-entry view, latch down: the far-right, non-latch cavity is unwired.
            if columns == 9 and (row, col) == (1, 8):
                continue
            # Pack the ATX leads into staggered rows within the 8 mm animated bundle.
            entry = circle(x, y, 1.05, 10)
            if branch_outlet and col < 2:
                # Keep the small outer group together at the short 10-pin takeoff.
                bundle = circle(-12.0 + (col - .5) * .95, (row - .5) * .95, .52, 10)
            elif columns == 4:
                bundle = circle(x*.37, y*.40, .76, 10)
            else:
                bundle = circle((col-(columns-1)/2)*.55, (row-.5)*2.5+(col%2-.5)*1.2, .52, 10)
            vertices = [(u, v, z) for ring, z in [(entry, back), (entry, back+straight), (bundle, back+tail)] for u, v in ring]
            faces = []
            for base in (0, 10):
                for i in range(10):
                    a, b = base+i, base+(i+1)%10
                    faces.append((a, b, b+10, a+10))
            faces.append(tuple(range(20, 30)))
            mesh_object('Insulated lead', vertices, faces, jacket, leads)
    empty(outlet_name, (0, 0, back+tail), parent=root)
    if branch_outlet:
        # The 10-pin branch joins the 18-pin bundle on the side facing its socket.
        empty(branch_outlet, (-12.0, 0, back+tail), parent=root)
