#!/usr/bin/env node
/**
 * Wave-3 Landmark Shard Builder: L46 — Museo Regional de Guadalajara Palacio Virreinal
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Contributor: agyr
 *
 * Architectural scope (68 x 20 x 62 m, centered at XZ = 0,0, grounded at Y = 0.000 m):
 *   - 1701 Baroque former Seminario de San Jose north of Catedral Metropolitana on Calle Liceo.
 *   - Liceo_Cantera_Sidewalk_Base: 68 x 62 m perimeter sidewalk apron, curbstones, bollards,
 *     stepped main portal threshold, open central patio flagstones, octagonal virreinal fountain,
 *     and 4 courtyard citrus garden beds.
 *   - Baroque_Carved_Main_Portal: Two-tier honey-cantera Baroque facade centerpiece rising to
 *     Y = 19.65 m with paired Solomonic spiral columns, studded cedar porton, choir balcony,
 *     San Jose saint niche, mixtilinear pediment crest, and obelisk pinnacles.
 *   - Two_Story_Cantera_Facades: 56 x 50 m four-wing ashlar palace enclosing the open central
 *     courtyard, giant-order pilasters, 26 ground windows with rejas, side portals, wrap cornice,
 *     and carved stone rainwater cannon gargoyles.
 *   - Broken_Pediment_Balconies: 25 rhythmic upper-story wrought-iron balconies with carved S-corbels,
 *     recessed cedar doors, spindle railings, and split Baroque broken pediments with central urns.
 *   - Corner_Sculpted_Niches: 4 diagonal 45-degree upper-corner Baroque saint niches with acanthus
 *     consoles, Solomonic colonnettes, sculpted figures, and scrolled stone canopies.
 *   - Interior_Cloister_Arcade_Ring: Two-story 4-sided interior courtyard arcade (48 stone arches,
 *     48 fluted Tuscan columns, upper stone balustrades, gallery walkways, and imperial staircase).
 *   - Roof_Parapet_And_Pinnacles: Terracotta azotea roof decks, paneled cantera parapets, 56 lathed
 *     Baroque urn pinnacles, and octagonal stair-hall cupola dome.
 *   - Colonial_Entry_Lanterns: Scrolled wall faroles, cloister pendant lanterns, and street lampposts.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueRaw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueRaw.shards || []).find((s) => s.id === "L46");
if (!entry) {
  throw new Error("Shard L46 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Vertex-shared indexed 3D relief grid for courtyard flagstones and sidewalk aprons.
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
      mb.addVertex(x, y, z, nrmX, 1.0, nrmZ, x * 0.4, z * 0.4, colors[idx]);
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
 * Baroque Solomonic (helical spiral) stone column anchored at (cx, y0, cz).
 */
function addSolomonicColumn(mb, cx, y0, cz, radius, height, turns, rgba, trimRgba) {
  // Molded pedestal & Attic torus base
  mb.addBox(cx, y0 + 0.24, cz, radius * 2.8, 0.48, radius * 2.8, shadeColor(rgba, 0.94), { groundY: y0 });
  mb.addLathe(
    cx, y0 + 0.48, cz,
    [
      [radius * 1.38, 0.00],
      [radius * 1.44, 0.10],
      [radius * 1.18, 0.22],
      [radius * 1.28, 0.30],
      [radius * 1.04, 0.38],
    ],
    10,
    trimRgba,
    { groundY: y0, aoStrength: 0.30 }
  );

  // Helical Solomonic shaft swept via addTube
  const shaftY0 = y0 + 0.86;
  const shaftH = height - 0.86 - 0.56;
  const steps = 15;
  const pts = [];
  const helixAmp = radius * 0.26;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * TAU * turns;
    const env = Math.sin(Math.PI * t);
    pts.push([
      cx + Math.cos(ang) * helixAmp * env,
      shaftY0 + shaftH * t,
      cz + Math.sin(ang) * helixAmp * env,
    ]);
  }
  mb.addTube(pts, radius * 0.96, 8, rgba, { groundY: y0, aoStrength: 0.28 });

  // Corinthian / Composite Baroque bell capital + abacus
  const capY = shaftY0 + shaftH;
  mb.addLathe(
    cx, capY, cz,
    [
      [radius * 0.95, 0.00],
      [radius * 1.12, 0.14],
      [radius * 1.26, 0.32],
      [radius * 1.45, 0.44],
      [radius * 1.38, 0.48],
    ],
    10,
    trimRgba,
    { groundY: y0, aoStrength: 0.20 }
  );
  mb.addBox(cx, capY + 0.52, cz, radius * 2.9, 0.12, radius * 2.9, trimRgba, { groundY: y0 });
}

/**
 * Adds a Baroque broken-pediment upper balcony oriented outward along unit normal (nx, nz) via yaw.
 */
function addBrokenPedimentBalcony(mbStone, mbIron, mbTimber, wx, wy, wz, yaw, colStone, colTrim, colIron, colBrass, colWood) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  // Local frame: +Z points outward from facade, +X runs horizontally along facade
  const xform = (lx, ly, lz) => [
    wx + lx * cy + lz * sy,
    wy + ly,
    wz - lx * sy + lz * cy,
  ];

  // 1. Carved S-volute stone corbel brackets beneath balcony slab
  for (const sx of [-0.82, 0.82]) {
    const c1 = xform(sx, -0.22, 0.34);
    mbStone.addBox(c1[0], c1[1], c1[2], 0.24, 0.30, 0.68, shadeColor(colStone, 0.92), { yaw, groundY: 5.5 });
    const scrollPts = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      scrollPts.push(xform(sx, -0.52 + 0.44 * t, 0.10 + 0.62 * Math.sin(Math.PI * 0.65 * t)));
    }
    mbStone.addTube(scrollPts, 0.095, 5, colTrim, { groundY: 5.5, aoStrength: 0.35 });
  }

  // 2. Molded honey-cantera balcony floor slab
  const slabP = xform(0, 0.0, 0.44);
  mbStone.addBox(slabP[0], slabP[1], slabP[2], 2.36, 0.18, 0.92, colTrim, { yaw, groundY: 6.0 });

  // 3. Recessed carved cedar French balcony doors + eared stone architrave jambs
  const doorP = xform(0, 1.48, -0.04);
  mbTimber.addBox(doorP[0], doorP[1], doorP[2], 1.42, 2.76, 0.14, colWood, { yaw, groundY: 6.0 });
  for (const px of [-0.34, 0.34]) {
    for (const py of [0.78, 2.04]) {
      const pan = xform(px, py, 0.04);
      mbTimber.addBox(pan[0], pan[1], pan[2], 0.50, 0.92, 0.05, shadeColor(colWood, 1.18), { yaw, groundY: 6.0 });
    }
  }
  for (const jx of [-0.84, 0.84]) {
    const jp = xform(jx, 1.48, 0.08);
    mbStone.addBox(jp[0], jp[1], jp[2], 0.26, 2.86, 0.22, colStone, { yaw, groundY: 6.0 });
    const ear = xform(jx * 1.12, 2.76, 0.09);
    mbStone.addBox(ear[0], ear[1], ear[2], 0.28, 0.34, 0.24, colTrim, { yaw, groundY: 6.0 });
  }
  const lintel = xform(0, 2.98, 0.12);
  mbStone.addBox(lintel[0], lintel[1], lintel[2], 2.18, 0.26, 0.28, colTrim, { yaw, groundY: 6.0 });

  // 4. Baroque Broken Pediment (Fronton Roto) + Central Carved Urn Finial
  for (const side of [-1, 1]) {
    // Split angled raking cornice wing
    const w0 = xform(side * 1.12, 3.12, 0.02);
    const w1 = xform(side * 1.12, 3.12, 0.34);
    const w2 = xform(side * 0.32, 3.58, 0.34);
    const w3 = xform(side * 0.32, 3.58, 0.02);
    const b0 = xform(side * 1.12, 2.96, 0.02);
    const b1 = xform(side * 1.12, 2.96, 0.30);
    const b2 = xform(side * 0.32, 3.38, 0.30);
    const b3 = xform(side * 0.32, 3.38, 0.02);
    if (side > 0) {
      mbStone.addFlatQuad(w3, w2, w1, w0, colTrim, { groundY: 8.0 });
      mbStone.addFlatQuad(b2, b1, w1, w2, colStone, { groundY: 8.0 });
      mbStone.addFlatQuad(b0, b1, b2, b3, shadeColor(colStone, 0.84), { groundY: 8.0 });
      mbStone.addFlatQuad(b3, b2, w2, w3, colStone, { groundY: 8.0 });
    } else {
      mbStone.addFlatQuad(w0, w1, w2, w3, colTrim, { groundY: 8.0 });
      mbStone.addFlatQuad(b1, b2, w2, w1, colStone, { groundY: 8.0 });
      mbStone.addFlatQuad(b3, b2, b1, b0, shadeColor(colStone, 0.84), { groundY: 8.0 });
      mbStone.addFlatQuad(b2, b3, w3, w2, colStone, { groundY: 8.0 });
    }
  }
  // Central Baroque finial urn rising through the broken pediment gap
  const urnBase = xform(0, 3.10, 0.16);
  mbStone.addLathe(
    urnBase[0], urnBase[1], urnBase[2],
    [
      [0.18, 0.00],
      [0.14, 0.14],
      [0.22, 0.30],
      [0.12, 0.48],
      [0.08, 0.58],
      [0.00, 0.68],
    ],
    6,
    colTrim,
    { groundY: 8.0, aoStrength: 0.20 }
  );

  // 5. Wrought-iron balcony railing, spindle balusters & brass corner finials
  const zOut = 0.84;
  const xL = -1.10;
  const xR = 1.10;
  const rTop = 1.04;
  const rBot = 0.14;
  mbIron.addTube(
    [xform(xL, rTop, 0.04), xform(xL, rTop, zOut), xform(xR, rTop, zOut), xform(xR, rTop, 0.04)],
    0.026,
    5,
    colIron,
    { groundY: 6.0 }
  );
  mbIron.addTube(
    [xform(xL, rBot, 0.04), xform(xL, rBot, zOut), xform(xR, rBot, zOut), xform(xR, rBot, 0.04)],
    0.020,
    4,
    colIron,
    { groundY: 6.0 }
  );
  const nBars = 5;
  for (let i = 0; i <= nBars; i++) {
    const bx = xL + ((xR - xL) * i) / nBars;
    const bp = xform(bx, rBot, zOut);
    mbIron.addCylinder(bp[0], bp[1], bp[2], 0.016, 0.016, rTop - rBot, 4, colIron, {
      capTop: false,
      capBottom: false,
      groundY: 6.0,
    });
  }
  for (const side of [-1, 1]) {
    const sp = xform(side * xR, rBot, zOut * 0.5);
    mbIron.addCylinder(sp[0], sp[1], sp[2], 0.016, 0.016, rTop - rBot, 4, colIron, {
      capTop: false,
      capBottom: false,
      groundY: 6.0,
    });
    const fin = xform(side * xR, rTop + 0.06, zOut);
    mbIron.addSphere(fin[0], fin[1], fin[2], 0.055, 0.055, 0.055, 4, 6, colBrass, { groundY: 6.0 });
  }
}

/**
 * Colonial wall-mounted hexagonal farol with S-scroll wrought-iron bracket.
 */
function addWallFarol(mbIron, mbGlow, wx, wy, wz, dirX, dirZ, colIron, colBrass, colAmber) {
  const len = Math.hypot(dirX, dirZ) || 1;
  const ux = dirX / len;
  const uz = dirZ / len;
  const reach = 0.74;
  const lx = wx + ux * reach;
  const lz = wz + uz * reach;

  mbIron.addBox(wx + ux * 0.04, wy, wz + uz * 0.04, 0.16, 0.52, 0.16, colIron, { groundY: 0.24 });
  const arm = [];
  const scroll = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const r = 0.04 + (reach - 0.04) * t;
    arm.push([wx + ux * r, wy + 0.05 * Math.sin(Math.PI * t), wz + uz * r]);
    scroll.push([wx + ux * (r * 0.85), wy - 0.28 * (1 - t) - 0.08 * Math.sin(Math.PI * t), wz + uz * (r * 0.85)]);
  }
  mbIron.addTube(arm, 0.024, 5, colIron, { groundY: 0.24 });
  mbIron.addTube(scroll, 0.018, 5, colBrass, { groundY: 0.24 });

  mbIron.addLathe(lx, wy - 0.10, lz, [[0.02, 0.0], [0.16, 0.12], [0.14, 0.16]], 6, colIron, { groundY: 0.24 });
  mbGlow.addCylinder(lx, wy + 0.06, lz, 0.13, 0.19, 0.40, 6, colAmber, { groundY: wy, aoStrength: 0.04 });
  mbIron.addLathe(lx, wy + 0.46, lz, [[0.24, 0.0], [0.12, 0.15], [0.02, 0.34]], 6, colBrass, { groundY: wy });
}

function buildL46() {
  const scene = new GltfSceneBuilder("L46_Museo_Regional_Guadalajara");

  // Warm Zero-Blue Virreinal PBR Materials
  const matCantera = scene.addMaterial("Cantera_Miel_Virreinal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Barroca_Labrada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matAzoteaTile = scene.addMaterial("Ladrillo_Azotea_Virreinal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.86,
  });
  const matCedar = scene.addMaterial("Cedro_Portones_Virreinales", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.66,
  });
  const matIronBrass = scene.addMaterial("Herreria_Y_Bronce_Palacio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.38,
  });
  const matGarden = scene.addMaterial("Naranjos_Claustro_Follaje", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matLanternGlow = scene.addMaterial("Farol_Virreinal_Ambar", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.94, 0.57, 0.16],
  });

  // Palette from WORK_QUEUE.json: ["#D9B892", "#C4976C", "#8A5E3B", "#4A3C31", "#E6B44C", "#2D6A4F"]
  const colHoney = hexToLinear("#D9B892");
  const colHoneyLight = hexToLinear("#E7CEAF");
  const colCarved = hexToLinear("#C4976C");
  const colCarvedDeep = hexToLinear("#A87B51");
  const colCedar = hexToLinear("#8A5E3B");
  const colPorton = hexToLinear("#4A3C31");
  const colOchreGold = hexToLinear("#E6B44C");
  const colFoliage = hexToLinear("#2D6A4F");
  const colFoliageLight = hexToLinear("#3B7A5B");
  const colIron = hexToLinear("#2C2926");
  const colBrass = hexToLinear("#C49245");
  const colAmber = hexToLinear("#FFB74D");
  const colPavement = hexToLinear("#CBB08E");
  const colAzotea = hexToLinear("#B6633E");

  const childNodes = [];

  // =========================================================================
  // 1. Liceo_Cantera_Sidewalk_Base (68 x 62 m grounded at Y = 0.000 m + Patio Fountain)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Liceo_Cantera_Sidewalk_Base");
    const mbStone = grp.addPrimitive(matCantera, "liceo_sidewalks_and_patio_flagstones");
    const mbGarden = grp.addPrimitive(matGarden, "cloister_citrus_garden_trees");

    // Full 68 x 62 m grounded base plinth strictly resting at Y = 0.000 m (X in [-34,+34], Z in [-31,+31])
    mbStone.addBox(0, 0.11, 0, 68.0, 0.22, 62.0, shadeColor(colPavement, 0.90), {
      groundY: 0.0,
      aoStrength: 0.22,
    });

    // Sculpted Calle Liceo principal front esplanade relief pavement (Z in [25.0, 30.9], X in [-33.8, 33.8])
    addReliefGrid(mbStone, -33.8, 33.8, 25.0, 30.9, 44, 8, (x, z, ix, iz) => {
      const joint = ((ix % 2 === 0) || (iz % 2 === 0)) ? -0.004 : 0.004;
      const inRunner = Math.abs(x) < 4.8;
      const base = inRunner ? colHoneyLight : colPavement;
      return { y: 0.235 + joint, rgba: shadeColor(base, 0.94 + 0.10 * ((ix + iz) % 3) * 0.35) };
    });
    // Rear sidewalk relief pavement (Z in [-30.9, -25.0])
    addReliefGrid(mbStone, -33.8, 33.8, -30.9, -25.0, 36, 6, (x, z, ix, iz) => {
      const joint = ((ix % 2 === 0) || (iz % 2 === 0)) ? -0.004 : 0.004;
      return { y: 0.232 + joint, rgba: shadeColor(colPavement, 0.94 + 0.08 * ((ix + iz) % 2)) };
    });

    // Perimeter beveled cantera curbstones & 24 turned street corner/curb bollards
    for (const sz of [-30.82, 30.82]) {
      mbStone.addBox(0, 0.15, sz, 67.8, 0.28, 0.34, colHoneyLight, { groundY: 0.0, aoStrength: 0.26 });
    }
    for (const sx of [-33.82, 33.82]) {
      mbStone.addBox(sx, 0.15, 0, 0.34, 0.28, 61.4, colHoneyLight, { groundY: 0.0, aoStrength: 0.26 });
    }
    for (let i = -5; i <= 5; i++) {
      const bx = i * 6.0;
      for (const bz of [-30.2, 30.2]) {
        mbStone.addLathe(
          bx, 0.22, bz,
          [[0.22, 0], [0.20, 0.18], [0.15, 0.56], [0.18, 0.65], [0.12, 0.78], [0.0, 0.84]],
          10,
          colHoneyLight,
          { groundY: 0.22, aoStrength: 0.28 }
        );
      }
    }

    // Stepped ceremonial threshold before main Baroque portal (Z = +25.0 -> +27.6)
    mbStone.addBox(0, 0.28, 26.2, 10.6, 0.12, 2.6, colHoneyLight, { groundY: 0.22 });
    mbStone.addBox(0, 0.36, 25.8, 9.2, 0.12, 1.8, colHoney, { groundY: 0.22 });

    // Central open cloister courtyard flagstone pavement (X in [-16.6, +16.6], Z in [-13.6, +13.6])
    addReliefGrid(mbStone, -16.6, 16.6, -13.6, 13.6, 30, 24, (x, z, ix, iz) => {
      const r = Math.hypot(x, z);
      const isAxisWalk = Math.abs(x) < 2.1 || Math.abs(z) < 2.1 || Math.abs(r - 4.6) < 0.75;
      const joint = ((ix + iz) % 2 === 0) ? 0.004 : -0.004;
      const base = isAxisWalk ? colHoneyLight : colCarved;
      return { y: 0.24 + joint, rgba: shadeColor(base, 0.93 + 0.10 * ((ix * 5 + iz * 3) % 4) * 0.25) };
    });

    // Monumental Octagonal Baroque Cloister Fountain at courtyard center (0, 0.24, 0)
    mbStone.addLathe(
      0, 0.24, 0,
      [
        [3.15, 0.00],
        [3.15, 0.22],
        [2.82, 0.26],
        [2.88, 0.78],
        [3.02, 0.88],
        [2.68, 0.92],
        [2.62, 0.36],
        [0.72, 0.36],
        [0.64, 1.32],
        [1.48, 1.62],
        [1.56, 1.74],
        [1.34, 1.76],
        [0.42, 1.50],
        [0.36, 2.34],
        [0.82, 2.56],
        [0.24, 2.64],
        [0.18, 3.18],
        [0.00, 3.34],
      ],
      8,
      colHoney,
      { phase: Math.PI / 8, groundY: 0.24, aoStrength: 0.30 }
    );

    // 4 carved stone courtyard planters with trimmed colonial orange trees (naranjos del claustro)
    for (const sx of [-8.2, 8.2]) {
      for (const sz of [-6.4, 6.4]) {
        mbStone.addRing(sx, 0.24, sz, 1.55, 1.95, 0.46, 8, colHoney, { groundY: 0.24, aoStrength: 0.32 });
        mbGarden.addTreeCluster(sx, 0.28, sz, 1, 0.4, 5.8, colPorton, colFoliage, {
          seed: Math.round((sx + 20) * 31 + (sz + 20) * 17),
          trunkSegs: 7,
          canopyLatSegs: 5,
          canopyLonSegs: 8,
          groundY: 0.28,
        });
        // Warm golden citrus accents in crown
        for (let c = 0; c < 4; c++) {
          const a = (TAU * c) / 4 + 0.4;
          mbGarden.addSphere(
            sx + 0.95 * Math.cos(a),
            4.25 + (c % 2) * 0.35,
            sz + 0.95 * Math.sin(a),
            0.14, 0.14, 0.14,
            4, 6,
            colOchreGold,
            { groundY: 2.0 }
          );
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Liceo_Cantera_Sidewalk_Base", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Baroque_Carved_Main_Portal (Two-tier 1701 Baroque frontispiece rising to Y = 19.65 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Baroque_Carved_Main_Portal");
    const mbStone = grp.addPrimitive(matCanteraCarved, "baroque_portal_stonework");
    const mbWood = grp.addPrimitive(matCedar, "virreinal_studded_cedar_porton");
    const mbIron = grp.addPrimitive(matIronBrass, "portal_bronze_bosses_and_balcony");

    const pz = 25.15; // Projects proudly from the Z = +25.00 principal Calle Liceo facade

    // Projecting Baroque frontispiece backing piers (Tier 1 + Tier 2 + Espadana Remate)
    mbStone.addBox(0, 0.36 + 6.70, pz + 0.22, 9.4, 13.40, 0.68, colHoney, { groundY: 0.24, aoStrength: 0.30 });

    // Tier 1: Grand Semicircular Molded Entry Archway (Y = 0.36 -> 6.10 m)
    mbStone.addArch(0, 0.36, pz + 0.64, 5.10, 5.65, 0.76, 0.58, 16, colCarved, {
      keystone: true,
      groundY: 0.36,
    });
    // Inner recessed arch molding
    mbStone.addArch(0, 0.36, pz + 0.44, 4.15, 5.15, 0.56, 0.36, 14, colHoneyLight, {
      keystone: true,
      groundY: 0.36,
    });

    // Massive carved virreinal cedarwood porton doors with postigo wicket & bronze studs
    mbWood.addBox(0, 0.36 + 2.45, pz + 0.16, 3.60, 4.90, 0.22, colPorton, { groundY: 0.36, aoStrength: 0.36 });
    for (const dx of [-0.90, 0.90]) {
      for (const dy of [1.10, 2.50, 3.80]) {
        mbWood.addBox(dx, 0.36 + dy, pz + 0.29, 1.24, 0.96, 0.06, colCedar, { groundY: 0.36 });
      }
    }
    for (let r = 0; r < 5; r++) {
      for (let c = -3; c <= 3; c++) {
        if (c === 0) continue;
        mbIron.addSphere(c * 0.48, 0.95 + r * 0.85, pz + 0.33, 0.045, 0.045, 0.035, 4, 6, colBrass, {
          groundY: 0.36,
        });
      }
    }

    // Paired Ground-Tier Baroque Solomonic Spiral Columns flanking main arch
    for (const cx of [-3.95, -2.85, 2.85, 3.95]) {
      addSolomonicColumn(mbStone, cx, 0.36, pz + 0.92, 0.32, 6.28, 3.5, colCarved, colHoneyLight);
    }

    // Richly profiled Tier-1 Baroque Entablature & Frieze (Y = 6.64 -> 7.36 m)
    mbStone.addBox(0, 6.92, pz + 0.78, 9.8, 0.56, 1.15, colCarved, { groundY: 5.0 });
    mbStone.addCorniceProfile(0, 7.12, pz + 0.72, 10.2, 0.64, null, colHoneyLight, {
      height: 0.44,
      zOffset: 0.35,
      groundY: 5.0,
    });

    // Tier 2: Ceremonial Choir Balcony Window + Paired Solomonic Columns (Y = 7.45 -> 13.55 m)
    mbStone.addBox(0, 7.46, pz + 1.08, 4.4, 0.22, 1.10, colHoneyLight, { groundY: 6.5 });
    mbWood.addBox(0, 9.45, pz + 0.36, 2.25, 3.65, 0.18, colCedar, { groundY: 7.4 });
    mbStone.addArch(0, 7.55, pz + 0.62, 3.15, 4.35, 0.48, 0.40, 14, colCarved, {
      keystone: true,
      groundY: 7.4,
    });
    // Wrought-iron ceremonial portal balcony railing
    mbIron.addTube(
      [[-2.05, 8.56, pz + 0.55], [-2.05, 8.56, pz + 1.54], [2.05, 8.56, pz + 1.54], [2.05, 8.56, pz + 0.55]],
      0.032,
      6,
      colIron,
      { groundY: 7.4 }
    );
    for (let i = -6; i <= 6; i++) {
      mbIron.addCylinder(i * 0.32, 7.56, pz + 1.54, 0.018, 0.018, 1.00, 5, colIron, {
        capTop: false,
        capBottom: false,
        groundY: 7.4,
      });
    }
    for (const cx of [-3.65, -2.55, 2.55, 3.65]) {
      addSolomonicColumn(mbStone, cx, 7.56, pz + 0.84, 0.27, 5.64, 3.0, colCarved, colHoneyLight);
    }
    mbStone.addCorniceProfile(0, 13.25, pz + 0.66, 9.8, 0.62, null, colHoneyLight, {
      height: 0.48,
      zOffset: 0.30,
      groundY: 11.0,
    });

    // Tier 3: Sculpted Mixtilinear Baroque Crown Crest (Remate Virreinal, Y = 13.70 -> 19.65 m)
    mbStone.addBox(0, 15.65, pz + 0.26, 7.2, 3.90, 0.74, colHoney, { groundY: 13.5 });
    mbStone.addBox(0, 18.05, pz + 0.26, 4.2, 1.40, 0.70, colCarved, { groundY: 13.5 });
    mbStone.addArch(0, 17.65, pz + 0.32, 3.8, 1.55, 0.82, 0.42, 14, colHoneyLight, {
      keystone: true,
      groundY: 15.0,
    });
    // Scrolled S-curve Baroque side volutes flanking the upper crest
    for (const side of [-1, 1]) {
      const volPts = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const x = side * (3.75 - 1.75 * t + 0.28 * Math.sin(TAU * t));
        const y = 13.85 + 3.95 * t;
        volPts.push([x, y, pz + 0.44]);
      }
      mbStone.addTube(volPts, 0.24, 8, colHoneyLight, { groundY: 13.5 });
      addSolomonicColumn(mbStone, side * 1.65, 13.80, pz + 0.70, 0.20, 3.45, 2.5, colCarved, colHoneyLight);
    }

    // Central San Jose saint niche + sculpted stone figure + virreinal coat-of-arms medallion
    mbStone.addArch(0, 14.15, pz + 0.64, 1.95, 2.75, 0.42, 0.28, 12, colCarvedDeep, {
      keystone: true,
      groundY: 14.0,
    });
    mbStone.addLathe(
      0, 14.28, pz + 0.56,
      [[0.28, 0], [0.24, 0.55], [0.30, 1.15], [0.16, 1.42], [0.0, 1.48]],
      10,
      colHoneyLight,
      { groundY: 14.0 }
    );
    mbStone.addSphere(0, 15.92, pz + 0.56, 0.16, 0.19, 0.16, 6, 8, colHoneyLight, { groundY: 14.0 });
    mbStone.addCylinder(0, 17.55, pz + 0.68, 0.52, 0.52, 0.18, 12, colOchreGold, {
      yaw: 0,
      groundY: 15.0,
    });

    // 5 Baroque obelisk & sphere pinnacles crowning the portal crest up to Y = 19.65 m
    const crestPins = [
      [-4.35, 13.75, 1.45],
      [-2.15, 17.65, 1.45],
      [0.00, 18.25, 1.40],
      [2.15, 17.65, 1.45],
      [4.35, 13.75, 1.45],
    ];
    for (const [px, py, ph] of crestPins) {
      mbStone.addLathe(
        px, py, pz + 0.42,
        [
          [0.26, 0.00],
          [0.22, 0.22],
          [0.28, 0.42],
          [0.14, ph * 0.78],
          [0.18, ph * 0.88],
          [0.00, ph],
        ],
        8,
        colHoneyLight,
        { groundY: 13.5 }
      );
    }

    childNodes.push(scene.addNode({ name: "Baroque_Carved_Main_Portal", mesh: grp.index }));
  }

  // Collect coordinates for upper broken-pediment balconies
  const balconySpots = [];

  // =========================================================================
  // 3. Two_Story_Cantera_Facades (56 x 50 m four-wing ashlar palace around open courtyard)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Two_Story_Cantera_Facades");
    const mbWall = grp.addPrimitive(matCantera, "two_story_ashlar_cantera_wings");
    const mbTrim = grp.addPrimitive(matCanteraCarved, "pilasters_cornices_windows_gargoyles");
    const mbWood = grp.addPrimitive(matCedar, "ground_window_shutters_and_side_doors");
    const mbIron = grp.addPrimitive(matIronBrass, "ground_window_wrought_iron_rejas");

    const wallH = 13.55;
    const baseY = 0.22;

    // 4 hollow palace masonry wings (outer 56 x 50 m, inner 39.6 x 33.6 m -> 8.2 m wing depth)
    // South / Principal Calle Liceo Wing (Z in [+16.8, +25.0], X in [-28.0, +28.0])
    mbWall.addBox(0, baseY + wallH * 0.5, 20.9, 56.0, wallH, 8.2, colHoney, { groundY: baseY, aoStrength: 0.34 });
    // North Wing (Z in [-25.0, -16.8], X in [-28.0, +28.0])
    mbWall.addBox(0, baseY + wallH * 0.5, -20.9, 56.0, wallH, 8.2, colHoney, { groundY: baseY, aoStrength: 0.34 });
    // West Wing (X in [-28.0, -19.8], Z in [-16.8, +16.8])
    mbWall.addBox(-23.9, baseY + wallH * 0.5, 0, 8.2, wallH, 33.6, colHoney, { groundY: baseY, aoStrength: 0.34 });
    // East Wing (X in [+19.8, +28.0], Z in [-16.8, +16.8])
    mbWall.addBox(23.9, baseY + wallH * 0.5, 0, 8.2, wallH, 33.6, colHoney, { groundY: baseY, aoStrength: 0.34 });

    // Molded ground plinth dado, mid-story belt cornice (Y = 6.85 m), and Baroque crown cornice (Y = 13.35 m)
    mbTrim.addCorniceProfile(0, baseY + 1.05, 0, 56.0, 0.24, null, colCarved, {
      wrapRect: [56.0, 50.0],
      height: 0.26,
      groundY: baseY,
    });
    mbTrim.addCorniceProfile(0, 6.75, 0, 56.0, 0.36, null, colHoneyLight, {
      wrapRect: [56.0, 50.0],
      height: 0.34,
      groundY: 4.0,
    });
    mbTrim.addCorniceProfile(0, 13.32, 0, 56.0, 0.58, null, colHoneyLight, {
      wrapRect: [56.0, 50.0],
      height: 0.48,
      groundY: 10.0,
    });

    // Helper to populate bays along each of the 4 exterior facades
    const addFacadeBays = (sideConfigs) => {
      for (const cfg of sideConfigs) {
        const { nBays, span, fixedCoord, axis, dirSign, yaw, hasCenterMainPortal, hasSecondaryPortal } = cfg;
        const step = span / nBays;

        for (let i = 0; i <= nBays; i++) {
          const u = -span * 0.5 + i * step;
          // Skip interior pilasters overlapping the central main portal on Z = +25.0
          if (hasCenterMainPortal && Math.abs(u) < 4.9) continue;
          const px = axis === "x" ? u : fixedCoord + dirSign * 0.14;
          const pz = axis === "x" ? fixedCoord + dirSign * 0.14 : u;

          // Giant-order vertical cantera pilaster
          mbTrim.addBox(px, baseY + wallH * 0.5, pz, 0.56, wallH - 0.3, 0.30, colCarved, {
            yaw,
            groundY: baseY,
            aoStrength: 0.32,
          });

          // Carved Baroque stone rainwater cannon gargoyle projecting below crown cornice
          if (i > 0 && i < nBays) {
            const gx = axis === "x" ? u : fixedCoord + dirSign * 0.55;
            const gz = axis === "x" ? fixedCoord + dirSign * 0.55 : u;
            mbTrim.addCylinder(gx, 13.15, gz, 0.12, 0.14, 0.22, 6, colCarvedDeep, { groundY: 10.0 });
            const spoutX = axis === "x" ? u : fixedCoord + dirSign * 0.92;
            const spoutZ = axis === "x" ? fixedCoord + dirSign * 0.92 : u;
            mbTrim.addTube([[gx, 13.24, gz], [spoutX, 13.18, spoutZ]], 0.085, 6, colHoneyLight, { groundY: 10.0 });
          }
        }

        for (let b = 0; b < nBays; b++) {
          const u = -span * 0.5 + (b + 0.5) * step;
          if (hasCenterMainPortal && Math.abs(u) < 5.0) continue;

          // Skip corner niche bays on upper floor if very close to corners, keep clean rhythm
          const wx = axis === "x" ? u : fixedCoord + dirSign * 0.05;
          const wz = axis === "x" ? fixedCoord + dirSign * 0.05 : u;

          const isSidePortal = hasSecondaryPortal && b === Math.floor(nBays / 2);
          if (isSidePortal) {
            const ax = axis === "x" ? u : fixedCoord + dirSign * 0.22;
            const az = axis === "x" ? fixedCoord + dirSign * 0.22 : u;
            mbTrim.addArch(ax, baseY, az, 3.60, 4.65, 0.48, 0.44, 12, colCarved, {
              yaw,
              keystone: true,
              groundY: baseY,
            });
            mbWood.addBox(wx, baseY + 2.05, wz, 2.55, 4.10, 0.18, colPorton, { yaw, groundY: baseY });
          } else {
            // Ground-floor tall colonial window with carved eared frame & wrought-iron reja
            const fx = axis === "x" ? u : fixedCoord + dirSign * 0.12;
            const fz = axis === "x" ? fixedCoord + dirSign * 0.12 : u;
            mbTrim.addBox(fx, 1.55, fz, 1.92, 0.20, 0.28, colHoneyLight, { yaw, groundY: baseY });
            mbTrim.addBox(fx, 4.65, fz, 2.06, 0.26, 0.30, colHoneyLight, { yaw, groundY: baseY });
            mbWood.addBox(wx, 3.10, wz, 1.44, 2.86, 0.14, colPorton, { yaw, groundY: baseY });
            for (const s of [-0.80, 0.80]) {
              const jx = axis === "x" ? u + s : fixedCoord + dirSign * 0.12;
              const jz = axis === "x" ? fixedCoord + dirSign * 0.12 : u + s;
              mbTrim.addBox(jx, 3.10, jz, 0.22, 2.94, 0.24, colCarved, { yaw, groundY: baseY });
            }
            // Wrought-iron window grille (reja virreinal)
            for (let r = -2; r <= 2; r++) {
              const rx = axis === "x" ? u + r * 0.30 : fixedCoord + dirSign * 0.24;
              const rz = axis === "x" ? fixedCoord + dirSign * 0.24 : u + r * 0.30;
              mbIron.addCylinder(rx, 1.65, rz, 0.018, 0.018, 2.88, 4, colIron, {
                capTop: false,
                capBottom: false,
                groundY: baseY,
              });
            }
          }

          // Register upper-story Broken Pediment Balcony at Y = 7.10 m (keep clear of 4 corner niches)
          if (Math.abs(u) < span * 0.5 - 3.0) {
            const bx = axis === "x" ? u : fixedCoord;
            const bz = axis === "x" ? fixedCoord : u;
            balconySpots.push({ x: bx, y: 7.10, z: bz, yaw });
          }
        }
      }
    };

    addFacadeBays([
      // Principal South/Front Calle Liceo Facade (+Z, yaw = 0)
      { nBays: 9, span: 52.0, fixedCoord: 25.0, axis: "x", dirSign: 1, yaw: 0, hasCenterMainPortal: true, hasSecondaryPortal: false },
      // Rear North Facade (-Z, yaw = Math.PI)
      { nBays: 9, span: 52.0, fixedCoord: -25.0, axis: "x", dirSign: -1, yaw: Math.PI, hasCenterMainPortal: false, hasSecondaryPortal: true },
      // East Facade (+X, yaw = Math.PI * 0.5)
      { nBays: 7, span: 44.0, fixedCoord: 28.0, axis: "z", dirSign: 1, yaw: Math.PI * 0.5, hasCenterMainPortal: false, hasSecondaryPortal: true },
      // West Facade (-X, yaw = -Math.PI * 0.5)
      { nBays: 7, span: 44.0, fixedCoord: -28.0, axis: "z", dirSign: -1, yaw: -Math.PI * 0.5, hasCenterMainPortal: false, hasSecondaryPortal: true },
    ]);

    childNodes.push(scene.addNode({ name: "Two_Story_Cantera_Facades", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Broken_Pediment_Balconies (Rhythmic upper-story wrought-iron balconies + split pediments)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Broken_Pediment_Balconies");
    const mbStone = grp.addPrimitive(matCanteraCarved, "broken_pediments_corbels_and_urns");
    const mbIron = grp.addPrimitive(matIronBrass, "balcony_wrought_iron_spindle_rails");
    const mbTimber = grp.addPrimitive(matCedar, "balcony_carved_cedar_french_doors");

    for (const b of balconySpots) {
      addBrokenPedimentBalcony(
        mbStone,
        mbIron,
        mbTimber,
        b.x,
        b.y,
        b.z,
        b.yaw,
        colCarved,
        colHoneyLight,
        colIron,
        colBrass,
        colCedar
      );
    }

    childNodes.push(scene.addNode({ name: "Broken_Pediment_Balconies", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Corner_Sculpted_Niches (4 diagonal 45-degree Baroque saint niches at palace corners)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Corner_Sculpted_Niches");
    const mbStone = grp.addPrimitive(matCanteraCarved, "corner_baroque_saint_niches");

    const corners = [
      { x: 27.85, z: 24.85, yaw: Math.PI * 0.25 },
      { x: -27.85, z: 24.85, yaw: -Math.PI * 0.25 },
      { x: 27.85, z: -24.85, yaw: Math.PI * 0.75 },
      { x: -27.85, z: -24.85, yaw: -Math.PI * 0.75 },
    ];

    for (const c of corners) {
      const cy = Math.cos(c.yaw);
      const sy = Math.sin(c.yaw);
      const xform = (lx, ly, lz) => [
        c.x + lx * cy + lz * sy,
        ly,
        c.z - lx * sy + lz * cy,
      ];

      // Rusticated corner chamfer pier & carved acanthus console corbel at Y = 7.2 -> 8.1 m
      const backP = xform(0, 10.1, 0.08);
      mbStone.addBox(backP[0], backP[1], backP[2], 2.15, 5.4, 0.55, colCarved, { yaw: c.yaw, groundY: 6.0 });

      const conP = xform(0, 7.25, 0.42);
      mbStone.addLathe(
        conP[0], conP[1], conP[2],
        [
          [0.12, 0.00],
          [0.34, 0.28],
          [0.54, 0.56],
          [0.78, 0.82],
          [0.84, 0.94],
        ],
        10,
        colHoneyLight,
        { groundY: 6.5, aoStrength: 0.30 }
      );

      // Pair of miniature Baroque Solomonic colonnettes flanking the diagonal saint niche
      for (const sx of [-0.72, 0.72]) {
        const colP = xform(sx, 8.20, 0.52);
        addSolomonicColumn(mbStone, colP[0], colP[1], colP[2], 0.16, 3.25, 2.5, colCarved, colHoneyLight);
      }

      // Shell-vaulted semicircular niche hood + sculpted stone saint statue silhouette
      const archP = xform(0, 8.25, 0.42);
      mbStone.addArch(archP[0], archP[1], archP[2], 1.48, 2.85, 0.46, 0.24, 12, colCarvedDeep, {
        yaw: c.yaw,
        keystone: true,
        groundY: 7.5,
      });

      const figP = xform(0, 8.32, 0.46);
      mbStone.addLathe(
        figP[0], figP[1], figP[2],
        [
          [0.26, 0.00],
          [0.22, 0.48],
          [0.28, 1.18],
          [0.24, 1.62],
          [0.13, 1.82],
          [0.00, 1.88],
        ],
        10,
        colHoneyLight,
        { groundY: 8.0, aoStrength: 0.24 }
      );
      const headP = xform(0, 10.35, 0.46);
      mbStone.addSphere(headP[0], headP[1], headP[2], 0.15, 0.18, 0.15, 6, 8, colHoneyLight, { groundY: 8.0 });

      // Mixtilinear scrolled stone canopy & pinnacle crown above corner niche (Y = 11.45 -> 13.30 m)
      const hoodP = xform(0, 11.65, 0.48);
      mbStone.addLathe(
        hoodP[0], hoodP[1], hoodP[2],
        [
          [0.92, 0.00],
          [0.96, 0.18],
          [0.64, 0.56],
          [0.34, 0.92],
          [0.14, 1.28],
          [0.00, 1.56],
        ],
        8,
        colHoneyLight,
        { groundY: 10.0, aoStrength: 0.20 }
      );
    }

    childNodes.push(scene.addNode({ name: "Corner_Sculpted_Niches", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Interior_Cloister_Arcade_Ring (Two-story 48-arch courtyard cloister + imperial stair)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Cloister_Arcade_Ring");
    const mbArc = grp.addPrimitive(matCantera, "cloister_two_story_arches_and_walkways");
    const mbCol = grp.addPrimitive(matCanteraCarved, "cloister_fluted_tuscan_columns_and_balustrade");

    // Gallery floor slabs (second-story cloister corridor deck at Y = 6.80 m & roof soffit at Y = 13.30 m)
    for (const slabY of [6.80, 13.30]) {
      mbArc.addBox(0, slabY, 18.3, 39.6, 0.34, 3.2, shadeColor(colHoney, 0.92), { groundY: 0.24 });
      mbArc.addBox(0, slabY, -18.3, 39.6, 0.34, 3.2, shadeColor(colHoney, 0.92), { groundY: 0.24 });
      mbArc.addBox(-18.3, slabY, 0, 3.2, 0.34, 30.4, shadeColor(colHoney, 0.92), { groundY: 0.24 });
      mbArc.addBox(18.3, slabY, 0, 3.2, 0.34, 30.4, shadeColor(colHoney, 0.92), { groundY: 0.24 });
    }

    const cloisterSides = [
      // North & South cloister galleries (7 bays along X in [-16.6, +16.6] at Z = +-13.7)
      { count: 7, bayW: 4.74, cx: 0, cz: 16.7, yaw: Math.PI, axis: "x" },
      { count: 7, bayW: 4.74, cx: 0, cz: -16.7, yaw: 0, axis: "x" },
      // East & West cloister galleries (5 bays along Z in [-11.85, +11.85] at X = +-16.7)
      { count: 5, bayW: 4.74, cx: -16.7, cz: 0, yaw: Math.PI * 0.5, axis: "z" },
      { count: 5, bayW: 4.74, cx: 16.7, cz: 0, yaw: -Math.PI * 0.5, axis: "z" },
    ];

    for (const side of cloisterSides) {
      const totalSpan = side.count * side.bayW;
      for (const floorIdx of [0, 1]) {
        const y0 = floorIdx === 0 ? 0.24 : 6.96;
        const levelH = floorIdx === 0 ? 6.56 : 6.34;
        const colH = 3.65;

        // Continuous molded arcade arches above Tuscan columns
        mbArc.addArcadeRow(
          side.cx,
          y0 + colH - 0.15,
          side.cz,
          side.count,
          side.bayW,
          levelH - colH + 0.15,
          0.62,
          0.54,
          colHoney,
          {
            yaw: side.yaw,
            plinth: false,
            segs: 7,
            keystone: true,
            groundY: y0,
          }
        );

        // Fluted Tuscan honey-cantera columns under each arcade springpoint
        for (let j = 0; j <= side.count; j++) {
          const u = -totalSpan * 0.5 + j * side.bayW;
          const colX = side.axis === "x" ? u : side.cx;
          const colZ = side.axis === "x" ? side.cz : u;

          mbCol.addBox(colX, y0 + 0.20, colZ, 0.78, 0.40, 0.78, colCarved, { groundY: y0 });
          mbCol.addCylinder(colX, y0 + 0.40, colZ, 0.29, 0.25, colH - 0.62, 12, colHoneyLight, {
            flutes: 6,
            fluteDepth: 0.065,
            rings: 2,
            capTop: false,
            capBottom: false,
            groundY: y0,
          });
          mbCol.addBox(colX, y0 + colH - 0.12, colZ, 0.74, 0.22, 0.74, colHoneyLight, { groundY: y0 });
        }

        // Upper-story turned cantera gallery balustrades spanning each arch bay
        if (floorIdx === 1) {
          for (let b = 0; b < side.count; b++) {
            const uCenter = -totalSpan * 0.5 + (b + 0.5) * side.bayW;
            const bx = side.axis === "x" ? uCenter : side.cx;
            const bz = side.axis === "x" ? side.cz : uCenter;
            mbCol.addBox(bx, y0 + 0.96, bz, side.bayW - 0.72, 0.14, 0.34, colHoneyLight, {
              yaw: side.yaw,
              groundY: y0,
            });
            for (let k = -1; k <= 1; k++) {
              const ku = uCenter + k * 1.05;
              const px = side.axis === "x" ? ku : side.cx;
              const pz = side.axis === "x" ? side.cz : ku;
              mbCol.addLathe(
                px, y0 + 0.05, pz,
                [[0.10, 0], [0.07, 0.18], [0.13, 0.46], [0.06, 0.74], [0.10, 0.88]],
                6,
                colCarved,
                { groundY: y0 }
              );
            }
          }
        }
      }
    }

    // Monumental Baroque Imperial Stone Staircase visible in Northeast cloister gallery (X in [14..19], Z in [-19..-14])
    for (let st = 0; st < 14; st++) {
      const sy = 0.24 + (st + 0.5) * 0.46;
      const sz = -13.5 - st * 0.42;
      mbArc.addBox(18.2, sy * 0.5 + 0.12, sz, 2.8, sy, 0.46, colHoneyLight, { groundY: 0.24 });
    }

    childNodes.push(scene.addNode({ name: "Interior_Cloister_Arcade_Ring", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Parapet_And_Pinnacles (Azotea decks, pretiles, 56 Baroque pinnacles & cupola dome)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Parapet_And_Pinnacles");
    const mbAzotea = grp.addPrimitive(matAzoteaTile, "virreinal_terracotta_azotea_decks");
    const mbParapet = grp.addPrimitive(matCanteraCarved, "roof_parapets_pinnacles_and_cupola");

    const roofY = 13.78;
    // Terracotta-brick waterproofed azotea roof decks across all 4 wings
    mbAzotea.addBox(0, roofY + 0.08, 20.9, 55.4, 0.16, 7.8, colAzotea, { groundY: 13.0 });
    mbAzotea.addBox(0, roofY + 0.08, -20.9, 55.4, 0.16, 7.8, colAzotea, { groundY: 13.0 });
    mbAzotea.addBox(-23.9, roofY + 0.08, 0, 7.8, 0.16, 33.8, colAzotea, { groundY: 13.0 });
    mbAzotea.addBox(23.9, roofY + 0.08, 0, 7.8, 0.16, 33.8, colAzotea, { groundY: 13.0 });

    // Outer street perimeter stone parapets (Y = 13.80 -> 15.02 m, paused at main portal crest)
    mbParapet.addBox(-16.5, 14.42, 24.75, 23.0, 1.24, 0.48, colHoney, { groundY: 13.5 });
    mbParapet.addBox(16.5, 14.42, 24.75, 23.0, 1.24, 0.48, colHoney, { groundY: 13.5 });
    mbParapet.addBox(0, 14.42, -24.75, 56.0, 1.24, 0.48, colHoney, { groundY: 13.5 });
    mbParapet.addBox(-27.75, 14.42, 0, 0.48, 1.24, 49.2, colHoney, { groundY: 13.5 });
    mbParapet.addBox(27.75, 14.42, 0, 0.48, 1.24, 49.2, colHoney, { groundY: 13.5 });

    // Inner cloister courtyard parapet rim (Y = 13.48 -> 14.46 m)
    mbParapet.addBox(0, 13.96, 16.75, 33.9, 0.96, 0.44, colHoney, { groundY: 13.0 });
    mbParapet.addBox(0, 13.96, -16.75, 33.9, 0.96, 0.44, colHoney, { groundY: 13.0 });
    mbParapet.addBox(-16.75, 13.96, 0, 0.44, 0.96, 33.1, colHoney, { groundY: 13.0 });
    mbParapet.addBox(16.75, 13.96, 0, 0.44, 0.96, 33.1, colHoney, { groundY: 13.0 });

    // Helper for carved Baroque roof almena / pinnacle (stepped base + urn + pyramidal sphere finial)
    const addPinnacle = (px, py, pz, scale = 1.0) => {
      mbParapet.addBox(px, py + 0.14 * scale, pz, 0.56 * scale, 0.28 * scale, 0.56 * scale, colCarved, {
        groundY: 13.5,
      });
      mbParapet.addLathe(
        px, py + 0.28 * scale, pz,
        [
          [0.24 * scale, 0.00],
          [0.16 * scale, 0.18 * scale],
          [0.28 * scale, 0.42 * scale],
          [0.14 * scale, 0.72 * scale],
          [0.20 * scale, 0.86 * scale],
          [0.08 * scale, 1.16 * scale],
          [0.13 * scale, 1.28 * scale],
          [0.00, 1.42 * scale],
        ],
        8,
        colHoneyLight,
        { groundY: 13.5, aoStrength: 0.18 }
      );
    };

    // 36 Outer perimeter roof pinnacles aligned with facade pilasters
    for (let i = 0; i <= 9; i++) {
      const x = -26.0 + (52.0 * i) / 9;
      addPinnacle(x, 15.04, -24.75, 1.0);
      if (Math.abs(x) > 5.0) {
        addPinnacle(x, 15.04, 24.75, 1.0);
      }
    }
    for (let i = 1; i < 7; i++) {
      const z = -22.0 + (44.0 * i) / 7;
      addPinnacle(-27.75, 15.04, z, 1.0);
      addPinnacle(27.75, 15.04, z, 1.0);
    }
    // 4 Grand corner turret pinnacles
    for (const sx of [-27.75, 27.75]) {
      for (const sz of [-24.75, 24.75]) {
        addPinnacle(sx, 15.04, sz, 1.28);
      }
    }

    // 20 Inner cloister rim pinnacles framing the courtyard skyline
    for (let i = 0; i <= 7; i++) {
      const x = -16.6 + (33.2 * i) / 7;
      addPinnacle(x, 14.44, 16.75, 0.82);
      addPinnacle(x, 14.44, -16.75, 0.82);
    }
    for (let i = 1; i < 5; i++) {
      const z = -11.85 + (23.7 * i) / 5;
      addPinnacle(-16.75, 14.44, z, 0.82);
      addPinnacle(16.75, 14.44, z, 0.82);
    }

    // Monumental Stair-Hall Octagonal Baroque Cupola Dome at Northeast corner (X = 21.5, Z = -19.5, Y = 13.86 -> 18.55 m)
    const dx = 21.5;
    const dz = -19.5;
    mbParapet.addCylinder(dx, 13.86, dz, 3.35, 3.35, 1.55, 8, colHoney, {
      phase: Math.PI / 8,
      groundY: 13.8,
    });
    mbParapet.addLathe(
      dx, 15.41, dz,
      [
        [3.48, 0.00],
        [3.32, 0.22],
        [2.95, 0.92],
        [2.15, 1.65],
        [1.08, 2.16],
        [0.72, 2.26],
        [0.68, 2.78],
        [0.32, 3.04],
        [0.00, 3.22],
      ],
      16,
      colAzotea,
      { groundY: 14.0, aoStrength: 0.22 }
    );
    // 8 stone dome ribs
    for (let r = 0; r < 8; r++) {
      const a = (TAU * r) / 8 + Math.PI / 8;
      const ribPts = [];
      for (let s = 0; s <= 5; s++) {
        const t = s / 5;
        const rad = 3.34 * Math.cos(t * Math.PI * 0.44);
        const ry = 15.44 + 2.24 * Math.sin(t * Math.PI * 0.5);
        ribPts.push([dx + rad * Math.cos(a), ry, dz + rad * Math.sin(a)]);
      }
      mbParapet.addTube(ribPts, 0.11, 5, colHoneyLight, { groundY: 14.0 });
    }

    childNodes.push(scene.addNode({ name: "Roof_Parapet_And_Pinnacles", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Colonial_Entry_Lanterns (Portal wall faroles, cloister pendants & Liceo lampposts)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Colonial_Entry_Lanterns");
    const mbIron = grp.addPrimitive(matIronBrass, "virreinal_farol_brackets_and_posts");
    const mbGlow = grp.addPrimitive(matLanternGlow, "virreinal_farol_amber_cores");

    // Flanking the Baroque Main Portal & Side Portals
    addWallFarol(mbIron, mbGlow, -4.55, 4.45, 25.45, 0, 1, colIron, colBrass, colAmber);
    addWallFarol(mbIron, mbGlow, 4.55, 4.45, 25.45, 0, 1, colIron, colBrass, colAmber);
    addWallFarol(mbIron, mbGlow, -14.8, 4.45, 25.05, 0, 1, colIron, colBrass, colAmber);
    addWallFarol(mbIron, mbGlow, 14.8, 4.45, 25.05, 0, 1, colIron, colBrass, colAmber);
    addWallFarol(mbIron, mbGlow, -3.2, 4.45, -25.05, 0, -1, colIron, colBrass, colAmber);
    addWallFarol(mbIron, mbGlow, 3.2, 4.45, -25.05, 0, -1, colIron, colBrass, colAmber);
    addWallFarol(mbIron, mbGlow, 28.05, 4.45, -3.2, 1, 0, colIron, colBrass, colAmber);
    addWallFarol(mbIron, mbGlow, 28.05, 4.45, 3.2, 1, 0, colIron, colBrass, colAmber);
    addWallFarol(mbIron, mbGlow, -28.05, 4.45, -3.2, -1, 0, colIron, colBrass, colAmber);
    addWallFarol(mbIron, mbGlow, -28.05, 4.45, 3.2, -1, 0, colIron, colBrass, colAmber);

    // 4 Corner diagonal lanterns beneath the 4 Corner Sculpted Niches
    addWallFarol(mbIron, mbGlow, 27.95, 5.20, 24.95, 1, 1, colIron, colBrass, colAmber);
    addWallFarol(mbIron, mbGlow, -27.95, 5.20, 24.95, -1, 1, colIron, colBrass, colAmber);
    addWallFarol(mbIron, mbGlow, 27.95, 5.20, -24.95, 1, -1, colIron, colBrass, colAmber);
    addWallFarol(mbIron, mbGlow, -27.95, 5.20, -24.95, -1, -1, colIron, colBrass, colAmber);

    // 8 Suspended hexagonal pendant faroles inside the ground-floor cloister arcade
    const pendantSpots = [
      [-9.5, 18.2], [0, 18.2], [9.5, 18.2],
      [-9.5, -18.2], [0, -18.2], [9.5, -18.2],
      [-18.2, 0], [18.2, 0],
    ];
    for (const [px, pz] of pendantSpots) {
      mbIron.addCylinder(px, 5.45, pz, 0.018, 0.018, 1.35, 4, colIron, { capTop: false, capBottom: false, groundY: 4.5 });
      mbGlow.addCylinder(px, 5.02, pz, 0.13, 0.17, 0.36, 6, colAmber, { groundY: 4.5, aoStrength: 0.04 });
      mbIron.addLathe(px, 5.38, pz, [[0.21, 0], [0.10, 0.12], [0.02, 0.24]], 6, colBrass, { groundY: 4.5 });
    }

    // 8 Cast-iron fluted colonial lampposts along Calle Liceo & side plazas
    const streetPosts = [
      [-24.0, 29.2], [-9.5, 29.2], [9.5, 29.2], [24.0, 29.2],
      [-24.0, -29.2], [24.0, -29.2], [-32.2, 0.0], [32.2, 0.0],
    ];
    for (const [lx, lz] of streetPosts) {
      mbIron.addLathe(
        lx, 0.22, lz,
        [
          [0.28, 0.00],
          [0.25, 0.24],
          [0.16, 0.50],
          [0.13, 1.25],
          [0.18, 1.36],
          [0.08, 1.52],
          [0.065, 4.10],
          [0.15, 4.22],
          [0.05, 4.35],
        ],
        10,
        colIron,
        { groundY: 0.22, aoStrength: 0.30 }
      );
      mbGlow.addCylinder(lx, 4.42, lz, 0.14, 0.20, 0.46, 6, colAmber, { groundY: 4.2, aoStrength: 0.04 });
      mbIron.addLathe(lx, 4.88, lz, [[0.26, 0], [0.12, 0.16], [0.02, 0.38]], 6, colBrass, { groundY: 4.2 });
    }

    childNodes.push(scene.addNode({ name: "Colonial_Entry_Lanterns", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Root Node (MuseoRegional_Root)
  // =========================================================================
  scene.addNode({
    name: "MuseoRegional_Root",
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
    builderScript: "build_L46.mjs",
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
  console.log("Built L46:", JSON.stringify(stats));
}

buildL46();
