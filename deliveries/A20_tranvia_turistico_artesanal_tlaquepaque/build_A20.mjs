#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: A20 — Tranvía Turístico Artesanal Tlaquepaque
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "A20_tranvia_turistico_artesanal_tlaquepaque.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildTlaquepaqueTouristTrolley() {
  const scene = new GltfSceneBuilder("A20_Tranvia_Turistico_Artesanal_Tlaquepaque");

  const matWood = scene.addMaterial("Madera_Barnizada_Tranvia_A20", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.34 });
  const matPaint = scene.addMaterial("Carroceria_Tlaquepaque_A20", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.26 });
  const matBrass = scene.addMaterial("Laton_Campana_Pasamanos_A20", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.90, roughnessFactor: 0.20 });
  const matDark = scene.addMaterial("Chasis_Llantas_A20", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.80 });
  const matGlass = scene.addMaterial("Clerestorio_Parabrisas_A20", { baseColorFactor: [0.22, 0.20, 0.18, 0.50], metallicFactor: 0.22, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matGlow = scene.addMaterial("Faroles_Y_Letrero_Ambar_A20", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.60, 0.12] });

  const colOchre = hexToLinear("#E6C79C");
  const colOak = hexToLinear("#C8643C");
  const colCrimson = hexToLinear("#9E3B2B");
  const colDark = hexToLinear("#4B3E35");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colBrass = hexToLinear("#E6B84A");
  const colTire = hexToLinear("#242220");

  const childNodes = [];
  // Dimensions: widthX 2.35, heightY 3.15, depthZ 9.8 (-4.9..+4.9) — Heritage San Francisco / Tlaquepaque wooden open-sided tourist streetcar trolley!

  // 1. Bogies_Wheels_Or_Skids (Heavy dual-rear tourist trolley chassis tires + vintage spoked brass-cap rims grounded at Y=0.000!)
  {
    const grp = scene.createMeshGroup("Bogies_Wheels_Or_Skids");
    const mbTire = grp.addPrimitive(matDark, "trolley_chassis_tires");
    const mbBrass = grp.addPrimitive(matBrass, "trolley_vintage_spoked_rims");

    const wheelR = 0.46, tireR = 0.125, cR = wheelR - tireR, segs = 68;
    const axles = [{ z: 2.85, dual: false }, { z: -2.45, dual: true }];
    for (const ax of axles) {
      for (const side of [-1, 1]) {
        const wx = side * 0.96;
        const offsets = ax.dual ? [wx - side * 0.135, wx + side * 0.135] : [wx];
        for (const ox of offsets) {
          const pts = [];
          for (let i = 0; i <= segs; i++) {
            const a = (TAU * i) / segs;
            pts.push([ox, wheelR + cR * Math.sin(a), ax.z + cR * Math.cos(a)]);
          }
          mbTire.addTube(pts, tireR, 34, colTire, { groundY: 0.0, aoStrength: 0.36 });
          for (let t = 0; t < 36; t++) {
            const a = (TAU * t) / 36;
            const ly = wheelR + (wheelR - 0.013) * Math.sin(a);
            if (ly < 0.028) continue;
            mbTire.addBox(ox, ly, ax.z + (wheelR - 0.013) * Math.cos(a), 0.20, 0.020, 0.042, shadeColor(colTire, 0.84), { groundY: 0.0 });
          }
        }
        mbBrass.addTube([[wx - 0.12, wheelR, ax.z], [wx + 0.12, wheelR, ax.z]], 0.29, 36, colCrimson, { groundY: 0.0 });
        mbBrass.addSphere(wx + side * (ax.dual ? 0.21 : 0.11), wheelR, ax.z, 0.05, 0.10, 0.10, 12, 16, colBrass, { groundY: 0.0 });
        for (let sp = 0; sp < 10; sp++) {
          const a = (TAU * sp) / 10;
          mbBrass.addTube([[wx + side * (ax.dual ? 0.19 : 0.09), wheelR + 0.08 * Math.sin(a), ax.z + 0.08 * Math.cos(a)], [wx + side * (ax.dual ? 0.20 : 0.10), wheelR + 0.27 * Math.sin(a), ax.z + 0.27 * Math.cos(a)]], 0.018, 10, colBrass, { groundY: 0.0 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Bogies_Wheels_Or_Skids", mesh: grp.index }));
  }

  // 2. Lead_Module_Chassis (Vintage rounded crimson & brass front apron, antique cowcatcher grille & polished brass cowbell!)
  {
    const grp = scene.createMeshGroup("Lead_Module_Chassis");
    const mbPaint = grp.addPrimitive(matPaint, "trolley_front_apron");
    const mbBrass = grp.addPrimitive(matBrass, "trolley_brass_bumper_and_bell");

    mbPaint.addBox(0, 1.04, 4.32, 2.26, 0.92, 0.95, colCrimson, { groundY: 0.55 });
    mbPaint.addBox(0, 1.04, 4.82, 2.18, 0.30, 0.12, colJade, { groundY: 0.8 });
    mbBrass.addBox(0, 0.56, 4.84, 2.30, 0.18, 0.18, colBrass, { groundY: 0.45 });
    // Sculpted vintage brass trolley bell mounted on front cowl!
    mbBrass.addLathe(0, 2.62, 4.78, [[0.14, 0.0], [0.11, 0.10], [0.06, 0.20], [0.0, 0.24]], 20, colBrass, { groundY: 2.5 });
    for (let g = -6; g <= 6; g++) mbBrass.addCylinder(g * 0.14, 0.62, 4.82, 0.016, 0.016, 0.56, 8, colBrass, { groundY: 0.6 });
    childNodes.push(scene.addNode({ name: "Lead_Module_Chassis", mesh: grp.index }));
  }

  // 3. Articulated_Bellows_Or_Fuselage (Varnished Oak-and-Crimson Trolley Passenger Salon with 9 Rows of Slatted Oak Benches & Brass Grab Poles!)
  {
    const grp = scene.createMeshGroup("Articulated_Bellows_Or_Fuselage");
    const mbWood = grp.addPrimitive(matWood, "trolley_varnished_oak_body_and_benches");
    const mbPaint = grp.addPrimitive(matPaint, "trolley_crimson_jade_wainscot");
    const mbBrass = grp.addPrimitive(matBrass, "trolley_brass_grab_poles");

    // Heavy wooden floor deck + lower crimson & emerald-jade heritage paneling (Y = 0.56..1.38 m)
    mbPaint.addBox(0, 0.96, 0.0, 2.26, 0.78, 8.2, colCrimson, { groundY: 0.56 });
    mbPaint.addBox(0, 0.76, 0.0, 2.30, 0.24, 8.24, colJade, { groundY: 0.6 });
    mbWood.addBox(0, 1.38, 0.0, 2.32, 0.10, 8.3, colOak, { groundY: 1.3 });
    // 14 Carved vertical varnished oak window posts + brass side safety rails + slatted oak tourist passenger benches!
    for (const sx of [-1.12, 1.12]) {
      for (let z = -3.8; z <= 3.8; z += 1.26) {
        mbWood.addBox(sx, 2.02, z, 0.10, 1.24, 0.12, colOak, { groundY: 1.4 });
        mbBrass.addCylinder(sx * 0.94, 1.42, z, 0.022, 0.022, 1.22, 10, colBrass, { groundY: 1.4 });
      }
      mbBrass.addTube([[sx * 1.03, 1.56, -3.9], [sx * 1.03, 1.56, 3.9]], 0.024, 10, colBrass, { groundY: 1.5 });
      mbWood.addBox(sx * 1.08, 0.42, 0.0, 0.20, 0.06, 6.2, colOak, { groundY: 0.38 }); // Side wooden running boards!
    }
    // 8 Rows of classic slatted varnished-oak streetcar seats facing forward!
    for (let r = 0; r < 8; r++) {
      const rz = -3.2 + r * 0.90;
      for (const sx of [-0.66, 0.66]) {
        mbWood.addBox(sx, 1.06, rz, 0.76, 0.10, 0.42, colOchre, { groundY: 0.95 });
        mbWood.addBox(sx, 1.42, rz - 0.18, 0.76, 0.56, 0.08, colOak, { groundY: 1.1 });
      }
    }
    childNodes.push(scene.addNode({ name: "Articulated_Bellows_Or_Fuselage", mesh: grp.index }));
  }

  // 4. Trailing_Module_Or_Tail (Iconic Open-Air Rear Observation Balcony Platform with Curved Brass Balustrade!)
  {
    const grp = scene.createMeshGroup("Trailing_Module_Or_Tail");
    const mbWood = grp.addPrimitive(matWood, "trolley_rear_balcony_deck");
    const mbBrass = grp.addPrimitive(matBrass, "trolley_rear_brass_railing");

    mbWood.addBox(0, 0.78, -4.45, 2.22, 0.32, 0.85, colOak, { groundY: 0.6 });
    mbBrass.addTube([[-1.08, 1.62, -4.1], [-1.08, 1.62, -4.85], [1.08, 1.62, -4.85], [1.08, 1.62, -4.1]], 0.032, 12, colBrass, { groundY: 1.5 });
    for (let p = -5; p <= 5; p++) mbBrass.addCylinder(p * 0.21, 0.94, -4.85, 0.018, 0.018, 0.68, 8, colBrass, { groundY: 0.9 });
    for (const sx of [-1.06, 1.06]) mbBrass.addCylinder(sx, 0.94, -4.82, 0.042, 0.036, 1.72, 12, colBrass, { groundY: 0.9 });
    childNodes.push(scene.addNode({ name: "Trailing_Module_Or_Tail", mesh: grp.index }));
  }

  // 5. Cabin_Glazing_And_Doors (Arched vintage mahogany-framed front windshield & clerestory skylight transom windows!)
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_And_Doors");
    const mbGlass = grp.addPrimitive(matGlass, "trolley_windshield_and_clerestory");
    mbGlass.addBox(0, 2.02, 4.76, 2.06, 1.08, 0.05, [0.22, 0.20, 0.18, 0.46], { groundY: 1.4 });
    for (const sx of [-0.74, 0.74]) mbGlass.addBox(sx, 2.86, 0.0, 0.04, 0.26, 7.6, [0.22, 0.20, 0.18, 0.50], { groundY: 2.7 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_And_Doors", mesh: grp.index }));
  }

  // 6. Roof_Pantograph_Rotors_Or_HVAC (ICONIC Two-Tier Raised Monitor/Clerestory Heritage Streetcar Roof & Ornamental Brass Trolley Pole!)
  {
    const grp = scene.createMeshGroup("Roof_Pantograph_Rotors_Or_HVAC");
    const mbPaint = grp.addPrimitive(matPaint, "trolley_monitor_clerestory_roof");
    const mbBrass = grp.addPrimitive(matBrass, "trolley_ornamental_roof_pole");

    mbPaint.addBox(0, 2.68, 0.0, 2.34, 0.16, 9.65, colJade, { groundY: 2.6 });
    mbPaint.addBox(0, 3.04, 0.0, 1.56, 0.16, 8.2, colJade, { groundY: 2.95 }); // Raised classic clerestory monitor roof!
    for (let z = -3.8; z <= 3.8; z += 1.26) {
      for (const sx of [-0.74, 0.74]) mbPaint.addBox(sx, 2.86, z, 0.08, 0.26, 0.10, colOak, { groundY: 2.7 });
    }
    mbBrass.addTube([[0, 3.12, 0.6], [0, 3.12, -3.6]], 0.026, 12, colBrass, { groundY: 3.1 }); // Heritage decorative roof trolley pole!
    childNodes.push(scene.addNode({ name: "Roof_Pantograph_Rotors_Or_HVAC", mesh: grp.index }));
  }

  // 7. LED_Destination_And_Lamps (Warm glowing "TLAQUEPAQUE · EL PARIAN" roof destination box, antique brass round headlamps & warm interior Edison globes!)
  {
    const grp = scene.createMeshGroup("LED_Destination_And_Lamps");
    const mbGlow = grp.addPrimitive(matGlow, "trolley_warm_lamps_and_marquee");

    mbGlow.addBox(0, 2.90, 4.18, 1.32, 0.22, 0.08, colAmber, { groundY: 2.7, aoStrength: 0.04 });
    mbGlow.addSphere(0, 1.18, 4.86, 0.16, 0.16, 0.08, 14, 18, colOchre, { groundY: 1.0, aoStrength: 0.04 }); // Central classic streetcar cyclops headlamp!
    for (const sx of [-0.88, 0.88]) {
      mbGlow.addSphere(sx, 0.86, 4.85, 0.11, 0.11, 0.06, 12, 14, colAmber, { groundY: 0.7, aoStrength: 0.04 });
      mbGlow.addSphere(sx, 0.92, -4.86, 0.10, 0.10, 0.06, 12, 14, colCrimson, { groundY: 0.8, aoStrength: 0.04 });
    }
    for (let z = -3.0; z <= 3.0; z += 1.5) mbGlow.addSphere(0, 2.54, z, 0.10, 0.12, 0.10, 10, 14, colAmber, { groundY: 2.4, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "LED_Destination_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "A20_Root", children: childNodes, isRoot: true, extras: { shardId: "A20", route: "Tlaquepaque Turístico", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "A20", title: "Tranvia Turistico Artesanal Tlaquepaque", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "A20_tranvia_turistico_artesanal_tlaquepaque.glb", builderScript: "build_A20.mjs",
    lat: 20.6767, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 2.2], yawDeg: 0.0,
    dimensionsM: { widthX: 2.35, heightY: 3.15, depthZ: 9.8 }, uiAccentHex: "#2D6A4F",
    parts: ["A20_Root", "Lead_Module_Chassis", "Articulated_Bellows_Or_Fuselage", "Trailing_Module_Or_Tail", "Bogies_Wheels_Or_Skids", "Cabin_Glazing_And_Doors", "Roof_Pantograph_Rotors_Or_HVAC", "LED_Destination_And_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built A20_tranvia_turistico_artesanal_tlaquepaque.glb:", JSON.stringify(stats));
}

buildTlaquepaqueTouristTrolley();
