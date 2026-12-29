#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P05 — Cantera Rosa y Adoquín PBR Tile Pack
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural PBR surface showcase & modular relief geometry kit (8 x 8 m):
 *   - Calibration_Metric_Plinth: Grounded stepped basalt & stone calibration plinth
 *     (Y = 0.000 m) with 4 recessed 2.8 x 2.8 m showcase bays, 0.5 m brass metric scale
 *     ticks, central compass medallion, and corner calibration bollards
 *   - Tile_Cantera_Rosa_Ashlar (NW quadrant): Running-bond beveled Jalisco Cantera Rosa
 *     ashlar masonry blocks with deep recessed mortar joints & organic mineral variation
 *   - Tile_Cantera_Dorada_Molding (NE quadrant): Sculpted neoclassical Cantera Dorada
 *     cornice & frieze relief showcase featuring stepped ogee moldings, dentils, fluted
 *     mini-pilasters, and carved floral rosette medallions
 *   - Tile_Adoquin_Volcanic_Cobble (SW quadrant): Authentic Centro Histórico radial fan-arch
 *     volcanic basalt adoquín cobblestone paving with individually beveled stone setts
 *   - Tile_Colonial_Terracotta_Trim (SE quadrant): Handmade colonial terracotta clay quarry
 *     tiles with diamond ochre inset accents and overlapping barrel-tile eave border
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P05_cantera_rosa_adoquin_pbr_pack.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPbrTilePack() {
  const scene = new GltfSceneBuilder("P05_Cantera_Rosa_Adoquin_PBR_Pack");

  // Authentic Architectural PBR Materials
  const matPlinthBasalt = scene.addMaterial("Basalto_Plinto_Calibracion", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.88,
  });
  const matBrass = scene.addMaterial("Laton_Escala_Metrica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.26,
  });
  const matCanteraRosa = scene.addMaterial("Cantera_Rosa_Jalisco_PBR", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matCanteraDorada = scene.addMaterial("Cantera_Dorada_Moldura_PBR", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
  });
  const matAdoquin = scene.addMaterial("Adoquin_Volcanico_Centro_PBR", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.84,
  });
  const matTerracotta = scene.addMaterial("Barro_Terracota_Colonial_PBR", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colRosaLight = hexToLinear("#D8A994");
  const colRosaMid = hexToLinear("#C9927B");
  const colDorada = hexToLinear("#DFC6A6");
  const colBasaltMid = hexToLinear("#7A7269");
  const colBasaltDark = hexToLinear("#5C544D");
  const colTerra = hexToLinear("#B8845B");
  const colTerraRed = hexToLinear("#B85834");
  const colBrass = hexToLinear("#D8914E");
  const colMortar = hexToLinear("#4A443E");

  const childNodes = [];

  // Deterministic pseudo-random helper for authentic mineral variation
  const hash01 = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  // Helper: micro-chamfered 2-tier beveled masonry block for crisp specular edge catch
  const addBeveledBlock = (mb, cx, yBase, cz, sx, sy, sz, rgba, yaw = 0) => {
    mb.addBox(cx, yBase + sy * 0.40, cz, sx, sy * 0.80, sz, shadeColor(rgba, 0.94), {
      yaw,
      groundY: yBase,
      aoStrength: 0.30,
    });
    mb.addBox(cx, yBase + sy * 0.88, cz, Math.max(0.02, sx - 0.024), sy * 0.24, Math.max(0.02, sz - 0.024), rgba, {
      yaw,
      groundY: yBase,
      aoStrength: 0.16,
    });
  };

  // -------------------------------------------------------------------------
  // 1. Calibration_Metric_Plinth (8 x 8 m stepped showcase table, Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Calibration_Metric_Plinth");
    const mbBasalt = grp.addPrimitive(matPlinthBasalt, "metric_plinth_body");
    const mbBrass = grp.addPrimitive(matBrass, "metric_rulers_and_markers");

    // Stepped square basalt calibration plinth grounded strictly at Y = 0.000
    mbBasalt.addBox(0, 0.12, 0, 7.92, 0.24, 7.92, colBasaltDark, { groundY: 0.0, aoStrength: 0.30 });
    mbBasalt.addBox(0, 0.36, 0, 7.40, 0.24, 7.40, colBasaltMid, { groundY: 0.0, aoStrength: 0.26 });

    // Raised cruciform dividing channels separating the 4 modular 2.8 x 2.8 m PBR tile bays
    mbBasalt.addBox(0, 0.54, 0, 7.40, 0.12, 0.62, colBasaltDark, { groundY: 0.0, aoStrength: 0.24 });
    mbBasalt.addBox(0, 0.54, 0, 0.62, 0.12, 7.40, colBasaltDark, { groundY: 0.0, aoStrength: 0.24 });
    // Outer frame border lips
    for (const s of [-3.54, 3.54]) {
      mbBasalt.addBox(0, 0.54, s, 7.40, 0.12, 0.32, colBasaltDark, { groundY: 0.0, aoStrength: 0.24 });
      mbBasalt.addBox(s, 0.54, 0, 0.32, 0.12, 7.40, colBasaltDark, { groundY: 0.0, aoStrength: 0.24 });
    }

    // Engraved brass 0.5 m metric calibration ruler bars along all 4 perimeter edges
    for (let m = -3.0; m <= 3.01; m += 0.5) {
      const major = Math.abs(m - Math.round(m)) < 0.01;
      const tickLen = major ? 0.24 : 0.14;
      mbBrass.addBox(m, 0.61, 3.54, 0.035, 0.02, tickLen, colBrass, { groundY: 0.5 });
      mbBrass.addBox(m, 0.61, -3.54, 0.035, 0.02, tickLen, colBrass, { groundY: 0.5 });
      mbBrass.addBox(3.54, 0.61, m, tickLen, 0.02, 0.035, colBrass, { groundY: 0.5 });
      mbBrass.addBox(-3.54, 0.61, m, tickLen, 0.02, 0.035, colBrass, { groundY: 0.5 });
    }

    // Central brass calibration compass ring & 4 corner metric height-reference bollards (1.6 m)
    mbBrass.addRing(0, 0.60, 0, 0.18, 0.28, 0.03, 24, colBrass, { groundY: 0.5 });
    mbBrass.addCylinder(0, 0.60, 0, 0.08, 0.08, 0.04, 12, colDorada, { groundY: 0.5 });

    for (const [bx, bz] of [[-3.55, -3.55], [3.55, -3.55], [3.55, 3.55], [-3.55, 3.55]]) {
      mbBasalt.addCylinder(bx, 0.48, bz, 0.14, 0.12, 1.38, 12, colBasaltDark, { groundY: 0.48 });
      mbBrass.addRing(bx, 1.00, bz, 0.115, 0.142, 0.06, 12, colBrass, { groundY: 0.48 });
      mbBrass.addSphere(bx, 1.94, bz, 0.11, 0.11, 0.11, 7, 10, colBrass, { groundY: 0.48 });
    }

    childNodes.push(scene.addNode({ name: "Calibration_Metric_Plinth", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Tile_Cantera_Rosa_Ashlar (NW Quadrant: cx = -1.85, cz = -1.85, 2.8 x 2.8 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tile_Cantera_Rosa_Ashlar");
    const mbRosa = grp.addPrimitive(matCanteraRosa, "cantera_rosa_ashlar_blocks");
    const mbMortar = grp.addPrimitive(matPlinthBasalt, "ashlar_mortar_bed");

    const cx = -1.85;
    const cz = -1.85;
    const baseY = 0.48;
    const tileW = 2.80;

    // Dark recessed mortar backing slab
    mbMortar.addBox(cx, baseY + 0.05, cz, tileW, 0.10, tileW, colMortar, { groundY: baseY });

    // 7 horizontal courses of running-bond beveled Cantera Rosa ashlar stones
    const rows = 7;
    const cols = 4;
    const rowH = tileW / rows;
    const colW = tileW / cols;
    const gap = 0.022;

    for (let r = 0; r < rows; r++) {
      const shift = r % 2 === 1 ? colW * 0.5 : 0;
      const zCenter = cz - tileW * 0.5 + (r + 0.5) * rowH;
      for (let c = -1; c <= cols; c++) {
        const x0 = Math.max(cx - tileW * 0.5 + gap, cx - tileW * 0.5 + c * colW + shift + gap * 0.5);
        const x1 = Math.min(cx + tileW * 0.5 - gap, cx - tileW * 0.5 + (c + 1) * colW + shift - gap * 0.5);
        if (x1 - x0 < 0.08) continue;
        const v = hash01(r, c);
        const col = shadeColor(v > 0.5 ? colRosaLight : colRosaMid, 0.90 + v * 0.18);
        const hBlock = 0.12 + v * 0.035;
        addBeveledBlock(mbRosa, (x0 + x1) * 0.5, baseY + 0.09, zCenter, x1 - x0, hBlock, rowH - gap, col);
      }
    }

    // Upright vertical Cantera Rosa sample wall stele rising cleanly at back edge (Y = 0.6 -> 2.15 m)
    mbMortar.addBox(cx, 1.32, cz - 1.18, 2.60, 1.48, 0.18, colMortar, { groundY: 0.58 });
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 4; c++) {
        const bx = cx - 0.96 + c * 0.64;
        const by = 0.76 + r * 0.28;
        const v = hash01(r + 10, c + 3);
        mbRosa.addBox(bx, by, cz - 1.06, 0.60, 0.25, 0.09, shadeColor(colRosaLight, 0.90 + v * 0.16), {
          groundY: 0.58,
          aoStrength: 0.24,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Tile_Cantera_Rosa_Ashlar", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Tile_Cantera_Dorada_Molding (NE Quadrant: cx = +1.85, cz = -1.85, 2.8 x 2.8 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tile_Cantera_Dorada_Molding");
    const mbDorada = grp.addPrimitive(matCanteraDorada, "cantera_dorada_cornices");

    const cx = 1.85;
    const cz = -1.85;
    const baseY = 0.48;

    // Smooth Cantera Dorada coffered ashlar base panel (4x4 coffered tiles)
    mbDorada.addBox(cx, baseY + 0.06, cz, 2.80, 0.12, 2.80, shadeColor(colDorada, 0.90), { groundY: baseY });
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const tx = cx - 1.02 + i * 0.68;
        const tz = cz - 1.02 + j * 0.68;
        addBeveledBlock(mbDorada, tx, baseY + 0.11, tz, 0.64, 0.08, 0.64, shadeColor(colDorada, 0.95 + ((i + j) % 2) * 0.05));
      }
    }

    // Upright neoclassical Cantera Dorada cornice & entablature profile specimen (Z = cz - 1.05, Y = 0.6 -> 2.18 m)
    const wz = cz - 1.02;
    mbDorada.addBox(cx, 1.34, wz, 2.60, 1.48, 0.30, colDorada, { groundY: 0.60, aoStrength: 0.26 });
    // Stepped classical architrave, dentil cornice & crown molding ribs
    const moldings = [
      { y: 0.72, h: 0.14, d: 0.44 },
      { y: 1.56, h: 0.12, d: 0.42 },
      { y: 1.88, h: 0.14, d: 0.52 },
      { y: 2.08, h: 0.16, d: 0.64 },
    ];
    for (const m of moldings) {
      mbDorada.addBox(cx, m.y, wz + 0.08, 2.68, m.h, m.d, shadeColor(colDorada, 1.04), { groundY: 0.60, aoStrength: 0.22 });
    }
    // Row of 14 carved classical dentil blocks beneath upper cornice
    for (let d = 0; d < 14; d++) {
      const dx = cx - 1.20 + (2.40 * d) / 13;
      mbDorada.addBox(dx, 1.74, wz + 0.26, 0.11, 0.15, 0.16, colDorada, { groundY: 0.60, aoStrength: 0.20 });
    }
    // 3 Fluted miniature Cantera Dorada engaged columns + 2 carved rosette medallions
    for (const px of [-1.05, 0.0, 1.05]) {
      mbDorada.addCylinder(cx + px, 0.78, wz + 0.22, 0.12, 0.105, 0.76, 16, colDorada, {
        flutes: 8,
        fluteDepth: 0.08,
        groundY: 0.60,
      });
    }
    for (const rx of [-0.52, 0.52]) {
      mbDorada.addLathe(cx + rx, 1.20, wz + 0.18, [[0.0, 0.0], [0.16, 0.04], [0.12, 0.08], [0.06, 0.06]], 12, shadeColor(colDorada, 1.06), {
        groundY: 0.60,
      });
      mbDorada.addSphere(cx + rx, 1.22, wz + 0.20, 0.14, 0.14, 0.06, 6, 10, colDorada, { groundY: 0.60 });
    }

    childNodes.push(scene.addNode({ name: "Tile_Cantera_Dorada_Molding", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Tile_Adoquin_Volcanic_Cobble (SW Quadrant: cx = -1.85, cz = +1.85, fan cobbles)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tile_Adoquin_Volcanic_Cobble");
    const mbCobble = grp.addPrimitive(matAdoquin, "volcanic_adoquin_cobbles");
    const mbBed = grp.addPrimitive(matPlinthBasalt, "cobble_sand_bed");

    const cx = -1.85;
    const cz = 1.85;
    const baseY = 0.48;
    const tileW = 2.80;

    // Dark volcanic sand & mortar bedding slab
    mbBed.addBox(cx, baseY + 0.05, cz, tileW, 0.10, tileW, colMortar, { groundY: baseY });

    // Authentic Centro Histórico Guadalajara fan-arch ("abanico") basalt adoquín cobblestone layout
    const fanCenters = [
      [cx - 0.70, cz + 0.90],
      [cx + 0.70, cz + 0.90],
      [cx, cz - 0.35],
    ];
    const minX = cx - tileW * 0.5 + 0.08;
    const maxX = cx + tileW * 0.5 - 0.08;
    const minZ = cz - tileW * 0.5 + 0.08;
    const maxZ = cz + tileW * 0.5 - 0.08;

    let seedIdx = 0;
    for (const [fx, fz] of fanCenters) {
      for (let ring = 1; ring <= 6; ring++) {
        const rad = ring * 0.215;
        const count = Math.max(5, Math.round((Math.PI * rad) / 0.21));
        for (let i = 0; i <= count; i++) {
          const a = -Math.PI * 0.92 + (Math.PI * 0.84 * i) / count;
          const sx = fx + rad * Math.cos(a);
          const sz = fz + rad * Math.sin(a);
          if (sx < minX || sx > maxX || sz < minZ || sz > maxZ) continue;
          const v = hash01(seedIdx++, ring);
          const col = shadeColor(v > 0.45 ? colBasaltMid : colBasaltDark, 0.85 + v * 0.28);
          addBeveledBlock(mbCobble, sx, baseY + 0.09, sz, 0.17, 0.09 + v * 0.03, 0.17, col, -a);
        }
      }
    }

    // Perimeter dressed basalt border curbs framing the adoquín sample tile
    for (let k = 0; k < 6; k++) {
      const p = -1.16 + k * 0.464;
      addBeveledBlock(mbCobble, cx + p, baseY + 0.09, cz + 1.32, 0.44, 0.13, 0.16, colBasaltMid);
      addBeveledBlock(mbCobble, cx + p, baseY + 0.09, cz - 1.32, 0.44, 0.13, 0.16, colBasaltMid);
    }

    childNodes.push(scene.addNode({ name: "Tile_Adoquin_Volcanic_Cobble", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Tile_Colonial_Terracotta_Trim (SE Quadrant: cx = +1.85, cz = +1.85)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tile_Colonial_Terracotta_Trim");
    const mbTerra = grp.addPrimitive(matTerracotta, "colonial_terracotta_tiles");
    const mbMortar = grp.addPrimitive(matPlinthBasalt, "terracotta_grout_bed");

    const cx = 1.85;
    const cz = 1.85;
    const baseY = 0.48;
    const tileW = 2.80;

    mbMortar.addBox(cx, baseY + 0.05, cz, tileW, 0.10, tileW, colMortar, { groundY: baseY });

    // 5x5 handmade Jalisco colonial terracotta floor tiles with bevels & diamond ochre corner insets
    const n = 5;
    const step = (tileW - 0.12) / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const tx = cx - (tileW - 0.12) * 0.5 + (i + 0.5) * step;
        const tz = cz - (tileW - 0.12) * 0.5 + (j + 0.5) * step;
        const v = hash01(i + 20, j + 5);
        const col = shadeColor((i + j) % 2 === 0 ? colTerraRed : colTerra, 0.90 + v * 0.16);
        addBeveledBlock(mbTerra, tx, baseY + 0.09, tz, step - 0.025, 0.09, step - 0.025, col);

        // Small rotated diamond Cantera Dorada accent tessera at inner grid intersections
        if (i < n - 1 && j < n - 1) {
          addBeveledBlock(mbTerra, tx + step * 0.5, baseY + 0.10, tz + step * 0.5, 0.12, 0.095, 0.12, colDorada, Math.PI * 0.25);
        }
      }
    }

    // Sloped colonial barrel-tile roof eave specimen mounted along South border of tile
    const eaveZ = cz + 1.02;
    mbMortar.addBox(cx, 0.86, eaveZ, 2.58, 0.54, 0.58, colBasaltDark, { groundY: 0.58 });
    for (let b = 0; b < 9; b++) {
      const bx = cx - 1.12 + b * 0.28;
      // Lower pan tile + overlapping upper curved barrel teja
      mbTerra.addTube([[bx, 1.24, eaveZ - 0.34], [bx, 1.06, eaveZ + 0.42]], 0.095, 8, colTerraRed, { groundY: 0.58 });
      if (b < 8) {
        mbTerra.addTube([[bx + 0.14, 1.32, eaveZ - 0.32], [bx + 0.14, 1.14, eaveZ + 0.44]], 0.088, 8, colTerra, { groundY: 0.58 });
      }
    }

    childNodes.push(scene.addNode({ name: "Tile_Colonial_Terracotta_Trim", mesh: grp.index }));
  }

  // Root node
  scene.addNode({
    name: "PbrTilePack_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P05",
      packType: "Guadalajara Architectural PBR Relief Tile Showcase",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P05",
    title: "Cantera Rosa y Adoquín PBR Tile Pack",
    category: "prop_pbr",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "P05_cantera_rosa_adoquin_pbr_pack.glb",
    builderScript: "build_P05.mjs",
    lat: 20.67690,
    lon: -103.34680,
    catedralOffsetM: [72.8, 0.0, -19.9],
    yawDeg: 0.0,
    dimensionsM: { widthX: 8.0, heightY: 2.4, depthZ: 8.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "PbrTilePack_Root",
      "Calibration_Metric_Plinth",
      "Tile_Cantera_Rosa_Ashlar",
      "Tile_Cantera_Dorada_Molding",
      "Tile_Adoquin_Volcanic_Cobble",
      "Tile_Colonial_Terracotta_Trim",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P05_cantera_rosa_adoquin_pbr_pack.glb:", JSON.stringify(stats));
}

buildPbrTilePack();
