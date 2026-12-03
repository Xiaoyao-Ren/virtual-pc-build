"""Render the picker artwork from the same exported meshes the user will install."""
import sys
from math import radians
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent / 'lib'))
from common import render_preview, reset_scene

public, *models = sys.argv[sys.argv.index('--') + 1:]
public = Path(public)
destination = public / 'thumbnails'
destination.mkdir(parents=True, exist_ok=True)

def import_model(path):
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    return next(obj for obj in bpy.context.scene.objects
                if obj not in before and obj.parent is None and obj.name.startswith('PART_ROOT'))


for model in models:
    reset_scene()
    root = import_model(public / 'models' / (model + '.glb'))
    root.rotation_mode = 'XYZ'
    for obj in bpy.context.scene.objects:
        if obj.type == 'MESH' and any('Invisible' in slot.name for slot in obj.material_slots):
            obj.hide_render = True

    if model in ('case_north', 'case_north_xl'):
        glass_name = 'case_glass_north_xl.glb' if model == 'case_north_xl' else 'case_glass_panel.glb'
        glass = public / 'models' / glass_name
        if not glass.exists():
            glass = Path(__file__).resolve().parents[1] / 'public/models' / glass_name
        panel = import_model(glass)
        panel.parent = bpy.data.objects['SLOT_case.side']
        if model == 'case_north_xl':
            top = import_model(public / 'models' / 'case_north_xl_top.glb')
            top.parent = bpy.data.objects['SLOT_case.top']
        root.rotation_euler.x += radians(90)
        direction = (1.45, -1.1, .58)
    elif model.startswith('psu_'):
        root.rotation_euler.x += radians(90)
        direction = (.9, 1.35, .94)
    else:
        direction = (-.48, -1.65, .28)
    bpy.context.view_layer.update()
    render_preview(str(destination / (model + '.webp')), direction, size=(480, 300), transparent=True)
