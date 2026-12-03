"""NAUTILUS 360 RS, Intel 1700 mounting kit. Corsair's non-RGB three-fan model.
396 × 120 × 27 mm radiator, RS120 120 × 120 × 25 mm, 78 mm LGA1700 pitch.
Undimensioned cosmetics, hose fitting and tool scales estimated from product views.
"""
from math import cos, pi, sin
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from cooler_hardware import tube
from profiles import circle, label, rect, rounded, slab

corners = [(-1,1),(1,-1),(1,1),(-1,-1)]

def make(name, fans=3, amd=False):
    out, preview = parse_args()
    reset_scene()
    root = empty('PART_ROOT')
    black = material('NAUTILUS matte graphite', (.036,.038,.042), .16,.46)
    alloy = material('Brushed alloy', (.27,.29,.31), .78,.35)
    fins = material('Radiator fins', (.082,.093,.1), .73,.48)
    ink = material('Ivory lettering', (.74,.75,.72), .12,.40)
    copper = material('Copper plate', (.64,.29,.145), .78,.28)
    tim = material('Factory thermal compound', (.49,.51,.53), .38,.57)

    def screw(piece, position, parent, outward=True, knurl=False):
        # screwTurns translates in the parent's local axis as a screw backs out.
        axis = empty('Roof screw outer normal', position, (180,0,0), parent) if not outward else parent
        pivot = empty('PIVOT_'+piece, position if outward else (0,0,0), parent=axis)
        r = 4.3 if knurl else 3.15
        outline = [(r*(1 if i%2 else .93)*cos(i*pi/16), r*(1 if i%2 else .93)*sin(i*pi/16)) for i in range(32)]
        cross = [(-.5,1.6),(.5,1.6),(.5,.5),(1.6,.5),(1.6,-.5),(.5,-.5),(.5,-1.6),(-.5,-1.6),(-.5,-.5),(-1.6,-.5),(-1.6,.5),(-.5,.5)]
        head=slab('HANDLE_'+piece,outline,0,4.2 if knurl else 2.3,black,pivot,holes=[cross])
        if piece.startswith('rad.short'):
            slab('Steel washer',circle(0,0,4.55,20),-.32,.36,alloy,head,holes=[circle(0,0,1.85,14)])
        cylinder('Driver recess floor',2,.5,(0,0,.55),mat=alloy,parent=head,sides=12)

    def bracket(amd_pattern, parent):
        # The open-ended stamped fork slides sideways over the water block lip.
        hx, hy = (27,45) if amd_pattern else (39,39)
        outer = [(-hx-4,-hy-4),(-hx+4,-hy-4),(-hx+7,-hy+9),(hx-5,-hy+9),
                 (hx-3,-hy-4),(hx+4,-hy-4),(hx+4,-hy+16),(-hx+7,-hy+16),
                 (-hx+7,hy-16),(hx+4,hy-16),(hx+4,hy+4),(hx-3,hy+4),
                 (hx-5,hy-9),(-hx+7,hy-9),(-hx+4,hy+4),(-hx-4,hy+4)]
        return slab('HANDLE_aio.bracket', rounded(outer,1.1),8,2.4,alloy,parent,
                    holes=[circle(u*hx,v*hy,2.45) for u,v in corners])

    if name == 'pump':
        plate = rounded(rect(0,0,54,54),8)
        slab('Convex copper cold plate',plate,0,2.7,copper,root)
        slab('Pre-applied paste',rounded(rect(0,0,39,39),5),-.12,.13,tim,root)
        frame = rounded(rect(0,0,65,62),9)
        if amd:
            # The Intel fork slides out and the AMD fork is installed before mounting.
            fork = empty('PIVOT_pump.intelFork',parent=root)
            bracket(False, fork)
            empty('SLOT_pump.amdBracket', parent=root)
        for i,(u,v) in enumerate(corners):
            if not amd:
                arm=[(u*x,v*y) for x,y in [(15,22),(24,15),(42.8,35),(43,41),(40,43),(35,43)]]
                slab('Preinstalled Intel retention arm',arm,8,2.4,alloy,root,holes=[circle(u*39,v*39,2.5)])
            hx,hy=(27,45) if amd else (39,39)
            screw('pump.nut'+str(i+1),(u*hx,v*hy,10.4),root,knurl=True)
        slab('HANDLE_cooler.body',frame,2.7,45,black,root,bevel=.8)
        slab('Lid chamfer',rounded(rect(0,0,63,59),9),47.7,1.6,alloy,root)
        slab('Pump cover',rounded(rect(0,0,62,58),9),49.3,1.2,black,root)
        label('Pump designation','CORSAIR',5.1,(-13,-2,50.55),ink,root)
        for i,y in enumerate((-11,11)):
            cylinder('Right-angle swivel',6.4,12,(35,y,24),(0,90,0),black,root)
            cylinder('Crimp collar',6.6,9,(40,y,28),mat=alloy,parent=root)
            empty('ROUTE_pump.hose'+str(i),(40,y,32.5),parent=root)
        box('PWM outlet boot',(3.5,5,3.5),(-33.75,19,17),.6,black,root)
        empty('CABLE_pump.out',(-35.5,19,17),parent=root)
        empty('ROUTE_pump.pwm',(-48,12,44),parent=root)
        cap=empty('PIVOT_pump.cap',parent=root)
        slab('HANDLE_pump.cap',rounded(rect(0,0,59,58),7),-1.7,1.3,black,cap)
        box('Transport cap lip',(7,18,4),(29,0,.1),1,black,cap)
    elif name == 'amd_bracket':
        bracket(True, root)
    elif name == 'backplate':
        # Open centre clears the stock socket reinforcement plate; the four posts face front.
        a=[(-39,-45),(-45,-39),(-28,-14),(-28,14),(-45,39),(-39,45),(-14,32),(14,32),(39,45),(45,39),(28,14),(28,-14),(45,-39),(39,-45),(14,-32),(-14,-32)]
        slab('HANDLE_aio.backplate',a,-2.0,1.6,black,root,holes=[rounded(rect(0,0,44,48),4)])
        for u,v in corners:
            cylinder('Thread insert',2,5,(u*39,v*39,.5),mat=alloy,parent=root,sides=14)
    elif name == 'standoffs':
        hx,hy = (27,45) if amd else (39,39)
        for i,(u,v) in enumerate(corners):
            cylinder('HANDLE_standoff.'+str(i+1),3.25,7.7,(u*hx,v*hy,3.85),mat=alloy,parent=root,sides=6)
            cylinder('Upper stud',1.75,6,(u*hx,v*hy,10.7),mat=alloy,parent=root,sides=12)
    elif name == 'radiator':
        rear = -187 if fans == 3 else -67
        mid = 0 if fans == 3 else 60
        width = 355 if fans == 3 else 235
        for x in (rear,187):
            tank=empty('Radiator tank datum', (x,0,0),parent=root)
            slab('HANDLE_rad.tank' if x<0 else 'Tank',rounded(rect(0,0,22,120),4),0,27,black,tank,bevel=.35)
        for y in (-57,57):
            box('HANDLE_rad.rail' if y<0 else 'Side rail',(width,6,27),(mid,y,13.5),1.3,black,root)
        for x in range(rear+14,174,3):
            box('Fin stack',(.54,108,20),(x,0,13.5),mat=fins,parent=root)
        for y in range(-47,50,12):
            box('Longitudinal coolant channel',(width,2.2,22),(mid,y,13.5),mat=black,parent=root)
        for i,x in enumerate((-120,0,120)[3-fans:],1):
            empty('SLOT_rad.fan'+str(i),(x,0,27), (0,0,180) if i==3 else (0,0,0), root)
            for j,(u,v) in enumerate(corners,1):
                screw('rad.short'+str((i-1)*4+j),(x+52.5*u,52.5*v,-2.4),root,False)
        for i,y in enumerate((-16,16)):
            cylinder('Ferrule',6.5,10,(187,y,32),mat=black,parent=root)
            empty('ROUTE_radiator.hose'+str(i),(187,y,37),parent=root)['hoseLengthMm'] = 400 if fans == 2 else 450
    elif name == 'fan':
        bores=[circle(52.5*u,52.5*v,2.2) for u,v in corners]
        slab('HANDLE_rs120.frame',rounded(rect(0,0,120,120),6),0,25,black,root,holes=[circle(0,0,57,56),*bores])
        rotor=empty('PIVOT_rs120.rotor',(0,0,12),parent=root)
        rotor['axis'] = [0, 1, 0]  # glTF local axis
        cylinder('Rotor centre',18.4,15,(0,0,0),mat=black,parent=rotor,sides=40)
        cylinder('Axle badge',14.2,.3,(0,0,7.65),mat=alloy,parent=rotor,sides=36)
        for i in range(7):
            a=2*pi*i/7
            shape=[(17,-.11),(36,-.24),(54,-.16),(55,.20),(42,.4),(17,.3)]
            slab('Swept RS blade',[(r*cos(a+t),r*sin(a+t)) for r,t in shape],-1.5,3.6,black,rotor)
        for j,(u,v) in enumerate(corners,1):
            x,y=52.5*u,52.5*v
            tube('Stator strut',[(u*10,v*10,3),(u*24,v*34,2),(u*42,v*42,2)],1.75,black,root)
            screw('fan.long'+str(j),(x,y,25),root)
        box('PWM outlet boot',(3,4,3),(49,47,25.8),.4,black,root)
        empty('CABLE_rs120.out',(49,47,27.3),parent=root)
        empty('ROUTE_rs120.pwm',(48,68,47),parent=root)
        tube('PWM daisy branch',[(49,47,26.5),(56,62,29),(65,67,30),(74,67,31)],.9,black,root)
        box('Daisy receptacle',(11.8,7,7),(77,67,31),mat=black,parent=root)
        empty('SLOT_rs120.chain',(77,67,34.5),parent=root)
        empty('SLOT_rs120.chain2',(77,67,34.5),parent=root)
    export_glb(out)
    render_preview(preview)
