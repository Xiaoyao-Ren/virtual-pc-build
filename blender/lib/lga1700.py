"""Core i7-14700K, local board axes. Intel gives the package outline as 37.5 × 45 mm.
Small fitted features and the Z stack are visual estimates. Positive Y points to board top.
"""

from profiles import rounded

WIDTH, LENGTH, IHS_TOP = 37.5, 45.0, 4.25
# Opposing pairs of edge keys on the two short sides. Locations are deliberately
# asymmetric front to back so an incorrectly rotated package cannot mate.
KEYS = [(-10.9, LENGTH / 2), (11.6, LENGTH / 2), (-12.9, -LENGTH / 2), (8.4, -LENGTH / 2)]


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
