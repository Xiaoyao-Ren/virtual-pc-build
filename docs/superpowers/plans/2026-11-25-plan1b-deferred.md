# 计划1b 遗留问题（留给计划2/3）

来源：计划1b 各任务审查与最终整体审查（2026-11-25）。最终审查判定以下各项可延后。

- Task 1: minor (deferred): targetPoses/lerpTransform return content objects by reference
- ~~Task 2: minor (deferred): cpu.leverLoose fires during deliberate reopen before cover stored~~ — 计划1c 已修（压杆新增 sprung 位置，只有压到底松手弹起才报错）
- Task 3: minor (deferred): seating latch end over a hand-closed latch is allowed (realism unclear; hint says reopen)
- Task 4: minor (deferred): ~~overlap negative controls only for lever/catch~~（计划1c 已补 lever/plate、plate/frame、latch/dimm 反向样本）; lever vs cam/frame not checked; DIMM hit test proves subtree only; import order
- Task 5: minor (deferred): stale matrixWorld on chained re-pick (updateWorldMatrix); per-frame allocs in GestureArrow, offsetWidth per move; ~~unit tests for cancel/blur paths~~（计划1c 已补）+ stepGuidance; ~~per-frame allocs in GestureArrow~~（计划1c 已改为复用）; unused session.release(); unrequested CPU landing drop + camera reframing (accepted, justified by feel tuning)
- - Note: THREE.Clock deprecation console warning from R3F persists (plan 1 deferred item)
- Task 6: minor (deferred): validate.ts duplicates content.test eligibility replay (keep, harmless); SoundToggle aria-pressed + flipping label redundant; ~~mid-drag rejection path untested~~（计划1c 已补）
- - ~~Ruling R16~~（计划1c 撤销：ram.halfSeated 已删除）: ram.halfSeated after open.eject — accept (flags identical to "only fixed end pressed", which must warn; hint text is conditional "继续安装时…"). Record only — cost: slightly odd hint during removal.
- - Ruling R18（计划1c 已处理）: 无盖载板静止角由 Blender 按原始几何算出为 0°（载板与 CPU 顶盖边缘间隙约 0.015 mm，合平前不接触）。保护盖弹出（coverRaised）即按无盖角。模型局限：载板是刚体、没有预弯，若要表现真实的轻微翘起，需要有来源的载板弯度或厚度数据。

## 执行中的裁定（需求方离开期间由控制者决定）

- Ruling R1: design approved by controller under user's delegation — user unavailable, explicit authority given — cost if wrong: rework of design points user dislikes.
- Ruling R2: builder-check answers: gesture/pose system generic (Plan 2 reuse); old ids replaced, no link migration; positions = one-hot boolean flag groups; drag session in presentation layer with pure tested logic; screen-space projection, 45° tolerance, MIN_AXIS_PX 24 + "转一下视角再拖"; OrbitControls disabled while pressing a gesture handle; DIMM 180° already blocked so ends fixed, region by DIMM local X thirds; manual latch close over unseated latch end = mistake; overlap auto-check via Blender BVH; resting angle computed in Blender → glTF extras + consistency test; sound toggle in top bar w/ localStorage; demos are discrete action presets (gesture logic unit-tested separately) — cost if wrong: localized rework.
- Ruling R3: conditional outcomes split into same-handle stages with exclusive `when` (ActionDef.set is fixed).
- Ruling R4: branch plan1b off feat/plan1-slice (not main) since plan1 unmerged; keep everything local.
- Ruling R5: add optional `label?: string` to GestureStage in T1 (short step hint, e.g. "先往下压"); T2/T3 fill it — avoids T6 touching types — none.
- T2 dispatched: BASE c659f3f, delegate ...c6ef9b63 (gpt-6.2-astra xhigh). Ruling R6: content task names model nodes; T4 builds them (list in T2/T3 reports).
- Ruling R7: nodes not yet in GLB → temporary src/models/pending-model-nodes.ts allow-list (content-models test skips only those); Task 4 must empty+delete it — never leave npm test red — cost if wrong: a node typo hides until T4 (T4 test catches).
- Ruling R8: multiple eligible stages on one handle (e.g. lever released: raise vs pushDown) → Task 5 picks by best drag-axis alignment; live.from initialised from current targetPoses at pointer-down (incl. ranged tracks); Task 2 guarantees distinct axes. Carry to T5 brief.
- Ruling R9: T3 found existing latch at DIMM local +X (plan said a=−X). Do NOT rotate SLOTs (would break notch↔latch relation). Instead redefine a-end = DIMM local +X; T4 updates convention doc, tiltA/tiltB pivot placement + rotation signs in poses.ts, and T5 regionAt maps +X side → end-a. Cost if wrong: sign fixes in poses.
- Ruling R10: T3 minors folded into T4 (same files touched for R9 flip): halfSeated must not fire while any latch of the slot is open (removal path); step text add "只按中间按不下去"; pressMiddle only when not fully seated; restore B2 final both-sticks level check.
- Ruling R11: fold user-facing T5 minors into T6: (1) failed commit must still run hold releaseActions (end(true)) + validator rule "stage when implies action requires"; (2) after a chained commit suppress wrongDirection hint until positive progress on the new axis; (5) key highlight effect on joined handle names.
- Ruling R12（计划1c 撤销，改为整根按压，见 `docs/2026-11-25-内存整根按压与小修-design.md`）: "分别按" vs video two-hand simultaneous press — keep sequential presses (single pointer) but text says real hands press both ends together; here press one end then the other — cost: none.
- Ruling R13: plate resting tilt (−2.86°, geometric) not exaggerated; step text points out "载板前端微微翘起" instead — accuracy over visibility.
- Ruling R14: interactive CPU wiggle check deferred; stays as text.
- Ruling R15: implement review fixes: lever spring-back after push-down returns plate to resting (+ new detection for leverLoose), manual latch over raised DIMM = partial jammed latch pose and latch-end press requires latch open, "用力下压" wording + small resistance on lever.press, fixed-end press feedback, post.noCpu text, DIMM removal guidance.
- Ruling R16（计划1c 撤销）: ram.halfSeated after open.eject — accept (flags identical to "only fixed end pressed", which must warn; hint text is conditional "继续安装时…"). Record only — cost: slightly odd hint during removal.
- Ruling R17: fix wave = Important 1 (lift latch end after eject hands off to drag; test), Minor 3 (deserialize rejects oneHot violations and hold-only states lever.pressed/lever.down), Minor 5 (stale review text), Minor 6 (updateWorldMatrix in screenAxis).
- Ruling R18: repair-path plate flat after release with cover stored (Minor 4) — can wait; needs a cover-less resting angle, Plan 2.

## 计划1c 遗留问题

来源：计划1c 各任务审查与最终审查（2026-11-25）。

- 双卡扣槽 `.secondLatch` 轨道未与 targetPoses 对照测试；双卡扣重新压回时可能被过度拦截（本板不出货双卡扣槽，暂不影响）。
- PartModel 每个箭头向 useHighlights 重复传同一 handle。
- gesture-input 查找按压动作时假定槽位 id 以内存名结尾。
- 取出内存的“提起”提示在部分状态下走不到（无害）。
- 无盖载板姿态等于平放，pressFromRest 无盖分支区分度弱。
- ErrorBoundary 捕获不到 useFrame 和事件监听里的错误（React 限制），也没有 componentDidCatch 日志。
- 性能：需求方反映浏览器里偶有卡顿，未复现持续掉帧。计划2 从一开始就设性能预算（静态网格按材质合并、重复件实例化、单件三角面和绘制调用预算、按需渲染、预编译着色器、自适应像素比、调试性能面板）。

## 计划1c 裁定

- 整根按压：内存任意位置往下拖都整根平压到底，所有卡扣一起合上；箭头只画在两头作引导。撤销 R12、R16。
- 无盖载板静止角取几何结果 0°，不编造预紧角度（见上 R18）。需求方 2026-11-25 确认：“就按平的处理就行”。
- 保护盖弹出即视为不再垫在载板下（coverRaised），不必等收走。
- “别弯”保留，是口语“别（扭）弯”，不是错字。
