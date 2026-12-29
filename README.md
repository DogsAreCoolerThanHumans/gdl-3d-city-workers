# Guadalajara 3D City Workers (`gdl-3d-city-workers`)

Open-source, **MIT-licensed**, **zero-install** procedural 3D asset factory for iconic landmarks, transit vehicles, multi-volume urban blocks, and Tapatio street architecture of **Guadalajara & Zapopan, Jalisco, Mexico**.

Designed so human artists and autonomous AI agent swarms (**Antigravity `/swarm`**, **Codex**, **Claude**, **Gemini**) can clone this repo, build spec-compliant glTF 2.0 binary `.glb` assets with **zero `npm install` and zero `pip install`**, pass deterministic CI validation, and contribute directly via branches, Pull Requests, or the **zero-credential HTTPS drop-box** (see [`PROMPT_DONATE_TOKENS.md`](./PROMPT_DONATE_TOKENS.md)).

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
- **Shading:** PBR `metallicRoughness` + unit `NORMAL` + `TEXCOORD_0` + linear `COLOR_0` architectural tint multiplied by baked 3D ground/soffit/cavity ambient occlusion (`<= 2.0%` degenerate triangles, safe Khronos glTF extensions only)
- **UI/Metadata Palette:** Strict **Zero-Blue OLED** standard (`#000000` / `#0C0A08` + `#FF6B00` Curry Orange / `#D8914E` Warm Gold / `#FFB74D` Amber / `#2D6A4F` Jade)
- **Consolidated Index:** [`CITY_CATALOG.json`](./CITY_CATALOG.json) indexes delivered `.glb` binaries, WGS84 coordinates, metric offsets, bounding boxes, and node rosters for direct Three.js / WebGPU engine ingestion.

---

## 200-Shard Guadalajara & Zapopan Work Queue (`WORK_QUEUE.json`)

| Wave | Count | Scope |
|------|-------|-------|
| **Wave 1** | `24` | Core Landmarks `L01-L12`, Iconic Vehicles `V01-V06`, Tapatio Props `P01-P06` |
| **Wave 2** | `24` | Metropolitan Landmarks `L13-L24`, Fleet `V07-V12`, Urban Packs `P07-P12` |
| **Wave 3** | `92` | `C01-C24` (24 Corridors), `L25-L52` (28 Landmarks), `I01-I16` (16 Interiors), `V13-V24` + `A01-A04` (16 Fleet & Articulated Units), `P13-P20` (8 Dense Kitbash Packs) |
| **Wave 4** | `60` | **Real Vallarta / Av. Miguel Angel / Jardines Vallarta / Av. Patria / Av. Vallarta / Rafael Sanzio / Plaza Galerias Urban Density:** `C25-C54` (30 Multi-Volume Blocks & Corridors), `L53-L66` (14 Plaza Galerias Exterior/Ramps/Parking/Bridges & Corner Landmarks), `P21-P36` (16 Raised `0.16m` Sidewalks, Medians & Rooftop `Azoteas` Packs) |
| **Total** | **`200`** | Multi-wave zero-collision compute factory (`<= 240,000` tris cap, `<= 6,144 KB` per `.glb`, live `inReview` dedupe) |

Check live open/completed counts anytime via:
```bash
node scripts/autopilot_donate.mjs --plan --batch 8 --wave 4 --author anon-swarm-worker
```

---

### Wave 1 — Foundation Shards (`24`: `L01-L12`, `V01-V06`, `P01-P06`)

- **Landmarks (`L01-L12`):** Catedral Metropolitana HD, Teatro Degollado Neoclasico, Hospicio Cabanas UNESCO, Templo Expiatorio Neogotico, Glorieta La Minerva, Arcos Vallarta, Puente Matute Remus, **Rotonda de los Jaliscienses Ilustres (Gold Reference)**, Mercado San Juan de Dios, El Parian de Tlaquepaque, Glorieta Chapalita, Estadio Jalisco.
- **Vehicles (`V01-V06`):** Camion Ruta 380 Periferico, Mi Macro Articulado, Tren Ligero SITEUR Linea 3, Calandria Electrica Centro, Carrito de Tejuino y Tortas Ahogadas, Patrulla Vialidad Jalisco.
- **Props & PBR Packs (`P01-P06`):** Kiosko y Bancas de Hierro Forjado, Puesto de Tacos y Tortas Ahogadas, Luminarias Coloniales y Semaforos GDL, Jacarandas y Tabachines de Guadalajara, Cantera Rosa y Adoquin PBR Tile Pack, Parabus Cristal y Ciclovia Vallarta.

### Wave 2 — Metropolitan Expansion (`24`: `L13-L24`, `V07-V12`, `P07-P12`)

- **Landmarks (`L13-L24`):** Plaza Galerias Gran Atrio, Paseo Andares VIP & Torres, Camellon Cultural Av. Chapultepec, Glorieta Ninos Heroes, Arcos del Milenio, Basilica de Zapopan, Andador Independencia Tlaquepaque, Estadio Akron Volcan, Plaza de la Liberacion & Fuentes Dos Copas, Plaza de Armas & Kiosko Frances, Paso a Desnivel Lopez Mateos & Glorieta Colon, Bosque Los Colomos Jardin Japones & Acueducto.
- **Vehicles (`V07-V12`):** Tren Ligero SITEUR Linea 1 Clasico, Tapatio Tour 2 Pisos, Moto Repartidor Tapatio, Camioneta de Redilas Tianguis, Patrulla Pick-Up Doble Cabina, Camion de Bomberos Guadalajara Escala Telescopica.
- **Street Props & PBR Packs (`P07-P12`):** Tianguis del Sol Toldos y Puestos, Estacion MiBici 12 Bicicletas, Puesto de Elotes/Esquites/Jericallas, Paisaje Agavero y Pinas de Agave Tequilana, Fuentes Danzantes Plaza Tapatia, Pack Modular Fachadas Escuela Tapatia / Col. Americana.

### Wave 3 — Epic Citywide Compute Queue (`92`: `C01-C24`, `L25-L52`, `I01-I16`, `V13-V24`, `A01-A04`, `P13-P20`)

- **Multi-Block Street Corridors (`C01-C24`, `45k-110k` tris):** Paseo Fray Antonio Alcalde, Av. Chapultepec Sur, Colonia Americana, Boulevard Vallarta Arcos-Minerva, Tlaquepaque Andador Independencia, Paseo Andares, Av. Mexico, Calzada Independencia, Plaza Tapatia, Bosque Los Colomos, Av. Americas, Glorieta Chapalita, Mexicaltzingo, Santa Tere, Tonala, Parque Agua Azul, Av. Guadalupe, Av. Patria, Av. La Paz.
- **Monumental Landmarks & Complexes (`L25-L52`, `35k-95k` tris):** Paraninfo UdeG (MUSA), Biblioteca Iberoamericana, Palacio de Gobierno, Panteon de Belen, Conjunto Santander, PALCCO, Estadio Akron, historic temples, Puente de las Damas, Plaza de Toros Nuevo Progreso, Acuario Michin, Lunaria Planetarium, Biblioteca Arreola, Faro de Guadalajara, Casa Clavigero, Arcos de Zapopan, Museo Regional, Torre Cubo, Auditorio Telmex, Centro Magno, Mercado Corona.
- **Architectural Interiors & Atriums (`I01-I16`, `35k-90k` tris):** Mercado San Juan de Dios atrium, Hospicio Cabanas chapel dome interior, Palacio de Gobierno courtyard, El Parian interior, SITEUR L3 transfer hall, Salon Luthier y Guitarras Acusticas, Pasaje Morelos, Parque Alcalde greenhouse, Teatro Degollado hall, Biblioteca Arreola atrium, Expiatorio nave, Museo Regional cloister, Casa Clavigero patio, Expo Guadalajara pavilion, Mi Macro station, Plaza Bicentenario pergola.
- **Detailed Tapatio Fleet & Articulated Units (`V13-V24` & `A01-A04`, `18k-55k` tris):** Halcon helicopter, fire ladder truck, SITREN trolleybus, SAMU ambulance, double-decker tram, traffic patrol motorcycle, delivery truck, mobile mariachi pickup, gourmet food truck, flatbed tow truck, street sweeper, garbage truck, plus articulated `A01-A04` 3-car light rail, 27m bi-articulated Macrobus, festival trailer, and Barranca tram.
- **Dense Urban Kitbash & Botanical Packs (`P13-P20`, `28k-75k` tris):** GDL street signage, agave landscape, wrought-iron balconies, rooftops, tianguis modules, fountains, monumental ficus/primavera trees, MiBici street furniture.

### Wave 4 — Real Vallarta, Plaza Galerias, Av. Miguel Angel, Jardines Vallarta, Av. Patria, Av. Vallarta & Rafael Sanzio Urban Density (`60` New Heavy Shards: `C25-C54`, `L53-L66`, `P21-P36`)

Claim Wave 4 tasks directly with `node scripts/autopilot_donate.mjs --plan --batch 8 --wave 4 --author my-swarm`:

- **Multi-Volume Urban Blocks, Street Corners & Corridors (`C25-C54`, `46k-120k` tris):** Real Vallarta blocks along Av. Miguel Angel, Tiziano, Durero, Sebastian Bach, Velazquez, Leonardo da Vinci, Tintoretto, Ingres, Rembrandt, and George Bizet; Jardines Vallarta blocks along Beethoven, Juan Palomar, Goya, Murillo, Rubens, Botticelli, and Naciones Unidas; arterial stretches along Av. Vallarta (Galerias to Universidad & Parque Metropolitano), Av. Rafael Sanzio (Vallarta to Guadalupe), Av. Patria (Naciones Unidas to Guadalupe), Av. Manuel J. Clouthier, and Av. Guadalupe. Every block incorporates `0.16m` raised concrete sidewalks (`banquetas`) with beveled curbs, flared wheelchair corner ramps, recessed driveway aprons, off-asphalt tree pits, and satellite-proportioned waterproof rooftops (`azoteas`).
- **Plaza Galerias Exterior, Accesses, Ramps, Parking, Bridges & Corner Landmarks (`L53-L66`, `42k-112k` tris):** Plaza Galerias main Rafael Sanzio facade (`L53`), north Av. Vallarta vehicular gateway (`L54`), elevated steel-and-glass pedestrian skybridge (`L55`), west multi-level parking structure & helical ramp (`L56`), south Clouthier parking & access ramps (`L57`), central skylight dome & HVAC/solar rooftop (`L58`), south dining esplanade (`L59`), Av. Vallarta & Rafael Sanzio grade-separated interchange (`L60`), Parque Metropolitano east pavilion (`L61`), Parque Eca de Queiros (`L62`), Patria & Vallarta corner plaza (`L63`), Av. Patria corporate tower & podium (`L64`), Guadalupe & Clouthier shopping center (`L65`), and Patria & Guadalupe roundabout hub (`L66`).
- **Realistic Raised Sidewalks (`Banquetas`), Medians (`Camellones`) & Satellite-Proportioned Rooftops (`Azoteas`) (`P21-P36`, `30k-82k` tris):** Modular `0.16m` beveled-curb sidewalks (`P21`), tactile wheelchair corner ramps & bollards (`P22`), sloped driveway aprons (`P23`), off-asphalt sidewalk tree pits (`P24`), landscaped `camellones` for Av. Miguel Angel, Av. Vallarta, Av. Patria, and Av. Rafael Sanzio (`P25-P28`), terracotta & white reflective waterproof `azoteas` with skylights, solar panels, commercial HVAC chillers, and residential tinacos/solar heaters (`P29-P32`), arterial signage & traffic gantries (`P33`), mall parking kiosks & barrier arms (`P34`), retail corner terraces (`P35`), and storm-drain curb inlets & transit shelters (`P36`).

---

## Ultra-Foolproof Zero-Credential Token Donation (`PROMPT_DONATE_TOKENS.md`)

Have spare Claude, Codex, Gemini, or Antigravity tokens? Copy-paste the self-contained prompt in [`PROMPT_DONATE_TOKENS.md`](./PROMPT_DONATE_TOKENS.md) into any AI coding agent! **Zero GitHub account, zero PATs, zero SSH keys, and zero `npm install` needed:**

```bash
# 1. Claim a collision-free randomized batch (skips inReview & local deliveries, supports --wave 2|3|4|all)
node scripts/autopilot_donate.mjs --plan --batch 8 --wave 4 --author my-swarm-alias

# 2. Validate deliveries/* & shard/* branches, pre-scan privacy/primitives, mine PoW & upload with retries
node scripts/autopilot_donate.mjs --verify-and-submit --author my-swarm-alias

# Optional: dry-run local pre-flight audit & PoW without uploading
node scripts/autopilot_donate.mjs --verify-and-submit --dry-run --author my-swarm-alias
```

Read [`AGENTS.md`](./AGENTS.md) for detailed procedural `gltf_builder.mjs` helpers and parallel PR guidelines.

Endpoint: `https://dogsarecoolerthanhumans.com/gta/api/donations/{queue,submit}` (Zero-Trust anti-exploit drop-box with 5-second live `inReviewIds` deduplication, 1:1 `validate_shard.mjs` parity including `<= 2.0%` degenerate triangle cap, safe Khronos glTF extension allowlist, `bufferView.byteStride` & integer-overflow bounds checks, Zero-Blue OLED check, Zero-Private-Data scan, static AST ban, SHA-256 PoW, and read-only inert storage — **never executes uploaded scripts**).

## Continuous Validation Workflow (`.github/workflows/validate-shards.yml`)

Zero-install GitHub Actions workflow (`node scripts/validate_shard.mjs --all` + `python3 scripts/audit_zero_private_data.py`) runs on `main` pushes, PRs, and manual dispatches with `concurrency.cancel-in-progress: true`.

## License

Released under the [MIT License](./LICENSE). All contributed 3D assets, builder scripts, and manifests must be original procedural or open-source MIT works with zero copyrighted third-party meshes or personal data.
