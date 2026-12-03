# Virtual PC Build

[简体中文](README.md) · **English**

Choose parts and build a PC in the browser. The original AMD air-cooled machine takes 66 steps and the i7 + RTX 5090 flagship preset takes 71. Lift the socket lever, mount the cooler, tighten the screws, connect the cables and power on. POST diagnostics reflect the hardware you actually installed.

The interface is in Chinese only for now.

The online version includes the full parts catalogue. Start with the original build, AMD gaming PC or Intel flagship preset, or choose your own components. The site is hosted outside mainland China. [Choose a build](https://virtual-pc-build.celeste-lussier.workers.dev)

![Opening the CPU socket](docs/images/start.png)
![Cabling inside the case](docs/images/in-case.png)

## Who it is for

- People who enjoy hardware and want to build something.
- People about to build their first PC who want a full rehearsal.
- People stuck on one step. The step list jumps to any step, and links can open at a step.

## What it does

- **Motions follow the real ones.** The CPU lever is pressed, pulled outwards, then raised. Memory is pressed at both ends and the latch closes by itself. Screws turn in stages, in a diagonal order.
- **Mistakes are allowed.** Half-seated memory, a missing power cable, a misplaced standoff, a film left on. Most of them let you carry on and show up at power-on, with a guided repair. Powering up in a state that could clearly damage hardware stops with an explanation.
- **Guidance can be turned off.** With it on there are highlights, rings and arrows. With it off the parts lie on the table and you decide.
- **Progress lives in the link.** The build state can be encoded in a URL. There are no accounts and no back end.
- **Works on phones.** The whole build can be done by touch, though a computer is more comfortable.
- **Loads the selected build.** The picker loads the interface and thumbnails. Once you enter the workbench, only the selected machine’s compressed models are downloaded. Interrupted downloads can be retried with your progress intact.

## Available machines

Start with the original machine, the AMD gaming build or the Intel flagship. The selected processor determines its motherboard. The case, cooler, graphics card, PSU, memory kit and drives can each be changed separately.

| Component | Choices |
| --- | --- |
| AMD AM5 · TUF B650-PLUS WIFI | Ryzen 5 9600X, Ryzen 7 7700X or Ryzen 7 9800X3D |
| Intel LGA1700 · TUF Z790-PLUS WIFI DDR5 | Core i5-14400F or i7-14700K. Connect the monitor to a discrete GPU when using the 14400F. |
| Graphics | ASUS Dual RTX 5060 Ti, RTX 5070 FE, RTX 5090 FE, NVIDIA RTX PRO 6000 Blackwell Workstation Edition, SAPPHIRE PULSE RX 9060 XT or RX 9070 XT |
| Chassis and cooling | Black North or white North XL, BA120 SE tower or top-mounted NAUTILUS 240 / 360 RS. The 360 mm radiator uses the XL roof. |
| PSU and memory | 2024 RM850x or RM1000x. Standard 2 × 16 GB or Kingston FURY Beast 2 × 16 / 2 × 32 GB. |
| Storage | Lexar NM790 1 TB, Samsung 870 EVO 1 TB, 2.5-inch BarraCuda ST1000LM048 or 3.5-inch ST2000DM008. Select one M.2, one SATA drive, or one of each. |

SATA installation includes standing up the case, opening the steel panel, mounting the drive and connecting both ends of its power and data paths. The firmware lists each drive it can detect. All trial disks are blank. The RX 9070 XT uses two 8-pin cables and a support bracket. The RTX 5090 FE preset uses the North XL, RM1000x and its native 16-pin lead. The RTX PRO 6000 Workstation Edition pairs with the RM1000x, and the monitor can use any of its DisplayPort outputs.

In free assembly, the inspection selector moves the camera to a mounting position while keeping your build intact. Open the configuration menu to copy your progress link or change parts. Earlier links still open their corresponding machines.

## How the content is checked

One wrong sentence in a build guide can damage someone's hardware, so accuracy comes first.

- Every step, warning and power-on symptom cites its source. Official manuals come first, then reputable community guides.
- Anything without enough support is marked as a hint. Lamp states, temperatures and fan behaviour without a source are not made up.
- Limits of the simulation are worded as limits of this exercise, not as rules of real hardware.
- The text is written by AI and then reviewed by independent AI sessions that open the original manuals. The 1 December review checked 361 claims and listed 101 issues ([resolution table](docs/superpowers/plans/2026-12-01-plan8-逐条落实.md)). On 3 December, three more reviews covered the new Intel platform, top-mounted AIO coolers, new graphics cards and SATA storage. They listed 94 issues; all but one (removing the case front panel, deferred) are resolved ([rulings](docs/superpowers/plans/2026-12-03-plan11-计划10内容审查落实.md); results [A](docs/superpowers/plans/2026-12-03-plan11-逐条落实-A.md), [B](docs/superpowers/plans/2026-12-03-plan11-逐条落实-B.md), [C](docs/superpowers/plans/2026-12-03-plan11-逐条落实-C.md)). The [reviews](docs/content) are in Chinese.
- **No human expert has reviewed it.** Dimensions marked as estimates are model values, not measurements.

> **When working on real hardware, follow your own manuals.**

## Running it locally

Requires Node 24.

```sh
git clone https://github.com/Xiaoyao-Ren/virtual-pc-build.git
cd virtual-pc-build
npm ci
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Type-check and build to `dist/`, with models compressed to hashed `.glb.gz` files |
| `npm test` | Unit and scene tests |
| `npm run test:catalog` | Check every build for model bindings, budgets, assembly, POST, drive detection and progress restoration |
| `npm run test:models` | Model tests, including Blender overlap checks. Requires Blender 4.5 |
| `npm run lint` | oxlint |
| `npm run walkthrough` | Exercises three pointer seeds each on desktop and phone in local Chrome. Defaults to the original 66 steps and accepts a configuration for Intel's 71 steps. [Walkthrough options](scripts/walkthrough/README.md) |
| `node scripts/build-models.mjs` | Regenerates every model and preview with Blender |
| `python3 scripts/trial/pack.py` | Packs an offline trial (build first) |

For deployment see [docs/上线.md](docs/上线.md) (in Chinese).

## How it works

Vite, React, TypeScript, React Three Fiber (three.js) and zustand. All 3D models are generated by Blender Python scripts. Nothing is modelled by hand, and no image-to-3D tools are used.

```text
blender/         Blender scripts, one per part, shared dimensions in lib/
public/models/   GLB files exported by the scripts
src/engine/      Build engine: state, actions, conditions, guidance, power-on rules, links. No specific hardware
src/content/     Content data: parts, slots, actions, steps, mistakes, power-on rules, sources
src/interaction/ Pure logic for dragging, pressing and turning
src/scene/       3D scene, camera, snapping, cables, cue rings
src/ui/          Guide panel, parts tray, power-on panel
scripts/         Model build, real-pointer walkthrough, trial package
docs/            Designs, research, reviews, plans and leftovers for each stage (in Chinese)
```

Design principles:

- **Rules are data.** Where a part goes, what it depends on, what it conflicts with and what goes wrong are all in `src/content/`. Guidance, free play and power-on share the same rules.
- **No forced order.** Guidance only suggests the next step. What is physically possible is allowed.
- **Models are testable.** Tests read the GLB files directly: hole alignment, plug seating, keying direction and collisions during assembly.
- **A calm camera.** The view does not turn while you pick up or put down a part within a step, and it takes the shortest way between steps.

## Roadmap

The staged plan records the component catalogue, hardware references and local acceptance checks. [Implementation plan (Chinese)](docs/superpowers/plans/2026-12-02-plan10-可选配置与装机扩展.md)

The project also aims to support an English interface and improve access from mainland China.

## Known limits

- Each machine supports up to one M.2 drive and one SATA drive. Liquid coolers are top-mounted AIOs. The interface is in Chinese.
- Cables follow preset paths. You cannot route them yourself.
- Force, temperature curves and real physics are not simulated.
- The BIOS and error screens are redrawn for teaching. They are not firmware captures.
- Leftovers for each stage are in the `*-deferred.md` files in [docs/superpowers/plans](docs/superpowers/plans) (in Chinese).
- Video subtitles and frames used in research belong to their author and are not in this repository. The documents keep the citations and timestamps.

## Contributing

- **Wrong content** reports are the most welcome. Open an issue with a manual page, a link or a photo.
- **Awkward interaction:** tell us the device, browser and step, ideally with a screenshot or the link you were on.
- **Code and models:** please open an issue first. Content changes need sources. Change models through the Blender scripts rather than editing GLB files, following [docs/models-convention.md](docs/models-convention.md). Run `npm test`, `npm run test:models` and `npm run lint` before submitting.

## Acknowledgements

Techniques were informed by community guides such as the [硬件茶谈 animated build guide on Bilibili](https://www.bilibili.com/video/BV1BG4y137mG/). There is no affiliation. Each step links to the manuals for the selected components. See the [original sources](src/content/sources.ts) and the [expanded hardware research](docs/research/2026-12-02-首轮可选装机配件调研.md).

## Licence

By directory:

- **Code:** [MIT](LICENSE). `src/` (except `src/content/`), `scripts/` and the configuration files in the root.
- **Models and build content:** [CC BY-NC 4.0](LICENSE-CONTENT). Attribution required, **no commercial use**. `blender/` (modelling scripts), `public/models/`, `previews/`, `src/content/`, `docs/`, and models generated by the modelling scripts.

Product names, designs and trademarks belong to their owners and are not covered. This project is not affiliated with, authorised by or endorsed by any of these brands.
