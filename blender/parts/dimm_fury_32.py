from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).with_name('dimm_ddr5.py')), init_globals={'fury_module_gb': 32})
