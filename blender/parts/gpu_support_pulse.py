"""L-shaped anti-sag rail supplied with the Sapphire PULSE 9070 XT, dimensions estimated from product photograph."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'lib'))
import case_dimensions as d
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import circle, label, rect, rounded, slab
out, preview=parse_args()
reset_scene()
root=empty('PART_ROOT')
steel=material('Powder coated rail',(.036,.039,.042),.6,.33)
rubber=material('Support pad',(.025,.026,.028),.03,.70)
ink=material('Silver logo',(.63,.64,.66),.65,.32)
rows=[-d.PCI_PCB_OFFSET-i*d.PCI_PITCH for i in range(3)]
# The steel lip rests on the top of all three I/O-bracket ears.
outline=[(.6,-2.2),(10.8,-2.2),(10.8,-54),(16,-59),(243,-59),(248,-62),(248,-73),
         (238,-76),(39,-76),(16,-74),(.6,-63)]
holes=[rounded(rect(4,y,5.3,8),2.3) for y in rows]+[rounded(rect(212,-66,58,4),1.7)]
slab('HANDLE_support.rail',outline,117.55,1.25,steel,root,.16,holes=holes)
label('Rail mark','SAPPHIRE',5.0,(37,-69,118.85),ink,root)
pad=empty('PIVOT_support.pad',(226.5,-62,118),parent=root)
# glTF +Z follows Blender -Y: moving toward the card brings the rubber pad
# against the solid outer perimeter of the shroud, away from the impeller.
box('HANDLE_support.pad',(12,6,10),(0,-.8,-5),.35,steel,pad)
box('Rubber tip',(16,1.7,10),(0,3.05,-5),.45,rubber,pad)
knob=empty('PIVOT_support.screw',(0,-4,1),parent=pad)
cylinder('HANDLE_support.screw',4.4,3.4,(0,0,1.7),mat=steel,parent=knob,sides=20)
export_glb(out)
render_preview(preview,(-.45,-1.3,.85))
