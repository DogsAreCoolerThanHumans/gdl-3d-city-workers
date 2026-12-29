#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P16 — Pack Azoteas Realistas (Tinacos, Calentadores Solares, Domos)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P16_pack_azoteas_realistas_gdl.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildAzoteasPackGDL() {
  const scene = new GltfSceneBuilder("P16_Pack_Azoteas_Realistas_GDL");

  const matRoof = scene.addMaterial("Azotea_Impermeabilizada_P16", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matPoly = scene.addMaterial("Tinacos_Rotoplas_P16", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.05, roughnessFactor: 0.52 });
  const matSteel = scene.addMaterial("Acero_Calentadores_Escaleras_P16", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matGlass = scene.addMaterial("Domos_Y_Tubos_Solares_P16", { baseColorFactor: [0.88, 0.88, 0.82, 1], metallicFactor: 0.24, roughnessFactor: 0.12, doubleSided: true });
  const matBrick = scene.addMaterial("Ladrillo_Y_Lavadero_P16", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });

  const colBeige = hexToLinear("#C8B9A6");
  const colBlack = hexToLinear("#2E2C2A");
  const colOchre = hexToLinear("#D8914E");
  const colGrey = hexToLinear("#8A7F74");
  const colTerra = hexToLinear("#C85A32");
  const colAmber = hexToLinear("#FFB74D");
  const colSilver = hexToLinear("#D8D4CC");

  const childNodes = [];
  // Dimensions: 16 x 14 m (-8..+8 X, -7..+7 Z), heightY ~4.3 m

  // 1. Parapet_Roof_Slab_Sample
  {
    const grp = scene.createMeshGroup("Parapet_Roof_Slab_Sample");
    const mb = grp.addPrimitive(matRoof, "azotea_sample_slab");
    mb.addBox(0, 0.16, 0, 15.8, 0.32, 13.8, colBeige, { groundY: 0.0, aoStrength: 0.26 });
    mb.addBox(0, 0.35, 0, 15.0, 0.06, 13.0, colTerra, { groundY: 0.32 });
    for (const sz of [-6.75, 6.75]) mb.addBox(0, 0.80, sz, 15.8, 0.96, 0.28, colBeige, { groundY: 0.32 });
    for (const sx of [-7.75, 7.75]) mb.addBox(sx, 0.80, 0, 0.28, 0.96, 13.4, colBeige, { groundY: 0.32 });
    childNodes.push(scene.addNode({ name: "Parapet_Roof_Slab_Sample", mesh: grp.index }));
  }

  // 2. Ribbed_Tinacos_And_Pedestals (4 High-detail corrugated Rotoplas tinacos on brick bases!)
  {
    const grp = scene.createMeshGroup("Ribbed_Tinacos_And_Pedestals");
    const mbBrick = grp.addPrimitive(matBrick, "tinaco_brick_pedestals");
    const mbPoly = grp.addPrimitive(matPoly, "ribbed_tinacos_rotoplas");
    const mbPipe = grp.addPrimitive(matSteel, "tinaco_jarros_de_aire");

    for (const [tx, tz, col] of [[-5.6, -4.6, colBlack], [-3.2, -4.6, colBeige], [-5.6, -2.0, colBeige], [-3.2, -2.0, colBlack]]) {
      mbBrick.addBox(tx, 0.84, tz, 1.38, 0.96, 1.38, colTerra, { groundY: 0.36 });
      mbBrick.addBox(tx, 1.38, tz, 1.52, 0.12, 1.52, colBeige, { groundY: 1.2 });
      const prof = [
        [0.52, 0.0], [0.56, 0.14], [0.50, 0.24], [0.57, 0.36], [0.51, 0.48], [0.57, 0.60],
        [0.51, 0.72], [0.57, 0.84], [0.52, 0.96], [0.56, 1.08], [0.46, 1.24], [0.26, 1.38], [0.22, 1.48], [0.0, 1.50],
      ];
      mbPoly.addLathe(tx, 1.44, tz, prof, 56, col, { groundY: 1.44 });
      mbPipe.addTube([[tx + 0.48, 1.62, tz], [tx + 0.72, 1.62, tz], [tx + 0.72, 3.25, tz], [tx + 0.88, 3.30, tz], [tx + 0.94, 3.16, tz]], 0.022, 18, colSilver, { groundY: 1.4 });
      mbPoly.addCylinder(tx + 0.72, 1.72, tz + 0.12, 0.075, 0.075, 0.24, 18, colTerra, { groundY: 1.5 });
    }
    childNodes.push(scene.addNode({ name: "Ribbed_Tinacos_And_Pedestals", mesh: grp.index }));
  }

  // 3. Evacuated_Tube_Solar_Heaters (3 Full 20-tube stainless solar water heaters!)
  {
    const grp = scene.createMeshGroup("Evacuated_Tube_Solar_Heaters");
    const mbSteel = grp.addPrimitive(matSteel, "solar_heater_tanks_racks");
    const mbGlass = grp.addPrimitive(matGlass, "evacuated_solar_tubes");

    for (const [hx, hz] of [[1.4, -4.4], [5.2, -4.4], [5.2, -0.6], [1.4, -1.6]]) {
      mbSteel.addTube([[hx - 1.02, 1.52, hz - 0.68], [hx + 1.02, 1.52, hz - 0.68]], 0.23, 36, colSilver, { groundY: 1.0 });
      mbSteel.addSphere(hx - 1.02, 1.52, hz - 0.68, 0.08, 0.23, 0.23, 14, 22, colGrey, { groundY: 1.0 });
      mbSteel.addSphere(hx + 1.02, 1.52, hz - 0.68, 0.08, 0.23, 0.23, 14, 22, colGrey, { groundY: 1.0 });
      for (const sx of [-0.92, 0.92]) {
        mbSteel.addCylinder(hx + sx, 0.38, hz - 0.68, 0.024, 0.024, 1.02, 14, colGrey, { groundY: 0.38 });
        mbSteel.addTube([[hx + sx, 1.36, hz - 0.68], [hx + sx, 0.42, hz + 0.92]], 0.020, 12, colGrey, { groundY: 0.38 });
      }
      for (let t = 0; t < 24; t++) {
        const tx = hx - 0.92 + (1.84 * t) / 23;
        mbGlass.addTube([[tx, 1.38, hz - 0.60], [tx, 0.48, hz + 0.88]], 0.026, 16, colBlack, { groundY: 0.42 });
        mbSteel.addRing(tx, 1.36, hz - 0.58, 0.024, 0.036, 0.025, 12, colTerra, { groundY: 1.2 });
      }
    }
    childNodes.push(scene.addNode({ name: "Evacuated_Tube_Solar_Heaters", mesh: grp.index }));
  }

  // 4. Acrylic_Skylight_Domes_And_Curbs (3 Bubble & pyramidal acrylic rooftop domes!)
  {
    const grp = scene.createMeshGroup("Acrylic_Skylight_Domes_And_Curbs");
    const mbBrick = grp.addPrimitive(matBrick, "skylight_curbs");
    const mbGlass = grp.addPrimitive(matGlass, "acrylic_bubble_domes");
    for (const [dx, dz] of [[-1.0, 0.6], [2.2, 0.6], [2.2, 3.8], [-1.0, 3.4]]) {
      mbBrick.addBox(dx, 0.64, dz, 2.2, 0.56, 2.2, colBeige, { groundY: 0.36 });
      mbGlass.addSphere(dx, 0.92, dz, 1.02, 0.52, 1.02, 20, 32, colSilver, { groundY: 0.9 });
    }
    childNodes.push(scene.addNode({ name: "Acrylic_Skylight_Domes_And_Curbs", mesh: grp.index }));
  }

  // 5. Rooftop_HVAC_Condenser_Units (4 Inverter mini-split & package HVAC condensers!)
  {
    const grp = scene.createMeshGroup("Rooftop_HVAC_Condenser_Units");
    const mbSteel = grp.addPrimitive(matSteel, "hvac_condensers_and_fans");
    for (const [cx, cz] of [[5.6, 3.2], [5.6, 4.8], [3.8, 5.4], [1.8, 5.4]]) {
      mbSteel.addBox(cx, 0.78, cz, 0.96, 0.78, 0.44, colSilver, { groundY: 0.38 });
      mbSteel.addRing(cx - 0.16, 0.78, cz + 0.24, 0.18, 0.26, 0.04, 20, colBlack, { groundY: 0.5 });
      mbSteel.addTube([[cx + 0.48, 0.56, cz], [cx + 0.75, 0.56, cz], [cx + 0.75, 0.38, cz]], 0.022, 8, colOchre, { groundY: 0.38 });
    }
    childNodes.push(scene.addNode({ name: "Rooftop_HVAC_Condenser_Units", mesh: grp.index }));
  }

  // 6. Concrete_Lavadero_And_Clothesline (Mexican rooftop laundry sink shelter + clothesline!)
  {
    const grp = scene.createMeshGroup("Concrete_Lavadero_And_Clothesline");
    const mbBrick = grp.addPrimitive(matBrick, "lavadero_sink_and_shelter");
    const mbSteel = grp.addPrimitive(matSteel, "clothesline_posts_and_lines");

    // Concrete lavadero scrubbing sink + corrugated shade roof shelter at SW corner (-5.4, +4.4)
    mbBrick.addBox(-5.6, 0.82, 4.8, 1.25, 0.92, 0.82, colGrey, { groundY: 0.36 });
    for (const [px, pz] of [[-7.0, 3.4], [-4.0, 3.4], [-4.0, 6.0], [-7.0, 6.0]]) mbSteel.addCylinder(px, 0.36, pz, 0.045, 0.045, 2.35, 10, colBlack, { groundY: 0.36 });
    mbSteel.addBox(-5.5, 2.75, 4.7, 3.4, 0.08, 3.0, colSilver, { groundY: 2.5 });
    for (const lx of [-3.4, -0.4]) mbSteel.addCylinder(lx, 0.36, 4.6, 0.032, 0.032, 1.95, 12, colGrey, { groundY: 0.36 });
    for (const dz of [-0.45, 0.0, 0.45]) mbSteel.addTube([[-3.4, 2.15, 4.6 + dz], [-0.4, 2.15, 4.6 + dz]], 0.010, 6, colSilver, { groundY: 2.0 });
    childNodes.push(scene.addNode({ name: "Concrete_Lavadero_And_Clothesline", mesh: grp.index }));
  }

  // 7. Metal_Access_Hatch_And_Ladder
  {
    const grp = scene.createMeshGroup("Metal_Access_Hatch_And_Ladder");
    const mbSteel = grp.addPrimitive(matSteel, "roof_hatch_and_ladder");
    mbSteel.addBox(-1.2, 0.64, -4.4, 1.25, 0.56, 1.25, colBlack, { groundY: 0.36 });
    mbSteel.addBox(-1.2, 0.98, -4.4, 1.38, 0.08, 1.38, colSilver, { groundY: 0.9 });
    // Fixed steel service ladder climbing up onto parapet wall
    for (const lx of [-1.45, -0.95]) mbSteel.addCylinder(lx, 0.36, -6.45, 0.022, 0.022, 2.45, 10, colBlack, { groundY: 0.36 });
    for (let r = 0; r < 8; r++) mbSteel.addTube([[-1.45, 0.62 + r * 0.28, -6.45], [-0.95, 0.62 + r * 0.28, -6.45]], 0.014, 8, colSilver, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "Metal_Access_Hatch_And_Ladder", mesh: grp.index }));
  }

  // 8. Antenna_Masts_And_Brick_Vents (Yagi TV antennas, satellite dish & parapet brick vents!)
  {
    const grp = scene.createMeshGroup("Antenna_Masts_And_Brick_Vents");
    const mbSteel = grp.addPrimitive(matSteel, "yagi_antennas_and_dish");
    const mbBrick = grp.addPrimitive(matBrick, "parapet_brick_vents");
    for (const [ax, az] of [[-7.2, -6.2], [7.2, -6.2], [7.2, 6.2]]) {
      mbSteel.addCylinder(ax, 1.25, az, 0.025, 0.018, 3.0, 14, colSilver, { groundY: 1.2 });
      for (let d = 0; d < 8; d++) mbSteel.addTube([[ax - 0.45 + d * 0.03, 3.95, az - 0.55 + d * 0.16], [ax + 0.45 - d * 0.03, 3.95, az - 0.55 + d * 0.16]], 0.010, 8, colSilver, { groundY: 3.5 });
    }
    // Parabolic satellite TV dish mounted on East parapet
    mbSteel.addLathe(7.3, 1.85, 0.0, [[0.0, 0.0], [0.22, 0.04], [0.44, 0.14], [0.56, 0.28]], 24, colGrey, { groundY: 1.5 });
    for (let x = -6; x <= 6; x += 2.0) mbBrick.addBox(x, 0.92, -6.75, 0.42, 0.28, 0.34, colTerra, { groundY: 0.8 });
    childNodes.push(scene.addNode({ name: "Antenna_Masts_And_Brick_Vents", mesh: grp.index }));
  }

  scene.addNode({ name: "AzoteasPack_Root", children: childNodes, isRoot: true, extras: { shardId: "P16", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P16", title: "Pack Azoteas Realistas (Tinacos, Calentadores Solares, Domos)", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P16_pack_azoteas_realistas_gdl.glb", builderScript: "build_P16.mjs",
    lat: 20.6741, lon: -103.3568, catedralOffsetM: [-966.9, 0.0, 290.1], yawDeg: 0.0,
    dimensionsM: { widthX: 16.0, heightY: 4.4, depthZ: 14.0 }, uiAccentHex: "#D8914E",
    parts: ["AzoteasPack_Root", "Parapet_Roof_Slab_Sample", "Ribbed_Tinacos_And_Pedestals", "Evacuated_Tube_Solar_Heaters", "Acrylic_Skylight_Domes_And_Curbs", "Rooftop_HVAC_Condenser_Units", "Concrete_Lavadero_And_Clothesline", "Metal_Access_Hatch_And_Ladder", "Antenna_Masts_And_Brick_Vents"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P16_pack_azoteas_realistas_gdl.glb:", JSON.stringify(stats));
}

buildAzoteasPackGDL();
