#!/usr/bin/env node
/**
 * Zero-Dependency Pure Node ESM glTF 2.0 Binary (.glb) Builder
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 *
 * Outputs spec-compliant glTF 2.0 .glb files with:
 *   - PBR metallicRoughness materials (+ optional emissiveFactor & doubleSided)
 *   - POSITION (VEC3 FLOAT with exact min/max bounds)
 *   - NORMAL   (VEC3 FLOAT, guaranteed unit-length)
 *   - TEXCOORD_0 (VEC2 FLOAT, metric UV projection)
 *   - COLOR_0  (VEC4 UNSIGNED_BYTE normalized, linear PBR tint x baked 3D AO)
 *   - Indexed triangles (UNSIGNED_SHORT / UNSIGNED_INT)
 *   - Named hierarchical nodes and reusable architectural primitives
 */

import fs from "node:fs";
import path from "node:path";

const COMPONENT_UNSIGNED_BYTE = 5121;
const COMPONENT_UNSIGNED_SHORT = 5123;
const COMPONENT_UNSIGNED_INT = 5125;
const COMPONENT_FLOAT = 5126;

const TARGET_ARRAY_BUFFER = 34962;
const TARGET_ELEMENT_ARRAY_BUFFER = 34963;

const GLB_MAGIC = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a; // 'JSON'
const CHUNK_BIN = 0x004e4942;  // 'BIN\0'

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function srgbToLinear(c) {
  const x = clamp(c, 0, 1);
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

export function hexToLinear(hex, alpha = 1.0) {
  const clean = String(hex).replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  const r = srgbToLinear(parseInt(clean.slice(0, 2), 16) / 255);
  const g = srgbToLinear(parseInt(clean.slice(2, 4), 16) / 255);
  const b = srgbToLinear(parseInt(clean.slice(4, 6), 16) / 255);
  return [r, g, b, clamp(alpha, 0, 1)];
}

export function shadeColor(rgba, factor) {
  return [
    clamp(rgba[0] * factor, 0, 1),
    clamp(rgba[1] * factor, 0, 1),
    clamp(rgba[2] * factor, 0, 1),
    rgba.length > 3 ? clamp(rgba[3], 0, 1) : 1.0,
  ];
}

function normalize3(x, y, z) {
  const len = Math.hypot(x, y, z);
  if (!Number.isFinite(len) || len < 1e-10) {
    return [0, 1, 0];
  }
  return [x / len, y / len, z / len];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

function boxUv(x, y, z, nx, ny, nz, tileScale = 1.0) {
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  const az = Math.abs(nz);
  if (ay >= ax && ay >= az) {
    return [x * tileScale, z * tileScale];
  }
  if (ax >= az) {
    return [z * tileScale, y * tileScale];
  }
  return [x * tileScale, y * tileScale];
}

function aoFactor(y, ny, groundY = 0.0, aoStrength = 0.42, extraAO = 1.0) {
  const h = Math.max(0, y - groundY);
  const groundFade = (1.0 - aoStrength) + aoStrength * (1.0 - Math.exp(-h / 3.4));
  const dirShade = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.04 : 0.95;
  return clamp(groundFade * dirShade * extraAO, 0.24, 1.06);
}

export class MeshBuilder {
  constructor(name, materialIndex = 0) {
    this.name = name;
    this.materialIndex = materialIndex;
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.colors = []; // uint8 [r,g,b,a]
    this.indices = [];
  }

  get vertexCount() {
    return this.positions.length / 3;
  }

  get triangleCount() {
    return this.indices.length / 3;
  }

  addVertex(x, y, z, nx, ny, nz, u, v, rgba = [1, 1, 1, 1]) {
    if (
      !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) ||
      !Number.isFinite(u) || !Number.isFinite(v)
    ) {
      throw new Error(`Non-finite vertex coordinate in mesh "${this.name}"`);
    }
    const [unx, uny, unz] = normalize3(nx, ny, nz);
    const idx = this.vertexCount;
    this.positions.push(x, y, z);
    this.normals.push(unx, uny, unz);
    this.uvs.push(u, v);
    this.colors.push(
      Math.round(clamp(rgba[0], 0, 1) * 255),
      Math.round(clamp(rgba[1], 0, 1) * 255),
      Math.round(clamp(rgba[2], 0, 1) * 255),
      Math.round(clamp(rgba.length > 3 ? rgba[3] : 1.0, 0, 1) * 255)
    );
    return idx;
  }

  addTriangle(i0, i1, i2) {
    this.indices.push(i0, i1, i2);
  }

  addQuad(i0, i1, i2, i3) {
    this.indices.push(i0, i1, i2, i0, i2, i3);
  }

  /**
   * Add a flat-shaded quad with automatic outward normal, metric UVs, and ground/soffit AO.
   */
  addFlatQuad(p0, p1, p2, p3, rgba, opts = {}) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    const [nx, ny, nz] = normalize3(...cross3(ux, uy, uz, vx, vy, vz));
    const tile = opts.uvScale ?? 0.5;
    const groundY = opts.groundY ?? 0.0;
    const aoStr = opts.aoStrength ?? 0.38;
    const extra = opts.extraAO ?? 1.0;

    const isTri = Math.hypot(p3[0] - p2[0], p3[1] - p2[1], p3[2] - p2[2]) < 1e-6;
    const pts = isTri ? [p0, p1, p2] : [p0, p1, p2, p3];
    const ids = pts.map((p) => {
      const [u, v] = boxUv(p[0], p[1], p[2], nx, ny, nz, tile);
      const f = aoFactor(p[1], ny, groundY, aoStr, extra);
      return this.addVertex(p[0], p[1], p[2], nx, ny, nz, u, v, shadeColor(rgba, f));
    });
    if (isTri) {
      this.addTriangle(ids[0], ids[1], ids[2]);
    } else {
      this.addQuad(ids[0], ids[1], ids[2], ids[3]);
    }
  }

  /**
   * Axis-aligned or Y-rotated box centered at (cx, cy, cz) with dimensions (sx, sy, sz).
   */
  addBox(cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
    const yaw = opts.yaw ?? 0.0;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;

    const xform = (lx, ly, lz) => [
      cx + lx * c + lz * s,
      cy + ly,
      cz - lx * s + lz * c,
    ];

    const v000 = xform(-hx, -hy, -hz);
    const v100 = xform(hx, -hy, -hz);
    const v110 = xform(hx, hy, -hz);
    const v010 = xform(-hx, hy, -hz);
    const v001 = xform(-hx, -hy, hz);
    const v101 = xform(hx, -hy, hz);
    const v111 = xform(hx, hy, hz);
    const v011 = xform(-hx, hy, hz);

    // Outward CCW faces
    this.addFlatQuad(v001, v101, v111, v011, rgba, opts); // +Z
    this.addFlatQuad(v100, v000, v010, v110, rgba, opts); // -Z
    this.addFlatQuad(v101, v100, v110, v111, rgba, opts); // +X
    this.addFlatQuad(v000, v001, v011, v010, rgba, opts); // -X
    this.addFlatQuad(v011, v111, v110, v010, rgba, opts); // +Y
    if (!opts.skipBottom) {
      this.addFlatQuad(v000, v100, v101, v001, rgba, opts); // -Y
    }
  }

  /**
   * Cylinder or fluted column anchored at base center (cx, y0, cz).
   * Set opts.flutes > 0 (e.g. 16) for authentic fluted neoclassical columns!
   */
  addCylinder(cx, y0, cz, rBottom, rTop, height, segs, rgba, opts = {}) {
    const flutes = opts.flutes ?? 0;
    const fluteDepth = opts.fluteDepth ?? 0.085;
    const groundY = opts.groundY ?? 0.0;
    const aoStr = opts.aoStrength ?? 0.36;
    const extra = opts.extraAO ?? 1.0;
    const rings = Math.max(1, opts.rings ?? 1);
    const capTop = opts.capTop ?? true;
    const capBottom = opts.capBottom ?? true;
    const nSeg = Math.max(3, flutes > 0 ? flutes * 2 : segs);
    const phase = opts.phase ?? 0.0;
    const entasis = opts.entasis ?? 0.0;

    const ringRadius = (t, i) => {
      const baseR = rBottom + (rTop - rBottom) * t + entasis * Math.sin(Math.PI * t);
      if (flutes > 0) {
        // Odd vertices sit inside the recessed flute channel; even vertices form crisp arrises
        const isValley = i % 2 === 1;
        return baseR * (isValley ? 1.0 - fluteDepth : 1.0);
      }
      return baseR;
    };

    const ringStarts = [];
    for (let r = 0; r <= rings; r++) {
      const t = r / rings;
      const y = y0 + height * t;
      const start = this.vertexCount;
      ringStarts.push(start);
      for (let i = 0; i <= nSeg; i++) {
        const a = phase + (Math.PI * 2 * i) / nSeg;
        const rad = ringRadius(t, i);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const x = cx + rad * ca;
        const z = cz + rad * sa;

        const dr = rTop - rBottom;
        const slopeLen = Math.hypot(height, dr) || 1;
        const ny = -dr / slopeLen;
        const nr = height / slopeLen;
        let nx = ca * nr;
        let nz = sa * nr;

        // Subtle cavity darkening inside column flutes for crisp sculptural relief
        const fluteAO = flutes > 0 && i % 2 === 1 ? 0.78 : 1.0;
        const f = aoFactor(y, ny, groundY, aoStr, extra * fluteAO);
        const u = (i / nSeg) * (Math.PI * 2 * Math.max(rBottom, rTop)) * 0.5;
        const v = t * height * 0.5;
        this.addVertex(x, y, z, nx, ny, nz, u, v, shadeColor(rgba, f));
      }
    }

    const stride = nSeg + 1;
    for (let r = 0; r < rings; r++) {
      const a0 = ringStarts[r];
      const b0 = ringStarts[r + 1];
      for (let i = 0; i < nSeg; i++) {
        // Outward CCW winding for right-handed Y-up cylinder
        this.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
      }
    }

    if (capTop && rTop > 1e-5) {
      const yTop = y0 + height;
      const f = aoFactor(yTop, 1, groundY, aoStr, extra);
      const center = this.addVertex(cx, yTop, cz, 0, 1, 0, 0, 0, shadeColor(rgba, f));
      const rimStart = this.vertexCount;
      for (let i = 0; i <= nSeg; i++) {
        const a = phase + (Math.PI * 2 * i) / nSeg;
        const rad = ringRadius(1, i);
        const x = cx + rad * Math.cos(a);
        const z = cz + rad * Math.sin(a);
        this.addVertex(x, yTop, z, 0, 1, 0, rad * Math.cos(a) * 0.5, rad * Math.sin(a) * 0.5, shadeColor(rgba, f));
      }
      for (let i = 0; i < nSeg; i++) {
        this.addTriangle(center, rimStart + i + 1, rimStart + i);
      }
    }

    if (capBottom && rBottom > 1e-5) {
      const f = aoFactor(y0, -1, groundY, aoStr, extra);
      const center = this.addVertex(cx, y0, cz, 0, -1, 0, 0, 0, shadeColor(rgba, f));
      const rimStart = this.vertexCount;
      for (let i = 0; i <= nSeg; i++) {
        const a = phase + (Math.PI * 2 * i) / nSeg;
        const rad = ringRadius(0, i);
        const x = cx + rad * Math.cos(a);
        const z = cz + rad * Math.sin(a);
        this.addVertex(x, y0, z, 0, -1, 0, rad * Math.cos(a) * 0.5, rad * Math.sin(a) * 0.5, shadeColor(rgba, f));
      }
      for (let i = 0; i < nSeg; i++) {
        this.addTriangle(center, rimStart + i, rimStart + i + 1);
      }
    }
  }

  /**
   * Lathe a 2D [radius, y] profile around the vertical axis through (cx, yOffset, cz).
   * Crisp crease normals are automatically generated per segment for sharp moldings,
   * stepped plinths, cornices, entablatures, pedestals, urns, and domes.
   */
  addLathe(cx, yOffset, cz, profile, segs, rgba, opts = {}) {
    if (!Array.isArray(profile) || profile.length < 2) {
      throw new Error("addLathe requires at least 2 [r, y] profile points");
    }
    const nSeg = Math.max(3, segs);
    const phase = opts.phase ?? 0.0;
    const groundY = opts.groundY ?? 0.0;
    const aoStr = opts.aoStrength ?? 0.38;
    const extra = opts.extraAO ?? 1.0;
    const flip = Boolean(opts.flipNormals);

    let accumLen = 0.0;
    for (let s = 0; s < profile.length - 1; s++) {
      const [r0, py0] = profile[s];
      const [r1, py1] = profile[s + 1];
      const dr = r1 - r0;
      const dy = py1 - py0;
      const segLen = Math.hypot(dr, dy);
      if (segLen < 1e-7) continue;

      // Outward radial/vertical normal for upward-running exterior profile
      let nr = dy / segLen;
      let ny = -dr / segLen;
      if (flip) {
        nr = -nr;
        ny = -ny;
      }

      const vStart0 = this.vertexCount;
      const yA = yOffset + py0;
      const yB = yOffset + py1;
      const fA = aoFactor(yA, ny, groundY, aoStr, extra);
      const fB = aoFactor(yB, ny, groundY, aoStr, extra);

      for (let i = 0; i <= nSeg; i++) {
        const a = phase + (Math.PI * 2 * i) / nSeg;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const u = (i / nSeg) * Math.PI * 2 * Math.max(0.25, (r0 + r1) * 0.5) * 0.4;
        const nx = nr * ca;
        const nz = nr * sa;
        this.addVertex(cx + r0 * ca, yA, cz + r0 * sa, nx, ny, nz, u, accumLen * 0.4, shadeColor(rgba, fA));
      }
      const vStart1 = this.vertexCount;
      for (let i = 0; i <= nSeg; i++) {
        const a = phase + (Math.PI * 2 * i) / nSeg;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const u = (i / nSeg) * Math.PI * 2 * Math.max(0.25, (r0 + r1) * 0.5) * 0.4;
        const nx = nr * ca;
        const nz = nr * sa;
        this.addVertex(cx + r1 * ca, yB, cz + r1 * sa, nx, ny, nz, u, (accumLen + segLen) * 0.4, shadeColor(rgba, fB));
      }

      const deg0 = Math.abs(r0) < 1e-6;
      const deg1 = Math.abs(r1) < 1e-6;
      for (let i = 0; i < nSeg; i++) {
        if (deg0 && deg1) continue;
        if (!flip) {
          if (deg0) {
            this.addTriangle(vStart0 + i, vStart1 + i, vStart1 + i + 1);
          } else if (deg1) {
            this.addTriangle(vStart0 + i, vStart1 + i, vStart0 + i + 1);
          } else {
            this.addQuad(vStart0 + i, vStart1 + i, vStart1 + i + 1, vStart0 + i + 1);
          }
        } else {
          if (deg0) {
            this.addTriangle(vStart0 + i, vStart1 + i + 1, vStart1 + i);
          } else if (deg1) {
            this.addTriangle(vStart0 + i, vStart0 + i + 1, vStart1 + i);
          } else {
            this.addQuad(vStart0 + i, vStart0 + i + 1, vStart1 + i + 1, vStart1 + i);
          }
        }
      }
      accumLen += segLen;
    }
  }

  /**
   * Closed hollow ring (rectangular cross-section) from rInner to rOuter between y0 and y0 + height.
   */
  addRing(cx, y0, cz, rInner, rOuter, height, segs, rgba, opts = {}) {
    const profile = [
      [rInner, 0],
      [rOuter, 0],
      [rOuter, height],
      [rInner, height],
      [rInner, 0],
    ];
    this.addLathe(cx, y0, cz, profile, segs, rgba, opts);
  }

  /**
   * Smooth ellipsoid / sphere (lantern globes, finials, domes).
   */
  addSphere(cx, cy, cz, rx, ry, rz, latSegs, lonSegs, rgba, opts = {}) {
    const nLat = Math.max(4, latSegs);
    const nLon = Math.max(6, lonSegs);
    const groundY = opts.groundY ?? 0.0;
    const aoStr = opts.aoStrength ?? 0.25;
    const extra = opts.extraAO ?? 1.0;

    const start = this.vertexCount;
    for (let j = 0; j <= nLat; j++) {
      const v = j / nLat;
      const phi = v * Math.PI;
      const sp = Math.sin(phi);
      const cp = Math.cos(phi);
      for (let i = 0; i <= nLon; i++) {
        const u = i / nLon;
        const theta = u * Math.PI * 2;
        const ct = Math.cos(theta);
        const st = Math.sin(theta);
        const nx = sp * ct;
        const ny = cp;
        const nz = sp * st;
        const x = cx + rx * nx;
        const y = cy + ry * ny;
        const z = cz + rz * nz;
        const f = aoFactor(y, ny, groundY, aoStr, extra);
        this.addVertex(x, y, z, nx, ny, nz, u, v, shadeColor(rgba, f));
      }
    }

    const stride = nLon + 1;
    for (let j = 0; j < nLat; j++) {
      for (let i = 0; i < nLon; i++) {
        const a = start + j * stride + i;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        // Avoid zero-area degenerate pole triangles at north (j=0) & south (j=nLat-1) poles
        if (j === 0) {
          this.addTriangle(a, d, c);
        } else if (j === nLat - 1) {
          this.addTriangle(a, b, c);
        } else {
          this.addQuad(a, b, d, c);
        }
      }
    }
  }

  /**
   * Swept circular tube along a 3D polyline (wrought-iron rails, cables, scrolls, lamp brackets).
   */
  addTube(points3D, radius, segs, rgba, opts = {}) {
    if (!Array.isArray(points3D) || points3D.length < 2) return;
    const nSeg = Math.max(3, segs);
    const groundY = opts.groundY ?? 0.0;
    const aoStr = opts.aoStrength ?? 0.30;
    const extra = opts.extraAO ?? 1.0;
    const rings = [];

    for (let k = 0; k < points3D.length; k++) {
      const p = points3D[k];
      const prev = points3D[Math.max(0, k - 1)];
      const next = points3D[Math.min(points3D.length - 1, k + 1)];
      const t = normalize3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]);
      const upRef = Math.abs(t[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
      const side = normalize3(...cross3(t[0], t[1], t[2], upRef[0], upRef[1], upRef[2]));
      const binorm = normalize3(...cross3(side[0], side[1], side[2], t[0], t[1], t[2]));

      const start = this.vertexCount;
      rings.push(start);
      for (let i = 0; i <= nSeg; i++) {
        const a = (Math.PI * 2 * i) / nSeg;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = side[0] * ca + binorm[0] * sa;
        const ny = side[1] * ca + binorm[1] * sa;
        const nz = side[2] * ca + binorm[2] * sa;
        const x = p[0] + nx * radius;
        const y = p[1] + ny * radius;
        const z = p[2] + nz * radius;
        const f = aoFactor(y, ny, groundY, aoStr, extra);
        this.addVertex(x, y, z, nx, ny, nz, i / nSeg, k * 0.25, shadeColor(rgba, f));
      }
    }

    for (let k = 0; k < rings.length - 1; k++) {
      const a0 = rings[k];
      const b0 = rings[k + 1];
      for (let i = 0; i < nSeg; i++) {
        this.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
      }
    }
  }

  /**
   * Sculpted semicircular or pointed architectural arch spanning along local X,
   * centered at (cx, y0, cz) with total outer width, total height, depth along Z,
   * radial band/pier thickness, and curve segments.
   * Opts: { yaw, pointed, spandrel, keystone, groundY, aoStrength, extraAO, uvScale }.
   */
  addArch(cx, y0, cz, width, height, depth, thickness = 0.45, segs = 16, rgba = [1, 1, 1, 1], opts = {}) {
    const w = Math.max(0.4, Number(width));
    const h = Math.max(0.4, Number(height));
    const d = Math.max(0.1, Number(depth));
    const t = clamp(Number(thickness ?? 0.45), 0.05, Math.min(w * 0.45, h * 0.45));
    const nSeg = Math.max(6, Math.round(segs ?? 16));
    const yaw = opts.yaw ?? 0.0;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const hz = d * 0.5;
    const pointed = Boolean(opts.pointed);
    const addSpandrel = opts.spandrel !== false;

    const xform = (lx, ly, lz) => [
      cx + lx * cy + lz * sy,
      y0 + ly,
      cz - lx * sy + lz * cy,
    ];

    const rxOut = w * 0.5;
    const rxIn = Math.max(0.08, rxOut - t);
    const ryOut = h >= rxOut ? rxOut : h;
    const springY = Math.max(0.0, h - ryOut);
    const ryIn = Math.max(0.06, ryOut - t);

    // Side piers up to the arch springline
    if (springY > 1e-4) {
      const pierCx = rxIn + t * 0.5;
      const rc = xform(pierCx, springY * 0.5, 0);
      const lc = xform(-pierCx, springY * 0.5, 0);
      this.addBox(rc[0], rc[1], rc[2], t, springY, d, rgba, opts);
      this.addBox(lc[0], lc[1], lc[2], t, springY, d, rgba, opts);
    }

    const innerPts = [];
    const outerPts = [];
    let maxArchY = springY + ryOut;
    for (let k = 0; k <= nSeg; k++) {
      const a = (Math.PI * k) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const pScale = pointed ? 1.0 + 0.16 * Math.pow(sa, 2.2) : 1.0;
      const iy = springY + ryIn * sa * pScale;
      const oy = springY + ryOut * sa * pScale;
      if (oy > maxArchY) maxArchY = oy;
      innerPts.push([rxIn * ca, iy]);
      outerPts.push([rxOut * ca, oy]);
    }

    // Voussoir arch ring segments (front, back, inner soffit, outer extrados)
    for (let k = 0; k < nSeg; k++) {
      const [ix0, iy0] = innerPts[k];
      const [ix1, iy1] = innerPts[k + 1];
      const [ox0, oy0] = outerPts[k];
      const [ox1, oy1] = outerPts[k + 1];

      const i0F = xform(ix0, iy0, hz);
      const i1F = xform(ix1, iy1, hz);
      const o0F = xform(ox0, oy0, hz);
      const o1F = xform(ox1, oy1, hz);

      const i0B = xform(ix0, iy0, -hz);
      const i1B = xform(ix1, iy1, -hz);
      const o0B = xform(ox0, oy0, -hz);
      const o1B = xform(ox1, oy1, -hz);

      this.addFlatQuad(i0F, o0F, o1F, i1F, rgba, opts); // +Z front
      this.addFlatQuad(o0B, i0B, i1B, o1B, rgba, opts); // -Z back
      this.addFlatQuad(i0F, i1F, i1B, i0B, shadeColor(rgba, 0.86), opts); // inner soffit
      if (!addSpandrel) {
        this.addFlatQuad(o0B, o1B, o1F, o0F, rgba, opts); // outer extrados
      }
    }

    // Cap feet when there are no vertical piers
    if (springY <= 1e-4) {
      const [ix0, iy0] = innerPts[0];
      const [ox0, oy0] = outerPts[0];
      this.addFlatQuad(
        xform(ix0, iy0, -hz),
        xform(ox0, oy0, -hz),
        xform(ox0, oy0, hz),
        xform(ix0, iy0, hz),
        rgba,
        opts
      );
      const [ixN, iyN] = innerPts[nSeg];
      const [oxN, oyN] = outerPts[nSeg];
      this.addFlatQuad(
        xform(oxN, oyN, -hz),
        xform(ixN, iyN, -hz),
        xform(ixN, iyN, hz),
        xform(oxN, oyN, hz),
        rgba,
        opts
      );
    }

    // Optional solid spandrel wall above arch up to a clean horizontal lintel line
    if (addSpandrel) {
      const spandrelTop = maxArchY + Math.max(0.08, t * 0.28);
      const spRgba = shadeColor(rgba, 0.96);
      for (let k = 0; k < nSeg; k++) {
        const [ox0, oy0] = outerPts[k];
        const [ox1, oy1] = outerPts[k + 1];
        if (Math.abs(ox1 - ox0) < 1e-5) continue;

        const o0F = xform(ox0, oy0, hz);
        const o1F = xform(ox1, oy1, hz);
        const t0F = xform(ox0, spandrelTop, hz);
        const t1F = xform(ox1, spandrelTop, hz);

        const o0B = xform(ox0, oy0, -hz);
        const o1B = xform(ox1, oy1, -hz);
        const t0B = xform(ox0, spandrelTop, -hz);
        const t1B = xform(ox1, spandrelTop, -hz);

        this.addFlatQuad(o0F, t0F, t1F, o1F, spRgba, opts); // +Z front spandrel
        this.addFlatQuad(t0B, o0B, o1B, t1B, spRgba, opts); // -Z back spandrel
        this.addFlatQuad(t0B, t1B, t1F, t0F, spRgba, opts); // +Y top face
      }
      // Left and right outer spandrel side faces (+X and -X)
      const sideH = spandrelTop - springY;
      if (sideH > 1e-4) {
        this.addFlatQuad(
          xform(rxOut, springY, hz),
          xform(rxOut, springY, -hz),
          xform(rxOut, spandrelTop, -hz),
          xform(rxOut, spandrelTop, hz),
          spRgba,
          opts
        );
        this.addFlatQuad(
          xform(-rxOut, springY, -hz),
          xform(-rxOut, springY, hz),
          xform(-rxOut, spandrelTop, hz),
          xform(-rxOut, spandrelTop, -hz),
          spRgba,
          opts
        );
      }
    }

    // Optional proud crown keystone block
    if (opts.keystone) {
      const kPos = xform(0, maxArchY - t * 0.42, 0);
      this.addBox(kPos[0], kPos[1], kPos[2], t * 0.72, t * 1.18, d + 0.12, shadeColor(rgba, 1.04), opts);
    }
  }

  /**
   * Continuous colonial/neoclassical Guadalajara arcade (portales) row of `count` bays.
   * Centered around (x0, y0, z0) by default (opts.centered = true), aligned along local X rotated by opts.yaw.
   */
  addArcadeRow(x0, y0, z0, count, bayWidth, height, depth, pierWidth = 0.55, rgba = [1, 1, 1, 1], opts = {}) {
    const n = Math.max(1, Math.round(count));
    const bw = Math.max(0.8, Number(bayWidth));
    const h = Math.max(1.2, Number(height));
    const d = Math.max(0.2, Number(depth));
    const pw = clamp(Number(pierWidth ?? 0.55), 0.16, bw * 0.45);
    const yaw = opts.yaw ?? 0.0;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const totalLen = n * bw;
    const startOffset = (opts.centered ?? true) ? -totalLen * 0.5 : 0.0;

    const plinthH = opts.plinth === false ? 0.0 : clamp(opts.plinthHeight ?? Math.min(0.45, h * 0.09), 0.0, h * 0.25);
    const corniceH = opts.cornice === false ? 0.0 : clamp(opts.corniceHeight ?? Math.min(0.55, h * 0.12), 0.0, h * 0.28);
    const archH = Math.max(0.6, h - plinthH - corniceH);
    const bandT = pw * 0.5;
    const spandrelMargin = Math.max(0.08, bandT * 0.28);
    const archBodyH = Math.max(0.5, archH - spandrelMargin);

    const xform = (lx, ly, lz) => [
      x0 + lx * cy + lz * sy,
      y0 + ly,
      z0 - lx * sy + lz * cy,
    ];

    // Arch bays
    for (let i = 0; i < n; i++) {
      const lx = startOffset + (i + 0.5) * bw;
      const p = xform(lx, plinthH, 0);
      this.addArch(p[0], p[1], p[2], bw, archBodyH, d, bandT, opts.segs ?? 14, rgba, {
        ...opts,
        spandrel: opts.spandrel !== false,
        keystone: opts.keystone ?? true,
      });
    }

    // Pier plinth bases and impost moldings at every pier axis
    const ryOut = archBodyH >= bw * 0.5 ? bw * 0.5 : archBodyH;
    const impostY = plinthH + Math.max(0.0, archBodyH - ryOut);
    const trimRgba = shadeColor(rgba, 1.05);
    for (let j = 0; j <= n; j++) {
      const lx = startOffset + j * bw;
      const edgeScale = (j === 0 || j === n) ? 0.65 : 1.0;
      const baseW = pw * edgeScale + 0.18;
      if (plinthH > 1e-4) {
        const bp = xform(lx, plinthH * 0.5, 0);
        this.addBox(bp[0], bp[1], bp[2], baseW, plinthH, d + 0.18, shadeColor(rgba, 0.90), opts);
      }
      if (impostY > plinthH + 0.15) {
        const ip = xform(lx, impostY, 0);
        this.addBox(ip[0], ip[1], ip[2], baseW + 0.06, Math.min(0.22, bw * 0.07), d + 0.22, trimRgba, opts);
      }
    }

    // Continuous classical cornice entablature running across the full arcade
    if (corniceH > 1e-4) {
      const cCenter = xform(startOffset + totalLen * 0.5, plinthH + archH, 0);
      this.addBox(cCenter[0], cCenter[1] + corniceH * 0.35, cCenter[2], totalLen + 0.16, corniceH * 0.7, d + 0.12, rgba, opts);
      this.addCorniceProfile(cCenter[0], cCenter[1], cCenter[2], totalLen + 0.26, Math.max(0.25, d * 0.42), null, trimRgba, {
        ...opts,
        height: corniceH,
        zOffset: d * 0.5,
      });
    }
  }

  /**
   * Extrude a 2D molding profile [[zOff, yOff], ...] along local X for `length` meters
   * (centered at x0, y0, z0), or wrap it around a rectangular perimeter with opts.wrapRect: [wX, dZ].
   */
  addCorniceProfile(x0, y0, z0, length, depth = 0.45, profile2D = null, rgba = [1, 1, 1, 1], opts = {}) {
    const d = Math.max(0.1, Number(depth ?? 0.45));
    const h = Math.max(0.1, Number(opts.height ?? d * 0.85));
    const prof = (Array.isArray(profile2D) && profile2D.length >= 2) ? profile2D : [
      [0.0, 0.0],
      [d * 0.35, 0.0],
      [d * 0.35, h * 0.25],
      [d * 0.65, h * 0.46],
      [d * 0.65, h * 0.62],
      [d * 1.0, h * 0.72],
      [d * 1.0, h * 0.92],
      [d * 0.86, h],
      [0.0, h],
    ];
    const yaw = opts.yaw ?? 0.0;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const zBase = opts.zOffset ?? 0.0;

    const xform = (lx, ly, lz) => [
      x0 + lx * cy + lz * sy,
      y0 + ly,
      z0 - lx * sy + lz * cy,
    ];

    // Mitered 4-sided perimeter wrap mode for building rooflines & entablatures
    if (Array.isArray(opts.wrapRect) && opts.wrapRect.length === 2) {
      const hx = Math.max(0.2, Number(opts.wrapRect[0]) * 0.5);
      const hz = Math.max(0.2, Number(opts.wrapRect[1]) * 0.5);
      const cornersAt = (zOff) => [
        [-hx - zOff, hz + zOff],
        [hx + zOff, hz + zOff],
        [hx + zOff, -hz - zOff],
        [-hx - zOff, -hz - zOff],
      ];
      for (let s = 0; s < prof.length - 1; s++) {
        const [zo0, yo0] = prof[s];
        const [zo1, yo1] = prof[s + 1];
        if (Math.hypot(zo1 - zo0, yo1 - yo0) < 1e-6) continue;
        const c0 = cornersAt(zo0);
        const c1 = cornersAt(zo1);
        for (let side = 0; side < 4; side++) {
          const next = (side + 1) % 4;
          const p0 = xform(c0[side][0], yo0, c0[side][1]);
          const p1 = xform(c0[next][0], yo0, c0[next][1]);
          const p2 = xform(c1[next][0], yo1, c1[next][1]);
          const p3 = xform(c1[side][0], yo1, c1[side][1]);
          this.addFlatQuad(p0, p1, p2, p3, rgba, opts);
        }
      }
      return;
    }

    // Linear extrusion along local X in [-length/2, +length/2]
    const hl = Math.max(0.1, Number(length)) * 0.5;
    for (let s = 0; s < prof.length - 1; s++) {
      const [zo0, yo0] = prof[s];
      const [zo1, yo1] = prof[s + 1];
      if (Math.hypot(zo1 - zo0, yo1 - yo0) < 1e-6) continue;
      const pA0 = xform(-hl, yo0, zBase + zo0);
      const pB0 = xform(hl, yo0, zBase + zo0);
      const pB1 = xform(hl, yo1, zBase + zo1);
      const pA1 = xform(-hl, yo1, zBase + zo1);
      this.addFlatQuad(pA0, pB0, pB1, pA1, rgba, opts);
    }

    // Close the back spine & cap left/right ends
    const [zFirst, yFirst] = prof[0];
    const [zLast, yLast] = prof[prof.length - 1];
    if (Math.hypot(zLast - zFirst, yLast - yFirst) > 1e-5) {
      this.addFlatQuad(
        xform(-hl, yLast, zBase + zLast),
        xform(hl, yLast, zBase + zLast),
        xform(hl, yFirst, zBase + zFirst),
        xform(-hl, yFirst, zBase + zFirst),
        rgba,
        opts
      );
    }
    // End caps via centroid triangle fan (valid for convex/staircase cornice profiles)
    let czAvg = 0;
    let cyAvg = 0;
    for (const [pz, py] of prof) {
      czAvg += pz;
      cyAvg += py;
    }
    czAvg /= prof.length;
    cyAvg /= prof.length;
    const cRight = xform(hl, cyAvg, zBase + czAvg);
    const cLeft = xform(-hl, cyAvg, zBase + czAvg);
    for (let s = 0; s < prof.length - 1; s++) {
      const [zo0, yo0] = prof[s];
      const [zo1, yo1] = prof[s + 1];
      if (Math.hypot(zo1 - zo0, yo1 - yo0) < 1e-6) continue;
      const r0 = xform(hl, yo0, zBase + zo0);
      const r1 = xform(hl, yo1, zBase + zo1);
      const l0 = xform(-hl, yo0, zBase + zo0);
      const l1 = xform(-hl, yo1, zBase + zo1);
      // Verify non-collinear before adding cap triangle
      const areaR = Math.abs((zo0 - czAvg) * (yo1 - cyAvg) - (yo0 - cyAvg) * (zo1 - czAvg));
      if (areaR > 1e-5) {
        this.addFlatQuad(cRight, r1, r0, r0, rgba, opts);
        this.addFlatQuad(cLeft, l0, l1, l1, rgba, opts);
      }
    }
  }

  /**
   * Two-slope pitched gabled roof resting at y0 with ridge rising to y0 + ridgeHeight.
   * Opts: { yaw, overhang, thickness, ridgeAlong ("z"|"x"), gableWalls, ridgeCap, groundY, aoStrength }.
   */
  addGabledRoof(cx, y0, cz, widthX, ridgeHeight, depthZ, rgba = [1, 1, 1, 1], opts = {}) {
    const alongX = String(opts.ridgeAlong || "z").toLowerCase() === "x";
    const spanW = Math.max(0.4, Number(alongX ? depthZ : widthX));
    const spanD = Math.max(0.4, Number(alongX ? widthX : depthZ));
    const rh = Math.max(0.2, Number(ridgeHeight));
    const yaw = (opts.yaw ?? 0.0) + (alongX ? Math.PI * 0.5 : 0.0);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const ov = Math.max(0.0, opts.overhang ?? 0.35);
    const th = Math.max(0.08, opts.thickness ?? 0.22);

    const xform = (lx, ly, lz) => [
      cx + lx * cy + lz * sy,
      y0 + ly,
      cz - lx * sy + lz * cy,
    ];

    const hx = spanW * 0.5 + ov;
    const hz = spanD * 0.5 + ov;
    const soffitRgba = shadeColor(rgba, 0.78);
    const trimRgba = shadeColor(rgba, 0.90);

    // Right (+X) roof slab
    const rtF = xform(0, rh + th, hz);
    const rtB = xform(0, rh + th, -hz);
    const reF = xform(hx, th, hz);
    const reB = xform(hx, th, -hz);
    const rbF = xform(0, rh, hz);
    const rbB = xform(0, rh, -hz);
    const rsF = xform(hx, 0, hz);
    const rsB = xform(hx, 0, -hz);

    this.addFlatQuad(rtF, reF, reB, rtB, rgba, opts); // +X top slope
    this.addFlatQuad(rbB, rsB, rsF, rbF, soffitRgba, opts); // +X soffit
    this.addFlatQuad(rsF, rsB, reB, reF, trimRgba, opts); // +X eave fascia
    this.addFlatQuad(rbF, rsF, reF, rtF, trimRgba, opts); // +Z front bargeboard right
    this.addFlatQuad(rsB, rbB, rtB, reB, trimRgba, opts); // -Z back bargeboard right

    // Left (-X) roof slab
    const leF = xform(-hx, th, hz);
    const leB = xform(-hx, th, -hz);
    const lsF = xform(-hx, 0, hz);
    const lsB = xform(-hx, 0, -hz);

    this.addFlatQuad(leF, rtF, rtB, leB, rgba, opts); // -X top slope
    this.addFlatQuad(lsB, rbB, rbF, lsF, soffitRgba, opts); // -X soffit
    this.addFlatQuad(lsB, lsF, leF, leB, trimRgba, opts); // -X eave fascia
    this.addFlatQuad(lsF, rbF, rtF, leF, trimRgba, opts); // +Z front bargeboard left
    this.addFlatQuad(rbB, lsB, leB, rtB, trimRgba, opts); // -Z back bargeboard left

    // Optional triangular gable end walls inset flush with building footprint
    if (opts.gableWalls !== false) {
      const gx = spanW * 0.5;
      const gz = spanD * 0.5;
      const wallRgba = opts.gableRgba ?? shadeColor(rgba, 0.92);
      const peakY = rh + 0.01;
      // +Z front gable triangle
      this.addFlatQuad(
        xform(-gx, 0, gz),
        xform(gx, 0, gz),
        xform(0, peakY, gz),
        xform(0, peakY, gz),
        wallRgba,
        opts
      );
      // -Z back gable triangle
      this.addFlatQuad(
        xform(gx, 0, -gz),
        xform(-gx, 0, -gz),
        xform(0, peakY, -gz),
        xform(0, peakY, -gz),
        wallRgba,
        opts
      );
    }

    // Optional sculpted ridge cap beam
    if (opts.ridgeCap !== false) {
      const rc = xform(0, rh + th + 0.08, 0);
      this.addBox(rc[0], rc[1], rc[2], th * 1.35, 0.18, spanD + ov * 2 + 0.06, shadeColor(rgba, 1.06), {
        ...opts,
        yaw,
      });
    }
  }

  /**
   * High-density Guadalajara/Tlaquepaque terracotta barrel-tile (teja de barro) roof.
   * Builds structural deck + pitched barrel tile courses + sculpted half-round ridge tiles.
   * Opts: { yaw, overhang, tilePitch, maxCourses, ridgeAlong, singleSlope, gableWalls, groundY }.
   */
  addPitchedTileRoof(cx, y0, cz, widthX, ridgeHeight, depthZ, rgba = [0.72, 0.28, 0.14, 1], opts = {}) {
    const alongX = String(opts.ridgeAlong || "z").toLowerCase() === "x";
    const spanW = Math.max(0.6, Number(alongX ? depthZ : widthX));
    const spanD = Math.max(0.6, Number(alongX ? widthX : depthZ));
    const rh = Math.max(0.2, Number(ridgeHeight));
    const yaw = (opts.yaw ?? 0.0) + (alongX ? Math.PI * 0.5 : 0.0);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const ov = Math.max(0.0, opts.overhang ?? 0.40);
    const th = Math.max(0.08, opts.thickness ?? 0.18);
    const singleSlope = Boolean(opts.singleSlope);

    const xform = (lx, ly, lz) => [
      cx + lx * cy + lz * sy,
      y0 + ly,
      cz - lx * sy + lz * cy,
    ];

    const hx = spanW * 0.5 + ov;
    const hz = spanD * 0.5 + ov;

    // Base structural roof slab
    if (singleSlope) {
      const pBL = xform(-hx, rh + th, -hz);
      const pFL = xform(-hx, rh + th, hz);
      const pFR = xform(hx, th, hz);
      const pBR = xform(hx, th, -hz);
      const sBL = xform(-hx, rh, -hz);
      const sFL = xform(-hx, rh, hz);
      const sFR = xform(hx, 0, hz);
      const sBR = xform(hx, 0, -hz);
      const baseC = shadeColor(rgba, 0.80);
      this.addFlatQuad(pFL, pFR, pBR, pBL, baseC, opts);
      this.addFlatQuad(sBL, sBR, sFR, sFL, shadeColor(rgba, 0.68), opts);
      this.addFlatQuad(sFR, sBR, pBR, pFR, baseC, opts);
      this.addFlatQuad(sBL, sFL, pFL, pBL, baseC, opts);
      this.addFlatQuad(sFL, sFR, pFR, pFL, baseC, opts);
      this.addFlatQuad(sBR, sBL, pBL, pBR, baseC, opts);
    } else {
      this.addGabledRoof(cx, y0, cz, widthX, ridgeHeight, depthZ, shadeColor(rgba, 0.82), {
        ...opts,
        thickness: th,
        overhang: ov,
        ridgeCap: false,
      });
    }

    // Sculpted pitched barrel-tile ribs running down each slope
    const totalLengthZ = spanD + ov * 2;
    const targetPitch = Math.max(0.24, opts.tilePitch ?? 0.45);
    const maxCourses = Math.max(4, Math.round(opts.maxCourses ?? 32));
    const nCourses = clamp(Math.round(totalLengthZ / targetPitch), 3, maxCourses);
    const stepZ = totalLengthZ / nCourses;
    const ribHalfW = Math.min(stepZ * 0.34, 0.14);
    const ribH = Math.min(0.14, ribHalfW * 1.15);

    const addSlopeRib = (xTop, yTop, xBot, yBot, zCenter, ribRgba) => {
      const z0 = zCenter - ribHalfW;
      const z1 = zCenter + ribHalfW;
      const zMid = zCenter;
      // Triangular/barrel-arched extruded terracotta tile rib (3 visible faces + eave cap)
      const tL = xform(xTop, yTop, z0);
      const tC = xform(xTop, yTop + ribH, zMid);
      const tR = xform(xTop, yTop, z1);
      const bL = xform(xBot, yBot, z0);
      const bC = xform(xBot, yBot + ribH, zMid);
      const bR = xform(xBot, yBot, z1);

      if (xBot >= xTop) {
        this.addFlatQuad(tL, tC, bC, bL, ribRgba, opts);
        this.addFlatQuad(tC, tR, bR, bC, shadeColor(ribRgba, 0.92), opts);
        this.addFlatQuad(bL, bC, bR, bR, shadeColor(ribRgba, 0.76), opts);
      } else {
        this.addFlatQuad(tC, tL, bL, bC, ribRgba, opts);
        this.addFlatQuad(tR, tC, bC, bR, shadeColor(ribRgba, 0.92), opts);
        this.addFlatQuad(bR, bC, bL, bL, shadeColor(ribRgba, 0.76), opts);
      }
    };

    for (let i = 0; i < nCourses; i++) {
      const zc = -hz + (i + 0.5) * stepZ;
      // Deterministic subtle terracotta tone variation per course
      const hash = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
      const frac = hash - Math.floor(hash);
      const tileC = shadeColor(rgba, 0.90 + frac * 0.18);
      if (singleSlope) {
        addSlopeRib(-hx + 0.04, rh + th, hx + 0.06, th, zc, tileC);
      } else {
        addSlopeRib(0.02, rh + th, hx + 0.06, th, zc, tileC);
        addSlopeRib(-0.02, rh + th, -hx - 0.06, th, zc, shadeColor(tileC, 0.97));
      }
    }

    // Half-round terracotta ridge cap tiles along spine
    if (!singleSlope) {
      const ridgeTiles = clamp(Math.round(totalLengthZ / 0.65), 4, 28);
      const rStep = totalLengthZ / ridgeTiles;
      for (let i = 0; i < ridgeTiles; i++) {
        const zc = -hz + (i + 0.5) * rStep;
        const p = xform(0, rh + th + ribH * 0.85, zc);
        this.addBox(p[0], p[1], p[2], 0.34, 0.16, rStep * 0.88, shadeColor(rgba, 1.06), { ...opts, yaw });
      }
    }
  }

  /**
   * Deterministic high-density Guadalajara botanical tree cluster (Jacaranda, Tabachín,
   * Primavera, Ficus, Laurel, Pine) with flared trunks, branching boughs, and multi-lobe canopies.
   * Opts: { seed, planter, trunkSegs, canopyLatSegs, canopyLonSegs, groundY, aoStrength }.
   */
  addTreeCluster(cx, y0, cz, count = 3, radius = 4.0, height = 8.5, trunkRgba = [0.22, 0.14, 0.09, 1], foliageRgba = [0.16, 0.36, 0.14, 1], opts = {}) {
    const n = Math.max(1, Math.round(count));
    const spreadR = Math.max(0.0, Number(radius));
    const baseH = Math.max(1.8, Number(height));
    const trunkSegs = clamp(Math.round(opts.trunkSegs ?? 7), 5, 14);
    const latSegs = clamp(Math.round(opts.canopyLatSegs ?? 6), 4, 12);
    const lonSegs = clamp(Math.round(opts.canopyLonSegs ?? 8), 6, 16);

    // Deterministic mulberry32 PRNG (100% reproducible builds)
    let state = (Math.floor(opts.seed ?? 1337) >>> 0) || 1;
    const rand = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const goldenAngle = 2.399963229728653;
    const phase0 = rand() * Math.PI * 2;
    const planterRgba = opts.planterRgba ?? [0.58, 0.46, 0.34, 1];

    for (let i = 0; i < n; i++) {
      let tx = cx;
      let tz = cz;
      if (n > 1) {
        const dist = spreadR * Math.sqrt((i + 0.45) / n);
        const ang = phase0 + i * goldenAngle;
        tx = cx + Math.cos(ang) * dist;
        tz = cz + Math.sin(ang) * dist;
      }

      const h = baseH * (0.82 + 0.34 * rand());
      const trunkH = h * (0.44 + 0.10 * rand());
      const rBot = clamp(h * 0.048, 0.12, 0.65);
      const rTop = rBot * 0.52;

      if (opts.planter) {
        this.addRing(tx, y0, tz, rBot * 1.6, rBot * 2.3, 0.32, 8, planterRgba, opts);
      }

      // Flared trunk anchored cleanly at y0
      this.addCylinder(tx, y0, tz, rBot, rTop, trunkH, trunkSegs, shadeColor(trunkRgba, 0.90 + 0.18 * rand()), {
        ...opts,
        rings: 2,
      });

      // Primary spreading boughs + layered canopy blossom/foliage clusters
      const boughCount = 4 + (i % 2);
      const canopyR = h * (0.28 + 0.08 * rand());
      for (let b = 0; b < boughCount; b++) {
        const ba = (Math.PI * 2 * b) / boughCount + rand() * 0.45;
        const reach = canopyR * (0.62 + 0.34 * rand());
        const bStartY = y0 + trunkH * (0.72 + 0.18 * rand());
        const bMidY = y0 + trunkH + h * 0.15;
        const bEndY = y0 + trunkH + h * (0.24 + 0.14 * rand());
        const ex = tx + Math.cos(ba) * reach;
        const ez = tz + Math.sin(ba) * reach;
        const mx = tx + Math.cos(ba) * reach * 0.52;
        const mz = tz + Math.sin(ba) * reach * 0.52;

        this.addTube(
          [[tx, bStartY, tz], [mx, bMidY, mz], [ex, bEndY, ez]],
          rTop * 0.52,
          5,
          shadeColor(trunkRgba, 0.95),
          opts
        );

        const lobeRx = canopyR * (0.58 + 0.24 * rand());
        const lobeRy = lobeRx * (0.62 + 0.20 * rand());
        const lobeRz = canopyR * (0.58 + 0.24 * rand());
        const shadeF = 0.84 + 0.26 * rand();
        this.addSphere(ex, bEndY + lobeRy * 0.25, ez, lobeRx, lobeRy, lobeRz, latSegs, lonSegs, shadeColor(foliageRgba, shadeF), opts);
      }

      // Upper crown dome cluster
      const crownR = canopyR * (0.76 + 0.16 * rand());
      const crownY = y0 + h - crownR * 0.72;
      this.addSphere(tx, crownY, tz, crownR * 1.12, crownR * 0.74, crownR * 1.08, latSegs, lonSegs, shadeColor(foliageRgba, 1.05), opts);
    }
  }
}

export class GltfSceneBuilder {
  constructor(sceneName = "GDL_Shard_Scene") {
    this.sceneName = sceneName;
    this.materials = [];
    this.meshGroups = []; // { name, primitives: MeshBuilder[] }
    this.nodes = [];
    this.rootNodes = [];
  }

  addMaterial(name, opts = {}) {
    if (name && typeof name === "object" && !Array.isArray(name)) {
      opts = name;
      name = String(opts.name || `Material_${this.materials.length}`);
    }
    const matName = String(name || `Material_${this.materials.length}`);
    const mat = {
      name: matName,
      pbrMetallicRoughness: {
        baseColorFactor: opts.baseColorFactor ?? [1, 1, 1, 1],
        metallicFactor: opts.metallicFactor ?? 0.0,
        roughnessFactor: opts.roughnessFactor ?? 0.85,
      },
    };
    if (opts.emissiveFactor) {
      mat.emissiveFactor = opts.emissiveFactor;
    }
    if (opts.doubleSided) {
      mat.doubleSided = true;
    }
    if (opts.alphaMode && opts.alphaMode !== "OPAQUE") {
      mat.alphaMode = opts.alphaMode;
    }
    const idx = this.materials.length;
    this.materials.push(mat);
    return idx;
  }

  createMeshGroup(name) {
    const group = { name, primitives: [] };
    const idx = this.meshGroups.length;
    this.meshGroups.push(group);
    return {
      index: idx,
      addPrimitive: (materialIndex, primName = `${name}_p${group.primitives.length}`) => {
        const mb = new MeshBuilder(primName, materialIndex);
        group.primitives.push(mb);
        return mb;
      },
    };
  }

  addNode({ name, mesh, translation, rotation, scale, children, extras, isRoot = false }) {
    const node = { name };
    if (mesh !== undefined) node.mesh = mesh;
    if (translation) node.translation = translation;
    if (rotation) node.rotation = rotation;
    if (scale) node.scale = scale;
    if (children && children.length) node.children = children;
    if (extras) node.extras = extras;
    const idx = this.nodes.length;
    this.nodes.push(node);
    if (isRoot) {
      this.rootNodes.push(idx);
    }
    return idx;
  }

  buildGlb() {
    if (this.materials.length === 0) {
      this.addMaterial("Default_Cantera", { roughnessFactor: 0.88, metallicFactor: 0.02 });
    }

    const chunks = [];
    const bufferViews = [];
    const accessors = [];
    const gltfMeshes = [];

    let byteOffset = 0;
    let totalVerts = 0;
    let totalTris = 0;
    const globalMin = [Infinity, Infinity, Infinity];
    const globalMax = [-Infinity, -Infinity, -Infinity];

    const pushBuffer = (buf, target) => {
      const pad = (4 - (byteOffset % 4)) % 4;
      if (pad > 0) {
        chunks.push(Buffer.alloc(pad));
        byteOffset += pad;
      }
      const viewIdx = bufferViews.length;
      const bv = {
        buffer: 0,
        byteOffset,
        byteLength: buf.byteLength,
      };
      if (target) bv.target = target;
      bufferViews.push(bv);
      chunks.push(buf);
      byteOffset += buf.byteLength;
      return viewIdx;
    };

    for (const grp of this.meshGroups) {
      const primDefs = [];
      for (const mb of grp.primitives) {
        if (mb.vertexCount === 0 || mb.indices.length === 0) continue;

        const vCount = mb.vertexCount;
        const posArr = new Float32Array(mb.positions);
        const normArr = new Float32Array(mb.normals);
        const uvArr = new Float32Array(mb.uvs);
        const colArr = new Uint8Array(mb.colors);

        const min = [Infinity, Infinity, Infinity];
        const max = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < posArr.length; i += 3) {
          const x = posArr[i], y = posArr[i + 1], z = posArr[i + 2];
          if (x < min[0]) min[0] = x;
          if (y < min[1]) min[1] = y;
          if (z < min[2]) min[2] = z;
          if (x > max[0]) max[0] = x;
          if (y > max[1]) max[1] = y;
          if (z > max[2]) max[2] = z;
          if (x < globalMin[0]) globalMin[0] = x;
          if (y < globalMin[1]) globalMin[1] = y;
          if (z < globalMin[2]) globalMin[2] = z;
          if (x > globalMax[0]) globalMax[0] = x;
          if (y > globalMax[1]) globalMax[1] = y;
          if (z > globalMax[2]) globalMax[2] = z;
        }

        const useUint32 = vCount > 65535;
        const idxArr = useUint32 ? new Uint32Array(mb.indices) : new Uint16Array(mb.indices);

        const posBv = pushBuffer(Buffer.from(posArr.buffer, posArr.byteOffset, posArr.byteLength), TARGET_ARRAY_BUFFER);
        const posAcc = accessors.length;
        accessors.push({
          bufferView: posBv,
          componentType: COMPONENT_FLOAT,
          count: vCount,
          type: "VEC3",
          min: min.map((n) => Number(n.toFixed(6))),
          max: max.map((n) => Number(n.toFixed(6))),
        });

        const normBv = pushBuffer(Buffer.from(normArr.buffer, normArr.byteOffset, normArr.byteLength), TARGET_ARRAY_BUFFER);
        const normAcc = accessors.length;
        accessors.push({
          bufferView: normBv,
          componentType: COMPONENT_FLOAT,
          count: vCount,
          type: "VEC3",
        });

        const uvBv = pushBuffer(Buffer.from(uvArr.buffer, uvArr.byteOffset, uvArr.byteLength), TARGET_ARRAY_BUFFER);
        const uvAcc = accessors.length;
        accessors.push({
          bufferView: uvBv,
          componentType: COMPONENT_FLOAT,
          count: vCount,
          type: "VEC2",
        });

        const colBv = pushBuffer(Buffer.from(colArr.buffer, colArr.byteOffset, colArr.byteLength), TARGET_ARRAY_BUFFER);
        const colAcc = accessors.length;
        accessors.push({
          bufferView: colBv,
          componentType: COMPONENT_UNSIGNED_BYTE,
          normalized: true,
          count: vCount,
          type: "VEC4",
        });

        const idxBv = pushBuffer(Buffer.from(idxArr.buffer, idxArr.byteOffset, idxArr.byteLength), TARGET_ELEMENT_ARRAY_BUFFER);
        const idxAcc = accessors.length;
        accessors.push({
          bufferView: idxBv,
          componentType: useUint32 ? COMPONENT_UNSIGNED_INT : COMPONENT_UNSIGNED_SHORT,
          count: idxArr.length,
          type: "SCALAR",
        });

        primDefs.push({
          attributes: {
            POSITION: posAcc,
            NORMAL: normAcc,
            TEXCOORD_0: uvAcc,
            COLOR_0: colAcc,
          },
          indices: idxAcc,
          material: mb.materialIndex,
          mode: 4,
        });

        totalVerts += vCount;
        totalTris += idxArr.length / 3;
      }
      gltfMeshes.push({ name: grp.name, primitives: primDefs });
    }

    const binPad = (4 - (byteOffset % 4)) % 4;
    if (binPad > 0) {
      chunks.push(Buffer.alloc(binPad));
      byteOffset += binPad;
    }
    const binBuffer = Buffer.concat(chunks);

    const rootList = this.rootNodes.length > 0 ? this.rootNodes : this.nodes.map((_, i) => i);
    const gltf = {
      asset: {
        version: "2.0",
        generator: "gdl-3d-city-workers/scripts/gltf_builder.mjs",
      },
      scene: 0,
      scenes: [{ name: this.sceneName, nodes: rootList }],
      nodes: this.nodes,
      materials: this.materials,
      meshes: gltfMeshes,
      accessors,
      bufferViews,
      buffers: [{ byteLength: binBuffer.byteLength }],
    };

    const jsonRaw = Buffer.from(JSON.stringify(gltf), "utf8");
    const jsonPadLen = (4 - (jsonRaw.byteLength % 4)) % 4;
    const jsonChunk = jsonPadLen > 0 ? Buffer.concat([jsonRaw, Buffer.alloc(jsonPadLen, 0x20)]) : jsonRaw;

    const totalLength = 12 + 8 + jsonChunk.byteLength + 8 + binBuffer.byteLength;
    const header = Buffer.alloc(12);
    header.writeUInt32LE(GLB_MAGIC, 0);
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(totalLength, 8);

    const jsonHdr = Buffer.alloc(8);
    jsonHdr.writeUInt32LE(jsonChunk.byteLength, 0);
    jsonHdr.writeUInt32LE(CHUNK_JSON, 4);

    const binHdr = Buffer.alloc(8);
    binHdr.writeUInt32LE(binBuffer.byteLength, 0);
    binHdr.writeUInt32LE(CHUNK_BIN, 4);

    const glb = Buffer.concat([header, jsonHdr, jsonChunk, binHdr, binBuffer]);
    return {
      glb,
      stats: {
        bytes: glb.byteLength,
        kb: Number((glb.byteLength / 1024).toFixed(2)),
        vertices: totalVerts,
        triangles: Math.round(totalTris),
        nodes: this.nodes.length,
        meshes: gltfMeshes.length,
        materials: this.materials.length,
        bboxMin: globalMin.map((n) => Number(n.toFixed(4))),
        bboxMax: globalMax.map((n) => Number(n.toFixed(4))),
      },
    };
  }

  writeGlb(filePath) {
    const out = this.buildGlb();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, out.glb);
    return out.stats;
  }
}
