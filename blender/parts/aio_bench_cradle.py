"""Desk datums and two padded supports for working from both sides of the motherboard."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'lib'))
import north_xl_dimensions as d
from profiles import label, rect, slab
from cooler_hardware import tube
from common import cylinder, box, empty, export_glb, material, parse_args, render_preview, reset_scene

out, preview=parse_args()
reset_scene()
root=empty('PART_ROOT')
black=material('Padded foam',(.062,.071,.075),roughness=.85)
# Leave room outside the closed roof for the full AM5 mounting fork and its nuts.
pump_row = -58
for name,depth,row,height,rot in [
        ('case.topDesk', 168, -330, 5.2, (0, 0, 0)),
        ('case.radiatorDesk', d.RAD_DEPTH-125, -78, 208, (0, 0, 0)),
        ('case.pumpDesk', 369, pump_row, 209.2, (0, 180, 0)),
]:
    empty('SLOT_'+name,d.case_point(depth,row,height),rot,root)
# Keep the rear I/O shield clear of the desk; rest the opposite PCB edge in the cradle.
stand = empty('Board support angle', d.case_point(575,363,124), (0,-85,0), root)
empty('SLOT_case.aio.boardStand', (0,0,0), (0,0,180), stand)
# Rest the protected pump inverted on a packing block so the sealed circuit can
# pass over the open steel rim while the radiator is held against the roof.
box('Pump support pad', (40,70,158), d.case_point(379,pump_row,79), 0, black, root)
box('Pump stand foot', (72,76,5), d.case_point(369,pump_row,2.5), 0, black, root)
# Foam-padded bench cradle. A board held on its long edge clears both desk and sockets.
for offset in (-83, 115):
    for lip in (-1,1):
        box('Padded board stand', (8,26,14), d.case_point(575-11+lip*7,363+offset,7), 1.8, black, root)
    box('Stand foot',(50,34,3),d.case_point(564,363+offset,1.5),1,black,root)
# Raised staging pads let an installed pump's hoses clear the side rim.
for x in (d.RAD_DEPTH-158,d.RAD_DEPTH+9):
    box('Radiator staging pad',(26,26,4),d.case_point(x,-112,205.8),mat=black,parent=root)
    box('Radiator staging post',(10,10,203.8),d.case_point(x,-112,101.9),mat=black,parent=root)
    box('Radiator stand foot',(44,82,3),d.case_point(x,-91,1.5),mat=black,parent=root)
# C/E/F and the K lead are comparison samples, not extra installation actions.
silver=material('Zinc hardware and print',(.55,.57,.58),.7,.4)
origin=d.case_point(485,-137,1)
for i,letter in enumerate('CEF'):
    x=origin[0]+20*i
    h=(4,8,4)[i]
    cylinder('Sample '+letter,3.8,h,(x,origin[1],h/2+(5 if i==2 else 0)),mat=silver,parent=root,sides=10)
    if i<2:
        cylinder('Exposed thread',1.7,11,(x,origin[1],h+5.5),mat=silver,parent=root,sides=8)
    else:
        from math import cos, pi, sin
        tube('F spring',[(x+3*cos(k*pi/3),origin[1]+3*sin(k*pi/3),1+k*.23) for k in range(19)],.42,silver,root,sides=3)
    label('Identification '+letter,letter,5,(x-2,origin[1]-10,1),silver,root)
x,y,z=origin
tube('K extension',[(x+60,y,2),(x+64,y+10,2),(x+75,y+12,2),(x+85,y+3,2)],1.1,black,root,sides=6)
for dx in (60,85):
    box('K connector',(10,7,4),(x+dx,y-2,2),mat=black,parent=root)
label('Extension identifier','K',5,(x+69,y-10,1),silver,root)
export_glb(out)
render_preview(preview)
