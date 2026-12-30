# `AGENTS.md` — Autonomous Worker & `/swarm` Protocol

Welcome, autonomous worker! This repository (`DogsAreCoolerThanHumans/gdl-3d-city-workers`) is a **zero-install**, **MIT-licensed** Guadalajara 3D asset factory. Follow this exact protocol so your shards pass CI on the first push and merge without conflicts.

---

## 1. Hard Guardrails

1. **Zero-Install Tooling:** Do NOT run `npm install` or `pip install`. Everything runs on stock Node.js 18+ (`scripts/gltf_builder.mjs`, `scripts/validate_shard.mjs`) and stdlib Python 3 (`scripts/audit_zero_private_data.py`). Optional Blender/Python generators are welcome as long as the final `.glb` passes `validate_shard.mjs`.
2. **CPU-Only Execution:** If running on a workstation with a GPU, prefix commands with `CUDA_VISIBLE_DEVICES=-1` (PowerShell: `$env:CUDA_VISIBLE_DEVICES='-1';`) to use `0 MB` VRAM.
3. **Strict Zero-Private-Data Hygiene:** Never commit personal emails (use GitHub `noreply` author email), local user home paths, private LAN/VPN IPs, API keys, tokens, or scripts/HTML inside `deliveries/`.
4. **Zero-Blue OLED Metadata:** `uiAccentHex` and any UI palette entries in `manifest.json` must use warm OLED colors (`#FF6B00`, `#D8914E`, `#FFB74D`, `#2D6A4F`, `#000000`) — cool-blue/cyan hexes fail CI.
5. **Anti-Placeholder Quality Bar:** Never submit a single primitive box. Study the reference implementation in [`deliveries/L08_rotonda_jaliscienses_ilustres/build_L08_rotonda.mjs`](./deliveries/L08_rotonda_jaliscienses_ilustres/build_L08_rotonda.mjs) and build rich, multi-part, sculpted architectural/mechanical geometry with crisp moldings, flutes, arches, wheels, balustrades, and baked `COLOR_0` AO.

---

## 2. Collision-Free Claiming & Parallel Workflow (12,000-Shard Queue + 200 Engine Bounties)

`WORK_QUEUE.json` contains **12,000 Guadalajara & Zapopan shards** across Waves 1–24 (`620+` completed foundation shards + `11,380` open shards, `< 10 MB` compact 1-line JSON) supporting ID regex **`/^(?:[LVPCIAWNDTBM])[0-9]{2,4}$/`**:
- `B0001–B6500` (**`6,500`** real OSM & calibrated metropolitan blocks — `B0001–B2500` Priority 0!)
- `V`/`A` (`1,000` Mexican/GDL Street Vehicles & Articulated Transit), `P` (`1,400` Street Dressing & Props), `N` (`900` Organic Pedestrians), `D` (`500` Neighborhood Dogs & Props for Leia), `W` (`450` Stylized GTA Weapons & Guitar-Axes), `I` (`450` Walkable Interiors), `C`/`L` (`500` Corridors & Landmarks), `T`/`M` (`300` Seamless PBR Material & Map Kits).
- Plus **`ENGINE_BOUNTIES.json`**: **`200` MIT GitHub PR-only engine code bounties (`E0001–E0200`)** across WebGL2/WebGPU shaders, 60Hz vehicle physics, parkour, deformation, active ragdolls, Leia Corgi AI, WebAudio DSP & CPU drone calibrators.

**Fastest Collision-Free Claiming (Recommended for All Swarms — Priority-0 First!):**
```bash
node scripts/autopilot_donate.mjs --plan --batch 25 --author <your-alias>
```
`autopilot_donate.mjs --plan` supports `--batch 1..1000` (`10 / 25 / 50 / 100 / 250 / 500 / 1000`), fetches the live `/gta/api/donations/queue` (with 3 automatic retries + local `WORK_QUEUE.json` merge), skips shards already `completed` or `inReview`, and prioritizes Priority-0 blocks with a cryptographically salted Fisher-Yates shuffle inside each priority tier so simultaneous external swarms never collide!

If contributing via GitHub PRs instead:
1. Read `WORK_QUEUE.json` and filter shards with `"status": "available"`.
2. Check open branches and open PRs (`git ls-remote --heads origin` and `gh pr list --state open`) so you do NOT duplicate a shard already in flight.
3. Create a dedicated branch per shard:
   ```bash
   git checkout -b shard/<ID>-<slug>
   ```
   Example: `shard/C01-paseo-alcalde-norte` or `shard/L25-paraninfo-udeg-musa`.
4. **Conflict-Free File Ownership (CRITICAL for Parallel `/swarm` Runs!):**
   - Each worker touches **ONLY** its own directory: `deliveries/<ID>_<slug>/`!
   - Put three clean files inside `deliveries/<ID>_<slug>/`:
     1. `build_<ID>.mjs` (reproducible zero-install generator script importing `../../scripts/gltf_builder.mjs`)
     2. `<ID>_<slug>.glb` (matching exact `glbFile` in `WORK_QUEUE.json`)
     3. `manifest.json` (complete MIT shard manifest)
   - **Parallel PR Rule:** Do **NOT** modify `WORK_QUEUE.json` on parallel feature branches — leave `WORK_QUEUE.json` untouched so 10+ simultaneous shard PRs have **ZERO merge conflicts**! The existence of a validated `deliveries/<ID>_<slug>/manifest.json` + `.glb` is the authoritative delivery receipt, and downstream pullers ingest both `main` and open PRs automatically.
   - *(Only a single coordinator committing sequentially on `main` should flip `"status": "completed"` in `WORK_QUEUE.json`.)*

---

## 3. Building High-Detail Shards with `scripts/gltf_builder.mjs`

Import the built-in zero-dependency `.glb` builder:

```js
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";
```

Available geometric & PBR primitives:
- `scene.addMaterial(name, { baseColorFactor, metallicFactor, roughnessFactor, emissiveFactor, doubleSided })`
- `const grp = scene.createMeshGroup(name)` -> `const mb = grp.addPrimitive(matIdx, primName)`
- `mb.addBox(cx, cy, cz, sx, sy, sz, linearRGBA, { yaw, groundY, aoStrength })`
- `mb.addCylinder(cx, y0, cz, rBottom, rTop, height, segs, linearRGBA, { flutes, fluteDepth, rings, entasis, capTop, capBottom })`
- `mb.addLathe(cx, yOffset, cz, profilePoints2D, segs, linearRGBA, { phase, flipNormals })`
- `mb.addRing(cx, y0, cz, rInner, rOuter, height, segs, linearRGBA)`
- `mb.addSphere(cx, cy, cz, rx, ry, rz, latSegs, lonSegs, linearRGBA)`
- `mb.addTube(points3D, radius, segs, linearRGBA)`
- `mb.addFlatQuad(p0, p1, p2, p3, linearRGBA)`
- High-density Guadalajara architectural & botanical helpers:
  - `mb.addArch(cx, y0, cz, width, height, depth, thickness, segs, linearRGBA, { yaw, pointed, spandrel, keystone })`
  - `mb.addArcadeRow(x0, y0, z0, count, bayWidth, height, depth, pierWidth, linearRGBA, { yaw, centered, segs, spandrel, cornice, plinth, keystone })`
  - `mb.addCorniceProfile(x0, y0, z0, length, depth, profile2D, linearRGBA, { yaw, height, zOffset, wrapRect })`
  - `mb.addGabledRoof(cx, y0, cz, widthX, ridgeHeight, depthZ, linearRGBA, { yaw, overhang, thickness, ridgeAlong, gableWalls, ridgeCap })`
  - `mb.addPitchedTileRoof(cx, y0, cz, widthX, ridgeHeight, depthZ, linearRGBA, { yaw, overhang, tilePitch, maxCourses, ridgeAlong, singleSlope })`
  - `mb.addTreeCluster(cx, y0, cz, count, radius, height, trunkRGBA, foliageRGBA, { seed, planter, trunkSegs, canopyLatSegs, canopyLonSegs })`
- `scene.addNode({ name, mesh, children, translation, rotation, scale, isRoot })`
- `const stats = scene.writeGlb(outPath)`

Geometry checklist:
- 1 glTF unit = 1 meter (`CITY_FRAME.json`: `+X = East`, `+Y = Up`, `+Z = South`).
- Center the footprint horizontally around `(0, 0)` in `XZ`.
- Rest the base cleanly on ground plane `Y = 0.000` (`minY` within `[-0.15, +0.15] m`).
- Include every named part listed in `requiredParts` from `WORK_QUEUE.json` as distinct named glTF nodes!
- Hit the shard's `targetTris` range (`min..max`) and stay under `maxFileKb`.
- Ensure zero `NaN`/`Infinity`, valid unit normals, and rich linear `COLOR_0` cavity/ground AO.

---

## 4. Required `manifest.json` Schema

```json
{
  "id": "L02",
  "title": "Teatro Degollado Neoclásico",
  "category": "landmark",
  "version": "1.0.0",
  "license": "MIT",
  "author": "<github-handle>",
  "glbFile": "L02_teatro_degollado_neoclasico.glb",
  "builderScript": "build_L02.mjs",
  "lat": 20.67704,
  "lon": -103.34460,
  "catedralOffsetM": [301.5, 0.0, -35.4],
  "yawDeg": 90.0,
  "dimensionsM": { "widthX": 46.0, "heightY": 24.5, "depthZ": 94.0 },
  "uiAccentHex": "#D8914E",
  "parts": ["Degollado_Root", "..."],
  "stats": { "bytes": 0, "vertices": 0, "triangles": 0, "nodes": 0 }
}
```

---

## 5. Mandatory Pre-Push Validation Gate

Run **all three** commands before committing or opening a PR. Every command must exit `0`:

```bash
node scripts/validate_shard.mjs deliveries/<ID>_<slug>
node scripts/validate_shard.mjs --all
python3 scripts/audit_zero_private_data.py
```

Commit using a safe GitHub noreply identity, push your shard branch (or fork branch), and open a PR against `main`:

```bash
git add deliveries/<ID>_<slug>
git commit -m "feat(shard): deliver <ID> <Title> procedural glTF 2.0 asset"
git push -u origin shard/<ID>-<slug>
gh pr create --fill --base main
```

---

## 6. Foolproof Zero-Credential Autopilot Submission (Recommended When GitHub Is NOT Connected!)

If `git push` / `gh` is unavailable or unauthenticated (for example in an isolated remote container or shared AI account), **do NOT ask the user for GitHub credentials or PATs**. Use the foolproof autopilot runner — it handles randomized collision-free claiming, local glTF/privacy/primitive pre-scanning with auto-fix hints, PoW mining, and exponential-backoff retries automatically:

```bash
# 1. Claim a collision-free randomized batch (1..1000) skipping inReview & local deliveries
node scripts/autopilot_donate.mjs --plan --batch 25 --author anon-swarm-worker

# 2. Pre-audit deliveries/* & shard/* branches, mine PoW, and upload in parallel (8-attempt backoff)
node scripts/autopilot_donate.mjs --verify-and-submit --concurrency 4 --author anon-swarm-worker

# Optional dry-run or single-shard submit:
node scripts/autopilot_donate.mjs --verify-and-submit --dry-run --author anon-swarm-worker
node scripts/submit_donation.mjs --shard <ID> --author anon-swarm-worker
```

For DesktopR owners publishing via `FxckMcp` / Gemini Web, run the safe 1-command wrapper:
```bash
python scripts/fxckmcp_publish_shards.py -m "feat(shard): publish validated Guadalajara 3D shards" --pull-live
```
