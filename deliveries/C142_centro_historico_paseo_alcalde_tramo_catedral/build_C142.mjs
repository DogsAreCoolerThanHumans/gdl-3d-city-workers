#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C142
 * Centro Historico Paseo Alcalde Tramo Catedral Sur (Guadalajara, Jalisco)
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
const SHARD_ID = "C142";
const BUILDER_NAME = "build_C142.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Paseo Fray Antonio Alcalde";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = list.find((s) => s.id === id);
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

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function addSegmentedSlab(pool, cx, y0, cz, sx, sy, sz, nxSeg, nzSeg, baseCol, altCol, opts = {}) {
  const dx = sx / nxSeg;
  const dz = sz / nzSeg;
  const xStart = cx - sx * 0.5;
  const zStart = cz - sz * 0.5;
  const gap = opts.gap ?? 0.0;
  const groundY = opts.groundY ?? 0.0;
  for (let ix = 0; ix < nxSeg; ix++) {
    for (let iz = 0; iz < nzSeg; iz++) {
      const col = (ix + iz) % 2 === 0 ? baseCol : altCol;
      const jitter = ((ix * 7 + iz * 13) % 5 - 2) * 0.025;
      const mb = pool.get(24);
      mb.addBox(
        xStart + (ix + 0.5) * dx,
        y0 + sy * 0.5,
        zStart + (iz + 0.5) * dz,
        Math.max(0.05, dx - gap),
        sy,
        Math.max(0.05, dz - gap),
        shadeColor(col, 1.0 + jitter),
        { groundY, aoStrength: opts.aoStrength ?? 0.28, uvScale: opts.uvScale ?? 0.45 }
      );
    }
  }
}

function addBeveledCurbRun(pool, x0, z0, x1, z1, curbY, curbW, segLen, colTop, colSide) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const count = Math.max(1, Math.round(len / segLen));
  const yaw = Math.atan2(-dz, dx);
  const stepX = dx / count;
  const stepZ = dz / count;
  const unitL = len / count;

  for (let i = 0; i < count; i++) {
    const cx = x0 + (i + 0.5) * stepX;
    const cz = z0 + (i + 0.5) * stepZ;
    const f = 0.94 + ((i * 11) % 7) * 0.018;
    const mb = pool.get(48);
    // Lower curb cheek
    mb.addBox(cx, curbY * 0.36, cz, Math.max(0.08, unitL - 0.015), curbY * 0.72, curbW, shadeColor(colSide, f), {
      yaw,
      groundY: 0.0,
      aoStrength: 0.35,
    });
    // Slightly inset upper chamfered curb nose
    mb.addBox(cx, curbY * 0.86, cz, Math.max(0.08, unitL - 0.015), curbY * 0.28, curbW * 0.86, shadeColor(colTop, f), {
      yaw,
      groundY: 0.0,
      aoStrength: 0.24,
    });
  }
}

function addRecessedWindow(poolMasonry, poolGlass, poolIron, cx, cy, cz, w, h, dirZ, colFrame, colGlass, colIron, hasBalcony = false) {
  // dirZ = +1 means window faces +Z; -1 faces -Z
  const dOut = dirZ;
  const frameT = 0.14;
  const depth = 0.28;

  // Recessed glass pane
  poolGlass.get(24).addBox(cx, cy, cz - dOut * 0.16, w - 0.12, h - 0.12, 0.06, colGlass, {
    aoStrength: 0.25,
    uvScale: 0.6,
  });

  // Molded surround: sill, lintel, left/right jambs
  const m = poolMasonry.get(160);
  m.addBox(cx, cy - h * 0.5 - frameT * 0.45, cz + dOut * 0.08, w + 0.38, frameT * 1.15, depth + 0.14, colFrame, { aoStrength: 0.32 });
  m.addBox(cx, cy + h * 0.5 + frameT * 0.55, cz + dOut * 0.10, w + 0.46, frameT * 1.4, depth + 0.18, colFrame, { aoStrength: 0.28 });
  // Pediment crown accent
  m.addBox(cx, cy + h * 0.5 + frameT * 1.45, cz + dOut * 0.12, w + 0.22, 0.09, depth + 0.10, shadeColor(colFrame, 0.92), { aoStrength: 0.25 });
  m.addBox(cx - w * 0.5 - frameT * 0.45, cy, cz + dOut * 0.02, frameT, h + 0.08, depth, colFrame, { aoStrength: 0.32 });
  m.addBox(cx + w * 0.5 + frameT * 0.45, cy, cz + dOut * 0.02, frameT, h + 0.08, depth, colFrame, { aoStrength: 0.32 });

  // Vertical & horizontal muntin bars
  const ir = poolIron.get(160);
  ir.addBox(cx, cy, cz - dOut * 0.10, 0.045, h - 0.12, 0.05, colIron, { aoStrength: 0.2 });
  ir.addBox(cx, cy + h * 0.14, cz - dOut * 0.10, w - 0.12, 0.045, 0.05, colIron, { aoStrength: 0.2 });

  if (hasBalcony) {
    const bDepth = 0.72;
    const bWidth = w + 0.62;
    const floorY = cy - h * 0.5 - 0.08;
    const railH = 0.94;
    // Stone slab + two sculpted corbel brackets
    const ms = poolMasonry.get(96);
    ms.addBox(cx, floorY, cz + dOut * (bDepth * 0.5), bWidth, 0.16, bDepth, shadeColor(colFrame, 0.95), { aoStrength: 0.34 });
    ms.addBox(cx - bWidth * 0.36, floorY - 0.22, cz + dOut * (bDepth * 0.35), 0.18, 0.32, bDepth * 0.68, shadeColor(colFrame, 0.88));
    ms.addBox(cx + bWidth * 0.36, floorY - 0.22, cz + dOut * (bDepth * 0.35), 0.18, 0.32, bDepth * 0.68, shadeColor(colFrame, 0.88));

    // Wrought-iron balcony railing & balusters
    const railPool = poolIron.get(360);
    const frontZ = cz + dOut * (bDepth - 0.06);
    railPool.addBox(cx, floorY + 0.08 + railH, frontZ, bWidth - 0.06, 0.055, 0.055, colIron);
    railPool.addBox(cx, floorY + 0.16, frontZ, bWidth - 0.06, 0.04, 0.04, colIron);
    railPool.addBox(cx - bWidth * 0.5 + 0.05, floorY + 0.08 + railH, cz + dOut * (bDepth * 0.5), 0.05, 0.055, bDepth - 0.08, colIron);
    railPool.addBox(cx + bWidth * 0.5 - 0.05, floorY + 0.08 + railH, cz + dOut * (bDepth * 0.5), 0.05, 0.055, bDepth - 0.08, colIron);
    const nBal = Math.max(4, Math.floor(bWidth / 0.42));
    for (let i = 0; i <= nBal; i++) {
      const bx = cx - bWidth * 0.5 + 0.06 + (i / nBal) * (bWidth - 0.12);
      railPool.addBox(bx, floorY + 0.08 + railH * 0.5, frontZ, 0.032, railH, 0.032, colIron);
    }
    const bz = cz + dOut * (bDepth * 0.5);
    railPool.addBox(cx - bWidth * 0.5 + 0.05, floorY + 0.08 + railH * 0.5, bz, 0.032, railH, 0.032, colIron);
    railPool.addBox(cx + bWidth * 0.5 - 0.05, floorY + 0.08 + railH * 0.5, bz, 0.032, railH, 0.032, colIron);
  }
}

function addFacadeBayGroup(
  poolMasonry,
  poolGlass,
  poolIron,
  poolTerra,
  x0,
  x1,
  zFace,
  dirZ,
  floors,
  floorH,
  yBase,
  colWall,
  colTrim,
  colGlass,
  colIron,
  colTerra,
  opts = {}
) {
  const width = x1 - x0;
  const cx = (x0 + x1) * 0.5;
  const totalH = floors * floorH;
  const depth = opts.depth ?? 1.2;
  const skipGround = Boolean(opts.skipGround);
  const startFloor = skipGround ? 1 : 0;

  // Main upper wall backing
  if (skipGround) {
    const upperH = totalH - floorH;
    poolMasonry.get(48).addBox(cx, yBase + floorH + upperH * 0.5, zFace - dirZ * (depth * 0.5), width, upperH, depth, colWall, {
      aoStrength: 0.36,
      uvScale: 0.3,
    });
  } else {
    poolMasonry.get(48).addBox(cx, yBase + totalH * 0.5, zFace - dirZ * (depth * 0.5), width, totalH, depth, colWall, {
      aoStrength: 0.38,
      uvScale: 0.3,
    });
  }

  // Ground-floor stone wainscot / rusticated dado (if not skipped)
  if (!skipGround && opts.addGroundArcade !== true) {
    poolMasonry.get(24).addBox(cx, yBase + 0.55, zFace + dirZ * 0.04, width, 1.1, 0.14, shadeColor(colTrim, 0.88), { aoStrength: 0.4 });
  }

  // Horizontal stringcourses at each floor + cornice at top
  const bayCols = Math.max(1, Math.round(width / 4.8));
  const bayW = width / bayCols;
  for (let f = 1; f < floors; f++) {
    const yf = yBase + f * floorH;
    poolMasonry.get(24).addBox(cx, yf, zFace + dirZ * 0.10, width + 0.1, 0.22, 0.24, colTrim, { aoStrength: 0.3 });
  }

  // Sculpted classical cornice along top edge (centered at cx)
  const corniceMb = poolMasonry.get(240);
  const yaw = dirZ > 0 ? 0 : Math.PI;
  corniceMb.addCorniceProfile(cx, yBase + totalH, zFace, width, 0.46, null, colTrim, {
    yaw,
    height: 0.50,
    centered: true,
    aoStrength: 0.28,
  });

  // Vertical pilasters between bays
  for (let b = 0; b <= bayCols; b++) {
    const px = x0 + b * bayW;
    const pilY0 = skipGround ? yBase + floorH : yBase;
    const pilH = skipGround ? totalH - floorH : totalH;
    poolMasonry.get(48).addBox(px, pilY0 + pilH * 0.5, zFace + dirZ * 0.08, 0.34, pilH, 0.20, shadeColor(colTrim, 0.96), {
      aoStrength: 0.34,
    });
    // Pilaster capital
    poolMasonry.get(24).addBox(px, yBase + totalH - 0.18, zFace + dirZ * 0.14, 0.48, 0.24, 0.28, colTrim);
  }

  // Windows and ground doors
  for (let f = startFloor; f < floors; f++) {
    const yf = yBase + f * floorH;
    for (let b = 0; b < bayCols; b++) {
      const bx = x0 + (b + 0.5) * bayW;
      if (f === 0) {
        // Tall recessed colonial doorway / storefront arch
        addRecessedWindow(
          poolMasonry,
          poolGlass,
          poolIron,
          bx,
          yf + floorH * 0.44,
          zFace,
          Math.min(2.25, bayW * 0.52),
          Math.min(3.15, floorH * 0.78),
          dirZ,
          colTrim,
          colGlass,
          colIron,
          false
        );
        // Subtle timber lintel accent
        poolTerra.get(24).addBox(bx, yf + floorH * 0.85, zFace + dirZ * 0.12, Math.min(2.5, bayW * 0.60), 0.14, 0.22, colTerra);
      } else {
        addRecessedWindow(
          poolMasonry,
          poolGlass,
          poolIron,
          bx,
          yf + floorH * 0.52,
          zFace,
          Math.min(1.65, bayW * 0.42),
          Math.min(2.15, floorH * 0.62),
          dirZ,
          colTrim,
          colGlass,
          colIron,
          f >= 1 && (f < floors - 1 || floors <= 3)
        );
      }
    }
  }
}

function addSolarHeater(poolMetal, poolGlass, cx, yBase, cz, yaw, colFrame, colTank, colPanel) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, yBase + ly, cz - lx * s + lz * c];

  const m = poolMetal.get(180);
  // Frame legs
  m.addBox(...xf(-0.7, 0.55, -0.5), 0.08, 1.1, 0.08, colFrame, { yaw });
  m.addBox(...xf(0.7, 0.55, -0.5), 0.08, 1.1, 0.08, colFrame, { yaw });
  m.addBox(...xf(-0.7, 0.28, 0.65), 0.08, 0.56, 0.08, colFrame, { yaw });
  m.addBox(...xf(0.7, 0.28, 0.65), 0.08, 0.56, 0.08, colFrame, { yaw });

  // Horizontal storage tank cylinder approximated cleanly as segmented cylinder
  const [tx, ty, tz] = xf(0, 1.12, -0.45);
  m.addBox(tx, ty, tz, 1.78, 0.46, 0.46, colTank, { yaw });
  m.addBox(tx, ty, tz, 1.84, 0.34, 0.50, shadeColor(colTank, 0.92), { yaw });

  // Sloped collector tubes/panel
  const gp = poolGlass.get(140);
  const nTubes = 7;
  for (let i = 0; i < nTubes; i++) {
    const lx = -0.72 + (i / (nTubes - 1)) * 1.44;
    const [px, py, pz] = xf(lx, 0.68, 0.14);
    gp.addBox(px, py, pz, 0.10, 0.06, 1.38, colPanel, { yaw });
  }
}

function addHvacEnclosure(poolMetal, cx, yBase, cz, w, h, d, colBody, colLouver) {
  const m = poolMetal.get(220);
  // Concrete/metal curb pad
  m.addBox(cx, yBase + 0.10, cz, w + 0.3, 0.20, d + 0.3, shadeColor(colBody, 0.85));
  // Main unit cabinet
  m.addBox(cx, yBase + 0.20 + h * 0.5, cz, w, h, d, colBody);
  // Louvered screen walls around perimeter
  const slatCount = 4;
  for (let i = 0; i < slatCount; i++) {
    const sy = yBase + 0.38 + (i / slatCount) * (h + 0.15);
    m.addBox(cx, sy, cz + d * 0.5 + 0.16, w + 0.36, 0.10, 0.05, colLouver);
    m.addBox(cx, sy, cz - d * 0.5 - 0.16, w + 0.36, 0.10, 0.05, colLouver);
    m.addBox(cx + w * 0.5 + 0.16, sy, cz, 0.05, 0.10, d + 0.36, colLouver);
    m.addBox(cx - w * 0.5 - 0.16, sy, cz, 0.05, 0.10, d + 0.36, colLouver);
  }
  // Dual fan rings on top
  const fanR = Math.min(w, d) * 0.26;
  m.addCylinder(cx - w * 0.22, yBase + 0.20 + h, cz, fanR, fanR * 0.96, 0.12, 12, shadeColor(colLouver, 0.72));
  m.addCylinder(cx + w * 0.22, yBase + 0.20 + h, cz, fanR, fanR * 0.96, 0.12, 12, shadeColor(colLouver, 0.72));
}

function addHeritageLamp(poolIron, poolAmber, x, yBase, z, yaw, colIron, colAmber) {
  const ir = poolIron.get(280);
  const am = poolAmber.get(160);
  // Octagonal plinth base
  ir.addCylinder(x, yBase, z, 0.28, 0.20, 0.65, 8, shadeColor(colIron, 0.92), { groundY: yBase });
  ir.addCylinder(x, yBase + 0.65, z, 0.22, 0.14, 0.28, 8, colIron, { groundY: yBase });
  // Tapered cast-iron fluted standard
  ir.addCylinder(x, yBase + 0.93, z, 0.11, 0.065, 3.65, 10, colIron, { groundY: yBase });
  // Ornamental collar rings
  ir.addCylinder(x, yBase + 2.55, z, 0.12, 0.12, 0.09, 10, shadeColor(colIron, 1.15));
  ir.addCylinder(x, yBase + 4.48, z, 0.14, 0.10, 0.14, 10, shadeColor(colIron, 1.15));
  // Twin cross-arms
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  ir.addBox(x, yBase + 4.58, z, 1.18, 0.065, 0.065, colIron, { yaw });
  for (const side of [-1, 1]) {
    const gx = x + side * 0.56 * c;
    const gz = z - side * 0.56 * s;
    ir.addCylinder(gx, yBase + 4.61, gz, 0.09, 0.13, 0.12, 8, colIron);
    am.addSphere(gx, yBase + 4.92, gz, 0.21, 8, 10, colAmber, { groundY: yBase });
    // Finial cap above globe
    ir.addCylinder(gx, yBase + 5.10, gz, 0.16, 0.02, 0.14, 8, colIron);
  }
}

function addPaseoBench(poolIron, poolWood, x, yBase, z, yaw, colIron, colWood) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [x + lx * c + lz * s, yBase + ly, z - lx * s + lz * c];

  const ir = poolIron.get(160);
  const wd = poolWood.get(180);
  // Three wrought-iron leg frames
  for (const lx of [-0.92, 0, 0.92]) {
    ir.addBox(...xf(lx, 0.23, 0), 0.06, 0.46, 0.52, colIron, { yaw, groundY: yBase });
    ir.addBox(...xf(lx, 0.64, -0.24), 0.06, 0.46, 0.06, colIron, { yaw });
    ir.addBox(...xf(lx, 0.56, 0.02), 0.05, 0.05, 0.50, colIron, { yaw });
  }
  // Seat slats
  for (let i = 0; i < 4; i++) {
    const lz = -0.15 + i * 0.11;
    wd.addBox(...xf(0, 0.47, lz), 2.15, 0.045, 0.085, shadeColor(colWood, 0.94 + i * 0.03), { yaw });
  }
  // Backrest slats
  for (let i = 0; i < 3; i++) {
    const ly = 0.64 + i * 0.11;
    wd.addBox(...xf(0, ly, -0.22), 2.15, 0.08, 0.045, shadeColor(colWood, 0.96 + i * 0.02), { yaw });
  }
}

function buildC142() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C142_Paseo_Alcalde_Tramo_Catedral_Sur");

  // Strictly Zero-Blue Warm Centro Historico Materials
  const matRoad = scene.addMaterial("Asfalto_Y_Recinto_Alcalde", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matCantera = scene.addMaterial("Cantera_Dorada_Centro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matFacade = scene.addMaterial("Fachadas_Estuco_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerra = scene.addMaterial("Teja_Terracota_Azoteas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Forjada_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Colonial_Ambar", {
    baseColorFactor: [0.38, 0.30, 0.22, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Primavera_Jacaranda", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matAmberOled = scene.addMaterial("Luminarias_Ambar_Paseo", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.60, 0.15],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json (strictly warm, zero cool-blue/cyan)
  const colCanteraLight = hexToLinear("#DFC5A2");
  const colCanteraGold = hexToLinear("#C9A173");
  const colTerracotta = hexToLinear("#8E4B32");
  const colTerracottaBright = hexToLinear("#A95C3A");
  const colBasalt = hexToLinear("#3A3632");
  const colAsphalt = hexToLinear("#2C2926");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3E7C59");
  const colPrimavera = hexToLinear("#E8AD3D");
  const colJacarandaWarm = hexToLinear("#9A5B6E"); // warm plum-mauve blossom (R > B)
  const colJacarandaSoft = hexToLinear("#B47284");
  const colAmber = hexToLinear("#FFB74D");
  const colTactileYellow = hexToLinear("#E3A328");
  const colIvory = hexToLinear("#EFE5D5");
  const colOchreWall = hexToLinear("#D8B88C");
  const colSiennaWall = hexToLinear("#BC7B56");
  const colWhiteRoof = hexToLinear("#E6DEC8");
  const colIronDark = hexToLinear("#26221E");
  const colBronze = hexToLinear("#9E6E3E");
  const colWood = hexToLinear("#784B2A");
  const colGlassWarm = hexToLinear("#4D3E30");
  const colSoil = hexToLinear("#4E3C2D");
  const colHvac = hexToLinear("#9E9589");

  const rand = seededRand(14202026);
  const nodeMap = new Map();

  // Coordinate Plan:
  //   Full parcel: X in [-34, +34] (68m), Z in [-46, +46] (92m), base Y = 0.000
  //   +Z Street Carriageway: Z in [+40, +46]
  //   +Z Front Banqueta (0.16m): Z in [+34, +40], X in [-30, +30]
  //   South_Facade_Block_Stepped: X in [-30, +30], Z in [+14, +34]
  //     -> entrance_main open portal at (localX = 0, localZ = +34.0), width 4.2m, height 4.6m, hollow depth 6.4m (Z: +27.6..+34.0)
  //   Central Paseo Alcalde Promenade (0.16m): X in [-30, +30], Z in [-10, +14]
  //   North_Facade_Block_Stepped: X in [-30, +30], Z in [-38, -10]
  //   -Z Rear Banqueta (0.16m): Z in [-42, -38], X in [-30, +30]
  //   -Z Rear Street Carriageway: Z in [-46, -42]
  //   West/East Side Lanes: X in [-34, -30] and X in [+30, +34]
  const CURB_H = 0.16;

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matRoad, "road_base");
    const poolCantera = createPrimPool(grp, matCantera, "banqueta_slabs");
    const poolIron = createPrimPool(grp, matIron, "drain_grates");

    // Full base asphalt bed strictly starting at Y = 0.0000
    poolRoad.get(24).addBox(0, 0.006, 0, 68.0, 0.012, 92.0, colAsphalt, { groundY: 0.0, uvScale: 0.2 });

    // Subtle stone lane divider strips on +Z and -Z streets
    for (let x = -28; x <= 28; x += 6) {
      poolCantera.get(24).addBox(x, 0.016, 43.0, 2.8, 0.012, 0.18, shadeColor(colCanteraLight, 0.88), { groundY: 0.0 });
      poolCantera.get(24).addBox(x, 0.016, -44.0, 2.2, 0.012, 0.16, shadeColor(colCanteraLight, 0.85), { groundY: 0.0 });
    }

    // Raised 0.16m concrete/cantera sidewalks (banquetas)
    // South +Z wide promenade sidewalk (Z: +34..+40, X: -30..+30)
    addSegmentedSlab(poolCantera, 0, 0.0, 37.0, 60.0, CURB_H, 6.0, 10, 2, colCanteraLight, shadeColor(colCanteraLight, 0.94), { gap: 0.03 });
    // Central Paseo Fray Antonio Alcalde pedestrian plaza (Z: -10..+14, X: -30..+30)
    addSegmentedSlab(poolCantera, 0, 0.0, 2.0, 60.0, CURB_H, 24.0, 10, 4, colCanteraLight, colCanteraGold, { gap: 0.04 });
    // Dark recinto decorative runner band along central Paseo spine
    addSegmentedSlab(poolRoad, 0, 0.004, 2.0, 8.4, CURB_H, 23.8, 2, 6, colBasalt, shadeColor(colBasalt, 1.12), { gap: 0.03 });
    // North -Z sidewalk (Z: -42..-38, X: -30..+30)
    addSegmentedSlab(poolCantera, 0, 0.0, -40.0, 60.0, CURB_H, 4.0, 10, 1, colCanteraLight, shadeColor(colCanteraLight, 0.93), { gap: 0.03 });
    // Side building pads under North & South blocks so interior/walkway bases sit flush at 0.16m
    poolCantera.get(24).addBox(0, CURB_H * 0.5, -24.0, 60.0, CURB_H, 28.0, shadeColor(colCanteraLight, 0.91), { groundY: 0.0 });
    poolCantera.get(24).addBox(0, CURB_H * 0.5, 24.0, 60.0, CURB_H, 20.0, shadeColor(colCanteraLight, 0.91), { groundY: 0.0 });

    // Beveled curbs along all major perimeter edges
    addBeveledCurbRun(poolCantera, -29.8, 40.0, 29.8, 40.0, CURB_H, 0.30, 3.0, colCanteraGold, colBasalt);
    addBeveledCurbRun(poolCantera, -29.8, -42.0, 29.8, -42.0, CURB_H, 0.30, 3.0, colCanteraGold, colBasalt);
    addBeveledCurbRun(poolCantera, -30.0, -41.8, -30.0, 39.8, CURB_H, 0.30, 3.0, colCanteraGold, colBasalt);
    addBeveledCurbRun(poolCantera, 30.0, -41.8, 30.0, 39.8, CURB_H, 0.30, 3.0, colCanteraGold, colBasalt);

    // Storm-drain grates recessed along curb gutters
    for (const gx of [-18, -6, 6, 18]) {
      for (const gz of [40.35, -42.35]) {
        poolIron.get(24).addBox(gx, 0.02, gz, 0.95, 0.03, 0.45, colIronDark, { groundY: 0.0 });
        for (let b = -2; b <= 2; b++) {
          poolIron.get(24).addBox(gx + b * 0.16, 0.038, gz, 0.04, 0.02, 0.42, shadeColor(colBronze, 0.65));
        }
      }
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({
      name: "Sidewalk_Banqueta_016m_BeveledCurb",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matCantera, "ramp_concrete");
    const poolTac = createPrimPool(grp, matAmberOled, "tactile_yellow_domes");

    const corners = [
      // South +Z corners and central portal crosswalk ramp
      { x: -28.0, z: 39.2, yaw: 0 },
      { x: 28.0, z: 39.2, yaw: 0 },
      { x: -2.2, z: 39.2, yaw: 0 },
      { x: 2.2, z: 39.2, yaw: 0 },
      // North -Z corners
      { x: -28.0, z: -41.2, yaw: Math.PI },
      { x: 28.0, z: -41.2, yaw: Math.PI },
      // Side lane crossings at Central Paseo Alcalde
      { x: -29.2, z: 2.0, yaw: -Math.PI * 0.5 },
      { x: 29.2, z: 2.0, yaw: Math.PI * 0.5 },
    ];

    for (const r of corners) {
      const c = Math.cos(r.yaw);
      const s = Math.sin(r.yaw);
      const xf = (lx, ly, lz) => [r.x + lx * c + lz * s, ly, r.z - lx * s + lz * c];

      // Flared concrete sloped ramp pad
      poolConc.get(48).addBox(...xf(0, 0.085, 0.05), 2.1, 0.17, 1.5, shadeColor(colCanteraLight, 0.90), { yaw: r.yaw, groundY: 0.0 });
      poolConc.get(24).addBox(...xf(-1.2, 0.09, 0.05), 0.36, 0.16, 1.45, colCanteraGold, { yaw: r.yaw, groundY: 0.0 });
      poolConc.get(24).addBox(...xf(1.2, 0.09, 0.05), 0.36, 0.16, 1.45, colCanteraGold, { yaw: r.yaw, groundY: 0.0 });

      // Tactile warning strip plate
      poolTac.get(24).addBox(...xf(0, 0.172, 0.42), 1.85, 0.022, 0.56, colTactileYellow, { yaw: r.yaw });

      // Sculpted tactile warning ribs/domes
      for (let ix = -2; ix <= 2; ix++) {
        for (const iz of [-0.14, 0.14]) {
          const [dx, dy, dz] = xf(ix * 0.34, 0.183, 0.42 + iz);
          poolTac.get(24).addCylinder(dx, dy, dz, 0.042, 0.028, 0.024, 6, colAmber, { groundY: 0.16 });
        }
      }
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({
      name: "Wheelchair_Tactile_Corner_Ramps",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matCantera, "driveway_aprons");
    const poolGrate = createPrimPool(grp, matIron, "driveway_grates");

    const aprons = [
      { x: -30.0, z: 24.0, w: 5.2, side: -1 },
      { x: 30.0, z: 24.0, w: 5.2, side: 1 },
      { x: -30.0, z: -24.0, w: 5.2, side: -1 },
      { x: 30.0, z: -24.0, w: 5.2, side: 1 },
    ];

    for (const a of aprons) {
      const yaw = a.side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      // Stepped sloped apron plates transitioning 0.16m -> 0.015m
      for (let s = 0; s < 5; s++) {
        const t = s / 4;
        const h = CURB_H * (1.0 - t * 0.85);
        const ox = a.x + a.side * (t * 0.95 - 0.35);
        poolApron.get(24).addBox(ox, h * 0.5, a.z, 0.24, h, a.w - t * 0.4, shadeColor(colBasalt, 1.15 - t * 0.12), {
          groundY: 0.0,
        });
      }
      // Flared cheek wings
      for (const sz of [-1, 1]) {
        poolApron.get(24).addBox(a.x + a.side * 0.12, 0.09, a.z + sz * (a.w * 0.52), 1.1, 0.18, 0.34, colCanteraGold, {
          groundY: 0.0,
        });
      }
      // Cross-channel trench drain
      poolGrate.get(48).addBox(a.x + a.side * 0.85, 0.025, a.z, 0.28, 0.03, a.w * 0.92, colIronDark, { yaw: 0 });
      for (let k = -8; k <= 8; k++) {
        poolGrate.get(24).addBox(a.x + a.side * 0.85, 0.042, a.z + k * 0.26, 0.25, 0.018, 0.04, shadeColor(colBronze, 0.72), { yaw: yaw * 0 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({
      name: "Recessed_Driveway_Aprons",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolStone = createPrimPool(grp, matCantera, "tree_pit_curbs");
    const poolIron = createPrimPool(grp, matIron, "tree_grates");
    const poolBot = createPrimPool(grp, matBotanical, "tree_canopies");

    // All tree pits sit strictly inside raised banquetas and central Paseo plaza (never on asphalt!)
    const trees = [
      // +Z front banqueta flanking entrance_main (leaving clear X in [-8, +8] sightline)
      { x: -22.5, z: 37.2, kind: "primavera", h: 7.4 },
      { x: -12.5, z: 37.2, kind: "jacaranda", h: 8.1 },
      { x: 12.5, z: 37.2, kind: "jacaranda", h: 7.8 },
      { x: 22.5, z: 37.2, kind: "primavera", h: 7.2 },
      // Central Paseo Alcalde grand plaza planters (twin rows)
      { x: -21.0, z: 6.5, kind: "jacaranda", h: 9.2 },
      { x: -11.5, z: 6.5, kind: "primavera", h: 8.4 },
      { x: 11.5, z: 6.5, kind: "primavera", h: 8.6 },
      { x: 21.0, z: 6.5, kind: "jacaranda", h: 9.0 },
      { x: -21.0, z: -2.5, kind: "primavera", h: 8.2 },
      { x: -11.5, z: -2.5, kind: "laurel", h: 8.8 },
      { x: 11.5, z: -2.5, kind: "laurel", h: 8.7 },
      { x: 21.0, z: -2.5, kind: "primavera", h: 8.1 },
      // -Z rear banqueta pits
      { x: -18.0, z: -40.0, kind: "laurel", h: 7.0 },
      { x: 18.0, z: -40.0, kind: "jacaranda", h: 7.5 },
    ];

    for (const tr of trees) {
      const pitS = 2.15;
      // Stone curb surround resting on 0.16m banqueta
      const pSt = poolStone.get(120);
      pSt.addBox(tr.x, CURB_H + 0.08, tr.z + pitS * 0.5, pitS + 0.24, 0.16, 0.20, colCanteraGold, { groundY: CURB_H });
      pSt.addBox(tr.x, CURB_H + 0.08, tr.z - pitS * 0.5, pitS + 0.24, 0.16, 0.20, colCanteraGold, { groundY: CURB_H });
      pSt.addBox(tr.x - pitS * 0.5, CURB_H + 0.08, tr.z, 0.20, 0.16, pitS, colCanteraGold, { groundY: CURB_H });
      pSt.addBox(tr.x + pitS * 0.5, CURB_H + 0.08, tr.z, 0.20, 0.16, pitS, colCanteraGold, { groundY: CURB_H });
      // Soil mulch pad
      pSt.addBox(tr.x, CURB_H + 0.04, tr.z, pitS - 0.1, 0.08, pitS - 0.1, colSoil, { groundY: CURB_H });

      // Cast-iron decorative tree grate bars
      const gr = poolIron.get(120);
      for (let g = -3; g <= 3; g++) {
        if (Math.abs(g) === 0) continue;
        gr.addBox(tr.x + g * 0.24, CURB_H + 0.11, tr.z, 0.04, 0.025, pitS - 0.28, colIronDark);
        gr.addBox(tr.x, CURB_H + 0.11, tr.z + g * 0.24, pitS - 0.28, 0.025, 0.04, colIronDark);
      }

      // Canopy colors strictly warm/jade (zero cool blue)
      const folColor =
        tr.kind === "primavera"
          ? colPrimavera
          : tr.kind === "jacaranda"
            ? colJacarandaWarm
            : colJade;
      const accentColor =
        tr.kind === "primavera"
          ? shadeColor(colAmber, 0.96)
          : tr.kind === "jacaranda"
            ? colJacarandaSoft
            : colFoliage;

      poolBot.get(1200).addTreeCluster(tr.x, CURB_H + 0.06, tr.z, 2, 0.95, tr.h, colWood, folColor, {
        trunkSegs: 7,
        canopyLatSegs: 5,
        canopyLonSegs: 7,
        seed: Math.round((tr.x + 50) * 13 + (tr.z + 50) * 29),
        aoStrength: 0.32,
      });
      // Secondary blossom/foliage crown tuft for richer silhouette
      poolBot.get(600).addSphere(
        tr.x + (rand() - 0.5) * 1.1,
        CURB_H + tr.h * 0.72,
        tr.z + (rand() - 0.5) * 1.1,
        1.55 + rand() * 0.45,
        6,
        8,
        accentColor,
        { groundY: CURB_H }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({
      name: "OffAsphalt_TreePits_Jacaranda_Primavera",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 5. entrance_main (TRUE OPEN walkable portal on +Z facade, X=0, Z=+34.0)
  //    Width = 4.2m (X in [-2.1, +2.1]), Height = 4.6m (Y in [0.16, 4.76]),
  //    Hollow walkable depth = 6.4m (Z in [+27.6, +34.0])
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolCantera = createPrimPool(grp, matCantera, "entrance_portal_stone");
    const poolIron = createPrimPool(grp, matIron, "entrance_marquee_iron");
    const poolGlass = createPrimPool(grp, matGlass, "entrance_transom_glass");
    const poolAmber = createPrimPool(grp, matAmberOled, "entrance_oled_soffit");

    const portalZ = 34.0;
    const portalW = 4.2;
    const portalH = 4.6;
    const depth = 6.4; // hollow vestibule extends from Z=34.0 inward to Z=27.6
    const y0 = CURB_H;

    // Fluted neoclassical cantera jamb pilasters flanking the OPEN doorway
    for (const side of [-1, 1]) {
      const px = side * (portalW * 0.5 + 0.45);
      const st = poolCantera.get(380);
      st.addBox(px, y0 + portalH * 0.5, portalZ + 0.16, 0.90, portalH, 0.85, colCanteraGold, { groundY: y0 });
      st.addCylinder(px, y0 + 0.45, portalZ + 0.52, 0.28, 0.24, portalH - 0.85, 16, colCanteraLight, {
        flutes: 12,
        fluteDepth: 0.08,
        groundY: y0,
      });
      // Base plinth & molded capital
      st.addBox(px, y0 + 0.22, portalZ + 0.52, 0.72, 0.45, 0.72, shadeColor(colCanteraGold, 0.92));
      st.addBox(px, y0 + portalH - 0.20, portalZ + 0.52, 0.78, 0.40, 0.78, colCanteraLight);
    }

    // Sculpted archivolted transom lintel STRICTLY ABOVE portal opening (Y >= y0 + portalH)
    poolCantera.get(320).addArch(0, y0 + portalH, portalZ + 0.22, portalW + 1.4, 2.1, 0.95, 0.55, 18, colCanteraGold, {
      aoStrength: 0.28,
    });
    poolCantera.get(64).addBox(0, y0 + portalH + 0.35, portalZ - 0.1, portalW + 2.4, 0.7, 1.15, colCanteraLight);
    poolGlass.get(48).addBox(0, y0 + portalH + 0.82, portalZ + 0.05, portalW - 0.2, 1.15, 0.08, colGlassWarm);

    // Projecting bronze marquee canopy at Y = y0 + portalH + 0.05 with warm amber OLED soffit strips
    const marqY = y0 + portalH + 0.05;
    poolIron.get(96).addBox(0, marqY + 0.14, portalZ + 1.45, portalW + 2.2, 0.26, 2.6, colIronDark);
    poolIron.get(48).addBox(0, marqY + 0.28, portalZ + 1.45, portalW + 2.4, 0.08, 2.8, colBronze);
    for (const sx of [-1.8, -0.9, 0, 0.9, 1.8]) {
      poolAmber.get(24).addBox(sx, marqY - 0.005, portalZ + 1.45, 0.14, 0.04, 2.15, colAmber);
    }
    // Diagonal bronze tension tie-rods holding marquee
    for (const side of [-1, 1]) {
      poolIron.get(48).addTube(
        [
          [side * (portalW * 0.5 + 0.75), marqY + 0.26, portalZ + 2.35],
          [side * (portalW * 0.5 + 0.75), marqY + 1.85, portalZ + 0.25],
        ],
        0.038,
        8,
        colBronze
      );
    }

    // Hollow Walkable Interior Vestibule (Z from 34.0 inward to 27.6, completely clear centerline!)
    const zBack = portalZ - depth;
    const midZ = (portalZ + zBack) * 0.5;
    const vestW = portalW + 2.6;
    // Interior inlaid travertine floor
    poolCantera.get(48).addBox(0, y0 + 0.02, midZ, vestW, 0.04, depth, colIvory, { groundY: y0 });
    poolCantera.get(24).addBox(0, y0 + 0.025, midZ, 2.2, 0.04, depth - 0.6, colBasalt, { groundY: y0 });
    // Left & right interior vestibule walls with recessed arched niches
    for (const side of [-1, 1]) {
      const wx = side * (vestW * 0.5);
      poolCantera.get(48).addBox(wx, y0 + portalH * 0.5 + 0.4, midZ, 0.40, portalH + 0.8, depth, colCanteraLight, { groundY: y0 });
      poolCantera.get(24).addBox(wx - side * 0.24, y0 + 0.65, midZ, 0.10, 1.3, depth - 0.4, colCanteraGold);
      // Warm amber wall sconces along interior vestibule
      for (const sz of [32.2, 29.8]) {
        poolIron.get(24).addBox(wx - side * 0.22, y0 + 2.65, sz, 0.12, 0.24, 0.18, colBronze);
        poolAmber.get(24).addBox(wx - side * 0.26, y0 + 2.82, sz, 0.10, 0.18, 0.14, colAmber);
      }
    }
    // Interior coffered vestibule ceiling + warm amber perimeter cove
    poolCantera.get(48).addBox(0, y0 + portalH + 0.65, midZ, vestW, 0.35, depth, colIvory);
    for (let rib = 0; rib < 4; rib++) {
      const rz = zBack + 0.8 + rib * 1.6;
      poolCantera.get(24).addBox(0, y0 + portalH + 0.42, rz, vestW - 0.4, 0.18, 0.24, colCanteraGold);
    }
    poolAmber.get(48).addBox(0, y0 + portalH + 0.46, midZ, vestW - 1.2, 0.06, depth - 1.0, colAmber);

    // Interior rear wall far back at Z = 27.6 (so full 6.4m depth is open and walkable!)
    poolCantera.get(48).addBox(0, y0 + portalH * 0.5 + 0.4, zBack - 0.2, vestW, portalH + 0.8, 0.4, shadeColor(colCanteraGold, 0.88), { groundY: y0 });
    poolGlass.get(24).addBox(0, y0 + 2.1, zBack + 0.02, 2.8, 3.6, 0.08, colGlassWarm);
    poolIron.get(24).addBox(0, y0 + 2.1, zBack + 0.06, 0.06, 3.6, 0.08, colIronDark);

    nodeMap.set("entrance_main", scene.addNode({
      name: "entrance_main",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 6. South_Facade_Block_Stepped (X in [-30, +30], Z in [+14, +34])
  //    Front +Z wall SPLIT around entrance_main (X in [-2.1, +2.1], Y < 4.76)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolM = createPrimPool(grp, matFacade, "south_masonry");
    const poolG = createPrimPool(grp, matGlass, "south_glass");
    const poolI = createPrimPool(grp, matIron, "south_iron");
    const poolT = createPrimPool(grp, matTerra, "south_terra");

    const y0 = CURB_H;
    const zFront = 34.0;
    const zRear = 14.0;
    const fH = 3.65;

    // Massing wings behind the facade (hollow center behind entrance_main Z in [+27.6, +34.0])
    // West wing: X in [-30, -3.5], 4 stories (14.6m) stepped down at far west (-30..-18, 3 stories = 10.95m)
    poolM.get(48).addBox(-24.0, y0 + (3 * fH) * 0.5, 24.0, 12.0, 3 * fH, 19.6, shadeColor(colOchreWall, 0.94), { groundY: y0 });
    poolM.get(48).addBox(-10.8, y0 + (4 * fH) * 0.5, 24.0, 14.4, 4 * fH, 19.6, colCanteraLight, { groundY: y0 });
    // East wing: X in [+3.5, +30], 3 stories (+18..+30) & 4 stories (+3.5..+18)
    poolM.get(48).addBox(10.8, y0 + (4 * fH) * 0.5, 24.0, 14.4, 4 * fH, 19.6, colSiennaWall, { groundY: y0 });
    poolM.get(48).addBox(24.0, y0 + (3 * fH) * 0.5, 24.0, 12.0, 3 * fH, 19.6, shadeColor(colIvory, 0.95), { groundY: y0 });
    // Central rear core behind the 6.4m hollow vestibule (Z in [+14.0, +27.4])
    poolM.get(48).addBox(0, y0 + (4 * fH) * 0.5, 20.7, 7.4, 4 * fH, 13.4, shadeColor(colCanteraGold, 0.92), { groundY: y0 });
    // Upper transom block STRICTLY ABOVE entrance_main (Y >= y0 + 5.1, X in [-3.5, +3.5], Z in [+27.4, +34.0])
    const upperY0 = y0 + 5.1;
    const upperH = 4 * fH - 5.1;
    poolM.get(48).addBox(0, upperY0 + upperH * 0.5, 30.7, 7.0, upperH, 6.6, colCanteraLight);

    // +Z Street-facing detailed stepped facades (SPLIT around portal X in [-2.1, +2.1]!)
    addFacadeBayGroup(poolM, poolG, poolI, poolT, -30.0, -18.0, zFront, 1, 3, fH, y0, colOchreWall, colCanteraLight, colGlassWarm, colIronDark, colTerracotta);
    addFacadeBayGroup(poolM, poolG, poolI, poolT, -18.0, -3.5, zFront, 1, 4, fH, y0, colCanteraLight, colCanteraGold, colGlassWarm, colIronDark, colTerracotta);
    addFacadeBayGroup(poolM, poolG, poolI, poolT, 3.5, 18.0, zFront, 1, 4, fH, y0, colSiennaWall, colCanteraLight, colGlassWarm, colIronDark, colTerracotta);
    addFacadeBayGroup(poolM, poolG, poolI, poolT, 18.0, 30.0, zFront, 1, 3, fH, y0, colIvory, colCanteraGold, colGlassWarm, colIronDark, colTerracotta);

    // Central upper bay above entrance_main (strictly Y >= y0 + 2*fH = 7.46m!)
    addFacadeBayGroup(poolM, poolG, poolI, poolT, -3.5, 3.5, zFront, 1, 2, fH, y0 + 2 * fH, colCanteraLight, colCanteraGold, colGlassWarm, colIronDark, colTerracotta);

    // -Z Plaza-facing detailed stepped facades (overlooking Paseo Alcalde central plaza)
    addFacadeBayGroup(poolM, poolG, poolI, poolT, -30.0, -18.0, zRear, -1, 3, fH, y0, colOchreWall, colCanteraLight, colGlassWarm, colIronDark, colTerracotta);
    addFacadeBayGroup(poolM, poolG, poolI, poolT, -18.0, 0.0, zRear, -1, 4, fH, y0, colCanteraLight, colCanteraGold, colGlassWarm, colIronDark, colTerracotta);
    addFacadeBayGroup(poolM, poolG, poolI, poolT, 0.0, 18.0, zRear, -1, 4, fH, y0, colSiennaWall, colCanteraLight, colGlassWarm, colIronDark, colTerracotta);
    addFacadeBayGroup(poolM, poolG, poolI, poolT, 18.0, 30.0, zRear, -1, 3, fH, y0, colIvory, colCanteraGold, colGlassWarm, colIronDark, colTerracotta);

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({
      name: "South_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 7. North_Facade_Block_Stepped (X in [-30, +30], Z in [-38, -10])
  //    Authentic stepped 2-to-5-story Centro Historico portales block
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolM = createPrimPool(grp, matFacade, "north_masonry");
    const poolG = createPrimPool(grp, matGlass, "north_glass");
    const poolI = createPrimPool(grp, matIron, "north_iron");
    const poolT = createPrimPool(grp, matTerra, "north_terra");

    const y0 = CURB_H;
    const zFront = -10.0; // faces +Z toward Central Paseo Alcalde Plaza
    const zRear = -38.0;  // faces -Z toward rear street
    const fH = 3.55;

    // Stepped massing blocks (2, 4, 5, 3 stories for authentic Guadalajara skyline)
    poolM.get(48).addBox(-23.0, y0 + (2 * fH) * 0.5, -24.0, 14.0, 2 * fH, 27.6, shadeColor(colIvory, 0.94), { groundY: y0 });
    poolM.get(48).addBox(-9.0, y0 + (4 * fH) * 0.5, -24.0, 14.0, 4 * fH, 27.6, colCanteraLight, { groundY: y0 });
    poolM.get(48).addBox(5.5, y0 + (4 * fH + 2.4) * 0.5, -24.0, 15.0, 4 * fH + 2.4, 27.6, colOchreWall, { groundY: y0 });
    poolM.get(48).addBox(21.5, y0 + (3 * fH) * 0.5, -24.0, 17.0, 3 * fH, 27.6, colSiennaWall, { groundY: y0 });

    // Ground-floor portales arcade projecting slightly along Paseo plaza face
    const arcadeMb = poolM.get(800);
    arcadeMb.addArcadeRow(0.0, y0, -9.2, 12, 4.8, fH * 0.96, 1.35, 0.68, colCanteraGold, {
      centered: true,
      aoStrength: 0.34,
    });

    // +Z Plaza-facing detailed facades above ground arcade
    addFacadeBayGroup(poolM, poolG, poolI, poolT, -30.0, -16.0, zFront, 1, 2, fH, y0, colIvory, colCanteraGold, colGlassWarm, colIronDark, colTerracotta, { skipGround: true });
    addFacadeBayGroup(poolM, poolG, poolI, poolT, -16.0, -2.0, zFront, 1, 4, fH, y0, colCanteraLight, colCanteraGold, colGlassWarm, colIronDark, colTerracotta, { skipGround: true });
    addFacadeBayGroup(poolM, poolG, poolI, poolT, -2.0, 13.0, zFront, 1, 4, fH, y0, colOchreWall, colCanteraLight, colGlassWarm, colIronDark, colTerracotta, { skipGround: true });
    addFacadeBayGroup(poolM, poolG, poolI, poolT, 13.0, 30.0, zFront, 1, 3, fH, y0, colSiennaWall, colCanteraLight, colGlassWarm, colIronDark, colTerracotta, { skipGround: true });

    // -Z Rear street-facing stepped facades
    addFacadeBayGroup(poolM, poolG, poolI, poolT, -30.0, -16.0, zRear, -1, 2, fH, y0, colIvory, colCanteraGold, colGlassWarm, colIronDark, colTerracotta);
    addFacadeBayGroup(poolM, poolG, poolI, poolT, -16.0, -2.0, zRear, -1, 4, fH, y0, colCanteraLight, colCanteraGold, colGlassWarm, colIronDark, colTerracotta);
    addFacadeBayGroup(poolM, poolG, poolI, poolT, -2.0, 13.0, zRear, -1, 4, fH, y0, colOchreWall, colCanteraLight, colGlassWarm, colIronDark, colTerracotta);
    addFacadeBayGroup(poolM, poolG, poolI, poolT, 13.0, 30.0, zRear, -1, 3, fH, y0, colSiennaWall, colCanteraLight, colGlassWarm, colIronDark, colTerracotta);

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({
      name: "North_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets
  //    Elastomeric white roofs, terracotta pitched eaves, parapets,
  //    skylights, solar heaters, tinacos & screened HVAC units
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolRoof = createPrimPool(grp, matFacade, "azotea_membranes_parapets");
    const poolTerra = createPrimPool(grp, matTerra, "terracotta_tiles");
    const poolMetal = createPrimPool(grp, matIron, "hvac_solar_tinacos");
    const poolGlass = createPrimPool(grp, matGlass, "skylights_collectors");

    const roofs = [
      // South block rooftops
      { cx: -24.0, cz: 24.0, w: 12.0, d: 19.6, y: CURB_H + 3 * 3.65, style: "terracotta" },
      { cx: -10.8, cz: 24.0, w: 14.4, d: 19.6, y: CURB_H + 4 * 3.65, style: "white" },
      { cx: 0.0, cz: 24.0, w: 7.4, d: 19.6, y: CURB_H + 4 * 3.65, style: "white" },
      { cx: 10.8, cz: 24.0, w: 14.4, d: 19.6, y: CURB_H + 4 * 3.65, style: "terracotta" },
      { cx: 24.0, cz: 24.0, w: 12.0, d: 19.6, y: CURB_H + 3 * 3.65, style: "white" },
      // North block rooftops
      { cx: -23.0, cz: -24.0, w: 14.0, d: 27.6, y: CURB_H + 2 * 3.55, style: "terracotta" },
      { cx: -9.0, cz: -24.0, w: 14.0, d: 27.6, y: CURB_H + 4 * 3.55, style: "white" },
      { cx: 5.5, cz: -24.0, w: 15.0, d: 27.6, y: CURB_H + 4 * 3.55 + 2.4, style: "white" },
      { cx: 21.5, cz: -24.0, w: 17.0, d: 27.6, y: CURB_H + 3 * 3.55, style: "terracotta" },
    ];

    for (const rf of roofs) {
      const pR = poolRoof.get(220);
      // Membrane slab
      const memCol = rf.style === "white" ? colWhiteRoof : shadeColor(colTerracotta, 0.96);
      pR.addBox(rf.cx, rf.y + 0.08, rf.cz, rf.w - 0.5, 0.16, rf.d - 0.5, memCol);

      // Perimeter stepped parapets + cantera coping stones
      const parH = 0.85;
      pR.addBox(rf.cx, rf.y + parH * 0.5, rf.cz + rf.d * 0.5 - 0.18, rf.w, parH, 0.36, colCanteraLight);
      pR.addBox(rf.cx, rf.y + parH * 0.5, rf.cz - rf.d * 0.5 + 0.18, rf.w, parH, 0.36, colCanteraLight);
      pR.addBox(rf.cx - rf.w * 0.5 + 0.18, rf.y + parH * 0.5, rf.cz, 0.36, parH, rf.d, colCanteraLight);
      pR.addBox(rf.cx + rf.w * 0.5 - 0.18, rf.y + parH * 0.5, rf.cz, 0.36, parH, rf.d, colCanteraLight);
      // Coping caps
      pR.addBox(rf.cx, rf.y + parH + 0.06, rf.cz + rf.d * 0.5 - 0.18, rf.w + 0.14, 0.12, 0.48, colCanteraGold);
      pR.addBox(rf.cx, rf.y + parH + 0.06, rf.cz - rf.d * 0.5 + 0.18, rf.w + 0.14, 0.12, 0.48, colCanteraGold);

      if (rf.style === "terracotta") {
        // Pitched terracotta clay tile roof pavilion
        poolTerra.get(900).addPitchedTileRoof(
          rf.cx,
          rf.y + 0.16,
          rf.cz,
          rf.w - 1.8,
          1.35,
          rf.d - 2.6,
          colTerracottaBright,
          { ridgeAlong: "x", aoStrength: 0.3 }
        );
      } else {
        // Skylight lantern with warm amber glazing
        const sw = Math.min(4.2, rf.w * 0.35);
        const sd = Math.min(5.2, rf.d * 0.25);
        poolRoof.get(48).addBox(rf.cx, rf.y + 0.45, rf.cz - 2.4, sw + 0.4, 0.65, sd + 0.4, colCanteraGold);
        poolGlass.get(48).addBox(rf.cx, rf.y + 0.85, rf.cz - 2.4, sw, 0.24, sd, colGlassWarm);
        // Screened HVAC unit
        addHvacEnclosure(poolMetal, rf.cx - rf.w * 0.22, rf.y + 0.16, rf.cz + rf.d * 0.22, 2.2, 1.15, 1.6, colHvac, colBasalt);
        // Solar water heater
        addSolarHeater(poolMetal, poolGlass, rf.cx + rf.w * 0.20, rf.y + 0.16, rf.cz + rf.d * 0.20, 0, colIronDark, colBronze, colGlassWarm);
        // Rooftop tinaco water tanks on low brick plinths
        poolRoof.get(24).addBox(rf.cx + rf.w * 0.24, rf.y + 0.35, rf.cz - rf.d * 0.26, 1.8, 0.4, 1.8, colCanteraGold);
        poolMetal.get(96).addCylinder(rf.cx + rf.w * 0.24, rf.y + 0.55, rf.cz - rf.d * 0.26, 0.62, 0.58, 1.25, 12, shadeColor(colBasalt, 0.92));
      }
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({
      name: "Terracotta_White_Azoteas_Parapets",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIron, "street_iron_furniture");
    const poolAmber = createPrimPool(grp, matAmberOled, "street_amber_oled");
    const poolStone = createPrimPool(grp, matCantera, "street_sign_plinths");
    const poolWood = createPrimPool(grp, matTerra, "street_bench_wood");

    // Heritage twin-globe streetlamp standards along +Z banqueta & Central Paseo plaza
    const lampCoords = [
      // +Z front banqueta
      { x: -26.5, z: 38.4, yaw: 0 },
      { x: -16.5, z: 38.4, yaw: 0 },
      { x: -7.0, z: 38.4, yaw: 0 },
      { x: 7.0, z: 38.4, yaw: 0 },
      { x: 16.5, z: 38.4, yaw: 0 },
      { x: 26.5, z: 38.4, yaw: 0 },
      // Central Paseo Alcalde promenade
      { x: -16.0, z: 10.5, yaw: 0 },
      { x: -5.5, z: 10.5, yaw: 0 },
      { x: 5.5, z: 10.5, yaw: 0 },
      { x: 16.0, z: 10.5, yaw: 0 },
      { x: -16.0, z: -6.5, yaw: 0 },
      { x: -5.5, z: -6.5, yaw: 0 },
      { x: 5.5, z: -6.5, yaw: 0 },
      { x: 16.0, z: -6.5, yaw: 0 },
      // -Z rear banqueta
      { x: -22.0, z: -40.4, yaw: 0 },
      { x: 0.0, z: -40.4, yaw: 0 },
      { x: 22.0, z: -40.4, yaw: 0 },
    ];
    for (const lp of lampCoords) {
      addHeritageLamp(poolIron, poolAmber, lp.x, CURB_H, lp.z, lp.yaw, colIronDark, colAmber);
    }

    // Cast-iron bollards along +Z curb & flanking entrance_main plaza apron
    const bollardXs = [-24, -20, -16, -12, -8, -4.5, 4.5, 8, 12, 16, 20, 24];
    for (const bx of bollardXs) {
      const ir = poolIron.get(64);
      ir.addCylinder(bx, CURB_H, 39.4, 0.11, 0.085, 0.88, 10, colIronDark, { groundY: CURB_H });
      ir.addCylinder(bx, CURB_H + 0.82, 39.4, 0.095, 0.095, 0.07, 10, colBronze);
      poolAmber.get(24).addCylinder(bx, CURB_H + 0.72, 39.4, 0.092, 0.092, 0.055, 10, colAmber);
    }

    // Promenade benches on Central Paseo Alcalde & +Z front plaza
    const benches = [
      { x: -16.2, z: 2.0, yaw: Math.PI * 0.5 },
      { x: -6.5, z: 2.0, yaw: -Math.PI * 0.5 },
      { x: 6.5, z: 2.0, yaw: Math.PI * 0.5 },
      { x: 16.2, z: 2.0, yaw: -Math.PI * 0.5 },
      { x: -14.5, z: 36.2, yaw: Math.PI },
      { x: 14.5, z: 36.2, yaw: Math.PI },
    ];
    for (const b of benches) {
      addPaseoBench(poolIron, poolWood, b.x, CURB_H, b.z, b.yaw, colIronDark, colWood);
    }

    // Historic wayfinding & street-name totems ("Paseo Fray Antonio Alcalde")
    const totems = [
      { x: -5.2, z: 37.2, yaw: 0 },
      { x: 5.2, z: 37.2, yaw: 0 },
      { x: 0.0, z: 2.0, yaw: 0 },
    ];
    for (const tm of totems) {
      const st = poolStone.get(48);
      st.addBox(tm.x, CURB_H + 0.25, tm.z, 0.92, 0.50, 0.56, colCanteraGold, { yaw: tm.yaw, groundY: CURB_H });
      poolIron.get(48).addBox(tm.x, CURB_H + 1.45, tm.z, 0.68, 1.90, 0.16, colIronDark, { yaw: tm.yaw });
      poolAmber.get(24).addBox(tm.x, CURB_H + 2.28, tm.z + 0.09, 0.58, 0.18, 0.04, colAmber, { yaw: tm.yaw });
      poolAmber.get(24).addBox(tm.x, CURB_H + 2.28, tm.z - 0.09, 0.58, 0.18, 0.04, colAmber, { yaw: tm.yaw });
      poolStone.get(24).addBox(tm.x, CURB_H + 1.38, tm.z + 0.09, 0.54, 1.25, 0.03, colIvory, { yaw: tm.yaw });
      poolStone.get(24).addBox(tm.x, CURB_H + 1.38, tm.z - 0.09, 0.54, 1.25, 0.03, colIvory, { yaw: tm.yaw });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({
      name: "Streetlamps_Bollards_Signage",
      mesh: grp.index,
    }));
  }

  // Assemble exact Root node with all requiredParts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childOrder = [
    ...entry.requiredParts.filter((p) => p !== rootName),
    ...(entry.requiredParts.includes("entrance_main") ? [] : ["entrance_main"]),
  ];
  const childNodeIndices = childOrder.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) {
      throw new Error(`Missing required child node: ${name}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const dimX = Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(3));
  const dimY = Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(3));
  const dimZ = Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(3));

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
    yawDeg: entry.yawDeg ?? 0,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0,
    dimensionsM: {
      widthX: dimX,
      heightY: dimY,
      depthZ: dimZ,
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childOrder],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 34.0,
        widthM: 4.2,
        heightM: 4.6,
        hollowDepthM: 6.4,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(
    `[BUILD OK] ${entry.id} -> ${entry.glbFile} | tris=${stats.triangles} | kb=${stats.kb} | verts=${stats.vertices} | nodes=${stats.nodes} | minY=${stats.bboxMin[1].toFixed(4)} | maxY=${stats.bboxMax[1].toFixed(4)}`
  );
  console.log(`  dims=${dimX}x${dimY}x${dimZ}m (target ${entry.dimensionsM.widthX}x${entry.dimensionsM.heightY}x${entry.dimensionsM.depthZ}m)`);
  console.log(`  targetTris=[${entry.targetTris.min}, ${entry.targetTris.max}] | maxFileKb=${entry.maxFileKb}`);
}

buildC142();
