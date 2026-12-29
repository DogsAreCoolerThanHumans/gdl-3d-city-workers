#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L77 — Plaza México Guadalajara Portal Poniente
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L77_plaza_mexico_guadalajara_portal_poniente.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPlazaMexicoPortal() {
  const scene = new GltfSceneBuilder("L77_Plaza_Mexico_Guadalajara_Portal_Poniente");

  const matConc = scene.addMaterial("Explanada_PlazaMexico_L77", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStucco = scene.addMaterial("Fachada_PlazaMexico_L77", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.76 });
  const matSteel = scene.addMaterial("Estructura_Canopy_L77", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Portal_L77", { baseColorFactor: [0.28, 0.27, 0.25, 1], metallicFactor: 0.26, roughnessFactor: 0.08, doubleSided: true });
  const matBot = scene.addMaterial("Palmas_Ficus_L77", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Marquesina_Ambar_L77", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.14] });

  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colWhite = hexToLinear("#F2EFE9");
  const colDark = hexToLinear("#4A4845");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Classic 1970s Guadalajara Plaza México West Portal: 64 x 42 m (-32..+32 X, -21..+21 Z), height 14.8 m

  // 1. Plaza_Plinth_And_Steps (0.16m raised plaza esplanade, wheelchair ramps & entry steps!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mb = grp.addPrimitive(matConc, "plazamexico_esplanade_016m");
    const mbGlow = grp.addPrimitive(matGlow, "plazamexico_tactile_strips");
    mb.addBox(0, 0.02, 0, 64.0, 0.04, 42.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, -2.0, 62.0, 0.16, 36.0, colCream, { groundY: 0.0 });
    mb.addBox(0, 0.085, 16.02, 62.4, 0.17, 0.28, colWhite, { groundY: 0.0 });
    for (const rx of [-24, 0, 24]) {
      mb.addFlatQuad([rx - 2.0, 0.04, 17.2], [rx + 2.0, 0.04, 17.2], [rx + 2.0, 0.168, 15.6], [rx - 2.0, 0.168, 15.6], colWhite, { groundY: 0.0 });
      mbGlow.addBox(rx, 0.168, 15.2, 3.6, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (Multi-volume stepped modernist 2-story commercial wing + iconic central rotunda!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matStucco, "plazamexico_stepped_volumes");
    mb.addBox(-19.0, 5.2, -5.0, 22.0, 10.0, 22.0, colCream, { groundY: 0.16 });
    mb.addBox(19.0, 5.2, -5.0, 22.0, 10.0, 22.0, colCream, { groundY: 0.16 });
    mb.addBox(0, 6.4, -6.0, 18.0, 12.4, 24.0, colSand, { groundY: 0.16 });
    mb.addCylinder(0, 0.16, 5.8, 7.6, 7.6, 12.6, 32, colTerra, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (Classic Plaza México arched promenade colonnade along full 58m Av. México frontage!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mbSt = grp.addPrimitive(matStucco, "plazamexico_front_colonnade");
    const mbSteel = grp.addPrimitive(matSteel, "plazamexico_entry_canopy");
    mbSt.addArcadeRow(-19.0, 0.16, 6.4, 5, 4.2, 5.2, 1.15, 0.56, colWhite, { segs: 14, groundY: 0.16 });
    mbSt.addArcadeRow(19.0, 0.16, 6.4, 5, 4.2, 5.2, 1.15, 0.56, colWhite, { segs: 14, groundY: 0.16 });
    mbSteel.addBox(0, 5.4, 11.2, 16.4, 0.42, 6.2, colDark, { groundY: 5.0 });
    for (const sx of [-6.8, -2.4, 2.4, 6.8]) mbSteel.addCylinder(sx, 0.16, 13.6, 0.24, 0.20, 5.2, 16, colDark, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbGlass = grp.addPrimitive(matGlass, "plazamexico_storefront_glass");
    const mbSteel = grp.addPrimitive(matSteel, "plazamexico_mullions");
    for (const cx of [-19.0, 19.0]) {
      mbGlass.addBox(cx, 5.2, 5.8, 19.8, 8.8, 0.16, colDark, { groundY: 0.5 });
      for (let m = -4; m <= 4; m++) mbSteel.addBox(cx + m * 2.3, 5.2, 5.95, 0.16, 8.8, 0.30, colDark, { groundY: 0.5 });
    }
    mbGlass.addCylinder(0, 0.16, 5.8, 7.72, 7.72, 10.6, 28, colDark, { capTop: false, capBottom: false, groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matStucco, "plazamexico_stepped_cornices");
    mb.addCorniceProfile(-19.0, 9.8, -5.0, 0, 0.75, null, colWhite, { wrapRect: [22.6, 22.6], height: 0.82, groundY: 9.5 });
    mb.addCorniceProfile(19.0, 9.8, -5.0, 0, 0.75, null, colWhite, { wrapRect: [22.6, 22.6], height: 0.82, groundY: 9.5 });
    mb.addCorniceProfile(0, 12.2, -6.0, 0, 0.82, null, colWhite, { wrapRect: [18.6, 24.6], height: 0.88, groundY: 11.8 });
    mb.addRing(0, 12.5, 5.8, 7.4, 8.2, 0.75, 36, colWhite, { groundY: 12.0 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (Iconic ribbed skylight dome over West rotunda + elastomeric rooftops, skylights & HVAC!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSt = grp.addPrimitive(matStucco, "plazamexico_azoteas");
    const mbSteel = grp.addPrimitive(matSteel, "plazamexico_dome_ribs_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "plazamexico_skylight_dome");

    mbGlass.addLathe(0, 13.0, 5.8, [[7.4, 0.0], [6.2, 1.0], [3.6, 1.75], [0.0, 2.0]], 28, colWhite, { groundY: 13.0 });
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      mbSteel.addTube([[7.4 * Math.cos(a), 13.0, 5.8 + 7.4 * Math.sin(a)], [4.5 * Math.cos(a), 14.5, 5.8 + 4.5 * Math.sin(a)], [0, 15.0, 5.8]], 0.09, 10, colTerra, { groundY: 13.0 });
    }
    for (const cx of [-19.0, 19.0]) {
      mbSt.addBox(cx, 10.22, -5.0, 21.4, 0.12, 21.4, colWhite, { groundY: 10.0 });
      mbSteel.addBox(cx, 10.85, -8.5, 4.8, 1.15, 2.8, colSand, { groundY: 10.2 });
      for (const hx of [-1.4, 1.4]) mbSteel.addRing(cx + hx, 11.45, -8.5, 0.36, 0.48, 0.06, 18, colDark, { groundY: 11.2 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Lush palms & ficus trees + warm Plaza México marquee lights & bollards!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "plazamexico_plaza_trees");
    const mbSteel = grp.addPrimitive(matSteel, "plazamexico_bollards_lamps");
    const mbGlow = grp.addPrimitive(matGlow, "plazamexico_amber_marquee");

    for (const [tx, tz, sd] of [[-28, 13.5, 7701], [-16, 13.5, 7702], [16, 13.5, 7703], [28, 13.5, 7704], [-28, -17, 7705], [0, -19, 7706], [28, -17, 7707], [-30, 0, 7708], [30, 0, 7709], [-14, -19, 7710], [14, -19, 7711]]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 2, 1.4, 8.8, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 16 });
    }
    for (let x = -28; x <= 28; x += 4.0) {
      if (Math.abs(x) < 4) continue;
      mbSteel.addLathe(x, 0.16, 15.2, [[0.11, 0.0], [0.09, 0.86], [0.0, 0.94]], 16, colDark, { groundY: 0.16 });
    }
    mbGlow.addBox(0, 5.55, 14.35, 13.6, 0.56, 0.16, colOrange, { groundY: 5.2, aoStrength: 0.04 });
    mbGlow.addBox(0, 12.85, 13.6, 9.6, 0.42, 0.16, colAmber, { groundY: 12.4, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L77_Root", children: childNodes, isRoot: true, extras: { shardId: "L77", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L77", title: "Plaza Mexico Guadalajara Portal Poniente", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L77_plaza_mexico_guadalajara_portal_poniente.glb", builderScript: "build_L77.mjs",
    lat: 20.6796, lon: -103.4022, catedralOffsetM: [-5686.9, 0.0, -318.9], yawDeg: 88.0,
    dimensionsM: { widthX: 64.0, heightY: 15.0, depthZ: 42.0 }, uiAccentHex: "#FFB74D",
    parts: ["L77_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L77_plaza_mexico_guadalajara_portal_poniente.glb:", JSON.stringify(stats));
}

buildPlazaMexicoPortal();
