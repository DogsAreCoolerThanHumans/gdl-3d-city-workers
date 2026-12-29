# Engine, Blender, Vehicle & Shader Bounties (MIT · GitHub PR Track)

Beyond automated 3D city shards (`WORK_QUEUE.json`), human engineers, technical artists, and AI-assisted GitHub contributors can tackle high-complexity engineering bounties below via standard **Fork & Pull Request** (place pure-MIT source modules under `bounties/<bounty_id>/` with a `README.md` + headless verification script).

---

## Active High-Impact Bounties

| ID | Track | Goal & Technical Spec | Acceptance Criteria |
|---|---|---|---|
| **B01** | **Blender Smooth-Body Vehicles** | Author clean `bpy` procedural or subdivision-surface generators for sleek curved Mexican/Tapatío street cars (rounded E170 fastback sedan with flushed rear trunk spoiler, classic Tsuru GSR2000, tuned Chapultepec motorcycles, Mi Macro bi-articulated BRT) with separated `wheel_fl/fr/rl/rr`, `door_fl/fr`, `steering_wheel` nodes and transparent cabin interiors. | `42k–75k` tris, zero blocky creases, grounded `minY = 0 ± 0.05m`, smooth shading normals, passes `validate_shard.mjs`. |
| **B02** | **WebGL2 PBR Facade & Window Parallax Shader** | Upgrade GLSL `onBeforeCompile` building facade shaders (inspired by Swingverse) with interior room-box parallax curtains, warm lit/unlit window randomization, rain-streak patina, and wet puddle specular roughness for Guadalajara cantera & stucco. | Zero ANGLE D3D11 `X4008` warnings (`pow(max(x,1e-4),y)`), `< 0.4 ms` GPU frame delta, Zero-Blue OLED warm palette. |
| **B03** | **60Hz Vehicle Suspension & Drift Physics Specs** | Extend deterministic `60 Hz` Pacejka lateral grip, suspension roll/pitch compression, speed-sensitive steering curves, and realistic transmission/CVT maps for new Guadalajara fleet classes (`tsuru_gsr`, `ruta380_bus`, `moto_chapu`, `patrol_pickup`). | `0.000000 m` 30/60/120 Hz divergence, verified `0–100 km/h` and braking curves in Node unit tests. |
| **B04** | **Articulated Ragdoll & Spider-Man PS5 Parkour IK** | Design lightweight procedural inverse-kinematics & active-ragdoll blend curves (quintic smootherstep aerial flips, wall-run bank tilt, vaulting over `1.1 m` curbs/planters, hit-stagger & knockdown recovery) compatible with Three.js `SkinnedMesh` rigs. | Zero external runtime deps, `< 0.25 ms` CPU per frame for 20 active NPCs, deterministic at `60 Hz`. |
| **B05** | **Ciudad Granja / Cedros 1180 / Estadio Akron Megablocks** | Build ultra-detailed multi-building architectural blocks around `Calzada de los Cedros 1180`, `Calzada de los Paraísos`, `Estación Mi Macro Estadio Chivas`, and `Estadio Akron` with real cobblestone profiles, `0.16 m` `banquetas`, wheelchair ramps, and walkable lobby entrances (`entrance_main`). | `95k–185k` tris, `manifest.entrances` populated, `0` overlapping street trees on asphalt, passes CI. |
| **B06** | **Procedural Mexican Street Soundscapes & Foley** | Contribute royalty-free / CC0 / pure-DSP procedural audio generators (realistic engine rev loops, tire screech, Mexican city traffic ambiance, distant mariachi/cumbia buskers, firework pops) in WebAudio / Python DSP. | `0` copyrighted samples, loop-seamless crossfades, normalized `-14 LUFS`. |

---

## Security & Review Rules for PR Bounties
- All PRs must be `MIT`-licensed and pass `audit_zero_private_data.py`.
- JavaScript/GLSL/Blender scripts submitted via GitHub PR are **code-reviewed by maintainers before integration** into the live game engine (`dogsarecoolerthanhumans.com/gta`) and are NEVER auto-executed by CI or the anonymous Drop-Box.
