"""BA120 SE mating datums in millimetres. See docs/content/reference-products.md."""
from math import cos, pi, sin

from mathutils import Vector

from common import cylinder, empty
from profiles import circle, mesh_object, slab

HOLE_X, HOLE_Y = 27, 45  # EK AM5, 54 × 90 mm
AMD_PITCH = 25.4 / 32  # #6-32 UNC
SPACER_HEIGHT = 8.5
BRACKET_THICKNESS = 1.5
SPRING_X = 38
SPRING_PITCH = 0.7
FIN_CENTER_X = -3
FAN_FACE_X = FIN_CENTER_X + 26
FAN_CENTER_Z = 86
TOWER_HEIGHT = 148
# Tiny glTF float/contact allowance, in mm.
FIT = 0.012


def screw(name, loc, radius, depth, shank, length, pitch, turns, mat, parent, bore=0):
    pivot = empty('PIVOT_' + name, loc, parent=parent)
    pivot['pitchMm'], pivot['turns'] = pitch, turns
    a, b = radius * 0.69, radius * 0.15
    cross = [(-b, a), (b, a), (b, b), (a, b), (a, -b), (b, -b), (b, -a), (-b, -a),
             (-b, -b), (-a, -b), (-a, b), (-b, b)]
    head = slab('HANDLE_' + name, circle(0, 0, radius), 0, depth, mat, pivot,
                0.12, holes=[cross])
    cylinder('Phillips drive floor', radius * .83, depth * .22, (0, 0, depth * .16), mat=mat, parent=head)
    if bore:
        slab('Threaded barrel', circle(0, 0, shank), -length, length, mat, head, holes=[circle(0, 0, bore)])
    else:
        cylinder('Screw shank', shank, length, (0, 0, -length / 2), mat=mat, parent=head)
    return pivot


def tube(name, points, radius, mat, parent, sides=12, flatten=None):
    """Sweep circular cross-sections along a wire or heat pipe, using parallel transport."""
    pts = list(map(Vector, points))
    vertices, faces = [], []
    normal = Vector((1, 0, 0))
    for i, p in enumerate(pts):
        tangent = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if abs(normal.dot(tangent)) > 0.999:
            normal = Vector((0, 1, 0)) if abs(tangent.y) < .9 else Vector((0, 0, 1))
        normal = (normal - tangent * normal.dot(tangent)).normalized()
        other = tangent.cross(normal)
        for j in range(sides):
            a = 2 * pi * j / sides
            v = p + radius * (cos(a) * normal + sin(a) * other)
            if flatten is not None:
                v.z = max(v.z, flatten)
            vertices.append(tuple(v))
            if i:
                k, nxt = i * sides + j, i * sides + (j + 1) % sides
                faces.append((k - sides, nxt - sides, nxt, k))
    faces += [tuple(reversed(range(sides))), tuple(range(len(vertices) - sides, len(vertices)))]
    obj = mesh_object(name, vertices, faces, mat, parent)
    for poly in list(obj.data.polygons)[:-2]:
        poly.use_smooth = True
    return obj
