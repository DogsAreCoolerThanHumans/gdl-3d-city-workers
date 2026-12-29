#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C21 — Parque Agua Azul Puente Cultural y Concha Acústica
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C21_parque_agua_azul_cultural_bridge.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildParqueAguaAzul() {
  const scene = new GltfSceneBuilder("C21_Parque_Agua_Azul_Cultural_Bridge");

  const matGrass = scene.addMaterial("Jardines_Agua_Azul", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Concha_Acustica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Acentos_Terracota_Parque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
  });
  const matSteel = scene.addMaterial("Acero_Puente_Aviario", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.36,
  });
  const matWater = scene.addMaterial("Estanque_Lirios_AguaAzul", {
    baseColorFactor: [0.54, 0.78, 0.68, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.10,
  });
  const matGlow = scene.addMaterial("Faroles_Parque_Ambar", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colGrass = hexToLinear("#3D6E3E");
  const colCantera = hexToLinear("#D8C3A5");
  const colTerra = hexToLinear("#E06D3E");
  const colBark = hexToLinear("#6E5A48");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colDark = hexToLinear("#383430");
  const colIvory = hexToLinear("#EFE5D6");

  const childNodes = [];
  // Dimensions: widthX = 46 m (-23..+23), heightY = 18 m, depthZ = 165 m (-82.5..+82.5)
  // North Garden (-82..-26 Z: Concha Acústica + Amphitheater),
  // Calzada González Gallo Crossing (-26..+26 Z: Sweeping Arched Modernist Pedestrian Bridge),
  // South Garden (+26..+82 Z: Geodesic Butterfly Aviary + Reflection Lily Pond).

  // -------------------------------------------------------------------------
  // 1. Garden_Terraces_And_Paths (46 x 164 m park spine grounded at Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Garden_Terraces_And_Paths");
    const mbGrass = grp.addPrimitive(matGrass, "park_north_south_lawns");
    const mbStone = grp.addPrimitive(matConcrete, "terraced_garden_walkways");

    // Full park corridor plinth bed resting strictly at Y = 0.000 m
    mbGrass.addBox(0, 0.14, 0, 46.0, 0.28, 164.0, colGrass, { groundY: 0.0, aoStrength: 0.26 });
    // Calzada González Gallo cross-avenue asphalt band passing under the pedestrian bridge (Z = -18..+18 m)
    mbStone.addBox(0, 0.16, 0, 46.0, 0.28, 34.0, colDark, { groundY: 0.0 });
    for (let x = -20; x <= 20; x += 6.0) {
      mbStone.addBox(x, 0.31, 0, 2.8, 0.03, 0.28, colIvory, { groundY: 0.30 });
    }
    // Winding stone pedestrian promenade paths in North & South park sectors
    mbStone.addBox(0, 0.31, -54.0, 7.2, 0.08, 52.0, colCantera, { groundY: 0.28 });
    mbStone.addBox(0, 0.31, 54.0, 7.2, 0.08, 52.0, colCantera, { groundY: 0.28 });
    mbStone.addRing(0, 0.31, 52.0, 12.2, 15.2, 0.08, 40, colCantera, { groundY: 0.28 });

    childNodes.push(scene.addNode({ name: "Garden_Terraces_And_Paths", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Modernist_Pedestrian_Bridge (Iconic sweeping arched bridge over González Gallo!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Modernist_Pedestrian_Bridge");
    const mbConc = grp.addPrimitive(matConcrete, "modernist_bridge_deck_arches");
    const mbSteel = grp.addPrimitive(matSteel, "bridge_handrails_and_hangers");

    // 64 m sweeping arched modernist pedestrian bridge spanning Z = -32 .. +32 m (clearance Y = 6.2 m at center!)
    const segs = 28;
    const bridgeW = 7.4;
    const archLeft = [], archRight = [], deckL = [], deckR = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const z = -32.0 + 64.0 * u;
      const yDeck = 0.65 + 6.4 * Math.sin(Math.PI * u);
      const yArch = 0.72 + 14.8 * Math.sin(Math.PI * u);
      archLeft.push([-bridgeW * 0.52, yArch, z]);
      archRight.push([bridgeW * 0.52, yArch, z]);
      deckL.push([-bridgeW * 0.5, yDeck + 1.15, z]);
      deckR.push([bridgeW * 0.5, yDeck + 1.15, z]);

      if (i < segs) {
        const uN = (i + 1) / segs;
        const zN = -32.0 + 64.0 * uN;
        const yN = 0.40 + 6.4 * Math.sin(Math.PI * uN);
        mbConc.addFlatQuad([-bridgeW * 0.5, yDeck, z], [bridgeW * 0.5, yDeck, z], [bridgeW * 0.5, yN, zN], [-bridgeW * 0.5, yN, zN], colCantera, {
          groundY: 0.3,
        });
        mbConc.addFlatQuad([bridgeW * 0.5, yDeck - 0.55, z], [-bridgeW * 0.5, yDeck - 0.55, z], [-bridgeW * 0.5, yN - 0.55, zN], [bridgeW * 0.5, yN - 0.55, zN], shadeColor(colCantera, 0.80), {
          groundY: 0.3,
        });
      }
      // Vertical tension steel hanger rods suspending bridge deck from the soaring twin modernist concrete arches!
      if (i > 1 && i < segs - 1 && i % 2 === 0) {
        mbSteel.addTube([[-bridgeW * 0.52, yDeck, z], [-bridgeW * 0.52, yArch, z]], 0.08, 6, colTerra, { groundY: yDeck });
        mbSteel.addTube([[bridgeW * 0.52, yDeck, z], [bridgeW * 0.52, yArch, z]], 0.08, 6, colTerra, { groundY: yDeck });
        // Overhead transverse arch bracing strut
        if (yArch > 9.5) {
          mbConc.addTube([[-bridgeW * 0.52, yArch, z], [bridgeW * 0.52, yArch, z]], 0.24, 6, colIvory, { groundY: 9.0 });
        }
      }
    }
    mbConc.addTube(archLeft, 0.56, 10, colIvory, { groundY: 0.4 });
    mbConc.addTube(archRight, 0.56, 10, colIvory, { groundY: 0.4 });
    mbSteel.addTube(deckL, 0.065, 6, colDark, { groundY: 1.0 });
    mbSteel.addTube(deckR, 0.065, 6, colDark, { groundY: 1.0 });

    childNodes.push(scene.addNode({ name: "Modernist_Pedestrian_Bridge", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Concha_Acustica_Shell (Iconic 1958 Alejandro Zohn acoustic band shell!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Concha_Acustica_Shell");
    const mbShell = grp.addPrimitive(matConcrete, "concha_acustica_concrete_shell");
    const mbAccent = grp.addPrimitive(matTerracotta, "concha_acoustic_ribs_stage");

    // Sculpted parabolic folded-plate acoustic shell at North end (Z = -74 m, opening South toward amphitheater!)
    const sz = -74.0;
    // Elevated concrete performance stage deck (24 x 12 m)
    mbAccent.addBox(0, 0.95, sz + 3.0, 24.0, 1.35, 11.5, colTerra, { groundY: 0.28 });
    // Sweeping flared acoustic shell rising from rear (Z = -79, r = 7 m) to dramatic wide front mouth (Z = -67, r = 14.5 m, height 17.5 m!)
    const zSlices = 8;
    const arcSegs = 20;
    for (let iz = 0; iz < zSlices; iz++) {
      const u0 = iz / zSlices, u1 = (iz + 1) / zSlices;
      const z0 = sz - 5.0 + 13.5 * u0, z1 = sz - 5.0 + 13.5 * u1;
      const r0 = 7.2 + 8.4 * Math.pow(u0, 0.85), r1 = 7.2 + 8.4 * Math.pow(u1, 0.85);
      const h0 = 8.4 + 9.0 * Math.pow(u0, 0.82), h1 = 8.4 + 9.0 * Math.pow(u1, 0.82);

      for (let s = 0; s < arcSegs; s++) {
        const a0 = (Math.PI * s) / arcSegs, a1 = (Math.PI * (s + 1)) / arcSegs;
        const p00 = [-r0 * Math.cos(a0), 1.6 + h0 * Math.sin(a0), z0];
        const p01 = [-r0 * Math.cos(a1), 1.6 + h0 * Math.sin(a1), z0];
        const p11 = [-r1 * Math.cos(a1), 1.6 + h1 * Math.sin(a1), z1];
        const p10 = [-r1 * Math.cos(a0), 1.6 + h1 * Math.sin(a0), z1];
        mbShell.addFlatQuad(p00, p01, p11, p10, iz % 2 === 0 ? colIvory : colCantera, { groundY: 1.5 });
      }
      // Sculpted projecting acoustic arch rib every slice
      const ribPts = [];
      for (let s = 0; s <= arcSegs; s++) {
        const a = (Math.PI * s) / arcSegs;
        ribPts.push([-r1 * Math.cos(a), 1.6 + h1 * Math.sin(a), z1]);
      }
      mbAccent.addTube(ribPts, iz === zSlices - 1 ? 0.42 : 0.22, 7, iz === zSlices - 1 ? colTerra : colCantera, { groundY: 1.5 });
    }

    childNodes.push(scene.addNode({ name: "Concha_Acustica_Shell", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Aviary_Geodesic_Pergola (Iconic Agua Azul geodesic butterfly aviary dome!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Aviary_Geodesic_Pergola");
    const mbSteel = grp.addPrimitive(matSteel, "geodesic_aviary_struts");
    const mbLeaf = grp.addPrimitive(matGrass, "aviary_interior_plants");

    // Sculpted geodesic steel-lattice butterfly/bird aviary pavilion in South park (X = +9.5, Z = +66.0, r = 9.5 m)
    const ax = 9.5, az = 66.0, rD = 9.2, hD = 8.4;
    const rings = 6, segs = 18;
    for (let r = 0; r < rings; r++) {
      const th0 = (Math.PI * 0.48 * r) / rings, th1 = (Math.PI * 0.48 * (r + 1)) / rings;
      for (let k = 0; k < segs; k++) {
        const a0 = (TAU * k) / segs + (r % 2) * (Math.PI / segs);
        const a1 = (TAU * (k + 1)) / segs + (r % 2) * (Math.PI / segs);
        const aTop = (TAU * k) / segs + ((r + 1) % 2) * (Math.PI / segs);
        const p0 = [ax + rD * Math.cos(th0) * Math.cos(a0), 0.32 + hD * Math.sin(th0), az + rD * Math.cos(th0) * Math.sin(a0)];
        const p1 = [ax + rD * Math.cos(th0) * Math.cos(a1), 0.32 + hD * Math.sin(th0), az + rD * Math.cos(th0) * Math.sin(a1)];
        const pT = [ax + rD * Math.cos(th1) * Math.cos(aTop), 0.32 + hD * Math.sin(th1), az + rD * Math.cos(th1) * Math.sin(aTop)];
        // Triangulated geodesic struts
        mbSteel.addTube([p0, p1], 0.08, 5, colIvory, { groundY: 0.32 });
        mbSteel.addTube([p0, pT], 0.08, 5, colIvory, { groundY: 0.32 });
        mbSteel.addTube([p1, pT], 0.08, 5, colTerra, { groundY: 0.32 });
      }
    }
    mbLeaf.addTreeCluster(ax, 0.32, az, 4, 4.2, 4.8, colBark, colJade, { seed: 2108, canopyLatSegs: 6, canopyLonSegs: 8 });

    childNodes.push(scene.addNode({ name: "Aviary_Geodesic_Pergola", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Lily_Pond_Stone_Basin (Circular carved stone reflection lily pond)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Lily_Pond_Stone_Basin");
    const mbStone = grp.addPrimitive(matConcrete, "lily_pond_stone_basin");
    const mbWater = grp.addPrimitive(matWater, "lily_pond_water_surface");
    const mbLeaf = grp.addPrimitive(matGrass, "floating_lily_pads_and_flowers");

    const px = -8.5, pz = 52.0;
    mbStone.addRing(px, 0.28, pz, 9.2, 10.4, 0.65, 36, colCantera, { groundY: 0.28 });
    mbWater.addCylinder(px, 0.78, pz, 9.18, 9.18, 0.06, 36, colJade, { capBottom: false, groundY: 0.28 });
    // Central bronze jet + 18 floating green water-lily pads with warm golden lotus blooms
    mbWater.addLathe(px, 0.84, pz, [[0.14, 0.0], [0.22, 1.8], [0.45, 2.8], [0.0, 3.2]], 12, colIvory, { groundY: 0.8 });
    for (let k = 0; k < 18; k++) {
      const a = (TAU * k) / 18;
      const r = 3.2 + (k % 3) * 2.1;
      mbLeaf.addCylinder(px + r * Math.cos(a), 0.84, pz + r * Math.sin(a), 0.62, 0.62, 0.03, 10, colGrass, { groundY: 0.8 });
      if (k % 2 === 0) {
        mbStone.addSphere(px + r * Math.cos(a), 0.92, pz + r * Math.sin(a), 0.22, 0.16, 0.22, 5, 7, colAmber, { groundY: 0.8 });
      }
    }

    childNodes.push(scene.addNode({ name: "Lily_Pond_Stone_Basin", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Monumental_Ficus_Groves (Centuries-old Agua Azul sabinos & ficus trees!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Monumental_Ficus_Groves");
    const mbTrees = grp.addPrimitive(matGrass, "monumental_ficus_sabino_trees");

    // Lush majestic mature tree groves framing both North & South gardens (reaches 14–16 m tall!)
    mbTrees.addTreeCluster(-16.5, 0.28, -56.0, 6, 7.8, 13.5, colBark, colGrass, { seed: 2111, canopyLatSegs: 9, canopyLonSegs: 12 });
    mbTrees.addTreeCluster(16.5, 0.28, -56.0, 6, 7.8, 13.2, colBark, colJade, { seed: 2112, canopyLatSegs: 9, canopyLonSegs: 12 });
    mbTrees.addTreeCluster(-16.5, 0.28, 36.0, 5, 6.4, 12.8, colBark, colJade, { seed: 2113, canopyLatSegs: 9, canopyLonSegs: 12 });
    mbTrees.addTreeCluster(16.5, 0.28, 38.0, 5, 6.4, 12.6, colBark, colGrass, { seed: 2114, canopyLatSegs: 9, canopyLonSegs: 12 });
    mbTrees.addTreeCluster(-14.5, 0.28, 72.0, 5, 6.5, 13.0, colBark, colGrass, { seed: 2115, canopyLatSegs: 9, canopyLonSegs: 12 });
    mbTrees.addTreeCluster(16.5, 0.28, -74.0, 4, 5.2, 12.4, colBark, colJade, { seed: 2116, canopyLatSegs: 8, canopyLonSegs: 10 });
    mbTrees.addTreeCluster(-16.5, 0.28, -74.0, 4, 5.2, 12.4, colBark, colGrass, { seed: 2117, canopyLatSegs: 8, canopyLonSegs: 10 });

    childNodes.push(scene.addNode({ name: "Monumental_Ficus_Groves", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Amphitheater_Step_Seating (Curved open-air Concha Acústica seating tiers!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Amphitheater_Step_Seating");
    const mbStone = grp.addPrimitive(matConcrete, "concha_amphitheater_tiers");

    // 10 Sweeping curved amphitheater seating benches facing North toward the Concha Acústica shell!
    const tiers = 10;
    const segs = 20;
    for (let t = 0; t < tiers; t++) {
      const r = 13.5 + t * 2.1;
      const ty = 0.55 + t * 0.36;
      for (let i = 0; i < segs; i++) {
        const a = -0.68 + (1.36 * (i + 0.5)) / segs;
        if (Math.abs(a) < 0.08) continue;
        const bx = r * Math.sin(a), bz = -68.0 + r * Math.cos(a);
        mbStone.addBox(bx, ty * 0.5 + 0.14, bz, 1.85, ty, 1.65, t % 2 === 0 ? colCantera : shadeColor(colCantera, 0.92), {
          yaw: a,
          groundY: 0.28,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Amphitheater_Step_Seating", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Park_Lantern_Standards (20 Warm colonial-park globe lamp standards)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Park_Lantern_Standards");
    const mbSteel = grp.addPrimitive(matSteel, "park_lantern_posts");
    const mbGlow = grp.addPrimitive(matGlow, "park_warm_amber_globes");

    for (const sx of [-5.2, 5.2]) {
      for (const lz of [-74, -60, -46, -34, 34, 46, 60, 74]) {
        mbSteel.addLathe(sx, 0.28, lz, [[0.20, 0.0], [0.20, 0.18], [0.12, 0.95], [0.07, 4.15], [0.16, 4.35]], 10, colDark, { groundY: 0.28 });
        mbGlow.addSphere(sx, 4.82, lz, 0.22, 0.26, 0.22, 8, 10, colAmber, { groundY: 4.0, aoStrength: 0.04 });
      }
    }

    childNodes.push(scene.addNode({ name: "Park_Lantern_Standards", mesh: grp.index }));
  }

  scene.addNode({
    name: "AguaAzulBridge_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "C21",
      location: "Parque Agua Azul & Concha Acústica, Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "C21",
    title: "Parque Agua Azul Puente Cultural y Concha Acústica",
    category: "corridor",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "C21_parque_agua_azul_cultural_bridge.glb",
    builderScript: "build_C21.mjs",
    lat: 20.6606,
    lon: -103.3489,
    catedralOffsetM: [-145.6, 0.0, 1784.7],
    yawDeg: 25.0,
    dimensionsM: { widthX: 46.0, heightY: 18.0, depthZ: 165.0 },
    uiAccentHex: "#2D6A4F",
    parts: [
      "AguaAzulBridge_Root",
      "Garden_Terraces_And_Paths",
      "Modernist_Pedestrian_Bridge",
      "Concha_Acustica_Shell",
      "Aviary_Geodesic_Pergola",
      "Lily_Pond_Stone_Basin",
      "Monumental_Ficus_Groves",
      "Amphitheater_Step_Seating",
      "Park_Lantern_Standards",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C21_parque_agua_azul_cultural_bridge.glb:", JSON.stringify(stats));
}

buildParqueAguaAzul();
