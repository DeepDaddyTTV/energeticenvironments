# Current machine models

Source models for machines that are not in the game yet. Terra Miner models are described in `terra_miner/README.md`.

| Folder | Machine | Tiers |
| --- | --- | --- |
| `solar_array` | Solar Array, revision 4 | Mk I to V |
| `gravitron_core` | Gravitron Core (files are named `quantum_core`, the earlier working name) | Mk I to V |
| `dyson_array` | Dyson Array: Mk III V-notch, Mk IV petals, Mk V singularity dish | Mk III to V |

Each tier folder holds:

- `*.bbmodel`: the editable Blockbench project, with its texture embedded
- `*.glb`: the animated model, one unit per block
- `*.geo.json`, `*.animation.json`, `*.png`: exported geometry, clips, color atlas and emissive atlas
- `source/`: the Node 24 scripts that generate the tier
- `generated/`: the generated design, motion and atlas data

The game does not read these files. Previews, videos and demo packs are left out.
