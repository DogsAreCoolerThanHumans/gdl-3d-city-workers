#!/usr/bin/env node
/**
 * Wave-3 Landmark Shard Builder: L28 — Panteon de Belen Mausoleo Central Neoclasico
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Contributor: agyr
 *
 * Architectural scope (92 x 26 x 78 m, centered at XZ = 0,0, grounded at Y = 0.000 m):
 *   - 1848 Romantic-Neoclassical cemetery museum by architect Manuel Gomez Ibarra.
 *   - Cemetery_Stone_Walkways: 92 x 78 m grounded stone base, axial processional walkways,
 *     octagonal central ritual plaza, and 4 landscaped Romantic garden quadrants.
 *   - Central_Mausoleum_Chapel: Elevated 22 x 22 m stone podium with 4 axial grand staircases,
 *     subterranean crypt portals, square neoclassical cella, and 20 fluted columns with pediments.
 *   - Stepped_Pyramid_Roof_Cross: Iconic 9-tier Egyptian-revival stepped cantera pyramid rising
 *     from Y = 13.85 m to the monumental Latin Cross & sunburst halo at Y = 25.68 m.
 *   - Perimeter_Arched_Niche_Galleries: Symmetrical North, West, and East semicircular cantera
 *     arcades (48 arches) sheltering 5-tier recessed burial niche walls (gavetas) and roof urns.
 *   - Triumphal_Entry_Arch_Gate: South boundary walls & neoclassical triumphal entry arch with
 *     paired fluted Doric columns, winged hourglass attic frieze, and triangular pediment.
 *   - Historic_Stone_Cenotaphs: 28 sculpted 19th-century obelisks, broken columns, draped urns,
 *     sarcophagi, baldachin tombs, and the historic Arbol del Vampiro stone tomb curb.
 *   - Cypress_And_Laurel_Groves: 20 tall columnar funerary cypress spires along the processional
 *     axes plus 6 spreading historic Laurel / Vampiro shade trees.
 *   - Wrought_Iron_Gate_And_Lamps: Double-leaf wrought-iron entry gates, tomb fences, and 16
 *     cast-iron cemetery lampposts & mausoleum faroles with warm golden-amber globes.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueRaw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueRaw.shards || []).find((s) => s.id === "L28");
if (!entry) {
  throw new Error("Shard L28 not found in WORK_QUEUE.json");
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
      mb.addVertex(x, y, z, nrmX, 1.0, nrmZ, x * 0.3, z * 0.3, colors[idx]);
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
 * Adds a classical triangular pediment spanning along local X rotated by yaw.
 */
function addTriangularPediment(mb, cx, y0, cz, width, height, depth, yaw, colFace, colTrim) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const hx = width * 0.5;
  const hz = depth * 0.5;
  const xform = (lx, ly, lz) => [
    cx + lx * cy + lz * sy,
    y0 + ly,
    cz - lx * sy + lz * cy,
  ];

  const fL = xform(-hx, 0, hz);
  const fR = xform(hx, 0, hz);
  const fT = xform(0, height, hz);
  const bL = xform(-hx, 0, -hz);
  const bR = xform(hx, 0, -hz);
  const bT = xform(0, height, -hz);

  // Tympanum front & back triangles
  mb.addFlatQuad(fL, fR, fT, fT, colFace, { groundY: y0 - 2.0 });
  mb.addFlatQuad(bR, bL, bT, bT, colFace, { groundY: y0 - 2.0 });
  // Raking cornice slopes (+X and -X) + bottom soffit
  mb.addFlatQuad(fT, fR, bR, bT, colTrim, { groundY: y0 - 2.0 });
  mb.addFlatQuad(fL, fT, bT, bL, colTrim, { groundY: y0 - 2.0 });
  mb.addFlatQuad(bL, bR, fR, fL, shadeColor(colTrim, 0.82), { groundY: y0 - 2.0 });
}

/**
 * Columnar Mediterranean funerary cypress tree (Cupressus sempervirens) anchored at (tx, y0, tz).
 */
function addColumnarCypress(mb, tx, y0, tz, height, baseR, trunkCol, foliageCol) {
  mb.addCylinder(tx, y0, tz, baseR * 0.34, baseR * 0.24, height * 0.18, 7, trunkCol, {
    groundY: y0,
  });
  // 5 overlapping tapered botanical foliage tiers creating an authentic ribbed cypress spire
  const tiers = 5;
  for (let k = 0; k < tiers; k++) {
    const t0 = k / tiers;
    const yStart = y0 + height * (0.12 + 0.78 * t0);
    const segH = height * (0.28 - 0.025 * k);
    const r0 = baseR * (1.0 - 0.58 * t0);
    const r1 = baseR * Math.max(0.08, 0.72 - 0.64 * t0);
    mb.addCylinder(tx, yStart, tz, r0, r1, segH, 10, shadeColor(foliageCol, 0.90 + 0.04 * k), {
      flutes: 7,
      fluteDepth: 0.11,
      rings: 2,
      groundY: y0,
      aoStrength: 0.28,
    });
  }
  mb.addLathe(
    tx, y0 + height * 0.88, tz,
    [[baseR * 0.22, 0], [baseR * 0.12, height * 0.07], [0.0, height * 0.12]],
    8,
    shadeColor(foliageCol, 1.06),
    { groundY: y0 }
  );
}

function buildL28() {
  const scene = new GltfSceneBuilder("L28_Panteon_De_Belen_Mausoleo");

  // Warm Zero-Blue Romantic-Neoclassical PBR Materials
  const matCanteraPale = scene.addMaterial("Cantera_Santa_Paula_Clara", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matCanteraWeathered = scene.addMaterial("Cantera_Historica_Patinada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.88,
  });
  const matCypress = scene.addMaterial("Cipres_Y_Laurel_Jardin", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matIronBronze = scene.addMaterial("Hierro_Forjado_Y_Bronce_1848", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.40,
  });
  const matAmberLamp = scene.addMaterial("Farol_Panteon_Ambar", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.24,
    emissiveFactor: [0.92, 0.56, 0.16],
  });

  // Palette from WORK_QUEUE.json: ["#D8C4A8", "#B59A78", "#8A745B", "#4A5E42", "#3A3530", "#E6B462"]
  const colCantera = hexToLinear("#D8C4A8");
  const colCanteraBright = hexToLinear("#E6D6BE");
  const colStoneWarm = hexToLinear("#B59A78");
  const colStoneWeathered = hexToLinear("#8A745B");
  const colStoneDeep = hexToLinear("#6B5844");
  const colCypress = hexToLinear("#4A5E42");
  const colLaurel = hexToLinear("#385A3F");
  const colIron = hexToLinear("#3A3530");
  const colGoldAmber = hexToLinear("#E6B462");
  const colBronze = hexToLinear("#9C763E");

  const childNodes = [];

  // =========================================================================
  // 1. Cemetery_Stone_Walkways (92 x 78 m grounded base + axial walkways & garden beds)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cemetery_Stone_Walkways");
    const mb = grp.addPrimitive(matCanteraWeathered, "cemetery_ground_and_axial_flagstones");

    // Full 92.0 x 78.0 m base ground slab strictly seated at Y = 0.000 m (X in [-46,+46], Z in [-39,+39])
    mb.addBox(0, 0.09, 0, 92.0, 0.18, 78.0, colStoneDeep, { groundY: 0.0, aoStrength: 0.22 });

    // Sculpted cemetery courtyard relief grid (X in [-41.0, +41.0], Z in [-33.5, +36.0])
    addReliefGrid(mb, -41.0, 41.0, -33.5, 36.0, 68, 58, (x, z, ix, iz) => {
      const distCenter = Math.hypot(x, z);
      const onAxisWalk = Math.abs(x) < 4.2 || Math.abs(z) < 3.8 || distCenter < 16.5;
      const onPerimWalk = Math.abs(x) > 36.5 || z < -29.2 || z > 32.0;
      const isWalk = onAxisWalk || onPerimWalk;
      const joint = ((ix + iz) % 2 === 0) ? 0.005 : -0.004;
      const y = (isWalk ? 0.23 : 0.19) + joint;
      const base = distCenter < 16.5
        ? colCantera
        : (isWalk ? colStoneWarm : shadeColor(colCypress, 0.68));
      return { y, rgba: shadeColor(base, 0.94 + 0.09 * ((ix * 5 + iz * 3) % 3) * 0.4) };
    });

    // Octagonal stone curb ring framing the central Mausoleum plaza (r = 16.6 m)
    mb.addRing(0, 0.18, 0, 16.1, 16.8, 0.12, 16, colCanteraBright, { groundY: 0.18 });

    // South exterior Calle Belen approach sidewalk (Z in [36.8, 38.9])
    mb.addBox(0, 0.12, 37.9, 91.8, 0.24, 2.1, colStoneWarm, { groundY: 0.0 });

    childNodes.push(scene.addNode({ name: "Cemetery_Stone_Walkways", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Central_Mausoleum_Chapel (Gomez Ibarra's elevated podium + 20-column peristyle chapel)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Central_Mausoleum_Chapel");
    const mbChapel = grp.addPrimitive(matCanteraPale, "mausoleum_podium_cella_and_20_columns");
    const mbDark = grp.addPrimitive(matCanteraWeathered, "crypt_portals_and_recessed_reliefs");

    // Monumental Square Crypt Podium (21.6 x 21.6 m, Y = 0.23 -> 3.35 m)
    mbChapel.addBox(0, 0.23 + 1.56, 0, 20.4, 3.12, 20.4, colStoneWarm, { groundY: 0.23, aoStrength: 0.36 });
    mbChapel.addCorniceProfile(0, 3.10, 0, 20.6, 0.36, null, colCanteraBright, {
      wrapRect: [20.4, 20.4],
      height: 0.30,
      groundY: 2.0,
    });

    // 4 Axial Ceremonial Grand Staircases (+Z, -Z, +X, -X) with cheek balustrades & crypt arches
    const stairDirs = [
      { dx: 0, dz: 1, yaw: 0 },
      { dx: 0, dz: -1, yaw: Math.PI },
      { dx: 1, dz: 0, yaw: Math.PI * 0.5 },
      { dx: -1, dz: 0, yaw: -Math.PI * 0.5 },
    ];
    for (const sd of stairDirs) {
      for (let st = 0; st < 8; st++) {
        const h = 3.12 * ((8 - st) / 8);
        const dist = 10.45 + st * 0.52;
        const sx = sd.dx * dist;
        const sz = sd.dz * dist;
        const wX = sd.dx === 0 ? 5.2 : 0.56;
        const dZ = sd.dz === 0 ? 5.2 : 0.56;
        mbChapel.addBox(sx, 0.23 + h * 0.5, sz, wX, h, dZ, colCantera, { groundY: 0.23, aoStrength: 0.30 });
      }
      // Flanking stair cheek walls & carved funerary urns at stair foot
      for (const side of [-2.95, 2.95]) {
        const cx = sd.dx * 12.4 + (sd.dz !== 0 ? side : 0);
        const cz = sd.dz * 12.4 + (sd.dx !== 0 ? side : 0);
        const cwX = sd.dx === 0 ? 0.62 : 4.4;
        const cdZ = sd.dz === 0 ? 0.62 : 4.4;
        mbDark.addBox(cx, 0.23 + 0.95, cz, cwX, 1.90, cdZ, colStoneWarm, { groundY: 0.23 });

        const ux = sd.dx * 14.3 + (sd.dz !== 0 ? side : 0);
        const uz = sd.dz * 14.3 + (sd.dx !== 0 ? side : 0);
        mbChapel.addLathe(
          ux, 1.45, uz,
          [[0.26, 0], [0.18, 0.16], [0.32, 0.42], [0.16, 0.68], [0.22, 0.78], [0.0, 0.92]],
          8,
          colCanteraBright,
          { groundY: 1.4 }
        );
      }
    }

    // Central Square Neoclassical Chapel Cella (12.4 x 12.4 m, Y = 3.35 -> 12.55 m)
    const podY = 3.35;
    mbChapel.addBox(0, podY + 4.60, 0, 12.4, 9.20, 12.4, colCantera, { groundY: podY, aoStrength: 0.34 });

    // 4 Arched Chapel Sanctuary Portals on the 4 faces of the cella
    for (const sd of stairDirs) {
      mbDark.addArch(sd.dx * 6.26, podY, sd.dz * 6.26, 3.6, 5.8, 0.48, 0.46, 12, colStoneWeathered, {
        yaw: sd.yaw,
        keystone: true,
        groundY: podY,
      });
    }

    // Peristyle Ring of 20 Fluted Neoclassical Columns (6x6 perimeter grid = 20 columns at +-8.4 m!)
    const colSpan = 16.8;
    const colStep = colSpan / 5;
    const colCoords = [];
    for (let i = 0; i <= 5; i++) {
      const u = -colSpan * 0.5 + i * colStep;
      colCoords.push([u, 8.4], [u, -8.4]);
      if (i > 0 && i < 5) {
        colCoords.push([-8.4, u], [8.4, u]);
      }
    }
    for (const [cx, cz] of colCoords) {
      mbChapel.addBox(cx, podY + 0.22, cz, 1.06, 0.44, 1.06, colStoneWarm, { groundY: podY });
      mbChapel.addLathe(
        cx, podY + 0.44, cz,
        [[0.48, 0], [0.50, 0.10], [0.40, 0.22], [0.43, 0.30], [0.37, 0.36]],
        12,
        colCanteraBright,
        { groundY: podY }
      );
      mbChapel.addCylinder(cx, podY + 0.80, cz, 0.37, 0.31, 6.85, 24, colCanteraBright, {
        flutes: 12,
        fluteDepth: 0.08,
        entasis: 0.02,
        rings: 3,
        capTop: false,
        capBottom: false,
        groundY: podY,
      });
      mbChapel.addLathe(
        cx, podY + 7.65, cz,
        [[0.31, 0], [0.38, 0.16], [0.48, 0.38], [0.52, 0.48]],
        12,
        colCanteraBright,
        { groundY: podY }
      );
      mbChapel.addBox(cx, podY + 8.21, cz, 1.04, 0.16, 1.04, colCanteraBright, { groundY: podY });
    }

    // Peristyle Coffered Ceiling Deck, Classical Entablature & 4 Axial Triangular Pediments (Y = 11.65 -> 13.92 m)
    mbChapel.addBox(0, 12.15, 0, 18.2, 0.96, 18.2, colCantera, { groundY: 10.0, aoStrength: 0.26 });
    mbChapel.addCorniceProfile(0, 12.60, 0, 18.4, 0.54, null, colCanteraBright, {
      wrapRect: [18.2, 18.2],
      height: 0.46,
      groundY: 11.0,
    });
    for (const sd of stairDirs) {
      addTriangularPediment(
        mbChapel,
        sd.dx * 8.85,
        13.06,
        sd.dz * 8.85,
        10.8,
        1.75,
        1.15,
        sd.yaw,
        colStoneWarm,
        colCanteraBright
      );
    }

    childNodes.push(scene.addNode({ name: "Central_Mausoleum_Chapel", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Stepped_Pyramid_Roof_Cross (9-tier Egyptian-revival pyramid + Cross rising to Y = 25.68 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Stepped_Pyramid_Roof_Cross");
    const mbPyr = grp.addPrimitive(matCanteraPale, "egyptian_revival_stepped_pyramid");
    const mbCross = grp.addPrimitive(matIronBronze, "sunburst_halo_and_bronze_accents");

    // Attic parapet drum + 4 corner funerary flame urns at base of pyramid (Y = 13.06 -> 14.30 m)
    mbPyr.addBox(0, 13.68, 0, 14.6, 1.24, 14.6, colStoneWarm, { groundY: 12.5 });
    for (const sx of [-6.8, 6.8]) {
      for (const sz of [-6.8, 6.8]) {
        mbPyr.addLathe(
          sx, 14.30, sz,
          [[0.46, 0], [0.34, 0.24], [0.54, 0.62], [0.26, 1.05], [0.34, 1.22], [0.12, 1.56], [0.0, 1.74]],
          10,
          colCanteraBright,
          { groundY: 13.5 }
        );
      }
    }

    // 9-Tier Stepped Cantera Pyramid (Y = 14.30 -> 22.22 m)
    const nTiers = 9;
    for (let t = 0; t < nTiers; t++) {
      const frac = t / nTiers;
      const w = 12.6 * (1.0 - 0.74 * frac);
      const y0 = 14.30 + t * 0.88;
      mbPyr.addBox(0, y0 + 0.44, 0, w, 0.88, w, t % 2 === 0 ? colCantera : colCanteraBright, {
        groundY: 14.0,
        aoStrength: 0.22,
      });
    }

    // Crowning Neoclassical Finial Pedestal + Sculpted Stone & Bronze Sunburst Cross (Y = 22.22 -> 25.68 m)
    mbPyr.addLathe(
      0, 22.22, 0,
      [[1.55, 0], [1.48, 0.34], [1.12, 0.56], [1.04, 1.24], [1.22, 1.38], [0.0, 1.42]],
      8,
      colCanteraBright,
      { phase: Math.PI / 4, groundY: 21.5 }
    );
    // Monumental Latin Cross (vertical shaft Y = 23.62 -> 25.68 m, crossbeam at Y = 24.95 m)
    mbPyr.addBox(0, 24.65, 0, 0.36, 2.06, 0.36, colCanteraBright, { groundY: 23.0 });
    mbPyr.addBox(0, 24.96, 0, 1.42, 0.34, 0.34, colCanteraBright, { groundY: 23.0 });
    // Golden-bronze radiant sunburst halo ring at cross intersection
    mbCross.addRing(0, 24.80, 0, 0.44, 0.56, 0.08, 12, colBronze, { groundY: 24.0 });
    for (let r = 0; r < 8; r++) {
      const a = (TAU * r) / 8;
      mbCross.addTube(
        [[0, 24.96, 0], [0.68 * Math.cos(a), 24.96 + 0.68 * Math.sin(a), 0]],
        0.025,
        5,
        colGoldAmber,
        { groundY: 24.0 }
      );
    }

    childNodes.push(scene.addNode({ name: "Stepped_Pyramid_Roof_Cross", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Perimeter_Arched_Niche_Galleries (Symmetrical West, North & East arcaded gaveta cloisters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Arched_Niche_Galleries");
    const mbGal = grp.addPrimitive(matCanteraPale, "perimeter_semicircular_arcades_and_urns");
    const mbNiche = grp.addPrimitive(matCanteraWeathered, "five_tier_burial_niche_walls_and_plaques");

    const galH = 6.40;
    const baseY = 0.22;

    // 3 Perimeter Gallery Wings: North (Z = -35.8), West (X = -42.8), East (X = +42.8)
    const wings = [
      // North Gallery spanning X in [-40.0, +40.0]
      { count: 16, bayW: 4.85, arcX: 0, arcZ: -33.4, wallX: 0, wallZ: -37.2, yaw: 0, axis: "x", roofW: 79.6, roofD: 5.2 },
      // West Gallery spanning Z in [-32.0, +32.0]
      { count: 13, bayW: 4.85, arcX: -40.4, arcZ: 0, wallX: -44.2, wallZ: 0, yaw: Math.PI * 0.5, axis: "z", roofW: 5.2, roofD: 65.0 },
      // East Gallery spanning Z in [-32.0, +32.0]
      { count: 13, bayW: 4.85, arcX: 40.4, arcZ: 0, wallX: 44.2, wallZ: 0, yaw: -Math.PI * 0.5, axis: "z", roofW: 5.2, roofD: 65.0 },
    ];

    for (const w of wings) {
      const span = w.count * w.bayW;

      // Solid outer cemetery backing masonry wall + gallery roof slab & parapet
      const bwX = w.axis === "x" ? span + 8.8 : 1.2;
      const bwZ = w.axis === "z" ? span + 9.2 : 1.2;
      mbNiche.addBox(w.wallX, baseY + (galH + 0.9) * 0.5, w.wallZ, bwX, galH + 0.9, bwZ, colStoneWarm, {
        groundY: baseY,
        aoStrength: 0.36,
      });
      const rMidX = (w.arcX + w.wallX) * 0.5;
      const rMidZ = (w.arcZ + w.wallZ) * 0.5;
      mbGal.addBox(rMidX, baseY + galH + 0.16, rMidZ, w.roofW, 0.32, w.roofD, colCantera, { groundY: 5.0 });

      // Semicircular Neoclassical Cantera Arcade facing inward toward the mausoleum
      mbGal.addArcadeRow(w.arcX, baseY, w.arcZ, w.count, w.bayW, galH, 0.64, 0.62, colCantera, {
        yaw: w.yaw,
        segs: 8,
        keystone: true,
        groundY: baseY,
      });

      // 5-tier recessed burial niche plaques (gavetas) inside each gallery bay + roof parapet urns
      for (let b = 0; b < w.count; b++) {
        const u = -span * 0.5 + (b + 0.5) * w.bayW;
        for (let tier = 0; tier < 4; tier++) {
          const ny = baseY + 0.95 + tier * 1.15;
          const nx = w.axis === "x" ? u : w.wallX - Math.sign(w.wallX) * 0.66;
          const nz = w.axis === "x" ? w.wallZ + 0.66 : u;
          const pwX = w.axis === "x" ? w.bayW * 0.78 : 0.12;
          const pdZ = w.axis === "z" ? w.bayW * 0.78 : 0.12;
          mbNiche.addBox(nx, ny, nz, pwX, 0.78, pdZ, tier % 2 === 0 ? colStoneWeathered : colCanteraBright, {
            groundY: baseY,
          });
        }
        // Roofline funerary urn finial above every 2nd arcade pier
        if (b % 2 === 0) {
          const ux = w.axis === "x" ? u - w.bayW * 0.5 : w.arcX;
          const uz = w.axis === "x" ? w.arcZ : u - w.bayW * 0.5;
          mbGal.addLathe(
            ux, baseY + galH + 0.32, uz,
            [[0.22, 0], [0.15, 0.16], [0.26, 0.38], [0.12, 0.64], [0.0, 0.80]],
            7,
            colCanteraBright,
            { groundY: 6.0 }
          );
        }
      }
    }

    // Corner square pavilion towers tying the North-West and North-East niche galleries together
    for (const sx of [-42.3, 42.3]) {
      mbGal.addBox(sx, baseY + 3.95, -35.3, 5.2, 7.90, 5.2, colCantera, { groundY: baseY, aoStrength: 0.34 });
      mbGal.addLathe(sx, baseY + 7.90, -35.3, [[2.4, 0], [1.8, 0.9], [0.6, 1.6], [0.0, 1.9]], 8, colStoneWarm, {
        phase: Math.PI / 8,
        groundY: 7.5,
      });
    }

    childNodes.push(scene.addNode({ name: "Perimeter_Arched_Niche_Galleries", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Triumphal_Entry_Arch_Gate (South Calle Belen facade & monumental triumphal gatehouse)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Triumphal_Entry_Arch_Gate");
    const mbGate = grp.addPrimitive(matCanteraPale, "triumphal_entry_arch_and_columns");
    const mbWall = grp.addPrimitive(matCanteraWeathered, "south_perimeter_cemetery_walls");

    const gz = 36.4;
    const baseY = 0.22;

    // South perimeter boundary walls flanking the central Triumphal Entry Gate
    for (const side of [-1, 1]) {
      mbWall.addBox(side * 26.8, baseY + 2.45, gz, 36.4, 4.90, 0.90, colStoneWarm, { groundY: baseY, aoStrength: 0.34 });
      mbGate.addBox(side * 26.8, baseY + 5.02, gz, 36.6, 0.26, 1.12, colCanteraBright, { groundY: 4.5 });
      // Rhythmic stone buttress piers & urn finials along south wall
      for (let p = 0; p < 5; p++) {
        const px = side * (11.5 + p * 7.6);
        mbGate.addBox(px, baseY + 2.60, gz, 0.86, 5.20, 1.24, colCantera, { groundY: baseY });
        mbGate.addLathe(px, baseY + 5.22, gz, [[0.24, 0], [0.16, 0.18], [0.28, 0.42], [0.0, 0.78]], 8, colCanteraBright, {
          groundY: 5.0,
        });
      }
    }

    // Monumental Central Triumphal Entry Arch (X in [-8.6, +8.6], Y = 0.22 -> 13.85 m)
    mbGate.addBox(-5.8, baseY + 4.30, gz, 4.8, 8.60, 2.2, colCantera, { groundY: baseY, aoStrength: 0.34 });
    mbGate.addBox(5.8, baseY + 4.30, gz, 4.8, 8.60, 2.2, colCantera, { groundY: baseY, aoStrength: 0.34 });
    mbGate.addArch(0, baseY, gz, 6.8, 7.80, 2.24, 0.76, 16, colStoneWarm, {
      keystone: true,
      groundY: baseY,
    });
    // Flanking pedestrian side niche arches
    for (const sx of [-5.8, 5.8]) {
      mbWall.addArch(sx, baseY, gz + 0.85, 2.3, 4.2, 0.65, 0.34, 10, colStoneWeathered, {
        keystone: true,
        groundY: baseY,
      });
    }

    // 4 Paired Engaged Fluted Doric Columns on South Street Front (+Z) & Courtyard Face (-Z)
    for (const zFace of [gz - 1.15, gz + 1.15]) {
      for (const cx of [-7.4, -3.9, 3.9, 7.4]) {
        mbGate.addBox(cx, baseY + 0.35, zFace, 0.92, 0.70, 0.92, colStoneWarm, { groundY: baseY });
        mbGate.addCylinder(cx, baseY + 0.70, zFace, 0.35, 0.30, 7.15, 20, colCanteraBright, {
          flutes: 10,
          rings: 3,
          capTop: false,
          capBottom: false,
          groundY: baseY,
        });
        mbGate.addBox(cx, baseY + 8.0, zFace, 0.90, 0.30, 0.90, colCanteraBright, { groundY: baseY });
      }
    }

    // Entablature, Attic Story with Winged Hourglass Relief, & Crowning Triangular Pediment (Y = 8.8 -> 13.85 m)
    mbGate.addCorniceProfile(0, 8.75, gz, 17.6, 0.52, null, colCanteraBright, {
      wrapRect: [16.8, 2.3],
      height: 0.44,
      groundY: 8.0,
    });
    mbGate.addBox(0, 10.15, gz, 14.2, 1.90, 1.90, colStoneWarm, { groundY: 8.5 });
    // Winged hourglass (Tempus Fugit) medallion relief on front attic
    mbGate.addCylinder(0, 10.15, gz + 0.98, 0.48, 0.48, 0.14, 12, colCanteraBright, { groundY: 9.0 });
    mbGate.addBox(-1.15, 10.15, gz + 0.98, 1.5, 0.32, 0.12, colCanteraBright, { groundY: 9.0 });
    mbGate.addBox(1.15, 10.15, gz + 0.98, 1.5, 0.32, 0.12, colCanteraBright, { groundY: 9.0 });

    addTriangularPediment(mbGate, 0, 11.10, gz, 14.8, 2.15, 2.15, 0, colCantera, colCanteraBright);
    // Central cross finial & side urns atop Triumphal Gate
    mbGate.addBox(0, 13.75, gz, 0.26, 1.15, 0.26, colCanteraBright, { groundY: 12.5 });
    mbGate.addBox(0, 13.92, gz, 0.78, 0.24, 0.24, colCanteraBright, { groundY: 12.5 });

    childNodes.push(scene.addNode({ name: "Triumphal_Entry_Arch_Gate", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Historic_Stone_Cenotaphs (28 Romantic & Neoclassical tombs, obelisks & broken columns)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Historic_Stone_Cenotaphs");
    const mbTomb = grp.addPrimitive(matCanteraPale, "sculpted_cenotaphs_obelisks_and_urns");
    const mbBase = grp.addPrimitive(matCanteraWeathered, "weathered_sarcophagi_and_vampiro_tomb");

    // 4 Cemetery Garden Quadrants around the central Mausoleum
    const quadrants = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    let idx = 0;
    for (const [qx, qz] of quadrants) {
      const localSpots = [
        [19.5, 11.5],
        [27.5, 10.5],
        [33.5, 12.0],
        [19.0, 21.0],
        [26.5, 20.0],
        [33.0, 21.5],
        [25.5, 27.0],
      ];
      for (const [lx, lz] of localSpots) {
        const tx = qx * lx;
        const tz = qz * lz;
        const style = idx % 4;
        idx++;

        // Stepped stone tomb base slab
        mbBase.addBox(tx, 0.34, tz, 2.20, 0.30, 1.50, colStoneWeathered, { groundY: 0.19, aoStrength: 0.34 });

        if (style === 0) {
          // Tall Neoclassical Funerary Obelisk Cenotaph
          mbTomb.addBox(tx, 0.92, tz, 1.16, 0.86, 1.16, colStoneWarm, { groundY: 0.25 });
          mbTomb.addLathe(
            tx, 1.35, tz,
            [[0.62, 0], [0.54, 0.20], [0.34, 3.10], [0.0, 3.65]],
            4,
            colCanteraBright,
            { phase: Math.PI / 4, groundY: 1.0 }
          );
        } else if (style === 1) {
          // Romantic Broken Fluted Column Cenotaph (symbol of life cut short)
          mbTomb.addBox(tx, 0.84, tz, 1.12, 0.72, 1.12, colCantera, { groundY: 0.25 });
          mbTomb.addCylinder(tx, 1.20, tz, 0.38, 0.34, 2.25, 16, colCanteraBright, {
            flutes: 8,
            rings: 2,
            groundY: 1.0,
          });
          mbTomb.addSphere(tx + 0.08, 3.48, tz, 0.32, 0.14, 0.30, 5, 7, colStoneWarm, { groundY: 2.5 });
        } else if (style === 2) {
          // Molded Sarcophagus Chest + Draped Funerary Urn
          mbBase.addBox(tx, 0.86, tz, 1.82, 0.74, 1.08, colStoneWarm, { groundY: 0.25 });
          mbTomb.addCorniceProfile(tx, 1.20, tz, 1.86, 0.18, null, colCanteraBright, {
            wrapRect: [1.82, 1.08],
            height: 0.18,
            groundY: 1.0,
          });
          mbTomb.addLathe(
            tx, 1.38, tz,
            [[0.26, 0], [0.18, 0.18], [0.36, 0.48], [0.20, 0.78], [0.28, 0.90], [0.0, 1.12]],
            10,
            colCanteraBright,
            { groundY: 1.2 }
          );
        } else {
          // Miniature 4-Column Neoclassical Canopy Baldachin Tomb
          for (const dx of [-0.68, 0.68]) {
            for (const dz of [-0.46, 0.46]) {
              mbTomb.addCylinder(tx + dx, 0.49, tz + dz, 0.11, 0.095, 1.85, 8, colCanteraBright, { groundY: 0.4 });
            }
          }
          mbTomb.addGabledRoof(tx, 2.34, tz, 1.66, 0.56, 1.24, colCantera, {
            overhang: 0.14,
            thickness: 0.14,
            groundY: 2.0,
          });
        }
      }
    }

    // Legendary "Tumba del Vampiro" curbed stone plot in Northwest quadrant (X = -13.5, Z = -19.5)
    mbBase.addBox(-13.5, 0.48, -19.5, 3.2, 0.58, 2.1, colStoneDeep, { groundY: 0.19, aoStrength: 0.38 });
    mbTomb.addRing(-13.5, 0.77, -19.5, 0.65, 1.05, 0.24, 8, colStoneWarm, { groundY: 0.7 });

    childNodes.push(scene.addNode({ name: "Historic_Stone_Cenotaphs", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Cypress_And_Laurel_Groves (20 columnar funerary cypresses + 6 spreading Laurel/Vampiro trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cypress_And_Laurel_Groves");
    const mbVeg = grp.addPrimitive(matCypress, "columnar_cypress_spires_and_laurel_trees");

    // 16 Columnar Mediterranean Cypresses lining the South, North, East & West axial walkways
    const cypressSpots = [
      [-5.6, 30.5, 14.8], [5.6, 30.5, 15.2],
      [-5.6, 22.0, 15.6], [5.6, 22.0, 14.9],
      [-5.6, -22.0, 15.4], [5.6, -22.0, 15.0],
      [-5.6, -28.5, 14.4], [5.6, -28.5, 14.7],
      [-21.5, -5.4, 14.6], [-21.5, 5.4, 15.1],
      [-31.5, -5.4, 14.2], [-31.5, 5.4, 14.8],
      [21.5, -5.4, 15.0], [21.5, 5.4, 14.5],
      [31.5, -5.4, 14.7], [31.5, 5.4, 14.3],
      // 4 Corner plaza guardian cypresses around the central Mausoleum
      [-14.8, -14.8, 16.2], [14.8, -14.8, 16.0],
      [-14.8, 14.8, 15.8], [14.8, 14.8, 16.1],
    ];
    for (const [cx, cz, ch] of cypressSpots) {
      addColumnarCypress(mbVeg, cx, 0.20, cz, ch, 1.38, colStoneDeep, colCypress);
    }

    // Legendary "Arbol del Vampiro" gnarled spreading tree growing directly out of the NW tomb!
    mbVeg.addTreeCluster(-13.5, 0.78, -19.5, 1, 0.5, 10.6, colIron, colLaurel, {
      seed: 1848,
      trunkSegs: 8,
      canopyLatSegs: 6,
      canopyLonSegs: 9,
      groundY: 0.78,
    });

    // 5 additional Romantic spreading Laurel shade trees in the cemetery quadrants
    const laurelSpots = [
      [13.8, -19.5, 9.6, 1850],
      [-13.8, 19.8, 9.4, 1852],
      [13.8, 19.8, 9.8, 1854],
      [-35.0, -25.5, 9.0, 1856],
      [35.0, -25.5, 9.2, 1858],
    ];
    for (const [lx, lz, lh, seed] of laurelSpots) {
      mbVeg.addTreeCluster(lx, 0.20, lz, 1, 0.5, lh, colStoneDeep, colLaurel, {
        seed,
        trunkSegs: 7,
        canopyLatSegs: 5,
        canopyLonSegs: 8,
        groundY: 0.20,
      });
    }

    childNodes.push(scene.addNode({ name: "Cypress_And_Laurel_Groves", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Wrought_Iron_Gate_And_Lamps (Triumphal iron gates, tomb enclosures & 16 warm cemetery lamps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wrought_Iron_Gate_And_Lamps");
    const mbIron = grp.addPrimitive(matIronBronze, "wrought_iron_entry_gates_and_lamp_posts");
    const mbGlow = grp.addPrimitive(matAmberLamp, "cemetery_farol_amber_globes");

    // Monumental Double-Leaf Wrought-Iron Entry Gate inside the South Triumphal Arch (Z = +36.4, X in [-2.6, +2.6])
    const gz = 36.4;
    for (const ry of [0.42, 2.45, 4.35]) {
      mbIron.addTube([[-2.62, ry, gz], [2.62, ry, gz]], 0.036, 5, colIron, { groundY: 0.22 });
    }
    for (let i = -11; i <= 11; i++) {
      const px = i * 0.23;
      const archCurve = 0.55 * Math.cos((px / 2.7) * Math.PI * 0.5);
      const h = 4.25 + archCurve;
      mbIron.addCylinder(px, 0.24, gz, 0.022, 0.022, h, 5, colIron, {
        capTop: false,
        capBottom: false,
        groundY: 0.22,
      });
      mbIron.addLathe(px, 0.24 + h, gz, [[0.018, 0], [0.052, 0.08], [0.005, 0.20]], 4, colBronze, {
        groundY: 4.0,
      });
    }
    // Wrought-iron enclosure around the Arbol del Vampiro tomb (-13.5, -19.5)
    for (const ry of [0.95, 1.65]) {
      mbIron.addTube(
        [
          [-15.2, ry, -20.7], [15.2 - 27.0, ry, -20.7],
          [-11.8, ry, -18.3], [-15.2, ry, -18.3], [-15.2, ry, -20.7],
        ],
        0.022,
        4,
        colIron,
        { groundY: 0.7 }
      );
    }
    for (let p = 0; p < 8; p++) {
      const px = -15.0 + (3.0 * p) / 7;
      for (const pz of [-20.7, -18.3]) {
        mbIron.addCylinder(px, 0.75, pz, 0.016, 0.016, 0.98, 4, colIron, { capTop: false, capBottom: false, groundY: 0.7 });
      }
    }

    // 14 Cast-Iron Neoclassical Cemetery Lampposts along the processional axes & Mausoleum stairs
    const lampSpots = [
      [-4.4, 38.0], [4.4, 38.0],
      [-4.4, 26.0], [4.4, 26.0],
      [-4.4, 17.2], [4.4, 17.2],
      [-4.4, -17.2], [4.4, -17.2],
      [-4.4, -25.5], [4.4, -25.5],
      [-17.2, -4.2], [-17.2, 4.2],
      [17.2, -4.2], [17.2, 4.2],
    ];
    for (const [lx, lz] of lampSpots) {
      mbIron.addLathe(
        lx, 0.22, lz,
        [
          [0.26, 0.00],
          [0.24, 0.22],
          [0.15, 0.48],
          [0.12, 1.18],
          [0.17, 1.28],
          [0.075, 1.45],
          [0.06, 3.65],
          [0.14, 3.78],
          [0.05, 3.90],
        ],
        9,
        colIron,
        { groundY: 0.22 }
      );
      mbGlow.addCylinder(lx, 3.96, lz, 0.13, 0.19, 0.42, 6, colGoldAmber, { groundY: 3.8, aoStrength: 0.04 });
      mbIron.addLathe(lx, 4.38, lz, [[0.24, 0], [0.11, 0.15], [0.02, 0.34]], 6, colBronze, { groundY: 3.8 });
    }

    childNodes.push(scene.addNode({ name: "Wrought_Iron_Gate_And_Lamps", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Root Node (PanteonBelen_Root)
  // =========================================================================
  scene.addNode({
    name: "PanteonBelen_Root",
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
    builderScript: "build_L28.mjs",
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
  console.log("Built L28:", JSON.stringify(stats));
}

buildL28();
