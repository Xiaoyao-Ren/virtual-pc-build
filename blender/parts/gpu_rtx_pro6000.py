"""RTX PRO 6000 Blackwell Workstation Edition."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from common import parse_args, reset_scene
from founders_50 import build_card

reset_scene()
build_card(6000, *parse_args())
