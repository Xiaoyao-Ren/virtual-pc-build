import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from native_12v import build
build('pciePsu', 'CABLE_pciePsu.out', 42)
