#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L110 — Plaza de Toros Nuevo Progreso Exterior
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "L110_plaza_de_toros_nuevo_progreso_exterior.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPlazaTorosNuevoProgreso() {
  const scene = new GltfSceneBuilder("L110_Plaza_de_Toros_Nuevo_Progreso_Exterior");

  const matConc = scene.addMaterial("Concreto_NuevoProgreso_L110", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matArena = scene.addMaterial("Ruedo_Albero_L110", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.88 });
  const matSteel = scene.addMaterial("Torres_Luz_Acero_L110", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.30 });
  const matBot = scene.addMaterial("Arboles_Calzada_L110", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Reflectores_Ruedo_Ambar_L110", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCantera = hexToLinear("#DFC5A2");
  const colWarmStone = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");

  const childNodes = [];
  // Iconic 1967 José Manuel Gómez Vázquez Aldana Circular Bullring — Plaza de Toros Nuevo Progreso (Calzada Independencia Norte): 68 x 22 x 68 m!

  // 1. Plaza_Plinth_And_Steps (68x68m circular civic esplanade + golden albero sand central arena ruedo!)
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const mbConc = grp.addPrimitive(matConc, "nuevoprogreso_esplanade_016m");
    const mbArena = grp.addPrimitive(matArena, "nuevoprogreso_albero_ruedo");

    mbConc.addBox(0, 0.08, 0, 68.0, 0.16, 68.0, colCantera, { groundY: 0.0 });
    mbArena.addCylinder(0, 0.16, 0, 14.5, 14.5, 0.10, 48, colAmber, { groundY: 0.16 }); // Iconic golden albero sand bullring!
    mbConc.addRing(0, 0.24, 0, 14.2, 14.7, 1.45, 48, colTerra, { groundY: 0.24 });      // Red wooden barrera ring!
    childNodes.push(scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Primary_Architectural_Volume (ICONIC Flared Inverted-Cone Modernist Concrete Stadium Bowl & Tiered Seating Rings!)
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const mb = grp.addPrimitive(matConc, "nuevoprogreso_flared_stadium_bowl");

    // 10 Concentric stepped tendido & grada concrete seating bowl tiers rising outward from R=15.5..26.5 m, Y=1.2..16.5 m!
    for (let t = 0; t < 10; t++) {
      const rIn = 15.6 + t * 1.12, rOut = rIn + 1.24;
      const y = 1.4 + t * 1.50;
      mb.addRing(0, y, 0, rIn, rOut, 1.45, 48, t % 2 === 0 ? colCantera : colIvory, { groundY: 0.2 });
    }
    // Signature cantilevered overhanging upper concrete facade drum ring (R = 25.5..28.5 m, Y = 11.5..18.5 m)!
    mb.addRing(0, 11.5, 0, 25.2, 27.2, 6.8, 48, colIvory, { groundY: 11.5 });
    childNodes.push(scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // 3. Sculpted_Facade_Or_Colonade (SIGNATURE 36 Flared Sculptural Radial Concrete Structural Buttress Ribs — the hallmark of Nuevo Progreso!)
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const mb = grp.addPrimitive(matConc, "nuevoprogreso_36_radial_concrete_ribs");
    for (let k = 0; k < 36; k++) {
      const a = (TAU * k) / 36;
      // Dramatic outward-flaring modernist concrete structural ribs rising from ground R=24.2 -> overhang R=28.4!
      mb.addTube([[24.2 * Math.cos(a), 0.16, 24.2 * Math.sin(a)], [26.8 * Math.cos(a), 10.5, 26.8 * Math.sin(a)], [28.4 * Math.cos(a), 18.8, 28.4 * Math.sin(a)]], 0.46, 12, k % 2 === 0 ? colIvory : colWarmStone, { groundY: 0.16 });
    }
    // Grand Puerta Grande triumphal access arches on South & North fronts
    mb.addArch(0, 0.16, 26.5, 7.2, 6.4, 2.4, 0.85, 22, colTerra, { keystone: true, groundY: 0.16 });
    mb.addArch(0, 0.16, -26.5, 7.2, 6.4, 2.4, 0.85, 22, colTerra, { keystone: true, groundY: 0.16 });
    childNodes.push(scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // 4. Recessed_Glazing_And_Frames (Lower concourse ticket windows, red wrought-iron gates & upper VIP palcos gallery!)
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const mbSt = grp.addPrimitive(matConc, "nuevoprogreso_vip_palcos_band");
    const mbSteel = grp.addPrimitive(matSteel, "nuevoprogreso_gates");
    mbSt.addRing(0, 14.8, 0, 24.8, 25.4, 2.8, 48, colDark, { groundY: 14.5 });
    for (let k = 0; k < 24; k++) {
      const a = (TAU * k) / 24;
      mbSteel.addBox(24.0 * Math.cos(a), 2.4, 24.0 * Math.sin(a), 0.14, 4.2, 2.6, colTerra, { yaw: -a, groundY: 0.2 });
    }
    childNodes.push(scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // 5. Cornice_And_Parapet_Trim (Sculptural undulating crown parapet ring capping the bullring rim at Y = 18.8 m!)
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const mb = grp.addPrimitive(matConc, "nuevoprogreso_crown_rim");
    mb.addRing(0, 18.2, 0, 25.0, 28.8, 1.05, 56, colIvory, { groundY: 18.0 });
    mb.addRing(0, 19.25, 0, 27.6, 28.6, 0.75, 56, colTerra, { groundY: 19.0 });
    childNodes.push(scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // 6. Roof_Cupola_Or_Azotea_Detail (4 Towering Steel Stadium Floodlight Standards rising to Y = 22.0 m + Judge's Canopy Box!)
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const mbSteel = grp.addPrimitive(matSteel, "nuevoprogreso_floodlight_towers");
    const mbGlow = grp.addPrimitive(matGlow, "nuevoprogreso_floodlight_banks");
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4 + Math.PI / 4;
      const fx = 26.8 * Math.cos(a), fz = 26.8 * Math.sin(a);
      mbSteel.addCylinder(fx, 19.0, fz, 0.28, 0.22, 2.8, 14, colDark, { groundY: 19.0 });
      mbSteel.addBox(fx, 21.8, fz, 3.6, 1.25, 0.45, colDark, { yaw: -a + Math.PI * 0.5, groundY: 21.0 });
      mbGlow.addBox(fx * 0.98, 21.8, fz * 0.98, 3.2, 0.95, 0.14, colAmber, { yaw: -a + Math.PI * 0.5, groundY: 21.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // 7. Plaza_Bollards_Trees_Lamps (Calzada Independencia surrounding trees + continuous warm amber rim lighting & plaza bollards!)
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const mbBot = grp.addPrimitive(matBot, "nuevoprogreso_plaza_trees");
    const mbGlow = grp.addPrimitive(matGlow, "nuevoprogreso_amber_rim_glow");

    for (const [tx, tz, sd] of [
      [-29, 29, 1101], [29, 29, 1102], [-29, -29, 1103], [29, -29, 1104],
      [-31, 14, 1105], [31, 14, 1106], [-31, -14, 1107], [31, -14, 1108],
      [-14, 31, 1109], [14, 31, 1110], [-14, -31, 1111], [14, -31, 1112],
    ]) {
      mbBot.addTreeCluster(tx, 0.16, tz, 2, 1.4, 9.0, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 11, canopyLonSegs: 14 });
    }
    mbGlow.addRing(0, 18.6, 0, 28.6, 28.95, 0.36, 56, colAmber, { groundY: 18.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "L110_Root", children: childNodes, isRoot: true, extras: { shardId: "L110", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L110", title: "Plaza de Toros Nuevo Progreso Exterior", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "L110_plaza_de_toros_nuevo_progreso_exterior.glb", builderScript: "build_L110.mjs",
    lat: 20.7034, lon: -103.3292, catedralOffsetM: [1902.6, 0.0, -2953.9], yawDeg: 0.0,
    dimensionsM: { widthX: 68.0, heightY: 22.0, depthZ: 68.0 }, uiAccentHex: "#FFB74D",
    parts: ["L110_Root", "Plaza_Plinth_And_Steps", "Primary_Architectural_Volume", "Sculpted_Facade_Or_Colonade", "Recessed_Glazing_And_Frames", "Cornice_And_Parapet_Trim", "Roof_Cupola_Or_Azotea_Detail", "Plaza_Bollards_Trees_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L110_plaza_de_toros_nuevo_progreso_exterior.glb:", JSON.stringify(stats));
}

buildPlazaTorosNuevoProgreso();
