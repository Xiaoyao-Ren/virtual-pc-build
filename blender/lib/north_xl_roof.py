"""Top rail and factory PWM hub. Positions taken from the XL top/rear views (estimated)."""
from common import box, cylinder, empty
from cooler_hardware import tube
from profiles import label, rect, rounded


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
    # Segmented longitudinal rails share a mounting line on the glass side.
    for y in (d.RAD_HEIGHT+52.5, d.RAD_HEIGHT-52.5, d.RAD_HEIGHT-72.5, d.RAD_HEIGHT-112.5):
        for start, end in [(-190,-132),(-127,-83),(-80,-36),(-32,30),(34,78),(82,128),(132,190)]:
            holes.append(rounded(rect(d.RAD_DEPTH+(start+end)/2,y,end-start,4.7),2))
    hub = empty('North XL four-way PWM hub', d.case_point(250, 37, 8), parent=chassis)
    box('Hub backing', (69, 14, 3), (0, 3.5, 9), 1, steel, hub)
    for i in range(4):
        cx = -24+16*i
        # Board-side keying tongue and pins; FAN1 is serviceable, FAN2/3 arrive populated.
        box('Key tongue',(7.6,5.4,1),(cx,-7,8),mat=black,parent=hub)
        box('Header base',(12,2,6),(cx,-3,5),mat=black,parent=hub)
        for j in range(4):
            cylinder('PWM header pin',.37,5,(cx+(j-1.5)*2.54,-6.5,5),(90,0,0),steel,hub,sides=8)
        label('Hub silkscreen '+str(i+1),'FAN'+str(i+1),2.8,(cx-5,4,7.45),black,hub,(180,0,0))
        if i == 0:
            empty('SLOT_case.frontFan.chain',(cx,-4,5),(90,0,0),hub)
        if i in (1,2):
            box('Factory four-pin plug',(10.7,9.7,5),(cx,-8.9,5),mat=black,parent=hub)
            row = d.FAN_ROWS[i]
            start = d.case_point(427, row-59, d.FAN_Y-59)
            end = d.case_point(250+cx, 50.7, 13)
            # Fan 3 follows a separate tray clip below the Fan 2 run. Keep
            # the fixed leads individually inspectable after mesh batching.
            lane = i - 1
            lead = empty('Factory FAN' + str(i + 1) + ' lead', parent=chassis)
            points = [start, d.case_point(396 + 4*lane, row-58, 16 - 3*lane),
                      d.case_point(372 - 4*lane, 30 + 25*lane, 15 - lane),
                      d.case_point(250 + cx, 27 + 24*lane, 17 - 2*lane), end]
            tube('Factory PWM wire', points, 1.2, black, lead)
    # The factory hub trunk is tied flat behind the tray. Its fixed spans
    # use 1% service slack, leaving the rest of the estimated 450 mm lead at the header.
    empty('CABLE_case.hubOut', (-33, 0, 3), parent=hub)['guideSlack'] = .01
    return holes
