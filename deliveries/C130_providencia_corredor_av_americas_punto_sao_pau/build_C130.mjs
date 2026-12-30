#!/usr/bin/env node
/**
 * Wave-6 Corridor Shard Builder: C130
 * Providencia Corredor Av Americas Punto Sao Paulo (Guadalajara, Jalisco)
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
const SHARD_ID = "C130";
const BUILDER_NAME = "build_C130.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Americas";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? []);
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

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

/**
 * Adds a parametric quad grid patch while skipping zero-area cells.
 */
function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);

  const gridPts = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const ivP = Math.max(0, iv - 1);
    const ivN = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuP = Math.max(0, iu - 1);
      const iuN = Math.min(nu, iu + 1);
      const p = gridPts[iv * (nu + 1) + iu];
      const pu0 = gridPts[iv * (nu + 1) + iuP];
      const pu1 = gridPts[iv * (nu + 1) + iuN];
      const pv0 = gridPts[ivP * (nu + 1) + iu];
      const pv1 = gridPts[ivN * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const col = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shadeColor(col, clamp(groundFade * dirShade, 0.28, 1.06))
      );
    }
  }

  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = vIds[iv * stride + iu];
      const b = vIds[iv * stride + iu + 1];
      const c = vIds[(iv + 1) * stride + iu + 1];
      const d = vIds[(iv + 1) * stride + iu];
      if (!flip) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(a, d, c, b);
      }
    }
  }
}

/**
 * Adds a beveled concrete curb strip along a line segment from (x0,z0) to (x1,z1).
 */
function addBeveledCurbRun(mb, x0, z0, x1, z1, width, height, rgba, groundY = 0.0) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.05) return;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const yaw = -Math.atan2(dz, dx);
  // Lower curb body
  mb.addBox(cx, height * 0.42, cz, len, height * 0.84, width, shadeColor(rgba, 0.94), { yaw, groundY });
  // Beveled top lip
  mb.addBox(cx, height * 0.92, cz, len, height * 0.16, width * 0.78, shadeColor(rgba, 1.05), { yaw, groundY });
}

/**
 * Builds a recessed architectural window module on a vertical facade plane.
 * normalDir: "+Z", "-Z", "+X", "-X"
 */
function addRecessedWindow(pools, cx, cy, cz, w, h, normalDir, colors, opts = {}) {
  const depth = opts.depth ?? 0.24;
  const frameT = opts.frameT ?? 0.09;
  const mbStone = pools.stone.get(320);
  const mbIron = pools.iron.get(320);
  const mbGlass = pools.glass.get(160);
  const mbWarm = pools.warm.get(120);

  const isZ = normalDir === "+Z" || normalDir === "-Z";
  const sign = normalDir === "+Z" || normalDir === "+X" ? 1 : -1;

  const placeBox = (mb, u, v, nOff, su, sv, sn, col, extraOpts = {}) => {
    if (isZ) {
      mb.addBox(cx + u, cy + v, cz + sign * nOff, su, sv, sn, col, extraOpts);
    } else {
      mb.addBox(cx + sign * nOff, cy + v, cz + u, sn, sv, su, col, extraOpts);
    }
  };

  // Recessed warm amber glazing pane
  placeBox(mbGlass, 0, 0, -depth * 0.68, w - frameT * 1.4, h - frameT * 1.4, 0.05, colors.glass);

  // Subtle interior curtain/warm glow strip on upper half of select windows
  if (opts.lit) {
    placeBox(mbWarm, 0, h * 0.06, -depth * 0.76, w * 0.62, h * 0.44, 0.03, colors.amber);
  }

  // Mullion crossbars (vertical + horizontal transom)
  placeBox(mbIron, 0, 0, -depth * 0.56, frameT * 0.55, h - frameT, 0.06, colors.iron);
  placeBox(mbIron, 0, h * 0.14, -depth * 0.56, w - frameT, frameT * 0.55, 0.06, colors.iron);

  // Outer perimeter stone reveal jambs + proud sill + lintel
  placeBox(mbStone, -w * 0.5 + frameT * 0.4, 0, -depth * 0.25, frameT, h, depth, shadeColor(colors.trim, 0.94));
  placeBox(mbStone, w * 0.5 - frameT * 0.4, 0, -depth * 0.25, frameT, h, depth, shadeColor(colors.trim, 0.94));
  placeBox(mbStone, 0, -h * 0.5 - 0.06, -depth * 0.06, w + 0.18, 0.13, depth + 0.18, shadeColor(colors.trim, 1.04));
  placeBox(mbStone, 0, h * 0.5 + 0.07, -depth * 0.12, w + 0.14, 0.14, depth + 0.14, shadeColor(colors.trim, 1.02));

  // Optional wrought-iron Juliet balcony with vertical balusters
  if (opts.balcony) {
    const bDepth = opts.balconyDepth ?? 0.72;
    const railH = 0.96;
    const baseY = -h * 0.5 - 0.04;
    // Cantilever slab
    placeBox(mbStone, 0, baseY - 0.06, bDepth * 0.42, w + 0.36, 0.12, bDepth, shadeColor(colors.trim, 0.96));
    // Brackets underneath slab
    for (const bx of [-w * 0.36, w * 0.36]) {
      placeBox(mbStone, bx, baseY - 0.22, bDepth * 0.28, 0.14, 0.22, bDepth * 0.58, shadeColor(colors.trim, 0.88));
    }
    // Top and bottom iron rails
    placeBox(mbIron, 0, baseY + railH, bDepth * 0.88, w + 0.32, 0.055, 0.055, colors.iron);
    placeBox(mbIron, 0, baseY + 0.12, bDepth * 0.88, w + 0.32, 0.045, 0.045, colors.iron);
    // Side return rails
    for (const sx of [-1, 1]) {
      const rx = sx * (w * 0.5 + 0.13);
      placeBox(mbIron, rx, baseY + railH, bDepth * 0.44, 0.055, 0.055, bDepth * 0.88, colors.iron);
      placeBox(mbIron, rx, baseY + 0.12, bDepth * 0.44, 0.045, 0.045, bDepth * 0.88, colors.iron);
      placeBox(mbIron, rx, baseY + railH * 0.5, bDepth * 0.88, 0.055, railH, 0.055, colors.iron);
    }
    // Front balusters
    const nBal = Math.max(3, Math.round(w * 1.8));
    for (let i = 0; i <= nBal; i++) {
      const u = -w * 0.5 + (i / nBal) * w;
      placeBox(mbIron, u, baseY + railH * 0.5 + 0.05, bDepth * 0.88, 0.036, railH - 0.1, 0.036, colors.iron);
    }
  }
}

/**
 * Builds a stepped multi-story Providencia building bay with recessed glazing,
 * balconies, pilasters, and ground-floor cornice bands.
 */
function addSteppedBuildingVolume(pools, spec, colors, skipSouthPortal = false) {
  const { x0, x1, z0, z1, yBase, stories, storyH, wallColor, trimColor, accentColor } = spec;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const wx = x1 - x0;
  const dz = z1 - z0;
  const totalH = stories * storyH;
  const mbWall = pools.facade.get(1600);
  const mbTrim = pools.stone.get(1200);
  const mbWood = pools.wood.get(600);

  // If this volume contains the hollow entrance_main portal on +Z (X in [-2.2, 2.2], Y in [0.16, 4.56], Z in [18.8, 26.0]),
  // build left wing, right wing, upper floors above portal, and rear solid mass so portal stays 100% hollow!
  if (skipSouthPortal) {
    const portalHalfW = 2.2;
    const portalTopY = 4.56;
    const portalBackZ = 18.8;
    const frontH = portalTopY - yBase;

    // Left front wing
    const leftW = -portalHalfW - x0;
    if (leftW > 0.2) {
      mbWall.addBox(x0 + leftW * 0.5, yBase + frontH * 0.5, (portalBackZ + z1) * 0.5, leftW, frontH, z1 - portalBackZ, wallColor);
    }
    // Right front wing
    const rightW = x1 - portalHalfW;
    if (rightW > 0.2) {
      mbWall.addBox(portalHalfW + rightW * 0.5, yBase + frontH * 0.5, (portalBackZ + z1) * 0.5, rightW, frontH, z1 - portalBackZ, wallColor);
    }
    // Rear mass behind the hollow vestibule
    const rearD = portalBackZ - z0;
    if (rearD > 0.2) {
      mbWall.addBox(cx, yBase + frontH * 0.5, z0 + rearD * 0.5, wx, frontH, rearD, wallColor);
    }
    // Upper mass strictly ABOVE portalTopY
    const upperH = yBase + totalH - portalTopY;
    if (upperH > 0.2) {
      mbWall.addBox(cx, portalTopY + upperH * 0.5, cz, wx, upperH, dz, wallColor);
    }
    // Parota wood accent fins flanking upper portal bay
    for (let k = 0; k < 7; k++) {
      const fx = -2.0 + (k / 6) * 4.0;
      mbWood.addBox(fx, portalTopY + 1.0, z1 + 0.08, 0.09, 1.5, 0.22, colors.parota);
    }
  } else {
    mbWall.addBox(cx, yBase + totalH * 0.5, cz, wx, totalH, dz, wallColor);
  }

  // Ground-floor dark cantera / basalt plinth band (skipped across entrance_main opening on +Z)
  if (skipSouthPortal) {
    const leftW = -2.2 - x0;
    if (leftW > 0.2) {
      mbTrim.addBox(x0 + leftW * 0.5, yBase + 0.45, z1 + 0.04, leftW, 0.9, 0.14, shadeColor(colors.basalt, 1.05));
    }
    const rightW = x1 - 2.2;
    if (rightW > 0.2) {
      mbTrim.addBox(2.2 + rightW * 0.5, yBase + 0.45, z1 + 0.04, rightW, 0.9, 0.14, shadeColor(colors.basalt, 1.05));
    }
  } else {
    mbTrim.addBox(cx, yBase + 0.45, z1 + 0.04, wx + 0.08, 0.9, 0.12, shadeColor(colors.basalt, 1.05));
  }
  mbTrim.addBox(cx, yBase + 0.45, z0 - 0.04, wx + 0.08, 0.9, 0.12, shadeColor(colors.basalt, 1.05));

  // Inter-story stringcourse moldings
  for (let s = 1; s <= stories; s++) {
    const sy = yBase + s * storyH;
    // Skip lowest stringcourse if it would cut across the 4.4m portal opening
    if (skipSouthPortal && sy < 4.6) continue;
    mbTrim.addCorniceProfile(cx, sy - 0.18, cz, wx, 0.24, null, trimColor, {
      height: 0.24,
      wrapRect: [wx + 0.06, dz + 0.06],
    });
  }

  // Accent vertical pilasters along +Z and -Z facades
  const nBaysX = Math.max(2, Math.round(wx / 4.2));
  const bayW = wx / nBaysX;
  for (let i = 0; i <= nBaysX; i++) {
    const px = x0 + i * bayW;
    if (skipSouthPortal && Math.abs(px) < 2.35) continue;
    mbTrim.addBox(px, yBase + totalH * 0.5, z1 + 0.07, 0.24, totalH, 0.16, shadeColor(trimColor, 0.96));
    mbTrim.addBox(px, yBase + totalH * 0.5, z0 - 0.07, 0.24, totalH, 0.16, shadeColor(trimColor, 0.96));
  }

  // Subtle jade/ochre horizontal retail awning on ground floor
  if (spec.awnings) {
    for (let i = 0; i < nBaysX; i++) {
      const bx = x0 + (i + 0.5) * bayW;
      if (skipSouthPortal && Math.abs(bx) < 3.0) continue;
      const awnZ = spec.awningSide === "-Z" ? z0 - 0.58 : z1 + 0.58;
      mbWood.addBox(bx, yBase + 3.45, awnZ, bayW * 0.72, 0.12, 1.15, accentColor);
      // Warm fascia trim
      pools.iron.get(80).addBox(bx, yBase + 3.42, spec.awningSide === "-Z" ? z0 - 1.14 : z1 + 1.14, bayW * 0.72, 0.16, 0.06, colors.iron);
    }
  }

  // Windows on +Z and -Z facades
  for (let s = 0; s < stories; s++) {
    const wy = yBase + s * storyH + storyH * 0.54;
    const isGround = s === 0;
    const winW = isGround ? Math.min(2.6, bayW * 0.68) : Math.min(2.05, bayW * 0.56);
    const winH = isGround ? Math.min(2.6, storyH * 0.68) : Math.min(2.05, storyH * 0.58);
    for (let i = 0; i < nBaysX; i++) {
      const bx = x0 + (i + 0.5) * bayW;
      const lit = (s * 7 + i * 3 + Math.round(cx)) % 3 === 0;
      const hasBalcony = !isGround && i % 2 === 0;
      if (!(skipSouthPortal && isGround && Math.abs(bx) < 3.2)) {
        addRecessedWindow(pools, bx, wy, z1, winW, winH, "+Z", colors, {
          lit,
          balcony: hasBalcony,
        });
      }
      addRecessedWindow(pools, bx, wy, z0, winW, winH, "-Z", colors, {
        lit: !lit && (i % 2 === 0),
        balcony: !isGround && s % 2 === 1 && i % 2 === 1,
      });
    }
  }

  // Windows on +X and -X side facades
  const nBaysZ = Math.max(2, Math.round(dz / 4.8));
  const bayD = dz / nBaysZ;
  for (let s = 0; s < stories; s++) {
    const wy = yBase + s * storyH + storyH * 0.54;
    const winW = Math.min(1.9, bayD * 0.52);
    const winH = Math.min(1.9, storyH * 0.54);
    for (let j = 0; j < nBaysZ; j++) {
      const bz = z0 + (j + 0.5) * bayD;
      const lit = (s + j) % 3 === 1;
      addRecessedWindow(pools, x0, wy, bz, winW, winH, "-X", colors, { lit, balcony: false });
      addRecessedWindow(pools, x1, wy, bz, winW, winH, "+X", colors, { lit: !lit, balcony: false });
    }
  }
}

/**
 * Adds a sculpted sidewalk streetlamp standard with double curved arms and warm amber OLED luminaires.
 */
function addStreetlamp(pools, x, y0, z, rotYaw, colors) {
  const mbIron = pools.iron.get(600);
  const mbWarm = pools.warm.get(200);
  const shaftH = 5.4;
  // Flared cast-iron pedestal base
  mbIron.addLathe(
    x, y0, z,
    [
      [0.24, 0.0],
      [0.22, 0.25],
      [0.16, 0.42],
      [0.15, 0.85],
      [0.11, 1.05],
      [0.09, 1.25],
    ],
    10,
    colors.iron,
    { groundY: 0.0 }
  );
  // Tapered fluted shaft
  mbIron.addCylinder(x, y0 + 1.22, z, 0.088, 0.062, shaftH - 1.22, 10, colors.iron, { flutes: 6, groundY: 0.0 });
  // Decorative finial cap
  mbIron.addSphere(x, y0 + shaftH + 0.14, z, 0.11, 0.14, 0.11, 6, 8, colors.bronze);

  // Double curved bracket arms
  const c = Math.cos(rotYaw);
  const s = Math.sin(rotYaw);
  const armSpan = 1.25;
  for (const side of [-1, 1]) {
    const pts = [
      [x, y0 + shaftH - 0.55, z],
      [x + c * side * 0.45, y0 + shaftH + 0.05, z - s * side * 0.45],
      [x + c * side * armSpan, y0 + shaftH + 0.22, z - s * side * armSpan],
      [x + c * side * armSpan, y0 + shaftH + 0.04, z - s * side * armSpan],
    ];
    mbIron.addTube(pts, 0.036, 6, colors.iron);
    const lx = x + c * side * armSpan;
    const lz = z - s * side * armSpan;
    // Hood
    mbIron.addCylinder(lx, y0 + shaftH - 0.02, lz, 0.24, 0.10, 0.12, 8, colors.bronze);
    // Warm amber OLED globe
    mbWarm.addSphere(lx, y0 + shaftH - 0.12, lz, 0.15, 0.10, 0.15, 6, 8, colors.amber);
  }
}

/**
 * Adds a short warm-lit pedestrian bollard.
 */
function addBollard(pools, x, y0, z, colors) {
  const mbIron = pools.iron.get(180);
  const mbWarm = pools.warm.get(100);
  mbIron.addCylinder(x, y0, z, 0.105, 0.095, 0.72, 10, colors.iron, { groundY: 0.0 });
  mbWarm.addCylinder(x, y0 + 0.72, z, 0.092, 0.092, 0.10, 10, colors.amber);
  mbIron.addCylinder(x, y0 + 0.82, z, 0.10, 0.08, 0.08, 10, colors.bronze);
}

/**
 * Adds a parota-wood slatted street bench with cast-iron legs and armrests.
 */
function addBench(pools, x, y0, z, yaw, colors) {
  const mbIron = pools.iron.get(180);
  const mbWood = pools.wood.get(180);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];

  // Three cast-iron frame legs
  for (const lx of [-0.78, 0, 0.78]) {
    const pFoot = xf(lx, 0.22, 0);
    mbIron.addBox(pFoot[0], pFoot[1], pFoot[2], 0.08, 0.44, 0.56, colors.iron, { yaw });
    const pBack = xf(lx, 0.62, -0.24);
    mbIron.addBox(pBack[0], pBack[1], pBack[2], 0.07, 0.46, 0.07, colors.iron, { yaw });
    const pArm = xf(lx, 0.56, 0.02);
    mbIron.addBox(pArm[0], pArm[1], pArm[2], 0.07, 0.05, 0.46, colors.bronze, { yaw });
  }
  // Seat slats
  for (let i = 0; i < 4; i++) {
    const lz = -0.18 + i * 0.125;
    const p = xf(0, 0.46, lz);
    mbWood.addBox(p[0], p[1], p[2], 1.86, 0.045, 0.095, shadeColor(colors.parota, 0.94 + i * 0.03), { yaw });
  }
  // Backrest slats
  for (let i = 0; i < 3; i++) {
    const p = xf(0, 0.62 + i * 0.115, -0.22);
    mbWood.addBox(p[0], p[1], p[2], 1.86, 0.085, 0.042, shadeColor(colors.parota, 0.96 + i * 0.02), { yaw });
  }
}

function buildC130() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C130_Providencia_Av_Americas_Punto_Sao_Paulo");

  // Warm Zero-Blue Guadalajara PBR Materials
  const matAsphaltBasalt = scene.addMaterial("Asfalto_Basalto_Americas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matTravertine = scene.addMaterial("Travertino_Cantera_Providencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matFacade = scene.addMaterial("Fachadas_Punto_Sao_Paulo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matParotaTerra = scene.addMaterial("Parota_Teja_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matBronzeIron = scene.addMaterial("Bronce_Herreria_Americas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Comercial", {
    baseColorFactor: [0.38, 0.31, 0.23, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.97, 0.58, 0.14],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json (strictly zero-blue / zero-cyan)
  const colors = {
    asphalt: hexToLinear("#34302C"),
    basalt: hexToLinear("#524D47"),
    concrete: hexToLinear("#DCD6CC"),
    travertine: hexToLinear("#A69B8D"),
    sandstone: hexToLinear("#C9B8A3"),
    ivory: hexToLinear("#ECE6DC"),
    terracotta: hexToLinear("#B75A3A"),
    ochre: hexToLinear("#D8914E"),
    parota: hexToLinear("#7B4E2D"),
    bronze: hexToLinear("#8F6A44"),
    iron: hexToLinear("#36312C"),
    jade: hexToLinear("#2D6A4F"),
    foliage: hexToLinear("#3F7652"),
    primavera: hexToLinear("#E6A82E"),
    jacaranda: hexToLinear("#9B6A8E"), // warm plum-jacaranda (R > B, zero cool-blue)
    soil: hexToLinear("#4A3A2E"),
    tactileYellow: hexToLinear("#E8A438"),
    amber: hexToLinear("#FFB74D"),
    orange: hexToLinear("#FF6B00"),
    glass: hexToLinear("#524335"),
    trim: hexToLinear("#DCD6CC"),
  };

  // Spatial dimensions matching WORK_QUEUE.json (68m X x 18m Y x 92m Z):
  //   Parcel X: [-34.0, +34.0] (68.0m)
  //   Parcel Z: [-46.0, +46.0] (92.0m)
  //   Av. Americas carriageway (+Z): Z in [+34.0, +46.0]
  //   South block sidewalk (banqueta): X in [-31.0, +31.0], Z in [+5.0, +34.0], Y = 0.160m
  //   South facade block: X in [-27.5, +27.5], Z in [+9.0, +26.0], main +Z facade at Z = +26.0
  //     -> entrance_main at (localX: 0, localZ: +26.0), width 4.4m, height 4.4m, hollowDepth 7.2m
  //   Central pedestrian paseo / lane: Z in [-5.0, +5.0]
  //   North block sidewalk (banqueta): X in [-31.0, +31.0], Z in [-38.0, -5.0], Y = 0.160m
  //   North facade block: X in [-27.5, +27.5], Z in [-32.0, -9.0]
  //   Calle Sao Paulo carriageway (-Z): Z in [-46.0, -38.0]
  const BANQUETA_Y = 0.16;
  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (base asphalt Y=0.000 + 0.16m banquetas + beveled curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphaltBasalt, "americas_asphalt");
    const poolWalk = createPrimPool(grp, matTravertine, "banqueta_016m");
    const poolMark = createPrimPool(grp, matFacade, "crosswalks_markings");

    // Continuous asphalt ground base strictly resting at Y = 0.0000m
    poolRoad.get(64).addBox(0, 0.006, 0, 68.0, 0.012, 92.0, colors.asphalt, { groundY: 0.0 });

    // Subtle crowned Av. Americas (+Z) carriageway surface patch
    addParametricPatch(
      poolRoad,
      68,
      12,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 34.0 + v * 12.0;
        const crown = 0.022 * Math.sin(v * Math.PI);
        return [x, 0.012 + crown, z];
      },
      (u, v) => ((v > 0.48 && v < 0.52) ? shadeColor(colors.basalt, 0.90) : colors.asphalt),
      { groundY: 0.0, uvScaleU: 16, uvScaleV: 3 }
    );

    // Subtle crowned Calle Sao Paulo (-Z) carriageway surface patch
    addParametricPatch(
      poolRoad,
      68,
      8,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -46.0 + v * 8.0;
        const crown = 0.018 * Math.sin(v * Math.PI);
        return [x, 0.012 + crown, z];
      },
      colors.asphalt,
      { groundY: 0.0, uvScaleU: 16, uvScaleV: 2 }
    );

    // Crosswalks & warm amber dashed lane dividers on Av. Americas (+Z)
    const mbMk = poolMark.get(2000);
    for (const cx of [-28.0, 28.0]) {
      for (let k = 0; k < 7; k++) {
        mbMk.addBox(cx, 0.036, 35.6 + k * 1.35, 3.2, 0.012, 0.62, colors.ivory, { groundY: 0.0 });
      }
    }
    for (let i = -5; i <= 5; i++) {
      mbMk.addBox(i * 4.8, 0.038, 40.0, 2.6, 0.012, 0.16, colors.amber, { groundY: 0.0 });
    }
    // Crosswalks on Calle Sao Paulo (-Z)
    for (const cx of [-28.0, 28.0]) {
      for (let k = 0; k < 5; k++) {
        mbMk.addBox(cx, 0.032, -44.6 + k * 1.35, 2.8, 0.012, 0.56, colors.ivory, { groundY: 0.0 });
      }
    }
    // Central Paseo cobblestone / recinto shared-street median
    addParametricPatch(
      poolRoad,
      60,
      10,
      (u, v) => {
        const x = -31.0 + u * 62.0;
        const z = -5.0 + v * 10.0;
        const cobble = 0.010 * Math.abs(Math.sin(u * Math.PI * 60) * Math.sin(v * Math.PI * 10));
        return [x, 0.018 + cobble, z];
      },
      (u, v) => ((Math.floor(u * 60) + Math.floor(v * 10)) % 2 === 0 ? colors.basalt : shadeColor(colors.travertine, 0.62)),
      { groundY: 0.0, uvScaleU: 15, uvScaleV: 2.5 }
    );

    // Raised 0.160m South Block Banqueta (X in [-31, 31], Z in [+5, +34])
    const mbWk = poolWalk.get(4000);
    mbWk.addBox(0, BANQUETA_Y * 0.5, 19.5, 62.0, BANQUETA_Y, 29.0, colors.concrete, { groundY: 0.0 });
    // Raised 0.160m North Block Banqueta (X in [-31, 31], Z in [-38, -5])
    mbWk.addBox(0, BANQUETA_Y * 0.5, -21.5, 62.0, BANQUETA_Y, 33.0, colors.concrete, { groundY: 0.0 });

    // Subtle travertine paver banding along South Av. Americas promenade
    for (let x = -28; x <= 28; x += 4) {
      mbWk.addBox(x, BANQUETA_Y + 0.004, 30.0, 0.18, 0.008, 7.2, shadeColor(colors.travertine, 0.92), { groundY: 0.0 });
    }
    // Central pedestrian plaza runner leading straight to entrance_main
    mbWk.addBox(0, BANQUETA_Y + 0.005, 30.0, 6.4, 0.010, 7.8, shadeColor(colors.sandstone, 1.02), { groundY: 0.0 });
    for (const sx of [-3.35, 3.35]) {
      mbWk.addBox(sx, BANQUETA_Y + 0.006, 30.0, 0.30, 0.012, 7.8, colors.basalt, { groundY: 0.0 });
    }

    // Beveled Curbs around South Block (leaving gaps for corner ramps & side driveway aprons)
    addBeveledCurbRun(mbWk, -26.5, 34.0, 26.5, 34.0, 0.28, BANQUETA_Y + 0.015, colors.travertine);
    addBeveledCurbRun(mbWk, -26.5, 5.0, 26.5, 5.0, 0.28, BANQUETA_Y + 0.015, colors.travertine);
    for (const sx of [-31.0, 31.0]) {
      addBeveledCurbRun(mbWk, sx, 9.5, sx, 16.0, 0.28, BANQUETA_Y + 0.015, colors.travertine);
      addBeveledCurbRun(mbWk, sx, 22.0, sx, 29.5, 0.28, BANQUETA_Y + 0.015, colors.travertine);
    }

    // Beveled Curbs around North Block
    addBeveledCurbRun(mbWk, -26.5, -38.0, 26.5, -38.0, 0.28, BANQUETA_Y + 0.015, colors.travertine);
    addBeveledCurbRun(mbWk, -26.5, -5.0, 26.5, -5.0, 0.28, BANQUETA_Y + 0.015, colors.travertine);
    for (const sx of [-31.0, 31.0]) {
      addBeveledCurbRun(mbWk, sx, -33.5, sx, -24.5, 0.28, BANQUETA_Y + 0.015, colors.travertine);
      addBeveledCurbRun(mbWk, sx, -18.5, sx, -9.5, 0.28, BANQUETA_Y + 0.015, colors.travertine);
    }

    const idx = scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index });
    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", idx);
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matTravertine, "ramp_concrete");
    const poolTactile = createPrimPool(grp, matFacade, "ramp_tactile_domes");

    const corners = [
      // South block corners facing +Z / -Z
      { x: -28.6, z: 33.4, dirZ: 1 },
      { x: 28.6, z: 33.4, dirZ: 1 },
      { x: -28.6, z: 5.6, dirZ: -1 },
      { x: 28.6, z: 5.6, dirZ: -1 },
      // North block corners
      { x: -28.6, z: -37.4, dirZ: -1 },
      { x: 28.6, z: -37.4, dirZ: -1 },
      { x: -28.6, z: -5.6, dirZ: 1 },
      { x: 28.6, z: -5.6, dirZ: 1 },
      // Mid-block paseo crossing ramps
      { x: 0.0, z: 5.6, dirZ: -1 },
      { x: 0.0, z: -5.6, dirZ: 1 },
    ];

    for (const c of corners) {
      const mbC = poolConc.get(80);
      const mbT = poolTactile.get(400);
      const w = 2.6;
      const d = 1.65;
      const zIn = c.z - c.dirZ * (d * 0.5);
      const zOut = c.z + c.dirZ * (d * 0.5);
      // Sloped concrete ramp surface
      mbC.addFlatQuad(
        [c.x - w * 0.5, BANQUETA_Y + 0.008, zIn],
        [c.x + w * 0.5, BANQUETA_Y + 0.008, zIn],
        [c.x + w * 0.5, 0.020, zOut],
        [c.x - w * 0.5, 0.020, zOut],
        colors.sandstone,
        { groundY: 0.0 }
      );
      // Flared curb wings
      for (const sx of [-1, 1]) {
        const xEdge = c.x + sx * (w * 0.5);
        const xFlare = xEdge + sx * 0.65;
        mbC.addFlatQuad(
          [xEdge, BANQUETA_Y + 0.008, zIn],
          [xFlare, BANQUETA_Y + 0.008, zIn],
          [xFlare, BANQUETA_Y + 0.008, zOut],
          [xEdge, 0.020, zOut],
          shadeColor(colors.travertine, 0.94),
          { groundY: 0.0 }
        );
      }
      // Yellow tactile warning strip pad + truncated dome bumps
      const padZ = c.z + c.dirZ * 0.16;
      const padY = 0.088;
      mbT.addBox(c.x, padY, padZ, w - 0.18, 0.024, 0.68, colors.tactileYellow, { groundY: 0.0 });
      for (let r = 0; r < 2; r++) {
        const dz = padZ + (r === 0 ? -0.14 : 0.14);
        for (let col = 0; col < 7; col++) {
          const dx = c.x - (w * 0.5 - 0.28) + (col / 6) * (w - 0.56);
          mbT.addCylinder(dx, padY + 0.012, dz, 0.036, 0.022, 0.022, 5, shadeColor(colors.amber, 1.02));
        }
      }
    }

    const idx = scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index });
    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", idx);
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matAsphaltBasalt, "driveway_aprons");
    const poolTrim = createPrimPool(grp, matTravertine, "driveway_curbs");
    const poolIron = createPrimPool(grp, matBronzeIron, "driveway_gates");

    const aprons = [
      { xEdge: -31.0, sign: -1, zCenter: 19.0, width: 5.6 },
      { xEdge: 31.0, sign: 1, zCenter: 19.0, width: 5.6 },
      { xEdge: -31.0, sign: -1, zCenter: -21.5, width: 5.6 },
      { xEdge: 31.0, sign: 1, zCenter: -21.5, width: 5.6 },
    ];

    for (const a of aprons) {
      const mbA = poolApron.get(200);
      const mbT = poolTrim.get(200);
      const mbI = poolIron.get(300);
      const xOut = a.xEdge + a.sign * 0.05;
      const xIn = a.xEdge - a.sign * 2.6;
      const z0 = a.zCenter - a.width * 0.5;
      const z1 = a.zCenter + a.width * 0.5;

      // Sloped recessed basalt apron cutting from banqueta to side lane
      mbA.addFlatQuad(
        [xIn, BANQUETA_Y + 0.008, z0],
        [xIn, BANQUETA_Y + 0.008, z1],
        [xOut, 0.024, z1],
        [xOut, 0.024, z0],
        shadeColor(colors.basalt, 0.92),
        { groundY: 0.0 }
      );
      // Apron paver bands
      for (let i = 0; i < 4; i++) {
        const px = xIn + (xOut - xIn) * ((i + 0.5) / 4);
        const py = BANQUETA_Y * (1 - (i + 0.5) / 4) + 0.03 * ((i + 0.5) / 4);
        mbT.addBox(px, py, a.zCenter, 0.14, 0.018, a.width - 0.15, colors.travertine);
      }
      // Side cheek curbs
      for (const sz of [z0 - 0.14, z1 + 0.14]) {
        mbT.addBox((xIn + xOut) * 0.5, BANQUETA_Y * 0.58, sz, Math.abs(xOut - xIn), BANQUETA_Y * 1.16, 0.28, colors.concrete);
      }
      // Protective wheel bollards flanking driveway entry
      for (const sz of [z0 - 0.35, z1 + 0.35]) {
        mbI.addCylinder(a.xEdge - a.sign * 0.55, BANQUETA_Y, sz, 0.09, 0.085, 0.85, 8, colors.orange);
      }
      // Slatted bronze parking garage gate frame slightly inset toward building edge
      const gx = a.xEdge - a.sign * 3.45;
      mbI.addBox(gx, BANQUETA_Y + 1.45, a.zCenter, 0.14, 2.9, a.width - 0.6, colors.iron);
      for (let b = 0; b < 8; b++) {
        const gy = BANQUETA_Y + 0.32 + b * 0.32;
        mbI.addBox(gx + a.sign * 0.08, gy, a.zCenter, 0.06, 0.07, a.width - 0.72, colors.bronze);
      }
    }

    const idx = scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index });
    nodeMap.set("Recessed_Driveway_Aprons", idx);
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (strictly inside sidewalk/paseo!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolCurb = createPrimPool(grp, matTravertine, "treepit_curbs");
    const poolSoil = createPrimPool(grp, matAsphaltBasalt, "treepit_soil");
    const poolTrees = createPrimPool(grp, matBotanical, "treepit_trees");
    const poolGrate = createPrimPool(grp, matBronzeIron, "treepit_grates");

    const treeSpots = [
      // Av. Americas (+Z) South Banqueta tree pits (well clear of entrance_main X in [-2.2, +2.2])
      { x: -22.5, z: 31.2, species: "jacaranda", h: 7.4, seed: 1301 },
      { x: -14.5, z: 31.2, species: "primavera", h: 6.9, seed: 1302 },
      { x: -7.5, z: 31.2, species: "ficus", h: 6.4, seed: 1303 },
      { x: 7.5, z: 31.2, species: "ficus", h: 6.6, seed: 1304 },
      { x: 14.5, z: 31.2, species: "jacaranda", h: 7.5, seed: 1305 },
      { x: 22.5, z: 31.2, species: "primavera", h: 7.1, seed: 1306 },
      // Central Pedestrian Paseo planter pits (along South & North curbs, off asphalt!)
      { x: -19.0, z: 6.9, species: "primavera", h: 6.8, seed: 1307 },
      { x: 0.0, z: 6.9, species: "jacaranda", h: 7.0, seed: 1308 },
      { x: 19.0, z: 6.9, species: "primavera", h: 6.9, seed: 1309 },
      { x: -19.0, z: -6.9, species: "jacaranda", h: 7.1, seed: 1310 },
      { x: 0.0, z: -6.9, species: "ficus", h: 6.6, seed: 1311 },
      { x: 19.0, z: -6.9, species: "jacaranda", h: 7.2, seed: 1312 },
      // Calle Sao Paulo (-Z) North Banqueta tree pits
      { x: -20.5, z: -35.2, species: "primavera", h: 7.2, seed: 1313 },
      { x: -10.5, z: -35.2, species: "jacaranda", h: 7.5, seed: 1314 },
      { x: 10.5, z: -35.2, species: "primavera", h: 7.0, seed: 1315 },
      { x: 20.5, z: -35.2, species: "jacaranda", h: 7.3, seed: 1316 },
    ];

    for (const t of treeSpots) {
      const pitS = 2.4;
      const mbCb = poolCurb.get(160);
      const mbSl = poolSoil.get(40);
      const mbGr = poolGrate.get(180);
      const mbTr = poolTrees.get(3200);

      // Raised cantera border curb around tree pit
      const half = pitS * 0.5;
      mbCb.addBox(t.x, BANQUETA_Y + 0.07, t.z + half - 0.10, pitS, 0.14, 0.20, colors.travertine);
      mbCb.addBox(t.x, BANQUETA_Y + 0.07, t.z - half + 0.10, pitS, 0.14, 0.20, colors.travertine);
      mbCb.addBox(t.x - half + 0.10, BANQUETA_Y + 0.07, t.z, 0.20, 0.14, pitS - 0.40, colors.travertine);
      mbCb.addBox(t.x + half - 0.10, BANQUETA_Y + 0.07, t.z, 0.20, 0.14, pitS - 0.40, colors.travertine);

      // Dark soil/mulch bed inside pit
      mbSl.addBox(t.x, BANQUETA_Y + 0.025, t.z, pitS - 0.42, 0.05, pitS - 0.42, colors.soil);

      // Cast-iron perimeter tree grate slats
      for (const gx of [-0.72, -0.48, 0.48, 0.72]) {
        mbGr.addBox(t.x + gx, BANQUETA_Y + 0.058, t.z, 0.055, 0.02, pitS - 0.44, colors.iron);
      }

      const canopyCol =
        t.species === "jacaranda"
          ? colors.jacaranda
          : t.species === "primavera"
            ? colors.primavera
            : colors.foliage;

      mbTr.addTreeCluster(t.x, BANQUETA_Y + 0.04, t.z, 1, 0.0, t.h, colors.soil, canopyCol, {
        seed: t.seed,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: 0.0,
      });
    }

    const idx = scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index });
    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", idx);
  }

  // =========================================================================
  // 5. entrance_main (TRUE OPEN walkable portal on +Z Av. Americas facade at Z = +26.0)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbStone = grp.addPrimitive(matTravertine, "entrance_main_stone");
    const mbWood = grp.addPrimitive(matParotaTerra, "entrance_main_parota");
    const mbIron = grp.addPrimitive(matBronzeIron, "entrance_main_bronze");
    const mbGlass = grp.addPrimitive(matWarmGlass, "entrance_main_glass");
    const mbWarm = grp.addPrimitive(matWarmOled, "entrance_main_oled");

    // Portal opening: X in [-2.2, +2.2] (4.4m wide), Y in [0.16, 4.56] (4.4m tall), Z from +26.0 to +18.8 (7.2m deep)
    const zFront = 26.0;
    const zBack = 18.8;
    const zMid = (zFront + zBack) * 0.5;
    const depth = zFront - zBack;
    const openW = 4.4;
    const openH = 4.4;
    const yFloor = BANQUETA_Y;
    const yCeil = yFloor + openH;

    // Walkable travertine vestibule floor slab (sits flush at banqueta level Y=0.16)
    mbStone.addBox(0, yFloor - 0.04, zMid + 0.4, openW + 0.8, 0.08, depth + 0.8, shadeColor(colors.ivory, 0.98));
    // Sculpted bronze welcome threshold strip flush with floor
    mbIron.addBox(0, yFloor + 0.004, zFront, openW + 0.1, 0.01, 0.36, colors.bronze);

    // Side vestibule walls (hollow interior lining)
    for (const sx of [-1, 1]) {
      mbStone.addBox(sx * (openW * 0.5 + 0.12), yFloor + openH * 0.5, zMid, 0.24, openH, depth, shadeColor(colors.concrete, 0.96));
      // Vertical parota wood acoustic slats lining the vestibule interior
      for (let i = 0; i < 12; i++) {
        const sz = zBack + 0.45 + (i / 11) * (depth - 0.9);
        mbWood.addBox(sx * (openW * 0.5 - 0.04), yFloor + openH * 0.5, sz, 0.07, openH - 0.3, 0.16, colors.parota);
      }
      // Sculpted outer cantera jamb pilasters
      mbStone.addBox(sx * (openW * 0.5 + 0.32), yFloor + openH * 0.5, zFront + 0.22, 0.64, openH, 0.54, colors.sandstone);
      mbStone.addBox(sx * (openW * 0.5 + 0.32), yFloor + 0.32, zFront + 0.26, 0.78, 0.64, 0.64, colors.basalt);
    }

    // Vestibule ceiling + wood soffit ribs + recessed warm amber OLED coves
    mbStone.addBox(0, yCeil + 0.12, zMid, openW + 0.8, 0.24, depth, shadeColor(colors.ivory, 0.92));
    for (let i = 0; i < 8; i++) {
      const rz = zBack + 0.5 + (i / 7) * (depth - 1.0);
      mbWood.addBox(0, yCeil - 0.08, rz, openW - 0.1, 0.14, 0.18, colors.parota);
    }
    for (const sx of [-1.45, 1.45]) {
      mbWarm.addBox(sx, yCeil - 0.03, zMid, 0.16, 0.05, depth - 1.2, colors.amber);
    }

    // Proud sculpted marquee canopy projecting onto Av. Americas promenade
    mbIron.addBox(0, yCeil + 0.22, zFront + 1.15, openW + 1.9, 0.28, 2.35, colors.iron);
    mbWood.addBox(0, yCeil + 0.05, zFront + 1.15, openW + 1.5, 0.08, 2.05, colors.parota);
    mbWarm.addBox(0, yCeil + 0.03, zFront + 2.05, openW + 0.6, 0.06, 0.18, colors.amber);
    // Warm amber vertical brand blade accent
    mbIron.addBox(0, yCeil + 0.58, zFront + 2.26, openW * 0.72, 0.42, 0.10, colors.jade);
    mbWarm.addBox(0, yCeil + 0.58, zFront + 2.32, openW * 0.54, 0.14, 0.04, colors.amber);
    // Tension tie-rods holding canopy
    for (const sx of [-2.4, 2.4]) {
      mbIron.addTube(
        [[sx, yCeil + 0.34, zFront + 1.95], [sx, yCeil + 1.55, zFront + 0.12]],
        0.032,
        6,
        colors.bronze
      );
    }

    // Rear recessed lobby wall at Z = 18.8 with warm backlit transom glazing
    mbStone.addBox(0, yFloor + openH * 0.5, zBack - 0.16, openW + 0.5, openH, 0.32, colors.travertine);
    mbGlass.addBox(0, yFloor + 2.1, zBack + 0.04, openW - 0.8, 3.2, 0.08, colors.glass);
    mbIron.addBox(0, yFloor + 2.1, zBack + 0.08, 0.10, 3.2, 0.08, colors.bronze);
    mbWarm.addBox(0, yFloor + 3.85, zBack + 0.08, openW - 0.9, 0.14, 0.06, colors.amber);

    // Interior lobby bench & planter (positioned along side wall so central walkway remains clear!)
    mbWood.addBox(-1.72, yFloor + 0.45, zMid + 0.4, 0.52, 0.08, 2.2, colors.parota);
    mbIron.addBox(-1.72, yFloor + 0.21, zMid - 0.4, 0.46, 0.42, 0.10, colors.iron);
    mbIron.addBox(-1.72, yFloor + 0.21, zMid + 1.2, 0.46, 0.42, 0.10, colors.iron);
    mbStone.addBox(1.70, yFloor + 0.36, zBack + 1.2, 0.68, 0.72, 0.68, colors.sandstone);

    const idx = scene.addNode({ name: "entrance_main", mesh: grp.index });
    nodeMap.set("entrance_main", idx);
  }

  // =========================================================================
  // 6. North_Facade_Block_Stepped & South_Facade_Block_Stepped
  // =========================================================================
  const sharedFacadePools = (grp) => ({
    facade: createPrimPool(grp, matFacade, `${grp.index}_facade`),
    stone: createPrimPool(grp, matTravertine, `${grp.index}_stone`),
    wood: createPrimPool(grp, matParotaTerra, `${grp.index}_wood`),
    iron: createPrimPool(grp, matBronzeIron, `${grp.index}_iron`),
    glass: createPrimPool(grp, matWarmGlass, `${grp.index}_glass`),
    warm: createPrimPool(grp, matWarmOled, `${grp.index}_warm`),
  });

  // South_Facade_Block_Stepped (faces +Z Av. Americas, main facade at Z = +26.0)
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const pools = sharedFacadePools(grp);
    const southBays = [
      // West wing: 3 stories
      {
        x0: -27.5, x1: -11.5, z0: 9.0, z1: 26.0,
        yBase: BANQUETA_Y, stories: 3, storyH: 3.45,
        wallColor: colors.ivory, trimColor: colors.travertine, accentColor: colors.jade,
        awnings: true, awningSide: "+Z",
      },
      // Center Punto Sao Paulo tower bay: 4 stories (contains hollow entrance_main at X in [-2.2, 2.2])
      {
        x0: -11.5, x1: 11.5, z0: 9.0, z1: 26.0,
        yBase: BANQUETA_Y, stories: 4, storyH: 3.50,
        wallColor: colors.concrete, trimColor: colors.sandstone, accentColor: colors.ochre,
        awnings: true, awningSide: "+Z",
        skipPortal: true,
      },
      // East corner wing: 2 stories stepped down
      {
        x0: 11.5, x1: 27.5, z0: 9.0, z1: 26.0,
        yBase: BANQUETA_Y, stories: 2, storyH: 3.65,
        wallColor: shadeColor(colors.sandstone, 1.04), trimColor: colors.ivory, accentColor: colors.jade,
        awnings: true, awningSide: "+Z",
      },
    ];
    for (const bay of southBays) {
      addSteppedBuildingVolume(pools, bay, colors, Boolean(bay.skipPortal));
    }
    const idx = scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index });
    nodeMap.set("South_Facade_Block_Stepped", idx);
  }

  // North_Facade_Block_Stepped (faces -Z Calle Sao Paulo & +Z central paseo)
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const pools = sharedFacadePools(grp);
    const northBays = [
      // West wing: 4 stories
      {
        x0: -27.5, x1: -10.5, z0: -32.0, z1: -9.0,
        yBase: BANQUETA_Y, stories: 4, storyH: 3.35,
        wallColor: shadeColor(colors.concrete, 0.98), trimColor: colors.travertine, accentColor: colors.ochre,
        awnings: true, awningSide: "-Z",
      },
      // Center Providencia high bay: 5 stories (rooftop capped cleanly <= 18m)
      {
        x0: -10.5, x1: 9.5, z0: -32.0, z1: -9.0,
        yBase: BANQUETA_Y, stories: 5, storyH: 3.04,
        wallColor: colors.ivory, trimColor: colors.sandstone, accentColor: colors.jade,
        awnings: true, awningSide: "-Z",
      },
      // East corner wing: 3 stories
      {
        x0: 9.5, x1: 27.5, z0: -32.0, z1: -9.0,
        yBase: BANQUETA_Y, stories: 3, storyH: 3.45,
        wallColor: shadeColor(colors.sandstone, 1.02), trimColor: colors.ivory, accentColor: colors.ochre,
        awnings: true, awningSide: "-Z",
      },
    ];
    for (const bay of northBays) {
      addSteppedBuildingVolume(pools, bay, colors, false);
    }
    const idx = scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index });
    nodeMap.set("North_Facade_Block_Stepped", idx);
  }

  // =========================================================================
  // 7. Terracotta_White_Azoteas_Parapets (azoteas, parapets, skylights, solar heaters, tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolRoof = createPrimPool(grp, matFacade, "azotea_elastomeric");
    const poolTerra = createPrimPool(grp, matParotaTerra, "azotea_terracotta");
    const poolStone = createPrimPool(grp, matTravertine, "azotea_parapets");
    const poolIron = createPrimPool(grp, matBronzeIron, "azotea_hvac_solar");
    const poolGlass = createPrimPool(grp, matWarmGlass, "azotea_skylights");

    const roofs = [
      // South block roofs
      { x0: -27.5, x1: -11.5, z0: 9.0, z1: 26.0, y: BANQUETA_Y + 3 * 3.45, pitched: true },
      { x0: -11.5, x1: 11.5, z0: 9.0, z1: 26.0, y: BANQUETA_Y + 4 * 3.50, pitched: false },
      { x0: 11.5, x1: 27.5, z0: 9.0, z1: 26.0, y: BANQUETA_Y + 2 * 3.65, pitched: true },
      // North block roofs
      { x0: -27.5, x1: -10.5, z0: -32.0, z1: -9.0, y: BANQUETA_Y + 4 * 3.35, pitched: false },
      { x0: -10.5, x1: 9.5, z0: -32.0, z1: -9.0, y: BANQUETA_Y + 5 * 3.04, pitched: false },
      { x0: 9.5, x1: 27.5, z0: -32.0, z1: -9.0, y: BANQUETA_Y + 3 * 3.45, pitched: true },
    ];

    for (let rIdx = 0; rIdx < roofs.length; rIdx++) {
      const r = roofs[rIdx];
      const cx = (r.x0 + r.x1) * 0.5;
      const cz = (r.z0 + r.z1) * 0.5;
      const wx = r.x1 - r.x0;
      const dz = r.z1 - r.z0;
      const mbRf = poolRoof.get(400);
      const mbTr = poolTerra.get(2200);
      const mbSt = poolStone.get(600);
      const mbIr = poolIron.get(1200);
      const mbGl = poolGlass.get(300);

      // White elastomeric waterproof slab
      mbRf.addBox(cx, r.y + 0.08, cz, wx - 0.5, 0.16, dz - 0.5, shadeColor(colors.ivory, 0.99));

      // Parapet perimeter walls + beveled stone coping cap
      const pH = 0.95;
      const pT = 0.34;
      mbSt.addBox(cx, r.y + pH * 0.5, r.z1 - pT * 0.5, wx, pH, pT, colors.concrete);
      mbSt.addBox(cx, r.y + pH * 0.5, r.z0 + pT * 0.5, wx, pH, pT, colors.concrete);
      mbSt.addBox(r.x0 + pT * 0.5, r.y + pH * 0.5, cz, pT, pH, dz - pT * 2, colors.concrete);
      mbSt.addBox(r.x1 - pT * 0.5, r.y + pH * 0.5, cz, pT, pH, dz - pT * 2, colors.concrete);
      mbSt.addCorniceProfile(cx, r.y + pH, cz, wx, 0.18, null, colors.travertine, {
        height: 0.16,
        wrapRect: [wx + 0.08, dz + 0.08],
      });

      // Terracotta pitched barrel-tile accent shed along street-facing perimeter on select bays
      if (r.pitched) {
        mbTr.addPitchedTileRoof(cx, r.y + 0.16, cz, wx - 1.2, 1.35, dz - 1.2, colors.terracotta, {
          tilePitch: 0.72,
          maxCourses: 22,
          overhang: 0.35,
          ridgeAlong: "x",
        });
      } else {
        // Stairwell/elevator penthouse (cubo de escalera) capped cleanly under 18.0m
        const pentH = Math.min(2.1, 17.85 - r.y);
        if (pentH > 1.0) {
          const px = cx - wx * 0.22;
          const pz = cz - dz * 0.18;
          mbRf.addBox(px, r.y + pentH * 0.5, pz, 4.2, pentH, 3.8, shadeColor(colors.concrete, 0.96));
          mbSt.addBox(px, r.y + pentH + 0.08, pz, 4.5, 0.16, 4.1, colors.travertine);
        }

        // Warm amber glazed skylight lantern
        const sx = cx + wx * 0.16;
        mbSt.addBox(sx, r.y + 0.32, cz, 4.4, 0.42, 3.2, colors.travertine);
        mbGl.addBox(sx, r.y + 0.62, cz, 4.1, 0.22, 2.9, colors.glass);
        for (let m = -1; m <= 1; m++) {
          mbIr.addBox(sx + m * 1.15, r.y + 0.74, cz, 0.08, 0.08, 2.95, colors.bronze);
        }

        // Solar water heater collector bank (tilted panels + cylindrical tank)
        for (let k = 0; k < 2; k++) {
          const hx = r.x0 + 3.2 + k * 2.8;
          const hz = r.z0 + 4.0;
          mbIr.addBox(hx, r.y + 0.62, hz, 2.1, 0.10, 1.5, colors.iron);
          mbGl.addBox(hx, r.y + 0.69, hz, 1.9, 0.04, 1.32, shadeColor(colors.glass, 0.85));
          mbSt.addCylinder(hx - 0.8, r.y + 0.92, hz - 0.65, 0.22, 0.22, 1.6, 10, colors.ivory, { groundY: 0.0 });
        }

        // Cylindrical tinacos (rooftop water tanks on concrete plinths)
        for (let k = 0; k < 2; k++) {
          const tx = r.x1 - 3.6;
          const tz = r.z0 + 3.4 + k * 2.4;
          mbSt.addBox(tx, r.y + 0.28, tz, 1.35, 0.38, 1.35, colors.travertine);
          mbIr.addCylinder(tx, r.y + 0.47, tz, 0.54, 0.50, 1.18, 12, colors.basalt);
          mbIr.addCylinder(tx, r.y + 1.65, tz, 0.50, 0.18, 0.18, 12, colors.basalt);
        }

        // Screened rooftop HVAC enclosure with parota louvers
        const vx = r.x1 - 4.4;
        const vz = r.z1 - 4.2;
        mbIr.addBox(vx, r.y + 0.62, vz, 3.2, 0.96, 1.9, colors.basalt);
        for (let s = 0; s < 5; s++) {
          mbTr.addBox(vx, r.y + 0.28 + s * 0.22, vz + 1.15, 3.8, 0.08, 0.06, colors.parota);
          mbTr.addBox(vx, r.y + 0.28 + s * 0.22, vz - 1.15, 3.8, 0.08, 0.06, colors.parota);
        }
        mbTr.addBox(vx - 1.9, r.y + 0.72, vz, 0.06, 1.12, 2.36, colors.parota);
        mbTr.addBox(vx + 1.9, r.y + 0.72, vz, 0.06, 1.12, 2.36, colors.parota);
      }
    }

    const idx = scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index });
    nodeMap.set("Terracotta_White_Azoteas_Parapets", idx);
  }

  // =========================================================================
  // 8. Streetlamps_Bollards_Signage
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const pools = {
      iron: createPrimPool(grp, matBronzeIron, "street_iron"),
      wood: createPrimPool(grp, matParotaTerra, "street_wood"),
      stone: createPrimPool(grp, matTravertine, "street_stone"),
      warm: createPrimPool(grp, matWarmOled, "street_warm_oled"),
    };

    // Streetlamps along Av. Americas (+Z) sidewalk edge
    for (const lx of [-24.0, -10.5, 10.5, 24.0]) {
      addStreetlamp(pools, lx, BANQUETA_Y, 33.15, 0, colors);
    }
    // Streetlamps along Calle Sao Paulo (-Z) sidewalk edge
    for (const lx of [-24.0, -10.5, 10.5, 24.0]) {
      addStreetlamp(pools, lx, BANQUETA_Y, -37.15, 0, colors);
    }
    // Pedestrian scale lamps inside central paseo
    for (const lx of [-13.0, 13.0]) {
      addStreetlamp(pools, lx, BANQUETA_Y, 6.2, Math.PI * 0.5, colors);
      addStreetlamp(pools, lx, BANQUETA_Y, -6.2, Math.PI * 0.5, colors);
    }

    // Warm bollards framing entrance_main plaza and corner wheelchair ramps
    const bollardPts = [
      [-4.2, 29.0], [-4.2, 31.6], [-4.2, 33.3],
      [4.2, 29.0], [4.2, 31.6], [4.2, 33.3],
      [-26.2, 33.3], [26.2, 33.3],
      [-26.2, -37.3], [26.2, -37.3],
      [-1.8, 5.7], [1.8, 5.7],
      [-1.8, -5.7], [1.8, -5.7],
    ];
    for (const [bx, bz] of bollardPts) {
      addBollard(pools, bx, BANQUETA_Y, bz, colors);
    }

    // Parota wood street benches along Av. Americas promenade & central paseo
    const benches = [
      { x: -11.0, z: 28.4, yaw: 0 },
      { x: 11.0, z: 28.4, yaw: 0 },
      { x: -9.5, z: 7.4, yaw: Math.PI },
      { x: 9.5, z: 7.4, yaw: Math.PI },
      { x: -9.5, z: -7.4, yaw: 0 },
      { x: 9.5, z: -7.4, yaw: 0 },
    ];
    for (const b of benches) {
      addBench(pools, b.x, BANQUETA_Y, b.z, b.yaw, colors);
    }

    // Sculptural Providencia / Punto Sao Paulo vertical jade & bronze wayfinding totem
    const mbIr = pools.iron.get(400);
    const mbSt = pools.stone.get(200);
    const mbWm = pools.warm.get(160);
    const mbWd = pools.wood.get(160);

    const tx = -5.6;
    const tz = 30.2;
    mbSt.addBox(tx, BANQUETA_Y + 0.22, tz, 1.35, 0.44, 0.62, colors.basalt);
    mbIr.addBox(tx, BANQUETA_Y + 2.35, tz, 1.05, 3.85, 0.28, colors.jade);
    mbIr.addBox(tx + 0.56, BANQUETA_Y + 2.35, tz, 0.10, 3.92, 0.34, colors.bronze);
    mbIr.addBox(tx - 0.56, BANQUETA_Y + 2.35, tz, 0.10, 3.92, 0.34, colors.bronze);
    mbWm.addBox(tx, BANQUETA_Y + 3.82, tz + 0.16, 0.72, 0.18, 0.04, colors.amber);
    mbWm.addBox(tx, BANQUETA_Y + 3.82, tz - 0.16, 0.72, 0.18, 0.04, colors.amber);
    mbWd.addBox(tx, BANQUETA_Y + 2.05, tz + 0.16, 0.76, 1.25, 0.05, colors.parota);

    // Street name signpost ("Av. Americas") at SE corner
    const sx = 25.4;
    const sz = 32.8;
    mbIr.addCylinder(sx, BANQUETA_Y, sz, 0.055, 0.050, 3.15, 8, colors.iron);
    mbIr.addBox(sx + 0.48, BANQUETA_Y + 2.95, sz, 1.15, 0.28, 0.05, colors.jade);
    mbIr.addBox(sx, BANQUETA_Y + 2.62, sz + 0.48, 0.05, 0.28, 1.15, colors.orange);

    // Bike rack U-hoops on East promenade
    for (let i = 0; i < 3; i++) {
      const rx = 18.0 + i * 1.1;
      const rz = 28.4;
      mbIr.addTube(
        [
          [rx, BANQUETA_Y, rz - 0.32],
          [rx, BANQUETA_Y + 0.78, rz - 0.32],
          [rx, BANQUETA_Y + 0.84, rz],
          [rx, BANQUETA_Y + 0.78, rz + 0.32],
          [rx, BANQUETA_Y, rz + 0.32],
        ],
        0.028,
        6,
        colors.bronze
      );
    }

    const idx = scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index });
    nodeMap.set("Streetlamps_Bollards_Signage", idx);
  }

  // Build exact root node hierarchy from WORK_QUEUE.json requiredParts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNames = entry.requiredParts.filter((p) => p !== rootName);
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }
  const childNodeIndices = childNames.map((n) => {
    const id = nodeMap.get(n);
    if (id === undefined) {
      throw new Error(`Missing required child node "${n}"`);
    }
    return id;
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
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 26,
        widthM: 4.4,
        heightM: 4.4,
        hollowDepthM: 7.2,
      },
    ],
    stats,
  };
  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`[OK] ${entry.id}: ${stats.triangles} tris, ${stats.kb} KB, ${stats.nodes} nodes, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`);
}

buildC130();
