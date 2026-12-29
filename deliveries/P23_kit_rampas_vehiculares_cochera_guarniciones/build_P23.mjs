#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P23 — Kit Rampas Vehiculares Accesos de Cochera y Guarniciones Biseladas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P23_kit_rampas_vehiculares_cochera_guarniciones.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildDrivewayApronsKit() {
  const scene = new GltfSceneBuilder("P23_Kit_Rampas_Vehiculares_Cochera_Guarniciones");

  const matConc = scene.addMaterial("Concreto_Banqueta_Biselada", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matStone = scene.addMaterial("Adoquin_Acceso_Comercial", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.82 });
  const matSteel = scene.addMaterial("Rejilla_Galvanizada_Drenaje", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.30 });
  const matDark = scene.addMaterial("Asfalto_Y_Protecciones_P23", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.20, roughnessFactor: 0.72 });
  const matAccent = scene.addMaterial("Medidores_CFE_Y_Acentos", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.36, roughnessFactor: 0.42 });

  const colLightConc = hexToLinear("#DAD4CA");
  const colMidConc = hexToLinear("#BEB6AA");
  const colGreyConc = hexToLinear("#9C9489");
  const colPaver = hexToLinear("#C89D72");
  const colDark = hexToLinear("#47433F");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#D8914E");

  const childNodes = [];
  // Dimensions: 26 x 12 m (-13..+13 X, -6..+6 Z), heightY ~2.1 m

  // 1. Banqueta_016m_Threshold_Modules
  {
    const grp = scene.createMeshGroup("Banqueta_016m_Threshold_Modules");
    const mbConc = grp.addPrimitive(matConc, "banqueta_016m_modules");
    const mbDark = grp.addPrimitive(matDark, "gutter_asphalt_bed");

    // Street-edge asphalt gutter slab resting strictly at Y = 0.000 m
    mbDark.addBox(0, 0.02, 0, 26.0, 0.04, 12.0, colDark, { groundY: 0.0 });
    // 4 Modular 0.16 m raised concrete banqueta threshold platforms along rear half (Z = -5.6..+1.4 m)
    for (const [cx, w] of [[-9.6, 5.8], [-3.2, 6.2], [3.2, 6.2], [9.6, 5.8]]) {
      mbConc.addBox(cx, 0.08, -2.2, w, 0.16, 6.8, colLightConc, { groundY: 0.0, aoStrength: 0.26 });
      // Crisp 0.50 m brushed concrete expansion joints
      for (let j = -2; j <= 2; j++) {
        mbDark.addBox(cx + j * 1.15, 0.164, -2.2, 0.025, 0.01, 6.6, colGreyConc, { groundY: 0.16 });
      }
    }
    // Concrete rear boundary dwarf garden curb wall
    mbConc.addBox(0, 0.28, -5.65, 25.4, 0.24, 0.34, colMidConc, { groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Banqueta_016m_Threshold_Modules", mesh: grp.index }));
  }

  // 2. Sloped_Driveway_Apron_Ramps (4 Anti-slip grooved residential & commercial ramps!)
  {
    const grp = scene.createMeshGroup("Sloped_Driveway_Apron_Ramps");
    const mbConc = grp.addPrimitive(matConc, "grooved_driveway_ramps");
    const mbDark = grp.addPrimitive(matDark, "anti_slip_groove_channels");

    const rampXs = [-9.6, -3.2, 3.2, 9.6];
    for (let r = 0; r < rampXs.length; r++) {
      const rx = rampXs[r], rw = r === 1 || r === 2 ? 4.6 : 3.8;
      // Smoothly sloped driveway ramp transitioning from Y=0.04 (asphalt Z=+4.2) to Y=0.165 (banqueta Z=+1.2)
      mbConc.addFlatQuad([rx - rw * 0.5, 0.04, 4.2], [rx + rw * 0.5, 0.04, 4.2], [rx + rw * 0.5, 0.168, 1.2], [rx - rw * 0.5, 0.168, 1.2], colLightConc, { groundY: 0.0 });
      // 18 Anti-slip brushed traction grooves running across every concrete ramp slope!
      for (let g = 0; g < 18; g++) {
        const t = (g + 0.5) / 18;
        const gz = 4.1 - 2.8 * t;
        const gy = 0.045 + 0.122 * t;
        mbDark.addBox(rx, gy, gz, rw - 0.18, 0.016, 0.045, colGreyConc, { groundY: 0.0 });
      }
      // Protective galvanized steel corner wheel guards & curved yellow/black rubber bumper cones
      for (const sx of [-1, 1]) {
        const gx = rx + sx * (rw * 0.5 + 0.32);
        mbDark.addCylinder(gx, 0.16, 1.05, 0.09, 0.08, 0.72, 16, colAmber, { groundY: 0.16 });
        mbDark.addSphere(gx, 0.88, 1.05, 0.085, 0.085, 0.085, 10, 12, colDark, { groundY: 0.8 });
        mbDark.addRing(gx, 0.48, 1.05, 0.082, 0.098, 0.08, 16, colDark, { groundY: 0.4 });
      }
    }
    childNodes.push(scene.addNode({ name: "Sloped_Driveway_Apron_Ramps", mesh: grp.index }));
  }

  // 3. Flared_Beveled_Curb_Wings (Sculpted beveled roadside guarniciones + flared wings!)
  {
    const grp = scene.createMeshGroup("Flared_Beveled_Curb_Wings");
    const mbConc = grp.addPrimitive(matConc, "flared_beveled_curbs");
    const mbAccent = grp.addPrimitive(matAccent, "curb_no_parking_stripes");

    // 5 Full-height beveled curb segments between the 4 driveway openings + 8 sloped flared wings!
    const segs = [[-12.4, 1.2], [-6.4, 1.5], [0.0, 1.2], [6.4, 1.5], [12.4, 1.2]];
    for (const [cx, cw] of segs) {
      mbConc.addBox(cx, 0.085, 3.6, cw, 0.17, 0.36, colMidConc, { groundY: 0.0 });
      mbAccent.addBox(cx, 0.172, 3.6, cw - 0.06, 0.016, 0.32, colAmber, { groundY: 0.16 });
      // Tapered beveled transition wings dropping cleanly to street gutter
      for (const sx of [-1, 1]) {
        const wx = cx + sx * (cw * 0.5 + 0.42);
        mbConc.addFlatQuad([wx - sx * 0.42, 0.168, 3.42], [wx - sx * 0.42, 0.168, 3.78], [wx + sx * 0.42, 0.045, 3.78], [wx + sx * 0.42, 0.045, 3.42], colLightConc, { groundY: 0.0 });
        mbConc.addBox(wx, 0.08, 2.35, 0.65, 0.14, 2.1, colMidConc, { groundY: 0.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Flared_Beveled_Curb_Wings", mesh: grp.index }));
  }

  // 4. Galvanized_Trench_Drain_Grates (High-density slotted galvanized steel drain grates!)
  {
    const grp = scene.createMeshGroup("Galvanized_Trench_Drain_Grates");
    const mbSteel = grp.addPrimitive(matSteel, "galvanized_trench_grates");
    const mbDark = grp.addPrimitive(matDark, "drain_channel_sumps");

    // 4 Wide linear garage-threshold trench drains with 28 crisp parallel galvanized bars + bolted angle frames!
    for (const rx of [-9.6, -3.2, 3.2, 9.6]) {
      const len = Math.abs(rx) < 5 ? 4.6 : 3.8;
      mbDark.addBox(rx, 0.145, 0.95, len, 0.06, 0.40, colDark, { groundY: 0.10 });
      for (const dz of [-0.19, 0.19]) mbSteel.addBox(rx, 0.168, 0.95 + dz, len + 0.08, 0.025, 0.045, colMidConc, { groundY: 0.16 });
      const nBars = 28;
      for (let i = 0; i < nBars; i++) {
        const bx = rx - len * 0.48 + (len * 0.96 * i) / (nBars - 1);
        mbSteel.addBox(bx, 0.169, 0.95, 0.045, 0.022, 0.34, i % 2 === 0 ? colLightConc : colGreyConc, { groundY: 0.16 });
      }
      // Cross tie rods welding grate bars together
      for (const dz of [-0.10, 0.0, 0.10]) {
        mbSteel.addTube([[rx - len * 0.48, 0.162, 0.95 + dz], [rx + len * 0.48, 0.162, 0.95 + dz]], 0.010, 6, colMidConc, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Galvanized_Trench_Drain_Grates", mesh: grp.index }));
  }

  // 5. Stone_Paver_Commercial_Aprons (Herringbone stone paver cochera forecourts!)
  {
    const grp = scene.createMeshGroup("Stone_Paver_Commercial_Aprons");
    const mbStone = grp.addPrimitive(matStone, "decorative_stone_paver_aprons");

    // 4 Rich decorative Jalisco stone-paver driveway forecourt carpets (22 x 22 pavers = 1936 pavers!) + wheel stop curbs!
    for (const rx of [-9.6, -3.2, 3.2, 9.6]) {
      const rw = Math.abs(rx) < 5 ? 4.6 : 3.8;
      const cols = 22, rows = 22;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const px = rx - rw * 0.46 + (rw * 0.92 * c) / (cols - 1);
          const pz = -4.6 + (5.0 * r) / (rows - 1);
          const tone = (r + c) % 3 === 0 ? colPaver : (r + c) % 3 === 1 ? colMidConc : shadeColor(colPaver, 0.86);
          mbStone.addBox(px, 0.168, pz, (rw / cols) * 0.84, 0.024, 0.18, tone, { groundY: 0.16 });
        }
      }
      for (const sx of [-1.05, 1.05]) {
        mbStone.addBox(rx + sx, 0.22, -4.85, 1.65, 0.12, 0.22, colMidConc, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Stone_Paver_Commercial_Aprons", mesh: grp.index }));
  }

  // 6. Utility_Meter_Pedestals (CFE meter pillars, water shutoff boxes & conduit risers!)
  {
    const grp = scene.createMeshGroup("Utility_Meter_Pedestals");
    const mbConc = grp.addPrimitive(matConc, "cfe_concrete_muretes");
    const mbSteel = grp.addPrimitive(matSteel, "meter_sockets_conduits");
    const mbAccent = grp.addPrimitive(matAccent, "meter_dials_and_shutoffs");

    // 5 Authentic Mexican masonry CFE utility meter pedestals (muretes de acometida) with weatherhead masts & glass meter domes!
    for (const mx of [-12.2, -6.4, 0.0, 6.4, 12.2]) {
      // Stucco concrete meter pedestal wall (Y = 0.16 -> 1.68 m)
      mbConc.addBox(mx, 0.92, -4.85, 0.78, 1.52, 0.46, colLightConc, { groundY: 0.16 });
      mbConc.addBox(mx, 1.72, -4.85, 0.86, 0.08, 0.54, colPaver, { groundY: 1.5 });
      // Galvanized steel CFE meter base cabinet + clear dome meter housing + vertical mast & weatherhead
      mbSteel.addBox(mx, 1.18, -4.58, 0.34, 0.46, 0.14, colMidConc, { groundY: 1.0 });
      mbAccent.addCylinder(mx, 1.18, -4.48, 0.11, 0.11, 0.14, 18, colJade, { groundY: 1.0 });
      mbSteel.addCylinder(mx + 0.22, 1.18, -4.60, 0.030, 0.030, 1.02, 14, colMidConc, { groundY: 1.0 });
      mbSteel.addSphere(mx + 0.22, 2.20, -4.60, 0.06, 0.05, 0.06, 8, 12, colDark, { groundY: 2.0 });
      // Ground-level cast-iron SIAPA water meter inspection lid + steel guard bollards
      mbSteel.addBox(mx, 0.172, -3.65, 0.44, 0.025, 0.32, colDark, { groundY: 0.16 });
      for (const dx of [-0.45, 0.45]) {
        mbSteel.addCylinder(mx + dx, 0.16, -4.35, 0.055, 0.055, 0.85, 14, colAmber, { groundY: 0.16 });
        mbAccent.addSphere(mx + dx, 1.02, -4.35, 0.056, 0.056, 0.056, 8, 12, colDark, { groundY: 0.9 });
      }
    }
    childNodes.push(scene.addNode({ name: "Utility_Meter_Pedestals", mesh: grp.index }));
  }

  scene.addNode({ name: "DrivewayAprons_Root", children: childNodes, isRoot: true, extras: { shardId: "P23", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P23", title: "Kit Rampas Vehiculares Accesos de Cochera y Guarniciones Biseladas", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P23_kit_rampas_vehiculares_cochera_guarniciones.glb", builderScript: "build_P23.mjs",
    lat: 20.67475, lon: -103.42435, catedralOffsetM: [-7989.7, 0.0, 218.1], yawDeg: 14.5,
    dimensionsM: { widthX: 26.0, heightY: 2.2, depthZ: 12.0 }, uiAccentHex: "#D8914E",
    parts: ["DrivewayAprons_Root", "Banqueta_016m_Threshold_Modules", "Sloped_Driveway_Apron_Ramps", "Flared_Beveled_Curb_Wings", "Galvanized_Trench_Drain_Grates", "Stone_Paver_Commercial_Aprons", "Utility_Meter_Pedestals"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P23_kit_rampas_vehiculares_cochera_guarniciones.glb:", JSON.stringify(stats));
}

buildDrivewayApronsKit();
