"""SAPPHIRE 11348-03-20G. C01–C05 and official 320 × 120.25 × 61.6 mm drawing."""
import sys
from pathlib import Path
from math import pi, cos, sin
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import case_dimensions as d
from common import box, cylinder, empty, material, parse_args, reset_scene
from graphics_card import auxiliary_power, circuit_board, export_card, fan_rotor, mounting_frames, plate_x, rear_bracket, seat_x
from profiles import circle, label, mesh_object, rect, rounded, slab

out, preview = parse_args()
reset_scene()
seat, card, face = mounting_frames()
metal = material('Dark grey aluminium', (.08,.085,.09), .66, .36)
steel = material('Nickel steel', (.44,.48,.50), .83,.31)
shell = material('Charcoal PULSE housing', (.042,.045,.052), .24,.38)
fin = material('Aluminium fins',(.37,.39,.42),.81,.32)
black = material('Socket nylon', (.017,.019,.021),.13,.40)
fan = material('Graphite impeller',(.043,.045,.049),.27,.36)
red = material('PULSE red', (.67,.016,.028),.2,.36)
white = material('White ink',(.80,.81,.82))
pcb = material('Black FR4',(.028,.032,.036))
gold = material('Gold edge contacts',(.83,.57,.16),.8)
keep = {'PCIe gold fingers', 'Tri-X shroud', 'Flow-through backplate'}
tail, low, high = plate_x+320, 12.75, 133
back, front = -3.5, 58.1
cx = [plate_x+x for x in (59,160,261)]
cy = 73.3
outline = rounded(rect(plate_x+160, (low+high)/2, 320, 120.25), 3.5, steps=3)
circuit_board(face, pcb, gold, [(plate_x+201,10),(plate_x+205,17),(plate_x+205,111),
                                (plate_x+130,122),(plate_x+4,119)])
vents = [rounded(rect(-d.PCI_PCB_OFFSET-d.PCI_PITCH*slot+dx,h,4,8),1.3,steps=2)
         for slot in [1,2] for dx in (-4,3.7) for h in range(17,110,14)]
rear_bracket(card, seat, keep, steel, metal, black, pcb,
             [('hdmi',20),('hdmi2',43),('dp',66),('dp',89)], vents, slots=3)

# The visible backplate includes the large grille beyond the PCB and a cutout above the dual 8-pin pair.
window=rounded(rect(plate_x+261,cy,102,91),6)
socket_x=[plate_x+159,plate_x+181]
cut=rounded(rect(plate_x+170,high,55,41),3)
slab('Flow-through backplate',outline,back,2,metal,face,.15,holes=[window,cut,rounded(rect(plate_x+65,high-12,95,6),2)])
for j in range(8):
    x=plate_x+216+j*12
    slab('Diagonal grille bars',[(x,cy+45),(x+4,cy+45),(x+16,cy+29),(x+12,cy+29)],back,1.5,metal,face)
    slab('Diagonal grille bars',[(x,cy-29),(x+4,cy-29),(x+16,cy-45),(x+12,cy-45)],back,1.5,metal,face)
for offset in (-26,18):
    slab('Backplate crossbar', rect(plate_x+261,cy+offset,102,5),back,1.7,metal,face)
for k,(name,xx,hh,size) in enumerate([('AMD',117,64,9),('RADEON',117,72,6.5),('PULSE',42,94,8)]):
    label('Rear brand',name,size,(plate_x+xx,hh,back-.02),white,face,(180,0,0))
def flash(points, depth=back-.06):
    for (x,h),(u,v) in zip(points,points[1:]):
        slab('Printed pulse trace',[(plate_x+x,h),(plate_x+x+1.5,h),(plate_x+u+1.5,v),(plate_x+u,v)],depth,.06,red,face)
flash([(2,118),(30,98),(18,82),(38,90),(28,64),(64,81),(88,45)])
for x in range(18,int(tail)-3,2):
    limit=113 if abs(x-(plate_x+170))<25 else 125
    slab('Pressed heat exchanger fin',rect(x,(limit+20)/2,.42,limit-20),11 if x<39 else 4,39,fin,face)
# Shroud real circular openings, including the middle counter-rotating impeller.
holes = [circle(x,cy,50,72) for x in cx]
slab('Tri-X shroud',outline,45,front-45,shell,face,.32,holes=holes)
for x in cx:
    slab('Fan ring',circle(x,cy,52,64),front-.20,.20,metal,face,holes=[circle(x,cy,50,64)])
for i,x in enumerate(cx):
    pivot = fan_rotor(face, i+1, (x, cy, front-3.7), direction=-1 if i == 1 else 1)
    cylinder('Fan hub',15.0,5,(0,0,0),mat=fan,parent=pivot,sides=36)
    cylinder('Crimson hub surround',14.7,.45,(0,0,2.7),mat=red,parent=pivot,sides=36)
    cylinder('Brushed hub cap',13.45,.3,(0,0,3.15),mat=steel,parent=pivot,sides=36)
    label('Fan badge','PULSE',4.2,(-7.7,-1.8,3.35),black,pivot)
    for blade in range(7):
        vertices=[]
        for j in range(9):
            t=j/8
            radius=13.6+35.6*t
            for f in (0,.5,1):
                angle=(2*pi*blade/7 + t*t*1.02 + (.57+.22*sin(pi*t))*f)*(1 if i!=1 else -1)
                vertices.append((radius*cos(angle),radius*sin(angle),2.7-7*f+1.6*sin(pi*f)))
        faces=[(3*j+k,3*j+3+k,3*j+4+k,3*j+k+1) for j in range(8) for k in range(2)]
        obj=mesh_object('AeroCurve blades',vertices,faces,fan,pivot)
        for poly in obj.data.polygons:poly.use_smooth=True
        obj.modifiers.new('Blade skin','SOLIDIFY').thickness=.0006
for x in [plate_x+8,plate_x+108,plate_x+209]:
    slab('Red shroud pinstripe',[(x,high-2),(x+21,high-2),(x+30,high-11),(x+29,high-11),(x+20,high-2.6),(x,high-2.6)],front-.02,.05,red,face)
for name, x in [('SAPPHIRE',62),('RADEON',236)]:
    label('Top edge',name,4.8,(plate_x+x,high+.022,47),red,face,(-90,0,0))
for number,x in enumerate(socket_x):
    auxiliary_power(card,seat,steel,black,x,-6,121,'gpu.pcie8' if number==0 else 'gpu.pcie8b', backplate_latch=True)
# Both the I/O bracket and its anti-sag support share the three expansion-slot fasteners.
empty('SLOT_gpu.support',(0-seat_x,0,0),parent=seat)
export_card(out,preview,seat,keep,plate_x+147,high-2.8,1.65,-front+2.0)
