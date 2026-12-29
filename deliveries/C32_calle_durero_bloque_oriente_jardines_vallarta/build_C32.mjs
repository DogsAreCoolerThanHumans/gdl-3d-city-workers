#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C32 — Calle Durero Bloque Oriente Real Vallarta a Jardines Vallarta
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C32_calle_durero_bloque_oriente_jardines_vallarta.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildCalleDureroOriente() {
  const scene = new GltfSceneBuilder("C32_Calle_Durero_Bloque_Oriente");

  const matConcrete = scene.addMaterial("Banqueta_Durero_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matStuccoBrick = scene.addMaterial("Estuco_Ladrillo_Durero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matAzotea = scene.addMaterial("Azoteas_Impermeabilizadas_Durero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.68,
  });
  const matMetal = scene.addMaterial("Herreria_Solares_Durero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matGlass = scene.addMaterial("Cristal_Ventanas_Durero", {
    baseColorFactor: [0.30, 0.28, 0.26, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Ficus_Jardines_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCream = hexToLinear("#E6DAC6");
  const colSand = hexToLinear("#C8A67F");
  const colBrick = hexToLinear("#AE5D3B");
  const colWhite = hexToLinear("#EFECE6");
  const colDark = hexToLinear("#403D39");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#48845B");
  const colTactile = hexToLinear("#E8B03C");

  const childNodes = [];
  // Dimensions: widthX = 66 m (-33..+33), heightY = 14.5 m, depthZ = 38 m (-19..+19)

  // -------------------------------------------------------------------------
  // 1. Raised_Banquetas_016m_Curbs (Continuous 0.16m raised concrete sidewalk!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Raised_Banquetas_016m_Curbs");
    const mbConc = grp.addPrimitive(matConcrete, "durero_banquetas_016m");

    mbConc.addBox(0, 0.02, 0, 66.0, 0.04, 38.0, colDark, { groundY: 0.0 });
    mbConc.addBox(0, 0.08, 0, 64.2, 0.16, 36.2, colCream, { groundY: 0.0, aoStrength: 0.26 });
    for (const sz of [-18.22, 18.22]) {
      mbConc.addBox(0, 0.082, sz, 64.6, 0.165, 0.24, colWhite, { groundY: 0.0 });
    }
    for (const sx of [-32.22, 32.22]) {
      mbConc.addBox(sx, 0.082, 0, 0.24, 0.165, 36.6, colWhite, { groundY: 0.0 });
    }
    for (let x = -30; x <= 30; x += 2.0) {
      mbConc.addBox(x, 0.163, 16.4, 0.03, 0.01, 3.2, colDark, { groundY: 0.16 });
      mbConc.addBox(x, 0.163, -16.4, 0.03, 0.01, 3.2, colDark, { groundY: 0.16 });
    }

    childNodes.push(scene.addNode({ name: "Raised_Banquetas_016m_Curbs", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Tactile_Wheelchair_Corner_Ramps (4 Corner tactile ADA ramps + Braille domes)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tactile_Wheelchair_Corner_Ramps");
    const mbConc = grp.addPrimitive(matConcrete, "durero_wheelchair_ramps");
    const mbTact = grp.addPrimitive(matMetal, "durero_yellow_tactile_mats");

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 31.2, cz = sz * 17.2;
        const yaw = Math.atan2(sx, sz);
        mbConc.addBox(cx, 0.09, cz, 2.2, 0.14, 1.8, colWhite, { yaw, groundY: 0.0 });
        mbTact.addBox(cx - sx * 0.15, 0.168, cz - sz * 0.15, 1.65, 0.02, 0.65, colTactile, { yaw, groundY: 0.16 });
        for (let i = 0; i < 6; i++) {
          for (let j = 0; j < 2; j++) {
            mbTact.addCylinder(cx - sx * 0.40 + (i - 2.5) * 0.22, 0.175, cz - sz * 0.40 + (j - 0.5) * 0.24, 0.030, 0.024, 0.015, 8, colBrick, {
              groundY: 0.16,
            });
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Tactile_Wheelchair_Corner_Ramps", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Sloped_Driveway_Aprons (4 Recessed sloped cochera driveway aprons)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sloped_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConcrete, "durero_driveway_aprons");
    const mbMetal = grp.addPrimitive(matMetal, "cochera_drain_grates");

    for (const [dx, dz, dir] of [[-19.0, 16.8, 1], [15.0, 16.8, 1], [-15.0, -16.8, -1], [19.0, -16.8, -1]]) {
      mbConc.addFlatQuad(
        [dx - 2.5, 0.04, dz + dir * 1.4],
        [dx + 2.5, 0.04, dz + dir * 1.4],
        [dx + 2.5, 0.168, dz - dir * 1.2],
        [dx - 2.5, 0.168, dz - dir * 1.2],
        colWhite,
        { groundY: 0.0 }
      );
      for (let g = -5; g <= 5; g++) {
        mbMetal.addBox(dx + g * 0.42, 0.168, dz - dir * 1.35, 0.18, 0.02, 0.34, colDark, { groundY: 0.16 });
      }
    }

    childNodes.push(scene.addNode({ name: "Sloped_Driveway_Aprons", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. OffAsphalt_Ficus_TreeWells (10 Lush off-asphalt Jardines Vallarta ficus!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("OffAsphalt_Ficus_TreeWells");
    const mbStone = grp.addPrimitive(matConcrete, "ficus_tree_well_curbs");
    const mbTrees = grp.addPrimitive(matBotanical, "durero_ficus_trees");

    const wells = [
      [-28, 16.6], [-18, 16.6], [-8, 16.6], [2, 16.6], [12, 16.6], [24, 16.6],
      [-28, -16.6], [-16, -16.6], [-4, -16.6], [6, -16.6], [16, -16.6], [26, -16.6],
      [-30.4, -7], [-30.4, 7], [30.4, -7], [30.4, 7],
    ];
    for (let i = 0; i < wells.length; i++) {
      const [px, pz] = wells[i];
      mbStone.addRing(px, 0.16, pz, 0.78, 1.04, 0.14, 14, colWhite, { groundY: 0.16 });
      mbTrees.addTreeCluster(px, 0.16, pz, 2, 1.0, 8.2 + (i % 3) * 0.9, colDark, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 3200 + i * 37,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
      });
    }

    childNodes.push(scene.addNode({ name: "OffAsphalt_Ficus_TreeWells", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. MultiVolume_Stucco_Brick_Blocks (4 Stepped 2-to-4-story stucco & brick homes!)
  // -------------------------------------------------------------------------
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Stucco_Brick_Blocks");
    const mbWall = grp.addPrimitive(matStuccoBrick, "stucco_and_brick_volumes");
    const mbGlass = grp.addPrimitive(matGlass, "residential_glass_openings");
    const mbIron = grp.addPrimitive(matMetal, "balconies_and_brick_gates");

    const blocks = [
      { cx: -21.0, cz: 0.0, w: 14.5, d: 24.5, h: 10.2, floors: 3, col: colBrick },
      { cx: -5.5, cz: 0.0, w: 15.0, d: 25.5, h: 13.4, floors: 4, col: colCream },
      { cx: 10.0, cz: 0.0, w: 14.5, d: 24.5, h: 7.4, floors: 2, col: colSand },
      { cx: 23.5, cz: 0.0, w: 11.5, d: 24.0, h: 10.6, floors: 3, col: colWhite },
    ];
    for (const b of blocks) {
      roofs.push({ cx: b.cx, cz: b.cz, w: b.w, d: b.d, y: 0.16 + b.h, isBrick: b.col === colBrick });
      mbWall.addBox(b.cx, 0.16 + b.h * 0.5, b.cz, b.w, b.h, b.d, b.col, { groundY: 0.16, aoStrength: 0.28 });
      const bays = Math.max(2, Math.floor(b.w / 4.2));
      for (const sz of [-1, 1]) {
        const fz = b.cz + sz * (b.d * 0.5);
        // Ground-floor wooden slatted cochera gate & glazed entry porch
        mbIron.addBox(b.cx - 1.8, 1.55, fz + sz * 0.06, 4.4, 2.75, 0.10, colDark, { groundY: 0.16 });
        mbGlass.addBox(b.cx + 2.8, 1.85, fz + sz * 0.04, 2.6, 3.0, 0.10, colDark, { groundY: 0.16 });
        for (let f = 1; f < b.floors; f++) {
          const fy = 0.16 + f * 3.3;
          for (let i = 0; i < bays; i++) {
            const wx = b.cx - b.w * 0.5 + (i + 0.5) * (b.w / bays);
            mbGlass.addBox(wx, fy + 1.4, fz + sz * 0.04, 2.3, 1.95, 0.10, colDark, { groundY: fy });
            mbWall.addBox(wx, fy + 0.26, fz + sz * 0.45, 2.7, 0.22, 0.90, colWhite, { groundY: fy });
            mbIron.addTube([[wx - 1.3, fy + 1.18, fz + sz * 0.86], [wx + 1.3, fy + 1.18, fz + sz * 0.86]], 0.030, 6, colDark, { groundY: fy });
            for (let p = -3; p <= 3; p++) {
              mbIron.addCylinder(wx + p * 0.38, fy + 0.36, fz + sz * 0.86, 0.015, 0.015, 0.82, 5, colDark, { groundY: fy });
            }
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: "MultiVolume_Stucco_Brick_Blocks", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Azoteas_Waterproof_Decks (Terracotta & white waterproof azoteas + parapets)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Azoteas_Waterproof_Decks");
    const mbAz = grp.addPrimitive(matAzotea, "durero_waterproof_azoteas");
    const mbWall = grp.addPrimitive(matStuccoBrick, "durero_roof_parapets");

    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, r.isBrick ? colBrick : colWhite, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz - r.d * 0.5 + 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.50, r.cz + r.d * 0.5 - 0.16, r.w, 1.0, 0.30, colCream, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.50, r.cz, 0.30, 1.0, r.d, colCream, { groundY: r.y });
    }

    childNodes.push(scene.addNode({ name: "Azoteas_Waterproof_Decks", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Rooftop_Solar_Skylights_HVAC (Solar panels, skylights, tinacos & HVAC!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_Skylights_HVAC");
    const mbMetal = grp.addPrimitive(matMetal, "durero_rooftop_solar_hvac");
    const mbGlass = grp.addPrimitive(matGlass, "durero_rooftop_skylights");
    const mbStucco = grp.addPrimitive(matStuccoBrick, "durero_rooftop_tinacos");

    for (let idx = 0; idx < roofs.length; idx++) {
      const r = roofs[idx];
      // 8 Tilted residential solar panels per roof (32 panels total!)
      for (let row = 0; row < 2; row++) {
        const rz = -4.8 + row * 4.4;
        for (let i = 0; i < 4; i++) {
          const px = r.cx - r.w * 0.32 + i * 2.15;
          mbMetal.addFlatQuad([px - 0.85, r.y + 0.32, rz + 0.9], [px + 0.85, r.y + 0.32, rz + 0.9], [px + 0.85, r.y + 0.92, rz - 0.9], [px - 0.85, r.y + 0.92, rz - 0.9], colDark, {
            groundY: r.y,
          });
          mbMetal.addCylinder(px, r.y + 0.04, rz - 0.8, 0.028, 0.028, 0.88, 6, colSand, { groundY: r.y });
        }
      }
      // Skylight dome + screened HVAC + ribbed Rotoplas tinaco
      mbGlass.addLathe(r.cx, r.y + 0.28, 5.2, [[1.35, 0.0], [0.90, 0.45], [0.0, 0.78]], 4, colWhite, { phase: Math.PI / 4, groundY: r.y });
      mbMetal.addBox(r.cx - 2.2, r.y + 0.46, 8.2, 1.35, 0.82, 0.95, colWhite, { groundY: r.y });
      mbStucco.addLathe(r.cx + 2.4, r.y + 0.08, 8.2, [[0.50, 0.0], [0.54, 0.35], [0.48, 0.58], [0.54, 0.88], [0.22, 1.25], [0.0, 1.28]], 20, idx % 2 === 0 ? colDark : colSand, {
        groundY: r.y,
      });
    }

    childNodes.push(scene.addNode({ name: "Rooftop_Solar_Skylights_HVAC", mesh: grp.index }));
  }

  scene.addNode({
    name: "Durero_Oriente_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "C32",
      corridor: "Calle Durero Oriente — Real Vallarta a Jardines Vallarta, Zapopan",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "C32",
    title: "Calle Durero Bloque Oriente Real Vallarta a Jardines Vallarta",
    category: "corridor",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "C32_calle_durero_bloque_oriente_jardines_vallarta.glb",
    builderScript: "build_C32.mjs",
    lat: 20.67332,
    lon: -103.42355,
    catedralOffsetM: [-7906.5, 0.0, 376.4],
    yawDeg: 104.5,
    dimensionsM: { widthX: 66.0, heightY: 14.5, depthZ: 38.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "Durero_Oriente_Root",
      "Raised_Banquetas_016m_Curbs",
      "Tactile_Wheelchair_Corner_Ramps",
      "Sloped_Driveway_Aprons",
      "OffAsphalt_Ficus_TreeWells",
      "MultiVolume_Stucco_Brick_Blocks",
      "Azoteas_Waterproof_Decks",
      "Rooftop_Solar_Skylights_HVAC",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C32_calle_durero_bloque_oriente_jardines_vallarta.glb:", JSON.stringify(stats));
}

buildCalleDureroOriente();
