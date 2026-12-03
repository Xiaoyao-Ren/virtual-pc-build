"""Corsair RM1000x ATX 3.1 (2024)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from rmx_2024 import build_rmx

build_rmx(1000)
