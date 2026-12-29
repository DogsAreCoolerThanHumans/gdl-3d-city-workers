#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L20 — Estadio Akron Volcán Esférico
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Jean-Marie Massaud & Daniel Pouzet, 2010 — Zapopan, Jalisco):
 *   - Green_Volcano_Berm_Shell: Iconic 192 x 192 m sweeping grass-clad volcanic crater
 *     cone rising gracefully from Y = 0.000 m to the upper rim concourse (Y = 25.5 m),
 *     sculpted with stepped landscaped ribs & wide concourse portal cutouts
 *   - White_Cloud_Tensile_Roof: Signature hovering undulating white PTFE tensile membrane
 *     "cloud" roof ring floating on 48 slanted white steel tripod V-struts above the crater
 *     rim (peaking at ~46.5 m) with radial structural steel truss arches, inner oculus ring,
 *     and glowing warm stadium floodlight truss bands
 *   - Interior_Oval_Seating_Bowl: Continuous stepped two-tier oval seating bowl in signature
 *     crimson Chivas red & warm stone club suites, mid-level skybox gallery, & player tunnel
 *   - Pitch_And_Track_Base: Full 105 x 68 m FIFA striped emerald pitch with crisp white
 *     markings, tubular FIFA goals, corner flags, advertising boards & team dugouts
 *   - Approach_Concourse_Stairs: 8 Monumental radial concrete pedestrian ramp walkways &
 *     terraced entry staircases climbing up the green volcanic berm with handrails & bollards
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L20_estadio_akron_volcan_hd.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildEstadioAkron() {
  const scene = new GltfSceneBuilder("L20_Estadio_Akron_Volcan_HD");

  // PBR Materials
  const matVolcanoGrass = scene.addMaterial("Volcan_Cesped_Akron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.88,
  });
  const matTensileWhite = scene.addMaterial("Membrana_Nube_Blanca_Akron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.42,
    doubleSided: true,
  });
  const matConcrete = scene.addMaterial("Concreto_Rampas_Akron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.80,
  });
  const matSeating = scene.addMaterial("Gradas_Rojas_Akron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.72,
  });
  const matDarkSteel = scene.addMaterial("Acero_Estructura_Akron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.36,
  });
  const matGlow = scene.addMaterial("Iluminacion_Estadio_Akron", {
    baseColorFactor: [1, 0.94, 0.78, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.74, 0.34],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colBermDeep = hexToLinear("#3D6E3E");
  const colBermBright = hexToLinear("#4A7E4B");
  const colCloudWhite = hexToLinear("#D8D2C6");
  const colDark = hexToLinear("#2B2825");
  const colSeatCrimson = hexToLinear("#B5482E");
  const colGold = hexToLinear("#E8B73F");
  const colPureWhite = hexToLinear("#F2EFEA");

  const childNodes = [];
  const SEGS = 72;

  const ellPt = (rx, rz, a) => [rx * Math.cos(a), rz * Math.sin(a)];

  const addEllipticalBand = (mb, rxIn, rzIn, yIn, rxOut, rzOut, yOut, segs, rgba, opts = {}) => {
    for (let i = 0; i < segs; i++) {
      const a0 = (TAU * i) / segs;
      const a1 = (TAU * (i + 1)) / segs;
      const [xi0, zi0] = ellPt(rxIn, rzIn, a0);
      const [xi1, zi1] = ellPt(rxIn, rzIn, a1);
      const [xo0, zo0] = ellPt(rxOut, rzOut, a0);
      const [xo1, zo1] = ellPt(rxOut, rzOut, a1);
      mb.addFlatQuad([xi0, yIn, zi0], [xi1, yIn, zi1], [xo1, yOut, zo1], [xo0, yOut, zo0], rgba, opts);
    }
  };

  const addEllipticalWall = (mb, rx0, rz0, y0, rx1, rz1, y1, segs, rgba, inward = false, opts = {}) => {
    for (let i = 0; i < segs; i++) {
      const a0 = (TAU * i) / segs;
      const a1 = (TAU * (i + 1)) / segs;
      const [x00, z00] = ellPt(rx0, rz0, a0);
      const [x01, z01] = ellPt(rx0, rz0, a1);
      const [x10, z10] = ellPt(rx1, rz1, a0);
      const [x11, z11] = ellPt(rx1, rz1, a1);
      if (!inward) {
        mb.addFlatQuad([x01, y0, z01], [x00, y0, z00], [x10, y1, z10], [x11, y1, z11], rgba, opts);
      } else {
        mb.addFlatQuad([x00, y0, z00], [x01, y0, z01], [x11, y1, z11], [x10, y1, z10], rgba, opts);
      }
    }
  };

  // -------------------------------------------------------------------------
  // 1. Green_Volcano_Berm_Shell (Iconic 194 x 194 m sloped green volcano cone!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Green_Volcano_Berm_Shell");
    const mbBerm = grp.addPrimitive(matVolcanoGrass, "volcano_grass_slopes");
    const mbConc = grp.addPrimitive(matConcrete, "volcano_base_curb_concourse");

    // Circular ground concrete perimeter esplanade ring resting strictly at Y = 0.000 m (r = 96.5 m)
    mbConc.addLathe(
      0, 0.0, 0,
      [[96.5, 0.00], [96.5, 0.36], [95.0, 0.40], [88.0, 0.40], [88.0, 0.00]],
      SEGS,
      colCloudWhite,
      { groundY: 0.0, aoStrength: 0.28 }
    );

    // Sweeping organic 7-band sloped green volcanic hillside shell rising from r = 93 m (Y=0.4) to r = 74 m (Y=25.5 m)
    const bermRings = [
      { rx: 93.5, rz: 96.0, y: 0.40 },
      { rx: 90.0, rz: 92.8, y: 4.50 },
      { rx: 86.2, rz: 89.2, y: 9.20 },
      { rx: 82.4, rz: 85.8, y: 14.00 },
      { rx: 78.6, rz: 82.4, y: 18.60 },
      { rx: 75.2, rz: 79.4, y: 22.80 },
      { rx: 73.2, rz: 77.6, y: 25.50 },
    ];
    for (let b = 0; b < bermRings.length - 1; b++) {
      const r0 = bermRings[b];
      const r1 = bermRings[b + 1];
      const col = b % 2 === 0 ? colBermDeep : colBermBright;
      addEllipticalWall(mbBerm, r0.rx, r0.rz, r0.y, r1.rx, r1.rz, r1.y, SEGS, col, false, {
        groundY: 0.0,
        aoStrength: 0.30,
      });
    }

    // Elevated panoramic upper crater concourse promenade crowning the green berm (Y = 25.5 m)
    addEllipticalBand(mbConc, 66.5, 71.0, 25.5, 73.6, 78.0, 25.5, SEGS, colCloudWhite, { groundY: 22.0, aoStrength: 0.20 });
    // Sculpted white concrete upper concourse parapet wall
    addEllipticalWall(mbConc, 73.6, 78.0, 25.5, 73.6, 78.0, 26.8, SEGS, colPureWhite, false, { groundY: 24.0 });

    // 16 Landscaped recessed berm concrete portal entrances punctuating the volcano hillside
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16 + Math.PI / 16;
      const [px, pz] = ellPt(88.5, 91.2, a);
      mbConc.addBox(px, 3.6, pz, 5.2, 6.4, 7.6, colDark, { yaw: -a, groundY: 0.4 });
      mbConc.addBox(px, 6.8, pz, 6.0, 0.85, 8.2, colCloudWhite, { yaw: -a, groundY: 4.0 });
    }

    childNodes.push(scene.addNode({ name: "Green_Volcano_Berm_Shell", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. White_Cloud_Tensile_Roof (Hovering undulating PTFE cloud canopy + V-struts!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("White_Cloud_Tensile_Roof");
    const mbCloud = grp.addPrimitive(matTensileWhite, "ptfe_cloud_membrane");
    const mbSteel = grp.addPrimitive(matDarkSteel, "roof_v_struts_and_trusses");
    const mbGlow = grp.addPrimitive(matGlow, "corner_floodlight_truss_bands");

    // Hovering undulating "cloud" PTFE membrane roof (rIn = 46x56 m, rOut = 77x82 m, Y = 36..47 m!)
    // Sculpted with Estadio Akron's famous gentle double-wave cloud contour along North-South & East-West
    const radSteps = 5;
    const cloudY = (uRad, a) => {
      // uRad = 0 (inner oculus) .. 1 (outer cloud eave)
      const wave = 3.6 * Math.cos(2 * a) + 1.4 * Math.cos(4 * a);
      const archCrown = 6.2 * Math.sin(Math.PI * uRad);
      return 35.8 + archCrown + wave * (0.45 + 0.55 * uRad);
    };

    for (let r = 0; r < radSteps; r++) {
      const u0 = r / radSteps;
      const u1 = (r + 1) / radSteps;
      const rx0 = 46.5 + (78.5 - 46.5) * u0;
      const rz0 = 56.5 + (83.5 - 56.5) * u0;
      const rx1 = 46.5 + (78.5 - 46.5) * u1;
      const rz1 = 56.5 + (83.5 - 56.5) * u1;

      for (let i = 0; i < SEGS; i++) {
        const a0 = (TAU * i) / SEGS;
        const a1 = (TAU * (i + 1)) / SEGS;
        const [x00, z00] = ellPt(rx0, rz0, a0);
        const [x01, z01] = ellPt(rx0, rz0, a1);
        const [x10, z10] = ellPt(rx1, rz1, a0);
        const [x11, z11] = ellPt(rx1, rz1, a1);
        const y00 = cloudY(u0, a0), y01 = cloudY(u0, a1);
        const y10 = cloudY(u1, a0), y11 = cloudY(u1, a1);

        // Top glowing-white tensile membrane cloud skin
        mbCloud.addFlatQuad([x00, y00 + 0.8, z00], [x01, y01 + 0.8, z01], [x11, y11 + 0.8, z11], [x10, y10 + 0.8, z10], colPureWhite, {
          groundY: 32.0,
          aoStrength: 0.14,
        });
        // Sculpted underside soffit belly of the cloud roof
        mbCloud.addFlatQuad([x10, y10 - 0.6, z10], [x11, y11 - 0.6, z11], [x01, y01 - 0.6, z01], [x00, y00 - 0.6, z00], colCloudWhite, {
          groundY: 32.0,
          aoStrength: 0.24,
        });
      }
    }

    // 56 Iconic white angled structural V-struts lifting the hovering cloud roof above the green crater rim!
    const numStruts = 56;
    for (let k = 0; k < numStruts; k++) {
      const a = (TAU * k) / numStruts;
      const aLeft = a - 0.042;
      const aRight = a + 0.042;
      const [bx, bz] = ellPt(71.5, 76.0, a);
      const [txL, tzL] = ellPt(74.5, 79.2, aLeft);
      const [txR, tzR] = ellPt(74.5, 79.2, aRight);
      const tyL = cloudY(0.88, aLeft) - 0.4;
      const tyR = cloudY(0.88, aRight) - 0.4;
      mbSteel.addTube([[bx, 25.5, bz], [txL, tyL, tzL]], 0.34, 8, colPureWhite, { groundY: 25.0 });
      mbSteel.addTube([[bx, 25.5, bz], [txR, tyR, tzR]], 0.34, 8, colPureWhite, { groundY: 25.0 });

      // Radial roof cantilever steel rib (top + bottom truss chords) beneath tensile membrane
      const [ix, iz] = ellPt(46.8, 56.8, a);
      const [mx, mz] = ellPt(62.5, 70.0, a);
      const [ox, oz] = ellPt(77.5, 82.5, a);
      mbSteel.addTube([[ix, cloudY(0, a) - 0.7, iz], [mx, cloudY(0.5, a) - 0.7, mz], [ox, cloudY(1, a) - 0.7, oz]], 0.26, 6, colDark, {
        groundY: 30.0,
      });
    }

    // 3 Concentric tension purlin rings + continuous inner oculus compression ring
    for (const uRing of [0.0, 0.35, 0.70, 1.0]) {
      const rx = 46.5 + (78.5 - 46.5) * uRing;
      const rz = 56.5 + (83.5 - 56.5) * uRing;
      const pts = [];
      for (let i = 0; i <= SEGS; i++) {
        const a = (TAU * i) / SEGS;
        const [px, pz] = ellPt(rx, rz, a);
        pts.push([px, cloudY(uRing, a) - (uRing === 0 ? 0.0 : 0.45), pz]);
      }
      mbSteel.addTube(pts, uRing === 0 ? 0.56 : 0.28, 7, colPureWhite, { groundY: 32.0 });
    }

    // Twin suspended giant stadium video scoreboards hanging beneath North & South cloud oculus
    for (const sz of [-1, 1]) {
      mbSteel.addBox(0, 31.5, sz * 55.5, 22.0, 6.8, 1.8, colDark, { groundY: 28.0 });
      mbGlow.addBox(0, 31.5, sz * 54.4, 19.6, 5.2, 0.25, colGold, { groundY: 28.0, aoStrength: 0.04 });
      for (const sx of [-7.5, 7.5]) {
        mbSteel.addCylinder(sx, 34.8, sz * 55.5, 0.24, 0.24, 5.4, 8, colPureWhite, { groundY: 32.0 });
      }
    }

    // Glowing stadium floodlight light-bank strips mounted along inner oculus ring
    for (let k = 0; k < 32; k++) {
      const a = (TAU * k) / 32;
      const [ix, iz] = ellPt(46.2, 56.2, a);
      mbGlow.addBox(ix, cloudY(0, a) - 0.95, iz, 2.2, 0.95, 5.2, colGold, { yaw: -a, groundY: 32.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "White_Cloud_Tensile_Roof", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Interior_Oval_Seating_Bowl (Two-tier crimson Chivas oval bowl + skyboxes)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Interior_Oval_Seating_Bowl");
    const mbSeats = grp.addPrimitive(matSeating, "akron_stepped_seating_bowl");
    const mbConc = grp.addPrimitive(matConcrete, "akron_skyboxes_and_aisles");

    // Pitch-level perimeter retaining wall
    addEllipticalWall(mbConc, 41.5, 55.5, 0.30, 41.5, 55.5, 2.0, SEGS, colDark, true, { groundY: 0.30 });

    // Lower seating tier: 10 crisp stepped rows (tread + riser) in signature crimson red!
    for (let s = 0; s < 10; s++) {
      const t0 = s / 10, t1 = (s + 1) / 10;
      const rx0 = 41.5 + 15.0 * t0, rz0 = 55.5 + 11.0 * t0;
      const rx1 = 41.5 + 15.0 * t1, rz1 = 55.5 + 11.0 * t1;
      const y0 = 2.0 + 10.5 * t0, y1 = 2.0 + 10.5 * t1;
      const col = s % 4 === 0 ? colPureWhite : colSeatCrimson;
      addEllipticalWall(mbConc, rx0, rz0, y0, rx0, rz0, y1, SEGS, colDark, true, { groundY: 0.30 });
      addEllipticalBand(mbSeats, rx0, rz0, y1, rx1, rz1, y1, SEGS, col, { groundY: 0.30, aoStrength: 0.24 });
    }

    // Mid-bowl Club Chivas VIP Skybox gallery ribbon (Y = 12.5 -> 16.0 m)
    addEllipticalWall(mbConc, 56.5, 66.5, 12.5, 56.5, 66.5, 16.0, SEGS, colDark, true, { groundY: 12.0 });
    addEllipticalBand(mbConc, 55.5, 65.5, 16.0, 58.5, 68.5, 16.0, SEGS, colCloudWhite, { groundY: 12.0 });

    // Upper seating tier: 9 steeper stepped rows rising smoothly to upper crater concourse (Y = 25.5 m)
    for (let s = 0; s < 9; s++) {
      const t0 = s / 9, t1 = (s + 1) / 9;
      const rx0 = 57.5 + 9.5 * t0, rz0 = 67.5 + 4.0 * t0;
      const rx1 = 57.5 + 9.5 * t1, rz1 = 67.5 + 4.0 * t1;
      const y0 = 16.0 + 9.5 * t0, y1 = 16.0 + 9.5 * t1;
      const col = s % 3 === 1 ? colCloudWhite : colSeatCrimson;
      addEllipticalWall(mbConc, rx0, rz0, y0, rx0, rz0, y1, SEGS, colDark, true, { groundY: 16.0 });
      addEllipticalBand(mbSeats, rx0, rz0, y1, rx1, rz1, y1, SEGS, col, { groundY: 16.0, aoStrength: 0.24 });
    }

    // 16 Radial concrete aisle stairways ascending the bowl
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const [lx0, lz0] = ellPt(42.5, 56.5, a);
      const [lx1, lz1] = ellPt(56.0, 66.0, a);
      mbConc.addTube([[lx0, 2.3, lz0], [lx1, 12.8, lz1]], 0.65, 4, colCloudWhite, { groundY: 0.30 });
    }

    childNodes.push(scene.addNode({ name: "Interior_Oval_Seating_Bowl", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Pitch_And_Track_Base (105 x 68 m FIFA striped pitch, goals & dugouts)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Pitch_And_Track_Base");
    const mbPitch = grp.addPrimitive(matVolcanoGrass, "akron_fifa_pitch");
    const mbLines = grp.addPrimitive(matConcrete, "akron_white_pitch_markings");
    const mbGoals = grp.addPrimitive(matDarkSteel, "akron_goals_and_boards");

    // Stadium floor turf base bed resting strictly at Y = 0.000 -> 0.32 m
    mbPitch.addCylinder(0, 0.0, 0, 56.0, 56.0, 0.32, 32, colBermDeep, { groundY: 0.0 });

    // 14 Alternating mown FIFA pitch turf stripes (68 m X x 105 m Z)
    const pitchW = 68.0, pitchL = 105.0, stripes = 14;
    const stripeL = pitchL / stripes;
    for (let s = 0; s < stripes; s++) {
      mbPitch.addBox(0, 0.34, -pitchL * 0.5 + (s + 0.5) * stripeL, pitchW, 0.05, stripeL + 0.02, s % 2 === 0 ? colBermBright : colBermDeep, {
        groundY: 0.32,
        aoStrength: 0.10,
      });
    }

    // Crisp white FIFA pitch lines + center circle + penalty areas + goals
    const ly = 0.38, lw = 0.28;
    mbLines.addBox(-pitchW * 0.5, ly, 0, lw, 0.03, pitchL, colPureWhite, { groundY: 0.32 });
    mbLines.addBox(pitchW * 0.5, ly, 0, lw, 0.03, pitchL, colPureWhite, { groundY: 0.32 });
    mbLines.addBox(0, ly, -pitchL * 0.5, pitchW, 0.03, lw, colPureWhite, { groundY: 0.32 });
    mbLines.addBox(0, ly, pitchL * 0.5, pitchW, 0.03, lw, colPureWhite, { groundY: 0.32 });
    mbLines.addBox(0, ly, 0, pitchW, 0.03, lw, colPureWhite, { groundY: 0.32 });
    mbLines.addRing(0, ly, 0, 9.0, 9.3, 0.03, 36, colPureWhite, { groundY: 0.32 });

    for (const sz of [-1, 1]) {
      const gz = sz * (pitchL * 0.5);
      mbLines.addBox(0, ly, gz - sz * 16.5, 40.32, 0.03, lw, colPureWhite, { groundY: 0.32 });
      for (const sx of [-20.16, 20.16]) {
        mbLines.addBox(sx, ly, gz - sz * 8.25, lw, 0.03, 16.5, colPureWhite, { groundY: 0.32 });
      }
      // Sculpted tubular FIFA goalposts + back stanchions
      const gW = 3.66, gH = 2.44, gD = 2.2;
      mbGoals.addTube([[-gW, 0.37, gz], [-gW, 0.37 + gH, gz], [gW, 0.37 + gH, gz], [gW, 0.37, gz]], 0.09, 6, colPureWhite, { groundY: 0.37 });
      mbGoals.addTube(
        [[-gW, 0.37 + gH, gz], [-gW, 0.37 + gH * 0.86, gz + sz * gD], [-gW, 0.37, gz + sz * gD], [gW, 0.37, gz + sz * gD], [gW, 0.37 + gH * 0.86, gz + sz * gD], [gW, 0.37 + gH, gz]],
        0.06,
        5,
        colCloudWhite,
        { groundY: 0.37 }
      );
    }
    // Perimeter crimson/gold LED pitch boards & team dugouts
    for (const sx of [-37.5, 37.5]) {
      mbGoals.addBox(sx, 0.85, 0, 0.45, 1.05, 102.0, colSeatCrimson, { groundY: 0.32 });
    }
    for (const dz of [-14.0, 14.0]) {
      mbGoals.addBox(-35.8, 1.45, dz, 2.2, 2.2, 9.5, colDark, { groundY: 0.32 });
    }

    childNodes.push(scene.addNode({ name: "Pitch_And_Track_Base", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Approach_Concourse_Stairs (8 monumental radial berm entry staircases!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Approach_Concourse_Stairs");
    const mbConc = grp.addPrimitive(matConcrete, "volcano_approach_stairways");
    const mbRail = grp.addPrimitive(matDarkSteel, "approach_handrails_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "approach_warm_lamp_bollards");

    // 8 Monumental radial concrete stairways & pedestrian walkways climbing straight up the green berm!
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      const steps = 14;
      const rStart = 96.2;
      const rEnd = 73.2;
      const yStart = 0.40;
      const yEnd = 25.50;
      const stairW = k % 2 === 0 ? 11.5 : 8.2;

      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const r = rStart + (rEnd - rStart) * t;
        const y = yStart + (yEnd - yStart) * t;
        const rx = r * Math.cos(a);
        const rz = (r + 2.5) * Math.sin(a);
        // Stepped concrete tread slab + low side cheek walls
        mbConc.addBox(rx, y, rz, 2.4, 0.95, stairW, colCloudWhite, { yaw: -a, groundY: 0.0, aoStrength: 0.24 });
      }

      // Continuous flanking architectural handrails climbing up both sides of each grand berm staircase
      const [x0, z0] = ellPt(rStart, rStart + 2.5, a);
      const [x1, z1] = ellPt(rEnd, rEnd + 4.4, a);
      const px = -Math.sin(a), pz = Math.cos(a);
      for (const side of [-1, 1]) {
        const off = side * (stairW * 0.48);
        mbRail.addTube([[x0 + off * px, yStart + 1.35, z0 + off * pz], [x1 + off * px, yEnd + 1.35, z1 + off * pz]], 0.14, 6, colDark, {
          groundY: 0.4,
        });
        // Warm amber approach entrance beacon pillar at foot of each grand staircase
        mbConc.addBox(x0 + off * px, 1.35, z0 + off * pz, 0.95, 2.1, 0.95, colCloudWhite, { yaw: -a, groundY: 0.36 });
        mbGlow.addSphere(x0 + off * px, 2.65, z0 + off * pz, 0.34, 0.34, 0.34, 6, 8, colGold, { groundY: 2.0, aoStrength: 0.04 });
      }
    }

    childNodes.push(scene.addNode({ name: "Approach_Concourse_Stairs", mesh: grp.index }));
  }

  scene.addNode({
    name: "EstadioAkron_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L20",
      architect: "Jean-Marie Massaud & Daniel Pouzet (2010)",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L20",
    title: "Estadio Akron Volcán Esférico",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L20_estadio_akron_volcan_hd.glb",
    builderScript: "build_L20.mjs",
    lat: 20.6817,
    lon: -103.4626,
    catedralOffsetM: [-11966.4, 0.0, -551.4],
    yawDeg: 0.0,
    dimensionsM: { widthX: 195.0, heightY: 48.0, depthZ: 195.0 },
    uiAccentHex: "#2D6A4F",
    parts: [
      "EstadioAkron_Root",
      "Green_Volcano_Berm_Shell",
      "White_Cloud_Tensile_Roof",
      "Interior_Oval_Seating_Bowl",
      "Pitch_And_Track_Base",
      "Approach_Concourse_Stairs",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L20_estadio_akron_volcan_hd.glb:", JSON.stringify(stats));
}

buildEstadioAkron();
