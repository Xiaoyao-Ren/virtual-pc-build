"""Top rail and factory PWM hub. Positions taken from the XL top/rear views (estimated)."""
from common import box, cylinder, empty
from cooler_hardware import tube
from profiles import circle, rect, rounded


def roof(top, root, chassis, d, steel, black):
    for name, depth, row, height, rot in [
        ('case.radiator', d.RAD_DEPTH, 2, d.RAD_HEIGHT, (90, 0, 0)),
        ('case.top', d.RAD_DEPTH, -.2, d.WIDTH/2, (90, 0, 0)),
    ]:
        empty('SLOT_'+name, d.case_point(depth, row, height), rot, root)
    # Three fan apertures share staggered pairs of elongated screw holes on the top rails.
    holes = []
    for x in [-120, 0, 120]:
        holes.append(rounded(rect(d.RAD_DEPTH+x, d.RAD_HEIGHT, 115, 96), 10))
        for u in (-52.5, 52.5):
            for v in (-52.5, 52.5):
                holes.append(rounded(rect(d.RAD_DEPTH+x+u, d.RAD_HEIGHT+v, 7, 4.7), 1.8))
    hub = empty('North XL four-way PWM hub', d.case_point(250, 37, 8), parent=chassis)
    box('Hub backing', (69, 16, 4), (0, 0, 0), 1, steel, hub)
    for i in range(4):
        cx = -24+16*i
        # Board-side keying tongue and pins; FAN1 is serviceable, FAN2/3 arrive populated.
        box('Header back wall', (12, 1.4, 5.4), (cx, 3, 4.7), mat=black, parent=hub)
        for j in range(4):
            cylinder('PWM header pin', .37, 5, (cx+(j-1.5)*2.54, 0, 4.5), mat=steel, parent=hub, sides=8)
        if i == 0:
            empty('SLOT_case.frontFan.chain', (cx, 0, 2), parent=hub)
        if i in (1, 2):
            box('Factory four-pin plug', (10.7, 5, 8), (cx, 0, 6), mat=black, parent=hub)
            row = d.FAN_ROWS[i]
            start = d.case_point(427, row-59, d.FAN_Y-59)
            end = d.case_point(250+cx, 37, 18)
            # Fan 3 follows a separate tray clip below the Fan 2 run. Keep
            # the fixed leads individually inspectable after mesh batching.
            lane = i - 1
            lead = empty('Factory FAN' + str(i + 1) + ' lead', parent=chassis)
            points = [start, d.case_point(396 + 4*lane, row-58, 16 - 3*lane),
                      d.case_point(372 - 4*lane, 30 + 25*lane, 15 - lane),
                      d.case_point(250 + cx, 27 + 24*lane, 17 - 2*lane), end]
            tube('Factory PWM wire', points, 1.2, black, lead)
    # The factory hub trunk is tied flat behind the tray. Its fixed spans
    # use 1% service slack, leaving the rest of the 450 mm lead at the header.
    empty('CABLE_case.hubOut', (-33, 0, 3), parent=hub)['guideSlack'] = .01
    return holes
