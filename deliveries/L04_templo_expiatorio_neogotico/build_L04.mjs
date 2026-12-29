#!/usr/bin/env node
/**
 * Shard Builder: L04 — Templo Expiatorio Neogótico (Guadalajara, Jalisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Adamo Boari / Ignacio Díaz Morales Neo-Gothic Basilica):
 *   - Grounded stepped stone atrium plinth & entry stairs (Y = 0.000 m)
 *   - Three deeply recessed multi-order pointed Gothic (ogival) portals with
 *     clustered jamb colonnettes, golden mosaic tympanums & steep crocketed wimperg gables
 *   - Monumental central rose window (r = 4.6 m) with 12 radial stone mullions,
 *     concentric tracery rings & warm amber backlit stained glass
 *   - Cruciform Latin-cross nave & transept with steep ribbed roofs and 6 pairs of
 *     two-tier sweeping flying buttresses bridging outer stepped piers to clerestory
 *   - Soaring 25-bell Neo-Gothic Carillon Clock Tower & openwork crocketed spire (54 m)
 *   - Forest of stepped Gothic pinnacles, steep front & transept gables, ridge cresting
 *   - Tall pointed lancet stained-glass clerestory & aisle windows with mullions
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L04_templo_expiatorio_neogotico.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

const TAU = Math.PI * 2;

function addPointedArchZ(mb, cx, ySpring, zFace, halfSpan, archH, thick, depthZ, segs, rgba, opts = {}) {
  const halfD = depthZ * 0.5;
  const zF = zFace + halfD;
  const zB = zFace - halfD;
  for (const side of [-1, 1]) {
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      // Parametric ogival pointed curve
      const x0 = cx + side * halfSpan * Math.cos(t0 * Math.PI * 0.5);
      const y0 = ySpring + archH * Math.pow(Math.sin(t0 * Math.PI * 0.5), 0.82);
      const x1 = cx + side * halfSpan * Math.cos(t1 * Math.PI * 0.5);
      const y1 = ySpring + archH * Math.pow(Math.sin(t1 * Math.PI * 0.5), 0.82);

      const ox0 = cx + side * (halfSpan + thick) * Math.cos(t0 * Math.PI * 0.5);
      const oy0 = ySpring + (archH + thick * 1.15) * Math.pow(Math.sin(t0 * Math.PI * 0.5), 0.82);
      const ox1 = cx + side * (halfSpan + thick) * Math.cos(t1 * Math.PI * 0.5);
      const oy1 = ySpring + (archH + thick * 1.15) * Math.pow(Math.sin(t1 * Math.PI * 0.5), 0.82);

      const i0F = [x0, y0, zF], o0F = [ox0, oy0, zF], o1F = [ox1, oy1, zF], i1F = [x1, y1, zF];
      const i0B = [x0, y0, zB], o0B = [ox0, oy0, zB], o1B = [ox1, oy1, zB], i1B = [x1, y1, zB];

      if (side > 0) {
        mb.addFlatQuad(i0F, o0F, o1F, i1F, rgba, opts);
        mb.addFlatQuad(o0B, i0B, i1B, o1B, rgba, opts);
        mb.addFlatQuad(o0F, o0B, o1B, o1F, shadeColor(rgba, 1.04), opts);
        mb.addFlatQuad(i0B, i0F, i1F, i1B, shadeColor(rgba, 0.78), opts);
      } else {
        mb.addFlatQuad(o0F, i0F, i1F, o1F, rgba, opts);
        mb.addFlatQuad(i0B, o0B, o1B, i1B, rgba, opts);
        mb.addFlatQuad(o0B, o0F, o1F, o1B, shadeColor(rgba, 1.04), opts);
        mb.addFlatQuad(i0F, i0B, i1B, i1F, shadeColor(rgba, 0.78), opts);
      }
    }
  }
}

function addGothicPinnacle(mb, x, y0, z, r, h, rgba) {
  mb.addBox(x, y0 + h * 0.22, z, r * 2.1, h * 0.44, r * 2.1, shadeColor(rgba, 0.94), { groundY: y0, aoStrength: 0.24 });
  mb.addLathe(x, y0 + h * 0.44, z, [
    [r * 1.32, 0.0],
    [r * 1.05, h * 0.06],
    [r * 0.55, h * 0.34],
    [r * 0.14, h * 0.54],
    [0.03, h * 0.62],
  ], 6, rgba, { groundY: y0, aoStrength: 0.18 });
  // Small crocket spheres along pinnacle spire
  for (let c = 1; c <= 3; c++) {
    const f = c / 4;
    const yy = y0 + h * (0.48 + f * 0.42);
    const rr = r * (1.0 - f * 0.72);
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4 + Math.PI / 4;
      mb.addSphere(x + rr * Math.cos(a), yy, z + rr * Math.sin(a), r * 0.18, r * 0.16, r * 0.18, 4, 6, rgba, { groundY: y0, aoStrength: 0.16 });
    }
  }
}

function buildExpiatorio() {
  const scene = new GltfSceneBuilder("L04_Templo_Expiatorio_Neogotico");

  const matStone = scene.addMaterial("Cantera_Tostada_Expiatorio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matStoneCarved = scene.addMaterial("Cantera_Traceria_Gotica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matRoof = scene.addMaterial("Teja_Pizarra_Gotica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.62,
  });
  const matBronze = scene.addMaterial("Bronce_Campanas_Expiatorio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.32,
  });
  const matStainedGlass = scene.addMaterial("Vitral_Ambar_Expiatorio", {
    baseColorFactor: [1, 0.82, 0.46, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.92, 0.50, 0.12],
  });

  const colStone = hexToLinear("#D9B796");
  const colStoneWarm = hexToLinear("#C49A74");
  const colStoneLight = hexToLinear("#E6D2BC");
  const colBronze = hexToLinear("#8A6242");
  const colGoldMosaic = hexToLinear("#D8892B");
  const colRoofDark = hexToLinear("#3A312B");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Atrium_Steps_And_Plinth (grounded strictly at Y = 0.000 m, 43 x 74 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Atrium_Steps_And_Plinth");
    const mb = grp.addPrimitive(matStoneCarved, "atrium_plinth_steps");

    mb.addBox(0.0, 0.20, 0.0, 43.0, 0.40, 74.0, colStoneWarm, { groundY: 0.0, aoStrength: 0.28 });
    mb.addBox(0.0, 0.90, -2.0, 38.6, 1.00, 66.0, colStone, { groundY: 0.0, aoStrength: 0.32 });

    // 5-tier wide front Neo-Gothic entry steps at +Z (z = +31.0 .. +36.4)
    for (let s = 0; s < 5; s++) {
      const yStep = 0.40 + s * 0.20;
      const zStep = 35.8 - s * 0.96;
      mb.addBox(0.0, yStep + 0.10, zStep, 30.0 - s * 0.6, 0.20, 1.05, shadeColor(colStoneLight, 0.96 - s * 0.012), {
        groundY: 0.0,
        aoStrength: 0.24,
      });
    }
    // Neo-Gothic octagonal stone bollards along atrium perimeter
    for (let k = -4; k <= 4; k++) {
      if (Math.abs(k) <= 1) continue;
      mb.addCylinder(k * 4.6, 0.40, 36.2, 0.34, 0.26, 1.15, 8, colStoneLight, { groundY: 0.40, aoStrength: 0.28 });
    }
    childNodes.push(scene.addNode({ name: "Atrium_Steps_And_Plinth", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Three_Pointed_Gothic_Portals (Deep recessed multi-order ogival portals)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Three_Pointed_Gothic_Portals");
    const mbStone = grp.addPrimitive(matStoneCarved, "gothic_portals_stone");
    const mbBronze = grp.addPrimitive(matBronze, "gothic_portals_doors");
    const mbMosaic = grp.addPrimitive(matStainedGlass, "gothic_tympanum_mosaics");

    const zFac = 30.8;
    // Lower front facade stone mass (Y = 1.4 .. 14.5 m)
    mbStone.addBox(0.0, 7.95, zFac - 1.2, 31.0, 13.1, 2.8, colStone, { groundY: 1.4, aoStrength: 0.34 });

    const portals = [
      { x: 0.0, halfW: 3.1, jambH: 5.8, archH: 4.5, orders: 4 },
      { x: -9.8, halfW: 2.15, jambH: 4.6, archH: 3.2, orders: 3 },
      { x: 9.8, halfW: 2.15, jambH: 4.6, archH: 3.2, orders: 3 },
    ];
    for (const p of portals) {
      // Recessed multi-order pointed archivolts + clustered jamb colonnettes
      for (let o = 0; o < p.orders; o++) {
        const zOrder = zFac + 0.15 + o * 0.48;
        const hw = p.halfW + o * 0.46;
        const ah = p.archH + o * 0.56;
        addPointedArchZ(mbStone, p.x, 1.4 + p.jambH, zOrder, hw, ah, 0.38, 0.50, 9, o % 2 === 0 ? colStoneLight : colStone, {
          groundY: 4.0,
          aoStrength: 0.28,
        });
        for (const s of [-1, 1]) {
          mbStone.addCylinder(p.x + s * (hw + 0.18), 1.4, zOrder, 0.22, 0.20, p.jambH, 10, colStoneLight, {
            groundY: 1.4,
            aoStrength: 0.32,
          });
          // Small carved capital
          mbStone.addCylinder(p.x + s * (hw + 0.18), 1.4 + p.jambH - 0.1, zOrder, 0.22, 0.34, 0.36, 8, colStoneLight, {
            groundY: 1.4,
            aoStrength: 0.24,
          });
        }
      }
      // Sculpted bronze double doors with iron hinge bands
      mbBronze.addBox(p.x, 1.4 + p.jambH * 0.46, zFac + 0.05, p.halfW * 1.88, p.jambH * 0.92, 0.34, colBronze, {
        groundY: 1.4,
        aoStrength: 0.36,
      });
      // Golden Venetian mosaic tympanum panel inside the pointed arch
      mbMosaic.addBox(p.x, 1.4 + p.jambH + p.archH * 0.38, zFac + 0.12, p.halfW * 1.45, p.archH * 0.62, 0.16, colGoldMosaic, {
        groundY: 6.0,
        aoStrength: 0.12,
      });

      // Steep triangular Gothic wimperg gable crowning each portal with crockets
      const gBaseY = 1.4 + p.jambH + p.archH * 0.45;
      const gHalf = p.halfW + p.orders * 0.48 + 0.35;
      const gPeakY = gBaseY + gHalf * 1.48;
      const steps = 10;
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const gy = gBaseY + (gPeakY - gBaseY) * f;
        const gx = gHalf * (1.0 - f);
        mbStone.addBox(p.x - gx, gy, zFac + p.orders * 0.46, 0.68, 0.56, 0.72, colStoneLight, { groundY: 8.0, aoStrength: 0.22 });
        mbStone.addBox(p.x + gx, gy, zFac + p.orders * 0.46, 0.68, 0.56, 0.72, colStoneLight, { groundY: 8.0, aoStrength: 0.22 });
      }
      // Finial fleur-de-lis at wimperg peak
      mbStone.addLathe(p.x, gPeakY + 0.2, zFac + p.orders * 0.46, [
        [0.34, 0.0],
        [0.24, 0.45],
        [0.42, 0.85],
        [0.10, 1.45],
      ], 8, colStoneLight, { groundY: gPeakY, aoStrength: 0.16 });
    }

    childNodes.push(scene.addNode({ name: "Three_Pointed_Gothic_Portals", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Rose_Window_Tracery_And_Glow (Monumental 12-spoke Gothic rose window)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rose_Window_Tracery_And_Glow");
    const mbStone = grp.addPrimitive(matStoneCarved, "rose_window_stone_tracery");
    const mbGlow = grp.addPrimitive(matStainedGlass, "rose_window_stained_glass");

    const zRose = 30.85;
    const cy = 21.8;
    const rOuter = 4.65;

    // Upper West facade wall surrounding rose window (Y = 14.5 .. 28.5 m)
    mbStone.addBox(-9.5, 21.5, zRose - 1.25, 11.5, 14.0, 2.4, colStone, { groundY: 14.0, aoStrength: 0.26 });
    mbStone.addBox(9.5, 21.5, zRose - 1.25, 11.5, 14.0, 2.4, colStone, { groundY: 14.0, aoStrength: 0.26 });
    mbStone.addBox(0.0, 15.8, zRose - 1.25, 9.8, 2.8, 2.4, colStone, { groundY: 14.0, aoStrength: 0.28 });
    mbStone.addBox(0.0, 27.6, zRose - 1.25, 9.8, 2.4, 2.4, colStone, { groundY: 25.0, aoStrength: 0.22 });

    // Concentric deeply recessed circular stone molding rings around rose window (built via swept tubes)
    for (const [rad, tubeR, zOff] of [[4.85, 0.42, 0.35], [4.35, 0.28, 0.12], [2.45, 0.16, 0.08], [0.92, 0.16, 0.12]]) {
      const pts = [];
      for (let i = 0; i <= 32; i++) {
        const a = (TAU * i) / 32;
        pts.push([rad * Math.cos(a), cy + rad * Math.sin(a), zRose + zOff]);
      }
      mbStone.addTube(pts, tubeR, 8, colStoneLight, { groundY: 16.0, aoStrength: 0.20 });
    }

    // 12 Radial Gothic stone tracery mullions + trefoil petal arches
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      mbStone.addTube([
        [0.92 * Math.cos(a), cy + 0.92 * Math.sin(a), zRose + 0.08],
        [4.35 * Math.cos(a), cy + 4.35 * Math.sin(a), zRose + 0.08],
      ], 0.12, 6, colStoneLight, { groundY: 16.0, aoStrength: 0.18 });

      // Decorative rosette ring between spokes near outer perimeter
      const aMid = a + Math.PI / 12;
      const rx = 3.45 * Math.cos(aMid);
      const ry = cy + 3.45 * Math.sin(aMid);
      const subPts = [];
      for (let j = 0; j <= 10; j++) {
        const b = (TAU * j) / 10;
        subPts.push([rx + 0.48 * Math.cos(b), ry + 0.48 * Math.sin(b), zRose + 0.10]);
      }
      mbStone.addTube(subPts, 0.075, 5, colStoneLight, { groundY: 16.0, aoStrength: 0.16 });
    }

    // Backlit glowing stained-glass polygonal disc behind tracery
    const segs = 24;
    for (let i = 0; i < segs; i++) {
      const a0 = (TAU * i) / segs;
      const a1 = (TAU * (i + 1)) / segs;
      const cCol = i % 2 === 0 ? colAmber : colGoldMosaic;
      mbGlow.addFlatQuad(
        [0.0, cy, zRose - 0.12],
        [rOuter * 0.96 * Math.cos(a0), cy + rOuter * 0.96 * Math.sin(a0), zRose - 0.12],
        [rOuter * 0.96 * Math.cos(a1), cy + rOuter * 0.96 * Math.sin(a1), zRose - 0.12],
        [0.0, cy, zRose - 0.12],
        cCol,
        { groundY: 16.0, aoStrength: 0.06 }
      );
    }

    childNodes.push(scene.addNode({ name: "Rose_Window_Tracery_And_Glow", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Nave_Transept_And_Flying_Buttresses (Cruciform basilica + 2-tier flyers!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Nave_Transept_And_Flying_Buttresses");
    const mbStone = grp.addPrimitive(matStone, "nave_transept_buttresses");
    const mbRoof = grp.addPrimitive(matRoof, "nave_steep_roofs");

    // Central high nave (x = -7.5..+7.5, z = -29..+30, Y = 1.4..27.5 m)
    mbStone.addBox(0.0, 14.45, 0.5, 15.0, 26.1, 59.0, colStone, { groundY: 1.4, aoStrength: 0.34 });
    // Lower side aisles (x = -14.8..+14.8, z = -22..+29, Y = 1.4..14.8 m)
    mbStone.addBox(0.0, 8.1, 3.5, 29.6, 13.4, 51.0, colStoneWarm, { groundY: 1.4, aoStrength: 0.36 });

    // Cruciform Transept crossing arms (x = -20.5..+20.5, z = -14..-1, Y = 1.4..27.5 m)
    mbStone.addBox(0.0, 14.45, -7.5, 41.0, 26.1, 13.0, colStone, { groundY: 1.4, aoStrength: 0.34 });

    // Steep Gothic pitched nave roof (Y = 27.5 -> 35.6 m) & transept roofs
    for (const sx of [-1, 1]) {
      mbRoof.addFlatQuad(
        [sx * 7.8, 27.4, -29.0],
        [sx * 7.8, 27.4, 30.0],
        [0.0, 35.6, 30.0],
        [0.0, 35.6, -29.0],
        colRoofDark,
        { groundY: 27.0, aoStrength: 0.18 }
      );
      // Side aisle roofs
      mbRoof.addFlatQuad(
        [sx * 15.0, 14.8, -22.0],
        [sx * 15.0, 14.8, 29.0],
        [sx * 7.5, 17.8, 29.0],
        [sx * 7.5, 17.8, -22.0],
        shadeColor(colRoofDark, 1.15),
        { groundY: 14.0, aoStrength: 0.22 }
      );
    }
    for (const sz of [-1, 1]) {
      mbRoof.addFlatQuad(
        [-20.6, 27.4, -7.5 + sz * 6.7],
        [20.6, 27.4, -7.5 + sz * 6.7],
        [20.6, 35.4, -7.5],
        [-20.6, 35.4, -7.5],
        colRoofDark,
        { groundY: 27.0, aoStrength: 0.18 }
      );
    }

    // Polygonal Neo-Gothic Apse at -Z (z = -29 .. -35.5)
    mbStone.addCylinder(0.0, 1.4, -29.0, 7.6, 7.5, 25.6, 7, colStone, { groundY: 1.4, aoStrength: 0.34 });
    mbRoof.addLathe(0.0, 27.0, -29.0, [
      [7.8, 0.0],
      [5.4, 3.2],
      [2.6, 6.2],
      [0.0, 8.4],
    ], 7, colRoofDark, { groundY: 27.0, aoStrength: 0.18 });

    // 6 pairs of dramatic Two-Tier Gothic Flying Buttresses along both Nave flanks!
    const buttressZs = [24.5, 18.2, 11.9, 5.6, -18.0, -24.5];
    for (const sx of [-1, 1]) {
      for (const bz of buttressZs) {
        // Outer stepped buttress pier at x = ±16.8
        mbStone.addBox(sx * 17.0, 5.4, bz, 2.6, 8.0, 1.75, colStoneWarm, { groundY: 1.4, aoStrength: 0.36 });
        mbStone.addBox(sx * 16.5, 13.6, bz, 2.0, 8.4, 1.45, colStone, { groundY: 1.4, aoStrength: 0.30 });
        mbStone.addBox(sx * 16.2, 20.6, bz, 1.55, 5.6, 1.25, colStoneLight, { groundY: 14.0, aoStrength: 0.24 });

        // Sweeping double-tier flying arch struts spanning from outer pier (15.6) to clerestory wall (7.5)
        for (const yFly of [16.5, 21.8]) {
          const pts = [];
          for (let i = 0; i <= 8; i++) {
            const f = i / 8;
            const fx = sx * (15.8 - 8.3 * f);
            const fy = yFly + 3.4 * f + 0.95 * Math.sin(Math.PI * f);
            pts.push([fx, fy, bz]);
          }
          mbStone.addTube(pts, 0.42, 6, colStoneLight, { groundY: 14.0, aoStrength: 0.22 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Nave_Transept_And_Flying_Buttresses", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Carillon_Tower_And_Spire (54 m Neo-Gothic 25-bell Carillon Clock Tower)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Carillon_Tower_And_Spire");
    const mbStone = grp.addPrimitive(matStoneCarved, "carillon_tower_stone");
    const mbBronze = grp.addPrimitive(matBronze, "carillon_bells_clock");
    const mbGlow = grp.addPrimitive(matStainedGlass, "carillon_clock_faces");

    // Iconic crossing/flank Neo-Gothic Carillon Tower rising at crossing center (0, 0, -7.5) to Y = 54.5 m
    const tx = 0.0;
    const tz = -7.5;

    // Square crossing tower base emerging from nave/transept intersection (Y = 26.5 -> 35.8 m)
    mbStone.addBox(tx, 31.15, tz, 11.4, 9.3, 11.4, colStone, { groundY: 26.0, aoStrength: 0.26 });
    // Corner buttresses on tower shaft
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbStone.addBox(tx + sx * 5.65, 31.5, tz + sz * 5.65, 1.35, 10.2, 1.35, colStoneLight, { groundY: 26.0, aoStrength: 0.24 });
        addGothicPinnacle(mbStone, tx + sx * 5.65, 36.6, tz + sz * 5.65, 0.65, 5.2, colStoneLight);
      }
    }

    // Illuminated 4-face Neo-Gothic Carillon Clock Stage (Y = 35.8 -> 41.2 m)
    mbStone.addBox(tx, 38.5, tz, 9.2, 5.4, 9.2, colStoneWarm, { groundY: 35.0, aoStrength: 0.24 });
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4;
      const fx = tx + 4.68 * Math.cos(a);
      const fz = tz + 4.68 * Math.sin(a);
      // Warm backlit clock dial + bronze frame ring
      mbGlow.addSphere(fx, 38.6, fz, Math.abs(Math.cos(a)) > 0.5 ? 0.16 : 1.45, 1.45, Math.abs(Math.sin(a)) > 0.5 ? 0.16 : 1.45, 8, 12, colAmber, {
        groundY: 36.0,
        aoStrength: 0.06,
      });
      mbBronze.addBox(fx + 0.12 * Math.cos(a), 38.6, fz + 0.12 * Math.sin(a), 0.18, 1.8, 0.18, colBronze, { groundY: 36.0, aoStrength: 0.16 });
    }

    // Octagonal Openwork Carillon Belfry Stage (Y = 41.2 -> 46.2 m) with hanging bronze bells
    mbStone.addCylinder(tx, 41.2, tz, 4.35, 4.25, 0.75, 8, colStoneLight, { phase: Math.PI / 8, groundY: 41.0, aoStrength: 0.20 });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      mbStone.addCylinder(tx + 3.85 * Math.cos(a), 41.95, tz + 3.85 * Math.sin(a), 0.36, 0.32, 4.4, 8, colStoneLight, { groundY: 41.0, aoStrength: 0.20 });
      // Hanging carillon bell cluster
      if (k % 2 === 0) {
        const ba = a + Math.PI / 8;
        mbBronze.addLathe(tx + 2.2 * Math.cos(ba), 42.6, tz + 2.2 * Math.sin(ba), [
          [0.52, 0.0],
          [0.36, 0.55],
          [0.24, 1.15],
          [0.10, 1.45],
        ], 10, colBronze, { groundY: 42.0, aoStrength: 0.20 });
      }
    }

    // Soaring Crocketed Neo-Gothic Octagonal Spire (Y = 46.2 -> 53.6 m) + Bronze Cross (to 55.0 m)
    mbStone.addLathe(tx, 46.2, tz, [
      [4.25, 0.0],
      [3.35, 1.8],
      [2.10, 4.1],
      [0.95, 6.2],
      [0.22, 7.4],
    ], 8, colStoneLight, { phase: Math.PI / 8, groundY: 46.0, aoStrength: 0.16 });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      mbStone.addTube([
        [tx + 4.25 * Math.cos(a), 46.2, tz + 4.25 * Math.sin(a)],
        [tx + 0.26 * Math.cos(a), 53.5, tz + 0.26 * Math.sin(a)],
      ], 0.14, 5, colStoneLight, { groundY: 46.0, aoStrength: 0.14 });
    }
    // Summit bronze cross (Y = 53.5 -> 55.0 m)
    mbBronze.addCylinder(tx, 53.5, tz, 0.10, 0.08, 1.55, 8, colBronze, { groundY: 53.0, aoStrength: 0.12 });
    mbBronze.addBox(tx, 54.45, tz, 1.15, 0.16, 0.16, colBronze, { groundY: 53.0, aoStrength: 0.12 });

    childNodes.push(scene.addNode({ name: "Carillon_Tower_And_Spire", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Gothic_Pinnacles_And_Gables (Facade gable, flanking turrets, pinnacles)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Gothic_Pinnacles_And_Gables");
    const mb = grp.addPrimitive(matStoneCarved, "gothic_pinnacles_gables");

    // Steep central Neo-Gothic front facade triangular gable (Y = 28.4 -> 39.2 m)
    const gHalf = 11.2;
    const gSteps = 14;
    for (let s = 0; s <= gSteps; s++) {
      const f = s / gSteps;
      const y = 28.5 + f * 10.6;
      const w = gHalf * 2 * (1.0 - f * 0.94);
      mb.addBox(0.0, y, 30.1, w, 0.82, 1.85, s % 2 === 0 ? colStone : colStoneLight, { groundY: 28.0, aoStrength: 0.20 });
    }
    // Front facade twin flanking octagonal Gothic spire turrets (x = ±15.2, z = +30.4, rising to Y = 38.5 m)
    for (const sx of [-1, 1]) {
      mb.addCylinder(sx * 15.4, 1.4, 30.2, 1.95, 1.75, 25.8, 8, colStone, { groundY: 1.4, aoStrength: 0.32 });
      addGothicPinnacle(mb, sx * 15.4, 27.2, 30.2, 1.55, 11.4, colStoneLight);
      // Inner facade buttress pinnacles
      addGothicPinnacle(mb, sx * 6.8, 28.0, 30.6, 0.85, 7.6, colStoneLight);
    }
    // Central gable peak pinnacle
    addGothicPinnacle(mb, 0.0, 38.8, 30.2, 0.68, 4.4, colStoneLight);

    // Pinnacles crowning all 12 outer flying buttress piers
    for (const sx of [-1, 1]) {
      for (const bz of [24.5, 18.2, 11.9, 5.6, -18.0, -24.5]) {
        addGothicPinnacle(mb, sx * 16.2, 23.4, bz, 0.72, 5.8, colStoneLight);
      }
      // Transept end gables + corner pinnacles at x = ±20.5
      addGothicPinnacle(mb, sx * 20.6, 27.2, -13.8, 0.88, 7.4, colStoneLight);
      addGothicPinnacle(mb, sx * 20.6, 27.2, -1.2, 0.88, 7.4, colStoneLight);
    }

    childNodes.push(scene.addNode({ name: "Gothic_Pinnacles_And_Gables", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Stained_Glass_Clerestory_Windows (Pointed lancet windows & tracery)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stained_Glass_Clerestory_Windows");
    const mbGlow = grp.addPrimitive(matStainedGlass, "clerestory_lancet_glass");
    const mbStone = grp.addPrimitive(matStoneCarved, "clerestory_window_mullions");

    const winZs = [27.4, 21.3, 15.0, 8.7, 2.4, -15.0, -21.2];
    for (const sx of [-1, 1]) {
      for (const wz of winZs) {
        // Upper clerestory twin pointed lancet window at x = ±7.58
        mbGlow.addBox(sx * 7.56, 22.0, wz, 0.18, 6.2, 2.6, shadeColor(colAmber, 0.84), { groundY: 18.0, aoStrength: 0.08 });
        mbStone.addBox(sx * 7.66, 22.0, wz, 0.28, 6.4, 0.24, colStoneLight, { groundY: 18.0, aoStrength: 0.20 });
        mbStone.addBox(sx * 7.66, 22.0, wz - 1.38, 0.36, 6.4, 0.30, colStoneLight, { groundY: 18.0, aoStrength: 0.20 });
        mbStone.addBox(sx * 7.66, 22.0, wz + 1.38, 0.36, 6.4, 0.30, colStoneLight, { groundY: 18.0, aoStrength: 0.20 });

        // Lower aisle lancet window at x = ±14.88
        mbGlow.addBox(sx * 14.86, 8.2, wz, 0.18, 5.4, 2.2, shadeColor(colGoldMosaic, 0.86), { groundY: 5.0, aoStrength: 0.08 });
        mbStone.addBox(sx * 14.96, 8.2, wz, 0.26, 5.6, 0.22, colStoneLight, { groundY: 5.0, aoStrength: 0.22 });
      }
      // Transept end rose windows at x = ±20.6
      mbGlow.addSphere(sx * 20.55, 20.8, -7.5, 0.22, 3.1, 3.1, 8, 12, colAmber, { groundY: 17.0, aoStrength: 0.06 });
      const ringPts = [];
      for (let i = 0; i <= 20; i++) {
        const a = (TAU * i) / 20;
        ringPts.push([sx * 20.68, 20.8 + 3.2 * Math.sin(a), -7.5 + 3.2 * Math.cos(a)]);
      }
      mbStone.addTube(ringPts, 0.28, 6, colStoneLight, { groundY: 17.0, aoStrength: 0.20 });
    }

    childNodes.push(scene.addNode({ name: "Stained_Glass_Clerestory_Windows", mesh: grp.index }));
  }

  scene.addNode({
    name: "Expiatorio_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L04",
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L04",
    title: "Templo Expiatorio Neogótico",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L04_templo_expiatorio_neogotico.glb",
    builderScript: "build_L04.mjs",
    lat: 20.67576,
    lon: -103.35920,
    catedralOffsetM: [-1216.4, 0.0, 106.3],
    yawDeg: 0.0,
    dimensionsM: {
      widthX: 44.0,
      heightY: 55.0,
      depthZ: 76.0,
    },
    uiAccentHex: "#D8914E",
    parts: [
      "Expiatorio_Root",
      "Atrium_Steps_And_Plinth",
      "Three_Pointed_Gothic_Portals",
      "Rose_Window_Tracery_And_Glow",
      "Nave_Transept_And_Flying_Buttresses",
      "Carillon_Tower_And_Spire",
      "Gothic_Pinnacles_And_Gables",
      "Stained_Glass_Clerestory_Windows",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L04_templo_expiatorio_neogotico.glb:", JSON.stringify(stats));
}

buildExpiatorio();
