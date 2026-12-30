#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L68 — Parque Metropolitano Foro Aire Libre
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L68_parque_metropolitano_foro_aire_libre.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildParqueMetropolitanoForo() {
  const scene = new GltfSceneBuilder("L68_Parque_Metropolitano_Foro_Aire_Libre");

  const matConc = scene.addMaterial("Gradas_Concreto_Foro_L68", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matSail = scene.addMaterial("Velaria_Acustica_Foro_L68", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.56, doubleSided: true });
  const matSteel = scene.addMaterial("Arcos_Truss_Escenario_L68", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matGrass = scene.addMaterial("Talud_Pasto_Foro_L68", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.90 });
  const matBot = scene.addMaterial("Bosque_Foro_L68", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Reflectores_Foro_Ambar_L68", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colWhite = hexToLinear("#F2EFE9");
  const colDark = hexToLinear("#4A4845");
  const colJade = hexToLinear("#2D6A4F");
  const colGrass = hexToLinear("#4E8258");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Iconic Parque Metropolitano Open-Air Amphitheater (Foro Cometa / Foro Aire Libre): 48 x 12 x 42 m!

  // 1. Plaza_Plinth_And_Steps (0.16m raised park esplanade + stepped semicircular grass & stone amphitheater seating tiers!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mbConc = grp.addPrimitive(matConc, "foro_tiered_amphitheater");
    const mbGrass = grp.addPrimitive(matGrass, "foro_park_lawn");

    mbConc.addBox(0, 0.08, 0, 48.0, 0.16, 42.0, colCream, { groundY: 0.0 });
    mbGrass.addBox(0, 0.18, 0, 45.0, 0.08, 39.0, colGrass, { groundY: 0.14 });
    // 7 Semicircular tiered stone-and-concrete amphitheater seating rings facing North stage (center 0, Z = -6.0 m)!
    const segs = 28;
    for (let t = 0; t < 7; t++) {
      const rIn = 9.5 + t * 1.45, rOut = rIn + 1.38;
      const yTop = 0.56 + t * 0.44;
      for (let s = 0; s < segs; s++) {
        const a0 = (Math.PI * s) / segs, a1 = (Math.PI * (s + 1)) / segs;
        const x0i = rIn * Math.cos(a0), z0i = -6.0 + rIn * Math.sin(a0);
        const x1i = rIn * Math.cos(a1), z1i = -6.0 + rIn * Math.sin(a1);
        const x0o = rOut * Math.cos(a0), z0o = -6.0 + rOut * Math.sin(a0);
        const x1o = rOut * Math.cos(a1), z1o = -6.0 + rOut * Math.sin(a1);
        const c = t % 2 === 0 ? colCream : colSand;
        mbConc.addFlatQuad([x0i, yTop, z0i], [x1i, yTop, z1i], [x1o, yTop, z1o], [x0o, yTop, z0o], c, { groundY: 0.2 });
        mbConc.addFlatQuad([x0i, 0.20, z0i], [x1i, 0.20, z1i], [x1i, yTop, z1i], [x0i, yTop, z0i], colTerra, { groundY: 0.2 });
      }
    }
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Elevated semicircular performance stage deck + curved acoustic rear backstage wall!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matConc, "foro_stage_and_backstage");
    mb.addCylinder(0, 0.22, -8.5, 9.2, 9.0, 1.15, 32, colDark, { groundY: 0.22 }); // Performance stage deck
    mb.addBox(0, 3.6, -15.5, 22.0, 6.8, 4.8, colSand, { groundY: 0.22 }); // Backstage green-room acoustic wall
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Dramatic soaring twin tilted steel parabolic truss arches framing the acoustic stage!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbSteel = grp.addPrimitive(matSteel, "foro_parabolic_stage_arches");

    for (const [zOff, hPeak, tilt] of [[-4.5, 11.4, 2.2], [-10.5, 9.6, -1.2]]) {
      const pts = [];
      for (let s = 0; s <= 24; s++) {
        const u = s / 24, a = Math.PI * u;
        pts.push([-12.5 * Math.cos(a), 0.35 + hPeak * Math.sin(a), zOff + tilt * Math.sin(a)]);
      }
      mbSteel.addTube(pts, 0.32, 16, colWhite, { groundY: 0.3 });
    }
    // Cross-braced stage lighting truss bridge spanning stage mouth
    mbSteel.addTube([[-10.5, 7.6, -5.5], [10.5, 7.6, -5.5]], 0.16, 14, colDark, { groundY: 7.4 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Sound/lighting FOH control booth pavilion crowning the rear amphitheater rim!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbConc = grp.addPrimitive(matConc, "foh_sound_booth");
    const mbSteel = grp.addPrimitive(matSteel, "stage_speaker_arrays");
    mbConc.addBox(0, 4.6, 14.8, 6.2, 2.8, 3.2, colDark, { groundY: 3.2 });
    // Dual hanging line-array PA concert speaker stacks flanking stage!
    for (const sx of [-9.2, 9.2]) {
      for (let b = 0; b < 5; b++) mbSteel.addBox(sx, 4.4 + b * 0.42, -5.4, 1.1, 0.36, 0.65, colDark, { groundY: 4.0 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Curved perimeter safety guardrail & amphitheater stone rim wall!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matConc, "amphitheater_rim_wall");
    const segs = 28;
    for (let s = 0; s < segs; s++) {
      const a = (Math.PI * (s + 0.5)) / segs;
      mb.addBox(20.2 * Math.cos(a), 3.65, -6.0 + 20.2 * Math.sin(a), 2.4, 1.15, 0.42, colWhite, { yaw: -a + Math.PI * 0.5, groundY: 3.0 });
    }
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Iconic Sweeping White Tensioned Membrane Acoustic Velaria Canopy stretched between stage arches!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSail = grp.addPrimitive(matSail, "foro_tensile_velaria_canopy");
    const segs = 22;
    for (let s = 0; s < segs; s++) {
      const u0 = s / segs, u1 = (s + 1) / segs;
      const a0 = Math.PI * u0, a1 = Math.PI * u1;
      const f0 = [-12.5 * Math.cos(a0), 0.35 + 11.4 * Math.sin(a0), -4.5 + 2.2 * Math.sin(a0)];
      const f1 = [-12.5 * Math.cos(a1), 0.35 + 11.4 * Math.sin(a1), -4.5 + 2.2 * Math.sin(a1)];
      const r0 = [-12.5 * Math.cos(a0), 0.35 + 9.6 * Math.sin(a0), -10.5 - 1.2 * Math.sin(a0)];
      const r1 = [-12.5 * Math.cos(a1), 0.35 + 9.6 * Math.sin(a1), -10.5 - 1.2 * Math.sin(a1)];
      mbSail.addFlatQuad(f0, f1, r1, r0, colWhite, { groundY: 1.0 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush Parque Metropolitano surrounding grove + warm stage spotlights & path lamps!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "foro_surrounding_forest");
    const mbGlow = grp.addPrimitive(matGlow, "foro_stage_amber_spotlights");

    for (const [tx, tz, sd] of [
      [-21, -16, 6801], [21, -16, 6802], [-21, -4, 6803], [21, -4, 6804],
      [-21, 8, 6805], [21, 8, 6806], [-19, 17, 6807], [19, 17, 6808],
      [-9, 18, 6809], [9, 18, 6810], [-11, -18, 6811], [11, -18, 6812],
    ]) {
      mbBot.addTreeCluster(tx, 0.22, tz, 3, 1.5, 9.4, colDark, colJade, { seed: sd, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let x = -8; x <= 8; x += 2.0) mbGlow.addSphere(x, 7.35, -5.4, 0.16, 0.16, 0.18, 10, 12, Math.abs(x) % 4 === 0 ? colOrange : colAmber, { groundY: 7.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L68_Root", children: childNodes, isRoot: true, extras: { shardId: "L68", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L68", title: "Parque Metropolitano Foro Aire Libre", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L68_parque_metropolitano_foro_aire_libre.glb", builderScript: "build_L68.mjs",
    lat: 20.6698, lon: -103.4368, catedralOffsetM: [-9284.1, 0.0, 766.1], yawDeg: 15.0,
    dimensionsM: { widthX: 48.0, heightY: 12.0, depthZ: 42.0 }, uiAccentHex: "#FFB74D",
    parts: ["L68_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L68_parque_metropolitano_foro_aire_libre.glb:", JSON.stringify(stats));
}

buildParqueMetropolitanoForo();
