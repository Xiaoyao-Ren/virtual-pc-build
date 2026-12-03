"""North XL's removable white mesh lid and folded pulling tab, exterior face at local -Z."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import box, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import rect, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PIVOT_top.slide',parent=empty('PART_ROOT'))
white = material('White mesh lid', (.81,.82,.78), .35, .42)
taupe = material('Pull tab', (.48,.41,.32), .02, .76)
holes = [rounded(rect(x,y,9,22),2) for x in range(-190,201,12) for y in range(-87,90,25)]
# The raised mesh deck leaves space for the radiator head and captive washer.
deck = rounded(rect(0,0,423,221),3)
slab('HANDLE_top.mesh',deck,-4.9,1.5,white,root,holes=holes)
slab('Folded perimeter',deck,-3.4,3.4,white,root,holes=[rounded(rect(0,0,421,219),2)])
box('HANDLE_top.tab', (19,18,2), (-218,0,-4.5), .9, taupe, root)
export_glb(out)
render_preview(preview)
