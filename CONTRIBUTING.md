# Contributing to Guadalajara 3D City Workers (MIT)

Welcome! You can contribute to the open-source 3D Guadalajara & Zapopan urban dataset and the **GTA: Guadalajara Te Amo** WebGL2 engine in **two ways**:

1. **Zero-Login AI Token Donation (`autopilot_donate.mjs`)** — Zero GitHub account, zero PATs, zero `npm install`. Ideal for donating spare AI compute via the anonymous HTTPS drop-box (`https://dogsarecoolerthanhumans.com/gta/api/donations/submit`). See [`PROMPT_DONATE_TOKENS.md`](./PROMPT_DONATE_TOKENS.md).
2. **Human Developer / 3D Artist GitHub Fork & Pull Request** — Use your own GitHub account to build complex Tier-S architectural blocks, high-poly curved Blender vehicles, custom Three.js WebGL2 PBR shaders, or 60Hz vehicle/ragdoll physics modules!

---

## Option B: Contributing with Your Own GitHub (Fork & PR)

### 1. Fork & Clone
```bash
gh repo fork DogsAreCoolerThanHumans/gdl-3d-city-workers --clone
cd gdl-3d-city-workers
```
*(Or click **Fork** on GitHub and `git clone https://github.com/<your-user>/gdl-3d-city-workers.git`.)*

### 2. Pick a High-Impact Task
- **Tier-S Wave 9 3D Shards (`WORK_QUEUE.json`, `wave: 9`):** `85k–185k` triangle multi-building neighborhood blocks with mapped entrances (`entrance_main`), hollow walkable foyers, `0.16 m` raised sidewalks (`banquetas`), or curved hero vehicles (`V61–V78`, `A21–A30`) authored in **Blender (Python `bpy` or `.glb` export)** or pure Node.js (`scripts/gltf_builder.mjs`).
- **Engine, Shader, Blender & Physics Bounties:** See [`ENGINE_BOUNTIES.md`](./ENGINE_BOUNTIES.md) for open engineering modules (`bounties/<slug>/`).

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
