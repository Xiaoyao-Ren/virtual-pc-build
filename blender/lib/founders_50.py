"""NVIDIA Founders Edition through-flow cooler, NV R2 installation drawings."""
from math import cos, pi, sin

import case_dimensions as d
from common import box, cylinder, empty, material
from graphics_card import circuit_board, export_card, fan_rotor, mounting_frames, plate_x, rear_bracket, seat_x
from native_12v import receptacle
from profiles import circle, label, mesh_object, rect, rounded, slab


def build_card(number, out, preview):
    compact = number == 5070
    pro = number == 6000
    # Shared FE construction. Scale the fin windows in the face plane, keeping
    # the PCIe edge, bracket, receptacle, mouldings and fan depth at actual size.
    def X(x): return 15 + (x-15) * (227/289 if compact else (289.8/289 if pro else 1))
    def H(h): return 9 + (h-13)*104/124 if compact else h
    def profile(points): return [(X(x), H(h)) for x, h in points]
    seat, card, face = mounting_frames()
    black = material('Carbon black', (.026,.028,.030), .26,.39)
    fins = material('Dark anodised fins', (.098,.102,.107), .79,.37)
    silver = material('Bead-blasted alloy', (.085,.083,.08) if pro else (.44,.435,.415), .83,.31)
    steel = material('Nickel plated bracket', (.49,.51,.54), .79,.28)
    fan = material('Impeller graphite', (.053,.057,.060), .19,.40)
    pcb = material('Graphite FR4', (.032,.036,.039), .1,.50)
    gold = material('Edge contact gold', (.80,.55,.16), .82,.31)
    ink = material('Warm white ink', (.75,.61,.40) if pro else (.76,.77,.74), .32,.37)
    keep = {'PCIe gold fingers', 'Native 16-pin receptacle', 'FE infinity frame', 'Reverse infinity frame'}

    # The 5090 has two through-flow fin packs. The 5070 exhausts the bracket-side pack at the I/O plate.
    circuit_board(face, pcb, gold, profile([(193,10),(201,24),(213,51),(197,85),(196,116),
                                    (153,124),(111,76),(111,55),(93,39),(plate_x+8,39),(plate_x+1,31)]))
    centers = [-d.PCI_PCB_OFFSET, -d.PCI_PCB_OFFSET-d.PCI_PITCH]
    vents = [rounded(rect(centers[1]+u,h,3.2,10),1.25,steps=2)
             for u in (-4,2) for h in range(18,106,14)]
    ports = [(f'dp{i+1}', h) for i,h in enumerate((19,43,67,91))] if pro else [('hdmi',19),('dp',43),('dp',67),('dp',91)]
    face_screws = [(row,h) for row in (centers[0]+5, centers[1]-5) for h in (12,111)]
    if pro:
        vents = [circle(row,h,1.7,16) for row,h in face_screws]
    rear_bracket(card,seat,keep,steel,fins,black,pcb,ports,vents)
    if pro:
        # The left-hand drawing on QSG p. 13 shows a solid plate and four corner fasteners.
        for row, height in face_screws:
            cylinder('I-O face screw',1.6,.3,(plate_x+.35,row,height),(0,90,0),steel,card,16)
            cylinder('Recessed drive',.65,.08,(plate_x+.18,row,height),(0,90,0),black,card,6)

    outer = profile(rounded(rect(159.5,75,289,124), 13, steps=6))
    left = rounded([(20,19),(105,19),(155,71),(155,79),(105,131),(20,131)],9,steps=6)
    right = [(316-x,y) for x,y in reversed(left)]
    top = rounded([(111,131),(158,83),(205,131)],4,steps=4)
    bottom = [(x,150-y) for x,y in reversed(top)]
    for name, depth in [('FE infinity frame',34.7),('Reverse infinity frame',-3.3)]:
        slab(name,outer,depth,2,silver,face,.24,holes=[profile(window) for window in (left,right,top,bottom)])
        for cutout in (top,bottom):
            slab('Triangular saddle insert',profile(cutout),depth+.25,1.40,black,face)
    if compact:
        slab('5070 bracket-side backplate', profile(left), -3.3, 1.9, black, face)
        # Longitudinal fins lead to the perforated I/O plate. The side rail
        # ends either side of this exhaust opening.
        for h in range(24, 129, 4):
            end = min(148, 108 + 54 - abs(h - 75))
            slab('Bracket exhaust fin', rect((plate_x + 7 + X(end))/2, H(h),
                 X(end) - plate_x - 7, .55), -1.25, 28.4, fins, face)
    # Edge walls support both frames. Top centre is a separately notched cover for the power header.
    slab('Wraparound side rails',outer,-1.3,36,silver,face,
         holes=[profile(rounded(rect(159.5,75,283,118),11,steps=5)),profile(rect(170,138,106,11))] + ([profile(rect(16,75,12,100))] if compact else [profile(rect(17,59,15,99))] if pro else []))
    cover = rounded(rect(X(169),-16.7,X(224)-X(114),37),2,steps=4)
    top_holes = [rounded(rect(X(150) if compact else 154,-16.7+dy,X(182)-X(118),1.8),.8,steps=3) for dy in (-8,-4,0,4,8)]
    if pro:
        top_holes = [rounded(rect(X(151),-22,61,3),1,steps=3)]
        slab('Sync access cover',rounded(rect(X(151),-12,60,8),1.5),H(135.05),.25,black,card)
    top_holes.append(rounded(rect(X(203),-16.0,22 if pro else 31,28 if pro else 18),1.1))
    slab('Vented top power saddle',cover,H(134),1.05,black,card,holes=top_holes)
    label('Side wordmark','NVIDIA' if pro else 'GEFORCE RTX',6.7,(X(234),-18.4,H(137)+.03),ink,card)
    label('Model etching','RTX PRO 6000' if pro else 'RTX '+str(number),4.4,(X(144),H(32),-3.37),ink if pro else silver,face,rotation=(180,0,0))
    # Fin blocks run through to the back face. Trim each fin to the trapezoidal windows.
    for x in range(19,300,3 if compact else 2):
        if 154 < x < 162 or compact and x <= 154:
            continue
        inner = max(0, min(x-105,211-x))
        for sign in (-1,1):
            # A central shorter pack leaves a recessed pocket beneath the power connector.
            h = (54-inner) if inner else 54
            edge = 75 + sign*h
            if sign > 0 and (abs(X(x)-X(201)) < 18 if compact else 184 <= x <= 217):
                edge = min(edge,115 if compact else 119)
            if x < 23:
                edge += -4*sign
            slab('Flow-through fin',rect(X(x),(H(edge)+H(75))/2,.58,abs(H(edge)-H(75))), -1.25,28.4, fins,face)
    for number_in_card, ref in enumerate((77,239), start=1):
        x, h = X(ref), H(75)
        radius = 43.2 if compact else 54.1
        pivot = fan_rotor(face, number_in_card, (x,h,31.4))
        cylinder('Axial motor',14.7,6.2,(0,0,0),mat=fan,parent=pivot,sides=40)
        cylinder('Concentric rotor cap',11.8,.5,(0,0,3.25),mat=black,parent=pivot,sides=36)
        blade_count = 7 if compact else 9
        for i in range(blade_count):
            vertices=[]
            for j in range(8):
                t=j/7
                r=12.4+(radius-12.4)*t
                for frac in (0,.5,1):
                    a=2*pi*i/blade_count + .53*t*t+frac*(.50+.24*sin(pi*t))
                    vertices.append((r*cos(a),r*sin(a),2.3-5.3*frac+1.5*sin(pi*frac)))
            quads=[(j*3+k,(j+1)*3+k,(j+1)*3+k+1,j*3+k+1) for j in range(7) for k in range(2)]
            blade=mesh_object('Swept axial fan blade',vertices,quads,fan,pivot)
            for polygon in blade.data.polygons:
                polygon.use_smooth=True
            skin=blade.modifiers.new('Blade gauge','SOLIDIFY')
            skin.thickness=.00065
        slab('Fan circumference',circle(0,0,radius+.6,64),-2.4,5,fan,pivot,holes=[circle(0,0,radius-.2,64)])
    # R2 shows the socket on the outward top edge between the vents and the GEFORCE RTX marking.
    # The inclination and inset are estimated from the gallery image. +Z is the withdrawal direction.
    socket = empty('SLOT_gpu.12v2x6',(X(201)-seat_x,-16.0,H(133)),(0,30 if compact else 33,0),seat)
    if pro:
        # Long terminal row spans the thickness of the saddle (QSG p. 10).
        from math import radians
        socket.rotation_euler.rotate_axis('Z', radians(-90))
    receptacle(socket,black,steel,black)
    box('Native latch ledge',(5.8,.76,1.0),(0,5.42,-3.28),mat=black,parent=socket)
    export_card(out,preview,seat,keep,X(155),H(131.6),1.9,-34.5)
