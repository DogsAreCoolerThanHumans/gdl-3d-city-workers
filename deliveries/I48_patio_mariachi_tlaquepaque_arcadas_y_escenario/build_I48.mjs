#!/usr/bin/env node
/**
 * Wave-8 Walkable Interior Shard Builder: I48
 * Patio Mariachi Tlaquepaque Arcadas y Escenario (El Parian Style, San Pedro Tlaquepaque)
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
const SHARD_ID = "I48";
const BUILDER_NAME = "build_I48.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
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

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);
  const skipCell = opts.skipCell ?? null;

  const gridPts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const ivPrev = Math.max(0, iv - 1);
    const ivNext = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuPrev = Math.max(0, iu - 1);
      const iuNext = Math.min(nu, iu + 1);
      const p = gridPts[iv * (nu + 1) + iu];
      const pu0 = gridPts[iv * (nu + 1) + iuPrev];
      const pu1 = gridPts[iv * (nu + 1) + iuNext];
      const pv0 = gridPts[ivPrev * (nu + 1) + iu];
      const pv1 = gridPts[ivNext * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.5));
      const dirShade = ny < -0.25 ? 0.70 : ny > 0.55 ? 1.03 : 0.96;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.06));
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shaded
      );
    }
  }

  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    const vMid = (iv + 0.5) / nv;
    for (let iu = 0; iu < nu; iu++) {
      const uMid = (iu + 0.5) / nu;
      if (skipCell && skipCell(uMid, vMid, iu, iv)) continue;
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

function buildI48() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I48_Patio_Mariachi_Tlaquepaque_Arcadas_Y_Escenario");

  // Strictly Zero-Blue Tlaquepaque El Parian Mariachi Courtyard PBR Materials
  const matClayFloor = scene.addMaterial("Barro_Y_Cantera_Patio_Mariachi", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.62,
  });
  const matColonialStucco = scene.addMaterial("Estuco_Terracota_Y_Ocre_Parian", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matCanteraStone = scene.addMaterial("Cantera_Rosa_Dorada_Arcadas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matCedarLeather = scene.addMaterial("Equipales_Cedro_Y_Vigas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.56,
    doubleSided: true,
  });
  const matWroughtIronCopper = scene.addMaterial("Herreria_Forjada_Y_Cupula_Cobre", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.30,
  });
  const matAmberVitral = scene.addMaterial("Vitral_Ambar_Domo_Patio", {
    baseColorFactor: [0.46, 0.36, 0.24, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Palmas_Y_Talavera_Jade_Patio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matAmberGlow = scene.addMaterial("Faroles_Y_Guirnaldas_OLED_Ambar", {
    baseColorFactor: [1.0, 0.87, 0.53, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.97, 0.58, 0.14],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (#E6C79C, #C8643C, #9E3B2B, #4B3E35, #2D6A4F, #FFB74D)
  const colCantera = hexToLinear("#E6C79C");
  const colTerracotta = hexToLinear("#C8643C");
  const colCrimsonClay = hexToLinear("#9E3B2B");
  const colMesquite = hexToLinear("#4B3E35");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colOchre = hexToLinear("#DFA448");
  const colIvory = hexToLinear("#F4E9D8");
  const colIron = hexToLinear("#26201D");
  const colCopper = hexToLinear("#A96A3B");
  const colOrange = hexToLinear("#FF6B00");

  // Exact Target Envelope: widthX = 44.0 m (-22..+22), heightY = 14.0 m (0..14.0), depthZ = 38.0 m (-19..+19)
  const nodeMap = new Map();

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0 (44x38m Grounded Y = 0.0000m Barro & Cantera Courtyard Floor Slab!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const poolFloor = createPrimPool(grp, matClayFloor, "patio_mariachi_floor_y0");

    // Strict Y = 0.0000..0.0140 m base foundation plate
    poolFloor.get(64).addBox(0, 0.007, 0, 44.0, 0.014, 38.0, colMesquite, { groundY: 0.0 });

    // Patterned Tlaquepaque Terracotta Barro & Cantera Rosette Courtyard Floor (Y = 0.140 m, with flush Y=0.02->0.14 portal ramps!)
    addParametricPatch(
      poolFloor,
      88,
      76,
      (u, v) => {
        const x = -22.0 + u * 44.0;
        const z = 19.0 - v * 38.0;
        // Gentle flush entry threshold ramps at all 4 cardinal portals!
        if (Math.abs(x) < 2.2 && Math.abs(z) > 17.2) {
          return [x, 0.016 + 0.124 * clamp((19.0 - Math.abs(z)) / 1.8, 0, 1), z];
        }
        if (Math.abs(z) < 2.2 && Math.abs(x) > 20.2) {
          return [x, 0.016 + 0.124 * clamp((22.0 - Math.abs(x)) / 1.8, 0, 1), z];
        }
        const tileGroove = -0.003 * (Math.abs(Math.sin(x * Math.PI)) < 0.07 || Math.abs(Math.sin(z * Math.PI)) < 0.07 ? 1 : 0);
        return [x, 0.140 + tileGroove, z];
      },
      (u, v, p) => {
        const rCenter = Math.hypot(p[0], p[2]);
        if (Math.abs(rCenter - 5.2) < 0.40 || Math.abs(rCenter - 8.4) < 0.35) return colCantera;
        if (Math.abs(p[0]) < 2.0 || Math.abs(p[2]) < 2.0) return colCantera; // Cardinal walkable runners!
        return (Math.floor(u * 44) + Math.floor(v * 38)) % 2 === 0 ? colTerracotta : colCrimsonClay;
      },
      { groundY: 0.0, uvScaleU: 22, uvScaleV: 19 }
    );

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Perimeter_Walls_With_Open_Portals (44x38m Colonial Walls with 4 Wide-Open 4.0m Cardinal Portals — ZERO Blocking Walls!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const poolWall = createPrimPool(grp, matColonialStucco, "patio_perimeter_walls");
    const poolTrim = createPrimPool(grp, matCanteraStone, "patio_portal_architraves");

    // 4 Wide-Open Unobstructed Cardinal Doorway Portals (4.0m wide x 3.9m tall on +Z, -Z, +X, -X)!
    const isCardinalPortalOrWindow = (posAlong, y) => {
      if (Math.abs(posAlong) <= 2.05 && y <= 4.05) return true; // 4.10m wide x 3.91m tall OPEN WALKABLE PORTAL!
      // Upper floor colonial balcony window niches
      if (y > 5.70 && y < 8.10 && Math.abs((Math.abs(posAlong) % 5.5) - 2.75) < 0.90 && Math.abs(posAlong) > 2.2) return true;
      return false;
    };

    // South (+Z = +18.8) & North (-Z = -18.8) Perimeter Colonial Walls (H = 9.8 m)
    for (const sz of [1, -1]) {
      addParametricPatch(
        poolWall,
        88,
        24,
        (u, v) => {
          const x = sz > 0 ? -21.8 + u * 43.6 : 21.8 - u * 43.6;
          const y = 0.14 + v * 9.60;
          const rust = y < 1.2 ? 0.03 : 0.01 * Math.sin(u * 44 * Math.PI * 2);
          return [x, y, sz * (18.8 - rust)];
        },
        (u, v) => (v < 0.12 ? colCantera : (v > 0.48 ? colOchre : colTerracotta)),
        {
          groundY: 0.14,
          flip: true, // Inward normal facing courtyard + exterior doubleSided!
          uvScaleU: 22,
          uvScaleV: 4.8,
          skipCell: (uMid, vMid) => isCardinalPortalOrWindow(-21.8 + uMid * 43.6, 0.14 + vMid * 9.60),
        }
      );
    }

    // West (-X = -21.8) & East (+X = +21.8) Perimeter Colonial Walls (H = 9.8 m)
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolWall,
        76,
        24,
        (u, v) => {
          const z = sx > 0 ? 18.8 - u * 37.6 : -18.8 + u * 37.6;
          const y = 0.14 + v * 9.60;
          const rust = y < 1.2 ? 0.03 : 0.01 * Math.sin(u * 38 * Math.PI * 2);
          return [sx * (21.8 - rust), y, z];
        },
        (u, v) => (v < 0.12 ? colCantera : (v > 0.48 ? colIvory : colTerracotta)),
        {
          groundY: 0.14,
          flip: true,
          uvScaleU: 19,
          uvScaleV: 4.8,
          skipCell: (uMid, vMid) => isCardinalPortalOrWindow(-18.8 + uMid * 37.6, 0.14 + vMid * 9.60),
        }
      );
    }

    // Carved Cantera Portal Frames around all 4 Open Cardinal Gateways (strictly outside 4.0m clear opening!)
    const mbTr = poolTrim.get(8000);
    for (const sz of [18.75, -18.75]) {
      mbTr.addArch(0.0, 2.25, sz, 4.15, 2.35, 0.48, 0.42, 18, colCantera, { spandrel: true, keystone: true, groundY: 2.0 });
      for (const side of [-2.30, 2.30]) {
        mbTr.addCylinder(side, 0.14, sz, 0.28, 0.26, 4.10, 18, colCantera, { flutes: 10, fluteDepth: 0.07, groundY: 0.14 });
      }
    }
    for (const sx of [-21.75, 21.75]) {
      mbTr.addArch(sx, 2.25, 0.0, 4.15, 2.35, 0.48, 0.42, 18, colCantera, {
        yaw: Math.PI * 0.5,
        spandrel: true,
        keystone: true,
        groundY: 2.0,
      });
      for (const side of [-2.30, 2.30]) {
        mbTr.addCylinder(sx, 0.14, side, 0.28, 0.26, 4.10, 18, colCantera, { flutes: 10, fluteDepth: 0.07, groundY: 0.14 });
      }
    }

    // Perimeter Parapet Cornice Crown
    mbTr.addCorniceProfile(0.0, 9.60, 0.0, 0, 0.42, null, colCantera, {
      wrapRect: [43.7, 37.7],
      height: 0.42,
      groundY: 9.5,
    });

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Structural_Columns_And_Arches (Double-Story Cantera Courtyard Portales Ringing the 30x24m Open Patio!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const poolStone = createPrimPool(grp, matCanteraStone, "patio_double_tier_arcades");

    // Inner Courtyard Arcade Rectangle: X in [-15.0, +15.0] (6 bays x 5.0m), Z in [-12.0, +12.0] (4 bays x 6.0m)
    const mbSt = poolStone.get(36000);
    for (const [yBase, colH, archOpenH] of [[0.14, 2.85, 1.55], [4.84, 2.65, 1.45]]) {
      // North (-12.0) & South (+12.0) 6-Arch Colonnade Rows
      for (const az of [-12.0, 12.0]) {
        mbSt.addArcadeRow(0.0, yBase, az, 6, 5.0, colH, archOpenH, 0.44, colCantera, {
          colRadius: 0.26,
          colSegs: 16,
          archSegs: 14,
          groundY: yBase,
        });
      }
      // West (-15.0) & East (+15.0) 4-Arch Colonnade Rows
      for (const ax of [-15.0, 15.0]) {
        mbSt.addArcadeRow(ax, yBase, 0.0, 4, 6.0, colH, archOpenH, 0.44, colCantera, {
          yaw: Math.PI * 0.5,
          colRadius: 0.26,
          colSegs: 16,
          archSegs: 14,
          groundY: yBase,
        });
      }
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Mezzanine_And_Stair_Core (Level-2 Walkable Arcade Gallery at Y = 4.80m, Wrought-Iron Rails & Twin Curved Stairs!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const poolSlab = createPrimPool(grp, matClayFloor, "patio_mezzanine_gallery_slabs");
    const poolIron = createPrimPool(grp, matWroughtIronCopper, "patio_mezzanine_wrought_iron");

    const mbSl = poolSlab.get(4000);
    const mbIr = poolIron.get(14000);

    // 4 Perimeter Mezzanine Gallery Walkways (between Perimeter Walls ±21.8/±18.8 and Arcade Ring ±15.0/±12.0, Y = 4.80 m)
    const fy = 4.80;
    mbSl.addBox(0.0, fy - 0.16, -15.4, 43.4, 0.34, 6.8, colCantera, { groundY: 4.5 });
    mbSl.addBox(0.0, fy - 0.16, 15.4, 43.4, 0.34, 6.8, colCantera, { groundY: 4.5 });
    mbSl.addBox(-18.4, fy - 0.16, 0.0, 6.8, 0.34, 24.0, colCantera, { groundY: 4.5 });
    mbSl.addBox(18.4, fy - 0.16, 0.0, 6.8, 0.34, 24.0, colCantera, { groundY: 4.5 });

    // Forged Wrought-Iron Courtyard Balustrades between all Level-2 Arcade Columns
    const railLoop = [[-14.9, -11.9], [14.9, -11.9], [14.9, 11.9], [-14.9, 11.9], [-14.9, -11.9]];
    for (const hOff of [0.48, 0.98]) {
      mbIr.addTube(railLoop.map(([lx, lz]) => [lx, fy + hOff, lz]), hOff > 0.8 ? 0.036 : 0.020, 7, colIron, { groundY: fy });
    }
    for (let x = -14.4; x <= 14.4; x += 0.60) {
      mbIr.addCylinder(x, fy, -11.9, 0.015, 0.015, 0.98, 6, colIron, { groundY: fy, capTop: false, capBottom: false });
      mbIr.addCylinder(x, fy, 11.9, 0.015, 0.015, 0.98, 6, colIron, { groundY: fy, capTop: false, capBottom: false });
    }
    for (let z = -11.4; z <= 11.4; z += 0.60) {
      mbIr.addCylinder(-14.9, fy, z, 0.015, 0.015, 0.98, 6, colIron, { groundY: fy, capTop: false, capBottom: false });
      mbIr.addCylinder(14.9, fy, z, 0.015, 0.015, 0.98, 6, colIron, { groundY: fy, capTop: false, capBottom: false });
    }

    // Twin Sweeping Quarter-Turn Colonial Cantera & Wrought-Iron Staircases in NW (-18.4, -15.4) & NE (+18.4, -15.4) Gallery Corners!
    for (const side of [-1, 1]) {
      const sx = side * 18.2;
      const sz = -14.2;
      addParametricPatch(
        poolSlab,
        40,
        5,
        (u, v) => {
          const ang = (side > 0 ? 1 : -1) * u * Math.PI * 1.25;
          const rad = 1.0 + v * 1.5;
          const step = 0.018 * Math.sin(u * 40 * Math.PI);
          return [sx + rad * Math.cos(ang), 0.16 + u * 4.66 + step, sz + rad * Math.sin(ang)];
        },
        (u) => (Math.floor(u * 20) % 2 === 0 ? colCantera : colTerracotta),
        { groundY: 0.14, flip: side < 0, uvScaleU: 10, uvScaleV: 1.5 }
      );
      const pts = [];
      for (let k = 0; k <= 30; k++) {
        const u = k / 30;
        const ang = (side > 0 ? 1 : -1) * u * Math.PI * 1.25;
        pts.push([sx + 2.45 * Math.cos(ang), 0.16 + u * 4.66 + 0.98, sz + 2.45 * Math.sin(ang)]);
      }
      mbIr.addTube(pts, 0.035, 7, colIron, { groundY: 0.14 });
    }

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Skylight_Or_Ceiling_Ribs (Exposed Mesquite Vigas, Barrel-Tile Arcade Roofs & Arched Stained-Glass Patio Pergola!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const poolWood = createPrimPool(grp, matCedarLeather, "patio_arcade_vigas_teja");
    const poolIron = createPrimPool(grp, matWroughtIronCopper, "patio_skylight_truss_ribs");
    const poolGlass = createPrimPool(grp, matAmberVitral, "patio_amber_vitral_skylight");

    const mbWd = poolWood.get(8000);
    // Sloped Terracotta Roofs & Exposed Mesquite Viga Beams crowning the 4 Upper Arcade Galleries (Y = 9.2..10.4 m)
    mbWd.addBox(0.0, 9.45, -15.4, 43.4, 0.24, 6.9, colTerracotta, { groundY: 9.2 });
    mbWd.addBox(0.0, 9.45, 15.4, 43.4, 0.24, 6.9, colTerracotta, { groundY: 9.2 });
    mbWd.addBox(-18.4, 9.45, 0.0, 6.9, 0.24, 24.0, colTerracotta, { groundY: 9.2 });
    mbWd.addBox(18.4, 9.45, 0.0, 6.9, 0.24, 24.0, colTerracotta, { groundY: 9.2 });

    for (let x = -20.0; x <= 20.0; x += 2.0) {
      mbWd.addBox(x, 4.52, -15.4, 0.16, 0.20, 6.6, colMesquite, { groundY: 4.4 });
      mbWd.addBox(x, 4.52, 15.4, 0.16, 0.20, 6.6, colMesquite, { groundY: 4.4 });
      mbWd.addBox(x, 9.22, -15.4, 0.16, 0.20, 6.6, colMesquite, { groundY: 9.0 });
      mbWd.addBox(x, 9.22, 15.4, 0.16, 0.20, 6.6, colMesquite, { groundY: 9.0 });
    }

    // Soaring Wrought-Iron & Warm-Amber Vitral Skylight Canopy arching over the Central Patio (Y = 9.6..13.85 m <= 14.0 m)!
    addParametricPatch(
      poolGlass,
      48,
      36,
      (u, v) => {
        const x = -15.2 + u * 30.4;
        const z = 12.2 - v * 24.4;
        const vault = 3.85 * Math.sin(u * Math.PI) * (0.65 + 0.35 * Math.sin(v * Math.PI));
        return [x, 9.75 + vault, z];
      },
      (u, v) => ((Math.floor(u * 24) + Math.floor(v * 18)) % 2 === 0 ? colAmber : colOchre),
      { groundY: 9.6, uvScaleU: 15, uvScaleV: 12 }
    );

    const mbIr = poolIron.get(10000);
    for (let r = 0; r <= 6; r++) {
      const rz = -12.0 + r * 4.0;
      const v = (12.2 - rz) / 24.4;
      const pts = [];
      for (let s = 0; s <= 20; s++) {
        const u = s / 20;
        const x = -15.2 + u * 30.4;
        const y = 9.68 + 3.85 * Math.sin(u * Math.PI) * (0.65 + 0.35 * Math.sin(clamp(v, 0, 1) * Math.PI));
        pts.push([x, y, rz]);
      }
      mbIr.addTube(pts, 0.085, 7, colIron, { groundY: 9.5 });
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Interior_Displays_Benches_Fixtures (Central Octagonal Mariachi Kiosco Stage, 16 Equipal Tables, Cantina Bars & Palms!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const poolStone = createPrimPool(grp, matCanteraStone, "mariachi_kiosco_plinth_fountains");
    const poolIron = createPrimPool(grp, matWroughtIronCopper, "mariachi_kiosco_cupola_stands");
    const poolWood = createPrimPool(grp, matCedarLeather, "patio_equipal_tables_cantina");
    const poolFlora = createPrimPool(grp, matBotanical, "patio_palms_ollas");

    const mbSt = poolStone.get(8000);
    const mbIr = poolIron.get(12000);
    const mbWd = poolWood.get(16000);
    const mbFl = poolFlora.get(22000);

    // --- Central Octagonal El Parian Mariachi Bandstand Kiosco ("Escenario") centered at (0.0, 0.14, 0.0)! ---
    // Walk-around promenade of > 5.0m open floor surrounds the entire 3.6m-radius bandstand!
    mbSt.addCylinder(0.0, 0.14, 0.0, 3.50, 3.35, 0.78, 8, colCantera, { groundY: 0.14 });
    mbWd.addCylinder(0.0, 0.92, 0.0, 3.30, 3.30, 0.06, 8, colMesquite, { groundY: 0.9 });
    // Stage steps on +Z front
    for (let st = 0; st < 3; st++) {
      mbSt.addBox(0.0, 0.27 + st * 0.24, 3.45 - st * 0.28, 1.80, 0.24, 0.36, colCantera, { groundY: 0.14 });
    }
    // 8 Turned Wrought-Iron Kiosco Columns, Scalloped Frieze & Domed Hammered-Copper Bandstand Cupola Roof!
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      const kx = 3.05 * Math.cos(a);
      const kz = 3.05 * Math.sin(a);
      mbIr.addCylinder(kx, 0.98, kz, 0.09, 0.075, 2.95, 12, colIron, { groundY: 0.95 });
      if (k !== 1 && k !== 2) {
        // Wrought-iron stage balustrade between columns (leaving front +Z stairs open!)
        const aNext = (TAU * ((k + 1) % 8)) / 8 + Math.PI / 8;
        mbIr.addTube([[kx, 1.76, kz], [3.05 * Math.cos(aNext), 1.76, 3.05 * Math.sin(aNext)]], 0.025, 6, colIron, { groundY: 1.0 });
      }
    }
    mbIr.addLathe(
      0.0,
      3.92,
      0.0,
      [[3.65, 0.0], [3.40, 0.32], [2.45, 0.95], [1.15, 1.55], [0.28, 1.95], [0.08, 2.45], [0.0, 2.55]],
      16,
      colCopper,
      { groundY: 3.9 }
    );
    // 6 Mariachi Music Stands & Acoustic Guitarron Silhouette on Stage!
    for (let m = 0; m < 6; m++) {
      const ma = (TAU * m) / 6;
      const mx = 1.65 * Math.cos(ma);
      const mz = 1.65 * Math.sin(ma);
      mbIr.addCylinder(mx, 0.98, mz, 0.14, 0.025, 1.05, 8, colIron, { groundY: 0.98 });
      mbWd.addBox(mx, 2.05, mz, 0.44, 0.30, 0.04, colCopper, { yaw: -ma, groundY: 1.9 });
    }

    // --- 16 Courtyard Cantina Dining Tables & 64 Traditional Jalisco Leather Equipal Barrel Chairs! ---
    const tableCoords = [
      [-9.6, -7.2], [-4.8, -7.8], [4.8, -7.8], [9.6, -7.2],
      [-10.2, -2.5], [10.2, -2.5], [-10.2, 2.5], [10.2, 2.5],
      [-9.6, 7.2], [-4.8, 7.8], [4.8, 7.8], [9.6, 7.2],
      [-18.2, -7.0], [18.2, -7.0], [-18.2, 7.0], [18.2, 7.0],
    ];
    for (let t = 0; t < tableCoords.length; t++) {
      const [tx, tz] = tableCoords[t];
      mbIr.addCylinder(tx, 0.14, tz, 0.24, 0.06, 0.74, 10, colIron, { groundY: 0.14 });
      mbWd.addCylinder(tx, 0.88, tz, 0.62, 0.62, 0.05, 16, t % 2 === 0 ? colOchre : colIvory, { groundY: 0.85 });
      for (let c = 0; c < 4; c++) {
        const ca = (TAU * c) / 4 + Math.PI * 0.25;
        const ex = tx + 0.94 * Math.cos(ca);
        const ez = tz + 0.94 * Math.sin(ca);
        mbWd.addCylinder(ex, 0.14, ez, 0.25, 0.22, 0.44, 12, colTerracotta, { groundY: 0.14 });
        mbWd.addRing(ex, 0.58, ez, 0.20, 0.26, 0.30, 12, colCrimsonClay, { groundY: 0.55 });
      }
    }

    // --- 2 Carved Mesquite Cantina Tequila Bars under the North & South Arcades + 8 Courtyard Potted Palms/Trees! ---
    for (const bz of [-16.6, 16.6]) {
      for (const bx of [-9.5, 9.5]) {
        mbWd.addBox(bx, 0.68, bz, 5.20, 1.08, 1.05, colMesquite, { groundY: 0.14 });
        mbSt.addBox(bx, 1.25, bz, 5.36, 0.07, 1.18, colCantera, { groundY: 1.2 });
      }
    }

    const palmCoords = [[-12.8, -9.8], [12.8, -9.8], [-12.8, 9.8], [12.8, 9.8], [-6.2, -10.6], [6.2, -10.6], [-6.2, 10.6], [6.2, 10.6]];
    for (let i = 0; i < palmCoords.length; i++) {
      const [px, pz] = palmCoords[i];
      mbSt.addLathe(px, 0.14, pz, [[0.32, 0], [0.48, 0.42], [0.52, 0.68], [0.40, 0.76], [0.36, 0.58]], 16, i % 2 === 0 ? colCrimsonClay : colJade, {
        groundY: 0.14,
      });
      mbFl.addTreeCluster(px, 0.62, pz, 1, 0.0, 4.2, colMesquite, colJade, {
        seed: 480 + i * 31,
        trunkSegs: 8,
        canopyLatSegs: 8,
        canopyLonSegs: 10,
        groundY: 0.6,
      });
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Warm_Amber_Lighting_Coves (Festive Patio String Garlands, Papel Picado, 20 Colonial Faroles & Stage Coves!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const poolGlow = createPrimPool(grp, matAmberGlow, "patio_festoon_bulbs_faroles");
    const poolIron = createPrimPool(grp, matWroughtIronCopper, "patio_garland_cables");

    const mbGl = poolGlow.get(16000);
    const mbIr = poolIron.get(8000);

    // 8 Radial Catenary Festoon String-Light & Papel Picado Garlands radiating from the Central Bandstand Cupola to the Upper Arcades!
    const ppCols = [colOrange, colAmber, colTerracotta, colJade, colOchre];
    for (let g = 0; g < 8; g++) {
      const a = (TAU * g) / 8 + Math.PI / 8;
      const ex = 14.5 * Math.cos(a);
      const ez = 11.8 * Math.sin(a);
      const sx = 2.6 * Math.cos(a);
      const sz = 2.6 * Math.sin(a);
      const pts = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const px = sx + (ex - sx) * t;
        const pz = sz + (ez - sz) * t;
        const py = 5.4 + t * 2.4 - 0.55 * Math.sin(t * Math.PI);
        pts.push([px, py, pz]);
        if (s > 0 && s < 12) {
          mbGl.addSphere(px, py - 0.08, pz, 0.075, 0.095, 0.075, 7, 9, colAmber, { groundY: 4.8, aoStrength: 0.02 });
          if (s % 2 === 0) {
            mbGl.addBox(px, py - 0.24, pz, 0.24, 0.26, 0.03, ppCols[(g + s) % ppCols.length], {
              yaw: -a,
              groundY: 4.8,
              aoStrength: 0.03,
            });
          }
        }
      }
      mbIr.addTube(pts, 0.014, 5, colIron, { groundY: 4.8 });
    }

    // 16 Colonial Wrought-Iron Wall Faroles around the Arcade Piers + Warm OLED Bandstand Plinth Cove Ring!
    mbGl.addRing(0.0, 0.88, 0.0, 3.36, 3.48, 0.05, 8, colAmber, { groundY: 0.8, aoStrength: 0.02 });
    for (const fy of [3.35, 8.05]) {
      for (const [lx, lz] of [[-12.5, -11.8], [-4.2, -11.8], [4.2, -11.8], [12.5, -11.8], [-12.5, 11.8], [-4.2, 11.8], [4.2, 11.8], [12.5, 11.8]]) {
        mbIr.addCylinder(lx, fy + 0.30, lz, 0.02, 0.02, 0.55, 6, colIron, { groundY: fy });
        mbGl.addLathe(lx, fy - 0.12, lz, [[0.0, 0.0], [0.16, 0.14], [0.19, 0.30], [0.10, 0.42], [0.0, 0.44]], 12, colAmber, {
          groundY: fy - 0.15,
          aoStrength: 0.02,
        });
      }
    }

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  const rootName = entry.requiredParts[0];
  const childPartNames = entry.requiredParts.slice(1);
  const orderedChildren = childPartNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: orderedChildren,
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
    yawDeg: entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildI48();
