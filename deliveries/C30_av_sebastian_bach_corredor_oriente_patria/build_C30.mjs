#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C30 — Av. Sebastián Bach Corredor Oriente hacia Av. Patria
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C30_av_sebastian_bach_corredor_oriente_patria.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildSebastianBachOriente() {
  const scene = new GltfSceneBuilder("C30_Av_Sebastian_Bach_Corredor_Oriente_Patria");

  const matConcrete = scene.addMaterial("Banqueta_Concreto_Bach", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matStucco = scene.addMaterial("Estuco_Departamentos_Bach", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matAzotea = scene.addMaterial("Impermeabilizante_Bach", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.68,
  });
  const matMetal = scene.addMaterial("Herreria_Solares_Bach", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.32,
  });
  const matGlass = scene.addMaterial("Cristal_Ventanas_Bach", {
    baseColorFactor: [0.30, 0.28, 0.26, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Camellon_Y_Arboles_Bach", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCream = hexToLinear("#E5DAC8");
  const colSand = hexToLinear("#CCB394");
  const colTerra = hexToLinear("#B86743");
  const colWhite = hexToLinear("#F3F0EA");
  const colDark = hexToLinear("#3D3A37");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#46825A");
  const colTactile = hexToLinear("#E8B03C");

  const childNodes = [];
  // Dimensions: widthX = 112 m (-56..+56), heightY = 16 m, depthZ = 42 m (-21..+21)
  // Av. Sebastián Bach runs East-West along X; landscaped camellón at Z = -2..+2;
  // North & South 0.16 m banquetas at Z = ±9..±13; multi-volume 2-to-5-story apartments at Z = ±13..±20.8 m!

  // -------------------------------------------------------------------------
  // 1. Central_Camellon_Green_Strip (Landscaped stone-bordered camellón median!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Camellon_Green_Strip");
    const mbRoad = grp.addPrimitive(matConcrete, "bach_asphalt_and_curbs");
    const mbGreen = grp.addPrimitive(matBotanical, "camellon_turf_and_trees");

    // Full East-West corridor asphalt roadway bed grounded strictly at Y = 0.000 m
    mbRoad.addBox(0, 0.02, 0, 112.0, 0.04, 42.0, colDark, { groundY: 0.0 });
    // Central raised landscaped camellón divider (Z = -1.8..+1.8 m, Y = 0.0..0.22 m)
    mbRoad.addBox(0, 0.11, 0, 102.0, 0.22, 3.6, colCream, { groundY: 0.0, aoStrength: 0.28 });
    mbGreen.addBox(0, 0.20, 0, 100.8, 0.12, 2.9, colJade, { groundY: 0.12 });
    // Sculpted avenue laurel & jacaranda trees + 12 boulevard double-arm streetlamps lining the central Sebastián Bach camellón!
    for (let x = -46; x <= 46; x += 11.5) {
      mbGreen.addTreeCluster(x, 0.24, 0, 1, 0.0, 8.6 + (Math.abs(x) % 3) * 0.7, colDark, Math.abs(x) % 2 === 0 ? colJade : colJadeLight, {
        seed: 3010 + Math.round(Math.abs(x)),
        canopyLatSegs: 10,
        canopyLonSegs: 12,
      });
    }
    for (let x = -40; x <= 40; x += 16) {
      mbRoad.addCylinder(x + 5.5, 0.22, 0, 0.11, 0.08, 6.2, 12, colDark, { groundY: 0.22 });
      for (const sz of [-1, 1]) {
        mbRoad.addTube([[x + 5.5, 6.2, 0], [x + 5.5, 6.5, sz * 1.45]], 0.045, 8, colDark, { groundY: 6.0 });
        mbRoad.addBox(x + 5.5, 6.45, sz * 1.55, 0.28, 0.12, 0.55, colTactile, { groundY: 6.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Central_Camellon_Green_Strip", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Raised_Banquetas_016m_Beveled (Continuous 0.16m North & South sidewalks!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_Beveled");
    const mbConc = grp.addPrimitive(matConcrete, "raised_banquetas_016m");

    for (const sz of [-1, 1]) {
      // Continuous 0.16 m raised concrete banqueta + building lot pad (Z = ±8.6 .. ±20.8 m)
      mbConc.addBox(0, 0.08, sz * 14.7, 110.8, 0.16, 12.2, colSand, { groundY: 0.0 });
      // Crisp beveled concrete curb stone facing Av. Sebastián Bach roadway
      mbConc.addBox(0, 0.082, sz * 8.62, 111.0, 0.165, 0.26, colCream, { groundY: 0.0 });
      for (let x = -54; x <= 54; x += 3.0) {
        mbConc.addBox(x, 0.164, sz * 10.6, 0.03, 0.01, 3.6, colDark, { groundY: 0.16 });
      }
    }

    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_Beveled", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Wheelchair_Ramps_Driveway_Aprons (Corner tactile ramps + sloped aprons!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Wheelchair_Ramps_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConcrete, "ramps_and_driveway_aprons");
    const mbMetal = grp.addPrimitive(matMetal, "tactile_pads_and_trench_grates");

    // 4 Corner flared wheelchair curb ramps with yellow tactile Braille domes
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 54.4, cz = sz * 9.4;
        mbConc.addBox(cx, 0.09, cz, 2.2, 0.14, 1.8, colCream, { groundY: 0.0 });
        mbMetal.addBox(cx - sx * 0.2, 0.168, cz, 1.55, 0.02, 0.65, colTactile, { groundY: 0.16 });
        for (let i = 0; i < 6; i++) {
          mbMetal.addCylinder(cx - sx * 0.2 + (i - 2.5) * 0.22, 0.175, cz, 0.03, 0.024, 0.015, 8, colTerra, { groundY: 0.16 });
        }
      }
    }
    // 6 Commercial & apartment driveway aprons recessed cleanly through the 0.16 m banqueta
    for (const sz of [-1, 1]) {
      for (const dx of [-36, 0, 36]) {
        mbConc.addFlatQuad(
          [dx - 2.6, 0.04, sz * 8.4],
          [dx + 2.6, 0.04, sz * 8.4],
          [dx + 2.6, 0.165, sz * 11.4],
          [dx - 2.6, 0.165, sz * 11.4],
          colCream,
          { groundY: 0.0 }
        );
        for (let g = -5; g <= 5; g++) {
          mbMetal.addBox(dx + g * 0.42, 0.168, sz * 11.6, 0.20, 0.02, 0.34, colDark, { groundY: 0.16 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Wheelchair_Ramps_Driveway_Aprons", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. OffAsphalt_TreePits_Canopies (12 Off-asphalt sidewalk tree pits + trees!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Canopies");
    const mbStone = grp.addPrimitive(matConcrete, "sidewalk_tree_pit_curbs");
    const mbTrees = grp.addPrimitive(matBotanical, "sidewalk_tree_canopies");

    for (const sz of [-1, 1]) {
      const tz = sz * 9.8;
      for (let i = 0; i < 9; i++) {
        const tx = -48.0 + i * 12.0;
        mbStone.addRing(tx, 0.16, tz, 0.72, 0.96, 0.12, 14, colCream, { groundY: 0.16 });
        mbTrees.addTreeCluster(tx, 0.16, tz, 1, 0.0, 7.8 + (i % 3) * 0.9, colDark, i % 2 === 0 ? colJade : colJadeLight, {
          seed: 3050 + i * 19 + (sz > 0 ? 100 : 0),
          canopyLatSegs: 10,
          canopyLonSegs: 12,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "OffAsphalt_TreePits_Canopies", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. MultiVolume_Apartment_Corner_Blocks (2-to-5-story apartments & corner cafes!)
  // -------------------------------------------------------------------------
  const roofBlocks = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Apartment_Corner_Blocks");
    const mbStucco = grp.addPrimitive(matStucco, "apartment_corner_stucco");
    const mbGlass = grp.addPrimitive(matGlass, "apartment_and_cafe_glass");
    const mbIron = grp.addPrimitive(matMetal, "balcony_railings_and_awnings");

    const xSpecs = [
      { cx: -40, w: 26, hN: 13.8, hS: 10.6, colN: colCream, colS: colSand },
      { cx: -12, w: 26, hN: 10.4, hS: 14.4, colN: colTerra, colS: colCream },
      { cx: 16, w: 26, hN: 14.6, hS: 7.4, colN: colSand, colS: colTerra },
      { cx: 42, w: 24, hN: 8.2, hS: 13.4, colN: colCream, colS: colSand },
    ];
    for (const sp of xSpecs) {
      for (const [sz, h, col] of [[-1, sp.hN, sp.colN], [1, sp.hS, sp.colS]]) {
        const cz = sz * 16.4, d = 8.4;
        roofBlocks.push({ cx: sp.cx, cz, w: sp.w, d, y: 0.16 + h, isWhite: col !== colTerra });
        mbStucco.addBox(sp.cx, 0.16 + h * 0.5, cz, sp.w, h, d, col, { groundY: 0.16, aoStrength: 0.28 });
        // Street-facing storefront cafes + cantilevered upper apartment balconies with iron railings!
        const bays = Math.floor(sp.w / 4.4);
        const fz = cz - sz * (d * 0.5);
        for (let i = 0; i < bays; i++) {
          const wx = sp.cx - sp.w * 0.5 + (i + 0.5) * (sp.w / bays);
          mbGlass.addBox(wx, 1.95, fz - sz * 0.04, 3.2, 3.0, 0.10, colDark, { groundY: 0.16 });
        }
        const floors = Math.floor(h / 3.4);
        for (let f = 1; f < floors; f++) {
          const fy = 0.16 + f * 3.4;
          for (let i = 0; i < bays; i++) {
            const wx = sp.cx - sp.w * 0.5 + (i + 0.5) * (sp.w / bays);
            mbGlass.addBox(wx, fy + 1.4, fz - sz * 0.04, 2.5, 2.0, 0.10, colDark, { groundY: fy });
            mbStucco.addBox(wx, fy + 0.26, fz - sz * 0.45, 3.0, 0.22, 0.90, colWhite, { groundY: fy });
            mbIron.addTube([[wx - 1.45, fy + 1.18, fz - sz * 0.86], [wx + 1.45, fy + 1.18, fz - sz * 0.86]], 0.032, 6, colDark, { groundY: fy });
            for (let p = -3; p <= 3; p++) {
              mbIron.addCylinder(wx + p * 0.42, fy + 0.36, fz - sz * 0.86, 0.015, 0.015, 0.82, 5, colDark, { groundY: fy });
            }
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: "MultiVolume_Apartment_Corner_Blocks", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Azoteas_Waterproof_Parapets (White & terracotta waterproof roofs + parapets)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Azoteas_Waterproof_Parapets");
    const mbAz = grp.addPrimitive(matAzotea, "waterproof_roof_coats");
    const mbStucco = grp.addPrimitive(matStucco, "azotea_parapet_walls");

    for (const r of roofBlocks) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.isWhite ? colWhite : colTerra, { groundY: r.y });
      mbStucco.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbStucco.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbStucco.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbStucco.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
    }

    childNodes.push(scene.addNode({ name: "Azoteas_Waterproof_Parapets", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Rooftop_Solar_HVAC_Skylights (PV arrays, screened HVAC, tinacos & domes!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_HVAC_Skylights");
    const mbMetal = grp.addPrimitive(matMetal, "rooftop_solar_and_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "rooftop_skylights");
    const mbPoly = grp.addPrimitive(matStucco, "rooftop_tinacos_and_screens");

    for (let idx = 0; idx < roofBlocks.length; idx++) {
      const r = roofBlocks[idx];
      // Bank of 6 tilted photovoltaic solar panels on each building azotea (48 panels total!)
      for (let i = 0; i < 6; i++) {
        const px = r.cx - r.w * 0.36 + i * 2.15;
        mbMetal.addFlatQuad([px - 0.85, r.y + 0.32, r.cz + 1.4], [px + 0.85, r.y + 0.32, r.cz + 1.4], [px + 0.85, r.y + 0.92, r.cz - 0.5], [px - 0.85, r.y + 0.92, r.cz - 0.5], colDark, {
          groundY: r.y,
        });
        mbMetal.addCylinder(px, r.y + 0.04, r.cz - 0.4, 0.028, 0.028, 0.88, 6, colSand, { groundY: r.y });
      }
      // Screened HVAC condenser + skylight dome + ribbed residential tinaco on each roof!
      mbPoly.addBox(r.cx + r.w * 0.30, r.y + 0.52, r.cz - 1.2, 3.2, 0.95, 2.6, colSand, { groundY: r.y });
      mbMetal.addBox(r.cx + r.w * 0.30, r.y + 0.44, r.cz - 1.2, 1.4, 0.78, 0.95, colWhite, { groundY: r.y });
      mbGlass.addLathe(r.cx - r.w * 0.26, r.y + 0.30, r.cz - 2.0, [[1.15, 0.0], [0.75, 0.45], [0.0, 0.72]], 4, colWhite, {
        phase: Math.PI / 4,
        groundY: r.y,
      });
      mbPoly.addLathe(r.cx + r.w * 0.36, r.y + 0.08, r.cz + 2.2, [[0.48, 0.0], [0.52, 0.35], [0.46, 0.58], [0.52, 0.88], [0.22, 1.25], [0.0, 1.28]], 18, idx % 2 === 0 ? colDark : colSand, {
        groundY: r.y,
      });
    }

    childNodes.push(scene.addNode({ name: "Rooftop_Solar_HVAC_Skylights", mesh: grp.index }));
  }

  scene.addNode({
    name: "SebastianBach_Oriente_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "C30",
      corridor: "Av. Sebastián Bach Oriente — Real Vallarta a Av. Patria, Zapopan",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "C30",
    title: "Av. Sebastian Bach Corredor Oriente hacia Av. Patria",
    category: "corridor",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "C30_av_sebastian_bach_corredor_oriente_patria.glb",
    builderScript: "build_C30.mjs",
    lat: 20.67262,
    lon: -103.42325,
    catedralOffsetM: [-7875.3, 0.0, 453.9],
    yawDeg: 104.5,
    dimensionsM: { widthX: 112.0, heightY: 16.0, depthZ: 42.0 },
    uiAccentHex: "#2D6A4F",
    parts: [
      "SebastianBach_Oriente_Root",
      "Central_Camellon_Green_Strip",
      "Raised_Banquetas_016m_Beveled",
      "Wheelchair_Ramps_Driveway_Aprons",
      "OffAsphalt_TreePits_Canopies",
      "MultiVolume_Apartment_Corner_Blocks",
      "Azoteas_Waterproof_Parapets",
      "Rooftop_Solar_HVAC_Skylights",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C30_av_sebastian_bach_corredor_oriente_patria.glb:", JSON.stringify(stats));
}

buildSebastianBachOriente();
