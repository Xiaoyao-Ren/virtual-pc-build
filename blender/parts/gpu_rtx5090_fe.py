"""GeForce RTX 5090 Founders Edition."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import parse_args, reset_scene
from founders_50 import build_card

reset_scene()
build_card(5090, *parse_args())
