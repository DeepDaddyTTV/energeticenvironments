# Terra Miner models

Source models for the assembled Terra Miner, one unit per block, with one looping clip named `cycle` at 20 ticks per second.

| File | Tier | Footprint |
| --- | --- | --- |
| `terra_miner_mk1.glb` | Mk I | 5 blocks |
| `terra_miner_mk3.glb` | Mk III | 15 blocks |
| `terra_miner_mk4.glb` | Mk IV | 19 blocks |
| `terra_miner_mk5.glb` | Mk V | 25 blocks |

Mk II has no source model of its own yet. Its game files are a stand-in: the earlier cuboid Mk I rig at 7 blocks.

The game does not read these files. After changing one, convert it and commit the results:

```
python3 tools/glb_to_machine_model.py art/terra_miner/terra_miner_mk1.glb src/main/resources/assets/energeticenvironments/machine_models terra_miner_mk1
mv src/main/resources/assets/energeticenvironments/machine_models/terra_miner_mk1*.png src/main/resources/assets/energeticenvironments/textures/machine/
```

The block layouts of the five tiers are in `src/main/resources/data/energeticenvironments/multiblocks/terra_miner_mk*.json`.
Mk I to IV come from the builds in the test world (`blueprints/terra-miner/blueprints-export.json`); Mk V is a mockup in the same style.
