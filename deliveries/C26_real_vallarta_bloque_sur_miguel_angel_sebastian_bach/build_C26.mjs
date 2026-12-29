#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C26 — Real Vallarta Bloque Sur Av. Miguel Ángel y Sebastián Bach
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C26_real_vallarta_bloque_sur_miguel_angel_sebastian_bach.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildRealVallartaSur() {
  const scene = new GltfSceneBuilder("C26_Real_Vallarta_Bloque_Sur");

  const matConc = scene.addMaterial("Banqueta_RV_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStucco = scene.addMaterial("Locales_RV_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matAzotea = scene.addMaterial("Azoteas_Terracota_RV_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Toldos_HVAC_RV_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.34 });
  const matGlass = scene.addMaterial("Cristal_Locales_RV_Sur", { baseColorFactor: [0.30, 0.28, 0.26, 1], metallicFactor: 0.22, roughnessFactor: 0.10, doubleSided: true });
  const matBot = scene.addMaterial("Ficus_RV_Sur", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Tactil_Marquesinas_RV_Sur", { baseColorFactor: [1, 0.88, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.58, 0.14] });

  const colCream = hexToLinear("#E5D6BF");
  const colSand = hexToLinear("#C89D72");
  const colTerra = hexToLinear("#A95B3B");
  const colWhite = hexToLinear("#EFECE6");
  const colDark = hexToLinear("#3E3B38");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#468259");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // 1. Sidewalk_Banqueta_016m_Curbs
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_Curbs");
    const mb = grp.addPrimitive(matConc, "rvs_banquetas_016m");
    mb.addBox(0, 0.02, 0, 68.0, 0.04, 44.0, colDark, { groundY: 0.0 });
    mb.addBox(0, 0.08, 0, 66.2, 0.16, 42.2, colCream, { groundY: 0.0 });
    for (const sz of [-21.22, 21.22]) mb.addBox(0, 0.082, sz, 66.6, 0.165, 0.26, colWhite, { groundY: 0.0 });
    for (const sx of [-33.22, 33.22]) mb.addBox(sx, 0.082, 0, 0.26, 0.165, 42.6, colWhite, { groundY: 0.0 });
    for (let x = -30; x <= 30; x += 2.0) {
      mb.addBox(x, 0.164, 19.2, 0.03, 0.01, 3.6, colDark, { groundY: 0.16 });
      mb.addBox(x, 0.164, -19.2, 0.03, 0.01, 3.6, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Sidewalk_Banqueta_016m_Curbs", mesh: grp.index }));
  }

  // 2. Chamfered_Wheelchair_Corner_Ramps
  {
    const grp = scene.createMeshGroup("Chamfered_Wheelchair_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConc, "rvs_ada_ramps");
    const mbGlow = grp.addPrimitive(matGlow, "rvs_tactile_mats");
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 32.0, cz = sz * 20.0, yaw = Math.atan2(sx, sz);
        mbConc.addBox(cx, 0.09, cz, 2.4, 0.14, 1.8, colWhite, { yaw, groundY: 0.0 });
        mbGlow.addBox(cx - sx * 0.15, 0.168, cz - sz * 0.15, 1.65, 0.02, 0.65, colAmber, { yaw, groundY: 0.16, aoStrength: 0.08 });
        for (let i = 0; i < 6; i++) mbGlow.addCylinder(cx - sx * 0.35 + (i - 2.5) * 0.22, 0.175, cz - sz * 0.35, 0.030, 0.024, 0.015, 8, colOrange, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Chamfered_Wheelchair_Corner_Ramps", mesh: grp.index }));
  }

  // 3. Driveway_Aprons_And_Drains
  {
    const grp = scene.createMeshGroup("Driveway_Aprons_And_Drains");
    const mbConc = grp.addPrimitive(matConc, "rvs_driveway_aprons");
    const mbSteel = grp.addPrimitive(matSteel, "rvs_drain_grates");
    for (const [dx, dz, dir] of [[-19, 19.6, 1], [15, 19.6, 1], [-15, -19.6, -1], [19, -19.6, -1]]) {
      mbConc.addFlatQuad([dx - 2.6, 0.04, dz + dir * 1.5], [dx + 2.6, 0.04, dz + dir * 1.5], [dx + 2.6, 0.168, dz - dir * 1.3], [dx - 2.6, 0.168, dz - dir * 1.3], colWhite, { groundY: 0.0 });
      for (let g = -6; g <= 6; g++) mbSteel.addBox(dx + g * 0.40, 0.168, dz - dir * 1.45, 0.18, 0.02, 0.34, colDark, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "Driveway_Aprons_And_Drains", mesh: grp.index }));
  }

  // 4. OffAsphalt_Ficus_TreePits (18 Lush sculpted Real Vallarta ficus!)
  {
    const grp = scene.createMeshGroup("OffAsphalt_Ficus_TreePits");
    const mbStone = grp.addPrimitive(matConc, "rvs_tree_pits");
    const mbBot = grp.addPrimitive(matBot, "rvs_ficus_trees");
    const pits = [
      [-28, 19.4], [-18, 19.4], [-8, 19.4], [2, 19.4], [12, 19.4], [26, 19.4],
      [-28, -19.4], [-16, -19.4], [-4, -19.4], [6, -19.4], [16, -19.4], [28, -19.4],
      [-31.4, -10], [-31.4, 0], [-31.4, 10], [31.4, -10], [31.4, 0], [31.4, 10],
    ];
    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      mbStone.addRing(px, 0.16, pz, 0.78, 1.04, 0.14, 14, colWhite, { groundY: 0.16 });
      mbBot.addTreeCluster(px, 0.16, pz, 2, 1.1, 8.4 + (i % 3) * 0.8, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 2600 + i * 37,
        canopyLatSegs: 11,
        canopyLonSegs: 13,
      });
    }
    childNodes.push(scene.addNode({ name: "OffAsphalt_Ficus_TreePits", mesh: grp.index }));
  }

  // 5. MultiVolume_Corner_Storefronts
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Corner_Storefronts");
    const mbSt = grp.addPrimitive(matStucco, "rvs_storefront_volumes");
    const mbGlass = grp.addPrimitive(matGlass, "rvs_storefront_glass");
    const mbSteel = grp.addPrimitive(matSteel, "rvs_awnings_balconies");
    const mbGlow = grp.addPrimitive(matGlow, "rvs_marquee_fascias");

    const vols = [
      { cx: -21.0, w: 16.0, d: 29.0, h: 10.6, floors: 3, col: colCream },
      { cx: -3.5, w: 17.5, d: 30.0, h: 13.0, floors: 4, col: colSand },
      { cx: 14.5, w: 17.0, d: 29.0, h: 10.2, floors: 3, col: colTerra },
    ];
    for (const v of vols) {
      roofs.push({ cx: v.cx, cz: 0, w: v.w, d: v.d, y: 0.16 + v.h });
      mbSt.addBox(v.cx, 0.16 + v.h * 0.5, 0, v.w, v.h, v.d, v.col, { groundY: 0.16 });
      const bays = Math.floor(v.w / 4.2);
      for (const sz of [-1, 1]) {
        const fz = sz * (v.d * 0.5);
        for (let i = 0; i < bays; i++) {
          const wx = v.cx - v.w * 0.5 + (i + 0.5) * (v.w / bays);
          mbGlass.addBox(wx, 2.0, fz + sz * 0.06, 3.2, 3.2, 0.12, colDark, { groundY: 0.16 });
          mbSteel.addBox(wx, 3.85, fz + sz * 0.72, 3.6, 0.22, 1.4, colTerra, { groundY: 3.5 });
        }
        mbGlow.addBox(v.cx, 4.25, fz + sz * 0.22, v.w * 0.60, 0.48, 0.14, colOrange, { groundY: 3.8, aoStrength: 0.04 });
        for (let f = 1; f < v.floors; f++) {
          const fy = 0.16 + f * 3.2;
          for (let i = 0; i < bays; i++) {
            const wx = v.cx - v.w * 0.5 + (i + 0.5) * (v.w / bays);
            mbGlass.addBox(wx, fy + 1.4, fz + sz * 0.04, 2.4, 2.0, 0.10, colDark, { groundY: fy });
            mbSt.addBox(wx, fy + 0.26, fz + sz * 0.44, 2.8, 0.22, 0.88, colWhite, { groundY: fy });
            mbSteel.addTube([[wx - 1.3, fy + 1.18, fz + sz * 0.84], [wx + 1.3, fy + 1.18, fz + sz * 0.84]], 0.030, 6, colDark, { groundY: fy });
          }
        }
      }
    }
    // Chamfered corner landmark storefront bay at SE corner (X = +24, Z = +12.5)
    mbSt.addBox(24.5, 5.2, 12.0, 6.8, 10.0, 6.8, colWhite, { yaw: Math.PI * 0.25, groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "MultiVolume_Corner_Storefronts", mesh: grp.index }));
  }

  // 6. Azoteas_Terracotta_Waterproof_Roofs
  {
    const grp = scene.createMeshGroup("Azoteas_Terracotta_Waterproof_Roofs");
    const mbAz = grp.addPrimitive(matAzotea, "rvs_terracotta_azoteas");
    const mbWall = grp.addPrimitive(matStucco, "rvs_parapets");
    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colTerra, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Azoteas_Terracotta_Waterproof_Roofs", mesh: grp.index }));
  }

  // 7. Rooftop_Skylights_And_HVAC
  {
    const grp = scene.createMeshGroup("Rooftop_Skylights_And_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "rvs_rooftop_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "rvs_rooftop_skylights");
    const mbPoly = grp.addPrimitive(matStucco, "rvs_rooftop_tinacos");
    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      mbGlass.addLathe(r.cx, r.y + 0.28, -3.5, [[1.65, 0.0], [1.10, 0.52], [0.0, 0.90]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbSteel.addBox(r.cx - 2.6, r.y + 0.52, 6.5, 2.2, 0.92, 1.6, colWhite, { groundY: r.y });
      mbSteel.addRing(r.cx - 2.6, r.y + 1.02, 6.5, 0.34, 0.46, 0.06, 16, colDark, { groundY: r.y + 0.9 });
      mbPoly.addLathe(r.cx + 2.8, r.y + 0.08, 6.5, [[0.52, 0.0], [0.56, 0.35], [0.50, 0.58], [0.56, 0.88], [0.22, 1.28], [0.0, 1.32]], 22, idx % 2 === 0 ? colDark : colSand, { groundY: r.y });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Skylights_And_HVAC", mesh: grp.index }));
  }

  scene.addNode({ name: "RealVallarta_Sur_Root", children: childNodes, isRoot: true, extras: { shardId: "C26", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C26", title: "Real Vallarta Bloque Sur Av. Miguel Angel y Sebastian Bach", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C26_real_vallarta_bloque_sur_miguel_angel_sebastian_bach.glb", builderScript: "build_C26.mjs",
    lat: 20.67288, lon: -103.42542, catedralOffsetM: [-8101.0, 0.0, 425.1], yawDeg: 14.5,
    dimensionsM: { widthX: 68.0, heightY: 14.0, depthZ: 44.0 }, uiAccentHex: "#D8914E",
    parts: ["RealVallarta_Sur_Root", "Sidewalk_Banqueta_016m_Curbs", "Chamfered_Wheelchair_Corner_Ramps", "Driveway_Aprons_And_Drains", "OffAsphalt_Ficus_TreePits", "MultiVolume_Corner_Storefronts", "Azoteas_Terracotta_Waterproof_Roofs", "Rooftop_Skylights_And_HVAC"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C26_real_vallarta_bloque_sur_miguel_angel_sebastian_bach.glb:", JSON.stringify(stats));
}

buildRealVallartaSur();
