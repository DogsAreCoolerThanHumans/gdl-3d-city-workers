#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C153
 * Centro Historico Av Federalismo Tramo Agua Azul (Guadalajara, Jalisco)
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
const SHARD_ID = "C153";
const BUILDER_NAME = "build_C153.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Federalismo Sur";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = list.find((s) => s && s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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

/**
 * Helper to draw a beveled horizontal curb segment along X from x0 to x1 at Z=zEdge.
 * facingSign = +1 means curb faces +Z (road is at Z > zEdge, sidewalk at Z < zEdge).
 * facingSign = -1 means curb faces -Z (road is at Z < zEdge, sidewalk at Z > zEdge).
 */
function addCurbRunX(pool, x0, x1, zEdge, y0, height, width, facingSign, col) {
  const len = Math.abs(x1 - x0);
  if (len < 0.05) return;
  const cx = (x0 + x1) * 0.5;
  const mb = pool.get(48);
  const bevel = 0.04;
  const topY = y0 + height;
  const bevelY = topY - bevel;
  const zOuter = zEdge;
  const zBevel = zEdge - facingSign * bevel;
  const zBack = zEdge - facingSign * width;

  // Front vertical face, chamfered bevel lip, top flat, back vertical face
  const yPts = [
    [zOuter, y0],
    [zOuter, bevelY],
    [zBevel, topY],
    [zBack, topY],
    [zBack, y0],
  ];
  const xa = Math.min(x0, x1);
  const xb = Math.max(x0, x1);
  for (let i = 0; i < yPts.length - 1; i++) {
    const [za, ya] = yPts[i];
    const [zb, yb] = yPts[i + 1];
    if (facingSign > 0) {
      mb.addFlatQuad([xa, ya, za], [xb, ya, za], [xb, yb, zb], [xa, yb, zb], col, { uvScale: 0.45 });
    } else {
      mb.addFlatQuad([xb, ya, za], [xa, ya, za], [xa, yb, zb], [xb, yb, zb], col, { uvScale: 0.45 });
    }
  }
  // End caps
  mb.addBox(xa + 0.02, y0 + height * 0.5, zEdge - facingSign * width * 0.5, 0.04, height, width, shadeColor(col, 0.92), { skipBottom: true });
  mb.addBox(xb - 0.02, y0 + height * 0.5, zEdge - facingSign * width * 0.5, 0.04, height, width, shadeColor(col, 0.92), { skipBottom: true });
  void cx;
}

/**
 * Helper to add a beveled curb segment along Z from z0 to z1 at X=xEdge.
 */
function addCurbRunZ(pool, z0, z1, xEdge, y0, height, width, facingSign, col) {
  const len = Math.abs(z1 - z0);
  if (len < 0.05) return;
  const mb = pool.get(48);
  const bevel = 0.04;
  const topY = y0 + height;
  const bevelY = topY - bevel;
  const xOuter = xEdge;
  const xBevel = xEdge - facingSign * bevel;
  const xBack = xEdge - facingSign * width;
  const za = Math.min(z0, z1);
  const zb = Math.max(z0, z1);

  const pts = [
    [xOuter, y0],
    [xOuter, bevelY],
    [xBevel, topY],
    [xBack, topY],
    [xBack, y0],
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    const [xA, yA] = pts[i];
    const [xB, yB] = pts[i + 1];
    if (facingSign > 0) {
      mb.addFlatQuad([xA, yA, zb], [xA, yA, za], [xB, yB, za], [xB, yB, zb], col, { uvScale: 0.45 });
    } else {
      mb.addFlatQuad([xA, yA, za], [xA, yA, zb], [xB, yB, zb], [xB, yB, za], col, { uvScale: 0.45 });
    }
  }
}

/**
 * Recessed window with frame, glass pane, sill, lintel, and optional wrought-iron balcony.
 */
function addWindowAssembly(
  mbWall, mbTrim, mbGlass, mbIron,
  cx, ySill, zFace, w, h, facingSign,
  opts = {}
) {
  const frameDepth = 0.24;
  const frameW = 0.14;
  const colSill = opts.colSill ?? hexToLinear("#DFC5A2");
  const colFrame = opts.colFrame ?? hexToLinear("#3A3632");
  const colIron = opts.colIron ?? hexToLinear("#2C2926");
  const colGlass = opts.colGlass ?? hexToLinear("#4D4236");
  const zOut = zFace + facingSign * 0.08;
  const zMid = zFace + facingSign * 0.01;
  const zIn = zFace - facingSign * 0.08;
  const cy = ySill + h * 0.5;

  // Sill projecting outward
  mbTrim.addBox(cx, ySill - 0.07, zFace + facingSign * 0.16, w + 0.36, 0.14, 0.36, shadeColor(colSill, 1.02));
  // Corbel brackets under sill
  mbTrim.addBox(cx - w * 0.42, ySill - 0.22, zFace + facingSign * 0.12, 0.12, 0.18, 0.22, shadeColor(colSill, 0.90));
  mbTrim.addBox(cx + w * 0.42, ySill - 0.22, zFace + facingSign * 0.12, 0.12, 0.18, 0.22, shadeColor(colSill, 0.90));

  // Side jambs & top lintel/hood mold
  mbTrim.addBox(cx - w * 0.5 - frameW * 0.5, cy, zMid, frameW, h, frameDepth, shadeColor(colSill, 0.96));
  mbTrim.addBox(cx + w * 0.5 + frameW * 0.5, cy, zMid, frameW, h, frameDepth, shadeColor(colSill, 0.96));
  mbTrim.addBox(cx, ySill + h + 0.12, zFace + facingSign * 0.14, w + 0.44, 0.24, 0.34, shadeColor(colSill, 1.04));
  // Keystone center accent on upper hood
  mbTrim.addBox(cx, ySill + h + 0.18, zFace + facingSign * 0.20, 0.22, 0.32, 0.18, shadeColor(colSill, 1.08));

  // Recessed dark interior reveal backing
  mbWall.addBox(cx, cy, zIn - facingSign * 0.04, w, h, 0.06, shadeColor(colFrame, 0.72), { skipBottom: true });

  // Warm tinted glass pane
  mbGlass.addBox(cx, cy, zIn + facingSign * 0.02, w - 0.08, h - 0.08, 0.03, colGlass, { skipBottom: true });

  // Window mullions (vertical center + horizontal transom)
  mbIron.addBox(cx, cy, zIn + facingSign * 0.05, 0.06, h - 0.04, 0.06, colFrame, { skipBottom: true });
  mbIron.addBox(cx, ySill + h * 0.62, zIn + facingSign * 0.05, w - 0.04, 0.06, 0.06, colFrame, { skipBottom: true });
  mbIron.addBox(cx, ySill + h * 0.30, zIn + facingSign * 0.05, w - 0.04, 0.04, 0.05, colFrame, { skipBottom: true });

  // Optional wrought-iron balcony (authentic Centro Historico Guadalajara detail)
  if (opts.balcony) {
    const bDepth = opts.balconyDepth ?? 0.92;
    const bW = w + 0.56;
    const bZ = zFace + facingSign * (bDepth * 0.5);
    // Stone slab deck
    mbTrim.addBox(cx, ySill - 0.09, bZ, bW, 0.18, bDepth, shadeColor(colSill, 0.95));
    // Sculpted scroll brackets supporting balcony slab
    const bxList = [cx - bW * 0.38, cx, cx + bW * 0.38];
    for (const bx of bxList) {
      mbTrim.addBox(bx, ySill - 0.28, zFace + facingSign * (bDepth * 0.36), 0.16, 0.22, bDepth * 0.64, shadeColor(colSill, 0.88));
      mbTrim.addBox(bx, ySill - 0.44, zFace + facingSign * (bDepth * 0.20), 0.14, 0.16, bDepth * 0.36, shadeColor(colSill, 0.82));
    }
    const rH = 0.96;
    const zRail = zFace + facingSign * (bDepth - 0.05);
    // Top and bottom iron rails
    mbIron.addBox(cx, ySill + rH, zRail, bW - 0.08, 0.06, 0.06, colIron);
    mbIron.addBox(cx, ySill + 0.10, zRail, bW - 0.08, 0.05, 0.05, colIron);
    mbIron.addBox(cx - bW * 0.5 + 0.05, ySill + rH, bZ, 0.06, 0.06, bDepth - 0.06, colIron);
    mbIron.addBox(cx + bW * 0.5 - 0.05, ySill + rH, bZ, 0.06, 0.06, bDepth - 0.06, colIron);
    // Vertical iron balusters
    const numBars = Math.max(6, Math.round(bW * 4.2));
    for (let i = 0; i <= numBars; i++) {
      const bx = cx - bW * 0.5 + 0.06 + ((bW - 0.12) * i) / numBars;
      mbIron.addBox(bx, ySill + rH * 0.5 + 0.04, zRail, 0.032, rH - 0.04, 0.032, colIron);
    }
    // Side balusters
    for (let i = 1; i <= 3; i++) {
      const sz = zFace + facingSign * ((bDepth - 0.06) * i) / 4;
      mbIron.addBox(cx - bW * 0.5 + 0.05, ySill + rH * 0.5 + 0.04, sz, 0.032, rH - 0.04, 0.032, colIron);
      mbIron.addBox(cx + bW * 0.5 - 0.05, ySill + rH * 0.5 + 0.04, sz, 0.032, rH - 0.04, 0.032, colIron);
    }
  }
  void zOut;
}

/**
 * Adds a sculpted sidewalk tree (trunk, forked limbs, lush layered foliage crown).
 * Always grounded inside an off-asphalt tree pit.
 */
function addSculptedTree(mbBark, mbFoliage, cx, y0, cz, rng, style = "primavera") {
  const trunkH = 2.6 + rng() * 0.9;
  const rBase = 0.24 + rng() * 0.06;
  const colBark = shadeColor(hexToLinear("#523C2D"), 0.88 + rng() * 0.2);

  // Flared root buttress + main trunk
  mbBark.addCylinder(cx, y0, cz, rBase * 1.28, rBase * 0.88, 0.55, 8, colBark, { capBottom: true, capTop: false });
  mbBark.addCylinder(cx, y0 + 0.50, cz, rBase * 0.88, rBase * 0.62, trunkH - 0.4, 8, colBark, { capBottom: false, capTop: true });

  const crownBaseY = y0 + trunkH;
  const numLimbs = 4;
  for (let i = 0; i < numLimbs; i++) {
    const ang = (TAU * i) / numLimbs + rng() * 0.45;
    const reach = 1.2 + rng() * 0.7;
    const rise = 1.3 + rng() * 0.9;
    const pts = [
      [cx, crownBaseY - 0.2, cz],
      [cx + Math.cos(ang) * reach * 0.45, crownBaseY + rise * 0.55, cz + Math.sin(ang) * reach * 0.45],
      [cx + Math.cos(ang) * reach, crownBaseY + rise, cz + Math.sin(ang) * reach],
    ];
    mbBark.addTube(pts, 0.09 + rng() * 0.03, 6, shadeColor(colBark, 0.92), { capEnds: true });
  }

  // Warm Zero-Blue blossom / foliage palette
  let primaryCol, accentCol;
  if (style === "primavera") {
    primaryCol = hexToLinear("#FFB74D"); // golden amber primavera bloom
    accentCol = hexToLinear("#E09132");
  } else if (style === "jacaranda_warm") {
    // Warm plum-mauve jacaranda tint (R > B so zero cool-blue violation)
    primaryCol = hexToLinear("#96566A");
    accentCol = hexToLinear("#7E4658");
  } else {
    primaryCol = hexToLinear("#2D6A4F"); // lush Jalisco green
    accentCol = hexToLinear("#3F7D5B");
  }

  // Main clustered crown lobes
  const lobes = 10 + Math.floor(rng() * 5);
  for (let i = 0; i < lobes; i++) {
    const a = rng() * TAU;
    const rad = i === 0 ? 0 : 0.7 + rng() * 1.65;
    const lx = cx + Math.cos(a) * rad;
    const lz = cz + Math.sin(a) * rad;
    const ly = crownBaseY + 1.0 + (i === 0 ? 1.15 : rng() * 1.65);
    const rx = 1.05 + rng() * 0.75;
    const ry = 0.72 + rng() * 0.48;
    const rz = 1.05 + rng() * 0.75;
    const col = i % 3 === 0 ? shadeColor(accentCol, 0.9 + rng() * 0.22) : shadeColor(primaryCol, 0.88 + rng() * 0.24);
    mbFoliage.addSphere(lx, ly, lz, rx, ry, rz, 6, 8, col);
  }
}

/**
 * Adds a rooftop solar water heater unit (frame, manifold tank, evacuated tubes).
 */
function addSolarHeater(mbMetal, mbGlass, cx, y0, cz, yaw = 0) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];
  const colSteel = hexToLinear("#5C5650");
  const colTank = hexToLinear("#DFC5A2");
  const colTube = hexToLinear("#3A3632");

  // Support legs
  mbMetal.addBox(...xf(-0.75, 0.55, -0.35), 0.08, 1.10, 0.08, colSteel, { yaw });
  mbMetal.addBox(...xf(0.75, 0.55, -0.35), 0.08, 1.10, 0.08, colSteel, { yaw });
  mbMetal.addBox(...xf(-0.75, 0.25, 0.55), 0.08, 0.50, 0.08, colSteel, { yaw });
  mbMetal.addBox(...xf(0.75, 0.25, 0.55), 0.08, 0.50, 0.08, colSteel, { yaw });
  // Insulated horizontal cylinder tank
  mbMetal.addBox(...xf(0, 1.18, -0.35), 1.85, 0.44, 0.44, colTank, { yaw });
  // Tilted glass tube bank
  for (let i = -3; i <= 3; i++) {
    const lx = i * 0.22;
    const p0 = xf(lx, 1.08, -0.18);
    const p1 = xf(lx, 0.34, 0.72);
    mbGlass.addTube([p0, p1], 0.045, 6, colTube, { capEnds: true });
  }
}

/**
 * Adds a screened rooftop HVAC chiller unit.
 */
function addScreenedHvac(mbMetal, cx, y0, cz, sx, sy, sz) {
  const colScreen = hexToLinear("#5E564E");
  const colUnit = hexToLinear("#49443F");
  // Inner condenser cabinet
  mbMetal.addBox(cx, y0 + sy * 0.45, cz, sx * 0.76, sy * 0.85, sz * 0.72, colUnit);
  // Top fan shroud rings
  const fans = sx > 3.2 ? 2 : 1;
  for (let i = 0; i < fans; i++) {
    const fx = fans === 1 ? cx : cx + (i === 0 ? -sx * 0.2 : sx * 0.2);
    mbMetal.addCylinder(fx, y0 + sy * 0.86, cz, 0.48, 0.44, 0.18, 12, shadeColor(colUnit, 0.78));
  }
  // Louvered perimeter screen slats
  const slatRows = 4;
  for (let r = 0; r < slatRows; r++) {
    const y = y0 + 0.22 + (sy * 0.82 * r) / slatRows;
    mbMetal.addBox(cx, y, cz + sz * 0.5, sx, 0.11, 0.06, colScreen);
    mbMetal.addBox(cx, y, cz - sz * 0.5, sx, 0.11, 0.06, colScreen);
    mbMetal.addBox(cx + sx * 0.5, y, cz, 0.06, 0.11, sz, colScreen);
    mbMetal.addBox(cx - sx * 0.5, y, cz, 0.06, 0.11, sz, colScreen);
  }
  // Corner posts
  for (const dx of [-sx * 0.5, sx * 0.5]) {
    for (const dz of [-sz * 0.5, sz * 0.5]) {
      mbMetal.addBox(cx + dx, y0 + sy * 0.5, cz + dz, 0.12, sy, 0.12, shadeColor(colScreen, 0.82));
    }
  }
}

/**
 * Adds a rooftop elevated tinaco water tank on a concrete plinth.
 */
function addTinaco(mbConcrete, mbTank, cx, y0, cz) {
  const colPlinth = hexToLinear("#B8A58F");
  const colTank = hexToLinear("#3A3632");
  mbConcrete.addBox(cx, y0 + 0.45, cz, 1.55, 0.90, 1.55, colPlinth);
  mbTank.addCylinder(cx, y0 + 0.90, cz, 0.62, 0.62, 1.18, 14, colTank);
  mbTank.addCylinder(cx, y0 + 2.08, cz, 0.62, 0.24, 0.22, 14, shadeColor(colTank, 1.08));
  mbTank.addCylinder(cx, y0 + 2.30, cz, 0.26, 0.26, 0.12, 12, shadeColor(colTank, 0.85));
}

function buildC153() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  const rng = makeRng(206624153);

  const scene = new GltfSceneBuilder("C153_Av_Federalismo_Tramo_Agua_Azul");

  // Strictly Zero-Blue Warm Guadalajara PBR Materials
  const matAsphaltConcrete = scene.addMaterial("Asfalto_Concreto_Federalismo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matCanteraStucco = scene.addMaterial("Cantera_Estuco_Centro_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracota_Azoteas_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matDarkIron = scene.addMaterial("Herreria_Bronce_Federalismo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Centro", {
    baseColorFactor: [0.42, 0.34, 0.26, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Primavera_Jacaranda", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matTactileAmber = scene.addMaterial("Tactil_Piso_Podotactil_Ambar", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.58,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.56, 0.12],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json + warm accents
  const colSand = hexToLinear("#DFC5A2");
  const colOchre = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colCharcoal = hexToLinear("#3A3632");
  const colForest = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colAccent = hexToLinear("#FF6B00");
  const colAsphalt = hexToLinear("#332F2C");
  const colSidewalk = hexToLinear("#C9BFA9");
  const colSidewalkJoint = hexToLinear("#ABA08D");
  const colCurb = hexToLinear("#B6AA94");
  const colWhiteRoof = hexToLinear("#E7DFD2");
  const colCream = hexToLinear("#E5D3B8");
  const colRose = hexToLinear("#B98369");
  const colSoil = hexToLinear("#4B3A2C");

  // Corridor layout dimensions (68m X x 92m Z, Y up to 18m)
  const halfW = 34.0;          // X in [-34, +34]
  const roadHalfZ = 14.0;      // Asphalt Z in [-14, +14]
  const sidewalkOutZ = 21.5;   // Banqueta runs Z in [14, 21.5] and [-21.5, -14]
  const curbH = 0.16;          // Exact 0.16m raised concrete banqueta
  const facadeZ = 21.5;        // Main front facades face inward across Av. Federalismo Sur

  // Create one mesh group per required non-root part + entrance_main
  const grpSidewalk = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
  const grpRamps = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
  const grpAprons = scene.createMeshGroup("Recessed_Driveway_Aprons");
  const grpTrees = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
  const grpNorth = scene.createMeshGroup("North_Facade_Block_Stepped");
  const grpSouth = scene.createMeshGroup("South_Facade_Block_Stepped");
  const grpAzoteas = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
  const grpStreet = scene.createMeshGroup("Streetlamps_Bollards_Signage");
  const grpEntrance = scene.createMeshGroup("entrance_main");

  // Uint16-safe primitive pools (max 46,000 verts per primitive)
  const swConc = createPrimPool(grpSidewalk, matAsphaltConcrete, "sw_conc");
  const swStone = createPrimPool(grpSidewalk, matCanteraStucco, "sw_stone");
  const swOled = createPrimPool(grpSidewalk, matWarmOled, "sw_oled");

  const rampConc = createPrimPool(grpRamps, matAsphaltConcrete, "ramp_conc");
  const rampYellow = createPrimPool(grpRamps, matTactileAmber, "ramp_tactile");

  const apronConc = createPrimPool(grpAprons, matAsphaltConcrete, "apron_conc");
  const apronIron = createPrimPool(grpAprons, matDarkIron, "apron_iron");

  const treeStone = createPrimPool(grpTrees, matCanteraStucco, "tree_pit_stone");
  const treeBark = createPrimPool(grpTrees, matTerracotta, "tree_bark");
  const treeLeaf = createPrimPool(grpTrees, matBotanical, "tree_foliage");

  const nWall = createPrimPool(grpNorth, matCanteraStucco, "n_wall");
  const nTerra = createPrimPool(grpNorth, matTerracotta, "n_terra");
  const nIron = createPrimPool(grpNorth, matDarkIron, "n_iron");
  const nGlass = createPrimPool(grpNorth, matWarmGlass, "n_glass");
  const nOled = createPrimPool(grpNorth, matWarmOled, "n_oled");

  const sWall = createPrimPool(grpSouth, matCanteraStucco, "s_wall");
  const sTerra = createPrimPool(grpSouth, matTerracotta, "s_terra");
  const sIron = createPrimPool(grpSouth, matDarkIron, "s_iron");
  const sGlass = createPrimPool(grpSouth, matWarmGlass, "s_glass");
  const sOled = createPrimPool(grpSouth, matWarmOled, "s_oled");

  const azMembrane = createPrimPool(grpAzoteas, matCanteraStucco, "az_mem");
  const azTerra = createPrimPool(grpAzoteas, matTerracotta, "az_terra");
  const azMetal = createPrimPool(grpAzoteas, matDarkIron, "az_metal");
  const azGlass = createPrimPool(grpAzoteas, matWarmGlass, "az_glass");

  const stIron = createPrimPool(grpStreet, matDarkIron, "st_iron");
  const stTrim = createPrimPool(grpStreet, matCanteraStucco, "st_trim");
  const stAmber = createPrimPool(grpStreet, matTactileAmber, "st_amber");
  const stOled = createPrimPool(grpStreet, matWarmOled, "st_oled");

  const entStone = createPrimPool(grpEntrance, matCanteraStucco, "ent_stone");
  const entIron = createPrimPool(grpEntrance, matDarkIron, "ent_iron");
  const entGlass = createPrimPool(grpEntrance, matWarmGlass, "ent_glass");
  const entOled = createPrimPool(grpEntrance, matWarmOled, "ent_oled");

  // =========================================================================
  // 1. SIDEWALKS (0.16m raised banquetas), ASPHALT ROADBED, MEDIAN & CURBS
  // =========================================================================
  {
    const mb = swConc.get(120);
    // Main asphalt roadbed (Z in [-14, +14], base sits cleanly at Y=0.000)
    mb.addFlatQuad(
      [-halfW, 0.0, roadHalfZ],
      [halfW, 0.0, roadHalfZ],
      [halfW, 0.0, -roadHalfZ],
      [-halfW, 0.0, -roadHalfZ],
      colAsphalt,
      { uvScale: 0.25 }
    );
    // Raised longitudinal lane dashes (subtle warm amber/cream paint)
    for (const lz of [-8.8, -4.6, 4.6, 8.8]) {
      for (let x = -30; x <= 30; x += 6.0) {
        mb.addBox(x, 0.012, lz, 2.8, 0.024, 0.16, shadeColor(colCream, 0.88), { skipBottom: true });
      }
    }
    // Crosswalk zebra bars at east & west ends (X = +/- 30.8) and mid-block (X = +/- 14)
    for (const cx of [-31.0, 31.0]) {
      for (let z = -12.2; z <= 12.2; z += 1.45) {
        if (Math.abs(z) < 1.3) continue; // skip median
        mb.addBox(cx, 0.014, z, 2.4, 0.028, 0.52, shadeColor(colCream, 0.92), { skipBottom: true });
      }
    }

    // Central raised median (Z in [-1.15, +1.15], height 0.16m) split at crosswalks
    const medianSegs = [[-28.5, -1.0], [1.0, 28.5]];
    for (const [mx0, mx1] of medianSegs) {
      const mcx = (mx0 + mx1) * 0.5;
      const mlen = mx1 - mx0;
      mb.addBox(mcx, curbH * 0.5, 0, mlen, curbH, 2.1, colSidewalk, { uvScale: 0.35 });
      addCurbRunX(swStone, mx0, mx1, 1.15, 0.0, curbH, 0.18, +1, colCurb);
      addCurbRunX(swStone, mx0, mx1, -1.15, 0.0, curbH, 0.18, -1, colCurb);
      // Warm amber cat-eye median reflectors
      for (let x = mx0 + 1.5; x < mx1 - 1.0; x += 4.5) {
        swOled.get(24).addBox(x, curbH + 0.02, 1.04, 0.18, 0.04, 0.08, colAmber, { skipBottom: true });
        swOled.get(24).addBox(x, curbH + 0.02, -1.04, 0.18, 0.04, 0.08, colAmber, { skipBottom: true });
      }
    }

    // North & South raised 0.16m banquetas (continuous concrete deck)
    for (const side of [-1, +1]) {
      const zMin = side < 0 ? -sidewalkOutZ : roadHalfZ;
      const zMax = side < 0 ? -roadHalfZ : sidewalkOutZ;
      const zCenter = (zMin + zMax) * 0.5;
      const zDepth = zMax - zMin;
      mb.addBox(0, curbH * 0.5, zCenter, halfW * 2, curbH, zDepth, colSidewalk, { uvScale: 0.35 });

      // Sidewalk expansion-joint paving scorelines (authentic concrete flagstones)
      for (let x = -32; x <= 32; x += 2.0) {
        swConc.get(24).addBox(x, curbH + 0.006, zCenter, 0.04, 0.012, zDepth - 0.3, colSidewalkJoint, { skipBottom: true });
      }
      for (let rz = zMin + 1.5; rz < zMax - 0.5; rz += 2.0) {
        swConc.get(24).addBox(0, curbH + 0.006, rz, halfW * 2 - 0.4, 0.012, 0.04, colSidewalkJoint, { skipBottom: true });
      }

      // Beveled curb runs along street edge (leaving gaps for driveway aprons & ramps)
      const facing = side < 0 ? +1 : -1;
      const zEdge = side < 0 ? -roadHalfZ : roadHalfZ;
      const curbRuns = [
        [-30.0, -20.8],
        [-17.2, -3.2],
        [3.2, 17.2],
        [20.8, 30.0],
      ];
      for (const [cx0, cx1] of curbRuns) {
        addCurbRunX(swStone, cx0, cx1, zEdge, 0.0, curbH, 0.22, facing, colCurb);
      }
      // Corner return curbs at X = +/- 34
      addCurbRunZ(swStone, zMin + 0.2, zMax - 0.2, -halfW, 0.0, curbH, 0.22, -1, colCurb);
      addCurbRunZ(swStone, zMin + 0.2, zMax - 0.2, +halfW, 0.0, curbH, 0.22, +1, colCurb);
    }

    // Foundation grade apron pads beneath North and South building blocks so minY=0 everywhere
    mb.addBox(0, curbH * 0.5, -33.75, halfW * 2, curbH, 24.5, shadeColor(colSidewalk, 0.92));
    mb.addBox(0, curbH * 0.5, +33.75, halfW * 2, curbH, 24.5, shadeColor(colSidewalk, 0.92));
  }

  // =========================================================================
  // 2. WHEELCHAIR TACTILE CORNER RAMPS (yellow podotactile domes)
  // =========================================================================
  {
    const rampPositions = [
      { x: -31.0, side: -1 },
      { x: -31.0, side: +1 },
      { x: 31.0, side: -1 },
      { x: 31.0, side: +1 },
      { x: 0.0, side: -1 },
      { x: 0.0, side: +1 },
    ];
    for (const rp of rampPositions) {
      const mbR = rampConc.get(40);
      const mbY = rampYellow.get(220);
      const zCurb = rp.side * roadHalfZ;
      const zTop = rp.side * (roadHalfZ + 1.55);
      const rw = 2.0;

      // Sloped concrete ramp wedge from Y=0.01 at street edge to Y=0.16 at sidewalk
      mbR.addFlatQuad(
        [rp.x - rw * 0.5, 0.015, zCurb],
        [rp.x + rw * 0.5, 0.015, zCurb],
        [rp.x + rw * 0.5, curbH + 0.005, zTop],
        [rp.x - rw * 0.5, curbH + 0.005, zTop],
        shadeColor(colCurb, 1.06),
        { uvScale: 0.6 }
      );
      // Side flared wings
      for (const wxSign of [-1, +1]) {
        const xIn = rp.x + wxSign * rw * 0.5;
        const xOut = xIn + wxSign * 0.65;
        mbR.addFlatQuad(
          [xIn, 0.015, zCurb],
          [xOut, curbH + 0.005, zCurb],
          [xOut, curbH + 0.005, zTop],
          [xIn, curbH + 0.005, zTop],
          shadeColor(colCurb, 0.96)
        );
      }

      // Tactile warning mat plate + raised truncated domes (warm amber-yellow)
      const zMat = rp.side * (roadHalfZ + 0.52);
      const yMat = 0.068;
      mbY.addBox(rp.x, yMat, zMat, rw - 0.14, 0.025, 0.62, colAmber, { skipBottom: true });
      for (let ix = -4; ix <= 4; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          const dx = rp.x + ix * 0.18;
          const dz = zMat + iz * 0.17;
          mbY.addCylinder(dx, yMat + 0.012, dz, 0.032, 0.022, 0.022, 6, shadeColor(colAmber, 1.05), { capBottom: false });
        }
      }
    }
  }

  // =========================================================================
  // 3. RECESSED DRIVEWAY APRONS (with depressed curbs and drainage grates)
  // =========================================================================
  {
    const aprons = [
      { x: -19.0, side: -1 },
      { x: 19.0, side: -1 },
      { x: -19.0, side: +1 },
      { x: 19.0, side: +1 },
    ];
    for (const ap of aprons) {
      const mbA = apronConc.get(40);
      const mbI = apronIron.get(120);
      const zCurb = ap.side * roadHalfZ;
      const zBack = ap.side * (roadHalfZ + 2.35);
      const w = 3.6;

      // Depressed concrete slope
      mbA.addFlatQuad(
        [ap.x - w * 0.5, 0.02, zCurb],
        [ap.x + w * 0.5, 0.02, zCurb],
        [ap.x + w * 0.5, curbH + 0.004, zBack],
        [ap.x - w * 0.5, curbH + 0.004, zBack],
        shadeColor(colSidewalk, 0.88)
      );
      // Flared triangular cheek curbs
      for (const sgn of [-1, +1]) {
        const xi = ap.x + sgn * w * 0.5;
        const xo = xi + sgn * 0.55;
        mbA.addBox((xi + xo) * 0.5, curbH * 0.55, (zCurb + zBack) * 0.5, 0.55, curbH * 0.92, Math.abs(zBack - zCurb), shadeColor(colCurb, 0.90));
      }
      // Cast-iron storm drainage grate across apron throat
      const zGrate = ap.side * (roadHalfZ + 0.25);
      mbI.addBox(ap.x, 0.025, zGrate, w - 0.12, 0.03, 0.28, colCharcoal, { skipBottom: true });
      for (let bx = -w * 0.42; bx <= w * 0.42; bx += 0.26) {
        mbI.addBox(ap.x + bx, 0.038, zGrate, 0.05, 0.02, 0.24, shadeColor(colCharcoal, 1.15), { skipBottom: true });
      }
    }
  }

  // =========================================================================
  // 4. OFF-ASPHALT TREE PITS WITH JACARANDA & PRIMAVERA CANOPIES
  // =========================================================================
  {
    const treeSpecs = [
      // North banqueta (Z = -16.25, cleanly off asphalt)
      { x: -26.5, z: -16.25, style: "primavera" },
      { x: -11.5, z: -16.25, style: "jacaranda_warm" },
      { x: -5.8, z: -16.25, style: "primavera" },
      { x: 5.8, z: -16.25, style: "jacaranda_warm" },
      { x: 11.5, z: -16.25, style: "primavera" },
      { x: 26.5, z: -16.25, style: "green" },
      // South banqueta (Z = +16.25, cleanly off asphalt)
      { x: -26.5, z: 16.25, style: "jacaranda_warm" },
      { x: -11.5, z: 16.25, style: "primavera" },
      { x: -5.8, z: 16.25, style: "green" },
      { x: 5.8, z: 16.25, style: "primavera" },
      { x: 11.5, z: 16.25, style: "jacaranda_warm" },
      { x: 26.5, z: 16.25, style: "primavera" },
    ];
    for (const ts of treeSpecs) {
      const pitS = treeStone.get(160);
      const pitW = 2.05;
      // Raised cantera pit border framing soil (never on asphalt)
      pitS.addBox(ts.x, curbH + 0.08, ts.z + pitW * 0.5, pitW + 0.24, 0.16, 0.20, colOchre);
      pitS.addBox(ts.x, curbH + 0.08, ts.z - pitW * 0.5, pitW + 0.24, 0.16, 0.20, colOchre);
      pitS.addBox(ts.x - pitW * 0.5, curbH + 0.08, ts.z, 0.20, 0.16, pitW, colOchre);
      pitS.addBox(ts.x + pitW * 0.5, curbH + 0.08, ts.z, 0.20, 0.16, pitW, colOchre);
      // Dark mulch/soil bed inside pit
      pitS.addBox(ts.x, curbH + 0.035, ts.z, pitW - 0.16, 0.07, pitW - 0.16, colSoil, { skipBottom: true });

      addSculptedTree(treeBark.get(800), treeLeaf.get(1600), ts.x, curbH + 0.06, ts.z, rng, ts.style);
    }

    // Small sculpted ornamental shrubs inside central median planters (raised curb beds)
    for (const mx of [-22, -14, -6, 6, 14, 22]) {
      const ps = treeStone.get(60);
      ps.addBox(mx, curbH + 0.06, 0, 3.6, 0.12, 1.35, shadeColor(colOchre, 0.90));
      ps.addBox(mx, curbH + 0.08, 0, 3.3, 0.08, 1.10, colSoil, { skipBottom: true });
      const lf = treeLeaf.get(400);
      for (let k = -1; k <= 1; k++) {
        lf.addSphere(mx + k * 0.95, curbH + 0.44, 0, 0.52, 0.36, 0.44, 5, 7, shadeColor(colForest, 0.9 + rng() * 0.2));
      }
    }
  }

  // =========================================================================
  // 5. NORTH & SOUTH STEPPED FACADE BLOCKS (2 to 5 stories)
  // =========================================================================
  const baySpecs = [
    { x0: -33.0, x1: -19.8, stories: 3, height: 11.4, wallCol: colSand, trimCol: colCream, terraAccent: false, hasArcade: true },
    { x0: -19.8, x1: -6.6, stories: 4, height: 14.2, wallCol: colOchre, trimCol: colSand, terraAccent: true, hasArcade: false },
    { x0: -6.6, x1: +6.6, stories: 5, height: 16.4, wallCol: colCream, trimCol: colOchre, terraAccent: true, hasArcade: false }, // Hero center bay
    { x0: +6.6, x1: +19.8, stories: 2, height: 8.6, wallCol: colRose, trimCol: colSand, terraAccent: false, hasArcade: true },
    { x0: +19.8, x1: +33.0, stories: 4, height: 13.6, wallCol: colSand, trimCol: colTerra, terraAccent: true, hasArcade: false },
  ];

  // Helper to build a single block (north faces +Z; south faces -Z)
  function buildFacadeBlock(blockSide, pools, azPools) {
    // blockSide = -1 => North block (Z in [-45.5, -21.5]), main facade at Z=-21.5 facing +Z
    // blockSide = +1 => South block (Z in [+21.5, +45.5]), main facade at Z=+21.5 facing -Z
    const facing = blockSide < 0 ? +1 : -1;
    const zFront = blockSide * facadeZ;
    const zBack = blockSide * 45.5;
    const blockDepth = Math.abs(zBack - zFront); // 24.0m
    const zCenter = (zFront + zBack) * 0.5;
    const isHeroNorthCenter = (blockSide < 0);

    for (let bi = 0; bi < baySpecs.length; bi++) {
      const b = baySpecs[bi];
      const w = b.x1 - b.x0;
      const cx = (b.x0 + b.x1) * 0.5;
      const h = b.height + (blockSide > 0 ? (bi % 2 === 0 ? -0.6 : 0.7) : 0.0);
      const stories = b.stories;
      const floorH = h / stories;
      const mbW = pools.wall.get(1200);
      const mbT = pools.terra.get(400);
      const mbI = pools.iron.get(800);
      const mbG = pools.glass.get(400);
      const mbO = pools.oled.get(120);

      const isEntranceBay = isHeroNorthCenter && bi === 2;

      if (isEntranceBay) {
        // HOLLOW WALKABLE ENTRANCE_MAIN SHELL:
        // Opening centered at X=0, Z=-21.5, width=3.6m (X in [-1.8, +1.8]), height=4.2m (Y in [0.16, 4.36]), depth=6.0m (Z in [-21.5, -27.5])
        const openW = 3.6;
        const openH = 4.2;
        const openD = 6.0;
        const gfTop = curbH + openH;

        // Left & right ground-floor facade bays (leaving hollow gap in X in [-1.8, +1.8])
        const sideBayW = (w - openW) * 0.5;
        mbW.addBox(cx - (openW * 0.5 + sideBayW * 0.5), curbH + openH * 0.5, zFront - openD * 0.5, sideBayW, openH, openD, b.wallCol);
        mbW.addBox(cx + (openW * 0.5 + sideBayW * 0.5), curbH + openH * 0.5, zFront - openD * 0.5, sideBayW, openH, openD, b.wallCol);
        // Rear solid mass behind vestibule (Z from -27.5 to -45.5)
        const rearD = blockDepth - openD;
        mbW.addBox(cx, curbH + h * 0.5, zBack + rearD * 0.5, w, h, rearD, b.wallCol);
        // Upper mass above the entrance opening (Y from gfTop to h+curbH)
        const upperH = h - openH;
        mbW.addBox(cx, gfTop + upperH * 0.5, zFront - openD * 0.5, w, upperH, openD, b.wallCol);

        // Ground-floor flanking display windows on left & right of entrance_main
        for (const sx of [-4.1, +4.1]) {
          addWindowAssembly(mbW, mbT, mbG, mbI, cx + sx, curbH + 1.0, zFront, 2.1, 2.4, facing, {
            colSill: b.trimCol,
            balcony: false,
          });
        }
      } else {
        // Standard stepped building volume
        mbW.addBox(cx, curbH + h * 0.5, zCenter, w, h, blockDepth, b.wallCol, { uvScale: 0.28 });
        // Ground floor plinth / wainscoting band
        mbT.addBox(cx, curbH + 0.65, zFront + facing * 0.08, w + 0.08, 1.3, 0.20, shadeColor(colTerra, 0.86));

        // Ground floor arched arcade or commercial storefronts
        if (b.hasArcade) {
          const arcCount = 3;
          const bayW = (w - 1.2) / arcCount;
          mbW.addArcadeRow(
            b.x0 + 0.6, curbH, zFront + facing * 0.65,
            arcCount, bayW, Math.min(4.0, floorH + 0.5), 1.3, 0.62,
            shadeColor(b.trimCol, 0.96)
          );
        } else {
          // 3 recessed storefront bays with warm interior glass
          for (let k = -1; k <= 1; k++) {
            const wx = cx + k * (w * 0.30);
            addWindowAssembly(mbW, mbT, mbG, mbI, wx, curbH + 0.95, zFront, 2.4, 2.35, facing, {
              colSill: b.trimCol,
              balcony: false,
            });
            // Warm storefront signage sconce
            mbO.addBox(wx, curbH + 3.65, zFront + facing * 0.26, 0.95, 0.16, 0.12, colAmber);
          }
        }
      }

      // Upper story cornices / stringcourses (split around entrance bay on ground floor only!)
      for (let st = 1; st <= stories; st++) {
        const sy = curbH + st * floorH;
        const proj = st === stories ? 0.52 : 0.24;
        const bandH = st === stories ? 0.42 : 0.22;
        if (isEntranceBay && st === 1) {
          // Place upper lintel band cleanly ABOVE openH (4.2m) so doorway stays open
          mbT.addBox(cx, Math.max(sy, curbH + 4.38), zFront + facing * (proj * 0.5), w + 0.2, bandH, proj + 0.12, shadeColor(b.trimCol, 1.04));
        } else {
          mbT.addBox(cx, sy, zFront + facing * (proj * 0.5), w + 0.2, bandH, proj + 0.12, shadeColor(b.trimCol, 1.02));
        }
        // Rear cornice line
        mbT.addBox(cx, sy, zBack - facing * (proj * 0.4), w + 0.16, bandH, proj, shadeColor(b.trimCol, 0.94));
      }

      // Vertical stone pilasters framing each bay edge
      for (const px of [b.x0 + 0.28, b.x1 - 0.28]) {
        mbT.addBox(px, curbH + h * 0.5, zFront + facing * 0.14, 0.52, h, 0.28, shadeColor(b.trimCol, 0.98));
      }

      // Upper-story windows & wrought-iron balconies on front facade (+Z for north, -Z for south)
      for (let st = 1; st < stories; st++) {
        const ySill = curbH + st * floorH + 0.85;
        const winH = Math.min(2.1, floorH - 1.35);
        const winCount = 3;
        for (let k = 0; k < winCount; k++) {
          const wx = b.x0 + (w * (k + 0.5)) / winCount;
          addWindowAssembly(mbW, mbT, mbG, mbI, wx, ySill, zFront, 1.65, winH, facing, {
            colSill: b.trimCol,
            balcony: st >= 1 && (bi + k) % 2 === 0,
            balconyDepth: 0.88,
          });
        }
      }

      // Rear facade windows (360° realism)
      for (let st = 1; st < stories; st++) {
        const ySill = curbH + st * floorH + 0.9;
        for (let k = 0; k < 2; k++) {
          const wx = b.x0 + (w * (k + 0.5)) / 2;
          addWindowAssembly(mbW, mbT, mbG, mbI, wx, ySill, zBack, 1.5, 1.6, -facing, {
            colSill: b.trimCol,
            balcony: false,
          });
        }
      }

      // Terracotta / White Elastomeric Azoteas & Parapets for this bay
      const roofY = curbH + h;
      const azM = azPools.mem.get(200);
      const azT = azPools.terra.get(600);
      const azMt = azPools.metal.get(400);
      const azG = azPools.glass.get(200);

      // White elastomeric roof deck slab
      azM.addBox(cx, roofY + 0.08, zCenter, w - 0.1, 0.16, blockDepth - 0.1, colWhiteRoof, { uvScale: 0.25 });

      // Perimeter parapet walls with terracotta coping
      const pH = 0.85;
      const pTh = 0.34;
      azM.addBox(cx, roofY + pH * 0.5, zFront - facing * pTh * 0.5, w, pH, pTh, b.wallCol);
      azM.addBox(cx, roofY + pH * 0.5, zBack + facing * pTh * 0.5, w, pH, pTh, b.wallCol);
      azM.addBox(b.x0 + pTh * 0.5, roofY + pH * 0.5, zCenter, pTh, pH, blockDepth, b.wallCol);
      azM.addBox(b.x1 - pTh * 0.5, roofY + pH * 0.5, zCenter, pTh, pH, blockDepth, b.wallCol);
      // Coping caps
      azT.addBox(cx, roofY + pH + 0.06, zFront - facing * pTh * 0.5, w + 0.12, 0.12, pTh + 0.14, colTerra);
      azT.addBox(cx, roofY + pH + 0.06, zBack + facing * pTh * 0.5, w + 0.12, 0.12, pTh + 0.14, colTerra);
      azT.addBox(b.x0 + pTh * 0.5, roofY + pH + 0.06, zCenter, pTh + 0.14, 0.12, blockDepth, colTerra);
      azT.addBox(b.x1 - pTh * 0.5, roofY + pH + 0.06, zCenter, pTh + 0.14, 0.12, blockDepth, colTerra);

      // Clamp rooftop features so peak Y <= 18.0m strictly
      const headroom = 17.95 - (roofY + 0.16);
      if (b.terraAccent && headroom >= 1.15) {
        const ridgeH = Math.min(1.15, headroom - 0.15);
        azT.addPitchedTileRoof(cx, roofY + 0.16, zFront - facing * 4.5, w - 1.2, ridgeH, 7.6, colTerra, {
          ribCols: 12,
          ridgeColor: shadeColor(colTerra, 1.12),
        });
      }

      // Skylight dome/frame on middle section
      if (headroom >= 0.8) {
        azG.addBox(cx - 2.0, roofY + 0.34, zCenter + facing * 1.0, 3.2, 0.36, 2.4, hexToLinear("#5C4A3A"));
        azMt.addBox(cx - 2.0, roofY + 0.54, zCenter + facing * 1.0, 3.35, 0.08, 2.55, colCharcoal);
        azMt.addBox(cx - 2.0, roofY + 0.56, zCenter + facing * 1.0, 0.08, 0.08, 2.50, colCharcoal);
      }

      // Solar water heater & elevated tinaco & screened HVAC where headroom permits
      if (headroom >= 1.45) {
        addSolarHeater(azMt, azG, cx + 2.8, roofY + 0.16, zBack + facing * 5.2, 0);
      }
      if (headroom >= 1.8) {
        addScreenedHvac(azMt, cx - 2.6, roofY + 0.16, zBack + facing * 6.5, 3.4, 1.45, 2.4);
      }
      if (headroom >= 2.5) {
        addTinaco(azM, azMt, cx + 3.4, roofY + 0.16, zBack + facing * 10.5);
      }
    }
  }

  buildFacadeBlock(-1, { wall: nWall, terra: nTerra, iron: nIron, glass: nGlass, oled: nOled }, { mem: azMembrane, terra: azTerra, metal: azMetal, glass: azGlass });
  buildFacadeBlock(+1, { wall: sWall, terra: sTerra, iron: sIron, glass: sGlass, oled: sOled }, { mem: azMembrane, terra: azTerra, metal: azMetal, glass: azGlass });

  // =========================================================================
  // 6. HOLLOW WALKABLE ENTRANCE_MAIN (centered at X=0, Z=-21.5, facing +Z)
  // =========================================================================
  {
    const ex = 0.0;
    const ez = -facadeZ; // -21.5
    const ew = 3.6;
    const eh = 4.2;
    const ed = 6.0; // Z from -21.5 back to -27.5

    // Sculpted flanking cantera portal pilasters + plinths
    for (const sgn of [-1, +1]) {
      const px = ex + sgn * (ew * 0.5 + 0.34);
      entStone.get(64).addBox(px, curbH + 0.45, ez + 0.24, 0.72, 0.90, 0.62, shadeColor(colTerra, 0.90));
      entStone.get(64).addBox(px, curbH + eh * 0.5 + 0.2, ez + 0.20, 0.58, eh + 0.1, 0.48, colCream);
      entStone.get(64).addBox(px, curbH + eh + 0.28, ez + 0.28, 0.80, 0.36, 0.66, shadeColor(colOchre, 1.04));
    }

    // Grand upper lintel & sculpted keystone above opening (NEVER blocks doorway)
    entStone.get(64).addBox(ex, curbH + eh + 0.36, ez + 0.24, ew + 1.5, 0.52, 0.60, colCream);
    entStone.get(64).addBox(ex, curbH + eh + 0.42, ez + 0.38, 0.56, 0.72, 0.36, shadeColor(colTerra, 1.02));

    // Cantilevered bronze-and-glass marquee / canopy at Y = curbH + eh + 0.15
    const canopyY = curbH + eh + 0.12;
    entIron.get(100).addBox(ex, canopyY, ez + 1.15, ew + 1.9, 0.20, 2.35, colCharcoal);
    entGlass.get(40).addBox(ex, canopyY + 0.06, ez + 1.15, ew + 1.5, 0.08, 2.05, hexToLinear("#5C4A3A"));
    // Diagonal tension rods supporting marquee
    for (const sgn of [-1, +1]) {
      entIron.get(40).addTube(
        [[ex + sgn * (ew * 0.5 + 0.55), canopyY + 0.08, ez + 1.95], [ex + sgn * (ew * 0.5 + 0.55), canopyY + 1.15, ez + 0.08]],
        0.036, 6, colCharcoal, { capEnds: true }
      );
    }
    // Warm amber OLED strip under canopy edge
    entOled.get(32).addBox(ex, canopyY - 0.11, ez + 1.95, ew + 0.8, 0.06, 0.12, colAmber);

    // Interior hollow walkable vestibule (floor at Y=0.16, left/right paneled walls, coffered ceiling, rear closed bronze doors)
    entStone.get(120).addBox(ex, curbH - 0.04, ez - ed * 0.5, ew + 0.2, 0.08, ed, shadeColor(colCream, 0.96), { skipBottom: true });
    entStone.get(120).addBox(ex, curbH + eh + 0.04, ez - ed * 0.5, ew + 0.2, 0.12, ed, shadeColor(colSand, 0.92));
    for (const sgn of [-1, +1]) {
      entStone.get(64).addBox(ex + sgn * (ew * 0.5 + 0.04), curbH + eh * 0.5, ez - ed * 0.5, 0.10, eh, ed, shadeColor(colSand, 0.90));
      // Warm amber interior sconce coves
      entOled.get(24).addBox(ex + sgn * (ew * 0.5 - 0.04), curbH + 2.8, ez - 2.2, 0.08, 0.26, 0.85, colAmber);
      entOled.get(24).addBox(ex + sgn * (ew * 0.5 - 0.04), curbH + 2.8, ez - 4.4, 0.08, 0.26, 0.85, colAmber);
    }
    // Interior rear double bronze doors at Z = ez - ed = -27.5
    entIron.get(64).addBox(ex, curbH + 1.85, ez - ed + 0.10, ew - 0.2, 3.7, 0.14, shadeColor(colCharcoal, 0.88));
    entGlass.get(32).addBox(ex - 0.72, curbH + 2.15, ez - ed + 0.16, 1.05, 1.8, 0.06, hexToLinear("#4A3D30"));
    entGlass.get(32).addBox(ex + 0.72, curbH + 2.15, ez - ed + 0.16, 1.05, 1.8, 0.06, hexToLinear("#4A3D30"));
    // Warm amber accent threshold glow
    entOled.get(24).addBox(ex, curbH + 3.92, ez - ed + 0.16, ew - 0.4, 0.10, 0.10, colAccent);
  }

  // =========================================================================
  // 7. STREETLAMPS, BOLLARDS, BENCHES & SIGNAGE
  // =========================================================================
  {
    const lampXs = [-23.0, -8.5, 8.5, 23.0];
    // Ornate Guadalajara streetlamps along North & South sidewalks
    for (const side of [-1, +1]) {
      const lz = side * 14.95;
      for (const lx of lampXs) {
        const mbI = stIron.get(200);
        const mbO = stOled.get(64);
        // Cast-iron fluted base + tapered pole
        mbI.addCylinder(lx, curbH, lz, 0.22, 0.14, 1.1, 10, colCharcoal, { capBottom: true });
        mbI.addCylinder(lx, curbH + 1.1, lz, 0.11, 0.07, 4.9, 10, colCharcoal, { capBottom: false });
        // Curved swan-neck bracket arm leaning toward street
        const dir = -side;
        mbI.addTube(
          [
            [lx, curbH + 5.9, lz],
            [lx, curbH + 6.45, lz + dir * 0.45],
            [lx, curbH + 6.32, lz + dir * 1.15],
          ],
          0.048, 6, colCharcoal, { capEnds: true }
        );
        // Lantern hood & warm amber OLED luminaire globe
        mbI.addCylinder(lx, curbH + 6.18, lz + dir * 1.15, 0.18, 0.28, 0.18, 8, shadeColor(colCharcoal, 0.90));
        mbO.addSphere(lx, curbH + 6.02, lz + dir * 1.15, 0.17, 0.19, 0.17, 6, 8, colAmber);
      }
    }

    // Twin-arm median boulevard lamp posts
    for (const mx of [-18.0, 0.0, 18.0]) {
      const mbI = stIron.get(220);
      const mbO = stOled.get(96);
      mbI.addCylinder(mx, curbH, 0, 0.24, 0.15, 1.2, 10, colCharcoal);
      mbI.addCylinder(mx, curbH + 1.2, 0, 0.12, 0.07, 5.8, 10, colCharcoal);
      for (const dir of [-1, +1]) {
        mbI.addTube(
          [
            [mx, curbH + 6.9, 0],
            [mx, curbH + 7.45, dir * 0.55],
            [mx, curbH + 7.30, dir * 1.35],
          ],
          0.05, 6, colCharcoal, { capEnds: true }
        );
        mbO.addSphere(mx, curbH + 7.05, dir * 1.35, 0.18, 0.18, 0.18, 6, 8, colAmber);
      }
    }

    // Cast-iron pedestrian bollards along corners and protecting entrance_main
    const bollardPts = [
      [-2.8, -14.6], [2.8, -14.6], [-2.8, 14.6], [2.8, 14.6],
      [-29.2, -14.6], [-32.8, -14.6], [29.2, -14.6], [32.8, -14.6],
      [-29.2, 14.6], [-32.8, 14.6], [29.2, 14.6], [32.8, 14.6],
      [-2.4, -20.6], [2.4, -20.6], // flanking entrance_main
    ];
    for (const [bx, bz] of bollardPts) {
      const mbI = stIron.get(64);
      mbI.addCylinder(bx, curbH, bz, 0.12, 0.10, 0.84, 10, colCharcoal);
      mbI.addSphere(bx, curbH + 0.86, bz, 0.105, 0.08, 0.105, 5, 8, shadeColor(colCharcoal, 1.15));
      stAmber.get(24).addCylinder(bx, curbH + 0.66, bz, 0.108, 0.108, 0.06, 10, colAccent);
    }

    // Street benches (wood slats + cast-iron legs) along sidewalk
    const benchPts = [
      { x: -15.0, z: -18.8 }, { x: 15.0, z: -18.8 },
      { x: -15.0, z: 18.8 }, { x: 15.0, z: 18.8 },
    ];
    for (const bp of benchPts) {
      const mbI = stIron.get(80);
      const mbT = stTrim.get(60);
      for (const dx of [-0.72, 0.72]) {
        mbI.addBox(bp.x + dx, curbH + 0.24, bp.z, 0.08, 0.48, 0.56, colCharcoal);
      }
      mbT.addBox(bp.x, curbH + 0.47, bp.z, 1.9, 0.07, 0.52, colOchre);
      mbT.addBox(bp.x, curbH + 0.76, bp.z + (bp.z < 0 ? -0.24 : 0.24), 1.9, 0.34, 0.07, shadeColor(colOchre, 0.92));
    }

    // Corner street-name sign poles ("Av. Federalismo Sur")
    for (const [sx, sz] of [[-29.6, -15.6], [29.6, 15.6]]) {
      const mbI = stIron.get(64);
      mbI.addCylinder(sx, curbH, sz, 0.055, 0.05, 3.15, 8, colCharcoal);
      stAmber.get(32).addBox(sx + 0.52, curbH + 2.92, sz, 1.15, 0.28, 0.06, colForest);
      stTrim.get(24).addBox(sx + 0.52, curbH + 2.92, sz + 0.036, 0.98, 0.14, 0.016, colCream);
    }
  }

  // Register all required non-root nodes + entrance_main under C153_Root
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const namedGroups = [
    ["Sidewalk_Banqueta_016m_BeveledCurb", grpSidewalk],
    ["Wheelchair_Tactile_Corner_Ramps", grpRamps],
    ["Recessed_Driveway_Aprons", grpAprons],
    ["OffAsphalt_TreePits_Jacaranda_Primavera", grpTrees],
    ["North_Facade_Block_Stepped", grpNorth],
    ["South_Facade_Block_Stepped", grpSouth],
    ["Terracotta_White_Azoteas_Parapets", grpAzoteas],
    ["Streetlamps_Bollards_Signage", grpStreet],
    ["entrance_main", grpEntrance],
  ];
  const childNodeIndices = namedGroups.map(([name, g]) => scene.addNode({ name, mesh: g.index }));
  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
  });

  const stats = scene.writeGlb(outGlb);
  const parts = [rootName, ...namedGroups.map(([name]) => name)];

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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: -facadeZ,
        widthM: 3.6,
        heightM: 4.2,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[${entry.id}] Built ${entry.glbFile}: ${stats.triangles} tris, ${stats.kb} KB, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`);
}

buildC153();
