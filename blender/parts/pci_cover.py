"""North full-height vented slot cover. Its pierced sheet rests flat on the desk."""
import sys
from math import pi
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import case_dimensions as d
from common import empty, export_glb, material, mm, parse_args, render_preview, reset_scene
from profiles import circle, rect, rounded, slab


def cover(name, mat, parent):
    half = d.PCI_COVER_LENGTH/2
    side = d.PCI_COVER_WIDTH/2
    outline = [(-3.8, -half), (3.8, -half), (3.8, -half+9), (side, -half+11),
               (side, half), (-side, half), (-side, -half+11), (-3.8, -half+9)]
    vents = [rounded(rect(x, y, 4.5, 15), 2, steps=2)
             for x in (-4, 4) for y in (-36, -17, 2, 21, 40)]
    sheet = slab(name, outline, 0, d.PCI_GAUGE, mat, parent, holes=vents)
    # The local Z of the face points toward the rear ports, where the tab folds over the rail.
    tab = slab('Pierced fold', rect(0, d.PCI_EAR_DEPTH/2, 13.8, d.PCI_EAR_DEPTH),
               0, d.PCI_GAUGE, mat, sheet, holes=[circle(0, d.PCI_FACE_DEPTH-d.PCI_SCREW_DEPTH, 2.1)])
    tab.rotation_euler.x = pi/2
    tab.location.y = mm(half)
    return sheet


if __name__ == '__main__':
    out, preview = parse_args()
    reset_scene()
    root = empty('PART_ROOT')
    edge = material('Folded steel', (.125, .143, .153), .72, .35)
    cover('HANDLE_pciCover.body', edge, root)
    export_glb(out)
    render_preview(preview, (.48, -.58, 1.15))
