"""Core i7-14700K, local board axes. Intel gives the package outline as 37.5 × 45 mm.
Small fitted features and the Z stack are visual estimates. Positive Y points to board top.
"""

from profiles import rounded

WIDTH, LENGTH, IHS_TOP = 37.5, 45.0, 4.25
# Intel 740518 fig. 2-1, top view with pin one at lower left. The two
# columns are offset to the right; their centres are drawing estimates.
KEYS = [(x, y) for y in (LENGTH / 2, -LENGTH / 2) for x in (-6.0, 11.0)]


def package_outline():
    x, y = WIDTH / 2, LENGTH / 2
    points = [(-x, y)]
    for u, v in KEYS[:2]:
        points.extend([(u - 1.15, v), (u - 0.85, v - 1.35), (u + 0.85, v - 1.35), (u + 1.15, v)])
    points.extend([(x, y), (x, -y)])
    for u, v in reversed(KEYS[2:]):
        points.extend([(u + 1.15, v), (u + 0.85, v + 1.35), (u - 0.85, v + 1.35), (u - 1.15, v)])
    points.append((-x, -y))
    return rounded(points, 0.35)
