"""North XL Chalk White TG, FD-C-NOR1X-04. Product sheet pp.5–6.
Panel outline, tray offsets and bend positions are visual estimates in mm.
The board and rear I/O retain the original workbench datum.
"""
from case_dimensions import *
DEPTH, WIDTH, HEIGHT = 503, 240, 509
BODY_DEPTH, BODY_HEIGHT = 490, 490
GLASS_DEPTH, GLASS_HEIGHT = 390, 460
GLASS_ROW, GLASS_FLOOR = BODY_HEIGHT/2, WIDTH-GLASS_THICK
THUMB_Y = GLASS_FLOOR-RAIL_DROP+THUMB_RADIUS
FRONT_OVERHANG = DEPTH-BODY_DEPTH-REAR_OVERHANG
BOARD_TOP = 77
TRAY_DEPTH, TRAY_ROWS = 390, (12, 393)
EPS_WINDOW = (79, 55, 94, 18)
REAR_FAN_ROW, REAR_FAN_Y = 145, 146
PCI_ROW = BOARD_TOP + PCIE_ROW + PCI_PCB_OFFSET - PCI_PITCH
SHROUD_ROW, SHROUD_END = 387, 405
PSU_ROW = 432
BAY_INSPECTION = (301, 444, 85, 54)
FAN_ROWS, FAN_Y = (91, 231, 371), 119
FASCIA_ROWS, FASCIA_RAILS = range(30, 465, 43), range(17, 229, 9)
TOP_IO_DEPTH = 460
RAD_DEPTH, RAD_HEIGHT = 217, 135
# TG manual pp. 7, 15, 30, 31 and 45. Undimensioned tray openings are estimated.
BAY_A, PSU_LIMIT_A = 315, 290
GROMMETS = [*GROMMETS, (350,86), (350,228)]
EXTRA_HOLES = {**EXTRA_HOLES, **{'E'+str(i): (324,row) for i,row in enumerate((6,164,288),1)}}
REAR_MOUNT_HOLES = [*REAR_MOUNT_HOLES, *[(u*62.5,v*62.5) for u in (-1,1) for v in (-1,1)]]
FAN_ROUTES = [(suffix,x,row+32,z) for suffix,x,row,z in FAN_ROUTES]

def case_point(depth, row, height):
    return (depth-216.75, 257-row, height)
