"""Optional square rubber supplied for a single-sided M.2 drive; base is the seat."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import empty, export_glb, material, parse_args, render_preview, reset_scene
from m2_dimensions import PAD_SIZE, PAD_THICKNESS
from profiles import rect, rounded, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
rubber = material('Carbon rubber', (0.044, 0.046, 0.045), roughness=0.94)
slab('HANDLE_pad.body', rounded(rect(0, 0, PAD_SIZE, PAD_SIZE), 0.26),
     0, PAD_THICKNESS, rubber, root, 0.09)
export_glb(out)
render_preview(preview, (1, -1.5, 1.2))
