"""Build the nautilus_am5_bracket assembly."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))
from nautilus import make

make('amd_bracket')
