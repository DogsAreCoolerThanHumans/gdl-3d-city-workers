#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L109 — Estadio Jalisco Fachada Monumental Calzada
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L109_estadio_jalisco_fachada_monumental_calzada.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildEstadioJaliscoMonumental() {
  const scene = new GltfSceneBuilder("L109_Estadio_Jalisco_Fachada_Monumental_Calzada");

  const matConc = scene.addMaterial("Concreto_Estadio_Jalisco_L109", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.80, doubleSided: true });
  const matSteel = scene.addMaterial("Torres_Luz_Acero_L109", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.30 });
  const matPitch = scene.addMaterial("Cancha_Estadio_Jalisco_L109", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.88 });
  const matGlass = scene.addMaterial("Palcos_Cristal_L109", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Arboles_Explanada_L109", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Reflectores_Y_Pantallas_Ambar_L109", { baseColorFactor: [1, 0.92, 0.62, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.62, 0.14] });

  const colLight = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colWhite = hexToLinear("#F4F1EB");
  const colAmber = hexToLinear("#FFB74D");
  const colPitch = hexToLinear("#2E6B38");

  const childNodes = [];
  // Legendary 1960 / World Cup 1970 & 1986 Estadio Jalisco Monumental Bowl: 94 x 82 m, height 31.8 m!

  // 1. Plaza_Plinth_And_Steps (Grounded Calzada Independencia stadium esplanade + emerald football pitch inside bowl!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mbConc = grp.addPrimitive(matConc, "estadio_esplanade_016m");
    const mbPitch = grp.addPrimitive(matPitch, "estadio_green_pitch");
    mbConc.addBox(0, 0.08, 0, 94.0, 0.16, 82.0, colLight, { groundY: 0.0 });
    // Iconic inner football turf pitch with white touchlines & center circle!
    mbPitch.addBox(0, 0.24, 0, 44.0, 0.16, 32.0, colPitch, { groundY: 0.16 });
    mbConc.addRing(0, 0.33, 0, 4.4, 4.65, 0.02, 32, colWhite, { groundY: 0.3 });
    mbConc.addBox(0, 0.33, 0, 0.24, 0.02, 30.0, colWhite, { groundY: 0.3 });
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Monumental 2-tier elliptical reinforced concrete stadium grandstands!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matConc, "estadio_elliptical_bowl");

    // 40-segment stepped elliptical concrete seating tiers rising from Y=0.32 -> Y=21.0 m!
    const segs = 40;
    const tiers = [
      { rX0: 23.0, rZ0: 17.0, rX1: 31.5, rZ1: 25.5, y0: 0.32, y1: 9.8, col: colStone },
      { rX0: 31.5, rZ0: 25.5, rX1: 39.5, rZ1: 33.5, y0: 9.8, y1: 20.6, col: colLight },
    ];
    for (const tr of tiers) {
      const steps = 6;
      for (let st = 0; st < steps; st++) {
        const u0 = st / steps, u1 = (st + 1) / steps;
        const rxA = tr.rX0 + (tr.rX1 - tr.rX0) * u0, rzA = tr.rZ0 + (tr.rZ1 - tr.rZ0) * u0;
        const rxB = tr.rX0 + (tr.rX1 - tr.rX0) * u1, rzB = tr.rZ0 + (tr.rZ1 - tr.rZ0) * u1;
        const yA = tr.y0 + (tr.y1 - tr.y0) * u0, yB = tr.y0 + (tr.y1 - tr.y0) * u1;
        const c = st % 2 === 0 ? tr.col : colGold;
        for (let i = 0; i < segs; i++) {
          const a0 = (TAU * i) / segs, a1 = (TAU * (i + 1)) / segs;
          mb.addFlatQuad(
            [rxA * Math.cos(a0), yA, rzA * Math.sin(a0)],
            [rxA * Math.cos(a1), yA, rzA * Math.sin(a1)],
            [rxB * Math.cos(a1), yB, rzB * Math.sin(a1)],
            [rxB * Math.cos(a0), yB, rzB * Math.sin(a0)],
            c,
            { groundY: 0.2 }
          );
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Signature Estadio Jalisco 40 monumental exterior radial concrete ribs & soaring helical access ramps!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mb = grp.addPrimitive(matConc, "estadio_radial_ribs_and_ramps");
    const segs = 56;
    for (let i = 0; i < segs; i++) {
      const a = (TAU * i) / segs;
      const ca = Math.cos(a), sa = Math.sin(a);
      mb.addTube([[36.5 * ca, 0.16, 30.5 * sa], [39.8 * ca, 11.5, 33.8 * sa], [42.2 * ca, 22.8, 36.2 * sa], [36.2 * ca, 25.4, 30.2 * sa]], 0.56, 16, i % 4 === 0 ? colGold : colWhite, { groundY: 0.16 });
    }
    for (const [ry, rx, rz] of [[4.2, 38.4, 32.4], [9.5, 39.8, 33.8], [15.5, 41.2, 35.2], [21.5, 42.0, 36.0]]) {
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (TAU * i) / segs;
        pts.push([rx * Math.cos(a), ry, rz * Math.sin(a)]);
      }
      mb.addTube(pts, 0.58, 16, colStone, { groundY: ry - 1.0 });
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Panoramic VIP Palcos glass ring encircling the mid-tier bowl!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "estadio_vip_palcos_glass");
    const segs = 40;
    for (let i = 0; i < segs; i++) {
      const a0 = (TAU * i) / segs, a1 = (TAU * (i + 1)) / segs;
      mbGlass.addFlatQuad(
        [32.2 * Math.cos(a0), 9.4, 26.2 * Math.sin(a0)],
        [32.2 * Math.cos(a1), 9.4, 26.2 * Math.sin(a1)],
        [32.2 * Math.cos(a1), 12.2, 26.2 * Math.sin(a1)],
        [32.2 * Math.cos(a0), 12.2, 26.2 * Math.sin(a0)],
        colDark,
        { groundY: 9.0 }
      );
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Iconic cantilevered modernist concrete stadium canopy ring crowning Y = 23..25.8 m!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matConc, "estadio_cantilevered_canopy_ring");
    const segs = 40;
    for (let i = 0; i < segs; i++) {
      const a0 = (TAU * i) / segs, a1 = (TAU * (i + 1)) / segs;
      mb.addFlatQuad(
        [42.4 * Math.cos(a0), 23.0, 36.4 * Math.sin(a0)],
        [42.4 * Math.cos(a1), 23.0, 36.4 * Math.sin(a1)],
        [31.8 * Math.cos(a1), 25.8, 25.8 * Math.sin(a1)],
        [31.8 * Math.cos(a0), 25.8, 25.8 * Math.sin(a0)],
        colWhite,
        { groundY: 22.0 }
      );
    }
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (4 Iconic soaring Estadio Jalisco Stadium Floodlight Towers rising to Y = 31.8 m + Scoreboards!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSteel = grp.addPrimitive(matSteel, "estadio_floodlight_towers");
    const mbGlow = grp.addPrimitive(matGlow, "estadio_floodlight_banks");

    for (const aDeg of [38, 142, 218, 322]) {
      const a = (aDeg * Math.PI) / 180;
      const tx = 41.0 * Math.cos(a), tz = 35.0 * Math.sin(a);
      mbSteel.addCylinder(tx, 22.5, tz, 0.55, 0.40, 8.6, 16, colDark, { groundY: 22.0 });
      mbSteel.addBox(tx, 30.8, tz, 5.2, 2.4, 0.65, colDark, { yaw: -a + Math.PI * 0.5, groundY: 29.0 });
      mbGlow.addBox(tx * 0.985, 30.8, tz * 0.985, 4.6, 1.9, 0.16, colAmber, { yaw: -a + Math.PI * 0.5, groundY: 29.0, aoStrength: 0.04 });
    }
    // Giant LED Stadium Scoreboard at North End
    mbSteel.addBox(0, 26.8, -32.0, 12.0, 4.8, 0.8, colDark, { groundY: 24.0 });
    mbGlow.addBox(0, 26.8, -31.5, 11.2, 4.0, 0.16, colOrange, { groundY: 24.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Calzada Independencia trees, perimeter gates & glowing stadium fascia!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "estadio_perimeter_trees");
    const mbGlow = grp.addPrimitive(matGlow, "estadio_calzada_fascia_glow");
    for (const [tx, tz, sd] of [
      [-43, 35, 1091], [-24, 37, 1092], [0, 38, 1097], [24, 37, 1093], [43, 35, 1094],
      [-43, -35, 1095], [-24, -37, 1098], [24, -37, 1099], [43, -35, 1096],
      [-44, 0, 1100], [44, 0, 1101],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 3, 2.0, 9.6, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    mbGlow.addBox(0, 15.2, 36.2, 22.0, 1.25, 0.24, colOrange, { groundY: 14.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L109_Root", children: childNodes, isRoot: true, extras: { shardId: "L109", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L109", title: "Estadio Jalisco Fachada Monumental Calzada", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L109_estadio_jalisco_fachada_monumental_calzada.glb", builderScript: "build_L109.mjs",
    lat: 20.7058, lon: -103.3282, catedralOffsetM: [2006.5, 0.0, -3219.6], yawDeg: 0.0,
    dimensionsM: { widthX: 94.0, heightY: 32.0, depthZ: 82.0 }, uiAccentHex: "#FFB74D",
    parts: ["L109_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L109_estadio_jalisco_fachada_monumental_calzada.glb:", JSON.stringify(stats));
}

buildEstadioJaliscoMonumental();
