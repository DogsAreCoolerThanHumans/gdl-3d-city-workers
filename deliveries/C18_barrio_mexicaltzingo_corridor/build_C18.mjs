#!/usr/bin/env node
/**
 * Wave-3 Corridor Shard Builder: C18 — Barrio de Mexicaltzingo Corredor Historico y Teatro Diana
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Contributor: agyr
 *
 * Architectural scope (34 x 16 x 165 m, centered at XZ = 0,0, grounded at Y = 0.000 m):
 *   - Flagstone_Street_And_Curbs: Sculpted basalt cobblestone roadway with crown camber, drainage
 *     gutters, cantera speed-table crosswalks, flagstone sidewalks, wheel-guard corner bollards,
 *     and the east-central Jardin Mexicaltzingo parish garden plaza apron.
 *   - West_Colonial_Townhouse_Row: 11 single- and two-story adobe-and-cantera colonial townhouses
 *     interrupted by a mid-block arched cobblestone callejon, culminating at the north end in the
 *     Teatro Diana cultural hub annex pavilion (Y -> 15.6 m) with travertine fins and marquee.
 *   - East_Cenaduria_Shop_Row: Historic tapatio cenadurias and artisan shops flanking the central
 *     garden plaza with arched portals, festive scalloped awnings, corner ochavos, and parish arcade.
 *   - Neighborhood_Plaza_Kiosco: Octagonal stepped cantera plinth, 8 fluted cast-iron columns with
 *     filigree spandrel brackets, double-tier cupola roof with weathervane, benches, and fountain.
 *   - Timber_Shutters_And_Balconies: Carved dark-timber paneled doors, folding louvered shutters,
 *     and 18 projecting upper-story wrought-iron balconies on carved cantera corbels.
 *   - Terracotta_Eave_Overhangs: Pitched barrel-tile eaves supported on carved timber rafter tails,
 *     gabled tile roofs, and parish gallery tile roof courses.
 *   - Laurel_Plaza_Trees: Lush Ficus / Laurel de la India shade trees in octagonal stone planters.
 *   - Corner_Lantern_Brackets: Scrolled wrought-iron corner & facade faroles plus plaza lampposts.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueRaw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueRaw.shards || []).find((s) => s.id === "C18");
if (!entry) {
  throw new Error("Shard C18 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Vertex-shared indexed 3D relief grid (cobblestone street, flagstone pavement, scalloped awnings).
 * ~0.52 vertices per triangle with crisp unit normals and baked COLOR_0 stone variation.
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
      mb.addVertex(x, y, z, nrmX, 1.0, nrmZ, x * 0.35, z * 0.35, colors[idx]);
    }
  }

  const stride = nx + 1;
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = start + iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Right-handed Y-up CCW upward-facing quad
      mb.addQuad(a, c, d, b);
    }
  }
}

/**
 * Vertex-shared scalloped awning sheet sloping outward along X with sinusoidal drape & front valance.
 */
function addScallopedAwning(mb, xWall, xOut, yWall, yOut, z0, z1, segX, segZ, colA, colB) {
  const start = mb.vertexCount;
  for (let iz = 0; iz <= segZ; iz++) {
    const vz = iz / segZ;
    const z = z0 + (z1 - z0) * vz;
    const stripe = Math.floor(vz * 7) % 2 === 0 ? colA : colB;
    for (let ix = 0; ix <= segX; ix++) {
      const vx = ix / segX;
      let x;
      let y;
      let nx;
      let ny;
      if (ix < segX) {
        const t = ix / (segX - 1);
        x = xWall + (xOut - xWall) * t;
        const sag = -0.05 * Math.sin(Math.PI * t);
        const ripple = 0.015 * Math.sin(vz * Math.PI * 14);
        y = yWall + (yOut - yWall) * t + sag + ripple;
        nx = (yWall - yOut) * 0.4 * Math.sign(xOut - xWall);
        ny = 1.0;
      } else {
        // Vertical scalloped front valance drop
        x = xOut;
        const scallop = 0.045 * Math.abs(Math.sin(vz * Math.PI * 7));
        y = yOut - 0.22 + scallop;
        nx = Math.sign(xOut - xWall);
        ny = 0.15;
      }
      const shade = 0.88 + 0.14 * (1 - vx * 0.35);
      mb.addVertex(x, y, z, nx, ny, 0, vx * 1.5, vz * 3.0, shadeColor(stripe, shade));
    }
  }
  const stride = segX + 1;
  const flip = xOut < xWall;
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = start + iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (flip) {
        mb.addQuad(a, c, d, b);
      } else {
        mb.addQuad(a, b, d, c);
      }
    }
  }
}

/**
 * Adds a scrolled wrought-iron S-curve bracket and hexagonal colonial farol lantern.
 */
function addColonialWallFarol(mbIron, mbGlow, wx, wy, wz, dirX, dirZ, colIron, colBrass, colAmber) {
  const len = Math.hypot(dirX, dirZ) || 1;
  const ux = dirX / len;
  const uz = dirZ / len;

  // Wall escutcheon backplate
  mbIron.addBox(wx + ux * 0.03, wy, wz + uz * 0.03, 0.16, 0.56, 0.16, colIron, {
    groundY: 0.0,
    aoStrength: 0.25,
  });

  // Main horizontal arm + upper/lower S-scroll brace tubes
  const reach = 0.72;
  const lx = wx + ux * reach;
  const lz = wz + uz * reach;
  const mainArm = [];
  const scrollUp = [];
  const scrollDn = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const r = 0.04 + (reach - 0.04) * t;
    const archUp = 0.24 * Math.sin(Math.PI * t) + 0.16 * (1 - t);
    const archDn = -0.26 * (1 - t) - 0.10 * Math.sin(Math.PI * 1.5 * t);
    mainArm.push([wx + ux * r, wy + 0.04 * Math.sin(Math.PI * t), wz + uz * r]);
    scrollUp.push([wx + ux * (r * 0.88), wy + archUp, wz + uz * (r * 0.88)]);
    scrollDn.push([wx + ux * (r * 0.82), wy + archDn, wz + uz * (r * 0.82)]);
  }
  mbIron.addTube(mainArm, 0.024, 6, colIron, { groundY: 0.0, aoStrength: 0.20 });
  mbIron.addTube(scrollUp, 0.018, 5, colBrass, { groundY: 0.0, aoStrength: 0.20 });
  mbIron.addTube(scrollDn, 0.018, 5, colIron, { groundY: 0.0, aoStrength: 0.22 });

  // Hexagonal lantern cage suspended or standing at (lx, wy + 0.05, lz)
  const baseY = wy + 0.06;
  mbIron.addLathe(
    lx, baseY - 0.14, lz,
    [
      [0.015, 0.00],
      [0.075, 0.09],
      [0.165, 0.14],
      [0.145, 0.18],
    ],
    6,
    colIron,
    { groundY: 0.0, aoStrength: 0.18 }
  );
  mbGlow.addCylinder(lx, baseY + 0.04, lz, 0.13, 0.18, 0.38, 6, colAmber, {
    groundY: baseY,
    aoStrength: 0.04,
  });
  // 6 corner vertical frame ribs around glass
  for (let k = 0; k < 6; k++) {
    const a = (TAU * k) / 6;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    mbIron.addTube(
      [
        [lx + 0.138 * ca, baseY + 0.03, lz + 0.138 * sa],
        [lx + 0.188 * ca, baseY + 0.43, lz + 0.188 * sa],
      ],
      0.013,
      4,
      colIron,
      { groundY: baseY, aoStrength: 0.16 }
    );
  }
  // Tiered hexagonal crown dome + brass finial
  mbIron.addLathe(
    lx, baseY + 0.42, lz,
    [
      [0.23, 0.00],
      [0.20, 0.05],
      [0.11, 0.16],
      [0.05, 0.24],
      [0.014, 0.34],
    ],
    6,
    colBrass,
    { groundY: baseY, aoStrength: 0.14 }
  );
}

function buildC18() {
  const scene = new GltfSceneBuilder("C18_Barrio_Mexicaltzingo_Corridor");

  // Warm Zero-Blue Guadalajara PBR Materials
  const matStone = scene.addMaterial("Cantera_Y_Adoquin_Mexicaltzingo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.88,
  });
  const matAdobeStucco = scene.addMaterial("Adobe_Enjarre_Tradicional", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matTerracotta = scene.addMaterial("Teja_Barro_Cocido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.76,
  });
  const matTimber = scene.addMaterial("Madera_Cedro_Labrada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.68,
  });
  const matIronBrass = scene.addMaterial("Herreria_Y_Bronce_Barrio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.38,
  });
  const matFoliage = scene.addMaterial("Follaje_Laurel_Plaza", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matWarmGlow = scene.addMaterial("Farol_Y_Marquesina_Ambar", {
    baseColorFactor: [1, 0.90, 0.66, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.24,
    emissiveFactor: [0.95, 0.58, 0.18],
  });

  // Palette from WORK_QUEUE.json: ["#D97848", "#E6B44C", "#DFC5A2", "#4A3C31", "#2D6A4F", "#C84B31"]
  const colTerracottaWall = hexToLinear("#D97848");
  const colOchre = hexToLinear("#E6B44C");
  const colCantera = hexToLinear("#DFC5A2");
  const colCanteraDark = hexToLinear("#BFA07A");
  const colCanteraTrim = hexToLinear("#EAD6B8");
  const colTimber = hexToLinear("#4A3C31");
  const colTimberRich = hexToLinear("#634935");
  const colLaurel = hexToLinear("#2D6A4F");
  const colLaurelBright = hexToLinear("#3B7D5C");
  const colTeja = hexToLinear("#C84B31");
  const colTejaWarm = hexToLinear("#B63E26");
  const colBasalt = hexToLinear("#564D46");
  const colBasaltDark = hexToLinear("#423B35");
  const colIron = hexToLinear("#2D2926");
  const colBrass = hexToLinear("#C49245");
  const colAmber = hexToLinear("#FFB74D");
  const colCreamStucco = hexToLinear("#EBD9BE");

  const childNodes = [];

  // =========================================================================
  // 1. Flagstone_Street_And_Curbs (34 x 165 m grounded cleanly at Y = 0.000 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Flagstone_Street_And_Curbs");
    const mb = grp.addPrimitive(matStone, "corridor_roadway_and_flagstones");

    // Base structural ground bed slab strictly resting at Y = 0.000 m (X in [-17, +17], Z in [-82.5, +82.5])
    mb.addBox(0, 0.03, 0, 34.0, 0.06, 165.0, colBasaltDark, {
      groundY: 0.0,
      aoStrength: 0.18,
    });

    // Central sculpted basalt cobblestone roadway (X in [-5.6, +5.6], Z in [-82.4, +82.4])
    addReliefGrid(mb, -5.6, 5.6, -82.4, 82.4, 18, 136, (x, z, ix, iz) => {
      const crown = 0.055 * (1.0 - Math.pow(x / 5.6, 2));
      const isCrosswalk = Math.abs(z) < 3.2 || Math.abs(z - 54.0) < 2.8 || Math.abs(z + 54.0) < 2.8;
      const cobble = 0.009 * Math.sin(ix * 1.9) * Math.cos(iz * 2.3);
      const gutterDip = Math.abs(x) > 5.0 ? -0.018 : 0.0;
      const y = 0.062 + crown + gutterDip + cobble + (isCrosswalk ? 0.035 : 0.0);
      const checker = ((ix + iz) % 2 === 0) ? 1.03 : 0.95;
      const baseC = isCrosswalk
        ? (Math.abs(ix % 4) < 2 ? colCantera : colCanteraDark)
        : (Math.abs(x) < 0.28 ? colCanteraDark : colBasalt);
      return { y, rgba: shadeColor(baseC, checker) };
    });

    // West & East sculpted flagstone sidewalks (Y = 0.000 -> 0.22 m)
    addReliefGrid(mb, -16.95, -5.65, -82.4, 82.4, 10, 88, (x, z, ix, iz) => {
      const joint = ((ix % 2 === 0) || (iz % 3 === 0)) ? -0.005 : 0.004;
      const tone = 0.93 + 0.12 * (((ix * 7 + iz * 13) % 5) / 5);
      return { y: 0.22 + joint, rgba: shadeColor(colCantera, tone) };
    });
    addReliefGrid(mb, 5.65, 16.95, -82.4, 82.4, 10, 88, (x, z, ix, iz) => {
      const inPlaza = Math.abs(z) < 19.2;
      const joint = ((ix % 2 === 0) || (iz % 2 === 0)) ? -0.004 : 0.005;
      const dist = Math.hypot(x - 10.2, z);
      const isPlazaRing = inPlaza && (Math.abs(dist - 5.2) < 0.55 || Math.abs(dist - 7.8) < 0.45);
      const base = isPlazaRing ? colTerracottaWall : (inPlaza ? colCanteraTrim : colCantera);
      const tone = 0.94 + 0.10 * (((ix * 11 + iz * 5) % 5) / 5);
      return { y: (inPlaza ? 0.24 : 0.22) + joint, rgba: shadeColor(base, tone) };
    });

    // Sidewalk perimeter aprons & beveled cantera curbs along roadway (X = -5.65 and +5.65)
    mb.addBox(-11.3, 0.11, 0, 11.35, 0.22, 164.9, colCanteraDark, { groundY: 0.0, aoStrength: 0.30, skipBottom: true });
    mb.addBox(11.3, 0.11, 0, 11.35, 0.22, 164.9, colCanteraDark, { groundY: 0.0, aoStrength: 0.30, skipBottom: true });
    for (const sx of [-5.58, 5.58]) {
      for (let k = 0; k < 44; k++) {
        const zc = -80.6 + k * 3.75;
        const curbC = k % 2 === 0 ? colCanteraTrim : colCanteraDark;
        mb.addBox(sx, 0.145, zc, 0.32, 0.25, 3.66, curbC, { groundY: 0.0, aoStrength: 0.28 });
      }
    }

    // Traditional carved stone wheel-guard bollards (guardacantones) along crosswalks & plaza
    const bollardZ = [-78, -56.8, -51.2, -20.5, -12, -4, 4, 12, 20.5, 51.2, 56.8, 78];
    for (const bz of bollardZ) {
      for (const bx of [-5.95, 5.95]) {
        mb.addLathe(
          bx, 0.22, bz,
          [
            [0.22, 0.00],
            [0.22, 0.14],
            [0.17, 0.22],
            [0.15, 0.58],
            [0.19, 0.66],
            [0.14, 0.78],
            [0.00, 0.84],
          ],
          10,
          colCanteraTrim,
          { groundY: 0.22, aoStrength: 0.30 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Flagstone_Street_And_Curbs", mesh: grp.index }));
  }

  // Track facade balcony & window coordinates so Timber_Shutters_And_Balconies and Terracotta_Eave_Overhangs align 1:1
  const upperBalconies = [];
  const windowOpenings = [];
  const doorOpenings = [];
  const eaveSegments = [];

  // =========================================================================
  // 2. West_Colonial_Townhouse_Row (10 colonial houses + mid-block callejon + Teatro Diana hub)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("West_Colonial_Townhouse_Row");
    const mbWall = grp.addPrimitive(matAdobeStucco, "west_adobe_facades_and_teatro");
    const mbStone = grp.addPrimitive(matStone, "west_cantera_portals_and_fins");
    const mbGlow = grp.addPrimitive(matWarmGlow, "teatro_diana_marquee_lights");

    const westHouses = [
      { z0: -80.5, z1: -69.5, floors: 2, h: 8.6, col: colTerracottaWall, roof: "tile" },
      { z0: -69.5, z1: -59.5, floors: 1, h: 5.3, col: colOchre, roof: "eave" },
      { z0: -59.5, z1: -48.0, floors: 2, h: 9.1, col: colCreamStucco, roof: "eave" },
      { z0: -48.0, z1: -38.0, floors: 1, h: 5.6, col: colTeja, roof: "tile" },
      { z0: -38.0, z1: -26.5, floors: 2, h: 8.8, col: colOchre, roof: "eave" },
      { z0: -26.5, z1: -15.5, floors: 2, h: 9.4, col: colTerracottaWall, roof: "tile" },
      // Mid-block arched cobblestone callejon at Z in [-15.5, -10.5]
      { z0: -10.5, z1: 1.5, floors: 2, h: 8.9, col: colCreamStucco, roof: "eave" },
      { z0: 1.5, z1: 12.0, floors: 1, h: 5.4, col: colD9(colTerracottaWall, 0.92), roof: "tile" },
      { z0: 12.0, z1: 24.5, floors: 2, h: 9.2, col: colOchre, roof: "eave" },
      { z0: 24.5, z1: 36.5, floors: 2, h: 8.7, col: colTeja, roof: "eave" },
      { z0: 36.5, z1: 49.0, floors: 2, h: 9.6, col: colCreamStucco, roof: "tile" },
    ];

    function colD9(c, f) {
      return shadeColor(c, f);
    }

    for (let idx = 0; idx < westHouses.length; idx++) {
      const hs = westHouses[idx];
      const zMid = (hs.z0 + hs.z1) * 0.5;
      const zSpan = hs.z1 - hs.z0 - 0.12;
      const depthX = 7.8;
      const cx = -12.7; // Front face at X = -8.80 m
      const frontX = -8.80;

      // Main adobe-stucco building mass
      mbWall.addBox(cx, 0.22 + hs.h * 0.5, zMid, depthX, hs.h, zSpan, hs.col, {
        groundY: 0.22,
        aoStrength: 0.36,
      });

      // Carved cantera dado plinth (guardapolvo) along street front
      mbStone.addBox(frontX + 0.08, 0.22 + 0.52, zMid, 0.18, 1.04, zSpan + 0.04, colCanteraDark, {
        groundY: 0.22,
        aoStrength: 0.38,
      });

      // Fluted/rusticated corner pilasters dividing each house plot
      for (const zp of [hs.z0 + 0.26, hs.z1 - 0.26]) {
        mbStone.addBox(frontX + 0.11, 0.22 + hs.h * 0.5, zp, 0.24, hs.h, 0.44, colCantera, {
          groundY: 0.22,
          aoStrength: 0.34,
        });
      }

      // Profiled cornice molding & roof parapet (pretil)
      mbStone.addCorniceProfile(frontX + 0.02, 0.22 + hs.h - 0.36, zMid, zSpan + 0.16, 0.38, null, colCanteraTrim, {
        yaw: Math.PI * 0.5,
        height: 0.38,
        groundY: 0.22,
      });
      mbWall.addBox(frontX - 0.18, 0.22 + hs.h + 0.32, zMid, 0.42, 0.64, zSpan, shadeColor(hs.col, 0.95), {
        groundY: 0.22,
        aoStrength: 0.22,
      });
      mbStone.addBox(frontX - 0.16, 0.22 + hs.h + 0.68, zMid, 0.54, 0.12, zSpan + 0.10, colCanteraTrim, {
        groundY: 0.22,
        aoStrength: 0.18,
      });

      // Ground-floor bays (1 arched main portal + 2 shuttered colonial windows)
      const nBays = Math.max(2, Math.round(zSpan / 3.6));
      const bayStep = zSpan / nBays;
      const doorBay = idx % nBays;
      for (let b = 0; b < nBays; b++) {
        const bz = hs.z0 + 0.06 + (b + 0.5) * bayStep;
        if (b === doorBay) {
          mbStone.addArch(frontX + 0.12, 0.22, bz, 2.35, 3.55, 0.34, 0.34, 12, colCantera, {
            yaw: Math.PI * 0.5,
            keystone: true,
            groundY: 0.22,
          });
          doorOpenings.push({ x: frontX + 0.03, y: 0.22, z: bz, dirX: 1, w: 1.62, h: 3.10 });
        } else {
          // Carved cantera window frame + sill + lintel hood
          mbStone.addBox(frontX + 0.10, 1.15, bz, 0.24, 0.18, 1.68, colCanteraTrim, { groundY: 0.22 });
          mbStone.addBox(frontX + 0.10, 3.28, bz, 0.26, 0.22, 1.74, colCanteraTrim, { groundY: 0.22 });
          mbStone.addBox(frontX + 0.09, 2.22, bz - 0.74, 0.20, 2.04, 0.20, colCantera, { groundY: 0.22 });
          mbStone.addBox(frontX + 0.09, 2.22, bz + 0.74, 0.20, 2.04, 0.20, colCantera, { groundY: 0.22 });
          windowOpenings.push({ x: frontX + 0.04, y: 1.24, z: bz, dirX: 1, w: 1.28, h: 1.94 });
        }

        // Second-story balcony doorways on 2-story townhouses
        if (hs.floors === 2) {
          mbStone.addBox(frontX + 0.09, 6.45, bz - 0.76, 0.20, 2.48, 0.20, colCantera, { groundY: 0.22 });
          mbStone.addBox(frontX + 0.09, 6.45, bz + 0.76, 0.20, 2.48, 0.20, colCantera, { groundY: 0.22 });
          mbStone.addBox(frontX + 0.12, 7.78, bz, 0.28, 0.24, 1.84, colCanteraTrim, { groundY: 0.22 });
          if (b % 2 === 0 || nBays <= 2) {
            upperBalconies.push({ x: frontX + 0.05, y: 5.05, z: bz, dirX: 1, w: 2.15 });
          } else {
            windowOpenings.push({ x: frontX + 0.04, y: 5.22, z: bz, dirX: 1, w: 1.30, h: 2.38 });
          }
        }
      }

      // Register terracotta eave overhang or pitched tile roof
      eaveSegments.push({
        cx,
        frontX,
        dirX: 1,
        yEave: 0.22 + hs.h - 0.05,
        zMid,
        zSpan,
        depthX,
        mode: hs.roof,
      });
    }

    // Mid-block cobblestone callejon portal bridge arch at Z in [-15.5, -10.5]
    mbStone.addArch(-9.2, 0.22, -13.0, 4.95, 5.20, 1.4, 0.52, 16, colCantera, {
      yaw: Math.PI * 0.5,
      keystone: true,
      groundY: 0.22,
    });
    mbWall.addBox(-12.5, 7.30, -13.0, 7.4, 3.60, 4.95, colCreamStucco, { groundY: 0.22, aoStrength: 0.30 });

    // -----------------------------------------------------------------------
    // Northern Anchor: Teatro Diana Cultural Hub Pavilion (Z in [+50.5, +80.5], Y -> 15.65 m)
    // -----------------------------------------------------------------------
    const tdZ = 65.5;
    // Lower double-height lobby block & travertine colonnade
    mbWall.addBox(-12.9, 0.22 + 5.6, tdZ, 7.8, 11.2, 29.2, colCreamStucco, { groundY: 0.22, aoStrength: 0.34 });
    // Stepped upper stage/fly-tower crown rising cleanly to Y = 15.62 m (matching 16m shard height!)
    mbWall.addBox(-13.1, 0.22 + 13.1, tdZ, 6.2, 4.6, 22.4, colCantera, { groundY: 0.22, aoStrength: 0.24 });
    mbStone.addCorniceProfile(-13.1, 15.42, tdZ, 22.6, 0.44, null, colCanteraTrim, {
      wrapRect: [6.2, 22.4],
      height: 0.38,
      groundY: 10.0,
    });

    // 14 rhythmic vertical travertine acoustic/sun fins across Teatro Diana facade
    for (let f = 0; f < 14; f++) {
      const fz = 52.0 + f * 2.08;
      mbStone.addBox(-8.72, 8.20, fz, 0.52, 6.80, 0.32, colCanteraTrim, { groundY: 4.0, aoStrength: 0.24 });
    }

    // Grand cantilevered Teatro Diana marquee canopy + glowing warm amber soffit lights & columns
    mbStone.addBox(-7.75, 4.55, tdZ, 2.75, 0.54, 18.8, colTimber, { groundY: 0.22, aoStrength: 0.26 });
    mbGlow.addBox(-6.34, 4.55, tdZ, 0.08, 0.36, 18.2, colAmber, { groundY: 4.0, aoStrength: 0.05 });
    for (let m = 0; m < 7; m++) {
      const mz = tdZ - 7.5 + m * 2.5;
      mbGlow.addCylinder(-7.4, 4.24, mz, 0.24, 0.24, 0.06, 10, colAmber, { groundY: 4.0, aoStrength: 0.05 });
      mbStone.addCylinder(-8.82, 0.22, mz, 0.34, 0.30, 4.06, 16, colCanteraTrim, {
        flutes: 8,
        rings: 3,
        groundY: 0.22,
        aoStrength: 0.32,
      });
    }

    childNodes.push(scene.addNode({ name: "West_Colonial_Townhouse_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 3. East_Cenaduria_Shop_Row (Festive corner cenadurias, shop portals & parish plaza arcade)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("East_Cenaduria_Shop_Row");
    const mbWall = grp.addPrimitive(matAdobeStucco, "east_cenaduria_adobe_walls");
    const mbStone = grp.addPrimitive(matStone, "east_cantera_arches_and_arcade");
    const mbAwning = grp.addPrimitive(matTerracotta, "east_festive_cenaduria_awnings");
    const mbGlow = grp.addPrimitive(matWarmGlow, "cenaduria_warm_interior_windows");

    const eastBlocks = [
      { z0: -80.5, z1: -66.5, floors: 2, h: 8.8, col: colTeja, awning: true, roof: "eave" },
      { z0: -66.5, z1: -55.0, floors: 1, h: 5.5, col: colOchre, awning: true, roof: "tile" },
      { z0: -55.0, z1: -43.0, floors: 2, h: 9.0, col: colCreamStucco, awning: false, roof: "eave" },
      { z0: -43.0, z1: -31.5, floors: 1, h: 5.4, col: colTerracottaWall, awning: true, roof: "tile" },
      { z0: -31.5, z1: -19.8, floors: 2, h: 9.3, col: colOchre, awning: true, roof: "eave" },
      // Central Jardin Mexicaltzingo pocket plaza spans Z in [-19.8, +19.8]
      { z0: 19.8, z1: 32.0, floors: 2, h: 9.2, col: colTerracottaWall, awning: true, roof: "eave" },
      { z0: 32.0, z1: 43.5, floors: 1, h: 5.6, col: colCreamStucco, awning: true, roof: "tile" },
      { z0: 43.5, z1: 56.0, floors: 2, h: 8.9, col: colTeja, awning: false, roof: "eave" },
      { z0: 56.0, z1: 68.0, floors: 2, h: 8.5, col: colOchre, awning: true, roof: "tile" },
      { z0: 68.0, z1: 80.5, floors: 2, h: 9.5, col: colCreamStucco, awning: true, roof: "eave" },
    ];

    for (let idx = 0; idx < eastBlocks.length; idx++) {
      const eb = eastBlocks[idx];
      const zMid = (eb.z0 + eb.z1) * 0.5;
      const zSpan = eb.z1 - eb.z0 - 0.12;
      const depthX = 7.8;
      const cx = 12.7; // Front face at X = +8.80 m
      const frontX = 8.80;

      mbWall.addBox(cx, 0.22 + eb.h * 0.5, zMid, depthX, eb.h, zSpan, eb.col, {
        groundY: 0.22,
        aoStrength: 0.36,
      });
      mbStone.addBox(frontX - 0.08, 0.22 + 0.48, zMid, 0.18, 0.96, zSpan + 0.04, colCanteraDark, {
        groundY: 0.22,
        aoStrength: 0.38,
      });

      // Corner street nomenclature ceramic plaques on corner cenadurias
      if (idx === 0 || idx === 4 || idx === 5 || idx === 9) {
        const pz = (idx === 4 || idx === 9) ? eb.z1 - 0.8 : eb.z0 + 0.8;
        mbStone.addBox(frontX - 0.11, 3.85, pz, 0.08, 0.38, 0.86, colCanteraTrim, { groundY: 0.22 });
        mbWall.addBox(frontX - 0.14, 3.85, pz, 0.04, 0.26, 0.72, colTimber, { groundY: 0.22 });
      }

      // Ground-floor arched cenaduria / shopfront portals
      const nBays = Math.max(2, Math.round(zSpan / 3.8));
      const bayStep = zSpan / nBays;
      for (let b = 0; b < nBays; b++) {
        const bz = eb.z0 + 0.06 + (b + 0.5) * bayStep;
        mbStone.addArch(frontX - 0.10, 0.22, bz, 2.55, 3.60, 0.36, 0.36, 9, colCantera, {
          yaw: Math.PI * 0.5,
          keystone: true,
          groundY: 0.22,
        });
        // Warm amber evening cenaduria interior glow panel recessed inside portal
        mbGlow.addBox(frontX + 0.14, 1.95, bz, 0.08, 2.50, 1.72, shadeColor(colAmber, 0.75), {
          groundY: 0.22,
          aoStrength: 0.10,
        });
        doorOpenings.push({ x: frontX - 0.02, y: 0.22, z: bz, dirX: -1, w: 1.72, h: 3.05 });

        if (eb.floors === 2) {
          mbStone.addBox(frontX - 0.09, 6.42, bz - 0.76, 0.20, 2.42, 0.20, colCantera, { groundY: 0.22 });
          mbStone.addBox(frontX - 0.09, 6.42, bz + 0.76, 0.20, 2.42, 0.20, colCantera, { groundY: 0.22 });
          mbStone.addBox(frontX - 0.12, 7.72, bz, 0.28, 0.24, 1.84, colCanteraTrim, { groundY: 0.22 });
          if (b % 2 === 1) {
            upperBalconies.push({ x: frontX - 0.05, y: 5.02, z: bz, dirX: -1, w: 2.15 });
          } else {
            windowOpenings.push({ x: frontX - 0.04, y: 5.20, z: bz, dirX: -1, w: 1.30, h: 2.34 });
          }
        }
      }

      // Festive striped scalloped cenaduria fabric awning projecting over sidewalk
      if (eb.awning) {
        addScallopedAwning(
          mbAwning,
          frontX - 0.06,
          frontX - 1.65,
          3.95,
          3.25,
          eb.z0 + 0.5,
          eb.z1 - 0.5,
          5,
          18,
          colTeja,
          colOchre
        );
      }

      // Roof parapet & cornice
      mbStone.addCorniceProfile(frontX - 0.02, 0.22 + eb.h - 0.36, zMid, zSpan + 0.16, 0.38, null, colCanteraTrim, {
        yaw: -Math.PI * 0.5,
        height: 0.38,
        groundY: 0.22,
      });
      mbWall.addBox(frontX + 0.18, 0.22 + eb.h + 0.30, zMid, 0.42, 0.60, zSpan, shadeColor(eb.col, 0.94), {
        groundY: 0.22,
      });

      eaveSegments.push({
        cx,
        frontX,
        dirX: -1,
        yEave: 0.22 + eb.h - 0.05,
        zMid,
        zSpan,
        depthX,
        mode: eb.roof,
      });
    }

    // Parish garden backdrop colonial portal arcade at east edge of Jardin Mexicaltzingo (X = +14.6, Z in [-19, +19])
    mbWall.addBox(16.1, 0.24 + 3.1, 0, 1.5, 6.2, 38.4, colCreamStucco, { groundY: 0.24, aoStrength: 0.34 });
    mbStone.addArcadeRow(14.3, 0.24, 0, 9, 4.15, 5.20, 0.62, 0.56, colCantera, {
      yaw: -Math.PI * 0.5,
      segs: 14,
      keystone: true,
      groundY: 0.24,
    });
    // Small Baroque parish chapel belfry arch (espadana) rising above the center of the backdrop wall
    mbStone.addArch(15.6, 6.44, 0, 3.6, 3.8, 0.65, 0.48, 14, colCantera, {
      yaw: -Math.PI * 0.5,
      keystone: true,
      groundY: 6.0,
    });
    mbStone.addLathe(15.6, 10.45, 0, [[0.45, 0], [0.32, 0.35], [0.08, 1.05], [0.0, 1.25]], 8, colCanteraTrim, {
      groundY: 6.0,
    });

    childNodes.push(scene.addNode({ name: "East_Cenaduria_Shop_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Neighborhood_Plaza_Kiosco (Centered in Jardin Mexicaltzingo pocket plaza at X = +10.0, Z = 0.0)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Neighborhood_Plaza_Kiosco");
    const mbStone = grp.addPrimitive(matStone, "kiosco_cantera_plinth_and_fountain");
    const mbIron = grp.addPrimitive(matIronBrass, "kiosco_cast_iron_structure_and_benches");
    const mbRoof = grp.addPrimitive(matTerracotta, "kiosco_octagonal_cupola_roof");

    const kx = 10.0;
    const kz = 0.0;

    // Octagonal stepped cantera-dorada plinth (Y = 0.24 -> 1.38 m)
    mbStone.addLathe(
      kx, 0.24, kz,
      [
        [3.65, 0.00],
        [3.65, 0.22],
        [3.35, 0.24],
        [3.35, 0.48],
        [3.05, 0.50],
        [3.05, 1.04],
        [3.22, 1.14],
        [0.00, 1.14],
      ],
      8,
      colCantera,
      { phase: Math.PI / 8, groundY: 0.24, aoStrength: 0.34 }
    );

    // West entry stone steps descending toward corridor sidewalk
    for (let st = 0; st < 4; st++) {
      mbStone.addBox(kx - 3.18 - st * 0.28, 0.24 + (3.5 - st) * 0.14, kz, 0.32, (4 - st) * 0.28, 1.85, colCanteraTrim, {
        groundY: 0.24,
        aoStrength: 0.30,
      });
    }

    // 8 fluted cast-iron columns + filigree arch brackets + perimeter iron balustrade
    const rCol = 2.68;
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (TAU * i) / 8;
      const aNext = Math.PI / 8 + (TAU * (i + 1)) / 8;
      const cx = kx + rCol * Math.cos(a);
      const cz = kz + rCol * Math.sin(a);
      const nx = kx + rCol * Math.cos(aNext);
      const nz = kz + rCol * Math.sin(aNext);

      mbIron.addLathe(
        cx, 1.38, cz,
        [
          [0.22, 0.00],
          [0.20, 0.28],
          [0.14, 0.42],
          [0.11, 2.75],
          [0.20, 2.95],
          [0.24, 3.06],
        ],
        10,
        colIron,
        { groundY: 1.38, aoStrength: 0.28 }
      );

      // Filigree scrolled arch spandrel spanning between adjacent columns
      const archPts = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const px = cx + (nx - cx) * t;
        const pz = cz + (nz - cz) * t;
        const py = 3.92 + 0.46 * Math.sin(Math.PI * t);
        archPts.push([px, py, pz]);
      }
      mbIron.addTube(archPts, 0.038, 6, colBrass, { groundY: 1.38, aoStrength: 0.20 });

      // Skip west stair bay (i === 3) for iron balustrade
      if (i !== 3) {
        mbIron.addTube([[cx, 2.28, cz], [nx, 2.28, nz]], 0.034, 6, colIron, { groundY: 1.38 });
        mbIron.addTube([[cx, 1.52, cz], [nx, 1.52, nz]], 0.028, 5, colIron, { groundY: 1.38 });
        for (let p = 1; p <= 6; p++) {
          const t = p / 7;
          const bx = cx + (nx - cx) * t;
          const bz = cz + (nz - cz) * t;
          mbIron.addCylinder(bx, 1.52, bz, 0.018, 0.018, 0.76, 5, colBrass, {
            capTop: false,
            capBottom: false,
            groundY: 1.38,
          });
        }
      }
    }

    // Double-tier octagonal cupola roof + clerestory lantern + turned brass weathervane spire (Y = 4.44 -> 7.85 m)
    mbRoof.addLathe(
      kx, 4.44, kz,
      [
        [3.48, 0.00],
        [3.56, 0.14],
        [1.55, 1.25],
        [1.45, 1.28],
        [0.00, 1.28],
      ],
      8,
      colTeja,
      { phase: Math.PI / 8, groundY: 4.4, aoStrength: 0.24 }
    );
    mbIron.addCylinder(kx, 5.68, kz, 1.28, 1.28, 0.72, 8, colBrass, {
      phase: Math.PI / 8,
      groundY: 4.4,
      aoStrength: 0.20,
    });
    mbRoof.addLathe(
      kx, 6.38, kz,
      [
        [1.62, 0.00],
        [1.45, 0.12],
        [0.32, 0.92],
        [0.08, 1.16],
        [0.00, 1.22],
      ],
      8,
      colTejaWarm,
      { phase: Math.PI / 8, groundY: 6.0, aoStrength: 0.18 }
    );
    mbIron.addLathe(
      kx, 7.58, kz,
      [
        [0.06, 0.00],
        [0.14, 0.14],
        [0.03, 0.30],
        [0.015, 0.72],
      ],
      8,
      colBrass,
      { groundY: 7.0, aoStrength: 0.12 }
    );

    // 6 classic Guadalajara wrought-iron & timber park benches + north/south stone fountain basins
    const benchCoords = [
      [7.2, -7.8, 0],
      [7.2, 7.8, 0],
      [12.8, -7.8, Math.PI],
      [12.8, 7.8, Math.PI],
      [10.0, -11.5, Math.PI * 0.5],
      [10.0, 11.5, -Math.PI * 0.5],
    ];
    for (const [bx, bz, byaw] of benchCoords) {
      mbIron.addBox(bx, 0.68, bz, 0.58, 0.08, 2.10, colTimberRich, { yaw: byaw, groundY: 0.24 });
      mbIron.addBox(bx + Math.cos(byaw) * 0.24, 1.04, bz - Math.sin(byaw) * 0.24, 0.08, 0.56, 2.10, colTimberRich, {
        yaw: byaw,
        groundY: 0.24,
      });
      for (const s of [-0.85, 0, 0.85]) {
        const lx = bx - Math.sin(byaw) * s;
        const lz = bz - Math.cos(byaw) * s;
        mbIron.addBox(lx, 0.46, lz, 0.56, 0.44, 0.07, colIron, { yaw: byaw, groundY: 0.24 });
      }
    }

    // Small sculpted stone drinking fountain at south side of plaza (X = 10.0, Z = -15.2)
    mbStone.addLathe(
      10.0, 0.24, -15.2,
      [
        [1.45, 0.00],
        [1.52, 0.42],
        [1.36, 0.48],
        [1.28, 0.16],
        [0.42, 0.16],
        [0.36, 0.96],
        [0.78, 1.18],
        [0.22, 1.24],
        [0.18, 1.72],
        [0.00, 1.84],
      ],
      16,
      colCantera,
      { groundY: 0.24, aoStrength: 0.30 }
    );

    childNodes.push(scene.addNode({ name: "Neighborhood_Plaza_Kiosco", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Timber_Shutters_And_Balconies (Carved doors, folding shutters & 18 projecting balconies)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Timber_Shutters_And_Balconies");
    const mbTimber = grp.addPrimitive(matTimber, "carved_doors_and_shutters");
    const mbIron = grp.addPrimitive(matIronBrass, "wrought_iron_balconies_and_grilles");
    const mbStone = grp.addPrimitive(matStone, "balcony_cantera_slabs_and_corbels");

    // Carved double-leaf wooden portals with fielded panels
    for (const d of doorOpenings) {
      mbTimber.addBox(d.x, d.y + d.h * 0.5, d.z, 0.14, d.h, d.w, colTimber, {
        groundY: d.y,
        aoStrength: 0.36,
      });
      for (const sz of [-0.36, 0.36]) {
        for (const sy of [0.85, 2.05]) {
          mbTimber.addBox(d.x + d.dirX * 0.07, d.y + sy, d.z + sz, 0.05, 0.78, 0.52, colTimberRich, {
            groundY: d.y,
            aoStrength: 0.28,
          });
        }
      }
    }

    // Ground & upper window timber shutters + forged iron window bars
    for (const w of windowOpenings) {
      mbTimber.addBox(w.x, w.y + w.h * 0.5, w.z, 0.10, w.h, w.w, shadeColor(colTimber, 0.85), {
        groundY: 0.22,
      });
      // Open folded exterior louvered timber shutter leaves flanking window
      for (const side of [-1, 1]) {
        const sz = w.z + side * (w.w * 0.5 + 0.22);
        mbTimber.addBox(w.x + w.dirX * 0.12, w.y + w.h * 0.5, sz, 0.06, w.h * 0.94, 0.38, colTimberRich, {
          groundY: 0.22,
          aoStrength: 0.24,
        });
      }
      // Wrought-iron window grille bars
      for (let b = -1; b <= 1; b++) {
        mbIron.addCylinder(w.x + w.dirX * 0.14, w.y + 0.05, w.z + b * (w.w * 0.28), 0.016, 0.016, w.h - 0.10, 4, colIron, {
          capTop: false,
          capBottom: false,
          groundY: 0.22,
        });
      }
    }

    // Projecting upper-story balconies with stone corbels, timber French doors & wrought-iron rails
    for (const bal of upperBalconies) {
      const proj = 0.82;
      const bx = bal.x + bal.dirX * (proj * 0.5);

      // Recessed carved timber balcony double doors
      mbTimber.addBox(bal.x, bal.y + 1.32, bal.z, 0.12, 2.42, 1.36, colTimber, { groundY: 4.5 });
      for (const side of [-1, 1]) {
        mbTimber.addBox(bal.x + bal.dirX * 0.08, bal.y + 1.32, bal.z + side * 0.84, 0.06, 2.34, 0.34, colTimberRich, {
          groundY: 4.5,
        });
      }

      // Molded cantera balcony slab + 2 carved S-corbel brackets
      mbStone.addBox(bx, bal.y, bal.z, proj, 0.16, bal.w, colCanteraTrim, { groundY: 4.5, aoStrength: 0.30 });
      for (const czOff of [-bal.w * 0.36, bal.w * 0.36]) {
        mbStone.addBox(bal.x + bal.dirX * 0.32, bal.y - 0.24, bal.z + czOff, 0.58, 0.32, 0.22, colCanteraDark, {
          groundY: 4.5,
          aoStrength: 0.38,
        });
        mbStone.addCylinder(bal.x + bal.dirX * 0.48, bal.y - 0.36, bal.z + czOff, 0.11, 0.11, 0.22, 8, colCantera, {
          groundY: 4.5,
        });
      }

      // Wrought-iron perimeter handrail, bottom bar, pickets & brass corner ball finials
      const rx = bal.x + bal.dirX * (proj - 0.06);
      const zL = bal.z - bal.w * 0.48;
      const zR = bal.z + bal.w * 0.48;
      const railTop = bal.y + 1.02;
      const railBot = bal.y + 0.14;

      mbIron.addTube(
        [[bal.x, railTop, zL], [rx, railTop, zL], [rx, railTop, zR], [bal.x, railTop, zR]],
        0.026,
        5,
        colIron,
        { groundY: 4.5 }
      );
      mbIron.addTube(
        [[bal.x, railBot, zL], [rx, railBot, zL], [rx, railBot, zR], [bal.x, railBot, zR]],
        0.020,
        4,
        colIron,
        { groundY: 4.5 }
      );

      const nPickets = 6;
      for (let p = 0; p <= nPickets; p++) {
        const pz = zL + ((zR - zL) * p) / nPickets;
        mbIron.addCylinder(rx, railBot, pz, 0.015, 0.015, railTop - railBot, 4, colIron, {
          capTop: false,
          capBottom: false,
          groundY: 4.5,
        });
      }
      for (const czCorner of [zL, zR]) {
        mbIron.addSphere(rx, railTop + 0.06, czCorner, 0.05, 0.05, 0.05, 5, 7, colBrass, { groundY: 4.5 });
      }
    }

    childNodes.push(scene.addNode({ name: "Timber_Shutters_And_Balconies", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Terracotta_Eave_Overhangs (Pitched barrel-tile eaves, timber rafter tails & tile roofs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_Eave_Overhangs");
    const mbTile = grp.addPrimitive(matTerracotta, "terracotta_barrel_tile_eaves_and_roofs");
    const mbRafter = grp.addPrimitive(matTimber, "exposed_carved_timber_rafters");

    for (const ev of eaveSegments) {
      // Projecting street-facing terracotta barrel-tile eave (alero tradicional)
      const eaveW = 1.18;
      const ex = ev.frontX + ev.dirX * (eaveW * 0.42);
      mbTile.addPitchedTileRoof(
        ex,
        ev.yEave - 0.12,
        ev.zMid,
        eaveW,
        0.42,
        ev.zSpan,
        colTeja,
        {
          yaw: ev.dirX > 0 ? 0 : Math.PI,
          singleSlope: true,
          overhang: 0.12,
          tilePitch: 1.05,
          maxCourses: 11,
          groundY: 4.5,
        }
      );

      // Exposed carved timber rafter tails (canecillos) beneath the eave overhang
      const nRafters = Math.max(4, Math.round(ev.zSpan / 1.45));
      for (let r = 0; r < nRafters; r++) {
        const rz = ev.zMid - ev.zSpan * 0.5 + (r + 0.5) * (ev.zSpan / nRafters);
        mbRafter.addBox(ev.frontX + ev.dirX * 0.46, ev.yEave - 0.18, rz, 0.92, 0.12, 0.11, colTimber, {
          groundY: 4.5,
          aoStrength: 0.40,
        });
      }

      // Full pitched terracotta barrel-tile roof on traditional tile-roofed houses
      if (ev.mode === "tile") {
        mbTile.addPitchedTileRoof(
          ev.cx,
          ev.yEave + 0.58,
          ev.zMid,
          ev.depthX - 0.6,
          1.45,
          ev.zSpan - 0.3,
          colTejaWarm,
          {
            overhang: 0.25,
            tilePitch: 1.05,
            maxCourses: 11,
            groundY: 5.0,
          }
        );
      }
    }

    // Terracotta barrel-tile gallery roof atop the Jardin Mexicaltzingo parish backdrop arcade
    mbTile.addPitchedTileRoof(15.2, 5.45, 0, 2.2, 0.85, 37.8, colTeja, {
      yaw: Math.PI,
      singleSlope: true,
      overhang: 0.22,
      tilePitch: 1.10,
      maxCourses: 16,
      groundY: 5.0,
    });

    childNodes.push(scene.addNode({ name: "Terracotta_Eave_Overhangs", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Laurel_Plaza_Trees (Laurel de la India shade trees in octagonal cantera planters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Laurel_Plaza_Trees");
    const mbFoliage = grp.addPrimitive(matFoliage, "laurel_trunks_and_canopies");
    const mbPlanter = grp.addPrimitive(matStone, "octagonal_cantera_tree_planters");

    const treeSpots = [
      // 4 prominent plaza corner Laureles de la India around the Kiosco
      { x: 7.4, z: -14.2, h: 8.8, col: colLaurel, seed: 101 },
      { x: 7.4, z: 14.2, h: 9.1, col: colLaurelBright, seed: 202 },
      { x: 11.6, z: -14.2, h: 8.2, col: colLaurelBright, seed: 303 },
      { x: 11.6, z: 14.2, h: 8.4, col: colLaurel, seed: 404 },
      // Sidewalk shade trees along West & East corridor runs
      { x: -6.8, z: -68.0, h: 7.4, col: colLaurel, seed: 505 },
      { x: -6.8, z: -42.0, h: 7.8, col: colLaurelBright, seed: 606 },
      { x: -6.8, z: -18.0, h: 7.5, col: colLaurel, seed: 707 },
      { x: -6.8, z: 8.0, h: 7.9, col: colLaurelBright, seed: 808 },
      { x: -6.8, z: 34.0, h: 7.6, col: colLaurel, seed: 909 },
      { x: 6.8, z: -62.0, h: 7.5, col: colLaurelBright, seed: 1010 },
      { x: 6.8, z: -36.0, h: 7.7, col: colLaurel, seed: 1111 },
      { x: 6.8, z: 36.0, h: 7.8, col: colLaurel, seed: 1212 },
      { x: 6.8, z: 64.0, h: 7.4, col: colLaurelBright, seed: 1313 },
    ];

    for (const tr of treeSpots) {
      mbPlanter.addRing(tr.x, 0.22, tr.z, 0.72, 1.08, 0.44, 8, colCantera, {
        groundY: 0.22,
        aoStrength: 0.32,
      });
      mbFoliage.addTreeCluster(
        tr.x,
        0.24,
        tr.z,
        1,
        0.5,
        tr.h,
        colTimber,
        tr.col,
        {
          seed: tr.seed,
          trunkSegs: 7,
          canopyLatSegs: 5,
          canopyLonSegs: 8,
          groundY: 0.24,
          aoStrength: 0.26,
        }
      );
    }

    childNodes.push(scene.addNode({ name: "Laurel_Plaza_Trees", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Corner_Lantern_Brackets (Colonial corner/wall scroll faroles + plaza lamp posts)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Corner_Lantern_Brackets");
    const mbIron = grp.addPrimitive(matIronBrass, "scrolled_iron_brackets_and_posts");
    const mbGlow = grp.addPrimitive(matWarmGlow, "farol_amber_glass_cores");

    // Wall-mounted & corner diagonal colonial faroles along West and East facades
    const wallZ = [-76, -60, -44, -28, -16, -9.8, 6, 22, 38, 52, 76];
    for (const wz of wallZ) {
      addColonialWallFarol(mbIron, mbGlow, -8.78, 4.15, wz, 1.0, 0.0, colIron, colBrass, colAmber);
    }
    const eastWallZ = [-76, -58, -40, -20.2, 20.2, 40, 58, 76];
    for (const ez of eastWallZ) {
      const dz = Math.abs(Math.abs(ez) - 20.2) < 0.5 ? -Math.sign(ez) * 0.7 : 0.0;
      addColonialWallFarol(mbIron, mbGlow, 8.78, 4.15, ez, -1.0, dz, colIron, colBrass, colAmber);
    }

    // 8 cast-iron fluted pedestal lamp posts framing Jardin Mexicaltzingo and Teatro Diana esplanade
    const postSpots = [
      [6.4, -17.5],
      [6.4, -6.0],
      [6.4, 6.0],
      [6.4, 17.5],
      [13.4, -6.0],
      [13.4, 6.0],
      [-6.4, 54.0],
      [-6.4, 77.0],
    ];
    for (const [px, pz] of postSpots) {
      mbIron.addLathe(
        px, 0.22, pz,
        [
          [0.26, 0.00],
          [0.24, 0.22],
          [0.16, 0.45],
          [0.12, 1.15],
          [0.17, 1.25],
          [0.08, 1.42],
          [0.065, 3.85],
          [0.14, 3.96],
          [0.05, 4.08],
        ],
        10,
        colIron,
        { groundY: 0.22, aoStrength: 0.30 }
      );
      mbGlow.addCylinder(px, 4.14, pz, 0.13, 0.19, 0.44, 6, colAmber, { groundY: 4.0, aoStrength: 0.05 });
      mbIron.addLathe(
        px, 4.58, pz,
        [
          [0.25, 0.00],
          [0.12, 0.16],
          [0.02, 0.36],
        ],
        6,
        colBrass,
        { groundY: 4.0, aoStrength: 0.16 }
      );
    }

    childNodes.push(scene.addNode({ name: "Corner_Lantern_Brackets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Root Node (Mexicaltzingo_Root)
  // =========================================================================
  scene.addNode({
    name: "Mexicaltzingo_Root",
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
    builderScript: "build_C18.mjs",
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
  console.log("Built C18:", JSON.stringify(stats));
}

buildC18();
