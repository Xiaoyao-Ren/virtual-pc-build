"""Power cable clips. Coordinates in mm along the common installed ATX tray datum."""
from common import empty


def psu_harness(root):
    # X runs rear to front, Y from the steel side toward the glass, Z toward the PSU bay.
    # Both EPS leads cross the central shroud hole and skirt the back of the dual SSD plate.
    paths = {
        'eps': [('relief', -4, 77, 165), ('drop', -6, 30, 169), ('lip', -42, 21, 142),
                ('pass', -52, 20, 120), ('rear', -158, 19, 115), ('rail', -161, 19, 96),
                ('top', -132, 19, -202)],
        'eps2': [('relief', -13, 40, 173), ('drop', -48, 12, 144), ('pass', -69, 11, 123),
                 ('rear', -164, 12, 115), ('rail', -168, 12, 95), ('top', -153, 19, -202), ('rise', -153, 54, -202)],
        # The 24-pin lead takes the opposite edge of the SSD plate and rises at the upper grommet.
        'atx': [('relief', 17, 103, 163), ('drop', 8, 16, 149), ('lip', -20, 13, 135),
                ('pass', -17, 13, 123), ('turn', 22, 13, 114), ('rail', 76, 14, 43)],
        'pcie': [('relief', -6, 62, 140), ('drop', -19, 35, 142),
                 ('inlet', -50, 31, 132), ('exit', -58, 48, 123)],
        # The second independent 8-pin lead uses the forward hole, clear of the bottom-edge headers.
        'pcie2': [('separate', -12, 55, 192), ('relief', 20, 82, 188), ('drop', 46, 51, 158), ('lip', 55, 37, 136),
                  ('pass', 55, 37, 124), ('exit', 53, 53, 114)],
    }
    # Turning the PSU over changes the sockets' order beside the drive bay.
    # Only the segment leaving the modular panel needs its own clips.
    flipped = {'eps': [(-2, 106, 189), (-22, 81, 167)], 'eps2': [(-18, 114, 181), (-30, 86, 174)],
               'atx': [(1, 66, 194)], 'pcie': [(18, 100, 210)],
               'pcie2': [(-12, 137, 153), (3, 111, 162)]}
    for lane, clips in paths.items():
        clips = clips + [('flipped' + str(i + 1), *pos) for i, pos in enumerate(flipped[lane])]
        for name, x, y, z in clips:
            rotation = (0, 0, 180) if name == 'exit' else (0, 0, 0)
            guide = empty('ROUTE_case.psu.' + lane + '.' + name, (x, -z, y), rotation, root)
            guide['certainty'] = 'hint'
