"""Mating geometry for the RM1000x (2024) native 12V-2x6 cable. Local +Z is out."""
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from profiles import label, rect, rounded, slab

def power_cells():
    for row in range(2):
        for col in range(6):
            # View into the socket, latch up: R2 guide, Connectors figure.
            key = 'left' if col == 4 else 'right'
            if row == 1 and col == 3:
                key = 'square'
            yield (col-2.5)*3, (row-.5)*3, key

def cell(x, y, size, key):
    if key == 'square':
        return rect(x, y, size, size)
    r = size/2
    shape = [(-r,r), (-r,-r+.48), (-r+.48,-r), (r,-r), (r,r)]
    return [(x+(u if key == 'left' else -u), y+v) for u,v in shape]

def receptacle(parent, polymer, tin, dark):
    signals = [((i-1.5)*2, -3.65) for i in range(4)]
    cavities = [cell(x, y, 2.35, key) for x, y, key in power_cells()]
    cavities.append(rect(0, -3.65, 9.1, 1.4))
    outer = rounded(rect(0, 0, 20, 10), .45, steps=2)
    slab('Native 16-pin receptacle', outer, -8.2, 8.2, polymer, parent, holes=cavities)
    slab('Native socket floor', outer, -8.5, .3, dark, parent)
    for x, y, _ in power_cells():
        box('Power terminal', (.55, .55, 4.9), (x, y, -5.75), mat=tin, parent=parent)
    for x, y in signals:
        box('Sideband terminal', (.34, .30, 3.5), (x, y, -6.45), mat=tin, parent=parent)

def build(part, outlet, straight):
    out, preview = parse_args()
    reset_scene()
    head = empty('PIVOT_native.head', parent=empty('PART_ROOT'))
    polymer = material('Connector PA66', (.034,.040,.044), .06, .42)
    wire = material('Wire insulation', (.057,.061,.067), .02, .53)
    tin = material('Tin contact', (.52,.54,.55), .82, .33)
    ivory = material('600 W imprint', (.70,.72,.69), .02, .50)
    # Shoulder/housing rests flush on the rim. Individually keyed tubes and recessed
    # female contacts enter the matching power cavities, followed by the four sense tips.
    handle = slab('HANDLE_'+part+'.body', rounded(rect(0,0,20,10), .6, steps=3), 0, 12, polymer, head, .25)
    for x,y,key in power_cells():
        slab('Keyed power nose', cell(x,y,2.04,key), -6.7, 6.7, polymer, handle, holes=[rect(x,y,1.41,1.41)])
        slab('Female power contact', rect(x,y,1.37,1.37), -6.3, 5.8, tin, handle, holes=[rect(x,y,.86,.86)])
    slab('Four-contact sideband nose', rect(0,-3.65,8.75,1.11), -6.2, 6.2, polymer, handle,
         holes=[rect((i-1.5)*2,-3.65,.67,.58) for i in range(4)])
    # Intel fig. 5-7 / table 5-10: S4, S3 are the left two positions
    # looking into the header with the sideband row below the power cells.
    for x in (-3, -1):
        slab('Female sense contact', rect(x,-3.65,.64,.55), -5.95, 5.75, tin, handle,
             holes=[rect(x,-3.65,.43,.37)])
        cylinder('Sense wire', .41, straight-12, (x,-3.22,(straight+12)/2), mat=wire, parent=head, sides=10)
    # Flexible catch, its hook enters the latch window above the receptacle.
    box('Latch lever', (5.2,.66,14.0), (0,6.17,1.95), .14, polymer, handle)
    box('Latch bridge', (5.2,1.4,2.6), (0,5.67,8.7), .13, polymer, handle)
    box('Latch hook', (5.1,.88,.94), (0,5.75,-4.8), .13, polymer, handle)
    for col in range(6):
        for row in range(2):
            x,y = (col-2.5)*2.80,(row-.5)*2.66
            cylinder('Individually sleeved lead', 1.25, straight-12, (x,y,(straight+12)/2), mat=wire, parent=head, sides=10)
    label('Cable rating','600W',2.7,(-3.7,-5.03,6.8),ivory,handle,rotation=(90,0,0))
    empty(outlet, (0,0,straight), parent=head)
    export_glb(out)
    render_preview(preview, (.65,-1,-.75))
