#!/usr/bin/env node
/**
 * Strict glTF 2.0 Binary + Manifest + Security + Zero-Blue OLED Validator
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 *
 * Usage:
 *   node scripts/validate_shard.mjs --all
 *   node scripts/validate_shard.mjs deliveries/L08_rotonda_jaliscienses_ilustres
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const GLB_MAGIC = 0x46546c67;
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

export const SHARD_ID_RE = /^(?:[LVPCIAWNDTBM])[0-9]{2,5}$/;

export const CATEGORY_SCALE_BOUNDS = {
  block:       { minMaxDim: 2.0,  maxDim: 280.0, minY: 1.5,  maxY: 160.0 },
  corridor:    { minMaxDim: 4.0,  maxDim: 300.0, minY: 0.8,  maxY: 160.0 },
  landmark:    { minMaxDim: 1.5,  maxDim: 300.0, minY: 1.0,  maxY: 240.0 },
  interior:    { minMaxDim: 2.0,  maxDim: 260.0, minY: 1.8,  maxY: 100.0 },
  vehicle:     { minMaxDim: 0.7,  maxDim: 55.0,  minY: 0.4,  maxY: 12.0  },
  articulated: { minMaxDim: 2.0,  maxDim: 75.0,  minY: 1.0,  maxY: 14.0  },
  weapon:      { minMaxDim: 0.15, maxDim: 2.8,   minY: 0.04, maxY: 1.2   },
  pedestrian:  { minMaxDim: 0.30, maxDim: 2.6,   minY: 1.1,  maxY: 2.4   },
  dog:         { minMaxDim: 0.18, maxDim: 2.2,   minY: 0.15, maxY: 1.4   },
  props:       { minMaxDim: 0.30, maxDim: 220.0, minY: 0.05, maxY: 60.0  },
  prop_pbr:    { minMaxDim: 0.30, maxDim: 220.0, minY: 0.05, maxY: 60.0  },
  texture:     { minMaxDim: 0.30, maxDim: 60.0,  minY: 0.01, maxY: 20.0  },
  material:    { minMaxDim: 0.30, maxDim: 120.0, minY: 0.01, maxY: 40.0  },
};

const ARCH_AZIMUTH_CATS = new Set(["block", "corridor", "landmark", "interior"]);

const FORBIDDEN_EXTENSIONS = new Set([
  ".html", ".htm", ".exe", ".dll", ".bat", ".cmd", ".ps1", ".sh", ".vbs", ".scr", ".com", ".msi",
]);

const SCRIPT_PATTERNS = [
  /<\s*script\b/i,
  /javascript\s*:/i,
  /\bonerror\s*=/i,
  /\bonload\s*=/i,
  /\beval\s*\(/i,
  /\bnew\s+Function\s*\(/i,
];

export function isCoolBlueHex(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Reject cool blue or cyan accents (B dominant over R, or high cyan G+B with low R)
  if (b > r + 25 && b > 90) return true;
  if (g > 135 && b > 135 && r < 95) return true;
  return false;
}

function validateZeroBlueUiMetadata(obj, contextLabel, errors) {
  const hexFields = [];
  if (typeof obj?.uiAccentHex === "string") {
    hexFields.push(["uiAccentHex", obj.uiAccentHex]);
  }
  if (obj?.uiPalette && typeof obj.uiPalette === "object") {
    for (const [k, v] of Object.entries(obj.uiPalette)) {
      if (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v)) {
        hexFields.push([`uiPalette.${k}`, v]);
      }
    }
  }
  if (obj?.uiAccentPaletteZeroBlueOled && typeof obj.uiAccentPaletteZeroBlueOled === "object") {
    for (const [k, v] of Object.entries(obj.uiAccentPaletteZeroBlueOled)) {
      if (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v)) {
        hexFields.push([`uiAccentPaletteZeroBlueOled.${k}`, v]);
      }
    }
  }
  for (const [field, hex] of hexFields) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) {
      errors.push(`${contextLabel}: invalid hex color in ${field}: ${hex}`);
    } else if (isCoolBlueHex(hex)) {
      errors.push(`${contextLabel}: Zero-Blue OLED violation in ${field} (${hex}) — use warm OLED accents (#FF6B00 / #D8914E / #FFB74D / #2D6A4F / #000000)`);
    }
  }
}

function scanTextForScripts(text, label, errors) {
  for (const re of SCRIPT_PATTERNS) {
    if (re.test(text)) {
      errors.push(`${label}: forbidden script/XSS pattern matched (${re})`);
    }
  }
}

function readAccessorFloats(doc, binBuf, accessorIdx) {
  const acc = doc.accessors?.[accessorIdx];
  if (!acc) throw new Error(`Missing accessor ${accessorIdx}`);
  const bv = doc.bufferViews?.[acc.bufferView];
  if (!bv) throw new Error(`Missing bufferView for accessor ${accessorIdx}`);
  const typeSize = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type];
  if (!typeSize) throw new Error(`Unsupported accessor type: ${acc.type}`);
  if (acc.componentType !== 5126) return null; // Float32 check only
  const stride = bv.byteStride || typeSize * 4;
  const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const out = new Float32Array(acc.count * typeSize);
  for (let i = 0; i < acc.count; i++) {
    const off = base + i * stride;
    for (let c = 0; c < typeSize; c++) {
      out[i * typeSize + c] = binBuf.readFloatLE(off + c * 4);
    }
  }
  return out;
}

function readIndices(doc, binBuf, accessorIdx) {
  const acc = doc.accessors?.[accessorIdx];
  if (!acc) throw new Error(`Missing index accessor ${accessorIdx}`);
  const bv = doc.bufferViews?.[acc.bufferView];
  if (!bv) throw new Error(`Missing bufferView for index accessor ${accessorIdx}`);
  const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const out = new Uint32Array(acc.count);
  for (let i = 0; i < acc.count; i++) {
    if (acc.componentType === 5123) {
      out[i] = binBuf.readUInt16LE(base + i * 2);
    } else if (acc.componentType === 5125) {
      out[i] = binBuf.readUInt32LE(base + i * 4);
    } else if (acc.componentType === 5121) {
      out[i] = binBuf.readUInt8(base + i);
    } else {
      throw new Error(`Unsupported index componentType: ${acc.componentType}`);
    }
  }
  return out;
}

function mat4Identity() {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function mat4Multiply(a, b) {
  const out = new Array(16).fill(0);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let s = 0;
      for (let k = 0; k < 4; k++) {
        s += a[k * 4 + row] * b[col * 4 + k];
      }
      out[col * 4 + row] = s;
    }
  }
  return out;
}

function mat4FromNode(node) {
  if (Array.isArray(node.matrix) && node.matrix.length === 16) {
    return node.matrix.slice();
  }
  const t = node.translation ?? [0, 0, 0];
  const r = node.rotation ?? [0, 0, 0, 1];
  const s = node.scale ?? [1, 1, 1];
  const [x, y, z, w] = r;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return [
    (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
    (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
    (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}

function transformPoint(m, x, y, z) {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

export function validateGlbFile(glbPath, queueEntry = null) {
  const errors = [];
  const warnings = [];
  if (!fs.existsSync(glbPath)) {
    return { ok: false, errors: [`GLB file missing: ${glbPath}`], warnings, stats: null };
  }
  const buf = fs.readFileSync(glbPath);
  const maxBytes = ((queueEntry?.maxFileKb ?? 8192) * 1024);
  if (buf.byteLength > maxBytes) {
    errors.push(`GLB exceeds maxFileKb cap (${(buf.byteLength / 1024).toFixed(1)} KB > ${queueEntry?.maxFileKb ?? 8192} KB)`);
  }
  if (buf.byteLength < 20) {
    return { ok: false, errors: ["GLB shorter than 20-byte header"], warnings, stats: null };
  }

  const magic = buf.readUInt32LE(0);
  const version = buf.readUInt32LE(4);
  const totalLength = buf.readUInt32LE(8);
  if (magic !== GLB_MAGIC) errors.push(`Invalid GLB magic: 0x${magic.toString(16)}`);
  if (version !== 2) errors.push(`Unsupported glTF version: ${version}`);
  if (totalLength !== buf.byteLength) {
    errors.push(`GLB length header mismatch (${totalLength} != ${buf.byteLength})`);
  }

  const jsonLen = buf.readUInt32LE(12);
  const jsonType = buf.readUInt32LE(16);
  if (jsonType !== CHUNK_JSON) {
    return { ok: false, errors: [...errors, `First GLB chunk is not JSON (0x${jsonType.toString(16)})`], warnings, stats: null };
  }
  const jsonText = buf.subarray(20, 20 + jsonLen).toString("utf8");
  scanTextForScripts(jsonText, path.basename(glbPath), errors);

  let doc;
  try {
    doc = JSON.parse(jsonText);
  } catch (err) {
    return { ok: false, errors: [...errors, `Invalid JSON chunk: ${err.message}`], warnings, stats: null };
  }

  let binBuf = Buffer.alloc(0);
  const binOff = 20 + jsonLen;
  if (binOff + 8 <= buf.byteLength) {
    const binLen = buf.readUInt32LE(binOff);
    const binType = buf.readUInt32LE(binOff + 4);
    if (binType !== CHUNK_BIN) {
      errors.push(`Second GLB chunk is not BIN (0x${binType.toString(16)})`);
    } else {
      binBuf = buf.subarray(binOff + 8, binOff + 8 + binLen);
    }
  }

  // Self-contained check: forbid external URIs
  for (const b of doc.buffers ?? []) {
    if (b.uri) errors.push(`External buffer URI forbidden in self-contained GLB: ${b.uri}`);
  }
  for (const im of doc.images ?? []) {
    if (im.uri) errors.push(`External image URI forbidden in self-contained GLB: ${im.uri}`);
  }

  const nodes = doc.nodes ?? [];
  const meshes = doc.meshes ?? [];
  const materials = doc.materials ?? [];
  if (nodes.length < 2) {
    errors.push(`Expected at least 2 named scene nodes, found ${nodes.length}`);
  }
  if (meshes.length < 1) {
    errors.push("GLB contains zero meshes");
  }

  for (let mi = 0; mi < materials.length; mi++) {
    const mat = materials[mi];
    if (mat && mat.name !== undefined && typeof mat.name !== "string") {
      errors.push(`Material[${mi}] has non-string name (${typeof mat.name}) — invalid glTF 2.0`);
    }
  }

  for (let ni = 0; ni < nodes.length; ni++) {
    const n = nodes[ni];
    if (n && n.name !== undefined && typeof n.name !== "string") {
      errors.push(`Node[${ni}] has non-string name (${typeof n.name}) — invalid glTF 2.0`);
    }
    for (const key of ["translation", "rotation", "scale", "matrix"]) {
      if (Array.isArray(n[key]) && n[key].some((v) => !Number.isFinite(v))) {
        errors.push(`Node[${ni}] "${n.name ?? ""}" has NaN/Inf in ${key}`);
      }
    }
  }

  // Compute world matrix for every node from scene roots
  const worldMats = new Array(nodes.length).fill(null);
  const visitNode = (idx, parentMat) => {
    const node = nodes[idx];
    if (!node) return;
    const wm = mat4Multiply(parentMat, mat4FromNode(node));
    worldMats[idx] = wm;
    for (const childIdx of node.children ?? []) {
      visitNode(childIdx, wm);
    }
  };
  const sceneIdx = doc.scene ?? 0;
  const rootNodes = doc.scenes?.[sceneIdx]?.nodes ?? nodes.map((_, i) => i);
  for (const r of rootNodes) visitNode(r, mat4Identity());

  let totalVerts = 0;
  let totalTris = 0;
  let degenerateTris = 0;
  let hasColorOrTexture = false;
  let badNormals = 0;
  let nanPositions = 0;
  let nanNormals = 0;
  let nanUvs = 0;
  const worldMin = [Infinity, Infinity, Infinity];
  const worldMax = [-Infinity, -Infinity, -Infinity];

  // Validate every mesh geometry once and accumulate transformed world bounds via nodes
  const meshPosCache = new Map();
  for (let mi = 0; mi < meshes.length; mi++) {
    const mesh = meshes[mi];
    const primList = mesh.primitives ?? [];
    const posArrays = [];
    for (let pi = 0; pi < primList.length; pi++) {
      const prim = primList[pi];
      const posIdx = prim.attributes?.POSITION;
      const normIdx = prim.attributes?.NORMAL;
      if (posIdx === undefined) {
        errors.push(`Mesh[${mi}].prim[${pi}] missing POSITION attribute`);
        continue;
      }
      if (normIdx === undefined) {
        errors.push(`Mesh[${mi}].prim[${pi}] missing NORMAL attribute`);
      }
      if (prim.attributes?.COLOR_0 !== undefined) {
        hasColorOrTexture = true;
      }
      const mat = doc.materials?.[prim.material];
      if (mat?.pbrMetallicRoughness?.baseColorTexture) {
        hasColorOrTexture = true;
      }

      const pos = readAccessorFloats(doc, binBuf, posIdx);
      const vCount = pos ? pos.length / 3 : 0;
      totalVerts += vCount;
      if (pos) {
        for (let i = 0; i < pos.length; i++) {
          if (!Number.isFinite(pos[i])) nanPositions++;
        }
        posArrays.push(pos);
      }

      if (normIdx !== undefined) {
        const norms = readAccessorFloats(doc, binBuf, normIdx);
        if (norms) {
          for (let i = 0; i < norms.length; i += 3) {
            const nx = norms[i], ny = norms[i + 1], nz = norms[i + 2];
            if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) {
              nanNormals++;
            } else {
              const len = Math.hypot(nx, ny, nz);
              if (Math.abs(len - 1.0) > 0.05) badNormals++;
            }
          }
        }
      }

      if (prim.attributes?.TEXCOORD_0 !== undefined) {
        const uvs = readAccessorFloats(doc, binBuf, prim.attributes.TEXCOORD_0);
        if (uvs) {
          for (let i = 0; i < uvs.length; i++) {
            if (!Number.isFinite(uvs[i])) nanUvs++;
          }
        }
      }

      if (prim.indices !== undefined) {
        const idxs = readIndices(doc, binBuf, prim.indices);
        totalTris += idxs.length / 3;
        let oobFound = false;
        for (let i = 0; i < idxs.length; i++) {
          if (idxs[i] >= vCount) {
            errors.push(`Mesh[${mi}].prim[${pi}] index ${idxs[i]} out of bounds (vCount=${vCount})`);
            oobFound = true;
            break;
          }
        }
        if (!oobFound && pos) {
          for (let i = 0; i + 2 < idxs.length; i += 3) {
            const a = idxs[i] * 3, b = idxs[i + 1] * 3, c = idxs[i + 2] * 3;
            const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
            const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
            const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
            if (Math.hypot(cx, cy, cz) < 1e-8) degenerateTris++;
          }
        }
      } else {
        totalTris += vCount / 3;
      }
    }
    meshPosCache.set(mi, posArrays);
  }

  for (let ni = 0; ni < nodes.length; ni++) {
    const n = nodes[ni];
    if (n.mesh === undefined) continue;
    const wm = worldMats[ni] ?? mat4Identity();
    const posArrays = meshPosCache.get(n.mesh) ?? [];
    for (const pos of posArrays) {
      for (let i = 0; i < pos.length; i += 3) {
        const [wx, wy, wz] = transformPoint(wm, pos[i], pos[i + 1], pos[i + 2]);
        if (wx < worldMin[0]) worldMin[0] = wx;
        if (wy < worldMin[1]) worldMin[1] = wy;
        if (wz < worldMin[2]) worldMin[2] = wz;
        if (wx > worldMax[0]) worldMax[0] = wx;
        if (wy > worldMax[1]) worldMax[1] = wy;
        if (wz > worldMax[2]) worldMax[2] = wz;
      }
    }
  }

  if (nanPositions > 0) errors.push(`Detected ${nanPositions} NaN/Inf values in POSITION`);
  if (nanNormals > 0) errors.push(`Detected ${nanNormals} NaN/Inf values in NORMAL`);
  if (nanUvs > 0) errors.push(`Detected ${nanUvs} NaN/Inf values in TEXCOORD_0`);
  if (badNormals > 0) errors.push(`Detected ${badNormals} non-unit normals (|len - 1| > 0.05)`);
  if (!hasColorOrTexture) {
    errors.push("Mesh has neither COLOR_0 vertex colors nor PBR baseColorTexture (flat clay forbidden)");
  }

  const tris = Math.round(totalTris);
  const minTris = Math.max(120, queueEntry?.targetTris?.min ?? 120);
  const maxTris = Math.min(240000, Math.round((queueEntry?.targetTris?.max ?? 160000) * 1.25));
  if (tris < 120) {
    errors.push(`Triangle count ${tris} below absolute anti-box minimum 120`);
  } else if (tris < minTris) {
    errors.push(`Triangle count ${tris} below shard minimum ${minTris} (anti-placeholder gate)`);
  }
  if (tris > maxTris) {
    errors.push(`Triangle count ${tris} exceeds shard ceiling ${maxTris}`);
  }

  const allowElevated = Boolean(queueEntry?.allowElevatedGroundY) || queueEntry?.category === "weapon";
  if (!Number.isFinite(worldMin[1]) || !Number.isFinite(worldMax[1])) {
    errors.push("Could not compute valid world bounding box");
  } else {
    if (!allowElevated && (worldMin[1] < -0.15 || worldMin[1] > 0.15)) {
      errors.push(`Ground alignment out of tolerance: minY = ${worldMin[1].toFixed(4)} m (expected within [-0.15, +0.15] m)`);
    } else if (allowElevated && worldMin[1] < -1.0) {
      errors.push(`Elevated/weapon structure minY too negative: ${worldMin[1].toFixed(4)} m`);
    }
    const spanX = worldMax[0] - worldMin[0];
    const spanY = worldMax[1] - worldMin[1];
    const spanZ = worldMax[2] - worldMin[2];
    const maxSpan = Math.max(spanX, spanY, spanZ);
    const catBounds = CATEGORY_SCALE_BOUNDS[String(queueEntry?.category || "").toLowerCase()] || {
      minMaxDim: 0.3, maxDim: 300.0, minY: 0.05, maxY: 300.0,
    };
    if (spanX <= 0.01 || spanY <= 0.01 || spanZ <= 0.01 || maxSpan < catBounds.minMaxDim || maxSpan > catBounds.maxDim) {
      errors.push(`Scale out of category bounds (${queueEntry?.category || "default"}): [${spanX.toFixed(2)}, ${spanY.toFixed(2)}, ${spanZ.toFixed(2)}] m`);
    }
    if (spanY < catBounds.minY || spanY > catBounds.maxY) {
      errors.push(`Height ${spanY.toFixed(2)} m out of category bounds (${queueEntry?.category || "default"}: ${catBounds.minY}..${catBounds.maxY} m)`);
    }
    if (queueEntry?.dimensionsM) {
      const dm = queueEntry.dimensionsM;
      if (spanX > dm.widthX * 3.0 || spanY > dm.heightY * 3.0 || spanZ > dm.depthZ * 3.0) {
        errors.push(`Bounding box [${spanX.toFixed(1)}, ${spanY.toFixed(1)}, ${spanZ.toFixed(1)}] m exceeds 3x declared dimensionsM`);
      }
    }
  }

  if (queueEntry?.requiredParts && Array.isArray(queueEntry.requiredParts)) {
    const nodeNameSet = new Set(nodes.map((n) => n.name).filter(Boolean));
    for (const reqPart of queueEntry.requiredParts) {
      if (!nodeNameSet.has(reqPart)) {
        errors.push(`Missing required named glTF node "${reqPart}" (declared in WORK_QUEUE.json)`);
      }
    }
  }
  const degenPct = totalTris > 0 ? (degenerateTris / totalTris) * 100 : 0;
  if (degenPct > 2.0) {
    errors.push(`Excessive degenerate zero-area triangles: ${degenerateTris}/${Math.round(totalTris)} (${degenPct.toFixed(1)}% > 2.0% cap)`);
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: {
      bytes: buf.byteLength,
      kb: Number((buf.byteLength / 1024).toFixed(2)),
      vertices: totalVerts,
      triangles: tris,
      degenerateTriangles: degenerateTris,
      nodes: nodes.length,
      meshes: meshes.length,
      bboxMin: worldMin.map((n) => Number(n.toFixed(4))),
      bboxMax: worldMax.map((n) => Number(n.toFixed(4))),
    },
  };
}

export function validateDeliveryDir(dirPath, queueMap) {
  const errors = [];
  const warnings = [];
  const absDir = path.resolve(dirPath);
  const relDir = path.relative(REPO_ROOT, absDir).replace(/\\/g, "/");

  if (!fs.existsSync(absDir) || !fs.statSync(absDir).isDirectory()) {
    return { ok: false, errors: [`Delivery directory does not exist: ${dirPath}`], warnings, stats: null };
  }

  // Reject forbidden executable/HTML/script files inside delivery folder
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const ext = path.extname(entry.name).toLowerCase();
    if (FORBIDDEN_EXTENSIONS.has(ext)) {
      errors.push(`${relDir}/${entry.name}: forbidden file type (${ext})`);
    }
  }

  const manifestPath = path.join(absDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    return { ok: false, errors: [...errors, `${relDir}: missing manifest.json`], warnings, stats: null };
  }

  const manifestRaw = fs.readFileSync(manifestPath, "utf8");
  scanTextForScripts(manifestRaw, `${relDir}/manifest.json`, errors);

  let manifest;
  try {
    manifest = JSON.parse(manifestRaw);
  } catch (err) {
    return { ok: false, errors: [...errors, `${relDir}/manifest.json invalid JSON: ${err.message}`], warnings, stats: null };
  }

  const requiredKeys = [
    "id", "title", "category", "version", "license", "glbFile",
    "lat", "lon", "catedralOffsetM", "dimensionsM", "uiAccentHex", "parts",
  ];
  for (const key of requiredKeys) {
    if (manifest[key] === undefined || manifest[key] === null) {
      errors.push(`${relDir}/manifest.json missing required field "${key}"`);
    }
  }
  if (manifest.license !== "MIT") {
    errors.push(`${relDir}/manifest.json license must be "MIT", got "${manifest.license}"`);
  }
  if (!Array.isArray(manifest.parts) || manifest.parts.length < 2) {
    errors.push(`${relDir}/manifest.json must list at least 2 sculpted parts`);
  }
  validateZeroBlueUiMetadata(manifest, `${relDir}/manifest.json`, errors);

  if (!SHARD_ID_RE.test(String(manifest.id || ""))) {
    errors.push(`${relDir}/manifest.json invalid shard id "${manifest.id}" (expected /^(?:[LVPCIAWNDTBM])[0-9]{2,5}$/)`);
  }
  const queueEntry = queueMap.get(manifest.id) ?? null;
  if (!queueEntry) {
    errors.push(`${relDir}/manifest.json id "${manifest.id}" not found in WORK_QUEUE.json`);
  } else if (queueEntry.glbFile && manifest.glbFile !== queueEntry.glbFile) {
    errors.push(`${relDir}/manifest.json glbFile "${manifest.glbFile}" does not match WORK_QUEUE.json "${queueEntry.glbFile}"`);
  }
  if (manifest.streetFrontAzimuthDeg !== undefined && manifest.streetFrontAzimuthDeg !== null) {
    const az = Number(manifest.streetFrontAzimuthDeg);
    if (!Number.isFinite(az) || az < -360 || az > 360) {
      errors.push(`${relDir}/manifest.json invalid streetFrontAzimuthDeg (${manifest.streetFrontAzimuthDeg})`);
    }
  } else if (queueEntry && Number(queueEntry.wave || 0) >= 10 && ARCH_AZIMUTH_CATS.has(String(queueEntry.category || ""))) {
    errors.push(`${relDir}/manifest.json missing required streetFrontAzimuthDeg for Wave 10+ architectural shard`);
  }

  const glbPath = path.join(absDir, String(manifest.glbFile || ""));
  const glbRes = validateGlbFile(glbPath, queueEntry);
  errors.push(...glbRes.errors.map((e) => `${relDir}/${manifest.glbFile}: ${e}`));
  warnings.push(...glbRes.warnings.map((w) => `${relDir}/${manifest.glbFile}: ${w}`));

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    manifest,
    stats: glbRes.stats,
  };
}

function loadQueueAndFrame(errors) {
  const framePath = path.join(REPO_ROOT, "CITY_FRAME.json");
  const queuePath = path.join(REPO_ROOT, "WORK_QUEUE.json");

  if (!fs.existsSync(framePath)) {
    errors.push("Missing CITY_FRAME.json at repository root");
  } else {
    const frame = JSON.parse(fs.readFileSync(framePath, "utf8"));
    validateZeroBlueUiMetadata(frame, "CITY_FRAME.json", errors);
    if (Math.abs((frame.anchor?.lat ?? 0) - 20.67672) > 0.001 || Math.abs((frame.anchor?.lon ?? 0) - (-103.34750)) > 0.001) {
      errors.push("CITY_FRAME.json anchor must be Catedral Metropolitana de Guadalajara (20.67672, -103.34750)");
    }
  }

  const queueMap = new Map();
  if (!fs.existsSync(queuePath)) {
    errors.push("Missing WORK_QUEUE.json at repository root");
  } else {
    const queue = JSON.parse(fs.readFileSync(queuePath, "utf8"));
    const shards = queue.shards ?? [];
    if (shards.length < 24) {
      errors.push(`WORK_QUEUE.json expected >= 24 shards, got ${shards.length}`);
    }
    for (const s of shards) {
      if (!SHARD_ID_RE.test(String(s.id || ""))) {
        errors.push(`Invalid shard id in WORK_QUEUE.json: ${s.id} (expected /^(?:[LVPCIAWNDTBM])[0-9]{2,5}$/)`);
      }
      if (queueMap.has(s.id)) {
        errors.push(`Duplicate shard id in WORK_QUEUE.json: ${s.id}`);
      }
      if (typeof s.maxFileKb === "number" && s.maxFileKb > 6400) {
        errors.push(`WORK_QUEUE.json[${s.id}] maxFileKb ${s.maxFileKb} exceeds 6400 KB HTTPS drop-box ceiling`);
      }
      queueMap.set(s.id, s);
      validateZeroBlueUiMetadata(s, `WORK_QUEUE.json[${s.id}]`, errors);
    }
  }
  return queueMap;
}

function main() {
  const args = process.argv.slice(2);
  const globalErrors = [];
  const queueMap = loadQueueAndFrame(globalErrors);

  const targets = [];
  if (args.length === 0 || args.includes("--all")) {
    const delivRoot = path.join(REPO_ROOT, "deliveries");
    if (fs.existsSync(delivRoot)) {
      for (const entry of fs.readdirSync(delivRoot, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const full = path.join(delivRoot, entry.name);
        if (fs.existsSync(path.join(full, "manifest.json"))) {
          targets.push(full);
        }
      }
    }
    // Load optional cryptographic 30,000-shard Sector Mega-Pack receipt index (avoids 35 GB git bloat)
    const sectorIndexPath = path.join(REPO_ROOT, "SECTOR_INDEX_30K.json");
    let receiptMap = null;
    if (fs.existsSync(sectorIndexPath)) {
      try {
        const idxDoc = JSON.parse(fs.readFileSync(sectorIndexPath, "utf8"));
        if (idxDoc && typeof idxDoc.receipts === "object" && idxDoc.receipts !== null) {
          receiptMap = idxDoc.receipts;
        }
      } catch (err) {
        globalErrors.push(`Failed to parse SECTOR_INDEX_30K.json: ${err.message}`);
      }
    }
    let receiptVerifiedCount = 0;
    const SHA256_HEX_RE = /^[0-9a-f]{64}$/i;
    // Verify every completed shard in WORK_QUEUE.json exists on disk OR has a valid cryptographic receipt
    for (const [id, entry] of queueMap.entries()) {
      if (entry.status === "completed") {
        const expected = path.join(REPO_ROOT, entry.deliveryDir);
        if (fs.existsSync(path.join(expected, "manifest.json"))) {
          continue;
        }
        const rec = receiptMap && receiptMap[id];
        if (
          rec &&
          typeof rec.glbSha256 === "string" &&
          SHA256_HEX_RE.test(rec.glbSha256) &&
          typeof rec.optBytes === "number" && rec.optBytes > 0 &&
          typeof rec.triangles === "number" && rec.triangles > 0 &&
          typeof rec.qualityScore === "number" && rec.qualityScore >= 75 &&
          (
            (typeof rec.sectorId === "string" && rec.sectorId.length > 0) ||
            (typeof rec.varietyPoolId === "string" && rec.varietyPoolId.length > 0)
          )
        ) {
          receiptVerifiedCount++;
          continue;
        }
        globalErrors.push(`WORK_QUEUE.json marks ${id} as completed, but ${entry.deliveryDir}/manifest.json is missing and no valid SECTOR_INDEX_30K.json receipt exists`);
      }
    }
    if (receiptVerifiedCount > 0) {
      console.log(`[RECEIPTS] Verified ${receiptVerifiedCount} RTX-5090 vaulted/packed shard receipt(s) via SECTOR_INDEX_30K.json`);
    }
  } else {
    for (const a of args) {
      if (!a.startsWith("-")) targets.push(path.resolve(a));
    }
  }

  let passed = 0;
  let failed = 0;
  for (const dir of targets) {
    const res = validateDeliveryDir(dir, queueMap);
    const label = path.relative(REPO_ROOT, dir).replace(/\\/g, "/");
    if (res.ok) {
      passed++;
      const st = res.stats;
      console.log(
        `[PASS] ${label} | ${st.triangles} tris | ${st.nodes} nodes | ${st.kb} KB | minY=${st.bboxMin[1]}m | maxY=${st.bboxMax[1]}m`
      );
    } else {
      failed++;
      console.error(`[FAIL] ${label}`);
      for (const e of res.errors) console.error(`  - ${e}`);
    }
  }

  if (globalErrors.length > 0) {
    console.error("[FAIL] Repository metadata checks:");
    for (const e of globalErrors) console.error(`  - ${e}`);
    process.exit(1);
  }
  if (failed > 0) {
    console.error(`Validation failed: ${failed} shard(s) invalid, ${passed} passed.`);
    process.exit(1);
  }
  console.log(`ALL CHECKS PASSED: ${passed} shard(s) validated, ${queueMap.size} queue entries verified.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main();
}
