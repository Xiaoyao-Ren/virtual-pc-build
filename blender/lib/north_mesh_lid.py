"""Removable North steel top and leather pull tab, scaled from Fractal's product photos."""
from common import box, empty, material
from profiles import rect, rounded, slab

def mesh_lid(root):
    black = material('Charcoal lid',(.042,.048,.054),.4,.47)
    leather = material('Brown leather',(.26,.115,.051),.04,.71)
    outline = rounded(rect(0,0,357,198),3)
    holes=[rounded(rect(x,y,7,18),2) for x in range(-158,162,14) for y in range(-79,80,22)]
    # Leather overlaps the rear lip. The cutout exposes its upper face and leaves
    # a finger opening even when viewed along the roof.
    holes=[h for h in holes if max(x for x,y in h)<-178 or min(x for x,y in h)>-153 or max(y for x,y in h)<-12 or min(y for x,y in h)>12]
    holes.append(rounded(rect(-165,0,19,19),2))
    slab('HANDLE_top.mesh',outline,-4.5,1,black,root,holes=holes)
    slab('Folded perimeter',outline,-3.5,3.5,black,root,holes=[rounded(rect(0,0,355,196),2)])
    box('HANDLE_top.tab',(18,16,2),(-165,0,-3.45),.9,leather,root)

def standard_roof(top,root,chassis,d,steel):
    # Centres at 165 and 285 mm depth. Offset from the board side allows DIMMs up to 35 mm.
    depth,height=165,131
    empty('SLOT_case.radiator',d.case_point(depth,6.7,height),(90,0,0),root)
    empty('SLOT_case.top',d.case_point(184,4.5,d.WIDTH/2),(90,0,0),root)
    cover=empty('PIVOT_case.stockTop',d.case_point(184,4.5,d.WIDTH/2),(90,0,0),chassis)
    mesh_lid(cover)
    holes=[]
    for x in (depth, depth+120):
        holes.append(rounded(rect(x,height,115,96),9))
        for u in (-52.5,52.5):
            for v in (-52.5,52.5):
                holes.append(rounded(rect(x+u,height+v,7,4.7),1.8))
    frame = rounded(rect(184,d.WIDTH/2,353,195),2)
    slab('Recessed North radiator rails',frame,4.7,d.SKIN,steel,top,holes=holes)
    return [rounded(rect(184,d.WIDTH/2,351,193),2)]
