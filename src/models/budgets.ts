export interface ModelStats {
  triangles: number
  draws: number
  bytes: number
}

export const MODEL_BUDGETS: Record<string, ModelStats> = {
  bench: { triangles: 0, draws: 0, bytes: 2_535 },
  ac_outlet: { triangles: 1_015, draws: 4, bytes: 57_815 },
  ac_plug_c13: { triangles: 595, draws: 4, bytes: 34_450 },
  hdmi_plug: { triangles: 530, draws: 5, bytes: 32_040 },
  monitor: { triangles: 1_373, draws: 4, bytes: 100_945 },
  case_north: { triangles: 54_115, draws: 39, bytes: 2_331_050 },
  psu_rm850x: { triangles: 32_852, draws: 28, bytes: 1_544_785 },
  psu_bracket: { triangles: 2_890, draws: 4, bytes: 169_830 },
  psu_screws: { triangles: 2_320, draws: 5, bytes: 139_150 },
  fan_aspect12: { triangles: 16_854, draws: 8, bytes: 967_050 },
  rear_fan_screws: { triangles: 5_600, draws: 5, bytes: 350_130 },
  case_glass_panel: { triangles: 2_570, draws: 8, bytes: 163_810 },
  standoff: { triangles: 1_655, draws: 2, bytes: 110_720 },
  standoff_locator: { triangles: 1_030, draws: 2, bytes: 69_215 },
  mb_screws: { triangles: 7_740, draws: 10, bytes: 437_720 },
  motherboard_am5_atx: { triangles: 65_184, draws: 72, bytes: 3_327_260 },
  gpu_dual5060ti: { triangles: 14_278, draws: 27, bytes: 692_305 },
  pci_cover: { triangles: 825, draws: 2, bytes: 34_510 },
  cpu_am5: { triangles: 10_764, draws: 12, bytes: 537_150 },
  ssd_m2_2280: { triangles: 1_529, draws: 10, bytes: 82_075 },
  m2_rubber_pad: { triangles: 195, draws: 2, bytes: 11_005 },
  dimm_ddr5: { triangles: 5_264, draws: 9, bytes: 258_030 },
  cooler_ba120se: { triangles: 45_615, draws: 14, bytes: 2_338_645 },
  fan_tlc12c: { triangles: 21_340, draws: 9, bytes: 1_000_600 },
  cooler_bracket: { triangles: 3_140, draws: 4, bytes: 190_105 },
  cooler_spacers: { triangles: 1_920, draws: 2, bytes: 93_610 },
  paste_tube: { triangles: 1_687, draws: 5, bytes: 113_540 },
  fp_2pin: { triangles: 912, draws: 7, bytes: 49_340 },
  fp_hda: { triangles: 1_542, draws: 5, bytes: 77_860 },
  fp_usb3: { triangles: 2_579, draws: 5, bytes: 126_810 },
  fp_usbc: { triangles: 793, draws: 7, bytes: 50_100 },
  fan_plug_4pin: { triangles: 1_085, draws: 3, bytes: 72_480 },
  eps_psu_8pin: { triangles: 3_075, draws: 4, bytes: 201_405 },
  pcie_psu_8pin: { triangles: 3_075, draws: 4, bytes: 201_410 },
  pcie_gpu_6p2: { triangles: 3_680, draws: 7, bytes: 231_455 },
  atx24_psu_18: { triangles: 5_365, draws: 4, bytes: 339_240 },
  atx24_psu_10: { triangles: 3_485, draws: 4, bytes: 225_585 },
  atx24_mb: { triangles: 6_675, draws: 4, bytes: 419_490 },
  eps_cpu_4p4: { triangles: 4_650, draws: 4, bytes: 309_065 },
}

export const SCENE_BUDGET = { draws: 500, triangles: 2_000_000, bytes: 15 * 1024 * 1024 }
