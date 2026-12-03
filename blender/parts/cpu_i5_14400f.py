from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).with_name('cpu_i7_14700k.py')), init_globals={'processor_sku': 'i5-14400F'})
