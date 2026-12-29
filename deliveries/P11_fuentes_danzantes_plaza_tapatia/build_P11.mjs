#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P11 — Fuentes Danzantes e Hito Plaza Tapatía
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Civic plaza fidelity (Plaza Tapatía Interactive Dancing Fountains & Heritage Pylon):
 *   - Inlaid_Cantera_Nozzle_Deck: Grounded 14 x 10 m geometric Guadalajara cantera & basalt
 *     flush fountain deck (Y = 0.000 m) with recessed linear drainage channels & corner planters
 *   - Bronze_Nozzle_Array: 4 x 6 grid (24 recessed cast-bronze dancing jet nozzles with brass
 *     collar grates & warm amber LED uplight rings flush in the plaza deck)
 *   - Sculpted_Jet_Plumes: Choreographed arched & vertical sculpted water-jet plumes rising
 *     symmetrically up to 4.2 m with warm golden-amber night uplighting & splash crown rings
 *   - Curved_Seating_Wall: Twin sculptural curved carved-cantera civic seating benches framing
 *     the North & South edges of the fountain court with recessed bronze armrest dividers
 *   - Heritage_Plaque_Pylon: Tall 5.1 m carved cantera & bronze Plaza Tapatía directional
 *     heritage milestone totem with warm illuminated crest & raised plaque medallion
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P11_fuentes_danzantes_plaza_tapatia.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildFuentesPlazaTapatia() {
  const scene = new GltfSceneBuilder("P11_Fuentes_Danzantes_Plaza_Tapatia");

  const matCantera = scene.addMaterial("Cantera_Plaza_Tapatia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matBasalt = scene.addMaterial("Basalto_Drenaje_Tapatia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.86,
  });
  const matBronze = scene.addMaterial("Bronce_Boquillas_Hito", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.85,
    roughnessFactor: 0.28,
  });
  const matWaterGlow = scene.addMaterial("Plumas_Agua_Ambar_Tapatia", {
    baseColorFactor: [0.96, 0.88, 0.70, 1],
    metallicFactor: 0.10,
    roughnessFactor: 0.14,
    emissiveFactor: [0.68, 0.42, 0.14],
  });
  const matFoliage = scene.addMaterial("Jardineras_Plaza_Tapatia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matAccentGlow = scene.addMaterial("LED_Ambar_Boquillas", {
    baseColorFactor: [1, 0.86, 0.48, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.56, 0.12],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCantera = hexToLinear("#D8C3A5");
  const colWarmStone = hexToLinear("#A88D6E");
  const colBasalt = hexToLinear("#5A524A");
  const colGold = hexToLinear("#E6B462");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Inlaid_Cantera_Nozzle_Deck (14 x 10 m flush deck + 4 corner planters, Y=0)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Inlaid_Cantera_Nozzle_Deck");
    const mbCantera = grp.addPrimitive(matCantera, "fountain_cantera_deck");
    const mbBasalt = grp.addPrimitive(matBasalt, "drainage_channels_and_inlays");
    const mbLeaf = grp.addPrimitive(matFoliage, "corner_planter_foliage");

    // Grounded outer plaza stone slab resting strictly at Y = 0.000 m
    mbBasalt.addBox(0, 0.07, 0, 13.8, 0.14, 9.8, colBasalt, { groundY: 0.0, aoStrength: 0.28 });
    // Main beveled cantera fountain court surface (Y = 0.14 -> 0.24 m)
    mbCantera.addBox(0, 0.19, 0, 13.2, 0.10, 9.2, colCantera, { groundY: 0.0, aoStrength: 0.24 });
    // Recessed volcanic-basalt perimeter water drainage grate channel surrounding nozzle court
    for (const sz of [-2.85, 2.85]) {
      mbBasalt.addBox(0, 0.245, sz, 9.2, 0.025, 0.36, colBasalt, { groundY: 0.24 });
    }
    for (const sx of [-4.45, 4.45]) {
      mbBasalt.addBox(sx, 0.245, 0, 0.36, 0.025, 5.7, colBasalt, { groundY: 0.24 });
    }
    // Geometric cantera tile grid inlay lines across fountain floor
    for (let x = -3.6; x <= 3.65; x += 1.44) {
      mbCantera.addBox(x, 0.244, 0, 0.06, 0.015, 5.4, colWarmStone, { groundY: 0.24 });
    }

    // 4 Sculpted integrated corner stone planter beds with trimmed jade shrubs
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = sx * 5.65, pz = sz * 3.75;
        mbCantera.addBox(px, 0.44, pz, 1.85, 0.42, 1.65, colWarmStone, { groundY: 0.24, aoStrength: 0.28 });
        mbLeaf.addSphere(px, 0.88, pz, 0.72, 0.48, 0.65, 7, 9, colJade, { groundY: 0.5 });
        mbLeaf.addSphere(px - sx * 0.22, 0.96, pz - sz * 0.15, 0.46, 0.38, 0.46, 6, 8, shadeColor(colJade, 1.18), { groundY: 0.5 });
      }
    }

    childNodes.push(scene.addNode({ name: "Inlaid_Cantera_Nozzle_Deck", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Bronze_Nozzle_Array (24 recessed bronze dancing-jet nozzle grates + LEDs)
  // -------------------------------------------------------------------------
  const nozzleCoords = [];
  {
    const grp = scene.createMeshGroup("Bronze_Nozzle_Array");
    const mbBronze = grp.addPrimitive(matBronze, "bronze_nozzle_grates");
    const mbGlow = grp.addPrimitive(matAccentGlow, "nozzle_led_rings");

    for (let ix = 0; ix < 6; ix++) {
      const nx = -3.6 + ix * 1.44;
      for (let iz = 0; iz < 4; iz++) {
        const nz = -1.95 + iz * 1.30;
        nozzleCoords.push([nx, nz, ix, iz]);
        // Flush cast-bronze slotted nozzle collar & central brass jet tip
        mbBronze.addRing(nx, 0.24, nz, 0.14, 0.24, 0.03, 14, colWarmStone, { groundY: 0.24 });
        mbBronze.addCylinder(nx, 0.24, nz, 0.055, 0.038, 0.08, 10, colGold, { groundY: 0.24 });
        // Warm recessed amber LED uplight ring illuminating each water plume
        mbGlow.addRing(nx, 0.255, nz, 0.09, 0.14, 0.02, 12, colOrange, { groundY: 0.24, aoStrength: 0.04 });
      }
    }

    childNodes.push(scene.addNode({ name: "Bronze_Nozzle_Array", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Sculpted_Jet_Plumes (Choreographed vertical & arched dancing water jets!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sculpted_Jet_Plumes");
    const mbWater = grp.addPrimitive(matWaterGlow, "dancing_water_jet_plumes");

    for (const [nx, nz, ix, iz] of nozzleCoords) {
      const isInner = (ix === 2 || ix === 3) && (iz === 1 || iz === 2);
      const isMid = ix >= 1 && ix <= 4;
      const h = isInner ? 3.85 : isMid ? 2.55 : 1.55;

      // Sculpted aerated vertical dancing water plume with tapered foaming crown & splash ring
      mbWater.addLathe(
        nx, 0.30, nz,
        [
          [0.045, 0.0],
          [0.072, h * 0.35],
          [0.095, h * 0.72],
          [0.145, h * 0.90],
          [0.090, h * 0.98],
          [0.0, h],
        ],
        12,
        colGold,
        { groundY: 0.30, aoStrength: 0.08 }
      );
      // Concentric splash ripple ring at base of active plume
      mbWater.addRing(nx, 0.26, nz, 0.20, 0.30, 0.025, 14, colCantera, { groundY: 0.24, aoStrength: 0.08 });
    }

    // 4 Sweeping choreographed parabolic water-jet arcs crossing cleanly over the central court!
    for (const [x0, z0, x1, z1, peak] of [
      [-3.6, -1.95, 0.0, 0.0, 3.2],
      [3.6, -1.95, 0.0, 0.0, 3.2],
      [-3.6, 1.95, 0.0, 0.0, 3.2],
      [3.6, 1.95, 0.0, 0.0, 3.2],
    ]) {
      const pts = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        pts.push([x0 + (x1 - x0) * t, 0.30 + peak * Math.sin(Math.PI * t), z0 + (z1 - z0) * t]);
      }
      mbWater.addTube(pts, 0.055, 7, colGold, { groundY: 0.30, aoStrength: 0.06 });
    }

    childNodes.push(scene.addNode({ name: "Sculpted_Jet_Plumes", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Curved_Seating_Wall (Twin sculpted curved cantera civic benches)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Curved_Seating_Wall");
    const mbStone = grp.addPrimitive(matCantera, "curved_cantera_benches");
    const mbBronze = grp.addPrimitive(matBronze, "bench_bronze_armrests");

    // Two graceful curved stone amphitheater-style seating walls framing North (-Z) & South (+Z) court edges
    for (const side of [-1, 1]) {
      const segs = 12;
      const rCurve = 12.5;
      const zOrigin = -side * 8.6;
      for (let s = 0; s < segs; s++) {
        const a = -0.34 + (0.68 * (s + 0.5)) / segs;
        const bx = rCurve * Math.sin(a);
        const bz = zOrigin + side * rCurve * Math.cos(a);
        const yaw = side > 0 ? a : -a;
        mbStone.addBox(bx, 0.44, bz, 0.86, 0.42, 0.72, colCantera, { yaw, groundY: 0.24, aoStrength: 0.26 });
        mbStone.addBox(bx, 0.68, bz, 0.90, 0.08, 0.78, shadeColor(colCantera, 1.06), { yaw, groundY: 0.24 });
        if (s % 3 === 1) {
          mbBronze.addBox(bx, 0.76, bz, 0.06, 0.14, 0.62, colGold, { yaw, groundY: 0.65 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Curved_Seating_Wall", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Heritage_Plaque_Pylon (5.1 m Plaza Tapatía bronze & stone milestone totem)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Heritage_Plaque_Pylon");
    const mbStone = grp.addPrimitive(matCantera, "heritage_pylon_stone");
    const mbBronze = grp.addPrimitive(matBronze, "heritage_plaque_and_crest");
    const mbGlow = grp.addPrimitive(matAccentGlow, "pylon_crown_lantern");

    const px = -5.85, pz = 0.0;
    // Stepped octagonal stone milestone plinth & tapered fluted obelisk pylon (Y = 0.24 -> 5.10 m)
    mbStone.addLathe(px, 0.24, pz, [[0.88, 0.0], [0.88, 0.34], [0.68, 0.42], [0.62, 1.05]], 8, colWarmStone, {
      phase: Math.PI / 8,
      groundY: 0.24,
    });
    mbStone.addCylinder(px, 1.28, pz, 0.48, 0.34, 3.15, 16, colCantera, {
      flutes: 8,
      fluteDepth: 0.065,
      groundY: 1.0,
    });
    mbBronze.addLathe(px, 4.42, pz, [[0.46, 0.0], [0.54, 0.18], [0.30, 0.42], [0.06, 0.72]], 12, colGold, { groundY: 4.0 });
    mbGlow.addRing(px, 4.46, pz, 0.36, 0.48, 0.12, 16, colOrange, { groundY: 4.0, aoStrength: 0.04 });

    // Raised bronze Plaza Tapatía heritage directional plaque & Guadalajara coat-of-arms medallion
    mbBronze.addBox(px + 0.44, 2.25, pz, 0.12, 1.15, 0.72, colBasalt, { groundY: 1.5 });
    mbBronze.addBox(px + 0.52, 2.25, pz, 0.04, 0.92, 0.56, colGold, { groundY: 1.5 });
    mbBronze.addSphere(px + 0.50, 3.35, pz, 0.12, 0.34, 0.34, 7, 10, colGold, { groundY: 2.5 });

    childNodes.push(scene.addNode({ name: "Heritage_Plaque_Pylon", mesh: grp.index }));
  }

  scene.addNode({
    name: "PlazaTapatia_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P11",
      location: "Plaza Tapatía, Centro Histórico de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P11",
    title: "Fuentes Danzantes e Hito Plaza Tapatía",
    category: "prop_pbr",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "P11_fuentes_danzantes_plaza_tapatia.glb",
    builderScript: "build_P11.mjs",
    lat: 20.677,
    lon: -103.3422,
    catedralOffsetM: [551.0, 0.0, -31.0],
    yawDeg: 0.0,
    dimensionsM: { widthX: 14.0, heightY: 5.2, depthZ: 10.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "PlazaTapatia_Root",
      "Inlaid_Cantera_Nozzle_Deck",
      "Bronze_Nozzle_Array",
      "Sculpted_Jet_Plumes",
      "Curved_Seating_Wall",
      "Heritage_Plaque_Pylon",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P11_fuentes_danzantes_plaza_tapatia.glb:", JSON.stringify(stats));
}

buildFuentesPlazaTapatia();
