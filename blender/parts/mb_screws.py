"""Eight pan-head #6-32 screws, seated against the plated motherboard holes."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import case_dimensions as d
from common import cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import circle, mesh_object, slab

out, preview = parse_args()
reset_scene()
root = empty('PART_ROOT')
steel = material('Zinc plated steel', (.42, .45, .47), .82, .30)
radius, height = d.SCREW_HEAD/2, d.SCREW_HEAD_HEIGHT
for hole, (x, row) in d.BOARD_DRILLS.items():
    if hole == 'H':
        continue
    pivot = empty('PIVOT_mbScrew.'+hole, d.board_point(x, row, d.PAD_TOP), parent=root)
    pivot['pitchMm'], pivot['turns'] = d.UNC_PITCH, d.TURNS
    # Flat bearing face, rounded crown, then a flat top with a recessed PH2 cross.
    rings = [(radius*.94, 0), (radius, height*.12), (radius, height*.42),
             (radius*.95, height*.68), (radius*.83, height*.87), (radius*.67, height)]
    sides = 32
    vertices = [(u, v, z) for r, z in rings for u, v in circle(0, 0, r, sides)]
    faces = [tuple(reversed(range(sides)))]
    for i in range(len(rings)-1):
        for j in range(sides):
            a, b = i*sides+j, i*sides+(j+1)%sides
            faces.append((a, b, b+sides, a+sides))
    head = mesh_object('HANDLE_mbScrew.'+hole, vertices, faces, steel, pivot)
    a, b = radius*.57, radius*.14
    cross = [(-b,a),(b,a),(b,b),(a,b),(a,-b),(b,-b),(b,-a),(-b,-a),(-b,-b),(-a,-b),(-a,b),(-b,b)]
    slab('Phillips crown', circle(0, 0, rings[-1][0], sides), height*.45, height*.55, steel, head, holes=[cross])
    cylinder('Drive recess floor', radius*.65, height*.1, (0, 0, height*.41), mat=steel, parent=head)
    cylinder('UNC shank', d.SCREW_DIAMETER/2, d.SCREW_LENGTH, (0, 0, -d.SCREW_LENGTH/2), mat=steel, parent=head)
export_glb(out)
render_preview(preview, (.45, -.72, 1.71))
