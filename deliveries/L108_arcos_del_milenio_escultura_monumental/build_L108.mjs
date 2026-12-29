#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L108 — Arcos del Milenio Escultura Monumental
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L108_arcos_del_milenio_escultura_monumental.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function addSweptBoxArch(mb, pts, w, h, rgba, opts = {}) {
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i], p1 = pts[i + 1];
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const tx = dx / len, ty = dy / len, tz = dz / len;
    // Perpendicular in XZ + vertical normal
    const sx = -tz, sz = tx;
    const sl = Math.hypot(sx, sz) || 1;
    const ux = (sx / sl) * (w * 0.5), uz = (sz / sl) * (w * 0.5);
    const vx = -ty * (sz / sl) * (h * 0.5), vy = (tx * (sz / sl) - tz * (-sx / sl)) * (h * 0.5), vz = ty * (sx / sl) * (h * 0.5);
    const r0 = [
      [p0[0] - ux - vx, p0[1] - vy, p0[2] - uz - vz],
      [p0[0] + ux - vx, p0[1] - vy, p0[2] + uz - vz],
      [p0[0] + ux + vx, p0[1] + vy, p0[2] + uz + vz],
      [p0[0] - ux + vx, p0[1] + vy, p0[2] - uz + vz],
    ];
    const r1 = [
      [p1[0] - ux - vx, p1[1] - vy, p1[2] - uz - vz],
      [p1[0] + ux - vx, p1[1] - vy, p1[2] + uz - vz],
      [p1[0] + ux + vx, p1[1] + vy, p1[2] + uz + vz],
      [p1[0] - ux + vx, p1[1] + vy, p1[2] - uz + vz],
    ];
    for (let f = 0; f < 4; f++) {
      const fN = (f + 1) % 4;
      mb.addFlatQuad(r0[f], r0[fN], r1[fN], r1[f], rgba, opts);
    }
  }
}

function buildArcosDelMilenio() {
  const scene = new GltfSceneBuilder("L108_Arcos_del_Milenio_Escultura_Monumental");

  const matConc = scene.addMaterial("Explanada_ArcosMilenio_L108", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.80 });
  const matYellowSteel = scene.addMaterial("Acero_Amarillo_Sebastian_L108", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.36, roughnessFactor: 0.28 });
  const matDark = scene.addMaterial("Anclajes_Acero_L108", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Pabellon_Info_Cristal_L108", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Jardines_ArcosMilenio_L108", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Reflectores_Monumentales_Ambar_L108", { baseColorFactor: [1, 0.92, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.62, 0.12] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colSebastianYellow = hexToLinear("#F2B622");
  const colAmber = hexToLinear("#FFB74D");
  const colWhite = hexToLinear("#F4F1EB");

  const childNodes = [];
  // Legendary 1999–2001 Sculptor Sebastián ("Enrique Carbajal") Monumental Yellow Steel Arches at Lázaro Cárdenas & Mariano Otero: 52 x 48 x 44 m!

  // 1. Plaza_Plinth_And_Steps (Grounded 0.16m raised civic triangular-island sculpture plaza + stepped concrete anchor pedestals!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "arcos_milenio_plaza_plinth");
    mb.addBox(0, 0.08, 0, 52.0, 0.16, 44.0, colLight, { groundY: 0.0 });
    mb.addCylinder(0, 0.16, 0, 18.5, 18.0, 0.36, 48, colWhite, { groundY: 0.16 });
    mb.addRing(0, 0.52, 0, 12.0, 13.0, 0.28, 48, colStone, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (The 4 Iconic Interlocking Soaring Golden-Yellow Sebastián Steel Arches rising from 22m -> 47.6m!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mbSteel = grp.addPrimitive(matYellowSteel, "sebastian_four_soaring_arches");

    // 4 Monumental progressively taller tilted geometric yellow steel arches!
    const archSpecs = [
      { zOff: -11.5, span: 15.0, height: 26.0, tiltZ: -2.2, w: 2.2, h: 2.6 },
      { zOff: -3.5, span: 18.0, height: 34.0, tiltZ: -1.2, w: 2.5, h: 3.0 },
      { zOff: 4.5, span: 20.5, height: 42.0, tiltZ: 1.2, w: 2.8, h: 3.4 },
      { zOff: 12.0, span: 22.0, height: 47.6, tiltZ: 2.8, w: 3.1, h: 3.8 },
    ];
    for (const ar of archSpecs) {
      const pts = [];
      const segs = 28;
      for (let s = 0; s <= segs; s++) {
        const u = s / segs, a = Math.PI * u;
        const x = -ar.span * Math.cos(a);
        const y = 0.50 + ar.height * Math.sin(a);
        const z = ar.zOff + ar.tiltZ * Math.sin(a);
        pts.push([x, y, z]);
      }
      addSweptBoxArch(mbSteel, pts, ar.w, ar.h, colSebastianYellow, { groundY: 0.5, aoStrength: 0.24 });
      // Crisp sculptural chamfered inner golden spine rib along every Sebastián arch!
      mbSteel.addTube(pts.map(([x, y, z]) => [x * 0.94, y - 0.5, z]), ar.w * 0.28, 14, colOrange, { groundY: 0.5 });
    }
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Massive bolted concrete-and-steel seismic anchor footings + geometric diagonal strut braces!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbDark = grp.addPrimitive(matDark, "arch_seismic_anchor_plates");
    const mbConc = grp.addPrimitive(matConc, "arch_concrete_abutments");
    for (const [span, zOff] of [[15.0, -11.5], [18.0, -3.5], [20.5, 4.5], [22.0, 12.0]]) {
      for (const sx of [-1, 1]) {
        mbConc.addBox(sx * span, 1.15, zOff, 4.2, 2.0, 4.2, colStone, { groundY: 0.16 });
        mbDark.addBox(sx * span, 2.25, zOff, 3.6, 0.28, 3.6, colDark, { groundY: 2.0 });
        for (const [bx, bz] of [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]]) {
          mbDark.addCylinder(sx * span + bx, 2.38, zOff + bz, 0.14, 0.14, 0.22, 12, colGold, { groundY: 2.3 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Minimalist glazed cultural visitor kiosk & exhibition plaque pavilion at plaza center!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "plaza_info_pavilion_glass");
    const mbDark = grp.addPrimitive(matDark, "plaza_info_pavilion_frame");
    mbGlass.addBox(0, 2.2, -16.5, 8.4, 3.4, 4.2, colDark, { groundY: 0.5 });
    mbDark.addBox(0, 4.0, -16.5, 9.2, 0.28, 5.0, colDark, { groundY: 3.8 });
    for (const sx of [-4.2, 0, 4.2]) mbDark.addCylinder(sx, 0.16, -14.2, 0.14, 0.14, 3.8, 12, colGold, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Sculptural concrete perimeter seating benches & terraced monument border curbs!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matConc, "arcos_curved_plaza_benches");
    mb.addRing(0, 0.52, 0, 17.6, 18.4, 0.52, 48, colWhite, { groundY: 0.5 });
    for (const sz of [-21.6, 21.6]) mb.addBox(0, 0.28, sz, 51.6, 0.24, 0.42, colStone, { groundY: 0.16 });
    for (const sx of [-25.6, 25.6]) mb.addBox(sx, 0.28, 0, 0.42, 0.24, 43.6, colStone, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Iconic geometric steel apex crown plates & aviation warning beacons at Y = 48.0 m!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSteel = grp.addPrimitive(matYellowSteel, "apex_geometric_crown");
    const mbGlow = grp.addPrimitive(matGlow, "apex_beacons");
    for (const [y, z] of [[26.5, -13.7], [34.5, -4.7], [42.5, 5.7], [48.0, 14.8]]) {
      mbSteel.addBox(0, y, z, 3.6, 0.65, 3.6, colSebastianYellow, { yaw: Math.PI * 0.25, groundY: y - 1.0 });
      mbGlow.addSphere(0, y + 0.55, z, 0.24, 0.24, 0.24, 12, 16, colOrange, { groundY: y, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush landscaped Guadalajara roundabout grove + dramatic amber upward arch floodlights!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "arcos_milenio_grove");
    const mbDark = grp.addPrimitive(matDark, "arcos_uplight_housings");
    const mbGlow = grp.addPrimitive(matGlow, "arcos_amber_uplights");

    for (const [tx, tz, sd] of [
      [-22, -18, 1081], [22, -18, 1082], [-22, 18, 1083], [22, 18, 1084],
      [-23, -6, 1085], [23, -6, 1086], [-23, 6, 1087], [23, 6, 1088],
      [-10, 19, 1089], [10, 19, 1090], [-12, -19, 1091], [12, -19, 1092],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 1.5, 9.4, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      mbDark.addCylinder(14.5 * Math.cos(a), 0.52, 14.5 * Math.sin(a), 0.20, 0.16, 0.42, 14, colDark, { groundY: 0.5 });
      mbGlow.addSphere(14.5 * Math.cos(a), 0.98, 14.5 * Math.sin(a), 0.16, 0.16, 0.16, 10, 14, colAmber, { groundY: 0.8, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L108_Root", children: childNodes, isRoot: true, extras: { shardId: "L108", sculptor: "Sebastián (Enrique Carbajal)", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L108", title: "Arcos del Milenio Escultura Monumental", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L108_arcos_del_milenio_escultura_monumental.glb", builderScript: "build_L108.mjs",
    lat: 20.6594, lon: -103.3822, catedralOffsetM: [-3607.6, 0.0, 1917.6], yawDeg: 35.0,
    dimensionsM: { widthX: 52.0, heightY: 48.0, depthZ: 44.0 }, uiAccentHex: "#D8914E",
    parts: ["L108_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L108_arcos_del_milenio_escultura_monumental.glb:", JSON.stringify(stats));
}

buildArcosDelMilenio();
