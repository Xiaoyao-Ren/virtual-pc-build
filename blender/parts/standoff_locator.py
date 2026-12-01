"""Centre H uses the same shoulder and foot as the ordinary threaded standoff."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from standoff import build

build(locator=True)
