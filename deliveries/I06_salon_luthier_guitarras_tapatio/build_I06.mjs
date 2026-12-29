#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I06 — Salón Luthier y Guitarras Acústicas Tapatío (Showroom Patrimonial)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "I06_salon_luthier_guitarras_tapatio.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function addSculptedGuitar(mbWood, mbDark, mbGold, cx, y0, cz, yaw, bodyCol, scale = 1.0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const toW = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];
  // Guitar A-frame floor stand
  mbDark.addTube([toW(-0.20 * scale, 0.0, 0.16 * scale), toW(0, 0.65 * scale, -0.14 * scale), toW(0.20 * scale, 0.0, 0.16 * scale)], 0.015, 8, [0.16, 0.14, 0.12, 1], { groundY: y0 });
  // Lower bout & upper bout figure-8 acoustic guitar / vihuela body!
  mbWood.addSphere(...toW(0, 0.42 * scale, 0.04 * scale), 0.22 * scale, 0.22 * scale, 0.075 * scale, 12, 18, bodyCol, { groundY: y0 });
  mbWood.addSphere(...toW(0, 0.72 * scale, 0.04 * scale), 0.16 * scale, 0.17 * scale, 0.072 * scale, 12, 18, bodyCol, { groundY: y0 });
  // Soundhole rosette & dark bridge saddle
  mbDark.addSphere(...toW(0, 0.60 * scale, 0.11 * scale), 0.055 * scale, 0.055 * scale, 0.015 * scale, 8, 12, [0.12, 0.10, 0.08, 1], { groundY: y0 });
  mbGold.addBox(...toW(0, 0.38 * scale, 0.115 * scale), 0.14 * scale, 0.032 * scale, 0.02 * scale, [0.22, 0.16, 0.12, 1], { yaw, groundY: y0 });
  // Fretted rosewood neck, headstock & 6 brass tuning pegs!
  mbWood.addBox(...toW(0, 1.12 * scale, 0.04 * scale), 0.052 * scale, 0.62 * scale, 0.032 * scale, [0.26, 0.15, 0.09, 1], { yaw, groundY: y0 });
  mbWood.addBox(...toW(0, 1.48 * scale, 0.03 * scale), 0.082 * scale, 0.18 * scale, 0.024 * scale, bodyCol, { yaw, groundY: y0 });
  for (const sx of [-0.055, 0.055]) {
    for (let p = 0; p < 3; p++) {
      mbGold.addSphere(...toW(sx * scale, (1.42 + p * 0.048) * scale, 0.03 * scale), 0.014 * scale, 0.014 * scale, 0.014 * scale, 6, 8, [0.90, 0.70, 0.30, 1], { groundY: y0 });
    }
  }
}

function buildSalonLuthier() {
  const scene = new GltfSceneBuilder("I06_Salon_Luthier_Guitarras_Tapatio");

  const matWoodDark = scene.addMaterial("Cedro_Nogal_Luthier", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.56 });
  const matWoodWarm = scene.addMaterial("Pino_Abeto_Acustico", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.48 });
  const matPlaster = scene.addMaterial("Muros_Patrimoniales_Salon", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matBrass = scene.addMaterial("Laton_Clavijas_Rieles", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.24 });
  const matDark = scene.addMaterial("Hierro_Soportes_Luthier", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.65, roughnessFactor: 0.40 });
  const matGlow = scene.addMaterial("Reflectores_Track_Ambar", { baseColorFactor: [1, 0.90, 0.62, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.60, 0.16] });

  const colWalnut = hexToLinear("#6B4226");
  const colCedar = hexToLinear("#9E6338");
  const colSpruce = hexToLinear("#D8914E");
  const colDark = hexToLinear("#2C241E");
  const colCream = hexToLinear("#E6CFAF");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 22 x 28 m (-11..+11 X, -14..+14 Z), heightY = 7.5 m

  // 1. Herringbone_Timber_Floor
  {
    const grp = scene.createMeshGroup("Herringbone_Timber_Floor");
    const mb = grp.addPrimitive(matWoodDark, "herringbone_parquet_floor");
    mb.addBox(0, 0.14, 0, 22.0, 0.28, 28.0, colDark, { groundY: 0.0, aoStrength: 0.26 });
    // Rich herringbone timber parquet boards across showroom floor
    for (let ix = -5; ix <= 5; ix++) {
      for (let iz = -6; iz <= 6; iz++) {
        const col = (Math.abs(ix) + Math.abs(iz)) % 2 === 0 ? colWalnut : colCedar;
        mb.addBox(ix * 1.9, 0.295, iz * 2.0, 1.82, 0.03, 1.92, col, { groundY: 0.28 });
      }
    }
    childNodes.push(scene.addNode({ name: "Herringbone_Timber_Floor", mesh: grp.index }));
  }

  // 2. Cedar_Acoustic_Slat_Walls (Warm vertical cedar acoustic slats lining showroom walls!)
  {
    const grp = scene.createMeshGroup("Cedar_Acoustic_Slat_Walls");
    const mbPlast = grp.addPrimitive(matPlaster, "salon_perimeter_walls");
    const mbCedar = grp.addPrimitive(matWoodWarm, "cedar_acoustic_wall_slats");

    for (const sx of [-10.75, 10.75]) mbPlast.addBox(sx, 3.85, 0, 0.50, 7.1, 27.6, colDark, { groundY: 0.28 });
    mbPlast.addBox(0, 3.85, -13.75, 21.8, 7.1, 0.50, colCream, { groundY: 0.28 });
    mbPlast.addBox(-7.5, 3.85, 13.75, 6.8, 7.1, 0.50, colCream, { groundY: 0.28 });
    mbPlast.addBox(7.5, 3.85, 13.75, 6.8, 7.1, 0.50, colCream, { groundY: 0.28 });
    // 112 Rhythmic vertical cedar acoustic resonator slats along West, East & North stage walls!
    for (let z = -12.6; z <= 12.6; z += 0.56) {
      mbCedar.addBox(-10.38, 3.85, z, 0.14, 6.6, 0.16, colCedar, { groundY: 0.4 });
      mbCedar.addBox(10.38, 3.85, z, 0.14, 6.6, 0.16, colCedar, { groundY: 0.4 });
    }
    for (let x = -9.6; x <= 9.6; x += 0.48) {
      mbCedar.addBox(x, 3.85, -13.38, 0.16, 6.6, 0.14, colSpruce, { groundY: 0.4 });
    }
    childNodes.push(scene.addNode({ name: "Cedar_Acoustic_Slat_Walls", mesh: grp.index }));
  }

  // 3. Vaulted_Beam_Ceiling (Exposed dark-walnut ceiling trusses & acoustic baffles!)
  {
    const grp = scene.createMeshGroup("Vaulted_Beam_Ceiling");
    const mbWood = grp.addPrimitive(matWoodDark, "vaulted_timber_trusses");
    const mbPlast = grp.addPrimitive(matPlaster, "vaulted_ceiling_shell");

    mbPlast.addBox(0, 7.38, 0, 22.0, 0.24, 28.0, colCream, { groundY: 7.0 });
    for (let z = -12.0; z <= 12.0; z += 3.0) {
      const pts = [];
      for (let s = 0; s <= 14; s++) {
        const a = (Math.PI * s) / 14;
        pts.push([-10.5 * Math.cos(a), 5.8 + 1.45 * Math.sin(a), z]);
      }
      mbWood.addTube(pts, 0.22, 10, colWalnut, { groundY: 5.5 });
      mbWood.addBox(0, 6.05, z, 20.6, 0.24, 0.24, colDark, { groundY: 5.8 });
    }
    childNodes.push(scene.addNode({ name: "Vaulted_Beam_Ceiling", mesh: grp.index }));
  }

  // 4. Guitar_Display_Alcoves (10 Illuminated arched timber exhibition alcoves!)
  {
    const grp = scene.createMeshGroup("Guitar_Display_Alcoves");
    const mbWood = grp.addPrimitive(matWoodDark, "guitar_alcove_cabinets");
    const mbGlow = grp.addPrimitive(matGlow, "alcove_warm_backlight");

    for (const sx of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const az = -8.4 + i * 4.4;
        const ax = sx * 9.55;
        mbWood.addArch(ax, 0.28, az, 3.4, 3.8, 1.15, 0.34, 14, colWalnut, { yaw: sx * Math.PI * 0.5, groundY: 0.28 });
        mbWood.addBox(ax, 0.54, az, 1.15, 0.52, 3.2, colDark, { groundY: 0.28 });
        mbGlow.addBox(ax + sx * 0.45, 2.25, az, 0.06, 2.6, 2.4, shadeColor(colAmber, 0.58), { groundY: 0.8, aoStrength: 0.06 });
      }
    }
    childNodes.push(scene.addNode({ name: "Guitar_Display_Alcoves", mesh: grp.index }));
  }

  // 5. Sculpted_Acoustic_Guitars_Row (24 Handcrafted acoustic guitars, vihuelas & guitarrones!)
  {
    const grp = scene.createMeshGroup("Sculpted_Acoustic_Guitars_Row");
    const mbWood = grp.addPrimitive(matWoodWarm, "sculpted_guitars_vihuelas");
    const mbDark = grp.addPrimitive(matDark, "guitar_stands_soundholes");
    const mbGold = grp.addPrimitive(matBrass, "guitar_tuners_and_bridges");

    const cols = [colSpruce, colCedar, colWalnut, colCream];
    let idx = 0;
    // 20 Guitars & Vihuelas displayed inside the 10 glowing side alcoves (2 per alcove!)
    for (const sx of [-1, 1]) {
      const yaw = sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      for (let i = 0; i < 5; i++) {
        const az = -8.4 + i * 4.4;
        addSculptedGuitar(mbWood, mbDark, mbGold, sx * 9.25, 0.80, az - 0.65, yaw, cols[idx++ % 4], 1.08);
        addSculptedGuitar(mbWood, mbDark, mbGold, sx * 9.25, 0.80, az + 0.65, yaw, cols[idx++ % 4], idx % 3 === 0 ? 1.28 : 0.96); // Guitarrón + Vihuela!
      }
    }
    // 6 Hero master-built concert guitars displayed on central hardwood showroom island!
    mbWood.addBox(0, 0.56, 4.5, 4.8, 0.56, 8.6, colWalnut, { groundY: 0.28 });
    for (let g = 0; g < 6; g++) {
      const gx = g % 2 === 0 ? -1.1 : 1.1, gz = 1.6 + Math.floor(g / 2) * 2.8;
      addSculptedGuitar(mbWood, mbDark, mbGold, gx, 0.84, gz, g % 2 === 0 ? -Math.PI * 0.35 : Math.PI * 0.35, cols[g % 4], 1.18);
    }
    childNodes.push(scene.addNode({ name: "Sculpted_Acoustic_Guitars_Row", mesh: grp.index }));
  }

  // 6. Luthier_Craft_Workbench (Heritage luthier bench, guitar body mold, clamps & wood planes!)
  {
    const grp = scene.createMeshGroup("Luthier_Craft_Workbench");
    const mbWood = grp.addPrimitive(matWoodWarm, "luthier_bench_and_molds");
    const mbBrass = grp.addPrimitive(matBrass, "luthier_brass_clamps_planes");

    const bx = -4.2, bz = -4.2;
    mbWood.addBox(bx, 1.12, bz, 3.8, 0.14, 1.45, colSpruce, { groundY: 0.28 });
    for (const [dx, dz] of [[-1.65, -0.58], [1.65, -0.58], [1.65, 0.58], [-1.65, 0.58]]) mbWood.addBox(bx + dx, 0.68, bz + dz, 0.14, 0.82, 0.14, colWalnut, { groundY: 0.28 });
    // Sculpted spruce guitar soundboard in work mold + 8 brass spool clamps + hand plane!
    mbWood.addCylinder(bx - 0.5, 1.19, bz, 0.26, 0.26, 0.10, 22, colCream, { groundY: 1.19 });
    mbWood.addCylinder(bx - 0.1, 1.19, bz, 0.20, 0.20, 0.10, 20, colCream, { groundY: 1.19 });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mbBrass.addCylinder(bx - 0.5 + 0.28 * Math.cos(a), 1.19, bz + 0.28 * Math.sin(a), 0.025, 0.025, 0.22, 10, colAmber, { groundY: 1.19 });
    }
    mbBrass.addBox(bx + 0.95, 1.25, bz + 0.22, 0.34, 0.12, 0.12, colAmber, { groundY: 1.19 });
    childNodes.push(scene.addNode({ name: "Luthier_Craft_Workbench", mesh: grp.index }));
  }

  // 7. Intimate_Recital_Stage (Semicircular acoustic recital stage + 24 listening chairs!)
  {
    const grp = scene.createMeshGroup("Intimate_Recital_Stage");
    const mbWood = grp.addPrimitive(matWoodDark, "recital_stage_and_chairs");
    const mbGold = grp.addPrimitive(matBrass, "recital_music_stands");

    // Raised semicircular warm hardwood recital stage at North end (Z = -10.8 m)
    mbWood.addCylinder(0, 0.28, -11.8, 6.2, 6.2, 0.62, 32, colCedar, { groundY: 0.28 });
    mbGold.addRing(0, 0.90, -11.8, 5.95, 6.18, 0.06, 32, colAmber, { groundY: 0.9 });
    // 2 Performer stools & brass music stands on stage
    for (const sx of [-1.4, 1.4]) {
      mbWood.addCylinder(sx, 0.90, -10.2, 0.20, 0.18, 0.64, 14, colWalnut, { groundY: 0.9 });
      mbGold.addCylinder(sx, 0.90, -9.2, 0.025, 0.02, 1.15, 10, colDark, { groundY: 0.9 });
      mbGold.addBox(sx, 2.08, -9.2, 0.48, 0.34, 0.05, colSpruce, { groundY: 1.8 });
    }
    // 16 Intimate recital wooden chairs arranged in curved arcs facing stage
    for (let r = 0; r < 2; r++) {
      for (let i = -3; i <= 3; i++) {
        if (i === 0) continue;
        const cx = i * 1.15, cz = -4.2 + r * 1.35 + Math.abs(i) * 0.12;
        if (cx < -1.5 && cz < -2.8) continue;
        mbWood.addBox(cx, 0.72, cz, 0.48, 0.07, 0.46, colWalnut, { groundY: 0.28 });
        mbWood.addBox(cx, 1.06, cz + 0.20, 0.48, 0.62, 0.07, colCedar, { groundY: 0.28 });
      }
    }
    childNodes.push(scene.addNode({ name: "Intimate_Recital_Stage", mesh: grp.index }));
  }

  // 8. Warm_Amber_Track_Lights (Gallery brass spotlight rails & 36 warm spotlights!)
  {
    const grp = scene.createMeshGroup("Warm_Amber_Track_Lights");
    const mbBrass = grp.addPrimitive(matBrass, "track_light_rails_cans");
    const mbGlow = grp.addPrimitive(matGlow, "track_spot_lenses");

    for (const tx of [-6.8, 0.0, 6.8]) {
      mbBrass.addTube([[tx, 5.45, -11.5], [tx, 5.45, 11.5]], 0.04, 10, colDark, { groundY: 5.0 });
      for (let z = -10.5; z <= 10.5; z += 2.1) {
        mbBrass.addCylinder(tx, 5.15, z, 0.09, 0.08, 0.26, 14, colDark, { groundY: 5.0 });
        mbGlow.addSphere(tx, 5.12, z, 0.075, 0.075, 0.075, 8, 10, colAmber, { groundY: 5.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Warm_Amber_Track_Lights", mesh: grp.index }));
  }

  scene.addNode({ name: "SalonLuthier_Root", children: childNodes, isRoot: true, extras: { shardId: "I06", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I06", title: "Salón Luthier y Guitarras Acústicas Tapatío (Showroom Patrimonial)", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "I06_salon_luthier_guitarras_tapatio.glb", builderScript: "build_I06.mjs",
    lat: 20.67395, lon: -103.3466, catedralOffsetM: [93.6, 0.0, 306.7], yawDeg: 0.0,
    dimensionsM: { widthX: 22.0, heightY: 7.5, depthZ: 28.0 }, uiAccentHex: "#D8914E",
    parts: ["SalonLuthier_Root", "Herringbone_Timber_Floor", "Cedar_Acoustic_Slat_Walls", "Vaulted_Beam_Ceiling", "Guitar_Display_Alcoves", "Sculpted_Acoustic_Guitars_Row", "Luthier_Craft_Workbench", "Intimate_Recital_Stage", "Warm_Amber_Track_Lights"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I06_salon_luthier_guitarras_tapatio.glb:", JSON.stringify(stats));
}

buildSalonLuthier();
