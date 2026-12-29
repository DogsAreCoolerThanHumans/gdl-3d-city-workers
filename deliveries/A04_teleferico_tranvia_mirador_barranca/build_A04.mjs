#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: A04 — Teleférico y Tranvía Articulado Mirador Barranca
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "A04_teleferico_tranvia_mirador_barranca.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildMiradorBarranca() {
  const scene = new GltfSceneBuilder("A04_Teleferico_Tranvia_Mirador_Barranca");

  const matStone = scene.addMaterial("Cantera_Estacion_Mirador", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.82,
  });
  const matSteel = scene.addMaterial("Acero_Torre_Cables_Barranca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGoldPaint = scene.addMaterial("Cabina_Oro_Naranja_Mirador", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.30,
  });
  const matIvory = scene.addMaterial("Carroceria_Marfil_Tranvia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.32,
  });
  const matGlass = scene.addMaterial("Cristal_Panoramico_Gondola", {
    baseColorFactor: [0.30, 0.28, 0.26, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matGlow = scene.addMaterial("Balizas_Mirador_Ambar", {
    baseColorFactor: [1, 0.90, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.58, 0.14],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colGold = hexToLinear("#D8914E");
  const colDark = hexToLinear("#2E2C2A");
  const colIvory = hexToLinear("#F2EEE6");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colSilver = hexToLinear("#CFCBC4");

  const childNodes = [];
  // Dimensions: widthX = 4.2 m, heightY = 8.8 m, depthZ = 22 m (-11..+11 m)

  // -------------------------------------------------------------------------
  // 1. Stone_Station_Track_Plinth (Grounded 4.1 x 21.8 m stone track deck, Y=0)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stone_Station_Track_Plinth");
    const mbStone = grp.addPrimitive(matStone, "station_stone_plinth");
    const mbSteel = grp.addPrimitive(matSteel, "embedded_tram_rails_sleepers");

    mbStone.addBox(0, 0.14, 0, 4.10, 0.28, 21.8, colIvory, { groundY: 0.0, aoStrength: 0.26 });
    mbStone.addBox(0, 0.32, 0, 3.65, 0.08, 21.2, shadeColor(colIvory, 0.90), { groundY: 0.0 });
    // 32 Embedded timber/concrete rail sleepers + dual Vignoles steel rails at ±0.72 m gauge
    for (let i = 0; i < 32; i++) {
      const sz = -10.2 + i * 0.65;
      mbStone.addBox(0, 0.36, sz, 2.25, 0.06, 0.20, colDark, { groundY: 0.3 });
    }
    for (const sx of [-0.72, 0.72]) {
      mbSteel.addBox(sx, 0.42, 0, 0.075, 0.09, 21.4, colSilver, { groundY: 0.3 });
    }
    // Side stone boarding platform curb along -X edge
    mbStone.addBox(-1.62, 0.46, 0, 0.85, 0.36, 20.6, colGold, { groundY: 0.28 });

    childNodes.push(scene.addNode({ name: "Stone_Station_Track_Plinth", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Steel_Cable_Pylon_Portal (Twin inclined A-frame steel cableway towers!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Steel_Cable_Pylon_Portal");
    const mbSteel = grp.addPrimitive(matSteel, "cableway_aframe_pylons");
    const mbGold = grp.addPrimitive(matGoldPaint, "pylon_sheave_wheel_batteries");

    // Two monumental 8.6 m steel A-frame cableway portals at Z = -9.6 m & Z = +9.6 m!
    for (const pz of [-9.6, 9.6]) {
      // Inclined twin tubular steel portal legs + X-bracing struts + top crossarm gantry
      for (const sx of [-1, 1]) {
        mbSteel.addTube([[sx * 1.85, 0.28, pz - 0.55], [sx * 1.48, 8.25, pz]], 0.14, 10, colDark, { groundY: 0.28 });
        mbSteel.addTube([[sx * 1.85, 0.28, pz + 0.55], [sx * 1.48, 8.25, pz]], 0.14, 10, colDark, { groundY: 0.28 });
        for (let b = 0; b < 5; b++) {
          const t = (b + 1) / 6;
          const by = 0.28 + 7.97 * t;
          const bx = sx * (1.85 - 0.37 * t);
          const bzOff = 0.55 * (1.0 - t);
          mbSteel.addTube([[bx, by, pz - bzOff], [bx, by, pz + bzOff]], 0.06, 6, colSilver, { groundY: 0.5 });
        }
      }
      // Heavy overhead cross-beam gantry + maintenance catwalk + 8-wheel sheave roller batteries!
      mbSteel.addBox(0, 8.25, pz, 4.10, 0.38, 0.52, colDark, { groundY: 8.0 });
      mbGold.addBox(0, 8.50, pz, 4.18, 0.12, 0.60, colOrange, { groundY: 8.0 });
      for (const sx of [-1.25, 1.25]) {
        mbSteel.addBox(sx, 7.92, pz, 0.22, 0.24, 1.45, colSilver, { groundY: 7.5 });
        // 6 Rotating cableway sheave pulley wheels per side with spoked hubs (24 pulleys total!)
        for (let w = 0; w < 6; w++) {
          const wz = pz - 0.75 + w * 0.30;
          const pPts = [];
          for (let i = 0; i <= 24; i++) {
            const a = (TAU * i) / 24;
            pPts.push([sx, 7.82 + 0.14 * Math.sin(a), wz + 0.14 * Math.cos(a)]);
          }
          mbGold.addTube(pPts, 0.028, 10, colGold, { groundY: 7.5 });
          mbSteel.addTube([[sx - 0.06, 7.82, wz], [sx + 0.06, 7.82, wz]], 0.035, 12, colSilver, { groundY: 7.5 });
          for (let sp = 0; sp < 4; sp++) {
            const sa = (TAU * sp) / 4;
            mbSteel.addTube([[sx, 7.82, wz], [sx, 7.82 + 0.13 * Math.sin(sa), wz + 0.13 * Math.cos(sa)]], 0.012, 6, colSilver, {
              groundY: 7.5,
            });
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Steel_Cable_Pylon_Portal", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Twin_Haul_Suspension_Cables (Tensioned catenary track & haul ropes!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Twin_Haul_Suspension_Cables");
    const mbSteel = grp.addPrimitive(matSteel, "catenary_suspension_cables");

    // Dual parallel track + haul steel wire ropes sagging gently between North (-9.6) & South (+9.6) pylons!
    for (const sx of [-1.25, 1.25]) {
      for (const yOff of [7.68, 7.96]) {
        const pts = [];
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          const z = -10.8 + 21.6 * u;
          const sag = 0.42 * Math.sin(Math.PI * Math.max(0, Math.min(1, (z + 9.6) / 19.2)));
          pts.push([sx, yOff - sag, z]);
        }
        mbSteel.addTube(pts, yOff > 7.8 ? 0.036 : 0.026, 8, colSilver, { groundY: 7.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Twin_Haul_Suspension_Cables", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Panoramic_Aerial_Gondola_Cabin (Sleek suspended Barranca cable car!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Panoramic_Aerial_Gondola_Cabin");
    const mbSteel = grp.addPrimitive(matSteel, "gondola_hanger_arm_grip");
    const mbPaint = grp.addPrimitive(matGoldPaint, "gondola_orange_ivory_shell");
    const mbGlass = grp.addPrimitive(matGlass, "gondola_panoramic_glazing");
    const mbGlow = grp.addPrimitive(matGlow, "gondola_interior_cabin_lights");

    // Twin opposing panoramic aerial gondola cabins suspended from BOTH +X (+1.25) and -X (-1.25) haul ropes!
    for (const [gx, gz, sideDir, bodyCol] of [[1.25, 2.2, 1, colOrange], [-1.25, -3.4, -1, colJade]]) {
      const yRope = 7.36;
      mbSteel.addBox(gx, yRope, gz, 0.24, 0.22, 0.96, colSilver, { groundY: 7.0 });
      for (let rw = -1; rw <= 1; rw++) {
        const rPts = [];
        for (let i = 0; i <= 16; i++) {
          const a = (TAU * i) / 16;
          rPts.push([gx, yRope + 0.11 * Math.sin(a), gz + rw * 0.32 + 0.11 * Math.cos(a)]);
        }
        mbSteel.addTube(rPts, 0.024, 8, colGold, { groundY: 7.0 });
      }
      mbSteel.addTube([[gx, yRope - 0.10, gz], [gx + sideDir * 0.42, 7.02, gz], [gx + sideDir * 0.48, 6.72, gz], [gx, 6.62, gz]], 0.065, 14, colDark, {
        groundY: 6.5,
      });
      mbPaint.addBox(gx, 4.92, gz, 1.62, 0.64, 2.45, bodyCol, { groundY: 4.5 });
      mbPaint.addBox(gx, 6.46, gz, 1.56, 0.26, 2.38, colIvory, { groundY: 6.0 });
      mbGlass.addBox(gx, 5.76, gz, 1.54, 1.12, 2.34, colDark, { groundY: 5.0 });
      for (const dx of [-0.78, 0.78]) {
        for (const dz of [-1.18, 0.0, 1.18]) {
          mbSteel.addCylinder(gx + dx, 5.20, gz + dz, 0.032, 0.032, 1.24, 10, colDark, { groundY: 5.0 });
        }
      }
      for (const dz of [-0.72, 0.72]) {
        mbPaint.addBox(gx, 5.18, gz + dz, 1.32, 0.10, 0.44, colGold, { groundY: 5.0 });
      }
      mbGlow.addSphere(gx, 6.28, gz, 0.14, 0.08, 0.14, 8, 12, colAmber, { groundY: 6.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Panoramic_Aerial_Gondola_Cabin", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5 & 6. Articulated_Canyon_Tram_Front & Articulated_Canyon_Tram_Rear
  // -------------------------------------------------------------------------
  const buildTramHalf = (name, zCenter, dir) => {
    const grp = scene.createMeshGroup(name);
    const mbIvory = grp.addPrimitive(matIvory, `${name}_shell`);
    const mbGold = grp.addPrimitive(matGoldPaint, `${name}_timber_and_livery`);
    const mbGlass = grp.addPrimitive(matGlass, `${name}_windows`);
    const mbSteel = grp.addPrimitive(matSteel, `${name}_bogies_and_wheels`);

    const len = 6.2;
    // Lower jade/gold heritage body & ivory upper roof crown resting on bogies above rails (Y = 0.86..3.25 m)
    mbIvory.addBox(0, 1.34, zCenter, 2.34, 0.88, len, colIvory, { groundY: 0.45 });
    mbIvory.addBox(0, 3.04, zCenter, 2.28, 0.34, len - 0.1, colIvory, { groundY: 2.5 });
    for (const sx of [-1, 1]) {
      mbGold.addBox(sx * 1.185, 1.22, zCenter, 0.03, 0.36, len - 0.08, colJade, { groundY: 0.5 });
      mbGold.addBox(sx * 1.185, 1.48, zCenter, 0.03, 0.14, len - 0.08, colGold, { groundY: 0.5 });
      mbGlass.addBox(sx * 1.14, 2.32, zCenter, 0.08, 1.08, len - 0.4, colDark, { groundY: 1.5 });
      for (let z = zCenter - 2.7; z <= zCenter + 2.75; z += 1.08) {
        mbGold.addBox(sx * 1.18, 2.32, z, 0.05, 1.10, 0.10, colGold, { groundY: 1.5 });
      }
    }
    // Sloped panoramic tram cab end & interior seating rows
    const zEnd = zCenter + dir * (len * 0.5);
    mbGold.addBox(0, 1.32, zEnd + dir * 0.22, 2.18, 0.82, 0.44, colOrange, { groundY: 0.5 });
    mbGlass.addBox(0, 2.32, zEnd + dir * 0.12, 2.02, 1.04, 0.08, colDark, { groundY: 1.5 });
    for (let r = 0; r < 5; r++) {
      const rz = zCenter - 2.2 + r * 1.10;
      for (const sx of [-0.68, 0.68]) {
        mbGold.addBox(sx, 1.58, rz, 0.62, 0.48, 0.14, colGold, { groundY: 1.0 });
      }
    }
    // Detailed steel tram bogie truck with 4 flanged steel wheels, brake discs & coil suspension springs!
    const bz = zCenter + dir * 0.45;
    mbSteel.addBox(0, 0.78, bz, 1.72, 0.22, 2.05, colDark, { groundY: 0.45 });
    for (const dz of [-0.72, 0.72]) {
      mbSteel.addTube([[-0.92, 0.78, bz + dz], [0.92, 0.78, bz + dz]], 0.06, 14, colSilver, { groundY: 0.45 });
      for (const sx of [-0.72, 0.72]) {
        const wPts = [];
        for (let i = 0; i <= 28; i++) {
          const a = (TAU * i) / 28;
          wPts.push([sx, 0.78 + 0.26 * Math.sin(a), bz + dz + 0.26 * Math.cos(a)]);
        }
        mbSteel.addTube(wPts, 0.055, 12, colSilver, { groundY: 0.45 });
        for (let sp = 0; sp < 6; sp++) {
          const sa = (TAU * sp) / 6;
          mbSteel.addTube([[sx, 0.78, bz + dz], [sx, 0.78 + 0.23 * Math.sin(sa), bz + dz + 0.23 * Math.cos(sa)]], 0.016, 6, colSilver, {
            groundY: 0.45,
          });
        }
        for (let c = 0; c < 4; c++) {
          mbSteel.addRing(sx * 1.22, 0.78 + c * 0.045, bz + dz, 0.04, 0.065, 0.022, 14, colGold, { groundY: 0.7 });
        }
      }
    }
    // Articulated bellows pleats on rear half joining both tram cars at Z = 0
    if (dir < 0) {
      for (let p = 0; p < 7; p++) {
        mbSteel.addBox(0, 1.98, -0.45 + p * 0.15, p % 2 === 0 ? 2.18 : 2.02, 2.12, 0.09, p % 2 === 0 ? colDark : colGold, { groundY: 0.8 });
      }
    }

    childNodes.push(scene.addNode({ name, mesh: grp.index }));
  };

  buildTramHalf("Articulated_Canyon_Tram_Front", 3.65, 1);
  buildTramHalf("Articulated_Canyon_Tram_Rear", -3.65, -1);

  // -------------------------------------------------------------------------
  // 7. Station_Boarding_Canopy (Cantilevered Mirador platform shelter!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Station_Boarding_Canopy");
    const mbSteel = grp.addPrimitive(matSteel, "station_canopy_columns_ribs");
    const mbGlass = grp.addPrimitive(matGlass, "station_canopy_glass");

    // Sleek cantilevered boarding shelter along West platform (-X = -1.85 m, Z = -6.5..+6.5 m)
    for (let z = -6.0; z <= 6.0; z += 3.0) {
      mbSteel.addCylinder(-1.85, 0.64, z, 0.075, 0.065, 3.25, 10, colDark, { groundY: 0.64 });
      mbSteel.addTube([[-2.05, 3.85, z], [-0.45, 4.15, z]], 0.05, 6, colDark, { groundY: 3.5 });
    }
    mbGlass.addFlatQuad([-2.05, 3.88, -6.4], [-2.05, 3.88, 6.4], [-0.45, 4.18, 6.4], [-0.45, 4.18, -6.4], colIvory, { groundY: 3.5 });

    childNodes.push(scene.addNode({ name: "Station_Boarding_Canopy", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Overlook_Beacon_Lights (Pylon aviation beacons & platform lamps!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Overlook_Beacon_Lights");
    const mbGlow = grp.addPrimitive(matGlow, "overlook_beacons_and_headlamps");
    const mbSteel = grp.addPrimitive(matSteel, "platform_lamp_posts");

    // Crown amber warning beacons atop both 8.6 m steel cableway pylons
    for (const pz of [-9.6, 9.6]) {
      for (const sx of [-1.48, 1.48]) {
        mbGlow.addSphere(sx, 8.68, pz, 0.14, 0.16, 0.14, 8, 10, colOrange, { groundY: 8.0, aoStrength: 0.04 });
      }
    }
    // Tram warm LED headlamps & tail lamps + platform bollard lamps
    for (const sx of [-0.72, 0.72]) {
      mbGlow.addSphere(sx, 1.24, 7.20, 0.11, 0.11, 0.05, 7, 10, colAmber, { groundY: 1.0, aoStrength: 0.04 });
      mbGlow.addSphere(sx, 1.24, -7.20, 0.11, 0.11, 0.05, 7, 10, colOrange, { groundY: 1.0, aoStrength: 0.04 });
    }
    for (let z = -8.0; z <= 8.0; z += 4.0) {
      mbSteel.addCylinder(-1.72, 0.64, z, 0.06, 0.05, 1.15, 8, colDark, { groundY: 0.64 });
      mbGlow.addSphere(-1.72, 1.85, z, 0.08, 0.10, 0.08, 6, 8, colAmber, { groundY: 1.5, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Warm_Overlook_Beacon_Lights", mesh: grp.index }));
  }

  scene.addNode({
    name: "MiradorBarranca_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "A04",
      location: "Mirador Barranca de Huentitán, Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "A04",
    title: "Teleférico y Tranvía Articulado Mirador Barranca",
    category: "vehicle",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "A04_teleferico_tranvia_mirador_barranca.glb",
    builderScript: "build_A04.mjs",
    lat: 20.7294,
    lon: -103.3098,
    catedralOffsetM: [3919.5, 0.0, -5832.5],
    yawDeg: 30.0,
    dimensionsM: { widthX: 4.2, heightY: 8.8, depthZ: 22.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "MiradorBarranca_Root",
      "Stone_Station_Track_Plinth",
      "Steel_Cable_Pylon_Portal",
      "Twin_Haul_Suspension_Cables",
      "Panoramic_Aerial_Gondola_Cabin",
      "Articulated_Canyon_Tram_Front",
      "Articulated_Canyon_Tram_Rear",
      "Station_Boarding_Canopy",
      "Warm_Overlook_Beacon_Lights",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built A04_teleferico_tranvia_mirador_barranca.glb:", JSON.stringify(stats));
}

buildMiradorBarranca();
