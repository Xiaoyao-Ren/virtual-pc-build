import argparse
import sys
from math import radians

import bpy
from mathutils import Vector


RESERVED_NODE_PREFIXES = ('PART_ROOT', 'SLOT_', 'PIVOT_', 'HANDLE_')


def reset_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene.unit_settings.scale_length = 1.0


def mm(v):
    return v / 1000.0


def material(name, rgb, metallic=0.0, roughness=0.5):
    mat = bpy.data.materials.new(name)
    rgba = (*rgb, 1.0)
    mat.diffuse_color = rgba
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = rgba
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    return mat


def _place(obj, name, loc_mm, rot_deg, parent):
    obj.name = name
    obj.parent = parent
    obj.location = tuple(map(mm, loc_mm))
    obj.rotation_euler = tuple(map(radians, rot_deg))
    return obj


def box(name, size_mm, loc_mm, bevel_mm=0, mat=None, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    obj.dimensions = tuple(map(mm, size_mm))
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel_mm:
        bevel = obj.modifiers.new('Bevel', 'BEVEL')
        bevel.width = mm(bevel_mm)
        bevel.segments = 3
    if mat is not None:
        obj.data.materials.append(mat)
    return _place(obj, name, loc_mm, (0, 0, 0), parent)


def cylinder(name, radius_mm, depth_mm, loc_mm, rot_deg=(0, 0, 0), mat=None, parent=None, sides=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=mm(radius_mm), depth=mm(depth_mm))
    obj = bpy.context.object
    if mat is not None:
        obj.data.materials.append(mat)
    return _place(obj, name, loc_mm, rot_deg, parent)


def empty(name, loc_mm=(0, 0, 0), rot_deg=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    return _place(obj, name, loc_mm, rot_deg, parent)


def parse_args():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', required=True)
    parser.add_argument('--preview', required=True)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    return args.out, args.preview


def _select_meshes(objects):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def merge_static_meshes(keep: set[str] = frozenset()):
    """Batch leaf geometry without changing the local frames used for interaction."""
    leaves = sorted((obj for obj in bpy.context.scene.objects
                     if obj.type == 'MESH' and obj.parent and not obj.children
                     and not obj.name.startswith(RESERVED_NODE_PREFIXES) and obj.name not in keep),
                    key=lambda obj: obj.name)
    handles = {}
    siblings = []
    for obj in leaves:
        parent = obj.parent
        if parent.type == 'MESH' and parent.name.startswith('HANDLE_') and parent.name not in keep:
            handles.setdefault(parent, []).append(obj)
        else:
            siblings.append(obj)

    # Join and separate edit the mesh data in place, including linked copies.
    participants = [*leaves, *handles]
    for obj in participants:
        if obj.data.users > 1:
            obj.data = obj.data.copy()
    # Join operates on the base mesh. Bake each object's own modifiers first.
    modified = [obj for obj in participants if obj.modifiers]
    if modified:
        _select_meshes(modified)
        bpy.ops.object.convert(target='MESH')
    for handle, children in handles.items():
        _select_meshes([handle, *children])
        bpy.ops.object.join()

    groups = {}
    for obj in siblings:
        pieces = [obj]
        if len(obj.material_slots) > 1:
            _select_meshes([obj])
            bpy.ops.mesh.separate(type='MATERIAL')
            pieces = sorted(bpy.context.selected_objects, key=lambda piece: piece.name)
        for piece in pieces:
            groups.setdefault((piece.parent, piece.active_material), []).append(piece)
    for (parent, mat), objects in groups.items():
        active = objects[0]
        if len(objects) > 1:
            _select_meshes(objects)
            bpy.ops.object.join()
        active.name = f'{parent.name}.{mat.name if mat else "Default"}'
        active.data.name = active.name


def export_glb(out, keep: set[str] = frozenset()):
    merge_static_meshes(keep)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_extras=True)


def render_preview(preview, view_direction=(1, -1.5, 1), *, size=(800, 600), transparent=False):
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.studio_light = 'paint.sl'
    scene.display.shading.show_shadows = True
    scene.display.shading.shadow_intensity = 0.25
    scene.display.shading.background_type = 'WORLD'
    scene.world.color = (0.30, 0.34, 0.38)
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_cavity = True
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.film_transparent = transparent
    scene.render.resolution_percentage = 100

    # Project the evaluated mesh bounds into camera space, including hinged parts.
    graph = bpy.context.evaluated_depsgraph_get()
    direction = Vector(view_direction).normalized()
    rotation = (-direction).to_track_quat('-Z', 'Y')
    to_view = rotation.inverted()
    bounds = []
    for obj in scene.objects:
        if obj.type == 'MESH' and not obj.hide_render:
            mesh = obj.evaluated_get(graph)
            bounds.extend(to_view @ (mesh.matrix_world @ Vector(corner)) for corner in mesh.bound_box)
    if not bounds:
        raise ValueError('预览需要至少一个可渲染的网格')
    lower = Vector(tuple(min(point[i] for point in bounds) for i in range(3)))
    upper = Vector(tuple(max(point[i] for point in bounds) for i in range(3)))
    extent = upper - lower
    center = rotation @ ((upper + lower) * 0.5)

    camera = bpy.data.cameras.new('Preview')
    camera.type = 'ORTHO'
    camera.ortho_scale = 1.12 * max(extent.x, extent.y * size[0] / size[1], mm(0.1))
    distance = extent.z + camera.ortho_scale
    camera.clip_start = distance * 0.001
    camera.clip_end = distance * 2
    camera_obj = bpy.data.objects.new('Preview', camera)
    scene.collection.objects.link(camera_obj)
    camera_obj.location = center + direction * distance
    camera_obj.rotation_euler = rotation.to_euler()
    scene.camera = camera_obj
    scene.render.image_settings.file_format = 'WEBP' if str(preview).endswith('.webp') else 'PNG'
    if transparent:
        scene.render.image_settings.color_mode = 'RGBA'
    scene.render.filepath = preview
    bpy.ops.render.render(write_still=True)
