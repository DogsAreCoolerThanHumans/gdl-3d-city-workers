#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L66 — Glorieta y Distribuidor Av. Patria y Av. Guadalupe
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L66_glorieta_distribuidor_av_patria_guadalupe.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildGlorietaPatriaGuadalupe() {
  const scene = new GltfSceneBuilder("L66_Glorieta_Distribuidor_Av_Patria_Guadalupe");

  const matConcrete = scene.addMaterial("Concreto_Glorieta_Patria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matAsphalt = scene.addMaterial("Asfalto_Distribuidor_Patria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.88,
  });
  const matSteel = scene.addMaterial("Acero_Portales_Senaletica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matGarden = scene.addMaterial("Jardin_Glorieta_Patria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.86,
  });
  const matGlow = scene.addMaterial("Luminarias_Y_Semaforos_Ambar", {
    baseColorFactor: [1, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.56, 0.12],
  });
  const matRedGlow = scene.addMaterial("Semaforos_Rojo_Patria", {
    baseColorFactor: [0.98, 0.22, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.92, 0.14, 0.08],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colIvory = hexToLinear("#E4DACB");
  const colSand = hexToLinear("#C8AE8F");
  const colAsphalt = hexToLinear("#474441");
  const colOrange = hexToLinear("#FF6B00");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colDark = hexToLinear("#2E2C2A");
  const colRed = hexToLinear("#D63B27");

  const childNodes = [];
  // Dimensions: 84 x 84 m (-42..+42 X/Z), heightY ~12.8 m, grounded strictly at Y = 0.000 m

  // -------------------------------------------------------------------------
  // 1. Circular_Garden_Island_Curbs (84x84 roadway + stepped circular garden!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Circular_Garden_Island_Curbs");
    const mbRoad = grp.addPrimitive(matAsphalt, "junction_asphalt_bed");
    const mbConc = grp.addPrimitive(matConcrete, "central_island_stepped_curbs");
    const mbLawn = grp.addPrimitive(matGarden, "central_island_mounded_turf");

    // Grounded 84 x 84 m asphalt distributor junction surface resting strictly at Y = 0.000 m
    mbRoad.addBox(0, 0.02, 0, 84.0, 0.04, 84.0, colAsphalt, { groundY: 0.0 });
    // Painted circular lane divider dashes around roundabout (r = 21.5 & 25.5 m)
    for (const rLane of [21.5, 25.5]) {
      for (let i = 0; i < 36; i++) {
        const a = (TAU * i) / 36;
        mbConc.addBox(rLane * Math.cos(a), 0.048, rLane * Math.sin(a), 0.22, 0.016, 1.95, colIvory, { yaw: -a, groundY: 0.04 });
      }
    }
    // Central 34 m diameter stepped circular stone-and-concrete garden island (r = 17.2 m)
    mbConc.addLathe(
      0, 0.04, 0,
      [[17.4, 0.0], [17.4, 0.22], [17.2, 0.26], [15.4, 0.28], [15.4, 0.56], [14.8, 0.62], [0.0, 0.62]],
      64,
      colIvory,
      { groundY: 0.04, aoStrength: 0.28 }
    );
    // Mounded emerald garden turf inside central island (r = 14.6 m) + decorative concentric stone mulch rings
    mbLawn.addLathe(
      0, 0.60, 0,
      [[14.6, 0.0], [12.0, 0.36], [8.5, 0.52], [5.8, 0.44], [0.0, 0.40]],
      48,
      colJade,
      { groundY: 0.60, aoStrength: 0.22 }
    );
    mbConc.addRing(0, 0.96, 0, 6.2, 6.8, 0.14, 48, colSand, { groundY: 0.6 });
    mbConc.addRing(0, 0.62, 0, 14.2, 14.8, 0.14, 56, colSand, { groundY: 0.6 });

    childNodes.push(scene.addNode({ name: "Circular_Garden_Island_Curbs", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Radiating_Camellon_Medians (4 Av. Patria & Av. Guadalupe radiating medians!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Radiating_Camellon_Medians");
    const mbConc = grp.addPrimitive(matConcrete, "radiating_median_curbs");
    const mbLawn = grp.addPrimitive(matGarden, "radiating_median_turf_hedges");

    // 4 Cardinal radiating arterial camellón medians (N, S, E, W from r = 29..41.5 m) with rounded bullnose tips!
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4;
      const mx = 35.4 * Math.cos(a), mz = 35.4 * Math.sin(a);
      mbConc.addBox(mx, 0.12, mz, 12.6, 0.18, 4.4, colIvory, { yaw: -a, groundY: 0.04 });
      mbLawn.addBox(mx, 0.22, mz, 11.4, 0.14, 3.4, colJade, { yaw: -a, groundY: 0.10 });
      // Rounded concrete bullnose prow facing roundabout
      mbConc.addCylinder(29.2 * Math.cos(a), 0.04, 29.2 * Math.sin(a), 2.2, 2.1, 0.18, 20, colIvory, { groundY: 0.04 });
      // Crosswalk zebra stripes flanking every radiating median
      for (const side of [-1, 1]) {
        const px = -Math.sin(a), pz = Math.cos(a);
        for (let st = 0; st < 5; st++) {
          const dist = side * (3.6 + st * 1.45);
          mbConc.addBox(30.2 * Math.cos(a) + px * dist, 0.048, 30.2 * Math.sin(a) + pz * dist, 3.2, 0.016, 0.58, colIvory, {
            yaw: -a,
            groundY: 0.04,
          });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Radiating_Camellon_Medians", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Quadrant_Banquetas_016m_Ramps (4 Corner 0.16m sidewalks + tactile ramps!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Quadrant_Banquetas_016m_Ramps");
    const mbConc = grp.addPrimitive(matConcrete, "quadrant_banquetas_016m");
    const mbTact = grp.addPrimitive(matGlow, "tactile_wheelchair_ramps");

    // 4 Corner quadrant raised 0.16 m sidewalks (X, Z in [±25..±41.8 m]) with curved beveled curbs & ADA tactile ramps!
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const qx = sx * 33.8, qz = sz * 33.8;
        mbConc.addBox(qx, 0.08, qz, 16.0, 0.16, 16.0, colSand, { groundY: 0.0 });
        mbConc.addBox(qx, 0.085, sz * 25.8, 16.2, 0.17, 0.28, colIvory, { groundY: 0.0 });
        mbConc.addBox(sx * 25.8, 0.085, qz, 0.28, 0.17, 16.2, colIvory, { groundY: 0.0 });
        // Twin flared wheelchair curb ramps with raised yellow Braille domes per quadrant!
        for (const [rx, rz, yaw] of [[sx * 26.8, sz * 30.2, 0], [sx * 30.2, sz * 26.8, Math.PI * 0.5]]) {
          mbConc.addBox(rx, 0.09, rz, 2.2, 0.14, 1.8, colIvory, { yaw, groundY: 0.0 });
          mbTact.addBox(rx, 0.17, rz, 1.65, 0.02, 0.62, colAmber, { yaw, groundY: 0.16, aoStrength: 0.08 });
          for (let i = 0; i < 6; i++) {
            mbTact.addCylinder(rx + (yaw === 0 ? (i - 2.5) * 0.24 : 0), 0.178, rz + (yaw !== 0 ? (i - 2.5) * 0.24 : 0), 0.030, 0.024, 0.015, 8, colOrange, {
              groundY: 0.16,
            });
          }
        }
        // Corner stone seating bench & low landscape planter wall
        mbConc.addBox(sx * 36.2, 0.44, sz * 36.2, 5.2, 0.56, 5.2, colIvory, { groundY: 0.16 });
      }
    }

    childNodes.push(scene.addNode({ name: "Quadrant_Banquetas_016m_Ramps", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. OffAsphalt_Roundabout_Trees (Lush central island + quadrant shade trees!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("OffAsphalt_Roundabout_Trees");
    const mbTrees = grp.addPrimitive(matGarden, "roundabout_and_quadrant_trees");

    // 14 Mature sculpted Zapopan tabachines & laureles ringing the central roundabout island (r = 10.6 m)
    for (let k = 0; k < 14; k++) {
      const a = (TAU * k) / 14 + 0.15;
      mbTrees.addTreeCluster(10.6 * Math.cos(a), 0.92, 10.6 * Math.sin(a), 1, 0.0, 8.8 + (k % 3) * 0.9, colDark, k % 3 === 0 ? colOrange : colJade, {
        seed: 6600 + k * 29,
        canopyLatSegs: 11,
        canopyLonSegs: 14,
      });
    }
    // 4 Corner quadrant shade groves + 4 radiating camellón avenue trees (100% off-asphalt!)
    for (const [qx, qz, sd] of [[-35.5, -35.5, 6611], [35.5, -35.5, 6612], [-35.5, 35.5, 6613], [35.5, 35.5, 6614]]) {
      mbTrees.addTreeCluster(qx, 0.68, qz, 3, 3.0, 9.2, colDark, sd % 2 === 0 ? colJade : colJadeLight, {
        seed: sd,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
    }
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4;
      mbTrees.addTreeCluster(36.2 * Math.cos(a), 0.24, 36.2 * Math.sin(a), 2, 2.2, 8.2, colDark, colJadeLight, {
        seed: 6630 + k * 13,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
      });
    }

    childNodes.push(scene.addNode({ name: "OffAsphalt_Roundabout_Trees", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Central_Sculptural_Plinth_Uplights (Iconic Zapopan kinetic bronze-orange arch monument!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Sculptural_Plinth_Uplights");
    const mbConc = grp.addPrimitive(matConcrete, "central_monument_podium");
    const mbSteel = grp.addPrimitive(matSteel, "sculptural_monument_rings");
    const mbGlow = grp.addPrimitive(matGlow, "monument_warm_uplights");

    // 4-Tier stepped circular travertine monument podium at exact center (r = 5.8 m, Y = 0.96 -> 2.8 m)
    mbConc.addLathe(
      0, 0.96, 0,
      [[5.8, 0.0], [5.8, 0.42], [4.9, 0.46], [4.9, 0.90], [3.8, 0.96], [3.6, 1.85], [0.0, 1.85]],
      36,
      colIvory,
      { groundY: 0.96, aoStrength: 0.28 }
    );
    // 3 Interlocking soaring golden-orange contemporary Zapopan steel sculpture rings rising to Y = 12.6 m!
    for (let r = 0; r < 3; r++) {
      const yaw = (Math.PI * r) / 3;
      const pts = [];
      for (let i = 0; i <= 36; i++) {
        const a = (TAU * i) / 36;
        const lx = 4.4 * Math.cos(a), ly = 7.4 + 4.8 * Math.sin(a), lz = 0.6 * Math.sin(2 * a);
        pts.push([lx * Math.cos(yaw) + lz * Math.sin(yaw), ly, -lx * Math.sin(yaw) + lz * Math.cos(yaw)]);
      }
      mbSteel.addTube(pts, r === 0 ? 0.42 : 0.34, 12, r === 0 ? colOrange : colGold, { groundY: 2.5 });
    }
    // 12 Recessed architectural uplight flood housings illuminating the central monument
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      const ux = 5.4 * Math.cos(a), uz = 5.4 * Math.sin(a);
      mbSteel.addBox(ux, 1.25, uz, 0.56, 0.36, 0.44, colDark, { yaw: -a, groundY: 1.0 });
      mbGlow.addCylinder(ux, 1.44, uz, 0.18, 0.20, 0.08, 12, colAmber, { groundY: 1.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Central_Sculptural_Plinth_Uplights", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Signal_Portals_And_Luminaires (4 Overhead arterial signal gantries + lamps!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Signal_Portals_And_Luminaires");
    const mbSteel = grp.addPrimitive(matSteel, "arterial_signal_gantries");
    const mbGlow = grp.addPrimitive(matGlow, "signal_amber_and_streetlamps");
    const mbRed = grp.addPrimitive(matRedGlow, "signal_red_lenses");

    // 4 Cantilevered arterial steel traffic signal portals framing the 4 approaches to the roundabout!
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4;
      const yaw = -a + Math.PI * 0.5;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const px = 29.8 * Math.cos(a), pz = 29.8 * Math.sin(a);
      const toW = (lx, ly, lz) => [px + lx * c + lz * s, ly, pz - lx * s + lz * c];

      // Vertical mast on median + cantilevered overhead arm spanning across incoming lanes
      mbSteel.addCylinder(px, 0.22, pz, 0.18, 0.12, 6.8, 14, colDark, { groundY: 0.22 });
      const [a0x, a0y, a0z] = toW(0, 6.45, 0);
      const [a1x, a1y, a1z] = toW(8.6, 6.65, 0);
      mbSteel.addTube([[a0x, a0y, a0z], [a1x, a1y, a1z]], 0.11, 10, colDark, { groundY: 6.0 });
      // Emerald Zapopan overhead highway direction sign + dual 3-aspect traffic signal heads!
      const [sgx, sgy, sgz] = toW(4.8, 6.65, 0.18);
      mbSteel.addBox(sgx, sgy, sgz, 4.6, 1.35, 0.16, colJade, { yaw, groundY: 6.0 });
      for (const hx of [2.6, 7.2]) {
        const [sx, sy, sz] = toW(hx, 5.75, 0);
        mbSteel.addBox(sx, sy, sz, 0.42, 1.15, 0.28, colAmber, { yaw, groundY: 5.0 });
        mbRed.addSphere(...toW(hx, 6.08, 0.16), 0.11, 0.11, 0.05, 6, 8, colRed, { groundY: 5.0, aoStrength: 0.04 });
        mbGlow.addSphere(...toW(hx, 5.75, 0.16), 0.11, 0.11, 0.05, 6, 8, colAmber, { groundY: 5.0, aoStrength: 0.04 });
      }
      // Tall roundabout perimeter dual-arm luminaire mast at each approach
      const [lx, ly, lz] = toW(-6.4, 0.16, 4.2);
      mbSteel.addCylinder(lx, 0.16, lz, 0.14, 0.09, 7.4, 12, colDark, { groundY: 0.16 });
      mbGlow.addBox(lx, 7.62, lz, 1.65, 0.16, 0.36, colAmber, { yaw, groundY: 7.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Signal_Portals_And_Luminaires", mesh: grp.index }));
  }

  scene.addNode({
    name: "GlorietaPatriaGuadalupe_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L66",
      location: "Glorieta Av. Patria & Av. Guadalupe, Zapopan",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L66",
    title: "Glorieta y Distribuidor Av. Patria y Av. Guadalupe",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "L66_glorieta_distribuidor_av_patria_guadalupe.glb",
    builderScript: "build_L66.mjs",
    lat: 20.66935,
    lon: -103.42135,
    catedralOffsetM: [-7677.8, 0.0, 816.0],
    yawDeg: 16.0,
    dimensionsM: { widthX: 84.0, heightY: 13.0, depthZ: 84.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "GlorietaPatriaGuadalupe_Root",
      "Circular_Garden_Island_Curbs",
      "Radiating_Camellon_Medians",
      "Quadrant_Banquetas_016m_Ramps",
      "OffAsphalt_Roundabout_Trees",
      "Central_Sculptural_Plinth_Uplights",
      "Signal_Portals_And_Luminaires",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L66_glorieta_distribuidor_av_patria_guadalupe.glb:", JSON.stringify(stats));
}

buildGlorietaPatriaGuadalupe();
