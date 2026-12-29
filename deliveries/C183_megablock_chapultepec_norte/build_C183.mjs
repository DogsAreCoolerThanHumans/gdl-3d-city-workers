#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Megablock Builder:
 *   C183 — Megablock Av. Chapultepec Norte — Cultural Camellón
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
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

const WORK_QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const OUT_GLB = path.join(__dirname, "C183_megablock_chapultepec_norte.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function loadQueueEntry(shardId) {
  const raw = JSON.parse(fs.readFileSync(WORK_QUEUE_PATH, "utf8"));
  const shards = Array.isArray(raw) ? raw : raw.shards || [];
  const entry = shards.find((s) => s.id === shardId);
  if (!entry) {
    throw new Error(`Shard ${shardId} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function norm3(x, y, z) {
  const len = Math.hypot(x, y, z);
  if (len < 1e-9) return [0, 1, 0];
  return [x / len, y / len, z / len];
}

function aoShade(rgba, y, ny, groundY = 0.0, aoStr = 0.36, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.24, 1.06));
}

/**
 * Shared-vertex 3D masonry / brick / ashlar relief wall grid with rectangular aperture cutouts.
 * ZERO polygons are emitted inside any opening!
 */
function addMasonryFacadeGrid(mb, opts) {
  const {
    origin,
    uAxis,
    nAxis,
    u0, u1,
    y0, y1,
    nu, ny,
    rgba,
    coursePeriod = 0.55,
    blockPeriod = 1.15,
    reliefDepth = 0.042,
    ribPeriod = 0.0,
    openings = [],
    groundY = 0.16,
  } = opts;

  const du = (u1 - u0) / nu;
  const dy = (y1 - y0) / ny;

  const reliefAt = (u, y) => {
    const cy = ((y - y0) % coursePeriod + coursePeriod) % coursePeriod;
    const row = Math.floor((y - y0) / coursePeriod);
    const stag = (row % 2) * (blockPeriod * 0.5);
    const cu = ((u - u0 + stag) % blockPeriod + blockPeriod) % blockPeriod;
    const grooveY = cy < 0.06 || cy > coursePeriod - 0.06 ? -reliefDepth : 0.0;
    const grooveU = cu < 0.06 || cu > blockPeriod - 0.06 ? -reliefDepth * 0.85 : 0.0;
    const slabBand = (((y - y0) % 3.6 + 3.6) % 3.6) > 3.32 ? reliefDepth * 1.55 : 0.0;
    const vRib = ribPeriod > 0.05 && (((u - u0) % ribPeriod + ribPeriod) % ribPeriod) < 0.22 ? reliefDepth * 1.8 : 0.0;
    return Math.min(grooveY, grooveU) + slabBand + vRib;
  };

  const baseIdx = mb.vertexCount;
  const stride = nu + 1;
  const epsU = Math.max(0.02, du * 0.25);
  const epsY = Math.max(0.02, dy * 0.25);

  for (let j = 0; j <= ny; j++) {
    const y = y0 + j * dy;
    for (let i = 0; i <= nu; i++) {
      const u = u0 + i * du;
      const w = reliefAt(u, y);
      const dwdu = (reliefAt(u + epsU, y) - reliefAt(u - epsU, y)) / (2 * epsU);
      const dwdy = (reliefAt(u, y + epsY) - reliefAt(u, y - epsY)) / (2 * epsY);

      const px = origin[0] + uAxis[0] * u + nAxis[0] * w;
      const py = origin[1] + y + nAxis[1] * w;
      const pz = origin[2] + uAxis[2] * u + nAxis[2] * w;

      const [vnx, vny, vnz] = norm3(
        nAxis[0] - uAxis[0] * dwdu,
        nAxis[1] - dwdy,
        nAxis[2] - uAxis[2] * dwdu
      );
      const cavityAO = w < -0.01 ? 0.81 : w > 0.03 ? 1.04 : 1.0;
      mb.addVertex(px, py, pz, vnx, vny, vnz, u * 0.45, py * 0.45, aoShade(rgba, py, vny, groundY, 0.36, cavityAO));
    }
  }

  for (let j = 0; j < ny; j++) {
    const yc = y0 + (j + 0.5) * dy;
    for (let i = 0; i < nu; i++) {
      const uc = u0 + (i + 0.5) * du;
      let skip = false;
      for (let k = 0; k < openings.length; k++) {
        const op = openings[k];
        if (uc > op.uMin && uc < op.uMax && yc > op.yMin && yc < op.yMax) {
          skip = true;
          break;
        }
      }
      if (skip) continue;
      const a = baseIdx + j * stride + i;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      mb.addQuad(a, b, c, d);
    }
  }
}

/**
 * Shared-vertex horizontal paver/asphalt grid in XZ.
 */
function addHorizontalPaverGrid(mb, opts) {
  const {
    x0, x1, z0, z1,
    nx, nz,
    yBase,
    rgba,
    rgbaAlt = null,
    tileSize = 0.75,
    grooveDepth = 0.006,
    holes = [],
    groundY = 0.0,
    crownAmp = 0.0,
    crownAxis = "z",
  } = opts;

  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const baseIdx = mb.vertexCount;
  const stride = nx + 1;

  for (let j = 0; j <= nz; j++) {
    const z = z0 + j * dz;
    const tz = (z - z0) / Math.max(1e-5, z1 - z0);
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx;
      const tx = (x - x0) / Math.max(1e-5, x1 - x0);
      const mx = ((x % tileSize) + tileSize) % tileSize;
      const mz = ((z % tileSize) + tileSize) % tileSize;
      const inGroove = mx < 0.045 || mx > tileSize - 0.045 || mz < 0.045 || mz > tileSize - 0.045;
      const crown = crownAmp > 0 ? crownAmp * Math.sin(Math.PI * (crownAxis === "z" ? tz : tx)) : 0.0;
      const y = Math.max(0.0, yBase + crown - (inGroove ? grooveDepth : 0.0));
      const checker = (Math.floor(x / tileSize) + Math.floor(z / tileSize)) & 1;
      const baseC = rgbaAlt && checker ? rgbaAlt : rgba;
      mb.addVertex(x, y, z, 0, 1, 0, x * 0.5, z * 0.5, aoShade(baseC, y, 1.0, groundY, 0.24, inGroove ? 0.84 : 1.0));
    }
  }

  for (let j = 0; j < nz; j++) {
    const zc = z0 + (j + 0.5) * dz;
    for (let i = 0; i < nx; i++) {
      const xc = x0 + (i + 0.5) * dx;
      let skip = false;
      for (let k = 0; k < holes.length; k++) {
        const h = holes[k];
        if (xc > h.xMin && xc < h.xMax && zc > h.zMin && zc < h.zMax) {
          skip = true;
          break;
        }
      }
      if (skip) continue;
      const a = baseIdx + j * stride + i;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      mb.addQuad(a, d, c, b);
    }
  }
}

/**
 * Shared-vertex barrel vault soffit (inward-facing normals) spanning along Z.
 */
function addVaultSoffit(mb, cx, springY, z0, z1, halfSpanX, riseY, nArc, nZ, rgba) {
  const baseIdx = mb.vertexCount;
  const stride = nArc + 1;
  const dz = (z1 - z0) / nZ;

  for (let j = 0; j <= nZ; j++) {
    const z = z0 + j * dz;
    const rib = j % 3 === 0 ? -0.045 : 0.0;
    for (let i = 0; i <= nArc; i++) {
      const a = (Math.PI * i) / nArc;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const rx = halfSpanX + rib;
      const ry = riseY + rib;
      const x = cx + rx * ca;
      const y = springY + ry * sa;
      const [nx, ny, nz] = norm3(-ca / Math.max(0.1, rx), -sa / Math.max(0.1, ry), 0);
      const cofferAO = j % 3 === 0 || i % 3 === 0 ? 1.03 : 0.87;
      mb.addVertex(x, y, z, nx, ny, nz, a * 1.4, z * 0.4, aoShade(rgba, y, ny, 0.16, 0.18, cofferAO));
    }
  }

  for (let j = 0; j < nZ; j++) {
    for (let i = 0; i < nArc; i++) {
      const a = baseIdx + j * stride + i;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      mb.addQuad(a, d, c, b);
    }
  }
}

/**
 * Chapultepec heritage / loft window + cantilevered balcony + wrought-iron / steel balustrade.
 */
function addChapuWindowBalcony(mbWall, mbMetal, mbGlass, opts) {
  const {
    cx, yFloor, cz,
    yaw = 0.0,
    winW = 1.45,
    winH = 2.25,
    hasBalcony = true,
    style = "porfirian", // "porfirian" | "loft" | "regional"
    wallCol,
    trimCol,
    metalCol,
    glassCol,
  } = opts;

  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [
    cx + lx * cy + lz * sy,
    yFloor + ly,
    cz - lx * sy + lz * cy,
  ];

  // Recessed warm glass & mullions
  const gp = xf(0, 0.15 + winH * 0.5, -0.09);
  mbGlass.addBox(gp[0], gp[1], gp[2], winW - 0.12, winH - 0.10, 0.06, glassCol, { yaw, groundY: 0.16, skipBottom: true });
  const vm = xf(0, 0.15 + winH * 0.5, -0.04);
  mbMetal.addBox(vm[0], vm[1], vm[2], 0.045, winH - 0.10, 0.05, metalCol, { yaw, groundY: 0.16, skipBottom: true });
  const hm = xf(0, 0.15 + winH * 0.56, -0.04);
  mbMetal.addBox(hm[0], hm[1], hm[2], winW - 0.14, 0.045, 0.05, metalCol, { yaw, groundY: 0.16, skipBottom: true });

  // Stone / Corten window jambs & lintel
  for (const sgn of [-1, 1]) {
    const jp = xf(sgn * (winW * 0.5 + 0.09), 0.15 + winH * 0.5, 0.06);
    mbWall.addBox(jp[0], jp[1], jp[2], 0.18, winH + 0.14, 0.22, trimCol, { yaw, groundY: 0.16, skipBottom: true });
  }
  const lp = xf(0, 0.15 + winH + 0.13, 0.10);
  mbWall.addBox(lp[0], lp[1], lp[2], winW + 0.48, 0.18, 0.26, trimCol, { yaw, groundY: 0.16 });

  if (style === "porfirian") {
    const ap = xf(0, 0.15 + winH + 0.20, 0.10);
    mbWall.addArch(ap[0], ap[1], ap[2], winW + 0.44, 0.54, 0.24, 0.15, 8, trimCol, {
      yaw,
      spandrel: false,
      keystone: true,
      groundY: 0.16,
    });
  } else if (style === "regional") {
    const ap = xf(0, 0.15 + winH + 0.18, 0.10);
    mbWall.addArch(ap[0], ap[1], ap[2], winW + 0.40, 0.58, 0.22, 0.14, 8, wallCol, {
      yaw,
      pointed: true,
      spandrel: false,
      groundY: 0.16,
    });
  } else {
    // Loft steel sun-hood
    const hp = xf(0, 0.15 + winH + 0.18, 0.28);
    mbMetal.addBox(hp[0], hp[1], hp[2], winW + 0.46, 0.08, 0.52, metalCol, { yaw, groundY: 0.16 });
  }

  if (hasBalcony) {
    const balW = winW + 0.72;
    const balD = style === "loft" ? 0.78 : 0.62;
    const sp = xf(0, 0.06, balD * 0.5);
    mbWall.addBox(sp[0], sp[1], sp[2], balW, 0.13, balD, style === "loft" ? metalCol : trimCol, { yaw, groundY: 0.16 });

    const railH = 0.96;
    const rFL = xf(-balW * 0.48, 0.13 + railH, balD - 0.04);
    const rFR = xf(balW * 0.48, 0.13 + railH, balD - 0.04);
    const rBL = xf(-balW * 0.48, 0.13 + railH, 0.02);
    const rBR = xf(balW * 0.48, 0.13 + railH, 0.02);
    mbMetal.addTube([rBL, rFL, rFR, rBR], 0.024, 5, metalCol, { groundY: 0.16 });

    const nBars = 6;
    for (let b = 0; b <= nBars; b++) {
      const lx = -balW * 0.45 + (balW * 0.90 * b) / nBars;
      const bp = xf(lx, 0.13, balD - 0.04);
      mbMetal.addCylinder(bp[0], bp[1], bp[2], 0.014, 0.014, railH, 5, metalCol, {
        groundY: 0.16,
        capTop: false,
        capBottom: false,
      });
    }
  }
}

function addChapuPromenadeLamp(mbIron, mbGlow, x, y0, z, ironCol, glowCol) {
  mbIron.addCylinder(x, y0, z, 0.14, 0.07, 3.8, 10, ironCol, { flutes: 6, rings: 2, groundY: y0 });
  for (const sgn of [-1, 1]) {
    mbIron.addTube(
      [
        [x, y0 + 3.45, z],
        [x + sgn * 0.34, y0 + 3.75, z],
        [x + sgn * 0.62, y0 + 3.68, z],
      ],
      0.022,
      6,
      ironCol,
      { groundY: y0 }
    );
    mbGlow.addSphere(x + sgn * 0.62, y0 + 3.54, z, 0.12, 0.15, 0.12, 7, 10, glowCol, {
      groundY: 3.2,
      aoStrength: 0.04,
    });
  }
}

function buildC183() {
  const entry = loadQueueEntry("C183");
  const scene = new GltfSceneBuilder("C183_Megablock_Chapultepec_Norte");

  const matAsphalt = scene.addMaterial("Asfalto_Ciclovia_Chapu_C183", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.90,
  });
  const matStone = scene.addMaterial("Cantera_Basalto_Camellon_C183", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matBrickPlaster = scene.addMaterial("Ladrillo_Estuco_Tapatio_C183", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.86,
  });
  const matIron = scene.addMaterial("Acero_Corten_Herreria_C183", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.76,
    roughnessFactor: 0.36,
  });
  const matWood = scene.addMaterial("Nogal_Parota_Carpinteria_C183", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.65,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Cafes_C183", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.22,
  });
  const matFoliage = scene.addMaterial("Arbolado_Chapultepec_C183", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.80,
  });
  const matGlow = scene.addMaterial("Iluminacion_Cultural_Ambar_C183", {
    baseColorFactor: [1, 0.92, 0.72, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [1.0, 0.62, 0.18],
  });

  // Strict Zero-Blue warm Chapultepec Norte palette
  const colAsphalt = hexToLinear("#2A2623");
  const colAsphaltAlt = hexToLinear("#342F2B");
  const colCicloviaTerra = hexToLinear("#9E472D");
  const colLaneCream = hexToLinear("#F2E6D0");
  const colLaneAmber = hexToLinear("#FF9E1B");
  const colBanqueta = hexToLinear("#DFD2BF");
  const colBanquetaBasalt = hexToLinear("#7B7067");
  const colCamellonTile = hexToLinear("#D5B48F");
  const colCanteraRose = hexToLinear("#CE9E80");
  const colCanteraGold = hexToLinear("#DEC29A");
  const colCanteraTrim = hexToLinear("#ECE0CC");
  const colMansardTerra = hexToLinear("#6B4235");
  const colLoftBrick = hexToLinear("#A84A32");
  const colCorten = hexToLinear("#7E4529");
  const colRegionalOchre = hexToLinear("#DF9F57");
  const colWaffleTravertine = hexToLinear("#E5D5BC");
  const colAzoteaRed = hexToLinear("#A8432A");
  const colAzoteaCream = hexToLinear("#E4D8C6");
  const colBlackSteel = hexToLinear("#27221F");
  const colBronze = hexToLinear("#8C6438");
  const colParotaWood = hexToLinear("#6F4023");
  const colWarmGlass = hexToLinear("#5F4428");
  const colPastaCream = hexToLinear("#F0E5D3");
  const colPastaOchre = hexToLinear("#C97B3D");
  const colBark = hexToLinear("#543B2A");
  const colFoliage = hexToLinear("#2E6B47");
  const colTabachin = hexToLinear("#FF6B00");
  const colJacarandaWarm = hexToLinear("#B668A8"); // R > B, Zero-Blue warm orchid-violet!
  const colTactile = hexToLinear("#FFB74D");
  const colTinacoBlack = hexToLinear("#25211E");
  const colCopper = hexToLinear("#B86B35");

  const childNodes = [];

  // =========================================================================
  // 1. street_asphalt_markings — 4-Sided Roadway Asphalt (Y=0.000m), Protected
  //    Terracotta Ciclovía Bike Lane, Zebra Crosswalks & Cultural Camellón Edge!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("street_asphalt_markings");
    const mbAsph = grp.addPrimitive(matAsphalt, "perimeter_asphalt_and_ciclovia");
    const mbMark = grp.addPrimitive(matStone, "zebra_crosswalks_and_camellon_deck");
    const mbArt = grp.addPrimitive(matIron, "camellon_sculpture_frames_and_grates");
    const mbGlow = grp.addPrimitive(matGlow, "ciclovia_studs_and_camellon_lamps");

    // +Z Av. Chapultepec roadway + protected terracotta ciclovía (Z = 16.75 .. 22.4)
    addHorizontalPaverGrid(mbAsph, {
      x0: -28.5, x1: 28.5, z0: 16.75, z1: 20.6,
      nx: 56, nz: 8, yBase: 0.004,
      rgba: colAsphalt, rgbaAlt: colAsphaltAlt,
      tileSize: 2.8, grooveDepth: 0.004, crownAmp: 0.016, crownAxis: "z",
    });
    // Terracotta protected Ciclovía Chapultepec strip (Z = 20.6 .. 22.3)
    addHorizontalPaverGrid(mbAsph, {
      x0: -28.5, x1: 28.5, z0: 20.6, z1: 22.3,
      nx: 56, nz: 4, yBase: 0.008,
      rgba: colCicloviaTerra, rgbaAlt: shadeColor(colCicloviaTerra, 0.94),
      tileSize: 1.8, grooveDepth: 0.003,
    });
    // -Z, -X, +X roadways anchored at Y = 0.0000
    addHorizontalPaverGrid(mbAsph, {
      x0: -28.5, x1: 28.5, z0: -22.0, z1: -16.15,
      nx: 56, nz: 10, yBase: 0.004,
      rgba: colAsphalt, rgbaAlt: colAsphaltAlt,
      tileSize: 2.8, grooveDepth: 0.004, crownAmp: 0.016, crownAxis: "z",
    });
    addHorizontalPaverGrid(mbAsph, {
      x0: -28.5, x1: -23.15, z0: -16.2, z1: 16.8,
      nx: 10, nz: 34, yBase: 0.004,
      rgba: colAsphalt, rgbaAlt: colAsphaltAlt,
      tileSize: 2.8, grooveDepth: 0.004, crownAmp: 0.014, crownAxis: "x",
    });
    addHorizontalPaverGrid(mbAsph, {
      x0: 23.15, x1: 28.5, z0: -16.2, z1: 16.8,
      nx: 10, nz: 34, yBase: 0.004,
      rgba: colAsphalt, rgbaAlt: colAsphaltAlt,
      tileSize: 2.8, grooveDepth: 0.004, crownAmp: 0.014, crownAxis: "x",
    });
    // Ground seal plane at Y = 0.0000
    mbAsph.addFlatQuad([-23.25, 0.0, 16.82], [23.25, 0.0, 16.82], [23.25, 0.0, -16.22], [-23.25, 0.0, -16.22], colAsphalt, {
      groundY: 0.0,
    });

    // Iconic Paseo Chapultepec Raised Cultural Camellón Median (Z = 22.4 .. 26.8, X in [-24.0..+24.0], Y = 0.160m)
    // Placed across the roadway at Z >= 22.4m, with wide open pedestrian crossings aligned at X = -6.0 and X = +8.0!
    addHorizontalPaverGrid(mbMark, {
      x0: -23.0, x1: 23.0, z0: 22.4, z1: 26.8,
      nx: 46, nz: 8, yBase: 0.160,
      rgba: colCamellonTile, rgbaAlt: colBanqueta,
      tileSize: 0.85, grooveDepth: 0.005,
      holes: [
        { xMin: -7.5, xMax: -4.5, zMin: 22.3, zMax: 26.9 }, // Open Camellón crosswalk cut aligned with entrance_main!
        { xMin: 6.5, xMax: 9.5, zMin: 22.3, zMax: 26.9 },   // Open Camellón crosswalk cut aligned with entrance_secondary!
      ],
    });
    mbAsph.addFlatQuad([-23.1, 0.0, 26.85], [23.1, 0.0, 26.85], [23.1, 0.0, 22.35], [-23.1, 0.0, 22.35], colAsphalt, {
      groundY: 0.0,
    });

    // Sculptural Corten Public Art Exhibition Frames & Book Pavilion on the Camellón (away from X=-6 & X=+8!)
    for (const sx of [-18.5, -13.0, 0.8, 14.5, 19.5]) {
      mbArt.addBox(sx, 0.16 + 1.35, 24.6, 1.85, 2.70, 0.18, colCorten, { groundY: 0.16 });
      mbMark.addBox(sx, 0.16 + 1.35, 24.6, 1.35, 1.95, 0.24, colPastaCream, { groundY: 0.16 });
    }
    for (const lx of [-15.8, -1.8, 12.2, 21.5]) {
      addChapuPromenadeLamp(mbArt, mbGlow, lx, 0.16, 24.6, colBlackSteel, colTactile);
    }

    // Zebra crosswalks at all 4 block corners + Camellón pedestrian crossings at X=-6 and X=+8
    for (const cx of [-25.8, -6.0, 8.0, 25.8]) {
      for (let s = 0; s < 5; s++) {
        mbMark.addBox(cx, 0.018, 17.3 + s * 0.65, 2.2, 0.010, 0.36, colLaneCream, { skipBottom: true });
      }
    }
    for (let x = -21.0; x <= 21.0; x += 3.0) {
      mbMark.addBox(x, 0.018, 20.55, 1.4, 0.010, 0.14, colLaneCream, { skipBottom: true });
      mbGlow.addBox(x + 1.5, 0.024, 20.55, 0.16, 0.024, 0.10, colLaneAmber, { skipBottom: true, aoStrength: 0.05 });
      mbMark.addBox(x, 0.018, -19.1, 1.6, 0.010, 0.15, colLaneCream, { skipBottom: true });
    }

    childNodes.push(scene.addNode({ name: "street_asphalt_markings", mesh: grp.index }));
  }

  // =========================================================================
  // 2. banqueta_016m_ramps — Continuous 0.16m Raised Sidewalks, 4 Corner ADA
  //    Wheelchair Ramps + Tactile Domes, 2 Cocheras, Outdoor Café Bistro Sets,
  //    & Recessed Banqueta Tree Wells (100% clear of X=-6 and X=+8 portals!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_ramps");
    const mbConc = grp.addPrimitive(matStone, "banqueta_016m_pavers_curbs_ramps");
    const mbTact = grp.addPrimitive(matGlow, "tactile_domes_and_festoon_lamps");
    const mbCafe = grp.addPrimitive(matIron, "cafe_tables_bollards_faroles");
    const mbBot = grp.addPrimitive(matFoliage, "chapultepec_canopy_trees");

    const northTreeXs = [-18.2, -13.4, -1.6, 3.6, 12.6, 18.2];
    const southTreeXs = [-15.6, -8.8, -2.4, 9.6, 16.0];
    const northHoles = northTreeXs.map((tx) => ({
      xMin: tx - 0.65,
      xMax: tx + 0.65,
      zMin: 15.35,
      zMax: 16.45,
    }));
    const southHoles = [
      { xMin: 1.4, xMax: 5.4, zMin: -16.22, zMax: -13.5 },
      ...southTreeXs.map((tx) => ({
        xMin: tx - 0.60,
        xMax: tx + 0.60,
        zMin: -15.9,
        zMax: -14.8,
      })),
    ];
    const westHoles = [{ xMin: -23.22, xMax: -20.5, zMin: -3.5, zMax: 0.5 }];

    // 4 Sides of raised 0.160m banqueta
    addHorizontalPaverGrid(mbConc, {
      x0: -23.2, x1: 23.2, z0: 12.0, z1: 16.8,
      nx: 76, nz: 10, yBase: 0.160,
      rgba: colBanqueta, rgbaAlt: colBanquetaBasalt,
      tileSize: 0.72, grooveDepth: 0.006, holes: northHoles,
    });
    addHorizontalPaverGrid(mbConc, {
      x0: -23.2, x1: 23.2, z0: -16.2, z1: -12.2,
      nx: 72, nz: 8, yBase: 0.160,
      rgba: colBanqueta, rgbaAlt: shadeColor(colBanqueta, 0.93),
      tileSize: 0.80, grooveDepth: 0.006, holes: southHoles,
    });
    addHorizontalPaverGrid(mbConc, {
      x0: -23.2, x1: -20.0, z0: -12.2, z1: 12.0,
      nx: 7, nz: 40, yBase: 0.160,
      rgba: colBanqueta, rgbaAlt: shadeColor(colBanqueta, 0.93),
      tileSize: 0.80, grooveDepth: 0.006, holes: westHoles,
    });
    addHorizontalPaverGrid(mbConc, {
      x0: 20.0, x1: 23.2, z0: -12.2, z1: 12.0,
      nx: 7, nz: 40, yBase: 0.160,
      rgba: colBanqueta, rgbaAlt: shadeColor(colBanqueta, 0.93),
      tileSize: 0.80, grooveDepth: 0.006,
    });

    // Beveled basalt/cantera perimeter curbs (0.00 -> 0.16m)
    const curbProf = [
      [0.0, 0.0],
      [0.08, 0.0],
      [0.08, 0.12],
      [0.03, 0.165],
      [-0.18, 0.165],
      [-0.18, 0.0],
    ];
    mbConc.addCorniceProfile(0.0, 0.0, 16.8, 46.4, 0.18, curbProf, colBanquetaBasalt, { yaw: 0.0, groundY: 0.0 });
    mbConc.addCorniceProfile(0.0, 0.0, -16.2, 46.4, 0.18, curbProf, colBanquetaBasalt, { yaw: Math.PI, groundY: 0.0 });
    mbConc.addCorniceProfile(-23.2, 0.0, 0.3, 33.0, 0.18, curbProf, colBanquetaBasalt, { yaw: -Math.PI * 0.5, groundY: 0.0 });
    mbConc.addCorniceProfile(23.2, 0.0, 0.3, 33.0, 0.18, curbProf, colBanquetaBasalt, { yaw: Math.PI * 0.5, groundY: 0.0 });

    // 2 Sloped vehicular cochera aprons (-Z at X=3.4 and -X at Z=-1.5)
    mbConc.addFlatQuad([1.4, 0.015, -16.25], [5.4, 0.015, -16.25], [5.4, 0.160, -13.5], [1.4, 0.160, -13.5], colBanqueta, {
      groundY: 0.0,
    });
    mbConc.addFlatQuad([-23.25, 0.015, 0.5], [-23.25, 0.015, -3.5], [-20.5, 0.160, -3.5], [-20.5, 0.160, 0.5], colBanqueta, {
      groundY: 0.0,
    });

    // 4 Corner ADA Wheelchair Ramps + tactile warning domes
    for (const [sx, sz, xe, ze] of [
      [-1, 1, -23.2, 16.8],
      [1, 1, 23.2, 16.8],
      [-1, -1, -23.2, -16.2],
      [1, -1, 23.2, -16.2],
    ]) {
      const rx = xe - sx * 1.45;
      const zOut = ze + sz * 0.08;
      const zIn = ze - sz * 1.45;
      if (sz > 0) {
        mbConc.addFlatQuad([rx - 0.95, 0.164, zIn], [rx - 0.95, 0.015, zOut], [rx + 0.95, 0.015, zOut], [rx + 0.95, 0.164, zIn], colCanteraTrim, { groundY: 0.0 });
      } else {
        mbConc.addFlatQuad([rx - 0.95, 0.015, zOut], [rx - 0.95, 0.164, zIn], [rx + 0.95, 0.164, zIn], [rx + 0.95, 0.015, zOut], colCanteraTrim, { groundY: 0.0 });
      }
      const padZ = ze - sz * 1.15;
      mbTact.addBox(rx, 0.168, padZ, 1.65, 0.016, 0.54, colTactile, { skipBottom: true, aoStrength: 0.06 });
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          mbTact.addCylinder(rx + dx * 0.22, 0.176, padZ + dz * 0.15, 0.028, 0.020, 0.015, 6, colTabachin, {
            groundY: 0.16,
            capBottom: false,
          });
        }
      }
    }

    // Sidewalk Café Bistro Tables & Chairs along Av. Chapultepec (strictly away from X=-6 and X=+8!)
    for (const tx of [-15.8, -11.2, 1.0, 4.2, 12.2, 16.2]) {
      mbCafe.addCylinder(tx, 0.16, 13.5, 0.22, 0.05, 0.74, 10, colBlackSteel, { groundY: 0.16 });
      mbConc.addCylinder(tx, 0.90, 13.5, 0.48, 0.48, 0.05, 14, colCanteraTrim, { groundY: 0.8 });
      for (const sgn of [-1, 1]) {
        const cx = tx + sgn * 0.68;
        mbCafe.addBox(cx, 0.54, 13.5, 0.38, 0.05, 0.38, colCorten, { groundY: 0.16 });
        mbCafe.addCylinder(cx, 0.16, 13.5, 0.025, 0.025, 0.38, 6, colBlackSteel, { groundY: 0.16 });
      }
    }

    // Recessed Banqueta Tree Wells + Flowering Jacaranda & Tabachín Canopy Trees (+ Camellón trees!)
    const allTrees = [
      ...northTreeXs.map((tx, idx) => ({ x: tx, z: 15.9, y: 0.04, c: idx % 2 === 0 ? colJacarandaWarm : colTabachin, s: 411 + idx * 19 })),
      ...southTreeXs.map((tx, idx) => ({ x: tx, z: -15.35, y: 0.04, c: colFoliage, s: 611 + idx * 23 })),
      { x: -16.0, z: 24.6, y: 0.16, c: colTabachin, s: 801 },
      { x: -10.4, z: 24.6, y: 0.16, c: colJacarandaWarm, s: 802 },
      { x: 2.2, z: 24.6, y: 0.16, c: colTabachin, s: 803 },
      { x: 16.8, z: 24.6, y: 0.16, c: colJacarandaWarm, s: 804 },
    ];
    for (const tr of allTrees) {
      mbConc.addRing(tr.x, Math.max(0.155, tr.y), tr.z, 0.48, 0.65, 0.08, 12, colBanquetaBasalt, { groundY: 0.16 });
      mbBot.addTreeCluster(tr.x, tr.y, tr.z, 1, 1.3, 5.8, colBark, tr.c, {
        seed: tr.s,
        trunkSegs: 9,
        canopyLatSegs: 9,
        canopyLonSegs: 12,
        groundY: 0.16,
      });
    }

    for (const lx of [-20.5, -10.8, 1.0, 14.4, 20.5]) {
      addChapuPromenadeLamp(mbCafe, mbTact, lx, 0.16, 16.25, colBlackSteel, colTactile);
    }

    childNodes.push(scene.addNode({ name: "banqueta_016m_ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main — Open Porfirian Cultural Mansion Portal at (-6.0, 12.0)
  //    Clear opening: X in [-7.34, -4.66] (2.68m > 2.4m), Y in [0.16, 3.68] (3.52m > 3.2m)
  //    ZERO wall polygons crossing the doorway aperture!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbStone = grp.addPrimitive(matStone, "entrance_main_porfirian_cantera");
    const mbWood = grp.addPrimitive(matWood, "entrance_main_open_parota_doors");
    const mbIron = grp.addPrimitive(matIron, "entrance_main_artnouveau_marquee");
    const mbGlow = grp.addPrimitive(matGlow, "entrance_main_amber_lanterns");

    const ex = -6.0;
    const ez = 12.0;

    for (const sgn of [-1, 1]) {
      const jx = ex + sgn * 1.54;
      mbStone.addBox(jx, 0.16 + 1.84, ez, 0.40, 3.68, 0.68, colCanteraTrim, { groundY: 0.16 });
      const cx = ex + sgn * 1.90;
      mbStone.addCylinder(cx, 0.16 + 0.42, ez + 0.34, 0.20, 0.17, 3.00, 16, colCanteraRose, {
        flutes: 10,
        rings: 6,
        groundY: 0.16,
      });
      mbStone.addBox(cx, 0.16 + 0.21, ez + 0.34, 0.54, 0.42, 0.54, colBanquetaBasalt, { groundY: 0.16 });
      mbGlow.addSphere(cx + sgn * 0.28, 2.75, ez + 0.56, 0.11, 0.15, 0.11, 7, 10, colTactile, {
        groundY: 2.4,
        aoStrength: 0.05,
      });
    }

    // Art Nouveau wrought-iron & warm glass marquee canopy STRICTLY ABOVE Y = 3.74m!
    mbIron.addBox(ex, 3.84, ez + 0.95, 4.20, 0.16, 1.85, colBlackSteel, { groundY: 3.6 });
    mbGlow.addBox(ex, 3.94, ez + 0.95, 3.85, 0.06, 1.55, colTactile, { aoStrength: 0.06 });
    for (const sgn of [-1, 1]) {
      mbIron.addTube(
        [
          [ex + sgn * 1.85, 4.75, ez + 0.12],
          [ex + sgn * 1.85, 3.90, ez + 1.75],
        ],
        0.025,
        6,
        colBronze,
        { groundY: 3.8 }
      );
    }
    mbStone.addArch(ex, 4.05, ez + 0.16, 3.50, 1.35, 0.52, 0.32, 16, colCanteraRose, {
      spandrel: true,
      keystone: true,
      groundY: 3.8,
    });

    // Twin carved parota doors swung 90 deg OPEN inward against inner jamb walls (X = -7.26 & -4.74)
    for (const sgn of [-1, 1]) {
      const dx = ex + sgn * 1.26;
      mbWood.addBox(dx, 0.16 + 1.62, ez - 0.68, 0.08, 3.24, 1.24, colParotaWood, { groundY: 0.16 });
      mbIron.addCylinder(dx - sgn * 0.06, 1.15, ez - 1.12, 0.018, 0.018, 0.54, 8, colBronze, { groundY: 0.16 });
    }

    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. entrance_secondary — Open Contemporary Corten Bookstore/Roastery Portal at (+8.0, 12.0)
  //    Clear opening: X in [+6.74, +9.26] (2.52m > 2.2m), Y in [0.16, 3.52] (3.36m > 3.0m)
  //    ZERO wall polygons crossing the doorway aperture!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_secondary");
    const mbCorten = grp.addPrimitive(matIron, "entrance_sec_corten_frame_and_doors");
    const mbTimber = grp.addPrimitive(matWood, "entrance_sec_louver_canopy");
    const mbGlow = grp.addPrimitive(matGlow, "entrance_sec_linear_oled");

    const sx = 8.0;
    const sz = 12.0;

    for (const sgn of [-1, 1]) {
      mbCorten.addBox(sx + sgn * 1.48, 0.16 + 1.78, sz + 0.12, 0.36, 3.56, 0.68, colCorten, { groundY: 0.16 });
      mbGlow.addBox(sx + sgn * 1.68, 2.35, sz + 0.42, 0.08, 1.15, 0.10, colTactile, { aoStrength: 0.05 });
    }
    // Cantilevered Corten & Parota louver canopy STRICTLY ABOVE Y = 3.62m!
    mbCorten.addBox(sx, 3.74, sz + 0.78, 3.90, 0.22, 1.65, colCorten, { groundY: 3.5 });
    for (let l = 0; l < 7; l++) {
      mbTimber.addBox(sx, 3.64, sz + 0.15 + l * 0.22, 3.50, 0.06, 0.10, colParotaWood, { groundY: 3.5 });
    }
    mbGlow.addBox(sx, 3.63, sz + 0.78, 2.40, 0.04, 0.14, colTactile, { aoStrength: 0.04 });

    // Open bi-fold steel-and-wood doors tucked 90 deg inward at X = 6.80 & 9.20
    for (const sgn of [-1, 1]) {
      mbCorten.addBox(sx + sgn * 1.20, 0.16 + 1.54, sz - 0.60, 0.07, 3.08, 1.12, colBlackSteel, { groundY: 0.16 });
    }

    childNodes.push(scene.addNode({ name: "entrance_secondary", mesh: grp.index }));
  }

  // =========================================================================
  // 5. hollow_foyer_ground — Two Furnished 5.4m–6.4m Deep Walkable Ground Foyers
  //    Main Gallery Foyer: X in [-10.8, -1.6], Z in [5.6, 12.0] (6.4m > 5.5m)
  //    Secondary Bookstore/Roastery Foyer: X in [4.2, 11.8], Z in [6.6, 12.0] (5.4m > 4.5m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("hollow_foyer_ground");
    const mbFoyer = grp.addPrimitive(matStone, "foyer_mosaic_floors_walls_vaults");
    const mbWood = grp.addPrimitive(matWood, "foyer_bookshelves_roastery_benches");
    const mbMetal = grp.addPrimitive(matIron, "foyer_easels_pendants_elevators");
    const mbGlow = grp.addPrimitive(matGlow, "foyer_warm_pendant_halos");
    const mbBot = grp.addPrimitive(matFoliage, "foyer_indoor_planters");

    // --- MAIN CULTURAL GALLERY FOYER (clear central corridor X in [-7.4, -4.6]) ---
    addHorizontalPaverGrid(mbFoyer, {
      x0: -10.8, x1: -1.6, z0: 5.6, z1: 12.0,
      nx: 18, nz: 14, yBase: 0.164,
      rgba: colPastaCream, rgbaAlt: colPastaOchre,
      tileSize: 0.55, grooveDepth: 0.004, groundY: 0.16,
    });
    addVaultSoffit(mbFoyer, -6.2, 3.88, 5.6, 12.0, 4.6, 0.98, 14, 12, colPastaCream);

    mbFoyer.addBox(-10.85, 2.25, 8.8, 0.24, 4.20, 6.4, colCanteraGold, { groundY: 0.16 });
    mbFoyer.addBox(-1.55, 2.25, 8.8, 0.24, 4.20, 6.4, colCanteraGold, { groundY: 0.16 });
    mbFoyer.addBox(-6.2, 2.25, 5.52, 9.4, 4.20, 0.26, colCanteraRose, { groundY: 0.16 });
    mbFoyer.addArch(-6.0, 0.16, 5.70, 2.8, 3.4, 0.28, 0.26, 12, colCanteraTrim, {
      spandrel: false,
      keystone: true,
      groundY: 0.16,
    });

    // Gallery curator desk & sculpture plinths on East side (X in [-3.8, -2.0])
    mbWood.addBox(-2.9, 0.16 + 0.54, 9.0, 1.30, 1.08, 2.5, colParotaWood, { groundY: 0.16 });
    mbFoyer.addBox(-2.9, 0.16 + 0.55, 6.7, 0.72, 1.10, 0.72, colCanteraTrim, { groundY: 0.16 });
    mbMetal.addSphere(-2.9, 1.62, 6.7, 0.26, 0.34, 0.26, 8, 12, colBronze, { groundY: 1.2 });

    // Gallery benches, art canvases & planters on West side (X in [-10.3, -8.1])
    for (const bz of [7.6, 10.1]) {
      mbWood.addBox(-9.3, 0.16 + 0.24, bz, 0.70, 0.48, 1.6, colParotaWood, { groundY: 0.16 });
      mbWood.addBox(-10.65, 2.05, bz, 0.08, 1.35, 1.75, colTabachin, { groundY: 1.2 });
    }
    mbBot.addTreeCluster(-9.4, 0.55, 6.4, 1, 0.45, 2.0, colBark, colFoliage, {
      seed: 909,
      planter: true,
      trunkSegs: 6,
      canopyLatSegs: 5,
      canopyLonSegs: 7,
      groundY: 0.16,
    });

    // Overhead glowing gallery halo rings (Y = 4.15m > 3.88m!)
    for (const hz of [7.4, 10.0]) {
      mbGlow.addRing(-6.0, 4.15, hz, 0.55, 0.65, 0.06, 16, colTactile, { groundY: 4.0, aoStrength: 0.03 });
    }

    // --- SECONDARY BOOKSTORE & ROASTERY FOYER (clear central corridor X in [6.6, 9.4]) ---
    addHorizontalPaverGrid(mbFoyer, {
      x0: 4.2, x1: 11.8, z0: 6.6, z1: 12.0,
      nx: 16, nz: 12, yBase: 0.164,
      rgba: colWaffleTravertine, rgbaAlt: colCamellonTile,
      tileSize: 0.64, grooveDepth: 0.004, groundY: 0.16,
    });
    mbWood.addBox(8.0, 4.18, 9.3, 7.6, 0.20, 5.4, colParotaWood, { groundY: 3.8 });
    mbGlow.addBox(8.0, 4.05, 9.3, 4.2, 0.05, 3.6, colTactile, { aoStrength: 0.04 });

    mbFoyer.addBox(4.15, 2.15, 9.3, 0.24, 4.0, 5.4, colWaffleTravertine, { groundY: 0.16 });
    mbFoyer.addBox(11.85, 2.15, 9.3, 0.24, 4.0, 5.4, colWaffleTravertine, { groundY: 0.16 });
    mbFoyer.addBox(8.0, 2.15, 6.52, 7.8, 4.0, 0.26, colLoftBrick, { groundY: 0.16 });

    // Specialty coffee roastery bar on West wall (X in [4.5, 5.9])
    mbWood.addBox(5.2, 0.16 + 0.52, 9.4, 1.15, 1.04, 3.0, colParotaWood, { groundY: 0.16 });
    mbMetal.addCylinder(5.2, 1.22, 8.8, 0.22, 0.18, 0.52, 10, colCopper, { groundY: 1.0 });
    // Floor-to-ceiling parota bookshelves on East wall (X in [10.8, 11.6])
    for (let s = 0; s < 5; s++) {
      mbWood.addBox(11.35, 0.55 + s * 0.62, 9.3, 0.55, 0.06, 4.4, colParotaWood, { groundY: 0.16 });
    }
    // Rear elevator doors at Z = 6.68
    for (const exOff of [7.1, 8.9]) {
      mbMetal.addBox(exOff, 0.16 + 1.15, 6.68, 1.12, 2.30, 0.08, colCorten, { groundY: 0.16 });
    }

    childNodes.push(scene.addNode({ name: "hollow_foyer_ground", mesh: grp.index }));
  }

  // =========================================================================
  // 6. buildings_4_facades — 4 Distinct Av. Chapultepec Norte Buildings
  //    (A: NW Porfirian French-Mansard Casona + Corner Turret, B: NE Brick &
  //     Corten Loft Tower, C: SW Regionalista Casona, D: SE Waffle-Grid Studio)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("buildings_4_facades");
    const mbNorthA = grp.addPrimitive(matStone, "bldg_a_porfirian_casona_and_turret");
    const mbNorthB = grp.addPrimitive(matBrickPlaster, "bldg_b_chapu_brick_loft_tower");
    const mbSouthC = grp.addPrimitive(matBrickPlaster, "bldg_c_regionalista_casona");
    const mbSouthD = grp.addPrimitive(matStone, "bldg_d_waffle_grid_studios");
    const mbMetal = grp.addPrimitive(matIron, "facades_balconies_corten_and_gates");
    const mbGlass = grp.addPrimitive(matGlass, "facades_warm_tinted_windows");

    // --- A. BUILDING A: NW PORFIRIAN FRENCH-MANSARD CULTURAL CASONA (X = -20.0..-1.2, Z = -1.0..12.0, H = 15.4m + turret 19.6m) ---
    // +Z facade right at Z = 12.0 with clean cutout for entrance_main [-7.60, -4.40] x [0.10, 4.10]!
    addMasonryFacadeGrid(mbNorthA, {
      origin: [0, 0, 12.0],
      uAxis: [1, 0, 0],
      nAxis: [0, 0, 1],
      u0: -20.0, u1: -1.2,
      y0: 0.16, y1: 14.0,
      nu: 96, ny: 56,
      rgba: colCanteraRose,
      coursePeriod: 0.60,
      blockPeriod: 1.25,
      openings: [{ uMin: -7.60, uMax: -4.40, yMin: 0.10, yMax: 4.10 }],
      groundY: 0.16,
    });
    // -X facade of Building A (X = -20.0, Z = -1.0..12.0)
    addMasonryFacadeGrid(mbNorthA, {
      origin: [-20.0, 0, 0],
      uAxis: [0, 0, 1],
      nAxis: [-1, 0, 0],
      u0: -1.0, u1: 12.0,
      y0: 0.16, y1: 14.0,
      nu: 68, ny: 56,
      rgba: colCanteraGold,
      coursePeriod: 0.60,
      blockPeriod: 1.25,
      groundY: 0.16,
    });
    // Backing massing behind foyer (Z <= 5.4 and upper Y >= 5.5)
    mbNorthA.addBox(-10.6, 7.08, 2.2, 18.6, 13.84, 6.4, colCanteraGold, { groundY: 0.16, skipBottom: true });
    mbNorthA.addBox(-10.6, 9.75, 8.7, 18.6, 8.5, 6.6, colCanteraRose, { groundY: 5.5 });

    // French Mansard roof crest along Building A (Y = 14.0 .. 15.6m) + NW Corner Octagonal Mansard Turret!
    mbNorthA.addPitchedTileRoof(-10.6, 14.0, 5.5, 18.4, 1.45, 12.6, colMansardTerra, {
      ridgeAlong: "x",
      overhang: 0.35,
      tilePitch: 0.42,
      maxCourses: 36,
      groundY: 13.5,
    });
    // NW Corner Porfirian Octagonal Turret at (X = -19.2, Z = 11.2, Y = 0.16 .. 19.5m)
    mbNorthA.addCylinder(-19.2, 0.16, 11.2, 2.15, 2.05, 15.4, 16, colCanteraRose, {
      flutes: 8,
      rings: 10,
      groundY: 0.16,
    });
    mbNorthA.addLathe(
      -19.2,
      15.56,
      11.2,
      [
        [2.28, 0.0],
        [2.10, 0.35],
        [1.72, 1.45],
        [1.15, 2.55],
        [0.32, 3.35],
        [0.08, 3.95],
        [0.0, 4.10],
      ],
      16,
      colMansardTerra,
      { groundY: 15.0 }
    );

    // Fluted pilasters & Porfirian balconies on Building A
    for (const px of [-16.6, -13.0, -9.4, -2.4]) {
      mbNorthA.addCylinder(px, 0.16, 12.12, 0.21, 0.18, 13.6, 14, colCanteraTrim, { flutes: 10, rings: 8, groundY: 0.16 });
    }
    for (const fy of [5.0, 9.2]) {
      for (const wx of [-14.8, -11.2, -6.0, -3.4]) {
        addChapuWindowBalcony(mbNorthA, mbMetal, mbGlass, {
          cx: wx, yFloor: fy, cz: 12.04, yaw: 0.0,
          style: "porfirian", wallCol: colCanteraRose, trimCol: colCanteraTrim, metalCol: colBlackSteel, glassCol: colWarmGlass,
        });
      }
      for (const wz of [1.6, 5.0, 8.2]) {
        addChapuWindowBalcony(mbNorthA, mbMetal, mbGlass, {
          cx: -20.04, yFloor: fy, cz: wz, yaw: -Math.PI * 0.5,
          style: "porfirian", wallCol: colCanteraGold, trimCol: colCanteraTrim, metalCol: colBlackSteel, glassCol: colWarmGlass,
        });
      }
    }
    // Ground-floor café arched vitrines on Building A (away from entrance_main!)
    for (const vx of [-14.8, -11.2, -3.0]) {
      mbGlass.addBox(vx, 0.16 + 1.55, 12.04, 2.1, 2.5, 0.08, colWarmGlass, { groundY: 0.16, skipBottom: true });
      mbNorthA.addArch(vx, 0.16 + 2.80, 12.08, 2.4, 0.85, 0.24, 0.18, 10, colCanteraTrim, { spandrel: false, keystone: true, groundY: 0.16 });
    }

    // --- B. BUILDING B: NE CONTEMPORARY BRICK & CORTEN CHAPULTEPEC LOFT TOWER (X = -1.2..20.0, Z = -1.0..12.0, H = 21.6m) ---
    // +Z facade right at Z = 12.0 with clean cutout for entrance_secondary [6.50, 9.50] x [0.10, 4.00]!
    addMasonryFacadeGrid(mbNorthB, {
      origin: [0, 0, 12.0],
      uAxis: [1, 0, 0],
      nAxis: [0, 0, 1],
      u0: -1.2, u1: 20.0,
      y0: 0.16, y1: 21.6,
      nu: 100, ny: 72,
      rgba: colLoftBrick,
      coursePeriod: 0.45,
      blockPeriod: 0.95,
      ribPeriod: 3.5,
      openings: [{ uMin: 6.50, uMax: 9.50, yMin: 0.10, yMax: 4.00 }],
      groundY: 0.16,
    });
    // +X East facade of Building B (X = +20.0, Z = -1.0..12.0)
    addMasonryFacadeGrid(mbNorthB, {
      origin: [20.0, 0, 0],
      uAxis: [0, 0, -1],
      nAxis: [1, 0, 0],
      u0: -12.0, u1: 1.0,
      y0: 0.16, y1: 21.6,
      nu: 66, ny: 72,
      rgba: colLoftBrick,
      coursePeriod: 0.45,
      blockPeriod: 0.95,
      ribPeriod: 3.2,
      groundY: 0.16,
    });
    // Backing massing behind secondary foyer (Z <= 6.4 and upper Y >= 5.2)
    mbNorthB.addBox(9.4, 10.88, 2.7, 21.0, 21.44, 7.4, colLoftBrick, { groundY: 0.16, skipBottom: true });
    mbNorthB.addBox(9.4, 13.4, 9.2, 21.0, 16.4, 5.6, colLoftBrick, { groundY: 5.2 });

    // 5 Upper stories of cantilevered Corten & black-steel loft terraces on Building B
    for (const fy of [4.8, 8.2, 11.6, 15.0, 18.2]) {
      for (const wx of [1.4, 5.0, 8.6, 12.4, 16.2]) {
        addChapuWindowBalcony(mbNorthB, mbMetal, mbGlass, {
          cx: wx, yFloor: fy, cz: 12.04, yaw: 0.0,
          style: "loft", wallCol: colLoftBrick, trimCol: colCorten, metalCol: colBlackSteel, glassCol: colWarmGlass,
        });
      }
      for (const wz of [1.6, 5.2, 8.8]) {
        addChapuWindowBalcony(mbNorthB, mbMetal, mbGlass, {
          cx: 20.04, yFloor: fy, cz: wz, yaw: Math.PI * 0.5,
          style: "loft", wallCol: colLoftBrick, trimCol: colCorten, metalCol: colBlackSteel, glassCol: colWarmGlass,
        });
      }
    }
    // Ground-floor roastery & gallery vitrines on Building B (away from entrance_secondary!)
    for (const vx of [1.8, 12.8, 16.8]) {
      mbGlass.addBox(vx, 0.16 + 1.55, 12.04, 2.5, 2.6, 0.08, colWarmGlass, { groundY: 0.16, skipBottom: true });
      mbMetal.addBox(vx, 0.16 + 2.95, 12.18, 2.8, 0.18, 0.42, colCorten, { groundY: 0.16 });
    }

    // --- C. BUILDING C: SW ESCUELA TAPATÍA REGIONALISTA CASONA (X = -20.0..0.4, Z = -12.2..-1.0, H = 13.6m) ---
    addMasonryFacadeGrid(mbSouthC, {
      origin: [0, 0, -12.2],
      uAxis: [-1, 0, 0],
      nAxis: [0, 0, -1],
      u0: -0.4, u1: 20.0,
      y0: 0.16, y1: 13.6,
      nu: 90, ny: 50,
      rgba: colRegionalOchre,
      coursePeriod: 0.70,
      blockPeriod: 1.40,
      groundY: 0.16,
    });
    addMasonryFacadeGrid(mbSouthC, {
      origin: [-20.0, 0, 0],
      uAxis: [0, 0, 1],
      nAxis: [-1, 0, 0],
      u0: -12.2, u1: -1.0,
      y0: 0.16, y1: 13.6,
      nu: 54, ny: 50,
      rgba: colRegionalOchre,
      coursePeriod: 0.70,
      blockPeriod: 1.40,
      groundY: 0.16,
    });
    mbSouthC.addBox(-9.8, 6.88, -6.6, 20.2, 13.44, 11.0, colRegionalOchre, { groundY: 0.16, skipBottom: true });

    // Recessed carriage cochera gate on -X at Z = -1.5
    mbMetal.addBox(-20.02, 0.16 + 1.50, -1.5, 0.14, 3.00, 3.4, colBlackSteel, { groundY: 0.16, skipBottom: true });
    for (const fy of [4.6, 8.8]) {
      for (const wx of [-17.2, -13.2, -9.2, -5.2, -1.6]) {
        addChapuWindowBalcony(mbSouthC, mbMetal, mbGlass, {
          cx: wx, yFloor: fy, cz: -12.24, yaw: Math.PI,
          style: "regional", wallCol: colRegionalOchre, trimCol: colCanteraTrim, metalCol: colBlackSteel, glassCol: colWarmGlass,
        });
      }
      for (const wz of [-9.6, -6.2]) {
        addChapuWindowBalcony(mbSouthC, mbMetal, mbGlass, {
          cx: -20.04, yFloor: fy, cz: wz, yaw: -Math.PI * 0.5,
          style: "regional", wallCol: colRegionalOchre, trimCol: colCanteraTrim, metalCol: colBlackSteel, glassCol: colWarmGlass,
        });
      }
    }

    // --- D. BUILDING D: SE MODERNIST WAFFLE-GRID CREATIVE STUDIOS (X = 0.4..20.0, Z = -12.2..-1.0, H = 16.8m) ---
    addMasonryFacadeGrid(mbSouthD, {
      origin: [0, 0, -12.2],
      uAxis: [-1, 0, 0],
      nAxis: [0, 0, -1],
      u0: -20.0, u1: -0.4,
      y0: 0.16, y1: 16.8,
      nu: 90, ny: 60,
      rgba: colWaffleTravertine,
      coursePeriod: 0.80,
      blockPeriod: 1.60,
      ribPeriod: 2.2,
      groundY: 0.16,
    });
    addMasonryFacadeGrid(mbSouthD, {
      origin: [20.0, 0, 0],
      uAxis: [0, 0, -1],
      nAxis: [1, 0, 0],
      u0: 1.0, u1: 12.2,
      y0: 0.16, y1: 16.8,
      nu: 54, ny: 60,
      rgba: colWaffleTravertine,
      coursePeriod: 0.80,
      blockPeriod: 1.60,
      ribPeriod: 2.2,
      groundY: 0.16,
    });
    mbSouthD.addBox(10.2, 8.48, -6.6, 19.4, 16.64, 11.0, colWaffleTravertine, { groundY: 0.16, skipBottom: true });

    // Recessed cochera garage gate on -Z at X = 3.4
    mbMetal.addBox(3.4, 0.16 + 1.45, -12.24, 3.6, 2.90, 0.14, colBlackSteel, { groundY: 0.16, skipBottom: true });
    // Egg-crate brise-soleil horizontal sun shelves on Building D
    for (const sy of [4.5, 8.0, 11.5, 15.0]) {
      mbSouthD.addBox(12.6, sy, -12.48, 13.8, 0.16, 0.56, colCanteraTrim, { groundY: 4.0 });
    }
    for (const fy of [4.8, 8.3, 11.8]) {
      for (const wz of [-9.4, -5.8, -2.8]) {
        addChapuWindowBalcony(mbSouthD, mbMetal, mbGlass, {
          cx: 20.04, yFloor: fy, cz: wz, yaw: Math.PI * 0.5,
          style: "loft", wallCol: colWaffleTravertine, trimCol: colCorten, metalCol: colBlackSteel, glassCol: colWarmGlass,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "buildings_4_facades", mesh: grp.index }));
  }

  // =========================================================================
  // 7. azotea_waterproof_parapets — Waterproofed Terracotta/Cream Roof Decks,
  //    Parapets, Loft Rooftop Cultural Pergola + Festoon Lights, Tinacos,
  //    Warm Copper Solar Water Heaters, HVAC Chillers, & Skylight Domes!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_waterproof_parapets");
    const mbRoof = grp.addPrimitive(matBrickPlaster, "azotea_waterproof_decks_and_parapets");
    const mbEquip = grp.addPrimitive(matIron, "azotea_tinacos_solar_hvac_pergola");
    const mbGlow = grp.addPrimitive(matGlow, "azotea_festoon_lights_and_domes");

    const roofs = [
      { cx: 9.4, cz: 5.5, wx: 20.4, dz: 12.2, y: 21.62, col: colAzoteaCream, pCol: colLoftBrick },
      { cx: -9.8, cz: -6.6, wx: 19.6, dz: 10.4, y: 13.62, col: colAzoteaRed, pCol: colCanteraTrim },
      { cx: 10.2, cz: -6.6, wx: 18.8, dz: 10.4, y: 16.82, col: colAzoteaRed, pCol: colWaffleTravertine },
    ];
    for (const r of roofs) {
      addHorizontalPaverGrid(mbRoof, {
        x0: r.cx - r.wx * 0.5, x1: r.cx + r.wx * 0.5,
        z0: r.cz - r.dz * 0.5, z1: r.cz + r.dz * 0.5,
        nx: 16, nz: 12, yBase: r.y,
        rgba: r.col, rgbaAlt: shadeColor(r.col, 0.94),
        tileSize: 1.5, grooveDepth: 0.008, groundY: r.y - 1.0,
      });
      const hx = r.wx * 0.5, hz = r.dz * 0.5;
      mbRoof.addBox(r.cx, r.y + 0.48, r.cz + hz, r.wx + 0.3, 0.96, 0.30, r.pCol, { groundY: r.y });
      mbRoof.addBox(r.cx, r.y + 0.48, r.cz - hz, r.wx + 0.3, 0.96, 0.30, r.pCol, { groundY: r.y });
      mbRoof.addBox(r.cx - hx, r.y + 0.48, r.cz, 0.30, 0.96, r.dz, r.pCol, { groundY: r.y });
      mbRoof.addBox(r.cx + hx, r.y + 0.48, r.cz, 0.30, 0.96, r.dz, r.pCol, { groundY: r.y });
    }

    // Chapultepec Rooftop Cultural Lounge Pergola & Warm String Lights on Building B (Y = 21.62 .. 24.4m)
    const pCx = 12.5, pCz = 7.2, pY = 21.62;
    for (const dx of [-3.6, 0.0, 3.6]) {
      for (const dz of [-2.2, 2.2]) {
        mbEquip.addCylinder(pCx + dx, pY, pCz + dz, 0.09, 0.09, 2.65, 8, colCorten, { groundY: pY });
      }
    }
    for (let b = 0; b < 9; b++) {
      mbEquip.addBox(pCx - 3.6 + b * 0.9, pY + 2.70, pCz, 0.10, 0.16, 4.8, colParotaWood, { groundY: pY });
      mbGlow.addSphere(pCx - 3.6 + b * 0.9, pY + 2.48, pCz, 0.08, 0.10, 0.08, 6, 8, colTactile, {
        groundY: pY + 2.0,
        aoStrength: 0.04,
      });
    }

    // Tinacos, warm copper evacuated-tube solar water heaters & HVAC chillers
    const tinacos = [
      [2.5, 21.62, 2.2], [4.4, 21.62, 2.2],
      [-15.0, 13.62, -6.5], [-13.1, 13.62, -6.5],
      [14.0, 16.82, -6.4], [15.9, 16.82, -6.4],
    ];
    for (const [tx, ty, tz] of tinacos) {
      mbRoof.addBox(tx, ty + 0.34, tz, 1.25, 0.68, 1.25, colAzoteaCream, { groundY: ty });
      mbEquip.addLathe(
        tx, ty + 0.68, tz,
        [[0.56, 0], [0.58, 0.35], [0.55, 0.42], [0.58, 0.85], [0.55, 0.92], [0.57, 1.18], [0.22, 1.40], [0, 1.44]],
        14, colTinacoBlack, { groundY: ty }
      );
    }

    const solars = [[-8.5, 13.62, -5.8], [-5.2, 13.62, -5.8], [5.5, 16.82, -5.8], [8.8, 16.82, -5.8]];
    for (const [sx, sy, sz] of solars) {
      mbEquip.addTube([[sx - 0.85, sy + 1.16, sz - 0.55], [sx + 0.85, sy + 1.16, sz - 0.55]], 0.22, 12, colAzoteaCream, { groundY: sy });
      for (let t = 0; t < 12; t++) {
        const tx = sx - 0.72 + t * 0.13;
        mbEquip.addTube([[tx, sy + 1.06, sz - 0.45], [tx, sy + 0.16, sz + 0.72]], 0.032, 6, colCopper, { groundY: sy });
      }
    }

    for (const [dx, dy, dz] of [[5.5, 21.62, 8.2], [-3.2, 13.62, -6.6], [13.5, 16.82, -3.2]]) {
      mbRoof.addBox(dx, dy + 0.16, dz, 1.55, 0.32, 1.55, colAzoteaCream, { groundY: dy });
      mbGlow.addSphere(dx, dy + 0.32, dz, 0.68, 0.36, 0.68, 7, 12, colTactile, { groundY: dy, aoStrength: 0.08 });
    }

    childNodes.push(scene.addNode({ name: "azotea_waterproof_parapets", mesh: grp.index }));
  }

  scene.addNode({
    name: `${entry.id}_Root`,
    children: childNodes,
    isRoot: true,
    extras: { shardId: entry.id, tier: entry.tier, category: entry.category, license: "MIT" },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_C183.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM: entry.dimensionsM ?? {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex || "#FF6B00",
    parts: [`${entry.id}_Root`, ...entry.requiredParts],
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0 ? { entrances: entry.entrances } : {}),
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC183();
