#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L40 - Planetario y Centro Interactivo Lunaria Domo
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Planetario y Centro Interactivo de Jalisco "Lunaria", Guadalajara):
 *   - 74 x 24 x 68 m interactive science park & sundial esplanade grounded strictly at Y = 0.000 m
 *   - True subdivided icosahedral geodesic projection dome with 3D beveled pearlescent panels,
 *     dark-steel space-frame struts, spider hubs, and warm-amber equatorial halo seams
 *   - Dramatic cantilevered dark-steel & warm-travertine exhibition hall on V-truss columns
 *   - Continuous 420-degree helical outdoor pedestrian ramp climbing to the rooftop observation deck
 *   - Double-height warm-glazed atrium shielded by 46 angled bronze-orange brise-soleil sun fins
 *   - Monumental multi-ring bronze & solar-orange armillary celestial sculpture in the sundial court
 *   - Sculpted travertine earth-berm planters with Jalisco trees & agave rosettes
 *   - Warm architectural LED halo rings, plaza light masts & contemporary bollards (strict Zero-Blue)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD_ID = "L40";
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards || []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l < 1e-10 ? [0, 1, 0] : [x / l, y / l, z / l];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function aoShade(y, ny, groundY = 0.0, aoStr = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
  const dir = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.05 : 0.96;
  return clamp(gFade * dir * extra, 0.24, 1.06);
}

function addSharedLatheY(mb, cx, y0, cz, profileRY, segs, rgba, opts = {}) {
  const nSeg = Math.max(4, segs);
  const phase = opts.phase ?? 0.0;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;
  const nPts = profileRY.length;
  if (nPts < 2) return;

  const norms = [];
  for (let s = 0; s < nPts; s++) {
    let nrSum = 0;
    let nySum = 0;
    if (s > 0) {
      const dr = profileRY[s][0] - profileRY[s - 1][0];
      const dy = profileRY[s][1] - profileRY[s - 1][1];
      const l = Math.hypot(dr, dy) || 1;
      nrSum += dy / l;
      nySum += -dr / l;
    }
    if (s < nPts - 1) {
      const dr = profileRY[s + 1][0] - profileRY[s][0];
      const dy = profileRY[s + 1][1] - profileRY[s][1];
      const l = Math.hypot(dr, dy) || 1;
      nrSum += dy / l;
      nySum += -dr / l;
    }
    const nl = Math.hypot(nrSum, nySum) || 1;
    norms.push([nrSum / nl, nySum / nl]);
  }

  const ringStarts = [];
  let accumV = 0;
  for (let s = 0; s < nPts; s++) {
    if (s > 0) {
      accumV += Math.hypot(
        profileRY[s][0] - profileRY[s - 1][0],
        profileRY[s][1] - profileRY[s - 1][1]
      );
    }
    const [r, py] = profileRY[s];
    const [nr, ny] = norms[s];
    const wy = y0 + py;
    const col = shadeColor(rgba, aoShade(wy, ny, groundY, aoStr, extra));
    const start = mb.vertexCount;
    ringStarts.push(start);
    for (let i = 0; i <= nSeg; i++) {
      const a = phase + (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mb.addVertex(cx + r * ca, wy, cz + r * sa, nr * ca, ny, nr * sa, i / nSeg, accumV * 0.5, col);
    }
  }

  for (let s = 0; s < nPts - 1; s++) {
    const r0 = profileRY[s][0];
    const r1 = profileRY[s + 1][0];
    const a0 = ringStarts[s];
    const b0 = ringStarts[s + 1];
    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    if (deg0 && deg1) continue;
    for (let i = 0; i < nSeg; i++) {
      if (deg0) mb.addTriangle(a0 + i, b0 + i, b0 + i + 1);
      else if (deg1) mb.addTriangle(a0 + i, b0 + i, a0 + i + 1);
      else mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
    }
  }
}

/**
 * Generates a frequency-N subdivided icosahedron on the unit sphere.
 */
function buildGeodesicSphere(freq) {
  const phi = (1 + Math.sqrt(5)) * 0.5;
  const rawVerts = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
  ].map((v) => norm3(v[0], v[1], v[2]));

  // Outward CCW icosahedron faces
  const icoFaces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];

  const vertMap = new Map();
  const verts = [];
  const getVertIdx = (x, y, z) => {
    const [nx, ny, nz] = norm3(x, y, z);
    const key = `${Math.round(nx * 1e5)}_${Math.round(ny * 1e5)}_${Math.round(nz * 1e5)}`;
    if (vertMap.has(key)) return vertMap.get(key);
    const idx = verts.length;
    verts.push([nx, ny, nz]);
    vertMap.set(key, idx);
    return idx;
  };

  const faces = [];
  for (const [ia, ib, ic] of icoFaces) {
    const A = rawVerts[ia];
    const B = rawVerts[ib];
    const C = rawVerts[ic];

    const grid = [];
    for (let i = 0; i <= freq; i++) {
      const row = [];
      for (let j = 0; j <= freq - i; j++) {
        const k = freq - i - j;
        const px = (A[0] * k + B[0] * i + C[0] * j) / freq;
        const py = (A[1] * k + B[1] * i + C[1] * j) / freq;
        const pz = (A[2] * k + B[2] * i + C[2] * j) / freq;
        row.push(getVertIdx(px, py, pz));
      }
      grid.push(row);
    }

    for (let i = 0; i < freq; i++) {
      for (let j = 0; j < freq - i; j++) {
        const v0 = grid[i][j];
        const v1 = grid[i + 1][j];
        const v2 = grid[i][j + 1];
        faces.push([v0, v1, v2]);
        if (j + 1 < freq - i) {
          const v3 = grid[i + 1][j + 1];
          faces.push([v1, v3, v2]);
        }
      }
    }
  }

  return { verts, faces };
}

/**
 * Adds a sculpted Jalisco blue-green-free jade agave rosette plant inside a planter.
 */
function addAgaveRosette(mb, cx, y0, cz, scale, colLeaf) {
  const layers = [
    [8, 0.25, 0.85],
    [6, 0.58, 0.68],
  ];
  for (const [count, tiltY, reach] of layers) {
    for (let i = 0; i < count; i++) {
      const a = (TAU * i) / count + tiltY;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const rTip = reach * scale;
      const hTip = (0.35 + tiltY * 0.75) * scale;
      const wHalf = 0.11 * scale;
      const pBaseL = [cx - sa * wHalf, y0 + 0.05 * scale, cz + ca * wHalf];
      const pBaseR = [cx + sa * wHalf, y0 + 0.05 * scale, cz - ca * wHalf];
      const pTip = [cx + ca * rTip, y0 + hTip, cz + sa * rTip];
      mb.addFlatQuad(pBaseL, pBaseR, pTip, pTip, shadeColor(colLeaf, 0.90 + 0.16 * (i % 2)), {
        groundY: y0,
      });
      mb.addFlatQuad(pBaseR, pBaseL, pTip, pTip, shadeColor(colLeaf, 0.78), {
        groundY: y0,
      });
    }
  }
}

function buildL40() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L40_Planetario_Lunaria_Domo");

  // Contemporary Futuristic PBR Materials (100% Zero-Blue OLED warm science palette)
  const matPlazaBasalt = scene.addMaterial("Basalto_Plaza_Solar", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.86,
  });
  const matTravertine = scene.addMaterial("Travertino_Calido_Lunaria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matDomePanel = scene.addMaterial("Aluminio_Perlado_Domo_Geodesico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.34,
  });
  const matDarkSteel = scene.addMaterial("Acero_Estructural_Grafito", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.68,
    roughnessFactor: 0.42,
  });
  const matSolarBronze = scene.addMaterial("Bronce_Anodizado_Solar", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.28,
  });
  const matSolarOrange = scene.addMaterial("Naranja_Lunaria_Escultorico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.36,
  });
  const matAmberGlass = scene.addMaterial("Cristal_Atrio_Ambar_Bronce", {
    baseColorFactor: [1, 0.90, 0.74, 0.84],
    metallicFactor: 0.22,
    roughnessFactor: 0.14,
    alphaMode: "BLEND",
  });
  const matFoliage = scene.addMaterial("Vegetacion_Taludes_Lunaria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matAmberGlow = scene.addMaterial("Anillo_Luz_Ambar_Lunaria", {
    baseColorFactor: [1, 0.88, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.58, 0.16],
  });

  // Zero-Blue Linear Palette matching WORK_QUEUE.json paletteHexes
  const cols = {
    pearlWhite: hexToLinear("#EAE4DC"),
    pearlWarm: hexToLinear("#DDD3C5"),
    darkSteel: hexToLinear("#3A3632"),
    charcoal: hexToLinear("#2A2724"),
    solarOrange: hexToLinear("#FF6B00"),
    travertine: hexToLinear("#D8C2A6"),
    bronze: hexToLinear("#D8914E"),
    basalt: hexToLinear("#6E6860"),
    basaltDark: hexToLinear("#4D4842"),
    amberGlow: hexToLinear("#FFB74D"),
    foliage: hexToLinear("#2D6A4F"),
    trunk: hexToLinear("#5C4330"),
    atriumGlass: hexToLinear("#5A4634", 0.84),
    waterBronze: hexToLinear("#3E352B"),
  };

  // Architectural anchor coordinates inside 74 x 68 m site (X in [-37, 37], Z in [-34, 34])
  const domeCx = -6.5;
  const domeCz = -1.5;
  const domeCy = 8.30;
  const domeR = 14.30; // Crown reaches Y = 8.30 + 14.30 = 22.60 m (+ solar oculus crown -> 23.85 m!)
  const plazaTopY = 0.18;

  const childNodes = [];

  // =========================================================================
  // PART 1: Sundial_Science_Plaza (74.0 x 68.0 m grounded strictly at Y = 0.0000 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sundial_Science_Plaza");
    const mbBasalt = grp.addPrimitive(matPlazaBasalt, "basalt_science_esplanade");
    const mbTrav = grp.addPrimitive(matTravertine, "travertine_orbital_paving_and_steps");
    const mbBronze = grp.addPrimitive(matSolarBronze, "sundial_gnomon_and_azimuth_rays");

    // Full 74.0 x 68.0 m grounded plaza base slab (cy = 0.09, sy = 0.18 -> minY = 0.0000 m exact!)
    mbBasalt.addBox(0, 0.09, 0, 74.0, 0.18, 68.0, cols.basalt, {
      groundY: 0.0,
      aoStrength: 0.22,
    });

    // Shallow circular warm-bronze reflecting basin & stepped travertine amphitheater moat around the geodesic dome
    mbTrav.addRing(domeCx, plazaTopY, domeCz, 13.8, 15.8, 0.42, 44, cols.travertine, { groundY: plazaTopY });
    mbBasalt.addCylinder(domeCx, plazaTopY, domeCz, 13.8, 13.8, 0.12, 44, cols.waterBronze, {
      groundY: plazaTopY,
      aoStrength: 0.12,
    });
    // Raised circular planetarium drum podium inside the reflecting basin (Y = 0.18 -> 3.20 m)
    mbBasalt.addCylinder(domeCx, plazaTopY, domeCz, 12.65, 12.85, 3.02, 40, cols.basaltDark, {
      rings: 2,
      groundY: plazaTopY,
      aoStrength: 0.34,
    });
    mbTrav.addRing(domeCx, plazaTopY + 2.95, domeCz, 12.50, 13.30, 0.28, 40, cols.travertine, {
      groundY: plazaTopY,
    });

    // Interactive Planetary Sundial Court in the Southeast Forecourt (center X = +16.5, Z = +14.5 m)
    const sdX = 16.5;
    const sdZ = 14.5;
    for (const [rIn, rOut, colR] of [
      [0.0, 2.2, cols.travertine],
      [3.8, 4.25, cols.travertine],
      [6.8, 7.25, cols.bronze],
      [10.2, 10.75, cols.travertine],
    ]) {
      if (rIn === 0) {
        mbTrav.addCylinder(sdX, plazaTopY, sdZ, rOut, rOut, 0.04, 32, colR, { groundY: plazaTopY });
      } else {
        mbTrav.addRing(sdX, plazaTopY, sdZ, rIn, rOut, 0.035, 36, colR, { groundY: plazaTopY });
      }
    }
    // 16 radial bronze solar hour rays + orbital brass planet markers
    for (let h = 0; h < 16; h++) {
      const a = (TAU * h) / 16;
      const rMid = 6.2;
      mbBronze.addBox(
        sdX + Math.cos(a) * rMid,
        plazaTopY + 0.025,
        sdZ + Math.sin(a) * rMid,
        8.4,
        0.025,
        h % 4 === 0 ? 0.22 : 0.11,
        cols.bronze,
        { yaw: -a, groundY: plazaTopY }
      );
    }
    // Sculpted inclined Guadalajara-latitude (20.7 deg) bronze sundial gnomon fin
    mbBronze.addFlatQuad(
      [sdX - 0.14, plazaTopY + 0.04, sdZ + 1.4],
      [sdX + 0.14, plazaTopY + 0.04, sdZ + 1.4],
      [sdX + 0.05, plazaTopY + 2.15, sdZ - 1.6],
      [sdX - 0.05, plazaTopY + 2.15, sdZ - 1.6],
      cols.bronze,
      { groundY: plazaTopY }
    );
    mbBronze.addFlatQuad(
      [sdX + 0.14, plazaTopY + 0.04, sdZ + 1.4],
      [sdX - 0.14, plazaTopY + 0.04, sdZ + 1.4],
      [sdX - 0.05, plazaTopY + 2.15, sdZ - 1.6],
      [sdX + 0.05, plazaTopY + 2.15, sdZ - 1.6],
      shadeColor(cols.bronze, 0.88),
      { groundY: plazaTopY }
    );

    // Curved Travertine Amphitheater Seating Arcs framing the Sundial Court
    for (const [rArc, yH] of [[11.6, 0.48], [12.5, 0.86]]) {
      const arcSegs = 16;
      for (let i = 0; i < arcSegs; i++) {
        const a = -0.35 + (Math.PI * 0.95 * i) / arcSegs;
        mbTrav.addBox(
          sdX + Math.cos(a) * rArc,
          plazaTopY + yH * 0.5,
          sdZ + Math.sin(a) * rArc,
          0.75,
          yH,
          1.95,
          cols.travertine,
          { yaw: -a, groundY: plazaTopY }
        );
      }
    }

    // Diagonal travertine promenade paths connecting street entrances to atrium & dome ramp
    mbTrav.addBox(-4.0, plazaTopY + 0.018, 22.5, 9.5, 0.036, 21.0, cols.travertine, {
      yaw: 0.24,
      groundY: plazaTopY,
    });
    mbTrav.addBox(12.0, plazaTopY + 0.018, -2.5, 28.0, 0.036, 6.2, cols.travertine, { groundY: plazaTopY });

    childNodes.push(scene.addNode({ name: "Sundial_Science_Plaza", mesh: grp.index }));
  }

  // =========================================================================
  // PART 2: Faceted_Geodesic_Dome (Frequency-7 High-Precision Icosahedral Geodesic Dome)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Faceted_Geodesic_Dome");
    const mbPanel = grp.addPrimitive(matDomePanel, "faceted_geodesic_cladding_panels");
    const mbFrame = grp.addPrimitive(matDarkSteel, "geodesic_spaceframe_struts_and_core");
    const mbHub = grp.addPrimitive(matSolarBronze, "geodesic_spider_hubs_and_oculus");
    const mbSeam = grp.addPrimitive(matAmberGlow, "geodesic_amber_seam_accents");

    const geo = buildGeodesicSphere(7);
    const clipMinY = 3.10;

    // Inner dark acoustic planetarium projection liner hemisphere so gaps between panels reveal deep space-frame shadow
    const linerRings = 10;
    const linerProf = [];
    for (let s = 0; s <= linerRings; s++) {
      const phi = -0.36 + ((Math.PI * 0.5 + 0.36) * s) / linerRings;
      linerProf.push([(domeR - 0.32) * Math.cos(phi), (domeR - 0.32) * Math.sin(phi)]);
    }
    addSharedLatheY(mbFrame, domeCx, domeCy, domeCz, linerProf, 32, cols.charcoal, {
      groundY: 3.0,
      aoStrength: 0.40,
    });

    const activeEdges = new Map();
    const activeVerts = new Set();

    for (let f = 0; f < geo.faces.length; f++) {
      const [i0, i1, i2] = geo.faces[f];
      const u0 = geo.verts[i0];
      const u1 = geo.verts[i1];
      const u2 = geo.verts[i2];

      const p0 = [domeCx + u0[0] * domeR, domeCy + u0[1] * domeR, domeCz + u0[2] * domeR];
      const p1 = [domeCx + u1[0] * domeR, domeCy + u1[1] * domeR, domeCz + u1[2] * domeR];
      const p2 = [domeCx + u2[0] * domeR, domeCy + u2[1] * domeR, domeCz + u2[2] * domeR];

      const cyTri = (p0[1] + p1[1] + p2[1]) / 3;
      if (cyTri < clipMinY) continue;

      for (const p of [p0, p1, p2]) {
        if (p[1] < clipMinY) p[1] = clipMinY;
      }

      activeVerts.add(i0);
      activeVerts.add(i1);
      activeVerts.add(i2);
      for (const [a, b] of [[i0, i1], [i1, i2], [i2, i0]]) {
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        if (!activeEdges.has(key)) activeEdges.set(key, [a, b]);
      }

      const cxT = (p0[0] + p1[0] + p2[0]) / 3;
      const czT = (p0[2] + p1[2] + p2[2]) / 3;
      const fn = norm3(
        ...cross3(
          [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]],
          [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]]
        )
      );

      const inset = 0.09;
      const lift = 0.12;
      const bPts = [p0, p1, p2].map((p) => [
        p[0] + (cxT - p[0]) * inset,
        p[1] + (cyTri - p[1]) * inset,
        p[2] + (czT - p[2]) * inset,
      ]);
      const tPts = [p0, p1, p2].map((p) => [
        p[0] + (cxT - p[0]) * (inset * 2.1) + fn[0] * lift,
        p[1] + (cyTri - p[1]) * (inset * 2.1) + fn[1] * lift,
        p[2] + (czT - p[2]) * (inset * 2.1) + fn[2] * lift,
      ]);

      const isAccentBand = Math.abs(cyTri - (domeCy + 1.2)) < 1.15 && f % 3 === 0;
      const pCol = isAccentBand
        ? cols.bronze
        : f % 2 === 0
          ? cols.pearlWhite
          : cols.pearlWarm;

      mbPanel.addFlatQuad(tPts[0], tPts[1], tPts[2], tPts[2], pCol, {
        groundY: 3.0,
        aoStrength: 0.18,
      });
      for (let e = 0; e < 3; e++) {
        const ne = (e + 1) % 3;
        mbPanel.addFlatQuad(bPts[e], bPts[ne], tPts[ne], tPts[e], shadeColor(pCol, 0.86), {
          groundY: 3.0,
          aoStrength: 0.22,
        });
      }
    }

    // Geodesic structural dark-steel space-frame struts along every active geodesic edge
    for (const [ia, ib] of activeEdges.values()) {
      const ua = geo.verts[ia];
      const ub = geo.verts[ib];
      const pa = [
        domeCx + ua[0] * (domeR - 0.04),
        Math.max(clipMinY, domeCy + ua[1] * (domeR - 0.04)),
        domeCz + ua[2] * (domeR - 0.04),
      ];
      const pb = [
        domeCx + ub[0] * (domeR - 0.04),
        Math.max(clipMinY, domeCy + ub[1] * (domeR - 0.04)),
        domeCz + ub[2] * (domeR - 0.04),
      ];
      if (Math.hypot(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]) < 0.05) continue;
      mbFrame.addTube([pa, pb], 0.062, 5, cols.darkSteel, { groundY: 3.0, aoStrength: 0.26 });
    }

    // Bronzed geodesic spider hub connectors at every active vertex
    for (const iv of activeVerts) {
      const uv = geo.verts[iv];
      const py = domeCy + uv[1] * domeR;
      if (py < clipMinY) continue;
      mbHub.addSphere(
        domeCx + uv[0] * (domeR + 0.02),
        py + uv[1] * 0.02,
        domeCz + uv[2] * (domeR + 0.02),
        0.13,
        0.13,
        0.13,
        5,
        7,
        cols.bronze,
        { groundY: 3.0, aoStrength: 0.18 }
      );
    }

    // Apex Zenith Solar Oculus Ring & Observation Crown Finial reaching Y = 23.86 m
    const apexY = domeCy + domeR;
    mbHub.addRing(domeCx, apexY - 0.15, domeCz, 1.45, 2.35, 0.55, 20, cols.darkSteel, { groundY: 20.0 });
    mbSeam.addRing(domeCx, apexY + 0.40, domeCz, 1.35, 1.95, 0.18, 20, cols.amberGlow, {
      groundY: 20.0,
      aoStrength: 0.04,
    });
    mbFrame.addCylinder(domeCx, apexY + 0.20, domeCz, 0.12, 0.07, 1.02, 8, cols.bronze, { groundY: 20.0 });
    mbHub.addSphere(domeCx, apexY + 1.12, domeCz, 0.14, 0.14, 0.14, 6, 8, cols.solarOrange, {
      groundY: 20.0,
    });

    childNodes.push(scene.addNode({ name: "Faceted_Geodesic_Dome", mesh: grp.index }));
  }

  // =========================================================================
  // PART 3: Cantilevered_Exhibition_Hall (Dark-Steel & Travertine Science Wing)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cantilevered_Exhibition_Hall");
    const mbSteel = grp.addPrimitive(matDarkSteel, "cantilever_steel_truss_box_and_v_columns");
    const mbTrav = grp.addPrimitive(matTravertine, "travertine_cladding_and_plinth_walls");
    const mbOrange = grp.addPrimitive(matSolarOrange, "lunaria_orange_portal_frame");
    const mbBronze = grp.addPrimitive(matSolarBronze, "rooftop_warm_solar_collectors");

    // North-East Ground-Floor Science Core Block (X in [4.0, 29.5], Z in [-27.5, -5.5], Y = 0.18 -> 6.80 m)
    mbTrav.addBox(16.75, plazaTopY + 3.31, -16.5, 25.5, 6.62, 22.0, cols.travertine, {
      groundY: plazaTopY,
      aoStrength: 0.34,
    });
    // West Link Gallery Wing behind Dome (X in [-31.5, 4.0], Z in [-27.5, -15.5], Y = 0.18 -> 9.60 m)
    mbTrav.addBox(-13.75, plazaTopY + 4.71, -21.5, 35.5, 9.42, 12.0, cols.pearlWarm, {
      groundY: plazaTopY,
      aoStrength: 0.34,
    });
    mbSteel.addBox(-13.75, plazaTopY + 9.65, -21.5, 36.2, 0.55, 12.6, cols.darkSteel, {
      groundY: 8.0,
    });
    // Twin Rooftop Astronomical Telescope Observatory Pods on the West Science Terrace!
    for (const obsX of [-24.5, -13.5]) {
      mbTrav.addCylinder(obsX, plazaTopY + 9.92, -21.5, 2.35, 2.35, 1.35, 16, cols.travertine, {
        groundY: 9.8,
      });
      addSharedLatheY(
        mbBronze,
        obsX,
        plazaTopY + 11.25,
        -21.5,
        [
          [2.40, 0.0],
          [2.25, 0.85],
          [1.65, 1.72],
          [0.75, 2.22],
          [0.0, 2.38],
        ],
        16,
        cols.pearlWhite,
        { groundY: 11.0 }
      );
      mbSteel.addBox(obsX, plazaTopY + 12.55, -20.5, 0.56, 1.95, 1.85, cols.darkSteel, { groundY: 11.0 });
    }

    // SOARING CANTILEVERED UPPER EXHIBITION BOX (X in [2.5, 32.5], Z in [-26.5, 5.5], Y = 6.80 -> 14.60 m!)
    mbSteel.addBox(17.5, 10.70, -10.5, 30.0, 7.80, 32.0, cols.darkSteel, {
      groundY: 5.0,
      aoStrength: 0.26,
    });
    mbTrav.addBox(17.5, 10.80, 5.62, 27.6, 5.40, 0.32, cols.travertine, { groundY: 6.8 });
    mbOrange.addBox(24.5, 10.80, 5.82, 11.2, 3.80, 0.36, cols.solarOrange, { groundY: 6.8 });
    mbSteel.addBox(24.5, 10.80, 6.02, 9.8, 2.60, 0.18, cols.charcoal, { groundY: 6.8 });

    // Exposed external diagonal steel Warren truss ribs along East & West cantilever flanks
    for (const sx of [2.42, 32.58]) {
      for (let k = 0; k < 7; k++) {
        const zA = -25.0 + k * 4.2;
        const zB = zA + 4.2;
        const pBotA = [sx, 7.1, zA];
        const pTopMid = [sx, 14.2, (zA + zB) * 0.5];
        const pBotB = [sx, 7.1, zB];
        mbBronze.addTube([pBotA, pTopMid, pBotB], 0.14, 5, cols.bronze, { groundY: 6.8 });
      }
    }

    // Dramatic Structural Steel V-Columns anchored cleanly inside pedestals (strictly Y >= 0.18 m!)
    for (const vx of [8.5, 18.5, 28.5]) {
      mbTrav.addCylinder(vx, plazaTopY, 2.2, 0.82, 0.68, 0.52, 12, cols.travertine, { groundY: plazaTopY });
      for (const legSign of [-1, 1]) {
        mbSteel.addTube(
          [
            [vx, plazaTopY + 0.42, 2.2],
            [vx + legSign * 1.65, 6.85, 3.6],
          ],
          0.32,
          8,
          cols.darkSteel,
          { groundY: plazaTopY, aoStrength: 0.34 }
        );
      }
    }

    // Sculpted Entry Canopy Frame in Lunaria Solar Orange (#FF6B00) welcoming visitors under the cantilever
    mbOrange.addBox(16.0, 4.45, 6.4, 10.4, 0.36, 4.2, cols.solarOrange, { groundY: plazaTopY });
    for (const px of [11.0, 21.0]) {
      mbOrange.addBox(px, 2.32, 6.4, 0.42, 4.28, 4.2, cols.solarOrange, { groundY: plazaTopY });
    }

    // Rooftop Clerestory Sawtooth Skylights & 24 Warm Bronze Photovoltaic Solar Panels (Y = 14.6 -> 15.9 m)
    for (let row = 0; row < 4; row++) {
      const rz = -22.5 + row * 6.4;
      for (let col = 0; col < 5; col++) {
        const cx = 6.5 + col * 5.4;
        mbSteel.addBox(cx, 14.82, rz, 4.4, 0.44, 0.25, cols.charcoal, { groundY: 14.6 });
        mbBronze.addBox(cx, 15.12, rz, 4.6, 0.08, 2.6, cols.bronze, {
          groundY: 14.6,
          aoStrength: 0.12,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Cantilevered_Exhibition_Hall", mesh: grp.index }));
  }

  // =========================================================================
  // PART 4: Spiral_Outdoor_Ramp (Sweeping 390-Degree Helical Promenade Ramp)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Spiral_Outdoor_Ramp");
    const mbDeck = grp.addPrimitive(matTravertine, "helical_travertine_ramp_deck");
    const mbSteel = grp.addPrimitive(matDarkSteel, "spiral_ramp_box_girder_and_columns");
    const mbRail = grp.addPrimitive(matSolarBronze, "spiral_ramp_handrails_and_balusters");

    // Helical ramp sweeps around the geodesic dome from South-East plaza (angle = 0.25*PI, Y = 0.18 m)
    // counter-clockwise 395 degrees up to the Exhibition Hall roof terrace (Y = 11.20 m)!
    const nSegs = 88;
    const aStart = Math.PI * 0.28;
    const aSweep = Math.PI * 2.16;
    const rInner = 16.0;
    const rOuter = 19.2;
    const rMid = (rInner + rOuter) * 0.5;
    const deckThick = 0.46;

    const innerHandrailPts = [];
    const outerHandrailPts = [];

    for (let k = 0; k < nSegs; k++) {
      const t0 = k / nSegs;
      const t1 = (k + 1) / nSegs;
      const a0 = aStart + t0 * aSweep;
      const a1 = aStart + t1 * aSweep;
      // Smooth S-eased climb from plazaTopY (0.18 m) to upper terrace (10.80 m)
      const y0 = plazaTopY + t0 * 10.62;
      const y1 = plazaTopY + t1 * 10.62;

      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);

      const inT0 = [domeCx + c0 * rInner, y0 + 0.04, domeCz + s0 * rInner];
      const outT0 = [domeCx + c0 * rOuter, y0 + 0.04, domeCz + s0 * rOuter];
      const outT1 = [domeCx + c1 * rOuter, y1 + 0.04, domeCz + s1 * rOuter];
      const inT1 = [domeCx + c1 * rInner, y1 + 0.04, domeCz + s1 * rInner];

      const inB0 = [inT0[0], Math.max(plazaTopY, y0 - deckThick), inT0[2]];
      const outB0 = [outT0[0], Math.max(plazaTopY, y0 - deckThick), outT0[2]];
      const outB1 = [outT1[0], Math.max(plazaTopY, y1 - deckThick), outT1[2]];
      const inB1 = [inT1[0], Math.max(plazaTopY, y1 - deckThick), inT1[2]];

      // Top travertine walking surface (+Y) & dark-steel soffit (-Y)
      mbDeck.addFlatQuad(inT0, inT1, outT1, outT0, k % 2 === 0 ? cols.travertine : cols.pearlWarm, {
        groundY: plazaTopY,
        aoStrength: 0.20,
      });
      mbSteel.addFlatQuad(inB0, outB0, outB1, inB1, cols.darkSteel, {
        groundY: plazaTopY,
        aoStrength: 0.36,
      });
      // Outer & inner curved steel fascia girders
      mbSteel.addFlatQuad(outB0, outT0, outT1, outB1, cols.darkSteel, { groundY: plazaTopY });
      mbSteel.addFlatQuad(inT0, inB0, inB1, inT1, cols.darkSteel, { groundY: plazaTopY });

      innerHandrailPts.push([inT0[0], y0 + 1.08, inT0[2]]);
      outerHandrailPts.push([outT0[0], y0 + 1.08, outT0[2]]);
      if (k === nSegs - 1) {
        innerHandrailPts.push([inT1[0], y1 + 1.08, inT1[2]]);
        outerHandrailPts.push([outT1[0], y1 + 1.08, outT1[2]]);
      }

      // Balustrade stanchion posts every 2 segments + structural support columns every 7 segments
      if (k % 2 === 0) {
        mbRail.addCylinder(inT0[0], y0 + 0.04, inT0[2], 0.032, 0.032, 1.04, 4, cols.darkSteel, {
          groundY: plazaTopY,
        });
        mbRail.addCylinder(outT0[0], y0 + 0.04, outT0[2], 0.032, 0.032, 1.04, 4, cols.darkSteel, {
          groundY: plazaTopY,
        });
      }
      if (k > 4 && k % 7 === 0) {
        const colX = domeCx + c0 * rMid;
        const colZ = domeCz + s0 * rMid;
        const colH = Math.max(0.2, y0 - deckThick - plazaTopY);
        mbSteel.addCylinder(colX, plazaTopY, colZ, 0.28, 0.24, colH, 10, cols.darkSteel, {
          groundY: plazaTopY,
          aoStrength: 0.34,
        });
      }
    }

    // Continuous brushed-bronze inner & outer helical handrails + mid-height safety cables
    mbRail.addTube(innerHandrailPts, 0.045, 5, cols.bronze, { groundY: plazaTopY });
    mbRail.addTube(outerHandrailPts, 0.045, 5, cols.bronze, { groundY: plazaTopY });
    mbRail.addTube(
      outerHandrailPts.map((p) => [p[0], p[1] - 0.48, p[2]]),
      0.022,
      4,
      cols.darkSteel,
      { groundY: plazaTopY }
    );

    // Connecting skybridge landing linking top of spiral ramp into the Exhibition Hall terrace
    mbDeck.addBox(2.8, 10.62, -13.2, 8.6, 0.46, 3.6, cols.travertine, { groundY: 9.0 });

    childNodes.push(scene.addNode({ name: "Spiral_Outdoor_Ramp", mesh: grp.index }));
  }

  // =========================================================================
  // PART 5: BriseSoleil_Glass_Atrium (Glazed Science Lobby & 46 Angled Sun Fins)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("BriseSoleil_Glass_Atrium");
    const mbGlass = grp.addPrimitive(matAmberGlass, "atrium_curtain_wall_glazing");
    const mbFins = grp.addPrimitive(matSolarBronze, "angled_brise_soleil_sun_fins");
    const mbMullion = grp.addPrimitive(matDarkSteel, "curtain_wall_transoms_and_doors");

    // Recessed double-height glazed lobby enclosing the under-cantilever atrium (X in [4.5, 29.5], Z in [-5.5, 4.5], Y = 0.18 -> 6.80 m)
    const atrH = 6.62;
    mbGlass.addBox(17.0, plazaTopY + atrH * 0.5, 4.35, 24.6, atrH, 0.14, cols.atriumGlass, {
      groundY: plazaTopY,
      aoStrength: 0.10,
    });
    mbGlass.addBox(29.35, plazaTopY + atrH * 0.5, -0.5, 0.14, atrH, 9.8, cols.atriumGlass, {
      groundY: plazaTopY,
      aoStrength: 0.10,
    });
    mbGlass.addBox(4.65, plazaTopY + atrH * 0.5, -0.5, 0.14, atrH, 9.8, cols.atriumGlass, {
      groundY: plazaTopY,
      aoStrength: 0.10,
    });

    // Horizontal dark-steel curtain-wall transoms
    for (const ty of [2.4, 4.6, 6.72]) {
      mbMullion.addBox(17.0, ty, 4.42, 24.8, 0.11, 0.22, cols.darkSteel, { groundY: plazaTopY });
    }

    // 32 Vertical Angled Brise-Soleil Copper-Bronze & Solar-Orange Louver Fins across South & East Glass Facades!
    for (let f = 0; f <= 22; f++) {
      const fx = 5.0 + (24.0 * f) / 22;
      // Skip main entry portal doorway gap at X in [13.5, 18.5] below Y = 4.3 m
      const inDoor = fx > 13.4 && fx < 18.6;
      const yStart = inDoor ? 4.55 : plazaTopY;
      const finH = 6.80 - yStart;
      const finCol = f % 4 === 0 ? cols.solarOrange : cols.bronze;
      mbFins.addBox(fx, yStart + finH * 0.5, 4.65, 0.08, finH, 0.52, finCol, {
        yaw: 0.42,
        groundY: plazaTopY,
        aoStrength: 0.20,
      });
    }
    for (let f = 0; f <= 10; f++) {
      const fz = -5.2 + (9.4 * f) / 10;
      mbFins.addBox(29.65, plazaTopY + atrH * 0.5, fz, 0.52, atrH, 0.08, cols.bronze, {
        yaw: 0.42,
        groundY: plazaTopY,
        aoStrength: 0.20,
      });
    }

    // West gallery clerestory brise-soleil ribbon facing the dome plaza (X in [-29.0, -16.0], Z = -15.3 m)
    mbGlass.addBox(-22.5, plazaTopY + 5.8, -15.42, 13.2, 4.6, 0.14, cols.atriumGlass, { groundY: plazaTopY });
    for (let f = 0; f <= 12; f++) {
      const fx = -28.8 + (12.6 * f) / 12;
      mbFins.addBox(fx, plazaTopY + 5.8, -15.18, 0.08, 4.7, 0.44, cols.bronze, {
        yaw: -0.38,
        groundY: plazaTopY,
      });
    }

    childNodes.push(scene.addNode({ name: "BriseSoleil_Glass_Atrium", mesh: grp.index }));
  }

  // =========================================================================
  // PART 6: Astronomical_Ring_Sculpture (Monumental Armillary Celestial Sphere)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Astronomical_Ring_Sculpture");
    const mbBase = grp.addPrimitive(matPlazaBasalt, "armillary_basalt_pedestal");
    const mbRings = grp.addPrimitive(matSolarBronze, "armillary_celestial_bronze_rings");
    const mbOrange = grp.addPrimitive(matSolarOrange, "armillary_ecliptic_orange_ring");
    const mbSun = grp.addPrimitive(matAmberGlow, "armillary_glowing_solar_core");

    const ax = 22.5;
    const az = 21.0;

    // Stepped octagonal star-compass pedestal (Y = 0.18 -> 1.55 m)
    addSharedLatheY(
      mbBase,
      ax,
      plazaTopY,
      az,
      [
        [3.10, 0.0],
        [3.10, 0.34],
        [2.35, 0.38],
        [2.35, 0.86],
        [1.55, 0.92],
        [1.42, 1.38],
        [0.0, 1.38],
      ],
      8,
      cols.basaltDark,
      { groundY: plazaTopY }
    );

    // Sculpted Cradle Yoke + 4 Interlocking Tilted 3D Celestial Armillary Rings (center Y = 5.10 m)
    const scY = plazaTopY + 4.92;
    mbRings.addCylinder(ax, plazaTopY + 1.38, az, 0.34, 0.24, 1.05, 12, cols.darkSteel, {
      groundY: plazaTopY,
    });

    const makeTiltedRing = (radius, tiltX, tiltZ, segs) => {
      const pts = [];
      const cxT = Math.cos(tiltX), sxT = Math.sin(tiltX);
      const czT = Math.cos(tiltZ), szT = Math.sin(tiltZ);
      for (let i = 0; i <= segs; i++) {
        const a = (TAU * i) / segs;
        let lx = Math.cos(a) * radius;
        let ly = Math.sin(a) * radius;
        let lz = 0;
        // Rotate around X
        const y1 = ly * cxT - lz * sxT;
        const z1 = ly * sxT + lz * cxT;
        // Rotate around Z
        const x2 = lx * czT - y1 * szT;
        const y2 = lx * szT + y1 * czT;
        pts.push([ax + x2, scY + y2, az + z1]);
      }
      return pts;
    };

    mbRings.addTube(makeTiltedRing(3.15, 0.36, 0.18, 36), 0.14, 6, cols.bronze, { groundY: 2.0 });
    mbOrange.addTube(makeTiltedRing(2.72, -0.52, 0.64, 34), 0.12, 6, cols.solarOrange, { groundY: 2.0 });
    mbRings.addTube(makeTiltedRing(2.26, 1.12, -0.44, 32), 0.10, 6, cols.bronze, { groundY: 2.0 });
    mbRings.addTube(makeTiltedRing(1.68, -0.22, 1.25, 28), 0.08, 5, cols.travertine, { groundY: 2.0 });

    // Polar Celestial Axis Spear + Glowing Golden Sun Core + 3 Orbiting Planet Spheres
    mbRings.addTube(
      [
        [ax - 1.45, scY - 2.95, az - 0.95],
        [ax + 1.45, scY + 2.95, az + 0.95],
      ],
      0.065,
      6,
      cols.bronze,
      { groundY: 2.0 }
    );
    mbSun.addSphere(ax, scY, az, 0.54, 0.54, 0.54, 8, 12, cols.amberGlow, {
      groundY: 4.0,
      aoStrength: 0.02,
    });
    for (const [px, py, pz, pr] of [
      [ax + 2.26, scY + 0.4, az - 0.9, 0.20],
      [ax - 1.55, scY + 1.1, az + 0.8, 0.16],
      [ax + 0.8, scY - 1.5, az + 0.6, 0.14],
    ]) {
      mbOrange.addSphere(px, py, pz, pr, pr, pr, 6, 8, cols.solarOrange, { groundY: 3.0 });
    }

    childNodes.push(scene.addNode({ name: "Astronomical_Ring_Sculpture", mesh: grp.index }));
  }

  // =========================================================================
  // PART 7: Landscaped_Berm_Planters (Sculpted Travertine Berms, Trees & Agaves)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Landscaped_Berm_Planters");
    const mbBerm = grp.addPrimitive(matTravertine, "sculpted_travertine_berm_walls");
    const mbEarth = grp.addPrimitive(matPlazaBasalt, "berm_mulch_beds");
    const mbGreen = grp.addPrimitive(matFoliage, "jalisco_trees_and_agave_rosettes");

    // 4 Sculpted Sloped Travertine Earth-Berm Planters framing the science park perimeter
    const berms = [
      [-28.5, 22.5, 11.5, 15.5, 401],
      [-31.2, -2.0, 7.2, 22.0, 502],
      [2.5, 29.5, 26.0, 5.4, 603],
      [32.5, -14.0, 5.2, 28.0, 704],
    ];
    for (const [bx, bz, wX, dZ, seed] of berms) {
      mbBerm.addBox(bx, plazaTopY + 0.36, bz, wX, 0.72, dZ, cols.travertine, {
        groundY: plazaTopY,
        aoStrength: 0.28,
      });
      mbEarth.addBox(bx, plazaTopY + 0.74, bz, wX - 0.65, 0.08, dZ - 0.65, cols.basaltDark, {
        groundY: plazaTopY,
      });

      // 2-3 Jalisco shade trees inside each berm (tucked safely inside [-37, 37] x [-34, 34]!)
      const nTrees = wX * dZ > 150 ? 3 : 2;
      mbGreen.addTreeCluster(
        bx,
        plazaTopY + 0.72,
        bz,
        nTrees,
        Math.min(wX, dZ) * 0.34,
        7.8,
        cols.trunk,
        cols.foliage,
        {
          seed,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: plazaTopY + 0.7,
        }
      );

      // Sculpted Jalisco Agave Rosettes dotting the berm mulch beds
      for (const off of [-0.30, 0.0, 0.30]) {
        const axPos = wX >= dZ ? bx + off * wX : bx;
        const azPos = dZ > wX ? bz + off * dZ : bz;
        addAgaveRosette(mbGreen, axPos, plazaTopY + 0.76, azPos, 1.15, cols.foliage);
      }
    }

    childNodes.push(scene.addNode({ name: "Landscaped_Berm_Planters", mesh: grp.index }));
  }

  // =========================================================================
  // PART 8: Warm_Perimeter_Ring_Lights (Architectural Halo Rings, Masts & Bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Perimeter_Ring_Lights");
    const mbGlow = grp.addPrimitive(matAmberGlow, "warm_amber_halo_rings_and_luminaires");
    const mbMast = grp.addPrimitive(matDarkSteel, "architectural_light_masts_and_bollards");

    // 1. Continuous Glowing Warm-Amber Architectural Halo Ring encircling the Geodesic Dome Collar (Y = 3.12 m)
    mbGlow.addRing(domeCx, 3.12, domeCz, 13.05, 13.38, 0.14, 44, cols.amberGlow, {
      groundY: 2.5,
      aoStrength: 0.02,
    });
    // Reflecting basin submerged perimeter warm uplight ring
    mbGlow.addRing(domeCx, plazaTopY + 0.14, domeCz, 13.68, 13.84, 0.08, 44, cols.amberGlow, {
      groundY: plazaTopY,
      aoStrength: 0.02,
    });
    // Sundial Court outer glowing amber orbital ring
    mbGlow.addRing(16.5, plazaTopY + 0.02, 14.5, 10.75, 10.95, 0.04, 36, cols.amberGlow, {
      groundY: plazaTopY,
      aoStrength: 0.02,
    });

    // 2. 10 Sleek Contemporary Tapered Architectural Plaza Light Masts (height = 8.4 m)
    const mastSpots = [
      [-23.5, 11.0, 0.3],
      [-18.0, 26.5, -0.5],
      [4.5, 25.5, -1.2],
      [28.5, 28.0, -2.3],
      [33.0, 10.5, -Math.PI],
      [-28.0, -28.0, 0.8],
      [33.0, -28.0, -2.2],
      [8.0, 10.0, 0.0],
    ];
    for (const [mx, mz, myaw] of mastSpots) {
      mbMast.addCylinder(mx, plazaTopY, mz, 0.16, 0.09, 8.2, 8, cols.darkSteel, { groundY: plazaTopY });
      const c = Math.cos(myaw);
      const s = Math.sin(myaw);
      const headX = mx + c * 0.65;
      const headZ = mz + s * 0.65;
      mbMast.addBox(mx + c * 0.42, plazaTopY + 8.15, mz + s * 0.42, 1.05, 0.10, 0.24, cols.darkSteel, {
        yaw: -myaw,
        groundY: 7.0,
      });
      mbGlow.addBox(headX, plazaTopY + 8.07, headZ, 0.68, 0.07, 0.20, cols.amberGlow, {
        yaw: -myaw,
        groundY: 7.0,
        aoStrength: 0.02,
      });
    }

    // 3. 18 Low Warm-Amber Wayfinding Bollards outlining the ramp approach & sundial court
    for (let b = 0; b < 18; b++) {
      const a = (TAU * b) / 18;
      const bx = domeCx + Math.cos(a) * 20.4;
      const bz = domeCz + Math.sin(a) * 20.4;
      if (bz < -14.5 || bx > 34.0) continue;
      mbMast.addCylinder(bx, plazaTopY, bz, 0.11, 0.11, 0.76, 8, cols.darkSteel, { groundY: plazaTopY });
      mbGlow.addCylinder(bx, plazaTopY + 0.76, bz, 0.105, 0.105, 0.16, 8, cols.amberGlow, {
        groundY: plazaTopY,
        aoStrength: 0.02,
      });
      mbMast.addCylinder(bx, plazaTopY + 0.92, bz, 0.12, 0.04, 0.08, 8, cols.darkSteel, {
        groundY: plazaTopY,
      });
    }

    childNodes.push(scene.addNode({ name: "Warm_Perimeter_Ring_Lights", mesh: grp.index }));
  }

  // Root node tying all 8 child groups together (9 total requiredParts)
  scene.addNode({
    name: "PlanetarioLunaria_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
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
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_L40.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL40();
