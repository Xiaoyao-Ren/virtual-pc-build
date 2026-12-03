import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from native_12v import build
# The model carries the first 36 mm straight out of the card before the curved harness.
build('pcieGpu', 'CABLE_plug.out', 36)
