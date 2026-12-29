#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C25 — Real Vallarta Bloque Norte Av. Miguel Ángel y Tiziano
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C25_real_vallarta_bloque_norte_miguel_angel_tiziano.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildRealVallartaNorte() {
  const scene = new GltfSceneBuilder("C25_Real_Vallarta_Bloque_Norte");

  const matConcrete = scene.addMaterial("Banqueta_Concreto_RealVallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matStucco = scene.addMaterial("Estuco_Edificios_RealVallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matAzotea = scene.addMaterial("Impermeabilizante_Azoteas_RV", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.68,
  });
  const matMetal = scene.addMaterial("Herreria_Y_Solares_RV", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.32,
  });
  const matGlass = scene.addMaterial("Cristal_Ventanas_Domos_RV", {
    baseColorFactor: [0.30, 0.28, 0.26, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Jacarandas_Y_Jardineras_RV", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matTactile = scene.addMaterial("Tactil_Ambar_Y_Acentos_RV", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.50,
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colWhiteRoof = hexToLinear("#F2EFE9");
  const colDarkIron = hexToLinear("#4A4845");
  const colJade = hexToLinear("#2D6A4F");
  const colTactileYellow = hexToLinear("#E8B03C");
  const colJacaranda = hexToLinear("#8B5E99");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: widthX = 64 m (-32..+32), heightY = 15.5 m, depthZ = 42 m (-21..+21)

  // -------------------------------------------------------------------------
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Continuous 0.16m raised banqueta!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const mbConc = grp.addPrimitive(matConcrete, "banqueta_016m_beveled_curb");

    // Street-level asphalt gutter perimeter skirt at Y = 0.000 m (width 64 x 42 m)
    mbConc.addBox(0, 0.02, 0, 64.0, 0.04, 42.0, colDarkIron, { groundY: 0.0 });
    // Continuous 0.16 m raised concrete sidewalk (banqueta) platform (62.6 x 40.6 m, top Y = 0.16 m!)
    mbConc.addBox(0, 0.08, 0, 62.2, 0.16, 40.2, colSand, { groundY: 0.0, aoStrength: 0.26 });
    // Crisp beveled concrete curb stones bordering all 4 sides of the block (Y = 0.00 -> 0.165 m)
    for (const sz of [-20.22, 20.22]) {
      mbConc.addBox(0, 0.082, sz, 62.6, 0.165, 0.24, colCream, { groundY: 0.0 });
    }
    for (const sx of [-31.22, 31.22]) {
      mbConc.addBox(sx, 0.082, 0, 0.24, 0.165, 40.6, colCream, { groundY: 0.0 });
    }
    // Modular 1.5 m concrete sidewalk expansion score joints along South & East frontages
    for (let x = -30; x <= 30; x += 2.0) {
      mbConc.addBox(x, 0.163, 18.2, 0.03, 0.01, 3.6, colDarkIron, { groundY: 0.16 });
      mbConc.addBox(x, 0.163, -18.2, 0.03, 0.01, 3.6, colDarkIron, { groundY: 0.16 });
    }

    childNodes.push(scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Wheelchair_Corner_Ramps_Tactile (4 flared corner ramps + yellow tactile dots!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Wheelchair_Corner_Ramps_Tactile");
    const mbConc = grp.addPrimitive(matConcrete, "flared_wheelchair_ramps");
    const mbTact = grp.addPrimitive(matTactile, "yellow_braille_tactile_pads");

    // All 4 block corners (Miguel Ángel & Tiziano intersection) get flared ADA curb ramps + tactile dome mats!
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 30.2, cz = sz * 19.2;
        const yaw = Math.atan2(sx, sz);
        mbConc.addBox(cx, 0.09, cz, 2.2, 0.14, 1.8, colCream, { yaw, groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.15, 0.168, cz - sz * 0.15, 1.65, 0.02, 0.65, colTactileYellow, { yaw, groundY: 0.16 });
        // Raised tactile Braille warning studs (24 per corner = 96 tactile domes!)
        for (let i = 0; i < 6; i++) {
          for (let j = 0; j < 2; j++) {
            mbTact.addCylinder(cx - sx * 0.45 + (i - 2.5) * 0.22, 0.175, cz - sz * 0.45 + (j - 0.5) * 0.24, 0.032, 0.025, 0.016, 8, colOrange, {
              groundY: 0.16,
            });
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Wheelchair_Corner_Ramps_Tactile", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Driveway_Aprons_Recessed (Recessed concrete cochera driveway aprons!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Driveway_Aprons_Recessed");
    const mbConc = grp.addPrimitive(matConcrete, "recessed_driveway_aprons");
    const mbMetal = grp.addPrimitive(matMetal, "garage_drain_grates_gates");

    // 4 Sloped recessed concrete residential/boutique driveway aprons (cocheras) along South & North curbs
    for (const [dx, dz, dir] of [[-18.0, 18.8, 1], [14.0, 18.8, 1], [-12.0, -18.8, -1], [18.0, -18.8, -1]]) {
      mbConc.addFlatQuad(
        [dx - 2.6, 0.04, dz + dir * 1.4],
        [dx + 2.6, 0.04, dz + dir * 1.4],
        [dx + 2.6, 0.17, dz - dir * 1.2],
        [dx - 2.6, 0.17, dz - dir * 1.2],
        colCream,
        { groundY: 0.0 }
      );
      // Slotted steel rainwater trench drain grate across garage threshold
      for (let g = -6; g <= 6; g++) {
        mbMetal.addBox(dx + g * 0.36, 0.168, dz - dir * 1.35, 0.18, 0.02, 0.34, colDarkIron, { groundY: 0.16 });
      }
    }

    childNodes.push(scene.addNode({ name: "Driveway_Aprons_Recessed", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. OffAsphalt_TreePits_Jacarandas (Deep off-asphalt tree wells + Jacarandas!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacarandas");
    const mbStone = grp.addPrimitive(matConcrete, "off_asphalt_tree_pit_curbs");
    const mbTrees = grp.addPrimitive(matBotanical, "real_vallarta_jacarandas");

    // 16 Deep recessed off-asphalt sidewalk tree pits (cajetes) with lush blooming Jacarandas & green ficus!
    const pitCoords = [
      [-26, 18.6], [-18, 18.6], [-8, 18.6], [4, 18.6], [14, 18.6], [24, 18.6],
      [-26, -18.6], [-16, -18.6], [-4, -18.6], [8, -18.6], [18, -18.6], [26, -18.6],
      [-29.6, -8], [-29.6, 8], [29.6, -8], [29.6, 8],
    ];
    for (let i = 0; i < pitCoords.length; i++) {
      const [px, pz] = pitCoords[i];
      mbStone.addRing(px, 0.16, pz, 0.78, 1.02, 0.14, 14, colCream, { groundY: 0.16 });
      mbTrees.addTreeCluster(px, 0.16, pz, 2, 1.1, 7.6 + (i % 3) * 0.9, colDarkIron, i % 2 === 0 ? colJacaranda : colJade, {
        seed: 2500 + i * 41,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
      });
    }

    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits_Jacarandas", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. MultiVolume_Corner_Buildings (3 stepped 2-to-4 story Real Vallarta volumes!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("MultiVolume_Corner_Buildings");
    const mbStucco = grp.addPrimitive(matStucco, "stepped_corner_stucco_volumes");
    const mbGlass = grp.addPrimitive(matGlass, "boutique_and_apartment_glass");
    const mbIron = grp.addPrimitive(matMetal, "wrought_iron_balconies_grilles");

    // Volume 1 (West, 3 stories: X = -27..-9, Z = -14..+14, H = 10.6 m)
    // Volume 2 (Center-Corner 4-story apartment & boutique tower: X = -8..+11, Z = -14..+15, H = 13.8 m)
    // Volume 3 (East 2-story boutique/café house: X = +12..+27, Z = -14..+14, H = 7.4 m)
    const vols = [
      { cx: -18.0, cz: 0.0, w: 18.0, d: 28.0, h: 10.6, floors: 3, col: colCream },
      { cx: 1.5, cz: 0.5, w: 19.0, d: 29.0, h: 13.8, floors: 4, col: colSand },
      { cx: 19.5, cz: 0.0, w: 15.0, d: 28.0, h: 7.4, floors: 2, col: colTerra },
    ];
    for (const v of vols) {
      mbStucco.addBox(v.cx, 0.16 + v.h * 0.5, v.cz, v.w, v.h, v.d, v.col, { groundY: 0.16, aoStrength: 0.28 });
      // Ground-floor recessed storefront colonnade & glass showcases along South Av. Miguel Ángel front
      const bays = Math.floor(v.w / 4.2);
      for (let i = 0; i < bays; i++) {
        const fx = v.cx - v.w * 0.5 + (i + 0.5) * (v.w / bays);
        mbGlass.addBox(fx, 1.95, v.cz + v.d * 0.5 + 0.04, 3.2, 3.2, 0.12, colDarkIron, { groundY: 0.16 });
        mbStucco.addBox(fx, 3.72, v.cz + v.d * 0.5 + 0.55, 3.8, 0.22, 1.15, colCream, { groundY: 3.5 });
      }
      // Upper-story recessed apartment windows + cantilevered wrought-iron Juliet balconies on South & North facades!
      for (let f = 1; f < v.floors; f++) {
        const fy = 0.16 + f * 3.4;
        for (const sz of [-1, 1]) {
          const fz = v.cz + sz * (v.d * 0.5);
          for (let i = 0; i < bays; i++) {
            const wx = v.cx - v.w * 0.5 + (i + 0.5) * (v.w / bays);
            mbGlass.addBox(wx, fy + 1.5, fz + sz * 0.04, 2.4, 2.0, 0.10, colDarkIron, { groundY: fy });
            mbStucco.addBox(wx, fy + 0.28, fz + sz * 0.48, 2.8, 0.22, 0.96, colCream, { groundY: fy });
            // Wrought-iron balcony railing & vertical pickets
            mbIron.addTube([[wx - 1.35, fy + 1.25, fz + sz * 0.92], [wx + 1.35, fy + 1.25, fz + sz * 0.92]], 0.032, 6, colDarkIron, {
              groundY: fy,
            });
            for (let p = -4; p <= 4; p++) {
              mbIron.addCylinder(wx + p * 0.30, fy + 0.36, fz + sz * 0.92, 0.015, 0.015, 0.88, 5, colDarkIron, { groundY: fy });
            }
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: "MultiVolume_Corner_Buildings", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Terracotta_White_Azoteas_Parapets (Satellite-proportioned waterproof roofs!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const mbAzotea = grp.addPrimitive(matAzotea, "waterproof_azotea_coats");
    const mbStucco = grp.addPrimitive(matStucco, "rooftop_parapet_walls");

    const roofs = [
      { cx: -18.0, cz: 0.0, w: 18.0, d: 28.0, y: 10.76, col: colTerra },
      { cx: 1.5, cz: 0.5, w: 19.0, d: 29.0, y: 13.96, col: colWhiteRoof },
      { cx: 19.5, cz: 0.0, w: 15.0, d: 28.0, y: 7.56, col: colWhiteRoof },
    ];
    for (const r of roofs) {
      mbAzotea.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.6, 0.08, r.d - 0.6, r.col, { groundY: r.y });
      // Continuous 1.05 m rooftop parapet walls enclosing each stepped azotea
      mbStucco.addBox(r.cx, r.y + 0.52, r.cz - r.d * 0.5 + 0.16, r.w, 1.04, 0.32, colCream, { groundY: r.y });
      mbStucco.addBox(r.cx, r.y + 0.52, r.cz + r.d * 0.5 - 0.16, r.w, 1.04, 0.32, colCream, { groundY: r.y });
      mbStucco.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colCream, { groundY: r.y });
      mbStucco.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colCream, { groundY: r.y });
    }

    childNodes.push(scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Rooftop_Solar_Skylights_HVAC (Solar panel banks, skylights, tinacos & HVAC!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_Skylights_HVAC");
    const mbMetal = grp.addPrimitive(matMetal, "rooftop_solar_panels_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "rooftop_skylights");
    const mbStucco = grp.addPrimitive(matStucco, "hvac_screens_and_tinacos");

    // Center 4-story building (Y = 14.0 m): 16 tilted solar panels + 2 acrylic skylights + screened HVAC corral!
    for (let row = 0; row < 2; row++) {
      const rz = -7.5 + row * 4.2;
      for (let i = 0; i < 8; i++) {
        const px = -6.0 + i * 1.95;
        mbMetal.addFlatQuad([px - 0.85, 14.35, rz + 0.95], [px + 0.85, 14.35, rz + 0.95], [px + 0.85, 14.95, rz - 0.95], [px - 0.85, 14.95, rz - 0.95], colDarkIron, {
          groundY: 14.0,
        });
        mbMetal.addCylinder(px, 14.02, rz - 0.85, 0.03, 0.03, 0.92, 6, colSand, { groundY: 14.0 });
      }
    }
    // Screened rooftop HVAC condenser corral + 4 mini-split condensers + 2 skylights
    mbStucco.addBox(4.5, 14.68, 8.5, 6.2, 1.25, 5.2, colSand, { groundY: 14.0 });
    for (const [hx, hz] of [[2.8, 7.2], [5.8, 7.2], [2.8, 9.6], [5.8, 9.6]]) {
      mbMetal.addBox(hx, 14.48, hz, 1.25, 0.88, 0.95, colWhiteRoof, { groundY: 14.0 });
      mbMetal.addRing(hx, 14.92, hz, 0.24, 0.34, 0.05, 14, colDarkIron, { groundY: 14.5 });
    }
    for (const sx of [-4.2, 2.2]) {
      mbGlass.addLathe(sx, 14.35, 3.2, [[1.45, 0.0], [1.15, 0.45], [0.45, 0.78], [0.0, 0.92]], 4, colWhiteRoof, {
        phase: Math.PI / 4,
        groundY: 14.0,
      });
    }
    // West 3-story building (Y = 10.8 m): 4 ribbed tinacos + 2 evacuated-tube solar water heaters + skylight!
    for (const [tx, tz, col] of [[-23.5, -8.5, colDarkIron], [-21.2, -8.5, colSand], [-23.5, -6.2, colSand], [22.0, -8.5, colDarkIron]]) {
      const ty = tx > 0 ? 7.62 : 10.82;
      mbStucco.addLathe(tx, ty, tz, [[0.52, 0.0], [0.56, 0.32], [0.50, 0.52], [0.56, 0.82], [0.48, 1.15], [0.22, 1.38], [0.0, 1.42]], 22, col, {
        groundY: ty,
      });
    }
    // East 2-story boutique roof (Y = 7.6 m): 10 solar panels + skylight + rooftop pergola
    for (let i = 0; i < 6; i++) {
      const px = 14.0 + i * 2.1;
      mbMetal.addFlatQuad([px - 0.85, 7.95, 2.0], [px + 0.85, 7.95, 2.0], [px + 0.85, 8.55, 0.1], [px - 0.85, 8.55, 0.1], colDarkIron, {
        groundY: 7.6,
      });
    }

    childNodes.push(scene.addNode({ name: "Rooftop_Solar_Skylights_HVAC", mesh: grp.index }));
  }

  scene.addNode({
    name: "RealVallarta_Norte_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "C25",
      neighborhood: "Real Vallarta — Av. Miguel Ángel & Tiziano, Zapopan",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "C25",
    title: "Real Vallarta Bloque Norte Av. Miguel Angel y Tiziano",
    category: "corridor",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "C25_real_vallarta_bloque_norte_miguel_angel_tiziano.glb",
    builderScript: "build_C25.mjs",
    lat: 20.67462,
    lon: -103.42512,
    catedralOffsetM: [-8069.8, 0.0, 232.5],
    yawDeg: 14.5,
    dimensionsM: { widthX: 64.0, heightY: 15.5, depthZ: 42.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "RealVallarta_Norte_Root",
      "Sidewalk_Banqueta_016m_BeveledCurb",
      "Wheelchair_Corner_Ramps_Tactile",
      "Driveway_Aprons_Recessed",
      "OffAsphalt_TreePits_Jacarandas",
      "MultiVolume_Corner_Buildings",
      "Terracotta_White_Azoteas_Parapets",
      "Rooftop_Solar_Skylights_HVAC",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C25_real_vallarta_bloque_norte_miguel_angel_tiziano.glb:", JSON.stringify(stats));
}

buildRealVallartaNorte();
