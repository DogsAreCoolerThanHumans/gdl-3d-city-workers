#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V04 — Calandria Eléctrica Centro
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Mechanical & heritage fidelity (Guadalajara Centro Histórico Electric Vintage Carriage):
 *   - Steel EV ladder chassis, underfloor battery tray, curved leaf springs, front/rear axles,
 *     sweeping fenders, and side boarding steps (ground clearance above Y = 0.000 m)
 *   - 4 vintage spoked carriage wheels (front r = 0.40 m, rear r = 0.52 m) resting cleanly on
 *     Y = 0.000 m with rubber tires, gold-trimmed felloes, brass hubcaps, and 16 radial spokes each
 *   - Victorian curved cream-and-burgundy coach body with swooping side entry cutouts, gold
 *     trim moldings, tufted burgundy leather benches, curved front hood, and brass radiator grille
 *   - Four turned brass canopy stanchions, articulated scissor-fold irons, arched burgundy/ivory
 *     scalloped canopy roof with gold valance fringe
 *   - Pair of ornate hexagonal brass carriage coach lanterns with warm amber glowing glass,
 *     front vintage brass headlights, taillights, and tilted wooden-rim spoked steering wheel
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V04_calandria_electrica_centro.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCalandriaElectrica() {
  const scene = new GltfSceneBuilder("V04_Calandria_Electrica_Centro");

  // PBR Materials
  const matCreamPaint = scene.addMaterial("Carroceria_Crema_Calandria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.30,
  });
  const matBurgundy = scene.addMaterial("Tapiceria_Y_Toldo_Vino", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matBrass = scene.addMaterial("Laton_Dorado_Calandria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.24,
  });
  const matRubberChassis = scene.addMaterial("Chasis_Llantas_Negro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.72,
  });
  const matLampGlow = scene.addMaterial("Farol_Ambar_Calandria", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.98, 0.60, 0.18],
  });
  const matTailGlow = scene.addMaterial("Luz_Trasera_Roja", {
    baseColorFactor: [0.95, 0.22, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.25,
    emissiveFactor: [0.85, 0.14, 0.08],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCream = hexToLinear("#F4ECE0");
  const colBrass = hexToLinear("#C8953A");
  const colBurgundy = hexToLinear("#8B2C24");
  const colDarkCharcoal = hexToLinear("#2B2623");
  const colWarmGold = hexToLinear("#D8914E");
  const colAmber = hexToLinear("#FFB74D");
  const colWood = hexToLinear("#6B4226");
  const colRedLight = hexToLinear("#D83224");

  const childNodes = [];

  // Dimensions: widthX ~1.82 m, heightY ~2.34 m, depthZ ~4.15 m (front faces +Z)
  const zFrontAxle = 1.28;
  const zRearAxle = -1.22;
  const trackHalf = 0.78;
  const rFront = 0.40;
  const rRear = 0.52;

  // -------------------------------------------------------------------------
  // 1. Electric_Chassis_And_Axles
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Electric_Chassis_And_Axles");
    const mbDark = grp.addPrimitive(matRubberChassis, "ladder_frame_and_axles");
    const mbBrass = grp.addPrimitive(matBrass, "chrome_fenders_and_steps");

    // Twin longitudinal steel ladder rails + crossmembers
    for (const sx of [-0.46, 0.46]) {
      mbDark.addBox(sx, 0.44, 0.02, 0.09, 0.10, 3.45, colDarkCharcoal, { groundY: 0.0, aoStrength: 0.38 });
    }
    for (const cz of [-1.45, -0.55, 0.45, 1.45]) {
      mbDark.addBox(0, 0.44, cz, 1.02, 0.08, 0.10, colDarkCharcoal, { groundY: 0.0, aoStrength: 0.38 });
    }
    // Underfloor zero-emission LiFePO4 battery pack enclosure
    mbDark.addBox(0, 0.38, -0.08, 0.86, 0.22, 1.65, shadeColor(colDarkCharcoal, 0.90), { groundY: 0.0, aoStrength: 0.42 });

    // Front and rear solid axles
    mbDark.addTube([[-trackHalf, rFront, zFrontAxle], [trackHalf, rFront, zFrontAxle]], 0.042, 8, colDarkCharcoal, {
      groundY: 0.0,
    });
    mbDark.addTube([[-trackHalf, rRear, zRearAxle], [trackHalf, rRear, zRearAxle]], 0.048, 8, colDarkCharcoal, {
      groundY: 0.0,
    });

    // Elliptical vintage leaf-spring arcs at all 4 corners
    for (const sx of [-0.52, 0.52]) {
      for (const [za, ra] of [[zFrontAxle, rFront], [zRearAxle, rRear]]) {
        const pts = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          const dz = (t - 0.5) * 0.72;
          const dy = ra + 0.04 + 0.09 * Math.cos((t - 0.5) * Math.PI);
          pts.push([sx, dy, za + dz]);
        }
        mbDark.addTube(pts, 0.026, 5, colDarkCharcoal, { groundY: 0.0 });
      }
    }

    // Curved front & rear vintage fenders arcing over each wheel
    for (const sx of [-1, 1]) {
      for (const [za, ra] of [[zFrontAxle, rFront], [zRearAxle, rRear]]) {
        const fx = sx * (trackHalf + 0.01);
        const fRad = ra + 0.08;
        const fW = 0.20;
        const segs = 10;
        for (let i = 0; i < segs; i++) {
          const a0 = -0.35 + ((Math.PI + 0.70) * i) / segs;
          const a1 = -0.35 + ((Math.PI + 0.70) * (i + 1)) / segs;
          const z0 = za - fRad * Math.cos(a0);
          const y0 = ra + fRad * Math.sin(a0);
          const z1 = za - fRad * Math.cos(a1);
          const y1 = ra + fRad * Math.sin(a1);
          mbBrass.addFlatQuad(
            [fx - fW * 0.5, y0, z0],
            [fx + fW * 0.5, y0, z0],
            [fx + fW * 0.5, y1, z1],
            [fx - fW * 0.5, y1, z1],
            colDarkCharcoal,
            { groundY: 0.0, aoStrength: 0.24 }
          );
        }
      }
      // Side boarding step plates between front & rear fenders
      mbBrass.addBox(sx * 0.78, 0.34, -0.05, 0.24, 0.04, 1.08, colBrass, { groundY: 0.0, aoStrength: 0.30 });
    }

    // Front & rear tubular brass bumpers
    mbBrass.addTube([[-0.72, 0.44, 1.98], [-0.58, 0.44, 2.08], [0.58, 0.44, 2.08], [0.72, 0.44, 1.98]], 0.036, 8, colBrass, {
      groundY: 0.0,
    });
    mbBrass.addTube([[-0.74, 0.46, -1.96], [-0.62, 0.46, -2.04], [0.62, 0.46, -2.04], [0.74, 0.46, -1.96]], 0.034, 8, colBrass, {
      groundY: 0.0,
    });

    childNodes.push(scene.addNode({ name: "Electric_Chassis_And_Axles", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Spoked_Carriage_Wheels (4 vintage 16-spoke wheels resting at Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Spoked_Carriage_Wheels");
    const mbTire = grp.addPrimitive(matRubberChassis, "carriage_rubber_tires");
    const mbSpoke = grp.addPrimitive(matBrass, "spokes_felloes_hubs");

    const addCarriageWheel = (wx, wy, wz, outerR, tireThick, sideSign) => {
      const segs = 28;
      const rCenter = outerR - tireThick;
      const tirePts = [];
      const rimPts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (TAU * i) / segs;
        tirePts.push([wx, wy + rCenter * Math.sin(a), wz + rCenter * Math.cos(a)]);
        rimPts.push([wx, wy + (rCenter - tireThick * 0.9) * Math.sin(a), wz + (rCenter - tireThick * 0.9) * Math.cos(a)]);
      }
      // Solid rubber carriage tire ring (bottom touches Y = wy - rCenter - tireThick = 0.000!)
      mbTire.addTube(tirePts, tireThick, 8, colDarkCharcoal, { groundY: 0.0, aoStrength: 0.34 });
      // Inner brass/gold wooden felloe ring
      mbSpoke.addTube(rimPts, tireThick * 0.58, 6, colBrass, { groundY: 0.0, aoStrength: 0.24 });

      // Brass central hub & protruding axle nut cap
      mbSpoke.addTube(
        [[wx - sideSign * 0.09, wy, wz], [wx + sideSign * 0.11, wy, wz]],
        0.072,
        10,
        colBrass,
        { groundY: 0.0, aoStrength: 0.22 }
      );
      mbSpoke.addSphere(wx + sideSign * 0.11, wy, wz, 0.055, 0.055, 0.055, 6, 8, colWarmGold, { groundY: 0.0 });

      // 16 radial vintage wooden/brass carriage spokes
      const numSpokes = 16;
      for (let s = 0; s < numSpokes; s++) {
        const a = (TAU * s) / numSpokes;
        const rSpoke = rCenter - tireThick * 0.85;
        mbSpoke.addTube(
          [
            [wx + sideSign * 0.01, wy, wz],
            [wx, wy + rSpoke * Math.sin(a), wz + rSpoke * Math.cos(a)],
          ],
          0.015,
          5,
          colWarmGold,
          { groundY: 0.0, aoStrength: 0.22 }
        );
      }
    };

    // Front pair (r = 0.40 m, minY = 0.000)
    addCarriageWheel(-trackHalf, rFront, zFrontAxle, rFront, 0.042, -1);
    addCarriageWheel(trackHalf, rFront, zFrontAxle, rFront, 0.042, 1);
    // Rear pair (r = 0.52 m, minY = 0.000)
    addCarriageWheel(-trackHalf, rRear, zRearAxle, rRear, 0.046, -1);
    addCarriageWheel(trackHalf, rRear, zRearAxle, rRear, 0.046, 1);

    childNodes.push(scene.addNode({ name: "Spoked_Carriage_Wheels", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Curved_Coach_Body_And_Seats (Victorian cream-and-burgundy coach tub)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Curved_Coach_Body_And_Seats");
    const mbCream = grp.addPrimitive(matCreamPaint, "victorian_coach_panels");
    const mbSeats = grp.addPrimitive(matBurgundy, "tufted_burgundy_benches");
    const mbBrass = grp.addPrimitive(matBrass, "grille_and_gold_moldings");

    // Carriage wooden cabin floor deck (Y = 0.52 -> 0.62 m)
    mbCream.addBox(0, 0.56, -0.08, 1.38, 0.10, 2.75, colWood, { groundY: 0.0, aoStrength: 0.34 });

    // Front sculpted vintage hood / cowl (Z = 0.88 -> 1.88 m)
    mbCream.addBox(0, 0.92, 1.38, 1.06, 0.62, 0.98, colCream, { groundY: 0.0, aoStrength: 0.24 });
    // Arched hood top cowling
    mbCream.addCylinder(0, 1.22, 1.38, 0.50, 0.50, 0.04, 16, colCream, { groundY: 0.0 });
    mbCream.addBox(0, 1.24, 1.38, 0.94, 0.14, 0.96, colBurgundy, { groundY: 0.0, aoStrength: 0.20 });

    // Classic vertical brass radiator grille on nose (+Z = 1.89 m)
    mbBrass.addBox(0, 0.94, 1.89, 0.88, 0.68, 0.08, colBrass, { groundY: 0.0, aoStrength: 0.22 });
    for (let v = -4; v <= 4; v++) {
      mbBrass.addBox(v * 0.085, 0.94, 1.94, 0.025, 0.56, 0.04, colWarmGold, { groundY: 0.0, aoStrength: 0.18 });
    }
    // Hood ornament finial atop radiator cap
    mbBrass.addSphere(0, 1.35, 1.88, 0.05, 0.06, 0.05, 6, 8, colBrass, { groundY: 0.0 });

    // Curved Victorian side coach panels (front driver bay, recessed low door sill, tall rear passenger tub)
    for (const sx of [-1, 1]) {
      const px = sx * 0.68;
      // Front driver flank panel
      mbCream.addBox(px, 0.92, 0.56, 0.08, 0.62, 0.72, colCream, { groundY: 0.0, aoStrength: 0.26 });
      // Swooped burgundy lower body skirt molding along entire cabin
      mbSeats.addBox(px + sx * 0.02, 0.68, -0.22, 0.06, 0.24, 2.38, colBurgundy, { groundY: 0.0, aoStrength: 0.28 });
      // Rear curved Victorian passenger side flank rising gracefully behind entry cutout
      mbCream.addBox(px, 1.04, -1.04, 0.09, 0.88, 1.18, colCream, { groundY: 0.0, aoStrength: 0.26 });
      // Decorative gold scroll pinstripe rail along top edge of coach side
      mbBrass.addTube(
        [
          [px + sx * 0.04, 1.24, 0.92],
          [px + sx * 0.04, 1.20, 0.22],
          [px + sx * 0.04, 0.82, -0.08],
          [px + sx * 0.04, 0.84, -0.44],
          [px + sx * 0.04, 1.48, -0.62],
          [px + sx * 0.04, 1.50, -1.64],
        ],
        0.024,
        6,
        colBrass,
        { groundY: 0.0, aoStrength: 0.18 }
      );
    }

    // Rounded rear Victorian coach back panel with recessed medallion
    mbCream.addBox(0, 1.06, -1.64, 1.40, 0.94, 0.12, colCream, { groundY: 0.0, aoStrength: 0.28 });
    mbSeats.addBox(0, 1.08, -1.71, 0.96, 0.56, 0.05, colBurgundy, { groundY: 0.0, aoStrength: 0.24 });
    mbBrass.addBox(0, 1.08, -1.74, 0.42, 0.26, 0.04, colBrass, { groundY: 0.0, aoStrength: 0.18 });

    // Front driver tufted burgundy bench + backrest (Z = 0.42 m)
    mbSeats.addBox(0, 0.90, 0.42, 1.24, 0.22, 0.48, colBurgundy, { groundY: 0.5, aoStrength: 0.26 });
    mbSeats.addBox(0, 1.24, 0.20, 1.24, 0.54, 0.14, shadeColor(colBurgundy, 1.06), { groundY: 0.5, aoStrength: 0.22 });

    // Plush rear passenger tufted burgundy bench + deep backrest + side bolsters (Z = -1.16 m)
    mbSeats.addBox(0, 0.94, -1.10, 1.28, 0.26, 0.62, colBurgundy, { groundY: 0.5, aoStrength: 0.26 });
    mbSeats.addBox(0, 1.38, -1.48, 1.28, 0.72, 0.18, shadeColor(colBurgundy, 1.08), { groundY: 0.5, aoStrength: 0.22 });
    // Tufted button bolster rolls across rear seat backrest
    for (let r = 0; r < 3; r++) {
      mbSeats.addTube(
        [[-0.58, 1.18 + r * 0.20, -1.38], [0.58, 1.18 + r * 0.20, -1.38]],
        0.048,
        6,
        shadeColor(colBurgundy, 1.12),
        { groundY: 0.5 }
      );
    }

    childNodes.push(scene.addNode({ name: "Curved_Coach_Body_And_Seats", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Folding_Canopy_Roof_And_Posts (Brass posts, scissor irons, scalloped canopy)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Folding_Canopy_Roof_And_Posts");
    const mbBrass = grp.addPrimitive(matBrass, "canopy_posts_and_scissor_bars");
    const mbCanopy = grp.addPrimitive(matBurgundy, "arched_scalloped_canopy");

    const roofEaveY = 2.08;
    const roofCrownY = 2.32;

    // 4 turned brass canopy posts rising from coach rails
    const postPositions = [
      [-0.68, 1.22, 0.86],
      [0.68, 1.22, 0.86],
      [-0.68, 1.48, -1.58],
      [0.68, 1.48, -1.58],
    ];
    for (const [px, py0, pz] of postPositions) {
      mbBrass.addCylinder(px, py0, pz, 0.028, 0.024, roofEaveY - py0, 8, colBrass, { groundY: 0.5 });
      mbBrass.addSphere(px, roofEaveY + 0.04, pz, 0.042, 0.042, 0.042, 6, 8, colWarmGold, { groundY: 1.0 });
    }

    // Iconic Landau Victorian S-curved folding scissor-bar irons on rear sides
    for (const sx of [-1, 1]) {
      const fx = sx * 0.72;
      mbBrass.addTube(
        [[fx, 1.46, -1.48], [fx + sx * 0.03, 1.76, -1.24], [fx, 2.04, -1.52]],
        0.020,
        6,
        colBrass,
        { groundY: 1.0 }
      );
      mbBrass.addSphere(fx + sx * 0.04, 1.76, -1.24, 0.044, 0.044, 0.044, 6, 8, colWarmGold, { groundY: 1.0 });
    }

    // Arched burgundy & cream Victorian canopy roof (Z = -1.72 -> +1.05 m)
    const archSegs = 10;
    const z0 = -1.72;
    const z1 = 1.06;
    const halfW = 0.76;
    for (let i = 0; i < archSegs; i++) {
      const u0 = i / archSegs;
      const u1 = (i + 1) / archSegs;
      const x0 = -halfW + 2 * halfW * u0;
      const x1 = -halfW + 2 * halfW * u1;
      const y0 = roofEaveY + (roofCrownY - roofEaveY) * Math.sin(Math.PI * u0);
      const y1 = roofEaveY + (roofCrownY - roofEaveY) * Math.sin(Math.PI * u1);
      mbCanopy.addFlatQuad([x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1], colBurgundy, {
        groundY: 1.5,
        aoStrength: 0.16,
      });
    }

    // Decorative gold scalloped fringe valance along all 4 roof eaves
    for (const sx of [-1, 1]) {
      for (let f = 0; f < 14; f++) {
        const fz = z0 + ((z1 - z0) * (f + 0.5)) / 14;
        mbCanopy.addBox(sx * halfW, roofEaveY - 0.08, fz, 0.03, 0.16, 0.17, f % 2 === 0 ? colWarmGold : colCream, {
          groundY: 1.5,
          aoStrength: 0.14,
        });
      }
    }
    for (const fz of [z0, z1]) {
      for (let f = 0; f < 8; f++) {
        const u = (f + 0.5) / 8;
        const fx = -halfW + 2 * halfW * u;
        const fy = roofEaveY + (roofCrownY - roofEaveY) * Math.sin(Math.PI * u) - 0.08;
        mbCanopy.addBox(fx, fy, fz, 0.17, 0.16, 0.03, f % 2 === 0 ? colWarmGold : colCream, {
          groundY: 1.5,
          aoStrength: 0.14,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Folding_Canopy_Roof_And_Posts", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Brass_Lanterns_And_Steering_Column (Coach lamps, headlamps, steering)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Brass_Lanterns_And_Steering_Column");
    const mbBrass = grp.addPrimitive(matBrass, "lantern_housings_and_column");
    const mbWood = grp.addPrimitive(matBurgundy, "steering_wheel_wood_rim");
    const mbGlow = grp.addPrimitive(matLampGlow, "coach_lantern_amber_glass");
    const mbTail = grp.addPrimitive(matTailGlow, "rear_taillights");

    // Twin ornate Victorian hexagonal brass carriage coach lanterns mounted beside driver cowl
    for (const sx of [-1, 1]) {
      const lx = sx * 0.78;
      const ly = 1.48;
      const lz = 0.76;
      // Curved brass mounting bracket
      mbBrass.addTube([[sx * 0.68, 1.30, lz], [lx, 1.32, lz], [lx, ly - 0.12, lz]], 0.018, 6, colBrass, { groundY: 1.0 });
      // Lantern lower finial + upper crown cap
      mbBrass.addLathe(lx, ly - 0.24, lz, [[0.01, 0.0], [0.07, 0.10], [0.09, 0.14]], 6, colBrass, { groundY: 1.0 });
      mbBrass.addLathe(lx, ly + 0.14, lz, [[0.11, 0.0], [0.06, 0.09], [0.015, 0.18]], 6, colBrass, { groundY: 1.0 });
      // Glowing warm amber hexagonal glass lens
      mbGlow.addCylinder(lx, ly - 0.10, lz, 0.07, 0.09, 0.24, 6, colAmber, { groundY: 1.0, aoStrength: 0.05 });

      // Front round vintage brass headlights beside radiator grille
      const hx = sx * 0.54;
      const hy = 1.02;
      const hz = 1.84;
      mbBrass.addSphere(hx, hy, hz - 0.04, 0.10, 0.10, 0.12, 7, 10, colBrass, { groundY: 0.5 });
      mbGlow.addSphere(hx, hy, hz + 0.04, 0.085, 0.085, 0.04, 6, 8, colAmber, { groundY: 0.5, aoStrength: 0.05 });

      // Rear crimson vintage taillights
      mbBrass.addSphere(sx * 0.52, 0.86, -1.72, 0.065, 0.065, 0.06, 6, 8, colBrass, { groundY: 0.5 });
      mbTail.addSphere(sx * 0.52, 0.86, -1.76, 0.052, 0.052, 0.03, 5, 6, colRedLight, { groundY: 0.5, aoStrength: 0.05 });
    }

    // Tilted brass steering column & 4-spoke vintage wooden steering wheel (left side driver position)
    const stX = 0.30;
    const colStart = [stX, 0.72, 0.94];
    const colEnd = [stX, 1.32, 0.64];
    mbBrass.addTube([colStart, colEnd], 0.024, 8, colBrass, { groundY: 0.5 });
    // Wooden steering wheel rim tilted toward driver
    const wheelPts = [];
    const wR = 0.19;
    const tilt = 0.52;
    for (let i = 0; i <= 18; i++) {
      const a = (TAU * i) / 18;
      const ux = wR * Math.cos(a);
      const uy = wR * Math.sin(a) * Math.cos(tilt);
      const uz = wR * Math.sin(a) * Math.sin(tilt);
      wheelPts.push([colEnd[0] + ux, colEnd[1] + uy, colEnd[2] + uz]);
    }
    mbWood.addTube(wheelPts, 0.020, 6, colWood, { groundY: 1.0 });
    for (let s = 0; s < 4; s++) {
      const a = (TAU * s) / 4;
      const ux = wR * Math.cos(a);
      const uy = wR * Math.sin(a) * Math.cos(tilt);
      const uz = wR * Math.sin(a) * Math.sin(tilt);
      mbBrass.addTube([colEnd, [colEnd[0] + ux, colEnd[1] + uy, colEnd[2] + uz]], 0.012, 5, colBrass, { groundY: 1.0 });
    }

    // Polished wooden dashboard fascia & brass speedometer bezel
    mbWood.addBox(0, 1.18, 0.88, 1.24, 0.24, 0.08, colWood, { groundY: 0.5, aoStrength: 0.24 });
    mbBrass.addSphere(stX, 1.20, 0.83, 0.06, 0.06, 0.03, 6, 8, colAmber, { groundY: 1.0 });

    childNodes.push(scene.addNode({ name: "Brass_Lanterns_And_Steering_Column", mesh: grp.index }));
  }

  // Root node
  scene.addNode({
    name: "Calandria_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "V04",
      vehicleType: "Zero-Emission Electric Vintage Carriage",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "V04",
    title: "Calandria Eléctrica Centro",
    category: "vehicle",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "V04_calandria_electrica_centro.glb",
    builderScript: "build_V04.mjs",
    lat: 20.67630,
    lon: -103.34695,
    catedralOffsetM: [57.2, 0.0, 46.5],
    yawDeg: 0.0,
    dimensionsM: { widthX: 1.85, heightY: 2.35, depthZ: 4.2 },
    uiAccentHex: "#D8914E",
    parts: [
      "Calandria_Root",
      "Electric_Chassis_And_Axles",
      "Spoked_Carriage_Wheels",
      "Curved_Coach_Body_And_Seats",
      "Folding_Canopy_Roof_And_Posts",
      "Brass_Lanterns_And_Steering_Column",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V04_calandria_electrica_centro.glb:", JSON.stringify(stats));
}

buildCalandriaElectrica();
