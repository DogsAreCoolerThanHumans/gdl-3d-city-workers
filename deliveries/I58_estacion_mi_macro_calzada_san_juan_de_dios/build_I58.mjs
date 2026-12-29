#!/usr/bin/env node
/**
 * Wave-8 Interior Shard Builder: I58
 * Estacion Mi Macro Calzada San Juan de Dios (Guadalajara, Jalisco)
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
const SHARD_ID = "I58";
const BUILDER_NAME = "build_I58.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calzada Independencia";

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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dirShade = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.03 : 0.96;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.30, 1.06));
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

function addSolidPrism(mb, x0, x1, y0, y1, z0, z1, rgba, opts = {}) {
  mb.addBox(
    (x0 + x1) * 0.5,
    (y0 + y1) * 0.5,
    (z0 + z1) * 0.5,
    x1 - x0,
    y1 - y0,
    z1 - z0,
    rgba,
    opts
  );
}

function buildI58() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I58_Mi_Macro_Calzada_San_Juan_De_Dios");

  // Warm Zero-Blue OLED Transit Station PBR Materials
  const matAsphalt = scene.addMaterial("MiMacro_BRT_Asphalt_Lanes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matTerrazzo = scene.addMaterial("MiMacro_Terrazzo_Concrete", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matSteel = scene.addMaterial("MiMacro_Structural_Steel", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.30,
    doubleSided: true,
  });
  const matAluminum = scene.addMaterial("MiMacro_Brushed_Aluminum_Bronze", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.24,
    doubleSided: true,
  });
  const matOrangeAccent = scene.addMaterial("MiMacro_Transit_Orange_Enamel", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.36,
    doubleSided: true,
  });
  const matWood = scene.addMaterial("MiMacro_Parota_Slat_Baffles", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.56,
    doubleSided: true,
  });
  const matWarmGlass = scene.addMaterial("MiMacro_Amber_Safety_Glazing", {
    baseColorFactor: [0.42, 0.34, 0.24, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("MiMacro_Interior_Planters", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("MiMacro_Warm_Amber_Coves", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.99, 0.60, 0.14],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json (strictly warm, zero-blue)
  const colTerrazzo = hexToLinear("#D9D4CC");
  const colTerrazzoDark = hexToLinear("#8A847C");
  const colSteel = hexToLinear("#4A4642");
  const colSteelDark = hexToLinear("#2C2926");
  const colAsphalt = hexToLinear("#302C28");
  const colBrushed = hexToLinear("#B7AFA4");
  const colBronze = hexToLinear("#9C7044");
  const colParota = hexToLinear("#7A4E2F");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#447A53");
  const colCream = hexToLinear("#EAE4DA");

  // Exact Spatial Footprint matching dimensionsM: 44 x 14 x 38 m
  //   X in [-22.0, +22.0] (44.0 m), Z in [-19.0, +19.0] (38.0 m), Y in [0.000, 14.000]
  //   Interior hollow concourse hall: X in [-17.5, +17.5], Z in [-14.0, +14.0]
  //   Walkable main concourse floor slab: Y = 0.000..0.025 m
  //   Exterior BRT lanes on -X/-22..-17.5 and +X/+17.5..+22.0
  //   Exterior Calzada Independencia +Z/-Z flanking 0.16m raised banquetas + flush center apron
  //   TRUE OPEN walkable entrance_main at (localX = 0.0, localZ = +14.0):
  //     Clear aperture X in [-3.2, +3.2] (6.40 m >= 2.8 m) x Y in [0.02, 4.82] (4.80 m >= 3.4 m)
  //     Hollow walkable depth: 20.2 m straight to rear mezzanine (listed hollowDepthM: 12.0 m >= 4.8 m)

  const nodeMap = new Map();

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0
  //    Main Y = 0.000..0.025 m interior terrazzo floor, tactile amber guiding tiles,
  //    flanking BRT bus-bay lanes, and exterior 0.16m raised banqueta curbs w/ ADA ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const poolRoad = createPrimPool(grp, matAsphalt, "mimacro_brt_lanes");
    const poolFloor = createPrimPool(grp, matTerrazzo, "mimacro_concourse_terrazzo");
    const poolOrange = createPrimPool(grp, matOrangeAccent, "mimacro_platform_edge");
    const poolTact = createPrimPool(grp, matWarmOled, "mimacro_tactile_strips");
    const poolSteel = createPrimPool(grp, matSteel, "mimacro_drain_grates");

    // Full footprint grounded strictly at Y = 0.0000 m
    addSolidPrism(poolRoad.get(64), -22.0, 22.0, 0.0, 0.016, -19.0, 19.0, colAsphalt, { groundY: 0.0 });

    // Subtle tiled terrazzo walkable concourse floor (X in [-17.5, +17.5], Z in [-14.0, +14.0], top at Y = 0.026 m)
    addParametricPatch(
      poolFloor,
      70,
      56,
      (u, v) => {
        const x = -17.5 + u * 35.0;
        const z = -14.0 + v * 28.0;
        const seam = Math.abs(Math.sin(u * Math.PI * 14)) < 0.04 || Math.abs(Math.sin(v * Math.PI * 12)) < 0.04 ? -0.002 : 0;
        return [x, 0.026 + seam, z];
      },
      (u, v) => {
        const x = -17.5 + u * 35.0;
        if (Math.abs(x) < 3.2) return colCream;
        return (Math.floor(u * 14) + Math.floor(v * 12)) % 2 === 0 ? colTerrazzo : colTerrazzoDark;
      },
      { groundY: 0.0, uvScaleU: 17.5, uvScaleV: 14.0 }
    );

    // Flush entrance/exit concrete pedestrian aprons along +Z and -Z central axes (|X| <= 4.6)
    addSolidPrism(poolFloor.get(120), -4.8, 4.8, 0.0, 0.026, 14.0, 19.0, colCream, { groundY: 0.0 });
    addSolidPrism(poolFloor.get(120), -4.8, 4.8, 0.0, 0.026, -19.0, -14.0, colCream, { groundY: 0.0 });

    // Exterior 0.160m raised concrete banquetas flanking Calzada Independencia (+Z & -Z outer aprons)
    // Strictly clear of the central flush walkable corridor |X| <= 4.8!
    const mbFl = poolFloor.get(4000);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x0 = sx < 0 ? -17.8 : 4.8;
        const x1 = sx < 0 ? -4.8 : 17.8;
        const z0 = sz < 0 ? -18.8 : 14.0;
        const z1 = sz < 0 ? -14.0 : 18.8;
        addSolidPrism(mbFl, x0, x1, 0.0, 0.160, z0, z1, colTerrazzo, { groundY: 0.0 });
        // Outer beveled curb edge
        addSolidPrism(mbFl, x0, x1, 0.0, 0.164, sz > 0 ? 18.60 : -18.80, sz > 0 ? 18.84 : -18.56, colTerrazzoDark, { groundY: 0.0 });
        // Side ADA curb ramp toward central crosswalk
        const rx = sx < 0 ? -5.3 : 5.3;
        addParametricPatch(
          poolFloor,
          6,
          8,
          (u, v) => [rx - sx * 0.5 + sx * u * 1.0, 0.026 + (sx > 0 ? u : 1 - u) * 0.134, z0 + v * (z1 - z0)],
          colCream,
          { groundY: 0.0, uvScaleU: 1, uvScaleV: 2 }
        );
      }
    }

    // Yellow/Amber tactile corner dome pads on the 4 outer ADA banqueta corners
    const mbTc = poolTact.get(8000);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 6.4;
        const cz = sz * 17.6;
        mbTc.addBox(cx, 0.168, cz, 1.45, 0.016, 0.90, colAmber, { groundY: 0.15, aoStrength: 0.05 });
        for (let ix = -2; ix <= 2; ix++) {
          for (let iz = -1; iz <= 1; iz++) {
            mbTc.addCylinder(cx + ix * 0.25, 0.176, cz + iz * 0.24, 0.032, 0.022, 0.014, 8, colOrange, {
              groundY: 0.16,
              capBottom: false,
            });
          }
        }
      }
    }

    // BRT Bus-Bay Asphalt Lane Markings along -X ([-22..-17.5]) and +X ([+17.5..+22])
    const mbOr = poolOrange.get(2000);
    const mbSt = poolSteel.get(2000);
    for (const sx of [-1, 1]) {
      // Raised platform edge orange safety warning stripe (X = ±17.18)
      addSolidPrism(mbOr, sx < 0 ? -17.48 : 16.90, sx < 0 ? -16.90 : 17.48, 0.020, 0.034, -13.6, 13.6, colOrange, { groundY: 0.0 });
      // Tactile bumpy amber strip just inside orange safety edge (X = ±16.55)
      for (let z = -12.8; z <= 12.8; z += 0.80) {
        mbTc.addBox(sx * 16.52, 0.032, z, 0.34, 0.012, 0.56, colAmber, { groundY: 0.02, aoStrength: 0.03 });
      }
      // Dashed Mi Macro bus lane edge marking on asphalt
      for (let z = -16.0; z <= 16.0; z += 3.2) {
        mbTc.addBox(sx * 19.6, 0.020, z, 0.14, 0.008, 1.5, colAmber, { groundY: 0.0, aoStrength: 0.04 });
      }
      // Drainage trench grates between platform & bus lane
      for (let z = -12.0; z <= 12.0; z += 2.0) {
        mbSt.addBox(sx * 17.72, 0.018, z, 0.28, 0.016, 1.2, colSteelDark, { groundY: 0.0 });
      }
      // Rubber docking curb bumpers along exterior bus bay edge
      for (let z = -10.5; z <= 10.5; z += 7.0) {
        mbSt.addBox(sx * 17.55, 0.11, z, 0.16, 0.14, 2.2, colSteelDark, { groundY: 0.0 });
      }
    }

    // Continuous tactile amber guiding path along central walkable spine (flush at Y = 0.030 m)
    for (let z = -16.5; z <= 16.5; z += 1.0) {
      mbTc.addBox(-0.65, 0.030, z, 0.22, 0.008, 0.72, colAmber, { groundY: 0.02, aoStrength: 0.02 });
      mbTc.addBox(0.65, 0.030, z, 0.22, 0.008, 0.72, colAmber, { groundY: 0.02, aoStrength: 0.02 });
    }
    // Cross tactile branches toward BRT boarding bays & elevator
    for (const bz of [-8.0, 0.0, 8.0]) {
      mbTc.addBox(-8.5, 0.030, bz, 14.0, 0.008, 0.22, colAmber, { groundY: 0.02, aoStrength: 0.02 });
      mbTc.addBox(8.5, 0.030, bz, 14.0, 0.008, 0.22, colAmber, { groundY: 0.02, aoStrength: 0.02 });
    }

    // Exterior crosswalk zebra bars on +Z & -Z Calzada Independencia crossing
    for (const sz of [-1, 1]) {
      for (let ix = -3; ix <= 3; ix++) {
        mbFl.addBox(ix * 1.15, 0.030, sz * 17.6, 0.48, 0.010, 2.0, colCream, { groundY: 0.0 });
      }
    }

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main
  //    TRUE OPEN walkable +Z portal at localX = 0.0, localZ = +14.0 m
  //    Clear aperture: X in [-3.2, +3.2] (6.40 m >= 2.8 m) x Y in [0.02, 4.82] (4.80 m >= 3.4 m)
  //    Cantilevered Mi Macro orange-accented entry marquee, signage & welcoming piers
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolSteel = createPrimPool(grp, matSteel, "mimacro_entry_steel");
    const poolOrange = createPrimPool(grp, matOrangeAccent, "mimacro_entry_orange");
    const poolAlum = createPrimPool(grp, matAluminum, "mimacro_entry_aluminum");
    const poolStone = createPrimPool(grp, matTerrazzo, "mimacro_entry_plinths");
    const poolGlow = createPrimPool(grp, matWarmOled, "mimacro_entry_cove");

    const fz = 14.0;
    const mbSt = poolSteel.get(5000);
    const mbOr = poolOrange.get(3000);
    const mbAl = poolAlum.get(3000);
    const mbPl = poolStone.get(2000);
    const mbOl = poolGlow.get(3000);

    // Sculpted flanking portal mega-piers (clear opening between inner faces: X = -3.22..+3.22 => 6.44 m!)
    for (const sx of [-1, 1]) {
      addSolidPrism(mbPl, sx < 0 ? -4.35 : 3.25, sx < 0 ? -3.25 : 4.35, 0.02, 1.35, fz - 0.55, fz + 0.70, colTerrazzoDark, { groundY: 0.0 });
      addSolidPrism(mbSt, sx < 0 ? -4.25 : 3.35, sx < 0 ? -3.35 : 4.25, 1.35, 5.15, fz - 0.45, fz + 0.60, colSteel, { groundY: 0.0 });
      mbOr.addBox(sx * 3.80, 3.25, fz + 0.63, 0.46, 3.65, 0.08, colOrange, { groundY: 1.3 });
      mbAl.addCylinder(sx * 3.80, 0.02, fz + 1.45, 0.18, 0.15, 4.92, 14, colBrushed, { groundY: 0.0 });
    }

    // Sweeping aerodynamic cantilevered Mi Macro marquee canopy STRICTLY ABOVE Y = 4.90 m!
    addSolidPrism(mbSt, -6.8, 6.8, 4.92, 5.42, fz - 0.5, fz + 3.6, colSteelDark, { groundY: 4.9 });
    addSolidPrism(mbOr, -7.0, 7.0, 5.40, 5.88, fz - 0.4, fz + 3.78, colOrange, { groundY: 5.3 });
    addSolidPrism(mbAl, -7.1, 7.1, 5.86, 6.02, fz - 0.5, fz + 3.85, colBrushed, { groundY: 5.8 });

    // Underside linear aluminum slats & warm-amber welcoming soffit uplights
    for (let s = -12; s <= 12; s++) {
      mbAl.addBox(s * 0.50, 4.90, fz + 1.60, 0.10, 0.05, 3.5, colBrushed, { groundY: 4.85 });
    }
    mbOl.addBox(0, 4.89, fz + 3.10, 11.4, 0.04, 0.12, colAmber, { groundY: 4.85, aoStrength: 0.02 });
    mbOl.addBox(0, 5.64, fz + 3.81, 8.6, 0.24, 0.04, colAmber, { groundY: 5.4, aoStrength: 0.02 });

    // Entry threshold stainless guide bollards outside piers (clear of X in [-3.1, +3.1]!)
    for (const bx of [-5.2, -4.1, 4.1, 5.2]) {
      mbAl.addCylinder(bx, 0.16, fz + 3.2, 0.10, 0.09, 0.90, 12, colBrushed, { groundY: 0.16 });
      mbOl.addRing(bx, 0.92, fz + 3.2, 0.075, 0.108, 0.09, 12, colOrange, { groundY: 0.9, aoStrength: 0.02 });
    }

    // Hollow interior entry vestibule guide strips extending inward Z = +14.0 -> +2.0 (12m unobstructed hall!)
    for (const sx of [-1, 1]) {
      mbAl.addTube([[sx * 3.30, 0.05, fz - 0.2], [sx * 3.30, 0.05, 2.5]], 0.03, 6, colBronze, { groundY: 0.0 });
      mbOl.addBox(sx * 3.55, 0.04, 8.5, 0.05, 0.02, 10.6, colAmber, { groundY: 0.02, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Perimeter_Walls_With_Open_Portals
  //    Full glazed-steel BRT enclosure with open +Z (entrance_main), open -Z
  //    (Mercado Libertad portal), and 4 BRT sliding-door boarding bays per flank
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const poolStone = createPrimPool(grp, matTerrazzo, "mimacro_dado_walls");
    const poolSteel = createPrimPool(grp, matSteel, "mimacro_wall_frames");
    const poolGlass = createPrimPool(grp, matWarmGlass, "mimacro_perimeter_glazing");
    const poolOrange = createPrimPool(grp, matOrangeAccent, "mimacro_portal_fascias");
    const poolWood = createPrimPool(grp, matWood, "mimacro_sun_louvers");
    const poolTrees = createPrimPool(grp, matBotanical, "mimacro_plaza_corner_trees");

    const mbStn = poolStone.get(4000);
    const mbSt = poolSteel.get(12000);
    const mbGl = poolGlass.get(6000);
    const mbOr = poolOrange.get(4000);
    const mbWd = poolWood.get(8000);

    // +Z Street-Front Wall (Z = +14.0) & -Z Rear Wall (Z = -14.0)
    // STRICTLY SPLIT around open portal X in [-3.25, +3.25], Y in [0.0, 4.92]!
    for (const sz of [1, -1]) {
      const wz = sz * 14.0;
      for (const [xA, xB] of [[-17.4, -3.35], [3.35, 17.4]]) {
        const w = xB - xA;
        const cx = (xA + xB) * 0.5;
        // Concrete wainscot dado (Y = 0.02..1.35)
        addSolidPrism(mbStn, xA, xB, 0.02, 1.35, wz - 0.16, wz + 0.16, colTerrazzoDark, { groundY: 0.0 });
        // Warm-amber safety glazing above dado (Y = 1.35..8.85)
        addSolidPrism(mbGl, xA, xB, 1.35, 8.85, wz - 0.04, wz + 0.04, colAmber, { groundY: 1.3 });
        // Steel vertical mullions & horizontal transoms
        const nM = Math.round(w / 2.3);
        for (let i = 0; i <= nM; i++) {
          mbSt.addBox(xA + (i * w) / nM, 5.10, wz, 0.12, 7.60, 0.24, colSteel, { groundY: 1.3 });
        }
        for (const ty of [1.38, 4.88, 7.20, 8.85]) {
          mbSt.addBox(cx, ty, wz, w + 0.12, 0.16, 0.28, colSteelDark, { groundY: ty });
        }
        // Horizontal parota wood brise-soleil louvers across upper zone (Y = 6.0..8.6)
        for (let ly = 6.1; ly <= 8.5; ly += 0.48) {
          mbWd.addBox(cx, ly, wz + sz * 0.30, w - 0.4, 0.08, 0.24, colParota, { groundY: ly });
        }
      }
      // Transom window wall STRICTLY ABOVE portal lintel (Y = 5.45..9.35, X in [-3.35, +3.35])
      addSolidPrism(mbGl, -3.35, 3.35, 5.45, 9.35, wz - 0.04, wz + 0.04, colAmber, { groundY: 5.4 });
      for (const tx of [-1.65, 0, 1.65]) {
        mbSt.addBox(tx, 7.40, wz, 0.11, 3.95, 0.22, colSteel, { groundY: 5.4 });
      }
      mbOr.addBox(0, 5.18, wz + sz * 0.12, 6.80, 0.48, 0.36, colOrange, { groundY: 4.9 });
    }

    // Secondary -Z Mercado Libertad rear portal jambs (open X in [-3.25, +3.25], Y in [0.02, 4.82])
    for (const sx of [-1, 1]) {
      addSolidPrism(mbStn, sx < 0 ? -4.1 : 3.28, sx < 0 ? -3.28 : 4.1, 0.02, 1.35, -14.4, -13.6, colTerrazzoDark, { groundY: 0.0 });
      addSolidPrism(mbSt, sx < 0 ? -4.0 : 3.35, sx < 0 ? -3.35 : 4.0, 1.35, 5.05, -14.3, -13.7, colSteel, { groundY: 0.0 });
      mbOr.addBox(sx * 3.68, 3.2, -14.35, 0.40, 3.5, 0.08, colOrange, { groundY: 1.3 });
    }

    // East (+X = +17.4) & West (-X = -17.4) BRT Boarding Bay Walls
    // 4 automatic sliding-door bays per side at Z = -10.2, -3.4, +3.4, +10.2
    // Center 2 bays OPEN (3.2m wide x 2.9m tall unobstructed portal), outer bays partially open!
    const bayZs = [-10.2, -3.4, 3.4, 10.2];
    for (const sx of [-1, 1]) {
      const wx = sx * 17.4;
      // Piers between boarding bays
      for (const pz of [-13.8, -6.8, 0.0, 6.8, 13.8]) {
        const pw = Math.abs(pz) > 12 ? 0.8 : 2.8;
        addSolidPrism(mbStn, wx - 0.18, wx + 0.18, 0.02, 1.25, pz - pw * 0.5, pz + pw * 0.5, colTerrazzoDark, { groundY: 0.0 });
        addSolidPrism(mbGl, wx - 0.04, wx + 0.04, 1.25, 8.65, pz - pw * 0.5, pz + pw * 0.5, colAmber, { groundY: 1.2 });
        mbSt.addBox(wx, 4.45, pz, 0.28, 8.85, 0.18, colSteel, { groundY: 0.0 });
      }
      // Upper glazed clerestory band strictly above all boarding bay doors (Y = 3.25..8.85)
      addSolidPrism(mbGl, wx - 0.04, wx + 0.04, 3.25, 8.85, -13.6, 13.6, colAmber, { groundY: 3.2 });
      mbOr.addBox(wx + sx * 0.12, 3.16, 0, 0.28, 0.34, 27.6, colOrange, { groundY: 3.0 });
      mbSt.addBox(wx, 8.85, 0, 0.32, 0.24, 28.0, colSteelDark, { groundY: 8.7 });

      // Retracted sliding glass BRT platform doors framing open 3.2m x 2.9m apertures
      for (let bi = 0; bi < bayZs.length; bi++) {
        const bz = bayZs[bi];
        const openDoor = bi === 1 || bi === 2;
        for (const ds of [-1, 1]) {
          // Jamb posts at bz ± 1.85 (clear width = 3.4m)
          mbSt.addBox(wx, 1.56, bz + ds * 1.85, 0.24, 3.08, 0.20, colSteelDark, { groundY: 0.0 });
          const doorOffset = openDoor ? ds * 2.25 : ds * 0.92;
          mbGl.addBox(wx + sx * 0.14, 1.48, bz + doorOffset, 0.06, 2.86, 1.42, colAmber, { groundY: 0.05 });
          mbOr.addBox(wx + sx * 0.18, 1.15, bz + doorOffset, 0.04, 0.14, 1.38, colOrange, { groundY: 1.0 });
        }
        // Horizontal cantilever awning protecting BRT boarding curb outside X = ±17.4
        mbSt.addBox(wx + sx * 1.15, 3.65, bz, 2.30, 0.14, 4.40, colSteelDark, { groundY: 3.5 });
      }
      // Upper acoustic wood louvers along side exterior clerestory
      for (let ly = 5.6; ly <= 8.2; ly += 0.52) {
        mbWd.addBox(wx + sx * 0.32, ly, 0, 0.22, 0.08, 27.2, colParota, { groundY: ly });
      }
    }

    // 4 Off-Asphalt Corner Botanical Tree Pits on outer +Z and -Z 0.16m raised banquetas
    const mbTr = poolTrees.get(16000);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tx = sx * 14.5;
        const tz = sz * 16.5;
        mbStn.addRing(tx, 0.16, tz, 0.65, 0.98, 0.26, 16, colTerrazzoDark, { groundY: 0.16 });
        mbTr.addTreeCluster(
          tx,
          0.16,
          tz,
          1,
          0.0,
          6.8 + (sx > 0 ? 0.5 : 0),
          colParota,
          sz > 0 ? colFoliage : colJade,
          {
            seed: 580 + (sx > 0 ? 11 : 0) + (sz > 0 ? 29 : 0),
            trunkSegs: 8,
            canopyLatSegs: 7,
            canopyLonSegs: 10,
            groundY: 0.16,
          }
        );
      }
    }

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Structural_Columns_And_Arches
  //    Mega-frame paired tapered steel columns on beveled terrazzo plinths,
  //    sweeping parabolic steel portal arches & knee braces spanning the concourse
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const poolSteel = createPrimPool(grp, matSteel, "mimacro_mega_frames");
    const poolAlum = createPrimPool(grp, matAluminum, "mimacro_arch_collars");
    const poolStone = createPrimPool(grp, matTerrazzo, "mimacro_column_plinths");
    const poolOrange = createPrimPool(grp, matOrangeAccent, "mimacro_arch_ties");

    const mbSt = poolSteel.get(16000);
    const mbAl = poolAlum.get(6000);
    const mbPl = poolStone.get(4000);
    const mbOr = poolOrange.get(2000);

    // 5 Primary Structural Bays along Z: -13.2, -6.6, 0.0, +6.6, +13.2
    const bayZs = [-13.2, -6.6, 0.0, 6.6, 13.2];
    for (const bz of bayZs) {
      // Main aisle paired steel mega-columns at X = ±7.8 (15.6m clear central nave!)
      for (const sx of [-1, 1]) {
        const cx = sx * 7.8;
        mbPl.addCylinder(cx, 0.02, bz, 0.62, 0.54, 0.68, 16, colTerrazzoDark, { groundY: 0.0 });
        mbAl.addRing(cx, 0.70, bz, 0.44, 0.56, 0.16, 16, colBrushed, { groundY: 0.68 });
        mbSt.addCylinder(cx, 0.70, bz, 0.38, 0.30, 8.55, 18, colSteel, {
          flutes: 10,
          fluteDepth: 0.06,
          rings: 4,
          groundY: 0.7,
        });
        mbOr.addRing(cx, 4.45, bz, 0.31, 0.38, 0.18, 16, colOrange, { groundY: 4.4 });

        // Outer side aisle columns at X = ±16.6
        mbPl.addCylinder(sx * 16.6, 0.02, bz, 0.46, 0.42, 0.58, 14, colTerrazzoDark, { groundY: 0.0 });
        mbSt.addCylinder(sx * 16.6, 0.60, bz, 0.28, 0.24, 8.40, 14, colSteel, { rings: 3, groundY: 0.6 });

        // Diagonal branching tree-strut knee braces flaring outward & upward to roof deck
        mbSt.addTube([[cx, 5.8, bz], [sx * 11.8, 8.9, bz]], 0.14, 10, colSteelDark, { groundY: 5.8 });
        mbSt.addTube([[cx, 5.8, bz], [sx * 4.4, 9.6, bz]], 0.13, 10, colSteelDark, { groundY: 5.8 });
        mbSt.addTube([[sx * 16.6, 5.9, bz], [sx * 13.0, 8.9, bz]], 0.11, 8, colSteelDark, { groundY: 5.9 });
      }

      // Sweeping parabolic steel portal arch spanning across the central concourse (X: -7.8..+7.8, apex Y=11.9m)
      const archPts = [];
      for (let k = 0; k <= 20; k++) {
        const t = k / 20;
        const ax = -7.8 + t * 15.6;
        const ay = 9.05 + 2.85 * (1 - Math.pow((t - 0.5) * 2, 2));
        archPts.push([ax, ay, bz]);
      }
      mbSt.addTube(archPts, 0.18, 10, colSteel, { groundY: 8.8 });

      // Lower delicate tension tie rod with central turnbuckle ring
      mbAl.addTube([[-7.5, 9.10, bz], [7.5, 9.10, bz]], 0.036, 8, colBrushed, { groundY: 9.0 });
      mbOr.addCylinder(0, 9.02, bz, 0.12, 0.12, 0.16, 12, colOrange, { groundY: 9.0 });

      // Colonial San Juan de Dios nod: sculpted steel-clad side aisle arches spanning X=±7.8..±16.6
      for (const sx of [-1, 1]) {
        mbSt.addArch(sx * 12.2, 6.2, bz, 8.8, 2.75, 0.34, 0.32, 14, colSteel, {
          spandrel: false,
          groundY: 6.2,
        });
      }
    }

    // Longitudinal tie beams linking all 5 mega-frames along X = ±7.8 and ±16.6
    for (const lx of [-16.6, -7.8, 7.8, 16.6]) {
      mbSt.addBox(lx, 8.92, 0, 0.28, 0.36, 27.6, colSteelDark, { groundY: 8.8 });
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Mezzanine_And_Stair_Core
  //    Rear crossover mezzanine (Z: -13.4..-6.2, Y=4.65m, 4.45m headroom!),
  //    lateral viewing galleries, twin open staircases & glass accessible elevator
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const poolSlab = createPrimPool(grp, matTerrazzo, "mimacro_mezz_slabs");
    const poolSteel = createPrimPool(grp, matSteel, "mimacro_mezz_steel_stairs");
    const poolAlum = createPrimPool(grp, matAluminum, "mimacro_mezz_rails");
    const poolGlass = createPrimPool(grp, matWarmGlass, "mimacro_mezz_balustrades");
    const poolOrange = createPrimPool(grp, matOrangeAccent, "mimacro_mezz_trim");

    const mbSl = poolSlab.get(4000);
    const mbSt = poolSteel.get(10000);
    const mbAl = poolAlum.get(10000);
    const mbGl = poolGlass.get(3000);
    const mbOr = poolOrange.get(2000);

    const mezY = 4.65;
    // Rear elevated concourse crossover slab (Z in [-13.6, -6.4], full width X in [-16.8, +16.8])
    addSolidPrism(mbSl, -16.8, 16.8, mezY - 0.28, mezY, -13.6, -6.4, colTerrazzo, { groundY: mezY - 0.3 });
    mbOr.addBox(0, mezY - 0.14, -6.34, 33.4, 0.24, 0.08, colOrange, { groundY: mezY - 0.3 });

    // Flanking lateral observation galleries (X in [-16.8, -12.6] and [+12.6, +16.8], Z in [-6.4, +6.6])
    for (const sx of [-1, 1]) {
      const x0 = sx < 0 ? -16.8 : 12.6;
      const x1 = sx < 0 ? -12.6 : 16.8;
      addSolidPrism(mbSl, x0, x1, mezY - 0.28, mezY, -6.4, 6.6, colTerrazzo, { groundY: mezY - 0.3 });
      mbOr.addBox(sx * 12.56, mezY - 0.14, 0.1, 0.08, 0.24, 13.0, colOrange, { groundY: mezY - 0.3 });
      // Intermediate slim gallery support posts
      for (const pz of [-2.2, 2.2, 6.4]) {
        mbSt.addCylinder(sx * 12.9, 0.02, pz, 0.14, 0.12, mezY - 0.28, 12, colSteel, { groundY: 0.0 });
      }
      // Glass & aluminum mezzanine guardrails facing central nave
      mbGl.addBox(sx * 12.72, mezY + 0.56, 0.1, 0.05, 1.02, 12.8, colAmber, { groundY: mezY });
      mbAl.addTube([[sx * 12.72, mezY + 1.12, -6.4], [sx * 12.72, mezY + 1.12, 6.6]], 0.032, 8, colBrushed, { groundY: mezY + 1.0 });
      // End guardrail at Z = +6.55
      mbGl.addBox((x0 + x1) * 0.5, mezY + 0.56, 6.55, 4.1, 1.02, 0.05, colAmber, { groundY: mezY });
      mbAl.addTube([[x0, mezY + 1.12, 6.55], [x1, mezY + 1.12, 6.55]], 0.032, 8, colBrushed, { groundY: mezY + 1.0 });
      for (let rz = -6.0; rz <= 6.5; rz += 2.5) {
        mbAl.addCylinder(sx * 12.72, mezY, rz, 0.028, 0.028, 1.12, 8, colBrushed, { groundY: mezY });
      }
    }

    // Rear crossover central glass guardrail along Z = -6.45 (leaving stair openings at X in [-11.8,-9.2] & [9.2,11.8])
    for (const [xA, xB] of [[-9.0, 9.0]]) {
      mbGl.addBox((xA + xB) * 0.5, mezY + 0.56, -6.48, xB - xA, 1.02, 0.05, colAmber, { groundY: mezY });
      mbAl.addTube([[xA, mezY + 1.12, -6.48], [xB, mezY + 1.12, -6.48]], 0.032, 8, colBrushed, { groundY: mezY + 1.0 });
      for (let rx = xA; rx <= xB; rx += 2.25) {
        mbAl.addCylinder(rx, mezY, -6.48, 0.028, 0.028, 1.12, 8, colBrushed, { groundY: mezY });
      }
    }

    // Twin Open Sculptural Steel & Terrazzo Staircases (connecting Y=0.02 at Z=+1.8 up to Y=4.65 at Z=-6.4!)
    // Placed symmetrically at X = ±10.5 (completely clear of central X in [-7.5, +7.5] walkway!)
    for (const sx of [-1, 1]) {
      const scx = sx * 10.5;
      const nSteps = 22;
      const zStart = 1.8;
      const zEnd = -6.4;
      const yStart = 0.02;
      for (let s = 0; s < nSteps; s++) {
        const t = (s + 0.5) / nSteps;
        const sy = yStart + t * (mezY - yStart);
        const sz = zStart + t * (zEnd - zStart);
        mbSl.addBox(scx, sy - 0.05, sz, 2.25, 0.10, 0.42, s % 2 === 0 ? colCream : colTerrazzo, { groundY: 0.0 });
        mbOr.addBox(scx, sy + 0.005, sz + 0.18, 2.15, 0.015, 0.04, colOrange, { groundY: sy });
      }
      // Twin diagonal steel stringer beams & handrails
      for (const ox of [-1.18, 1.18]) {
        mbSt.addTube([[scx + ox, 0.14, zStart], [scx + ox, mezY - 0.08, zEnd]], 0.11, 8, colSteelDark, { groundY: 0.0 });
        mbAl.addTube([[scx + ox, 1.02, zStart], [scx + ox, mezY + 1.02, zEnd]], 0.030, 8, colBrushed, { groundY: 0.0 });
        for (let p = 0; p <= 6; p++) {
          const t = p / 6;
          mbAl.addCylinder(scx + ox, yStart + t * (mezY - yStart), zStart + t * (zEnd - zStart), 0.022, 0.022, 1.0, 6, colBrushed, { groundY: 0.0 });
        }
      }
    }

    // Accessible Glass-Shaft Elevator Core in Rear-West Mezzanine Bay (X = -14.8, Z = -10.8)
    const ex = -14.8;
    const ez = -10.8;
    for (const cx of [-1.25, 1.25]) {
      for (const cz of [-1.25, 1.25]) {
        mbSt.addBox(ex + cx, 4.10, ez + cz, 0.16, 8.15, 0.16, colSteelDark, { groundY: 0.0 });
      }
    }
    mbGl.addBox(ex, 4.10, ez + 1.25, 2.38, 8.0, 0.06, colAmber, { groundY: 0.05 });
    mbGl.addBox(ex + 1.25, 4.10, ez, 0.06, 8.0, 2.38, colAmber, { groundY: 0.05 });
    mbGl.addBox(ex, 4.10, ez - 1.25, 2.38, 8.0, 0.06, colAmber, { groundY: 0.05 });
    mbOr.addBox(ex, 8.12, ez, 2.75, 0.24, 2.75, colOrange, { groundY: 8.0 });
    // Elevator cab interior parked at Y = 0.05..2.65
    mbAl.addBox(ex, 1.32, ez, 2.1, 2.45, 2.0, colBrushed, { groundY: 0.05 });

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Skylight_Or_Ceiling_Ribs
  //    Sweeping aerodynamic barrel-vault roof inspired by Mi Macro Calzada,
  //    transverse steel ribs, longitudinal purlins, parota acoustic ceiling baffles
  //    & continuous central warm-amber skylight clerestory monitor (maxY <= 13.95m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const poolRoof = createPrimPool(grp, matAluminum, "mimacro_canopy_shell");
    const poolSteel = createPrimPool(grp, matSteel, "mimacro_ceiling_ribs");
    const poolWood = createPrimPool(grp, matWood, "mimacro_acoustic_baffles");
    const poolGlass = createPrimPool(grp, matWarmGlass, "mimacro_skylight_glass");
    const poolOrange = createPrimPool(grp, matOrangeAccent, "mimacro_roof_fascia");

    // Outer wing curved canopy shells (leaving central X in [-4.2, +4.2] open for skylit clerestory!)
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolRoof,
        24,
        40,
        (u, v) => {
          const x = sx * (4.1 + u * 16.4); // extends to ±20.5m eaves sheltering BRT lanes!
          const z = -17.2 + v * 34.4;
          const waveZ = 0.34 * Math.sin(v * Math.PI * 3.0);
          const archY = 12.15 - u * 3.35 + 0.55 * Math.sin(u * Math.PI);
          return [x, archY + waveZ, z];
        },
        (u, v) => ((Math.floor(u * 6) + Math.floor(v * 16)) % 2 === 0 ? colBrushed : colTerrazzo),
        { groundY: 8.6, uvScaleU: 8, uvScaleV: 17 }
      );
      // Warm-orange aerodynamic roof edge fascia trim
      addParametricPatch(
        poolOrange,
        2,
        36,
        (u, v) => {
          const x = sx * (20.5 + u * 0.14);
          const z = -17.2 + v * 34.4;
          const waveZ = 0.34 * Math.sin(v * Math.PI * 3.0);
          return [x, 8.70 + waveZ + u * 0.28, z];
        },
        colOrange,
        { groundY: 8.6, uvScaleU: 1, uvScaleV: 17 }
      );
    }

    // Central Continuous Longitudinal Barrel-Vault Skylight Monitor (X in [-4.5, +4.5], top Y = 13.92 m!)
    addParametricPatch(
      poolGlass,
      20,
      36,
      (u, v) => {
        const ang = u * Math.PI;
        const x = -Math.cos(ang) * 4.5;
        const z = -16.8 + v * 33.6;
        const waveZ = 0.18 * Math.sin(v * Math.PI * 3.0);
        const y = 12.25 + Math.sin(ang) * 1.50 + waveZ;
        return [x, y, z];
      },
      colAmber,
      { groundY: 12.0, uvScaleU: 5, uvScaleV: 16 }
    );

    // Deep transverse curved steel ceiling ribs every 3.4m
    const mbSt = poolSteel.get(16000);
    for (let rz = -15.3; rz <= 15.3; rz += 3.4) {
      const vNorm = (rz + 17.2) / 34.4;
      const waveZ = 0.34 * Math.sin(vNorm * Math.PI * 3.0);
      const pts = [];
      for (let k = 0; k <= 24; k++) {
        const t = k / 24;
        const x = -19.8 + t * 39.6;
        const ax = Math.abs(x);
        const y = ax <= 4.5
          ? 12.15 + Math.sin(Math.acos(clamp(-x / 4.5, -1, 1))) * 1.52 + waveZ * 0.5
          : 12.08 - ((ax - 4.1) / 16.4) * 3.35 + 0.55 * Math.sin(((ax - 4.1) / 16.4) * Math.PI) + waveZ;
        pts.push([x, y - 0.14, rz]);
      }
      mbSt.addTube(pts, 0.13, 8, colSteelDark, { groundY: 8.6 });
    }

    // Longitudinal purlins under skylight monitor & side bays
    for (const px of [-15.2, -10.8, -6.8, -4.3, 4.3, 6.8, 10.8, 15.2]) {
      mbSt.addBox(px, Math.abs(px) < 5 ? 12.22 : 10.65, 0, 0.14, 0.22, 33.8, colSteel, { groundY: 10.0 });
    }

    // Acoustic Suspended Parota Wood Ceiling Baffle Slats flanking skylight nave
    const mbWd = poolWood.get(10000);
    for (const sx of [-1, 1]) {
      for (let z = -12.6; z <= 12.6; z += 1.4) {
        mbWd.addBox(sx * 9.8, 10.32, z, 8.6, 0.26, 0.12, colParota, { groundY: 10.0 });
      }
    }

    // Twin subtle roof ventilation monitor caps at ends (maxY <= 13.98m)
    for (const sz of [-1, 1]) {
      mbSt.addBox(0, 13.55, sz * 16.8, 2.2, 0.36, 0.65, colSteelDark, { groundY: 13.2 });
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Interior_Displays_Benches_Fixtures
  //    Mi Macro Calzada fare-gate turnstile banks on flanks (central 6.4m clear!),
  //    ticket reload kiosks, parota transit benches, overhead line-map totems,
  //    recycling bins & interior green planter troughs (#2D6A4F)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const poolSteel = createPrimPool(grp, matSteel, "mimacro_fixture_steel");
    const poolAlum = createPrimPool(grp, matAluminum, "mimacro_turnstiles_kiosks");
    const poolWood = createPrimPool(grp, matWood, "mimacro_benches_wood");
    const poolOrange = createPrimPool(grp, matOrangeAccent, "mimacro_wayfinding_orange");
    const poolPlant = createPrimPool(grp, matBotanical, "mimacro_indoor_planters");
    const poolGlow = createPrimPool(grp, matWarmOled, "mimacro_display_screens");

    const mbSt = poolSteel.get(10000);
    const mbAl = poolAlum.get(10000);
    const mbWd = poolWood.get(5000);
    const mbOr = poolOrange.get(4000);
    const mbPl = poolPlant.get(6000);
    const mbOl = poolGlow.get(4000);

    // Sculpted Mi Macro Turnstile Fare-Gate Banks placed symmetrically flanking X = ±4.6..±11.4 at Z = +9.4
    // Central spine X in [-3.8, +3.8] stays 100% OPEN & UNOBSTRUCTED for 3rd-person traversal!
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const tx = sx * (4.4 + i * 1.15);
        mbAl.addBox(tx, 0.52, 9.4, 0.24, 1.00, 1.38, colBrushed, { groundY: 0.02 });
        mbSt.addBox(tx, 0.14, 9.4, 0.28, 0.24, 1.44, colSteelDark, { groundY: 0.02 });
        mbOl.addBox(tx, 1.03, 9.95, 0.18, 0.03, 0.22, colOrange, { groundY: 0.9, aoStrength: 0.02 });
      }
      // Curved ticket booth / Mi Movilidad vending kiosks against +Z inner bays (X = ±12.8, Z = 12.6)
      for (let k = 0; k < 2; k++) {
        const kx = sx * (11.2 + k * 2.1);
        mbSt.addBox(kx, 1.08, 12.85, 0.92, 2.12, 0.68, colSteelDark, { groundY: 0.02 });
        mbOr.addBox(kx, 1.98, 12.50, 0.96, 0.34, 0.10, colOrange, { groundY: 1.8 });
        mbOl.addBox(kx, 1.34, 12.49, 0.62, 0.48, 0.04, colAmber, { groundY: 1.2, aoStrength: 0.02 });
      }
    }

    // Sculpted Parota-Wood & Steel Transit Benches flanking BRT boarding aisles (X = ±13.6)
    for (const sx of [-1, 1]) {
      for (const bz of [-8.8, -1.6, 5.2, 11.4]) {
        const bx = sx * 13.8;
        if (Math.abs(bz + 8.8) < 1 && sx < 0) continue; // Keep elevator lobby clear!
        mbWd.addBox(bx, 0.46, bz, 0.64, 0.08, 2.85, colParota, { groundY: 0.02 });
        mbWd.addBox(bx + sx * 0.24, 0.72, bz, 0.08, 0.42, 2.85, colParota, { groundY: 0.4 });
        for (const dz of [-1.2, 0, 1.2]) {
          mbSt.addBox(bx, 0.24, bz + dz, 0.56, 0.44, 0.09, colSteelDark, { groundY: 0.02 });
          mbAl.addBox(bx, 0.60, bz + dz, 0.62, 0.04, 0.05, colBrushed, { groundY: 0.5 });
        }
      }
      // Cylindrical stainless waste/recycling station pairs
      for (const rz of [-4.8, 3.6]) {
        mbAl.addCylinder(sx * 14.8, 0.02, rz, 0.26, 0.26, 0.88, 14, colBrushed, { groundY: 0.02 });
        mbOr.addRing(sx * 14.8, 0.82, rz, 0.16, 0.27, 0.09, 14, colOrange, { groundY: 0.8 });
      }
    }

    // Suspended Overhead Mi Macro Line-Map Signage Totems & Arrival Displays (Y = 6.2..7.0 m!)
    for (const sz of [6.6, 0.0, -3.4]) {
      for (const sx of [-1, 1]) {
        mbAl.addCylinder(sx * 1.9, 6.95, sz, 0.032, 0.032, 2.15, 8, colBrushed, { groundY: 6.8 });
      }
      mbSt.addBox(0, 6.62, sz, 5.2, 0.72, 0.26, colSteelDark, { groundY: 6.2 });
      mbOr.addBox(0, 6.88, sz + 0.14, 5.1, 0.16, 0.04, colOrange, { groundY: 6.7 });
      mbOr.addBox(0, 6.88, sz - 0.14, 5.1, 0.16, 0.04, colOrange, { groundY: 6.7 });
      mbOl.addBox(0, 6.50, sz + 0.14, 4.6, 0.36, 0.04, colAmber, { groundY: 6.3, aoStrength: 0.02 });
      mbOl.addBox(0, 6.50, sz - 0.14, 4.6, 0.36, 0.04, colAmber, { groundY: 6.3, aoStrength: 0.02 });
    }

    // Standing Wayfinding Pylons near +Z entry flanks & Mezzanine Plaza Map Display
    for (const sx of [-1, 1]) {
      mbSt.addBox(sx * 5.2, 1.35, 11.8, 0.86, 2.65, 0.24, colSteelDark, { groundY: 0.02 });
      mbOr.addBox(sx * 5.2, 2.45, 11.67, 0.84, 0.32, 0.05, colOrange, { groundY: 2.3 });
      mbOl.addBox(sx * 5.2, 1.48, 11.67, 0.68, 1.25, 0.04, colAmber, { groundY: 1.0, aoStrength: 0.02 });
    }

    // Indoor Mezzanine & Lobby Architectural Green Planter Troughs (#2D6A4F)
    const planters = [
      [-14.6, 0.02, 11.0], [14.6, 0.02, 11.0],
      [-14.6, 4.65, 4.2], [14.6, 4.65, 4.2],
      [-6.2, 4.65, -7.8], [6.2, 4.65, -7.8],
    ];
    for (const [px, py, pz] of planters) {
      mbSt.addBox(px, py + 0.28, pz, 1.85, 0.56, 0.90, colSteelDark, { groundY: py });
      mbPl.addBox(px, py + 0.50, pz, 1.68, 0.16, 0.74, colJade, { groundY: py + 0.4 });
      for (const ox of [-0.52, 0.0, 0.52]) {
        mbPl.addSphere(px + ox, py + 0.84, pz, 0.34, 0.38, 0.32, 7, 10, ox === 0 ? colFoliage : colJade, {
          groundY: py + 0.5,
        });
      }
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Warm_Amber_Lighting_Coves
  //    Continuous sweeping warm-amber indirect OLED ceiling coves, skylight ribs,
  //    mezzanine soffit glow bands & suspended linear luminaires (ZERO blue!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const poolGlow = createPrimPool(grp, matWarmOled, "mimacro_amber_coves");
    const poolBronze = createPrimPool(grp, matAluminum, "mimacro_light_housings");

    const mbOl = poolGlow.get(10000);
    const mbAl = poolBronze.get(5000);

    // Longitudinal Skylight Clerestory Indirect Warm-Amber Cove Strips (X = ±4.55)
    for (const sx of [-1, 1]) {
      const pts = [];
      for (let k = 0; k <= 24; k++) {
        const v = k / 24;
        const z = -15.8 + v * 31.6;
        const waveZ = 0.18 * Math.sin(v * Math.PI * 3.0);
        pts.push([sx * 4.55, 12.06 + waveZ, z]);
      }
      mbOl.addTube(pts, 0.085, 8, colAmber, { groundY: 11.8, aoStrength: 0.02 });
      mbAl.addBox(sx * 4.65, 12.14, 0, 0.16, 0.08, 32.0, colBrushed, { groundY: 12.0 });
    }

    // Sweeping Transverse Amber Cove Strips nestled beside every roof rib
    for (let rz = -13.6; rz <= 13.6; rz += 6.8) {
      for (const sx of [-1, 1]) {
        const pts = [];
        for (let k = 0; k <= 12; k++) {
          const u = k / 12;
          const x = sx * (4.9 + u * 12.0);
          const y = 11.82 - u * 2.55 + 0.44 * Math.sin(u * Math.PI);
          pts.push([x, y, rz + 0.24]);
        }
        mbOl.addTube(pts, 0.065, 8, colOrange, { groundY: 9.0, aoStrength: 0.02 });
      }
    }

    // Mezzanine underside linear warm wash strips
    mbOl.addBox(0, 4.35, -6.58, 32.6, 0.06, 0.12, colAmber, { groundY: 4.3, aoStrength: 0.02 });
    for (const sx of [-1, 1]) {
      mbOl.addBox(sx * 12.82, 4.35, 0.1, 0.12, 0.06, 12.6, colAmber, { groundY: 4.3, aoStrength: 0.02 });
    }

    // Sculptural Suspended Warm OLED Halo Rings along Central Vaulted Nave (Y = 7.95 m!)
    for (const cz of [10.0, 3.3, -3.3]) {
      mbAl.addCylinder(0, 8.10, cz, 0.030, 0.030, 4.05, 8, colBrushed, { groundY: 8.0 });
      mbOl.addRing(0, 7.98, cz, 1.48, 1.62, 0.08, 28, colAmber, { groundY: 7.8, aoStrength: 0.02 });
      mbOl.addRing(0, 7.72, cz, 0.80, 0.90, 0.06, 22, colOrange, { groundY: 7.6, aoStrength: 0.02 });
    }

    // Warm wall-washer uplight sconces along main structural columns
    for (const bz of [-13.2, -6.6, 0.0, 6.6, 13.2]) {
      for (const sx of [-1, 1]) {
        mbOl.addRing(sx * 7.8, 3.35, bz, 0.32, 0.42, 0.10, 16, colAmber, { groundY: 3.3, aoStrength: 0.02 });
        mbOl.addRing(sx * 16.6, 2.95, bz, 0.25, 0.34, 0.09, 14, colOrange, { groundY: 2.9, aoStrength: 0.02 });
      }
    }

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  // Assemble hierarchical glTF scene with exact requiredParts + entrance_main
  const nonRootParts = entry.requiredParts.filter((p) => p !== `${entry.id}_Root`);
  const orderedPartNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

  const orderedChildren = orderedPartNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...orderedPartNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 14.0,
        widthM: 6.4,
        heightM: 4.8,
        hollowDepthM: 12.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildI58();
