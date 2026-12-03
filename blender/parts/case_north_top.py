"""North Charcoal Black top cover."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'lib'))
from common import empty, export_glb, parse_args, render_preview, reset_scene
from north_mesh_lid import mesh_lid

out,preview=parse_args()
reset_scene()
mesh_lid(empty('PIVOT_top.slide',parent=empty('PART_ROOT')))
export_glb(out)
render_preview(preview)
