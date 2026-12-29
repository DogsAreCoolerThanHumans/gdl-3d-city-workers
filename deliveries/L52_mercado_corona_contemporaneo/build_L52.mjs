#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L52 — Mercado Corona Contemporáneo Centro Histórico
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L52_mercado_corona_contemporaneo.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildMercadoCorona() {
  const scene = new GltfSceneBuilder("L52_Mercado_Corona_Contemporaneo");

  const matLimestone = scene.addMaterial("Cantera_Contemporanea_Corona", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matTerracotta = scene.addMaterial("Celosia_Terracota_Corona", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.70,
  });
  const matSteel = scene.addMaterial("Acero_Oscuro_Corona", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.76,
    roughnessFactor: 0.36,
  });
  const matBronze = scene.addMaterial("Bronce_Celosia_Corona", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.28,
  });
  const matGlass = scene.addMaterial("Cristal_Torres_Corona", {
    baseColorFactor: [0.88, 0.86, 0.78, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matGarden = scene.addMaterial("Jardin_Vertical_Corona", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.86,
  });
  const matGlow = scene.addMaterial("Senaletica_Ambar_Corona", {
    baseColorFactor: [1, 0.86, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.52, 0.08],
  });

  const colIvory = hexToLinear("#EAE0D2");
  const colTerra = hexToLinear("#C86A3B");
  const colDark = hexToLinear("#3A3632");
  const colOrange = hexToLinear("#FF6B00");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#45875A");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  const W = 58.0; // Main market block (-29..+29 X, -29..+29 Z)
  const hw = W * 0.5;

  // -------------------------------------------------------------------------
  // 1. Hidalgo_Cantera_Plinth (68 x 68 m grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Hidalgo_Cantera_Plinth");
    const mb = grp.addPrimitive(matLimestone, "hidalgo_cantera_plinth");

    mb.addBox(0, 0.14, 0, 68.0, 0.28, 68.0, shadeColor(colIvory, 0.86), { groundY: 0.0, aoStrength: 0.26 });
    mb.addBox(0, 0.52, 0, 62.0, 0.48, 62.0, colIvory, { groundY: 0.0, aoStrength: 0.28 });
    // Ceremonial stepped entry stoops on all 4 Centro Histórico street sides
    for (let s = 0; s < 3; s++) {
      const sy = 0.34 + s * 0.16;
      const off = 32.0 - s * 0.55;
      mb.addBox(0, sy, off, 24.0 - s, 0.16, 0.72, colIvory, { groundY: 0.0 });
      mb.addBox(0, sy, -off, 24.0 - s, 0.16, 0.72, colIvory, { groundY: 0.0 });
      mb.addBox(off, sy, 0, 0.72, 0.16, 24.0 - s, colIvory, { groundY: 0.0 });
      mb.addBox(-off, sy, 0, 0.72, 0.16, 24.0 - s, colIvory, { groundY: 0.0 });
    }
    // Perimeter stone protective bollards around Av. Hidalgo sidewalk
    for (let x = -30; x <= 30; x += 6) {
      for (const sz of [-33.2, 33.2]) {
        mb.addCylinder(x, 0.28, sz, 0.15, 0.13, 0.92, 10, colDark, { groundY: 0.28 });
      }
    }

    childNodes.push(scene.addNode({ name: "Hidalgo_Cantera_Plinth", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Double_Height_Market_Arcade (Grand contemporary 4-sided colonnade!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Double_Height_Market_Arcade");
    const mbStone = grp.addPrimitive(matLimestone, "double_height_colonnade");
    const mbDark = grp.addPrimitive(matSteel, "recessed_market_core");

    // Recessed shadowed multi-level market hall interior core (Y = 0.76 -> 22.8 m)
    mbDark.addBox(0, 11.8, 0, 48.0, 22.0, 48.0, shadeColor(colDark, 0.88), { groundY: 0.76 });
    // Continuous monumental double-height arcade rows along all 4 sides using high-density addArcadeRow!
    mbStone.addArcadeRow(0, 0.76, hw - 0.6, 10, 5.2, 8.6, 1.35, 0.85, colIvory, { segs: 14, groundY: 0.76 });
    mbStone.addArcadeRow(0, 0.76, -hw + 0.6, 10, 5.2, 8.6, 1.35, 0.85, colIvory, { yaw: Math.PI, segs: 14, groundY: 0.76 });
    mbStone.addArcadeRow(hw - 0.6, 0.76, 0, 10, 5.2, 8.6, 1.35, 0.85, colIvory, { yaw: Math.PI * 0.5, segs: 14, groundY: 0.76 });
    mbStone.addArcadeRow(-hw + 0.6, 0.76, 0, 10, 5.2, 8.6, 1.35, 0.85, colIvory, { yaw: -Math.PI * 0.5, segs: 14, groundY: 0.76 });

    // Horizontal structural limestone floor deck bands (Levels 2, 3, 4 & roof cornice)
    for (const fy of [9.6, 14.2, 18.8, 23.0]) {
      mbStone.addBox(0, fy, 0, W + 1.4, 0.62, W + 1.4, colIvory, { groundY: 0.76 });
      mbStone.addCorniceProfile(0, fy - 0.30, 0, 0, 0.55, null, shadeColor(colIvory, 1.04), {
        wrapRect: [W + 1.2, W + 1.2],
        height: 0.60,
        groundY: fy - 0.5,
      });
    }

    childNodes.push(scene.addNode({ name: "Double_Height_Market_Arcade", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Perforated_Terracotta_Louvers (Signature rhythmic sun-screen fins!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Perforated_Terracotta_Louvers");
    const mbTerra = grp.addPrimitive(matTerracotta, "terracotta_sunscreen_louvers");
    const mbBronze = grp.addPrimitive(matBronze, "bronze_louver_frames");

    // Dense contemporary terracotta & bronze vertical sun-breaker louvers wrapping Levels 2–4 (Y = 9.9..22.7 m)!
    const levels = [[9.9, 13.9], [14.5, 18.5], [19.1, 22.7]];
    for (const [y0, y1] of levels) {
      const ym = (y0 + y1) * 0.5, h = y1 - y0;
      for (const side of [-1, 1]) {
        // North & South facade terracotta louver arrays (leave central garden balcony cutout open)
        for (let i = -18; i <= 18; i++) {
          if (Math.abs(i) <= 4) continue;
          const lx = i * 1.38;
          const isBronze = Math.abs(i) % 5 === 0;
          (isBronze ? mbBronze : mbTerra).addBox(lx, ym, side * (hw + 0.15), 0.18, h, 0.78, isBronze ? colGold : colTerra, {
            groundY: y0,
          });
        }
        // West & East facade louver arrays
        for (let j = -18; j <= 18; j++) {
          if (Math.abs(j) <= 4) continue;
          const lz = j * 1.38;
          const isBronze = Math.abs(j) % 5 === 0;
          (isBronze ? mbBronze : mbTerra).addBox(side * (hw + 0.15), ym, lz, 0.78, h, 0.18, isBronze ? colGold : colTerra, {
            groundY: y0,
          });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Perforated_Terracotta_Louvers", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Vertical_Garden_Balconies (Stepped living green terraces on all 4 facades!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Vertical_Garden_Balconies");
    const mbStone = grp.addPrimitive(matLimestone, "garden_balcony_planters");
    const mbLeaf = grp.addPrimitive(matGarden, "vertical_garden_foliage");
    const mbRail = grp.addPrimitive(matSteel, "balcony_guardrails");

    // Central stepped urban garden balcony courts cut into all 4 facades at Y = 9.9, 14.5 & 19.1 m!
    for (const fy of [9.9, 14.5, 19.1]) {
      const span = 12.6 - (fy - 9.9) * 0.25;
      for (const [cx, cz, yaw] of [
        [0, hw + 0.95, 0],
        [0, -hw - 0.95, Math.PI],
        [hw + 0.95, 0, Math.PI * 0.5],
        [-hw - 0.95, 0, -Math.PI * 0.5],
      ]) {
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const toW = (lx, ly, lz) => [cx + lx * c + lz * s, ly, cz - lx * s + lz * c];
        mbStone.addBox(cx, fy + 0.45, cz, span, 0.90, 2.2, colIvory, { yaw, groundY: fy });
        mbRail.addBox(cx, fy + 1.15, cz, span, 0.10, 2.3, colDark, { yaw, groundY: fy });
        // Lush cascading hanging vertical-garden shrubs along each terrace planter!
        for (let k = -4; k <= 4; k++) {
          const [gx, gy, gz] = toW(k * (span / 9.5), fy + 1.25, 0.25);
          mbLeaf.addSphere(gx, gy, gz, 0.72, 0.58, 0.72, 7, 9, Math.abs(k) % 2 === 0 ? colJade : colJadeLight, { groundY: fy });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Vertical_Garden_Balconies", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Corner_Glass_Stair_Towers (4 glowing corner circulation glass towers!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Corner_Glass_Stair_Towers");
    const mbSteel = grp.addPrimitive(matSteel, "stair_tower_steel_frames");
    const mbGlass = grp.addPrimitive(matGlass, "stair_tower_curtain_glass");
    const mbGlow = grp.addPrimitive(matGlow, "stair_tower_interior_glow");

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tx = sx * (hw - 0.2), tz = sz * (hw - 0.2);
        // Glass curtain-wall tower shaft rising from Y = 0.76 -> 26.2 m
        mbGlass.addBox(tx, 13.5, tz, 6.2, 25.4, 6.2, colIvory, { groundY: 0.76 });
        mbGlow.addBox(tx, 13.5, tz, 4.4, 23.6, 4.4, shadeColor(colAmber, 0.58), { groundY: 0.76, aoStrength: 0.08 });
        // Corner dark-steel vertical mullions & stepped zig-zag stair flight landings inside glass!
        for (const cx of [-3.15, 3.15]) {
          for (const cz of [-3.15, 3.15]) {
            mbSteel.addBox(tx + cx, 13.6, tz + cz, 0.34, 25.8, 0.34, colDark, { groundY: 0.76 });
          }
        }
        for (let lv = 0; lv < 7; lv++) {
          const ly = 3.6 + lv * 3.4;
          mbSteel.addBox(tx, ly, tz, 6.45, 0.22, 6.45, colDark, { groundY: 0.76 });
        }
        // Sculpted cantilevered roof hood cap crowning each glass tower
        mbSteel.addBox(tx, 26.45, tz, 7.0, 0.55, 7.0, colDark, { groundY: 24.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Corner_Glass_Stair_Towers", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Sawtooth_Skylight_Roof (Iconic North-lit sawtooth skylight monitor bays!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sawtooth_Skylight_Roof");
    const mbSteel = grp.addPrimitive(matSteel, "sawtooth_roof_trusses");
    const mbGlass = grp.addPrimitive(matGlass, "sawtooth_clerestory_glass");
    const mbTerra = grp.addPrimitive(matTerracotta, "sawtooth_sloped_roof_decks");

    const baseY = 23.3;
    const bays = 6;
    const baySpan = 48.0 / bays; // 8.0 m per sawtooth bay
    const peakH = 4.4; // Tops out at Y = 27.7 m (matching 28 m target!)

    for (let b = 0; b < bays; b++) {
      const z0 = -24.0 + b * baySpan;
      const z1 = z0 + baySpan;
      // Vertical glazed North-facing clerestory monitor strip
      mbGlass.addFlatQuad([-24.0, baseY, z0], [24.0, baseY, z0], [24.0, baseY + peakH, z0], [-24.0, baseY + peakH, z0], colIvory, {
        groundY: baseY,
      });
      // Sloped terracotta-clad acoustic sawtooth roof plane descending to z1
      mbTerra.addFlatQuad([-24.0, baseY + peakH, z0], [24.0, baseY + peakH, z0], [24.0, baseY, z1], [-24.0, baseY, z1], colTerra, {
        groundY: baseY,
      });
      // 9 Exposed steel sawtooth triangular truss ribs per bay
      for (let r = -4; r <= 4; r++) {
        const rx = r * 5.8;
        mbSteel.addTube([[rx, baseY, z0], [rx, baseY + peakH, z0], [rx, baseY, z1]], 0.22, 6, colDark, { groundY: baseY });
      }
    }

    childNodes.push(scene.addNode({ name: "Sawtooth_Skylight_Roof", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Flower_Stall_Front_Porch (Vibrant Av. Hidalgo flower & fonda porch!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Flower_Stall_Front_Porch");
    const mbSteel = grp.addPrimitive(matSteel, "flower_porch_canopy");
    const mbFlower = grp.addPrimitive(matTerracotta, "vibrant_flower_buckets");
    const mbLeaf = grp.addPrimitive(matGarden, "porch_foliage_and_trees");

    // 14 Vibrant traditional Mercado Corona flower & fonda stalls lining South & West porches (Z = +30.6 & X = -30.6)
    const bloomCols = [colOrange, colAmber, colTerra, colIvory, colGold];
    for (let i = 0; i < 10; i++) {
      const fx = -22.5 + i * 5.0;
      if (Math.abs(fx) < 4.0) continue;
      mbSteel.addBox(fx, 1.18, 30.6, 3.6, 0.84, 1.35, colDark, { groundY: 0.76 });
      for (let b = 0; b < 8; b++) {
        const bx = fx - 1.45 + b * 0.42;
        mbSteel.addCylinder(bx, 1.60, 30.6, 0.13, 0.16, 0.34, 12, colGold, { groundY: 1.5 });
        mbFlower.addSphere(bx, 2.02, 30.6, 0.20, 0.18, 0.20, 8, 10, bloomCols[(i + b) % bloomCols.length], { groundY: 1.5 });
      }
    }
    // Flanking urban avenue laurel & tabachin trees on all 4 Centro Histórico corner plazas!
    mbLeaf.addTreeCluster(-26.5, 0.28, 31.8, 3, 3.2, 7.6, colDark, colJade, { seed: 5201, planter: true, canopyLatSegs: 8, canopyLonSegs: 10 });
    mbLeaf.addTreeCluster(26.5, 0.28, 31.8, 3, 3.2, 7.6, colDark, colJadeLight, { seed: 5202, planter: true, canopyLatSegs: 8, canopyLonSegs: 10 });
    mbLeaf.addTreeCluster(-26.5, 0.28, -31.8, 2, 2.8, 7.4, colDark, colOrange, { seed: 5203, planter: true, canopyLatSegs: 8, canopyLonSegs: 10 });
    mbLeaf.addTreeCluster(26.5, 0.28, -31.8, 2, 2.8, 7.4, colDark, colJade, { seed: 5204, planter: true, canopyLatSegs: 8, canopyLonSegs: 10 });

    childNodes.push(scene.addNode({ name: "Flower_Stall_Front_Porch", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Market_Sign_Fascia (Illuminated MERCADO CORONA marquee & uplights)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Market_Sign_Fascia");
    const mbDark = grp.addPrimitive(matSteel, "sign_fascia_backing");
    const mbGlow = grp.addPrimitive(matGlow, "illuminated_mercado_corona_letters");

    for (const [cx, cz, yaw] of [[0, hw + 0.85, 0], [0, -hw - 0.85, Math.PI]]) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const toW = (lx, ly, lz) => [cx + lx * c + lz * s, ly, cz - lx * s + lz * c];
      // Sculpted dark-steel architectural sign band above double-height arcade (Y = 9.8 m)
      mbDark.addBox(cx, 9.8, cz, 22.0, 2.2, 0.65, colDark, { yaw, groundY: 9.0 });
      // 13 Bold glowing Curry-Orange block letter modules spelling MERCADO CORONA silhouette
      for (let i = -6; i <= 6; i++) {
        if (i === 0) continue;
        const [bx, by, bz] = toW(i * 1.45, 9.8, 0.38);
        mbGlow.addBox(bx, by, bz, 0.96, 1.32, 0.16, colOrange, { yaw, groundY: 9.0, aoStrength: 0.04 });
      }
      // Linear warm LED cornice wash strip illuminating the double-height arcade soffit
      const [sx, sy, sz] = toW(0, 8.85, 0.20);
      mbGlow.addBox(sx, sy, sz, 48.0, 0.18, 0.22, colAmber, { yaw, groundY: 8.5, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Warm_Market_Sign_Fascia", mesh: grp.index }));
  }

  scene.addNode({
    name: "MercadoCorona_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L52",
      location: "Av. Hidalgo & Zaragoza, Centro Histórico de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L52",
    title: "Mercado Corona Contemporáneo Centro Histórico",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "L52_mercado_corona_contemporaneo.glb",
    builderScript: "build_L52.mjs",
    lat: 20.67682,
    lon: -103.34978,
    catedralOffsetM: [-237.0, 0.0, -11.1],
    yawDeg: 0.0,
    dimensionsM: { widthX: 68.0, heightY: 28.0, depthZ: 68.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "MercadoCorona_Root",
      "Hidalgo_Cantera_Plinth",
      "Double_Height_Market_Arcade",
      "Perforated_Terracotta_Louvers",
      "Vertical_Garden_Balconies",
      "Corner_Glass_Stair_Towers",
      "Sawtooth_Skylight_Roof",
      "Flower_Stall_Front_Porch",
      "Warm_Market_Sign_Fascia",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L52_mercado_corona_contemporaneo.glb:", JSON.stringify(stats));
}

buildMercadoCorona();
