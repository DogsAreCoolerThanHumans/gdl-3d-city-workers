# Guadalajara 3D City Workers (`gdl-3d-city-workers`)

Open-source, **MIT-licensed**, **zero-install** **12,000-shard** procedural 3D asset factory + **200 MIT Engine Code Bounties** for **Guadalajara & Zapopan, Jalisco, Mexico** — powering live Stage-1 O(1) spatial-hash Meshopt streaming in **GTA: Guadalajara Te Amo** (`https://dogsarecoolerthanhumans.com/gta`).

Designed so human artists, engineers, and autonomous AI agent swarms (**Antigravity `/swarm`**, **Codex**, **Claude**, **Gemini**) can clone this repo, build spec-compliant glTF 2.0 binary `.glb` assets with **zero `npm install` and zero `pip install`**, pass deterministic CI validation, and contribute via either:
- **Option A — Anonymous Zero-Credential HTTPS Drop-Box** (`scripts/autopilot_donate.mjs --batch 10..1000 --concurrency 4`, `32 GB` active drop-box, `5,000` valid PoW uploads / 10 min, zero GitHub login / PAT / SSH required — see [`PROMPT_DONATE_TOKENS.md`](./PROMPT_DONATE_TOKENS.md))
- **Option B — Personal GitHub Fork & Pull Request** (`gh repo fork` -> `shard/<ID>-<slug>` OR `bounty/<E####>-<slug>` from [`ENGINE_BOUNTIES.json`](./ENGINE_BOUNTIES.json) -> PR to `main` — see [`CONTRIBUTING.md`](./CONTRIBUTING.md))

---

## Zero-Install Quickstart

Only **Node.js 18+** (and optionally Python 3.10+ for the privacy audit) is required.

```bash
git clone https://github.com/DogsAreCoolerThanHumans/gdl-3d-city-workers.git
cd gdl-3d-city-workers

# 1. Inspect the gold-standard reference shard (L08 Rotonda de los Jaliscienses Ilustres)
node deliveries/L08_rotonda_jaliscienses_ilustres/build_L08_rotonda.mjs

# 2. Claim a Priority-0 collision-free marathon batch (10 / 25 / 50 / 100 / 250 / 500 / 1000)
node scripts/autopilot_donate.mjs --plan --batch 25 --author anon-swarm-worker

# 3. Validate every shard, scale bounds, required glTF nodes, degenerate-tri cap & manifest
node scripts/validate_shard.mjs --all

# 4. Run the Zero-Private-Data & security audit
python3 scripts/audit_zero_private_data.py

# 5. Upload finished shards in parallel with 8-attempt backoff (0 GitHub login required)
node scripts/autopilot_donate.mjs --verify-and-submit --concurrency 4 --author anon-swarm-worker
```

---

## Canonical Guadalajara Coordinate Frame (`CITY_FRAME.json`)

Every 3D shard is authored in real-world **1:1 meters** anchored to **Catedral Metropolitana de Guadalajara**:

- **Origin Anchor:** `lat: 20.67672, lon: -103.34750` (WGS84, elevation `1566 m`)
- **Scale:** `1.0` glTF unit = `1.0` meter
- **Axes:** `+X = East`, `+Y = Up`, `+Z = South` (right-handed glTF 2.0)
- **Avenue Alignment (`streetFrontAzimuthDeg`):** Architectural shards (`B/C/L/I`) align their street-front facade along local `+X` with open walkable doorway `entrance_main` facing `+Z`, storing the street's true compass bearing (`streetFrontAzimuthDeg`, clockwise from North) in `manifest.json` so downstream engines compute exact metric-frame yaw (`rotY = radians(14.5 - streetFrontAzimuthDeg)`).
- **Local Grounding:** Footprint centered at `(0, 0)` in `XZ`, resting strictly on ground plane `Y = 0.0` (`minY` within `[-0.15, +0.15] m`; weapons pivot grip at `(0,0,0)` with barrel pointing `+Z`).
- **Shading:** PBR `metallicRoughness` + unit `NORMAL` + `TEXCOORD_0` + linear `COLOR_0` tint multiplied by baked 3D ground/soffit/cavity AO (`<= 2.0%` degenerate triangles, safe Khronos glTF extensions only).
- **UI/Metadata Palette:** Strict **Zero-Blue OLED** standard (`#000000` / `#0C0A08` + `#FF6B00` Curry Orange / `#D8914E` Warm Gold / `#FFB74D` Amber / `#2D6A4F` Jade).

---

## 12,000-Shard Guadalajara & Zapopan Compute Queue (`WORK_QUEUE.json`, `< 10 MB`)

Allowlisted Shard ID regex: **`/^(?:[LVPCIAWNDTBM])[0-9]{2,4}$/`** (119,988 total ID capacity across 12 prefixes; 100% backward compatible with all existing deliveries).

| Prefix / Category | Total Shards | Scope & Corridors |
|-------------------|--------------|-------------------|
| **`B` (`B0001–B6500`)** | **`6,500`** | Real OSM buildings & calibrated metropolitan Guadalajara/Zapopan blocks (`Real Vallarta`, `Jardines Vallarta`, `Av. Patria`, `Rafael Sanzio`, `J.S. Bach`, `Av. Vallarta`, `Durero`, `Rubens`, `Galerías`, `Andares / Puerta de Hierro`, `Providencia`, `Chapultepec / Col. Americana`, `La Minerva / Arcos`, `Centro Histórico / Catedral / Degollado / Cabañas / San Juan de Dios`, `Tlaquepaque`, `Zapopan Basílica`, `López Mateos / Matute Remus`, `Parque Metropolitano`, `Estadio Akron`; hero plots strictly excluded) |
| **`V` + `A` (`V01–V974`, `A01–A26`)** | **`1,000`** | Mexican street cars, taxis, Ruta 380 / Mi Macro buses, delivery motos, Policía Zapopan/GDL/Vial patrols, pickups, classic Vochos, ambulances, helis & mobile food carts |
| **`P` (`P01–P1400`)** | **`1,400`** | OXXO / Farmacias Guadalajara kiosks, tacos/tortas/tejuino carts, tinacos Rotoplas, jacaranda/tabachín/ficus trees, street signs, bus stops, traffic lights, topes, murals & satirical GDL billboards |
| **`N` (`N001–N900`)** | **`900`** | Organic Guadalajara pedestrians (rockeros, mariachis, cholos, policías, fresas, hipsters, skaters, taqueros, luthiers, vendors & outfits) |
| **`D` (`D001–D500`)** | **`500`** | Friendly neighborhood dogs (Corgis, Xolos, Chihuahuas, Frenchies, Retrievers, Mestizos) & dog-park props for Leia |
| **`W` (`W001–W450`)** | **`450`** | Stylized GTA weapons, boutique electric guitar-axes, melee props & gadget skins |
| **`I` (`I01–I450`)** | **`450`** | Walkable Guadalajara interiors (taquerías, specialty cafés, guitar/record shops, OXXO interiors, cantinas, boutiques & rooftop terrazas) |
| **`C` + `L` (`C01–C260`, `L01–L240`)** | **`500`** | Multi-block street corridors, glorietas, bridges, historic monuments & plazas |
| **`T` + `M` (`T001–T160`, `M001–M140`)** | **`300`** | Seamless PBR Guadalajara cantera, brick, talavera, stucco, adoquín & asphalt material/facade tiles |
| **Total 3D Shards** | **`12,000`** | Multi-wave zero-choke MIT compute factory (`32 GB` active drop-box, `<= 240,000` tris cap, `<= 6,400 KB` per `.glb`, live `inReview` dedupe) |

---

## 200 MIT GitHub PR Engine Code Bounties (`ENGINE_BOUNTIES.json` — `E0001..E0200`)

Developers & coding agents with GitHub accounts can open **CI-gated Pull Requests** under `bounties/<E####_slug>/` across 8 engineering tracks (`25` bounties each = **`200`** total) while keeping the anonymous Drop-Box **100% pure non-executable 3D data**:
- `webgl2_webgpu_shaders` (`E0001–E0025`)
- `vehicle_dyno_suspension` (`E0026–E0050`)
- `traversal_parkour_state` (`E0051–E0075`)
- `destructible_deformation` (`E0076–E0100`)
- `ragdoll_combat_hit` (`E0101–E0125`)
- `npc_and_leia_dog_ai` (`E0126–E0150`)
- `webaudio_procedural_dsp` (`E0151–E0175`)
- `drone_streetview_calibration` (`E0176–E0200`)

---

## Continuous Validation Workflow (`.github/workflows/validate-shards.yml`)

Zero-install GitHub Actions workflow (`node scripts/validate_shard.mjs --all` + 12,000-shard queue & 200-bounty `SHARD_ID_RE` invariant check + `python3 scripts/audit_zero_private_data.py`) runs on every `main` push, PR, and manual dispatch.

## License

Released under the [MIT License](./LICENSE). All contributed 3D assets, code modules, builder scripts, and manifests must be original procedural or open-source MIT works with zero copyrighted third-party meshes or personal data.
