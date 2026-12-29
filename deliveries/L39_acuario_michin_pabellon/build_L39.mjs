#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L39 — Acuario Michin Pabellón Parque Alcalde
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L39_acuario_michin_pabellon.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildAcuarioMichin() {
  const scene = new GltfSceneBuilder("L39_Acuario_Michin_Pabellon");

  const matWhite = scene.addMaterial("Cubierta_Ola_Michin", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.66, doubleSided: true });
  const matScale = scene.addMaterial("Celosia_Escamas_Michin", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.16, roughnessFactor: 0.56 });
  const matTimber = scene.addMaterial("Pergolas_Madera_Michin", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.74 });
  const matStone = scene.addMaterial("Anfiteatro_Piedra_Michin", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matBot = scene.addMaterial("Bioswales_Parque_Alcalde", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Totems_Entrada_Michin_Ambar", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colIvory = hexToLinear("#DFD8CE");
  const colJade = hexToLinear("#2D6A4F");
  const colGold = hexToLinear("#D8914E");
  const colDark = hexToLinear("#5A544E");
  const colTerra = hexToLinear("#C86A3B");
  const colAmber = hexToLinear("#FFB74D");
  const colJadeLight = hexToLinear("#46825A");

  const childNodes = [];
  // Dimensions: 82 x 64 m (-41..+41 X, -32..+32 Z), heightY = 17.8 m

  // 1. Entry_Amphitheater_Plaza (82 x 64 m terraced stone entry plaza, Y=0)
  {
    const grp = scene.createMeshGroup("Entry_Amphitheater_Plaza");
    const mb = grp.addPrimitive(matStone, "michin_amphitheater_plaza");
    mb.addBox(0, 0.15, 0, 82.0, 0.30, 64.0, colDark, { groundY: 0.0, aoStrength: 0.26 });
    mb.addBox(0, 0.55, -6.0, 72.0, 0.50, 44.0, colIvory, { groundY: 0.0 });
    // Curved terraced stone entry amphitheater steps along South entrance court (+Z = 16..28 m)
    for (let s = 0; s < 5; s++) {
      mb.addBox(0, 0.38 + s * 0.26, 26.0 - s * 1.4, 42.0 - s * 2.4, 0.26, 1.5, s % 2 === 0 ? colIvory : colGold, { groundY: 0.30 });
    }
    childNodes.push(scene.addNode({ name: "Entry_Amphitheater_Plaza", mesh: grp.index }));
  }

  // 2. Undulating_Wave_Roof_Canopy (Sculptural double-curved white-and-earth wave roof!)
  {
    const grp = scene.createMeshGroup("Undulating_Wave_Roof_Canopy");
    const mbWave = grp.addPrimitive(matWhite, "undulating_wave_roof_shell");
    const mbRib = grp.addPrimitive(matTimber, "wave_roof_ribs");

    const nx = 22, nz = 14;
    const waveY = (x, z) => 12.8 + 2.8 * Math.sin(x * 0.11) * Math.cos(z * 0.09) + 1.6 * Math.cos(z * 0.12);
    for (let ix = 0; ix < nx; ix++) {
      const x0 = -36.0 + (72.0 * ix) / nx, x1 = -36.0 + (72.0 * (ix + 1)) / nx;
      for (let iz = 0; iz < nz; iz++) {
        const z0 = -25.0 + (42.0 * iz) / nz, z1 = -25.0 + (42.0 * (iz + 1)) / nz;
        const y00 = waveY(x0, z0), y10 = waveY(x1, z0), y11 = waveY(x1, z1), y01 = waveY(x0, z1);
        const col = (ix + iz) % 2 === 0 ? colIvory : shadeColor(colIvory, 0.94);
        mbWave.addFlatQuad([x0, y00 + 0.45, z0], [x1, y10 + 0.45, z0], [x1, y11 + 0.45, z1], [x0, y01 + 0.45, z1], col, { groundY: 10.0 });
        mbWave.addFlatQuad([x0, y01, z1], [x1, y11, z1], [x1, y10, z0], [x0, y00, z0], colGold, { groundY: 10.0 });
      }
      // Sculpted sweeping edge rib along each X wave crest
      if (ix % 2 === 0) {
        const pts = [];
        for (let iz = 0; iz <= nz; iz++) {
          const z = -25.0 + (42.0 * iz) / nz;
          pts.push([x0, waveY(x0, z) - 0.18, z]);
        }
        mbRib.addTube(pts, 0.24, 8, colTerra, { groundY: 10.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Undulating_Wave_Roof_Canopy", mesh: grp.index }));
  }

  // 3. Perforated_Scale_Facade_Screens (Mesoamerican fish-scale perforated organic louvers!)
  {
    const grp = scene.createMeshGroup("Perforated_Scale_Facade_Screens");
    const mbScale = grp.addPrimitive(matScale, "mesoamerican_scale_louvers");
    // Overlapping organic terracotta & gold diamond-scale louver fins wrapping South, West & East facades!
    for (let i = -16; i <= 16; i++) {
      const sx = i * 1.95;
      for (let r = 0; r < 5; r++) {
        const sy = 2.4 + r * 2.1;
        mbScale.addBox(sx + (r % 2) * 0.9, sy, 14.8, 1.35, 1.35, 0.22, (i + r) % 3 === 0 ? colTerra : (i + r) % 3 === 1 ? colGold : colJade, {
          yaw: 0.15,
          groundY: 1.0,
        });
      }
    }
    for (const side of [-1, 1]) {
      for (let j = -10; j <= 10; j++) {
        const sz = -4.0 + j * 1.8;
        mbScale.addBox(side * 33.4, 6.8, sz, 0.45, 11.2, 0.36, j % 2 === 0 ? colGold : colTerra, { groundY: 1.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Perforated_Scale_Facade_Screens", mesh: grp.index }));
  }

  // 4. Main_Exhibition_Pavilion (Solid aquarium exhibition hall core & curved lobby!)
  {
    const grp = scene.createMeshGroup("Main_Exhibition_Pavilion");
    const mb = grp.addPrimitive(matWhite, "michin_exhibition_hall_core");
    mb.addBox(0, 6.8, -5.0, 65.0, 12.2, 38.0, colIvory, { groundY: 0.8 });
    // Sculpted tubular exterior colonnade supporting the undulating wave canopy overhang
    for (let x = -32; x <= 32; x += 8.0) {
      mb.addCylinder(x, 0.80, 16.2, 0.42, 0.34, 12.6, 16, colDark, { groundY: 0.8 });
    }
    childNodes.push(scene.addNode({ name: "Main_Exhibition_Pavilion", mesh: grp.index }));
  }

  // 5. Timber_Shade_Pergolas (Flanking shaded timber entry pergolas overlooking amphitheater!)
  {
    const grp = scene.createMeshGroup("Timber_Shade_Pergolas");
    const mbTim = grp.addPrimitive(matTimber, "michin_timber_pergolas");
    for (const sx of [-24.0, 24.0]) {
      for (const [dx, dz] of [[-7, -3.5], [7, -3.5], [7, 3.5], [-7, 3.5]]) mbTim.addCylinder(sx + dx, 0.30, 23.0 + dz, 0.16, 0.14, 4.2, 12, colDark, { groundY: 0.30 });
      for (let s = 0; s < 20; s++) mbTim.addBox(sx - 7.2 + (14.4 * s) / 19, 4.6, 23.0, 0.16, 0.28, 7.6, s % 2 === 0 ? colGold : colTerra, { groundY: 4.0 });
    }
    childNodes.push(scene.addNode({ name: "Timber_Shade_Pergolas", mesh: grp.index }));
  }

  // 6. Rainwater_Bioswale_Gardens (Ecological rainwater bioswale channels + native reeds!)
  {
    const grp = scene.createMeshGroup("Rainwater_Bioswale_Gardens");
    const mbStone = grp.addPrimitive(matStone, "bioswale_stone_channels");
    const mbBot = grp.addPrimitive(matBot, "bioswale_native_plants");
    for (const sx of [-36.5, 36.5]) {
      mbStone.addBox(sx, 0.42, 0, 5.2, 0.28, 48.0, colDark, { groundY: 0.30 });
      for (let z = -22; z <= 22; z += 4.4) {
        mbBot.addSphere(sx, 0.82, z, 1.35, 0.65, 1.45, 8, 12, Math.round(z) % 2 === 0 ? colJade : colJadeLight, { groundY: 0.4 });
      }
    }
    childNodes.push(scene.addNode({ name: "Rainwater_Bioswale_Gardens", mesh: grp.index }));
  }

  // 7. Sculptural_Entry_Totems (Warm glowing Acuario Michin Mesoamerican entry totems!)
  {
    const grp = scene.createMeshGroup("Sculptural_Entry_Totems");
    const mbStone = grp.addPrimitive(matScale, "entry_totem_steles");
    const mbGlow = grp.addPrimitive(matGlow, "entry_totem_amber_glow");
    for (const tx of [-12.0, 12.0]) {
      mbStone.addBox(tx, 4.2, 28.5, 2.2, 7.8, 1.1, colTerra, { groundY: 0.30 });
      mbGlow.addBox(tx, 5.4, 29.1, 1.65, 4.2, 0.14, colAmber, { groundY: 3.0, aoStrength: 0.04 });
      mbGlow.addSphere(tx, 8.4, 28.5, 0.55, 0.55, 0.55, 8, 12, colAmber, { groundY: 7.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Sculptural_Entry_Totems", mesh: grp.index }));
  }

  // 8. Park_Edge_Trees_And_Lamps (Lush Parque Alcalde tree frame + warm park lamps!)
  {
    const grp = scene.createMeshGroup("Park_Edge_Trees_And_Lamps");
    const mbBot = grp.addPrimitive(matBot, "parque_alcalde_edge_trees");
    const mbGlow = grp.addPrimitive(matGlow, "park_edge_lamps");

    for (const [gx, gz, sd] of [[-35, 25, 3901], [35, 25, 3902], [-35, -26, 3903], [35, -26, 3904], [0, -28, 3905], [-18, -28, 3906], [18, -28, 3907]]) {
      mbBot.addTreeCluster(gx, 0.30, gz, 3, 3.6, 9.6, colDark, sd % 2 === 0 ? colJade : colJadeLight, { seed: sd, canopyLatSegs: 11, canopyLonSegs: 13 });
    }
    for (let x = -32; x <= 32; x += 8) {
      mbBot.addCylinder(x, 0.30, 30.2, 0.12, 0.08, 4.2, 10, colDark, { groundY: 0.30 });
      mbGlow.addSphere(x, 4.65, 30.2, 0.22, 0.26, 0.22, 8, 12, colAmber, { groundY: 4.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Park_Edge_Trees_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "AcuarioMichin_Root", children: childNodes, isRoot: true, extras: { shardId: "L39", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L39", title: "Acuario Michin Pabellón Parque Alcalde", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L39_acuario_michin_pabellon.glb", builderScript: "build_L39.mjs",
    lat: 20.69295, lon: -103.35022, catedralOffsetM: [-282.8, 0.0, -1796.9], yawDeg: 15.0,
    dimensionsM: { widthX: 82.0, heightY: 18.0, depthZ: 64.0 }, uiAccentHex: "#2D6A4F",
    parts: ["AcuarioMichin_Root", "Entry_Amphitheater_Plaza", "Undulating_Wave_Roof_Canopy", "Perforated_Scale_Facade_Screens", "Main_Exhibition_Pavilion", "Timber_Shade_Pergolas", "Rainwater_Bioswale_Gardens", "Sculptural_Entry_Totems", "Park_Edge_Trees_And_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L39_acuario_michin_pabellon.glb:", JSON.stringify(stats));
}

buildAcuarioMichin();
