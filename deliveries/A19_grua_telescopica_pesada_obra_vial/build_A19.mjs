#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: A19 — Grúa Telescópica Pesada Obra Vial
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "A19_grua_telescopica_pesada_obra_vial.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildHeavyMobileCrane() {
  const scene = new GltfSceneBuilder("A19_Grua_Telescopica_Pesada_Obra_Vial");

  const matCrane = scene.addMaterial("Carroceria_Grua_Naranja_A19", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.28, roughnessFactor: 0.30 });
  const matDark = scene.addMaterial("Chasis_Llantas_Contrapeso_A19", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.18, roughnessFactor: 0.78 });
  const matSteel = scene.addMaterial("Hidraulicos_Cables_Rines_A19", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.22 });
  const matGlass = scene.addMaterial("Cabinas_Grua_Cristal_A19", { baseColorFactor: [0.16, 0.15, 0.14, 0.56], metallicFactor: 0.26, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Balizas_Obra_Ambar_A19", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.62, 0.12] });
  const matTail = scene.addMaterial("Calaveras_Grua_A19", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.14, 0.06] });

  const colWhite = hexToLinear("#E8E5DF");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colDark = hexToLinear("#2A2826");
  const colGold = hexToLinear("#D8914E");
  const colRed = hexToLinear("#B83B28");
  const colChrome = hexToLinear("#DCD8D0");
  const colYellow = hexToLinear("#F0B424");

  const childNodes = [];
  // Dimensions: widthX 2.95, heightY 4.1, depthZ 14.2 (-7.1..+7.1) — Liebherr/Grove 4-axle all-terrain heavy road-works telescopic crane!

  // 1. Bogies_Wheels_Or_Skids (4-Axle / 8 Massive All-Terrain Crane Tires resting cleanly on Y=0.000 + heavy hydraulic stabilizer outrigger pads!)
  {
    const grp = scene.createMeshGroup("Bogies_Wheels_Or_Skids");
    const mbTire = grp.addPrimitive(matDark, "crane_8_allterrain_tires");
    const mbRim = grp.addPrimitive(matSteel, "crane_planetary_hubs_and_outriggers");

    const wheelR = 0.64, tireR = 0.185, cR = wheelR - tireR, segs = 56;
    const axleZs = [4.15, 2.35, -2.05, -3.85];
    for (const az of axleZs) {
      mbRim.addTube([[-1.12, wheelR, az], [1.12, wheelR, az]], 0.11, 16, colDark, { groundY: 0.4 });
      for (const side of [-1, 1]) {
        const wx = side * 1.18;
        const pts = [];
        for (let i = 0; i <= segs; i++) {
          const a = (TAU * i) / segs;
          pts.push([wx, wheelR + cR * Math.sin(a), az + cR * Math.cos(a)]);
        }
        mbTire.addTube(pts, tireR, 28, colDark, { groundY: 0.0, aoStrength: 0.36 });
        for (let t = 0; t < 28; t++) {
          const a = (TAU * t) / 28;
          const ly = wheelR + (wheelR - 0.016) * Math.sin(a);
          if (ly < 0.035) continue;
          mbTire.addBox(wx, ly, az + (wheelR - 0.016) * Math.cos(a), 0.34, 0.028, 0.056, shadeColor(colDark, 0.82), { groundY: 0.0 });
        }
        mbRim.addTube([[wx - 0.14, wheelR, az], [wx + 0.14, wheelR, az]], 0.36, 36, colChrome, { groundY: 0.0 });
        mbRim.addCylinder(wx + side * 0.15, wheelR, az, 0.12, 0.12, 0.08, 16, colOrange, { groundY: 0.0 });
        for (let lug = 0; lug < 10; lug++) {
          const a = (TAU * lug) / 10;
          mbRim.addSphere(wx + side * 0.16, wheelR + 0.21 * Math.sin(a), az + 0.21 * Math.cos(a), 0.022, 0.022, 0.022, 6, 8, colDark, { groundY: 0.0 });
        }
      }
    }
    // 4 Heavy Stowed Hydraulic Outrigger Stabilizer Beams & Circular Foot Pads (Z = +5.3 & -5.2 m)
    for (const oz of [5.25, -5.25]) {
      mbRim.addBox(0, 0.96, oz, 2.86, 0.38, 0.44, colYellow, { groundY: 0.75 });
      for (const sx of [-1.36, 1.36]) {
        mbRim.addCylinder(sx, 0.36, oz, 0.12, 0.12, 0.65, 14, colChrome, { groundY: 0.35 });
        mbTire.addCylinder(sx, 0.32, oz, 0.26, 0.26, 0.08, 16, colDark, { groundY: 0.3 });
      }
    }
    childNodes.push(scene.addNode({ name: "Bogies_Wheels_Or_Skids", mesh: grp.index }));
  }

  // 2. Lead_Module_Chassis (Low-slung Forward Carrier Driver Cab + Heavy 4-Axle All-Terrain Carrier Deck!)
  {
    const grp = scene.createMeshGroup("Lead_Module_Chassis");
    const mbCrane = grp.addPrimitive(matCrane, "crane_carrier_cab_and_deck");
    const mbDark = grp.addPrimitive(matDark, "crane_deck_fenders_grille");

    // Heavy carrier chassis bed (Z = -6.0..+5.5 m, Y = 0.88..1.52 m)
    mbDark.addBox(0, 1.22, -0.25, 2.74, 0.54, 11.4, colDark, { groundY: 0.9 });
    mbCrane.addBox(0, 1.54, -0.25, 2.82, 0.14, 11.5, colYellow, { groundY: 1.45 });
    // Low-profile forward carrier driver cab overhanging front axle (Z = +5.2..+6.85 m, Y = 0.92..2.42 m)
    mbCrane.addBox(0, 1.42, 6.02, 2.66, 0.98, 1.65, colYellow, { groundY: 0.92 });
    mbCrane.addBox(0, 2.38, 5.92, 2.54, 0.20, 1.48, colWhite, { groundY: 2.25 });
    mbCrane.addBox(0, 1.42, 6.86, 2.68, 0.22, 0.08, colOrange, { groundY: 1.3 });
    for (const sx of [-1.26, 1.26]) {
      mbCrane.addTube([[sx, 1.88, 6.76], [sx * 0.98, 2.36, 6.56]], 0.05, 12, colYellow, { groundY: 1.8 });
      mbCrane.addCylinder(sx, 1.88, 5.26, 0.06, 0.06, 0.50, 12, colYellow, { groundY: 1.8 });
    }
    childNodes.push(scene.addNode({ name: "Lead_Module_Chassis", mesh: grp.index }));
  }

  // 3. Articulated_Bellows_Or_Fuselage (360-Degree Slewing Turntable Ring, Upper Crane Operator Cab & Massive 11.8m Multi-Stage Telescopic Boom!)
  {
    const grp = scene.createMeshGroup("Articulated_Bellows_Or_Fuselage");
    const mbCrane = grp.addPrimitive(matCrane, "crane_turntable_and_telescopic_boom");
    const mbSteel = grp.addPrimitive(matSteel, "crane_luffing_cylinder_and_hook");
    const mbDark = grp.addPrimitive(matDark, "crane_boom_wearpads_sheaves");

    // Heavy geared slewing ring + superstructure house (Z = -5.6..+0.8 m, Y = 1.60..2.75 m)
    mbSteel.addCylinder(0, 1.56, -1.5, 1.15, 1.15, 0.34, 32, colDark, { groundY: 1.56 });
    mbCrane.addBox(0, 2.25, -2.4, 2.52, 1.05, 6.2, colYellow, { groundY: 1.72 });
    // Upper crane operator tilt-cab offset on starboard side (X = +1.02, Z = +0.45, Y = 1.85..3.35 m)
    mbCrane.addBox(1.02, 2.22, 0.45, 0.88, 0.72, 1.72, colYellow, { groundY: 1.85 });
    mbCrane.addBox(1.02, 3.24, 0.45, 0.86, 0.16, 1.66, colWhite, { groundY: 3.15 });
    // ICONIC 5-SECTION TELESCOPIC HYDRAULIC CRANE BOOM (Z = -5.2 -> +6.95 m, angled slightly in road-travel posture up to Y = 3.98 m)!
    mbCrane.addBox(-0.18, 3.28, -0.65, 1.12, 1.18, 9.2, colYellow, { groundY: 2.6 });    // Main outer boom stage
    mbCrane.addBox(-0.18, 3.28, 4.45, 0.94, 0.98, 2.6, colOrange, { groundY: 2.7 });     // Telescoping stage 2
    mbCrane.addBox(-0.18, 3.28, 6.05, 0.78, 0.82, 1.4, colWhite, { groundY: 2.8 });      // Boom head pulley nose!
    // Massive Twin Hydraulic Boom Luffing Ram Pistons under boom!
    mbSteel.addTube([[-0.18, 2.05, 0.25], [-0.18, 2.78, 2.85]], 0.18, 22, colDark, { groundY: 2.0 });
    mbSteel.addTube([[-0.18, 2.45, 1.65], [-0.18, 3.12, 4.15]], 0.11, 22, colChrome, { groundY: 2.4 });
    // Heavy multi-sheave crane hook block & steel hoist wire stowed at front boom nose (Z = +6.75 m)!
    for (const dx of [-0.26, 0.26]) mbDark.addCylinder(-0.18 + dx, 3.25, 6.68, 0.28, 0.28, 0.08, 24, colDark, { groundY: 2.9 });
    mbCrane.addBox(-0.18, 2.25, 6.72, 0.44, 0.62, 0.34, colOrange, { groundY: 1.9 }); // Striped heavy hook block
    mbSteel.addTube([[-0.18, 2.95, 6.72], [-0.18, 2.55, 6.72]], 0.024, 10, colChrome, { groundY: 2.5 });
    mbSteel.addTube([[-0.18, 1.92, 6.72], [-0.18, 1.68, 6.78], [-0.18, 1.56, 6.62]], 0.048, 14, colDark, { groundY: 1.5 }); // Forged hook!
    childNodes.push(scene.addNode({ name: "Articulated_Bellows_Or_Fuselage", mesh: grp.index }));
  }

  // 4. Trailing_Module_Or_Tail (Stacked Cast-Iron Counterweight Slab Blocks at Rear Z = -6.8 m + Cable Winch Drum!)
  {
    const grp = scene.createMeshGroup("Trailing_Module_Or_Tail");
    const mbDark = grp.addPrimitive(matDark, "crane_counterweights_and_winch");
    const mbCrane = grp.addPrimitive(matCrane, "counterweight_stripes");
    for (let s = 0; s < 5; s++) {
      mbDark.addBox(0, 1.88 + s * 0.30, -6.18, 2.72, 0.24, 1.25, s % 2 === 0 ? colDark : colYellow, { groundY: 1.75 });
    }
    mbCrane.addBox(0, 2.52, -6.84, 2.68, 0.36, 0.08, colOrange, { groundY: 2.3 });
    mbDark.addTube([[-0.75, 3.05, -4.45], [0.75, 3.05, -4.45]], 0.34, 28, colDark, { groundY: 2.7 }); // Hoist cable drum!
    childNodes.push(scene.addNode({ name: "Trailing_Module_Or_Tail", mesh: grp.index }));
  }

  // 5. Cabin_Glazing_And_Doors (Lower carrier cab & upper crane operator cab glazing!)
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_And_Doors");
    const mbGlass = grp.addPrimitive(matGlass, "crane_dual_cab_glazing");
    mbGlass.addFlatQuad([-1.18, 1.90, 6.76], [1.18, 1.90, 6.76], [1.14, 2.34, 6.58], [-1.14, 2.34, 6.58], [0.16, 0.15, 0.14, 0.50], { groundY: 1.8 });
    for (const sx of [-1.28, 1.28]) mbGlass.addBox(sx, 2.12, 6.02, 0.04, 0.42, 1.32, [0.16, 0.15, 0.14, 0.46], { groundY: 1.8 });
    mbGlass.addBox(1.02, 2.86, 1.30, 0.78, 0.56, 0.04, [0.16, 0.15, 0.14, 0.50], { groundY: 2.5 });
    mbGlass.addBox(1.45, 2.86, 0.45, 0.04, 0.56, 1.48, [0.16, 0.15, 0.14, 0.48], { groundY: 2.5 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_And_Doors", mesh: grp.index }));
  }

  // 6. Roof_Pantograph_Rotors_Or_HVAC (Folded Lattice Jib Extension stowed on boom flank + exhaust stack & safety walkways!)
  {
    const grp = scene.createMeshGroup("Roof_Pantograph_Rotors_Or_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "stowed_lattice_jib_and_rails");
    for (const dy of [3.02, 3.54]) mbSteel.addTube([[-0.88, dy, -4.6], [-0.88, dy, 3.2]], 0.032, 10, colOrange, { groundY: 3.0 });
    for (let z = -4.2; z <= 3.0; z += 0.90) mbSteel.addTube([[-0.88, 3.02, z], [-0.88, 3.54, z + 0.45]], 0.020, 8, colOrange, { groundY: 3.0 });
    mbSteel.addCylinder(-1.05, 2.75, -3.6, 0.12, 0.12, 1.25, 16, colChrome, { groundY: 2.7 }); // Vertical diesel exhaust
    childNodes.push(scene.addNode({ name: "Roof_Pantograph_Rotors_Or_HVAC", mesh: grp.index }));
  }

  // 7. LED_Destination_And_Lamps (High-vis rotating amber construction beacons on cab, counterweight & boom tip + road lamps!)
  {
    const grp = scene.createMeshGroup("LED_Destination_And_Lamps");
    const mbAmber = grp.addPrimitive(matAmber, "crane_amber_beacons_headlamps");
    const mbTail = grp.addPrimitive(matTail, "crane_rear_taillamps");

    for (const [bx, by, bz] of [[-1.02, 2.56, 6.25], [1.02, 2.56, 6.25], [-1.05, 3.35, -6.18], [1.05, 3.35, -6.18], [-0.18, 3.92, 6.55]]) {
      mbAmber.addCylinder(bx, by, bz, 0.10, 0.08, 0.22, 16, colOrange, { groundY: by - 0.1, aoStrength: 0.04 });
    }
    for (const sx of [-1.04, 1.04]) {
      mbAmber.addBox(sx, 1.18, 6.88, 0.34, 0.16, 0.06, colWhite, { groundY: 1.0, aoStrength: 0.04 });
      mbTail.addBox(sx, 1.22, -6.10, 0.36, 0.16, 0.06, colRed, { groundY: 1.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "LED_Destination_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "A19_Root", children: childNodes, isRoot: true, extras: { shardId: "A19", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "A19", title: "Grua Telescopica Pesada Obra Vial", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "A19_grua_telescopica_pesada_obra_vial.glb", builderScript: "build_A19.mjs",
    lat: 20.6767, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 2.2], yawDeg: 0.0,
    dimensionsM: { widthX: 2.95, heightY: 4.1, depthZ: 14.2 }, uiAccentHex: "#2D6A4F",
    parts: ["A19_Root", "Lead_Module_Chassis", "Articulated_Bellows_Or_Fuselage", "Trailing_Module_Or_Tail", "Bogies_Wheels_Or_Skids", "Cabin_Glazing_And_Doors", "Roof_Pantograph_Rotors_Or_HVAC", "LED_Destination_And_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built A19_grua_telescopica_pesada_obra_vial.glb:", JSON.stringify(stats));
}

buildHeavyMobileCrane();
