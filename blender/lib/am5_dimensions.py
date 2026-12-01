"""Mating dimensions in millimetres, shared by the parts and their sockets."""
CPU_KEY_X = -2.9  # Estimated from the package, offset towards pin one.
DIMM_WIDTH = 133.35
DIMM_HEIGHT = 31.25
DIMM_KEY_X = 68.10 - DIMM_WIDTH / 2  # Kingston front view, measured from the left.
DIMM_KEY_WIDTH = 1.50
DIMM_KEY_DEPTH = 3.85

PWM_TONGUE_X = 1.27  # Half a pitch toward GND with the tongue on the upper edge.
PWM_RUNNERS_X = (-2.1, 4.6)
