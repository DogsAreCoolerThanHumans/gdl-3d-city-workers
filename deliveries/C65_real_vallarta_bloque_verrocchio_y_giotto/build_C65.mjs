#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C65
 * Real Vallarta Bloque Verrocchio y Giotto (Zapopan, Guadalajara)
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
const SHARD_ID = "C65";
const BUILDER_NAME = "build_C65.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Verrocchio";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? raw.queue ?? []);
  const entry = list.find((s) => s && s.id === id);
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

function buildWindowBay(mbWall, mbTrim, mbGlass, mbIron, opts) {
  const {
    cx, y0, cz, w, h, side, wallColor, trimColor, glassColor, ironColor,
    balcony = false, awning = false,
  } = opts;
  const nx = side === "+X" ? 1 : side === "-X" ? -1 : 0;
  const nz = side === "+Z" ? 1 : side === "-Z" ? -1 : 0;
  const yaw = side === "+Z" ? 0 : side === "-Z" ? Math.PI : side === "+X" ? Math.PI * 0.5 : -Math.PI * 0.5;
  const recess = 0.22;
  const frameT = 0.14;
  const frameD = 0.18;

  const gx = cx - nx * recess * 0.65;
  const gz = cz - nz * recess * 0.65;
  // Glazing plane recessed inside frame
  if (side === "+Z" || side === "-Z") {
    mbGlass.addBox(gx, y0 + h * 0.5, gz, w - frameT * 1.4, h - frameT * 1.4, 0.06, glassColor, { yaw });
    // Sill & Lintel moldings
    mbTrim.addBox(cx + nx * 0.08, y0 - 0.06, cz + nz * 0.10, w + 0.28, 0.14, 0.28, trimColor, { yaw });
    mbTrim.addBox(cx + nx * 0.08, y0 + h + 0.08, cz + nz * 0.09, w + 0.30, 0.18, 0.26, trimColor, { yaw });
    // Side jambs
    mbTrim.addBox(cx - (w * 0.5 - frameT * 0.5), y0 + h * 0.5, cz - nz * 0.06, frameT, h, frameD, trimColor, { yaw });
    mbTrim.addBox(cx + (w * 0.5 - frameT * 0.5), y0 + h * 0.5, cz - nz * 0.06, frameT, h, frameD, trimColor, { yaw });
    // Center mullion & horizontal transom bar
    mbIron.addBox(cx, y0 + h * 0.5, cz - nz * 0.10, 0.06, h - frameT * 1.2, 0.07, ironColor, { yaw });
    mbIron.addBox(cx, y0 + h * 0.68, cz - nz * 0.10, w - frameT * 1.2, 0.05, 0.07, ironColor, { yaw });
    // Subtle dark surround backing
    mbWall.addBox(cx - nx * 0.16, y0 + h * 0.5, cz - nz * 0.16, w + 0.04, h + 0.04, 0.06, shadeColor(wallColor, 0.72), { yaw });

    if (balcony) {
      const bd = 0.88;
      const bw = w + 0.56;
      const bz = cz + nz * (bd * 0.5 + 0.02);
      // Balcony slab & supporting corbels
      mbTrim.addBox(cx, y0 - 0.10, bz, bw, 0.16, bd, shadeColor(trimColor, 0.96), { yaw });
      for (const sx of [-bw * 0.36, bw * 0.36]) {
        mbTrim.addBox(cx + sx, y0 - 0.28, cz + nz * (bd * 0.34), 0.18, 0.24, bd * 0.65, shadeColor(trimColor, 0.88), { yaw });
      }
      // Wrought-iron balustrade
      const railH = 0.96;
      const railZ = cz + nz * (bd - 0.05);
      mbIron.addBox(cx, y0 + railH, railZ, bw, 0.05, 0.05, ironColor, { yaw });
      mbIron.addBox(cx, y0 + 0.10, railZ, bw, 0.04, 0.04, ironColor, { yaw });
      // Side returns
      for (const sideS of [-1, 1]) {
        const rx = cx + sideS * (bw * 0.5 - 0.025);
        mbIron.addBox(rx, y0 + railH, bz, 0.05, 0.05, bd, ironColor, { yaw });
        mbIron.addBox(rx, y0 + 0.10, bz, 0.04, 0.04, bd, ironColor, { yaw });
        mbIron.addBox(rx, y0 + railH * 0.5, railZ, 0.05, railH, 0.05, ironColor, { yaw });
      }
      const nBars = Math.max(3, Math.round(bw / 0.42));
      for (let i = 1; i < nBars; i++) {
        const bx = cx - bw * 0.5 + (i * bw) / nBars;
        mbIron.addBox(bx, y0 + railH * 0.5, railZ, 0.028, railH - 0.06, 0.028, ironColor, { yaw });
      }
    }

    if (awning) {
      const ad = 0.95;
      mbTrim.addBox(cx, y0 + h + 0.26, cz + nz * (ad * 0.45), w + 0.36, 0.10, ad, shadeColor(wallColor, 0.78), { yaw });
    }
  } else {
    // +X or -X facing facade window
    mbGlass.addBox(gx, y0 + h * 0.5, gz, 0.06, h - frameT * 1.4, w - frameT * 1.4, glassColor);
    mbTrim.addBox(cx + nx * 0.10, y0 - 0.06, cz, 0.28, 0.14, w + 0.28, trimColor);
    mbTrim.addBox(cx + nx * 0.09, y0 + h + 0.08, cz, 0.26, 0.18, w + 0.30, trimColor);
    mbTrim.addBox(cx - nx * 0.06, y0 + h * 0.5, cz - (w * 0.5 - frameT * 0.5), frameD, h, frameT, trimColor);
    mbTrim.addBox(cx - nx * 0.06, y0 + h * 0.5, cz + (w * 0.5 - frameT * 0.5), frameD, h, frameT, trimColor);
    mbIron.addBox(cx - nx * 0.10, y0 + h * 0.5, cz, 0.07, h - frameT * 1.2, 0.06, ironColor);
    mbIron.addBox(cx - nx * 0.10, y0 + h * 0.68, cz, 0.07, 0.05, w - frameT * 1.2, ironColor);
    mbWall.addBox(cx - nx * 0.16, y0 + h * 0.5, cz, 0.06, h + 0.04, w + 0.04, shadeColor(wallColor, 0.72));

    if (balcony) {
      const bd = 0.85;
      const bw = w + 0.52;
      const bx = cx + nx * (bd * 0.5 + 0.02);
      mbTrim.addBox(bx, y0 - 0.10, cz, bd, 0.16, bw, shadeColor(trimColor, 0.96));
      for (const sz of [-bw * 0.36, bw * 0.36]) {
        mbTrim.addBox(cx + nx * (bd * 0.34), y0 - 0.28, cz + sz, bd * 0.65, 0.24, 0.18, shadeColor(trimColor, 0.88));
      }
      const railH = 0.96;
      const railX = cx + nx * (bd - 0.05);
      mbIron.addBox(railX, y0 + railH, cz, 0.05, 0.05, bw, ironColor);
      mbIron.addBox(railX, y0 + 0.10, cz, 0.04, 0.04, bw, ironColor);
      for (const sideS of [-1, 1]) {
        const rz = cz + sideS * (bw * 0.5 - 0.025);
        mbIron.addBox(bx, y0 + railH, rz, bd, 0.05, 0.05, ironColor);
        mbIron.addBox(bx, y0 + 0.10, rz, bd, 0.04, 0.04, ironColor);
        mbIron.addBox(railX, y0 + railH * 0.5, rz, 0.05, railH, 0.05, ironColor);
      }
      const nBars = Math.max(3, Math.round(bw / 0.42));
      for (let i = 1; i < nBars; i++) {
        const bz = cz - bw * 0.5 + (i * bw) / nBars;
        mbIron.addBox(railX, y0 + railH * 0.5, bz, 0.028, railH - 0.06, 0.028, ironColor);
      }
    }
  }
}

function buildSteppedVolume(poolWall, poolTrim, poolGlass, poolIron, spec) {
  const {
    cx, cz, w, d, yBase, stories, storyH, wallColor, trimColor, glassColor, ironColor,
    skipFrontGroundCenter = false, portalHalfW = 2.0, portalTopY = 4.36, portalDepth = 6.0,
    frontSide = "+Z", backSide = "-Z", addWestWin = true, addEastWin = true,
    balconyFloors = [1, 2, 3],
  } = spec;

  const totalH = stories * storyH;
  const mbW = poolWall.get(800);
  const mbT = poolTrim.get(800);

  if (skipFrontGroundCenter && frontSide === "+Z") {
    // Hollow walkable entrance portal on +Z facade:
    // Clear opening: X in [-portalHalfW, +portalHalfW], Y in [yBase, portalTopY], Z in [cz+d*0.5-portalDepth, cz+d*0.5]
    const zFront = cz + d * 0.5;
    const zBackOpen = zFront - portalDepth;
    const backD = d - portalDepth;
    // Solid rear mass behind the hollow vestibule (for ground floor up to portalTopY)
    const groundH = portalTopY - yBase;
    if (backD > 0.5) {
      mbW.addBox(cx, yBase + groundH * 0.5, cz - d * 0.5 + backD * 0.5, w, groundH, backD, wallColor, { groundY: yBase });
    }
    // Left and right flanking ground-floor wings beside the hollow vestibule
    const sideW = w * 0.5 - portalHalfW;
    if (sideW > 0.5) {
      mbW.addBox(cx - portalHalfW - sideW * 0.5, yBase + groundH * 0.5, zBackOpen + portalDepth * 0.5, sideW, groundH, portalDepth, wallColor, { groundY: yBase });
      mbW.addBox(cx + portalHalfW + sideW * 0.5, yBase + groundH * 0.5, zBackOpen + portalDepth * 0.5, sideW, groundH, portalDepth, wallColor, { groundY: yBase });
    }
    // Upper solid stories above portalTopY (starting cleanly ABOVE the hollow opening!)
    const upperH = (yBase + totalH) - portalTopY;
    if (upperH > 0.2) {
      mbW.addBox(cx, portalTopY + upperH * 0.5, cz, w, upperH, d, wallColor, { groundY: yBase });
    }
  } else {
    mbW.addBox(cx, yBase + totalH * 0.5, cz, w, totalH, d, wallColor, { groundY: yBase });
  }

  // Horizontal stringcourses / floor bands (skipping ground doorway on +Z when open!)
  for (let s = 1; s <= stories; s++) {
    const bandY = yBase + s * storyH;
    const bandH = s === stories ? 0.30 : 0.16;
    if (skipFrontGroundCenter && s === 1 && bandY < portalTopY + 0.08) {
      continue;
    }
    mbT.addBox(cx, bandY, cz, w + 0.24, bandH, d + 0.24, shadeColor(trimColor, s === stories ? 1.04 : 0.96), { groundY: yBase });
  }

  // Roofline cornice profile wrap
  mbT.addCorniceProfile(cx, yBase + totalH, cz, w, 0.36, null, trimColor, {
    height: 0.42,
    wrapRect: [w, d],
    groundY: yBase,
  });

  // Ground-floor base plinth (split cleanly around entrance_main if present)
  if (skipFrontGroundCenter && frontSide === "+Z") {
    const zFront = cz + d * 0.5;
    const sideW = w * 0.5 - portalHalfW;
    if (sideW > 0.5) {
      mbT.addBox(cx - portalHalfW - sideW * 0.5, yBase + 0.42, zFront + 0.05, sideW, 0.84, 0.16, shadeColor(trimColor, 0.82), { groundY: yBase });
      mbT.addBox(cx + portalHalfW + sideW * 0.5, yBase + 0.42, zFront + 0.05, sideW, 0.84, 0.16, shadeColor(trimColor, 0.82), { groundY: yBase });
    }
    // Side & rear base plinths
    mbT.addBox(cx, yBase + 0.42, cz - d * 0.5 - 0.05, w + 0.2, 0.84, 0.16, shadeColor(trimColor, 0.82), { groundY: yBase });
    mbT.addBox(cx - w * 0.5 - 0.05, yBase + 0.42, cz, 0.16, 0.84, d + 0.2, shadeColor(trimColor, 0.82), { groundY: yBase });
    mbT.addBox(cx + w * 0.5 + 0.05, yBase + 0.42, cz, 0.16, 0.84, d + 0.2, shadeColor(trimColor, 0.82), { groundY: yBase });
  } else {
    mbT.addBox(cx, yBase + 0.42, cz, w + 0.18, 0.84, d + 0.18, shadeColor(trimColor, 0.82), { groundY: yBase });
  }

  // Facade windows & balconies
  const baySpacing = 4.2;
  const nColsX = Math.max(2, Math.floor((w - 1.6) / baySpacing));
  const stepX = (w - 2.2) / nColsX;
  const startX = cx - (w - 2.2) * 0.5 + stepX * 0.5;

  const nColsZ = Math.max(2, Math.floor((d - 1.6) / baySpacing));
  const stepZ = (d - 2.2) / nColsZ;
  const startZ = cz - (d - 2.2) * 0.5 + stepZ * 0.5;

  for (let s = 0; s < stories; s++) {
    const wy = yBase + s * storyH + (s === 0 ? 1.0 : 0.72);
    const wh = s === 0 ? Math.min(2.05, storyH - 1.4) : Math.min(1.88, storyH - 1.18);
    const ww = 1.62;
    const hasBalc = balconyFloors.includes(s);

    // Front & back (+Z / -Z)
    for (let i = 0; i < nColsX; i++) {
      const wx = startX + i * stepX;
      // Front side (+Z or -Z)
      const fz = frontSide === "+Z" ? cz + d * 0.5 : cz - d * 0.5;
      const inPortalZone = skipFrontGroundCenter && s === 0 && Math.abs(wx - cx) < portalHalfW + 1.15;
      if (!inPortalZone) {
        buildWindowBay(poolWall.get(250), poolTrim.get(350), poolGlass.get(120), poolIron.get(550), {
          cx: wx, y0: wy, cz: fz, w: ww, h: wh, side: frontSide,
          wallColor, trimColor, glassColor, ironColor,
          balcony: hasBalc && s >= 1 && (i % 2 === 0 || stories <= 3),
          awning: s === 0 && !skipFrontGroundCenter,
        });
      }
      // Opposite side
      const bz = backSide === "+Z" ? cz + d * 0.5 : cz - d * 0.5;
      buildWindowBay(poolWall.get(250), poolTrim.get(350), poolGlass.get(120), poolIron.get(550), {
        cx: wx, y0: wy, cz: bz, w: ww, h: wh, side: backSide,
        wallColor, trimColor, glassColor, ironColor,
        balcony: hasBalc && s >= 1 && i % 2 === 1,
      });
    }

    // West & East sides (-X / +X)
    if (addWestWin) {
      for (let j = 0; j < nColsZ; j++) {
        const wz = startZ + j * stepZ;
        buildWindowBay(poolWall.get(250), poolTrim.get(350), poolGlass.get(120), poolIron.get(550), {
          cx: cx - w * 0.5, y0: wy, cz: wz, w: 1.54, h: wh, side: "-X",
          wallColor, trimColor, glassColor, ironColor,
          balcony: hasBalc && s >= 1 && j % 2 === 0,
        });
      }
    }
    if (addEastWin) {
      for (let j = 0; j < nColsZ; j++) {
        const wz = startZ + j * stepZ;
        buildWindowBay(poolWall.get(250), poolTrim.get(350), poolGlass.get(120), poolIron.get(550), {
          cx: cx + w * 0.5, y0: wy, cz: wz, w: 1.54, h: wh, side: "+X",
          wallColor, trimColor, glassColor, ironColor,
          balcony: hasBalc && s >= 1 && j % 2 === 1,
        });
      }
    }
  }
}

function buildRooftopAssembly(poolTerra, poolWhite, poolMetal, poolGlass, poolAccent, cx, yRoof, cz, w, d, seed = 1) {
  const mbT = poolTerra.get(900);
  const mbW = poolWhite.get(600);
  const mbM = poolMetal.get(600);
  const mbG = poolGlass.get(200);
  const mbA = poolAccent.get(200);

  // White elastomeric roof deck pad inset slightly
  mbW.addBox(cx, yRoof + 0.04, cz, w - 0.8, 0.08, d - 0.8, hexToLinear("#F2EFE9"), { groundY: 0.0 });

  // Perimeter parapet walls (0.78m high) with sandstone coping
  const pH = 0.78;
  const pT = 0.28;
  const colPara = hexToLinear("#E8DEC8");
  const colCap = hexToLinear("#B86B43");
  mbW.addBox(cx, yRoof + pH * 0.5, cz + d * 0.5 - pT * 0.5, w, pH, pT, colPara, { groundY: 0.0 });
  mbW.addBox(cx, yRoof + pH * 0.5, cz - d * 0.5 + pT * 0.5, w, pH, pT, colPara, { groundY: 0.0 });
  mbW.addBox(cx - w * 0.5 + pT * 0.5, yRoof + pH * 0.5, cz, pT, pH, d - pT * 2, colPara, { groundY: 0.0 });
  mbW.addBox(cx + w * 0.5 - pT * 0.5, yRoof + pH * 0.5, cz, pT, pH, d - pT * 2, colPara, { groundY: 0.0 });
  // Terracotta coping caps
  mbT.addBox(cx, yRoof + pH + 0.05, cz + d * 0.5 - pT * 0.5, w + 0.12, 0.10, pT + 0.14, colCap, { groundY: 0.0 });
  mbT.addBox(cx, yRoof + pH + 0.05, cz - d * 0.5 + pT * 0.5, w + 0.12, 0.10, pT + 0.14, colCap, { groundY: 0.0 });
  mbT.addBox(cx - w * 0.5 + pT * 0.5, yRoof + pH + 0.05, cz, pT + 0.14, 0.10, d + 0.12, colCap, { groundY: 0.0 });
  mbT.addBox(cx + w * 0.5 - pT * 0.5, yRoof + pH + 0.05, cz, pT + 0.14, 0.10, d + 0.12, colCap, { groundY: 0.0 });

  // Pitched terracotta barrel-tile accent pavilion/overhang if wide enough
  if (w >= 9 && d >= 8) {
    mbT.addPitchedTileRoof(
      cx - w * 0.24, yRoof + 0.08, cz,
      Math.min(6.4, w * 0.36), 1.05, Math.min(6.2, d * 0.42),
      hexToLinear("#B86B43"),
      { overhang: 0.32, tilePitch: 0.52, maxCourses: 14, ridgeAlong: "x", groundY: 0.0 }
    );
  }

  // Skylight frame with warm glazing
  const skX = cx + (seed % 2 === 0 ? -1 : 1) * (w * 0.16);
  const skZ = cz + d * 0.10;
  const skW = Math.min(3.8, w * 0.28);
  const skD = Math.min(2.6, d * 0.22);
  mbW.addBox(skX, yRoof + 0.22, skZ, skW, 0.28, skD, hexToLinear("#D6C5AA"), { groundY: 0.0 });
  mbG.addBox(skX, yRoof + 0.40, skZ, skW - 0.24, 0.08, skD - 0.24, hexToLinear("#6B533C"), { groundY: 0.0 });
  for (let i = 1; i <= 3; i++) {
    const mx = skX - skW * 0.5 + (skW * i) / 4;
    mbM.addBox(mx, yRoof + 0.45, skZ, 0.06, 0.08, skD - 0.10, hexToLinear("#4A4845"), { groundY: 0.0 });
  }

  // Solar water heaters (angled rack + warm bronze tubes + cylinder tank)
  const nSolar = w >= 12 ? 2 : 1;
  for (let s = 0; s < nSolar; s++) {
    const sx = cx + w * 0.22 - s * 2.3;
    const sz = cz - d * 0.22;
    const colSteel = hexToLinear("#5C5955");
    // Support legs
    for (const lx of [-0.65, 0.65]) {
      mbM.addBox(sx + lx, yRoof + 0.42, sz - 0.35, 0.07, 0.80, 0.07, colSteel);
      mbM.addBox(sx + lx, yRoof + 0.22, sz + 0.42, 0.07, 0.40, 0.07, colSteel);
    }
    // Horizontal insulated storage tank
    mbM.addBox(sx, yRoof + 0.86, sz - 0.38, 1.56, 0.38, 0.38, hexToLinear("#D9CFC0"));
    // Vacuum tubes array
    for (let t = 0; t < 6; t++) {
      const tx = sx - 0.60 + t * 0.24;
      mbA.addTube(
        [[tx, yRoof + 0.78, sz - 0.24], [tx, yRoof + 0.18, sz + 0.52]],
        0.042, 6, hexToLinear("#7D563B"), { groundY: 0.0 }
      );
    }
  }

  // Ribbed terracotta/beige tinaco water tanks on concrete pedestals
  const tx = cx - w * 0.32;
  const tz = cz - d * 0.26;
  mbW.addBox(tx, yRoof + 0.44, tz, 1.35, 0.72, 1.35, hexToLinear("#D6C5AA"));
  mbT.addLathe(tx, yRoof + 0.80, tz, [
    [0.0, 0.0], [0.54, 0.0], [0.56, 0.24], [0.53, 0.30], [0.56, 0.48],
    [0.53, 0.54], [0.56, 0.78], [0.46, 0.96], [0.22, 1.02], [0.22, 1.12], [0.0, 1.12],
  ], 14, hexToLinear("#C9B496"));

  // Screened HVAC unit enclosure
  const hx = cx + w * 0.04;
  const hz = cz - d * 0.28;
  const colLouver = hexToLinear("#4A4845");
  // Inner condenser unit
  mbM.addBox(hx, yRoof + 0.48, hz, 1.55, 0.82, 0.96, hexToLinear("#75716B"));
  mbM.addCylinder(hx - 0.36, yRoof + 0.89, hz, 0.32, 0.32, 0.08, 12, hexToLinear("#2E2C29"));
  mbM.addCylinder(hx + 0.36, yRoof + 0.89, hz, 0.32, 0.32, 0.08, 12, hexToLinear("#2E2C29"));
  // Louvered screening frame
  for (let l = 0; l < 4; l++) {
    const ly = yRoof + 0.22 + l * 0.22;
    mbM.addBox(hx, ly, hz + 0.62, 2.05, 0.06, 0.05, colLouver);
    mbM.addBox(hx, ly, hz - 0.62, 2.05, 0.06, 0.05, colLouver);
    mbM.addBox(hx - 1.02, ly, hz, 0.05, 0.06, 1.24, colLouver);
    mbM.addBox(hx + 1.02, ly, hz, 0.05, 0.06, 1.24, colLouver);
  }
  for (const px of [-1.02, 1.02]) {
    for (const pz of [-0.62, 0.62]) {
      mbM.addBox(hx + px, yRoof + 0.56, hz + pz, 0.07, 1.08, 0.07, colLouver);
    }
  }
}

function buildC65() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C65_Real_Vallarta_Bloque_Verrocchio_y_Giotto");

  // Warm Zero-Blue OLED PBR Materials
  const matConcrete = scene.addMaterial("Concreto_Banqueta_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matAsphalt = scene.addMaterial("Asfalto_Calle_Verrocchio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.90,
  });
  const matStucco = scene.addMaterial("Stucco_Real_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Y_Bronce_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Arquitectonico", {
    baseColorFactor: [0.36, 0.29, 0.22, 1],
    metallicFactor: 0.25,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matOledAmber = scene.addMaterial("Luminaria_OLED_Ambar_Calido", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.58, 0.14],
    doubleSided: true,
  });

  // Palette (strictly warm Zero-Blue)
  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colOffWhite = hexToLinear("#F2EFE9");
  const colSlate = hexToLinear("#4A4845");
  const colAsphalt = hexToLinear("#363330");
  const colCurb = hexToLinear("#C9BFA9");
  const colBanqueta = hexToLinear("#DDD4C2");
  const colTactile = hexToLinear("#E8A317"); // warm amber-yellow tactile domes
  const colIron = hexToLinear("#2C2926");
  const colBronze = hexToLinear("#8B623B");
  const colParota = hexToLinear("#754829");
  const colGlass = hexToLinear("#5C4633");
  const colTrunk = hexToLinear("#4E3524");
  const colJade = hexToLinear("#2D6A4F");
  const colPrimavera = hexToLinear("#E5A932"); // golden yellow primavera
  const colJacaranda = hexToLinear("#9B6A8E"); // warm rose-plum jacaranda (Zero-Blue safe)
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Parcel Dimensions: 68m (X: -34..+34) x 92m (Z: -46..+46), Y >= 0.0000
  // Sidewalk Block Perimeter: X in [-28, +28] (56m), Z in [-36, +36] (72m), top Y = 0.160m
  // South Block (facing Calle Verrocchio at +Z): Z in [+4, +30]
  // North Block: Z in [-30, -4]
  // Central Pedestrian Courtyard: Z in [-4, +4]
  // Hollow walkable entrance_main at (localX=0, localZ=+30, side="+Z"), opening 4.0m x 4.2m x 6.0m deep!

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "verrocchio_asphalt_base");
    const poolSw = createPrimPool(grp, matConcrete, "banqueta_016m_curbs");
    const poolMark = createPrimPool(grp, matStucco, "crosswalk_stripes");

    // Full street base asphalt plate resting strictly at Y = 0.0000
    poolRoad.get(64).addBox(0, 0.008, 0, 68.0, 0.016, 92.0, colAsphalt, { groundY: 0.0 });

    // Subtle roadway crosswalk zebra stripes on +Z Calle Verrocchio and -Z street
    const mbM = poolMark.get(400);
    for (let sx = -26; sx <= 26; sx += 2.2) {
      if (Math.abs(sx) < 22 && Math.abs(sx) > 10) continue;
      mbM.addBox(sx, 0.020, 41.0, 1.0, 0.008, 3.6, colOffWhite, { groundY: 0.0 });
      mbM.addBox(sx, 0.020, -41.0, 1.0, 0.008, 3.6, colOffWhite, { groundY: 0.0 });
    }
    // Dashed center lane markings along Calle Verrocchio (+Z) & North street (-Z)
    for (let lx = -31; lx <= 31; lx += 5.5) {
      mbM.addBox(lx, 0.020, 41.0, 2.8, 0.008, 0.16, colAmber, { groundY: 0.0 });
      mbM.addBox(lx, 0.020, -41.0, 2.8, 0.008, 0.16, colAmber, { groundY: 0.0 });
    }

    // Main continuous 0.16m raised concrete sidewalk (banqueta)
    const mbSw = poolSw.get(600);
    // Core sidewalk deck X in [-27.8, +27.8], Z in [-35.8, +35.8], Y = 0.00..0.16
    mbSw.addBox(0, 0.08, 0, 55.6, 0.16, 71.6, colBanqueta, { groundY: 0.0 });

    // Central courtyard raised paving bands (decorative cantera/terracotta strip)
    for (let px = -24; px <= 24; px += 4.0) {
      mbSw.addBox(px, 0.168, 0, 3.6, 0.016, 7.6, (Math.round(px / 4) % 2 === 0) ? colSand : colCream, { groundY: 0.0 });
    }

    // Crisp beveled curb perimeter around X = +-28.0, Z = +-36.0
    const curbBevel = [
      [0.0, 0.0], [0.22, 0.0], [0.22, 0.09], [0.14, 0.16], [0.0, 0.16],
    ];
    // +Z and -Z beveled curbs
    mbSw.addCorniceProfile(0, 0.0, 35.8, 55.6, 0.22, curbBevel, colCurb, { groundY: 0.0 });
    mbSw.addCorniceProfile(0, 0.0, -35.8, 55.6, 0.22, curbBevel, colCurb, { yaw: Math.PI, groundY: 0.0 });
    // +X and -X beveled curbs
    mbSw.addCorniceProfile(27.8, 0.0, 0, 71.6, 0.22, curbBevel, colCurb, { yaw: Math.PI * 0.5, groundY: 0.0 });
    mbSw.addCorniceProfile(-27.8, 0.0, 0, 71.6, 0.22, curbBevel, colCurb, { yaw: -Math.PI * 0.5, groundY: 0.0 });

    // Sidewalk concrete expansion joint grooves for realistic metric pacing
    for (let x = -24; x <= 24; x += 6) {
      mbSw.addBox(x, 0.162, 33.0, 0.05, 0.008, 5.4, shadeColor(colBanqueta, 0.80), { groundY: 0.0 });
      mbSw.addBox(x, 0.162, -33.0, 0.05, 0.008, 5.4, shadeColor(colBanqueta, 0.80), { groundY: 0.0 });
    }
    for (let z = -30; z <= 30; z += 6) {
      mbSw.addBox(26.0, 0.162, z, 3.6, 0.008, 0.05, shadeColor(colBanqueta, 0.80), { groundY: 0.0 });
      mbSw.addBox(-26.0, 0.162, z, 3.6, 0.008, 0.05, shadeColor(colBanqueta, 0.80), { groundY: 0.0 });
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
    const poolRamp = createPrimPool(grp, matConcrete, "ada_corner_ramps");
    const poolDom = createPrimPool(grp, matTerracotta, "tactile_warning_domes");

    const corners = [
      { cx: -27.2, cz: 35.2, yaw: 0, sx: -1, sz: 1 },
      { cx: 27.2, cz: 35.2, yaw: 0, sx: 1, sz: 1 },
      { cx: -27.2, cz: -35.2, yaw: Math.PI, sx: -1, sz: -1 },
      { cx: 27.2, cz: -35.2, yaw: Math.PI, sx: 1, sz: -1 },
    ];

    for (const c of corners) {
      const mbR = poolRamp.get(200);
      const mbD = poolDom.get(1800);
      // Corner diagonal sloped ramp slab
      const rw = 2.4;
      const rd = 1.65;
      const pTopL = [c.cx - c.sx * 1.2, 0.162, c.cz - c.sz * 1.2];
      const pTopR = [c.cx + c.sx * 0.2, 0.162, c.cz - c.sz * 1.2];
      const pBotR = [c.cx + c.sx * 0.4, 0.018, c.cz + c.sz * 0.9];
      const pBotL = [c.cx - c.sx * 1.0, 0.018, c.cz + c.sz * 0.9];
      mbR.addFlatQuad(pBotL, pBotR, pTopR, pTopL, shadeColor(colBanqueta, 1.04), { groundY: 0.0 });
      // Wing flares
      mbR.addBox(c.cx - c.sx * 0.4, 0.09, c.cz - c.sz * 0.15, rw * 0.85, 0.14, rd * 0.55, shadeColor(colCurb, 0.98), { groundY: 0.0 });

      // Tactile warning yellow pad (warm amber-yellow)
      const padZ = c.cz + c.sz * 0.25;
      const padX = c.cx - c.sx * 0.35;
      mbD.addBox(padX, 0.068, padZ, 1.80, 0.032, 0.65, colTactile, { groundY: 0.0 });
      // Sculpted truncated domes on pad
      for (let ix = 0; ix < 5; ix++) {
        for (let iz = 0; iz < 2; iz++) {
          const dx = padX - 0.64 + ix * 0.32;
          const dz = padZ - 0.14 + iz * 0.28;
          mbD.addCylinder(dx, 0.084, dz, 0.032, 0.019, 0.024, 6, shadeColor(colTactile, 1.08), { groundY: 0.0 });
        }
      }
      // Perpendicular secondary tactile strip
      const p2X = c.cx + c.sx * 0.75;
      const p2Z = c.cz - c.sz * 0.95;
      mbD.addBox(p2X, 0.168, p2Z, 0.65, 0.028, 1.80, colTactile, { groundY: 0.0 });
      for (let ix = 0; ix < 2; ix++) {
        for (let iz = 0; iz < 5; iz++) {
          const dx = p2X - 0.14 + ix * 0.28;
          const dz = p2Z - 0.64 + iz * 0.32;
          mbD.addCylinder(dx, 0.182, dz, 0.032, 0.019, 0.024, 6, shadeColor(colTactile, 1.08), { groundY: 0.0 });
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
    const poolConc = createPrimPool(grp, matConcrete, "driveway_aprons");
    const poolMetal = createPrimPool(grp, matMetal, "driveway_gates");
    const poolOled = createPrimPool(grp, matOledAmber, "driveway_guide_strips");

    const aprons = [
      { cx: -16.5, cz: 33.4, side: "+Z", w: 5.2, d: 5.2 },
      { cx: 16.5, cz: 33.4, side: "+Z", w: 5.2, d: 5.2 },
      { cx: -16.5, cz: -33.4, side: "-Z", w: 5.2, d: 5.2 },
      { cx: 16.5, cz: -33.4, side: "-Z", w: 5.2, d: 5.2 },
    ];

    for (const ap of aprons) {
      const mbC = poolConc.get(400);
      const mbM = poolMetal.get(400);
      const mbO = poolOled.get(120);
      const sgn = ap.side === "+Z" ? 1 : -1;

      // Recessed sloped concrete apron slab connecting road (Y=0.016) to building drive bay (Y=0.16)
      mbC.addBox(ap.cx, 0.055, ap.cz + sgn * 1.1, ap.w, 0.09, ap.d * 0.65, shadeColor(colSlate, 1.25), { groundY: 0.0 });
      // Tapered concrete side cheeks
      for (const sx of [-1, 1]) {
        mbC.addBox(ap.cx + sx * (ap.w * 0.5 + 0.22), 0.11, ap.cz + sgn * 0.9, 0.44, 0.14, ap.d * 0.68, colCurb, { groundY: 0.0 });
      }
      // Stone paver ribs along apron
      for (let rx = -ap.w * 0.42; rx <= ap.w * 0.42; rx += 0.65) {
        mbC.addBox(ap.cx + rx, 0.102, ap.cz + sgn * 1.2, 0.46, 0.014, ap.d * 0.54, shadeColor(colSand, 0.85), { groundY: 0.0 });
      }
      // Recessed garage portal frame & slatted bronze gate at back edge of apron
      const gz = ap.cz - sgn * 2.1;
      mbM.addBox(ap.cx - ap.w * 0.46, 1.45, gz, 0.24, 2.6, 0.28, colIron);
      mbM.addBox(ap.cx + ap.w * 0.46, 1.45, gz, 0.24, 2.6, 0.28, colIron);
      mbM.addBox(ap.cx, 2.75, gz, ap.w, 0.24, 0.30, colBronze);
      for (let ly = 0.45; ly <= 2.45; ly += 0.25) {
        mbM.addBox(ap.cx, ly, gz, ap.w - 0.56, 0.09, 0.08, shadeColor(colBronze, 0.82));
      }
      // Warm amber low guide strip along apron threshold
      mbO.addBox(ap.cx, 0.106, ap.cz + sgn * 2.35, ap.w - 0.8, 0.018, 0.09, colAmber);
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
    const poolPit = createPrimPool(grp, matConcrete, "tree_pits_curb");
    const poolSoil = createPrimPool(grp, matTerracotta, "tree_pits_mulch");
    const poolGrate = createPrimPool(grp, matMetal, "tree_pits_grate");
    const poolTree = createPrimPool(grp, matBotanical, "jacaranda_primavera_trees");

    // ALL tree pits sit strictly inside the 0.16m concrete sidewalk/courtyard (NEVER on asphalt!)
    const pits = [
      // +Z Calle Verrocchio sidewalk
      { x: -23.0, z: 33.4, kind: "jacaranda", h: 7.4, seed: 101 },
      { x: -9.5, z: 33.4, kind: "primavera", h: 6.8, seed: 102 },
      { x: 9.5, z: 33.4, kind: "jacaranda", h: 7.6, seed: 103 },
      { x: 23.0, z: 33.4, kind: "primavera", h: 7.0, seed: 104 },
      // -Z North sidewalk
      { x: -23.0, z: -33.4, kind: "primavera", h: 7.2, seed: 105 },
      { x: -9.5, z: -33.4, kind: "jacaranda", h: 7.5, seed: 106 },
      { x: 9.5, z: -33.4, kind: "primavera", h: 6.9, seed: 107 },
      { x: 23.0, z: -33.4, kind: "jacaranda", h: 7.8, seed: 108 },
      // +X and -X side banquetas
      { x: 25.8, z: -18.0, kind: "jacaranda", h: 7.1, seed: 109 },
      { x: 25.8, z: 18.0, kind: "primavera", h: 6.9, seed: 110 },
      { x: -25.8, z: -18.0, kind: "primavera", h: 7.3, seed: 111 },
      { x: -25.8, z: 18.0, kind: "jacaranda", h: 7.0, seed: 112 },
      // Central pedestrian courtyard (raised planters)
      { x: -16.0, z: 0.0, kind: "jade", h: 6.6, seed: 113 },
      { x: -5.5, z: 0.0, kind: "primavera", h: 6.2, seed: 114 },
      { x: 5.5, z: 0.0, kind: "jacaranda", h: 6.4, seed: 115 },
      { x: 16.0, z: 0.0, kind: "jade", h: 6.8, seed: 116 },
    ];

    for (const p of pits) {
      const mbP = poolPit.get(160);
      const mbS = poolSoil.get(80);
      const mbG = poolGrate.get(180);
      const mbT = poolTree.get(4000);

      // Raised stone pit curb sitting at Y=0.16
      mbP.addBox(p.x, 0.23, p.z + 1.05, 2.24, 0.14, 0.16, colCurb, { groundY: 0.0 });
      mbP.addBox(p.x, 0.23, p.z - 1.05, 2.24, 0.14, 0.16, colCurb, { groundY: 0.0 });
      mbP.addBox(p.x - 1.05, 0.23, p.z, 0.16, 0.14, 1.94, colCurb, { groundY: 0.0 });
      mbP.addBox(p.x + 1.05, 0.23, p.z, 0.16, 0.14, 1.94, colCurb, { groundY: 0.0 });
      // Dark mulch bed
      mbS.addBox(p.x, 0.185, p.z, 1.94, 0.05, 1.94, shadeColor(colTrunk, 0.85), { groundY: 0.0 });
      // Perimeter wrought-iron grate strips
      for (const gx of [-0.72, 0.72]) {
        mbG.addBox(p.x + gx, 0.22, p.z, 0.10, 0.02, 1.84, colIron, { groundY: 0.0 });
      }
      for (const gz of [-0.72, 0.72]) {
        mbG.addBox(p.x, 0.22, p.z + gz, 1.84, 0.02, 0.10, colIron, { groundY: 0.0 });
      }

      const canopyCol = p.kind === "jacaranda" ? colJacaranda : p.kind === "primavera" ? colPrimavera : colJade;
      mbT.addTreeCluster(p.x, 0.19, p.z, 1, 0.0, p.h, colTrunk, canopyCol, {
        seed: p.seed,
        trunkSegs: 6,
        canopyLatSegs: 5,
        canopyLonSegs: 7,
        groundY: 0.0,
      });
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({
      name: "OffAsphalt_TreePits_Jacaranda_Primavera",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 5. North_Facade_Block_Stepped (Z in [-30, -4], 2-to-5 stories)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matStucco, "north_walls");
    const poolTrim = createPrimPool(grp, matConcrete, "north_trims");
    const poolGlass = createPrimPool(grp, matGlass, "north_glass");
    const poolIron = createPrimPool(grp, matMetal, "north_iron");

    const northVolumes = [
      // West 4-story corner block
      { cx: -16.5, cz: -17.0, w: 14.0, d: 24.0, yBase: 0.16, stories: 4, storyH: 3.3, wallColor: colCream, trimColor: colSand, addEastWin: false },
      // Center 5-story tower spine
      { cx: 0.0, cz: -17.0, w: 19.0, d: 25.0, yBase: 0.16, stories: 5, storyH: 3.22, wallColor: colOffWhite, trimColor: colSand, addWestWin: true, addEastWin: true },
      // East 3-story stepped residential block
      { cx: 16.5, cz: -17.0, w: 14.0, d: 23.0, yBase: 0.16, stories: 3, storyH: 3.4, wallColor: colSand, trimColor: colCream, addWestWin: false },
      // Courtyard colonnade arcade along south edge of North block (Z = -4.2)
    ];

    for (const v of northVolumes) {
      buildSteppedVolume(poolWall, poolTrim, poolGlass, poolIron, {
        ...v,
        glassColor: colGlass,
        ironColor: colIron,
        frontSide: "-Z",
        backSide: "+Z",
        balconyFloors: [1, 2, 4],
      });
    }

    // Courtyard colonnade arcade along Z = -4.0
    poolTrim.get(1800).addArcadeRow(0.0, 0.16, -4.1, 6, 3.6, 3.8, 1.35, 0.56, colSand, {
      segs: 10,
      groundY: 0.0,
    });

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({
      name: "North_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 6. South_Facade_Block_Stepped (Z in [+4, +30], main facade facing +Z Calle Verrocchio)
  //    With TRUE HOLLOW WALKABLE opening reserved for entrance_main:
  //    X in [-2.0, +2.0], Y in [0.16, 4.36], Z in [+24.0, +30.0]
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matStucco, "south_walls");
    const poolTrim = createPrimPool(grp, matConcrete, "south_trims");
    const poolGlass = createPrimPool(grp, matGlass, "south_glass");
    const poolIron = createPrimPool(grp, matMetal, "south_iron");

    const southVolumes = [
      // West 3-story wing
      { cx: -16.5, cz: 17.0, w: 14.0, d: 24.0, yBase: 0.16, stories: 3, storyH: 3.35, wallColor: colSand, trimColor: colCream, addEastWin: false },
      // Center 4-story main entrance block (HOLLOW entrance_main opening on +Z!)
      {
        cx: 0.0, cz: 17.0, w: 19.0, d: 26.0, yBase: 0.16, stories: 4, storyH: 3.35,
        wallColor: colCream, trimColor: colOffWhite,
        skipFrontGroundCenter: true,
        portalHalfW: 2.0,
        portalTopY: 4.36,
        portalDepth: 6.0,
      },
      // East 5-story corner anchor block
      { cx: 16.5, cz: 17.0, w: 14.0, d: 24.0, yBase: 0.16, stories: 5, storyH: 3.16, wallColor: colOffWhite, trimColor: colTerra, addWestWin: false },
    ];

    for (const v of southVolumes) {
      buildSteppedVolume(poolWall, poolTrim, poolGlass, poolIron, {
        ...v,
        glassColor: colGlass,
        ironColor: colIron,
        frontSide: "+Z",
        backSide: "-Z",
        balconyFloors: [1, 2, 4],
      });
    }

    // Terracotta accent ground-floor pilasters flanking West & East storefronts
    const mbT = poolTrim.get(600);
    for (const px of [-23.0, -16.5, -10.0, 10.0, 16.5, 23.0]) {
      mbT.addBox(px, 1.85, 29.15, 0.48, 3.38, 0.36, colTerra, { groundY: 0.0 });
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({
      name: "South_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 7. entrance_main (TRUE HOLLOW WALKABLE street-aligned portal on +Z Calle Verrocchio)
  //    localX = 0, localZ = +30.0, widthM = 4.0 (>=2.8), heightM = 4.2 (>=3.4), hollowDepthM = 6.0 (>=4.8)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbStone = grp.addPrimitive(matConcrete, "portal_stone_jambs");
    const mbWood = grp.addPrimitive(matTerracotta, "portal_parota_doors");
    const mbMetal = grp.addPrimitive(matMetal, "portal_bronze_marquee");
    const mbGlass = grp.addPrimitive(matGlass, "portal_transom_glass");
    const mbOled = grp.addPrimitive(matOledAmber, "portal_amber_glow");

    const zFront = 30.0;
    const zBack = 24.0;
    const halfW = 2.0;
    const floorY = 0.16;
    const ceilY = 4.36;
    const openH = ceilY - floorY; // 4.20m

    // Interior vestibule floor tile (walkable flush with banqueta at Y = 0.16)
    mbStone.addBox(0.0, floorY - 0.02, 27.0, halfW * 2 + 0.1, 0.04, 6.2, colOffWhite, { groundY: 0.0 });
    // Interior warm ceiling coffers
    mbStone.addBox(0.0, ceilY - 0.06, 27.0, halfW * 2 + 0.08, 0.12, 6.0, colCream, { groundY: 0.0 });
    for (let bz = 25.0; bz <= 29.0; bz += 1.33) {
      mbWood.addBox(0.0, ceilY - 0.14, bz, halfW * 2 - 0.1, 0.10, 0.16, colParota, { groundY: 0.0 });
    }
    // Interior side vestibule walls (keeping full 4.0m clear width outside wall thickness)
    mbStone.addBox(-halfW - 0.08, floorY + openH * 0.5, 27.0, 0.16, openH, 6.0, shadeColor(colCream, 0.94));
    mbStone.addBox(halfW + 0.08, floorY + openH * 0.5, 27.0, 0.16, openH, 6.0, shadeColor(colCream, 0.94));
    // Sculpted back lobby transom wall at Z = 24.0 (6.0m inside!)
    mbGlass.addBox(0.0, floorY + openH * 0.5, zBack + 0.04, halfW * 2 - 0.2, openH - 0.2, 0.08, colGlass);
    mbMetal.addBox(-0.95, floorY + openH * 0.5, zBack + 0.08, 0.08, openH, 0.10, colBronze);
    mbMetal.addBox(0.95, floorY + openH * 0.5, zBack + 0.08, 0.08, openH, 0.10, colBronze);
    mbMetal.addBox(0.0, floorY + 2.55, zBack + 0.08, halfW * 2, 0.08, 0.10, colBronze);

    // Reception desk tucked against the rear vestibule wall (leaving generous walkable depth)
    mbWood.addBox(0.0, floorY + 0.52, zBack + 0.85, 2.2, 1.04, 0.62, colParota);
    mbStone.addBox(0.0, floorY + 1.06, zBack + 0.85, 2.34, 0.06, 0.72, colOffWhite);

    // Sculpted exterior stone portal frame & deep flanking pilasters (outside X = +-2.0, resting cleanly at floorY)
    mbStone.addBox(-halfW - 0.34, floorY + (openH + 0.2) * 0.5, zFront + 0.18, 0.68, openH + 0.2, 0.56, colSand);
    mbStone.addBox(halfW + 0.34, floorY + (openH + 0.2) * 0.5, zFront + 0.18, 0.68, openH + 0.2, 0.56, colSand);
    // Upper portal lintel above the opening (Y >= 4.36)
    mbStone.addBox(0.0, ceilY + 0.32, zFront + 0.20, halfW * 2 + 1.36, 0.64, 0.62, colSand);

    // Cantilevered bronze marquee canopy projecting toward Calle Verrocchio
    mbMetal.addBox(0.0, ceilY + 0.16, zFront + 1.45, halfW * 2 + 1.6, 0.22, 2.6, colIron);
    mbMetal.addBox(0.0, ceilY + 0.30, zFront + 1.45, halfW * 2 + 1.72, 0.08, 2.72, colBronze);
    // Tension tie rods supporting marquee
    for (const sx of [-2.4, 2.4]) {
      mbMetal.addTube([[sx, ceilY + 1.35, zFront + 0.1], [sx, ceilY + 0.28, zFront + 2.4]], 0.04, 6, colBronze);
    }
    // Warm amber recessed linear cove lighting under marquee & inside vestibule
    mbOled.addBox(0.0, ceilY + 0.02, zFront + 1.65, halfW * 2 + 0.4, 0.05, 0.14, colAmber);
    mbOled.addBox(-halfW + 0.12, floorY + 2.6, 27.6, 0.06, 0.42, 0.20, colAmber);
    mbOled.addBox(halfW - 0.12, floorY + 2.6, 27.6, 0.06, 0.42, 0.20, colAmber);
    mbOled.addBox(0.0, ceilY - 0.13, 27.0, 1.8, 0.05, 0.18, colAmber);

    // Open double parota wood doors folded back against inner jambs (unblocked walkable path!)
    mbWood.addBox(-halfW + 0.12, floorY + 1.35, 28.85, 0.08, 2.70, 1.12, colParota);
    mbWood.addBox(halfW - 0.12, floorY + 1.35, 28.85, 0.08, 2.70, 1.12, colParota);
    mbMetal.addBox(-halfW + 0.18, floorY + 1.15, 28.45, 0.05, 0.56, 0.05, colBronze);
    mbMetal.addBox(halfW - 0.18, floorY + 1.15, 28.45, 0.05, 0.56, 0.05, colBronze);

    nodeMap.set("entrance_main", scene.addNode({
      name: "entrance_main",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolTerra = createPrimPool(grp, matTerracotta, "azotea_terracotta");
    const poolWhite = createPrimPool(grp, matStucco, "azotea_white_membrane");
    const poolMetal = createPrimPool(grp, matMetal, "azotea_hvac_solar");
    const poolGlass = createPrimPool(grp, matGlass, "azotea_skylights");
    const poolAccent = createPrimPool(grp, matTerracotta, "azotea_solar_tubes");

    // North block roofs
    buildRooftopAssembly(poolTerra, poolWhite, poolMetal, poolGlass, poolAccent, -16.5, 0.16 + 4 * 3.3, -17.0, 13.8, 23.8, 1);
    buildRooftopAssembly(poolTerra, poolWhite, poolMetal, poolGlass, poolAccent, 0.0, 0.16 + 5 * 3.22, -17.0, 18.8, 24.8, 2);
    buildRooftopAssembly(poolTerra, poolWhite, poolMetal, poolGlass, poolAccent, 16.5, 0.16 + 3 * 3.4, -17.0, 13.8, 22.8, 3);

    // South block roofs
    buildRooftopAssembly(poolTerra, poolWhite, poolMetal, poolGlass, poolAccent, -16.5, 0.16 + 3 * 3.35, 17.0, 13.8, 23.8, 4);
    buildRooftopAssembly(poolTerra, poolWhite, poolMetal, poolGlass, poolAccent, 0.0, 0.16 + 4 * 3.35, 17.0, 18.8, 25.8, 5);
    buildRooftopAssembly(poolTerra, poolWhite, poolMetal, poolGlass, poolAccent, 16.5, 0.16 + 5 * 3.16, 17.0, 13.8, 23.8, 6);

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
    const poolMetal = createPrimPool(grp, matMetal, "streetlamps_iron");
    const poolWood = createPrimPool(grp, matTerracotta, "benches_wood");
    const poolOled = createPrimPool(grp, matOledAmber, "lamps_oled_amber");
    const poolSign = createPrimPool(grp, matConcrete, "street_signage_plaque");

    const addStreetlamp = (x, z, armYaw = 0) => {
      const mbM = poolMetal.get(320);
      const mbO = poolOled.get(180);
      // Base pedestal resting on 0.16m banqueta
      mbM.addLathe(x, 0.16, z, [
        [0.0, 0.0], [0.22, 0.0], [0.22, 0.24], [0.16, 0.36], [0.18, 0.56],
        [0.12, 0.72], [0.10, 1.0], [0.0, 1.0],
      ], 10, colIron);
      // Tapered fluted pole
      mbM.addCylinder(x, 1.16, z, 0.085, 0.052, 4.1, 8, colIron, { flutes: 8, groundY: 0.0 });
      // Curved bracket arm
      const dx = Math.sin(armYaw);
      const dz = Math.cos(armYaw);
      mbM.addTube([
        [x, 5.05, z],
        [x + dx * 0.45, 5.52, z + dz * 0.45],
        [x + dx * 0.92, 5.42, z + dz * 0.92],
      ], 0.036, 6, colBronze);
      // Lantern hood & warm amber globe
      const lx = x + dx * 0.92;
      const lz = z + dz * 0.92;
      mbM.addCylinder(lx, 5.36, lz, 0.22, 0.06, 0.14, 10, colIron);
      mbO.addSphere(lx, 5.20, lz, 0.16, 0.19, 0.16, 6, 8, colAmber);
    };

    // Streetlamps around all 4 sidewalk perimeters
    for (const x of [-25.5, -13.0, 0.0, 13.0, 25.5]) {
      if (Math.abs(x) > 0.5) {
        addStreetlamp(x, 34.8, 0);
      }
      addStreetlamp(x, -34.8, Math.PI);
    }
    for (const z of [-25.0, -9.0, 9.0, 25.0]) {
      addStreetlamp(26.8, z, Math.PI * 0.5);
      addStreetlamp(-26.8, z, -Math.PI * 0.5);
    }

    // Pedestrian bollards framing entrance_main and corner ramps
    const bollardPts = [
      [-3.8, 34.6], [-2.2, 34.6], [2.2, 34.6], [3.8, 34.6],
      [-24.8, 34.6], [24.8, 34.6], [-24.8, -34.6], [24.8, -34.6],
      [-10.8, 0.0], [0.0, 0.0], [10.8, 0.0],
    ];
    for (const [bx, bz] of bollardPts) {
      const mbM = poolMetal.get(160);
      const mbO = poolOled.get(100);
      mbM.addCylinder(bx, 0.16, bz, 0.11, 0.095, 0.86, 10, colIron);
      mbO.addCylinder(bx, 0.90, bz, 0.10, 0.10, 0.07, 10, colOrange);
      mbM.addCylinder(bx, 0.97, bz, 0.11, 0.04, 0.08, 10, colBronze);
    }

    // Parota wood & iron benches in central courtyard and front sidewalk
    const benches = [
      { x: -10.8, z: 32.0, yaw: 0 },
      { x: 10.8, z: 32.0, yaw: 0 },
      { x: -10.8, z: -2.0, yaw: 0 },
      { x: 10.8, z: 2.0, yaw: Math.PI },
      { x: -0.0, z: -2.0, yaw: 0 },
    ];
    for (const b of benches) {
      const mbW = poolWood.get(180);
      const mbM = poolMetal.get(180);
      // Legs
      for (const lx of [-0.72, 0.72]) {
        mbM.addBox(b.x + lx * Math.cos(b.yaw), 0.36, b.z - lx * Math.sin(b.yaw), 0.08, 0.40, 0.48, colIron, { yaw: b.yaw });
      }
      // Seat slats
      for (const sz of [-0.14, 0.0, 0.14]) {
        mbW.addBox(b.x + sz * Math.sin(b.yaw), 0.57, b.z + sz * Math.cos(b.yaw), 1.85, 0.045, 0.11, colParota, { yaw: b.yaw });
      }
      // Backrest slats
      for (const by of [0.76, 0.92]) {
        mbW.addBox(b.x - 0.22 * Math.sin(b.yaw), by, b.z - 0.22 * Math.cos(b.yaw), 1.85, 0.11, 0.04, colParota, { yaw: b.yaw });
      }
    }

    // Corner street-signage totem plaques ("Calle Verrocchio" / "Calle Giotto")
    const signPosts = [
      { x: -26.2, z: 32.4, yaw: 0 },
      { x: 26.2, z: 32.4, yaw: 0 },
    ];
    for (const sp of signPosts) {
      const mbM = poolMetal.get(120);
      const mbS = poolSign.get(120);
      const mbO = poolOled.get(60);
      mbM.addCylinder(sp.x, 0.16, sp.z, 0.075, 0.06, 2.85, 8, colIron);
      mbM.addBox(sp.x, 2.55, sp.z + 0.34, 0.12, 0.34, 0.92, colBronze);
      mbS.addBox(sp.x + 0.07, 2.55, sp.z + 0.34, 0.03, 0.26, 0.84, colOffWhite);
      mbM.addBox(sp.x + 0.34, 2.82, sp.z, 0.92, 0.34, 0.12, colBronze);
      mbS.addBox(sp.x + 0.34, 2.82, sp.z + 0.07, 0.84, 0.26, 0.03, colOffWhite);
      mbO.addBox(sp.x, 3.04, sp.z, 0.18, 0.08, 0.18, colAmber);
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({
      name: "Streetlamps_Bollards_Signage",
      mesh: grp.index,
    }));
  }

  // Root node assembled from exact requiredParts order + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = [...nonRootParts];
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }
  const childIndices = childNames.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) {
      throw new Error(`Missing built node for "${name}"`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: childIndices,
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
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 30.0,
        widthM: 4.0,
        heightM: 4.2,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`[C65] Built ${entry.glbFile}: ${stats.triangles} tris, ${stats.kb} KB, ${stats.nodes} nodes, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`);
}

buildC65();
