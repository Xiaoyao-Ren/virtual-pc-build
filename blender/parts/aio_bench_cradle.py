"""Desk datums and two padded supports for working from both sides of the motherboard."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'lib'))
import north_xl_dimensions as d
from common import box, empty, export_glb, material, parse_args, render_preview, reset_scene

out, preview=parse_args()
reset_scene()
root=empty('PART_ROOT')
black=material('Padded foam',(.062,.071,.075),roughness=.85)
# Leave room outside the closed roof for the full AM5 mounting fork and its nuts.
pump_row = -58
for name,depth,row,height,rot in [
        ('case.topDesk', 168, -330, 5.2, (0, 0, 0)),
        ('case.radiatorDesk', d.RAD_DEPTH-90, -89, .4, (0, 0, 0)),
        ('case.pumpDesk', 369, pump_row, 209.2, (0, 180, 0)),
]:
    empty('SLOT_'+name,d.case_point(depth,row,height),rot,root)
# Keep the rear I/O shield clear of the desk; rest the opposite PCB edge in the cradle.
stand = empty('Board support angle', d.case_point(575,363,124), (0,-85,0), root)
empty('SLOT_case.aio.boardStand', (0,0,0), (0,0,180), stand)
# Rest the protected pump inverted on a packing block so the sealed circuit can
# pass over the open steel rim while the radiator is held against the roof.
box('Pump support pad', (40,70,158), d.case_point(379,pump_row,79), 3, black, root)
box('Pump stand foot', (72,76,5), d.case_point(369,pump_row,2.5), 1, black, root)
# Foam-padded bench cradle. A board held on its long edge clears both desk and sockets.
for offset in (-83, 115):
    for lip in (-1,1):
        box('Padded board stand', (8,26,14), d.case_point(575-11+lip*7,363+offset,7), 1.8, black, root)
    box('Stand foot',(50,34,3),d.case_point(564,363+offset,1.5),1,black,root)
export_glb(out)
render_preview(preview)
