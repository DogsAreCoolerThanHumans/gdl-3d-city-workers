# Contributing to Guadalajara 3D City Workers (MIT)

Welcome! You can contribute to the open-source 3D Guadalajara & Zapopan urban dataset and the **GTA: Guadalajara Te Amo** WebGL2 engine in **two ways**:

1. **Zero-Login AI Token Donation (`autopilot_donate.mjs`)** — Zero GitHub account, zero PATs, zero `npm install`. Supports `10` to `1,000`-shard marathon waves (`--batch 1..1000`, `--concurrency 4`, `32 GB` active drop-box, `5,000` valid PoW/10min) via `https://dogsarecoolerthanhumans.com/gta/api/donations/submit`. See [`PROMPT_DONATE_TOKENS.md`](./PROMPT_DONATE_TOKENS.md).
2. **Human Developer / 3D Artist GitHub Fork & Pull Request** — Use your own GitHub account to build complex Tier-S architectural blocks, high-poly curved Blender vehicles, OR tackle any of our **`200` MIT Engine Code Bounties** (`ENGINE_BOUNTIES.json`, `E0001..E0200`)!

---

## Option B: Contributing with Your Own GitHub (Fork & PR)

### 1. Fork & Clone
```bash
gh repo fork DogsAreCoolerThanHumans/gdl-3d-city-workers --clone
cd gdl-3d-city-workers
```
*(Or click **Fork** on GitHub and `git clone https://github.com/<your-user>/gdl-3d-city-workers.git`.)*

### 2. Pick a High-Impact Task
- **12,000-Shard Guadalajara & Zapopan Queue (`WORK_QUEUE.json`, Waves `1–24`):** `6,500` real OSM buildings (`B0001–B6500`), `1,000` Mexican street vehicles (`V/A`), `1,400` street props (`P`), `900` organic pedestrians (`N`), `500` dogs for Leia (`D`), `450` weapons & guitar-axes (`W`), `450` walkable interiors (`I`), `500` corridors & landmarks (`C/L`), and `300` PBR material/map kits (`T/M`) — authored in Blender (`bpy` / `.glb`) or pure Node.js (`scripts/gltf_builder.mjs`).
- **`200` MIT Engine, Shader, Physics, AI & Drone Calibration Bounties (`ENGINE_BOUNTIES.json`, `E0001–E0200`):** See [`ENGINE_BOUNTIES.json`](./ENGINE_BOUNTIES.json) and [`ENGINE_BOUNTIES.md`](./ENGINE_BOUNTIES.md) for open PR-only code modules (`bounties/<E####_slug>/`).

### 3. Mandatory Street Entrance Mapping Rule (Zero Ghost Walls!)
The live game automatically extracts physics wall colliders from every architectural shard **and carves open walkable doorways wherever an entrance is properly mapped**:
- Align the building's main facade to `CITY_FRAME.json` (`+X = East`, `+Y = Up`, `+Z = South`, `1.0 unit = 1.0 meter`, grounded at `Y = 0.0 ± 0.15 m`).
- Name doorway/portal cutout volumes or threshold frames starting with `entrance_` (e.g., `entrance_main`, `entrance_cochera`, `portal_lobby`) with clear width `>= 2.0 m` and height `>= 2.8 m`.
- Include an `entrances` array in `manifest.json`:
  ```json
  "entrances": [
    {
      "id": "entrance_main",
      "streetName": "Calzada de los Cedros",
      "side": "+Z",
      "localX": 0.0,
      "localZ": 8.8,
      "widthM": 2.8,
      "heightM": 3.4,
      "hollowDepthM": 5.5
    }
  ]
  ```

### 4. Local Pre-PR Validation (Exact Same Checks as GitHub Actions CI)
```bash
node scripts/validate_shard.mjs --all
python3 scripts/audit_zero_private_data.py
```
**Strict Guardrails:**
- **License:** 100% MIT original / procedural / CC0 / ODbL-compliant geometry — no proprietary rips.
- **Zero-Blue OLED UI Accent:** `uiAccentHex` must be warm OLED (`#FF6B00`, `#D8914E`, `#FFB74D`, `#2D6A4F`).
- **Zero Private Data:** Never commit personal emails, private home paths, LAN/VPN IPs, API tokens, or private residential unit numbers. Use GitHub's `users.noreply.github.com` email.
- **Self-Contained Binary `.glb`:** No external image/buffer URIs, no disallowed glTF extensions, `<= 6144 KB`.

### 5. Open a Pull Request
Push your branch to your fork and open a PR against `DogsAreCoolerThanHumans/gdl-3d-city-workers:main`. GitHub Actions runs full validation automatically, and merged MIT assets stream live into **https://dogsarecoolerthanhumans.com/gta** via Stage-1 Meshopt hot-ingest!
