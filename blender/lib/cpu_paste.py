from common import empty, material
from profiles import rounded, slab


def add_paste(root, top):
    paste = material('Grey thermal compound', (.39, .40, .405), roughness=.90)
    for i, name in enumerate(['stroke1', 'stroke2', 'used']):
        pivot = empty('PIVOT_cpu.paste.' + name, parent=root)
        pivot['defaultVisible'] = False
        if name == 'used':
            outline = [(-13, -10), (-9, -13), (-3, -12), (2, -13), (11, -11), (13, -5), (12, 0),
                       (13, 8), (9, 12), (4, 11), (-2, 13), (-11, 12), (-13, 6), (-12, -1)]
        else:
            sign = 1 if i == 0 else -1
            outline = [(x, sign * y) for x, y in [(-8.6, -8.1), (-8, -8.7), (-6.8, -8.1),
                       (7.8, 6.7), (8.7, 8.1), (8, 8.6), (6.8, 8.2), (-8, -6.8)]]
        slab('Paste ' + name, rounded(outline, .65), top + .015 + i * .02, .16 if i < 2 else .045, paste, pivot, .03)


def hide_paste_in_preview(root):
    for obj in root.children_recursive:
        if obj.parent and obj.parent.name.startswith('PIVOT_cpu.paste.'):
            obj.hide_render = True
