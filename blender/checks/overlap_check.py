"""Check the shipped GLB at key poses, or at a JSON sequence supplied after --."""
import json
import sys
from math import radians
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / 'blender/lib'))
from common import reset_scene
from mesh_contact import world_bvh


def check(poses=None):
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(root / 'public/models/motherboard_am5_atx.glb'))
    nodes = bpy.data.objects
    yaw = nodes['PIVOT_mb.socket.leverUnhook']
    pitch = nodes['PIVOT_mb.socket.leverOpen']
    plate = nodes['PIVOT_mb.socket.plateOpen']
    cover_lift = nodes['PIVOT_mb.socket.coverRaised']
    cover_rest_z = cover_lift.location.z
    lever = nodes['HANDLE_mb.socket.lever']
    moving = [obj for obj in plate.children_recursive if obj.type == 'MESH']
    cover_meshes = set(moving).intersection(nodes['PIVOT_mb.socket.coverStored'].children_recursive)
    bare_plate = [obj for obj in moving if obj not in cover_meshes]
    if nodes['HANDLE_mb.socket.plate'] not in bare_plate or nodes['HANDLE_mb.socket.storeCover'] not in cover_meshes:
        raise ValueError('载板网格应随载板支点运动，保护盖网格还应随收盖节点隐藏')
    frame = world_bvh(nodes['Socket frame'])
    catch = world_bvh(nodes['Lever catch'])
    if poses is None:
        # Standalone inspection. The regression suite supplies the actual content tracks.
        poses = [dict(pose=name, yaw=y, pitch=x, plate=p) for name, y, x, p in [
            ('locked/flat', 0, 0, 0), ('pressed/flat', 0, -2, 0), ('released/flat', -5, 18, 0),
            ('released/resting', -5, 18, plate['restingDeg']),
            ('open/flat', -5, 110, 0), ('open/open', -5, 110, -95),
            ('open/resting', -5, 110, plate['restingDeg']), ('down/flat', -5, -2, 0),
        ]]
        poses.append(dict(pose='sprung/restingBare', yaw=-5, pitch=18, plate=plate['restingBareDeg'], coverStored=True))
    for sample in poses:
        # Import converts glTF Y-up back to Blender Z-up.
        for pivot, axis, key in [(yaw, 'z', 'yaw'), (pitch, 'x', 'pitch'), (plate, 'x', 'plate')]:
            pivot.rotation_mode = 'XYZ'
            setattr(pivot.rotation_euler, axis, radians(sample[key]))
        cover_lift.location.z = cover_rest_z + sample.get('coverLift', 0)
        bpy.context.view_layer.update()
        rod = world_bvh(lever)
        load_plate = [world_bvh(obj) for obj in (bare_plate if sample.get('coverStored') else moving)]
        for pair, count in [
            ('lever/plate', sum(len(rod.overlap(surface)) for surface in load_plate)),
            ('lever/catch', len(rod.overlap(catch))),
            ('plate/frame', sum(len(surface.overlap(frame)) for surface in load_plate)),
        ]:
            print(json.dumps(dict(pose=sample['pose'], pair=pair, overlaps=count)), flush=True)


def import_part(name, parent):
    bpy.ops.import_scene.gltf(filepath=str(root / f'public/models/{name}.glb'))
    module, = [obj for obj in bpy.context.selected_objects if obj.type == 'EMPTY' and not obj.parent
               and obj.name.startswith('PART_ROOT')]
    module.parent = parent
    return module


def check_dimm(samples):
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(root / 'public/models/motherboard_am5_atx.glb'))
    nodes = bpy.data.objects
    module = import_part('dimm_ddr5', nodes['SLOT_mb.dimm.A2'])
    meshes = [obj for obj in module.children_recursive if obj.type == 'MESH']
    if nodes['HANDLE_dimm.body'] not in meshes:
        raise ValueError('卡扣与内存的穿插检查应包含内存条本体网格')
    hinge = nodes['PIVOT_mb.dimm.A2.latchOpen']
    tilt_a = nodes['PIVOT_dimm.tiltA']
    tilt_b = nodes['PIVOT_dimm.tiltB']
    hinge.rotation_mode = tilt_a.rotation_mode = tilt_b.rotation_mode = 'XYZ'
    for sample in samples:
        nodes['PIVOT_dimm.lift'].location.z = sample['lift']
        # glTF +Z is Blender -Y
        tilt_a.rotation_euler.y = -radians(sample['tiltA'])
        tilt_b.rotation_euler.y = -radians(sample['tiltB'])
        hinge.rotation_euler.x = radians(sample['latch'])
        bpy.context.view_layer.update()
        latch = world_bvh(nodes['HANDLE_mb.dimm.A2.latch'])
        count = sum(len(latch.overlap(world_bvh(obj))) for obj in meshes)
        print(json.dumps(dict(pose=sample['pose'], pair='latch/dimm', overlaps=count)), flush=True)


def check_m2(samples):
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(root / 'public/models/motherboard_am5_atx.glb'))
    nodes = bpy.data.objects
    slot = nodes['SLOT_mb.m2_1']
    latch = nodes['PIVOT_mb.m2_1.latch']
    sink = nodes['PIVOT_mb.m2_1.heatsink']
    screws = [nodes['PIVOT_mb.m2_1.screw' + suffix] for suffix in 'AB']

    def meshes(parent):
        return {obj for obj in parent.children_recursive if obj.type == 'MESH'}

    # Take the board inventory before parenting the external GLBs into its slots.
    connector, collar, cover = meshes(slot), meshes(latch), meshes(sink)
    housing = nodes['M.2_1 housing']
    if housing not in connector:
        raise ValueError('M.2 检查缺少接口外壳')
    static = meshes(nodes['PART_ROOT']) - connector - cover - collar
    film = meshes(nodes['PIVOT_mb.m2_1.film'])
    cpu = meshes(import_part('cpu_am5', nodes['SLOT_mb.cpuSocket']))
    dimms = set()
    for bank in ('A2', 'B2'):
        dimms.update(meshes(import_part('dimm_ddr5', nodes['SLOT_mb.dimm.' + bank])))
    ssd = import_part('ssd_m2_2280', slot)
    pad = import_part('m2_rubber_pad', nodes['SLOT_mb.m2_1.pad'])
    tilt, slide = nodes['PIVOT_ssd.tilt'], nodes['PIVOT_ssd.slide']
    tilt.rotation_mode = 'QUATERNION'
    rest = tilt.rotation_quaternion.copy()
    sink.rotation_mode = 'QUATERNION'
    for pivot in (latch, *screws):
        pivot.rotation_mode = 'XYZ'
    latch_height = latch.location.z
    screw_heights = [screw.location.z for screw in screws]
    drive, rubber = meshes(ssd), meshes(pad)
    fingers = nodes['Gold fingers']
    if fingers not in drive:
        raise ValueError('M.2 检查缺少金手指镀层')
    bpy.context.view_layer.update()
    fixed_trees = {obj: world_bvh(obj) for obj in static | connector | rubber | cpu | dimms}
    for sample in samples:
        angle = sample['tilt'] * tilt['insertDeg']
        tilt.rotation_quaternion = rest @ Quaternion((1, 0, 0), radians(angle))
        slide.location.y = -sample.get('mouth', 0) * slide['mouthMm'] / 1000
        ssd.location.x = sample.get('offsetMm', 0) / 1000
        latch.rotation_euler.z = radians(sample['open'] * latch['openDeg'])
        latch.location.z = latch_height + sample.get('latchLiftMm', 0) / 1000
        ssd.location.z = sample.get('driveLiftMm', 0) / 1000
        sink.rotation_quaternion.identity()
        cover_pose = sink['desk'] if sample.get('desk') else sample.get('coverPose')
        if cover_pose:
            x, y, z = cover_pose['pos']
            sink.location = (x, -z, y)
            axes = {'x': (1, 0, 0), 'y': (0, 0, 1), 'z': (0, -1, 0)}
            for turn in cover_pose['rot']:
                sink.rotation_quaternion @= Quaternion(axes[turn['axis']], radians(turn['deg']))
        else:
            sink.location = (0, 0, sample.get('coverLiftMm', 0) / 1000)
        fraction = sample.get('loose', 1 if sample.get('desk') else 0)
        for screw, z in zip(screws, screw_heights):
            turns = fraction * screw['turns']
            screw.location.z = z + turns * screw['pitchMm'] / 1000
            screw.rotation_euler.z = radians(360 * turns)
        bpy.context.view_layer.update()
        cover_meshes = cover - film if sample.get('peeled') else cover
        installed = set() if sample.get('emptySlot') else drive
        trees = fixed_trees | {obj: world_bvh(obj) for obj in installed | collar | cover_meshes}
        groups = {'ssd': installed, 'fingers': installed & {fingers}, 'board': static, 'housing': {housing},
                  'connector': connector - {housing}, 'latch': collar, 'heatsink': cover_meshes, 'pad': rubber,
                  'cpu': cpu, 'dimms': dimms}
        for left, right in [('fingers', 'housing'), ('ssd', 'housing'), ('ssd', 'connector'), ('ssd', 'board'), ('ssd', 'pad'),
                            ('ssd', 'latch'), ('ssd', 'heatsink'), ('heatsink', 'latch'),
                            ('heatsink', 'board'), ('heatsink', 'housing'), ('heatsink', 'connector'),
                            ('heatsink', 'pad'), ('heatsink', 'cpu'), ('heatsink', 'dimms'), ('latch', 'board')]:
            if sample.get('emptySlot') and left in ('fingers', 'ssd'):
                continue
            count = sum(len(trees[a].overlap(trees[b])) for a in groups[left] for b in groups[right])
            print(json.dumps(dict(pose=sample['pose'], pair=f'{left}/{right}', overlaps=count)), flush=True)


def check_cooler():
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(root / 'public/models/motherboard_am5_atx.glb'))
    n = bpy.data.objects

    def meshes(node):
        result = {o for o in node.children_recursive if o.type == 'MESH'}
        assert result, node.name
        return result

    fixed = meshes(n['PART_ROOT'])
    hooks = set.union(*(meshes(n['PIVOT_mb.cooler.hook' + end]) for end in 'NS'))
    cap = meshes(n['PIVOT_mb.socket.coverStored'])
    # The package is installed and locked. The socket dust cap is stored.
    fixed -= hooks | cap
    cpu = meshes(import_part('cpu_am5', n['SLOT_mb.cpuSocket']))
    cpu -= set.union(*(meshes(n['PIVOT_cpu.paste.' + name]) for name in ['stroke1', 'stroke2', 'used']))
    ram = {bank: meshes(import_part('dimm_ddr5', n['SLOT_mb.dimm.' + bank])) for bank in ['A1', 'A2', 'B2']}
    spacers = meshes(import_part('cooler_spacers', n['SLOT_mb.cooler.spacers']))
    brackets = set.union(
        *(meshes(import_part('cooler_bracket', n['SLOT_mb.cooler.bracket' + side])) for side in 'EW'))
    tower = import_part('cooler_ba120se', n['SLOT_mb.cooler.tower'])
    metal = meshes(tower) - meshes(n['PIVOT_cooler.film'])
    fan = import_part('fan_tlc12c', n['SLOT_cooler.fan'])
    fan_meshes = meshes(fan)
    clips = [n['PIVOT_fan.clip' + side] for side in 'EW']
    wire = set.union(*(meshes(pivot) for pivot in clips))
    hole_x = [pivot.location.x for pivot in clips]
    plug = import_part('fan_plug_4pin', n['SLOT_mb.fan.CPU_FAN'])
    plug_mesh = meshes(plug)
    trees = {}

    def update(objects):
        bpy.context.view_layer.update()
        trees.update({obj: world_bvh(obj) for obj in objects})

    def compare(pose, name, a, b):
        count = sum(len(trees[x].overlap(trees[y])) for x in a for y in b)
        print(json.dumps(dict(pose=pose, pair=name, overlaps=count)), flush=True)
    update(fixed | hooks | cpu | ram['A1'] | ram['A2'] | ram['B2'] | spacers | brackets | metal | fan_meshes)
    compare('stock', 'hooks/board', hooks, fixed)
    compare('stock', 'hooks/cpu', hooks, cpu)
    for name, group in [('spacers', spacers), ('brackets', brackets)]:
        compare('kit', name + '/board', group, fixed)
        compare('kit', name + '/cpu', group, cpu)
    compare('kit', 'brackets/spacers', brackets, spacers)
    for angle in [0, 180]:
        tower.rotation_mode = 'XYZ'
        tower.rotation_euler.z = radians(angle)
        update(metal)
        pose = 'tower ' + str(angle)
        for name, group in [('board', fixed), ('cpu', cpu), ('spacers', spacers), ('brackets', brackets), *ram.items()]:
            compare(pose, 'tower/' + name, metal, group)
        if angle == 180:
            for bank in ['A2', 'B2']:
                gap = surface_distance(metal, ram[bank], trees) * 1000
                print(json.dumps(dict(pose=pose, pair='clearance/' + bank, clearanceMm=gap)), flush=True)
        for reversed_fan in (False, True):
            fan.rotation_mode = 'XYZ'
            fan.rotation_euler.z = radians(180 if reversed_fan else 0)
            # The wire ends move to the other pair of axial mounting holes when
            # the fan is flipped. The symmetry across fan height permits a half turn.
            remount = Quaternion((0, -1, 0), radians(180 if reversed_fan else 0))
            for clipped in (False, True):
                for pivot, x in zip(clips, hole_x):
                    pivot.location.x = -x if reversed_fan else x
                    pivot.rotation_mode = 'QUATERNION'
                    latch = Quaternion((0, 0, 1), radians(pivot['closedDeg'] if clipped else 0))
                    pivot.rotation_quaternion = remount @ latch
                update(fan_meshes)
                clip_pose = pose + (' fan reversed' if reversed_fan else '') + (' latched' if clipped else ' loose')
                compare(clip_pose, 'clips/frame', wire, fan_meshes - wire)
                for name, group in [('tower', metal), ('board', fixed), ('brackets', brackets),
                                    ('spacers', spacers), *ram.items()]:
                    compare(clip_pose, 'fan/' + name, fan_meshes, group)
    tower.rotation_euler.z = fan.rotation_euler.z = 0
    for pivot, x in zip(clips, hole_x):
        pivot.location.x = x
        pivot.rotation_quaternion.identity()
    update(metal | fan_meshes)
    compare('stock hooks present', 'tower/hooks', metal, hooks)
    plastic_hooks = {n['HANDLE_mb.cooler.hook' + end] for end in 'NS'}
    compare('stock hooks present', 'spacers/hooks', spacers, plastic_hooks)
    # Move the complete hook assemblies, including the loosened screws, to their desk poses.
    for end in 'NS':
        hook = n['PIVOT_mb.cooler.hook' + end]
        x, y, z = hook['desk']['pos']
        hook.location += Vector((x, -z, y))
        for side in 'EW':
            screw = n['PIVOT_mb.cooler.hook' + end + '.screw' + side]
            screw.location.z += screw['turns'] * screw['pitchMm'] / 1000
    update(hooks)
    compare('hooks on desk', 'hooks/board', hooks, fixed)
    compare('hooks on desk', 'hooks/tower', hooks, metal)
    # Missing stand-offs lower the mounting reference by their measured axial height.
    tower.location.z -= (n['SLOT_mb.cooler.bracketE'].matrix_world.translation.z -
                         n['SLOT_mb.cooler.spacers'].matrix_world.translation.z)
    update(metal)
    compare('without mounting height', 'tower/socket frame', metal, {n['Socket frame']})
    tower.location.z = 0
    fan.location.x = -.003
    update(metal | fan_meshes)
    compare('fan 3 mm inward', 'fan/tower', fan_meshes, metal)
    fan.location.x = 0
    update(fan_meshes)
    for header in ['hanging', 'CPU_FAN', 'CPU_OPT', 'AIO_PUMP']:
        plug.parent = n['CABLE_fan.out'] if header == 'hanging' else n['SLOT_mb.fan.' + header]
        update(plug_mesh)
        for name, group in [('board', fixed), ('tower', metal), ('fan', fan_meshes), ('A2', ram['A2']), ('B2', ram['B2'])]:
            compare(header, 'plug/' + name, plug_mesh, group)


def check_rear_fan_mount(walls, closed_panel):
    """Cache both installed faces for the moving board; check hardware with the board seated."""
    n = bpy.data.objects
    card = import_part('gpu_dual5060ti', n['SLOT_mb.pcie16_1'])
    psu = import_part('psu_rm850x', n['SLOT_case.psu'])
    import_part('psu_bracket', n['SLOT_psu.bracket'])
    import_part('psu_screws', n['SLOT_psu.screws'])
    screws = import_part('rear_fan_screws', n['SLOT_case.rearFan.screws'])
    screws.location.z = -.0002
    bpy.context.view_layer.update()
    report_contact('overdriven 0.2 mm', 'rearFanScrews/chassis', solid_trees(screws), walls)
    # 0.1 µm away from nominal sheet contact distinguishes touching faces in the BVH.
    screws.location.z = 1e-7
    bpy.context.view_layer.update()
    obstacles = [('chassis', walls), ('closed glass', closed_panel), ('seated psu', solid_trees(psu)),
                 ('seated gpu', solid_trees(card)), ('screws', solid_trees(screws))]
    report_contact('seated', 'rearFanScrews/chassis', solid_trees(screws), walls)

    fan = import_part('fan_aspect12', n['SLOT_case.rearFan'])
    fan.rotation_mode = 'XYZ'
    fan.location.y = -1e-7  # away from the inner sheet in the slot frame
    orientations = {}
    for angle in (0, 180):
        fan.rotation_euler.z = radians(angle)  # the placement's glTF local Y axis
        bpy.context.view_layer.update()
        name = f'rearFan{angle}'
        orientations[name] = solid_trees(fan)
        for group, fixed in obstacles:
            report_contact('seated', name+'/'+group, orientations[name], fixed)
    return orientations


def check_case():
    """Assemble production GLBs in their own slots; sample the push and lowering strokes."""
    reset_scene()
    case = import_part('case_north', None)
    n = bpy.data.objects

    def meshes(part):
        return {obj for obj in part.children_recursive if obj.type == 'MESH'}

    walls = {obj: world_bvh(obj) for obj in meshes(case)}
    carrier = n['PIVOT_case.boardCarrier']
    rest = carrier.location.copy()
    carrier.rotation_mode = 'XYZ'
    board = import_part('motherboard_am5_atx', n['SLOT_case.tray'])
    # Surface BVHs count exactly coplanar shoulders as intersections. Offset only
    # the PCB query by 0.1 µm for both samples, including the 1 mm negative control.
    # The datum/height test measures the unmodified shipped surfaces.
    n['ATX PCB'].location.z += 1e-7
    board_meshes = meshes(board)
    for parked in ('PIVOT_mb.cooler.hookN', 'PIVOT_mb.cooler.hookS', 'PIVOT_mb.socket.coverStored'):
        board_meshes -= meshes(n[parked])
    for model, slot in [('cpu_am5', 'mb.cpuSocket'), ('dimm_ddr5', 'mb.dimm.A2'), ('dimm_ddr5', 'mb.dimm.B2'),
                        ('cooler_spacers', 'mb.cooler.spacers'), ('cooler_bracket', 'mb.cooler.bracketE'),
                        ('cooler_bracket', 'mb.cooler.bracketW'), ('ssd_m2_2280', 'mb.m2_1')]:
        board_meshes |= meshes(import_part(model, n['SLOT_'+slot]))
    tower = import_part('cooler_ba120se', n['SLOT_mb.cooler.tower'])
    import_part('fan_tlc12c', n['SLOT_cooler.fan'])
    for side in 'EW':
        clip = n['PIVOT_fan.clip' + side]
        clip.rotation_mode = 'XYZ'
        clip.rotation_euler.z = radians(clip['closedDeg'])
    tower_meshes = meshes(tower)
    posts = {}
    for hole in 'FJMCLHAGK':
        model = 'standoff_locator' if hole == 'H' else 'standoff'
        post = import_part(model, n['SLOT_case.hole.'+hole])
        bpy.context.view_layer.update()
        posts[hole] = [world_bvh(obj) for obj in meshes(post)]

    glass = import_part('case_glass_panel', n['SLOT_case.side'])
    bpy.context.view_layer.update()
    closed_panel = [world_bvh(obj) for obj in meshes(glass)]
    pane_surface = world_bvh(n['HANDLE_glass.panel'])
    rear_fans = check_rear_fan_mount(walls.values(), closed_panel)

    def report(pose, pair, count, **measurements):
        print(json.dumps(dict(pose=pose, pair=pair, overlaps=count, **measurements)), flush=True)

    def sample(pose, advance, lift, tilt):
        carrier.location = rest + Vector((advance/1000, 0, lift/1000))
        carrier.rotation_euler.y = -radians(tilt)  # glTF +Z is Blender -Y
        bpy.context.view_layer.update()
        assembly = []
        for label, group in [('board', board_meshes), ('tower', tower_meshes)]:
            moving = [world_bvh(mesh) for mesh in group]
            report(pose, label+'/case', sum(len(a.overlap(b)) for a in moving for b in walls.values()))
            for name, fixed in rear_fans.items():
                report_contact(pose, name+'/'+label, moving, fixed)
            assembly.extend(moving)
        if pose in ('staged', 'pushed', 'seated'):
            highest = max((obj.matrix_world @ v.co for obj in board_meshes | tower_meshes for v in obj.data.vertices),
                          key=lambda point: point.z)
            inner_face, _, _, _ = pane_surface.ray_cast(Vector((highest.x, highest.y, 0)), Vector((0, 0, 1)))
            assert inner_face is not None, 'Assembly high point must lie under the glass pane'
            report(pose+'/closed', 'glass/assembly', sum(len(a.overlap(b)) for a in assembly for b in closed_panel),
                   clearanceMm=1000*(inner_face.z-highest.z))
        pcb = world_bvh(n['ATX PCB'])
        report(pose, 'pcb/posts', sum(len(pcb.overlap(tree)) for group in posts.values() for tree in group))

    sample('staged', 6, 12, 8)
    for i in range(1, 10):
        sample('sweep/push/'+str(i), 6*(1-i/10), 12, 8)
    sample('pushed', 0, 12, 8)
    for i in range(1, 20):
        fraction = 1-i/20
        sample('sweep/lower/'+str(i), 0, 12*fraction, 8*fraction)
    sample('seated', 0, 0, 0)
    # Screw heads just touch their plated pads. Probe the open side of that
    # boundary with the same 0.1 µm tolerance as the shoulder check.
    screws = import_part('mb_screws', n['SLOT_mb.screws'])
    screws.location.z += 2e-7
    bpy.context.view_layer.update()
    fasteners = [world_bvh(obj) for obj in meshes(screws)]
    hardware = [world_bvh(obj) for obj in board_meshes | tower_meshes]
    report('seated', 'screws/board', sum(len(a.overlap(b)) for a in fasteners for b in hardware))
    report('seated', 'screws/posts', sum(len(a.overlap(b)) for a in fasteners for group in posts.values() for b in group))

    pane = n['PIVOT_glass.panel']
    pane.rotation_mode = 'XYZ'

    def panel_pose(pose, slide, tilt):
        pane.location.x = -slide/1000
        pane.rotation_euler.x = radians(tilt)
        bpy.context.view_layer.update()
        panel = [world_bvh(obj) for obj in meshes(glass)]
        report(pose, 'glass/case', sum(len(a.overlap(b)) for a in panel for b in walls.values()))
        report(pose, 'glass/tower', sum(len(a.overlap(b)) for a in panel for b in tower_trees))

    tower_trees = [world_bvh(obj) for obj in tower_meshes]
    panel_pose('closed', 0, 0)
    for end in 'TB':
        screw = n['PIVOT_glass.screw'+end]
        screw.location.z += screw['turns']*screw['pitchMm']/1000
    for i in range(1, 11):
        panel_pose('glass slide/'+str(i), 8*i/10, 0)
    for i in range(1, 16):
        panel_pose('glass tilt/'+str(i), 8, i)

    carrier.location.z -= .001
    bpy.context.view_layer.update()
    pcb = world_bvh(n['ATX PCB'])
    for hole, group in posts.items():
        report('seated -1 mm', 'pcb/'+hole, sum(len(pcb.overlap(tree)) for tree in group))


def check_board_power(cable, psu_model):
    """Seat each GLB in its production slot, then move the board plug half a pitch into a wall."""
    reset_scene()
    import_part('case_north', None)
    n = bpy.data.objects
    board = import_part('motherboard_am5_atx', n['SLOT_case.tray'])
    if cable == 'atx24':
        board_model, board_slot = 'atx24_mb', 'SLOT_mb.atxPwr'
        psu_heads = [('SLOT_psu.mb18', 'atx24_psu_18'), ('SLOT_psu.mb10', 'atx24_psu_10')]
    else:
        board_model, board_slot = 'eps_cpu_4p4', 'SLOT_mb.atx12v1'
        psu_heads = [(f'SLOT_psu.cpuPcie{i}', 'eps_psu_8pin') for i in range(1, 7 if psu_model == 'psu_rm1000x' else 6)]

    def meshes(part):
        result = {obj for obj in part.children_recursive if obj.type == 'MESH'}
        assert result, part.name
        return result

    sink = meshes(n['PIVOT_mb.m2_1.heatsink'])
    fixed = meshes(board) - sink
    tower = import_part('cooler_ba120se', n['SLOT_mb.cooler.tower'])
    import_part('fan_tlc12c', n['SLOT_cooler.fan'])
    groups = {'board': fixed, 'tower': meshes(tower)}
    for bank in ('A2', 'B2'):
        groups[bank] = meshes(import_part('dimm_ddr5', n['SLOT_mb.dimm.' + bank]))
    groups['M.2 heatsink'] = sink
    if cable == 'atx24':
        groups['glass'] = meshes(import_part('case_glass_panel', n['SLOT_case.side']))
        fixed.update(meshes(import_part('cpu_am5', n['SLOT_mb.cpuSocket'])))
        fixed.update(meshes(import_part('ssd_m2_2280', n['SLOT_mb.m2_1'])))
    plug = import_part(board_model, n[board_slot])
    bpy.context.view_layer.update()
    fixed_trees = {name: [world_bvh(obj) for obj in objects] for name, objects in groups.items()}
    for pose, offset in [('seated', 0), ('offset', .0021)]:
        plug.location.x = offset  # half a pitch puts the nose on the socket divider
        bpy.context.view_layer.update()
        moving = [world_bvh(obj) for obj in meshes(plug)]
        for name, trees in fixed_trees.items():
            count = sum(len(a.overlap(b)) for a in moving for b in trees)
            print(json.dumps(dict(pose=pose, pair=cable+'/'+name, overlaps=count)), flush=True)

    psu = import_part(psu_model, None)
    bpy.context.view_layer.update()
    panel = [world_bvh(obj) for obj in meshes(psu)]
    for slot, model in psu_heads:
        plug = import_part(model, n[slot])
        bpy.context.view_layer.update()
        heads = [world_bvh(obj) for obj in meshes(plug)]
        count = sum(len(head.overlap(body)) for head in heads for body in panel)
        print(json.dumps(dict(pose=slot, pair=cable+'/psu', overlaps=count)), flush=True)


def solid_trees(part):
    meshes = [obj for obj in part.children_recursive if obj.type == 'MESH'
              and not obj.name.startswith(('HANDLE_mb.grip', 'HANDLE_gpu.grip'))]
    assert meshes, part.name
    return [world_bvh(obj) for obj in meshes]


def report_contact(pose, pair, moving, fixed):
    count = sum(len(a.overlap(b)) for a in moving for b in fixed)
    print(json.dumps(dict(pose=pose, pair=pair, overlaps=count)), flush=True)


def check_power_on(gpu_model, psu_model):
    """Use the shipped mating frames, including the rear sheet, shroud and adapter."""
    reset_scene()
    n = bpy.data.objects
    chassis = import_part('case_north', None)
    import_part('motherboard_am5_atx', n['SLOT_case.tray'])
    import_part(gpu_model, n['SLOT_mb.pcie16_1'])
    psu = import_part(psu_model, n['SLOT_case.psu'])
    import_part('psu_bracket', n['SLOT_psu.bracket'])
    import_part('psu_screws', n['SLOT_psu.screws'])
    # Each frame keeps its neutral location. Cache the fixed geometry before
    # parenting the heads, so a head never appears among its own obstacles.
    pivot = n['PIVOT_psu.rocker']
    pivot.rotation_mode = 'XYZ'
    rest = pivot.location.copy()
    for flip in (0, 180):
        psu.rotation_mode = 'XYZ'
        psu.rotation_euler.z = radians(flip)
        bpy.context.view_layer.update()
        moving = set(pivot.children_recursive)
        fixed = [world_bvh(obj) for obj in chassis.children_recursive
                 if obj.type == 'MESH' and obj not in moving and not obj.name.startswith('HANDLE_psu.grip')]
        suffix = ' flipped' if flip else ''
        for state in ('off', 'on'):
            pivot.rotation_euler.y = -radians(pivot[state+'Deg'])
            bpy.context.view_layer.update()
            report_contact(state+suffix, 'rocker/assembly', solid_trees(pivot), fixed)
        pivot.location.x += .003
        bpy.context.view_layer.update()
        report_contact('rocker offset'+suffix, 'rocker/assembly', solid_trees(pivot), fixed)
        pivot.location = rest
        bpy.context.view_layer.update()
        assembly = fixed + solid_trees(pivot)
        ports = [('psu.ac', 'ac_plug_c13')]
        if not flip:
            if 'SLOT_gpu.dp1' in n:
                ports += [(port, 'dp_plug') for port in ['gpu.dp1', 'gpu.dp2', 'gpu.dp3', 'gpu.dp4', 'mb.dp']]
            else:
                ports += [('gpu.hdmi', 'hdmi_plug'), ('mb.hdmi', 'hdmi_plug')]
            if 'SLOT_gpu.hdmi2' in n:
                ports.append(('gpu.hdmi2', 'hdmi_plug'))
        for port, model in ports:
            plug = import_part(model, n['SLOT_'+port])
            bpy.context.view_layer.update()
            report_contact(port+suffix, 'plug/assembly', solid_trees(plug), assembly)
            plug.location.x += .002
            bpy.context.view_layer.update()
            report_contact(port+suffix+' offset', 'plug/assembly', solid_trees(plug), assembly)
            # Remove the sample before evaluating the next PSU orientation.
            for obj in [*plug.children_recursive, plug]:
                bpy.data.objects.remove(obj, do_unlink=True)


def front_assembly_trees():
    """Capture the seated board, card and closed case before adding any plugs."""
    reset_scene()
    n = bpy.data.objects
    case = import_part('case_north', None)
    import_part('motherboard_am5_atx', n['SLOT_case.tray'])
    import_part('gpu_dual5060ti', n['SLOT_mb.pcie16_1'])
    import_part('case_glass_panel', n['SLOT_case.side'])
    bpy.context.view_layer.update()
    return solid_trees(case)


def check_front_panel():
    fixed = front_assembly_trees()
    n = bpy.data.objects
    heads = [(kind, 'fp_2pin') for kind in ('panel.pled', 'panel.pwr', 'panel.hdd', 'panel.reset')]
    installed = {}
    for slot, model in heads + [('aafp', 'fp_hda'), ('usb3', 'fp_usb3'), ('usbc', 'fp_usbc')]:
        plug = import_part(model, n['SLOT_mb.' + slot])
        plug.rotation_mode = 'XYZ'
        for pose, angle in [('seated', 0), ('reversed', 180)]:
            plug.rotation_euler.z = radians(angle)
            bpy.context.view_layer.update()
            surfaces = solid_trees(plug)
            report_contact(pose, slot, surfaces, fixed)
            if pose == 'seated' and slot in ('panel.pled', 'panel.pwr'):
                installed[slot] = surfaces
        if model == 'fp_2pin':
            # Between columns the same shell must strike a pin; catches a floating datum.
            plug.rotation_euler.z = 0
            plug.location.x = .00127
            bpy.context.view_layer.update()
            report_contact('half pitch', slot, solid_trees(plug), fixed)
    report_contact('seated', 'adjacent plugs', installed['panel.pled'], installed['panel.pwr'])


def check_front_park(samples, gpu_model, psu_model):
    reset_scene()
    n = bpy.data.objects
    case = import_part('case_north', None)
    bpy.context.view_layer.update()
    walls = solid_trees(case)
    glass = import_part('case_glass_panel', n['SLOT_case.side'])
    psu = import_part(psu_model, n['SLOT_case.psu'])
    import_part('psu_bracket', n['SLOT_psu.bracket'])
    import_part('psu_screws', n['SLOT_psu.screws'])
    bpy.context.view_layer.update()
    obstacles = [('case', walls), ('closed glass', solid_trees(glass)), ('seated psu', solid_trees(psu))]
    parked = []
    for sample in samples:
        plug = import_part(sample['model'], None)
        x, y, z = sample['pos']
        qx, qy, qz, qw = sample['quat']
        plug.location = (x, -z, y)
        plug.rotation_mode = 'QUATERNION'
        plug.rotation_quaternion = (qw, qx, -qz, qy)
        bpy.context.view_layer.update()
        parked.append((sample['pose'], solid_trees(plug)))
    for i, (name, surfaces) in enumerate(parked):
        for other, fixed in obstacles + parked[i+1:]:
            report_contact(name, other, surfaces, fixed)
    heads = [tree for _, surfaces in parked for tree in surfaces]

    carrier = n['PIVOT_case.boardCarrier']
    board = import_part('motherboard_am5_atx', n['SLOT_case.tray'])
    rest = carrier.location.copy()
    carrier.rotation_mode = 'XYZ'
    tower = import_part('cooler_ba120se', n['SLOT_mb.cooler.tower'])
    import_part('fan_tlc12c', n['SLOT_cooler.fan'])
    for side in 'EW':
        clip = n['PIVOT_fan.clip' + side]
        clip.rotation_mode = 'XYZ'
        clip.rotation_euler.z = radians(clip['closedDeg'])
    # The return stroke visits the same poses in reverse with all eight plugs parked.
    push = [(f'push/{i}', 6*(1-i/10), 12, 8) for i in range(11)]
    lower = [(f'lower/{i}', 0, 12*(1-i/20), 8*(1-i/20)) for i in range(1, 21)]
    for pose, advance, lift, tilt in push + lower:
        carrier.location = rest + Vector((advance/1000, 0, lift/1000))
        carrier.rotation_euler.y = -radians(tilt)
        bpy.context.view_layer.update()
        report_contact('parked', pose+' board', heads, solid_trees(board))
    card = import_part(gpu_model, n['SLOT_mb.pcie16_1'])
    seat = n['PIVOT_gpu.seat']
    for i in range(21):
        seat.location.z = seat['raisedMm']*(1-i/20)/1000
        bpy.context.view_layer.update()
        report_contact('parked', 'gpu/'+str(i), heads, solid_trees(card))


def check_front_fans():
    fixed = front_assembly_trees()
    plug = import_part('fan_plug_4pin', None)
    headers = ['mb.fan.CPU_FAN', 'mb.fan.CPU_OPT', 'mb.fan.AIO_PUMP']
    headers.extend(f'mb.fan.CHA_FAN{i}' for i in range(1, 5))
    for slot in headers + ['case.frontFan.chain']:
        plug.parent = bpy.data.objects['SLOT_' + slot]
        for pose, offset_mm in [('seated', 0), ('half pitch', 1.27)]:
            plug.location.x = offset_mm / 1000
            bpy.context.view_layer.update()
            report_contact(pose, slot, solid_trees(plug), fixed)


def check_native_power(card):
    """Check both ends against every real surface, including the angled FE top cover."""
    for name, slot, end in [(card, 'gpu.12v2x6', 'gpu'),
                            ('psu_rm1000x', 'psu.12v2x6', 'psu')]:
        reset_scene()
        host = import_part(name, None)
        bpy.context.view_layer.update()
        walls = solid_trees(host)
        plug = import_part('pcie5_native_'+end, bpy.data.objects['SLOT_'+slot])
        # 10 µm separates the intentionally flush shoulder and rim for the surface test.
        for pose, x, z in [('mouth', 0, .003), ('seated', 0, .00001), ('offset key', .001, .00001)]:
            plug.location.x, plug.location.z = x, z
            bpy.context.view_layer.update()
            report_contact(pose, end+'/12V-2x6', solid_trees(plug), walls)


def check_fe_slot(request):
    """Front frame and two drilled ears must clear the adjacent fixed covers and Z790 board."""
    reset_scene()
    n = bpy.data.objects
    case = import_part(request.get('case','case_north_xl'), None)
    board = import_part(request.get('board','motherboard_z790_atx'), n['SLOT_case.tray'])
    bpy.context.view_layer.update()
    # Remember the unpopulated hardware before the inserted card becomes its descendant.
    case_meshes = [m for m in case.children_recursive if m.type == 'MESH' and m not in board.children_recursive]
    board_meshes = [m for m in board.children_recursive if m.type == 'MESH' and not m.name.startswith('HANDLE_mb.grip')]
    card = import_part(request.get('gpu','gpu_rtx5090_fe'), n['SLOT_mb.pcie16_1'])
    latch = n['PIVOT_mb.pcieLatch']
    screws = [n['PIVOT_case.pciScrew'+str(i)] for i in (2,3)]
    home = [s.location.z for s in screws]
    for pose, h in [('raised', 10), ('entering', 3), ('seated', 0)]:
        n['PIVOT_gpu.seat'].location.z = h/1000
        latch.rotation_euler.y = -radians(latch['openDeg'] if h else latch['closedDeg'])
        for screw, z in zip(screws, home):
            screw.location.z = z + (screw['parkedMm']/1000 if h else 0)
        bpy.context.view_layer.update()
        moving = solid_trees(card)
        for label, fixed in [('case', case_meshes), ('board', board_meshes)]:
            report_contact(pose, 'card/'+label, moving, [world_bvh(m) for m in fixed])


def check_pcie_power(gpu_model):
    """Compare actual keyed walls at identical plug-to-socket transforms."""
    reset_scene()
    n = bpy.data.objects
    import_part('case_north', None)
    import_part('motherboard_am5_atx', n['SLOT_case.tray'])
    gpu = import_part(gpu_model, n['SLOT_mb.pcie16_1'])
    glass = import_part('case_glass_panel', n['SLOT_case.side'])
    bpy.context.view_layer.update()

    def solids(part):
        return [obj for obj in part.children_recursive if obj.type == 'MESH'
                and not obj.name.startswith('HANDLE_gpu.grip')]

    def report(pose, pair, plug, obstacles):
        bpy.context.view_layer.update()
        heads = [world_bvh(obj) for obj in solids(plug)]
        walls = [world_bvh(obj) for obj in obstacles]
        count = sum(len(a.overlap(b)) for a in heads for b in walls)
        print(json.dumps(dict(pose=pose, pair=pair, overlaps=count)), flush=True)

    card, pane = solids(gpu), solids(glass)
    pcie_slot, eps_slot = n['SLOT_gpu.pcie8'], n['SLOT_mb.atx12v1']
    pcie = import_part('pcie_gpu_6p2', pcie_slot)
    two = n['PIVOT_pcieGpu.two']
    for pose, lift in [('six only', two['raisedMm']), ('seated', 0)]:
        two.location.z = lift/1000
        report(pose, 'pcie/gpu', pcie, card)
        report(pose, 'pcie/glass', pcie, pane)

    fixed_shell = world_bvh(n['HANDLE_pcieGpu.body'])
    for i in range(11):
        two.location.z = two['raisedMm']/1000 * i/10
        bpy.context.view_layer.update()
        count = sum(len(world_bvh(obj).overlap(fixed_shell)) for obj in solids(two))
        print(json.dumps(dict(pose='slide/'+str(i), pair='two/six', overlaps=count)), flush=True)
    two.location.z = 0

    # Only the keyed socket wall is a target here. At 4 mm short of bottom
    # the noses are inside its bores while both shoulders are still outside.
    eps = import_part('eps_cpu_4p4', eps_slot)
    eps.location.z = pcie.location.z = .004
    eps_wall = [n['EPS 8 pin keyed shroud']]
    pcie_wall = [n['PCIe 8 pin receptacle']]
    report('matching key', 'eps/EPS keys', eps, eps_wall)
    report('matching key', 'pcie/PCIe keys', pcie, pcie_wall)
    eps.parent = pcie_slot
    pcie.parent = eps_slot
    report('wrong key', 'eps/PCIe keys', eps, pcie_wall)
    report('wrong key', 'pcie/EPS keys', pcie, eps_wall)


def check_psu(psu_model):
    """Probe the fitted assembly against the rear sheet, shroud, A tray and seated board."""
    reset_scene()
    case = import_part('case_north', None)
    n = bpy.data.objects

    def meshes(part):
        return {obj for obj in part.children_recursive if obj.type == 'MESH'
                and not obj.name.startswith(('HANDLE_psu.grip', 'HANDLE_mb.grip'))}

    shroud, tray = meshes(n['PSU shroud']), meshes(n['Drive tray A'])
    walls = meshes(case) - shroud - tray
    board = import_part('motherboard_am5_atx', n['SLOT_case.tray'])
    psu = import_part(psu_model, n['SLOT_case.psu'])
    housing = meshes(psu)
    bracket = import_part('psu_bracket', n['SLOT_psu.bracket'])
    screws = import_part('psu_screws', n['SLOT_psu.screws'])
    bpy.context.view_layer.update()
    groups = {name: [world_bvh(obj) for obj in group] for name, group in
              [('case', walls), ('shroud', shroud), ('tray A', tray), ('board', meshes(board))]}
    carrier = n['PIVOT_case.psuCarrier']
    rest = carrier.location.x
    for flip in (0, 180):
        psu.rotation_mode = 'XYZ'
        psu.rotation_euler.z = radians(flip)
        # Separate the two nominally coplanar bearing faces by 0.1 µm for BVH.
        bracket.location.z, screws.location.z = 1e-7, 2e-7
        bpy.context.view_layer.update()
        direction = 'fan up' if flip else 'fan down'
        frame, body = solid_trees(bracket), [world_bvh(obj) for obj in housing]
        fasteners = solid_trees(screws)
        report_contact(direction, 'frame/housing', frame, body)
        report_contact(direction, 'screws/housing', fasteners, body)
        report_contact(direction, 'screws/frame', fasteners, frame)
        screws.location.x = .001
        bpy.context.view_layer.update()
        report_contact(direction+' offset', 'screws/frame', solid_trees(screws), frame)
        screws.location.x = screws.location.z = bracket.location.z = 0
        for pose, advance in [('staged', -carrier['stagedMm']), ('seated', 0),
                              ('seated +0.2 mm', .2), ('seated +5 mm', 5)]:
            # A 0.1 µm outward contact tolerance distinguishes the resting frame
            # against the rear sheet from a flange or thumb head driven through it.
            carrier.location.x = rest + advance/1000 - 1e-7
            bpy.context.view_layer.update()
            assembly = [world_bvh(obj) for obj in meshes(psu)]
            for name, fixed in groups.items():
                count = sum(len(a.overlap(b)) for a in assembly for b in fixed)
                print(json.dumps(dict(pose=pose + (' flipped' if flip else ''), pair='psu/'+name,
                                      overlaps=count)), flush=True)


def check_gpu(samples, gpu_model):
    """Mate the shipped card to the seated board. Only the two removed covers are absent."""
    reset_scene()
    n = bpy.data.objects

    def solids(parent):
        meshes = {o for o in parent.children_recursive if o.type == 'MESH'
                  and not o.name.startswith(('HANDLE_mb.grip', 'HANDLE_gpu.grip'))}
        assert meshes, parent.name
        return meshes

    case = import_part('case_north', None)
    shroud = solids(n['PSU shroud'])
    chassis = solids(case) - shroud
    screws = [n['PIVOT_case.pciScrew'+str(i)] for i in (2, 3)]
    board = import_part('motherboard_am5_atx', n['SLOT_case.tray'])
    sink = n['PIVOT_mb.m2_1.heatsink']
    sink_meshes = solids(sink)
    rails = {n['PCIEX16_1 '+s] for s in ('north', 'south', 'floor')}
    fixed = solids(board) - sink_meshes - rails
    for model, socket in [('cpu_am5', 'mb.cpuSocket'), ('ssd_m2_2280', 'mb.m2_1'),
                          ('mb_screws', 'mb.screws'), ('cooler_spacers', 'mb.cooler.spacers'),
                          ('cooler_bracket', 'mb.cooler.bracketE'), ('cooler_bracket', 'mb.cooler.bracketW')]:
        fixed.update(solids(import_part(model, n['SLOT_'+socket])))
    tower = import_part('cooler_ba120se', n['SLOT_mb.cooler.tower'])
    import_part('fan_tlc12c', n['SLOT_cooler.fan'])
    groups = {'slot': rails, 'board': fixed, 'M.2 heatsink': sink_meshes, 'tower': solids(tower)}
    for bank in ('A2', 'B2'):
        groups[bank] = solids(import_part('dimm_ddr5', n['SLOT_mb.dimm.'+bank]))
    groups.update({'glass': solids(import_part('case_glass_panel', n['SLOT_case.side'])),
                   'shroud': shroud, 'chassis': chassis})
    gpu = solids(import_part(gpu_model, n['SLOT_mb.pcie16_1']))
    seat, latch = n['PIVOT_gpu.seat'], n['PIVOT_mb.pcieLatch']
    latch.rotation_mode = 'XYZ'

    def trees(objects):
        return [world_bvh(obj) for obj in objects]

    def report(pose, group, gpu_trees, obstacles):
        count = sum(len(a.overlap(b)) for a in gpu_trees for b in obstacles)
        print(json.dumps(dict(pose=pose, pair='gpu/'+group, overlaps=count)), flush=True)

    screw_heights = [screw.location.z for screw in screws]
    for pose, height in [('seated', 0), ('raised', seat['raisedMm']), ('seated -1 mm', -1)]:
        raised = pose == 'raised'
        seat.location.z = height/1000
        latch.rotation_euler.y = -radians(latch['openDeg'] if raised else latch['closedDeg'])
        for screw, installed_z in zip(screws, screw_heights):
            screw.location.z = installed_z + (screw['parkedMm']/1000 if raised else 0)
        bpy.context.view_layer.update()
        gpu_trees = trees(gpu)
        for group, objects in groups.items():
            if pose != 'seated -1 mm' or group == 'slot':
                report(pose, group, gpu_trees, trees(objects))

    top_io = trees(solids(n['Top I-O module']))
    latch_solids = solids(latch)
    def probe_latch(pose, lift, opened):
        seat.location.z = lift/1000
        latch.rotation_euler.y = -radians(latch['openDeg']*opened)
        bpy.context.view_layer.update()
        moving = trees(gpu)
        report(pose, 'latch', moving, trees(latch_solids))
        if pose.startswith('press/'):
            report(pose, 'front I/O', moving, top_io)

    # The installed PCB hook must clear the moving tooth when the user
    # unlocks it, and throughout the vertical withdrawal with the latch open.
    for i in range(21):
        t = i/20
        closing = max(0, (t-.65)/.35)
        probe_latch('press/'+str(i), seat['raisedMm']*(1-t), 1-closing)
        probe_latch('unlock/'+str(i), 0, t)
        probe_latch('withdraw/'+str(i), seat['raisedMm']*t, 1)
    probe_latch('lift against closed latch', 4, 0)

    seat.location.z = 0
    sink.rotation_mode = 'QUATERNION'
    for end in 'AB':
        screw = n['PIVOT_mb.m2_1.screw'+end]
        screw.location.z += screw['turns']*screw['pitchMm']/1000
    bpy.context.view_layer.update()
    seated_gpu = trees(gpu)
    for sample in samples:
        # The test resolves the live in-case track, including the desk-anchored
        # segment, in the actual scene. Convert its parent-local glTF transform.
        x, y, z = sample['pos']
        sink.location = (x, -z, y)
        x, y, z, w = sample['quat']
        sink.rotation_quaternion = (w, x, -z, y)
        bpy.context.view_layer.update()
        report(sample['pose'], 'M.2 heatsink', seated_gpu, trees(sink_meshes))


def surface_distance(left, right, trees):
    """Exact feature pairs of disjoint triangle meshes: vertex-face and interior edge-edge."""
    import numpy as np

    def geometry(objects):
        vertices, segments = [], []
        for obj in objects:
            mesh = obj.data
            mesh.calc_loop_triangles()
            pts = np.array([tuple(obj.matrix_world @ v.co) for v in mesh.vertices])
            edges = set()
            for tri in mesh.loop_triangles:
                a, b, c = tri.vertices
                edges.update(tuple(sorted(pair)) for pair in ((a, b), (b, c), (c, a)))
            segments.extend(pts[list(pair)] for pair in edges)
            vertices.extend(pts)
        return np.array(vertices), np.array(segments)
    if any(trees[a].overlap(trees[b]) for a in left for b in right):
        return 0
    lv, le = geometry(left)
    rv, re = geometry(right)
    best = min(trees[o].find_nearest(v)[3] for vertices, objects in [(lv, right), (rv, left)]
               for v in vertices for o in objects)
    # AABB lower bounds discard edge pairs that cannot improve the vertex/face minimum.
    rmin, rmax = re.min(axis=1), re.max(axis=1)
    for start, end in le[np.all(le.max(axis=1) + best >= rv.min(axis=0), axis=1) &
                         np.all(le.min(axis=1) - best <= rv.max(axis=0), axis=1)]:
        nearby = re[np.all((rmax + best >= np.minimum(start, end)) &
                           (rmin - best <= np.maximum(start, end)), axis=1)]
        if not len(nearby):
            continue
        u = end - start
        v = nearby[:, 1] - nearby[:, 0]
        w = start - nearby[:, 0]
        a, b, c = u @ u, v @ u, (v * v).sum(axis=1)
        d, e = w @ u, (v * w).sum(axis=1)
        denom = a * c - b * b
        valid = denom > 1e-15 * a * c
        if not valid.any():
            continue
        s = (b[valid] * e[valid] - c[valid] * d[valid]) / denom[valid]
        t = (a * e[valid] - b[valid] * d[valid]) / denom[valid]
        inside = (s > 0) & (s < 1) & (t > 0) & (t < 1)
        if inside.any():
            delta = w[valid][inside] + s[inside, None] * u - t[inside, None] * v[valid][inside]
            best = min(best, np.linalg.norm(delta, axis=1).min())
    return float(best)


if __name__ == '__main__':
    request = json.loads(sys.argv[sys.argv.index('--') + 1]) if '--' in sys.argv else {}
    if isinstance(request, list):
        request = {'samples': request}
    samples = request.get('samples')
    gpu_model = request.get('gpu', 'gpu_dual5060ti')
    psu_model = request.get('psu', 'psu_rm850x')
    if sys.argv[-1] == 'dimm':
        check_dimm(samples)
    elif sys.argv[-1] == 'gpu':
        check_gpu(samples, gpu_model)
    elif sys.argv[-1] == 'frontPanel':
        check_front_panel()
    elif sys.argv[-1] == 'frontPark':
        check_front_park(samples, gpu_model, psu_model)
    elif sys.argv[-1] == 'frontFans':
        check_front_fans()
    elif sys.argv[-1] == 'powerOn':
        check_power_on(gpu_model, psu_model)
    elif sys.argv[-1] == 'feSlot':
        check_fe_slot(request)
    elif sys.argv[-1] == 'nativePower':
        check_native_power(request.get('gpu', 'gpu_rtx5090_fe'))
    elif sys.argv[-1] == 'pciePower':
        check_pcie_power(gpu_model)
    elif sys.argv[-1] == 'psu':
        check_psu(psu_model)
    elif sys.argv[-1] in ('eps', 'atx24'):
        check_board_power(sys.argv[-1], psu_model)
    elif sys.argv[-1] == 'case':
        check_case()
    elif sys.argv[-1] == 'cooler':
        check_cooler()
    elif sys.argv[-1] == 'm2':
        check_m2(samples)
    else:
        check(samples)
