import assert from 'node:assert/strict'
import { checkInitialLayout, initialLayoutKey } from './desk-layout.mjs'
import { readFile, readdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { createServer } from 'vite'

const modules = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error' })
try {
  const load = (path) => modules.ssrLoadModule('/src/' + path + '.ts')
  const [
    { allSelections, cpus, memories, selectedParts, graphicsCards },
    { buildContent },
    { encodeConfig, resolveBuildRoute },
    { stateForStep },
    { applyAction, createInitialState },
    { evaluatePost },
    { evalCond },
    { serializeProgress, deserializeState },
    { validateContent },
    { SCENE_BUDGET },
    { handleNode },
  ] = await Promise.all([
    load('content/catalog'),
    load('content/builds'),
    load('app/config-route'),
    load('engine/presets'),
    load('engine/apply'),
    load('engine/post'),
    load('engine/cond'),
    load('engine/serialize'),
    load('content/validate'),
    load('models/budgets'),
    load('engine/handles'),
  ])
  const [{ targetPoses }, { loadBuild, initialDeskLeads }] = await Promise.all([load('engine/poses'), load('models/build-fixture')])
  const layouts = new Map()
  const assets = new Map()
  for (const file of await readdir('public/models')) {
    if (!file.endsWith('.glb')) continue
    const b = await readFile('public/models/' + file)
    const gltf = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
    const primitives = gltf.meshes?.flatMap((mesh) => mesh.primitives) ?? []
    assets.set(file.slice(0, -4), {
      nodes: new Set(gltf.nodes.map((node) => node.name)),
      bytes: b.length,
      gzip: gzipSync(b, { level: 9 }).length,
      draws: primitives.length,
      triangles: primitives.reduce((n, p) => n + Math.floor(gltf.accessors[p.indices].count / 3), 0),
    })
  }
  const seen = new Set(),
    nodeChecks = new Set()
  const layoutOnly = process.argv.includes('--layout-only')
  const limitCpu = process.argv.slice(2).filter(arg => arg !== '--layout-only')
  assert(
    limitCpu.every((cpu) => Object.hasOwn(cpus, cpu)),
    '请传入目录中的 CPU 标识',
  )
  const max = { draws: 0, triangles: 0, bytes: 0, gzip: 0, progress: 0, steps: 0 }
  const min = { gzip: Infinity, steps: Infinity }
  const counts = {},
    issues = new Map()
  function auditNodes(c) {
    const parts = new Map(c.parts.map((p) => [p.id, p.model]))
    function need(part, node) {
      const model = parts.get(part)
      const key = model + ':' + node
      if (nodeChecks.has(key)) return
      assert(assets.get(model)?.nodes.has(node), '缺少模型节点 ' + key)
      nodeChecks.add(key)
    }
    for (const p of c.parts) {
      need(p.id, 'PART_ROOT')
      for (const node of p.grips ?? []) need(p.id, node)
      if (p.tether) {
        need(p.tether.host, p.tether.node)
        for (const via of p.tether.route ?? []) need(via.part, via.node)
      }
    }
    for (const slot of c.slots) need(slot.host, 'SLOT_' + slot.id)
    for (const a of c.actions) {
      const node = handleNode(a)
      if (node) need(a.host, node)
    }
    for (const pose of c.poses) need(pose.part, pose.node)
    for (const g of c.gestures) {
      need(g.part, g.handle)
      for (const t of g.live) need(t.part ?? g.part, t.node)
    }
  }
  for (const p of allSelections()) {
    if (limitCpu.length && !limitCpu.includes(p.cpu)) continue
    const config = encodeConfig(p)
    try {
      assert(!seen.has(config), '配置编号重复 ' + config)
      seen.add(config)
      const route = resolveBuildRoute('?config=' + config)
      assert.equal(route.view, 'bench')
      assert.deepEqual(selectedParts(route.selection), p)
      const c = buildContent(p)
      const initial = createInitialState(c)
      const layout = initialLayoutKey(c, initial, targetPoses(c, initial))
      if (!layouts.has(layout)) layouts.set(layout, checkInitialLayout(c, initial, loadBuild, initialDeskLeads))
      await layouts.get(layout)
      if (layoutOnly) {
        counts[p.cpu] = (counts[p.cpu] ?? 0) + 1
        continue
      }
      const checked = validateContent(c)
      assert.deepEqual(checked, [], checked.join(' · '))
      auditNodes(c)
      const totals = { draws: 0, triangles: 0, bytes: 0 }
      const unique = new Set()
      for (const { model } of c.parts) {
        const asset = assets.get(model)
        assert(asset, '缺少模型 ' + model)
        for (const key of Object.keys(totals)) totals[key] += asset[key]
        unique.add(model)
      }
      for (const [field, value] of Object.entries(totals)) {
        max[field] = Math.max(max[field], value)
        assert(value <= SCENE_BUDGET[field], field + ' 超过整机预算 ' + value)
      }
      const compressed = [...unique].reduce((n, model) => n + assets.get(model).gzip, 0)
      max.gzip = Math.max(max.gzip, compressed)
      min.gzip = Math.min(min.gzip, compressed)
      min.steps = Math.min(min.steps, c.steps.length)
      max.steps = Math.max(max.steps, c.steps.length)
      const cpu = cpus[p.cpu],
        kit = memories[p.memory]
      const modelOf = (id) => c.parts.find((part) => part.id === id)?.model
      assert.equal(modelOf('cpu'), cpu.model)
      assert.equal(modelOf('ram1'), kit.model)
      assert.equal(modelOf('ram2'), kit.model)
      assert.equal(modelOf('gpu'), graphicsCards[p.gpu].model)
      assert.equal(c.bios.cpu, cpu.name)
      assert.equal(c.bios.memory.moduleGB, kit.moduleGB)
      const hasM2 = p.storage.startsWith('nm790')
      assert.equal(!!modelOf('m2ssd'), hasM2)
      assert.equal(
        c.steps.some((s) => s.id === 's.m2Insert'),
        hasM2,
      )
      assert.equal(!!modelOf('sataDisk'), p.storage !== 'nm790')
      const boot = applyAction(c, stateForStep(c, 's.pressPower'), { type: 'do', action: 'power.button' })
      assert(boot.ok, boot.reason)
      const post = evaluatePost(c, boot.state)
      assert.equal(post.outcome, 'ok', post.fatal?.id)
      assert.equal(post.screen, 'bios')
      assert(
        c.bios.storage.every((d) => evalCond(d.detected, boot.state)),
        '所选硬盘没有全部识别',
      )
      assert.equal(c.bios.storage.length, p.storage.startsWith('nm790-') ? 2 : 1)
      const save = serializeProgress(c, boot.state, config)
      assert.deepEqual(deserializeState(c, save, config), boot.state, '配置进度恢复失败')
      max.progress = Math.max(max.progress, save.length)
      assert(save.length + config.length < 7800, '进度链接过长')
      counts[p.cpu] = (counts[p.cpu] ?? 0) + 1
    } catch (error) {
      const message = error.message.split('\n')[0]
      const issue = issues.get(message) ?? { count: 0, first: config }
      issue.count++
      issues.set(message, issue)
      if (issue.count === 1) console.error(config, message)
    }
  }
  console.log(
    JSON.stringify({
      tested: seen.size,
      passed: counts,
      ...(!layoutOnly && { distinctBindings: nodeChecks.size, min, max }),
      distinctInitialLayouts: layouts.size,
      failures: Object.fromEntries(issues),
    }),
  )
  if (issues.size) process.exitCode = 1
} finally {
  await modules.close()
}
