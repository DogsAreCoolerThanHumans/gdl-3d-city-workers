#!/usr/bin/env node
/**
 * Procedural Guadalajara 3D Block Builder: B7062
 * Bloque Real Vallarta Calle Sebastian Bach #562
 * License: MIT
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {
  "id": "B7062",
  "wave": 25,
  "category": "block",
  "title": "Bloque Real Vallarta Calle Sebastian Bach #562",
  "lat": 20.667988,
  "lon": -103.426705,
  "catedralOffsetM": [
    -8234.5,
    0,
    966.8
  ],
  "yawDeg": 170.8,
  "streetFrontAzimuthDeg": 170.8,
  "priority": 0,
  "targetTris": {
    "min": 6500,
    "max": 32000
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 12.7,
    "heightY": 10.6,
    "depthZ": 12.6
  },
  "uiAccentHex": "#D8914E",
  "paletteHexes": [
    "#EDE4D7",
    "#D49B63",
    "#524940",
    "#C46E42",
    "#F4ECE0"
  ],
  "architecturalBrief": "Centimeter-exact 3-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 638.7m from spawn). Footprint 12.7x12.6m, height 10.6m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.",
  "requiredParts": [
    "banqueta_018m_curb",
    "primary_building_mass",
    "street_facade_windows",
    "entrance_main",
    "azotea_roof_parapet"
  ],
  "deliveryDir": "deliveries/B7062_real_vallarta_calle_sebastian_bach_562",
  "glbFile": "B7062_real_vallarta_calle_sebastian_bach_562.glb"
};

const CFG = {
  "style": "tapatia_modernista",
  "stories": 3,
  "seed": 168458507,
  "frontBaysPerSide": 1,
  "upperFrontCols": 3,
  "sideCols": 2,
  "rearCols": 3,
  "balusterCount": 6,
  "louverCount": 4,
  "paverCols": 7,
  "paverRows": 3,
  "quoinSteps": 7,
  "latheSegs": 16,
  "solarTubes": 10,
  "shurbsSidewalk": 2,
  "shrubSegs": 6,
  "shrubLonSegs": 8,
  "balconyEveryOther": false,
  "balconyStyle": "mixed",
  "sideWindowDetail": 1,
  "rearWindowDetail": 1,
  "lobbySlatCount": 9,
  "mailboxCols": 4,
  "mailboxRows": 3,
  "roofPergolaBeams": 7,
  "roofTileAccents": 6,
  "roofAcCount": 3,
  "hasRoofPlanters": true,
  "hasSideBollards": true,
  "bollardCount": 4,
  "bollardSegs": 10,
  "grateBars": 14,
  "canopySlats": 10,
  "transomBars": 9,
  "columnFlutes": 8,
  "canteraBandJoints": 12,
  "extraRearBalconies": false,
  "extraRoofStackSegs": 10,
  "extraSidePlanters": 0
};

function makeRng(seedInput) {
  let state = (seedInput >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeWarmHex(hex, fallback = "#C88446") {
  const clean = String(hex || "").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    return fallback;
  }
  return clean;
}

function addHorizontalCylinder(mb, x0, x1, cy, cz, radius, segs, rgba, opts = {}) {
  const nSeg = Math.max(6, Math.round(segs));
  const len = x1 - x0;
  if (Math.abs(len) < 1e-4 || radius < 1e-4) return;
  const a = Math.min(x0, x1);
  const b = Math.max(x0, x1);
  mb.addTube([[a, cy, cz], [b, cy, cz]], radius, nSeg, rgba, opts);
  const capSteps = nSeg;
  const centerL = mb.addVertex(a, cy, cz, -1, 0, 0, 0.5, 0.5, shadeColor(rgba, 0.9));
  const rimL = mb.vertexCount;
  for (let i = 0; i <= capSteps; i++) {
    const ang = (Math.PI * 2 * i) / capSteps;
    const py = cy + Math.cos(ang) * radius;
    const pz = cz + Math.sin(ang) * radius;
    mb.addVertex(a, py, pz, -1, 0, 0, 0.5 + 0.5 * Math.cos(ang), 0.5 + 0.5 * Math.sin(ang), shadeColor(rgba, 0.9));
  }
  for (let i = 0; i < capSteps; i++) {
    mb.addTriangle(centerL, rimL + i + 1, rimL + i);
  }
  const centerR = mb.addVertex(b, cy, cz, 1, 0, 0, 0.5, 0.5, shadeColor(rgba, 0.96));
  const rimR = mb.vertexCount;
  for (let i = 0; i <= capSteps; i++) {
    const ang = (Math.PI * 2 * i) / capSteps;
    const py = cy + Math.cos(ang) * radius;
    const pz = cz + Math.sin(ang) * radius;
    mb.addVertex(b, py, pz, 1, 0, 0, 0.5 + 0.5 * Math.cos(ang), 0.5 + 0.5 * Math.sin(ang), shadeColor(rgba, 0.96));
  }
  for (let i = 0; i < capSteps; i++) {
    mb.addTriangle(centerR, rimR + i, rimR + i + 1);
  }
}

function addBeveledCurbAlongX(mb, x0, x1, zBack, zFront, height, bevel, rgba, opts = {}) {
  const b = Math.min(bevel, height * 0.4, (zFront - zBack) * 0.4);
  const pBackB = [x0, 0, zBack];
  const pBackT = [x0, height, zBack];
  const pTopF = [x0, height, zFront - b];
  const pFrontB = [x0, height - b, zFront];
  const pBotF = [x0, 0, zFront];

  const qBackB = [x1, 0, zBack];
  const qBackT = [x1, height, zBack];
  const qTopF = [x1, height, zFront - b];
  const qFrontB = [x1, height - b, zFront];
  const qBotF = [x1, 0, zFront];

  mb.addFlatQuad(pTopF, qTopF, qBackT, pBackT, rgba, opts); // top
  mb.addFlatQuad(pFrontB, qFrontB, qTopF, pTopF, shadeColor(rgba, 1.05), opts); // bevel
  mb.addFlatQuad(pBotF, qBotF, qFrontB, pFrontB, shadeColor(rgba, 0.85), opts); // front riser
  mb.addFlatQuad(pBackB, qBackB, qBotF, pBotF, shadeColor(rgba, 0.72), opts); // bottom
  mb.addFlatQuad(qBackB, pBackB, pBackT, qBackT, shadeColor(rgba, 0.82), opts); // back
  // Left & right end caps
  mb.addFlatQuad(pBackB, pBotF, pFrontB, pBackT, shadeColor(rgba, 0.88), opts);
  mb.addFlatQuad(pFrontB, pTopF, pBackT, pBackT, shadeColor(rgba, 0.88), opts);
  mb.addFlatQuad(qBotF, qBackB, qBackT, qFrontB, shadeColor(rgba, 0.88), opts);
  mb.addFlatQuad(qTopF, qFrontB, qBackT, qBackT, shadeColor(rgba, 0.88), opts);
}

function addOrnamentalShrub(mb, mbWood, cx, y0, cz, scale, rng, foliageCol, woodCol, latSegs, lonSegs) {
  const s = Math.max(0.25, scale);
  mbWood.addCylinder(cx, y0, cz, 0.055 * s, 0.032 * s, 0.28 * s, 6, woodCol, { aoStrength: 0.3 });
  const lobeCount = 4;
  for (let i = 0; i < lobeCount; i++) {
    const ang = (Math.PI * 2 * i) / lobeCount + rng() * 0.45;
    const rad = (0.14 + rng() * 0.06) * s;
    const ox = cx + Math.cos(ang) * rad;
    const oz = cz + Math.sin(ang) * rad;
    const rx = (0.19 + rng() * 0.05) * s;
    const ry = (0.15 + rng() * 0.05) * s;
    const rz = (0.19 + rng() * 0.05) * s;
    mb.addSphere(ox, y0 + (0.28 + 0.07 * rng()) * s, oz, rx, ry, rz, latSegs, lonSegs, shadeColor(foliageCol, 0.86 + 0.26 * rng()), { aoStrength: 0.28 });
  }
  mb.addSphere(cx, y0 + 0.40 * s, cz, 0.21 * s, 0.18 * s, 0.21 * s, latSegs, lonSegs, shadeColor(foliageCol, 1.04), { aoStrength: 0.22 });
}

function addAgaveRosette(mb, cx, y0, cz, radius, color, bladeCount = 6) {
  for (let i = 0; i < bladeCount; i++) {
    const ang = (Math.PI * 2 * i) / bladeCount;
    const rOut = radius * (i % 2 === 0 ? 1.0 : 0.78);
    const hTop = radius * (i % 2 === 0 ? 0.65 : 0.92);
    const bx = cx + Math.cos(ang) * rOut;
    const bz = cz + Math.sin(ang) * rOut;
    const px = -Math.sin(ang) * 0.045 * radius;
    const pz = Math.cos(ang) * 0.045 * radius;
    const pBaseL = [cx + px, y0 + 0.01, cz + pz];
    const pBaseR = [cx - px, y0 + 0.01, cz - pz];
    const pTip = [bx, y0 + hTop, bz];
    const shade = shadeColor(color, 0.88 + (i % 2) * 0.14);
    mb.addFlatQuad(pBaseL, pBaseR, pTip, pTip, shade, { aoStrength: 0.25 });
    mb.addFlatQuad(pBaseR, pBaseL, pTip, pTip, shadeColor(shade, 0.86), { aoStrength: 0.25 });
  }
}

export function build() {
  const rng = makeRng(CFG.seed);
  const W = SHARD.dimensionsM.widthX;
  const H = SHARD.dimensionsM.heightY;
  const D = SHARD.dimensionsM.depthZ;

  const pHex = SHARD.paletteHexes.map((h) => sanitizeWarmHex(h, "#C88446"));
  const colStucco = hexToLinear(pHex[0] || "#E8DDD0");
  const colAccent = hexToLinear(pHex[1] || "#C88446");
  const colHerreria = hexToLinear(pHex[2] || "#4A433B");
  const colTerracotta = hexToLinear(pHex[3] || "#B56A3B");
  const colTrim = hexToLinear(pHex[4] || "#F2E9DC");
  const colCantera = hexToLinear(sanitizeWarmHex("#C9BA9F"));
  const colCanteraDark = hexToLinear(sanitizeWarmHex("#8A7D6B"));
  const colConcrete = hexToLinear(sanitizeWarmHex("#ADA69A"));
  const colConcreteWarm = hexToLinear(sanitizeWarmHex("#C4B9A6"));
  const colTactile = hexToLinear(sanitizeWarmHex("#D49B3E"));
  const colWood = hexToLinear(sanitizeWarmHex("#6E4427"));
  const colWoodLight = hexToLinear(sanitizeWarmHex("#9C6B43"));
  const colGlass = hexToLinear(sanitizeWarmHex("#5E4B38"));
  const colGlassWarm = hexToLinear(sanitizeWarmHex("#7A5E42"));
  const colInteriorWarm = hexToLinear(sanitizeWarmHex("#CFA46E"));
  const colInteriorDim = hexToLinear(sanitizeWarmHex("#7E654A"));
  const colRoofMembrane = hexToLinear(sanitizeWarmHex("#9E4B35"));
  const colTinaco = hexToLinear(sanitizeWarmHex("#3D3731"));
  const colTankGas = hexToLinear(sanitizeWarmHex("#DCD2C2"));
  const colBrass = hexToLinear(sanitizeWarmHex("#C89B4C"));
  const colEmissive = hexToLinear(sanitizeWarmHex("#FFB74D"));
  const colFoliage = hexToLinear(sanitizeWarmHex("#4A6338"));
  const colSoil = hexToLinear(sanitizeWarmHex("#473526"));
  const colSteel = hexToLinear(sanitizeWarmHex("#857D73"));

  // Dimensional stack keeping exact centered XZ and minY = 0.0000
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const curbH = 0.18;
  const curbDepth = clamp(D * 0.145, 1.45, 2.25);
  const curbFrontZ = halfD;
  const frontZ = curbFrontZ - curbDepth;
  const bldgMarginX = 0.22;
  const bldgHalfW = halfW - bldgMarginX;
  const bldgW = bldgHalfW * 2;
  const rearWallZ = -halfD + 0.22;
  const bldgD = frontZ - rearWallZ;

  const stories = CFG.stories;
  const parapetH = stories <= 2 ? 0.80 : 0.88;
  const roofDeckTop = Math.max(6.48, H - parapetH);
  const groundFloorH = stories === 2 ? 3.56 : clamp((roofDeckTop - curbH) / stories + 0.44, 3.58, 3.92);
  const firstFloorTop = curbH + groundFloorH;
  const upperStoryH = (roofDeckTop - firstFloorTop) / Math.max(1, stories - 1);

  // Entrance dimensions (always >= 2.4m wide, >= 3.2m tall unobstructed)
  const entW = clamp(Math.round(bldgW * 0.30 * 10) / 10, 2.74, 4.20);
  const entHalfW = entW * 0.5;
  const entClearW = Number((entW - 0.16).toFixed(2));
  const entH = clamp(groundFloorH - 0.20, 3.30, 3.66);
  const entTopY = curbH + entH;
  const entClearH = Number((Math.min(entH, 3.26)).toFixed(2));
  const lobbyDepth = clamp(bldgD * 0.22, 2.45, 3.55);
  const lobbyBackZ = frontZ - lobbyDepth;

  const scene = new GltfSceneBuilder(`GDL_${SHARD.id}`);

  const mStucco = scene.addMaterial("Stucco_Warm", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mConcrete = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.01 });
  const mHerreria = scene.addMaterial("Herreria_Dark", { roughnessFactor: 0.42, metallicFactor: 0.82 });
  const mWood = scene.addMaterial("Wood_Warm", { roughnessFactor: 0.68, metallicFactor: 0.05 });
  const mGlass = scene.addMaterial("Glass_Bronze", { roughnessFactor: 0.16, metallicFactor: 0.48 });
  const mTerracotta = scene.addMaterial("Terracotta_Azotea", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const mBrass = scene.addMaterial("Brass_Warm", { roughnessFactor: 0.30, metallicFactor: 0.88 });
  const mEmissive = scene.addMaterial("Warm_Emissive", {
    roughnessFactor: 0.25,
    metallicFactor: 0.04,
    emissiveFactor: [0.95, 0.58, 0.22],
  });
  const mFoliage = scene.addMaterial("Foliage_Olive", { roughnessFactor: 0.82, metallicFactor: 0.02 });

  // Exact 5 required glTF root nodes
  const gBanqueta = scene.createMeshGroup("banqueta_018m_curb");
  const gMass = scene.createMeshGroup("primary_building_mass");
  const gWindows = scene.createMeshGroup("street_facade_windows");
  const gEntrance = scene.createMeshGroup("entrance_main");
  const gAzotea = scene.createMeshGroup("azotea_roof_parapet");

  // ---------------------------------------------------------------------------
  // 1. banqueta_018m_curb (Y = 0.0000 to 0.18m, flush along +Z street front)
  // ---------------------------------------------------------------------------
  {
    const bConc = gBanqueta.addPrimitive(mConcrete, "curb_concrete");
    const bCantera = gBanqueta.addPrimitive(mCantera, "curb_stone");
    const bHerr = gBanqueta.addPrimitive(mHerreria, "curb_metal");
    const bTac = gBanqueta.addPrimitive(mTerracotta, "curb_tactile");
    const bWood = gBanqueta.addPrimitive(mWood, "curb_wood");
    const bFol = gBanqueta.addPrimitive(mFoliage, "curb_foliage");

    // Continuous beveled front curb resting strictly at Y = 0.0000
    addBeveledCurbAlongX(bConc, -halfW, halfW, frontZ, curbFrontZ, curbH, 0.045, colConcrete, { aoStrength: 0.28 });

    // Ground-anchored sub-pad under building footprint to guarantee solid Y=0 contact everywhere
    bConc.addBox(0, 0.04, (rearWallZ + frontZ) * 0.5, bldgW + 0.06, 0.08, bldgD + 0.06, shadeColor(colConcrete, 0.86), { aoStrength: 0.45 });

    // Subtle concrete paver tile grid on top of sidewalk
    const pCols = Math.max(4, CFG.paverCols);
    const pRows = Math.max(2, CFG.paverRows);
    const tileW = W / pCols;
    const tileD = (curbDepth - 0.34) / pRows;
    for (let r = 0; r < pRows; r++) {
      for (let c = 0; c < pCols; c++) {
        const tx = -halfW + (c + 0.5) * tileW;
        const tz = frontZ + 0.06 + (r + 0.5) * tileD;
        const shade = (r + c) % 2 === 0 ? 1.03 : 0.94;
        bConc.addBox(tx, curbH + 0.004, tz, tileW - 0.04, 0.008, tileD - 0.04, shadeColor(colConcreteWarm, shade), { aoStrength: 0.16 });
      }
    }

    // Tactile warning strip along outer curb edge (flanking the central entry apron)
    const tacCount = Math.max(6, Math.round(W * 0.9));
    const tacStep = W / tacCount;
    for (let i = 0; i < tacCount; i++) {
      const tx = -halfW + (i + 0.5) * tacStep;
      bTac.addBox(tx, curbH + 0.007, curbFrontZ - 0.20, tacStep - 0.05, 0.014, 0.20, colTactile, { aoStrength: 0.14 });
    }

    // Curbside rainwater drainage grate recessed near right edge
    const grateX = halfW - Math.min(1.4, W * 0.14);
    bHerr.addBox(grateX, curbH + 0.005, curbFrontZ - 0.08, 0.92, 0.010, 0.14, shadeColor(colHerreria, 0.8), { aoStrength: 0.2 });
    for (let i = 0; i < CFG.grateBars; i++) {
      const gx = grateX - 0.42 + (i + 0.5) * (0.84 / CFG.grateBars);
      bHerr.addBox(gx, curbH + 0.011, curbFrontZ - 0.08, 0.022, 0.008, 0.11, colSteel, { aoStrength: 0.18 });
    }

    // Concrete + steel bollards flanking sidewalk pedestrian zone (never blocking entrance)
    const bollardCount = Math.max(2, CFG.bollardCount);
    const bolPositions = [];
    for (let side of [-1, 1]) {
      bolPositions.push(side * Math.min(halfW - 0.35, entHalfW + 0.85));
      if (bollardCount >= 4 && halfW - entHalfW > 2.2) {
        bolPositions.push(side * (halfW - 0.42));
      }
    }
    for (const bx of bolPositions) {
      bCantera.addCylinder(bx, curbH, curbFrontZ - 0.38, 0.095, 0.082, 0.72, CFG.bollardSegs, colCanteraDark, { aoStrength: 0.26 });
      bHerr.addCylinder(bx, curbH + 0.62, curbFrontZ - 0.38, 0.088, 0.088, 0.05, CFG.bollardSegs, colBrass, { aoStrength: 0.2 });
      bCantera.addSphere(bx, curbH + 0.73, curbFrontZ - 0.38, 0.082, 0.05, 0.082, 4, CFG.bollardSegs, colCantera, { aoStrength: 0.2 });
    }

    // Sidewalk stone planters (alcorques) tucked cleanly away from entrance_main
    const planterClearance = halfW - entHalfW - 0.42;
    if (planterClearance > 0.95 && CFG.shurbsSidewalk > 0) {
      const pCount = CFG.shurbsSidewalk;
      const sides = pCount >= 2 ? [-1, 1] : [rng() > 0.5 ? 1 : -1];
      for (const side of sides) {
        const px = side * (entHalfW + 0.45 + Math.min(planterClearance * 0.52, 1.35));
        const pz = curbFrontZ - curbDepth * 0.54;
        const pw = Math.min(0.92, planterClearance * 0.78);
        const pd = Math.min(0.68, curbDepth * 0.42);
        // Stone planter rim
        bCantera.addBox(px, curbH + 0.14, pz + pd * 0.42, pw, 0.28, 0.10, colCantera, { aoStrength: 0.25 });
        bCantera.addBox(px, curbH + 0.14, pz - pd * 0.42, pw, 0.28, 0.10, colCantera, { aoStrength: 0.25 });
        bCantera.addBox(px - pw * 0.44, curbH + 0.14, pz, 0.10, 0.28, pd, colCantera, { aoStrength: 0.25 });
        bCantera.addBox(px + pw * 0.44, curbH + 0.14, pz, 0.10, 0.28, pd, colCantera, { aoStrength: 0.25 });
        bTac.addBox(px, curbH + 0.16, pz, pw - 0.18, 0.14, pd - 0.18, colSoil, { aoStrength: 0.35 });
        addOrnamentalShrub(bFol, bWood, px, curbH + 0.22, pz, Math.min(0.95, pw * 1.1), rng, colFoliage, colWood, CFG.shrubSegs, CFG.shrubLonSegs);
      }
    }

    // Small rear edge curb anchor rail so total lot Z reaches exact -halfD
    bConc.addBox(0, 0.09, -halfD + 0.06, W, 0.18, 0.12, shadeColor(colConcrete, 0.85), { aoStrength: 0.4 });
  }

  // ---------------------------------------------------------------------------
  // 2. primary_building_mass (Notched true-depth openings & open ground lobby!)
  // ---------------------------------------------------------------------------
  const bayWidthTotal = bldgW - 0.80;
  const frontBayW = bayWidthTotal / CFG.upperFrontCols;
  const winW = Math.min(2.15, frontBayW * 0.62);
  const winBotOff = 0.78;
  const winTopOff = upperStoryH - 0.42;

  const frontWindowBays = [];
  const sideWindowBays = [];
  const rearWindowBays = [];

  {
    const mSt = gMass.addPrimitive(mStucco, "mass_stucco");
    const mCn = gMass.addPrimitive(mCantera, "mass_cantera");
    const mTc = gMass.addPrimitive(mTerracotta, "mass_accent");
    const mWd = gMass.addPrimitive(mWood, "mass_wood");

    const wallThick = 0.34;
    const wingW = bldgHalfW - entHalfW;

    // Ground floor structural mass strictly around the OPEN lobby alcove
    // Rear core behind lobby
    const coreDepth = lobbyBackZ - rearWallZ;
    mSt.addBox(0, firstFloorTop * 0.5, rearWallZ + coreDepth * 0.5, bldgW, firstFloorTop, coreDepth, colStucco, { aoStrength: 0.38 });
    // Left ground-floor wing flanking entrance_main
    mSt.addBox(-entHalfW - wingW * 0.5, firstFloorTop * 0.5, lobbyBackZ + lobbyDepth * 0.5, wingW, firstFloorTop, lobbyDepth, colStucco, { aoStrength: 0.38 });
    // Right ground-floor wing flanking entrance_main
    mSt.addBox(entHalfW + wingW * 0.5, firstFloorTop * 0.5, lobbyBackZ + lobbyDepth * 0.5, wingW, firstFloorTop, lobbyDepth, colStucco, { aoStrength: 0.38 });
    // Ground-floor spandrel header strictly ABOVE entrance opening (never blocks doorway)
    const spandrelH = firstFloorTop - entTopY;
    if (spandrelH > 0.04) {
      mSt.addBox(0, entTopY + spandrelH * 0.5, lobbyBackZ + lobbyDepth * 0.5, entW + 0.04, spandrelH, lobbyDepth, colStucco, { aoStrength: 0.32 });
    }

    // Ground-floor zocalo (dark cantera dado plinth) stopping strictly outside entrance_main
    const dadoH = 0.88;
    mCn.addBox(-entHalfW - wingW * 0.5, dadoH * 0.5, frontZ + 0.02, wingW, dadoH, 0.14, colCanteraDark, { aoStrength: 0.32 });
    mCn.addBox(entHalfW + wingW * 0.5, dadoH * 0.5, frontZ + 0.02, wingW, dadoH, 0.14, colCanteraDark, { aoStrength: 0.32 });
    mCn.addBox(-bldgHalfW - 0.02, dadoH * 0.5, rearWallZ + bldgD * 0.5, 0.12, dadoH, bldgD, colCanteraDark, { aoStrength: 0.36 });
    mCn.addBox(bldgHalfW + 0.02, dadoH * 0.5, rearWallZ + bldgD * 0.5, 0.12, dadoH, bldgD, colCanteraDark, { aoStrength: 0.36 });
    mCn.addBox(0, dadoH * 0.5, rearWallZ - 0.02, bldgW, dadoH, 0.12, colCanteraDark, { aoStrength: 0.38 });

    // Ground-floor projecting base cap molding above dado on wings
    mCn.addBox(-entHalfW - wingW * 0.5, dadoH + 0.04, frontZ + 0.05, wingW + 0.04, 0.08, 0.16, colTrim, { aoStrength: 0.25 });
    mCn.addBox(entHalfW + wingW * 0.5, dadoH + 0.04, frontZ + 0.05, wingW + 0.04, 0.08, 0.16, colTrim, { aoStrength: 0.25 });

    // Upper stories with recessed +Z facade pockets (pier + spandrel + recessed backing)
    for (let s = 1; s < stories; s++) {
      const y0 = firstFloorTop + (s - 1) * upperStoryH;
      const y1 = y0 + upperStoryH;
      const winY0 = y0 + winBotOff;
      const winY1 = y0 + winTopOff;
      const winH = winY1 - winY0;
      const styleTone = CFG.style === "tapatia_modernista" && s % 2 === 0
        ? shadeColor(colStucco, 0.96)
        : colStucco;

      // Recessed rear structural volume (stopped wallThick behind frontZ)
      const backDepth = bldgD - wallThick;
      mSt.addBox(0, (y0 + y1) * 0.5, rearWallZ + backDepth * 0.5, bldgW, upperStoryH, backDepth, styleTone, { aoStrength: 0.32 });

      // Front wall spandrel below windows
      mSt.addBox(0, (y0 + winY0) * 0.5, frontZ - wallThick * 0.5, bldgW, winY0 - y0, wallThick, styleTone, { aoStrength: 0.28 });
      // Front wall header above windows
      mSt.addBox(0, (winY1 + y1) * 0.5, frontZ - wallThick * 0.5, bldgW, y1 - winY1, wallThick, styleTone, { aoStrength: 0.24 });

      // Left & right corner front wall piers + intermediate bay piers
      const winCenters = [];
      for (let i = 0; i < CFG.upperFrontCols; i++) {
        winCenters.push(-bayWidthTotal * 0.5 + (i + 0.5) * frontBayW);
      }

      let curX = -bldgHalfW;
      for (let i = 0; i < winCenters.length; i++) {
        const cx = winCenters[i];
        const wx0 = cx - winW * 0.5;
        const wx1 = cx + winW * 0.5;
        if (wx0 - curX > 0.04) {
          mSt.addBox((curX + wx0) * 0.5, (winY0 + winY1) * 0.5, frontZ - wallThick * 0.5, wx0 - curX, winH, wallThick, styleTone, { aoStrength: 0.28 });
        }
        frontWindowBays.push({ story: s, col: i, cx, y0: winY0, y1: winY1, w: winW, h: winH, z: frontZ });
        curX = wx1;
      }
      if (bldgHalfW - curX > 0.04) {
        mSt.addBox((curX + bldgHalfW) * 0.5, (winY0 + winY1) * 0.5, frontZ - wallThick * 0.5, bldgHalfW - curX, winH, wallThick, styleTone, { aoStrength: 0.28 });
      }

      // Style-specific architectural accent wall plane on front upper facade
      if (CFG.style === "tapatia_modernista") {
        const accentSide = (CFG.seed % 2 === 0) ? -1 : 1;
        const ax = accentSide * (bldgHalfW - 0.55);
        mTc.addBox(ax, (y0 + y1) * 0.5, frontZ + 0.04, 0.90, upperStoryH - 0.06, 0.14, s === stories - 1 ? colTerracotta : colAccent, { aoStrength: 0.24 });
      } else if (CFG.style === "galerias_contemp" && s % 2 === 1) {
        mWd.addBox(0, y1 - 0.16, frontZ + 0.06, bldgW * 0.96, 0.18, 0.18, colWoodLight, { aoStrength: 0.22 });
      } else if (CFG.style === "corredor_lazaro") {
        mTc.addBox(0, y0 + 0.34, frontZ + 0.03, bldgW * 0.98, 0.22, 0.12, colAccent, { aoStrength: 0.24 });
      } else if (CFG.style === "vallarta_comercial" && s === 1) {
        // Blank architectural signage frieze band
        mTc.addBox(0, y0 + 0.32, frontZ + 0.08, bldgW * 0.92, 0.42, 0.18, colAccent, { aoStrength: 0.2 });
      }

      // Wrap-around molded floor string course slab edge
      const bandColor = s === stories - 1 ? colTrim : colCantera;
      mCn.addBox(0, y0 + 0.04, frontZ + 0.06, bldgW + 0.24, 0.16, 0.20, bandColor, { aoStrength: 0.22 });
      mCn.addBox(0, y0 + 0.04, rearWallZ - 0.06, bldgW + 0.24, 0.16, 0.20, bandColor, { aoStrength: 0.28 });
      mCn.addBox(-bldgHalfW - 0.06, y0 + 0.04, rearWallZ + bldgD * 0.5, 0.20, 0.16, bldgD + 0.20, bandColor, { aoStrength: 0.28 });
      mCn.addBox(bldgHalfW + 0.06, y0 + 0.04, rearWallZ + bldgD * 0.5, 0.20, 0.16, bldgD + 0.20, bandColor, { aoStrength: 0.28 });

      // Side & rear window coordinates recorded for node 3
      for (let sc = 0; sc < CFG.sideCols; sc++) {
        const cz = rearWallZ + 1.2 + (sc + 0.5) * ((bldgD - 2.4) / CFG.sideCols);
        sideWindowBays.push({ side: -1, story: s, col: sc, cz, y0: winY0 + 0.12, y1: winY1 - 0.12, w: Math.min(1.65, (bldgD - 2.4) / CFG.sideCols * 0.55) });
        sideWindowBays.push({ side: 1, story: s, col: sc, cz, y0: winY0 + 0.12, y1: winY1 - 0.12, w: Math.min(1.65, (bldgD - 2.4) / CFG.sideCols * 0.55) });
      }
      for (let rc = 0; rc < CFG.rearCols; rc++) {
        const cx = -bldgHalfW + 1.0 + (rc + 0.5) * ((bldgW - 2.0) / CFG.rearCols);
        rearWindowBays.push({ story: s, col: rc, cx, y0: winY0 + 0.10, y1: winY1 - 0.10, w: Math.min(1.75, (bldgW - 2.0) / CFG.rearCols * 0.55) });
      }
    }

    // Main horizontal cornice belt just below azotea parapet
    mCn.addCorniceProfile(0, roofDeckTop - 0.30, (rearWallZ + frontZ) * 0.5, bldgW, 0.18, null, colTrim, {
      wrapRect: [bldgW, bldgD],
      height: 0.30,
      aoStrength: 0.2,
    });

    // Vertical corner pilasters with sculpted stone quoin blocks on all 4 corners
    const cornerXs = [-bldgHalfW, bldgHalfW];
    const cornerZs = [rearWallZ, frontZ];
    for (const cx of cornerXs) {
      for (const cz of cornerZs) {
        const sx = cx < 0 ? -1 : 1;
        const sz = cz < 0 ? -1 : 1;
        mCn.addBox(cx + sx * 0.04, roofDeckTop * 0.5, cz + sz * 0.04, 0.34, roofDeckTop, 0.34, colCantera, { aoStrength: 0.28 });
        for (let q = 0; q < CFG.quoinSteps; q++) {
          const qy = 1.0 + (q + 0.5) * ((roofDeckTop - 1.5) / CFG.quoinSteps);
          const qW = q % 2 === 0 ? 0.40 : 0.36;
          mCn.addBox(cx + sx * 0.05, qy, cz + sz * 0.05, qW, 0.28, qW, shadeColor(colTrim, 0.96), { aoStrength: 0.24 });
        }
      }
    }

    // Subtle vertical pilaster articulation along side and rear facades
    for (let i = 1; i < CFG.sideCols; i++) {
      const pz = rearWallZ + 1.2 + i * ((bldgD - 2.4) / CFG.sideCols);
      mCn.addBox(-bldgHalfW - 0.04, roofDeckTop * 0.5, pz, 0.16, roofDeckTop, 0.26, shadeColor(colCantera, 0.95), { aoStrength: 0.3 });
      mCn.addBox(bldgHalfW + 0.04, roofDeckTop * 0.5, pz, 0.16, roofDeckTop, 0.26, shadeColor(colCantera, 0.95), { aoStrength: 0.3 });
    }
    for (let i = 1; i < CFG.rearCols; i++) {
      const px = -bldgHalfW + 1.0 + i * ((bldgW - 2.0) / CFG.rearCols);
      mCn.addBox(px, roofDeckTop * 0.5, rearWallZ - 0.04, 0.26, roofDeckTop, 0.16, shadeColor(colCantera, 0.95), { aoStrength: 0.3 });
    }

    // Subtle facade stone joints between floors on front cornice
    for (let j = 0; j < CFG.canteraBandJoints; j++) {
      const jx = -bldgHalfW + 0.5 + (j + 0.5) * ((bldgW - 1.0) / Math.max(1, CFG.canteraBandJoints));
      mCn.addBox(jx, firstFloorTop - 0.02, frontZ + 0.09, 0.26, 0.22, 0.08, shadeColor(colAccent, 0.96), { aoStrength: 0.2 });
    }
  }

  // ---------------------------------------------------------------------------
  // 3. street_facade_windows (Recessed windows, mullions, balconies, louvers)
  // ---------------------------------------------------------------------------
  {
    const wCantera = gWindows.addPrimitive(mCantera, "win_surround");
    const wHerr = gWindows.addPrimitive(mHerreria, "win_herreria");
    const wGlass = gWindows.addPrimitive(mGlass, "win_glass");
    const wInt = gWindows.addPrimitive(mStucco, "win_interior");
    const wWood = gWindows.addPrimitive(mWood, "win_wood");
    const wEm = gWindows.addPrimitive(mEmissive, "win_emissive");
    const wTc = gWindows.addPrimitive(mTerracotta, "win_planter");
    const wFol = gWindows.addPrimitive(mFoliage, "win_foliage");

    const balcMaxProj = Math.min(curbDepth * 0.54, 0.88);

    // Front +Z upper-floor recessed windows & balconies
    for (const b of frontWindowBays) {
      const cy = (b.y0 + b.y1) * 0.5;
      const isBalcony = CFG.balconyEveryOther
        ? ((b.story + b.col) % 2 === 0 && b.w >= 1.35)
        : ((b.col === 0 || b.col === CFG.upperFrontCols - 1 || b.story === 1 || rng() > 0.35) && b.w >= 1.25);

      // Deep interior backing plane (alternating warm lit curtain tone)
      const lit = (b.story * 3 + b.col * 7 + CFG.seed) % 5 === 0;
      const backCol = lit ? colInteriorWarm : shadeColor(colInteriorDim, 0.82 + 0.26 * rng());
      wInt.addBox(b.cx, cy, b.z - 0.29, b.w - 0.04, b.h - 0.04, 0.05, backCol, { aoStrength: 0.42 });

      // Recessed bronze-tinted glass pane
      wGlass.addBox(b.cx, cy, b.z - 0.21, b.w - 0.12, b.h - 0.12, 0.04, lit ? colGlassWarm : colGlass, { aoStrength: 0.16 });

      // Outer dark herreria window frame + vertical & horizontal mullions
      const ft = 0.07;
      wHerr.addBox(b.cx, b.y1 - ft * 0.5, b.z - 0.16, b.w, ft, 0.09, colHerreria, { aoStrength: 0.22 });
      wHerr.addBox(b.cx, b.y0 + ft * 0.5, b.z - 0.16, b.w, ft, 0.09, colHerreria, { aoStrength: 0.22 });
      wHerr.addBox(b.cx - b.w * 0.5 + ft * 0.5, cy, b.z - 0.16, ft, b.h, 0.09, colHerreria, { aoStrength: 0.22 });
      wHerr.addBox(b.cx + b.w * 0.5 - ft * 0.5, cy, b.z - 0.16, ft, b.h, 0.09, colHerreria, { aoStrength: 0.22 });
      // Center vertical & mid transom mullion
      wHerr.addBox(b.cx, cy, b.z - 0.15, 0.05, b.h - 0.12, 0.08, colHerreria, { aoStrength: 0.22 });
      wHerr.addBox(b.cx, cy + b.h * 0.16, b.z - 0.15, b.w - 0.12, 0.045, 0.08, colHerreria, { aoStrength: 0.22 });

      // Molded cantera reveal casing + projecting sloped drip sill & eyebrow hood
      wCantera.addBox(b.cx - b.w * 0.5 - 0.06, cy, b.z - 0.02, 0.12, b.h + 0.08, 0.18, colTrim, { aoStrength: 0.24 });
      wCantera.addBox(b.cx + b.w * 0.5 + 0.06, cy, b.z - 0.02, 0.12, b.h + 0.08, 0.18, colTrim, { aoStrength: 0.24 });
      wCantera.addBox(b.cx, b.y1 + 0.06, b.z + 0.03, b.w + 0.28, 0.12, 0.24, colTrim, { aoStrength: 0.22 });
      wCantera.addBox(b.cx, b.y0 - 0.05, b.z + 0.05, b.w + 0.28, 0.10, 0.26, shadeColor(colCantera, 1.04), { aoStrength: 0.22 });

      // Brise-soleil wood/aluminum sun louvers on selected bays
      if (CFG.louverCount > 0 && (CFG.style === "corredor_lazaro" || CFG.style === "galerias_contemp" || CFG.style === "vallarta_comercial") && !isBalcony) {
        const lSpan = b.w - 0.24;
        for (let lv = 0; lv < CFG.louverCount; lv++) {
          const lx = b.cx - lSpan * 0.5 + (lv + 0.5) * (lSpan / CFG.louverCount);
          wWood.addBox(lx, cy, b.z + 0.14, 0.04, b.h - 0.10, 0.16, colWoodLight, { aoStrength: 0.24 });
        }
      } else if (CFG.style === "arbolada_zapopan" && !isBalcony) {
        // Horizontal sun canopy hood
        wWood.addBox(b.cx, b.y1 + 0.14, b.z + 0.24, b.w + 0.24, 0.06, 0.36, colWood, { aoStrength: 0.22 });
      }

      // Balcony deck + corbels + railing (strictly inside curbFrontZ!)
      if (isBalcony) {
        const deckW = b.w + 0.36;
        const deckY = b.y0 - 0.12;
        wCantera.addBox(b.cx, deckY, b.z + balcMaxProj * 0.5, deckW, 0.16, balcMaxProj, colConcreteWarm, { aoStrength: 0.28 });
        // Support corbel brackets underneath
        wCantera.addBox(b.cx - deckW * 0.36, deckY - 0.16, b.z + balcMaxProj * 0.36, 0.16, 0.20, balcMaxProj * 0.72, colCanteraDark, { aoStrength: 0.35 });
        wCantera.addBox(b.cx + deckW * 0.36, deckY - 0.16, b.z + balcMaxProj * 0.36, 0.16, 0.20, balcMaxProj * 0.72, colCanteraDark, { aoStrength: 0.35 });

        const railH = 0.94;
        const railZ = b.z + balcMaxProj - 0.06;
        const topRailY = deckY + 0.08 + railH;
        const botRailY = deckY + 0.18;

        // Top & bottom rail frame + end stanchions
        wHerr.addBox(b.cx, topRailY, railZ, deckW - 0.04, 0.05, 0.06, colHerreria, { aoStrength: 0.2 });
        wHerr.addBox(b.cx, botRailY, railZ, deckW - 0.04, 0.04, 0.05, colHerreria, { aoStrength: 0.2 });
        wHerr.addBox(b.cx - deckW * 0.48, topRailY - railH * 0.5, b.z + balcMaxProj * 0.5, 0.05, 0.05, balcMaxProj, colHerreria, { aoStrength: 0.2 });
        wHerr.addBox(b.cx + deckW * 0.48, topRailY - railH * 0.5, b.z + balcMaxProj * 0.5, 0.05, 0.05, balcMaxProj, colHerreria, { aoStrength: 0.2 });
        wHerr.addBox(b.cx - deckW * 0.48, deckY + 0.08 + railH * 0.5, railZ, 0.05, railH, 0.05, colHerreria, { aoStrength: 0.2 });
        wHerr.addBox(b.cx + deckW * 0.48, deckY + 0.08 + railH * 0.5, railZ, 0.05, railH, 0.05, colHerreria, { aoStrength: 0.2 });

        const useGlass = CFG.balconyStyle === "glass" || (CFG.balconyStyle === "mixed" && b.story % 2 === 0);
        if (useGlass) {
          wGlass.addBox(b.cx, deckY + 0.14 + railH * 0.44, railZ, deckW - 0.16, railH - 0.16, 0.035, colGlassWarm, { aoStrength: 0.15 });
          wHerr.addBox(b.cx, deckY + 0.14 + railH * 0.44, railZ, 0.04, railH - 0.06, 0.05, colBrass, { aoStrength: 0.18 });
        } else {
          const nb = Math.max(3, CFG.balusterCount);
          const span = deckW - 0.24;
          for (let k = 0; k < nb; k++) {
            const bx = b.cx - span * 0.5 + (k / (nb - 1)) * span;
            wHerr.addBox(bx, deckY + 0.16 + railH * 0.42, railZ, 0.032, railH - 0.14, 0.032, colHerreria, { aoStrength: 0.2 });
          }
        }

        // Small terracotta balcony planter trough on select balconies
        if ((b.story + b.col) % 2 === 1 && CFG.style === "arbolada_zapopan") {
          wTc.addBox(b.cx + deckW * 0.26, deckY + 0.18, b.z + balcMaxProj * 0.65, 0.62, 0.20, 0.26, colTerracotta, { aoStrength: 0.26 });
          addAgaveRosette(wFol, b.cx + deckW * 0.26, deckY + 0.28, b.z + balcMaxProj * 0.65, 0.20, colFoliage, 5);
        }
      }
    }

    // Ground floor flanking storefront/lobby windows on left & right wings
    const wingW = bldgHalfW - entHalfW;
    if (wingW >= 1.85) {
      const gfWinW = clamp(wingW - 1.15, 0.95, 3.60);
      const gfWinY0 = 1.05;
      const gfWinY1 = entTopY - 0.22;
      const gfWinH = gfWinY1 - gfWinY0;
      const gfWinCY = (gfWinY0 + gfWinY1) * 0.5;

      for (const side of [-1, 1]) {
        const wcx = side * (entHalfW + wingW * 0.5);
        // Outer recessed trim surround
        wCantera.addBox(wcx, gfWinY0 - 0.06, frontZ + 0.05, gfWinW + 0.24, 0.12, 0.20, colTrim, { aoStrength: 0.25 });
        wCantera.addBox(wcx, gfWinY1 + 0.06, frontZ + 0.05, gfWinW + 0.24, 0.12, 0.20, colTrim, { aoStrength: 0.24 });
        wCantera.addBox(wcx - gfWinW * 0.5 - 0.06, gfWinCY, frontZ + 0.04, 0.12, gfWinH + 0.08, 0.18, colTrim, { aoStrength: 0.24 });
        wCantera.addBox(wcx + gfWinW * 0.5 + 0.06, gfWinCY, frontZ + 0.04, 0.12, gfWinH + 0.08, 0.18, colTrim, { aoStrength: 0.24 });

        // Warm lit interior backing + bronze glass
        wInt.addBox(wcx, gfWinCY, frontZ - 0.03, gfWinW - 0.04, gfWinH - 0.04, 0.04, colInteriorWarm, { aoStrength: 0.24 });
        wGlass.addBox(wcx, gfWinCY, frontZ + 0.02, gfWinW - 0.10, gfWinH - 0.10, 0.035, colGlassWarm, { aoStrength: 0.14 });

        // Mullions
        wHerr.addBox(wcx, gfWinCY, frontZ + 0.04, 0.055, gfWinH, 0.06, colHerreria, { aoStrength: 0.2 });
        wHerr.addBox(wcx, gfWinY1 - 0.52, frontZ + 0.04, gfWinW, 0.05, 0.06, colHerreria, { aoStrength: 0.2 });
        if (gfWinW > 2.2) {
          wHerr.addBox(wcx - gfWinW * 0.25, gfWinCY, frontZ + 0.04, 0.045, gfWinH, 0.055, colHerreria, { aoStrength: 0.2 });
          wHerr.addBox(wcx + gfWinW * 0.25, gfWinCY, frontZ + 0.04, 0.045, gfWinH, 0.055, colHerreria, { aoStrength: 0.2 });
        }

        // Commercial storefront awning canopy for Vallarta / Lazaro styles
        if (CFG.style === "vallarta_comercial" || CFG.style === "corredor_lazaro") {
          const awDepth = Math.min(curbDepth * 0.45, 0.85);
          wHerr.addBox(wcx, gfWinY1 + 0.20, frontZ + awDepth * 0.5, gfWinW + 0.30, 0.06, awDepth, colHerreria, { aoStrength: 0.24 });
          for (let s = 0; s < Math.max(3, Math.round(CFG.canopySlats * 0.6)); s++) {
            const sx = wcx - gfWinW * 0.45 + s * ((gfWinW * 0.9) / Math.max(2, Math.round(CFG.canopySlats * 0.6) - 1));
            wWood.addBox(sx, gfWinY1 + 0.16, frontZ + awDepth * 0.5, 0.05, 0.04, awDepth - 0.08, colWoodLight, { aoStrength: 0.22 });
          }
        }

        // Flanking ground-floor warm wall sconce
        const sconceX = side * (bldgHalfW - 0.34);
        wHerr.addBox(sconceX, 2.38, frontZ + 0.08, 0.10, 0.28, 0.14, colHerreria, { aoStrength: 0.2 });
        wEm.addSphere(sconceX, 2.38, frontZ + 0.16, 0.065, 0.095, 0.065, 5, 8, colEmissive, { aoStrength: 0.08 });
      }
    }

    // Side facade (-X and +X) articulated windows
    for (const sw of sideWindowBays) {
      const wx = sw.side * bldgHalfW;
      const sx = sw.side;
      const cy = (sw.y0 + sw.y1) * 0.5;
      const wh = sw.y1 - sw.y0;
      wCantera.addBox(wx + sx * 0.04, sw.y0 - 0.04, sw.cz, 0.12, 0.09, sw.w + 0.16, colTrim, { aoStrength: 0.26 });
      wCantera.addBox(wx + sx * 0.04, sw.y1 + 0.04, sw.cz, 0.12, 0.09, sw.w + 0.16, colTrim, { aoStrength: 0.24 });
      wGlass.addBox(wx + sx * 0.02, cy, sw.cz, 0.04, wh - 0.06, sw.w - 0.06, colGlass, { aoStrength: 0.2 });
      if (CFG.sideWindowDetail > 0) {
        wHerr.addBox(wx + sx * 0.04, cy, sw.cz, 0.05, wh - 0.04, 0.045, colHerreria, { aoStrength: 0.22 });
        wHerr.addBox(wx + sx * 0.04, cy, sw.cz, 0.05, 0.045, sw.w - 0.04, colHerreria, { aoStrength: 0.22 });
      }
    }

    // Rear facade (-Z) articulated windows (+ shallow Juliet balconies on lower stories)
    for (const rw of rearWindowBays) {
      const cy = (rw.y0 + rw.y1) * 0.5;
      const wh = rw.y1 - rw.y0;
      wCantera.addBox(rw.cx, rw.y0 - 0.04, rearWallZ - 0.04, rw.w + 0.16, 0.09, 0.12, colTrim, { aoStrength: 0.28 });
      wCantera.addBox(rw.cx, rw.y1 + 0.04, rearWallZ - 0.04, rw.w + 0.16, 0.09, 0.12, colTrim, { aoStrength: 0.26 });
      wGlass.addBox(rw.cx, cy, rearWallZ - 0.02, rw.w - 0.06, wh - 0.06, 0.04, colGlass, { aoStrength: 0.22 });
      if (CFG.rearWindowDetail > 0) {
        wHerr.addBox(rw.cx, cy, rearWallZ - 0.04, 0.045, wh - 0.04, 0.05, colHerreria, { aoStrength: 0.24 });
        wHerr.addBox(rw.cx, cy, rearWallZ - 0.04, rw.w - 0.04, 0.045, 0.05, colHerreria, { aoStrength: 0.24 });
      }
      if (CFG.extraRearBalconies && rw.col % 2 === 0) {
        wHerr.addBox(rw.cx, rw.y0 + 0.55, rearWallZ - 0.14, rw.w + 0.10, 0.04, 0.04, colHerreria, { aoStrength: 0.22 });
        for (let b = 0; b < 5; b++) {
          const bx = rw.cx - rw.w * 0.42 + b * (rw.w * 0.21);
          wHerr.addBox(bx, rw.y0 + 0.28, rearWallZ - 0.14, 0.03, 0.54, 0.03, colHerreria, { aoStrength: 0.22 });
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. entrance_main (Open walkable portal >=2.4m x >=3.2m + deep warm lobby!)
  // ---------------------------------------------------------------------------
  {
    const eCn = gEntrance.addPrimitive(mCantera, "ent_cantera");
    const eSt = gEntrance.addPrimitive(mStucco, "ent_lobby_wall");
    const eWd = gEntrance.addPrimitive(mWood, "ent_wood");
    const eHr = gEntrance.addPrimitive(mHerreria, "ent_herreria");
    const eGl = gEntrance.addPrimitive(mGlass, "ent_glass");
    const eBr = gEntrance.addPrimitive(mBrass, "ent_brass");
    const eEm = gEntrance.addPrimitive(mEmissive, "ent_light");

    // Flush travertine lobby floor at Y = 0.18m (zero trip step!)
    const fCols = 4;
    const fRows = 4;
    const fw = entW / fCols;
    const fd = lobbyDepth / fRows;
    for (let r = 0; r < fRows; r++) {
      for (let c = 0; c < fCols; c++) {
        const fx = -entHalfW + (c + 0.5) * fw;
        const fz = lobbyBackZ + (r + 0.5) * fd;
        const tc = (r + c) % 2 === 0 ? colTrim : colCantera;
        eCn.addBox(fx, curbH - 0.02, fz, fw - 0.015, 0.04, fd - 0.015, tc, { aoStrength: 0.22 });
      }
    }
    // Thin beveled brass threshold transition strip flush with sidewalk
    eBr.addBox(0, curbH + 0.004, frontZ, entW, 0.008, 0.14, colBrass, { aoStrength: 0.12 });

    // Lobby interior side walls (wood dado + warm cream stucco)
    for (const side of [-1, 1]) {
      const wx = side * (entHalfW - 0.025);
      eSt.addBox(wx, curbH + entH * 0.5, lobbyBackZ + lobbyDepth * 0.5, 0.05, entH, lobbyDepth, colTrim, { aoStrength: 0.34 });
      eWd.addBox(wx - side * 0.03, curbH + 0.55, lobbyBackZ + lobbyDepth * 0.5, 0.03, 1.10, lobbyDepth - 0.08, colWood, { aoStrength: 0.26 });
      eBr.addBox(wx - side * 0.035, curbH + 1.12, lobbyBackZ + lobbyDepth * 0.5, 0.025, 0.035, lobbyDepth - 0.10, colBrass, { aoStrength: 0.16 });
    }

    // Lobby interior back wall with framed inner vestibule double doors + mailbox bank + timber slats
    eSt.addBox(0, curbH + entH * 0.5, lobbyBackZ + 0.04, entW, entH, 0.08, shadeColor(colTrim, 0.96), { aoStrength: 0.36 });
    // Inner vestibule door frame
    const inDoorW = Math.min(1.65, entW * 0.56);
    eWd.addBox(0, curbH + 1.18, lobbyBackZ + 0.10, inDoorW + 0.16, 2.36, 0.08, colWood, { aoStrength: 0.24 });
    eGl.addBox(-inDoorW * 0.24, curbH + 1.18, lobbyBackZ + 0.12, inDoorW * 0.44, 2.12, 0.04, colGlassWarm, { aoStrength: 0.16 });
    eGl.addBox(inDoorW * 0.24, curbH + 1.18, lobbyBackZ + 0.12, inDoorW * 0.44, 2.12, 0.04, colGlassWarm, { aoStrength: 0.16 });
    eBr.addBox(-0.08, curbH + 1.05, lobbyBackZ + 0.15, 0.03, 0.38, 0.03, colBrass, { aoStrength: 0.12 });
    eBr.addBox(0.08, curbH + 1.05, lobbyBackZ + 0.15, 0.03, 0.38, 0.03, colBrass, { aoStrength: 0.12 });

    // Brass mailbox grid tucked on left back wall beside inner door
    const mbW = Math.max(0.10, Math.min(0.16, (entW - inDoorW) * 0.18));
    const mbStartX = -entHalfW + 0.18;
    if (mbStartX + CFG.mailboxCols * mbW < -inDoorW * 0.5 - 0.06) {
      for (let mr = 0; mr < CFG.mailboxRows; mr++) {
        for (let mc = 0; mc < CFG.mailboxCols; mc++) {
          eBr.addBox(mbStartX + (mc + 0.5) * mbW, curbH + 1.12 + mr * 0.18, lobbyBackZ + 0.11, mbW - 0.02, 0.15, 0.06, colBrass, { aoStrength: 0.18 });
        }
      }
    }

    // Timber acoustic slats on right interior lobby wall
    const slatCount = CFG.lobbySlatCount;
    for (let i = 0; i < slatCount; i++) {
      const sz = lobbyBackZ + 0.35 + i * ((lobbyDepth - 0.70) / Math.max(1, slatCount - 1));
      eWd.addBox(entHalfW - 0.075, curbH + 1.98, sz, 0.045, 1.56, 0.06, colWoodLight, { aoStrength: 0.24 });
    }

    // Lobby coffered ceiling + 2 warm emissive recessed downlights
    eSt.addBox(0, entTopY + 0.04, lobbyBackZ + lobbyDepth * 0.5, entW, 0.08, lobbyDepth, colTrim, { aoStrength: 0.32 });
    eWd.addBox(0, entTopY - 0.02, lobbyBackZ + lobbyDepth * 0.35, entW - 0.14, 0.06, 0.14, colWood, { aoStrength: 0.26 });
    eWd.addBox(0, entTopY - 0.02, lobbyBackZ + lobbyDepth * 0.70, entW - 0.14, 0.06, 0.14, colWood, { aoStrength: 0.26 });
    eEm.addCylinder(0, entTopY - 0.03, lobbyBackZ + lobbyDepth * 0.32, 0.12, 0.12, 0.03, 10, colEmissive, { aoStrength: 0.05 });
    eEm.addCylinder(0, entTopY - 0.03, lobbyBackZ + lobbyDepth * 0.68, 0.12, 0.12, 0.03, 10, colEmissive, { aoStrength: 0.05 });

    // Exterior sculpted portal pilasters flanking entrance (fluted when detail allows)
    for (const side of [-1, 1]) {
      const px = side * (entHalfW + 0.18);
      eCn.addBox(px, curbH + 0.22, frontZ + 0.14, 0.42, 0.44, 0.36, colCanteraDark, { aoStrength: 0.28 });
      if (CFG.columnFlutes > 0) {
        eCn.addCylinder(px, curbH + 0.44, frontZ + 0.16, 0.16, 0.145, entH - 0.62, CFG.columnFlutes * 2, colCantera, { flutes: CFG.columnFlutes, aoStrength: 0.24 });
      } else {
        eCn.addBox(px, curbH + 0.44 + (entH - 0.62) * 0.5, frontZ + 0.14, 0.32, entH - 0.62, 0.30, colCantera, { aoStrength: 0.24 });
      }
      eCn.addBox(px, entTopY - 0.09, frontZ + 0.16, 0.44, 0.18, 0.38, colTrim, { aoStrength: 0.2 });

      // Entry wall lantern sconce mounted outside jambs
      const lx = side * (entHalfW + 0.46);
      eHr.addBox(lx, curbH + 2.38, frontZ + 0.12, 0.10, 0.26, 0.20, colHerreria, { aoStrength: 0.2 });
      eEm.addSphere(lx, curbH + 2.40, frontZ + 0.24, 0.075, 0.10, 0.075, 5, 8, colEmissive, { aoStrength: 0.06 });

      // Double entry doors folded OPEN flush against inner jambs (never blocking doorway!)
      eWd.addBox(side * (entHalfW - 0.065), curbH + 1.50, frontZ - 0.54, 0.06, 2.98, 0.96, colWood, { aoStrength: 0.22 });
      eGl.addBox(side * (entHalfW - 0.098), curbH + 1.68, frontZ - 0.54, 0.02, 2.08, 0.62, colGlassWarm, { aoStrength: 0.14 });
    }

    // Stepped lintel header + geometric brass address plaque (no text)
    eCn.addBox(0, entTopY + 0.14, frontZ + 0.18, entW + 0.92, 0.28, 0.42, colCantera, { aoStrength: 0.22 });
    eCn.addBox(0, entTopY + 0.31, frontZ + 0.22, entW + 1.06, 0.10, 0.48, colTrim, { aoStrength: 0.18 });
    eBr.addBox(entHalfW + 0.52, curbH + 1.72, frontZ + 0.05, 0.32, 0.20, 0.03, colBrass, { aoStrength: 0.14 });

    // Decorative open herreria transom frieze tucked cleanly above clear walkthrough height
    const trBot = Math.max(curbH + 3.24, entTopY - 0.22);
    if (entTopY - trBot >= 0.08) {
      eHr.addBox(0, trBot, frontZ - 0.02, entW - 0.08, 0.04, 0.06, colHerreria, { aoStrength: 0.2 });
      for (let t = 0; t < CFG.transomBars; t++) {
        const tx = -entHalfW + 0.22 + (t / Math.max(1, CFG.transomBars - 1)) * (entW - 0.44);
        eHr.addBox(tx, (trBot + entTopY) * 0.5, frontZ - 0.02, 0.03, entTopY - trBot, 0.04, colHerreria, { aoStrength: 0.2 });
      }
    }

    // Cantilevered steel & timber entrance canopy marquee with tension tie-rods
    const canopyProj = Math.min(curbDepth * 0.62, 1.18);
    const canopyW = entW + 1.10;
    const canopyY = entTopY + 0.20;
    eHr.addBox(0, canopyY, frontZ + canopyProj * 0.5, canopyW, 0.09, canopyProj, colHerreria, { aoStrength: 0.22 });
    eGl.addBox(0, canopyY + 0.055, frontZ + canopyProj * 0.5, canopyW - 0.16, 0.03, canopyProj - 0.16, colGlassWarm, { aoStrength: 0.14 });
    for (let s = 0; s < CFG.canopySlats; s++) {
      const sx = -canopyW * 0.44 + (s / Math.max(1, CFG.canopySlats - 1)) * (canopyW * 0.88);
      eWd.addBox(sx, canopyY - 0.055, frontZ + canopyProj * 0.5, 0.055, 0.04, canopyProj - 0.12, colWoodLight, { aoStrength: 0.22 });
    }
    eHr.addTube([[-canopyW * 0.36, canopyY + 0.04, frontZ + canopyProj * 0.82], [-canopyW * 0.36, canopyY + 0.60, frontZ + 0.04]], 0.022, 6, colHerreria, { aoStrength: 0.2 });
    eHr.addTube([[canopyW * 0.36, canopyY + 0.04, frontZ + canopyProj * 0.82], [canopyW * 0.36, canopyY + 0.60, frontZ + 0.04]], 0.022, 6, colHerreria, { aoStrength: 0.2 });
    // Recessed soffit warm light strip
    eEm.addBox(0, canopyY - 0.04, frontZ + canopyProj * 0.45, entW * 0.72, 0.025, 0.08, colEmissive, { aoStrength: 0.05 });
  }

  // ---------------------------------------------------------------------------
  // 5. azotea_roof_parapet (Waterproof azotea + parapet + tinaco + solar heater)
  // ---------------------------------------------------------------------------
  {
    const rMem = gAzotea.addPrimitive(mTerracotta, "roof_membrane");
    const rCn = gAzotea.addPrimitive(mCantera, "roof_parapet");
    const rTin = gAzotea.addPrimitive(mHerreria, "roof_utilities_dark");
    const rSt = gAzotea.addPrimitive(mConcrete, "roof_concrete");
    const rGl = gAzotea.addPrimitive(mGlass, "roof_solar_glass");
    const rWd = gAzotea.addPrimitive(mWood, "roof_pergola_wood");
    const rBr = gAzotea.addPrimitive(mBrass, "roof_brass");
    const rTank = gAzotea.addPrimitive(mStucco, "roof_gas_tank");
    const rFol = gAzotea.addPrimitive(mFoliage, "roof_foliage");

    const roofCZ = (rearWallZ + frontZ) * 0.5;
    const pThick = 0.28;

    // Waterproof brick-red impermeabilizante deck slab
    rMem.addBox(0, roofDeckTop + 0.05, roofCZ, bldgW - 0.16, 0.10, bldgD - 0.16, colRoofMembrane, { aoStrength: 0.24 });

    // Thick 4-sided parapet wall + molded coping caps + corner piers
    const pTop = roofDeckTop + parapetH;
    rCn.addBox(0, roofDeckTop + parapetH * 0.5, frontZ - pThick * 0.5, bldgW, parapetH, pThick, colStucco, { aoStrength: 0.22 });
    rCn.addBox(0, roofDeckTop + parapetH * 0.5, rearWallZ + pThick * 0.5, bldgW, parapetH, pThick, colStucco, { aoStrength: 0.24 });
    rCn.addBox(-bldgHalfW + pThick * 0.5, roofDeckTop + parapetH * 0.5, roofCZ, pThick, parapetH, bldgD - pThick * 2, colStucco, { aoStrength: 0.24 });
    rCn.addBox(bldgHalfW - pThick * 0.5, roofDeckTop + parapetH * 0.5, roofCZ, pThick, parapetH, bldgD - pThick * 2, colStucco, { aoStrength: 0.24 });

    // Overhanging parapet coping cap
    rCn.addBox(0, pTop + 0.045, frontZ - pThick * 0.5, bldgW + 0.18, 0.09, pThick + 0.16, colTrim, { aoStrength: 0.18 });
    rCn.addBox(0, pTop + 0.045, rearWallZ + pThick * 0.5, bldgW + 0.18, 0.09, pThick + 0.16, colTrim, { aoStrength: 0.2 });
    rCn.addBox(-bldgHalfW + pThick * 0.5, pTop + 0.045, roofCZ, pThick + 0.16, 0.09, bldgD + 0.14, colTrim, { aoStrength: 0.2 });
    rCn.addBox(bldgHalfW - pThick * 0.5, pTop + 0.045, roofCZ, pThick + 0.16, 0.09, bldgD + 0.14, colTrim, { aoStrength: 0.2 });

    // Corner parapet finials / piers
    for (const cx of [-bldgHalfW + pThick * 0.5, bldgHalfW - pThick * 0.5]) {
      for (const cz of [rearWallZ + pThick * 0.5, frontZ - pThick * 0.5]) {
        rCn.addBox(cx, pTop + 0.12, cz, 0.44, 0.14, 0.44, colCantera, { aoStrength: 0.2 });
      }
    }

    // Tinaco water tank (ribbed lathe profile, warm dark charcoal-brown, zero blue!)
    const tinX = -bldgHalfW + clamp(bldgW * 0.22, 1.5, 2.8);
    const tinZ = rearWallZ + clamp(bldgD * 0.22, 1.5, 2.8);
    const standH = 0.26;
    const tinBaseY = roofDeckTop + 0.10 + standH;
    // Masonry support piers
    rSt.addBox(tinX - 0.36, roofDeckTop + 0.10 + standH * 0.5, tinZ, 0.18, standH, 0.96, colConcrete, { aoStrength: 0.3 });
    rSt.addBox(tinX + 0.36, roofDeckTop + 0.10 + standH * 0.5, tinZ, 0.18, standH, 0.96, colConcrete, { aoStrength: 0.3 });
    rSt.addBox(tinX, roofDeckTop + 0.10 + standH - 0.04, tinZ, 1.06, 0.08, 1.06, colConcreteWarm, { aoStrength: 0.26 });
    const tinProfile = [
      [0.44, 0.00], [0.49, 0.06], [0.49, 0.22], [0.46, 0.28], [0.49, 0.34],
      [0.49, 0.52], [0.46, 0.58], [0.49, 0.64], [0.49, 0.80], [0.42, 0.92],
      [0.24, 0.98], [0.24, 1.06], [0.06, 1.08],
    ];
    rTin.addLathe(tinX, tinBaseY, tinZ, tinProfile, CFG.latheSegs, colTinaco, { aoStrength: 0.24 });
    // Feed & discharge PVC pipes (warm tan/charcoal)
    rSt.addTube([[tinX + 0.48, tinBaseY + 0.16, tinZ], [tinX + 0.82, tinBaseY + 0.16, tinZ], [tinX + 0.82, roofDeckTop + 0.10, tinZ]], 0.032, 6, colConcreteWarm, { aoStrength: 0.2 });

    // Solar water heater (calentador solar) angled south toward +Z
    const solX = clamp(bldgW * 0.18, 1.0, 2.5);
    const solZ = rearWallZ + clamp(bldgD * 0.30, 2.0, 3.6);
    const solTankY = roofDeckTop + 0.10 + 0.82;
    const solW = Math.min(2.2, Math.max(1.4, CFG.solarTubes * 0.20));
    addHorizontalCylinder(rSt, solX - solW * 0.5, solX + solW * 0.5, solTankY, solZ - 0.52, 0.20, Math.min(12, CFG.latheSegs), colTankGas, { aoStrength: 0.2 });
    // Support rack legs
    rTin.addBox(solX - solW * 0.42, roofDeckTop + 0.10 + 0.36, solZ - 0.52, 0.05, 0.72, 0.05, colSteel, { aoStrength: 0.24 });
    rTin.addBox(solX + solW * 0.42, roofDeckTop + 0.10 + 0.36, solZ - 0.52, 0.05, 0.72, 0.05, colSteel, { aoStrength: 0.24 });
    rTin.addBox(solX - solW * 0.42, roofDeckTop + 0.10 + 0.14, solZ + 0.52, 0.05, 0.28, 0.05, colSteel, { aoStrength: 0.24 });
    rTin.addBox(solX + solW * 0.42, roofDeckTop + 0.10 + 0.14, solZ + 0.52, 0.05, 0.28, 0.05, colSteel, { aoStrength: 0.24 });
    rTin.addBox(solX, roofDeckTop + 0.10 + 0.24, solZ + 0.52, solW, 0.05, 0.06, colSteel, { aoStrength: 0.22 });
    // Array of warm bronze-obsidian evacuated glass tubes
    for (let t = 0; t < CFG.solarTubes; t++) {
      const tx = solX - solW * 0.44 + (t / Math.max(1, CFG.solarTubes - 1)) * (solW * 0.88);
      rGl.addTube([[tx, solTankY - 0.08, solZ - 0.42], [tx, roofDeckTop + 0.36, solZ + 0.52]], 0.036, 6, colGlass, { aoStrength: 0.16 });
    }

    // Tanque estacionario (LP gas tank with brass dome cap — quintessential GDL azotea)
    const gasX = bldgHalfW - clamp(bldgW * 0.22, 1.3, 2.5);
    const gasZ = rearWallZ + clamp(bldgD * 0.24, 1.6, 2.8);
    addHorizontalCylinder(rTank, gasX - 0.65, gasX + 0.65, roofDeckTop + 0.44, gasZ, 0.24, Math.min(10, CFG.latheSegs), colTankGas, { aoStrength: 0.22 });
    rTin.addBox(gasX - 0.44, roofDeckTop + 0.18, gasZ, 0.06, 0.18, 0.38, colHerreria, { aoStrength: 0.26 });
    rTin.addBox(gasX + 0.44, roofDeckTop + 0.18, gasZ, 0.06, 0.18, 0.38, colHerreria, { aoStrength: 0.26 });
    rBr.addCylinder(gasX, roofDeckTop + 0.68, gasZ, 0.08, 0.06, 0.10, 8, colBrass, { aoStrength: 0.18 });

    // Low roof stair bulkhead / hatch cupola (kept strictly low so total height stays accurate)
    const bhX = -bldgHalfW + clamp(bldgW * 0.26, 1.8, 3.0);
    const bhZ = frontZ - clamp(bldgD * 0.32, 2.4, 3.6);
    const bhH = stories <= 2 ? 0.88 : 1.12;
    rCn.addBox(bhX, roofDeckTop + 0.10 + bhH * 0.5, bhZ, 1.90, bhH, 2.20, colStucco, { aoStrength: 0.24 });
    rCn.addBox(bhX, roofDeckTop + 0.10 + bhH + 0.05, bhZ, 2.12, 0.10, 2.42, colTrim, { aoStrength: 0.2 });
    rTin.addBox(bhX + 0.96, roofDeckTop + 0.10 + bhH * 0.44, bhZ, 0.04, bhH * 0.82, 0.78, colHerreria, { aoStrength: 0.22 });

    // AC condenser units with circular grille rings
    for (let i = 0; i < CFG.roofAcCount; i++) {
      const ax = bldgHalfW - 1.35 - i * 1.15;
      const az = frontZ - 1.75;
      if (ax > -bldgHalfW + 2.6) {
        rSt.addBox(ax, roofDeckTop + 0.14, az, 0.86, 0.08, 0.46, colConcrete, { aoStrength: 0.26 });
        rTank.addBox(ax, roofDeckTop + 0.46, az, 0.78, 0.56, 0.34, colConcreteWarm, { aoStrength: 0.22 });
        rTin.addBox(ax - 0.14, roofDeckTop + 0.46, az + 0.175, 0.34, 0.34, 0.025, colHerreria, { aoStrength: 0.2 });
        for (let gv = -2; gv <= 2; gv++) {
          rSt.addBox(ax - 0.14, roofDeckTop + 0.46 + gv * 0.06, az + 0.19, 0.30, 0.018, 0.015, colSteel, { aoStrength: 0.18 });
        }
        rTin.addBox(ax + 0.22, roofDeckTop + 0.46, az + 0.175, 0.16, 0.42, 0.02, colCanteraDark, { aoStrength: 0.22 });
      }
    }

    // Timber terrace pergola beams near front-right azotea
    const pergW = Math.min(3.4, bldgW * 0.34);
    const pergD = Math.min(2.6, bldgD * 0.24);
    const pergX = bldgHalfW - pergW * 0.5 - 0.85;
    const pergZ = frontZ - pergD * 0.5 - 0.85;
    const pergH = stories <= 2 ? 1.05 : 1.38;
    if (pergW >= 1.8 && CFG.roofPergolaBeams > 0 && bldgD >= 11.5) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          rWd.addBox(pergX + sx * (pergW * 0.45), roofDeckTop + 0.10 + pergH * 0.5, pergZ + sz * (pergD * 0.45), 0.12, pergH, 0.12, colWood, { aoStrength: 0.24 });
        }
      }
      rWd.addBox(pergX, roofDeckTop + 0.10 + pergH, pergZ - pergD * 0.45, pergW, 0.10, 0.14, colWood, { aoStrength: 0.2 });
      rWd.addBox(pergX, roofDeckTop + 0.10 + pergH, pergZ + pergD * 0.45, pergW, 0.10, 0.14, colWood, { aoStrength: 0.2 });
      for (let pb = 0; pb < CFG.roofPergolaBeams; pb++) {
        const bx = pergX - pergW * 0.44 + (pb / Math.max(1, CFG.roofPergolaBeams - 1)) * (pergW * 0.88);
        rWd.addBox(bx, roofDeckTop + 0.10 + pergH + 0.08, pergZ, 0.08, 0.08, pergD, colWoodLight, { aoStrength: 0.18 });
      }
    }

    // Terracotta barrel-tile vent stack accents & chimney cowls
    rMem.addCylinder(tinX + 1.35, roofDeckTop + 0.10, tinZ, 0.14, 0.12, 0.72, CFG.extraRoofStackSegs, colTerracotta, { aoStrength: 0.24 });
    rMem.addCylinder(tinX + 1.35, roofDeckTop + 0.82, tinZ, 0.20, 0.08, 0.16, CFG.extraRoofStackSegs, colTerracotta, { aoStrength: 0.18 });
    for (let ta = 0; ta < CFG.roofTileAccents; ta++) {
      const tx = -bldgHalfW + 0.8 + (ta + 0.5) * ((bldgW - 1.6) / Math.max(1, CFG.roofTileAccents));
      rMem.addBox(tx, pTop + 0.11, frontZ - pThick * 0.5, 0.30, 0.12, 0.42, shadeColor(colTerracotta, 0.94 + 0.12 * (ta % 2)), { aoStrength: 0.18 });
    }

    // Raised roof planter boxes with agave accents on low-rise blocks
    if (CFG.hasRoofPlanters) {
      for (const sx of [-1, 1]) {
        const rpx = sx * (bldgHalfW - 0.95);
        const rpz = frontZ - 0.95;
        rMem.addBox(rpx, roofDeckTop + 0.26, rpz, 1.05, 0.32, 0.65, colTerracotta, { aoStrength: 0.25 });
        addAgaveRosette(rFol, rpx, roofDeckTop + 0.42, rpz, 0.30, colFoliage, 6);
      }
    }
    if (CFG.extraSidePlanters > 0) {
      for (let sp = 0; sp < CFG.extraSidePlanters; sp++) {
        const rz = roofCZ - 1.2 + sp * 2.4;
        rMem.addBox(bldgHalfW - 0.85, roofDeckTop + 0.26, rz, 0.62, 0.32, 0.92, colTerracotta, { aoStrength: 0.25 });
        addAgaveRosette(rFol, bldgHalfW - 0.85, roofDeckTop + 0.42, rz, 0.28, colFoliage, 6);
      }
    }
  }

  scene.addNode({ name: "banqueta_018m_curb", mesh: gBanqueta.index, isRoot: true });
  scene.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });
  scene.addNode({ name: "street_facade_windows", mesh: gWindows.index, isRoot: true });
  scene.addNode({ name: "entrance_main", mesh: gEntrance.index, isRoot: true });
  scene.addNode({ name: "azotea_roof_parapet", mesh: gAzotea.index, isRoot: true });

  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(glbPath);

  const manifest = {
    id: SHARD.id,
    wave: SHARD.wave,
    title: SHARD.title,
    category: SHARD.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    authorAlias: "agyr",
    glbFile: SHARD.glbFile,
    builderScript: `build_${SHARD.id}.mjs`,
    lat: SHARD.lat,
    lon: SHARD.lon,
    catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg,
    streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM,
    uiAccentHex: SHARD.uiAccentHex,
    parts: SHARD.requiredParts,
    entrances: [
      {
        name: "entrance_main",
        facing: "+Z",
        widthM: entClearW,
        heightM: entClearH,
        position: [0, 0.18, Number(frontZ.toFixed(4))],
      },
    ],
    stats: {
      bytes: stats.bytes,
      vertices: stats.vertices,
      triangles: stats.triangles,
      nodes: stats.nodes,
    },
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };

  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { id: SHARD.id, stats, glbPath, manifestPath };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log(`[BUILT] ${res.id}: ${res.stats.triangles} tris, ${res.stats.vertices} verts, ${res.stats.kb} KB, minY=${res.stats.bboxMin[1]}`);
}
