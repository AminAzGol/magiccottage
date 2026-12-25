# Level one 3D models

All models are free CC0 assets. No image generation was used. Kenney kits share a low-poly colormap style, so the room, Mira Vale, the player, and the puzzle objects read as one set.

Visual consistency:
- Graveyard Kit 5.0 supplies Mira, the trunk, the door, the lamps, the walls, and the small props.
- Mini Dungeon 2.0 supplies the living player, `character-human.glb`, because Graveyard Kit has no generic living player.
- The two kits use different 512×512 colormaps. The scene unifies them with the same lighting, nearest-neighbor texture filtering, roughness `0.86`, and metalness `0.04`.

| Name | Source | License | Use |
| --- | --- | --- | --- |
| `character-keeper.glb` | [Kenney Graveyard Kit 5.0](https://kenney.nl/assets/graveyard-kit), [OpenGameArt zip](https://opengameart.org/sites/default/files/kenney_graveyard-kit_5.0.zip) | CC0 1.0 | Mira Vale, night keeper |
| `character-human.glb` | [Kenney Mini Dungeon 2.0](https://kenney.nl/assets/mini-dungeon), [OpenGameArt zip](https://opengameart.org/sites/default/files/kenney_mini-dungeon_2.0.zip) | CC0 1.0 | Player character |
| `trunk.glb` | Graveyard Kit 5.0, same sources as above | CC0 1.0 | Mira's traveling trunk blocking the door |
| `crypt-large-door.glb` | Graveyard Kit 5.0 | CC0 1.0 | Storeroom door Mira locked |
| `lantern-candle.glb` | Graveyard Kit 5.0 | CC0 1.0 | Left wall lamp for Lumos |
| `lantern-glass.glb` | Graveyard Kit 5.0 | CC0 1.0 | Right wall lamp for Lumos |
| `brick-wall.glb` | Graveyard Kit 5.0 | CC0 1.0 | Storeroom walls |
| `candle.glb` | Graveyard Kit 5.0 | CC0 1.0 | Mira's spare candle |
| `detail-bowl.glb` | Graveyard Kit 5.0 | CC0 1.0 | Mira's storeroom bowl |
| `Textures/colormap.png` (Graveyard) | Graveyard Kit 5.0 | CC0 1.0 | Shared Graveyard atlas |
| `Textures/colormap.png` (Mini Dungeon) | Mini Dungeon 2.0 | CC0 1.0 | Player atlas |

License texts are in `licenses/`. CC0 allows personal, educational, and commercial use. Credit to Kenney is optional.

Three.js 0.170.0 is vendored under `public/vendor/three/` (MIT). The browser build lives at `public/vendor/three/three.module.js`.
