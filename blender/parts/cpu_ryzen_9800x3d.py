from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).with_name('cpu_am5.py')), init_globals={'processor_sku': 'Ryzen 7 9800X3D'})
