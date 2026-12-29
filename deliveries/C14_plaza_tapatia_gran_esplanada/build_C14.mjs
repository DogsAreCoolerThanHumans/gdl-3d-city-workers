#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C14 — Plaza Tapatía Gran Esplanada Escultórica (Degollado–Cabañas)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C14_plaza_tapatia_gran_esplanada.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPlazaTapatiaAxis() {
  const scene = new GltfSceneBuilder("C14_Plaza_Tapatia_Gran_Esplanada");

  const matCantera = scene.addMaterial("Cantera_Plaza_Tapatia", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matTerra = scene.addMaterial("Terracota_Galerias_Tapatia", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.72, doubleSided: true });
  const matBronze = scene.addMaterial("Bronce_Quetzalcoatl_Tapatia", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.28 });
  const matWater = scene.addMaterial("Agua_Cascadas_Tapatia", { baseColorFactor: [0.54, 0.78, 0.68, 1], metallicFactor: 0.16, roughnessFactor: 0.10 });
  const matBot = scene.addMaterial("Arboles_Jardineras_Tapatia", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Coloniales_Tapatia", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.60, 0.16] });

  const colCantera = hexToLinear("#D8C3A5");
  const colWarm = hexToLinear("#B8936C");
  const colTerra = hexToLinear("#C86A3B");
  const colDark = hexToLinear("#4A433C");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");
  const colBronze = hexToLinear("#8F6340");

  const childNodes = [];
  // Dimensions: 54 x 195 m (-27..+27 X, -97.5..+97.5 Z), heightY ~16.5 m

  // 1. Multi_Level_Cantera_Terraces (54 x 194 m monumental civic cantera axis!)
  {
    const grp = scene.createMeshGroup("Multi_Level_Cantera_Terraces");
    const mb = grp.addPrimitive(matCantera, "tapatia_cantera_terraces");
    mb.addBox(0, 0.15, 0, 54.0, 0.30, 194.0, colWarm, { groundY: 0.0, aoStrength: 0.26 });
    mb.addBox(0, 0.56, -54.0, 52.0, 0.52, 76.0, colCantera, { groundY: 0.0 });
    mb.addBox(0, 0.56, 54.0, 52.0, 0.52, 76.0, colCantera, { groundY: 0.0 });
    // Geometric inlaid cantera carpets down the 190 m promenade
    for (let z = -88; z <= 88; z += 11.0) mb.addBox(0, 0.84, z, 28.0, 0.04, 1.2, colTerra, { groundY: 0.80 });
    childNodes.push(scene.addNode({ name: "Multi_Level_Cantera_Terraces", mesh: grp.index }));
  }

  // 2. Quetzalcoatl_Fountain_Court (Iconic 1982 Fuente de la Inmolación de Quetzalcóatl!)
  {
    const grp = scene.createMeshGroup("Quetzalcoatl_Fountain_Court");
    const mbStone = grp.addPrimitive(matCantera, "quetzalcoatl_fountain_basin");
    const mbBronze = grp.addPrimitive(matBronze, "quetzalcoatl_bronze_flame_serpents");
    const mbWater = grp.addPrimitive(matWater, "quetzalcoatl_fountain_water");

    const fz = -52.0, baseY = 0.82;
    mbStone.addRing(0, baseY, fz, 10.6, 11.8, 0.92, 48, colIvory, { groundY: baseY });
    mbWater.addCylinder(0, baseY + 0.72, fz, 10.58, 10.58, 0.06, 48, colJade, { capBottom: false, groundY: baseY });
    // Soaring 15.5 m sculptural spiraling bronze flame column of Quetzalcóatl + 4 flanking feathered serpents!
    for (let fl = 0; fl < 3; fl++) {
      const pts = [];
      for (let s = 0; s <= 24; s++) {
        const t = s / 24, a = (TAU * fl) / 3 + t * 2.2 * TAU;
        const rad = 1.65 * (1.0 - 0.72 * t);
        pts.push([rad * Math.cos(a), baseY + 0.6 + 14.8 * t, fz + rad * Math.sin(a)]);
      }
      mbBronze.addTube(pts, 0.52, 10, fl === 0 ? colBronze : colAmber, { groundY: baseY });
    }
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4 + Math.PI / 4;
      const pts = [];
      for (let s = 0; s <= 14; s++) {
        const u = s / 14, r = 4.2 + 5.2 * u;
        pts.push([r * Math.cos(a), baseY + 1.45 + 0.95 * Math.abs(Math.sin(u * Math.PI * 2.0)), fz + r * Math.sin(a)]);
      }
      mbBronze.addTube(pts, 0.34, 8, colBronze, { groundY: baseY });
    }
    childNodes.push(scene.addNode({ name: "Quetzalcoatl_Fountain_Court", mesh: grp.index }));
  }

  // 3. Stepped_Water_Cascades (Stepped amphitheater cascades & mirror pools!)
  {
    const grp = scene.createMeshGroup("Stepped_Water_Cascades");
    const mbStone = grp.addPrimitive(matCantera, "stepped_cascade_weirs");
    const mbWater = grp.addPrimitive(matWater, "cascade_water_sheets");
    for (const cz of [38.0, 62.0]) {
      for (let s = 0; s < 5; s++) {
        mbStone.addBox(0, 0.82 + s * 0.38, cz - s * 1.45, 14.0 - s * 0.8, 0.38, 1.5, colIvory, { groundY: 0.82 });
        mbWater.addBox(0, 1.04 + s * 0.38, cz - s * 1.45, 11.4 - s * 0.8, 0.06, 1.25, colJade, { groundY: 0.82 });
      }
    }
    childNodes.push(scene.addNode({ name: "Stepped_Water_Cascades", mesh: grp.index }));
  }

  // 4 & 5. North_Gallery_Arcade_Wing & South_Gallery_Arcade_Wing (West & East twin-story retail galleries!)
  const buildGallerySide = (name, sx) => {
    const grp = scene.createMeshGroup(name);
    const mbStone = grp.addPrimitive(matCantera, `${name}_galleries`);
    const mbTile = grp.addPrimitive(matTerra, `${name}_terracotta_trim`);
    for (const gz of [-56.0, 56.0]) {
      const bx = sx * 21.5;
      mbStone.addBox(bx, 5.2, gz, 9.5, 8.8, 66.0, colCantera, { groundY: 0.82 });
      mbStone.addArcadeRow(sx * 16.5, 0.82, gz, 12, 5.2, 4.8, 1.15, 0.62, colIvory, { yaw: sx * Math.PI * 0.5, segs: 12, groundY: 0.82 });
      mbTile.addPitchedTileRoof(bx, 9.6, gz, 9.8, 1.85, 66.4, colTerra, { maxCourses: 28, groundY: 9.0 });
    }
    childNodes.push(scene.addNode({ name, mesh: grp.index }));
  };
  buildGallerySide("North_Gallery_Arcade_Wing", -1);
  buildGallerySide("South_Gallery_Arcade_Wing", 1);

  // 6. Raised_Stone_Tree_Planters (Sculptural laurel & tabachin trees in raised stone beds!)
  {
    const grp = scene.createMeshGroup("Raised_Stone_Tree_Planters");
    const mbStone = grp.addPrimitive(matCantera, "raised_tree_planters");
    const mbBot = grp.addPrimitive(matBot, "tapatia_plaza_trees");
    for (const sx of [-11.5, 11.5]) {
      for (const pz of [-82, -66, -34, 24, 48, 72, 86]) {
        mbStone.addBox(sx, 1.12, pz, 4.4, 0.60, 4.4, colIvory, { groundY: 0.82 });
        mbBot.addTreeCluster(sx, 1.40, pz, 2, 1.3, 8.6, colDark, Math.abs(pz) % 3 === 0 ? colTerra : colJade, {
          seed: 1400 + Math.round(Math.abs(pz) + (sx > 0 ? 100 : 0)),
          canopyLatSegs: 10,
          canopyLonSegs: 12,
        });
      }
    }
    childNodes.push(scene.addNode({ name: "Raised_Stone_Tree_Planters", mesh: grp.index }));
  }

  // 7. Pedestrian_Overpass_Bridge (Wide Plaza Tapatía bridge spanning Calzada Independencia at Z = 0!)
  {
    const grp = scene.createMeshGroup("Pedestrian_Overpass_Bridge");
    const mb = grp.addPrimitive(matCantera, "calzada_overpass_bridge");
    // Roadway bed of Calzada Independencia passing under the bridge at Z = -14..+14 m
    mb.addBox(0, 0.34, 0, 54.0, 0.08, 26.0, colDark, { groundY: 0.30 });
    // Elevated concrete pedestrian esplanade bridge spanning Z = -18..+18 m at Y = 5.4 m!
    mb.addBox(0, 5.4, 0, 32.0, 0.85, 34.0, colCantera, { groundY: 4.5 });
    for (const sx of [-15.8, 15.8]) mb.addBox(sx, 6.4, 0, 0.56, 1.25, 34.0, colIvory, { groundY: 5.5 });
    // Broad ceremonial stair & ramp approaches climbing from Z = ±26 to bridge deck
    for (const dir of [-1, 1]) {
      for (let s = 0; s < 10; s++) mb.addBox(0, 1.0 + s * 0.44, dir * (25.0 - s * 0.82), 28.0, 0.44, 0.90, colIvory, { groundY: 0.82 });
    }
    childNodes.push(scene.addNode({ name: "Pedestrian_Overpass_Bridge", mesh: grp.index }));
  }

  // 8. Lantern_Alley_Standards (28 Colonial Plaza Tapatía double-globe streetlamps!)
  {
    const grp = scene.createMeshGroup("Lantern_Alley_Standards");
    const mbBronze = grp.addPrimitive(matBronze, "tapatia_lantern_posts");
    const mbGlow = grp.addPrimitive(matGlow, "tapatia_lantern_globes");
    for (const sx of [-7.5, 7.5]) {
      for (let z = -88; z <= 88; z += 16) {
        const y0 = Math.abs(z) < 16 ? 5.82 : 0.82;
        mbBronze.addLathe(sx, y0, z, [[0.20, 0.0], [0.20, 0.20], [0.12, 0.95], [0.07, 4.15], [0.16, 4.35]], 10, colDark, { groundY: y0 });
        mbGlow.addSphere(sx, y0 + 4.78, z, 0.22, 0.26, 0.22, 8, 10, colAmber, { groundY: y0 + 4.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Lantern_Alley_Standards", mesh: grp.index }));
  }

  scene.addNode({ name: "PlazaTapatiaAxis_Root", children: childNodes, isRoot: true, extras: { shardId: "C14", builtYear: 1982, license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "C14", title: "Plaza Tapatía Gran Esplanada Escultórica (Degollado–Cabañas)", category: "corridor", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "C14_plaza_tapatia_gran_esplanada.glb", builderScript: "build_C14.mjs",
    lat: 20.67705, lon: -103.34115, catedralOffsetM: [660.2, 0.0, -36.5], yawDeg: 90.0,
    dimensionsM: { widthX: 54.0, heightY: 17.0, depthZ: 195.0 }, uiAccentHex: "#D8914E",
    parts: ["PlazaTapatiaAxis_Root", "Multi_Level_Cantera_Terraces", "Quetzalcoatl_Fountain_Court", "Stepped_Water_Cascades", "North_Gallery_Arcade_Wing", "South_Gallery_Arcade_Wing", "Raised_Stone_Tree_Planters", "Pedestrian_Overpass_Bridge", "Lantern_Alley_Standards"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C14_plaza_tapatia_gran_esplanada.glb:", JSON.stringify(stats));
}

buildPlazaTapatiaAxis();
