#!/usr/bin/env node
/**
 * Shard Builder: L01 — Catedral Metropolitana HD (Guadalajara, Jalisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Basílica de la Asunción de María Santísima):
 *   - Grounded stepped cantera atrio platform & grand west stairs (Y = 0.000 m)
 *   - 3-aisle Renaissance basilica nave with 7 pairs of stepped buttresses,
 *     clerestory arched windows, eastern polygonal apse, and perimeter balustrades
 *   - Iconic West Facade with three deeply recessed arched Renaissance portals,
 *     paired fluted Tuscan/Corinthian columns, broken pediments, central oculus,
 *     and Baroque scrolled triangular gable crest (fronton)
 *   - Twin bell towers: rusticated square bases -> octagonal 8-arch belfry loggias
 *     with fluted columns, hanging bronze bells, and pierced balustrade galleries
 *   - Iconic twin Neo-Gothic yellow-azulejo pyramidal spires (65 m) with horizontal
 *     ceramic tile bands, 8 projecting cantera crocket ribs, gabled lucarnes & corner pinnacles
 *   - Eastern crossing octagonal drum cupola with ribbed glazed dome and 8-column lantern
 *   - Ornate bronze Latin crosses atop spires, lantern, gable + warm atrio lanterns
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L01_catedral_metropolitana_hd.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

const TAU = Math.PI * 2;

function addArchRingX(mb, xFace, cy, cz, radius, thickness, depthX, segs, rgba, opts = {}) {
  const halfD = depthX * 0.5;
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const mid = 0.5 * (a0 + a1);
    const rMid = radius + thickness * 0.5;
    const segLen = (a1 - a0) * (radius + thickness * 0.65) + 0.06;
    const y = cy + rMid * Math.sin(mid);
    const z = cz + rMid * Math.cos(mid);
    // Approximate radial voussoir with oriented flat quads
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const ri = radius;
    const ro = radius + thickness;
    const xF = xFace - halfD;
    const xB = xFace + halfD;
    const p00F = [xF, cy + ri * s0, cz + ri * c0];
    const p10F = [xF, cy + ro * s0, cz + ro * c0];
    const p11F = [xF, cy + ro * s1, cz + ro * c1];
    const p01F = [xF, cy + ri * s1, cz + ri * c1];
    const p00B = [xB, cy + ri * s0, cz + ri * c0];
    const p10B = [xB, cy + ro * s0, cz + ro * c0];
    const p11B = [xB, cy + ro * s1, cz + ro * c1];
    const p01B = [xB, cy + ri * s1, cz + ri * c1];

    // West-facing front (-X)
    mb.addFlatQuad(p00F, p10F, p11F, p01F, rgba, opts);
    // East-facing back (+X)
    mb.addFlatQuad(p10B, p00B, p01B, p11B, rgba, opts);
    // Outer extrados
    mb.addFlatQuad(p10F, p10B, p11B, p11F, shadeColor(rgba, 1.03), opts);
    // Inner intrados soffit
    mb.addFlatQuad(p00B, p00F, p01F, p01B, shadeColor(rgba, 0.78), opts);
  }
}

function addArchRingZ(mb, cx, cy, zFace, radius, thickness, depthZ, segs, rgba, opts = {}) {
  const halfD = depthZ * 0.5;
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const ri = radius;
    const ro = radius + thickness;
    const zF = zFace + halfD;
    const zB = zFace - halfD;
    const p00F = [cx + ri * c0, cy + ri * s0, zF];
    const p10F = [cx + ro * c0, cy + ro * s0, zF];
    const p11F = [cx + ro * c1, cy + ro * s1, zF];
    const p01F = [cx + ri * c1, cy + ri * s1, zF];
    const p00B = [cx + ri * c0, cy + ri * s0, zB];
    const p10B = [cx + ro * c0, cy + ro * s0, zB];
    const p11B = [cx + ro * c1, cy + ro * s1, zB];
    const p01B = [cx + ri * c1, cy + ri * s1, zB];

    mb.addFlatQuad(p00F, p10F, p11F, p01F, rgba, opts);
    mb.addFlatQuad(p10B, p00B, p01B, p11B, rgba, opts);
    mb.addFlatQuad(p10F, p10B, p11B, p11F, shadeColor(rgba, 1.03), opts);
    mb.addFlatQuad(p00B, p00F, p01F, p01B, shadeColor(rgba, 0.78), opts);
  }
}

function addClassicalColumn(mb, cx, y0, cz, r, h, rgba, flutes = 14) {
  mb.addBox(cx, y0 + 0.14, cz, r * 2.5, 0.28, r * 2.5, shadeColor(rgba, 0.92), { groundY: y0, aoStrength: 0.34 });
  mb.addLathe(cx, y0 + 0.28, cz, [
    [r * 1.24, 0.0],
    [r * 1.28, 0.10],
    [r * 1.12, 0.20],
    [r * 1.02, 0.32],
  ], 14, rgba, { groundY: y0, aoStrength: 0.30 });
  const shaftH = Math.max(0.5, h - 1.18);
  mb.addCylinder(cx, y0 + 0.60, cz, r, r * 0.87, shaftH, flutes * 2, rgba, {
    flutes,
    fluteDepth: 0.075,
    rings: 3,
    entasis: r * 0.04,
    capTop: false,
    capBottom: false,
    groundY: y0,
    aoStrength: 0.34,
  });
  const capY = y0 + 0.60 + shaftH;
  mb.addLathe(cx, capY, cz, [
    [r * 0.88, 0.0],
    [r * 0.98, 0.10],
    [r * 1.16, 0.28],
    [r * 1.34, 0.42],
  ], 14, rgba, { groundY: y0, aoStrength: 0.20 });
  mb.addBox(cx, capY + 0.50, cz, r * 2.65, 0.16, r * 2.65, shadeColor(rgba, 0.96), { groundY: y0, aoStrength: 0.20 });
}

function buildCatedral() {
  const scene = new GltfSceneBuilder("L01_Catedral_Metropolitana_HD");

  const matCanteraWarm = scene.addMaterial("Cantera_Dorada_Catedral", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Portadas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matAzulejoYellow = scene.addMaterial("Azulejo_Amarillo_Torres", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.26,
  });
  const matRoofTile = scene.addMaterial("Teja_Terracota_Catedral", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.72,
  });
  const matWoodBronze = scene.addMaterial("Madera_Bronce_Puertas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.55,
    roughnessFactor: 0.44,
  });
  const matBronze = scene.addMaterial("Bronce_Cruces_Campanas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.30,
  });
  const matAmberGlow = scene.addMaterial("Vitral_Farol_Ambar", {
    baseColorFactor: [1, 0.86, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.92, 0.52, 0.14],
  });

  const colStoneMain = hexToLinear("#D8B892");
  const colStoneWarm = hexToLinear("#C9A57C");
  const colStoneLight = hexToLinear("#E6D2B5");
  const colStoneDark = hexToLinear("#9E784E");
  const colAzulejoBright = hexToLinear("#E8B73F");
  const colAzulejoDeep = hexToLinear("#C98E24");
  const colTerracotta = hexToLinear("#A85B3C");
  const colDoor = hexToLinear("#4D3624");
  const colBronze = hexToLinear("#7E5F34");
  const colGoldBronze = hexToLinear("#C9973E");
  const colIron = hexToLinear("#3B3632");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Plinth_Atrio_Steps (grounded strictly at Y = 0.000 m, footprint 76x52 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Plinth_Atrio_Steps");
    const mb = grp.addPrimitive(matCanteraCarved, "atrio_plinth_stone");
    const mbIron = grp.addPrimitive(matWoodBronze, "atrio_railings");

    // Main perimeter stone podium slab grounded at Y = 0.000 m
    mb.addBox(0.0, 0.22, 0.0, 76.0, 0.44, 52.0, colStoneWarm, { groundY: 0.0, aoStrength: 0.28 });
    // Upper basilica platform (Y = 0.44 -> 1.24 m)
    mb.addBox(2.0, 0.84, 0.0, 68.0, 0.80, 44.0, colStoneMain, { groundY: 0.0, aoStrength: 0.30 });

    // Grand 5-step West Atrio Staircase (facing -X, x = -37.2 -> -32.0)
    for (let s = 0; s < 5; s++) {
      const yStep = 0.44 + s * 0.16;
      const xStep = -36.8 + s * 0.92;
      mb.addBox(xStep, yStep + 0.08, 0.0, 1.05, 0.16, 36.0 - s * 0.8, shadeColor(colStoneLight, 0.96 - s * 0.015), {
        groundY: 0.0,
        aoStrength: 0.24,
      });
    }
    // North & South side entry stairways
    for (const side of [-1, 1]) {
      for (let s = 0; s < 4; s++) {
        const yStep = 0.44 + s * 0.20;
        const zStep = side * (25.2 - s * 0.72);
        mb.addBox(-4.0, yStep + 0.10, zStep, 12.0 - s * 0.6, 0.20, 0.82, colStoneLight, {
          groundY: 0.0,
          aoStrength: 0.24,
        });
      }
    }

    // Perimeter carved atrio stone piers & bronze rails along west/north/south edge
    for (let k = -4; k <= 4; k++) {
      const z = k * 5.8;
      if (Math.abs(k) <= 1) continue; // open central west access
      mb.addBox(-37.2, 1.04, z, 0.85, 1.20, 0.85, colStoneLight, { groundY: 0.44, aoStrength: 0.32 });
      mb.addSphere(-37.2, 1.82, z, 0.26, 0.28, 0.26, 6, 8, colStoneLight, { groundY: 0.44, aoStrength: 0.22 });
    }
    for (const side of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        pts.push([-37.2 + i * 6.0, 1.38, side * 25.2]);
      }
      mbIron.addTube(pts, 0.055, 6, colIron, { groundY: 0.44, aoStrength: 0.25 });
      for (let i = 0; i <= 12; i++) {
        const x = -37.2 + i * 6.0;
        mb.addBox(x, 0.96, side * 25.2, 0.74, 1.04, 0.74, colStoneMain, { groundY: 0.44, aoStrength: 0.30 });
      }
    }

    childNodes.push(scene.addNode({ name: "Plinth_Atrio_Steps", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Nave_Walls_And_Buttresses (3-aisle basilica + clerestory + apse)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Nave_Walls_And_Buttresses");
    const mbStone = grp.addPrimitive(matCanteraWarm, "nave_masonry_buttresses");
    const mbRoof = grp.addPrimitive(matRoofTile, "nave_pitched_roofs");
    const mbGlow = grp.addPrimitive(matAmberGlow, "nave_clerestory_glass");

    // Main outer 3-aisle basilica body (x = -24 .. +26, z = -17.5 .. +17.5, Y = 1.24 .. 19.6 m)
    mbStone.addBox(1.0, 10.42, 0.0, 50.0, 18.36, 35.0, colStoneMain, { groundY: 1.24, aoStrength: 0.36 });

    // Lower rusticated stone dado belt around perimeter
    mbStone.addBox(1.0, 2.54, 0.0, 50.8, 2.60, 35.8, colStoneWarm, { groundY: 1.24, aoStrength: 0.38 });
    // Continuous molded cornice belt at Y = 19.6 m
    mbStone.addBox(1.0, 19.95, 0.0, 51.4, 0.85, 36.4, colStoneLight, { groundY: 18.0, aoStrength: 0.24 });

    // Elevated central nave clerestory volume (Y = 19.6 .. 25.4 m, z = -8.5 .. +8.5)
    mbStone.addBox(1.5, 22.5, 0.0, 49.0, 5.8, 17.0, shadeColor(colStoneMain, 0.98), { groundY: 19.6, aoStrength: 0.28 });
    mbStone.addBox(1.5, 25.65, 0.0, 49.8, 0.65, 17.8, colStoneLight, { groundY: 24.0, aoStrength: 0.20 });

    // Pitched nave barrel/gable roof + side aisle lean-to roofs
    for (const side of [-1, 1]) {
      mbRoof.addFlatQuad(
        [-23.2, 25.9, side * 8.6],
        [26.2, 25.9, side * 8.6],
        [26.2, 28.4, 0.0],
        [-23.2, 28.4, 0.0],
        side > 0 ? colTerracotta : shadeColor(colTerracotta, 0.96),
        { groundY: 25.0, aoStrength: 0.20 }
      );
      // Side aisle roof slope
      mbRoof.addFlatQuad(
        [-23.6, 19.9, side * 17.6],
        [25.6, 19.9, side * 17.6],
        [25.6, 21.8, side * 8.5],
        [-23.6, 21.8, side * 8.5],
        colTerracotta,
        { groundY: 19.5, aoStrength: 0.22 }
      );
    }

    // 7 pairs of stepped external masonry buttresses + arched aisle & clerestory windows
    const bayXs = [-19.5, -12.5, -5.5, 1.5, 8.5, 15.5, 22.5];
    for (const side of [-1, 1]) {
      for (let i = 0; i < bayXs.length; i++) {
        const bx = bayXs[i];
        // Stepped 3-tier buttress pier projecting outward on North/South flanks
        mbStone.addBox(bx, 5.2, side * 18.8, 1.95, 7.9, 2.7, colStoneWarm, { groundY: 1.24, aoStrength: 0.36 });
        mbStone.addBox(bx, 12.2, side * 18.4, 1.65, 6.2, 2.0, colStoneMain, { groundY: 1.24, aoStrength: 0.30 });
        mbStone.addBox(bx, 17.4, side * 18.1, 1.38, 4.4, 1.4, colStoneLight, { groundY: 1.24, aoStrength: 0.24 });
        // Buttress finial urn atop cornice
        mbStone.addLathe(bx, 20.38, side * 17.8, [
          [0.52, 0.0],
          [0.44, 0.45],
          [0.58, 0.85],
          [0.24, 1.45],
          [0.34, 1.75],
          [0.06, 2.25],
        ], 10, colStoneLight, { groundY: 20.38, aoStrength: 0.20 });

        // Between buttresses: arched aisle window & upper clerestory window
        if (i < bayXs.length - 1) {
          const wx = 0.5 * (bx + bayXs[i + 1]);
          const wz = side * 17.62;
          // Recessed aisle window jambs + archivolt
          mbStone.addBox(wx - 1.55, 10.6, wz, 0.42, 6.2, 0.52, colStoneLight, { groundY: 1.24, aoStrength: 0.26 });
          mbStone.addBox(wx + 1.55, 10.6, wz, 0.42, 6.2, 0.52, colStoneLight, { groundY: 1.24, aoStrength: 0.26 });
          mbStone.addBox(wx, 7.35, wz, 3.65, 0.36, 0.64, colStoneLight, { groundY: 1.24, aoStrength: 0.26 });
          addArchRingZ(mbStone, wx, 13.7, wz, 1.32, 0.42, 0.56, 10, colStoneLight, { groundY: 10.0, aoStrength: 0.22 });
          mbGlow.addBox(wx, 10.8, side * 17.52, 2.55, 6.4, 0.14, shadeColor(colAmber, 0.72), { groundY: 8.0, aoStrength: 0.10 });

          // Upper clerestory arched window
          const czW = side * 8.62;
          addArchRingZ(mbStone, wx, 23.0, czW, 1.15, 0.34, 0.46, 8, colStoneLight, { groundY: 20.0, aoStrength: 0.20 });
          mbGlow.addBox(wx, 22.4, side * 8.54, 2.1, 2.8, 0.12, shadeColor(colAmber, 0.78), { groundY: 20.0, aoStrength: 0.08 });
        }
      }

      // Roofline stone balustrade posts along North/South parapet
      for (let b = 0; b < 24; b++) {
        const px = -22.5 + b * 2.0;
        mbStone.addCylinder(px, 20.38, side * 17.4, 0.12, 0.14, 1.15, 6, colStoneLight, { groundY: 20.38, aoStrength: 0.20 });
      }
      mbStone.addBox(1.0, 21.62, side * 17.4, 49.0, 0.24, 0.40, colStoneLight, { groundY: 20.38, aoStrength: 0.18 });
    }

    // Eastern polygonal apse sanctuary (x = +26 .. +34)
    mbStone.addCylinder(26.5, 1.24, 0.0, 11.2, 11.0, 18.6, 8, colStoneMain, { phase: Math.PI / 8, groundY: 1.24, aoStrength: 0.34 });
    mbStone.addCylinder(26.5, 19.84, 0.0, 11.6, 11.6, 0.75, 8, colStoneLight, { phase: Math.PI / 8, groundY: 19.0, aoStrength: 0.22 });
    mbRoof.addLathe(26.5, 20.59, 0.0, [
      [11.2, 0.0],
      [8.2, 2.2],
      [4.2, 4.0],
      [0.0, 4.9],
    ], 8, colTerracotta, { phase: Math.PI / 8, groundY: 20.0, aoStrength: 0.20 });

    childNodes.push(scene.addNode({ name: "Nave_Walls_And_Buttresses", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. West_Facade_Three_Portals (Renaissance 3-portal facade + Baroque gable)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("West_Facade_Three_Portals");
    const mbStone = grp.addPrimitive(matCanteraCarved, "west_facade_stone");
    const mbDoor = grp.addPrimitive(matWoodBronze, "west_portal_doors");
    const mbGlow = grp.addPrimitive(matAmberGlow, "west_oculus_glass");

    // Main West Facade screen wall bridging between twin towers (x = -26.8 .. -24.0, z = -11.5 .. +11.5)
    mbStone.addBox(-25.4, 12.6, 0.0, 3.0, 22.8, 24.0, colStoneMain, { groundY: 1.24, aoStrength: 0.34 });
    // Horizontal classical entablature cornices dividing facade into 2 stories + gable
    mbStone.addBox(-26.3, 12.6, 0.0, 2.2, 1.15, 25.2, colStoneLight, { groundY: 10.0, aoStrength: 0.26 });
    mbStone.addBox(-26.4, 23.6, 0.0, 2.5, 1.25, 25.6, colStoneLight, { groundY: 20.0, aoStrength: 0.22 });

    // Three sculpted Renaissance portals: Central (z=0, taller) + North/South (z=±8.2)
    const portals = [
      { z: 0.0, w: 4.8, h: 7.4, colR: 0.42, colH: 9.6, pedY: 11.4 },
      { z: -8.2, w: 3.4, h: 5.8, colR: 0.34, colH: 7.9, pedY: 9.6 },
      { z: 8.2, w: 3.4, h: 5.8, colR: 0.34, colH: 7.9, pedY: 9.6 },
    ];
    for (const p of portals) {
      // Deep recessed portal surround
      mbStone.addBox(-26.6, 1.24 + p.h * 0.5, p.z - p.w * 0.56, 1.4, p.h, 0.72, colStoneWarm, { groundY: 1.24, aoStrength: 0.36 });
      mbStone.addBox(-26.6, 1.24 + p.h * 0.5, p.z + p.w * 0.56, 1.4, p.h, 0.72, colStoneWarm, { groundY: 1.24, aoStrength: 0.36 });
      // Semicircular archivolt ring facing West (-X)
      addArchRingX(mbStone, -26.85, 1.24 + p.h - p.w * 0.46, p.z, p.w * 0.46, 0.62, 1.1, 14, colStoneLight, { groundY: 4.0, aoStrength: 0.28 });

      // Coffered dark cedar & bronze-studded double doors
      mbDoor.addBox(-26.15, 1.24 + (p.h - 0.5) * 0.5, p.z, 0.35, p.h - 0.5, p.w * 0.90, colDoor, { groundY: 1.24, aoStrength: 0.38 });
      // Molded door stiles & bronze knockers
      for (const s of [-1, 1]) {
        mbDoor.addBox(-26.36, 1.24 + p.h * 0.42, p.z + s * p.w * 0.22, 0.14, p.h * 0.68, p.w * 0.32, shadeColor(colDoor, 1.2), { groundY: 1.24, aoStrength: 0.30 });
      }

      // Paired fluted flanking columns on pedestals
      for (const s of [-1, 1]) {
        const cz1 = p.z + s * (p.w * 0.66);
        const cz2 = p.z + s * (p.w * 0.66 + p.colR * 2.55);
        addClassicalColumn(mbStone, -27.55, 1.24, cz1, p.colR, p.colH, colStoneLight, 12);
        addClassicalColumn(mbStone, -27.25, 1.24, cz2, p.colR * 0.94, p.colH, colStoneMain, 12);
      }

      // Sculpted triangular broken pediment over each portal
      const halfPed = p.w * 0.98;
      const pedPeak = p.pedY + (p.z === 0 ? 2.4 : 1.75);
      for (let k = 0; k < 6; k++) {
        const t = k / 5;
        const zz = p.z - halfPed + halfPed * t;
        const yy = p.pedY + (pedPeak - p.pedY) * t;
        mbStone.addBox(-27.45, yy, zz, 1.15, 0.48, 0.72, colStoneLight, { groundY: 8.0, aoStrength: 0.24 });
        mbStone.addBox(-27.45, yy, p.z + halfPed - halfPed * t, 1.15, 0.48, 0.72, colStoneLight, { groundY: 8.0, aoStrength: 0.24 });
      }
      // Central tympanum relief medallion
      mbStone.addCylinder(-27.15, p.pedY + 0.15, p.z, 0.75, 0.75, 0.95, 12, colStoneWarm, { groundY: 8.0, aoStrength: 0.24 });
    }

    // Second-story sculpted niche triad + central choir oculus/rose window
    for (const zOff of [-6.8, 0.0, 6.8]) {
      addClassicalColumn(mbStone, -27.25, 13.2, zOff - 1.9, 0.32, 8.8, colStoneLight, 12);
      addClassicalColumn(mbStone, -27.25, 13.2, zOff + 1.9, 0.32, 8.8, colStoneLight, 12);
      addArchRingX(mbStone, -27.05, 19.6, zOff, 1.48, 0.48, 0.95, 12, colStoneLight, { groundY: 16.0, aoStrength: 0.22 });
    }
    // Central glowing choir stained-glass window
    mbGlow.addBox(-26.80, 17.6, 0.0, 0.24, 5.2, 2.8, colAmber, { groundY: 15.0, aoStrength: 0.08 });
    // Sculpted side niche statues
    for (const s of [-1, 1]) {
      mbStone.addLathe(-26.95, 14.2, s * 6.8, [
        [0.58, 0.0],
        [0.44, 0.55],
        [0.48, 2.2],
        [0.56, 3.0],
        [0.24, 3.45],
      ], 10, colStoneLight, { groundY: 14.0, aoStrength: 0.24 });
      mbStone.addSphere(-26.95, 17.95, s * 6.8, 0.28, 0.34, 0.28, 6, 8, colStoneLight, { groundY: 14.0, aoStrength: 0.20 });
    }

    // Iconic Baroque triangular stepped gable crest (Frontón Occidental, Y = 24.2 -> 31.8 m)
    const gableTiers = 9;
    for (let t = 0; t < gableTiers; t++) {
      const f = t / (gableTiers - 1);
      const gw = 21.5 * (1.0 - f * 0.86);
      const gy = 24.4 + t * 0.84;
      mbStone.addBox(-26.2, gy, 0.0, 1.85, 0.86, gw, t % 2 === 0 ? colStoneMain : colStoneLight, { groundY: 23.0, aoStrength: 0.22 });
      // Stepped baroque scroll volutes flanking each tier
      if (t < gableTiers - 1) {
        for (const s of [-1, 1]) {
          mbStone.addSphere(-26.4, gy + 0.15, s * (gw * 0.5 + 0.35), 0.52, 0.48, 0.55, 6, 8, colStoneLight, { groundY: 23.0, aoStrength: 0.20 });
        }
      }
    }
    // Central gable medallion relief of the Assumption
    mbStone.addSphere(-27.2, 27.2, 0.0, 0.55, 1.55, 1.35, 8, 12, colStoneLight, { groundY: 24.0, aoStrength: 0.18 });
    // Gable crowning stone urns
    for (const uz of [-9.5, -5.2, 5.2, 9.5]) {
      mbStone.addLathe(-26.5, 24.25, uz, [
        [0.48, 0.0],
        [0.32, 0.40],
        [0.54, 0.88],
        [0.22, 1.35],
        [0.05, 1.85],
      ], 10, colStoneLight, { groundY: 24.0, aoStrength: 0.18 });
    }

    childNodes.push(scene.addNode({ name: "West_Facade_Three_Portals", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Twin_Bell_Towers_Octagonal (Square pedestals -> Octagonal belfries + bells)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Twin_Bell_Towers_Octagonal");
    const mbStone = grp.addPrimitive(matCanteraWarm, "twin_towers_stone");
    const mbBronze = grp.addPrimitive(matBronze, "twin_towers_bells");

    const towerX = -26.5;
    for (const side of [-1, 1]) {
      const tz = side * 14.8;

      // Square lower tower pedestal (Y = 1.24 -> 24.6 m, 9.8 x 9.8 m)
      mbStone.addBox(towerX, 12.92, tz, 9.8, 23.36, 9.8, colStoneMain, { groundY: 1.24, aoStrength: 0.36 });
      // Corner rusticated pilasters on all 4 corners
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          mbStone.addBox(towerX + sx * 4.85, 12.92, tz + sz * 4.85, 1.15, 23.4, 1.15, colStoneLight, { groundY: 1.24, aoStrength: 0.30 });
        }
      }
      // Horizontal cornice belts on square shaft
      for (const cy of [8.2, 15.8, 24.4]) {
        mbStone.addBox(towerX, cy, tz, 11.1, 0.92, 11.1, colStoneLight, { groundY: cy - 2.0, aoStrength: 0.24 });
      }
      // Square gallery balustrade at Y = 24.85 -> 26.2 m
      for (let b = -4; b <= 4; b++) {
        const off = b * 1.18;
        mbStone.addCylinder(towerX + off, 24.86, tz - 5.1, 0.12, 0.14, 1.25, 6, colStoneLight, { groundY: 24.8, aoStrength: 0.20 });
        mbStone.addCylinder(towerX + off, 24.86, tz + 5.1, 0.12, 0.14, 1.25, 6, colStoneLight, { groundY: 24.8, aoStrength: 0.20 });
        mbStone.addCylinder(towerX - 5.1, 24.86, tz + off, 0.12, 0.14, 1.25, 6, colStoneLight, { groundY: 24.8, aoStrength: 0.20 });
        mbStone.addCylinder(towerX + 5.1, 24.86, tz + off, 0.12, 0.14, 1.25, 6, colStoneLight, { groundY: 24.8, aoStrength: 0.20 });
      }
      mbStone.addRing(towerX, 26.05, tz, 4.75, 5.45, 0.28, 4, colStoneLight, { phase: Math.PI / 4, groundY: 24.8, aoStrength: 0.20 });

      // Octagonal Transition Base Drum (Y = 24.8 -> 28.4 m)
      mbStone.addCylinder(towerX, 24.8, tz, 4.85, 4.65, 3.6, 8, colStoneWarm, { phase: Math.PI / 8, groundY: 24.8, aoStrength: 0.28 });
      mbStone.addCylinder(towerX, 28.4, tz, 5.10, 5.10, 0.65, 8, colStoneLight, { phase: Math.PI / 8, groundY: 28.0, aoStrength: 0.22 });

      // Open Octagonal Belfry Loggia (Y = 29.05 -> 38.6 m): 8 fluted piers + central core + hanging bronze bells
      const rBelfry = 4.25;
      mbStone.addCylinder(towerX, 29.05, tz, 1.85, 1.65, 9.2, 8, shadeColor(colStoneDark, 0.85), { phase: Math.PI / 8, groundY: 29.0, aoStrength: 0.35 });
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8 + Math.PI / 8;
        const px = towerX + rBelfry * Math.cos(a);
        const pz = tz + rBelfry * Math.sin(a);
        addClassicalColumn(mbStone, px, 29.05, pz, 0.44, 8.2, colStoneLight, 10);

        // Arch lintel & balustrade between adjacent belfry columns
        const aMid = a + Math.PI / 8;
        const ax = towerX + rBelfry * 0.94 * Math.cos(aMid);
        const az = tz + rBelfry * 0.94 * Math.sin(aMid);
        mbStone.addBox(ax, 36.8, az, 0.72, 1.45, 2.75, colStoneLight, { yaw: -aMid, groundY: 35.0, aoStrength: 0.24 });

        // Sculpted bronze bell hanging in every other belfry bay (4 bells per tower = 8 bells!)
        if (k % 2 === 0) {
          const bx = towerX + 2.85 * Math.cos(aMid);
          const bz = tz + 2.85 * Math.sin(aMid);
          mbBronze.addLathe(bx, 31.8, bz, [
            [0.72, 0.0],
            [0.64, 0.22],
            [0.44, 0.75],
            [0.36, 1.35],
            [0.20, 1.68],
            [0.10, 1.90],
          ], 14, colBronze, { groundY: 31.0, aoStrength: 0.24 });
          // Bell yoke timber
          mbBronze.addBox(bx, 33.85, bz, 0.36, 0.36, 1.25, colGoldBronze, { yaw: -aMid, groundY: 33.0, aoStrength: 0.20 });
        }
      }

      // Upper octagonal belfry entablature cornice & pierced crown gallery (Y = 37.3 -> 39.4 m)
      mbStone.addLathe(towerX, 37.25, tz, [
        [4.55, 0.0],
        [4.95, 0.45],
        [5.35, 1.10],
        [5.35, 1.55],
        [4.55, 1.85],
        [0.0, 1.85],
      ], 8, colStoneLight, { phase: Math.PI / 8, groundY: 37.0, aoStrength: 0.22 });
    }

    childNodes.push(scene.addNode({ name: "Twin_Bell_Towers_Octagonal", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Twin_Yellow_Azulejo_Spires (Iconic 65 m yellow-tiled pyramidal spires!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Twin_Yellow_Azulejo_Spires");
    const mbAzulejo = grp.addPrimitive(matAzulejoYellow, "azulejo_yellow_spire_tiles");
    const mbStone = grp.addPrimitive(matCanteraCarved, "spire_stone_ribs_crockets");

    const towerX = -26.5;
    for (const side of [-1, 1]) {
      const tz = side * 14.8;
      const baseY = 39.1;
      const spireH = 22.4; // reaches Y = 61.5 m (cross brings it to 65.5 m)

      // Stepped yellow-and-gold azulejo faceted 8-sided pyramidal spire (14 chevron/tile tiers)
      const tiers = 14;
      for (let t = 0; t < tiers; t++) {
        const f0 = t / tiers;
        const f1 = (t + 1) / tiers;
        // Slight graceful Neo-Gothic concave profile
        const r0 = 3.95 * Math.pow(1.0 - f0, 1.08) + 0.22 * f0;
        const r1 = 3.95 * Math.pow(1.0 - f1, 1.08) + 0.22 * f1;
        const y0 = baseY + spireH * f0;
        const y1 = baseY + spireH * f1;
        const tileCol = t % 2 === 0 ? colAzulejoBright : colAzulejoDeep;
        mbAzulejo.addCylinder(towerX, y0, tz, r0, r1, y1 - y0, 8, tileCol, {
          phase: Math.PI / 8,
          capTop: t === tiers - 1,
          capBottom: t === 0,
          groundY: baseY,
          aoStrength: 0.16,
        });
      }

      // 8 Projecting cantera stone corner ribs studded with Neo-Gothic crockets + base lucarnes & pinnacles
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8 + Math.PI / 8;
        const ca = Math.cos(a);
        const sa = Math.sin(a);

        // Swept corner stone rib from spire base to finial collar
        const ribPts = [];
        for (let s = 0; s <= 12; s++) {
          const f = s / 12;
          const r = (3.98 * Math.pow(1.0 - f, 1.08) + 0.24 * f) * 1.02;
          ribPts.push([towerX + r * ca, baseY + spireH * f, tz + r * sa]);
        }
        mbStone.addTube(ribPts, 0.16, 5, colStoneLight, { groundY: baseY, aoStrength: 0.18 });

        // Carved stone crocket buds climbing up each rib
        for (let c = 1; c <= 9; c++) {
          const f = c / 10.2;
          const r = (4.10 * Math.pow(1.0 - f, 1.08) + 0.28 * f);
          const cy = baseY + spireH * f;
          mbStone.addSphere(towerX + r * ca, cy, tz + r * sa, 0.22 * (1 - f * 0.45), 0.18 * (1 - f * 0.45), 0.22 * (1 - f * 0.45), 5, 6, colStoneLight, {
            groundY: baseY,
            aoStrength: 0.16,
          });
        }

        // Corner Neo-Gothic needle pinnacle guarding the spire base
        const pinR = 4.78;
        const px = towerX + pinR * ca;
        const pz = tz + pinR * sa;
        mbStone.addLathe(px, baseY - 0.1, pz, [
          [0.52, 0.0],
          [0.44, 1.6],
          [0.54, 1.85],
          [0.34, 2.2],
          [0.16, 4.4],
          [0.03, 6.2],
        ], 6, colStoneLight, { groundY: baseY, aoStrength: 0.20 });

        // Gabled Neo-Gothic lucarne dormer at spire base faces
        const aMid = a + Math.PI / 8;
        const lx = towerX + 4.02 * Math.cos(aMid);
        const lz = tz + 4.02 * Math.sin(aMid);
        mbStone.addBox(lx, baseY + 1.4, lz, 0.72, 2.7, 1.55, colStoneMain, { yaw: -aMid, groundY: baseY, aoStrength: 0.22 });
        mbStone.addLathe(lx, baseY + 2.75, lz, [
          [0.72, 0.0],
          [0.38, 0.95],
          [0.04, 1.95],
        ], 4, colStoneLight, { phase: -aMid + Math.PI / 4, groundY: baseY, aoStrength: 0.18 });
      }

      // Spire apex stone crown ring at Y = 61.4 m
      mbStone.addLathe(towerX, baseY + spireH - 0.2, tz, [
        [0.48, 0.0],
        [0.64, 0.35],
        [0.44, 0.80],
        [0.28, 1.15],
      ], 10, colStoneLight, { groundY: baseY, aoStrength: 0.14 });
    }

    childNodes.push(scene.addNode({ name: "Twin_Yellow_Azulejo_Spires", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Central_Cupola_And_Lantern (Crossing drum + ribbed glazed dome + lantern)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Cupola_And_Lantern");
    const mbStone = grp.addPrimitive(matCanteraWarm, "cupola_drum_lantern");
    const mbDome = grp.addPrimitive(matAzulejoYellow, "cupola_glazed_dome");
    const mbGlow = grp.addPrimitive(matAmberGlow, "cupola_window_glow");

    const cx = 11.5;
    const baseY = 23.0;

    // Square pendentive base rising above nave roof (Y = 23.0 -> 26.8 m)
    mbStone.addBox(cx, 24.9, 0.0, 14.4, 3.8, 14.4, colStoneWarm, { groundY: 23.0, aoStrength: 0.26 });

    // Octagonal windowed drum (Y = 26.8 -> 33.4 m)
    mbStone.addCylinder(cx, 26.8, 0.0, 6.75, 6.65, 6.6, 8, colStoneMain, { phase: Math.PI / 8, groundY: 26.8, aoStrength: 0.24 });
    mbStone.addLathe(cx, 33.2, 0.0, [
      [6.65, 0.0],
      [7.15, 0.35],
      [7.25, 0.85],
      [6.55, 1.05],
    ], 8, colStoneLight, { phase: Math.PI / 8, groundY: 32.0, aoStrength: 0.20 });

    // Paired pilasters & arched drum windows around the 8 faces
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      const px = cx + 6.75 * Math.cos(a);
      const pz = 6.75 * Math.sin(a);
      addClassicalColumn(mbStone, px, 26.8, pz, 0.34, 6.3, colStoneLight, 10);

      const aMid = a + Math.PI / 8;
      const wx = cx + 6.32 * Math.cos(aMid);
      const wz = 6.32 * Math.sin(aMid);
      mbGlow.addBox(wx, 30.2, wz, 0.22, 3.6, 1.9, shadeColor(colAmber, 0.82), { yaw: -aMid, groundY: 28.0, aoStrength: 0.08 });
    }

    // Glazed yellow-ochre hemispherical-ogival dome (Y = 34.1 -> 41.2 m)
    const domeProf = [];
    for (let i = 0; i <= 12; i++) {
      const th = (Math.PI * 0.5 * i) / 12;
      const r = 6.35 * Math.cos(th) * (1.0 - 0.12 * Math.sin(th));
      const y = 7.1 * Math.sin(th);
      domeProf.push([Math.max(1.35, r), y]);
    }
    mbDome.addLathe(cx, 34.1, 0.0, domeProf, 24, colAzulejoBright, { groundY: 34.0, aoStrength: 0.18 });

    // 8 stone meridian ribs curving over the dome
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      const pts = domeProf.map(([r, y]) => [cx + (r + 0.14) * Math.cos(a), 34.1 + y, (r + 0.14) * Math.sin(a)]);
      mbStone.addTube(pts, 0.18, 5, colStoneLight, { groundY: 34.0, aoStrength: 0.18 });
    }

    // 8-column cupola lantern (Y = 41.0 -> 45.8 m)
    mbStone.addCylinder(cx, 41.0, 0.0, 1.75, 1.75, 0.55, 8, colStoneLight, { groundY: 41.0, aoStrength: 0.16 });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mbStone.addCylinder(cx + 1.42 * Math.cos(a), 41.55, 1.42 * Math.sin(a), 0.16, 0.14, 2.7, 8, colStoneLight, { groundY: 41.0, aoStrength: 0.16 });
    }
    mbGlow.addCylinder(cx, 41.65, 0.0, 1.05, 1.05, 2.45, 8, colAmber, { groundY: 41.0, aoStrength: 0.06 });
    mbDome.addLathe(cx, 44.25, 0.0, [
      [1.72, 0.0],
      [1.45, 0.65],
      [0.85, 1.25],
      [0.15, 1.75],
    ], 12, colAzulejoDeep, { groundY: 44.0, aoStrength: 0.14 });

    childNodes.push(scene.addNode({ name: "Central_Cupola_And_Lantern", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Bronze_Crosses_And_Finials (Twin spire crosses + cupola + gable + lanterns)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Bronze_Crosses_And_Finials");
    const mbBronze = grp.addPrimitive(matBronze, "bronze_crosses_finials");
    const mbGlow = grp.addPrimitive(matAmberGlow, "atrio_warm_lanterns");

    const addOrnateCross = (x, yBase, z, scale) => {
      // Orb base
      mbBronze.addSphere(x, yBase + 0.35 * scale, z, 0.34 * scale, 0.34 * scale, 0.34 * scale, 8, 12, colGoldBronze, { groundY: yBase, aoStrength: 0.14 });
      // Vertical shaft
      mbBronze.addCylinder(x, yBase + 0.55 * scale, z, 0.11 * scale, 0.08 * scale, 3.1 * scale, 8, colBronze, { groundY: yBase, aoStrength: 0.14 });
      // Crossbar
      mbBronze.addBox(x, yBase + 2.55 * scale, z, 0.22 * scale, 0.22 * scale, 2.1 * scale, colBronze, { groundY: yBase, aoStrength: 0.14 });
      // Trefoil gilded terminals
      mbBronze.addSphere(x, yBase + 3.72 * scale, z, 0.18 * scale, 0.18 * scale, 0.18 * scale, 6, 8, colGoldBronze, { groundY: yBase, aoStrength: 0.12 });
      for (const s of [-1, 1]) {
        mbBronze.addSphere(x, yBase + 2.55 * scale, z + s * 1.12 * scale, 0.16 * scale, 0.16 * scale, 0.16 * scale, 6, 8, colGoldBronze, { groundY: yBase, aoStrength: 0.12 });
      }
      // Diagonal sunburst rays at cross junction
      for (const s of [-1, 1]) {
        mbBronze.addTube([
          [x, yBase + 2.55 * scale, z],
          [x, yBase + 3.15 * scale, z + s * 0.62 * scale],
        ], 0.04 * scale, 5, colGoldBronze, { groundY: yBase, aoStrength: 0.12 });
        mbBronze.addTube([
          [x, yBase + 2.55 * scale, z],
          [x, yBase + 1.95 * scale, z + s * 0.62 * scale],
        ], 0.04 * scale, 5, colGoldBronze, { groundY: yBase, aoStrength: 0.12 });
      }
    };

    // Twin iconic spire crosses (reaching Y ~ 65.5 m!)
    addOrnateCross(-26.5, 62.1, -14.8, 0.92);
    addOrnateCross(-26.5, 62.1, 14.8, 0.92);
    // Central dome lantern cross (Y ~ 48.2 m)
    addOrnateCross(11.5, 45.9, 0.0, 0.65);
    // West Baroque gable apex cross (Y ~ 34.4 m)
    addOrnateCross(-26.2, 31.8, 0.0, 0.62);

    // 6 Warm evening colonial bronze lanterns flanking the West Atrio approach
    for (const lz of [-18.5, -9.8, -4.4, 4.4, 9.8, 18.5]) {
      const lx = -34.2;
      mbBronze.addLathe(lx, 1.24, lz, [
        [0.28, 0.0],
        [0.20, 0.45],
        [0.10, 1.2],
        [0.07, 4.1],
        [0.22, 4.25],
      ], 8, colIron, { groundY: 1.24, aoStrength: 0.28 });
      mbGlow.addCylinder(lx, 5.49, lz, 0.16, 0.22, 0.52, 6, colAmber, { groundY: 5.0, aoStrength: 0.05 });
      mbBronze.addLathe(lx, 6.01, lz, [
        [0.28, 0.0],
        [0.14, 0.18],
        [0.02, 0.40],
      ], 6, colIron, { groundY: 5.0, aoStrength: 0.15 });
    }

    childNodes.push(scene.addNode({ name: "Bronze_Crosses_And_Finials", mesh: grp.index }));
  }

  scene.addNode({
    name: "Catedral_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L01",
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L01",
    title: "Catedral Metropolitana HD",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L01_catedral_metropolitana_hd.glb",
    builderScript: "build_L01.mjs",
    lat: 20.67672,
    lon: -103.34750,
    catedralOffsetM: [0.0, 0.0, 0.0],
    yawDeg: 0.0,
    dimensionsM: {
      widthX: 78.0,
      heightY: 66.0,
      depthZ: 54.0,
    },
    uiAccentHex: "#FF6B00",
    parts: [
      "Catedral_Root",
      "Plinth_Atrio_Steps",
      "Nave_Walls_And_Buttresses",
      "West_Facade_Three_Portals",
      "Twin_Bell_Towers_Octagonal",
      "Twin_Yellow_Azulejo_Spires",
      "Central_Cupola_And_Lantern",
      "Bronze_Crosses_And_Finials",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L01_catedral_metropolitana_hd.glb:", JSON.stringify(stats));
}

buildCatedral();
