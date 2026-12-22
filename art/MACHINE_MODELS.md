# Current machine models

The approved look of every machine is the concept page. `concept_page/` is a copy of its files as they were live on 2026-12-22 (version `1797968708-198a`).

| Machine | Source models | On the page |
| --- | --- | --- |
| Terra Miner (Quantum Extractor on the page) | `terra_miner/` | Mk I, III, IV and V use these files unchanged. Mk II is the stand-in in `concept_page/mk2-standin.js`. |
| Dyson Array | `dyson_array/mk1` to `mk5` | Uses these files, with the changes below. |
| Gravitron Core | `gravitron_core/mk1` to `mk5` (files are named `quantum_core`, the earlier working name) | Uses the converted copy in `concept_page/cores-data.js`, with the changes below. |

## What the page adds

These exist only in the page's code. They are not in the source models.

- **Dyson Array** (`solar.js`): tier colors, the shared energy output hatch, stabilization lasers, Mk IV's stored sun, Mk V's black hole, the deploy order, block layouts and build sequence. Mk IV is the 25 block source model scaled to 19 blocks.
- **Gravitron Core** (`cores.js`, `cores-blocks.js`, `star.js`): tier colors, tier footprints, round energy balls, the larger star and black hole, stabilizers, movable lasers and IO ports, block layouts and build sequence.
- **Terra Miner** (`main.js`, `fittings.js`, `builds.js`): lasers and core effects, power intake and item output, block layouts and build sequence.

## Tier folders

- `*.bbmodel`: the editable Blockbench project, with its texture embedded
- `*.glb`: the animated model, one unit per block
- `*.geo.json`, `*.animation.json`, `*.png`: exported geometry, clips, color atlas and emissive atlas
- `source/`: the Node 24 scripts that generate the tier
- `generated/`: the design, motion and atlas data those scripts write

Dyson Array Mk I, II and IV keep the file name `solar_array`, the machine's earlier name. Mk IV's files say T5 because it was drawn as the 25 block tier.

To open the page, serve the folder and load it in a browser. Three.js comes from a CDN.

```
python3 -m http.server 8000 --directory art/concept_page
```

The game does not read these files.
