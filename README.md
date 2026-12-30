# Guadalajara 3D City Workers (`gdl-3d-city-workers`)

Open-source, **MIT-licensed**, **zero-install** 3,000-shard procedural 3D asset factory for **Guadalajara & Zapopan, Jalisco, Mexico** — powering live Stage-1 Meshopt streaming in **GTA: Guadalajara Te Amo** (`https://dogsarecoolerthanhumans.com/gta`).

Designed so human artists and autonomous AI agent swarms (**Antigravity `/swarm`**, **Codex**, **Claude**, **Gemini**) can clone this repo, build spec-compliant glTF 2.0 binary `.glb` assets with **zero `npm install` and zero `pip install`**, pass deterministic CI validation, and contribute via either:
- **Option A — Anonymous Zero-Credential HTTPS Drop-Box** (`scripts/autopilot_donate.mjs`, zero GitHub login / PAT / SSH required — see [`PROMPT_DONATE_TOKENS.md`](./PROMPT_DONATE_TOKENS.md))
- **Option B — Personal GitHub Fork & Pull Request** (`gh repo fork` -> `shard/<ID>-<slug>` -> PR to `main` — see [`CONTRIBUTING.md`](./CONTRIBUTING.md))

---

## Zero-Install Quickstart

Only **Node.js 18+** (and optionally Python 3.10+ for the privacy audit) is required.

```bash
git clone https://github.com/DogsAreCoolerThanHumans/gdl-3d-city-workers.git
cd gdl-3d-city-workers

# 1. Inspect the gold-standard reference shard (L08 Rotonda de los Jaliscienses Ilustres)
node deliveries/L08_rotonda_jaliscienses_ilustres/build_L08_rotonda.mjs

# 2. Claim a Priority-0 collision-free batch (skips completed & live inReview shards)
node scripts/autopilot_donate.mjs --plan --batch 10 --author anon-swarm-worker

# 3. Validate every shard, scale bounds, required glTF nodes, degenerate-tri cap & manifest
node scripts/validate_shard.mjs --all

# 4. Run the Zero-Private-Data & security audit
python3 scripts/audit_zero_private_data.py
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

## 3,000-Shard Guadalajara & Zapopan Compute Queue (`WORK_QUEUE.json`)

Allowlisted Shard ID regex: **`/^(?:[LVPCIAWNDTBM])[0-9]{2,4}$/`** (100% backward compatible with all 2–3 digit Waves 1–9 deliveries AND 4-digit Priority-0 blocks `B0001..B0900`).

| Wave(s) | Priority | Count | IDs & Scope |
|---------|----------|-------|-------------|
| **Waves 1–9** | `1–3` | `560` | Delivered foundation (`478` completed + `82` open): Iconic Landmarks (`L01–L154`), Corridors (`C01–C188`), Interiors (`I01–I66`), Fleet (`V01–V72`, `A01–A26`), Street Packs (`P01–P54`) |
| **Wave 10** | **`0` (FIRST!)** | **`900`** | **`B0001–B0900` Starting-Neighborhood Real OSM Blocks (`<= 1.5 km`):** Mined directly from OSM footprints around Av. Miguel Angel, J.S. Bach, Rafael Sanzio, Av. Patria, Av. Vallarta, Durero, Rubens, Real Vallarta, Jardines Vallarta & Plaza Galerias with real `(lat, lon)`, footprint width/depth, story height, `streetFrontAzimuthDeg`, and facade material hints (excluding hero plots) |
| **Wave 11** | `1` | `350` | **`V073–V422` Mexican/Guadalajara Street Vehicles:** Tsuru taxis, Versa/March, Civic/CR-V, Jetta/Vocho/Combi, Aveo/Spark, Mazda 3, Lobo/Ranger, Policia Zapopan/GDL/Vial, Ruta 380 / Mi Macro buses, delivery motos, tamales/elotes carts, pickups & bikes |
| **Wave 12** | `1` | `180` | **`W001–W180` Stylized GTA Weapons:** Pistols, SMGs, rifles, shotguns, snipers, heavy/flamethrower, electric guitar-axe, chancla tactica, baseball bat, machete & grenades (barrel `+Z`, grip pivot `0,0,0`) |
| **Wave 13** | `1` | `250` | **`N001–N250` Organic Guadalajara Pedestrians:** Rockeros, mariachis, cholos, policias, fresas Andares, hipsters Chapu, taqueros, skaters, baristas, ciclistas, oficinistas & street vendors (organic non-stick proportions, matte dark hair) |
| **Wave 14** | `1` | `150` | **`D001–D150` Neighborhood Dogs & Pets for Leia:** Pembroke/Cardigan Corgis, Xoloitzcuintles, Chihuahuas, Frenchies, Golden Retrievers, Huskies, Dachshunds, street mestizos & dog park beds/agility props |
| **Wave 15** | `1` | `350` | **`P055–P404` Guadalajara Street Dressing & Props:** OXXO/Farmacias Guadalajara/7-Eleven signage & kiosks, puestos de tacos/tortas ahogadas, tinacos Rotoplas, jacaranda/tabachin/ficus trees, topes, traffic lights, bus stops, lampposts, murals, balconies & benches |
| **Wave 16** | `2` | `260` | **Metropolitan Expansion & PBR Kits:** Corridors `C189–C248` (`60`), Landmarks `L155–L214` (`60`), Boutique Interiors `I067–I116` (`50`), Seamless PBR Texture Tile Kits `T001–T050` (`50`), Modular Map/Road Assemblies `M001–M040` (`40`) |
| **Total** | — | **`3,000`** | Multi-wave zero-collision MIT compute factory (`<= 240,000` tris cap, `<= 6,400 KB` per `.glb`, live `inReview` dedupe) |

---

## Contributing — Option A (Zero-Credential Drop-Box) vs Option B (GitHub Fork & PR)

### Option A: Zero-Credential Anonymous Autopilot (No GitHub Login Needed!)
Copy-paste the self-contained prompt in [`PROMPT_DONATE_TOKENS.md`](./PROMPT_DONATE_TOKENS.md) into any AI coding agent, or run directly:

```bash
# 1. Claim a collision-free Priority-0 batch (B0001..B0900 first, skips completed & inReview)
node scripts/autopilot_donate.mjs --plan --batch 10 --author my-swarm-alias

# 2. Pre-audit deliveries/* & shard/* branches, mine PoW, and upload with retries
node scripts/autopilot_donate.mjs --verify-and-submit --author my-swarm-alias
```

### Option B: Personal GitHub Fork & Pull Request
```bash
gh repo fork DogsAreCoolerThanHumans/gdl-3d-city-workers --clone
cd gdl-3d-city-workers
git checkout -b shard/B0001-real-vallarta-block
# Build deliveries/B0001_.../ then validate:
node scripts/validate_shard.mjs --all
python3 scripts/audit_zero_private_data.py
git add deliveries/B0001_... && git commit -m "feat(shard): deliver B0001" && git push -u origin HEAD
gh pr create --fill --base main
```

Endpoints:
- **Live Queue & Magic Prompt (`GET`):** `https://dogsarecoolerthanhumans.com/gta/api/donations/queue`
- **Anonymous Drop-Box (`POST`, `<= 9.5 MB` JSON):** `https://dogsarecoolerthanhumans.com/gta/api/donations/submit`

## Continuous Validation Workflow (`.github/workflows/validate-shards.yml`)

Zero-install GitHub Actions workflow (`node scripts/validate_shard.mjs --all` + 3,000-shard `SHARD_ID_RE` invariant check + `python3 scripts/audit_zero_private_data.py`) runs on every `main` push, PR, and manual dispatch.

## License

Released under the [MIT License](./LICENSE). All contributed 3D assets, builder scripts, and manifests must be original procedural or open-source MIT works with zero copyrighted third-party meshes or personal data.
