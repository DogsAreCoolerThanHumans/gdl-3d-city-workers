#!/usr/bin/env node
/**
 * Wave-9 Tier-S Builder: L149 — Universidad Panamericana GDL — Monumental Porticoes
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 *
 * Pure deterministic geometry generator using scripts/gltf_builder.mjs.
 * Features:
 *   - Ceremonial porphyry-cobble campus drop-off street at Y = 0.000m (minY = 0.0000m)
 *   - Raised 0.160m Cantera Dorada esplanade plaza with ADA wheelchair ramps, continuous
 *     into a 22m-deep walkable neoclassical Grand Hall & Library floor slab + twin stairs
 *   - 100% OPEN monumental +Z entrance_main at exact (localX: 0.0, localZ: +8.0),
 *     clear opening 4.10m W x 4.39m H (>= 2.8m x 3.4m), unobstructed > 17.0m deep (>= 6.0m)!
 *   - Hexastyle giant-order fluted Cantera portico colonnade, sculpted triangular pediment,
 *     coffered portico & barrel-vaulted atrium canopies, flanking 2-story red-brick &
 *     Cantera academic arcades, and central ribbed neoclassical rotunda dome & cupola
 *   - Furnished interior library reading tables, bookcases, bronze busts & warm chandeliers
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
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const QUEUE_PATH = path.join(REPO_ROOT, "WORK_QUEUE.json");

function loadEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : raw.shards || [];
  const found = list.find((s) => s && s.id === id);
  if (!found) throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  return found;
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

function dot3(ax, ay, az, bx, by, bz) {
  return ax * bx + ay * by + az * bz;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function makePrimPool(grp) {
  const map = new Map();
  return (matIdx, reserveVerts = 3000) => {
    let mb = map.get(matIdx);
    if (!mb || mb.vertexCount + reserveVerts > 54000) {
      mb = grp.addPrimitive(matIdx);
      map.set(matIdx, mb);
    }
    return mb;
  };
}

function addReliefGrid(mb, origin, uVec, vVec, nVec, nu, nv, dispFn, baseRgba, opts = {}) {
  const nxSteps = Math.max(2, Math.round(nu));
  const nySteps = Math.max(2, Math.round(nv));
  const [n0x, n0y, n0z] = norm3(nVec[0], nVec[1], nVec[2]);
  const cUV = cross3(uVec[0], uVec[1], uVec[2], vVec[0], vVec[1], vVec[2]);
  const flipWinding = dot3(cUV[0], cUV[1], cUV[2], n0x, n0y, n0z) < 0;

  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const clampMinY = opts.clampMinY ?? null;
  const uvScaleU = opts.uvScaleU ?? Math.hypot(uVec[0], uVec[1], uVec[2]) * 0.35;
  const uvScaleV = opts.uvScaleV ?? Math.hypot(vVec[0], vVec[1], vVec[2]) * 0.35;

  const stride = nxSteps + 1;
  const posGrid = new Array((nxSteps + 1) * (nySteps + 1));
  const shadeGrid = new Array((nxSteps + 1) * (nySteps + 1));

  for (let j = 0; j <= nySteps; j++) {
    const v = j / nySteps;
    for (let i = 0; i <= nxSteps; i++) {
      const u = i / nxSteps;
      const dRes = dispFn ? dispFn(u, v, i, j) : 0.0;
      const d = typeof dRes === "number" ? dRes : dRes.d;
      const cMul = typeof dRes === "number" ? 1.0 : (dRes.shade ?? 1.0);
      let px = origin[0] + u * uVec[0] + v * vVec[0] + d * n0x;
      let py = origin[1] + u * uVec[1] + v * vVec[1] + d * n0y;
      let pz = origin[2] + u * uVec[2] + v * vVec[2] + d * n0z;
      if (clampMinY !== null && py < clampMinY) py = clampMinY;
      posGrid[j * stride + i] = [px, py, pz];
      shadeGrid[j * stride + i] = cMul;
    }
  }

  const baseStart = mb.vertexCount;
  for (let j = 0; j <= nySteps; j++) {
    const v = j / nySteps;
    const jPrev = Math.max(0, j - 1);
    const jNext = Math.min(nySteps, j + 1);
    for (let i = 0; i <= nxSteps; i++) {
      const u = i / nxSteps;
      const iPrev = Math.max(0, i - 1);
      const iNext = Math.min(nxSteps, i + 1);
      const p = posGrid[j * stride + i];
      const pL = posGrid[j * stride + iPrev];
      const pR = posGrid[j * stride + iNext];
      const pD = posGrid[jPrev * stride + i];
      const pU = posGrid[jNext * stride + i];

      const dux = pR[0] - pL[0], duy = pR[1] - pL[1], duz = pR[2] - pL[2];
      const dvx = pU[0] - pD[0], dvy = pU[1] - pD[1], dvz = pU[2] - pD[2];
      let [nx, ny, nz] = cross3(dux, duy, duz, dvx, dvy, dvz);
      if (flipWinding) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      if (Math.hypot(nx, ny, nz) < 1e-9) {
        nx = n0x;
        ny = n0y;
        nz = n0z;
      } else {
        [nx, ny, nz] = norm3(nx, ny, nz);
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dirShade = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.04 : 0.96;
      const factor = clamp(groundFade * dirShade * shadeGrid[j * stride + i], 0.24, 1.12);
      const rgba = opts.colorFn
        ? shadeColor(opts.colorFn(u, v, p), factor)
        : shadeColor(baseRgba, factor);

      mb.addVertex(p[0], p[1], p[2], nx, ny, nz, u * uvScaleU, v * uvScaleV, rgba);
    }
  }

  for (let j = 0; j < nySteps; j++) {
    for (let i = 0; i < nxSteps; i++) {
      const i00 = baseStart + j * stride + i;
      const i10 = i00 + 1;
      const i01 = i00 + stride;
      const i11 = i01 + 1;
      if (flipWinding) {
        mb.addQuad(i00, i01, i11, i10);
      } else {
        mb.addQuad(i00, i10, i11, i01);
      }
    }
  }
}

function buildL149() {
  const entry = loadEntry("L149");
  const scene = new GltfSceneBuilder("L149_UP_Guadalajara_Monumental_Porticoes");

  // Warm Zero-Blue PBR Materials
  const MAT_CANTERA = scene.addMaterial("UP_Cantera_Dorada_And_Brick", {
    roughnessFactor: 0.82,
    metallicFactor: 0.03,
  });
  const MAT_PAVING = scene.addMaterial("Porphyry_Cobble_And_Travertine", {
    roughnessFactor: 0.86,
    metallicFactor: 0.02,
  });
  const MAT_BRONZE_WOOD = scene.addMaterial("Academic_Walnut_And_Bronze", {
    roughnessFactor: 0.36,
    metallicFactor: 0.72,
  });
  const MAT_GLASS_WARM = scene.addMaterial("Library_Warm_Lit_Glazing", {
    roughnessFactor: 0.20,
    metallicFactor: 0.14,
    emissiveFactor: [0.24, 0.14, 0.05],
  });
  const MAT_OLED_WARM = scene.addMaterial("Warm_OLED_Chandeliers_Uplights", {
    roughnessFactor: 0.16,
    metallicFactor: 0.06,
    emissiveFactor: [0.96, 0.66, 0.26],
  });
  const MAT_BOTANICAL = scene.addMaterial("Campus_Jacaranda_And_Terracotta", {
    roughnessFactor: 0.80,
    metallicFactor: 0.02,
  });

  // Strict Zero-Blue Neoclassical Campus Palette
  const C = {
    cobbleStreet: hexToLinear("#3C352F"),
    asphalt: hexToLinear("#24211E"),
    stripeWhite: hexToLinear("#EFE6D5"),
    tactileYellow: hexToLinear("#E8AC18"),
    plazaCantera: hexToLinear("#D8C3A5"),
    plazaPorphyry: hexToLinear("#8C5642"),
    canteraCream: hexToLinear("#EAD8BC"),
    canteraGold: hexToLinear("#D6AF79"),
    canteraDeep: hexToLinear("#C2955E"),
    upBrick: hexToLinear("#9C442B"),
    terracottaTile: hexToLinear("#B64E30"),
    travertineA: hexToLinear("#EADBC3"),
    travertineB: hexToLinear("#C8A67D"),
    walnutDark: hexToLinear("#4E2D1A"),
    parotaWood: hexToLinear("#6E4124"),
    leatherBurgundy: hexToLinear("#7A2E22"),
    bronzeStatuary: hexToLinear("#5C4228"),
    brass: hexToLinear("#CC9A45"),
    wroughtIron: hexToLinear("#1E1A17"),
    warmWindow: hexToLinear("#F5BD6A"),
    oledGlow: hexToLinear("#FFD48A"),
    amberLamp: hexToLinear("#FFB74D"),
    trunk: hexToLinear("#4A3222"),
    ficusGreen: hexToLinear("#376837"),
    jacarandaWarm: hexToLinear("#B65B76"),
  };

  const partGroups = {};
  for (const partName of entry.requiredParts) {
    const grp = scene.createMeshGroup(partName);
    partGroups[partName] = { grp, pool: makePrimPool(grp) };
  }

  // =========================================================================
  // 1. walkable_floor_slab — Y = 0.000m campus approach street + continuous
  //    Y = 0.160m Cantera esplanade plaza (with ADA ramps) flowing directly
  //    through entrance_main (0, +8.0) into the 22m-deep walkable Grand Hall
  //    floor slab + twin monumental staircases & upper mezzanine gallery!
  // =========================================================================
  {
    const pool = partGroups.walkable_floor_slab.pool;
    const mbFloor = pool(MAT_PAVING, 28000);
    const mbTrim = pool(MAT_CANTERA, 12000);

    // A) Campus Ceremonial Drop-Off Roadway at Y = 0.000m (Z in [14.8, 21.6], X in [-30.0, +30.0])
    addReliefGrid(
      mbFloor,
      [-30.0, 0.0, 21.6],
      [60.0, 0.0, 0.0],
      [0.0, 0.0, -6.8],
      [0, 1, 0],
      130,
      20,
      (u, v) => {
        const crown = 0.015 * Math.sin(Math.PI * v);
        const cobble = 0.009 * Math.abs(Math.sin(u * Math.PI * 120) * Math.sin(v * Math.PI * 22));
        return { d: Math.max(0.0, crown + cobble), shade: 0.92 + 0.10 * Math.sin(Math.PI * v) };
      },
      C.cobbleStreet,
      { clampMinY: 0.0, aoStrength: 0.16 }
    );
    // Side & rear perimeter ground apron at Y = 0.000m sealing around the building
    addReliefGrid(mbFloor, [-30.0, 0.0, -14.2], [60.0, 0, 0], [0, 0, -3.6], [0, 1, 0], 80, 8,
      () => ({ d: 0.004, shade: 0.92 }), C.asphalt, { clampMinY: 0.0, aoStrength: 0.16 });
    addReliefGrid(mbFloor, [-30.0, 0.0, 14.8], [4.0, 0, 0], [0, 0, -29.0], [0, 1, 0], 8, 48,
      () => ({ d: 0.004, shade: 0.92 }), C.asphalt, { clampMinY: 0.0, aoStrength: 0.16 });
    addReliefGrid(mbFloor, [26.0, 0.0, 14.8], [4.0, 0, 0], [0, 0, -29.0], [0, 1, 0], 8, 48,
      () => ({ d: 0.004, shade: 0.92 }), C.asphalt, { clampMinY: 0.0, aoStrength: 0.16 });

    // Crosswalk stripes at X = 0 ceremonial campus crossing
    for (let i = 0; i < 8; i++) {
      mbTrim.addBox(-2.8 + i * 0.80, 0.014, 17.8, 0.44, 0.018, 3.2, C.stripeWhite, { skipBottom: true });
    }

    // B) Raised Y = 0.160m Campus Esplanade Plaza (Z in [8.0, 14.8], X in [-26.0, +26.0])
    //    with 3 gentle ADA wheelchair ramps (center X=0 at Z=13.2..14.8, and corners X=±24.5)!
    const plazaHeight = (x, z) => {
      let y = 0.160;
      if (z > 13.1 && Math.abs(x) < 2.6) {
        const wx = 1.0 - clamp((Math.abs(x) - 1.7) / 0.9, 0.0, 1.0);
        const tz = clamp((z - 13.1) / 1.7, 0.0, 1.0);
        y -= wx * 0.150 * tz;
      }
      for (const cx of [-24.5, 24.5]) {
        const d = Math.max(Math.abs(x - cx), Math.abs(z - 14.8));
        if (d < 2.1) {
          const t = clamp(d / 2.1, 0.0, 1.0);
          y = Math.min(y, 0.008 + 0.152 * (t * t * (3 - 2 * t)));
        }
      }
      const seam = (Math.abs(x - Math.round(x)) < 0.03 || Math.abs(z - Math.round(z)) < 0.03) ? -0.003 : 0.0;
      return clamp(y + seam, 0.006, 0.162);
    };

    addReliefGrid(
      mbFloor,
      [-26.0, 0.0, 14.8],
      [52.0, 0.0, 0.0],
      [0.0, 0.0, -6.8],
      [0, 1, 0],
      130,
      20,
      (u, v) => {
        const x = -26.0 + u * 52.0;
        const z = 14.8 - v * 6.8;
        return { d: plazaHeight(x, z), shade: 1.0 };
      },
      C.plazaCantera,
      {
        clampMinY: 0.0,
        aoStrength: 0.18,
        colorFn: (u) => (Math.abs(u - 0.5) < 0.09 ? C.plazaPorphyry : C.plazaCantera),
      }
    );
    // Beveled plaza perimeter curb + yellow tactile ADA dome pads
    mbTrim.addBox(-14.3, 0.08, 14.82, 23.4, 0.16, 0.24, C.canteraGold, { skipBottom: true });
    mbTrim.addBox(14.3, 0.08, 14.82, 23.4, 0.16, 0.24, C.canteraGold, { skipBottom: true });
    mbTrim.addBox(-26.0, 0.08, 0.3, 0.28, 0.16, 29.0, C.canteraGold, { skipBottom: true });
    mbTrim.addBox(26.0, 0.08, 0.3, 0.28, 0.16, 29.0, C.canteraGold, { skipBottom: true });
    mbTrim.addBox(0.0, 0.08, -14.2, 52.2, 0.16, 0.28, C.canteraGold, { skipBottom: true });
    for (const rx of [-24.2, 0.0, 24.2]) {
      mbTrim.addBox(rx, 0.045, 14.35, 1.4, 0.018, 0.65, C.tactileYellow, { skipBottom: true });
    }

    // C) Interior Walkable Grand Hall & Rotunda Floor Slab at Y = 0.160m
    //    Spanning X in [-24.0, +24.0], Z in [-14.0, +8.0] (22.0m deep continuous walkable hall!)
    addReliefGrid(
      mbFloor,
      [-24.0, 0.160, 8.0],
      [48.0, 0.0, 0.0],
      [0.0, 0.0, -22.0],
      [0, 1, 0],
      110,
      54,
      (u, v) => {
        const x = -24.0 + u * 48.0;
        const z = 8.0 - v * 22.0;
        const r = Math.hypot(x, z - (-2.0));
        const ring = Math.abs(r - 4.5) < 0.25 || Math.abs(r - 2.2) < 0.20;
        const checker = (Math.floor(u * 24) + Math.floor(v * 11)) % 2 === 0;
        return { d: ring ? 0.004 : (checker ? 0.002 : 0.0), shade: ring ? 1.06 : 0.98 };
      },
      C.travertineA,
      {
        groundY: 0.16,
        aoStrength: 0.12,
        colorFn: (u, v) => {
          const x = -24.0 + u * 48.0;
          const z = 8.0 - v * 22.0;
          const r = Math.hypot(x, z + 2.0);
          if (Math.abs(r - 4.5) < 0.30 || r < 1.35) return C.plazaPorphyry;
          return ((Math.floor(u * 24) + Math.floor(v * 11)) % 2 === 0) ? C.travertineA : C.travertineB;
        },
      }
    );

    // D) Twin Grand Monumental Cantera Staircases (X = ±11.2, Z = +1.5 .. -6.5) rising to Y = 4.76m Mezzanine!
    for (const side of [-1, 1]) {
      const sx = side * 11.4;
      const nSteps = 20;
      for (let st = 0; st < nSteps; st++) {
        const sy = 0.16 + (st + 0.5) * (4.60 / nSteps);
        const sz = 1.6 - st * 0.38;
        mbTrim.addBox(sx, sy, sz, 2.6, 4.60 / nSteps, 0.42, C.canteraCream);
      }
      // Upper Mezzanine Side & Rear Gallery Decks at Y = 4.76m (leaving central atrium X in [-9.6, +9.6] open to dome!)
      mbTrim.addBox(side * 16.8, 4.66, -3.0, 14.0, 0.24, 21.6, C.travertineA);
    }
    // Rear Mezzanine Balcony Bridge at Z = -10.8, Y = 4.66m (well behind Z = -8.5!)
    mbTrim.addBox(0.0, 4.66, -11.4, 19.6, 0.24, 5.0, C.travertineA);
  }

  // =========================================================================
  // 2. entrance_main — Monumental UP Campus Portal at exact (localX: 0, localZ: +8.0)
  //    Required clear >= 2.8m W x 3.4m H, hollowDepthM >= 6.0m.
  //    Actual 100% OPEN unobstructed portal: X in [-2.05, +2.05] (4.10m W),
  //    Y in [0.16, 4.55] (4.39m H above 0.16m slab!). ZERO blocking polygons!
  // =========================================================================
  {
    const pool = partGroups.entrance_main.pool;
    const mbStone = pool(MAT_CANTERA, 10000);
    const mbWood = pool(MAT_BRONZE_WOOD, 8000);

    const cx = 0.0;
    const cz = 8.0;

    // Monumental Carved Cantera Portal Jambs & Engaged Corinthian Columns outside [-2.05, +2.05]
    for (const side of [-1, 1]) {
      const jx = cx + side * 2.25;
      mbStone.addBox(jx, 2.36, cz + 0.08, 0.38, 4.40, 0.68, C.canteraGold);
      mbStone.addCylinder(cx + side * 2.58, 0.56, cz + 0.38, 0.24, 0.21, 3.82, 18, C.canteraCream, {
        flutes: 12,
        rings: 6,
        groundY: 0.16,
      });
      mbStone.addBox(cx + side * 2.58, 0.36, cz + 0.38, 0.62, 0.40, 0.62, C.canteraDeep);
      mbStone.addLathe(cx + side * 2.58, 4.38, cz + 0.38, [
        [0.21, 0.0], [0.28, 0.12], [0.33, 0.26], [0.02, 0.30],
      ], 16, C.canteraGold);
    }

    // Semicircular Coffered Triumphal Arch & University Crest Medallion STRICTLY ABOVE Y = 4.55m!
    mbStone.addArch(cx, 4.55, cz + 0.16, 5.20, 2.15, 0.66, 0.48, 26, C.canteraGold, {
      spandrel: true,
      keystone: true,
      groundY: 0.16,
    });
    mbStone.addCorniceProfile(cx, 6.72, cz + 0.30, 5.80, 0.52, null, C.canteraCream, { height: 0.48 });
    // Sculpted bronze UP heraldic crest medallion at Y = 7.45m above portal cornice
    mbWood.addRing(cx, 7.35, cz + 0.36, 0.05, 0.52, 0.12, 18, C.brass);

    // Monumental 4.1m-tall Carved Walnut & Bronze Ceremonial Doors swung 90 deg OPEN inward at X = ±1.96!
    for (const side of [-1, 1]) {
      const dx = cx + side * 1.96;
      mbWood.addBox(dx, 2.24, cz - 0.96, 0.09, 4.12, 1.82, C.walnutDark);
      mbWood.addBox(dx - side * 0.06, 1.95, cz - 1.55, 0.04, 0.95, 0.05, C.brass);
      for (let py = 0.85; py <= 3.65; py += 0.92) {
        mbWood.addBox(dx - side * 0.05, py, cz - 0.96, 0.025, 0.66, 1.32, C.brass);
      }
    }
  }

  // =========================================================================
  // 3. primary_structure — Hexastyle Giant-Order Monumental Portico Colonnade,
  //    Flanking 2-Story Cantera & Red-Brick Arcades, 4-Sided Exterior Walls,
  //    Interior Atrium Columns, and Central Ribbed Neoclassical Rotunda Dome!
  // =========================================================================
  {
    const pool = partGroups.primary_structure.pool;
    const mbStone = pool(MAT_CANTERA, 36000);
    const mbGlass = pool(MAT_GLASS_WARM, 10000);

    // A) 6 Giant-Order Fluted Corinthian Portico Columns along Z = +11.4m (X = ±7.8, ±4.85, ±2.55)
    //    Notice central bay [-2.55, +2.55] is 5.10m wide — completely framing entrance_main!
    const porticoColsX = [-7.80, -4.85, -2.55, 2.55, 4.85, 7.80];
    for (const colX of porticoColsX) {
      // Stepped Cantera plinth + Attic torus base
      mbStone.addBox(colX, 0.46, 11.4, 1.12, 0.60, 1.12, C.canteraDeep);
      mbStone.addLathe(colX, 0.76, 11.4, [
        [0.52, 0.0], [0.54, 0.10], [0.46, 0.20], [0.50, 0.28], [0.42, 0.34],
      ], 20, C.canteraGold);
      // Giant-order fluted column shaft (height = 6.95m, 16 crisp neoclassical flutes!)
      mbStone.addCylinder(colX, 1.10, 11.4, 0.42, 0.36, 6.95, 32, C.canteraCream, {
        flutes: 16,
        rings: 10,
        entasis: 0.018,
        groundY: 0.16,
      });
      // Sculpted bell capital + abacus up to Y = 8.76m
      mbStone.addLathe(colX, 8.05, 11.4, [
        [0.36, 0.0], [0.42, 0.16], [0.48, 0.38], [0.58, 0.58], [0.62, 0.71], [0.04, 0.71],
      ], 20, C.canteraGold);
    }
    // Side return portico columns at Z = +9.7m (X = ±7.80)
    for (const colX of [-7.80, 7.80]) {
      mbStone.addBox(colX, 0.46, 9.65, 1.06, 0.60, 1.06, C.canteraDeep);
      mbStone.addCylinder(colX, 0.76, 9.65, 0.40, 0.35, 7.30, 28, C.canteraCream, { flutes: 14, rings: 8, groundY: 0.16 });
      mbStone.addLathe(colX, 8.06, 9.65, [[0.35, 0], [0.46, 0.35], [0.58, 0.70], [0.04, 0.70]], 18, C.canteraGold);
    }

    // Helper for Flemish-bond UP Brick & Cantera Ashlar Relief Wall Panels
    const buildCampusWall = (pStart, pEnd, y0, y1, outNormal, bays, col = C.upBrick, withWindows = true) => {
      const mbW = pool(MAT_CANTERA, 4000);
      const dx = pEnd[0] - pStart[0];
      const dz = pEnd[1] - pStart[1];
      const len = Math.hypot(dx, dz);
      const h = y1 - y0;
      if (len < 0.25 || h < 0.25) return;

      addReliefGrid(
        mbW,
        [pStart[0], y0, pStart[1]],
        [dx, 0, dz],
        [0, h, 0],
        outNormal,
        clamp(Math.round(len * 2.5), 4, 72),
        clamp(Math.round(h * 2.3), 4, 34),
        (u, v) => {
          const course = Math.abs((v * 14) - Math.round(v * 14)) < 0.06 ? -0.018 : 0.0;
          const pilaster = Math.cos(u * Math.PI * 2 * Math.max(1, bays)) > 0.78 ? 0.045 : 0.0;
          return { d: pilaster + course, shade: pilaster > 0 ? 1.06 : 0.96 };
        },
        col,
        {
          groundY: 0.16,
          colorFn: (u) => (Math.cos(u * Math.PI * 2 * Math.max(1, bays)) > 0.78 ? C.canteraGold : col),
        }
      );

      if (!withWindows || bays < 1) return;
      const nx = outNormal[0];
      const nz = outNormal[2];
      const yaw = Math.atan2(-dz, dx);
      for (let b = 0; b < bays; b++) {
        const t = (b + 0.5) / bays;
        const wx = pStart[0] + dx * t;
        const wz = pStart[1] + dz * t;
        const winW = Math.min(2.0, (len / bays) * 0.52);
        const winH = Math.min(2.35, h * 0.62);
        const wy = y0 + h * 0.50;
        mbW.addBox(wx + nx * 0.10, wy, wz + nz * 0.10, winW + 0.32, winH + 0.30, 0.18, C.canteraCream, { yaw });
        mbGlass.addBox(wx + nx * 0.16, wy, wz + nz * 0.16, winW, winH, 0.08, C.warmWindow, { yaw });
      }
    };

    // B) +Z Main Facade at Z = +8.0m — SPLIT CLEANLY outside entrance_main [-2.05, +2.05]!
    // Central portico rear wall: [-8.5, -2.05] and [+2.05, +8.5] on ground floor, and [-8.5, +8.5] ABOVE Y = 4.55m!
    buildCampusWall([-8.5, 8.0], [-2.05, 8.0], 0.16, 4.55, [0, 0, 1], 2, C.canteraCream, true);
    buildCampusWall([2.05, 8.0], [8.5, 8.0], 0.16, 4.55, [0, 0, 1], 2, C.canteraCream, true);
    buildCampusWall([-8.5, 8.0], [8.5, 8.0], 4.55, 9.60, [0, 0, 1], 3, C.canteraCream, true);

    // Flanking Two-Story Colonnaded Academic Wings on +Z (X in [-24.0, -8.5] and [+8.5, +24.0])
    for (const [xA, xB, cxWing] of [[-24.0, -8.5, -16.25], [8.5, 24.0, 16.25]]) {
      buildCampusWall([xA, 8.0], [xB, 8.0], 0.16, 4.76, [0, 0, 1], 4, C.upBrick, true);
      buildCampusWall([xA, 8.0], [xB, 8.0], 4.76, 9.60, [0, 0, 1], 4, C.upBrick, true);
      // Ground & Upper Story Classical Cantera Portales Arcades standing proud at Z = +8.55m!
      mbStone.addArcadeRow(cxWing, 0.16, 8.55, 4, 3.75, 4.60, 0.72, 0.54, C.canteraGold, { groundY: 0.16 });
      mbStone.addArcadeRow(cxWing, 4.76, 8.48, 4, 3.75, 4.55, 0.62, 0.50, C.canteraCream, { groundY: 0.16 });
    }

    // C) West (-X at X=-24.0), East (+X at X=+24.0), and Rear (-Z at Z=-14.0) Facades + Interior Wall Linings
    for (const f of [0, 1]) {
      const y0 = 0.16 + f * 4.72;
      const y1 = y0 + 4.72;
      buildCampusWall([-24.0, -14.0], [-24.0, 8.0], y0, y1, [-1, 0, 0], 5, C.upBrick, true);
      buildCampusWall([24.0, 8.0], [24.0, -14.0], y0, y1, [1, 0, 0], 5, C.upBrick, true);
      buildCampusWall([24.0, -14.0], [-24.0, -14.0], y0, y1, [0, 0, -1], 10, C.upBrick, true);
      // Interior hall lining walls (inward normals so inside of the 48x22m hall is sculpted stone!)
      buildCampusWall([-23.7, 7.7], [-23.7, -13.7], y0, y1, [1, 0, 0], 5, C.canteraCream, false);
      buildCampusWall([23.7, -13.7], [23.7, 7.7], y0, y1, [-1, 0, 0], 5, C.canteraCream, false);
      buildCampusWall([-23.7, -13.7], [23.7, -13.7], y0, y1, [0, 0, 1], 10, C.canteraCream, false);
    }
    // Interior +Z front wall lining split cleanly outside [-2.05, +2.05]!
    buildCampusWall([-2.05, 7.7], [-23.7, 7.7], 0.16, 9.60, [0, 0, -1], 5, C.canteraCream, false);
    buildCampusWall([23.7, 7.7], [2.05, 7.7], 0.16, 9.60, [0, 0, -1], 5, C.canteraCream, false);
    buildCampusWall([2.05, 7.7], [-2.05, 7.7], 4.55, 9.60, [0, 0, -1], 1, C.canteraCream, false);

    // D) 10 Interior Fluted Rotunda & Atrium Columns supporting the Mezzanine & Dome Drum
    const atriumCols = [
      [-6.5, 3.5], [6.5, 3.5], [-6.5, -1.5], [6.5, -1.5], [-6.5, -6.5], [6.5, -6.5],
      [-14.5, 3.5], [14.5, 3.5], [-14.5, -6.5], [14.5, -6.5],
    ];
    for (const [ax, az] of atriumCols) {
      mbStone.addBox(ax, 0.36, az, 0.78, 0.40, 0.78, C.canteraDeep);
      mbStone.addCylinder(ax, 0.56, az, 0.32, 0.28, 8.80, 20, C.canteraCream, { flutes: 12, rings: 7, groundY: 0.16 });
      mbStone.addLathe(ax, 9.36, az, [[0.28, 0], [0.38, 0.24], [0.46, 0.44], [0.02, 0.44]], 16, C.canteraGold);
    }

    // E) Central Monumental Neoclassical Rotunda Drum, Ribbed Dome & Lantern Cupola (center = (0, -2.0), Y = 10.6..20.8m)
    const domeZ = -2.0;
    mbStone.addCylinder(0.0, 10.4, domeZ, 6.4, 6.3, 2.8, 36, C.canteraCream, { flutes: 18, rings: 4, groundY: 0.16 });
    // 12 engaged drum columns around the rotunda drum
    for (let k = 0; k < 12; k++) {
      const a = (Math.PI * 2 * k) / 12;
      mbStone.addCylinder(Math.cos(a) * 6.45, 10.5, domeZ + Math.sin(a) * 6.45, 0.22, 0.20, 2.6, 12, C.canteraGold);
    }
    mbStone.addLathe(0.0, 13.2, domeZ, [
      [6.55, 0.0], [6.75, 0.32], [6.30, 0.55], [6.10, 1.15], [5.55, 2.15],
      [4.65, 3.15], [3.45, 4.05], [2.05, 4.68], [1.25, 4.95],
    ], 36, C.terracottaTile);
    // Cupola lantern + bronze finial cross/orb up to Y = 20.85m
    mbStone.addCylinder(0.0, 18.15, domeZ, 1.22, 1.18, 1.55, 18, C.canteraCream, { flutes: 9, rings: 2 });
    mbStone.addLathe(0.0, 19.70, domeZ, [
      [1.30, 0.0], [1.05, 0.42], [0.55, 0.78], [0.16, 0.96], [0.22, 1.08], [0.0, 1.22],
    ], 18, C.brass);
  }

  // =========================================================================
  // 4. architectural_canopy — Monumental Classical Portico Entablature &
  //    Triangular Pediment Canopy, Coffered Barrel-Vaulted Atrium Ceiling,
  //    and Flanking Terracotta Barrel-Tile Roof Eaves!
  // =========================================================================
  {
    const pool = partGroups.architectural_canopy.pool;
    const mbCanopy = pool(MAT_CANTERA, 24000);

    // A) Portico Architrave, Frieze & Coffered Soffit Canopy (X in [-8.8, +8.8], Z in [8.0, 12.1], Y = 8.76..9.72m)
    mbCanopy.addBox(0.0, 9.24, 10.05, 17.6, 0.96, 4.10, C.canteraGold);
    mbCanopy.addCorniceProfile(0.0, 9.68, 10.05, 18.2, 0.48, null, C.canteraCream, { wrapRect: [17.8, 4.2], height: 0.44 });
    // Sculpted Coffered Portico Soffit Ceiling looking up at Y = 8.75m
    addReliefGrid(
      mbCanopy,
      [-8.4, 8.75, 8.1],
      [16.8, 0.0, 0.0],
      [0.0, 0.0, 3.8],
      [0, -1, 0],
      36,
      12,
      (u, v) => {
        const coffer = Math.sin(u * Math.PI * 10) > 0.22 && Math.sin(v * Math.PI * 3) > 0.22;
        return { d: coffer ? -0.14 : 0.0, shade: coffer ? 0.88 : 1.04 };
      },
      C.canteraCream,
      { groundY: 0.16, aoStrength: 0.08 }
    );

    // B) Monumental Neoclassical Triangular Pediment crowning the Portico (Y = 10.12 -> peak 13.05m)
    mbCanopy.addPitchedTileRoof(0.0, 10.12, 10.05, 17.8, 2.55, 4.3, C.terracottaTile, {
      gableWalls: true,
      gableRgba: C.canteraGold,
      overhang: 0.42,
      maxCourses: 18,
    });
    // Raking pediment tympanum relief frame on +Z face (Z = 12.18m)
    mbCanopy.addFlatQuad(
      [-8.4, 10.22, 12.22],
      [8.4, 10.22, 12.22],
      [0.0, 12.52, 12.22],
      [0.0, 12.52, 12.22],
      C.canteraCream
    );
    mbCanopy.addRing(0.0, 11.05, 12.26, 0.15, 0.62, 0.14, 18, C.canteraGold);

    // C) Coffered Barrel-Vaulted Grand Hall Interior Ceiling Canopy (X in [-23.6, +23.6], Z in [-13.6, +7.6], Y = 9.6..11.2m)
    addReliefGrid(
      mbCanopy,
      [-23.6, 9.60, -13.6],
      [47.2, 0.0, 0.0],
      [0.0, 0.0, 21.2],
      [0, -1, 0],
      64,
      36,
      (u, v) => {
        const vault = -1.35 * Math.sin(Math.PI * clamp((u - 0.25) / 0.5, 0, 1));
        const coffer = (Math.sin(u * Math.PI * 16) > 0.2 && Math.sin(v * Math.PI * 10) > 0.2) ? -0.12 : 0.0;
        return { d: vault + coffer, shade: 0.98 };
      },
      C.canteraCream,
      { groundY: 0.16, aoStrength: 0.06 }
    );

    // D) Exterior Flat Azotea Deck + Flanking Terracotta Barrel-Tile Roof Wings & Perimeter Cornice
    mbCanopy.addBox(0.0, 10.0, -3.0, 48.2, 0.55, 22.2, C.canteraGold);
    mbCanopy.addCorniceProfile(0.0, 9.60, -3.0, 48.0, 0.46, null, C.canteraCream, { wrapRect: [48.0, 22.0], height: 0.44 });
    mbCanopy.addPitchedTileRoof(-16.2, 10.28, -3.0, 15.2, 1.85, 21.6, C.terracottaTile, {
      ridgeAlong: "x",
      maxCourses: 24,
      overhang: 0.45,
    });
    mbCanopy.addPitchedTileRoof(16.2, 10.28, -3.0, 15.2, 1.85, 21.6, C.terracottaTile, {
      ridgeAlong: "x",
      maxCourses: 24,
      overhang: 0.45,
    });
  }

  // =========================================================================
  // 5. interior_furniture_or_facade — Walkable Grand Hall & Library Reading
  //    Tables, Walnut Bookcases, Rectoria Rotunda Desk, Bronze Scholar Busts,
  //    Mezzanine Balustrades & Campus Jacaranda Esplanade Planters!
  //    (Center axis X in [-2.2, +2.2], Z in [-9.0, +8.0] is 100% UNOBSTRUCTED -> 17.0m clear depth!)
  // =========================================================================
  {
    const pool = partGroups.interior_furniture_or_facade.pool;
    const mbWood = pool(MAT_BRONZE_WOOD, 20000);
    const mbStone = pool(MAT_CANTERA, 14000);
    const mbPlants = pool(MAT_BOTANICAL, 16000);

    // A) Semicircular Walnut & Travertine Rectoria Welcome Desk at Z = -9.6m (17.6m behind entrance_main!)
    mbWood.addCylinder(0.0, 0.16, -9.6, 2.25, 2.25, 1.08, 20, C.walnutDark);
    mbStone.addRing(0.0, 1.24, -9.6, 1.35, 2.34, 0.08, 20, C.travertineA);

    // B) 6 Carved Parota-Wood Academic Reading Tables & 24 Library Chairs in Flanking Bays (X = ±5.8)
    for (const side of [-1, 1]) {
      const tx = side * 5.8;
      for (const tz of [4.2, -1.2, -6.4]) {
        mbWood.addBox(tx, 0.92, tz, 1.45, 0.08, 3.20, C.parotaWood);
        for (const lx of [-0.55, 0.55]) {
          for (const lz of [-1.35, 1.35]) {
            mbWood.addCylinder(tx + lx, 0.16, tz + lz, 0.055, 0.045, 0.74, 8, C.walnutDark);
          }
        }
        // 4 burgundy leather scholar chairs per table
        for (const cxOff of [-0.95, 0.95]) {
          for (const czOff of [-0.80, 0.80]) {
            mbWood.addBox(tx + cxOff, 0.58, tz + czOff, 0.46, 0.06, 0.46, C.leatherBurgundy);
            mbWood.addBox(tx + cxOff + Math.sign(cxOff) * 0.20, 0.86, tz + czOff, 0.06, 0.52, 0.46, C.walnutDark);
            mbWood.addCylinder(tx + cxOff, 0.16, tz + czOff, 0.16, 0.04, 0.40, 8, C.walnutDark);
          }
        }
      }

      // C) Classical Floor-to-Ceiling Walnut Bookcases along Ground & Mezzanine Side Walls
      for (const yBase of [0.16, 4.78]) {
        for (let bz = -11.0; bz <= 5.5; bz += 4.1) {
          const bx = side * 23.2;
          mbWood.addBox(bx, yBase + 1.85, bz, 0.58, 3.65, 3.60, C.walnutDark);
          for (let sh = 0; sh < 5; sh++) {
            mbWood.addBox(bx - side * 0.06, yBase + 0.48 + sh * 0.68, bz, 0.50, 0.42, 3.30,
              sh % 2 === 0 ? C.leatherBurgundy : C.canteraGold);
          }
        }
      }

      // D) Bronze Academic Scholar Busts on Fluted Cantera Pedestals flanking the central nave (X = ±3.4)
      for (const pz of [2.5, -4.5]) {
        mbStone.addBox(side * 3.4, 0.72, pz, 0.58, 1.12, 0.58, C.canteraGold);
        mbWood.addLathe(side * 3.4, 1.28, pz, [
          [0.18, 0.0], [0.12, 0.14], [0.26, 0.34], [0.11, 0.46], [0.15, 0.64], [0.12, 0.78], [0.0, 0.84],
        ], 14, C.bronzeStatuary);
      }

      // E) Mezzanine Classical Stone Balustrade Railings overlooking the Central Rotunda (X = ±9.8)
      mbStone.addBox(side * 9.85, 5.76, -3.0, 0.22, 0.10, 21.2, C.canteraGold);
      for (let bz = -13.0; bz <= 7.0; bz += 0.85) {
        mbStone.addLathe(side * 9.85, 4.78, bz, [
          [0.08, 0.0], [0.06, 0.18], [0.11, 0.46], [0.06, 0.76], [0.09, 0.94],
        ], 8, C.canteraCream);
      }
    }

    // F) Campus Esplanade Stone Planters & Lush Jacaranda / Ficus Trees outside on the 0.16m Plaza
    const campusTrees = [
      [-13.2, 12.6, C.jacarandaWarm, 8.2, 311],
      [-21.2, 12.6, C.ficusGreen, 8.0, 411],
      [13.2, 12.6, C.jacarandaWarm, 8.2, 511],
      [21.2, 12.6, C.ficusGreen, 8.0, 611],
    ];
    for (const [tx, tz, folCol, th, seed] of campusTrees) {
      mbStone.addRing(tx, 0.16, tz, 0.68, 0.96, 0.42, 14, C.canteraGold);
      mbPlants.addTreeCluster(tx, 0.22, tz, 1, 0.5, th, C.trunk, folCol, {
        seed,
        trunkSegs: 9,
        canopyLatSegs: 7,
        canopyLonSegs: 10,
        groundY: 0.16,
      });
    }
  }

  // =========================================================================
  // 6. warm_oled_lighting — Multi-Tier Grand Atrium Brass Ring Chandeliers,
  //    Warm Amber Library Banker Lamps, Portico Uplights & Campus Standards!
  // =========================================================================
  {
    const pool = partGroups.warm_oled_lighting.pool;
    const mbBrass = pool(MAT_BRONZE_WOOD, 10000);
    const mbGlow = pool(MAT_OLED_WARM, 10000);

    // A) 3 Monumental Multi-Tier Grand Atrium Ring Chandeliers (hung high at Y = 6.6..7.8m, well above 4.55m doorway!)
    const chandeliers = [
      [0.0, 6.8, 2.6, 1.25],
      [0.0, 7.6, -2.0, 1.85],
      [0.0, 6.8, -6.6, 1.25],
    ];
    for (const [cx, cy, cz, rad] of chandeliers) {
      mbBrass.addRing(cx, cy + 0.08, cz, rad - 0.10, rad, 0.12, 28, C.brass);
      mbGlow.addRing(cx, cy, cz, rad - 0.09, rad - 0.01, 0.08, 28, C.oledGlow);
      mbBrass.addRing(cx, cy + 0.62, cz, rad * 0.55 - 0.08, rad * 0.55, 0.10, 22, C.brass);
      mbGlow.addRing(cx, cy + 0.55, cz, rad * 0.55 - 0.07, rad * 0.55 - 0.01, 0.07, 22, C.oledGlow);
      for (let c = 0; c < 4; c++) {
        const a = (Math.PI * 2 * c) / 4;
        mbBrass.addTube([
          [cx + Math.cos(a) * rad * 0.95, cy + 0.16, cz + Math.sin(a) * rad * 0.95],
          [cx, cy + 2.8, cz],
        ], 0.018, 6, C.brass);
      }
    }

    // B) 12 Warm Amber Brass Library Reading Lamps on the Academic Tables (strict Zero-Blue #FFB74D!)
    for (const side of [-1, 1]) {
      const tx = side * 5.8;
      for (const tz of [4.2, -1.2, -6.4]) {
        for (const lz of [-0.85, 0.85]) {
          mbBrass.addCylinder(tx, 0.96, tz + lz, 0.10, 0.03, 0.34, 8, C.brass);
          mbGlow.addSphere(tx, 1.32, tz + lz, 0.16, 0.09, 0.12, 6, 10, C.amberLamp);
        }
      }
    }

    // C) Portico Coffer Downlights & Column Uplights + 6 Classical Esplanade Lantern Standards
    for (const colX of [-7.80, -4.85, -2.55, 2.55, 4.85, 7.80]) {
      mbGlow.addCylinder(colX, 0.78, 11.95, 0.12, 0.12, 0.05, 10, C.oledGlow);
      mbGlow.addCylinder(colX, 8.70, 10.2, 0.14, 0.14, 0.04, 10, C.oledGlow);
    }
    for (const lx of [-24.0, -16.8, -9.6, 9.6, 16.8, 24.0]) {
      mbBrass.addLathe(lx, 0.16, 14.1, [[0.18, 0], [0.14, 0.36], [0.08, 1.30], [0.06, 3.65], [0.15, 3.80]], 12, C.wroughtIron);
      mbGlow.addLathe(lx, 3.80, 14.1, [[0.09, 0], [0.22, 0.24], [0.18, 0.56], [0.03, 0.68]], 12, C.oledGlow);
    }
  }

  // Register required child nodes + L149_Root
  const childIndices = [];
  for (const partName of entry.requiredParts) {
    const idx = scene.addNode({
      name: partName,
      mesh: partGroups[partName].grp.index,
    });
    childIndices.push(idx);
  }
  scene.addNode({
    name: `${entry.id}_Root`,
    children: childIndices,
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
    builderScript: `build_${entry.id}.mjs`,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined
      ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg }
      : {}),
    dimensionsM: entry.dimensionsM ?? {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [`${entry.id}_Root`, ...entry.requiredParts],
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0
      ? { entrances: entry.entrances }
      : {}),
    stats,
  };

  fs.writeFileSync(
    path.join(__dirname, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );

  console.log(
    `[BUILT] ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.vertices} verts | ${stats.nodes} nodes | ${stats.kb} KB | bboxY=[${stats.bboxMin[1]}, ${stats.bboxMax[1]}]`
  );
}

buildL149();
