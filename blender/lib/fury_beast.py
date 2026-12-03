from common import material
from profiles import label, patches, rect, rounded, slab


def add_spreader(face, module_gb):
    metal = material('Black anodized aluminium', (0.036, 0.039, 0.044), 0.72, 0.33)
    pressed = material('Brushed black stamping', (0.09, 0.094, 0.097), 0.75, 0.32)
    ink = material('Silver lettering', (0.72, 0.74, 0.75), 0.5)
    chip = material('DRAM package', (0.022, 0.022, 0.024))
    outline = [(-66.3, 31.5), (-61, 31.5), (-60, 34.9), (-26.2, 34.9), (-26.9, 32.1),
               (-25.3, 32.1), (-24.6, 34.9), (-16.7, 34.9), (-17.4, 31.7),
               (-11.2, 31.7), (-10.4, 34.9), (43.4, 34.9), (44.2, 31.9),
               (45.4, 31.9), (44.7, 34.9), (59.9, 34.9), (61, 31.6), (66.3, 31.6),
               (65, 26), (63.5, 25.1), (62.8, 10.1), (63.6, 5), (-62.9, 5),
               (-63.3, 22), (-65.3, 24.2)]
    for side in (1, -1):
        if side == 1 or module_gb == 32:
            for x in (-57, -45, -33, -21, 21, 33, 45, 57):
                slab('DRAM package', rect(x, 12.8, 10.3, 12.5), min(side*.7, side*1.75), 1.05, chip, face, .2)
        slab('Black heat spreader', rounded(outline, .28), min(side*2.37, side*2.91), .54, metal, face)
        strokes = [[(-26,5.3),(-22.3,5.3),(2.1,24.1),(4.5,30.6)],
                   [(-20.6,5.2),(-17.4,5.2),(3.8,21.9),(4.3,23.9)],
                   [(4,8.3),(56,8.3),(56.6,6.7),(2.2,6.7)],[(14,12.7),(49.8,12.7),(50.6,11),(12.7,11)]]
        for k in range(7):
            x=3.8+5.0*k
            strokes.append([(x,20.7),(x+2.5,20.7),(x+4.3,27.9),(x+1.7,27.9)])
        for shape in strokes:
            slab('Raised diagonal', shape, min(side*2.91, side*3.31), .4, pressed, face)
    for text, size, x, y in [('KINGSTON',2.3,-56,25.6),('FURY',8.8,-56.8,16.0),('BEAST',4.3,8.9,14.2),('DDR5',2.9,48.8,30)]:
        label('Front lettering', text, size, (x,y,2.925), ink, face)
    # Reverse-face data sticker; the density is visible even with one module installed.
    patches('Module sticker', [[(x,y,-2.925) for x,y in reversed(rect(-25,19,55,12))]], ink, face)
    label('Module capacity', str(module_gb)+' GB', 2.1, (47.0,7.3,3.0), ink, face)
