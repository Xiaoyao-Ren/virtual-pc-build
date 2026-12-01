"""BVH of the evaluated mesh, in world metres, including bevels and pivot transforms."""
import bpy
from mathutils.bvhtree import BVHTree


def world_bvh(obj):
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.data
    mesh.calc_loop_triangles()
    if not mesh.loop_triangles:
        raise ValueError(f'{obj.name} 缺少可检测的三角面')
    return BVHTree.FromPolygons(
        [evaluated.matrix_world @ vertex.co for vertex in mesh.vertices],
        [triangle.vertices[:] for triangle in mesh.loop_triangles], all_triangles=True)
