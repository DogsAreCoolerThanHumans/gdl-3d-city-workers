#!/usr/bin/env node
/**
 * Procedural glTF 2.0 (.glb) Builder — B0075
 * Bloque Real Vallarta Calle Johann Sebastián Bach #75
 * Style: Comercial Avenida Zapopan | Floors: 2
 * License: MIT | Author: agyr
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  hexToLinear,
  shadeColor,
  clamp,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "../..");
const SHARD_ID = "B0075";

function loadEntry() {
  const queue = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "WORK_QUEUE.json"), "utf8"));
  const found = (queue.shards || []).find((s) => s.id === SHARD_ID);
  if (!found) throw new Error("Shard not found in WORK_QUEUE.json: " + SHARD_ID);
  return found;
}

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1337;
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeWarmHex(hex, fallback = "#C88A5A") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) return fallback;
  return "#" + clean.toUpperCase();
}

function createPrimPool(grp, matIdx, baseName, maxVerts = 46000) {
  let count = 0;
  let cur = grp.addPrimitive(matIdx, baseName + "_0");
  return {
    get(neededVerts = 1200) {
      if (cur.vertexCount + neededVerts > maxVerts && cur.vertexCount > 0) {
        count++;
        cur = grp.addPrimitive(matIdx, baseName + "_" + count);
      }
      return cur;
    },
  };
}

function main() {
  const entry = loadEntry();
  const rng = makeRng(hashSeed(entry.id));

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const floors = Math.max(1, Number(entry.floors || 2));
  const isCommercial = String(entry.architecturalStyle || "").toLowerCase().includes("comercial");

  // Building mass fits inside declared footprint while leaving a +Z sidewalk apron
  const sidewalkD = clamp(Math.min(1.65, D * 0.16), 0.95, 1.85);
  const sideApron = 0.28;
  const bW = W;
  const bD = Math.max(4.0, D - sidewalkD * 0.45);
  const frontZ = bD * 0.5;
  const backZ = -bD * 0.5;
  const curbY = 0.16;
  const groundFloorY = curbY;
  const wallH = Math.max(floors * 3.1, H - curbY - 0.58);
  const floorH = wallH / floors;
  const roofSlabY = groundFloorY + wallH;
  const parapetH = 0.72 + rng() * 0.36;

  // Walkable portal dimensions (+Z centered)
  const portalW = W < 6.0
    ? Math.min(2.8, W * 0.5)
    : clamp(Math.min(isCommercial ? 3.4 : 2.9, W * 0.28), 2.6, 3.6);
  const portalH = clamp(floorH * 0.90, 3.2, 3.55);
  const vestD = Math.min(4.8, bD * 0.45);
  const wallT = 0.34;

  // Palette (Zero-Blue OLED sanitized)
  const pal = (entry.paletteHexes || ["#B8796C", "#E8DDD0", "#C88A5A", "#D9C3A8", "#5B4A3F"]).map((h, i) =>
    sanitizeWarmHex(h, ["#B8796C", "#E8DDD0", "#C88A5A", "#D9C3A8", "#5B4A3F"][i % 5])
  );
  const accentHex = sanitizeWarmHex(entry.uiAccentHex || "#D8914E", "#D8914E");

  const cStucco = hexToLinear(pal[0]);
  const cTrim = hexToLinear(pal[1]);
  const cTerracotta = hexToLinear(pal[2]);
  const cCantera = hexToLinear(pal[3]);
  const cDark = hexToLinear(pal[4]);
  const cAccent = hexToLinear(accentHex);
  const cConcrete = hexToLinear("#9A938A");
  const cConcreteLt = hexToLinear("#B6AFA5");
  const cSoil = hexToLinear("#4D3928");
  const cFoliage = hexToLinear(rng() > 0.45 ? "#2D5A36" : "#3E6B38");
  const cBark = hexToLinear("#5A3E2A");
  const cIron = hexToLinear("#26211E");
  const cGlass = hexToLinear("#2E241C");
  const cInterior = hexToLinear("#D8C7B2");
  const cFloorTile = hexToLinear("#A88D73");
  const cAmber = hexToLinear("#FFB74D");
  const cRoofCoat = hexToLinear(rng() > 0.5 ? "#B85C3A" : "#E5DBD0");
  const cTinaco = hexToLinear("#24201C");
  const cSolar = hexToLinear("#3B2B1E");
  const cSteel = hexToLinear("#5E564E");

  const scene = new GltfSceneBuilder(SHARD_ID + "_Scene");
  const mStucco = scene.addMaterial("GDL_Stucco", { roughnessFactor: 0.90, metallicFactor: 0.0 });
  const mTrim = scene.addMaterial("GDL_Cantera_Trim", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mConcrete = scene.addMaterial("GDL_Banqueta_Concrete", { roughnessFactor: 0.92, metallicFactor: 0.0 });
  const mIron = scene.addMaterial("GDL_Herreria_Iron", { roughnessFactor: 0.46, metallicFactor: 0.82 });
  const mGlass = scene.addMaterial("GDL_Recessed_Glass", { roughnessFactor: 0.14, metallicFactor: 0.45 });
  const mAccent = scene.addMaterial("GDL_Warm_Accent", { roughnessFactor: 0.48, metallicFactor: 0.25 });
  const mEmissive = scene.addMaterial("GDL_Amber_Sconce", {
    roughnessFactor: 0.25,
    metallicFactor: 0.0,
    emissiveFactor: [0.95, 0.58, 0.18],
  });
  const mFoliage = scene.addMaterial("GDL_Foliage", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const mRoof = scene.addMaterial("GDL_Azotea_Roof", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mMetal = scene.addMaterial("GDL_Rooftop_Metal", { roughnessFactor: 0.42, metallicFactor: 0.72 });

  // ---------------------------------------------------------------------------
  // 1) banqueta_016m_curb
  // ---------------------------------------------------------------------------
  const grpBanqueta = scene.createMeshGroup("banqueta_016m_curb");
  const pBanqConc = createPrimPool(grpBanqueta, mConcrete, "banq_conc");
  const pBanqTrim = createPrimPool(grpBanqueta, mTrim, "banq_trim");
  const pBanqIron = createPrimPool(grpBanqueta, mIron, "banq_iron");
  const pBanqFol = createPrimPool(grpBanqueta, mFoliage, "banq_fol");
  const pBanqEmit = createPrimPool(grpBanqueta, mEmissive, "banq_emit");

  const swOuterZ = frontZ + sidewalkD;
  const swW = bW + sideApron * 2;
  const swD = bD + sidewalkD + sideApron;
  const swCenterZ = (swOuterZ + (backZ - sideApron)) * 0.5;

  // Main continuous 0.16m raised slab resting cleanly at Y = 0.000
  pBanqConc.get().addBox(0, curbY * 0.5, swCenterZ, swW, curbY, swD, cConcrete, { uvScale: 0.35 });

  // Beveled front curb lip segments along +Z (recessed ramp apron at entrance_main)
  const curbLipW = Math.max(0.4, (swW - (portalW + 0.8)) * 0.5);
  const curbLipLeftX = -(portalW + 0.8) * 0.5 - curbLipW * 0.5;
  const curbLipRightX = (portalW + 0.8) * 0.5 + curbLipW * 0.5;
  pBanqTrim.get().addBox(curbLipLeftX, curbY * 0.5 + 0.012, swOuterZ + 0.05, curbLipW, curbY + 0.024, 0.16, cConcreteLt, { uvScale: 0.5 });
  pBanqTrim.get().addBox(curbLipRightX, curbY * 0.5 + 0.012, swOuterZ + 0.05, curbLipW, curbY + 0.024, 0.16, cConcreteLt, { uvScale: 0.5 });
  // Ramp apron flush at Y = 0.000..0.16 across entry
  pBanqConc.get().addFlatQuad(
    [-(portalW * 0.5 + 0.4), curbY, swOuterZ - 0.10],
    [(portalW * 0.5 + 0.4), curbY, swOuterZ - 0.10],
    [(portalW * 0.5 + 0.4), 0.0, swOuterZ + 0.24],
    [-(portalW * 0.5 + 0.4), 0.0, swOuterZ + 0.24],
    shadeColor(cConcreteLt, 0.96),
    { uvScale: 0.5 }
  );
  // Tactile entry paving strip from curb to portal
  pBanqTrim.get().addBox(0, curbY + 0.01, frontZ + sidewalkD * 0.48, portalW + 0.4, 0.02, sidewalkD * 0.92, cCantera, { uvScale: 0.6 });

  // Off-asphalt expansion joint strips on sidewalk
  const tileJoints = Math.max(2, Math.floor(swW / 3.2));
  for (let i = 0; i <= tileJoints; i++) {
    const jx = -swW * 0.5 + (i / tileJoints) * swW;
    if (Math.abs(jx) < portalW * 0.55) continue;
    pBanqTrim.get().addBox(jx, curbY + 0.006, frontZ + sidewalkD * 0.5, 0.04, 0.012, sidewalkD - 0.08, shadeColor(cConcrete, 0.78));
  }

  // Sidewalk bollards flanking the entry
  for (const side of [-1, 1]) {
    const bx = side * (portalW * 0.5 + 0.62);
    const bz = swOuterZ - 0.26;
    const bolMb = pBanqIron.get(360);
    bolMb.addCylinder(bx, curbY, bz, 0.095, 0.08, 0.78, 14, cIron, { groundY: curbY });
    bolMb.addRing(bx, curbY + 0.60, bz, 0.08, 0.105, 0.05, 14, shadeColor(cIron, 1.25), { groundY: curbY });
    bolMb.addSphere(bx, curbY + 0.80, bz, 0.085, 0.07, 0.085, 8, 10, shadeColor(cIron, 1.15), { groundY: curbY });
  }

  // Planter pits + sculpted Guadalajara tree(s) clear of entrance_main
  const planterOffsetMin = portalW * 0.5 + 1.35;
  const maxPlanterX = bW * 0.5 - 0.85;
  const planterPositions = [];
  if (maxPlanterX >= planterOffsetMin) {
    planterPositions.push(-Math.min(maxPlanterX, planterOffsetMin + (maxPlanterX - planterOffsetMin) * 0.55));
    planterPositions.push(Math.min(maxPlanterX, planterOffsetMin + (maxPlanterX - planterOffsetMin) * 0.55));
  } else if (W >= 6.0) {
    planterPositions.push(bW * 0.5 - 0.55);
  }
  const treeMb = pBanqFol.get(9000);
  const planterTrim = pBanqTrim.get(600);
  const planterSoil = pBanqConc.get(160);
  for (let i = 0; i < planterPositions.length; i++) {
    const px = planterPositions[i];
    const pz = frontZ + sidewalkD * 0.56;
    const pSize = clamp(sidewalkD * 0.58, 0.72, 1.02);
    planterTrim.addBox(px, curbY + 0.14, pz, pSize + 0.16, 0.28, pSize + 0.16, cCantera, { groundY: curbY });
    planterTrim.addBox(px, curbY + 0.29, pz, pSize + 0.24, 0.06, pSize + 0.24, shadeColor(cCantera, 1.06), { groundY: curbY });
    planterSoil.addBox(px, curbY + 0.24, pz, pSize - 0.02, 0.10, pSize - 0.02, cSoil, { groundY: curbY });
    treeMb.addTreeCluster(
      px,
      curbY + 0.26,
      pz,
      1,
      0.2,
      clamp(3.6 + rng() * 1.4, 3.4, 5.2),
      cBark,
      cFoliage,
      { seed: hashSeed(entry.id) + i * 97, trunkSegs: 10, canopyLatSegs: 9, canopyLonSegs: 12, groundY: curbY }
    );
  }
  // Low potted ornamental shrub flanking rear corner if only 1 street tree fits
  if (planterPositions.length < 2) {
    const sx = -bW * 0.5 + 0.55;
    const sz = frontZ + sidewalkD * 0.52;
    planterTrim.addRing(sx, curbY, sz, 0.24, 0.34, 0.42, 14, cTerracotta, { groundY: curbY });
    treeMb.addTreeCluster(
      sx,
      curbY + 0.38,
      sz,
      1,
      0.1,
      2.2,
      cBark,
      shadeColor(cFoliage, 1.08),
      { seed: hashSeed(entry.id) + 313, trunkSegs: 8, canopyLatSegs: 8, canopyLonSegs: 10, groundY: curbY }
    );
  }

  // Street pedestrian lamp post(s) on sidewalk corner(s)
  const lampSides = bW >= 16.0 ? [-1, 1] : [1];
  for (const ls of lampSides) {
    const lampX = ls * (bW * 0.5 - 0.35);
    const lampZ = swOuterZ - 0.28;
    const lampPole = pBanqIron.get(540);
    lampPole.addCylinder(lampX, curbY, lampZ, 0.12, 0.095, 0.52, 14, cIron, { groundY: curbY });
    lampPole.addRing(lampX, curbY + 0.52, lampZ, 0.06, 0.12, 0.08, 14, shadeColor(cIron, 1.2), { groundY: curbY });
    lampPole.addCylinder(lampX, curbY + 0.58, lampZ, 0.058, 0.042, 3.05, 12, cIron, { groundY: curbY });
    lampPole.addBox(lampX, curbY + 3.70, lampZ, 0.36, 0.08, 0.36, cIron, { groundY: curbY });
    pBanqEmit.get(280).addSphere(lampX, curbY + 3.56, lampZ, 0.14, 0.17, 0.14, 10, 12, cAmber, { groundY: curbY });
  }

  // ---------------------------------------------------------------------------
  // 2) primary_building_mass (hollow ground-floor +Z split around entrance_main)
  // ---------------------------------------------------------------------------
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const pMassWall = createPrimPool(grpMass, mStucco, "mass_wall");
  const pMassTrim = createPrimPool(grpMass, mTrim, "mass_trim");
  const pMassAcc = createPrimPool(grpMass, mAccent, "mass_acc");

  const hw = bW * 0.5;
  const hd = bD * 0.5;
  const pHalfW = portalW * 0.5;
  const bayW = Math.max(0.35, (bW - portalW) * 0.5);

  // Ground floor +Z front wall split into LEFT bay, RIGHT bay, and UPPER spandrel/lintel
  const leftBayX = -(pHalfW + bayW * 0.5);
  const rightBayX = pHalfW + bayW * 0.5;
  pMassWall.get().addBox(leftBayX, groundFloorY + floorH * 0.5, frontZ - wallT * 0.5, bayW, floorH, wallT, cStucco, { uvScale: 0.28, groundY: curbY });
  pMassWall.get().addBox(rightBayX, groundFloorY + floorH * 0.5, frontZ - wallT * 0.5, bayW, floorH, wallT, cStucco, { uvScale: 0.28, groundY: curbY });
  const spandrelH = Math.max(0.28, floorH - portalH);
  pMassWall.get().addBox(0, groundFloorY + portalH + spandrelH * 0.5, frontZ - wallT * 0.5, portalW + 0.04, spandrelH, wallT, cStucco, { uvScale: 0.28, groundY: curbY });

  // Ground floor plinth / dado band (split around doorway!)
  const dadoH = 0.92;
  pMassTrim.get().addBox(leftBayX, groundFloorY + dadoH * 0.5, frontZ + 0.04, bayW + 0.04, dadoH, 0.12, cCantera, { uvScale: 0.45, groundY: curbY });
  pMassTrim.get().addBox(rightBayX, groundFloorY + dadoH * 0.5, frontZ + 0.04, bayW + 0.04, dadoH, 0.12, cCantera, { uvScale: 0.45, groundY: curbY });

  // Ground floor rear & side structural enclosure behind the hollow vestibule
  const rearBlockD = Math.max(1.2, bD - vestD);
  const rearBlockZ = backZ + rearBlockD * 0.5;
  pMassWall.get().addBox(0, groundFloorY + floorH * 0.5, rearBlockZ, bW, floorH, rearBlockD, cStucco, { uvScale: 0.25, groundY: curbY });

  // Side walls flanking the hollow vestibule zone
  const sideWingW = Math.max(wallT, (bW - portalW) * 0.5);
  const vestZoneCenterZ = frontZ - vestD * 0.5;
  if (sideWingW > wallT + 0.05) {
    pMassWall.get().addBox(-(pHalfW + sideWingW * 0.5), groundFloorY + floorH * 0.5, vestZoneCenterZ, sideWingW, floorH, vestD, cStucco, { uvScale: 0.25, groundY: curbY });
    pMassWall.get().addBox((pHalfW + sideWingW * 0.5), groundFloorY + floorH * 0.5, vestZoneCenterZ, sideWingW, floorH, vestD, cStucco, { uvScale: 0.25, groundY: curbY });
  } else {
    pMassWall.get().addBox(-hw + wallT * 0.5, groundFloorY + floorH * 0.5, vestZoneCenterZ, wallT, floorH, vestD, cStucco, { uvScale: 0.25, groundY: curbY });
    pMassWall.get().addBox(hw - wallT * 0.5, groundFloorY + floorH * 0.5, vestZoneCenterZ, wallT, floorH, vestD, cStucco, { uvScale: 0.25, groundY: curbY });
  }

  // Side and rear dado trim bands
  pMassTrim.get().addBox(0, groundFloorY + dadoH * 0.5, backZ - 0.03, bW + 0.08, dadoH, 0.10, cCantera, { uvScale: 0.4, groundY: curbY });
  pMassTrim.get().addBox(-hw - 0.03, groundFloorY + dadoH * 0.5, 0, 0.10, dadoH, bD + 0.08, cCantera, { uvScale: 0.4, groundY: curbY });
  pMassTrim.get().addBox(hw + 0.03, groundFloorY + dadoH * 0.5, 0, 0.10, dadoH, bD + 0.08, cCantera, { uvScale: 0.4, groundY: curbY });

  // Upper stories with subtle Guadalajara modernista stepped setback / articulation
  for (let f = 1; f < floors; f++) {
    const fy = groundFloorY + f * floorH;
    const isTop = f === floors - 1;
    const setX = isTop && rng() > 0.45 ? 0.18 : 0.0;
    const setZ = isTop && rng() > 0.55 ? 0.16 : 0.0;
    const fColor = f % 2 === 1 ? shadeColor(cStucco, 1.03) : shadeColor(cStucco, 0.96);
    pMassWall.get().addBox(0, fy + floorH * 0.5, -setZ * 0.5, bW - setX * 2, floorH, bD - setZ, fColor, { uvScale: 0.26, groundY: curbY });

    // Inter-floor cornice / stringcourse belt
    pMassTrim.get().addCorniceProfile(
      0,
      fy - 0.08,
      0,
      bW,
      0.24,
      null,
      cTrim,
      { wrapRect: [bW - setX * 2, bD - setZ], height: 0.26, groundY: curbY }
    );

    // Optional proud modernist vertical fin / accent frame
    if (bW >= 12.0 && !isCommercial) {
      for (const side of [-1, 1]) {
        const finX = side * (hw - 0.22);
        pMassAcc.get().addBox(finX, fy + floorH * 0.5, frontZ + 0.16, 0.28, floorH + 0.06, 0.34, cTerracotta, { groundY: curbY });
      }
    }
  }

  // Side/corner pilasters framing the building mass
  const pilW = clamp(bW * 0.032, 0.28, 0.55);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * (hw - pilW * 0.35);
      const pz = sz * (hd - pilW * 0.35);
      pMassTrim.get().addBox(px, groundFloorY + wallH * 0.5, pz, pilW, wallH, pilW, cTrim, { uvScale: 0.4, groundY: curbY });
    }
  }

  // ---------------------------------------------------------------------------
  // 3) street_facade_windows (recessed windows, sills, mullions, herreria balconies)
  // ---------------------------------------------------------------------------
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const pWinTrim = createPrimPool(grpWin, mTrim, "win_trim");
  const pWinGlass = createPrimPool(grpWin, mGlass, "win_glass");
  const pWinIron = createPrimPool(grpWin, mIron, "win_iron");
  const pWinAcc = createPrimPool(grpWin, mAccent, "win_acc");

  function addWindowAssembly(cx, cy, cz, ww, wh, dirSignZ, withBalcony, isSideX = false, sideSignX = 0) {
    const trim = pWinTrim.get(600);
    const glass = pWinGlass.get(160);
    const iron = pWinIron.get(900);
    const acc = pWinAcc.get(240);

    const frameT = 0.12;
    const frameD = 0.16;

    if (!isSideX) {
      const fz = cz + dirSignZ * 0.06;
      const gz = cz + dirSignZ * 0.015;
      // Glass recess
      glass.addBox(cx, cy, gz, ww - frameT * 1.4, wh - frameT * 1.4, 0.04, cGlass, { groundY: curbY });
      // Surrounding cantera casing
      trim.addBox(cx, cy + wh * 0.5 - frameT * 0.5, fz, ww + 0.18, frameT + 0.04, frameD, cTrim, { groundY: curbY }); // lintel
      trim.addBox(cx, cy - wh * 0.5 + frameT * 0.5, fz + dirSignZ * 0.04, ww + 0.24, frameT + 0.06, frameD + 0.10, cCantera, { groundY: curbY }); // sill
      trim.addBox(cx - ww * 0.5 + frameT * 0.5, cy, fz, frameT, wh, frameD, cTrim, { groundY: curbY });
      trim.addBox(cx + ww * 0.5 - frameT * 0.5, cy, fz, frameT, wh, frameD, cTrim, { groundY: curbY });
      // Vertical & horizontal mullions
      iron.addBox(cx, cy, gz + dirSignZ * 0.03, 0.045, wh - frameT * 1.2, 0.05, cIron, { groundY: curbY });
      iron.addBox(cx, cy + wh * 0.16, gz + dirSignZ * 0.03, ww - frameT * 1.2, 0.045, 0.05, cIron, { groundY: curbY });
      iron.addBox(cx, cy - wh * 0.20, gz + dirSignZ * 0.03, ww - frameT * 1.2, 0.04, 0.05, cIron, { groundY: curbY });

      // Optional warm terracotta header hood / louver accent
      if (withBalcony) {
        const bD = 0.72;
        const bY = cy - wh * 0.5 - 0.06;
        const bZ = cz + dirSignZ * (bD * 0.5 + 0.04);
        trim.addBox(cx, bY, bZ, ww + 0.34, 0.14, bD, cCantera, { groundY: curbY });
        // Support corbels
        for (const s of [-1, 1]) {
          trim.addBox(cx + s * (ww * 0.38), bY - 0.16, cz + dirSignZ * (bD * 0.36), 0.14, 0.20, bD * 0.65, shadeColor(cCantera, 0.90), { groundY: curbY });
        }
        // Wrought-iron (herreria) balcony railing with vertical pickets
        const rH = 0.96;
        const railFrontZ = cz + dirSignZ * (bD - 0.04);
        iron.addBox(cx, bY + rH, railFrontZ, ww + 0.26, 0.05, 0.05, cIron, { groundY: curbY });
        iron.addBox(cx, bY + 0.16, railFrontZ, ww + 0.26, 0.04, 0.04, cIron, { groundY: curbY });
        const pickets = Math.max(5, Math.round((ww + 0.2) / 0.18));
        for (let p = 0; p <= pickets; p++) {
          const px = cx - (ww * 0.5 + 0.1) + (p / pickets) * (ww + 0.2);
          iron.addBox(px, bY + 0.08 + rH * 0.46, railFrontZ, 0.028, rH - 0.08, 0.028, cIron, { groundY: curbY });
        }
        // Side return rails
        for (const s of [-1, 1]) {
          const rx = cx + s * (ww * 0.5 + 0.11);
          iron.addBox(rx, bY + rH, cz + dirSignZ * (bD * 0.5), 0.045, 0.05, bD - 0.04, cIron, { groundY: curbY });
          iron.addBox(rx, bY + 0.16, cz + dirSignZ * (bD * 0.5), 0.04, 0.04, bD - 0.04, cIron, { groundY: curbY });
          iron.addBox(rx, bY + rH * 0.52, cz + dirSignZ * (bD * 0.5), 0.03, rH - 0.12, 0.03, cIron, { groundY: curbY });
        }
      } else {
        acc.addBox(cx, cy + wh * 0.5 + 0.12, fz + dirSignZ * 0.08, ww + 0.28, 0.08, 0.24, cTerracotta, { groundY: curbY });
      }
    } else {
      // Side walls (+X / -X)
      const fx = cx + sideSignX * 0.05;
      const gx = cx + sideSignX * 0.015;
      glass.addBox(gx, cy, cz, 0.04, wh - frameT * 1.4, ww - frameT * 1.4, cGlass, { groundY: curbY });
      trim.addBox(fx, cy + wh * 0.5 - frameT * 0.5, cz, frameD, frameT + 0.04, ww + 0.16, cTrim, { groundY: curbY });
      trim.addBox(fx + sideSignX * 0.04, cy - wh * 0.5 + frameT * 0.5, cz, frameD + 0.08, frameT + 0.06, ww + 0.22, cCantera, { groundY: curbY });
      trim.addBox(fx, cy, cz - ww * 0.5 + frameT * 0.5, frameD, wh, frameT, cTrim, { groundY: curbY });
      trim.addBox(fx, cy, cz + ww * 0.5 - frameT * 0.5, frameD, wh, frameT, cTrim, { groundY: curbY });
      iron.addBox(gx + sideSignX * 0.03, cy, cz, 0.045, wh - frameT * 1.2, 0.045, cIron, { groundY: curbY });
      iron.addBox(gx + sideSignX * 0.03, cy + wh * 0.12, cz, 0.045, 0.045, ww - frameT * 1.2, cIron, { groundY: curbY });
    }
  }

  // Front (+Z) facade windows per floor (split cleanly around entrance_main on floor 0!)
  for (let f = 0; f < floors; f++) {
    const fy = groundFloorY + f * floorH;
    const isUpper = f >= 1;
    const winH = isUpper ? clamp(floorH * 0.56, 1.45, 2.05) : clamp(floorH * 0.50, 1.35, 1.85);
    const winY = fy + (isUpper ? floorH * 0.52 : floorH * 0.54);
    const zPos = frontZ;

    if (f === 0) {
      // Ground floor flanking bays left & right of portal
      const usableSide = bayW - 0.55;
      if (usableSide >= 1.15) {
        const nPerSide = clamp(Math.floor(usableSide / 2.9), 1, 5);
        const step = usableSide / nPerSide;
        const winW = clamp(step * (isCommercial ? 0.72 : 0.60), 0.95, isCommercial ? 2.4 : 1.75);
        for (const side of [-1, 1]) {
          for (let i = 0; i < nPerSide; i++) {
            const wx = side * (pHalfW + 0.32 + (i + 0.5) * step);
            addWindowAssembly(wx, winY, zPos, winW, winH, 1, false);
          }
        }
      }
    } else {
      const span = bW - 1.4;
      const nCols = clamp(Math.round(span / 3.1), 2, 10);
      const step = span / nCols;
      const winW = clamp(step * 0.56, 1.15, 1.95);
      for (let i = 0; i < nCols; i++) {
        const wx = -span * 0.5 + (i + 0.5) * step;
        const balc = !isCommercial || i % 2 === 1;
        addWindowAssembly(wx, winY, zPos, winW, winH, 1, balc);
      }
    }
  }

  // Rear (-Z) facade windows (fewer/simpler for authentic finish)
  const rearCols = clamp(Math.round((bW - 2.0) / 4.2), 2, 8);
  const rearStep = (bW - 2.0) / rearCols;
  for (let f = 1; f < floors; f++) {
    const winY = groundFloorY + f * floorH + floorH * 0.52;
    for (let i = 0; i < rearCols; i++) {
      const wx = -(bW - 2.0) * 0.5 + (i + 0.5) * rearStep;
      addWindowAssembly(wx, winY, backZ, clamp(rearStep * 0.44, 0.95, 1.5), 1.4, -1, false);
    }
  }

  // Side (+X / -X) upper floor windows
  const sideCols = clamp(Math.round((bD - 2.6) / 4.6), 1, 5);
  const sideStep = (bD - 2.6) / sideCols;
  for (let f = 1; f < floors; f++) {
    const winY = groundFloorY + f * floorH + floorH * 0.52;
    for (let i = 0; i < sideCols; i++) {
      const wz = -(bD - 2.6) * 0.5 + (i + 0.5) * sideStep;
      addWindowAssembly(-hw, winY, wz, clamp(sideStep * 0.42, 0.9, 1.45), 1.35, 1, false, true, -1);
      addWindowAssembly(hw, winY, wz, clamp(sideStep * 0.42, 0.9, 1.45), 1.35, 1, false, true, 1);
    }
  }

  // Commercial fascia signboard strip above ground floor (warm accents, zero blue)
  if (isCommercial) {
    pWinAcc.get().addBox(0, groundFloorY + floorH - 0.30, frontZ + 0.14, bW - 0.6, 0.50, 0.14, cAccent, { groundY: curbY });
  }

  // ---------------------------------------------------------------------------
  // 4) entrance_main (open walkable hollow doorway portal on +Z)
  // ---------------------------------------------------------------------------
  const grpEnt = scene.createMeshGroup("entrance_main");
  const pEntTrim = createPrimPool(grpEnt, mTrim, "ent_trim");
  const pEntInt = createPrimPool(grpEnt, mStucco, "ent_int");
  const pEntAcc = createPrimPool(grpEnt, mAccent, "ent_acc");
  const pEntIron = createPrimPool(grpEnt, mIron, "ent_iron");
  const pEntEmit = createPrimPool(grpEnt, mEmissive, "ent_emit");

  // Sculpted stone jambs + fluted decorative half-columns flanking open portal
  const jambW = 0.28;
  const jambD = 0.54;
  for (const s of [-1, 1]) {
    const jx = s * (pHalfW + jambW * 0.5);
    pEntTrim.get().addBox(jx, groundFloorY + portalH * 0.5, frontZ + 0.06, jambW, portalH, jambD, cCantera, { groundY: curbY });
    // Plinth pedestal base
    pEntTrim.get().addBox(jx, groundFloorY + 0.24, frontZ + 0.12, jambW + 0.10, 0.48, jambD + 0.12, shadeColor(cCantera, 0.88), { groundY: curbY });
    // Fluted classical pilaster column proud of jamb
    const colX = s * (pHalfW + jambW + 0.14);
    const colZ = frontZ + jambD * 0.46;
    pEntTrim.get(1200).addCylinder(colX, groundFloorY + 0.46, colZ, 0.16, 0.14, portalH - 0.62, 16, cTrim, { flutes: 10, groundY: curbY });
    pEntTrim.get().addBox(colX, groundFloorY + 0.23, colZ, 0.40, 0.46, 0.40, shadeColor(cCantera, 0.92), { groundY: curbY });
    pEntTrim.get().addBox(colX, groundFloorY + portalH - 0.08, colZ, 0.40, 0.18, 0.40, shadeColor(cCantera, 1.04), { groundY: curbY });
  }
  // Lintel + decorative keystone
  pEntTrim.get().addBox(0, groundFloorY + portalH + 0.18, frontZ + 0.08, portalW + jambW * 2 + 0.16, 0.36, jambD + 0.08, cCantera, { groundY: curbY });
  pEntAcc.get().addBox(0, groundFloorY + portalH + 0.24, frontZ + 0.28, 0.46, 0.50, 0.20, cTerracotta, { groundY: curbY });

  // Projecting canopy / marquee above doorway
  const canopyD = clamp(sidewalkD * 0.65, 0.85, 1.35);
  const canopyY = groundFloorY + portalH + 0.26;
  pEntAcc.get().addBox(0, canopyY, frontZ + canopyD * 0.5, portalW + 1.15, 0.14, canopyD, cDark, { groundY: curbY });
  pEntIron.get().addBox(0, canopyY + 0.08, frontZ + canopyD - 0.04, portalW + 1.2, 0.06, 0.08, cIron, { groundY: curbY });
  // Canopy tension rods
  for (const s of [-1, 1]) {
    pEntIron.get().addTube(
      [
        [s * (pHalfW + 0.36), canopyY + 0.06, frontZ + canopyD * 0.85],
        [s * (pHalfW + 0.36), canopyY + 0.58, frontZ + 0.05],
      ],
      0.025,
      8,
      cIron,
      { groundY: curbY }
    );
  }

  // Hollow walkable vestibule interior: floor, left/right inner walls, back wall, ceiling
  const vestCenterZ = frontZ - vestD * 0.5;
  pEntInt.get().addBox(0, groundFloorY + 0.02, vestCenterZ, portalW, 0.04, vestD, cFloorTile, { uvScale: 0.7, groundY: curbY });
  pEntInt.get().addBox(0, groundFloorY + portalH + 0.04, vestCenterZ, portalW + 0.08, 0.08, vestD, shadeColor(cInterior, 0.88), { groundY: curbY });
  pEntInt.get().addBox(-pHalfW - 0.03, groundFloorY + portalH * 0.5, vestCenterZ, 0.06, portalH, vestD, cInterior, { uvScale: 0.5, groundY: curbY });
  pEntInt.get().addBox(pHalfW + 0.03, groundFloorY + portalH * 0.5, vestCenterZ, 0.06, portalH, vestD, cInterior, { uvScale: 0.5, groundY: curbY });
  pEntInt.get().addBox(0, groundFloorY + portalH * 0.5, frontZ - vestD + 0.04, portalW + 0.04, portalH, 0.08, shadeColor(cDark, 1.15), { groundY: curbY });

  // Warm-amber sconces flanking entry + ceiling glow inside vestibule
  for (const s of [-1, 1]) {
    const sx = s * (pHalfW + jambW * 0.55);
    pEntIron.get().addBox(sx, groundFloorY + 2.35, frontZ + jambD * 0.5 + 0.06, 0.14, 0.24, 0.12, cIron, { groundY: curbY });
    pEntEmit.get().addSphere(sx, groundFloorY + 2.36, frontZ + jambD * 0.5 + 0.13, 0.085, 0.11, 0.085, 8, 10, cAmber, { groundY: curbY });
  }
  pEntEmit.get().addBox(0, groundFloorY + portalH - 0.06, frontZ - vestD * 0.45, 0.58, 0.08, 0.58, cAmber, { groundY: curbY });

  // ---------------------------------------------------------------------------
  // 5) azotea_roof_parapet (slab, stepped parapet, bulkhead, tinaco, solar, HVAC)
  // ---------------------------------------------------------------------------
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const pRoofSlab = createPrimPool(grpRoof, mRoof, "roof_slab");
  const pRoofTrim = createPrimPool(grpRoof, mTrim, "roof_trim");
  const pRoofWall = createPrimPool(grpRoof, mStucco, "roof_wall");
  const pRoofMetal = createPrimPool(grpRoof, mMetal, "roof_metal");
  const pRoofIron = createPrimPool(grpRoof, mIron, "roof_iron");

  const parT = 0.28;
  // Waterproof rooftop slab
  pRoofSlab.get().addBox(0, roofSlabY + 0.06, 0, bW - 0.08, 0.12, bD - 0.08, cRoofCoat, { uvScale: 0.25, groundY: roofSlabY });

  // Perimeter parapet walls with stepped front crest & cantera coping
  pRoofWall.get().addBox(0, roofSlabY + parapetH * 0.5, frontZ - parT * 0.5, bW, parapetH, parT, shadeColor(cStucco, 0.96), { groundY: roofSlabY });
  pRoofWall.get().addBox(0, roofSlabY + parapetH * 0.5, backZ + parT * 0.5, bW, parapetH, parT, shadeColor(cStucco, 0.93), { groundY: roofSlabY });
  pRoofWall.get().addBox(-hw + parT * 0.5, roofSlabY + parapetH * 0.5, 0, parT, parapetH, bD - parT * 2, shadeColor(cStucco, 0.94), { groundY: roofSlabY });
  pRoofWall.get().addBox(hw - parT * 0.5, roofSlabY + parapetH * 0.5, 0, parT, parapetH, bD - parT * 2, shadeColor(cStucco, 0.94), { groundY: roofSlabY });

  // Coping caps
  pRoofTrim.get().addBox(0, roofSlabY + parapetH + 0.05, frontZ - parT * 0.5, bW + 0.16, 0.10, parT + 0.14, cCantera, { groundY: roofSlabY });
  pRoofTrim.get().addBox(0, roofSlabY + parapetH + 0.05, backZ + parT * 0.5, bW + 0.16, 0.10, parT + 0.14, cCantera, { groundY: roofSlabY });
  pRoofTrim.get().addBox(-hw + parT * 0.5, roofSlabY + parapetH + 0.05, 0, parT + 0.14, 0.10, bD, cCantera, { groundY: roofSlabY });
  pRoofTrim.get().addBox(hw - parT * 0.5, roofSlabY + parapetH + 0.05, 0, parT + 0.14, 0.10, bD, cCantera, { groundY: roofSlabY });

  // Stepped central front parapet accent
  const stepW = Math.min(bW * 0.44, 5.4);
  pRoofWall.get().addBox(0, roofSlabY + parapetH + 0.24, frontZ - parT * 0.5, stepW, 0.40, parT + 0.04, cTerracotta, { groundY: roofSlabY });
  pRoofTrim.get().addBox(0, roofSlabY + parapetH + 0.46, frontZ - parT * 0.5, stepW + 0.20, 0.08, parT + 0.18, cCantera, { groundY: roofSlabY });

  // Stair bulkhead (cubo de escalera) toward rear corner
  const bhW = clamp(bW * 0.28, 2.2, 3.8);
  const bhD = clamp(bD * 0.24, 2.0, 3.2);
  const bhH = 1.75;
  const bhX = clamp(-hw + parT + bhW * 0.5 + 0.65, -hw + 1.5, hw - 1.5);
  const bhZ = clamp(backZ + parT + bhD * 0.5 + 0.55, backZ + 1.2, frontZ - 1.5);
  pRoofWall.get().addBox(bhX, roofSlabY + 0.12 + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(cStucco, 0.94), { groundY: roofSlabY });
  pRoofTrim.get().addBox(bhX, roofSlabY + 0.12 + bhH + 0.06, bhZ, bhW + 0.24, 0.12, bhD + 0.24, cCantera, { groundY: roofSlabY });
  pRoofIron.get().addBox(bhX + bhW * 0.5 + 0.03, roofSlabY + 0.12 + 0.88, bhZ, 0.06, 1.65, 0.92, cIron, { groundY: roofSlabY });

  // Lathed tinaco water tank on raised steel frame
  const tinX = clamp(hw - 1.65, -hw + 1.2, hw - 1.2);
  const tinZ = clamp(backZ + 1.85, backZ + 1.1, frontZ - 1.4);
  const standH = 0.72;
  const tinMetal = pRoofMetal.get(1600);
  const tinIron = pRoofIron.get(800);
  for (const lx of [-0.46, 0.46]) {
    for (const lz of [-0.46, 0.46]) {
      tinIron.addBox(tinX + lx, roofSlabY + 0.12 + standH * 0.5, tinZ + lz, 0.07, standH, 0.07, cSteel, { groundY: roofSlabY });
    }
  }
  tinIron.addBox(tinX, roofSlabY + 0.12 + standH, tinZ, 1.18, 0.07, 1.18, cSteel, { groundY: roofSlabY });
  const tinacoProf = [
    [0.0, 0.0],
    [0.54, 0.0],
    [0.58, 0.16],
    [0.55, 0.28],
    [0.58, 0.44],
    [0.55, 0.62],
    [0.58, 0.78],
    [0.58, 0.96],
    [0.46, 1.16],
    [0.24, 1.22],
    [0.24, 1.30],
    [0.0, 1.32],
  ];
  tinMetal.addLathe(tinX, roofSlabY + 0.12 + standH + 0.04, tinZ, tinacoProf, 24, cTinaco, { groundY: roofSlabY });

  // Solar water heater panels (warm-bronze/obsidian frame, zero cool-blue!)
  const solCount = clamp(Math.floor(bW / 6.5), 1, 3);
  const solBaseX = clamp(0, -hw + 2.0, hw - 2.0);
  const solBaseZ = clamp(0.2, backZ + 1.8, frontZ - 1.8);
  const solM = pRoofMetal.get(1200);
  for (let i = 0; i < solCount; i++) {
    const sx = solBaseX + (i - (solCount - 1) * 0.5) * 1.45;
    if (Math.abs(sx) > hw - 1.0) continue;
    solM.addBox(sx, roofSlabY + 0.52, solBaseZ, 1.15, 0.08, 1.65, cSolar, { groundY: roofSlabY });
    solM.addBox(sx, roofSlabY + 0.34, solBaseZ - 0.62, 0.06, 0.42, 0.06, cSteel, { groundY: roofSlabY });
    solM.addBox(sx, roofSlabY + 0.24, solBaseZ + 0.62, 0.06, 0.22, 0.06, cSteel, { groundY: roofSlabY });
    solM.addCylinder(sx - 0.52, roofSlabY + 0.72, solBaseZ - 0.78, 0.19, 0.19, 1.04, 16, cCantera, { groundY: roofSlabY });
    // Individual solar collector vacuum tubes (warm obsidian-bronze)
    for (let t = 0; t < 4; t++) {
      const tx = sx - 0.39 + t * 0.26;
      solM.addCylinder(tx, roofSlabY + 0.56, solBaseZ - 0.65, 0.045, 0.045, 1.32, 8, shadeColor(cSolar, 1.3), { groundY: roofSlabY });
    }
  }

  // Screened HVAC unit on concrete pad
  const hvacX = clamp(hw - 1.8, -hw + 1.4, hw - 1.4);
  const hvacZ = clamp(frontZ - 2.1, backZ + 1.6, frontZ - 1.4);
  if (Math.hypot(hvacX - tinX, hvacZ - tinZ) > 1.6) {
    pRoofTrim.get().addBox(hvacX, roofSlabY + 0.18, hvacZ, 1.48, 0.14, 1.18, cConcreteLt, { groundY: roofSlabY });
    const hvacM = pRoofMetal.get(600);
    hvacM.addBox(hvacX, roofSlabY + 0.62, hvacZ, 1.24, 0.76, 0.92, cSteel, { groundY: roofSlabY });
    for (let lv = 0; lv < 5; lv++) {
      hvacM.addBox(hvacX, roofSlabY + 0.34 + lv * 0.13, hvacZ + 0.47, 0.98, 0.04, 0.05, cIron, { groundY: roofSlabY });
    }
    hvacM.addRing(hvacX, roofSlabY + 1.0, hvacZ, 0.18, 0.30, 0.10, 20, cIron, { groundY: roofSlabY });
  }

  // Rooftop pergola lattice beams on steel posts (if footprint allows)
  const pgW = clamp(bW * 0.34, 2.2, 4.2);
  const pgD = clamp(bD * 0.28, 2.0, 3.6);
  const pgX = clamp(-hw + pgW * 0.5 + 1.2, -hw + 1.6, hw - 1.6);
  const pgZ = clamp(frontZ - pgD * 0.5 - 1.2, backZ + 1.8, frontZ - 1.6);
  const pgIron = pRoofIron.get(1000);
  const pgH = 1.65;
  for (const px of [-pgW * 0.45, pgW * 0.45]) {
    for (const pz of [-pgD * 0.45, pgD * 0.45]) {
      pgIron.addBox(pgX + px, roofSlabY + 0.12 + pgH * 0.5, pgZ + pz, 0.09, pgH, 0.09, cIron, { groundY: roofSlabY });
    }
  }
  for (let b = 0; b < 7; b++) {
    const bz = pgZ - pgD * 0.44 + (b / 6) * pgD * 0.88;
    pgIron.addBox(pgX, roofSlabY + 0.12 + pgH + 0.05, bz, pgW, 0.08, 0.10, cDark, { groundY: roofSlabY });
  }

  // Rooftop terrace planter trees on 3+ story shards (classic Guadalajara roof garden)
  if (floors >= 3) {
    const rFol = createPrimPool(grpRoof, mFoliage, "roof_fol");
    const rTreeMb = rFol.get(9500);
    for (const side of [-1, 1]) {
      const tx = pgX + side * (pgW * 0.34);
      const tz = pgZ + pgD * 0.18;
      pRoofTrim.get().addRing(tx, roofSlabY + 0.12, tz, 0.30, 0.42, 0.48, 16, cTerracotta, { groundY: roofSlabY });
      rTreeMb.addTreeCluster(
        tx,
        roofSlabY + 0.56,
        tz,
        1,
        0.15,
        2.6,
        cBark,
        shadeColor(cFoliage, 1.04),
        { seed: hashSeed(entry.id) + (side > 0 ? 701 : 509), trunkSegs: 10, canopyLatSegs: 10, canopyLonSegs: 12, groundY: roofSlabY }
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Assemble hierarchy under <ID>_Root
  // ---------------------------------------------------------------------------
  const rootName = SHARD_ID + "_Root";
  const childNodes = [
    scene.addNode({ name: "banqueta_016m_curb", mesh: grpBanqueta.index }),
    scene.addNode({ name: "primary_building_mass", mesh: grpMass.index }),
    scene.addNode({ name: "street_facade_windows", mesh: grpWin.index }),
    scene.addNode({ name: "entrance_main", mesh: grpEnt.index }),
    scene.addNode({ name: "azotea_roof_parapet", mesh: grpRoof.index }),
  ];
  scene.addNode({
    name: rootName,
    children: childNodes,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
    isRoot: true,
  });

  const outGlb = path.join(__dirname, entry.glbFile);
  const stats = scene.writeGlb(outGlb);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_" + entry.id + ".mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: accentHex,
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: Number(frontZ.toFixed(3)),
        widthM: Number(portalW.toFixed(3)),
        heightM: Number(portalH.toFixed(3)),
        hollowDepthM: Number(vestD.toFixed(3)),
      },
    ],
    stats,
  };

  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`[BUILT] ${entry.id}: ${stats.triangles} tris | ${stats.kb} KB | minY=${stats.bboxMin[1]}m | maxY=${stats.bboxMax[1]}m`);
}

main();
