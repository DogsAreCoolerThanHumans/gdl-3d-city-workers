#!/usr/bin/env node
/**
 * Wave-6 Landmark Shard Builder: L94
 * Palacio Municipal de Guadalajara Arcada (Av. Hidalgo, Centro Historico)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  clamp,
  hexToLinear,
  shadeColor,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "L94";
const BUILDER_NAME = "build_L94.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Hidalgo";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : raw.shards ?? [];
  const entry = items.find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
      }
      return current;
    },
  };
}

function buildL94() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L94_Palacio_Municipal_de_Guadalajara_Arcada");

  // Warm Zero-Blue Centro Historico PBR Materials
  const matCanteraLight = scene.addMaterial("Cantera_Dorada_Palacio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Molduras", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Teja_Azotea", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matBasaltIron = scene.addMaterial("Recinto_Y_Herreria_Forjada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.38,
  });
  const matPlazaStone = scene.addMaterial("Cantera_Piso_Plaza_Banqueta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matTimber = scene.addMaterial("Madera_Parota_Porton_Bancas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Ventanales", {
    baseColorFactor: [0.36, 0.28, 0.20, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matBronze = scene.addMaterial("Bronce_Patina_Cupula_Faroles", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
  });
  const matBotanical = scene.addMaterial("Laurel_Plaza_Guadalajara", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmEmissive = scene.addMaterial("Luminarias_Ambar_OLED", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.58, 0.16],
    doubleSided: true,
  });

  // Exact WORK_QUEUE palette + harmonious warm shades (zero cool-blue/cyan)
  const colCanteraLight = hexToLinear("#DFC5A2");
  const colCanteraMid = hexToLinear("#C9A173");
  const colTerracotta = hexToLinear("#8E4B32");
  const colDarkStone = hexToLinear("#3A3632");
  const colJadeLeaf = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colAccent = hexToLinear("#D8914E");
  const colCanteraIvory = shadeColor(colCanteraLight, 1.06);
  const colCanteraShadow = shadeColor(colCanteraMid, 0.82);
  const colCurbBasalt = shadeColor(colDarkStone, 1.18);
  const colAsphalt = shadeColor(colDarkStone, 0.86);
  const colWood = shadeColor(colTerracotta, 0.78);
  const colBronze = shadeColor(colAccent, 0.90);
  const colTrunk = hexToLinear("#5C3D28");
  const colLeafLight = shadeColor(colJadeLeaf, 1.24);
  const colOrangeTactile = hexToLinear("#FF6B00");

  // Spatial dimensions matching 54m (X) x 18m (Y) x 46m (Z)
  // Street front aligns to +Z (Av. Hidalgo, streetFrontAzimuthDeg = 0)
  const parcelW = 54.0; // X: -27..+27
  const parcelD = 46.0; // Z: -23..+23
  const sidewalkY = 0.16;
  const plinthY = 0.48;
  const bldgW = 43.2; // 9 bays * 4.8m
  const bldgD = 31.2; // inner mass centered at Z = 0 -> Z: -15.6..+15.6
  const frontArcadeZ = 16.4; // outer arcade centerline
  const frontFacadeZ = 14.0; // recessed inner wall behind portales
  const groundH = 5.6; // ground story ceiling Y = plinthY + 5.6 = 6.08
  const upperY0 = plinthY + 6.0; // 6.48
  const upperH = 5.4; // upper floor Y: 6.48..11.88
  const roofY = upperY0 + upperH + 0.36; // 12.24

  const childNodes = [];
  const partNames = [];

  function registerPart(name, grp) {
    const idx = scene.addNode({ name, mesh: grp.index });
    childNodes.push(idx);
    partNames.push(name);
    return idx;
  }

  // Helper for wrought-iron balcony balustrade
  function addBalcony(poolStone, poolIron, cx, y0, cz, w, d, yaw = 0) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

    const mbS = poolStone.get(256);
    mbS.addBox(cx, y0 - 0.11, cz, w, 0.22, d, colCanteraLight, { yaw, groundY: plinthY });
    mbS.addBox(cx, y0 - 0.26, cz, w * 0.94, 0.10, d * 0.90, colCanteraShadow, { yaw, groundY: plinthY });

    // Supporting stone corbel brackets
    const nCorbels = w > 4.0 ? 4 : 2;
    for (let i = 0; i < nCorbels; i++) {
      const lx = nCorbels === 2 ? (i === 0 ? -w * 0.34 : w * 0.34) : -w * 0.38 + (i * w * 0.76) / (nCorbels - 1);
      const p1 = xf(lx, -0.44, -d * 0.24);
      const p2 = xf(lx, -0.66, -d * 0.36);
      mbS.addBox(p1[0], p1[1], p1[2], 0.22, 0.26, d * 0.48, colCanteraMid, { yaw, groundY: plinthY });
      mbS.addBox(p2[0], p2[1], p2[2], 0.18, 0.22, d * 0.28, colCanteraShadow, { yaw, groundY: plinthY });
    }

    // Wrought-iron top/bottom rails and vertical pickets
    const mbI = poolIron.get(1600);
    const railH = 0.98;
    const fTop = xf(0, railH, d * 0.44);
    const fBot = xf(0, 0.10, d * 0.44);
    mbI.addBox(fTop[0], fTop[1], fTop[2], w - 0.08, 0.055, 0.055, colDarkStone, { yaw, groundY: y0 });
    mbI.addBox(fBot[0], fBot[1], fBot[2], w - 0.08, 0.045, 0.045, colDarkStone, { yaw, groundY: y0 });

    const count = Math.max(8, Math.round(w / 0.18));
    for (let i = 0; i <= count; i++) {
      const lx = -w * 0.46 + (i * w * 0.92) / count;
      const p = xf(lx, 0.10, d * 0.44);
      mbI.addCylinder(p[0], p[1], p[2], 0.018, 0.018, railH - 0.12, 6, colDarkStone, {
        groundY: y0,
        capBottom: false,
      });
    }
    // Side returns
    for (const sx of [-1, 1]) {
      const sTop = xf(sx * (w * 0.46), railH, 0);
      const sBot = xf(sx * (w * 0.46), 0.10, 0);
      mbI.addBox(sTop[0], sTop[1], sTop[2], 0.055, 0.055, d * 0.92, colDarkStone, { yaw, groundY: y0 });
      mbI.addBox(sBot[0], sBot[1], sBot[2], 0.045, 0.045, d * 0.92, colDarkStone, { yaw, groundY: y0 });
      const nSide = Math.max(3, Math.round(d / 0.22));
      for (let j = 1; j < nSide; j++) {
        const lz = -d * 0.40 + (j * d * 0.80) / nSide;
        const ps = xf(sx * (w * 0.46), 0.10, lz);
        mbI.addCylinder(ps[0], ps[1], ps[2], 0.018, 0.018, railH - 0.12, 6, colDarkStone, {
          groundY: y0,
          capBottom: false,
        });
      }
    }
  }

  // Helper for sculpted window + recessed glazing + mullions
  function addWindowBay(poolFrame, poolGlass, poolGlow, cx, y0, cz, w, h, yaw = 0, opts = {}) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

    const mbF = poolFrame.get(400);
    const mbG = poolGlass.get(120);
    const mbE = poolGlow.get(120);
    const frameT = 0.14;
    const frameD = 0.28;
    const hasArchTop = Boolean(opts.arched);
    const glassZ = -0.10;

    // Jambs & sill
    const lJ = xf(-w * 0.5 + frameT * 0.5, h * 0.5, 0);
    const rJ = xf(w * 0.5 - frameT * 0.5, h * 0.5, 0);
    const sill = xf(0, 0.08, 0.08);
    mbF.addBox(lJ[0], lJ[1], lJ[2], frameT, h, frameD, colCanteraLight, { yaw, groundY: plinthY });
    mbF.addBox(rJ[0], rJ[1], rJ[2], frameT, h, frameD, colCanteraLight, { yaw, groundY: plinthY });
    mbF.addBox(sill[0], sill[1], sill[2], w + 0.22, 0.16, frameD + 0.16, colCanteraIvory, { yaw, groundY: plinthY });

    // Top lintel or arch header
    if (hasArchTop) {
      mbF.addArch(cx, y0 + h - w * 0.5, cz, w + 0.24, w * 0.56, frameD + 0.06, 0.20, 12, colCanteraLight, {
        yaw,
        spandrel: false,
        keystone: true,
        groundY: plinthY,
      });
    } else {
      const lint = xf(0, h + 0.10, 0.06);
      mbF.addBox(lint[0], lint[1], lint[2], w + 0.26, 0.22, frameD + 0.12, colCanteraIvory, { yaw, groundY: plinthY });
      // Classical pediment hood on upper piano nobile windows
      if (opts.pediment) {
        const cap = xf(0, h + 0.30, 0.12);
        mbF.addBox(cap[0], cap[1], cap[2], w + 0.44, 0.12, frameD + 0.26, colCanteraLight, { yaw, groundY: plinthY });
        const triL = xf(-w * 0.58, h + 0.36, 0.10);
        const triR = xf(w * 0.58, h + 0.36, 0.10);
        const triPeak = xf(0, h + 0.72, 0.10);
        const triLB = xf(-w * 0.58, h + 0.36, -0.04);
        const triRB = xf(w * 0.58, h + 0.36, -0.04);
        const triPeakB = xf(0, h + 0.72, -0.04);
        mbF.addFlatQuad(triL, triR, triPeak, triPeak, colCanteraIvory, { yaw, groundY: plinthY });
        mbF.addFlatQuad(triRB, triLB, triPeakB, triPeakB, colCanteraShadow, { yaw, groundY: plinthY });
        mbF.addFlatQuad(triL, triPeak, triPeakB, triLB, colCanteraMid, { yaw, groundY: plinthY });
        mbF.addFlatQuad(triPeak, triR, triRB, triPeakB, colCanteraMid, { yaw, groundY: plinthY });
      }
    }

    // Recessed warm glass pane + wood/bronze mullions
    const glassH = Math.max(0.4, h - 0.16);
    const gp = xf(0, 0.16 + glassH * 0.5, glassZ);
    mbG.addBox(gp[0], gp[1], gp[2], w - frameT * 2, glassH, 0.05, colDarkStone, { yaw, groundY: plinthY });

    // Subtle warm backlit glow strip inside glazing (night-ready)
    if (opts.warmGlow) {
      const ep = xf(0, 0.16 + glassH * 0.46, glassZ - 0.05);
      mbE.addBox(ep[0], ep[1], ep[2], w - frameT * 2.4, glassH * 0.78, 0.02, colAmber, {
        yaw,
        aoStrength: 0.05,
      });
    }

    // Vertical & horizontal mullions
    const mv = xf(0, 0.16 + glassH * 0.5, glassZ + 0.04);
    mbF.addBox(mv[0], mv[1], mv[2], 0.06, glassH, 0.06, colWood, { yaw, groundY: plinthY });
    for (let r = 1; r <= 3; r++) {
      const mh = xf(0, 0.16 + (glassH * r) / 4, glassZ + 0.04);
      mbF.addBox(mh[0], mh[1], mh[2], w - frameT * 2, 0.05, 0.06, colWood, { yaw, groundY: plinthY });
    }
  }

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (Y = 0.000 base, 0.16m raised banqueta, tactile ramps, stepped podium)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolBase = createPrimPool(grp, matPlazaStone, "plaza_stone_pavers");
    const poolCurb = createPrimPool(grp, matBasaltIron, "plaza_curbs_apron");
    const poolTact = createPrimPool(grp, matWarmEmissive, "plaza_tactile_ramps");

    // Strict Y = 0.0000 street/apron base slab (54m x 46m)
    const mbBase = poolBase.get(2000);
    mbBase.addBox(0, 0.02, 0, parcelW, 0.04, parcelD, colAsphalt, { groundY: 0.0 });

    // Raised 0.16m continuous sidewalk / plaza deck (52.4m x 44.4m) with stone joint strips
    mbBase.addBox(0, 0.10, 0, 52.4, 0.12, 44.4, colCanteraMid, { groundY: 0.0 });

    // Alternating light/warm plaza stone paver pattern
    const tileCols = 20;
    const tileRows = 16;
    const tileW = 50.0 / tileCols;
    const tileD = 42.0 / tileRows;
    for (let r = 0; r < tileRows; r++) {
      const tz = -21.0 + (r + 0.5) * tileD;
      for (let c = 0; c < tileCols; c++) {
        const tx = -25.0 + (c + 0.5) * tileW;
        // Skip interior directly under building footprint to avoid hidden waste
        if (Math.abs(tx) < 19.5 && Math.abs(tz) < 12.5) continue;
        const p = poolBase.get(32);
        const col = (r + c) % 2 === 0 ? colCanteraLight : shadeColor(colCanteraMid, 0.94);
        p.addBox(tx, sidewalkY + 0.006, tz, tileW - 0.06, 0.012, tileD - 0.06, col, {
          groundY: 0.0,
          skipBottom: true,
        });
      }
    }

    // Beveled 0.16m perimeter recinto curbs (leaving clean corner ADA ramp openings)
    const mbC = poolCurb.get(1024);
    mbC.addBox(0, 0.08, 22.12, 46.8, 0.16, 0.24, colCurbBasalt, { groundY: 0.0 }); // +Z Av. Hidalgo curb
    mbC.addBox(0, 0.08, -22.12, 46.8, 0.16, 0.24, colCurbBasalt, { groundY: 0.0 }); // -Z rear curb
    mbC.addBox(26.12, 0.08, 0, 0.24, 0.16, 38.8, colCurbBasalt, { groundY: 0.0 }); // +X east curb
    mbC.addBox(-26.12, 0.08, 0, 0.24, 0.16, 38.8, colCurbBasalt, { groundY: 0.0 }); // -X west curb

    // Subtle stone crosswalk stripes on Av. Hidalgo (+Z apron)
    for (let i = -3; i <= 3; i++) {
      mbBase.addBox(i * 1.1, 0.046, 22.62, 0.56, 0.012, 0.65, colCanteraIvory, { groundY: 0.0 });
    }

    // 4 Corner ADA wheelchair tactile ramps with raised amber warning domes
    const mbT = poolTact.get(4096);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const rx = sx * 24.8;
        const rz = sz * 20.8;
        mbBase.addBox(rx, 0.095, rz, 2.2, 0.09, 2.2, colCanteraLight, { groundY: 0.0 });
        mbT.addBox(rx, 0.145, rz, 1.5, 0.02, 1.5, colAmber, { groundY: 0.0, aoStrength: 0.05 });
        for (let ix = -2; ix <= 2; ix++) {
          for (let iz = -2; iz <= 2; iz++) {
            mbT.addCylinder(rx + ix * 0.26, 0.155, rz + iz * 0.26, 0.036, 0.022, 0.022, 8, colOrangeTactile, {
              groundY: 0.14,
              capBottom: false,
            });
          }
        }
      }
    }

    // Stepped podium plinth rising from Y=0.16 to Y=0.48 under the palace footprint (45.2m x 36.2m)
    mbBase.addBox(0, 0.24, 0, 45.8, 0.16, 36.6, colCanteraShadow, { groundY: 0.0 });
    mbBase.addBox(0, 0.40, 0, 44.8, 0.16, 35.6, colCanteraLight, { groundY: 0.0 });

    // Front (+Z) grand approach steps flanking the central portal ramp (X: -20..+20, Z: 17.8..19.0)
    mbBase.addBox(0, 0.24, 18.45, 16.0, 0.16, 0.85, colCanteraIvory, { groundY: 0.0 });
    mbBase.addBox(0, 0.40, 17.95, 14.0, 0.16, 0.85, colCanteraIvory, { groundY: 0.0 });
    // Rear (-Z) service steps
    mbBase.addBox(0, 0.24, -18.45, 9.0, 0.16, 0.70, colCanteraLight, { groundY: 0.0 });
    mbBase.addBox(0, 0.40, -17.95, 8.0, 0.16, 0.70, colCanteraLight, { groundY: 0.0 });

    registerPart("Plaza_Plinth_And_Steps", grp);
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (hollow main wall split around entrance_main, central courtyard)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolWall = createPrimPool(grp, matCanteraLight, "palacio_main_walls");
    const poolFloor = createPrimPool(grp, matPlazaStone, "palacio_interior_floors");
    const poolWarm = createPrimPool(grp, matWarmEmissive, "palacio_ambient_coves");

    const mbW = poolWall.get(8000);
    const mbF = poolFloor.get(2000);
    const mbE = poolWarm.get(1024);

    const totalWallH = roofY - plinthY; // 11.76m
    const wingDepth = 8.4; // thickness of outer perimeter wings around central patio

    // --- South (+Z) Wing behind front portales (Z: +6.0..+14.0) ---
    // CRITICAL: Split ground floor front wall at Z = +14.0 around open walkable entrance_main portal:
    //   Opening: X in [-2.2, +2.2] (width 4.4m >= 2.8m), Y in [0.48, 4.98] (height 4.5m >= 3.4m)
    const doorHalfW = 2.2;
    const doorTopY = plinthY + 4.5; // 4.98
    const sideBayW = bldgW * 0.5 - doorHalfW; // 21.6 - 2.2 = 19.4m

    // Left (-X) ground wall bay
    mbW.addBox(-doorHalfW - sideBayW * 0.5, plinthY + (doorTopY - plinthY) * 0.5, frontFacadeZ - 0.5, sideBayW, doorTopY - plinthY, 1.0, colCanteraLight, { groundY: plinthY });
    // Right (+X) ground wall bay
    mbW.addBox(doorHalfW + sideBayW * 0.5, plinthY + (doorTopY - plinthY) * 0.5, frontFacadeZ - 0.5, sideBayW, doorTopY - plinthY, 1.0, colCanteraLight, { groundY: plinthY });
    // Upper transom/wall above the doorway and across full +Z facade (Y: 4.98..12.24)
    const upperWallH = roofY - doorTopY;
    mbW.addBox(0, doorTopY + upperWallH * 0.5, frontFacadeZ - 0.5, bldgW, upperWallH, 1.0, colCanteraLight, { groundY: plinthY });

    // Solid side/upper mass behind the front wing (leaving hollow central vestibule X:-5.5..+5.5, Z:8.0..14.0!)
    // West front block (X: -21.6..-5.5, Z: 6.0..13.5)
    mbW.addBox(-13.55, plinthY + totalWallH * 0.5, 9.75, 16.1, totalWallH, 7.5, colCanteraLight, { groundY: plinthY });
    // East front block (X: +5.5..+21.6, Z: 6.0..13.5)
    mbW.addBox(13.55, plinthY + totalWallH * 0.5, 9.75, 16.1, totalWallH, 7.5, colCanteraLight, { groundY: plinthY });
    // Upper story slab bridging OVER the hollow vestibule (Y: 6.08..12.24, X: -5.5..+5.5, Z: 6.0..13.5)
    mbW.addBox(0, upperY0 - 0.4 + (roofY - (upperY0 - 0.4)) * 0.5, 9.75, 11.0, roofY - (upperY0 - 0.4), 7.5, colCanteraLight, { groundY: plinthY });

    // Ground-level floor slab across entire courtyard & covered front arcade walkway
    mbF.addBox(0, plinthY - 0.04, 0, bldgW, 0.08, bldgD + 3.2, colCanteraMid, { groundY: 0.0 });
    // Decorative stone runner leading from front steps into courtyard
    mbF.addBox(0, plinthY + 0.008, 12.6, 4.4, 0.016, 10.6, colCanteraIvory, { groundY: plinthY });

    // --- North (-Z) Wing (X: -21.6..+21.6, Z: -15.6..-7.2) ---
    mbW.addBox(0, plinthY + totalWallH * 0.5, -11.4, bldgW, totalWallH, wingDepth, colCanteraLight, { groundY: plinthY });

    // --- West (-X) Wing (X: -21.6..-13.2, Z: -7.2..+6.0) ---
    mbW.addBox(-17.4, plinthY + totalWallH * 0.5, -0.6, wingDepth, totalWallH, 13.2, colCanteraLight, { groundY: plinthY });

    // --- East (+X) Wing (X: +13.2..+21.6, Z: -7.2..+6.0) ---
    mbW.addBox(17.4, plinthY + totalWallH * 0.5, -0.6, wingDepth, totalWallH, 13.2, colCanteraLight, { groundY: plinthY });

    // Central courtyard paved floor with subtle octagonal fountain plinth
    const patioX = 0;
    const patioZ = -0.6;
    for (let ix = -4; ix <= 4; ix++) {
      for (let iz = -2; iz <= 2; iz++) {
        const col = (ix + iz) % 2 === 0 ? colCanteraLight : shadeColor(colCanteraMid, 0.92);
        mbF.addBox(patioX + ix * 2.6, plinthY + 0.01, patioZ + iz * 2.4, 2.52, 0.02, 2.32, col, {
          groundY: plinthY,
          skipBottom: true,
        });
      }
    }
    // Courtyard neoclassical carved stone fountain
    mbW.addRing(patioX, plinthY, patioZ, 1.85, 2.25, 0.62, 16, colCanteraLight, { groundY: plinthY });
    mbW.addLathe(
      patioX,
      plinthY,
      patioZ,
      [
        [0.55, 0.0],
        [0.42, 0.35],
        [0.24, 1.1],
        [1.15, 1.35],
        [1.22, 1.55],
        [0.28, 1.62],
        [0.18, 2.25],
        [0.55, 2.42],
        [0.05, 2.65],
      ],
      16,
      colCanteraIvory,
      { groundY: plinthY }
    );

    // Warm-amber indirect cove strips under front & rear portales soffits
    mbE.addBox(0, plinthY + 5.38, frontArcadeZ - 1.15, bldgW - 2.0, 0.08, 0.14, colAmber, { aoStrength: 0.05 });
    mbE.addBox(0, plinthY + 5.38, -16.1, bldgW - 2.0, 0.08, 0.14, colAmber, { aoStrength: 0.05 });

    // Subtle stone pilasters on ground walls flanking recessed bays (front, back, sides)
    for (let i = 0; i <= 9; i++) {
      const px = -21.6 + i * 4.8;
      // Front inner wall pilaster (skip right next to open portal)
      if (Math.abs(px) > 2.6) {
        mbW.addBox(px, plinthY + 2.8, frontFacadeZ + 0.08, 0.62, 5.6, 0.24, colCanteraMid, { groundY: plinthY });
      }
      // Rear outer wall pilaster
      mbW.addBox(px, plinthY + 2.8, -15.68, 0.62, 5.6, 0.24, colCanteraMid, { groundY: plinthY });
      mbW.addBox(px, upperY0 + upperH * 0.5, -15.68, 0.56, upperH, 0.22, colCanteraMid, { groundY: upperY0 });
      // Front upper story pilasters
      mbW.addBox(px, upperY0 + upperH * 0.5, frontFacadeZ + 0.08, 0.56, upperH, 0.22, colCanteraMid, { groundY: upperY0 });
    }

    // Side (-X / +X) wall pilasters
    for (const sx of [-1, 1]) {
      for (let i = 0; i <= 6; i++) {
        const pz = -15.6 + i * 5.2;
        mbW.addBox(sx * 21.68, plinthY + 2.8, pz, 0.24, 5.6, 0.62, colCanteraMid, { groundY: plinthY });
        mbW.addBox(sx * 21.68, upperY0 + upperH * 0.5, pz, 0.22, upperH, 0.56, colCanteraMid, { groundY: upperY0 });
      }
    }

    registerPart("Primary_Architectural_Volume", grp);
  }

  // =========================================================================
  // 3. entrance_main (TRUE OPEN walkable portal on +Z Av. Hidalgo facade)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCanteraCarved, "entrance_jambs_pediment");
    const poolBronze = createPrimPool(grp, matBronze, "entrance_marquee_bronze");
    const poolWood = createPrimPool(grp, matTimber, "entrance_open_doors");
    const poolGlow = createPrimPool(grp, matWarmEmissive, "entrance_sconces_cove");

    const mbS = poolStone.get(2000);
    const mbB = poolBronze.get(1500);
    const mbW = poolWood.get(800);
    const mbE = poolGlow.get(400);

    // Portal coordinates: outer threshold at Z = 16.4, inner doorway at Z = 14.0, hollow vestibule back at Z = 8.0
    // Walkable clear opening width: 4.0m (X: -2.0..+2.0), height: 4.2m (Y: 0.48..4.68), hollow depth: 8.4m
    const portalW = 4.4;
    const portalH = 4.5;

    // Carved stone jambs and proud lintel framing the open doorway at Z = 14.0
    for (const sx of [-1, 1]) {
      mbS.addBox(sx * (portalW * 0.5 + 0.30), plinthY + portalH * 0.5, frontFacadeZ + 0.16, 0.60, portalH, 0.85, colCanteraIvory, { groundY: plinthY });
      mbS.addBox(sx * (portalW * 0.5 + 0.30), plinthY + 0.28, frontFacadeZ + 0.18, 0.78, 0.56, 1.02, colCanteraMid, { groundY: plinthY });
      // Engaged fluted framing columns
      mbS.addCylinder(sx * (portalW * 0.5 + 0.78), plinthY + 0.30, frontFacadeZ + 0.42, 0.26, 0.22, portalH - 0.50, 12, colCanteraIvory, {
        flutes: 12,
        groundY: plinthY,
      });
      mbS.addBox(sx * (portalW * 0.5 + 0.78), plinthY + portalH - 0.08, frontFacadeZ + 0.42, 0.68, 0.28, 0.68, colCanteraIvory, { groundY: plinthY });
    }
    mbS.addBox(0, plinthY + portalH + 0.24, frontFacadeZ + 0.24, portalW + 2.2, 0.48, 0.98, colCanteraIvory, { groundY: plinthY });

    // Open carved timber double doors swung flat inside the vestibule walls (leaving full opening clear!)
    for (const sx of [-1, 1]) {
      mbW.addBox(sx * 1.96, plinthY + 1.95, frontFacadeZ - 1.15, 0.14, 3.9, 1.85, colWood, { groundY: plinthY });
      // Bronze door studs
      for (let r = 0; r < 4; r++) {
        mbB.addSphere(sx * 1.88, plinthY + 0.75 + r * 0.85, frontFacadeZ - 0.75, 0.04, 0.04, 0.04, 5, 6, colBronze, { groundY: plinthY });
        mbB.addSphere(sx * 1.88, plinthY + 0.75 + r * 0.85, frontFacadeZ - 1.55, 0.04, 0.04, 0.04, 5, 6, colBronze, { groundY: plinthY });
      }
    }

    // Hollow vestibule coffered ceiling ribs & warm-amber cove light
    for (let z = 9.0; z <= 13.0; z += 2.0) {
      mbS.addBox(0, plinthY + 5.15, z, 10.8, 0.30, 0.42, colCanteraMid, { groundY: plinthY });
    }
    mbE.addBox(-4.8, plinthY + 5.20, 11.0, 0.14, 0.08, 5.2, colAmber, { aoStrength: 0.05 });
    mbE.addBox(4.8, plinthY + 5.20, 11.0, 0.14, 0.08, 5.2, colAmber, { aoStrength: 0.05 });

    // Projecting bronze & glass canopy marquee on +Z above the main portal
    mbB.addBox(0, plinthY + portalH + 0.60, frontArcadeZ + 1.35, 6.2, 0.18, 2.2, colBronze, { groundY: plinthY });
    mbB.addBox(0, plinthY + portalH + 0.74, frontArcadeZ + 1.35, 6.4, 0.10, 2.4, colDarkStone, { groundY: plinthY });
    // Diagonal wrought-iron tie rods
    for (const sx of [-1, 1]) {
      mbB.addTube(
        [
          [sx * 2.5, plinthY + portalH + 0.68, frontArcadeZ + 2.2],
          [sx * 2.5, plinthY + portalH + 1.75, frontArcadeZ + 0.12],
        ],
        0.045,
        8,
        colBronze,
        { groundY: plinthY }
      );
    }

    // Warm-amber lantern sconces flanking the portal
    for (const sx of [-1, 1]) {
      const lx = sx * (portalW * 0.5 + 1.45);
      const lz = frontArcadeZ + 0.65;
      mbB.addBox(lx, plinthY + 3.05, lz - 0.15, 0.14, 0.14, 0.38, colBronze, { groundY: plinthY });
      mbE.addSphere(lx, plinthY + 3.05, lz + 0.04, 0.18, 0.24, 0.18, 8, 10, colAmber, { aoStrength: 0.04 });
      mbB.addLathe(
        lx,
        plinthY + 3.24,
        lz + 0.04,
        [
          [0.24, 0.0],
          [0.14, 0.12],
          [0.04, 0.24],
          [0.0, 0.30],
        ],
        6,
        colDarkStone,
        { groundY: plinthY }
      );
    }

    // Smooth entry threshold ramp at Z = 16.4..17.6 so walkway flows into plaza
    mbS.addBox(0, 0.32, 17.55, 5.2, 0.32, 0.90, colCanteraIvory, { groundY: 0.0 });

    registerPart("entrance_main", grp);
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade (Iconic 9-bay Portales Arcade, Upper Balconies, Clock Gable)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolArc = createPrimPool(grp, matCanteraCarved, "palacio_arcada_cantera");
    const poolIron = createPrimPool(grp, matBasaltIron, "palacio_balcony_ironwork");
    const poolBronze = createPrimPool(grp, matBronze, "palacio_clock_bronze");
    const poolGlow = createPrimPool(grp, matWarmEmissive, "palacio_clock_dial");

    const mbA = poolArc.get(16000);
    // Front (+Z) iconic 9-bay Guadalajara Arcada (Portales) along Av. Hidalgo
    mbA.addArcadeRow(0, plinthY, frontArcadeZ, 9, 4.8, 5.9, 1.35, 0.88, colCanteraLight, {
      segs: 16,
      keystone: true,
      plinthHeight: 0.56,
      corniceHeight: 0.56,
      groundY: plinthY,
    });

    // Front (+Z) arcade groin/soffit tie-beams back to the inner wall
    for (let i = 0; i <= 9; i++) {
      const px = -21.6 + i * 4.8;
      mbA.addBox(px, plinthY + 5.1, frontArcadeZ - 1.4, 0.48, 0.44, 2.0, colCanteraShadow, { groundY: plinthY });
    }
    // Continuous flat stone roof slab covering the front arcade walkway (terrace deck for upper balconies)
    mbA.addBox(0, plinthY + 5.98, frontArcadeZ - 1.0, bldgW + 0.4, 0.34, 3.0, colCanteraLight, { groundY: plinthY });

    // Courtyard interior 4-sided neoclassical arcades (ground & upper levels)
    mbA.addArcadeRow(0, plinthY, 5.4, 5, 4.8, 5.6, 0.85, 0.64, colCanteraLight, {
      segs: 12,
      yaw: Math.PI,
      keystone: true,
      groundY: plinthY,
    });
    mbA.addArcadeRow(0, plinthY, -6.6, 5, 4.8, 5.6, 0.85, 0.64, colCanteraLight, {
      segs: 12,
      keystone: true,
      groundY: plinthY,
    });
    mbA.addArcadeRow(-12.6, plinthY, -0.6, 3, 4.0, 5.6, 0.80, 0.58, colCanteraLight, {
      segs: 12,
      yaw: Math.PI * 0.5,
      keystone: true,
      groundY: plinthY,
    });
    mbA.addArcadeRow(12.6, plinthY, -0.6, 3, 4.0, 5.6, 0.80, 0.58, colCanteraLight, {
      segs: 12,
      yaw: -Math.PI * 0.5,
      keystone: true,
      groundY: plinthY,
    });

    // Side (-X, +X) shallow decorative blind arcades framing the side galleries
    for (const sx of [-1, 1]) {
      mbA.addArcadeRow(sx * 22.05, plinthY, 0.0, 6, 5.0, 5.8, 0.62, 0.68, colCanteraMid, {
        segs: 12,
        yaw: sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        keystone: true,
        groundY: plinthY,
      });
    }

    // Paired monumental fluted Ionic columns flanking the central portal bay on the front facade
    for (const sx of [-1, 1]) {
      for (const ox of [2.55, 3.35]) {
        const cx = sx * ox;
        mbA.addCylinder(cx, upperY0, frontArcadeZ + 0.12, 0.30, 0.25, upperH - 0.32, 16, colCanteraIvory, {
          flutes: 14,
          entasis: 0.02,
          groundY: upperY0,
        });
        // Carved column base & capital
        mbA.addBox(cx, upperY0 + 0.16, frontArcadeZ + 0.12, 0.84, 0.32, 0.84, colCanteraIvory, { groundY: upperY0 });
        mbA.addBox(cx, upperY0 + upperH - 0.18, frontArcadeZ + 0.12, 0.86, 0.32, 0.86, colCanteraIvory, { groundY: upperY0 });
      }
    }

    // Upper Piano Nobile wrought-iron balconies along +Z (9 bays), -Z (9 bays), +X/-X (5 bays each)
    for (let i = 0; i < 9; i++) {
      const bx = -19.2 + i * 4.8;
      const bw = i === 4 ? 4.4 : 2.9;
      addBalcony(poolArc, poolIron, bx, upperY0 + 0.12, frontFacadeZ + 0.72, bw, 1.25, 0);
      addBalcony(poolArc, poolIron, bx, upperY0 + 0.12, -16.22, 2.7, 1.05, Math.PI);
    }
    for (const sx of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const bz = -10.4 + j * 5.2;
        addBalcony(poolArc, poolIron, sx * 22.22, upperY0 + 0.12, bz, 2.6, 1.05, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      }
    }

    // Monumental Central Fronton (Triangular Neoclassical Pediment + Clock Dial) over the +Z Portal
    const pedY = roofY + 0.4;
    const pedZ = frontFacadeZ + 0.4;
    const pedW = 10.6;
    const pedH = 3.2;
    mbA.addBox(0, pedY + 0.55, pedZ, pedW, 1.1, 1.4, colCanteraIvory, { groundY: roofY });
    // Sculpted triangular pediment prism
    const pL = [-pedW * 0.52, pedY + 1.1, pedZ + 0.68];
    const pR = [pedW * 0.52, pedY + 1.1, pedZ + 0.68];
    const pT = [0, pedY + 1.1 + pedH, pedZ + 0.68];
    const pLB = [-pedW * 0.52, pedY + 1.1, pedZ - 0.68];
    const pRB = [pedW * 0.52, pedY + 1.1, pedZ - 0.68];
    const pTB = [0, pedY + 1.1 + pedH, pedZ - 0.68];
    mbA.addFlatQuad(pL, pR, pT, pT, colCanteraIvory, { groundY: roofY });
    mbA.addFlatQuad(pRB, pLB, pTB, pTB, colCanteraShadow, { groundY: roofY });
    mbA.addFlatQuad(pL, pT, pTB, pLB, colCanteraMid, { groundY: roofY });
    mbA.addFlatQuad(pT, pR, pRB, pTB, colCanteraMid, { groundY: roofY });

    // Clock dial bezel & warm-amber illuminated face
    const mbBz = poolBronze.get(1024);
    const mbGl = poolGlow.get(512);
    const clockY = pedY + 2.15;
    mbBz.addRing(0, clockY - 0.05, pedZ + 0.70, 0.78, 0.96, 0.14, 24, colBronze, { groundY: roofY });
    // Rotate bezel forward (use cylinder along Z via horizontal tube / flat disc)
    for (let k = 0; k < 24; k++) {
      const a0 = (Math.PI * 2 * k) / 24;
      const a1 = (Math.PI * 2 * (k + 1)) / 24;
      mbBz.addTube(
        [
          [Math.cos(a0) * 0.88, clockY + Math.sin(a0) * 0.88, pedZ + 0.76],
          [Math.cos(a1) * 0.88, clockY + Math.sin(a1) * 0.88, pedZ + 0.76],
        ],
        0.09,
        6,
        colBronze,
        { groundY: roofY }
      );
      // Warm dial wedges
      mbGl.addFlatQuad(
        [0, clockY, pedZ + 0.73],
        [Math.cos(a0) * 0.82, clockY + Math.sin(a0) * 0.82, pedZ + 0.73],
        [Math.cos(a1) * 0.82, clockY + Math.sin(a1) * 0.82, pedZ + 0.73],
        [Math.cos(a1) * 0.82, clockY + Math.sin(a1) * 0.82, pedZ + 0.73],
        colAmber,
        { aoStrength: 0.04 }
      );
    }
    // Clock hands (10:10 iconic pose)
    mbBz.addBox(-0.18, clockY + 0.14, pedZ + 0.79, 0.42, 0.05, 0.04, colDarkStone, { groundY: roofY });
    mbBz.addBox(0.24, clockY + 0.16, pedZ + 0.80, 0.56, 0.04, 0.04, colDarkStone, { groundY: roofY });

    // Coat-of-arms bronze crest shield above pediment apex
    mbBz.addSphere(0, pedY + 1.1 + pedH + 0.45, pedZ, 0.45, 0.58, 0.24, 10, 12, colBronze, { groundY: roofY });

    registerPart("Sculpted_Facade_Or_Colonade", grp);
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames (Windows, French doors, mullions, warm backlit panes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolFrame = createPrimPool(grp, matCanteraCarved, "window_frames_stone");
    const poolGlass = createPrimPool(grp, matWarmGlass, "window_amber_glazing");
    const poolGlow = createPrimPool(grp, matWarmEmissive, "window_night_glow");

    // Front (+Z) ground floor windows behind portales (skip central open bay i=4!)
    for (let i = 0; i < 9; i++) {
      if (i === 4) continue; // KEEP entrance_main 100% OPEN!
      const wx = -19.2 + i * 4.8;
      addWindowBay(poolFrame, poolGlass, poolGlow, wx, plinthY + 1.1, frontFacadeZ + 0.06, 2.2, 3.6, 0, {
        arched: true,
        warmGlow: i % 2 === 0,
      });
    }
    // Front (+Z) upper piano nobile French doors (all 9 bays)
    for (let i = 0; i < 9; i++) {
      const wx = -19.2 + i * 4.8;
      addWindowBay(poolFrame, poolGlass, poolGlow, wx, upperY0 + 0.22, frontFacadeZ + 0.06, i === 4 ? 2.8 : 2.1, 3.55, 0, {
        pediment: true,
        warmGlow: i === 4 || i % 3 === 1,
      });
    }

    // Rear (-Z) ground & upper bays
    for (let i = 0; i < 9; i++) {
      const wx = -19.2 + i * 4.8;
      addWindowBay(poolFrame, poolGlass, poolGlow, wx, plinthY + 1.1, -15.66, 2.0, 3.4, Math.PI, {
        arched: true,
        warmGlow: i % 3 === 0,
      });
      addWindowBay(poolFrame, poolGlass, poolGlow, wx, upperY0 + 0.22, -15.66, 2.0, 3.4, Math.PI, {
        pediment: true,
        warmGlow: i % 2 === 1,
      });
    }

    // Side (-X, +X) ground & upper bays
    for (const sx of [-1, 1]) {
      const yaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      for (let j = 0; j < 5; j++) {
        const wz = -10.4 + j * 5.2;
        addWindowBay(poolFrame, poolGlass, poolGlow, sx * 21.66, plinthY + 1.1, wz, 2.0, 3.4, yaw, {
          arched: true,
          warmGlow: j % 2 === 0,
        });
        addWindowBay(poolFrame, poolGlass, poolGlow, sx * 21.66, upperY0 + 0.22, wz, 2.0, 3.4, yaw, {
          pediment: true,
          warmGlow: j === 2,
        });
      }
    }

    registerPart("Recessed_Glazing_And_Frames", grp);
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (Mitered entablatures, dentils, balusters, stone urn finials)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolTrim = createPrimPool(grp, matCanteraCarved, "palacio_cornices_balustrade");

    const mbT = poolTrim.get(16000);
    // Belt course mitered wrap at upperY0 (between ground arcada & piano nobile)
    mbT.addCorniceProfile(0, upperY0 - 0.52, -0.8, 0, 0.58, null, colCanteraIvory, {
      wrapRect: [bldgW + 0.6, bldgD + 1.6],
      height: 0.58,
      groundY: upperY0 - 0.52,
    });
    // Main roofline mitered classical entablature cornice
    mbT.addCorniceProfile(0, roofY - 0.45, -0.8, 0, 0.85, null, colCanteraIvory, {
      wrapRect: [bldgW + 0.9, bldgD + 1.8],
      height: 0.82,
      groundY: roofY - 0.45,
    });

    // Rhythmic dentil blocks under main roofline cornice (all 4 facades)
    for (let x = -21.2; x <= 21.2; x += 0.85) {
      mbT.addBox(x, roofY - 0.52, frontFacadeZ + 0.42, 0.28, 0.26, 0.34, colCanteraIvory, { groundY: roofY - 0.8 });
      mbT.addBox(x, roofY - 0.52, -16.02, 0.28, 0.26, 0.34, colCanteraIvory, { groundY: roofY - 0.8 });
    }
    for (let z = -15.2; z <= 14.2; z += 0.85) {
      mbT.addBox(22.02, roofY - 0.52, z, 0.34, 0.26, 0.28, colCanteraIvory, { groundY: roofY - 0.8 });
      mbT.addBox(-22.02, roofY - 0.52, z, 0.34, 0.26, 0.28, colCanteraIvory, { groundY: roofY - 0.8 });
    }

    // Roofline parapet balustrade (Y: 12.6..13.85m) with turned stone balusters & corner urn finials
    const balY = roofY + 0.36;
    const balH = 1.05;
    // Top & bottom parapet rails on all 4 perimeter sides
    for (const pz of [frontFacadeZ + 0.15, -15.4]) {
      mbT.addBox(0, balY + 0.10, pz, bldgW, 0.20, 0.42, colCanteraLight, { groundY: roofY });
      mbT.addBox(0, balY + balH, pz, bldgW + 0.16, 0.18, 0.48, colCanteraIvory, { groundY: roofY });
      for (let bx = -20.8; bx <= 20.8; bx += 0.92) {
        if (pz > 0 && Math.abs(bx) < 5.4) continue; // central pediment sits here
        mbT.addLathe(
          bx,
          balY + 0.20,
          pz,
          [
            [0.10, 0.0],
            [0.06, 0.18],
            [0.12, 0.38],
            [0.055, 0.62],
            [0.095, 0.78],
          ],
          8,
          colCanteraLight,
          { groundY: roofY }
        );
      }
    }
    for (const sx of [-1, 1]) {
      const px = sx * 21.4;
      mbT.addBox(px, balY + 0.10, -0.6, 0.42, 0.20, bldgD, colCanteraLight, { groundY: roofY });
      mbT.addBox(px, balY + balH, -0.6, 0.48, 0.18, bldgD + 0.16, colCanteraIvory, { groundY: roofY });
      for (let bz = -14.8; bz <= 13.6; bz += 0.92) {
        mbT.addLathe(
          px,
          balY + 0.20,
          bz,
          [
            [0.10, 0.0],
            [0.06, 0.18],
            [0.12, 0.38],
            [0.055, 0.62],
            [0.095, 0.78],
          ],
          8,
          colCanteraLight,
          { groundY: roofY }
        );
      }
    }

    // Parapet piers & sculpted neoclassical stone urn finials above every main pier axis
    const urnProfile = [
      [0.24, 0.0],
      [0.18, 0.16],
      [0.34, 0.46],
      [0.28, 0.74],
      [0.14, 0.88],
      [0.20, 0.98],
      [0.02, 1.18],
    ];
    for (let i = 0; i <= 9; i++) {
      const px = -21.6 + i * 4.8;
      if (Math.abs(px) > 5.0) {
        mbT.addBox(px, balY + balH * 0.55, frontFacadeZ + 0.15, 0.74, balH + 0.22, 0.62, colCanteraIvory, { groundY: roofY });
        mbT.addLathe(px, balY + balH + 0.16, frontFacadeZ + 0.15, urnProfile, 10, colCanteraIvory, { groundY: roofY });
      }
      mbT.addBox(px, balY + balH * 0.55, -15.4, 0.74, balH + 0.22, 0.62, colCanteraIvory, { groundY: roofY });
      if (i % 2 === 0 || i === 9) {
        mbT.addLathe(px, balY + balH + 0.16, -15.4, urnProfile, 10, colCanteraIvory, { groundY: roofY });
      }
    }

    registerPart("Cornice_And_Parapet_Trim", grp);
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (Pitched teja roofs, central cupola to Y=18.0m, screened HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolRoof = createPrimPool(grp, matTerracotta, "azotea_terracotta_tiles");
    const poolStone = createPrimPool(grp, matCanteraCarved, "cupola_drum_stone");
    const poolBronze = createPrimPool(grp, matBronze, "cupola_dome_bronze");
    const poolGlow = createPrimPool(grp, matWarmEmissive, "cupola_lantern_glow");

    const mbR = poolRoof.get(16000);
    // Terracotta barrel-tile roofs around the 4 wings enclosing the open central courtyard
    // South (+Z) wing
    mbR.addPitchedTileRoof(0, roofY, 9.75, 42.6, 1.45, 7.6, colTerracotta, {
      ridgeAlong: "x",
      overhang: 0.22,
      tilePitch: 0.55,
      maxCourses: 24,
      groundY: roofY,
    });
    // North (-Z) wing
    mbR.addPitchedTileRoof(0, roofY, -11.4, 42.6, 1.45, 8.0, colTerracotta, {
      ridgeAlong: "x",
      overhang: 0.22,
      tilePitch: 0.55,
      maxCourses: 24,
      groundY: roofY,
    });
    // West (-X) wing
    mbR.addPitchedTileRoof(-17.4, roofY, -0.6, 8.0, 1.35, 13.4, colTerracotta, {
      ridgeAlong: "z",
      overhang: 0.20,
      tilePitch: 0.55,
      maxCourses: 18,
      groundY: roofY,
    });
    // East (+X) wing
    mbR.addPitchedTileRoof(17.4, roofY, -0.6, 8.0, 1.35, 13.4, colTerracotta, {
      ridgeAlong: "z",
      overhang: 0.20,
      tilePitch: 0.55,
      maxCourses: 18,
      groundY: roofY,
    });

    // Central Monumental Cupola / Linternilla rising cleanly to Y = 18.00m (exact match to dimensionsM.heightY = 18)
    const cupX = 0;
    const cupZ = -11.4; // anchored on the north monumental hall axis
    const cupBaseY = roofY + 1.0; // 13.24
    const mbS = poolStone.get(4096);
    const mbB = poolBronze.get(4096);
    const mbG = poolGlow.get(1024);

    // Square base pedestal
    mbS.addBox(cupX, cupBaseY + 0.55, cupZ, 5.2, 1.1, 5.2, colCanteraLight, { groundY: roofY });
    // Octagonal colonnaded drum
    mbS.addCylinder(cupX, cupBaseY + 1.1, cupZ, 2.15, 2.08, 1.85, 8, colCanteraIvory, { groundY: cupBaseY });
    for (let k = 0; k < 8; k++) {
      const a = (Math.PI * 2 * k) / 8 + Math.PI / 8;
      const cx = cupX + Math.cos(a) * 2.24;
      const cz = cupZ + Math.sin(a) * 2.24;
      mbS.addCylinder(cx, cupBaseY + 1.1, cz, 0.16, 0.14, 1.75, 10, colCanteraIvory, { groundY: cupBaseY });
      // Warm amber backlit lantern window slots on drum faces
      const wa = (Math.PI * 2 * k) / 8;
      mbG.addBox(
        cupX + Math.cos(wa) * 2.13,
        cupBaseY + 1.95,
        cupZ + Math.sin(wa) * 2.13,
        0.58,
        1.10,
        0.08,
        colAmber,
        { yaw: -wa + Math.PI * 0.5, aoStrength: 0.04 }
      );
    }
    mbS.addRing(cupX, cupBaseY + 2.85, cupZ, 1.80, 2.45, 0.30, 16, colCanteraIvory, { groundY: cupBaseY });

    // Ribbed warm bronze dome & finial peaking precisely at Y = 18.00m
    const domeY0 = cupBaseY + 3.15; // 16.39
    mbB.addLathe(
      cupX,
      domeY0,
      cupZ,
      [
        [2.05, 0.0],
        [1.92, 0.38],
        [1.56, 0.72],
        [1.02, 0.98],
        [0.44, 1.14],
        [0.40, 1.24],
        [0.12, 1.38],
        [0.02, 1.61],
      ],
      24,
      colBronze,
      { groundY: domeY0 }
    );
    // 8 raised bronze ribs along dome
    for (let k = 0; k < 8; k++) {
      const a = (Math.PI * 2 * k) / 8;
      mbB.addTube(
        [
          [cupX + Math.cos(a) * 2.02, domeY0 + 0.04, cupZ + Math.sin(a) * 2.02],
          [cupX + Math.cos(a) * 1.58, domeY0 + 0.72, cupZ + Math.sin(a) * 1.58],
          [cupX + Math.cos(a) * 0.45, domeY0 + 1.15, cupZ + Math.sin(a) * 0.45],
        ],
        0.055,
        6,
        shadeColor(colBronze, 1.15),
        { groundY: domeY0 }
      );
    }

    // Discreet screened azotea HVAC & rooftop access bulkhead tucked behind parapet
    for (const sx of [-1, 1]) {
      mbS.addBox(sx * 14.5, roofY + 0.85, -11.4, 3.2, 1.2, 2.2, colCanteraShadow, { groundY: roofY });
      for (let i = -2; i <= 2; i++) {
        mbB.addBox(sx * 14.5 + i * 0.52, roofY + 0.88, -10.28, 0.32, 0.75, 0.08, colDarkStone, { groundY: roofY });
      }
    }

    registerPart("Roof_Cupola_Or_Azotea_Detail", grp);
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (Off-asphalt tree pits, laurel trees, colonial faroles, benches, bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolStone = createPrimPool(grp, matCanteraCarved, "plaza_planter_pits");
    const poolIron = createPrimPool(grp, matBasaltIron, "plaza_bollards_lamp_poles");
    const poolWood = createPrimPool(grp, matTimber, "plaza_benches_wood");
    const poolLeaf = createPrimPool(grp, matBotanical, "plaza_laurel_trees");
    const poolGlow = createPrimPool(grp, matWarmEmissive, "plaza_faroles_amber");

    const mbS = poolStone.get(1500);
    const mbI = poolIron.get(8000);
    const mbW = poolWood.get(2000);
    const mbL = poolLeaf.get(16000);
    const mbG = poolGlow.get(2000);

    // Cast-iron colonial bollards lining Av. Hidalgo (+Z) sidewalk curb edge (skip crosswalk center)
    for (let x = -22.5; x <= 22.5; x += 3.0) {
      if (Math.abs(x) < 3.6) continue;
      mbI.addLathe(
        x,
        sidewalkY,
        21.35,
        [
          [0.14, 0.0],
          [0.12, 0.14],
          [0.09, 0.68],
          [0.11, 0.78],
          [0.08, 0.88],
          [0.02, 0.96],
        ],
        10,
        colDarkStone,
        { groundY: sidewalkY }
      );
      mbG.addRing(x, sidewalkY + 0.76, 21.35, 0.088, 0.105, 0.03, 10, colAmber, { aoStrength: 0.05 });
    }

    // Colonial Guadalajara streetlamps (faroles) around the plaza perimeter
    const lampCoords = [
      [-18.0, 20.3],
      [-9.0, 20.3],
      [9.0, 20.3],
      [18.0, 20.3],
      [-23.8, 12.0],
      [23.8, 12.0],
      [-23.8, -12.0],
      [23.8, -12.0],
      [-15.0, -19.8],
      [15.0, -19.8],
    ];
    for (const [lx, lz] of lampCoords) {
      mbI.addLathe(
        lx,
        sidewalkY,
        lz,
        [
          [0.24, 0.0],
          [0.18, 0.28],
          [0.10, 0.85],
          [0.075, 3.65],
          [0.12, 3.85],
          [0.09, 4.02],
        ],
        12,
        colDarkStone,
        { groundY: sidewalkY }
      );
      // Warm amber lantern globe + bronze cap
      mbG.addSphere(lx, sidewalkY + 4.30, lz, 0.22, 0.28, 0.22, 8, 10, colAmber, { aoStrength: 0.04 });
      mbI.addLathe(
        lx,
        sidewalkY + 4.52,
        lz,
        [
          [0.30, 0.0],
          [0.16, 0.14],
          [0.04, 0.30],
          [0.0, 0.38],
        ],
        6,
        colDarkStone,
        { groundY: sidewalkY + 4.5 }
      );
    }

    // Plaza benches along +Z Av. Hidalgo apron
    for (const bx of [-13.5, 13.5, -24.2, 24.2]) {
      const bz = Math.abs(bx) > 20 ? 0.0 : 19.6;
      const yaw = Math.abs(bx) > 20 ? (bx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : 0;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const xf = (lx, ly, lz) => [bx + lx * c + lz * s, sidewalkY + ly, bz - lx * s + lz * c];

      for (const sx of [-0.78, 0.78]) {
        const leg = xf(sx, 0.22, 0);
        mbI.addBox(leg[0], leg[1], leg[2], 0.08, 0.44, 0.52, colDarkStone, { yaw, groundY: sidewalkY });
      }
      for (const sz of [-0.14, 0.0, 0.14]) {
        const seat = xf(0, 0.46, sz);
        mbW.addBox(seat[0], seat[1], seat[2], 1.92, 0.05, 0.11, colWood, { yaw, groundY: sidewalkY });
      }
      const back = xf(0, 0.76, -0.22);
      mbW.addBox(back[0], back[1], back[2], 1.92, 0.26, 0.05, colWood, { yaw, groundY: sidewalkY });
    }

    // Off-asphalt raised stone tree pits & lush Laurel trees strictly on sidewalk/plaza apron
    const treeSpots = [
      [-23.2, 16.6, 202],
      [23.2, 16.6, 303],
      [-23.2, -16.6, 404],
      [23.2, -16.6, 505],
    ];
    for (const [tx, tz, seed] of treeSpots) {
      mbS.addRing(tx, sidewalkY, tz, 1.15, 1.48, 0.36, 12, colCanteraLight, { groundY: sidewalkY });
      mbS.addCylinder(tx, sidewalkY + 0.02, tz, 1.15, 1.15, 0.18, 12, colTrunk, { groundY: sidewalkY });
      mbL.addTreeCluster(tx, sidewalkY + 0.20, tz, 1, 0.0, 6.4, colTrunk, seed % 2 === 0 ? colJadeLeaf : colLeafLight, {
        seed,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: sidewalkY,
      });
    }

    registerPart("Plaza_Bollards_Trees_Lamps", grp);
  }

  // =========================================================================
  // Root Node (single root, no mesh, exact WORK_QUEUE requiredParts order)
  // =========================================================================
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: AUTHOR_ALIAS,
    glbFile: entry.glbFile,
    builderScript: BUILDER_NAME,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...partNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: frontFacadeZ,
        widthM: 4.4,
        heightM: 4.5,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `[BUILD] ${entry.id} -> ${entry.glbFile} | tris=${stats.triangles} | verts=${stats.vertices} | kb=${stats.kb} | nodes=${stats.nodes} | bboxMinY=${stats.bboxMin[1]} | bboxMaxY=${stats.bboxMax[1]}`
  );
}

buildL94();
