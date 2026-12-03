"""Generate the North XL Chalk White TG variant."""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).with_name("case_north.py")), init_globals={"north_xl": True})
