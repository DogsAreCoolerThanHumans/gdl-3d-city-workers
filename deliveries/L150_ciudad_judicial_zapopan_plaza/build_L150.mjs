#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Landmark Builder:
 *   L150 — Ciudad Judicial Federal & Estatal Zapopan Plaza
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
const OUT_GLB = path.join(__dirname, "L150_ciudad_judicial_zapopan_plaza.glb");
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

function aoShade(rgba, y, ny, groundY = 0.0, aoStr = 0.35, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.8));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.24, 1.06));
}

/**
 * Shared-vertex architectural fluted travertine & brise-soleil facade relief grid.
 */
function addTravertineReliefWall(mb, opts) {
  const {
    origin,
    uAxis,
    nAxis,
    u0, u1,
    y0, y1,
    nu, ny,
    rgba,
    finPeriod = 1.60,
    slabPeriod = 4.05,
    finDepth = 0.22,
    openings = [],
    groundY = 0.16,
  } = opts;

  const du = (u1 - u0) / nu;
  const dy = (y1 - y0) / ny;

  const dispAt = (u, y) => {
    const mu = ((u - u0) % finPeriod + finPeriod) % finPeriod;
    const my = ((y - y0) % slabPeriod + slabPeriod) % slabPeriod;
    const fin = mu < finPeriod * 0.24 ? finDepth : 0.0;
    const spandrel = my < 0.72 || my > slabPeriod - 0.32 ? finDepth * 0.72 : -0.05;
    const ashlarGroove = (((y - y0) % 0.68 + 0.68) % 0.68) < 0.05 ? -0.025 : 0.0;
    return Math.max(fin, spandrel) + ashlarGroove;
  };

  const baseIdx = mb.vertexCount;
  const stride = nu + 1;
  const epsU = Math.max(0.02, du * 0.25);
  const epsY = Math.max(0.02, dy * 0.25);

  for (let j = 0; j <= ny; j++) {
    const y = y0 + j * dy;
    for (let i = 0; i <= nu; i++) {
      const u = u0 + i * du;
      const w = dispAt(u, y);
      const dwdu = (dispAt(u + epsU, y) - dispAt(u - epsU, y)) / (2 * epsU);
      const dwdy = (dispAt(u, y + epsY) - dispAt(u, y - epsY)) / (2 * epsY);

      const px = origin[0] + uAxis[0] * u + nAxis[0] * w;
      const py = origin[1] + y + nAxis[1] * w;
      const pz = origin[2] + uAxis[2] * u + nAxis[2] * w;
      const [vnx, vny, vnz] = norm3(
        nAxis[0] - uAxis[0] * dwdu,
        nAxis[1] - dwdy,
        nAxis[2] - uAxis[2] * dwdu
      );

      const recAO = w < 0.0 ? 0.80 : w > 0.15 ? 1.04 : 0.96;
      mb.addVertex(px, py, pz, vnx, vny, vnz, u * 0.4, py * 0.4, aoShade(rgba, py, vny, groundY, 0.34, recAO));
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
 * Shared-vertex horizontal granite/cantera civic plaza paver grid.
 */
function addPlazaPaverGrid(mb, opts) {
  const {
    x0, x1, z0, z1,
    nx, nz,
    yBase,
    rgba,
    rgbaAlt,
    tileSize = 1.20,
    grooveDepth = 0.006,
    holes = [],
    groundY = 0.0,
  } = opts;

  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const baseIdx = mb.vertexCount;
  const stride = nx + 1;

  for (let j = 0; j <= nz; j++) {
    const z = z0 + j * dz;
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx;
      const mx = ((x % tileSize) + tileSize) % tileSize;
      const mz = ((z % tileSize) + tileSize) % tileSize;
      const groove = mx < 0.05 || mx > tileSize - 0.05 || mz < 0.05 || mz > tileSize - 0.05;
      const y = Math.max(0.0, yBase - (groove ? grooveDepth : 0.0));
      const checker = (Math.floor(x / tileSize) + Math.floor(z / tileSize)) & 1;
      const c = checker && rgbaAlt ? rgbaAlt : rgba;
      mb.addVertex(x, y, z, 0, 1, 0, x * 0.4, z * 0.4, aoShade(c, y, 1, groundY, 0.22, groove ? 0.85 : 1.0));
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
 * Double-layered shared-vertex Skylight Atrium Canopy Shell (top weather shell + coffered interior soffit)
 * plus tubular bronze/steel diagrid arch ribs!
 */
function buildJudicialAtriumCanopy(mbShell, mbSteel, colors) {
  const { colCanopyCream, colCanopyBronze, colSteelDark } = colors;

  const xHalf = 12.2;
  const z0 = -18.8;
  const z1 = 13.6;
  const nArc = 48;
  const nZ = 72;

  const evalVault = (uIdx, vIdx, offsetThick) => {
    const u = uIdx / nArc; // 0..1 across X (-xHalf .. +xHalf)
    const v = vIdx / nZ;   // 0..1 along Z (z0 .. z1)
    const ang = (1.0 - u) * Math.PI; // pi (-X) -> 0 (+X)
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const z = z0 + (z1 - z0) * v;

    // Gentle longitudinal wave + coffered rib undulations
    const waveY = 0.45 * Math.sin(v * Math.PI);
    const coffer = 0.14 * Math.abs(Math.sin(u * Math.PI * 12)) * Math.abs(Math.sin(v * Math.PI * 18));
    const rx = xHalf + offsetThick;
    const ry = 3.95 + offsetThick;
    const x = rx * ca;
    const y = 19.20 + waveY + ry * sa + coffer;
    return [x, y, z, ca, sa, coffer];
  };

  // Top shell (outward +Y normals) & Bottom coffered soffit (inward -Y normals)
  for (const [thick, isTop] of [[0.28, true], [0.0, false]]) {
    const start = mbShell.vertexCount;
    const stride = nArc + 1;
    for (let j = 0; j <= nZ; j++) {
      for (let i = 0; i <= nArc; i++) {
        const [x, y, z, ca, sa, coffer] = evalVault(i, j, thick);
        const sgn = isTop ? 1.0 : -1.0;
        const [nx, ny, nz] = norm3(sgn * ca * 0.32, sgn * Math.max(0.2, sa), 0);
        const c = coffer < 0.04 ? colCanopyBronze : colCanopyCream;
        mbShell.addVertex(x, y, z, nx, ny, nz, (i / nArc) * 12.0, (j / nZ) * 18.0, aoShade(c, y, ny, 16.0, 0.16, 1.0));
      }
    }
    for (let j = 0; j < nZ; j++) {
      for (let i = 0; i < nArc; i++) {
        const a = start + j * stride + i;
        const b = a + 1;
        const c = a + stride + 1;
        const d = a + stride;
        if (isTop) mbShell.addQuad(a, d, c, b);
        else mbShell.addQuad(a, b, c, d);
      }
    }
  }

  // 17 Transverse Structural Arch Ribs + Longitudinal Spine Purlins under the Vault
  for (let r = 0; r <= 16; r++) {
    const zr = z0 + ((z1 - z0) * r) / 16;
    const waveY = 0.45 * Math.sin((r / 16) * Math.PI);
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const ang = (Math.PI * i) / 16;
      pts.push([12.05 * Math.cos(ang), 19.08 + waveY + 3.85 * Math.sin(ang), zr]);
    }
    mbSteel.addTube(pts, 0.14, 7, colSteelDark, { groundY: 18.0 });
  }
  for (const angFrac of [0.22, 0.38, 0.50, 0.62, 0.78]) {
    const ang = Math.PI * angFrac;
    const px = 12.05 * Math.cos(ang);
    const pts = [];
    for (let s = 0; s <= 12; s++) {
      const v = s / 12;
      const py = 19.08 + 0.45 * Math.sin(v * Math.PI) + 3.85 * Math.sin(ang);
      pts.push([px, py, z0 + (z1 - z0) * v]);
    }
    mbSteel.addTube(pts, 0.10, 6, colCanopyBronze, { groundY: 18.0 });
  }
}

function buildL150() {
  const entry = loadQueueEntry("L150");
  const scene = new GltfSceneBuilder("L150_Ciudad_Judicial_Zapopan_Plaza");

  const matTravertine = scene.addMaterial("Travertino_Cantera_Judicial_L150", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matGranite = scene.addMaterial("Granito_Plaza_Vialidad_L150", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.88,
  });
  const matBronze = scene.addMaterial("Bronce_Acero_Monumental_L150", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matGlass = scene.addMaterial("Muro_Cortina_Ambar_Judicial_L150", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.20,
  });
  const matWood = scene.addMaterial("Parota_Salas_Mobiliario_L150", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
  });
  const matFoliage = scene.addMaterial("Jardines_Jacaranda_Zapopan_L150", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.80,
  });
  const matGlow = scene.addMaterial("Luminarias_OLED_Ambar_L150", {
    baseColorFactor: [1, 0.92, 0.74, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [1.0, 0.64, 0.18],
  });

  // Strict Zero-Blue warm civic travertine, bronze & botanical palette
  const colAsphalt = hexToLinear("#292522");
  const colLaneCream = hexToLinear("#F2E6D0");
  const colPlazaLight = hexToLinear("#E4D7C3");
  const colPlazaWarm = hexToLinear("#CDB99E");
  const colPlazaPorphyry = hexToLinear("#9D5E49");
  const colTravertine = hexToLinear("#E9DEC9");
  const colCanteraGold = hexToLinear("#DBC099");
  const colCanteraRose = hexToLinear("#CCA082");
  const colAzoteaRed = hexToLinear("#A8432A");
  const colBronze = hexToLinear("#8E6539");
  const colSteelDark = hexToLinear("#2E2824");
  const colParota = hexToLinear("#6F4124");
  const colWarmGlass = hexToLinear("#6B4C2B");
  const colBark = hexToLinear("#543B29");
  const colJacaranda = hexToLinear("#B668A8"); // R > B, Zero-Blue warm orchid-violet!
  const colPrimavera = hexToLinear("#FFB732");
  const colFoliage = hexToLinear("#2E6B47");
  const colAmberGlow = hexToLinear("#FFB74D");
  const colAccentOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // =========================================================================
  // 1. primary_structure — Twin 6-Story Federal & State Judicial Wings (X=±11..±36m),
  //    Northern Pleno Rotunda Chamber (Z=-30..-18m), & Monumental Fluted Portico!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_structure");
    const mbWestWing = grp.addPrimitive(matTravertine, "federal_judicial_west_wing");
    const mbEastWing = grp.addPrimitive(matTravertine, "state_judicial_east_wing");
    const mbRotunda = grp.addPrimitive(matTravertine, "supreme_pleno_north_rotunda_and_portico");

    // --- WEST WING (Poder Judicial Federal: X in [-36.0, -11.0], Z in [-24.0, +8.0], Y = 0.16 .. 23.8m) ---
    // +Z South Plaza Facade
    addTravertineReliefWall(mbWestWing, {
      origin: [0, 0, 8.0], uAxis: [1, 0, 0], nAxis: [0, 0, 1],
      u0: -36.0, u1: -11.0, y0: 0.16, y1: 23.8, nu: 62, ny: 46,
      rgba: colTravertine, groundY: 0.16,
    });
    // +X Inner Atrium Facade (facing central walkable atrium at X = -11.0)
    addTravertineReliefWall(mbWestWing, {
      origin: [-11.0, 0, 0], uAxis: [0, 0, -1], nAxis: [1, 0, 0],
      u0: -8.0, u1: 24.0, y0: 0.16, y1: 23.8, nu: 72, ny: 46,
      rgba: colCanteraGold, groundY: 0.16,
    });
    // -X Outer West Campus Facade (X = -36.0)
    addTravertineReliefWall(mbWestWing, {
      origin: [-36.0, 0, 0], uAxis: [0, 0, 1], nAxis: [-1, 0, 0],
      u0: -24.0, u1: 8.0, y0: 0.16, y1: 23.8, nu: 68, ny: 44,
      rgba: colTravertine, groundY: 0.16,
    });
    // -Z North Facade of West Wing
    addTravertineReliefWall(mbWestWing, {
      origin: [0, 0, -24.0], uAxis: [-1, 0, 0], nAxis: [0, 0, -1],
      u0: 11.0, u1: 36.0, y0: 0.16, y1: 23.8, nu: 54, ny: 42,
      rgba: colTravertine, groundY: 0.16,
    });
    // Roof waterproof deck & cornice cap of West Wing
    mbWestWing.addBox(-23.5, 23.85, -8.0, 25.0, 0.24, 32.0, colAzoteaRed, { groundY: 23.0, skipBottom: true });
    mbWestWing.addCorniceProfile(-23.5, 23.65, -8.0, 25.2, 0.52, null, colTravertine, {
      wrapRect: [25.2, 32.2],
      height: 0.55,
      groundY: 22.5,
    });

    // --- EAST WING (Ciudad Judicial Estatal: X in [+11.0, +36.0], Z in [-24.0, +8.0], Y = 0.16 .. 23.8m) ---
    addTravertineReliefWall(mbEastWing, {
      origin: [0, 0, 8.0], uAxis: [1, 0, 0], nAxis: [0, 0, 1],
      u0: 11.0, u1: 36.0, y0: 0.16, y1: 23.8, nu: 62, ny: 46,
      rgba: colTravertine, groundY: 0.16,
    });
    // -X Inner Atrium Facade (facing central walkable atrium at X = +11.0)
    addTravertineReliefWall(mbEastWing, {
      origin: [11.0, 0, 0], uAxis: [0, 0, 1], nAxis: [-1, 0, 0],
      u0: -24.0, u1: 8.0, y0: 0.16, y1: 23.8, nu: 72, ny: 46,
      rgba: colCanteraGold, groundY: 0.16,
    });
    // +X Outer East Campus Facade (X = +36.0)
    addTravertineReliefWall(mbEastWing, {
      origin: [36.0, 0, 0], uAxis: [0, 0, -1], nAxis: [1, 0, 0],
      u0: -8.0, u1: 24.0, y0: 0.16, y1: 23.8, nu: 68, ny: 44,
      rgba: colTravertine, groundY: 0.16,
    });
    // -Z North Facade of East Wing
    addTravertineReliefWall(mbEastWing, {
      origin: [0, 0, -24.0], uAxis: [-1, 0, 0], nAxis: [0, 0, -1],
      u0: -36.0, u1: -11.0, y0: 0.16, y1: 23.8, nu: 54, ny: 42,
      rgba: colTravertine, groundY: 0.16,
    });
    mbEastWing.addBox(23.5, 23.85, -8.0, 25.0, 0.24, 32.0, colAzoteaRed, { groundY: 23.0, skipBottom: true });
    mbEastWing.addCorniceProfile(23.5, 23.65, -8.0, 25.2, 0.52, null, colTravertine, {
      wrapRect: [25.2, 32.2],
      height: 0.55,
      groundY: 22.5,
    });

    // --- NORTHERN PLENO / SUPREME CHAMBER ROTUNDA (X in [-13.5..+13.5], Z = -24.0, closing atrium at Z = -18.5!) ---
    mbRotunda.addCylinder(0.0, 0.16, -23.5, 12.6, 12.2, 25.2, 36, colCanteraRose, {
      flutes: 24,
      rings: 14,
      groundY: 0.16,
    });
    // Stepped shallow travertine dome crowning the Supreme Pleno Rotunda (Y = 25.36 .. 27.6m)
    mbRotunda.addSphere(0.0, 25.30, -23.5, 11.8, 2.35, 11.8, 16, 36, colCanteraGold, {
      groundY: 24.5,
    });

    // --- MONUMENTAL +Z JUDICIAL PORTICO COLONNADE AT Z = 12.2 (strictly flanking X = -3.4 and +3.4 -> 6.8m clear center bay!) ---
    const porticoXs = [-10.2, -6.8, -3.4, 3.4, 6.8, 10.2];
    for (const px of porticoXs) {
      mbRotunda.addBox(px, 0.16 + 0.55, 12.2, 1.35, 1.10, 1.35, colCanteraRose, { groundY: 0.16 });
      mbRotunda.addCylinder(px, 0.16 + 1.10, 12.2, 0.54, 0.46, 16.5, 20, colTravertine, {
        flutes: 14,
        rings: 10,
        entasis: 0.03,
        groundY: 0.16,
      });
      mbRotunda.addBox(px, 0.16 + 17.90, 12.2, 1.40, 0.60, 1.40, colTravertine, { groundY: 17.0 });
    }
    // Monumental Portico Entablature Frieze spanning X in [-11.5..+11.5] at Y = 18.2 .. 19.8m
    mbRotunda.addBox(0.0, 19.0, 12.2, 23.2, 1.45, 1.85, colTravertine, { groundY: 18.0 });

    // +Z Atrium Threshold Screen Wall at Z = 8.0 flanking the wide-open central portal X in [-2.40, +2.40]!
    // Left screen pier X in [-11.0, -2.40] and Right screen pier X in [+2.40, +11.0], plus high transom above Y = 4.65m!
    mbRotunda.addBox(-6.70, 0.16 + 2.25, 8.0, 8.60, 4.50, 0.55, colTravertine, { groundY: 0.16 });
    mbRotunda.addBox(6.70, 0.16 + 2.25, 8.0, 8.60, 4.50, 0.55, colTravertine, { groundY: 0.16 });
    mbRotunda.addBox(0.0, 6.20, 8.0, 22.0, 3.10, 0.55, colCanteraGold, { groundY: 4.6 });

    childNodes.push(scene.addNode({ name: "primary_structure", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main — Monumental Open +Z Palace of Justice Portal at EXACT (0.0, 8.0)
  //    Clear opening: X in [-2.15, +2.15] (4.30m >= 3.2m!), Y in [0.16, 4.45] (4.29m >= 3.8m!)
  //    ZERO wall or glass polygons blocking the opening, leading 26m deep into the Atrium!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbPortalStone = grp.addPrimitive(matTravertine, "entrance_main_travertine_surround");
    const mbPortalBronze = grp.addPrimitive(matBronze, "entrance_main_open_bronze_judicial_doors");

    const ez = 8.0;
    // Stepped bronze & travertine jamb piers OUTSIDE X in [-2.15, +2.15]
    for (const sgn of [-1, 1]) {
      mbPortalStone.addBox(sgn * 2.38, 0.16 + 2.22, ez + 0.18, 0.46, 4.44, 0.96, colCanteraGold, { groundY: 0.16 });
      mbPortalBronze.addBox(sgn * 2.18, 0.16 + 2.20, ez + 0.24, 0.12, 4.40, 1.05, colBronze, { groundY: 0.16 });
    }
    // Monumental Bronze Lintel & Sculpted Scales-of-Justice Medallion STRICTLY ABOVE Y = 4.48m!
    mbPortalBronze.addBox(0.0, 4.68, ez + 0.35, 5.40, 0.38, 1.15, colBronze, { groundY: 4.4 });
    mbPortalStone.addArch(0.0, 4.88, ez + 0.30, 4.90, 1.65, 0.72, 0.38, 16, colTravertine, {
      spandrel: false,
      keystone: true,
      groundY: 4.8,
    });
    // Scales-of-Justice bronze relief emblem at Y = 5.45m
    mbPortalBronze.addRing(0.0, 5.20, ez + 0.72, 0.42, 0.54, 0.10, 16, colBronze, { groundY: 5.0 });

    // Twin 4.1m-tall coffered bronze ceremonial doors swung 90 deg OPEN inward at X = -2.06 and +2.06
    // Leaves 4.00m wide unobstructed walkable portal X in [-2.00, +2.00]!
    for (const sgn of [-1, 1]) {
      const dx = sgn * 2.06;
      mbPortalBronze.addBox(dx, 0.16 + 2.05, ez - 0.95, 0.09, 4.10, 1.85, colBronze, { groundY: 0.16 });
      for (let p = 0; p < 3; p++) {
        mbPortalBronze.addBox(dx - sgn * 0.055, 0.85 + p * 1.25, ez - 0.95, 0.03, 0.92, 1.42, colSteelDark, {
          groundY: 0.16,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. walkable_floor_slab — Ground Feeder Street Asphalt (Y=0.000m), Raised 0.16m
  //    Plaza de la Justicia + Flared ADA Ramps + Seamless 26m-Deep Atrium Floor!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("walkable_floor_slab");
    const mbRoad = grp.addPrimitive(matGranite, "feeder_asphalt_000m");
    const mbPlaza = grp.addPrimitive(matTravertine, "civic_plaza_and_atrium_016m_slab");

    // Perimeter asphalt roadway along +Z front (`Z = 24.5 .. 29.0`) & sides (`Y = 0.0000m` exact!)
    addPlazaPaverGrid(mbRoad, {
      x0: -42.0, x1: 42.0, z0: 24.45, z1: 29.0,
      nx: 56, nz: 8, yBase: 0.004,
      rgba: colAsphalt, rgbaAlt: shadeColor(colAsphalt, 1.07),
      tileSize: 2.8, grooveDepth: 0.004, groundY: 0.0,
    });
    // Ground seal plane at exact Y = 0.0000m
    mbRoad.addFlatQuad([-42.0, 0.0, 24.55], [42.0, 0.0, 24.55], [42.0, 0.0, -32.0], [-42.0, 0.0, -32.0], colAsphalt, {
      groundY: 0.0,
    });
    for (let x = -36.0; x <= 36.0; x += 4.5) {
      mbPlaza.addBox(x, 0.016, 26.8, 2.2, 0.008, 0.16, colLaneCream, { skipBottom: true });
    }

    // Raised 0.160m Civic Forecourt Plaza (`X in [-42..42], Z in [8.0..24.5]`)
    addPlazaPaverGrid(mbPlaza, {
      x0: -42.0, x1: 42.0, z0: 8.0, z1: 24.5,
      nx: 72, nz: 24, yBase: 0.160,
      rgba: colPlazaLight, rgbaAlt: colPlazaWarm,
      tileSize: 1.25, grooveDepth: 0.006, groundY: 0.0,
    });
    // Seamless Walkable Grand Judicial Atrium Slab (`X in [-11.2..11.2], Z in [-18.5..8.0], Y = 0.162m`)
    addPlazaPaverGrid(mbPlaza, {
      x0: -11.2, x1: 11.2, z0: -18.5, z1: 8.0,
      nx: 32, nz: 38, yBase: 0.162,
      rgba: colTravertine, rgbaAlt: colPlazaPorphyry,
      tileSize: 0.95, grooveDepth: 0.005, groundY: 0.16,
    });
    // Side & rear campus walkways at Y = 0.160m
    mbPlaza.addBox(-39.0, 0.08, -12.0, 6.0, 0.16, 40.0, colPlazaWarm, { skipBottom: true });
    mbPlaza.addBox(39.0, 0.08, -12.0, 6.0, 0.16, 40.0, colPlazaWarm, { skipBottom: true });
    mbPlaza.addBox(0.0, 0.08, -28.0, 84.0, 0.16, 8.0, colPlazaWarm, { skipBottom: true });

    // Beveled front civic curb + 3 Wide Flared ADA Wheelchair Access Ramps (at X = -18, 0, +18!)
    const curbProf = [[0, 0], [0.08, 0], [0.08, 0.12], [0.03, 0.165], [-0.22, 0.165], [-0.22, 0]];
    mbPlaza.addCorniceProfile(0.0, 0.0, 24.5, 84.0, 0.22, curbProf, colTravertine, { yaw: 0.0, groundY: 0.0 });
    for (const rx of [-18.0, 0.0, 18.0]) {
      mbPlaza.addFlatQuad(
        [rx - 1.8, 0.164, 22.9],
        [rx - 2.1, 0.010, 24.58],
        [rx + 2.1, 0.010, 24.58],
        [rx + 1.8, 0.164, 22.9],
        colTravertine,
        { groundY: 0.0 }
      );
      mbPlaza.addBox(rx, 0.166, 23.2, 3.2, 0.010, 0.52, colAmberGlow, { skipBottom: true });
    }

    childNodes.push(scene.addNode({ name: "walkable_floor_slab", mesh: grp.index }));
  }

  // =========================================================================
  // 4. architectural_canopy — Soaring Coffered Skylight Atrium Barrel-Vault &
  //    Diagrid Bronze-Steel Space-Frame Canopy (Y = 19.0 .. 23.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("architectural_canopy");
    const mbShell = grp.addPrimitive(matTravertine, "atrium_coffered_skylight_vault");
    const mbSteel = grp.addPrimitive(matBronze, "atrium_diagrid_arch_ribs");

    buildJudicialAtriumCanopy(mbShell, mbSteel, {
      colCanopyCream: colTravertine,
      colCanopyBronze: colBronze,
      colSteelDark,
    });

    childNodes.push(scene.addNode({ name: "architectural_canopy", mesh: grp.index }));
  }

  // =========================================================================
  // 5. interior_furniture_or_facade — 4-Tier Atrium Mezzanine Galleries & Skybridges,
  //    Oficialía de Partes Counters, Waiting Benches, Scales-of-Justice Obelisks,
  //    Warm Judicial Curtain-Wall Glazing, & Campus Jacaranda/Primavera Trees!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("interior_furniture_or_facade");
    const mbGal = grp.addPrimitive(matTravertine, "atrium_mezzanine_galleries_and_obelisks");
    const mbBronze = grp.addPrimitive(matBronze, "gallery_railings_and_justice_sculptures");
    const mbWood = grp.addPrimitive(matWood, "oficialia_counters_and_benches");
    const mbGlass = grp.addPrimitive(matGlass, "judicial_wing_curtain_walls");
    const mbTrees = grp.addPrimitive(matFoliage, "zapopan_judicial_campus_trees");

    // 4 Tiers of Walkable Atrium Mezzanine Balconies along East/West walls (X = ±9.6m, Y = 4.8, 8.9, 13.0, 17.1m)
    for (const fy of [4.8, 8.9, 13.0, 17.1]) {
      for (const sgn of [-1, 1]) {
        mbGal.addBox(sgn * 9.8, fy, -4.8, 2.4, 0.28, 24.5, colTravertine, { groundY: 4.5 });
        mbBronze.addBox(sgn * 8.68, fy + 0.58, -4.8, 0.08, 0.96, 24.5, colBronze, { groundY: 4.5 });
      }
      // High elevated sky-bridges connecting Federal & State wings at Y = 8.9, 13.0, 17.1m (strictly >= 8.9m!)
      if (fy >= 8.8) {
        mbGal.addBox(0.0, fy, -6.5, 17.4, 0.32, 3.2, colCanteraGold, { groundY: 8.5 });
        mbBronze.addBox(0.0, fy + 0.58, -4.95, 17.4, 0.96, 0.08, colBronze, { groundY: 8.5 });
        mbBronze.addBox(0.0, fy + 0.58, -8.05, 17.4, 0.96, 0.08, colBronze, { groundY: 8.5 });
      }
    }

    // Ground-floor Oficialía de Partes reception counters & parota waiting benches (strictly outside X in [-3.4, +3.4]!)
    for (const sgn of [-1, 1]) {
      mbWood.addBox(sgn * 7.8, 0.16 + 0.55, 0.5, 1.5, 1.10, 9.5, colParota, { groundY: 0.16 });
      mbGal.addBox(sgn * 7.8, 0.16 + 1.14, 0.5, 1.65, 0.08, 9.7, colTravertine, { groundY: 0.16 });
      for (const bz of [4.2, 1.2, -1.8, -4.8, -8.5]) {
        mbWood.addBox(sgn * 4.6, 0.16 + 0.25, bz, 0.85, 0.50, 2.1, colParota, { groundY: 0.16 });
      }
    }

    // Monumental Northern Atrium Civic Sculpture Plinth at Z = -13.5m (21.5m deep inside atrium, well past 6m hollowDepthM!)
    mbGal.addCylinder(0.0, 0.16, -13.5, 1.85, 1.65, 1.35, 18, colCanteraRose, { groundY: 0.16 });
    mbBronze.addLathe(
      0.0, 1.51, -13.5,
      [[0.55, 0], [0.32, 0.45], [0.24, 1.85], [0.68, 2.35], [0.15, 2.95], [0, 3.20]],
      16, colBronze, { groundY: 1.5 }
    );

    // Twin Monumental Plaza Obelisks / Scales of Justice on the Forecourt at X = -14.5 and X = +14.5, Z = 16.5
    for (const ox of [-14.5, 14.5]) {
      mbGal.addBox(ox, 0.16 + 0.45, 16.5, 3.6, 0.90, 3.6, colCanteraRose, { groundY: 0.16 });
      mbGal.addCylinder(ox, 0.16 + 0.90, 16.5, 0.85, 0.42, 8.6, 12, colTravertine, { flutes: 8, rings: 4, groundY: 0.16 });
      mbBronze.addSphere(ox, 10.1, 16.5, 0.58, 0.58, 0.58, 10, 14, colBronze, { groundY: 9.5 });
    }

    // Warm Amber Recessed Curtain-Wall Glazing backing both Judicial Wings & Pleno Rotunda
    mbGlass.addBox(-23.5, 11.9, -8.0, 24.7, 22.8, 31.7, colWarmGlass, { groundY: 0.16, skipBottom: true });
    mbGlass.addBox(23.5, 11.9, -8.0, 24.7, 22.8, 31.7, colWarmGlass, { groundY: 0.16, skipBottom: true });
    for (let g = 0; g < 10; g++) {
      mbGlass.addBox(7.2 * (g < 5 ? -1 : 1), 11.5, 8.02, 4.2, 13.2, 0.12, colWarmGlass, { groundY: 4.5, skipBottom: true });
    }

    // 18 Lush Zapopan Jacaranda & Primavera Trees in Carved Stone Planters around the Forecourt & Side Lawns
    // (All strictly outside X in [-10..+10] on +Z so the monumental portal approach is 100% clear!)
    const campusTrees = [
      [-34, 15, colJacaranda], [-27, 15, colPrimavera], [-20, 15, colJacaranda],
      [20, 15, colJacaranda], [27, 15, colPrimavera], [34, 15, colJacaranda],
      [-34, 21.5, colPrimavera], [-26, 21.5, colJacaranda], [-18, 21.5, colFoliage],
      [18, 21.5, colFoliage], [26, 21.5, colJacaranda], [34, 21.5, colPrimavera],
      [-39.5, 2, colJacaranda], [-39.5, -10, colFoliage], [-39.5, -22, colPrimavera],
      [39.5, 2, colJacaranda], [39.5, -10, colFoliage], [39.5, -22, colPrimavera],
    ];
    for (let idx = 0; idx < campusTrees.length; idx++) {
      const [tx, tz, c] = campusTrees[idx];
      mbTrees.addTreeCluster(tx, 0.16, tz, 1, 1.5, 6.8, colBark, c, {
        seed: 1201 + idx * 37,
        planter: true,
        trunkSegs: 9,
        canopyLatSegs: 8,
        canopyLonSegs: 11,
        groundY: 0.16,
      });
    }

    childNodes.push(scene.addNode({ name: "interior_furniture_or_facade", mesh: grp.index }));
  }

  // =========================================================================
  // 6. warm_oled_lighting — Multi-Ring Atrium Halo Chandeliers, Mezzanine Cove
  //    OLED Strips, Portico Column Uplights, & 14 Civic Plaza Light Totems!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("warm_oled_lighting");
    const mbGlow = grp.addPrimitive(matGlow, "atrium_chandelier_halos_and_coves");
    const mbMasts = grp.addPrimitive(matBronze, "chandelier_cables_and_plaza_masts");

    // 3 Grand Suspended Concentric Bronze & Warm OLED Chandelier Halos in the Atrium (Y = 15.2..16.8m!)
    for (const cz of [3.5, -4.5, -12.5]) {
      mbGlow.addRing(0.0, 15.4, cz, 2.20, 2.42, 0.16, 28, colAmberGlow, { groundY: 15.0, aoStrength: 0.02 });
      mbGlow.addRing(0.0, 16.2, cz, 1.25, 1.44, 0.14, 22, colAccentOrange, { groundY: 15.0, aoStrength: 0.02 });
      for (let c = 0; c < 4; c++) {
        const a = (TAU * c) / 4 + Math.PI * 0.25;
        mbMasts.addTube(
          [
            [2.3 * Math.cos(a), 15.5, cz + 2.3 * Math.sin(a)],
            [2.3 * Math.cos(a), 22.8, cz + 2.3 * Math.sin(a)],
          ],
          0.025,
          5,
          colBronze,
          { groundY: 15.0 }
        );
      }
    }

    // Linear warm OLED cove lighting beneath all 4 atrium mezzanine levels
    for (const fy of [4.64, 8.74, 12.84, 16.94]) {
      for (const sgn of [-1, 1]) {
        mbGlow.addBox(sgn * 8.85, fy, -4.8, 0.12, 0.06, 24.0, colAmberGlow, { aoStrength: 0.03 });
      }
    }

    // 14 Civic Plaza Warm OLED Columnar Light Totems flanking the Ceremonial Processional Walk
    const totemCoords = [
      [-8.5, 14.5], [8.5, 14.5], [-8.5, 19.0], [8.5, 19.0], [-8.5, 23.2], [8.5, 23.2],
      [-23.0, 23.2], [23.0, 23.2], [-35.0, 23.2], [35.0, 23.2],
      [-16.0, 11.0], [16.0, 11.0], [-29.0, 11.0], [29.0, 11.0],
    ];
    for (const [lx, lz] of totemCoords) {
      mbMasts.addCylinder(lx, 0.16, lz, 0.16, 0.12, 4.5, 10, colSteelDark, { groundY: 0.16 });
      mbGlow.addCylinder(lx, 3.55, lz, 0.13, 0.13, 1.15, 10, colAmberGlow, { groundY: 3.4, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "warm_oled_lighting", mesh: grp.index }));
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
    builderScript: "build_L150.mjs",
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

buildL150();
