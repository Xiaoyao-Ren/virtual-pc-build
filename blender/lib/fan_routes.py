"""PWM harness guide positions in mm, relative to the installed ATX tray."""
from common import empty


def add_fan_routes(root, d, xl):
    # Board x and row stay fixed across both chassis. Heights are from the steel side.
    guides = [
        ('RearRim', 7, 153, 139),
        ('RearGlass', 60, 162, 202),
        ('RearSouth', 69, 260, 196), ('RearHeader', 162, 300, 105),
    ]
    if xl:
        # FAN1 goes around the front edge of the tray to reach the rear hub.
        guides += [('HubFront', 381, 37, 42), ('HubReturn', 381, 26, 16),
                   ('HubRail', 342, -23, 19), ('HubIn', 207, -24, 18),
                   ('HubBoot', 191, -27, 12), ('HubUnderTray', 153, 180, 3), ('HubSpine', 124, 303, 5),
                   ('HubIntel', 102, 299, 50), ('HubHeader', 117, 303, 50), ('RadThird', 157, 128, 101)]
    else:
        # Keep the CPU_OPT run below the intake face of the top-mounted 240 mm unit.
        guides += [('RadEdge', 224, 32, 185), ('RadDown', 224, 32, 77),
                   ('FrontHeader', 164, 280, 61)]
    for tag, x, row, height in guides:
        p = d.case_point(d.BOARD_REAR + x, d.BOARD_TOP + row, height)
        empty('ROUTE_case.pwm' + tag, p, parent=root)['certainty'] = 'hint'
