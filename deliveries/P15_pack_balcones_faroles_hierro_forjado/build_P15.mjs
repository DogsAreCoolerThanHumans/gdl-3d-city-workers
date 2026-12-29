#!/usr/bin/env node
/**
 * Wave-3 Props Kitbash Shard Builder: P15 — Pack Balcones y Faroles Hierro Forjado Colonial
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Contributor: agyr
 *
 * Architectural scope (16 x 5.5 x 10 m, centered at XZ = 0,0, grounded at Y = 0.000 m):
 *   - Showcase_Cantera_Plinth: 16.0 x 10.0 m stepped cantera exhibition base (Y = 0.000 -> 0.24 m),
 *     flagstone tile relief, 3-bay colonial facade wall (Y -> 5.42 m), and 2 flanking mid-court
 *     display pavilions framing a central architectural promenade.
 *   - Projecting_Scroll_Balconies: 3 distinct projecting colonial & Porfirian wrought-iron
 *     balconies (Turned Spindle Virreinal, Bowed Belly Barroco Panzon, Colonia Americana Lyre-Scroll).
 *   - Juliet_Wrought_Iron_Balconies: 3 distinct Juliet antepecho balconies (Radial Fan, Faceted
 *     Hexagonal Lattice, Curved Basket Volute).
 *   - Carved_Stone_Corbel_Brackets: Honey-cantera S-volute & acanthus corbels supporting all
 *     balconies plus 2 standalone hero kitbash corbel pairs on central inspection pedestals.
 *   - Ornate_Window_Herreria_Grilles: 4 distinct wrought-iron S-scroll & pecho-de-paloma window
 *     grilles mounted across the showcase window bays.
 *   - Hexagonal_Wall_And_Post_Faroles: 8 distinct styles of hexagonal brass-and-iron faroles
 *     (4 street/courtyard post styles + 4 wall/corner/pendant/sconce styles) with warm amber cores.
 *   - Carved_Timber_Shutter_Pairs: Carved cedar/walnut French doors and folding louvered/paneled
 *     shutter pairs with brass hardware & iron hinge straps across all 10 openings.
 *   - Terracotta_Balcony_Pots: Lathed Tlaquepaque terracotta flowerpots in iron rail rings and on
 *     plinth corners with lush warm-green geranium foliage & marigold/terracotta blooms.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueRaw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueRaw.shards || []).find((s) => s.id === "P15");
if (!entry) {
  throw new Error("Shard P15 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Vertex-shared indexed 3D relief grid for the 16 x 10 m exhibition stone plinth deck.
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
      mb.addVertex(x, y, z, nrmX, 1.0, nrmZ, x * 0.5, z * 0.5, colors[idx]);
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
 * Generates a planar wrought-iron S-scroll or C-scroll polyline in XY at fixed Z (or offset fn).
 */
function addIronScrollXY(mb, cx, cy, cz, rx, ry, aStart, aEnd, steps, radius, segs, rgba, spiral = 0.25) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = aStart + (aEnd - aStart) * t;
    const scale = 1.0 - spiral * t;
    pts.push([
      cx + rx * scale * Math.cos(a),
      cy + ry * scale * Math.sin(a),
      cz,
    ]);
  }
  mb.addTube(pts, radius, segs, rgba, { groundY: 0.24, aoStrength: 0.22 });
}

/**
 * Detailed hexagonal brass-and-iron lantern head centered at (lx, baseY, lz).
 */
function addHexFarolHead(mbIron, mbGlow, lx, baseY, lz, scale, colIron, colBrass, colAmber) {
  const s = scale;
  // Lower hexagonal saucer & drop finial
  mbIron.addLathe(
    lx, baseY - 0.16 * s, lz,
    [
      [0.015 * s, 0.00],
      [0.065 * s, 0.08 * s],
      [0.17 * s, 0.14 * s],
      [0.15 * s, 0.18 * s],
    ],
    6,
    colBrass,
    { groundY: 0.24, aoStrength: 0.18 }
  );

  // Glowing hexagonal tapered amber glass chamber
  mbGlow.addCylinder(lx, baseY + 0.02 * s, lz, 0.14 * s, 0.21 * s, 0.44 * s, 6, colAmber, {
    groundY: baseY,
    aoStrength: 0.04,
  });

  // 6 forged corner mullions + filigree scroll ears at each hexagonal corner
  for (let k = 0; k < 6; k++) {
    const a = (TAU * k) / 6;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    mbIron.addTube(
      [
        [lx + 0.148 * s * ca, baseY + 0.01 * s, lz + 0.148 * s * sa],
        [lx + 0.218 * s * ca, baseY + 0.46 * s, lz + 0.218 * s * sa],
      ],
      0.014 * s,
      6,
      colIron,
      { groundY: baseY, aoStrength: 0.16 }
    );
    // Decorative brass filigree corner scroll ear at lantern eave
    const earPts = [];
    for (let e = 0; e <= 5; e++) {
      const t = e / 5;
      const rad = (0.22 + 0.07 * Math.sin(Math.PI * t)) * s;
      const ey = baseY + (0.42 + 0.11 * t) * s;
      earPts.push([lx + rad * ca, ey, lz + rad * sa]);
    }
    mbIron.addTube(earPts, 0.011 * s, 5, colBrass, { groundY: baseY, aoStrength: 0.14 });
  }

  // Stepped hexagonal pagoda dome + smoke vent + brass spire finial
  mbIron.addLathe(
    lx, baseY + 0.45 * s, lz,
    [
      [0.27 * s, 0.00],
      [0.24 * s, 0.05 * s],
      [0.13 * s, 0.18 * s],
      [0.15 * s, 0.22 * s],
      [0.07 * s, 0.31 * s],
      [0.016 * s, 0.44 * s],
    ],
    6,
    colIron,
    { groundY: baseY, aoStrength: 0.16 }
  );
  mbIron.addSphere(lx, baseY + 0.90 * s, lz, 0.032 * s, 0.042 * s, 0.032 * s, 6, 8, colBrass, {
    groundY: baseY,
  });
}

/**
 * Sculpted S-volute honey-cantera corbel bracket projecting in +Z from wall (wx, wy, wz).
 */
function addCarvedCorbel(mbStone, wx, wy, wz, widthX, heightY, projZ, colCantera, colCarved) {
  // Back wall anchor plate & upper abacus shelf
  mbStone.addBox(wx, wy - heightY * 0.45, wz + 0.06, widthX * 1.12, heightY * 0.92, 0.12, colCarved, {
    groundY: 0.24,
    aoStrength: 0.34,
  });
  mbStone.addBox(wx, wy - 0.06, wz + projZ * 0.5, widthX * 1.08, 0.12, projZ, colCantera, {
    groundY: 0.24,
    aoStrength: 0.28,
  });
  // Stepped inner masonry core
  mbStone.addBox(wx, wy - heightY * 0.32, wz + projZ * 0.38, widthX * 0.82, heightY * 0.46, projZ * 0.68, colCarved, {
    groundY: 0.24,
    aoStrength: 0.36,
  });

  // Twin S-curve carved acanthus volute ribs + rolled barrel scrolls at top & bottom
  const sPts = [];
  const steps = 11;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const py = wy - heightY + (heightY - 0.10) * t;
    const pz = wz + 0.10 + (projZ - 0.16) * Math.pow(t, 0.72) + 0.08 * Math.sin(TAU * t);
    sPts.push([wx, py, pz]);
  }
  mbStone.addTube(sPts, widthX * 0.44, 10, colCantera, { groundY: 0.24, aoStrength: 0.32 });

  // Horizontal rolled volute cylinders (eyes of the Baroque scroll)
  for (const [ry, rz, rad] of [
    [wy - 0.18, wz + projZ * 0.84, 0.11],
    [wy - heightY * 0.84, wz + 0.18, 0.085],
  ]) {
    mbStone.addTube(
      [[wx - widthX * 0.54, ry, rz], [wx + widthX * 0.54, ry, rz]],
      rad,
      10,
      colCarved,
      { groundY: 0.24, aoStrength: 0.30 }
    );
  }
}

function buildP15() {
  const scene = new GltfSceneBuilder("P15_Pack_Balcones_Faroles_Hierro_Forjado");

  // Warm Zero-Blue Colonial Materials
  const matCantera = scene.addMaterial("Cantera_Dorada_Exhibicion", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Mensulas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matWroughtIron = scene.addMaterial("Hierro_Forjado_Negro_Colonial", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.76,
    roughnessFactor: 0.38,
  });
  const matBrass = scene.addMaterial("Laton_Y_Bronce_Viejo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.30,
  });
  const matTimber = scene.addMaterial("Madera_Cedro_Postigos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.65,
  });
  const matTerracotta = scene.addMaterial("Barro_Tlaquepaque_Macetas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matBotanical = scene.addMaterial("Follaje_Y_Flores_Balcon", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matAmberGlow = scene.addMaterial("Cristal_Farol_Ambar_Calido", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.96, 0.58, 0.16],
  });

  // Palette from WORK_QUEUE.json: ["#2B2A28", "#DFC5A2", "#C9A173", "#8A5E3B", "#FFB74D", "#C85A32"]
  const colIron = hexToLinear("#2B2A28");
  const colIronSoft = hexToLinear("#3B3835");
  const colCantera = hexToLinear("#DFC5A2");
  const colCanteraLight = hexToLinear("#EBDBC0");
  const colCarved = hexToLinear("#C9A173");
  const colCarvedDark = hexToLinear("#AD8558");
  const colTimber = hexToLinear("#8A5E3B");
  const colTimberDeep = hexToLinear("#5E3E24");
  const colAmber = hexToLinear("#FFB74D");
  const colTerracotta = hexToLinear("#C85A32");
  const colTerracottaDeep = hexToLinear("#A44522");
  const colBrass = hexToLinear("#C99642");
  const colFoliage = hexToLinear("#2D6A4F");
  const colFoliageBright = hexToLinear("#3C7D5E");

  const childNodes = [];

  // =========================================================================
  // 1. Showcase_Cantera_Plinth (16 x 10 m grounded base + architectural display facade bays)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Showcase_Cantera_Plinth");
    const mb = grp.addPrimitive(matCantera, "plinth_deck_and_display_facade_walls");
    const mbTrim = grp.addPrimitive(matCanteraCarved, "display_architraves_and_cornices");

    // Strictly grounded 16.0 x 10.0 m exhibition base resting at Y = 0.000 m (X in [-8, +8], Z in [-5, +5])
    mb.addBox(0, 0.11, 0, 16.0, 0.22, 10.0, colCarvedDark, { groundY: 0.0, aoStrength: 0.24 });

    // Sculpted cantera flagstone deck surface (Y = 0.23 m)
    addReliefGrid(mb, -7.85, 7.85, -4.85, 4.85, 48, 30, (x, z, ix, iz) => {
      const joint = ((ix % 2 === 0) || (iz % 2 === 0)) ? -0.004 : 0.004;
      const inWalk = Math.abs(x) < 1.9 || z > 2.3;
      const base = inWalk ? colCanteraLight : colCantera;
      return { y: 0.23 + joint, rgba: shadeColor(base, 0.94 + 0.09 * ((ix + iz) % 3) * 0.4) };
    });

    // Beveled perimeter curbstones
    for (const sz of [-4.88, 4.88]) {
      mbTrim.addBox(0, 0.14, sz, 15.96, 0.26, 0.24, colCanteraLight, { groundY: 0.0 });
    }
    for (const sx of [-7.88, 7.88]) {
      mbTrim.addBox(sx, 0.14, 0, 0.24, 0.26, 9.52, colCanteraLight, { groundY: 0.0 });
    }

    // Rear 3-Bay Two-Level Colonial Showcase Facade Wall at Z = -3.65 m (front face Z = -3.25 m, Y = 0.23 -> 5.42 m)
    mb.addBox(0, 0.23 + 2.48, -3.65, 14.8, 4.96, 0.80, colCantera, { groundY: 0.23, aoStrength: 0.34 });
    mbTrim.addBox(0, 0.23 + 0.32, -3.22, 14.9, 0.64, 0.14, colCarved, { groundY: 0.23 });
    mbTrim.addCorniceProfile(0, 5.08, -3.65, 14.8, 0.34, null, colCanteraLight, {
      wrapRect: [14.8, 0.80],
      height: 0.34,
      groundY: 4.0,
    });
    // 4 fluted engaged half-columns + pilasters dividing the 3 rear showcase bays (X = -7.2, -2.45, +2.45, +7.2)
    for (const px of [-7.20, -2.45, 2.45, 7.20]) {
      mbTrim.addBox(px, 2.70, -3.20, 0.50, 4.92, 0.18, colCarved, { groundY: 0.23, aoStrength: 0.30 });
      mbTrim.addCylinder(px, 0.45, -3.14, 0.18, 0.15, 4.45, 20, colCanteraLight, {
        flutes: 10,
        fluteDepth: 0.08,
        rings: 3,
        groundY: 0.23,
        aoStrength: 0.30,
      });
    }
    // Carved stone architrave surrounds for the 3 upper projecting balcony bays & 3 lower window bays
    for (const bx of [-4.90, 0.00, 4.90]) {
      // Upper balcony doorway surround (Y = 2.25..4.75)
      mbTrim.addArch(bx, 2.25, -3.18, 1.88, 2.52, 0.26, 0.26, 12, colCarved, {
        keystone: true,
        groundY: 2.2,
      });
      // Lower herreria window surround (Y = 0.50..1.72)
      mbTrim.addBox(bx, 0.52, -3.16, 1.72, 0.14, 0.24, colCanteraLight, { groundY: 0.23 });
      mbTrim.addBox(bx, 1.72, -3.16, 1.76, 0.16, 0.24, colCanteraLight, { groundY: 0.23 });
    }

    // Two Flanking Mid-Court Display Pavilions at Z = +0.45 m (front face Z = +0.80 m, Y = 0.23 -> 4.05 m)
    for (const side of [-1, 1]) {
      const wx = side * 4.65; // Spans [-7.15, -2.15] and [+2.15, +7.15]
      mb.addBox(wx, 0.23 + 1.80, 0.45, 5.0, 3.60, 0.70, colCantera, { groundY: 0.23, aoStrength: 0.34 });
      mbTrim.addCorniceProfile(wx, 3.76, 0.45, 5.0, 0.28, null, colCanteraLight, {
        wrapRect: [5.0, 0.70],
        height: 0.28,
        groundY: 3.0,
      });
    }
    // Architraves for the 3 Juliet balconies (X = -5.8, -3.5, +3.5) and 1 tall Porfirian window (X = +5.8)
    for (const jx of [-5.80, -3.50, 3.50]) {
      mbTrim.addArch(jx, 1.12, 0.84, 1.66, 2.38, 0.22, 0.24, 12, colCarved, {
        keystone: true,
        groundY: 1.0,
      });
    }
    mbTrim.addArch(5.80, 0.86, 0.84, 1.68, 2.60, 0.22, 0.24, 12, colCarved, {
      keystone: true,
      groundY: 0.8,
    });

    // 2 Low Central Stone Inspection Pedestals for standalone carved corbel kitbash pairs
    for (const cx of [-1.05, 1.05]) {
      mbTrim.addBox(cx, 0.23 + 0.38, 0.45, 0.92, 0.76, 0.76, colCarved, { groundY: 0.23, aoStrength: 0.32 });
      mbTrim.addBox(cx, 0.23 + 0.80, 0.45, 1.04, 0.10, 0.88, colCanteraLight, { groundY: 0.23 });
    }

    childNodes.push(scene.addNode({ name: "Showcase_Cantera_Plinth", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Projecting_Scroll_Balconies (3 distinct sculpted projecting colonial/Porfirian balconies)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Projecting_Scroll_Balconies");
    const mbIron = grp.addPrimitive(matWroughtIron, "projecting_balcony_wrought_iron_cages");
    const mbBrass = grp.addPrimitive(matBrass, "projecting_balcony_brass_finials_and_medallions");

    const wz = -3.22;
    const baseY = 2.24;

    // -----------------------------------------------------------------------
    // Style 1 (X = -4.90): Balcon Virreinal de Balaustres Torneados + Frieze Rings
    // -----------------------------------------------------------------------
    {
      const cx = -4.90;
      const hw = 1.18;
      const proj = 0.88;
      const zF = wz + proj;
      for (const ry of [baseY + 0.12, baseY + 0.30, baseY + 0.88, baseY + 1.06]) {
        mbIron.addTube(
          [[cx - hw, ry, wz], [cx - hw, ry, zF], [cx + hw, ry, zF], [cx + hw, ry, wz]],
          ry > baseY + 1.0 ? 0.026 : 0.018,
          6,
          colIron,
          { groundY: 2.0 }
        );
      }
      // Turned wrought-iron spindle balusters along front and sides
      for (let i = 0; i <= 12; i++) {
        const px = cx - hw + (2 * hw * i) / 12;
        mbIron.addLathe(
          px, baseY + 0.30, zF,
          [[0.018, 0], [0.034, 0.14], [0.014, 0.29], [0.036, 0.44], [0.018, 0.58]],
          8,
          colIron,
          { groundY: 2.0 }
        );
      }
      for (const sx of [cx - hw, cx + hw]) {
        for (let s = 1; s <= 4; s++) {
          mbIron.addLathe(
            sx, baseY + 0.30, wz + (proj * s) / 5,
            [[0.018, 0], [0.032, 0.16], [0.014, 0.30], [0.032, 0.44], [0.018, 0.58]],
            8,
            colIron,
            { groundY: 2.0 }
          );
        }
        mbBrass.addLathe(
          sx, baseY + 1.08, zF,
          [[0.04, 0], [0.025, 0.06], [0.055, 0.14], [0.00, 0.22]],
          10,
          colBrass,
          { groundY: 2.0 }
        );
      }
      // Forged iron ring medallions in upper & lower frieze bands
      for (let r = 0; r < 10; r++) {
        const rx = cx - hw + 0.13 + r * ((2 * hw - 0.26) / 9);
        for (const fy of [baseY + 0.21, baseY + 0.97]) {
          addIronScrollXY(mbIron, rx, fy, zF, 0.072, 0.072, 0, TAU, 10, 0.012, 5, colIronSoft, 0.0);
        }
      }
    }

    // -----------------------------------------------------------------------
    // Style 2 (X = 0.00): Balcon Panzon Barroco Tapatio (Pot-Bellied Gooseneck Bars)
    // -----------------------------------------------------------------------
    {
      const cx = 0.00;
      const hw = 1.38;
      const proj = 0.94;
      const zF = wz + proj;

      // Top molded brass handrail & forged collar bars
      mbBrass.addTube(
        [[cx - hw, baseY + 1.10, wz], [cx - hw, baseY + 1.10, zF], [cx + hw, baseY + 1.10, zF], [cx + hw, baseY + 1.10, wz]],
        0.028,
        7,
        colBrass,
        { groundY: 2.0 }
      );
      mbIron.addTube(
        [[cx - hw, baseY + 0.10, wz], [cx - hw, baseY + 0.10, zF], [cx + hw, baseY + 0.10, zF], [cx + hw, baseY + 0.10, wz]],
        0.022,
        6,
        colIron,
        { groundY: 2.0 }
      );

      // 15 pot-bellied gooseneck S-profile vertical bars across front
      for (let i = 0; i <= 14; i++) {
        const bx = cx - hw + (2 * hw * i) / 14;
        const pts = [];
        for (let k = 0; k <= 10; k++) {
          const t = k / 10;
          const belly = 0.23 * Math.sin(Math.PI * Math.pow(t, 0.75)) * (1 - 0.18 * t);
          pts.push([bx, baseY + 0.10 + 1.00 * t, zF + belly]);
        }
        mbIron.addTube(pts, 0.017, 6, colIron, { groundY: 2.0 });
      }
      // Side gooseneck return bars
      for (const side of [-1, 1]) {
        for (let j = 1; j <= 5; j++) {
          const bz = wz + (proj * j) / 6;
          const pts = [];
          for (let k = 0; k <= 8; k++) {
            const t = k / 8;
            const belly = side * 0.16 * Math.sin(Math.PI * Math.pow(t, 0.75));
            pts.push([cx + side * hw + belly, baseY + 0.10 + 1.00 * t, bz]);
          }
          mbIron.addTube(pts, 0.016, 5, colIron, { groundY: 2.0 });
        }
        mbBrass.addSphere(cx + side * hw, baseY + 1.18, zF, 0.06, 0.075, 0.06, 7, 10, colBrass, { groundY: 2.0 });
      }
      // Central Baroque wrought-iron & brass cartouche crest + flanking S-scrolls
      addIronScrollXY(mbBrass, 0.0, baseY + 1.24, zF + 0.03, 0.30, 0.18, 0, Math.PI, 12, 0.018, 6, colBrass, 0.0);
      for (const side of [-1, 1]) {
        addIronScrollXY(mbIron, side * 0.26, baseY + 1.18, zF + 0.03, side * 0.20, 0.15, 0, TAU * 0.9, 12, 0.015, 5, colIron, 0.35);
        addIronScrollXY(mbBrass, side * 0.62, baseY + 0.96, zF + 0.11, side * 0.18, 0.12, 0, TAU * 0.9, 10, 0.013, 5, colBrass, 0.32);
      }
    }

    // -----------------------------------------------------------------------
    // Style 3 (X = +4.90): Balcon Porfiriano Bowed Elliptical Lyre-Scroll Rail
    // -----------------------------------------------------------------------
    {
      const cx = 4.90;
      const hw = 1.20;
      const proj = 0.92;
      for (const ry of [baseY + 0.12, baseY + 0.92, baseY + 1.08]) {
        const bowPts = [];
        for (let i = 0; i <= 18; i++) {
          const a = Math.PI * (1 - i / 18);
          bowPts.push([cx + hw * Math.cos(a), ry, wz + proj * Math.sin(a)]);
        }
        mbIron.addTube(bowPts, ry > baseY + 1.0 ? 0.026 : 0.018, 6, ry > baseY + 1.0 ? colBrass : colIron, {
          groundY: 2.0,
        });
      }
      // Vertical stanchions & C-scroll filigree along the bowed curve
      for (let i = 1; i < 18; i++) {
        const a = Math.PI * (1 - i / 18);
        const px = cx + hw * Math.cos(a);
        const pz = wz + proj * Math.sin(a);
        mbIron.addCylinder(px, baseY + 0.12, pz, 0.015, 0.015, 0.96, 5, colIron, {
          capTop: false,
          capBottom: false,
          groundY: 2.0,
        });
        if (i % 2 === 0) {
          mbBrass.addSphere(px, baseY + 0.52, pz, 0.036, 0.036, 0.036, 5, 7, colBrass, { groundY: 2.0 });
        }
      }
      // Central Porfirian S-scroll lyre motif + flanking C-scrolls
      for (const dx of [-0.48, 0.0, 0.48]) {
        const zOff = wz + proj * Math.cos(dx * 0.45) + 0.01;
        addIronScrollXY(mbBrass, cx + dx - 0.12, baseY + 0.52, zOff, 0.12, 0.28, -Math.PI * 0.5, Math.PI * 1.25, 11, 0.015, 5, colBrass, 0.30);
        addIronScrollXY(mbBrass, cx + dx + 0.12, baseY + 0.52, zOff, -0.12, 0.28, -Math.PI * 0.5, Math.PI * 1.25, 11, 0.015, 5, colBrass, 0.30);
      }
    }

    childNodes.push(scene.addNode({ name: "Projecting_Scroll_Balconies", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Juliet_Wrought_Iron_Balconies (3 distinct Juliet antepecho balconies on mid-court bays)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Juliet_Wrought_Iron_Balconies");
    const mbIron = grp.addPrimitive(matWroughtIron, "juliet_wrought_iron_balconies");
    const mbBrass = grp.addPrimitive(matBrass, "juliet_brass_rosettes_and_finials");

    const fz = 0.84;
    const jy = 1.12;

    // Style 4 (X = -5.80): Flush Radial-Fan Juliet Balcony
    {
      const cx = -5.80;
      const hw = 0.82;
      const zOut = fz + 0.26;
      for (const ry of [jy + 0.08, jy + 0.96]) {
        mbIron.addTube([[cx - hw, ry, fz], [cx - hw, ry, zOut], [cx + hw, ry, zOut], [cx + hw, ry, fz]], 0.022, 5, colIron, {
          groundY: 1.0,
        });
      }
      for (let i = 0; i <= 8; i++) {
        const px = cx - hw + (2 * hw * i) / 8;
        mbIron.addCylinder(px, jy + 0.08, zOut, 0.014, 0.014, 0.88, 4, colIron, { capTop: false, capBottom: false, groundY: 1.0 });
      }
      // Semicircular radial fan cresting above top rail
      addIronScrollXY(mbIron, cx, jy + 0.96, zOut, 0.52, 0.34, 0, Math.PI, 10, 0.018, 5, colIron, 0.0);
      for (let r = 1; r < 6; r++) {
        const a = (Math.PI * r) / 6;
        mbIron.addTube([[cx, jy + 0.96, zOut], [cx + 0.52 * Math.cos(a), jy + 0.96 + 0.34 * Math.sin(a), zOut]], 0.012, 4, colBrass, {
          groundY: 1.0,
        });
      }
    }

    // Style 5 (X = -3.50): Faceted Semi-Hexagonal Diamond-Scroll Juliet Balcony
    {
      const cx = -3.50;
      const ptsPlan = [
        [cx - 0.82, fz],
        [cx - 0.82, fz + 0.16],
        [cx - 0.44, fz + 0.38],
        [cx + 0.44, fz + 0.38],
        [cx + 0.82, fz + 0.16],
        [cx + 0.82, fz],
      ];
      for (const ry of [jy + 0.08, jy + 0.96]) {
        mbIron.addTube(ptsPlan.map(([x, z]) => [x, ry, z]), 0.022, 5, colIron, { groundY: 1.0 });
      }
      // Vertical bars & intersecting diamond lattice bars across front facet
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const xA = cx - 0.44 + 0.88 * t;
        mbIron.addCylinder(xA, jy + 0.08, fz + 0.38, 0.014, 0.014, 0.88, 4, colIron, { capTop: false, capBottom: false, groundY: 1.0 });
        mbBrass.addLathe(xA, jy + 0.96, fz + 0.38, [[0.012, 0], [0.036, 0.06], [0.004, 0.16]], 4, colBrass, { groundY: 1.0 });
      }
      for (let d = 0; d < 3; d++) {
        const x0 = cx - 0.42 + d * 0.28;
        const x1 = x0 + 0.28;
        mbIron.addTube([[x0, jy + 0.12, fz + 0.38], [x1, jy + 0.92, fz + 0.38]], 0.012, 4, colIronSoft, { groundY: 1.0 });
        mbIron.addTube([[x1, jy + 0.12, fz + 0.38], [x0, jy + 0.92, fz + 0.38]], 0.012, 4, colIronSoft, { groundY: 1.0 });
      }
    }

    // Style 6 (X = +3.50): Basket-Curve Heart-Volute Juliet Balcony
    {
      const cx = 3.50;
      const hw = 0.84;
      for (const ry of [jy + 0.10, jy + 0.98]) {
        const curve = [];
        for (let i = 0; i <= 10; i++) {
          const a = Math.PI * (1 - i / 10);
          curve.push([cx + hw * Math.cos(a), ry, fz + 0.34 * Math.sin(a)]);
        }
        mbIron.addTube(curve, 0.022, 5, ry > jy + 0.5 ? colBrass : colIron, { groundY: 1.0 });
      }
      for (let i = 1; i < 10; i++) {
        const a = Math.PI * (1 - i / 10);
        const px = cx + hw * Math.cos(a);
        const pz = fz + 0.34 * Math.sin(a);
        const basket = [];
        for (let k = 0; k <= 5; k++) {
          const t = k / 5;
          basket.push([px, jy + 0.10 + 0.88 * t, pz + 0.11 * Math.sin(Math.PI * t)]);
        }
        mbIron.addTube(basket, 0.014, 4, colIron, { groundY: 1.0 });
      }
      // Opposing heart-volutes in front center
      addIronScrollXY(mbBrass, cx - 0.16, jy + 0.54, fz + 0.43, 0.16, 0.24, 0, TAU * 0.88, 9, 0.015, 4, colBrass, 0.35);
      addIronScrollXY(mbBrass, cx + 0.16, jy + 0.54, fz + 0.43, -0.16, 0.24, 0, TAU * 0.88, 9, 0.015, 4, colBrass, 0.35);
    }

    childNodes.push(scene.addNode({ name: "Juliet_Wrought_Iron_Balconies", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Carved_Stone_Corbel_Brackets (Balcony slabs, S-volute corbels & standalone hero kitbash pairs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Carved_Stone_Corbel_Brackets");
    const mbStone = grp.addPrimitive(matCanteraCarved, "carved_cantera_corbels_and_slabs");

    const wz = -3.25;
    // Molded balcony slabs & carved S-volute corbels beneath the 3 Projecting Balconies
    const projConfigs = [
      { cx: -4.90, w: 2.52, proj: 0.96, corbels: [-0.96, 0.96] },
      { cx: 0.00, w: 2.94, proj: 1.04, corbels: [-1.12, 0.0, 1.12] },
      { cx: 4.90, w: 2.56, proj: 0.98, corbels: [-0.92, 0.92] },
    ];
    for (const pc of projConfigs) {
      mbStone.addBox(pc.cx, 2.16, wz + pc.proj * 0.5, pc.w, 0.16, pc.proj, colCanteraLight, {
        groundY: 1.8,
        aoStrength: 0.28,
      });
      mbStone.addCorniceProfile(pc.cx, 2.06, wz + pc.proj * 0.46, pc.w - 0.08, 0.16, null, colCarved, {
        wrapRect: [pc.w - 0.12, pc.proj - 0.08],
        height: 0.12,
        groundY: 1.8,
      });
      for (const dx of pc.corbels) {
        addCarvedCorbel(mbStone, pc.cx + dx, 2.08, wz, 0.26, 0.68, pc.proj * 0.84, colCanteraLight, colCarved);
      }
    }

    // Molded stone sills & compact console brackets under the 3 Juliet Balconies
    for (const jx of [-5.80, -3.50, 3.50]) {
      mbStone.addBox(jx, 1.06, 0.80 + 0.22, 1.84, 0.14, 0.44, colCanteraLight, { groundY: 0.8 });
      for (const dx of [-0.66, 0.66]) {
        addCarvedCorbel(mbStone, jx + dx, 1.00, 0.80, 0.20, 0.44, 0.36, colCanteraLight, colCarved);
      }
    }

    // 4 Standalone High-Detail Hero Baroque Corbel Kitbash Pieces on Central Inspection Pedestals
    for (const [px, dx] of [[-1.05, -0.22], [-1.05, 0.22], [1.05, -0.22], [1.05, 0.22]]) {
      addCarvedCorbel(mbStone, px + dx, 1.84, 0.12, 0.28, 0.76, 0.68, colCanteraLight, colCarved);
    }

    childNodes.push(scene.addNode({ name: "Carved_Stone_Corbel_Brackets", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Ornate_Window_Herreria_Grilles (4 distinct S-scroll & pecho-de-paloma window grilles)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Ornate_Window_Herreria_Grilles");
    const mbIron = grp.addPrimitive(matWroughtIron, "ornate_window_herreria_grilles");
    const mbBrass = grp.addPrimitive(matBrass, "herreria_forged_collars_and_rosettes");

    // 3 Lower Colonial Window Grilles on Rear Showcase Wall (X = -4.90, 0.00, +4.90, Y = 0.56..1.68)
    const lowerGrilles = [-4.90, 0.00, 4.90];
    for (let g = 0; g < lowerGrilles.length; g++) {
      const gx = lowerGrilles[g];
      const gz = -3.02;
      const hw = 0.76;
      const y0 = 0.56;
      const y1 = 1.66;

      // Top & bottom forged iron frame hoops
      for (const ry of [y0, y1]) {
        mbIron.addTube([[gx - hw, ry, -3.22], [gx - hw, ry, gz], [gx + hw, ry, gz], [gx + hw, ry, -3.22]], 0.018, 4, colIron, {
          groundY: 0.24,
        });
      }
      // Vertical bars with pecho-de-paloma pot-belly sill curve
      for (let b = 0; b <= 8; b++) {
        const bx = gx - hw + (2 * hw * b) / 8;
        const barPts = [
          [bx, y0, gz],
          [bx, y0 + 0.14, gz + 0.14],
          [bx, y0 + 0.34, gz + 0.02],
          [bx, y1, gz],
        ];
        mbIron.addTube(barPts, 0.014, 4, colIron, { groundY: 0.24 });
        mbBrass.addSphere(bx, (y0 + y1) * 0.5, gz, 0.028, 0.028, 0.028, 4, 6, colBrass, { groundY: 0.24 });
      }
      // Distinct S-scroll & C-scroll wrought-iron filigree motifs per grille
      for (let s = -1; s <= 1; s += 2) {
        addIronScrollXY(mbIron, gx + s * 0.34, y0 + 0.56, gz + 0.02, s * 0.22, 0.32, 0, TAU * 0.9, 8, 0.013, 4, colIronSoft, 0.35);
        addIronScrollXY(mbBrass, gx + s * 0.18, y1 + 0.14, gz, s * 0.18, 0.14, 0, Math.PI * 1.35, 7, 0.013, 4, colBrass, 0.25);
      }
    }

    // 4th Tall Porfirian Colonia Americana Arched Window Grille at Mid-Court Right Bay (X = +5.80, Z = +1.02)
    {
      const gx = 5.80;
      const gz = 1.04;
      const hw = 0.74;
      const y0 = 0.88;
      const y1 = 2.66;
      for (const ry of [y0, y0 + 0.88, y1]) {
        mbIron.addTube([[gx - hw, ry, 0.82], [gx - hw, ry, gz], [gx + hw, ry, gz], [gx + hw, ry, 0.82]], 0.020, 5, colIron, {
          groundY: 0.24,
        });
      }
      for (let b = 0; b <= 8; b++) {
        const bx = gx - hw + (2 * hw * b) / 8;
        mbIron.addCylinder(bx, y0, gz, 0.015, 0.015, y1 - y0, 4, colIron, { capTop: false, capBottom: false, groundY: 0.24 });
        mbBrass.addLathe(bx, y1, gz, [[0.012, 0], [0.036, 0.07], [0.004, 0.18]], 4, colBrass, { groundY: 2.0 });
      }
      // Semicircular fanlight scroll arch + 4 symmetric C-volute medallions
      addIronScrollXY(mbIron, gx, y1, gz, hw, 0.68, 0, Math.PI, 14, 0.020, 6, colIron, 0.0);
      for (const sy of [y0 + 0.44, y0 + 1.32]) {
        for (const sx of [-0.36, 0.36]) {
          addIronScrollXY(mbBrass, gx + sx, sy, gz + 0.02, 0.22, 0.30, 0, TAU * 0.9, 12, 0.014, 5, colBrass, 0.35);
        }
      }
    }

    // 5th & 6th Modular Kitbash Herreria Grilles mounted on the Rear Courtyard Faces of the 2 Pavilions (Z = +0.05)
    for (const [gx, isArtNouveau] of [[-4.65, false], [4.65, true]]) {
      const gz = -0.06;
      const hw = 1.05;
      const y0 = 0.86;
      const y1 = 2.86;
      for (const ry of [y0, y0 + 1.0, y1]) {
        mbIron.addTube([[gx - hw, ry, 0.10], [gx - hw, ry, gz], [gx + hw, ry, gz], [gx + hw, ry, 0.10]], 0.020, 5, colIron, {
          groundY: 0.24,
        });
      }
      for (let b = 0; b <= 10; b++) {
        const bx = gx - hw + (2 * hw * b) / 10;
        mbIron.addCylinder(bx, y0, gz, 0.015, 0.015, y1 - y0, 5, colIron, { capTop: false, capBottom: false, groundY: 0.24 });
        mbBrass.addSphere(bx, y0 + 1.0, gz, 0.032, 0.032, 0.032, 5, 7, colBrass, { groundY: 1.0 });
      }
      for (const sx of [-0.52, 0.0, 0.52]) {
        for (const sy of [y0 + 0.50, y0 + 1.50]) {
          addIronScrollXY(
            isArtNouveau ? mbBrass : mbIron,
            gx + sx,
            sy,
            gz - 0.02,
            0.24,
            0.36,
            0,
            TAU * 0.95,
            12,
            0.014,
            5,
            isArtNouveau ? colBrass : colIronSoft,
            0.36
          );
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Ornate_Window_Herreria_Grilles", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Hexagonal_Wall_And_Post_Faroles (8 distinct hexagonal brass-and-iron farol styles)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Hexagonal_Wall_And_Post_Faroles");
    const mbIron = grp.addPrimitive(matWroughtIron, "farol_posts_brackets_and_cages");
    const mbBrass = grp.addPrimitive(matBrass, "farol_brass_trim_and_pedestals");
    const mbGlow = grp.addPrimitive(matAmberGlow, "farol_warm_amber_glass_chambers");

    // -----------------------------------------------------------------------
    // 4 Distinct Street & Courtyard Post Faroles along Front Promenade (Z = +3.35 m)
    // -----------------------------------------------------------------------
    const postZ = 3.35;

    // Farol Style 1 (X = -6.00): Classic Centro Historico Single Fluted Street Post (H ~ 4.15 m)
    mbIron.addLathe(
      -6.00, 0.23, postZ,
      [[0.26, 0], [0.24, 0.22], [0.15, 0.48], [0.12, 1.15], [0.17, 1.25], [0.08, 1.42]],
      12,
      colIron,
      { groundY: 0.23 }
    );
    mbIron.addCylinder(-6.00, 1.65, postZ, 0.075, 0.062, 1.80, 16, colIron, {
      flutes: 8,
      rings: 2,
      groundY: 1.5,
    });
    addHexFarolHead(mbIron, mbGlow, -6.00, 3.54, postZ, 1.05, colIron, colBrass, colAmber);

    // Farol Style 2 (X = -2.00): Double-Arm Lyre Boulevard Twin-Lantern Post (H ~ 4.65 m)
    mbIron.addLathe(
      -2.00, 0.23, postZ,
      [[0.30, 0], [0.26, 0.26], [0.17, 0.56], [0.14, 1.32], [0.19, 1.44], [0.09, 1.62]],
      12,
      colIron,
      { groundY: 0.23 }
    );
    mbIron.addCylinder(-2.00, 1.85, postZ, 0.082, 0.068, 2.08, 16, colIron, {
      flutes: 8,
      rings: 2,
      groundY: 1.6,
    });
    for (const side of [-1, 1]) {
      const armPts = [];
      for (let i = 0; i <= 9; i++) {
        const t = i / 9;
        armPts.push([-2.00 + side * 0.68 * t, 3.55 + 0.34 * Math.sin(Math.PI * t), postZ]);
      }
      mbBrass.addTube(armPts, 0.024, 6, colBrass, { groundY: 3.0 });
      addHexFarolHead(mbIron, mbGlow, -2.00 + side * 0.68, 3.72, postZ, 0.88, colIron, colBrass, colAmber);
    }

    // Farol Style 3 (X = +2.00): Carved Pedestal Courtyard Stanchion Farol (H ~ 2.85 m)
    mbBrass.addBox(2.00, 0.23 + 0.52, postZ, 0.54, 1.04, 0.54, colCarved, { groundY: 0.23 });
    mbIron.addLathe(2.00, 1.27, postZ, [[0.18, 0], [0.09, 0.18], [0.06, 0.72], [0.14, 0.84]], 10, colIron, { groundY: 1.2 });
    addHexFarolHead(mbIron, mbGlow, 2.00, 2.15, postZ, 0.98, colIron, colBrass, colAmber);

    // Farol Style 4 (X = +6.00): Helical Twisted-Shaft Colonia Americana Garden Post (H ~ 3.85 m)
    mbIron.addLathe(6.00, 0.23, postZ, [[0.25, 0], [0.22, 0.20], [0.13, 0.45], [0.10, 0.95]], 12, colIron, { groundY: 0.23 });
    const helixPts = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const a = t * TAU * 3.5;
      helixPts.push([6.00 + 0.036 * Math.cos(a), 1.18 + 1.95 * t, postZ + 0.036 * Math.sin(a)]);
    }
    mbBrass.addTube(helixPts, 0.052, 8, colBrass, { groundY: 1.0 });
    addHexFarolHead(mbIron, mbGlow, 6.00, 3.22, postZ, 1.02, colIron, colBrass, colAmber);

    // -----------------------------------------------------------------------
    // 4 Distinct Wall-Mounted / Corner / Pendant / Sconce Farol Styles on Facade Pilasters
    // -----------------------------------------------------------------------
    // Farol Style 5: Classic S-Scroll Upright Wall Bracket Farol at Pilaster (-2.45, 3.65, -3.06)
    mbIron.addBox(-2.45, 3.55, -3.04, 0.16, 0.58, 0.08, colIron, { groundY: 3.0 });
    mbIron.addTube([[-2.45, 3.55, -3.04], [-2.45, 3.62, -2.68], [-2.45, 3.58, -2.36]], 0.024, 6, colIron, { groundY: 3.0 });
    mbBrass.addTube([[-2.45, 3.28, -3.04], [-2.45, 3.38, -2.74], [-2.45, 3.56, -2.44]], 0.018, 6, colBrass, { groundY: 3.0 });
    addHexFarolHead(mbIron, mbGlow, -2.45, 3.66, -2.36, 0.90, colIron, colBrass, colAmber);

    // Farol Style 6: Diagonal 45-Degree Corner Scroll Bracket Farol at (-7.20, 3.75, -3.06)
    mbIron.addBox(-7.20, 3.70, -3.04, 0.18, 0.56, 0.18, colIron, { groundY: 3.0 });
    mbIron.addTube([[-7.20, 3.72, -3.04], [-7.48, 3.80, -2.76], [-7.66, 3.74, -2.58]], 0.024, 6, colIron, { groundY: 3.0 });
    addHexFarolHead(mbIron, mbGlow, -7.66, 3.82, -2.58, 0.88, colIron, colBrass, colAmber);

    // Farol Style 7: Hanging Chain-Suspended Gooseneck Portal Farol at (+2.45, 4.10, -3.06)
    mbIron.addBox(2.45, 4.15, -3.04, 0.16, 0.52, 0.08, colIron, { groundY: 3.5 });
    mbBrass.addTube([[2.45, 4.12, -3.04], [2.45, 4.38, -2.68], [2.45, 4.24, -2.36], [2.45, 4.02, -2.36]], 0.022, 6, colBrass, {
      groundY: 3.5,
    });
    addHexFarolHead(mbIron, mbGlow, 2.45, 3.30, -2.36, 0.90, colIron, colBrass, colAmber);

    // Farol Style 8: Flush Virreinal Wall Aplique Sconce Farol at (+7.20, 3.65, -3.06)
    mbBrass.addBox(7.20, 3.68, -3.02, 0.36, 0.86, 0.10, colBrass, { groundY: 3.0 });
    addHexFarolHead(mbIron, mbGlow, 7.20, 3.48, -2.80, 0.82, colIron, colBrass, colAmber);

    childNodes.push(scene.addNode({ name: "Hexagonal_Wall_And_Post_Faroles", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Carved_Timber_Shutter_Pairs (Fielded cedar doors & folding louvered shutters in all 10 bays)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Carved_Timber_Shutter_Pairs");
    const mbWood = grp.addPrimitive(matTimber, "carved_cedar_french_doors_and_shutters");
    const mbBrass = grp.addPrimitive(matBrass, "door_knockers_and_strap_hinges");

    const addTimberOpening = (ox, oy, oz, w, h, hasFoldedShutters) => {
      // Double-leaf recessed cedar/walnut door or shutter backplane
      mbWood.addBox(ox, oy + h * 0.5, oz, w, h, 0.12, colTimberDeep, { groundY: oy, aoStrength: 0.34 });
      // Raised fielded carved panels on left & right leaves
      for (const sx of [-w * 0.25, w * 0.25]) {
        for (const tY of [0.26, 0.72]) {
          mbWood.addBox(ox + sx, oy + h * tY, oz + 0.06, w * 0.36, h * 0.34, 0.04, colTimber, { groundY: oy });
        }
        // Brass ring pull / knocker
        mbBrass.addSphere(ox + sx * 0.35, oy + h * 0.48, oz + 0.10, 0.032, 0.032, 0.025, 5, 7, colBrass, { groundY: oy });
      }
      // Open folded exterior carved louvered shutter wings flanking the opening
      if (hasFoldedShutters) {
        for (const side of [-1, 1]) {
          const sx = ox + side * (w * 0.5 + 0.21);
          mbWood.addBox(sx, oy + h * 0.48, oz + 0.14, 0.36, h * 0.92, 0.05, colTimber, { groundY: oy, aoStrength: 0.24 });
          // 9 individual sculpted timber louver slats (persianas) per shutter wing
          for (let lv = 0; lv < 9; lv++) {
            const ly = oy + h * (0.14 + lv * 0.085);
            mbWood.addBox(sx, ly, oz + 0.17, 0.28, 0.024, 0.032, colTimberDeep, { groundY: oy });
          }
          // Forged brass/iron strap hinges
          for (const hy of [0.22, 0.76]) {
            mbBrass.addBox(sx - side * 0.08, oy + h * hy, oz + 0.17, 0.20, 0.04, 0.02, colIron, { groundY: oy });
          }
        }
      }
    };

    // 3 Upper Projecting Balcony French Door Pairs + 3 Lower Shuttered Windows on Rear Wall
    for (const bx of [-4.90, 0.00, 4.90]) {
      addTimberOpening(bx, 2.25, -3.22, 1.32, 2.22, true);
      addTimberOpening(bx, 0.58, -3.22, 1.24, 1.06, false);
    }
    // 3 Juliet Balcony French Door Pairs + 1 Tall Porfirian Window on Mid-Court Pavilions
    for (const jx of [-5.80, -3.50, 3.50]) {
      addTimberOpening(jx, 1.14, 0.80, 1.16, 2.06, true);
    }
    addTimberOpening(5.80, 0.90, 0.80, 1.18, 2.28, false);

    childNodes.push(scene.addNode({ name: "Carved_Timber_Shutter_Pairs", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_Balcony_Pots (Lathed Tlaquepaque barro pots + geranium foliage & blooms)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_Balcony_Pots");
    const mbClay = grp.addPrimitive(matTerracotta, "lathed_tlaquepaque_terracotta_pots");
    const mbPlant = grp.addPrimitive(matBotanical, "balcony_geranium_foliage_and_marigolds");
    const mbRing = grp.addPrimitive(matWroughtIron, "forged_balcony_pot_holder_rings");

    const addTerracottaPot = (px, py, pz, scale, hasHolderRing = false) => {
      const s = scale;
      if (hasHolderRing) {
        mbRing.addRing(px, py + 0.22 * s, pz, 0.17 * s, 0.21 * s, 0.03 * s, 12, colIron, { groundY: py });
      }
      // Lathed Tlaquepaque terracotta flowerpot with rolled lip & ribbed belly
      mbClay.addLathe(
        px, py, pz,
        [
          [0.00, 0.00],
          [0.12 * s, 0.00],
          [0.14 * s, 0.08 * s],
          [0.19 * s, 0.18 * s],
          [0.20 * s, 0.25 * s],
          [0.17 * s, 0.30 * s],
          [0.21 * s, 0.34 * s],
          [0.18 * s, 0.36 * s],
          [0.00, 0.33 * s],
        ],
        16,
        colTerracotta,
        { groundY: py, aoStrength: 0.26 }
      );
      // Warm-emerald foliage crown + marigold/geranium flower clusters
      mbPlant.addSphere(px, py + 0.42 * s, pz, 0.22 * s, 0.17 * s, 0.22 * s, 6, 9, colFoliage, { groundY: py });
      for (let f = 0; f < 6; f++) {
        const a = (TAU * f) / 6 + px;
        const fx = px + 0.14 * s * Math.cos(a);
        const fz = pz + 0.14 * s * Math.sin(a);
        mbPlant.addSphere(fx, py + 0.47 * s, fz, 0.085 * s, 0.075 * s, 0.085 * s, 5, 7, colFoliageBright, { groundY: py });
        const bloomCol = f % 2 === 0 ? colAmber : colTerracottaDeep;
        mbPlant.addSphere(
          px + 0.12 * s * Math.cos(a + 0.55),
          py + 0.55 * s,
          pz + 0.12 * s * Math.sin(a + 0.55),
          0.058 * s,
          0.052 * s,
          0.058 * s,
          5,
          7,
          bloomCol,
          { groundY: py }
        );
      }
    };

    // Balcony pots resting on the 3 Projecting Balconies & hung in wrought-iron rail rings
    addTerracottaPot(-5.75, 2.24, -2.55, 0.90, false);
    addTerracottaPot(-4.05, 2.24, -2.55, 0.90, false);
    addTerracottaPot(-4.90, 2.78, -2.22, 0.78, true);

    addTerracottaPot(-1.05, 2.24, -2.50, 0.95, false);
    addTerracottaPot(1.05, 2.24, -2.50, 0.95, false);
    addTerracottaPot(0.00, 2.24, -2.42, 0.92, false);

    addTerracottaPot(4.15, 2.24, -2.55, 0.90, false);
    addTerracottaPot(5.65, 2.24, -2.55, 0.90, false);

    // Juliet sill pots
    addTerracottaPot(-5.80, 1.13, 1.02, 0.72, true);
    addTerracottaPot(-3.50, 1.13, 1.10, 0.72, true);
    addTerracottaPot(3.50, 1.13, 1.06, 0.72, true);

    // 6 Larger Tlaquepaque courtyard urn planters framing the exhibition plinth corners & aisle
    const groundPots = [
      [-7.25, 4.25, 1.45],
      [7.25, 4.25, 1.45],
      [-7.25, -1.85, 1.35],
      [7.25, -1.85, 1.35],
      [-2.35, 1.35, 1.25],
      [2.35, 1.35, 1.25],
    ];
    for (const [gx, gz, gs] of groundPots) {
      addTerracottaPot(gx, 0.23, gz, gs, false);
    }

    childNodes.push(scene.addNode({ name: "Terracotta_Balcony_Pots", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Root Node (BalconesFaroles_Root)
  // =========================================================================
  scene.addNode({
    name: "BalconesFaroles_Root",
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
    builderScript: "build_P15.mjs",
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
  console.log("Built P15:", JSON.stringify(stats));
}

buildP15();
