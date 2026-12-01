"""Small, millimetre-based mesh tools for stamped metal, PCBs and contact artwork."""
from math import cos, pi, radians, sin

import bpy
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

from common import mm


def mesh_object(name, vertices, faces, mat, parent):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(map(mm, point)) for point in vertices], [], faces)
    mesh.materials.append(mat)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    return obj


def rect(x, y, width, height):
    return [(x - width/2, y - height/2), (x + width/2, y - height/2),
            (x + width/2, y + height/2), (x - width/2, y + height/2)]


def circle(x, y, radius, sides=24):
    return [(x + radius*cos(2*pi*i/sides), y + radius*sin(2*pi*i/sides)) for i in range(sides)]


def rounded(outline, radius, steps=4, closed=True):
    """Trim back each corner and interpolate a quadratic round between its two edges."""
    corners = list(map(Vector, outline))
    result = []
    for i, corner in enumerate(corners):
        if not closed and i in (0, len(corners)-1):
            result.append(tuple(corner))
            continue
        prev = corners[i-1] - corner
        nxt = corners[(i+1) % len(corners)] - corner
        trim = min(radius, prev.length * 0.45, nxt.length * 0.45)
        a = corner + prev.normalized() * trim
        b = corner + nxt.normalized() * trim
        for j in range(steps + 1):
            t = j / steps
            result.append(tuple((1-t)**2*a + 2*t*(1-t)*corner + t*t*b))
    return result


def slab(name, outline, bottom, height, mat, parent, bevel=0, holes=()):
    # The cut lines also become the through-hole walls. Work in mm while triangulating.
    points = []
    loops = []
    for loop in [outline, *holes]:
        start = len(points)
        points.extend(map(Vector, loop))
        indices = list(range(start, len(points)))
        signed_area = sum(loop[i-1][0]*y - x*loop[i-1][1] for i, (x, y) in enumerate(loop))
        loops.append(indices if signed_area > 0 else indices[::-1])
    # Each returned face lists the input polygons containing it. Only polygon 0
    # is the solid; overlapping inner polygons describe the holes to discard.
    vertices, _, regions, _, _, owners = delaunay_2d_cdt(points, [], loops, 4, 1e-5)
    caps = [face for face, sources in zip(regions, owners) if sources == [0]]
    count = len(vertices)
    coords = [(v.x, v.y, z) for z in (bottom, bottom + height) for v in vertices]
    faces = [tuple(reversed(face)) for face in caps]
    faces.extend(tuple(i + count for i in face) for face in caps)
    # A cap boundary edge occurs only once, in its outward winding.
    boundary = set()
    for face in caps:
        for i, a in enumerate(face):
            b = face[(i+1) % len(face)]
            if (b, a) in boundary:
                boundary.remove((b, a))
            else:
                boundary.add((a, b))
    faces.extend((a, b, b+count, a+count) for a, b in sorted(boundary))
    obj = mesh_object(name, coords, faces, mat, parent)
    if bevel:
        mod = obj.modifiers.new('Edge break', 'BEVEL')
        mod.width = mm(bevel)
        mod.segments = 1
    return obj


def patches(name, polygons, mat, parent):
    """Many separate, coplanar markings or contact pads in one mesh."""
    vertices, faces = [], []
    for polygon in polygons:
        start = len(vertices)
        vertices.extend(polygon)
        faces.append(tuple(range(start, len(vertices))))
    return mesh_object(name, vertices, faces, mat, parent)


def label(name, text, size, loc, mat, parent, rotation=(0, 0, 0)):
    font = bpy.data.curves.new(name, 'FONT')
    font.body = text
    font.size = mm(size)
    font.resolution_u = 3
    font.materials.append(mat)
    obj = bpy.data.objects.new(name, font)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = tuple(map(mm, loc))
    obj.rotation_euler = tuple(map(radians, rotation))
    # Freeze the built-in font as geometry so the same lettering reaches glTF.
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    letters = bpy.data.objects.new(name + ' mesh', mesh)
    bpy.context.collection.objects.link(letters)
    letters.parent = parent
    letters.matrix_basis = obj.matrix_basis.copy()
    bpy.data.objects.remove(obj, do_unlink=True)
    letters.name = name
    return letters
