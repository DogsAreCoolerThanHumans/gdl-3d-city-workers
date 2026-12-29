#!/usr/bin/env node
/**
 * Shard Builder: L03 — Hospicio Cabañas UNESCO (Guadalajara, Jalisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Manuel Tolsá 1810 UNESCO World Heritage Complex):
 *   - Monumental symmetrical neoclassical quadrangle (144 m x 104 m) grounded at Y = 0.000 m
 *   - Western triangular Doric portico (6 fluted Tuscan/Doric columns + tympanum pediment)
 *   - Symmetrical perimeter wings with rhythmic stone pilasters & framed colonial windows
 *   - Inner arcaded courtyard cloisters (patios) with semicircular arches & Tuscan columns
 *   - Iconic 32.5 m central Orozco Chapel: square crossing drum -> twin-ring double
 *     colonnaded circular drum (16 outer + 16 inner paired Tuscan columns!)
 *   - Ribbed hemispherical glazed chapel dome + 8-columned lantern cupola & cross
 *   - Continuous roofline stone parapets, modillion cornices & sculpted neoclassical urn finials
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L03_hospicio_cabanas_unesco.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

const TAU = Math.PI * 2;

function addDoricCol(mb, cx, y0, cz, r, h, rgba, flutes = 12) {
  mb.addBox(cx, y0 + 0.14, cz, r * 2.5, 0.28, r * 2.5, shadeColor(rgba, 0.92), { groundY: y0, aoStrength: 0.34 });
  mb.addCylinder(cx, y0 + 0.28, cz, r, r * 0.86, h - 0.72, flutes * 2, rgba, {
    flutes,
    fluteDepth: 0.075,
    rings: 3,
    entasis: r * 0.035,
    capTop: false,
    capBottom: false,
    groundY: y0,
    aoStrength: 0.32,
  });
  const capY = y0 + h - 0.44;
  mb.addLathe(cx, capY, cz, [
    [r * 0.86, 0.0],
    [r * 1.05, 0.14],
    [r * 1.32, 0.28],
  ], 14, rgba, { groundY: y0, aoStrength: 0.20 });
  mb.addBox(cx, capY + 0.36, cz, r * 2.65, 0.16, r * 2.65, shadeColor(rgba, 0.97), { groundY: y0, aoStrength: 0.20 });
}

function buildCabanas() {
  const scene = new GltfSceneBuilder("L03_Hospicio_Cabanas_UNESCO");

  const matCantera = scene.addMaterial("Cantera_Tolsa_Cabanas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matStucco = scene.addMaterial("Muro_Ocre_Cabanas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.86,
  });
  const matTerracotta = scene.addMaterial("Cupula_Terracota_Teja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.66,
  });
  const matBronze = scene.addMaterial("Bronce_Cruces_Puertas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.34,
  });
  const matAmberGlow = scene.addMaterial("Ventanal_Calido_Capilla", {
    baseColorFactor: [1, 0.86, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.90, 0.52, 0.14],
  });

  const colLight = hexToLinear("#E2CBB0");
  const colMid = hexToLinear("#D1AE89");
  const colTerracotta = hexToLinear("#B67D56");
  const colBrick = hexToLinear("#8F5A3C");
  const colSlate = hexToLinear("#6E655D");
  const colGold = hexToLinear("#D69E45");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Esplanade_Base_Plinth (Grounded at Y = 0.000 m, 144 x 104 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Esplanade_Base_Plinth");
    const mb = grp.addPrimitive(matCantera, "esplanade_base_stone");

    // Outer esplanade stone platform grounded at Y = 0.000 m
    mb.addBox(0.0, 0.16, 0.0, 144.0, 0.32, 104.0, colSlate, { groundY: 0.0, aoStrength: 0.26 });
    // Raised building plinth (Y = 0.32 -> 1.12 m)
    mb.addBox(4.0, 0.72, 0.0, 128.0, 0.80, 96.0, colMid, { groundY: 0.0, aoStrength: 0.30 });

    // Western grand approach steps leading up to the Doric Portico (x = -68 .. -60)
    for (let s = 0; s < 4; s++) {
      mb.addBox(-65.5 + s * 1.1, 0.42 + s * 0.20, 0.0, 1.25, 0.20, 28.0 - s * 0.5, colLight, { groundY: 0.0, aoStrength: 0.24 });
    }
    // Esplanade sculptural stone benches / planter pedestals + bronze esplanade sculptures facing West (-X)
    const mbBronzeEsp = grp.addPrimitive(matBronze, "esplanade_bronze_sculptures");
    for (const pz of [-34, -18, 18, 34]) {
      mb.addBox(-69.0, 0.62, pz, 2.2, 0.60, 6.4, colLight, { groundY: 0.32, aoStrength: 0.28 });
      // Sculptural bronze monument figures honoring the iconic Cabañas esplanade sculptures
      mbBronzeEsp.addLathe(
        -69.0, 0.92, pz,
        [[0.62, 0.0], [0.44, 0.32], [0.38, 1.35], [0.58, 1.72], [0.22, 2.05], [0.28, 2.38], [0.06, 2.65]],
        14,
        colGold,
        { groundY: 0.92, aoStrength: 0.24 }
      );
    }

    childNodes.push(scene.addNode({ name: "Esplanade_Base_Plinth", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. West_Doric_Portico_Pediment (Tolsá's iconic 6-column Doric front portico)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("West_Doric_Portico_Pediment");
    const mbStone = grp.addPrimitive(matCantera, "west_doric_portico_stone");
    const mbBronze = grp.addPrimitive(matBronze, "west_portico_doors");

    const xFront = -60.2;
    // 6 monumental fluted Doric columns across front + 2 return columns
    const colZs = [-10.0, -6.0, -2.0, 2.0, 6.0, 10.0];
    for (const cz of colZs) {
      addDoricCol(mbStone, xFront, 1.12, cz, 0.56, 8.8, colLight, 14);
    }
    for (const sz of [-1, 1]) {
      addDoricCol(mbStone, xFront + 3.4, 1.12, sz * 10.0, 0.56, 8.8, colLight, 14);
    }

    // Classical triglyph entablature over portico (Y = 9.92 .. 11.75 m)
    mbStone.addBox(xFront + 1.8, 10.82, 0.0, 5.4, 1.80, 23.6, colLight, { groundY: 9.5, aoStrength: 0.24 });
    for (let i = -11; i <= 11; i++) {
      mbStone.addBox(xFront - 0.96, 10.85, i * 1.0, 0.16, 0.85, 0.42, colMid, { groundY: 9.5, aoStrength: 0.24 });
    }

    // Grand Triangular Neoclassical Pediment facing West (-X)
    const halfW = 11.8;
    const pedY = 11.72;
    const pedH = 3.85;
    mbStone.addFlatQuad(
      [xFront - 0.72, pedY, -halfW],
      [xFront - 0.72, pedY, halfW],
      [xFront - 0.72, pedY + pedH, 0.0],
      [xFront - 0.72, pedY + pedH, 0.0],
      colMid,
      { groundY: 11.5, aoStrength: 0.26 }
    );
    for (let s = 0; s <= 12; s++) {
      const f = s / 12;
      const y = pedY + pedH * f + 0.18;
      const z = halfW * (1.0 - f);
      mbStone.addBox(xFront - 0.88, y, -z, 1.15, 0.48, 1.15, colLight, { groundY: 11.5, aoStrength: 0.20 });
      mbStone.addBox(xFront - 0.88, y, z, 1.15, 0.48, 1.15, colLight, { groundY: 11.5, aoStrength: 0.20 });
    }
    // Jalisco/Cabañas central pediment relief medallion
    mbStone.addSphere(xFront - 0.85, pedY + 1.55, 0.0, 0.35, 0.95, 1.15, 8, 10, colLight, { groundY: 11.5, aoStrength: 0.20 });

    // 3 Grand Recessed Portico Bronze/Timber Doors
    for (const dz of [-4.4, 0.0, 4.4]) {
      mbBronze.addBox(-55.9, 3.65, dz, 0.32, 5.05, 2.35, colBrick, { groundY: 1.12, aoStrength: 0.34 });
    }

    childNodes.push(scene.addNode({ name: "West_Doric_Portico_Pediment", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Outer_Perimeter_Wings_And_Windows (Symmetrical 1-story neoclassical wings)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Outer_Perimeter_Wings_And_Windows");
    const mbWall = grp.addPrimitive(matStucco, "perimeter_wings_walls");
    const mbTrim = grp.addPrimitive(matCantera, "perimeter_pilasters_windows");
    const mbGlow = grp.addPrimitive(matAmberGlow, "perimeter_window_panes");

    // 4 Continuous outer perimeter gallery wings enclosing the courtyard grid
    // West wing (x = -56 .. -48), East wing (x = +58 .. +66), North/South wings (z = ±43 .. ±47.5)
    mbWall.addBox(-52.0, 5.52, 0.0, 8.2, 8.8, 95.0, colLight, { groundY: 1.12, aoStrength: 0.34 });
    mbWall.addBox(62.0, 5.52, 0.0, 8.2, 8.8, 95.0, colLight, { groundY: 1.12, aoStrength: 0.34 });
    mbWall.addBox(5.0, 5.52, -43.5, 114.0, 8.8, 8.2, colLight, { groundY: 1.12, aoStrength: 0.34 });
    mbWall.addBox(5.0, 5.52, 43.5, 114.0, 8.8, 8.2, colLight, { groundY: 1.12, aoStrength: 0.34 });

    // Rhythmic stone pilasters & tall framed colonial windows along West & East facades
    for (const [fx, dir] of [[-56.2, -1], [66.2, 1]]) {
      for (let i = -8; i <= 8; i++) {
        const wz = i * 5.2;
        if (dir < 0 && Math.abs(wz) < 12.5) continue;
        mbTrim.addBox(fx, 5.52, wz, 0.42, 8.8, 0.72, colMid, { groundY: 1.12, aoStrength: 0.28 });
        if (i < 8) {
          const midZ = wz + 2.6;
          if (dir < 0 && Math.abs(midZ) < 12.0) continue;
          mbTrim.addBox(fx + dir * 0.12, 7.6, midZ, 0.36, 0.34, 2.25, colMid, { groundY: 5.0, aoStrength: 0.22 });
          mbTrim.addBox(fx + dir * 0.12, 3.6, midZ, 0.34, 0.28, 2.15, colMid, { groundY: 3.0, aoStrength: 0.26 });
          mbGlow.addBox(fx + dir * 0.04, 5.6, midZ, 0.10, 3.6, 1.72, shadeColor(colAmber, 0.62), { groundY: 3.0, aoStrength: 0.10 });
        }
      }
    }

    // Rhythmic pilasters & windows along North & South long facades (z = ±47.7)
    for (const sz of [-1, 1]) {
      const fz = sz * 47.7;
      for (let i = -9; i <= 11; i++) {
        const wx = i * 5.6;
        mbTrim.addBox(wx, 5.52, fz, 0.72, 8.8, 0.42, colMid, { groundY: 1.12, aoStrength: 0.28 });
        if (i < 11) {
          const midX = wx + 2.8;
          mbTrim.addBox(midX, 7.6, fz + sz * 0.12, 2.25, 0.34, 0.36, colMid, { groundY: 5.0, aoStrength: 0.22 });
          mbGlow.addBox(midX, 5.6, fz + sz * 0.04, 1.72, 3.6, 0.10, shadeColor(colAmber, 0.62), { groundY: 3.0, aoStrength: 0.10 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Outer_Perimeter_Wings_And_Windows", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Inner_Arcaded_Courtyards (Symmetrical patios & Tuscan colonnade cloisters)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Inner_Arcaded_Courtyards");
    const mbStone = grp.addPrimitive(matCantera, "courtyard_arcades_stone");
    const mbWall = grp.addPrimitive(matStucco, "courtyard_dividers");

    // Symmetrical inner courtyard divider wings forming the iconic Patio de los Naranjos grid!
    for (const ix of [-24.0, 26.0]) {
      mbWall.addBox(ix, 4.92, -26.0, 5.4, 7.6, 28.0, colLight, { groundY: 1.12, aoStrength: 0.32 });
      mbWall.addBox(ix, 4.92, 26.0, 5.4, 7.6, 28.0, colLight, { groundY: 1.12, aoStrength: 0.32 });
    }
    // Cross-corridors framing the central Chapel courtyard (z = ±17.5)
    for (const iz of [-17.5, 17.5]) {
      mbWall.addBox(-38.0, 4.92, iz, 24.0, 7.6, 4.8, colLight, { groundY: 1.12, aoStrength: 0.32 });
      mbWall.addBox(44.0, 4.92, iz, 32.0, 7.6, 4.8, colLight, { groundY: 1.12, aoStrength: 0.32 });
    }

    // Tuscan perimeter cloister colonnades lining Patio Mayor (west) & Patio Este with semicircular arches!
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const cx = -44.0 + i * 4.4;
        addDoricCol(mbStone, cx, 1.12, sz * 13.8, 0.30, 5.8, colMid, 10);
        if (i < 8) {
          // Semicircular courtyard cloister arch connecting adjacent Tuscan columns
          const archPts = [];
          const mx = cx + 2.2;
          for (let s = 0; s <= 8; s++) {
            const a = (Math.PI * s) / 8;
            archPts.push([mx - 1.95 * Math.cos(a), 6.75 + 1.15 * Math.sin(a), sz * 13.8]);
          }
          mbStone.addTube(archPts, 0.24, 6, colLight, { groundY: 6.5, aoStrength: 0.24 });
        }
      }
      mbStone.addBox(-26.4, 8.05, sz * 13.8, 37.6, 0.95, 0.96, colLight, { groundY: 6.5, aoStrength: 0.26 });

      // Eastern patio colonnade bays (x = 28..56)
      for (let i = 0; i < 7; i++) {
        const cx = 30.0 + i * 4.4;
        addDoricCol(mbStone, cx, 1.12, sz * 13.8, 0.30, 5.8, colMid, 10);
        if (i < 6) {
          const archPts = [];
          const mx = cx + 2.2;
          for (let s = 0; s <= 8; s++) {
            const a = (Math.PI * s) / 8;
            archPts.push([mx - 1.95 * Math.cos(a), 6.75 + 1.15 * Math.sin(a), sz * 13.8]);
          }
          mbStone.addTube(archPts, 0.24, 6, colLight, { groundY: 6.5, aoStrength: 0.24 });
        }
      }
      mbStone.addBox(43.2, 8.05, sz * 13.8, 28.6, 0.95, 0.96, colLight, { groundY: 6.5, aoStrength: 0.26 });
    }
    // Central courtyard carved stone fountain basin (Patio Mayor at x = -34, z = 0)
    mbStone.addLathe(-34.0, 1.12, 0.0, [
      [3.4, 0.0],
      [3.4, 0.72],
      [3.0, 0.72],
      [3.0, 0.25],
      [0.85, 0.25],
      [0.65, 1.65],
      [1.45, 1.85],
      [0.35, 2.25],
      [0.08, 2.65],
    ], 16, colMid, { groundY: 1.12, aoStrength: 0.28 });

    // Eastern courtyard fountain (x = +42, z = 0)
    mbStone.addLathe(42.0, 1.12, 0.0, [
      [2.8, 0.0],
      [2.8, 0.65],
      [2.4, 0.65],
      [0.6, 0.25],
      [0.5, 1.55],
      [0.12, 2.15],
    ], 16, colMid, { groundY: 1.12, aoStrength: 0.28 });

    childNodes.push(scene.addNode({ name: "Inner_Arcaded_Courtyards", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Chapel_Drum_And_Double_Colonnade (Tolsá's iconic twin-ring chapel drum!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Chapel_Drum_And_Double_Colonnade");
    const mbStone = grp.addPrimitive(matCantera, "chapel_drum_colonnades");
    const mbGlow = grp.addPrimitive(matAmberGlow, "chapel_drum_windows");

    const cx = 4.0; // Central Chapel axis
    // Cruciform main Orozco Chapel hall rising above surrounding wings (Y = 1.12 -> 13.8 m)
    mbStone.addBox(cx, 7.46, 0.0, 42.0, 12.68, 18.0, colLight, { groundY: 1.12, aoStrength: 0.30 });
    mbStone.addBox(cx, 7.46, 0.0, 19.6, 12.68, 34.0, colLight, { groundY: 1.12, aoStrength: 0.30 });
    // Square central crossing podium supporting the circular drum (Y = 13.8 -> 16.4 m)
    mbStone.addBox(cx, 15.1, 0.0, 18.6, 2.6, 18.6, colMid, { groundY: 13.8, aoStrength: 0.26 });

    // Circular stepped drum plinth (Y = 16.4 -> 17.6 m)
    mbStone.addCylinder(cx, 16.4, 0.0, 8.6, 8.4, 1.2, 32, colLight, { groundY: 16.4, aoStrength: 0.24 });
    // Inner windowed chapel drum cylinder (r = 6.2 m, Y = 17.6 -> 23.6 m)
    mbStone.addCylinder(cx, 17.6, 0.0, 6.25, 6.20, 6.0, 32, colLight, { groundY: 17.6, aoStrength: 0.24 });

    // Iconic Twin-Ring Double Colonnade: 16 Outer + 16 Paired Inner Fluted Tuscan Columns!
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Outer freestanding column ring at r = 7.75 m
      addDoricCol(mbStone, cx + 7.75 * ca, 17.6, 7.75 * sa, 0.38, 5.85, colLight, 10);
      // Inner engaged column ring at r = 6.55 m
      addDoricCol(mbStone, cx + 6.55 * ca, 17.6, 6.55 * sa, 0.34, 5.85, colMid, 10);

      // Tall backlit chapel drum window between column pairs
      const aMid = a + Math.PI / 16;
      mbGlow.addBox(cx + 6.28 * Math.cos(aMid), 20.6, 6.28 * Math.sin(aMid), 0.16, 3.6, 1.25, colAmber, {
        yaw: -aMid,
        groundY: 18.0,
        aoStrength: 0.08,
      });
    }

    // Sculpted circular drum entablature & projecting cornice crown (Y = 23.45 -> 25.0 m)
    mbStone.addLathe(cx, 23.45, 0.0, [
      [6.15, 0.0],
      [8.25, 0.0],
      [8.35, 0.55],
      [8.15, 1.05],
      [8.68, 1.38],
      [8.68, 1.62],
      [6.15, 1.62],
    ], 36, colLight, { groundY: 23.0, aoStrength: 0.20 });

    childNodes.push(scene.addNode({ name: "Chapel_Drum_And_Double_Colonnade", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Chapel_Hemispherical_Dome_And_Lantern (32.5 m ribbed dome + lantern!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Chapel_Hemispherical_Dome_And_Lantern");
    const mbDome = grp.addPrimitive(matTerracotta, "chapel_hemispherical_dome");
    const mbStone = grp.addPrimitive(matCantera, "chapel_dome_ribs_lantern");
    const mbBronze = grp.addPrimitive(matBronze, "chapel_summit_cross");
    const mbGlow = grp.addPrimitive(matAmberGlow, "chapel_lantern_glow");

    const cx = 4.0;
    const domeBaseY = 25.05;

    // Stepped stone attic ring at dome base
    mbStone.addCylinder(cx, domeBaseY, 0.0, 6.85, 6.65, 0.85, 32, colMid, { groundY: domeBaseY, aoStrength: 0.20 });

    // Classic Tolsá hemispherical dome shell (Y = 25.8 -> 30.8 m)
    const domeProf = [];
    for (let i = 0; i <= 14; i++) {
      const th = (Math.PI * 0.48 * i) / 14;
      const r = 6.55 * Math.cos(th);
      const y = 5.25 * Math.sin(th);
      domeProf.push([Math.max(1.32, r), y]);
    }
    mbDome.addLathe(cx, domeBaseY + 0.78, 0.0, domeProf, 32, colTerracotta, { groundY: domeBaseY, aoStrength: 0.18 });

    // 16 Raised stone meridian ribs curving cleanly over the dome
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const pts = domeProf.map(([r, y]) => [cx + (r + 0.12) * Math.cos(a), domeBaseY + 0.78 + y, (r + 0.12) * Math.sin(a)]);
      mbStone.addTube(pts, 0.11, 5, colLight, { groundY: domeBaseY, aoStrength: 0.18 });
    }

    // 8-Columned Neoclassical Cupola Lantern (Y = 30.8 -> 33.4 m)
    const lanY = 30.95;
    mbStone.addCylinder(cx, lanY, 0.0, 1.65, 1.65, 0.35, 16, colLight, { groundY: lanY, aoStrength: 0.16 });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mbStone.addCylinder(cx + 1.32 * Math.cos(a), lanY + 0.35, 1.32 * Math.sin(a), 0.13, 0.11, 1.65, 8, colLight, { groundY: lanY, aoStrength: 0.16 });
    }
    mbGlow.addCylinder(cx, lanY + 0.42, 0.0, 0.95, 0.95, 1.50, 12, colAmber, { groundY: lanY, aoStrength: 0.06 });
    mbDome.addLathe(cx, lanY + 1.98, 0.0, [
      [1.58, 0.0],
      [1.15, 0.45],
      [0.48, 0.85],
      [0.12, 1.12],
    ], 16, colBrick, { groundY: lanY, aoStrength: 0.14 });

    // Bronze cross finial atop lantern (reaching Y ~ 33.6 m)
    mbBronze.addCylinder(cx, lanY + 3.05, 0.0, 0.06, 0.05, 1.15, 8, colGold, { groundY: lanY + 2.0, aoStrength: 0.12 });
    mbBronze.addBox(cx, lanY + 3.78, 0.0, 0.12, 0.12, 0.82, colGold, { groundY: lanY + 2.0, aoStrength: 0.12 });

    childNodes.push(scene.addNode({ name: "Chapel_Hemispherical_Dome_And_Lantern", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Roof_Parapets_And_Finials (Perimeter cornices, balustrades & urn finials)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Roof_Parapets_And_Finials");
    const mb = grp.addPrimitive(matCantera, "roof_parapets_urns");

    // Continuous perimeter molded roof cornice & parapet coping around outer wings (Y = 9.9 -> 11.1 m)
    mb.addBox(-52.0, 10.35, 0.0, 9.0, 0.95, 96.4, colMid, { groundY: 9.5, aoStrength: 0.20 });
    mb.addBox(62.0, 10.35, 0.0, 9.0, 0.95, 96.4, colMid, { groundY: 9.5, aoStrength: 0.20 });
    mb.addBox(5.0, 10.35, -43.5, 115.4, 0.95, 9.0, colMid, { groundY: 9.5, aoStrength: 0.20 });
    mb.addBox(5.0, 10.35, 43.5, 115.4, 0.95, 9.0, colMid, { groundY: 9.5, aoStrength: 0.20 });

    // Sculpted Tolsá neoclassical stone urn finials along West facade parapet & chapel corners
    for (let k = -6; k <= 6; k++) {
      if (Math.abs(k) <= 1) continue;
      mb.addLathe(-56.0, 10.82, k * 7.4, [
        [0.42, 0.0],
        [0.26, 0.35],
        [0.48, 0.82],
        [0.18, 1.25],
        [0.05, 1.62],
      ], 10, colLight, { groundY: 10.8, aoStrength: 0.18 });
    }
    // 16 Urn finials crowning the circular chapel drum parapet!
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16 + Math.PI / 16;
      mb.addLathe(4.0 + 8.15 * Math.cos(a), 25.05, 8.15 * Math.sin(a), [
        [0.34, 0.0],
        [0.22, 0.28],
        [0.38, 0.65],
        [0.14, 1.02],
        [0.04, 1.32],
      ], 8, colLight, { groundY: 25.0, aoStrength: 0.16 });
    }

    childNodes.push(scene.addNode({ name: "Roof_Parapets_And_Finials", mesh: grp.index }));
  }

  scene.addNode({
    name: "Cabanas_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L03",
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L03",
    title: "Hospicio Cabañas UNESCO",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L03_hospicio_cabanas_unesco.glb",
    builderScript: "build_L03.mjs",
    lat: 20.67706,
    lon: -103.33768,
    catedralOffsetM: [1020.9, 0.0, -37.6],
    yawDeg: 90.0,
    dimensionsM: {
      widthX: 146.0,
      heightY: 33.0,
      depthZ: 106.0,
    },
    uiAccentHex: "#FF6B00",
    parts: [
      "Cabanas_Root",
      "Esplanade_Base_Plinth",
      "West_Doric_Portico_Pediment",
      "Outer_Perimeter_Wings_And_Windows",
      "Inner_Arcaded_Courtyards",
      "Chapel_Drum_And_Double_Colonnade",
      "Chapel_Hemispherical_Dome_And_Lantern",
      "Roof_Parapets_And_Finials",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L03_hospicio_cabanas_unesco.glb:", JSON.stringify(stats));
}

buildCabanas();
