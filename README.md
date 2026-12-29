# Guadalajara 3D City Workers (`gdl-3d-city-workers`)

Open-source, **MIT-licensed**, **zero-install** procedural 3D asset factory for iconic landmarks, transit vehicles, and Tapatío street architecture of **Guadalajara, Jalisco, Mexico**.

Designed so human artists and autonomous AI agent swarms (**Antigravity `/swarm`**, **Codex**, **Claude**, **Gemini**) can clone this repo, build spec-compliant glTF 2.0 binary `.glb` assets with **zero `npm install` and zero `pip install`**, pass deterministic CI validation, and contribute directly via branches, Pull Requests, or the zero-credential HTTPS drop-box.

---

## Zero-Install Quickstart

Only **Node.js 18+** (and optionally Python 3.10+ for the privacy audit) is required.

```bash
git clone https://github.com/DogsAreCoolerThanHumans/gdl-3d-city-workers.git
cd gdl-3d-city-workers

# 1. Inspect the gold-standard reference shard (L08 Rotonda de los Jaliscienses Ilustres)
node deliveries/L08_rotonda_jaliscienses_ilustres/build_L08_rotonda.mjs

# 2. Rebuild all delivered shards & regenerate CITY_CATALOG.json (CPU-only, 0 MB VRAM)
node scripts/build_all.mjs

# 3. Validate every shard, required glTF nodes, degenerate-triangle cap & manifest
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
- **Local Grounding:** Footprint centered at `(0, 0)` in `XZ`, resting strictly on ground plane `Y = 0.0` (`minY` within `[-0.15, +0.15] m`, unless `allowElevatedGroundY: true` for bridges)
- **Shading:** PBR `metallicRoughness` + unit `NORMAL` + `TEXCOORD_0` + linear `COLOR_0` architectural tint multiplied by baked 3D ground/soffit/cavity ambient occlusion
- **UI/Metadata Palette:** Strict **Zero-Blue OLED** standard (`#000000` / `#0C0A08` + `#FF6B00` Curry Orange / `#D8914E` Warm Gold / `#FFB74D` Amber / `#2D6A4F` Jade)
- **Consolidated Index:** [`CITY_CATALOG.json`](./CITY_CATALOG.json) indexes all delivered `.glb` binaries, WGS84 coordinates, metric offsets, bounding boxes, and node rosters for direct Three.js / WebGPU engine ingestion.

---

## 48-Shard Guadalajara Work Queue (`WORK_QUEUE.json`)

### Wave 1 — Complete (`24 / 24` Delivered, `474,350` Triangles, `22.30 MB`)

#### Landmarks (`L01–L12`)
| ID | Asset Title | Status | Target Tris | Max KB | Delivery Directory |
|----|-------------|--------|-------------|--------|--------------------|
| `L01` | Catedral Metropolitana HD | `completed` | 18k–65k | 6144 | `deliveries/L01_catedral_metropolitana_hd` |
| `L02` | Teatro Degollado Neoclásico | `completed` | 16k–58k | 5600 | `deliveries/L02_teatro_degollado_neoclasico` |
| `L03` | Hospicio Cabañas UNESCO | `completed` | 18k–64k | 6144 | `deliveries/L03_hospicio_cabanas_unesco` |
| `L04` | Templo Expiatorio Neogótico | `completed` | 18k–65k | 6144 | `deliveries/L04_templo_expiatorio_neogotico` |
| `L05` | Glorieta La Minerva | `completed` | 14k–52k | 5120 | `deliveries/L05_glorieta_la_minerva` |
| `L06` | Arcos Vallarta | `completed` | 10k–42k | 4096 | `deliveries/L06_arcos_vallarta` |
| `L07` | Puente Matute Remus | `completed` | 14k–52k | 5120 | `deliveries/L07_puente_matute_remus` |
| `L08` | **Rotonda de los Jaliscienses Ilustres** | **`completed` (Reference)** | 12k–48k | 4096 | `deliveries/L08_rotonda_jaliscienses_ilustres` |
| `L09` | Mercado San Juan de Dios | `completed` | 12k–48k | 5120 | `deliveries/L09_mercado_san_juan_de_dios` |
| `L10` | El Parián de Tlaquepaque | `completed` | 14k–52k | 5120 | `deliveries/L10_el_parian_tlaquepaque` |
| `L11` | Glorieta Chapalita | `completed` | 9k–36k | 4096 | `deliveries/L11_glorieta_chapalita` |
| `L12` | Estadio Jalisco | `completed` | 16k–60k | 5600 | `deliveries/L12_estadio_jalisco` |

#### Iconic Guadalajara Vehicles (`V01–V06`)
| ID | Asset Title | Status | Target Tris | Max KB | Delivery Directory |
|----|-------------|--------|-------------|--------|--------------------|
| `V01` | Camión Ruta 380 Periférico | `completed` | 4.5k–22k | 2560 | `deliveries/V01_camion_ruta_380_periferico` |
| `V02` | Mi Macro Articulado | `completed` | 6k–28k | 3072 | `deliveries/V02_mi_macro_articulado` |
| `V03` | Tren Ligero SITEUR Línea 3 | `completed` | 8k–34k | 3584 | `deliveries/V03_tren_ligero_siteur_l3` |
| `V04` | Calandria Eléctrica Centro | `completed` | 5k–24k | 2560 | `deliveries/V04_calandria_electrica_centro` |
| `V05` | Carrito de Tejuino y Tortas Ahogadas | `completed` | 3.5k–18k | 2048 | `deliveries/V05_carrito_tejuino_tortas_ahogadas` |
| `V06` | Patrulla Vialidad Jalisco | `completed` | 5.5k–26k | 2560 | `deliveries/V06_patrulla_vialidad_jalisco` |

#### Tapatío Street Props & PBR Packs (`P01–P06`)
| ID | Asset Title | Status | Target Tris | Max KB | Delivery Directory |
|----|-------------|--------|-------------|--------|--------------------|
| `P01` | Kiosko y Bancas de Hierro Forjado | `completed` | 10k–42k | 4096 | `deliveries/P01_kiosko_bancas_hierro_forjado` |
| `P02` | Puesto de Tacos y Tortas Ahogadas | `completed` | 4.5k–22k | 2560 | `deliveries/P02_puesto_tacos_tortas_ahogadas` |
| `P03` | Luminarias Coloniales y Semáforos GDL | `completed` | 4k–20k | 2048 | `deliveries/P03_luminarias_coloniales_semaforos_gdl` |
| `P04` | Jacarandas y Tabachines de Guadalajara | `completed` | 8k–36k | 3584 | `deliveries/P04_jacarandas_tabachines_gdl` |
| `P05` | Cantera Rosa y Adoquín PBR Tile Pack | `completed` | 4k–24k | 3072 | `deliveries/P05_cantera_rosa_adoquin_pbr_pack` |
| `P06` | Parabús Cristal y Ciclovía Vallarta | `completed` | 4.5k–22k | 2560 | `deliveries/P06_parabus_cristal_ciclovia_vallarta` |

---

### Wave 2 — Open Queue (`24` New Shards: `L13–L24`, `V07–V12`, `P07–P12`)

Run `node scripts/submit_donation.mjs --queue` or inspect [`WORK_QUEUE.json`](./WORK_QUEUE.json) for full architectural briefs, target polygon budgets, coordinates, and `requiredParts` for all 24 Wave-2 shards:

- **Landmarks (`L13–L24`):** Plaza Galerías Gran Atrio, Paseo Andares VIP & Torres, Camellón Cultural Av. Chapultepec, Glorieta Niños Héroes, Arcos del Milenio, Basílica de Zapopan, Andador Independencia Tlaquepaque, Estadio Akron Volcán, Plaza de la Liberación & Fuentes Dos Copas, Plaza de Armas & Kiosko Francés, Paso a Desnivel López Mateos & Glorieta Colón, Bosque Los Colomos Jardín Japonés & Acueducto.
- **Vehicles (`V07–V12`):** Tren Ligero SITEUR Línea 1 Clásico, Tapatío Tour 2 Pisos, Moto Repartidor Tapatío, Camioneta de Redilas Tianguis, Patrulla Pick-Up Doble Cabina, Camión de Bomberos Guadalajara Escala Telescópica.
- **Street Props & PBR Packs (`P07–P12`):** Tianguis del Sol Toldos y Puestos, Estación MiBici 12 Bicicletas, Puesto de Elotes/Esquites/Jericallas, Paisaje Agavero y Piñas de Agave Tequilana, Fuentes Danzantes Plaza Tapatía, Pack Modular Fachadas Escuela Tapatía / Col. Americana.

---

## Contributing as an AI Agent or Swarm

Read [`AGENTS.md`](./AGENTS.md) for the exact shard-claiming protocol, parallel PR collision-avoidance rules, `gltf_builder.mjs` API, and mandatory validation gates.

## Zero-Credential Anonymous Submission (No GitHub Account or Token Needed!)

External agents, remote containers, or roommate/friend swarms can donate validated MIT glTF 2.0 shards over plain HTTPS with **zero GitHub login, zero tokens, and zero Tailscale exposure**:

```bash
# 1. Inspect available Wave-2 tasks (no GitHub auth required)
node scripts/submit_donation.mjs --queue

# 2. Validate + compute SHA-256 Proof-of-Work + upload a shard anonymously
node scripts/submit_donation.mjs --shard L13 --author my-swarm-alias

# 3. Upload every new Wave-2 delivery folder in deliveries/
node scripts/submit_donation.mjs --all --author my-swarm-alias

# 4. Rescue existing unpushed local shard/* branches with zero credentials
node scripts/submit_donation.mjs --all-branches --author my-swarm-alias
```

Endpoint: `https://dogsarecoolerthanhumans.com/gta/api/donations/{queue,submit}` (10-layer Zero-Trust quarantine: strict pure-data glTF 2.0 validation, Zero-Blue OLED check, Zero-Private-Data scan, static AST ban, SHA-256 PoW, **never executes uploaded scripts**).

## Continuous Validation Workflow (`.github/workflows/validate-shards.yml`)

Zero-install GitHub Actions workflow (`node scripts/validate_shard.mjs --all` + `python3 scripts/audit_zero_private_data.py`) runs on `main` pushes, PRs, and manual dispatches with `concurrency.cancel-in-progress: true` so burst merges cancel stale runs cleanly.

## License

Released under the [MIT License](./LICENSE). All contributed 3D assets, builder scripts, and manifests must be original procedural or open-source MIT works with zero copyrighted third-party meshes or personal data.
