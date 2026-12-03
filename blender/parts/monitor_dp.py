"""Generic 16:9 bench display. The screen's glTF UV origin is its upper left."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from bench_display import build

build(True)
