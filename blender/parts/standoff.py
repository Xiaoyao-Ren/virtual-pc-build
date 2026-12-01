"""The fitting plane is the underside of the hex shoulder; the threaded stud is below it."""
import sys
from math import ceil, cos, pi, sin, sqrt
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import case_dimensions as d
from common import cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import circle, mesh_object, slab


def thread(name, base_radius, crest_radius, bottom, top, mat, parent):
    """Continuous triangular ridge; an inward-facing ridge forms the female mouth."""
    half_width = d.UNC_PITCH * .34
    travel = top - bottom - 2*half_width
    turns = travel / d.UNC_PITCH
    steps = ceil(turns * 24)
    vertices, faces = [], []
    for i in range(steps+1):
        fraction = i/steps
        a = 2*pi*turns*fraction
        z = bottom + half_width + travel*fraction
        for r, h in [(base_radius, z-half_width), (crest_radius, z), (base_radius, z+half_width)]:
            vertices.append((r*cos(a), r*sin(a), h))
        if i:
            j = 3*i
            faces.extend([(j-3, j, j+1, j-2), (j-2, j+1, j+2, j-1)])
    if crest_radius < base_radius:
        faces = [tuple(reversed(face)) for face in faces]
    mesh_object(name, vertices, faces, mat, parent)


def build(locator=False):
    out, preview = parse_args()
    reset_scene()
    root = empty('PART_ROOT')
    root['heightMm'] = d.POST_HEIGHT
    pivot = empty('PIVOT_standoff.body', parent=root)
    pivot['turns'], pivot['pitchMm'] = d.POST_TURNS, d.UNC_PITCH
    pivot['estimatedStudLengthMm'] = d.STUD_LENGTH
    brass = material('Machined brass', (.53, .331, .115), .8, .32)
    hexagon = circle(0, 0, d.POST_AF/sqrt(3), 6)
    holes = [] if locator else [circle(0, 0, d.POST_BORE_ROOT/2)]
    head = slab('HANDLE_standoff.body', hexagon, 0, d.POST_HEIGHT, brass, pivot, holes=holes)
    head['heightMm'] = d.POST_HEIGHT
    # A separate, blind floor leaves a dark socket mouth in the ordinary support.
    if not locator:
        cylinder('Thread floor', d.POST_BORE_ROOT/2, d.UNC_PITCH/2, (0, 0, d.UNC_PITCH/4), mat=brass, parent=head)
        thread('UNC internal thread', d.POST_BORE_ROOT/2, d.POST_BORE/2, d.UNC_PITCH/2, d.POST_HEIGHT,
               brass, head)
    else:
        nose = cylinder('H locating nose', d.PIN_DIAMETER/2, d.PIN_HEIGHT, (0, 0, d.POST_HEIGHT+d.PIN_HEIGHT/2),
                        mat=brass, parent=head)
        bevel = nose.modifiers.new('Lead-in', 'BEVEL')
        bevel.width = d.PIN_DIAMETER / 8000
        bevel.segments = 2
    radius = d.STUD_DIAMETER/2
    cylinder('Stud core', radius*.82, d.STUD_LENGTH, (0, 0, -d.STUD_LENGTH/2), mat=brass, parent=head)
    thread('External stud thread', radius*.82, radius, -d.STUD_LENGTH, 0, brass, head)
    export_glb(out)
    render_preview(preview, (1, -1.5, .95))


if __name__ == '__main__':
    build()
