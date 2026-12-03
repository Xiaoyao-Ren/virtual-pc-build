"""World-space mounting datums for parts resting on the desk."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import empty, export_glb, parse_args, reset_scene
from case_dimensions import BRACKET_DESK, GLASS_DESK, PSU_DESK
from cooler_hardware import TOWER_HEIGHT

out, _ = parse_args()
reset_scene()
root = empty('PART_ROOT')
board_area = empty('PIVOT_bench.boardArea', parent=root)
empty('SLOT_desk.board', parent=board_area)
# Inverted tower rests on its twelve swaged tips at desk height.
empty('SLOT_mb.cooler.towerDesk', (-85, 235, TOWER_HEIGHT - .2), (180, 0, 90), board_area)
empty('SLOT_bench.glassDesk', GLASS_DESK, parent=root)
empty('SLOT_bench.psuDesk', PSU_DESK, (-90, 0, -90), root)
empty('SLOT_bench.bracketDesk', BRACKET_DESK, parent=root)
empty('SLOT_bench.pciCoverDesk2', (-120.9, 162.2, -.2), (0, 0, 90), root)
empty('SLOT_bench.pciCoverDesk3', (-120.9, 181.8, -.2), (0, 0, 90), root)
empty('SLOT_bench.pciCoverDesk4', (-120.9, 201.4, -.2), (0, 0, 90), root)
# Accessories have their own visible GLBs. The monitor faces the rear/top overview.
empty('ANCHOR_outlet', (-940, 480, 19.8), parent=root)
empty('ANCHOR_monitor', (290, 380, -.2), (0, 0, -112), root)
# Desk cable bends, in millimetres. The display lead stays outside the rear/top edge.
for name, xyz in [('ac.wall', (-862, 457, 16)), ('ac.deskSide', (-876, -224, 16)),
                  ('ac.deskFace', (-576, -224, 16)), ('hdmi.boot', (425, 431, 31)),
                  ('hdmi.outerRight', (-110, 1045, 8)), ('hdmi.outerLeft', (-855, 1045, 8)),
                  ('hdmi.outerRear', (-855, 478, 8)), ('hdmi.rear', (-726, 478, 8))]:
    empty('ROUTE_'+name, xyz, parent=root)
# Park the steel panel beside the glass, away from the parked radiator and roof lid.
empty('SLOT_bench.sataSteel', (-555,-520,9.5),(180,0,0),root)
empty('SLOT_bench.sataTray', (-82,770,1.2),parent=root)
export_glb(out)
