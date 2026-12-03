"""Front I/O wiring on North and North XL. Estimated route points in millimetres."""
from common import empty


def front_harness(root, d):
    # Coordinates after the strain relief are (depth from rear, row from board top,
    # height towards glass). The top I/O moves forward on XL, the ATX datum does not.
    # The thin leads run close to the steel side under the thicker ATX harness.
    lower = ('clip', 'inlet', 'exit', 'elbow', 'edge')
    upper = ('clip', 'bend', 'inlet', 'exit')
    runs = {
        'pwr': (22, 6, lower, [(286,29,5), (295,279,5), (295,279,35), (287,285,36), (264,289,46)]),
        'pled': (31, 8, lower, [(292,37,5), (302,279,5), (302,279,51), (283,279,52), (255,282,50)]),
        'hda': (12, 6, (*lower, 'audio'), [(279,14,5), (289,279,5), (289,279,45), (283,308,45), (241,308,45), (117,280,55)]),
        'usb3': (48, 7, upper, [(305,50,7), (295,68,12), (289,81,15), (290,103,37)]),
        'usbc': (67, 7, upper, [(315,64,7), (311,68,15), (311,83,18), (311,83,37)]),
    }
    for lead, offset, *_ in d.TOP_IO_LEADS:
        run, height, names, points = runs[lead]
        prefix = 'ROUTE_case.fp.' + lead + '.'
        empty(prefix + 'relief', d.case_point(d.TOP_IO_DEPTH + offset, 13 + run, height), parent=root)
        for name, (depth, row, height) in zip(names, points, strict=True):
            # 2-pin and audio plugs park facing their approach from the bottom edge.
            rotation = (0, 0, 180) if name == 'edge' else (0, 0, 0)
            empty(prefix + name, d.case_point(depth, d.BOARD_TOP + row, height), rotation, root)
