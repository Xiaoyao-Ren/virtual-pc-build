"""NAUTILUS 360 RS, Intel 1700 mounting kit. Corsair's non-RGB three-fan model.
396 × 120 × 27 mm radiator, RS120 120 × 120 × 25 mm, 78 mm LGA1700 pitch.
Undimensioned cosmetics, hose fitting and tool scales estimated from product views.
"""
from am5_dimensions import PWM_RUNNERS_X
from math import cos, pi, sin
from common import box, cylinder, empty, export_glb, material, parse_args, render_preview, reset_scene
from cooler_hardware import tube
from profiles import mesh_object, circle, label, rect, rounded, slab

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

    def spring_nut(piece, position, parent, numbered=None):
        pivot = empty('PIVOT_'+piece, position, parent=parent)
        rim = [(4.3*(1 if k%2 else .94)*cos(k*pi/10), 4.3*(1 if k%2 else .94)*sin(k*pi/10)) for k in range(20)]
        head = slab('HANDLE_'+piece, rim, 4.6, 4.2, alloy, pivot,
                    holes=[[(-.46,1.65),(.46,1.65),(.46,.46),(1.65,.46),(1.65,-.46),(.46,-.46),(.46,-1.65),(-.46,-1.65),(-.46,-.46),(-1.65,-.46),(-1.65,.46),(-.46,.46)]])
        slab('Threaded sleeve', circle(0,0,2.35,8), -.8, 6.1, alloy, head, holes=[circle(0,0,1.8,8)])
        points = [(3.35*cos(k*pi/3),3.35*sin(k*pi/3),.48+k*4.0/18) for k in range(19)]
        tube('Compression spring',points,.48,black,head,sides=3)
        if numbered:
            empty('Sleeve mouth '+str(numbered), (0,0,-.8), parent=pivot)

    def post(n, x, y, base, parent, amd_post):
        # Dimensions below are illustrative. The C and E silhouettes follow the QSG.
        h = 8.6 if amd_post else 5.5
        tip = 21.4 if amd_post else 20.4
        # One continuous low-poly turning. Chamfered C has crossed facets at its
        # waist, the taller E has a straight-fluted upper half.
        rings=[(-2,1.7,0),(0,1.7,0),(0,3.7,0),(h*.45,3.8,.3 if not amd_post else 0),
               (h,3.7,0),(h,1.73,0),(tip,1.73,0)]
        sides=6
        vertices=[(x+r*cos(2*pi*k/sides+a),y+r*sin(2*pi*k/sides+a),base+z)
                  for z,r,a in rings for k in range(sides)]
        faces=[(n*sides+k,n*sides+(k+1)%sides,(n+1)*sides+(k+1)%sides,(n+1)*sides+k)
               for n in range(len(rings)-1) for k in range(sides)]
        faces.append(tuple(range(len(vertices)-sides,len(vertices))))
        mesh_object('HANDLE_standoff.'+str(n),vertices,faces,alloy,parent)
        # Two etched strokes distinguish the crossed C grip from the straight
        # E flutes even with the small hardware's six-sided silhouette.
        for side in (-1,1):
            start, end = side*1.25, side*1.25 if amd_post else -side*1.25
            stroke = [(start-.15,h*.18),(start+.15,h*.18),(end+.15,h*.82),(end-.15,h*.82)]
            face = [(x+3.7*cos(pi/6)-t*sin(pi/6),y+3.7*sin(pi/6)+t*cos(pi/6),base+z) for t,z in stroke]
            mesh_object('Knurl detail',face,[(0,1,2,3)],black,parent)
        empty('Stud tip '+str(n),(x,y,base+tip),parent=parent)

    def bracket(amd_pattern, parent):
        # The open-ended stamped fork slides sideways over the water block lip.
        hx, hy = (27,45) if amd_pattern else (39,39)
        outer = [(-hx-4,-hy-4),(-hx+4,-hy-4),(-hx+7,-hy+9),(hx-5,-hy+9),
                 (hx-3,-hy-4),(hx+4,-hy-4),(hx+4,-hy+16),(-hx+7,-hy+16),
                 (-hx+7,hy-16),(hx+4,hy-16),(hx+4,hy+4),(hx-3,hy+4),
                 (hx-5,hy-9),(-hx+7,hy-9),(-hx+4,hy+4),(-hx-4,hy+4)]
        return slab('HANDLE_aio.bracket', rounded(outer,1.1),8,2.4,alloy,parent,
                    holes=[circle(u*hx,v*hy,2.45,10) for u,v in corners])

    if name == 'pump':
        plate = rounded(rect(0,0,54,54),8)
        slab('Convex copper cold plate',plate,0,2.7,copper,root)
        vprint=[(-2,1),(-1.25,1.8),(0,.65),(1.3,1.8),(2,1),(0,-1.3)]
        for x in range(-18,19,5):
            for y in range(-14,15,5):
                mesh_object('Factory paste print',[(x+u,y+v,-.12) for u,v in vprint],
                            [tuple(range(len(vprint)))],tim,root)
        frame = rounded(rect(0,0,65,62),9)
        if amd:
            # The Intel fork slides out and the AMD fork is installed before mounting.
            fork = empty('PIVOT_pump.intelFork',parent=root)
            bracket(False, fork)
            empty('SLOT_pump.amdBracket', parent=root)
        for i,(u,v) in enumerate(corners):
            if not amd:
                arm=[(u*x,v*y) for x,y in [(15,22),(24,15),(42.8,35),(43,41),(40,43),(35,43)]]
                slab('Preinstalled Intel retention arm',arm,8,2.4,alloy,root,holes=[circle(u*39,v*39,2.5,10)])
            hx,hy=(27,45) if amd else (39,39)
            spring_nut('pump.nut'+str(i+1),(u*hx,v*hy,10.4),root,i+1)
        slab('HANDLE_cooler.body',frame,2.7,45,black,root,bevel=.8)
        slab('Lid chamfer',rounded(rect(0,0,63,59),9),47.7,1.6,alloy,root)
        slab('Pump cover',rounded(rect(0,0,62,58),9),49.3,1.2,black,root)
        for i in range(3):
            x = -7+i*4
            slab('Sail',[(x,-2),(x+4,-2),(x+2,3+i*1.5)],50.55,.16,ink,root)
        label('Pump designation','CORSAIR',3.6,(-8,-7,50.55),ink,root)
        for i,y in enumerate((-11,11)):
            cylinder('Right-angle swivel',6.4,12,(35,y,24),(0,90,0),black,root,sides=16)
            cylinder('Crimp collar',6.6,9,(40,y,28),mat=alloy,parent=root,sides=16)
            empty('ROUTE_pump.hose'+str(i),(40,y,32.5),parent=root)
        box('PWM outlet boot',(3.5,5,3.5),(33.75,0,18),.6,black,root)
        empty('CABLE_pump.out',(35.5,0,18),parent=root)
        for suffix,point in [('pwm',(44,0,18)),('pwmCorner',(46,22,18)),('pwmTop',(32,40,34))]:
            empty('ROUTE_pump.'+suffix,point,parent=root)
        cap=empty('PIVOT_pump.cap',parent=root)
        clear = material('Clear shipping cover',(.78,.85,.88),roughness=.16)
        clear.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=.28
        clear.diffuse_color=(.78,.85,.88,.28)
        wall=rounded(rect(0,0,89,89),7,2)
        cover=slab('HANDLE_pump.cap',wall,-2.5,1,clear,cap)
        slab('Raised shipping rim',wall,-1.5,13,clear,cover,holes=[rounded(rect(0,0,87,87),6,2)])
    elif name == 'amd_bracket':
        bracket(True, root)
    elif name == 'backplate':
        # Part B has two inward bridge lands with pads and an open middle.
        outer=rounded(rect(0,0,88,88),6,1)
        window=[(-39,-31),(-22,-31),(-22,-13),(22,-13),(22,-31),(39,-31),
                        (39,31),(22,31),(22,13),(-22,13),(-22,31),(-39,31)]
        slab('HANDLE_aio.backplate',outer,-2.4,1.6,alloy,root,
             holes=[window,*[circle(u*39,v*39,2.2,6) for u,v in corners]])
        for v in (-1,1):
            slab('Insulating pad',rect(0,v*20,40,12),-.8,.8,black,root)
        for u,v in corners:
            slab('Fixed threaded boss',circle(u*39,v*39,3.0,6),-2.5,4.2,alloy,root,
                 holes=[circle(u*39,v*39,1.76,6)])
    elif name == 'standoffs':
        hx,hy = (27,45) if amd else (39,39)
        for i,(u,v) in enumerate(corners,1):
            post(i,u*hx,v*hy,0,root,amd)
    elif name == 'radiator':
        root=empty('PIVOT_rad.trial',parent=root)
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
        for i in range(9):
            a=2*pi*i/9
            shape=[(17,-.11),(36,-.24),(54,-.16),(55,.20),(42,.4),(17,.3)]
            slab('Swept RS blade',[(r*cos(a+t),r*sin(a+t)) for r,t in shape],-1.5,3.6,black,rotor)
        for j,(u,v) in enumerate(corners,1):
            x,y=52.5*u,52.5*v
            tube('Stator strut',[(u*10,v*10,3),(u*24,v*34,2),(u*42,v*42,2)],1.75,black,root)
            screw('fan.long'+str(j),(x,y,25),root)
        arrow=empty('Airflow arrow plane',(0,-60.05,0),(90,0,0),root)
        slab('Airflow toward radiator', [(-1,20),(1,20),(1,10),(4,10),(0,4),(-4,10),(-1,10)],0,.12,ink,arrow)
        box('PWM outlet boot',(3,4,3),(49,47,25.8),.4,black,root)
        empty('CABLE_rs120.out',(49,47,27.3),parent=root)
        empty('ROUTE_rs120.pwm',(48,68,47),parent=root)
        swing=empty('PIVOT_rs120.branch',(49,47,26.5),parent=root)
        branch=empty('HANDLE_rs120.branch',(28,20,4),parent=swing)
        tube('PWM daisy branch',[(-28,-20,-4),(-21,-5,-1.5),(-12,0,-.5),(-3,0,.5)],.9,black,branch)
        mouth=rect(0,0,11,5.1)
        mouth[3:3]=[(x+dx,y) for x in reversed(PWM_RUNNERS_X) for dx,y in
                    [(.54,2.55),(.54,3.24),(-.54,3.24),(-.54,2.55)]]
        shell=rounded(rect(0,.3,13,8),.5)
        slab('Branch floor',shell,0,4,black,branch)
        slab('Keyed four-position shell',shell,4,5.7,black,branch,holes=[mouth])
        # Tach position 3 stays empty on the slave branch.
        for pin in (0,1,3):
            box('Branch contact',(.62,.62,5.3),((pin-1.5)*2.54,0,6.65),mat=alloy,parent=branch)
        for socket in ('chain','chain2'):
            empty('SLOT_rs120.'+socket,(0,0,4.05),parent=branch)
    export_glb(out)
    render_preview(preview)
