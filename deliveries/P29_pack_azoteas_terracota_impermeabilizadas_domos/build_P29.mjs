#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P29 — Pack Azoteas Terracota Impermeabilizadas con Domos y Pretiles
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P29_pack_azoteas_terracota_impermeabilizadas_domos.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildAzoteasTerracotaPack() {
  const scene = new GltfSceneBuilder("P29_Pack_Azoteas_Terracota_Domos");

  const matMembrane = scene.addMaterial("Impermeabilizante_Terracota_Oxido", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.72 });
  const matStucco = scene.addMaterial("Pretiles_Estuco_Zapopan_P29", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.84 });
  const matTile = scene.addMaterial("Teja_Borde_Azotea_P29", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.68, doubleSided: true });
  const matGlass = scene.addMaterial("Domos_Acrilicos_P29", { baseColorFactor: [0.90, 0.90, 0.84, 1], metallicFactor: 0.14, roughnessFactor: 0.10, doubleSided: true });
  const matSteel = scene.addMaterial("Escotillas_Acero_Gargolas_P29", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.30 });

  const colTerraRed = hexToLinear("#B65436");
  const colTerraLight = hexToLinear("#C86A48");
  const colCream = hexToLinear("#E6DBC9");
  const colSand = hexToLinear("#D4C6B2");
  const colWhite = hexToLinear("#ECE8E1");
  const colDark = hexToLinear("#4A4642");

  const childNodes = [];
  // Dimensions: 28 x 22 m (-14..+14 X, -11..+11 Z), heightY ~3.6 m

  // 1. Terracotta_Waterproof_Roof_Slabs
  {
    const grp = scene.createMeshGroup("Terracotta_Waterproof_Roof_Slabs");
    const mbConc = grp.addPrimitive(matStucco, "roof_structural_slabs");
    const mbMem = grp.addPrimitive(matMembrane, "terracotta_elastomeric_bays");

    mbConc.addBox(0, 0.22, 0, 27.8, 0.44, 21.8, colSand, { groundY: 0.0, aoStrength: 0.26 });
    // 4 Modular terracotta red-oxide elastomeric waterproof roof bays with pitched drainage ribs!
    for (const [bx, bz, tone] of [[-6.8, -5.2, colTerraRed], [6.8, -5.2, colTerraLight], [-6.8, 5.2, colTerraLight], [6.8, 5.2, colTerraRed]]) {
      mbMem.addBox(bx, 0.48, bz, 12.8, 0.08, 9.6, tone, { groundY: 0.44 });
      // Subtle drainage seam fillets
      for (let i = -2; i <= 2; i++) mbMem.addBox(bx + i * 2.4, 0.525, bz, 0.06, 0.02, 9.2, shadeColor(tone, 0.86), { groundY: 0.48 });
    }
    childNodes.push(scene.addNode({ name: "Terracotta_Waterproof_Roof_Slabs", mesh: grp.index }));
  }

  // 2. Stucco_Parapet_Walls_Copings
  {
    const grp = scene.createMeshGroup("Stucco_Parapet_Walls_Copings");
    const mbWall = grp.addPrimitive(matStucco, "stucco_parapet_walls");
    for (const sz of [-10.75, 0.0, 10.75]) {
      mbWall.addBox(0, 0.88, sz, 27.8, 0.88, 0.34, colCream, { groundY: 0.44 });
      mbWall.addBox(0, 1.36, sz, 28.0, 0.10, 0.44, colWhite, { groundY: 1.0 });
    }
    for (const sx of [-13.75, 0.0, 13.75]) {
      mbWall.addBox(sx, 0.88, 0, 0.34, 0.88, 21.4, colCream, { groundY: 0.44 });
      mbWall.addBox(sx, 1.36, 0, 0.44, 0.10, 21.6, colWhite, { groundY: 1.0 });
    }
    childNodes.push(scene.addNode({ name: "Stucco_Parapet_Walls_Copings", mesh: grp.index }));
  }

  // 3. Pyramid_And_Barrel_Skylights (High-density pyramid & barrel acrylic skylights!)
  {
    const grp = scene.createMeshGroup("Pyramid_And_Barrel_Skylights");
    const mbCurb = grp.addPrimitive(matStucco, "skylight_raised_curbs");
    const mbGlass = grp.addPrimitive(matGlass, "acrylic_skylight_domes");
    const mbSteel = grp.addPrimitive(matSteel, "skylight_aluminum_mullions");

    // 6 Multi-ribbed pyramidal & octagonal acrylic skylights (NW & SE bays)
    for (const [sx, sz] of [[-10.2, -5.2], [-6.8, -5.2], [-3.4, -5.2], [3.4, 5.2], [6.8, 5.2], [10.2, 5.2]]) {
      mbCurb.addBox(sx, 0.78, sz, 2.8, 0.56, 3.4, colCream, { groundY: 0.50 });
      mbGlass.addLathe(sx, 1.06, sz, [[1.85, 0.0], [1.45, 0.55], [0.95, 1.15], [0.45, 1.65], [0.0, 2.05]], 24, colWhite, { phase: Math.PI / 4, groundY: 1.0 });
      for (let k = 0; k < 12; k++) {
        const a = (Math.PI * 2 * k) / 12;
        mbSteel.addTube([[sx + 1.85 * Math.cos(a), 1.06, sz + 1.85 * Math.sin(a)], [sx, 3.14, sz]], 0.040, 12, colDark, { groundY: 1.0 });
      }
      mbSteel.addRing(sx, 1.85, sz, 1.15, 1.24, 0.06, 28, colDark, { groundY: 1.8 });
      mbSteel.addRing(sx, 2.45, sz, 0.58, 0.66, 0.06, 24, colDark, { groundY: 2.2 });
    }
    // 2 Full arched barrel-vault acrylic skylights (NE & SW bays, 20 arched aluminum ribs each!)
    for (const [bx, bz] of [[6.8, -5.2], [-6.8, 5.2]]) {
      mbCurb.addBox(bx, 0.78, bz, 9.2, 0.56, 3.6, colCream, { groundY: 0.50 });
      const ribs = 20, segs = 22;
      for (let r = 0; r <= ribs; r++) {
        const x = bx - 4.4 + (8.8 * r) / ribs;
        const pts = [];
        for (let s = 0; s <= segs; s++) {
          const a = (Math.PI * s) / segs;
          pts.push([x, 1.06 + 1.55 * Math.sin(a), bz - 1.72 * Math.cos(a)]);
        }
        mbSteel.addTube(pts, 0.042, 12, colDark, { groundY: 1.0 });
        if (r < ribs) {
          const xN = bx - 4.4 + (8.8 * (r + 1)) / ribs;
          for (let s = 0; s < segs; s++) {
            const p0 = pts[s], p1 = pts[s + 1];
            mbGlass.addFlatQuad(p0, [xN, p0[1], p0[2]], [xN, p1[1], p1[2]], p1, colWhite, { groundY: 1.0 });
          }
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Pyramid_And_Barrel_Skylights", mesh: grp.index }));
  }

  // 4. Steel_Roof_Access_Hatches (4 Insulated steel roof-access hatches + safety cages!)
  {
    const grp = scene.createMeshGroup("Steel_Roof_Access_Hatches");
    const mbSteel = grp.addPrimitive(matSteel, "steel_access_hatches_ladders");
    for (const [hx, hz] of [[-2.4, -8.2], [2.4, -8.2], [-2.4, 8.2], [2.4, 8.2]]) {
      mbSteel.addBox(hx, 0.78, hz, 1.35, 0.56, 1.35, colDark, { groundY: 0.50 });
      mbSteel.addBox(hx, 1.12, hz, 1.48, 0.10, 1.48, colWhite, { groundY: 1.0 });
      // Tubular OSHA roof-hatch safety railing cage & climbing rungs
      for (const [cx, cz] of [[hx - 0.75, hz - 0.75], [hx + 0.75, hz - 0.75], [hx + 0.75, hz + 0.75], [hx - 0.75, hz + 0.75]]) {
        mbSteel.addCylinder(cx, 0.50, cz, 0.026, 0.026, 1.65, 12, colTerraLight, { groundY: 0.50 });
      }
      for (const ry of [1.55, 2.12]) {
        mbSteel.addTube([[hx - 0.75, ry, hz - 0.75], [hx + 0.75, ry, hz - 0.75], [hx + 0.75, ry, hz + 0.75], [hx - 0.75, ry, hz + 0.75]], 0.026, 10, colTerraLight, { groundY: 1.5 });
      }
    }
    childNodes.push(scene.addNode({ name: "Steel_Roof_Access_Hatches", mesh: grp.index }));
  }

  // 5. Terracotta_Edge_Tile_Trim (Sculpted Zapopan barrel-tile roof parapet eaves!)
  {
    const grp = scene.createMeshGroup("Terracotta_Edge_Tile_Trim");
    const mbTile = grp.addPrimitive(matTile, "terracotta_edge_tile_eaves");
    mbTile.addPitchedTileRoof(0, 1.36, -11.35, 28.0, 0.55, 1.2, colTerraRed, { ridgeAlong: "x", singleSlope: true, maxCourses: 44, groundY: 1.2 });
    mbTile.addPitchedTileRoof(0, 1.36, 11.35, 28.0, 0.55, 1.2, colTerraRed, { ridgeAlong: "x", singleSlope: true, yaw: Math.PI, maxCourses: 44, groundY: 1.2 });
    mbTile.addPitchedTileRoof(-14.35, 1.36, 0, 1.2, 0.55, 22.0, colTerraLight, { singleSlope: true, maxCourses: 34, groundY: 1.2 });
    mbTile.addPitchedTileRoof(14.35, 1.36, 0, 1.2, 0.55, 22.0, colTerraLight, { singleSlope: true, yaw: Math.PI, maxCourses: 34, groundY: 1.2 });
    childNodes.push(scene.addNode({ name: "Terracotta_Edge_Tile_Trim", mesh: grp.index }));
  }

  // 6. Rainwater_Scupper_Drains (16 Galvanized scupper downspouts & strainer baskets!)
  {
    const grp = scene.createMeshGroup("Rainwater_Scupper_Drains");
    const mbSteel = grp.addPrimitive(matSteel, "rainwater_scuppers_strainers");
    for (let x = -12; x <= 12; x += 2.4) {
      for (const sz of [-10.75, 10.75]) {
        mbSteel.addBox(x, 0.62, sz + (sz > 0 ? 0.32 : -0.32), 0.28, 0.22, 0.55, colDark, { groundY: 0.50 });
        mbSteel.addCylinder(x, 0.52, sz - (sz > 0 ? 0.45 : -0.45), 0.16, 0.12, 0.18, 20, colWhite, { groundY: 0.50 });
        mbSteel.addSphere(x, 0.70, sz - (sz > 0 ? 0.45 : -0.45), 0.12, 0.10, 0.12, 12, 16, colDark, { groundY: 0.50 });
        mbSteel.addRing(x, 0.53, sz - (sz > 0 ? 0.45 : -0.45), 0.14, 0.22, 0.04, 20, colDark, { groundY: 0.50 });
      }
    }
    childNodes.push(scene.addNode({ name: "Rainwater_Scupper_Drains", mesh: grp.index }));
  }

  scene.addNode({ name: "AzoteasTerracota_Root", children: childNodes, isRoot: true, extras: { shardId: "P29", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P29", title: "Pack Azoteas Terracota Impermeabilizadas con Domos y Pretiles", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P29_pack_azoteas_terracota_impermeabilizadas_domos.glb", builderScript: "build_P29.mjs",
    lat: 20.67365, lon: -103.42645, catedralOffsetM: [-8208.0, 0.0, 339.9], yawDeg: 0.0,
    dimensionsM: { widthX: 28.0, heightY: 3.8, depthZ: 22.0 }, uiAccentHex: "#D8914E",
    parts: ["AzoteasTerracota_Root", "Terracotta_Waterproof_Roof_Slabs", "Stucco_Parapet_Walls_Copings", "Pyramid_And_Barrel_Skylights", "Steel_Roof_Access_Hatches", "Terracotta_Edge_Tile_Trim", "Rainwater_Scupper_Drains"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P29_pack_azoteas_terracota_impermeabilizadas_domos.glb:", JSON.stringify(stats));
}

buildAzoteasTerracotaPack();
