"""Four estimated PH2 fan screws. Their bearing faces rest on the outside of the rear sheet."""
import sys
from math import cos, sin, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import case_dimensions as d
from common import empty, export_glb, material, parse_args, render_preview, reset_scene
from cooler_hardware import screw
from profiles import circle, mesh_object

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
steel = material('Black zinc steel', (.14, .15, .16), .76, .32)


def shank_detail(head):
    # The crest clears the 4 mm rear-sheet holes; head and thread dimensions are estimates.
    steps_per_turn = 16
    steps = 8*steps_per_turn
    vertices, faces = [], []
    for i in range(steps+1):
        angle = -tau*i/steps_per_turn  # right-hand thread viewed from the head
        center = -.26 - d.UNC_PITCH*i/steps_per_turn
        crest = 1.6 + .30*min(i/4, 1, (steps-i)/4)
        for r, offset in [(1.55, .24), (crest, 0), (1.55, -.24)]:
            vertices.append((r*cos(angle), r*sin(angle), center+offset))
        if i:
            a = 3*(i-1)
            faces.extend([(a, a+3, a+4, a+1), (a+1, a+4, a+5, a+2)])
    mesh_object('Thread crest', vertices, faces, steel, head)
    ring = circle(0, 0, 1.6, 24)
    vertices = [(x, y, -6.8) for x, y in ring] + [(0, 0, -8)]
    faces = [(j, 24, (j+1) % 24) for j in range(24)]
    mesh_object('Tapered pilot', vertices, faces, steel, head)


for i, (u, v) in enumerate(d.REAR_MOUNT_HOLES, 1):
    name = f'rearFan.screw{i}'
    pivot = screw(name, (u, v, 0), 3.8, 2.1, 1.6, 6.8, d.UNC_PITCH, d.TURNS, steel, root)
    shank_detail(pivot.children[0])
export_glb(out)
render_preview(preview, (.46, -.66, 1.45))
