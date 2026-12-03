"""Build the Thermalright LGA1700 C backplate assembly."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import circle, rect, rounded, slab

out,preview=parse_args()
reset_scene()
root=empty('PART_ROOT')
nylon=material('C back plate black nylon',(.05,.055,.061),.03,.47)
steel=material('Threaded sliding captive bush',(.51,.54,.56),.78,.34)
outer=[(-44,-39),(-39,-44),(-22,-33),(22,-33),(39,-44),(44,-39),(33,-22),(33,22),(44,39),(39,44),(22,33),(-22,33),(-39,44),(-44,39),(-33,22),(-33,-22)]
slab('HANDLE_aio.backplate',outer,-2.5,2,nylon,root,holes=[rounded(rect(0,0,48,51),7)])
for x in (-39,39):
    for y in (-39,39):
        cylinder('Slider bushing',2,5,(x,y,.2),mat=steel,parent=root)
export_glb(out)
render_preview(preview)
