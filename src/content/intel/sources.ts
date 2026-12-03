import type { Content, SourceDef, SourceRef } from '../../engine/types'

import { withSourceMap } from '../source-map'

const board = 'https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-z790-plus-wifi/'
const manual =
  'https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf'
const bios =
  'https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_INTEL_700_Series_BIOS_EM_WEB_EN.pdf'
const ark =
  'https://www.intel.com/content/www/us/en/products/sku/236783/intel-core-i7-processor-14700k-33m-cache-up-to-5-60-ghz/specifications.html'
const refs: Record<string, SourceDef> = {}
function cite(id: string, title: string, url: string) {
  refs[id] = { id, title, url, accessed: '2026-12-02' }
}
function section(id: string, name: string, page: number) {
  cite(id, '华硕 TUF GAMING Z790-PLUS WIFI 手册 E21279 · ' + name, manual + '#page=' + page)
}
section('z790.cpuOpen', '§2.1.1 释放插座压杆', 35)
section('z790.cpuLock', '§2.1.1 放入处理器、移除压杆护套、锁上载板', 36)
section('z790.socket', '§1.2 CPU 插座触点、保护盖与寄修', 16)
section('z790.board', '§1.2 主板布局', 14)
section('z790.ramSlots', '§1.2 推荐 DDR5 安装位置', 17)
section('z790.ramSeat', '§2.1.3 内存安装', 40)
section('z790.m2', '§2.1.4 拆下 M.2 散热片', 41)
section('z790.m2Fit', '§2.1.4 单面盘橡胶垫、置入固态与 Q-Latch', 42)
section('z790.m2Cover', '§2.1.4 揭膜、回盖与紧固', 46)
section('z790.m2Spec', '§1.2 M.2 接口规格', 23)
section('z790.qled', '§1.2 Q-LED', 34)
section('z790.power', '§1.2 双 8 针 CPU 供电', 22)
section('z790.aafp', '§1.2 前置音频接针 AAFP', 31)
section('z790.panel', '§1.2 系统面板接针', 32)
section('z790.usb', '§1.2 前置 USB Type-C 与 19 针接头', 25)
section('z790.fans', '§1.2 风扇和水泵接口', 21)
section('z790.qrelease', '§2.1.9 PCIe Slot Q-Release', 53)
section('z790.precautions', '§1.1 装机准备', 13)
cite('z790.spec', '华硕 TUF GAMING Z790-PLUS WIFI · DDR5、扩展及显示输出', board + 'techspec/')
cite(
  'z790.support',
  '华硕 TUF GAMING Z790-PLUS WIFI 处理器支持表 · i7-14700K（BIOS 1205 起）',
  board + 'helpdesk_qvl_cpu?model2Name=TUF-GAMING-Z790-PLUS-WIFI',
)
cite('z790.updates', '华硕 Z790-PLUS WIFI 正式 BIOS 更新记录', board + 'helpdesk_bios/')
cite('z790.bios', '华硕 Intel 700 系列 BIOS 手册 · EZ Mode、显示输出与风扇监测', bios)
cite('intel.14700k', 'Intel Core i7-14700K · FCLGA1700、UHD Graphics 770 与功耗规格', ark)

// Translate a citation by subject, dropping page/figure notes that apply only to the B650 manual.
const moved: Record<string, string> = {
  'asus.cpuOpen': 'z790.cpuOpen',
  'asus.cpuLock': 'z790.cpuLock',
  'asus.am5': 'z790.cpuLock',
  'amd.am5': 'z790.cpuLock',
  'amd.handling': 'z790.precautions',
  'community.cpuLever': 'z790.cpuLock',
  'community.hardwareTea.cpu': 'z790.cpuLock',
  'asus.ramSlots': 'z790.ramSlots',
  'asus.ramSeat': 'z790.ramSeat',
  'asus.m2': 'z790.m2Fit',
  'asus.m2Captive': 'z790.m2',
  'asus.m2Spec': 'z790.m2Spec',
  'asus.precautions': 'z790.precautions',
  'asus.qled': 'z790.qled',
  'asus.qledOrder': 'z790.qled',
  'asus.cpuPower': 'z790.power',
  'asus.cpuPowerCN': 'z790.power',
  'asus.atxPwr': 'z790.power',
  'asus.ioShield': 'z790.spec',
  'asus.panel': 'z790.panel',
  'asus.frontUsb': 'z790.usb',
  'asus.boardSpec': 'z790.spec',
  'asus.fanHeaders': 'z790.fans',
  'asus.bios3281': 'z790.bios',
  'asus.biosList': 'z790.support',
  'asus.multiDisplay': 'z790.bios',
  'amd.7700x': 'intel.14700k',
  'asus.ezMode': 'z790.bios',
  'asus.fanLimit': 'z790.bios',
  'asus.fanMonitor': 'z790.bios',
  'asus.waitF1': 'z790.bios',
  'asus.chaFanLimit': 'z790.bios',
  'asrock.am5Training': 'kingston.ddr5Training',
  'community.rogTraining': 'asus.trainingFAQ',
}

export function intelReferences(content: Content) {
  // The B650 manual groups subjects on pages which the Z790 manual splits.
  const removal = new Set(['s.m2Loosen', 's.m2Heatsink', 'm2.heatsink.lift'])
  const closing = new Set(['s.m2Film', 's.m2Return', 's.m2Tighten', 'm2.film.peel', 'm2.heatsink.return',
    'm2.filmOn', 'post.m2FilmOn', 'post.m2ScrewsLoose', 'post.m2HeatsinkOff'])
  const audio = new Set(['mb.aafp', 's.fpHda', 'post.frontAudio'])
  for (const row of [...content.steps, ...content.actions, ...content.gestures, ...content.slots, ...content.mistakes, ...content.postRules]) {
    if (!row.sources?.some(ref => ref.id === 'asus.m2' || (ref.id === 'asus.panel' && audio.has(row.id)))) continue
    row.sources = row.sources.flatMap((ref): SourceRef[] => {
      if (ref.id === 'asus.panel' && audio.has(row.id)) return [{ id: 'z790.aafp' }]
      if (ref.id !== 'asus.m2') return [ref]
      if (removal.has(row.id)) return [{ id: 'z790.m2' }]
      if (closing.has(row.id)) return [{ id: 'z790.m2Cover' }]
      if (row.id.startsWith('m2.screw')) return [{ id: 'z790.m2' }, { id: 'z790.m2Cover' }]
      if (row.id.startsWith('m2.heatsink.blocked')) return [{ id: 'z790.m2Fit' }, { id: 'z790.m2Cover' }]
      return [ref]
    })
    row.sources = row.sources.filter((ref, i, refs) => refs.findIndex(r => r.id === ref.id) === i)
  }
  return withSourceMap(content, moved, Object.values(refs))
}
