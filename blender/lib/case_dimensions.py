"""North TG lying on its right side. Millimetres unless noted.
Sources: docs/research/2026-11-26-机箱与电源参照调研.md §§2, 3, 9.
Case drawing coordinates are (depth from rear sheet, row from top, height above desk side).
"""
# North specification pp. 5–7, incl. projections / plain sheet-metal body.
DEPTH, WIDTH, HEIGHT = 447, 215, 469
BODY_DEPTH, BODY_HEIGHT = 433.5, 450
GLASS_THICK = 3  # North TG specification
GLASS_DEPTH, GLASS_HEIGHT = 333, 420  # §9, owner measurement (hint, bare glass)
COOLER_LIMIT = 170  # North manual p. 32
REAR_FAN, FRONT_FAN = 120, 140  # North specification, two front fans supplied
BAY_A, PSU_LIMIT_A = 281, 255  # North manual pp. 25–26
PSU_DEPTH, PSU_WIDTH, PSU_HEIGHT, PSU_FAN = 160, 150, 86, 140  # RM850x specification, §9
PSU_HOLES = [(6, 6), (144, 6), (6, 70), (120, 80)]  # Intel fig. 13-1, original fastener datum

BOARD_W, BOARD_H = 244, 305  # ASUS TUF GAMING B650-PLUS WIFI
PCB_THICK, PAD_TOP = 1.6, 1.64  # existing board_blank() PCB and plated rim artwork
# Actual motherboard_am5_atx.py drill table, retained verbatim (PCB upper-left datum).
BOARD_DRILLS = {'F': (32.5, 6), 'J': (165.1, 6), 'M': (237.5, 6),
                'C': (9.6, 164), 'H': (165.1, 164), 'L': (237.5, 164),
                'A': (9.6, 288), 'G': (165.1, 288), 'K': (237.5, 288)}
# The letters match the three M-only positions in North p. 13 by location. B/R/S
# use Intel microATX 1.2 figs. 2–3 nominal coordinates in the PCB upper-left frame.
# The nine ATX holes use the ASUS drill estimates above. These mixed datums make
# the B–C spacing differ from the nominal spacing by about 0.6 mm.
EXTRA_HOLES: dict[str, tuple[float, float]] = {
    'B': (10.16, 209.55),   # Fig. 3 datum B: y = 243.84 - 34.29
    'R': (165.10, 229.87),  # Fig. 3: 154.94 mm forward of B, 20.32 mm below S
    'S': (165.10, 209.55),  # Fig. 3: 154.94 mm forward of B, on the same row
}
IO_SPAN, IO_HEIGHT, IO_LIP = 158.75, 44.45, 3.81  # ATX 2.2 fig. 4
SCREW_DIAMETER, UNC_PITCH = 3.505, 25.4 / 32  # #6-32 UNC, §3
POST_AF = 5  # North manual p. 13, wrench across flats
TURNS = 2  # plan 3a-1, animation turns
POST_TURNS = 3  # plan 3a-2, animation turns

BOARD_REAR, BOARD_TOP = 20, 45  # 估算, North manual p. 31 scaled to drill spacing
GROMMET_SIZE = (36, 125)  # 估算, North p. 13
GROMMETS = [(280, 86), (280, 228)]  # 估算, in board drawing coordinates
SKIN, TRAY_TOP = 1.2, 26  # 估算, steel sheet thickness and board-tray surface
POST_HEIGHT, STUD_LENGTH = 6.35, 3  # 估算, supporting shoulder / external threaded foot
STUD_DIAMETER, POST_BORE = 3.5, 3.6  # 估算, foot and simplified threaded mouth
TRAY_BOSS_DIAMETER, TRAY_BOSS_DEPTH = 5, 2.4  # 估算, collar OD and depth below its seating face
PIN_DIAMETER, PIN_HEIGHT = 3.2, 2  # 估算, H locator nose
SCREW_HEAD, SCREW_LENGTH, SCREW_HEAD_HEIGHT = 6.4, 5, 2.2  # 估算, PH2 pan head
IO_ROW = 80  # existing board rear-I/O group centre (from PCB top)
IO_MARGIN, IO_SHEET = 0.85, 1  # 估算, inset on all four edges and shield gauge
IO_CENTER = PCB_THICK + IO_LIP + IO_HEIGHT / 2
BOARD_SEAT = TRAY_TOP + POST_HEIGHT
CARRIER_DEPTH = 86  # 估算, pivot from rear at aperture mid-height for the +8° gesture
GLASS_REAR = 1.5  # 估算, bare pane inset from rear sheet
GLASS_ROW = BODY_HEIGHT / 2
GLASS_FLOOR = WIDTH - GLASS_THICK
RAIL_W, RAIL_DROP = 9, 9  # 估算, bonded rail width / underside depth
TAB_W, TAB_DROP = 14, 3  # 估算, lower locating ears along the pane's +Z edge
THUMB_RADIUS, THUMB_LENGTH, THUMB_INSET = 4, 6, 15  # 估算, head and end inset
THUMB_PITCH = 0.8  # 估算, captive screw animation; North gives no thread drawing
THUMB_Y = GLASS_FLOOR - RAIL_DROP + THUMB_RADIUS
GLASS_DESK = (-45, -385, RAIL_DROP - 0.2)  # layout, Blender XYZ, bench plane z=-0.2
# Other un-dimensioned case details (估算, North manual pp. 5–6, 13 and 25–26).
TRAY_DEPTH, TRAY_ROWS = 339, (8, 358)
CPU_WINDOW = (110, 88, 111, 114)  # centre in board coordinates, then width and length
EPS_WINDOW = (79, 23, 94, 18)  # centre in case coordinates, then width and length
SHROUD_ROW, SHROUD_END = 355, 334
PSU_ROW, PSU_Y = 400, 109  # centre on rear bulkhead
BAY_DEPTH, BAY_HEIGHT, BAY_WIDTH = 143, 24, 108
FAN_ROWS, FAN_Y, FAN_THICK = (104, 246), 111, 25
# North p. 19 shows the short pigtail at the PWM plug. The branch is fixed at
# the last common guide near the parked plug; path coordinates are case-local Blender XYZ.
FAN_EXIT_ROW, FAN_EXIT_HEIGHT, FAN_RELIEF = 59, -59, 3
FAN_CHAIN_PATH = [(0, -1, 0), (0, -5, 0), (11, -8, 4), (35, 1, 8), (32, 18, 4), (27, 24, -7), (22, 24, -10), (17, 24, -10)]
# Depth from rear, drawing row, height above the steel side (all mm).
FAN_ROUTES = [('Upper', 305, 159, TRAY_TOP+3.1), ('Lower', 282, 210, TRAY_TOP+3.1),
              ('Fork', 297, 215, 50), ('North', 258, 22, 63), ('South', 284, 319, 49)]
REAR_FAN_ROW, REAR_FAN_Y = 113, 145
# PCIEX16_1 is the silver slot at row 182 in the board drawing. Centre the
# bracket's first row 9 mm on its fan side; this is case position two.
PCIE_X, PCIE_ROW, PCIE_SEAT = 87, 182, 4.8
PCI_PITCH, PCI_PCB_OFFSET = 20.32, 9
PCI_ROW = BOARD_TOP + PCIE_ROW + PCI_PCB_OFFSET - PCI_PITCH
PCI_FACE_DEPTH, PCI_GAUGE = 14, 1.0  # recessed bracket, measured at the interior face
PCI_COVER_LENGTH, PCI_COVER_WIDTH = 120, 18.4
PCI_CENTER_Y = BOARD_SEAT + PCIE_SEAT + 57.5
PCI_EAR_HEIGHT = PCI_CENTER_Y + PCI_COVER_LENGTH/2
PCI_EAR_DEPTH = 12
PCI_SCREW_PARKED = 16  # fully unthreaded shank clears the raised GPU ear
PCI_SCREW_DEPTH = PCI_FACE_DEPTH - 8
PCI_SPAN = 108  # opening between lower locating strip and upper return
FOOT_DEPTH, FOOT_WIDTH = 46, 29  # 估算, height from full envelope minus body
LIP = 9  # 估算, perimeter fold


# Secondary steelwork dimensions (估算), all in mm.
TRAY_INSET, GROMMET_RIM = 5, 3
SHROUD_WINDOWS = [(69, 61), (169, 71), (267, 64)]  # depth centre and length
SHROUD_PASS_Y, SHROUD_PASS_WIDTH = 37, 14
PSU_FRAME_BORDER, PSU_TAB = 3, 8
PSU_FIXING_DIA, PSU_THUMB_OFFSET = 3.8, 81
PSU_FRAME_SKIN = 1  # 估算, adapter plate seating face to screw bearing face
PSU_STAGED = PSU_DEPTH + 20  # animation travel, AC datum to pre-insertion position
PSU_CASE_ROT = (180, 90, 0)  # Blender Euler; AC normal to rear, fan towards floor filter
PSU_DESK = (-650, -110, PSU_HEIGHT/2 - .2)  # world Blender xyz, fan down
BRACKET_DESK = (-714, 293, -.2)  # loose captive shanks retract into the flat frame
PSU_THUMB_SHANK_LEN = 2.5  # 估算, 1.5 mm projects past the seated frame
FRONT_VENT_WIDTH, FRONT_VENT_HEIGHT, FRONT_VENT_PITCH = 4, 34, 9
TOP_VENT_WIDTH, TOP_VENT_LENGTH, TOP_VENT_PITCH = 5, 57, 10
FRONT_STRIP_GAP = 2
FAN_RIM, FAN_HUB, FAN_BORE = 3, 22, 2
REAR_MOUNT_PITCH, REAR_GRILLE_PITCH = 105, 9
# Opposite corners first for diagonal tightening. Rear drawing U follows rows, V follows bench height.
REAR_MOUNT_HOLES = [(u*REAR_MOUNT_PITCH/2, v*REAR_MOUNT_PITCH/2)
                    for u, v in [(-1, 1), (1, -1), (1, 1), (-1, -1)]]
PCI_COVER_W = 16  # clear width of each aperture
DRIVE_TRAY_SKIN, DRIVE_TRAY_LIP = 2, 9
BAY_INSPECTION = (277, 412, 85, 54)  # 估算, shroud side cutout centre and size
PSU_LEDGE = 12  # 估算, metal retained under the four mounting screws
GLASS_FLANGE, THUMB_SHAFT, THUMB_SHANK_LEN = 1, 1.75, 5
REAR_OVERHANG = GLASS_FLANGE + THUMB_LENGTH
FRONT_OVERHANG = DEPTH - BODY_DEPTH - REAR_OVERHANG
THUMB_HOLE = 2.1
FEET_INSET, FOOT_EDGE = 39, 13

PANEL_FIT = 0.15  # 估算, clearance for sliding rails and folded rear tabs
LOWER_GROOVE = 0.8  # 估算, lower ear sweep below the steel return during tilting
POST_BORE_ROOT = 4  # 估算, simplified female thread root diameter
# Secondary visual details (估算), retained here with the measured data.
FASCIA_ROWS, FASCIA_RAILS = range(33, 420, 43), range(17, 205, FRONT_VENT_PITCH)
# North manual p. 14, estimated front strip and moulded harness exits. Each exit
# is behind the tray, at the low-height end of the common I/O enclosure.
TOP_IO_DEPTH, TOP_IO_FLOOR = 398, 10
TOP_IO_JACKS = [('power', 172), ('headphones', 150), ('microphone', 135),
                ('typeA', 116), ('typeA', 94), ('typeC', 74)]
# (cable, depth offset, height from right side, jacket radius). These positions
# let the three PANEL/audio runs pass through the lower grommet on the way to the shroud.
TOP_IO_LEADS = [('pwr', -9, 4.2, .9), ('pled', -5, 4.2, .9), ('hda', -15, 4.2, 1.8),
                ('usb3', 4, 7, 2.9), ('usbc', 11, 7, 2.35)]
TOP_SLOT_DEPTHS, TOP_SLOT_RAILS = range(35, 380, TOP_VENT_PITCH), (78, 142)
BOTTOM_SLOT_DEPTHS = range(35, 166, TOP_VENT_PITCH)
PORT_OPENING, PORT_SLEEVE, PORT_MOUTH = (12.8, 5), (14.2, 6.2), (12.4, 4.7)
PORT_TONGUE = (10.2, .9)
PORT_ROUND, TONGUE_DROP, TONGUE_RECESS, TONGUE_DEPTH = .6, .8, 5, 3
THUMB_BEVEL = .16
TOP_CAN_ROW_OFFSET = 61.5  # 估算, from I/O group centre towards top; leaves F screw clear
NORTH_VRM_ROW = 21.5  # 估算, clears J head while retaining the PWM header corridor


def case_point(depth, row, height):
    return (depth - BODY_DEPTH / 2, BODY_HEIGHT / 2 - row, height)


def board_point(x, row, height=0):
    return (x - BOARD_W / 2, BOARD_H / 2 - row, height)


def psu_ac_point(u, v):
    """Original screw drawing to Blender XY; +Z faces the screw heads."""
    return (u - PSU_WIDTH/2, PSU_HEIGHT/2 - v)


# Power-on accessories. Shoulder is z=0, inserted nose is at negative z (mm).
# RM850x AC photo, fan up: C14 at right, the keyed edge faces away from the rocker.
C14_BLADES = [(-2.5, -7), (2.6, 0), (-2.5, 7)]
C13_NOSE_LENGTH, HDMI_NOSE_LENGTH = 13, 6.3


def iec_profile(clearance=0):
    x, y = 7.5 + clearance, 13.4 + clearance
    return [(-x, -y), (x-3.5, -y), (x, -y+3.5), (x, y-3.5), (x-3.5, y), (-x, y)]


def hdmi_profile(clearance=0):
    # Type A, wide edge on top; both lower corners are keyed.
    x, y = 6.95 + clearance, 2.22 + clearance
    return [(-x, y), (-x, -y+1.35), (-x+1.35, -y), (x-1.35, -y), (x, -y+1.35), (x, y)]


def dp_profile(clearance=0):
    # Full-size DP has one chamfer. Dimensions estimated from the rear I/O stack.
    x, y = 7.75 + clearance, 2.35 + clearance
    return [(-x,y), (-x, -y+2), (-x+2,-y), (x,-y), (x,y)]
