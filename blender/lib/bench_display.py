from common import box, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import mesh_object, rect, rounded, slab

from displayport import cable_head
from case_dimensions import dp_profile


def build(dp=False):
    out, preview = parse_args()
    reset_scene()
    root = empty('PART_ROOT')
    matte = material('Matte graphite enclosure', (.047, .053, .061), roughness=.52)
    stand = material('Stand alloy', (.16, .17, .18), .68, .36)
    panel = material('LCD surface', (.007, .009, .013), roughness=.72)
    slab('Foot', rounded(rect(0, 30, 190, 124), 12), 0, 7, stand, root, 1.4)
    box('Upright', (39, 23, 264), (0, 41, 139), 2, stand, root)
    if dp:
        # Leave the plug nose room behind the collar. +Z of this face exits the rear panel.
        box('Display enclosure', (488, 19.4, 283), (0, 9.8, 298), 3, matte, root)
        back = empty('Display back', (0, 19.5, 298), (-90, 0, 0), root)
        opening = [(-106+x, 96+y) for x,y in dp_profile(.25)]
        slab('Rear enclosure', rounded(rect(0,0,488,283),3), 0, 7.6, matte, back, holes=[opening])
    else:
        box('Rear enclosure', (488, 27, 283), (0, 13.6, 298), 3, matte, root)
    box('Display mount', (79, 24, 64), (0, 34, 257), 2, matte, root)
    corners = rect(0, 0, 480, 270)
    screen = mesh_object('SCREEN_monitor', [(x, 0, z) for x, z in corners], [(0, 1, 2, 3)], panel, root)
    screen.location.z = .300
    uv = screen.data.uv_layers.new(name='Panel')
    for loop in screen.data.loops:
        x, z = corners[loop.vertex_index]
        uv.data[loop.index].uv = (x/480+.5, z/270+.5)
    if dp:
        port = empty('Rear DP', (-106, 28, 202), (-90, 0, 0), root)
        slab('DP collar', rect(0,0,20,9), -1, 2, stand, port, holes=[dp_profile(.25)])
        cable_head(port, matte, stand)
        empty('CABLE_monitor.dp', (0,0,26.25), parent=port)
    else:
        box('HDMI port collar', (20, 3, 10), (-106, 28, 202), .6, stand, root)
        box('Fixed HDMI head', (16, 19, 7), (-106, 38, 202), 1, matte, root)
        empty('CABLE_monitor.hdmi', (-106, 47.5, 202), (-90, 0, 0), root)
    export_glb(out, keep={'SCREEN_monitor'})
    render_preview(preview, (.40, -1.70, .36))
