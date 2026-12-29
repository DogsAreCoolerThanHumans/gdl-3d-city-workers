#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: C166 — Calzada de los Paraísos Cobblestone Blvd North
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C166_calzada_paraisos_cobblestone_n.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildCalzadaParaisosNorth() {
  const scene = new GltfSceneBuilder("C166_Calzada_Paraisos_Cobblestone_North");

  const matCobble = scene.addMaterial("Empedrado_Ciudad_Granja_C166", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.88 });
  const matConc = scene.addMaterial("Banqueta_016m_Paraisos_C166", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matStucco = scene.addMaterial("Cantera_Y_Estuco_Granja_C166", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matSteel = scene.addMaterial("Herreria_Solares_C166", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.32 });
  const matGlass = scene.addMaterial("Cristal_Ventanas_C166", { baseColorFactor: [0.30, 0.28, 0.26, 1], metallicFactor: 0.24, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Jacarandas_Paraisos_C166", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Ventanas_Y_Faroles_Ambar_C166", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colCobble1 = hexToLinear("#6B645C");
  const colCobble2 = hexToLinear("#575049");
  const colCream = hexToLinear("#E9DFCE");
  const colSand = hexToLinear("#CFAF8A");
  const colTerra = hexToLinear("#B65E3B");
  const colWhite = hexToLinear("#F2EFE9");
  const colDark = hexToLinear("#3B3835");
  const colJade = hexToLinear("#2D6A4F");
  const colJacaranda = hexToLinear("#8B5E99");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: 68 x 32 m (-34..+34 X, -16..+16 Z), Front building line at Z = +10.0 m, street cobble apron Z = +11.8..+16.0 m
  // OPEN walkable entrance_main strictly at localX = 0.0, localZ = 10.0, widthM = 2.6, heightM = 3.2, hollowDepthM = 5.0!

  // 1. road_cobble_asphalt (Authentic Ciudad Granja cobblestone boulevard strip + stone drainage gutters!)
  {
    const grp = scene.createMeshGroup("road_cobble_asphalt");
    const mb = grp.addPrimitive(matCobble, "ciudad_granja_cobblestone_blvd");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 32.0, colCobble2, { groundY: 0.0 });
    // Sculpted cobblestone courses along front boulevard Z = +12.4..+15.8 m
    for (let ix = -16; ix <= 16; ix++) {
      for (let iz = 0; iz < 3; iz++) {
        mb.addBox(ix * 2.0 + (iz % 2) * 0.5, 0.048, 12.8 + iz * 1.15, 1.85, 0.025, 0.98, (Math.abs(ix) + iz) % 2 === 0 ? colCobble1 : colCobble2, { groundY: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "road_cobble_asphalt", mesh: grp.index }));
  }

  // 2. banqueta_016m_curbs (Raised 0.16m concrete banquetas, beveled curbs, tactile wheelchair corner ramps & recessed cocheras!)
  {
    const grp = scene.createMeshGroup("banqueta_016m_curbs");
    const mbConc = grp.addPrimitive(matConc, "paraisos_banquetas_016m");
    const mbGlow = grp.addPrimitive(matGlow, "paraisos_tactile_domes");
    const mbSteel = grp.addPrimitive(matSteel, "cochera_drain_grates");

    mbConc.addBox(0, 0.08, -1.8, 66.4, 0.16, 27.6, colCream, { groundY: 0.0 });
    mbConc.addBox(0, 0.085, 12.02, 66.8, 0.17, 0.28, colWhite, { groundY: 0.0 });
    mbConc.addBox(0, 0.085, -15.62, 66.8, 0.17, 0.28, colWhite, { groundY: 0.0 });
    // Flared corner wheelchair ramps with tactile domes + 2 recessed vehicular cochera driveway aprons!
    for (const sx of [-31.8, 31.8]) {
      mbConc.addFlatQuad([sx - 1.2, 0.04, 12.6], [sx + 1.2, 0.04, 12.6], [sx + 1.2, 0.168, 11.2], [sx - 1.2, 0.168, 11.2], colWhite, { groundY: 0.0 });
      mbGlow.addBox(sx, 0.168, 11.0, 2.0, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.08 });
      for (let i = -3; i <= 3; i++) mbGlow.addCylinder(sx + i * 0.26, 0.176, 11.0, 0.030, 0.024, 0.015, 10, colOrange, { groundY: 0.16 });
    }
    for (const dx of [-21.0, 21.0]) {
      mbConc.addFlatQuad([dx - 2.6, 0.04, 12.6], [dx + 2.6, 0.04, 12.6], [dx + 2.6, 0.168, 10.2], [dx - 2.6, 0.168, 10.2], colSand, { groundY: 0.0 });
      for (let g = -6; g <= 6; g++) mbSteel.addBox(dx + g * 0.40, 0.168, 10.1, 0.16, 0.02, 0.34, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "banqueta_016m_curbs", mesh: grp.index }));
  }

  // 3. entrance_main (100% OPEN 2.6m x 3.2m street-aligned architectural portal at localX=0, localZ=10.0 leading into 5.0m deep hollow furnished lobby!)
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbCantera = grp.addPrimitive(matStucco, "entrance_main_portal_jambs_foyer");
    const mbSteel = grp.addPrimitive(matSteel, "entrance_canopy_and_furniture");
    const mbGlow = grp.addPrimitive(matGlow, "foyer_warm_pendant_lights");

    // Carved cantera portal surround strictly OUTSIDE X in [-1.35..+1.35], Y in [0.16..3.40] — Zero Ghost Walls!
    for (const sx of [-1.52, 1.52]) mbCantera.addCylinder(sx, 0.16, 10.15, 0.24, 0.22, 3.24, 18, colWhite, { flutes: 10, fluteDepth: 0.06, groundY: 0.16 });
    mbCantera.addBox(0, 3.54, 10.15, 3.65, 0.30, 0.65, colWhite, { groundY: 3.4 });
    mbSteel.addBox(0, 3.68, 10.85, 3.85, 0.16, 1.45, colDark, { groundY: 3.5 });
    // Furnished 5.5m-deep hollow ground-floor lobby behind entrance_main (X in [-4.5..+4.5], Z in [4.5..10.0], Y in [0.16..3.45])
    mbCantera.addBox(-4.6, 1.80, 7.25, 0.28, 3.30, 5.5, colCream, { groundY: 0.16 });
    mbCantera.addBox(4.6, 1.80, 7.25, 0.28, 3.30, 5.5, colCream, { groundY: 0.16 });
    mbCantera.addBox(0, 1.80, 4.5, 9.4, 3.30, 0.28, colSand, { groundY: 0.16 }); // Rear lobby accent wall
    mbCantera.addBox(0, 3.48, 7.25, 9.4, 0.22, 5.5, colWhite, { groundY: 3.4 }); // Lobby ceiling
    // Reception desk, waiting lounge sofa & glowing amber ceiling pendants inside walkable foyer!
    mbSteel.addBox(0, 0.68, 5.6, 2.8, 1.02, 0.78, colDark, { groundY: 0.16 });
    mbCantera.addBox(0, 1.22, 5.6, 2.95, 0.08, 0.90, colWhite, { groundY: 1.1 });
    mbSteel.addBox(-3.2, 0.56, 7.2, 0.85, 0.78, 2.4, colTerra, { groundY: 0.16 });
    for (const px of [-2.0, 0.0, 2.0]) {
      mbSteel.addCylinder(px, 2.85, 7.2, 0.02, 0.02, 0.62, 8, colDark, { groundY: 2.8 });
      mbGlow.addSphere(px, 2.75, 7.2, 0.16, 0.16, 0.16, 12, 16, colAmber, { groundY: 2.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // 4. facade_buildings_row (3 Multi-volume Ciudad Granja warm cantera/concrete residences & boutiques — leaving central foyer 100% hollow & open!)
  const roofs = [];
  {
    const grp = scene.createMeshGroup("facade_buildings_row");
    const mbSt = grp.addPrimitive(matStucco, "paraisos_multi_volume_facades");
    const mbGlass = grp.addPrimitive(matGlass, "paraisos_windows");
    const mbSteel = grp.addPrimitive(matSteel, "paraisos_balconies_and_gates");
    const mbGlow = grp.addPrimitive(matGlow, "paraisos_warm_interior_windows");

    // West building (-30..-11 X), Central building (-10..+10 X — hollow ground foyer in Z=4.5..10!), East building (+11..+30 X)
    const sideVols = [
      { cx: -20.5, w: 19.0, d: 21.0, h: 11.4, floors: 3, col: colCream, whiteRoof: true },
      { cx: 20.5, w: 19.0, d: 21.0, h: 10.6, floors: 3, col: colTerra, whiteRoof: false },
    ];
    for (const v of sideVols) {
      roofs.push({ cx: v.cx, cz: -0.5, w: v.w, d: v.d, y: 0.16 + v.h, whiteRoof: v.whiteRoof });
      mbSt.addBox(v.cx, 0.16 + v.h * 0.5, -0.5, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      mbSt.addCorniceProfile(v.cx, 0.16 + v.h - 0.3, -0.5, 0, 0.65, null, colWhite, { wrapRect: [v.w + 0.4, v.d + 0.4], height: 0.70, groundY: v.h });
      // Recessed cochera gate on front (+10.0 Z)
      mbSteel.addBox(v.cx, 1.56, 10.02, 5.0, 2.8, 0.12, colDark, { groundY: 0.16 });
      for (let f = 1; f < v.floors; f++) {
        const fy = 0.16 + f * 3.5;
        for (let b = -2; b <= 2; b++) {
          const wx = v.cx + b * 3.4;
          mbGlow.addBox(wx, fy + 1.5, 10.04, 2.2, 2.1, 0.10, shadeColor(colAmber, 0.65), { groundY: fy, aoStrength: 0.08 });
          mbSt.addBox(wx, fy + 0.25, 10.48, 2.6, 0.22, 0.90, colWhite, { groundY: fy });
          mbSteel.addTube([[wx - 1.25, fy + 1.18, 10.88], [wx + 1.25, fy + 1.18, 10.88]], 0.030, 8, colDark, { groundY: fy });
          for (let p = -3; p <= 3; p++) mbSteel.addCylinder(wx + p * 0.36, fy + 0.36, 10.88, 0.015, 0.015, 0.82, 6, colDark, { groundY: fy });
        }
      }
    }
    // Central building (-10..+10 X, Z = -11..+10, H = 14.2 m) constructed AROUND the open ground foyer (X in [-4.6..+4.6], Z in [4.5..10.0], Y < 3.55)!
    roofs.push({ cx: 0, cz: -0.5, w: 20.0, d: 21.0, y: 14.36, whiteRoof: true });
    // Rear solid core behind foyer (Z = -11..+4.5) + Left/Right ground wings (X = -10..-4.6 & +4.6..+10) + Upper floors (Y = 3.58..14.36)!
    mbSt.addBox(0, 1.88, -3.25, 20.0, 3.42, 15.5, colSand, { groundY: 0.16 });
    mbSt.addBox(-7.3, 1.88, 7.25, 5.4, 3.42, 5.5, colSand, { groundY: 0.16 });
    mbSt.addBox(7.3, 1.88, 7.25, 5.4, 3.42, 5.5, colSand, { groundY: 0.16 });
    // Front foyer cheek walls left/right of the 2.6m doorway (X = -4.6..-1.4 & +1.4..+4.6)
    mbSt.addBox(-3.0, 1.88, 10.0, 3.2, 3.42, 0.30, colCream, { groundY: 0.16 });
    mbSt.addBox(3.0, 1.88, 10.0, 3.2, 3.42, 0.30, colCream, { groundY: 0.16 });
    // Full upper 3 floors above Y = 3.58 m
    mbSt.addBox(0, 8.97, -0.5, 20.0, 10.78, 21.0, colSand, { groundY: 3.58 });
    mbSt.addCorniceProfile(0, 14.0, -0.5, 0, 0.72, null, colWhite, { wrapRect: [20.5, 21.5], height: 0.78, groundY: 13.5 });
    for (let f = 1; f <= 3; f++) {
      const fy = 0.16 + f * 3.5;
      for (let b = -2; b <= 2; b++) {
        const wx = b * 3.6;
        mbGlass.addBox(wx, fy + 1.5, 10.04, 2.4, 2.1, 0.10, colDark, { groundY: fy });
        mbSt.addBox(wx, fy + 0.25, 10.48, 2.8, 0.22, 0.90, colWhite, { groundY: fy });
        mbSteel.addTube([[wx - 1.35, fy + 1.18, 10.88], [wx + 1.35, fy + 1.18, 10.88]], 0.032, 8, colDark, { groundY: fy });
        for (let p = -3; p <= 3; p++) mbSteel.addCylinder(wx + p * 0.40, fy + 0.36, 10.88, 0.015, 0.015, 0.82, 6, colDark, { groundY: fy });
      }
    }
    childNodes.push(scene.addNode({ name: "facade_buildings_row", mesh: grp.index }));
  }

  // 5. azotea_rooftops (Waterproof terracotta/white azoteas, parapets, skylights, solar heaters, tinacos & HVAC!)
  {
    const grp = scene.createMeshGroup("azotea_rooftops");
    const mbAz = grp.addPrimitive(matStucco, "paraisos_azoteas_parapets");
    const mbEq = grp.addPrimitive(matSteel, "paraisos_rooftop_solar_hvac");
    const mbSky = grp.addPrimitive(matGlass, "paraisos_rooftop_skylights");

    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.whiteRoof ? colWhite : colTerra, { groundY: r.y });
      for (const sz of [-r.d * 0.5 + 0.16, r.d * 0.5 - 0.16]) mbAz.addBox(r.cx, r.y + 0.52, r.cz + sz, r.w, 1.04, 0.32, colCream, { groundY: r.y });
      for (const sx of [-r.w * 0.5 + 0.16, r.w * 0.5 - 0.16]) mbAz.addBox(r.cx + sx, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colCream, { groundY: r.y });
      // Evacuated-tube solar water heater + ribbed tinaco + HVAC condenser + pyramidal skylight!
      mbEq.addTube([[r.cx - 1.2, r.y + 1.35, r.cz - 4.5], [r.cx + 1.2, r.y + 1.35, r.cz - 4.5]], 0.22, 24, colWhite, { groundY: r.y });
      for (let t = 0; t < 16; t++) {
        const tx = r.cx - 1.05 + (2.10 * t) / 15;
        mbEq.addTube([[tx, r.y + 1.22, r.cz - 4.4], [tx, r.y + 0.24, r.cz - 2.8]], 0.025, 10, colDark, { groundY: r.y });
      }
      mbAz.addLathe(r.cx + 4.8, r.y + 0.08, r.cz - 5.2, [[0.54, 0.0], [0.58, 0.35], [0.52, 0.58], [0.58, 0.88], [0.24, 1.28], [0.0, 1.32]], 28, idx % 2 === 0 ? colDark : colSand, { groundY: r.y });
      mbSky.addLathe(r.cx, r.y + 0.28, r.cz + 3.2, [[1.85, 0.0], [1.20, 0.58], [0.0, 1.02]], 12, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbEq.addBox(r.cx - 4.6, r.y + 0.54, r.cz + 4.2, 2.2, 0.96, 1.6, colWhite, { groundY: r.y });
      mbEq.addRing(r.cx - 4.6, r.y + 1.04, r.cz + 4.2, 0.34, 0.46, 0.06, 20, colDark, { groundY: r.y + 0.9 });
    }
    childNodes.push(scene.addNode({ name: "azotea_rooftops", mesh: grp.index }));
  }

  // 6. tree_wells_jacaranda (Lush off-asphalt Ciudad Granja Jacaranda & Ficus boulevard tree wells + bronze streetlamps!)
  {
    const grp = scene.createMeshGroup("tree_wells_jacaranda");
    const mbPit = grp.addPrimitive(matConc, "jacaranda_tree_wells");
    const mbBotA = grp.addPrimitive(matBot, "jacaranda_trees_west");
    const mbBotB = grp.addPrimitive(matBot, "jacaranda_trees_east");
    const mbLamp = grp.addPrimitive(matGlow, "streetlamps_amber_globes");

    const westPits = [[-29, 11.1], [-15, 11.1], [-7, 11.1], [-31, 2], [-31, -8], [-22, -14], [-8, -14]];
    const eastPits = [[7, 11.1], [15, 11.1], [29, 11.1], [31, 2], [31, -8], [8, -14], [22, -14]];
    for (let i = 0; i < westPits.length; i++) {
      const [px, pz] = westPits[i];
      mbPit.addRing(px, 0.16, pz, 0.78, 1.05, 0.18, 18, colWhite, { groundY: 0.16 });
      mbBotA.addTreeCluster(px, 0.16, pz, 3, 1.3, 9.2 + (i % 3) * 0.7, colDark, i % 2 === 0 ? colJacaranda : colJade, { seed: 16601 + i * 29, canopyLatSegs: 12, canopyLonSegs: 15 });
    }
    for (let i = 0; i < eastPits.length; i++) {
      const [px, pz] = eastPits[i];
      mbPit.addRing(px, 0.16, pz, 0.78, 1.05, 0.18, 18, colWhite, { groundY: 0.16 });
      mbBotB.addTreeCluster(px, 0.16, pz, 3, 1.3, 9.2 + (i % 3) * 0.7, colDark, i % 2 === 1 ? colJacaranda : colJade, { seed: 16651 + i * 31, canopyLatSegs: 12, canopyLonSegs: 15 });
    }
    for (const lx of [-24, -11, 11, 24]) {
      mbPit.addLathe(lx, 0.16, 11.4, [[0.18, 0.0], [0.18, 0.22], [0.10, 4.45], [0.18, 4.65]], 14, colDark, { groundY: 0.16 });
      mbLamp.addSphere(lx, 5.05, 11.4, 0.22, 0.26, 0.22, 10, 14, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "tree_wells_jacaranda", mesh: grp.index }));
  }

  scene.addNode({ name: "C166_Calzada_Paraisos_Root", children: childNodes, isRoot: true, extras: { shardId: "C166", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C166", title: "Calzada de los Paraisos Cobblestone Blvd North", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "C166_calzada_paraisos_cobblestone_n.glb", builderScript: "build_C166.mjs",
    lat: 20.68695, lon: -103.4558, catedralOffsetM: [-11259.4, 0.0, -1132.6], yawDeg: 14.5,
    dimensionsM: { widthX: 68.0, heightY: 16.0, depthZ: 32.0 }, uiAccentHex: "#FF6B00",
    parts: ["road_cobble_asphalt", "banqueta_016m_curbs", "entrance_main", "facade_buildings_row", "azotea_rooftops", "tree_wells_jacaranda"],
    entrances: [{ id: "entrance_main", streetName: "Calzada de los Paraisos", side: "+Z", localX: 0.0, localZ: 10.0, widthM: 2.6, heightM: 3.2, hollowDepthM: 5.0 }],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C166_calzada_paraisos_cobblestone_n.glb:", JSON.stringify(stats));
}

buildCalzadaParaisosNorth();
