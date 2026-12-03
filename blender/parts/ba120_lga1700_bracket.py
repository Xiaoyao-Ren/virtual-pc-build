"""LGA1700 fastening position of the BA120 SE's shared D stamping."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'lib'))
from common import cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from cooler_hardware import BRACKET_THICKNESS, FIT, SPRING_X, screw
from profiles import circle, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
steel = material('Zinc plated steel',(.52,.55,.57),.79,.3)
# The 75 and 78 mm positions share a punched opening. E screws are loose parts
# in the box and are staged in the 1700 lobes for the tightening gesture.
ear=[(-15.1,-47.6),(-10,-50),(3,-43),(4,0),(3,43),(-10,50),(-15.1,47.6),(-14,42),(-4.5,36),(-4.5,-36),(-14,-42)]
body=slab('HANDLE_bracket.body',rounded(ear,1.4),0,BRACKET_THICKNESS,steel,root,.16,
          holes=[circle(x, sign*y, 2.05) for x, y in [(0,39),(-1.5,37.5),(-12,45)] for sign in [-1,1]])
cylinder('Central thread',1.75,6.4,(SPRING_X-39,0,BRACKET_THICKNESS+3.2),mat=steel,parent=body)
for end,y in [('N',39),('S',-39)]:
    screw('bracket.screw'+end,(0,y,BRACKET_THICKNESS+FIT),3.45,1.55,1.63,10.8,.7,2,steel,root)
export_glb(out)
render_preview(preview)
