#!/usr/bin/env node
/**
 * Wave-3 Corridor Shard Builder: C20 — Tonala Paseo Artesanal y Corredor de Ceramica
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Contributor: agyr
 *
 * Architectural scope (32 x 14 x 170 m, centered at XZ = 0,0, grounded at Y = 0.000 m):
 *   - Cobble_Artisan_Avenue: 32 x 170 m grounded Av. Tonaltecas base, sculpted river-cobble
 *     central market avenue with 3 inlaid ceramic sun medallions, wide clay-tile artisan
 *     sidewalks, curbs, and pottery-crowned street bollards.
 *   - West_Pottery_Workshop_Row: 10 traditional barro brunido & barro canelo workshops with
 *     arched courtyard doorways, upper wrought-iron balconies, and brick pottery kiln chimneys
 *     rising to Y = 13.72 m.
 *   - East_Ceramics_Gallery_Row: Vaulted ceramic & blown-glass showroom galleries with double-
 *     height stone arches, warm ceramic tile friezes, backlit showrooms, and roof cupolas.
 *   - Tianguis_Sun_Tarp_Canopies: 16 Thursday-and-Sunday curbside tianguis stalls with tubular
 *     steel frames and vertex-shared billowing ochre, terracotta, jade, and manta canvas tarps.
 *   - Oversized_Ceramic_Vase_Displays: Over 76 lathed Tonala monumental tibor urns (1.3-2.1 m),
 *     barro brunido cantaros, and ceramic sun medallions on tiered sidewalk display shelves.
 *   - Terracotta_Parapet_Eaves: Pitched barrel-tile eaves on timber rafters plus traditional
 *     brick parapets crowned with ceramic roof-jar finials.
 *   - Festive_Overhead_Banners: Catenary overhead cables strung across the avenue with warm
 *     festive papel-picado artisan banners.
 *   - Street_Lantern_Posts: 16 wrought-iron Tonala street lampposts + 14 wall-bracket faroles.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueRaw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueRaw.shards || []).find((s) => s.id === "C20");
if (!entry) {
  throw new Error("Shard C20 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Vertex-shared indexed 3D relief grid (~0.52 vertices/tri).
 */
function addReliefGrid(mb, x0, x1, z0, z1, nx, nz, evalFn) {
  const start = mb.vertexCount;
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const heights = new Float32Array((nx + 1) * (nz + 1));
  const colors = new Array((nx + 1) * (nz + 1));

  for (let iz = 0; iz <= nz; iz++) {
    const z = z0 + iz * dz;
    for (let ix = 0; ix <= nx; ix++) {
      const x = x0 + ix * dx;
      const sample = evalFn(x, z, ix, iz);
      const idx = iz * (nx + 1) + ix;
      heights[idx] = sample.y;
      colors[idx] = sample.rgba;
    }
  }

  for (let iz = 0; iz <= nz; iz++) {
    const z = z0 + iz * dz;
    for (let ix = 0; ix <= nx; ix++) {
      const x = x0 + ix * dx;
      const idx = iz * (nx + 1) + ix;
      const y = heights[idx];
      const hL = heights[iz * (nx + 1) + Math.max(0, ix - 1)];
      const hR = heights[iz * (nx + 1) + Math.min(nx, ix + 1)];
      const hD = heights[Math.max(0, iz - 1) * (nx + 1) + ix];
      const hU = heights[Math.min(nz, iz + 1) * (nx + 1) + ix];
      const spanX = (Math.min(nx, ix + 1) - Math.max(0, ix - 1)) * dx || 1;
      const spanZ = (Math.min(nz, iz + 1) - Math.max(0, iz - 1)) * dz || 1;
      const nrmX = -(hR - hL) / spanX;
      const nrmZ = -(hU - hD) / spanZ;
      mb.addVertex(x, y, z, nrmX, 1.0, nrmZ, x * 0.38, z * 0.38, colors[idx]);
    }
  }

  const stride = nx + 1;
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = start + iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      mb.addQuad(a, c, d, b);
    }
  }
}

/**
 * Vertex-shared draped curbside tianguis sun-tarp pitched along X toward the central cobble street.
 */
function addCurbsideTarp(mb, cx, cz, spanX, spanZ, yHigh, yLow, dirX, colA, colB) {
  const segX = 10;
  const segZ = 14;
  const start = mb.vertexCount;
  for (let iz = 0; iz <= segZ; iz++) {
    const vz = iz / segZ;
    const z = cz - spanZ * 0.5 + spanZ * vz;
    const stripe = Math.floor(vz * 6) % 2 === 0 ? colA : colB;
    for (let ix = 0; ix <= segX; ix++) {
      const vx = ix / segX;
      const isDrop = ix === segX;
      const t = isDrop ? 1.0 : ix / (segX - 1);
      const x = cx - dirX * spanX * 0.5 + dirX * spanX * t;
      const sag = isDrop
        ? -0.22 + 0.04 * Math.abs(Math.sin(vz * Math.PI * 6))
        : -0.05 * Math.sin(Math.PI * t) * (0.5 + 0.5 * Math.sin(vz * Math.PI));
      const y = yHigh + (yLow - yHigh) * t + sag;
      mb.addVertex(x, y, z, isDrop ? dirX : 0, isDrop ? 0.2 : 1.0, 0, vx * 1.5, vz * 2.5, shadeColor(stripe, 0.92 + 0.10 * (1 - t)));
    }
  }
  const stride = segX + 1;
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = start + iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (dirX > 0) {
        mb.addQuad(a, c, d, b);
      } else {
        mb.addQuad(a, b, d, c);
      }
    }
  }
}

function buildC20() {
  const scene = new GltfSceneBuilder("C20_Tonala_Paseo_Artesanal_Corridor");

  // Warm Zero-Blue Tonala Ceramic Heritage PBR Materials
  const matCobbleStone = scene.addMaterial("Empedrado_Y_Cantera_Tonala", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matAdobeFacade = scene.addMaterial("Mamposteria_Talleres_Y_Galerias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matGlazedCeramic = scene.addMaterial("Barro_Brunido_Ceramica_Tonala", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.34,
  });
  const matCanvasDouble = scene.addMaterial("Lona_Tianguis_Y_Banderines", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matIronWood = scene.addMaterial("Herreria_Y_Madera_Artesanal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.55,
    roughnessFactor: 0.48,
  });
  const matWarmGlow = scene.addMaterial("Faroles_Y_Vitrinas_Tonala", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.95, 0.58, 0.16],
  });

  // Palette from WORK_QUEUE.json: ["#C85A32", "#B5784A", "#E6B44C", "#5A4638", "#2D6A4F", "#F2E6D4"]
  const colTerracotta = hexToLinear("#C85A32");
  const colTerracottaDeep = hexToLinear("#A34320");
  const colBarroCanelo = hexToLinear("#B5784A");
  const colOchre = hexToLinear("#E6B44C");
  const colTimberBrown = hexToLinear("#5A4638");
  const colIron = hexToLinear("#2F2B28");
  const colJade = hexToLinear("#2D6A4F");
  const colMantaCream = hexToLinear("#F2E6D4");
  const colCantera = hexToLinear("#DEC6A4");
  const colCobble = hexToLinear("#685B4F");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  const eaveList = [];

  // =========================================================================
  // 1. Cobble_Artisan_Avenue (32 x 170 m grounded base + river-cobble avenue & clay sidewalks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cobble_Artisan_Avenue");
    const mb = grp.addPrimitive(matCobbleStone, "tonala_cobble_roadway_and_sidewalks");
    const mbPotCap = grp.addPrimitive(matGlazedCeramic, "bollard_ceramic_finials");

    // Full 32.0 x 170.0 m structural base slab strictly seated at Y = 0.000 m (X in [-16,+16], Z in [-85,+85])
    mb.addBox(0, 0.03, 0, 32.0, 0.06, 170.0, shadeColor(colCobble, 0.78), { groundY: 0.0, aoStrength: 0.18 });

    // Central Tonalteca river-cobble pedestrianized artisan avenue (X in [-5.4, +5.4], Z in [-84.8, +84.8])
    addReliefGrid(mb, -5.4, 5.4, -84.8, 84.8, 20, 148, (x, z, ix, iz) => {
      const crown = 0.048 * (1.0 - Math.pow(x / 5.4, 2));
      const cobble = 0.009 * Math.sin(ix * 2.1) * Math.cos(iz * 2.4);
      const r0 = Math.hypot(x, z);
      const rN = Math.hypot(x, z - 56.0);
      const rS = Math.hypot(x, z + 56.0);
      const inMedallion = r0 < 3.6 || rN < 3.2 || rS < 3.2;
      const inRing = Math.abs(r0 - 2.4) < 0.45 || Math.abs(rN - 2.1) < 0.40 || Math.abs(rS - 2.1) < 0.40;
      let base = Math.abs(x) < 0.32 ? colBarroCanelo : colCobble;
      if (inRing) base = colTerracotta;
      else if (inMedallion) base = colOchre;
      return {
        y: 0.062 + crown + cobble + (inMedallion ? 0.025 : 0.0),
        rgba: shadeColor(base, 0.94 + 0.10 * ((ix + iz) % 2)),
      };
    });

    // Wide West & East clay-tile (piso de barro) artisan display sidewalks (X in [-16,-5.4] & [+5.4,+16], Y = 0.22 m)
    for (const side of [-1, 1]) {
      mb.addBox(side * 10.7, 0.11, 0, 10.6, 0.22, 169.9, colBarroCanelo, { groundY: 0.0, skipBottom: true });
      const sx0 = side < 0 ? -15.95 : 5.45;
      const sx1 = side < 0 ? -5.45 : 15.95;
      addReliefGrid(mb, sx0, sx1, -84.7, 84.7, 10, 108, (x, z, ix, iz) => {
        const joint = ((ix % 2 === 0) || (iz % 2 === 0)) ? -0.004 : 0.004;
        const c = ((ix + iz) % 4 === 0) ? colBarroCanelo : colCantera;
        return { y: 0.222 + joint, rgba: shadeColor(c, 0.95 + 0.07 * ((ix + iz) % 2)) };
      });
      // Beveled cantera curbstones & glazed-sphere ceramic bollards
      for (let k = 0; k < 40; k++) {
        const zc = -82.8 + k * 4.24;
        mb.addBox(side * 5.38, 0.14, zc, 0.24, 0.24, 4.14, k % 2 === 0 ? colCantera : colBarroCanelo, { groundY: 0.0 });
      }
      for (const bz of [-78, -59, -53, -4, 4, 53, 59, 78]) {
        mb.addCylinder(side * 5.68, 0.22, bz, 0.16, 0.13, 0.62, 8, colCantera, { groundY: 0.22 });
        mbPotCap.addSphere(side * 5.68, 0.94, bz, 0.15, 0.15, 0.15, 6, 8, bz % 2 === 0 ? colTerracotta : colJade, {
          groundY: 0.8,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Cobble_Artisan_Avenue", mesh: grp.index }));
  }

  // =========================================================================
  // 2. West_Pottery_Workshop_Row (10 barro brunido workshops + brick pottery kiln chimneys)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("West_Pottery_Workshop_Row");
    const mbWall = grp.addPrimitive(matAdobeFacade, "west_pottery_workshop_facades_and_kilns");
    const mbIron = grp.addPrimitive(matIronWood, "west_workshop_doors_shutters_and_balconies");
    const mbGlow = grp.addPrimitive(matWarmGlow, "west_workshop_kiln_and_interior_glow");

    const westPlots = [
      { z0: -83.5, z1: -67.5, h: 8.6, col: colTerracotta, kiln: true },
      { z0: -67.5, z1: -51.5, h: 6.2, col: colMantaCream, kiln: false },
      { z0: -51.5, z1: -34.5, h: 9.2, col: colOchre, kiln: true },
      { z0: -34.5, z1: -18.0, h: 6.4, col: colBarroCanelo, kiln: false },
      { z0: -18.0, z1: -1.5, h: 9.8, col: colMantaCream, kiln: true },
      { z0: 1.5, z1: 18.0, h: 8.8, col: colTerracotta, kiln: false },
      { z0: 18.0, z1: 34.5, h: 6.5, col: colOchre, kiln: true },
      { z0: 34.5, z1: 51.5, h: 9.4, col: colMantaCream, kiln: false },
      { z0: 51.5, z1: 67.5, h: 8.5, col: colBarroCanelo, kiln: true },
      { z0: 67.5, z1: 83.5, h: 9.6, col: colTerracotta, kiln: false },
    ];

    for (const wp of westPlots) {
      const zMid = (wp.z0 + wp.z1) * 0.5;
      const zSpan = wp.z1 - wp.z0 - 0.14;
      const frontX = -9.90;

      // Workshop building mass (X in [-15.85, -9.90])
      mbWall.addBox(-12.88, 0.22 + wp.h * 0.5, zMid, 5.95, wp.h, zSpan, wp.col, {
        groundY: 0.22,
        aoStrength: 0.36,
      });
      mbWall.addBox(frontX + 0.08, 0.22 + 0.45, zMid, 0.18, 0.90, zSpan, colBarroCanelo, { groundY: 0.22 });

      // 3 Arched open pottery workshop doorways per plot
      const nBays = 3;
      const step = zSpan / nBays;
      for (let b = 0; b < nBays; b++) {
        const bz = wp.z0 + 0.07 + (b + 0.5) * step;
        mbWall.addArch(frontX + 0.12, 0.22, bz, 2.85, 3.65, 0.36, 0.38, 9, colCantera, {
          yaw: Math.PI * 0.5,
          keystone: true,
          groundY: 0.22,
        });
        mbGlow.addBox(frontX - 0.06, 1.95, bz, 0.08, 2.75, 1.95, shadeColor(colAmber, 0.72), {
          groundY: 0.22,
          aoStrength: 0.08,
        });
        mbIron.addBox(frontX + 0.06, 1.85, bz - 1.05, 0.08, 2.80, 0.45, colTimberBrown, { groundY: 0.22 });
        mbIron.addBox(frontX + 0.06, 1.85, bz + 1.05, 0.08, 2.80, 0.45, colTimberBrown, { groundY: 0.22 });

        // Upper artisan windows & wrought-iron balconies on 2-story workshops
        if (wp.h > 7.5) {
          mbIron.addBox(frontX + 0.06, 6.25, bz, 0.14, 2.20, 1.38, colTimberBrown, { groundY: 4.5 });
          mbWall.addBox(frontX + 0.38, 5.10, bz, 0.76, 0.14, 1.96, colCantera, { groundY: 4.5 });
          mbIron.addTube(
            [[frontX, 6.02, bz - 0.92], [frontX + 0.72, 6.02, bz - 0.92], [frontX + 0.72, 6.02, bz + 0.92], [frontX, 6.02, bz + 0.92]],
            0.024,
            5,
            colIron,
            { groundY: 5.0 }
          );
          for (let p = -2; p <= 2; p++) {
            mbIron.addCylinder(frontX + 0.72, 5.16, bz + p * 0.38, 0.015, 0.015, 0.86, 4, colIron, {
              capTop: false,
              capBottom: false,
              groundY: 5.0,
            });
          }
        }
      }

      // Traditional Tonala Domed Brick Pottery Kiln & Chimney Stack rising up to Y = 13.72 m behind workshop!
      if (wp.kiln) {
        const ky = 0.22 + wp.h;
        mbWall.addLathe(
          -13.8, ky, zMid,
          [
            [1.65, 0.00],
            [1.58, 1.15],
            [1.10, 2.05],
            [0.52, 2.55],
            [0.44, 3.85],
            [0.54, 3.96],
            [0.36, 3.96],
          ],
          12,
          colTerracottaDeep,
          { groundY: ky }
        );
      }

      eaveList.push({ frontX, dirX: 1, yEave: 0.22 + wp.h, zMid, zSpan });
    }

    childNodes.push(scene.addNode({ name: "West_Pottery_Workshop_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 3. East_Ceramics_Gallery_Row (Vaulted ceramic showrooms, tile friezes & gallery cupolas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("East_Ceramics_Gallery_Row");
    const mbGal = grp.addPrimitive(matAdobeFacade, "east_ceramics_gallery_facades");
    const mbTile = grp.addPrimitive(matGlazedCeramic, "glazed_talavera_friezes_and_cupolas");
    const mbGlow = grp.addPrimitive(matWarmGlow, "east_gallery_showroom_windows");

    const eastGalleries = [
      { z0: -83.5, z1: -63.0, h: 9.4, col: colMantaCream, dome: false },
      { z0: -63.0, z1: -42.5, h: 7.2, col: colOchre, dome: true },
      { z0: -42.5, z1: -21.5, h: 9.8, col: colTerracotta, dome: false },
      { z0: -21.5, z1: -1.5, h: 10.4, col: colMantaCream, dome: true },
      { z0: 1.5, z1: 22.0, h: 9.2, col: colBarroCanelo, dome: false },
      { z0: 22.0, z1: 42.5, h: 7.4, col: colMantaCream, dome: true },
      { z0: 42.5, z1: 63.0, h: 9.6, col: colOchre, dome: false },
      { z0: 63.0, z1: 83.5, h: 10.2, col: colTerracotta, dome: true },
    ];

    for (const eg of eastGalleries) {
      const zMid = (eg.z0 + eg.z1) * 0.5;
      const zSpan = eg.z1 - eg.z0 - 0.14;
      const frontX = 9.90;

      mbGal.addBox(12.88, 0.22 + eg.h * 0.5, zMid, 5.95, eg.h, zSpan, eg.col, {
        groundY: 0.22,
        aoStrength: 0.36,
      });

      // Glazed Jade-and-Ochre Ceramic Frieze Belt across gallery facade
      mbTile.addBox(frontX - 0.10, 4.55, zMid, 0.22, 0.42, zSpan, colJade, { groundY: 4.0 });
      mbTile.addBox(frontX - 0.12, 4.55, zMid, 0.24, 0.16, zSpan, colOchre, { groundY: 4.0 });

      // Vaulted Double-Width Showroom Arches
      const nBays = 4;
      const step = zSpan / nBays;
      for (let b = 0; b < nBays; b++) {
        const bz = eg.z0 + 0.07 + (b + 0.5) * step;
        mbGal.addArch(frontX - 0.12, 0.22, bz, 3.40, 3.95, 0.38, 0.42, 9, colCantera, {
          yaw: Math.PI * 0.5,
          keystone: true,
          groundY: 0.22,
        });
        mbGlow.addBox(frontX + 0.06, 2.05, bz, 0.08, 3.00, 2.35, shadeColor(colAmber, 0.78), {
          groundY: 0.22,
          aoStrength: 0.08,
        });
        if (eg.h > 8.2) {
          mbGal.addArch(frontX - 0.10, 5.20, bz, 2.15, 2.95, 0.28, 0.28, 8, colCantera, {
            yaw: Math.PI * 0.5,
            keystone: true,
            groundY: 5.0,
          });
        }
      }

      // Glazed ceramic showroom daylight cupola dome rising cleanly to Y <= 13.6 m
      if (eg.dome) {
        const dy = 0.22 + eg.h;
        mbTile.addLathe(
          12.8, dy, zMid,
          [
            [2.15, 0.00],
            [2.10, 0.65],
            [1.82, 1.35],
            [1.10, 1.95],
            [0.35, 2.25],
            [0.18, 2.55],
            [0.00, 2.75],
          ],
          14,
          colTerracotta,
          { groundY: dy }
        );
      }

      eaveList.push({ frontX, dirX: -1, yEave: 0.22 + eg.h, zMid, zSpan });
    }

    childNodes.push(scene.addNode({ name: "East_Ceramics_Gallery_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Tianguis_Sun_Tarp_Canopies (16 curbside artisan stalls with draped sun-tarps)
  // =========================================================================
  const stallCenters = [];
  {
    const grp = scene.createMeshGroup("Tianguis_Sun_Tarp_Canopies");
    const mbTarp = grp.addPrimitive(matCanvasDouble, "curbside_tianguis_sun_tarps");
    const mbFrame = grp.addPrimitive(matIronWood, "tianguis_tubular_stall_frames");

    const tarpColors = [
      [colOchre, colMantaCream],
      [colTerracotta, colOchre],
      [colJade, colMantaCream],
      [colMantaCream, colTerracotta],
    ];

    for (let i = 0; i < 8; i++) {
      const sz = -72.0 + i * 20.5;
      if (Math.abs(sz) < 4.5) continue;
      for (const side of [-1, 1]) {
        const cx = side * 7.15;
        const [cA, cB] = tarpColors[(i + (side > 0 ? 1 : 0)) % tarpColors.length];
        stallCenters.push({ cx, cz: sz, side });

        addCurbsideTarp(mbTarp, cx, sz, 2.65, 6.20, 2.95, 2.35, -side, cA, cB);

        // 4 Tubular steel stall corner poles + crossbars
        for (const dx of [-1.20, 1.20]) {
          for (const dz of [-2.95, 2.95]) {
            const topY = (dx * (-side) > 0) ? 2.32 : 2.92;
            mbFrame.addCylinder(cx + dx, 0.22, sz + dz, 0.024, 0.024, topY - 0.22, 5, colIron, {
              capTop: false,
              capBottom: false,
              groundY: 0.22,
            });
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Tianguis_Sun_Tarp_Canopies", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Oversized_Ceramic_Vase_Displays (76+ monumental Tonala tibores, cantaros & sun plaques)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Oversized_Ceramic_Vase_Displays");
    const mbCer = grp.addPrimitive(matGlazedCeramic, "oversized_tonala_tibores_and_pottery_jars");
    const mbShelf = grp.addPrimitive(matIronWood, "tiered_brick_and_timber_pottery_shelves");

    const vaseCols = [colTerracotta, colBarroCanelo, colOchre, colJade, colMantaCream, colTerracottaDeep];

    // Helper for a sculpted lathed monumental Tonala Tibor urn or wide-bellied Barro Brunido Cantaro
    const addTonalaVase = (vx, vy, vz, scale, styleIdx, col) => {
      const s = scale;
      const prof = styleIdx % 2 === 0
        ? [
            // Monumental classical Tonala Tibor with flared neck & domed lid finial
            [0.18 * s, 0.00],
            [0.15 * s, 0.12 * s],
            [0.34 * s, 0.42 * s],
            [0.42 * s, 0.78 * s],
            [0.35 * s, 1.04 * s],
            [0.18 * s, 1.20 * s],
            [0.24 * s, 1.34 * s],
            [0.14 * s, 1.46 * s],
            [0.05 * s, 1.58 * s],
            [0.00, 1.64 * s],
          ]
        : [
            // Wide-bellied Barro Brunido Jarron / Cantaro with rolled lip
            [0.20 * s, 0.00],
            [0.38 * s, 0.28 * s],
            [0.44 * s, 0.58 * s],
            [0.28 * s, 0.88 * s],
            [0.17 * s, 1.02 * s],
            [0.25 * s, 1.14 * s],
            [0.00, 1.10 * s],
          ];
      mbCer.addLathe(vx, vy, vz, prof, 12, col, { groundY: vy, aoStrength: 0.24 });
    };

    // Tiered pottery display tables & pairs of human-sized monumental Tibores under every curbside stall!
    let vCount = 0;
    for (const st of stallCenters) {
      // 2-tier display table under the sun-tarp
      mbShelf.addBox(st.cx, 0.22 + 0.34, st.cz, 1.15, 0.68, 4.40, colTimberBrown, { groundY: 0.22, aoStrength: 0.34 });
      mbShelf.addBox(st.cx + st.side * 0.25, 0.22 + 0.78, st.cz, 0.58, 0.22, 4.20, colBarroCanelo, { groundY: 0.8 });

      // 4 Medium pottery jars on display shelf + 2 Hero Oversized Floor Tibores (1.55 - 1.95 m tall!) flanking stall!
      for (let m = 0; m < 4; m++) {
        const mz = st.cz - 1.55 + m * 1.03;
        const py = m % 2 === 0 ? 0.90 : 1.12;
        const px = m % 2 === 0 ? st.cx - st.side * 0.20 : st.cx + st.side * 0.25;
        addTonalaVase(px, py, mz, 0.62, vCount, vaseCols[vCount % vaseCols.length]);
        vCount++;
      }
      for (const endSign of [-1, 1]) {
        addTonalaVase(
          st.cx - st.side * 0.75,
          0.22,
          st.cz + endSign * 2.55,
          1.12 + (vCount % 2) * 0.14,
          vCount,
          vaseCols[vCount % vaseCols.length]
        );
        vCount++;
      }
    }

    // Additional hero sidewalk gallery clusters & wall-mounted "Sol de Tonala" ceramic sun medallions
    for (let g = -3; g <= 3; g++) {
      const gz = g * 22.0;
      for (const side of [-1, 1]) {
        addTonalaVase(side * 9.15, 0.22, gz - 1.4, 1.18, g + 4, colTerracotta);
        addTonalaVase(side * 9.15, 0.22, gz + 1.4, 0.96, g + 5, colJade);
        // Sculpted Sol de Tonala wall medallion on workshop/gallery pier
        mbCer.addCylinder(side * 9.76, 3.65, gz, 0.62, 0.62, 0.12, 14, colOchre, {
          yaw: 0,
          groundY: 3.0,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Oversized_Ceramic_Vase_Displays", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Terracotta_Parapet_Eaves (Pitched teja eaves, timber rafters & ceramic parapet finials)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_Parapet_Eaves");
    const mbTile = grp.addPrimitive(matGlazedCeramic, "pitched_terracotta_eaves_and_parapet_urns");
    const mbRafter = grp.addPrimitive(matIronWood, "carved_timber_eave_rafters");

    for (const ev of eaveList) {
      const ex = ev.frontX + ev.dirX * 0.54;
      mbTile.addPitchedTileRoof(ex, ev.yEave - 0.18, ev.zMid, 1.15, 0.40, ev.zSpan, colTerracotta, {
        yaw: ev.dirX > 0 ? 0 : Math.PI,
        singleSlope: true,
        overhang: 0.12,
        tilePitch: 1.35,
        maxCourses: 14,
        groundY: 5.5,
      });

      const nRaf = Math.max(4, Math.round(ev.zSpan / 2.2));
      for (let r = 0; r < nRaf; r++) {
        const rz = ev.zMid - ev.zSpan * 0.5 + (r + 0.5) * (ev.zSpan / nRaf);
        mbRafter.addBox(ev.frontX + ev.dirX * 0.44, ev.yEave - 0.24, rz, 0.88, 0.12, 0.11, colTimberBrown, {
          groundY: 5.5,
        });
      }

      // Traditional Tonala ceramic jar finials crowning the parapet piers
      for (const endS of [-0.42, 0.0, 0.42]) {
        mbTile.addLathe(
          ev.frontX - ev.dirX * 0.16,
          ev.yEave + 0.28,
          ev.zMid + endS * ev.zSpan,
          [[0.14, 0], [0.22, 0.20], [0.12, 0.42], [0.16, 0.50], [0.0, 0.62]],
          8,
          colOchre,
          { groundY: 6.0 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Terracotta_Parapet_Eaves", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Festive_Overhead_Banners (Catenary cables & warm papel-picado artisan banners)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Festive_Overhead_Banners");
    const mbBan = grp.addPrimitive(matCanvasDouble, "festive_papel_picado_overhead_banners");
    const mbCord = grp.addPrimitive(matIronWood, "overhead_banner_suspension_cords");

    const bannerCols = [colTerracotta, colOchre, colJade, colMantaCream];
    for (let k = 0; k < 13; k++) {
      const bz = -74.0 + k * 12.3;
      const pts = [];
      const segs = 12;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const x = -9.85 + 19.70 * t;
        const y = 6.15 - 0.78 * Math.sin(Math.PI * t);
        pts.push([x, y, bz]);

        if (s > 0 && s < segs) {
          const bCol = bannerCols[(k + s) % bannerCols.length];
          const p0 = [x - 0.34, y - 0.02, bz];
          const p1 = [x + 0.34, y - 0.02, bz];
          const p2 = [x + 0.28, y - 0.56, bz + 0.06 * ((s % 2) * 2 - 1)];
          const p3 = [x - 0.28, y - 0.56, bz + 0.06 * ((s % 2) * 2 - 1)];
          mbBan.addFlatQuad(p0, p1, p2, p3, bCol, { groundY: 5.0, aoStrength: 0.12 });
        }
      }
      mbCord.addTube(pts, 0.014, 4, colIron, { groundY: 5.0 });
    }

    childNodes.push(scene.addNode({ name: "Festive_Overhead_Banners", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Street_Lantern_Posts (16 wrought-iron boulevard lampposts + 14 wall-bracket faroles)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Street_Lantern_Posts");
    const mbIron = grp.addPrimitive(matIronWood, "tonala_wrought_iron_lamp_posts_and_brackets");
    const mbGlow = grp.addPrimitive(matWarmGlow, "tonala_farol_amber_glass_cores");

    // 16 Boulevard Colonial Lampposts along both curblines (X = +-5.65 m)
    for (let i = 0; i < 8; i++) {
      const lz = -73.5 + i * 21.0;
      for (const side of [-1, 1]) {
        const lx = side * 5.65;
        mbIron.addLathe(
          lx, 0.22, lz,
          [[0.25, 0], [0.22, 0.22], [0.14, 0.48], [0.11, 1.15], [0.16, 1.25], [0.07, 1.42], [0.06, 3.72], [0.14, 3.84]],
          9,
          colIron,
          { groundY: 0.22 }
        );
        mbGlow.addCylinder(lx, 3.86, lz, 0.13, 0.19, 0.42, 6, colAmber, { groundY: 3.8, aoStrength: 0.04 });
        mbIron.addLathe(lx, 4.28, lz, [[0.24, 0], [0.11, 0.14], [0.02, 0.32]], 6, colTerracottaDeep, { groundY: 3.8 });
      }
    }

    // 14 Scrolled Wall-Bracket Faroles mounted along West & East workshop/gallery facades
    for (let w = 0; w < 7; w++) {
      const wz = -64.0 + w * 21.3;
      for (const side of [-1, 1]) {
        const wx = side * 9.85;
        const lx = wx - side * 0.68;
        mbIron.addTube([[wx, 4.10, wz], [wx - side * 0.36, 4.22, wz], [lx, 4.14, wz]], 0.022, 5, colIron, { groundY: 3.8 });
        mbGlow.addCylinder(lx, 3.72, wz, 0.12, 0.17, 0.38, 6, colAmber, { groundY: 3.6, aoStrength: 0.04 });
        mbIron.addLathe(lx, 4.10, wz, [[0.22, 0], [0.10, 0.12], [0.02, 0.26]], 6, colIron, { groundY: 3.8 });
      }
    }

    childNodes.push(scene.addNode({ name: "Street_Lantern_Posts", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Root Node (TonalaPaseo_Root)
  // =========================================================================
  scene.addNode({
    name: "TonalaPaseo_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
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
    builderScript: "build_C20.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C20:", JSON.stringify(stats));
}

buildC20();
