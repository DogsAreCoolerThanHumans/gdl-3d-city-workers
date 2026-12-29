#!/usr/bin/env node
/**
 * Shard Builder: L02 — Teatro Degollado Neoclásico (Guadalajara, Jalisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Jacobo Gálvez 1866 Neoclassical Opera House):
 *   - Grounded stepped cantera podium & grand 7-step front entry staircase (Y = 0.000 m)
 *   - Monumental Corinthian Portico with exact 16 fluted Corinthian columns
 *     (8 front + 4 return flanks + 4 inner vestibule) with Attic bases & acanthus capitals
 *   - Classical entablature with bronze frieze inscription & carved triangular tympanum
 *     pediment sculpted with Apollo and the Nine Muses bas-relief + rooftop acroteria
 *   - Main neoclassical auditorium block with rhythmic fluted pilasters, pedimented windows,
 *     and raised fly-tower / stagehouse volume
 *   - Long East & West perimeter arched colonnade loggias (11 arches per flank)
 *   - Projecting dentil/modillion cornice, continuous turned stone balustrade & stone urns
 *   - 5 coffered bronze entrance doors + portico cast-iron candelabras with warm amber globes
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L02_teatro_degollado_neoclasico.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function addCorinthianColumn(mb, cx, y0, cz, r, h, rgba) {
  // Square plinth block
  mb.addBox(cx, y0 + 0.18, cz, r * 2.75, 0.36, r * 2.75, shadeColor(rgba, 0.92), { groundY: y0, aoStrength: 0.34 });
  // Attic double-torus base
  mb.addLathe(cx, y0 + 0.36, cz, [
    [r * 1.32, 0.0],
    [r * 1.36, 0.12],
    [r * 1.18, 0.24],
    [r * 1.12, 0.36],
    [r * 1.24, 0.48],
    [r * 1.04, 0.60],
  ], 18, rgba, { groundY: y0, aoStrength: 0.30 });

  const shaftStart = y0 + 0.96;
  const shaftH = h - 0.96 - 1.52;
  mb.addCylinder(cx, shaftStart, cz, r, r * 0.86, shaftH, 32, rgba, {
    flutes: 16,
    fluteDepth: 0.08,
    rings: 4,
    entasis: r * 0.045,
    capTop: false,
    capBottom: false,
    groundY: y0,
    aoStrength: 0.34,
  });

  // Sculpted bell-shaped Corinthian capital with dual acanthus leaf tiers
  const capY = shaftStart + shaftH;
  mb.addLathe(cx, capY, cz, [
    [r * 0.86, 0.0],
    [r * 0.98, 0.10],
    [r * 0.92, 0.22],
    [r * 1.16, 0.48],
    [r * 1.04, 0.64],
    [r * 1.30, 0.96],
    [r * 1.44, 1.24],
  ], 18, rgba, { groundY: y0, aoStrength: 0.22 });

  // 4 corner volute scrolls on Corinthian capital
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mb.addSphere(cx + sx * r * 1.12, capY + 1.18, cz + sz * r * 1.12, r * 0.28, r * 0.26, r * 0.28, 5, 6, shadeColor(rgba, 1.04), {
        groundY: y0,
        aoStrength: 0.18,
      });
    }
  }
  // Moulded Corinthian abacus
  mb.addBox(cx, capY + 1.38, cz, r * 2.86, 0.24, r * 2.86, shadeColor(rgba, 0.96), { groundY: y0, aoStrength: 0.20 });
}

function addArchAlongX(mb, xFace, cy, cz, radius, thick, depthX, segs, rgba, opts = {}) {
  const halfD = depthX * 0.5;
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const ri = radius;
    const ro = radius + thick;
    const xF = xFace + halfD;
    const xB = xFace - halfD;
    const p00F = [xF, cy + ri * s0, cz + ri * c0];
    const p10F = [xF, cy + ro * s0, cz + ro * c0];
    const p11F = [xF, cy + ro * s1, cz + ro * c1];
    const p01F = [xF, cy + ri * s1, cz + ri * c1];
    const p00B = [xB, cy + ri * s0, cz + ri * c0];
    const p10B = [xB, cy + ro * s0, cz + ro * c0];
    const p11B = [xB, cy + ro * s1, cz + ro * c1];
    const p01B = [xB, cy + ri * s1, cz + ri * c1];

    mb.addFlatQuad(p10F, p00F, p01F, p11F, rgba, opts);
    mb.addFlatQuad(p00B, p10B, p11B, p01B, rgba, opts);
    mb.addFlatQuad(p10B, p10F, p11F, p11B, shadeColor(rgba, 1.03), opts);
    mb.addFlatQuad(p00F, p00B, p01B, p01F, shadeColor(rgba, 0.78), opts);
  }
}

function buildDegollado() {
  const scene = new GltfSceneBuilder("L02_Teatro_Degollado_Neoclasico");

  const matCantera = scene.addMaterial("Cantera_Crema_Degollado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Relieve", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.85,
  });
  const matGoldBronze = scene.addMaterial("Bronce_Dorado_Degollado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.30,
  });
  const matIron = scene.addMaterial("Hierro_Forjado_Portico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.65,
    roughnessFactor: 0.45,
  });
  const matRoof = scene.addMaterial("Cubierta_Teja_Cobriza", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.68,
  });
  const matAmberGlow = scene.addMaterial("Farol_Ambar_Degollado", {
    baseColorFactor: [1, 0.88, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.95, 0.56, 0.16],
  });

  const colStone = hexToLinear("#DFC5A2");
  const colCream = hexToLinear("#E9D9C2");
  const colWarm = hexToLinear("#B58D62");
  const colGold = hexToLinear("#C8923A");
  const colBronzeDark = hexToLinear("#5C4738");
  const colIron = hexToLinear("#2B2622");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Stepped_Podium_Base (grounded strictly at Y = 0.000 m, 45 x 92 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stepped_Podium_Base");
    const mb = grp.addPrimitive(matCanteraCarved, "podium_steps_base");

    // Grounded perimeter apron slab (Y = 0.000 -> 0.28 m)
    mb.addBox(0.0, 0.14, 0.0, 45.2, 0.28, 92.4, colWarm, { groundY: 0.0, aoStrength: 0.26 });
    // Main rusticated neoclassical podium block (Y = 0.28 -> 1.82 m)
    mb.addBox(0.0, 1.05, -2.2, 43.2, 1.54, 83.6, colStone, { groundY: 0.0, aoStrength: 0.34 });
    // Projecting podium cornice molding
    mb.addBox(0.0, 1.88, -2.2, 43.8, 0.20, 84.2, colCream, { groundY: 1.0, aoStrength: 0.22 });

    // Grand 7-step monumental front staircase at +Z (z = +39.6 .. +45.6)
    for (let s = 0; s < 7; s++) {
      const yStep = 0.28 + s * 0.22;
      const zStep = 45.2 - s * 0.78;
      mb.addBox(0.0, yStep + 0.11, zStep, 30.8 - s * 0.2, 0.22, 0.90, shadeColor(colCream, 0.97 - s * 0.01), {
        groundY: 0.0,
        aoStrength: 0.24,
      });
    }
    // Flanking classical stair cheek walls with pedestals
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 16.4, 1.25, 42.6, 1.9, 1.94, 6.2, colStone, { groundY: 0.28, aoStrength: 0.32 });
      mb.addBox(sx * 16.4, 2.34, 42.6, 2.25, 0.24, 6.5, colCream, { groundY: 0.28, aoStrength: 0.22 });
    }

    childNodes.push(scene.addNode({ name: "Stepped_Podium_Base", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Portico_16_Corinthian_Columns (Exact 16 fluted Corinthian columns!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Portico_16_Corinthian_Columns");
    const mb = grp.addPrimitive(matCantera, "corinthian_columns_16");

    const baseY = 1.98;
    const colH = 12.2;
    const colR = 0.64;

    // Front row: 8 columns across X at z = +38.4
    const frontXs = [-14.0, -10.0, -6.0, -2.0, 2.0, 6.0, 10.0, 14.0];
    for (const x of frontXs) {
      addCorinthianColumn(mb, x, baseY, 38.4, colR, colH, colCream);
    }
    // Deep return sides: 2 columns per flank (4 total) at z = +34.4, +30.4
    for (const sx of [-1, 1]) {
      addCorinthianColumn(mb, sx * 14.0, baseY, 34.4, colR, colH, colCream);
      addCorinthianColumn(mb, sx * 14.0, baseY, 30.4, colR, colH, colCream);
    }
    // Inner vestibule row: 4 fluted columns at z = +32.4
    for (const x of [-10.0, -3.5, 3.5, 10.0]) {
      addCorinthianColumn(mb, x, baseY, 32.4, colR * 0.96, colH, shadeColor(colCream, 0.96));
    }

    // Coffered portico ceiling beams spanning over the columns
    mb.addBox(0.0, 14.32, 34.4, 30.8, 0.36, 10.2, shadeColor(colStone, 0.86), { groundY: 12.0, aoStrength: 0.32 });
    for (const x of frontXs) {
      mb.addBox(x, 14.12, 34.4, 0.45, 0.24, 9.8, colCream, { groundY: 12.0, aoStrength: 0.28 });
    }

    childNodes.push(scene.addNode({ name: "Portico_16_Corinthian_Columns", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Pediment_Apollo_Muses_Relief (Entablature + Pediment + Apollo & 9 Muses)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Pediment_Apollo_Muses_Relief");
    const mbStone = grp.addPrimitive(matCanteraCarved, "pediment_entablature_stone");
    const mbGold = grp.addPrimitive(matGoldBronze, "pediment_apollo_muses_gold");

    const zFront = 38.55;
    // Portico Entablature: Architrave (14.2->14.9), Frieze (14.9->16.2), Cornice (16.2->17.1)
    mbStone.addBox(0.0, 14.55, 34.4, 31.6, 0.72, 10.8, colCream, { groundY: 13.0, aoStrength: 0.26 });
    mbStone.addBox(0.0, 15.55, 34.4, 31.2, 1.28, 10.4, colStone, { groundY: 14.0, aoStrength: 0.26 });
    mbStone.addBox(0.0, 16.65, 34.4, 32.8, 0.92, 11.6, colCream, { groundY: 15.0, aoStrength: 0.20 });

    // Golden bronze frieze inscription band ("QUE NUNCA LLEGUE EL RUMOR DE LA DISCORDIA")
    mbGold.addBox(0.0, 15.55, zFront + 1.12, 26.8, 0.56, 0.14, colGold, { groundY: 14.0, aoStrength: 0.16 });

    // Carved dentil & modillion row along front cornice soffit
    for (let i = -20; i <= 20; i++) {
      mbStone.addBox(i * 0.78, 16.24, zFront + 1.48, 0.30, 0.26, 0.42, colCream, { groundY: 15.0, aoStrength: 0.24 });
    }

    // Triangular Pediment (Y = 17.1 -> 22.8 m, span X = -16.4 .. +16.4)
    const halfW = 16.2;
    const pedBaseY = 17.10;
    const pedH = 5.45;
    // Recessed tympanum triangular backing built in clean stepped-chamfer slices + outer flat quads
    const pL = [-halfW, pedBaseY, zFront + 0.65];
    const pR = [halfW, pedBaseY, zFront + 0.65];
    const pT = [0.0, pedBaseY + pedH, zFront + 0.65];
    const pLB = [-halfW, pedBaseY, 29.0];
    const pRB = [halfW, pedBaseY, 29.0];
    const pTB = [0.0, pedBaseY + pedH, 29.0];

    // Tympanum face (degenerate quad -> clean triangle)
    mbStone.addFlatQuad(pL, pR, pT, pT, shadeColor(colStone, 0.90), { groundY: 17.0, aoStrength: 0.28 });
    // Rear gable face
    mbStone.addFlatQuad(pRB, pLB, pTB, pTB, colStone, { groundY: 17.0, aoStrength: 0.24 });
    // Sloped portico roof planes
    mbStone.addFlatQuad(pL, pT, pTB, pLB, colWarm, { groundY: 17.0, aoStrength: 0.20 });
    mbStone.addFlatQuad(pT, pR, pRB, pTB, colWarm, { groundY: 17.0, aoStrength: 0.20 });

    // Sculpted raking cornice moldings along left & right pediment slopes
    const rakeSteps = 18;
    for (let s = 0; s <= rakeSteps; s++) {
      const f = s / rakeSteps;
      const y = pedBaseY + pedH * f + 0.25;
      const x = halfW * (1.0 - f);
      mbStone.addBox(-x, y, zFront + 1.15, 1.35, 0.64, 1.45, colCream, { groundY: 17.0, aoStrength: 0.20 });
      mbStone.addBox(x, y, zFront + 1.15, 1.35, 0.64, 1.45, colCream, { groundY: 17.0, aoStrength: 0.20 });
    }

    // Sculpted Bas-Relief of Apollo (center) and the Nine Muses inside the tympanum!
    const zRelief = zFront + 0.92;
    const figXs = [-10.2, -7.8, -5.6, -3.5, -1.7, 0.0, 1.8, 3.8, 6.0, 8.4]; // 10 figures: Apollo at 0.0 + 9 Muses
    for (let idx = 0; idx < figXs.length; idx++) {
      const fx = figXs[idx];
      const isApollo = idx === 5;
      const maxH = (1.0 - Math.abs(fx) / halfW) * (pedH - 0.85);
      const figH = Math.min(isApollo ? 3.55 : 2.95, Math.max(1.25, maxH * 0.86));
      const colFig = isApollo ? colGold : colCream;
      const targetMb = isApollo ? mbGold : mbStone;

      // Draped sculptural torso & robe
      targetMb.addLathe(fx, pedBaseY + 0.15, zRelief, [
        [0.44, 0.0],
        [0.34, figH * 0.35],
        [0.42, figH * 0.68],
        [0.24, figH * 0.82],
      ], 10, colFig, { groundY: pedBaseY, aoStrength: 0.22 });
      // Sculpted head
      targetMb.addSphere(fx, pedBaseY + 0.15 + figH * 0.91, zRelief, 0.24, 0.28, 0.24, 6, 8, colFig, { groundY: pedBaseY, aoStrength: 0.18 });
      // Raised classical arms / Apollo's golden lyre
      if (isApollo) {
        mbGold.addTube([
          [fx - 0.55, pedBaseY + figH * 0.68, zRelief + 0.25],
          [fx - 0.35, pedBaseY + figH * 0.92, zRelief + 0.32],
          [fx + 0.35, pedBaseY + figH * 0.92, zRelief + 0.32],
          [fx + 0.55, pedBaseY + figH * 0.68, zRelief + 0.25],
        ], 0.07, 6, colGold, { groundY: pedBaseY, aoStrength: 0.14 });
      }
    }

    // Pediment apex & corner acroteria sculptures (golden crest + urns)
    mbGold.addLathe(0.0, pedBaseY + pedH + 0.55, zFront + 1.1, [
      [0.65, 0.0],
      [0.48, 0.45],
      [0.72, 1.05],
      [0.26, 1.72],
      [0.08, 2.25],
    ], 12, colGold, { groundY: 22.0, aoStrength: 0.16 });
    for (const sx of [-1, 1]) {
      mbStone.addLathe(sx * (halfW + 0.2), pedBaseY + 0.55, zFront + 1.1, [
        [0.52, 0.0],
        [0.36, 0.35],
        [0.56, 0.85],
        [0.22, 1.35],
        [0.06, 1.72],
      ], 10, colCream, { groundY: 17.0, aoStrength: 0.18 });
    }

    childNodes.push(scene.addNode({ name: "Pediment_Apollo_Muses_Relief", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Main_Auditorium_Block_And_Pilasters (Main hall + fly-tower stagehouse)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Main_Auditorium_Block_And_Pilasters");
    const mbStone = grp.addPrimitive(matCantera, "auditorium_walls_pilasters");
    const mbRoof = grp.addPrimitive(matRoof, "auditorium_roof");
    const mbGlow = grp.addPrimitive(matAmberGlow, "auditorium_window_glow");

    // Main auditorium rectangular block (x = -17.5..+17.5, z = -41..+29, Y = 1.98..17.6 m)
    mbStone.addBox(0.0, 9.79, -6.0, 35.0, 15.62, 70.0, colStone, { groundY: 1.98, aoStrength: 0.34 });

    // Raised stagehouse / fly-tower block (z = -34..-10, Y = 17.6..23.6 m)
    mbStone.addBox(0.0, 20.6, -22.0, 26.8, 6.0, 24.0, shadeColor(colStone, 0.97), { groundY: 17.6, aoStrength: 0.26 });
    mbStone.addBox(0.0, 23.85, -22.0, 27.6, 0.65, 24.8, colCream, { groundY: 22.0, aoStrength: 0.20 });
    // Pitched stagehouse roof
    for (const sx of [-1, 1]) {
      mbRoof.addFlatQuad(
        [sx * 13.4, 24.1, -34.0],
        [sx * 13.4, 24.1, -10.0],
        [0.0, 25.0, -10.0],
        [0.0, 25.0, -34.0],
        colBronzeDark,
        { groundY: 24.0, aoStrength: 0.18 }
      );
    }

    // Rhythmic upper fluted pilasters & pedimented opera windows along East/West upper facades
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const pz = -36.0 + i * 5.8;
        mbStone.addBox(sx * 17.75, 13.6, pz, 0.62, 7.6, 0.92, colCream, { groundY: 9.8, aoStrength: 0.24 });
        mbStone.addBox(sx * 17.85, 17.2, pz, 0.84, 0.42, 1.18, colCream, { groundY: 16.0, aoStrength: 0.20 });
        if (i < 11) {
          const wz = pz + 2.9;
          // Recessed opera window + triangular lintel cap
          mbGlow.addBox(sx * 17.56, 13.4, wz, 0.16, 3.2, 1.85, shadeColor(colAmber, 0.70), { groundY: 11.0, aoStrength: 0.08 });
          mbStone.addBox(sx * 17.82, 15.35, wz, 0.56, 0.34, 2.65, colCream, { groundY: 14.0, aoStrength: 0.22 });
          mbStone.addBox(sx * 17.80, 11.55, wz, 0.52, 0.30, 2.45, colCream, { groundY: 11.0, aoStrength: 0.24 });
        }
      }
    }

    // Rear (-Z) classical facade pilasters & blind arches (z = -41.2)
    for (let k = -3; k <= 3; k++) {
      const px = k * 4.8;
      mbStone.addBox(px, 9.8, -41.25, 1.05, 15.6, 0.65, colCream, { groundY: 1.98, aoStrength: 0.30 });
    }

    childNodes.push(scene.addNode({ name: "Main_Auditorium_Block_And_Pilasters", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Side_Arched_Colonnades (East & West 11-arch neoclassical loggias)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Side_Arched_Colonnades");
    const mb = grp.addPrimitive(matCanteraCarved, "side_arched_loggias");

    const numBays = 11;
    const bayPitch = 5.8;
    const zStart = -36.0;

    for (const sx of [-1, 1]) {
      const xOuter = sx * 20.6;
      // Continuous upper entablature fascia over side colonnade (Y = 8.9 .. 10.1 m)
      mb.addBox(sx * 19.2, 9.55, -4.0, 3.8, 1.25, 68.5, colCream, { groundY: 8.5, aoStrength: 0.26 });

      for (let i = 0; i <= numBays; i++) {
        const pz = zStart + i * bayPitch;
        // Sculpted stone arcade pier with base plinth & impost capital
        mb.addBox(xOuter, 2.40, pz, 1.48, 0.84, 1.48, colWarm, { groundY: 1.98, aoStrength: 0.34 });
        mb.addBox(xOuter, 4.70, pz, 1.18, 3.76, 1.18, colStone, { groundY: 1.98, aoStrength: 0.30 });
        mb.addBox(xOuter, 6.72, pz, 1.44, 0.34, 1.44, colCream, { groundY: 6.0, aoStrength: 0.24 });

        // Semicircular vaulted arch spanning to next pier
        if (i < numBays) {
          const az = pz + bayPitch * 0.5;
          addArchAlongX(mb, xOuter, 6.85, az, 2.18, 0.56, 1.12, 12, colCream, { groundY: 6.0, aoStrength: 0.24 });
          // Spandrel wall fill above arch shoulders
          mb.addBox(xOuter, 8.68, az, 0.96, 0.72, bayPitch - 0.5, colStone, { groundY: 8.0, aoStrength: 0.24 });
          // Keystone accent block
          mb.addBox(xOuter + sx * 0.14, 9.18, az, 1.18, 0.62, 0.42, colCream, { groundY: 8.0, aoStrength: 0.20 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Side_Arched_Colonnades", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Roof_Cornice_And_Balustrade (Perimeter cornice, balustrades & urns)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Roof_Cornice_And_Balustrade");
    const mb = grp.addPrimitive(matCantera, "roof_cornice_balustrade");

    // Main projecting upper perimeter cornice (Y = 17.5 .. 18.6 m)
    mb.addBox(0.0, 18.05, -6.0, 36.8, 1.05, 71.8, colCream, { groundY: 17.0, aoStrength: 0.22 });

    // Turned stone balusters & piers along East/West/Rear rooflines (Y = 18.6 .. 20.1 m)
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 17.6, 20.02, -6.0, 0.48, 0.28, 70.4, colCream, { groundY: 18.5, aoStrength: 0.18 });
      for (let i = 0; i < 42; i++) {
        const bz = -40.2 + i * 1.66;
        if (i % 7 === 0) {
          mb.addBox(sx * 17.6, 19.32, bz, 0.64, 1.45, 0.64, colStone, { groundY: 18.5, aoStrength: 0.22 });
          mb.addLathe(sx * 17.6, 20.16, bz, [
            [0.34, 0.0],
            [0.24, 0.25],
            [0.38, 0.62],
            [0.14, 0.95],
            [0.04, 1.25],
          ], 8, colCream, { groundY: 20.0, aoStrength: 0.18 });
        } else {
          mb.addCylinder(sx * 17.6, 18.58, bz, 0.11, 0.13, 1.32, 6, colCream, { groundY: 18.5, aoStrength: 0.20 });
        }
      }
      // Side colonnade terrace balustrade at Y = 10.2 .. 11.4 m
      mb.addBox(sx * 20.6, 11.32, -4.0, 0.42, 0.22, 67.6, colCream, { groundY: 10.0, aoStrength: 0.20 });
      for (let i = 0; i < 34; i++) {
        mb.addCylinder(sx * 20.6, 10.18, -36.5 + i * 1.98, 0.10, 0.12, 1.04, 6, colCream, { groundY: 10.1, aoStrength: 0.22 });
      }
    }
    // Rear parapet railing
    mb.addBox(0.0, 20.02, -41.0, 35.6, 0.28, 0.48, colCream, { groundY: 18.5, aoStrength: 0.18 });

    childNodes.push(scene.addNode({ name: "Roof_Cornice_And_Balustrade", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Entrance_Bronze_Doors_And_Lanterns (5 bronze doors + portico candelabras)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Entrance_Bronze_Doors_And_Lanterns");
    const mbBronze = grp.addPrimitive(matGoldBronze, "entrance_bronze_doors");
    const mbIron = grp.addPrimitive(matIron, "portico_candelabras");
    const mbGlow = grp.addPrimitive(matAmberGlow, "portico_warm_globes");

    // 5 Grand Neoclassical Entrance Portals at z = +29.05
    for (const dx of [-10.0, -5.0, 0.0, 5.0, 10.0]) {
      const isCenter = dx === 0.0;
      const dw = isCenter ? 3.2 : 2.5;
      const dh = isCenter ? 6.2 : 5.4;
      // Molded bronze door frame & coffered double leaves
      mbBronze.addBox(dx, 1.98 + dh * 0.5, 29.08, dw, dh, 0.36, colBronzeDark, { groundY: 1.98, aoStrength: 0.34 });
      mbBronze.addBox(dx, 1.98 + dh + 0.34, 29.22, dw + 0.85, 0.46, 0.54, colGold, { groundY: 7.0, aoStrength: 0.22 });
      // Warm backlit transom glass above door
      mbGlow.addBox(dx, 1.98 + dh - 0.55, 29.28, dw * 0.78, 0.88, 0.12, shadeColor(colAmber, 0.85), { groundY: 6.0, aoStrength: 0.06 });
    }

    // 6 Sculpted cast-iron classical 3-globe portico candelabras along the front steps & flanks
    const lampCoords = [
      [-16.4, 2.46, 44.8], [16.4, 2.46, 44.8],
      [-16.4, 2.46, 39.8], [16.4, 2.46, 39.8],
      [-7.8, 1.98, 35.8], [7.8, 1.98, 35.8],
    ];
    for (const [lx, ly, lz] of lampCoords) {
      mbIron.addLathe(lx, ly, lz, [
        [0.32, 0.0],
        [0.24, 0.42],
        [0.14, 1.25],
        [0.08, 3.65],
        [0.20, 3.85],
      ], 10, colIron, { groundY: ly, aoStrength: 0.28 });
      // Central upper amber globe
      mbGlow.addSphere(lx, ly + 4.18, lz, 0.26, 0.28, 0.26, 8, 10, colAmber, { groundY: ly + 3.8, aoStrength: 0.05 });
      // Twin curved side arms with amber globes
      for (const s of [-1, 1]) {
        mbIron.addTube([
          [lx, ly + 3.45, lz],
          [lx + s * 0.42, ly + 3.35, lz],
          [lx + s * 0.62, ly + 3.72, lz],
        ], 0.036, 5, colIron, { groundY: ly, aoStrength: 0.20 });
        mbGlow.addSphere(lx + s * 0.62, ly + 3.96, lz, 0.20, 0.22, 0.20, 6, 8, colAmber, { groundY: ly + 3.6, aoStrength: 0.05 });
      }
    }

    childNodes.push(scene.addNode({ name: "Entrance_Bronze_Doors_And_Lanterns", mesh: grp.index }));
  }

  scene.addNode({
    name: "Degollado_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L02",
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L02",
    title: "Teatro Degollado Neoclásico",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L02_teatro_degollado_neoclasico.glb",
    builderScript: "build_L02.mjs",
    lat: 20.67704,
    lon: -103.34460,
    catedralOffsetM: [301.5, 0.0, -35.4],
    yawDeg: 90.0,
    dimensionsM: {
      widthX: 46.0,
      heightY: 24.5,
      depthZ: 94.0,
    },
    uiAccentHex: "#D8914E",
    parts: [
      "Degollado_Root",
      "Stepped_Podium_Base",
      "Portico_16_Corinthian_Columns",
      "Pediment_Apollo_Muses_Relief",
      "Main_Auditorium_Block_And_Pilasters",
      "Side_Arched_Colonnades",
      "Roof_Cornice_And_Balustrade",
      "Entrance_Bronze_Doors_And_Lanterns",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L02_teatro_degollado_neoclasico.glb:", JSON.stringify(stats));
}

buildDegollado();
