#!/usr/bin/env node
/**
 * Wave-3 Interior Shard Builder: I13 — Galeria Casa Clavigero Patio y Escalera Escultorica
 * Casa ITESO Clavigero (Luis Barragan, Guadalajara)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueData = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueData.shards || []).find((s) => s.id === "I13");
if (!entry) {
  throw new Error("Shard I13 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Vertex-shared 3D beveled artesanal Tapatio clay floor tile grid (ladrillo de barro).
 * Each tile has 8 shared vertices and 10 triangles (4 chamfered grout edges + top face)
 * for authentic sculptural floor relief with ultra-compact binary size.
 */
function addBeveledClayTileCourt(mb, x0, x1, z0, z1, yBase, nx, nz, colA, colB, bevelH = 0.016) {
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const gap = 0.018;
  const bev = 0.028;

  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const cx = x0 + (ix + 0.5) * dx;
      const cz = z0 + (iz + 0.5) * dz;
      const hx0 = dx * 0.5 - gap;
      const hz0 = dz * 0.5 - gap;
      const hx1 = Math.max(0.04, hx0 - bev);
      const hz1 = Math.max(0.04, hz0 - bev);

      const checker = (ix + iz) % 2 === 0;
      const hash = Math.sin(ix * 19.13 + iz * 47.71) * 43758.5453;
      const jitter = 0.93 + 0.14 * (hash - Math.floor(hash));
      const baseCol = shadeColor(checker ? colA : colB, jitter);
      const edgeCol = shadeColor(baseCol, 0.78);

      const s = mb.vertexCount;
      // 0..3 bottom rim (yBase)
      mb.addVertex(cx - hx0, yBase, cz + hz0, -0.35, 0.86, 0.35, 0, 1, edgeCol);
      mb.addVertex(cx + hx0, yBase, cz + hz0, 0.35, 0.86, 0.35, 1, 1, edgeCol);
      mb.addVertex(cx + hx0, yBase, cz - hz0, 0.35, 0.86, -0.35, 1, 0, edgeCol);
      mb.addVertex(cx - hx0, yBase, cz - hz0, -0.35, 0.86, -0.35, 0, 0, edgeCol);
      // 4..7 raised top face (yBase + bevelH)
      mb.addVertex(cx - hx1, yBase + bevelH, cz + hz1, 0, 1, 0, 0.08, 0.92, baseCol);
      mb.addVertex(cx + hx1, yBase + bevelH, cz + hz1, 0, 1, 0, 0.92, 0.92, baseCol);
      mb.addVertex(cx + hx1, yBase + bevelH, cz - hz1, 0, 1, 0, 0.92, 0.08, baseCol);
      mb.addVertex(cx - hx1, yBase + bevelH, cz - hz1, 0, 1, 0, 0.08, 0.08, baseCol);

      mb.addQuad(s + 0, s + 1, s + 5, s + 4);
      mb.addQuad(s + 1, s + 2, s + 6, s + 5);
      mb.addQuad(s + 2, s + 3, s + 7, s + 6);
      mb.addQuad(s + 3, s + 0, s + 4, s + 7);
      mb.addQuad(s + 4, s + 5, s + 6, s + 7);
    }
  }
}

/**
 * Build a carved Mudejar-Tapatio wooden lattice screen (celosia de madera torneada)
 * centered at (cx, y0, cz), width `w`, height `h`, oriented along local X rotated by `yaw`.
 */
function addCarvedLatticeScreen(mbWood, cx, y0, cz, w, h, yaw, spindleCols, spindleRows, colDarkWood, colHoneyWood) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];

  const frameT = 0.11;
  const frameD = 0.12;
  const hw = w * 0.5;

  // Outer carved Sabino timber perimeter frame
  const pBot = xform(0, frameT * 0.5, 0);
  const pTop = xform(0, h - frameT * 0.5, 0);
  const pLeft = xform(-hw + frameT * 0.5, h * 0.5, 0);
  const pRight = xform(hw - frameT * 0.5, h * 0.5, 0);

  mbWood.addBox(pBot[0], pBot[1], pBot[2], w, frameT, frameD, colDarkWood, { yaw, groundY: 0.36, aoStrength: 0.25 });
  mbWood.addBox(pTop[0], pTop[1], pTop[2], w, frameT, frameD, colDarkWood, { yaw, groundY: 0.36, aoStrength: 0.20 });
  mbWood.addBox(pLeft[0], pLeft[1], pLeft[2], frameT, h - frameT * 2, frameD, colDarkWood, {
    yaw,
    groundY: 0.36,
    aoStrength: 0.24,
  });
  mbWood.addBox(pRight[0], pRight[1], pRight[2], frameT, h - frameT * 2, frameD, colDarkWood, {
    yaw,
    groundY: 0.36,
    aoStrength: 0.24,
  });

  const innerW = w - frameT * 2;
  const innerH = h - frameT * 2;
  const rowH = innerH / spindleRows;

  // Horizontal transoms dividing turned-spindle tiers
  for (let r = 1; r < spindleRows; r++) {
    const ry = frameT + r * rowH;
    const pm = xform(0, ry, 0);
    mbWood.addBox(pm[0], pm[1], pm[2], innerW, 0.06, frameD * 0.86, colDarkWood, {
      yaw,
      groundY: 0.36,
      aoStrength: 0.22,
    });
  }

  // Turned Moorish-Tapatio bolillo wooden spindles (addLathe 7-point baluster profile)
  const spStepX = innerW / spindleCols;
  const spClearH = rowH - 0.06;
  for (let r = 0; r < spindleRows; r++) {
    const sy0 = frameT + r * rowH + (r > 0 ? 0.03 : 0.0);
    const sh = r === 0 || r === spindleRows - 1 ? spClearH + 0.015 : spClearH;
    for (let c = 0; c < spindleCols; c++) {
      const lx = -innerW * 0.5 + (c + 0.5) * spStepX;
      const sp = xform(lx, sy0, 0);
      const colSp = (r + c) % 2 === 0 ? colHoneyWood : shadeColor(colDarkWood, 1.18);
      mbWood.addLathe(
        sp[0],
        sp[1],
        sp[2],
        [
          [0.032, 0.0],
          [0.018, sh * 0.14],
          [0.044, sh * 0.34],
          [0.020, sh * 0.50],
          [0.044, sh * 0.66],
          [0.018, sh * 0.86],
          [0.032, sh],
        ],
        8,
        colSp,
        { groundY: 0.36, aoStrength: 0.20 }
      );
    }
  }
}

function buildI13() {
  const scene = new GltfSceneBuilder("I13_Galeria_Casa_Clavigero_Patio");

  // Authentic Casa ITESO Clavigero PBR Materials (100% Zero-Blue)
  const matClayFloor = scene.addMaterial("Barro_Recocido_Tapatio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
  });
  const matStuccoWall = scene.addMaterial("Estuco_Cal_Barragan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.88,
  });
  const matTimberSabino = scene.addMaterial("Madera_Sabino_Tallada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.60,
  });
  const matBasaltStone = scene.addMaterial("Basalto_Volcanico_Mate", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
  });
  const matWaterMirror = scene.addMaterial("Agua_Espejo_Patio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.32,
    roughnessFactor: 0.08,
  });
  const matBronzeArt = scene.addMaterial("Bronce_Galeria_Calido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.30,
  });
  const matFoliageCitrus = scene.addMaterial("Naranjo_Patio_Follaje", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.80,
  });
  const matAmberWash = scene.addMaterial("Luz_Banadora_Galeria", {
    baseColorFactor: [1, 0.90, 0.66, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.96, 0.58, 0.16],
  });

  // Palette from WORK_QUEUE.json (#F2E6D4, #E06D3E, #D8914E, #8A5E3B, #2D6A4F, #FFB74D)
  const colIvoryPlaster = hexToLinear("#F2E6D4");
  const colTerracotta = hexToLinear("#E06D3E");
  const colHoneyWood = hexToLinear("#D8914E");
  const colDarkWalnut = hexToLinear("#8A5E3B");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");

  const colCanteraBorder = shadeColor(colIvoryPlaster, 0.90);
  const colBasalt = shadeColor(colDarkWalnut, 0.36); // Warm volcanic basalt (Zero-Blue!)
  const colBronze = shadeColor(colHoneyWood, 0.72);
  const colGoldBronze = shadeColor(colAmber, 0.88);

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Clay_Tile_Gallery_Floor (24 x 32 m grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Clay_Tile_Gallery_Floor");
    const mbStone = grp.addPrimitive(matStuccoWall, "cantera_foundation_and_borders");
    const mbClay = grp.addPrimitive(matClayFloor, "artesanal_clay_tile_pavers");

    // Base foundation slab across full 24 x 32 m footprint (Y = 0.000 .. 0.140 m, minY = 0.0000 m)
    mbStone.addBox(0, 0.07, 0, 24.0, 0.14, 32.0, colCanteraBorder, { groundY: 0.0, aoStrength: 0.24 });

    // Raised Gallery & Cloister Ambulatory Floor Decks at Y = 0.14 .. 0.36 m framing sunken patio
    // North Main Exhibition Hall deck (X in [-12, +12], Z in [-16, -0.6])
    mbStone.addBox(0, 0.25, -8.3, 24.0, 0.22, 15.4, colCanteraBorder, {
      skipBottom: true,
      groundY: 0.0,
      aoStrength: 0.20,
    });
    // South Cloister Ambulatory deck (X in [-12, +12], Z in [+11.4, +16.0])
    mbStone.addBox(0, 0.25, 13.7, 24.0, 0.22, 4.6, colCanteraBorder, {
      skipBottom: true,
      groundY: 0.0,
      aoStrength: 0.20,
    });
    // West & East Cloister Ambulatory decks (X in [±7.6 .. ±12.0], Z in [-0.6, +11.4])
    mbStone.addBox(-9.8, 0.25, 5.4, 4.4, 0.22, 12.0, colCanteraBorder, {
      skipBottom: true,
      groundY: 0.0,
      aoStrength: 0.20,
    });
    mbStone.addBox(9.8, 0.25, 5.4, 4.4, 0.22, 12.0, colCanteraBorder, {
      skipBottom: true,
      groundY: 0.0,
      aoStrength: 0.20,
    });

    // Stepped Cantera Patio Threshold Curbs descending into Sunken Courtyard (Y = 0.25 m intermediate step)
    mbStone.addBox(0, 0.195, -0.42, 15.2, 0.11, 0.36, colIvoryPlaster, { skipBottom: true, groundY: 0.14 });
    mbStone.addBox(0, 0.195, 11.22, 15.2, 0.11, 0.36, colIvoryPlaster, { skipBottom: true, groundY: 0.14 });
    mbStone.addBox(-7.42, 0.195, 5.4, 0.36, 0.11, 11.3, colIvoryPlaster, { skipBottom: true, groundY: 0.14 });
    mbStone.addBox(7.42, 0.195, 5.4, 0.36, 0.11, 11.3, colIvoryPlaster, { skipBottom: true, groundY: 0.14 });

    // Sculpted 3D Beveled Handmade Clay Tile Courts (ladrillo de barro recocido)
    const clayRed = shadeColor(colTerracotta, 0.88);
    const clayOchre = shadeColor(colHoneyWood, 0.86);
    // North Exhibition Gallery court (18 x 12 = 216 beveled pavers)
    addBeveledClayTileCourt(mbClay, -10.8, 10.8, -14.8, -1.2, 0.36, 18, 12, clayRed, clayOchre, 0.016);
    // Sunken Central Sunlit Patio court (12 x 10 = 120 beveled pavers at Y = 0.14 m)
    addBeveledClayTileCourt(mbClay, -7.1, 7.1, -0.1, 10.9, 0.14, 12, 10, clayOchre, clayRed, 0.015);
    // West & East Cloister Ambulatory runners (3 x 10 = 30 pavers each)
    addBeveledClayTileCourt(mbClay, -11.1, -8.0, -0.4, 11.2, 0.36, 3, 10, clayRed, clayOchre, 0.015);
    addBeveledClayTileCourt(mbClay, 8.0, 11.1, -0.4, 11.2, 0.36, 3, 10, clayRed, clayOchre, 0.015);
    // South Cloister Entrance Gallery runner (16 x 3 = 48 pavers)
    addBeveledClayTileCourt(mbClay, -10.8, 10.8, 11.7, 14.9, 0.36, 16, 3, clayRed, clayOchre, 0.015);

    childNodes.push(scene.addNode({ name: "Clay_Tile_Gallery_Floor", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Monolithic_Stucco_Gallery_Walls (Minimalist Barragan ivory & terracotta planes)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Monolithic_Stucco_Gallery_Walls");
    const mbPlaster = grp.addPrimitive(matStuccoWall, "monolithic_ivory_and_terracotta_planes");
    const mbVigas = grp.addPrimitive(matTimberSabino, "exposed_ceiling_vigas");

    // North Perimeter Double-Height Gallery Wall (Z = -15.65, X in [-12, +12], Y = 0.36 .. 10.36 m)
    mbPlaster.addBox(0, 5.36, -15.65, 24.0, 10.0, 0.70, colIvoryPlaster, {
      skipBottom: true,
      groundY: 0.36,
      aoStrength: 0.32,
    });
    // West & East Perimeter Exhibition Walls (North Half Z in [-15.3, -0.8], Y = 0.36 .. 10.10 m)
    // Pierced by tall arched lattice window openings at Z = -10.5 and Z = -5.2!
    for (const side of [-1, 1]) {
      const wx = side * 11.65;
      // Lower sill wall (Y = 0.36 .. 1.35 m)
      mbPlaster.addBox(wx, 0.855, -8.05, 0.70, 0.99, 14.5, colIvoryPlaster, {
        skipBottom: true,
        groundY: 0.36,
        aoStrength: 0.34,
      });
      // Solid piers flanking the two tall celosia windows
      for (const [pz, pLen] of [
        [-14.1, 2.4],
        [-8.0, 2.2],
        [-2.2, 2.8],
      ]) {
        mbPlaster.addBox(wx, 5.23, pz, 0.70, 9.74, pLen, colIvoryPlaster, {
          skipBottom: true,
          groundY: 0.36,
          aoStrength: 0.30,
        });
      }
      // Upper wall lintel above windows (Y = 6.35 .. 10.10 m)
      mbPlaster.addBox(wx, 8.225, -8.05, 0.70, 3.75, 14.5, colIvoryPlaster, {
        groundY: 0.36,
        aoStrength: 0.24,
      });

      // Lower Cloister Perimeter Walls (South Half Z in [-0.8, +16.0], Y = 0.36 .. 8.80 m)
      mbPlaster.addBox(wx, 4.58, 7.6, 0.70, 8.44, 16.8, colIvoryPlaster, {
        skipBottom: true,
        groundY: 0.36,
        aoStrength: 0.32,
      });
    }

    // South Cloister Entrance Facade Wall with Central Carved Portal Opening (Z = +15.65, Y = 0.36 .. 8.80 m)
    mbPlaster.addBox(-7.2, 4.58, 15.65, 9.6, 8.44, 0.70, colIvoryPlaster, {
      skipBottom: true,
      groundY: 0.36,
      aoStrength: 0.32,
    });
    mbPlaster.addBox(7.2, 4.58, 15.65, 9.6, 8.44, 0.70, colIvoryPlaster, {
      skipBottom: true,
      groundY: 0.36,
      aoStrength: 0.32,
    });
    mbPlaster.addBox(0, 6.95, 15.65, 4.8, 3.70, 0.70, colIvoryPlaster, {
      groundY: 0.36,
      aoStrength: 0.24,
    });
    mbPlaster.addArch(0, 0.36, 15.65, 4.8, 4.74, 0.76, 0.52, 16, shadeColor(colTerracotta, 0.96), {
      spandrel: true,
      keystone: false,
      groundY: 0.36,
      aoStrength: 0.28,
    });

    // SIGNATURE LUIS BARRAGAN BURNT-TERRACOTTA MONOLITHIC FEATURE WALL (#E06D3E)
    // Backing the Floating Sculptural Staircase along X = -7.65, Z in [-14.8, -1.6], Y = 0.36 .. 9.85 m
    mbPlaster.addBox(-7.65, 5.105, -8.2, 0.72, 9.49, 13.2, colTerracotta, {
      skipBottom: true,
      groundY: 0.36,
      aoStrength: 0.30,
    });
    // Recessed vertical golden-shadow niche carved into the terracotta plane
    mbPlaster.addBox(-7.26, 3.20, -4.2, 0.08, 3.60, 1.35, shadeColor(colTerracotta, 0.68), {
      groundY: 0.36,
      aoStrength: 0.38,
    });

    // Transverse Gallery-to-Patio Threshold Wall (Z = -1.15, X in [-11.3, +11.3], Y = 0.36 .. 9.60 m)
    // Pierced by 3 serene deep-set semicircular Barragan arches opening the Gallery onto the Sunlit Courtyard!
    mbPlaster.addArcadeRow(0, 0.36, -1.15, 3, 5.4, 5.20, 0.78, 0.95, colIvoryPlaster, {
      segs: 18,
      plinthHeight: 0.32,
      corniceHeight: 0.36,
      keystone: false,
      groundY: 0.36,
      aoStrength: 0.30,
    });
    // Flanking solid wing piers & high clerestory plaster plane above the 3 threshold arches
    mbPlaster.addBox(-9.7, 4.98, -1.15, 3.2, 9.24, 0.78, colIvoryPlaster, {
      skipBottom: true,
      groundY: 0.36,
      aoStrength: 0.30,
    });
    mbPlaster.addBox(9.7, 4.98, -1.15, 3.2, 9.24, 0.78, colIvoryPlaster, {
      skipBottom: true,
      groundY: 0.36,
      aoStrength: 0.30,
    });
    mbPlaster.addBox(0, 7.58, -1.15, 16.2, 4.04, 0.78, colIvoryPlaster, {
      groundY: 4.5,
      aoStrength: 0.22,
    });

    // Upper Mezzanine Exhibition Catwalk & Monolithic Plaster Parapet (Y = 4.80 .. 5.92 m)
    // L-shaped mezzanine gallery along East side (X in [+5.2, +11.3], Z in [-15.3, -1.55]) & North side (X in [+3.4, +11.3], Z in [-15.3, -11.4])
    mbPlaster.addBox(8.25, 4.66, -8.4, 6.1, 0.28, 13.7, colIvoryPlaster, { groundY: 0.36, aoStrength: 0.26 });
    mbPlaster.addBox(5.35, 5.26, -8.4, 0.34, 1.20, 13.7, shadeColor(colIvoryPlaster, 0.97), {
      groundY: 4.5,
      aoStrength: 0.20,
    });
    // Hand-rubbed honey cedar coping cap along mezzanine parapet
    mbVigas.addBox(5.35, 5.90, -8.4, 0.42, 0.08, 13.75, colHoneyWood, { groundY: 4.5, aoStrength: 0.16 });

    // Exposed Dark Sabino Ceiling Vigas (beams) & Carved Corbel Shoes spanning North Gallery at Y = 9.45 m
    for (let v = 0; v < 9; v++) {
      const vz = -14.6 + v * 1.56;
      mbVigas.addBox(1.8, 9.48, vz, 18.2, 0.32, 0.20, colDarkWalnut, { groundY: 4.5, aoStrength: 0.22 });
      // Carved corbel brackets (zapatas) at both wall bearings
      mbVigas.addBox(-6.8, 9.24, vz, 0.85, 0.18, 0.24, shadeColor(colDarkWalnut, 0.90), {
        groundY: 4.5,
        aoStrength: 0.26,
      });
      mbVigas.addBox(10.8, 9.24, vz, 0.85, 0.18, 0.24, shadeColor(colDarkWalnut, 0.90), {
        groundY: 4.5,
        aoStrength: 0.26,
      });
    }
    // Mezzanine underside vigas at Y = 4.40 m
    for (let mv = 0; mv < 8; mv++) {
      const vz = -14.4 + mv * 1.72;
      mbVigas.addBox(8.3, 4.40, vz, 5.9, 0.24, 0.16, colDarkWalnut, { groundY: 0.36, aoStrength: 0.32 });
    }

    // Perimeter coping cornice crowning the gallery walls at Y = 10.05 .. 10.42 m
    mbPlaster.addCorniceProfile(0, 10.06, -15.65, 24.0, 0.26, null, colCanteraBorder, {
      height: 0.36,
      zOffset: 0.35,
      groundY: 8.0,
      aoStrength: 0.15,
    });

    childNodes.push(scene.addNode({ name: "Monolithic_Stucco_Gallery_Walls", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Floating_Sculptural_Staircase (Cantilevered riser-less timber & stone treads)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Floating_Sculptural_Staircase");
    const mbTimber = grp.addPrimitive(matTimberSabino, "floating_cantilevered_treads");
    const mbStone = grp.addPrimitive(matStuccoWall, "cantilevered_landing_and_corbels");
    const mbBronze = grp.addPrimitive(matBronzeArt, "sculptural_stair_handrail");

    // Helper for a single open-riser cantilevered sculptural tread with bullnose front & back edges
    const addCantileverTread = (cx, yTop, cz, spanLen, treadDepth, yaw, rootOffset) => {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xform = (lx, ly, lz) => [cx + lx * cy + lz * sy, yTop + ly, cz - lx * sy + lz * cy];

      const thick = 0.085;
      // Embedded tapered stone anchor block projecting slightly from monolithic wall
      const rootP = xform(rootOffset, -thick * 0.65, 0);
      mbStone.addBox(rootP[0], rootP[1], rootP[2], 0.42, thick * 1.35, treadDepth * 0.82, colCanteraBorder, {
        yaw,
        groundY: 0.36,
        aoStrength: 0.28,
      });

      // Solid seasoned parota/sabino plank core (zero risers — open air gap above & below!)
      const coreP = xform(0, -thick * 0.5, 0);
      mbTimber.addBox(coreP[0], coreP[1], coreP[2], spanLen, thick, treadDepth - 0.07, colHoneyWood, {
        yaw,
        groundY: 0.36,
        aoStrength: 0.22,
      });

      // Rounded bullnose leading & trailing edges via swept horizontal tubes
      const halfSpan = spanLen * 0.5;
      const halfD = (treadDepth - 0.07) * 0.5;
      for (const zSign of [-1, 1]) {
        const a = xform(-halfSpan, -thick * 0.5, zSign * halfD);
        const b = xform(halfSpan, -thick * 0.5, zSign * halfD);
        mbTimber.addTube([a, b], thick * 0.5, 8, shadeColor(colHoneyWood, 0.94), {
          groundY: 0.36,
          aoStrength: 0.20,
        });
      }

      // Subtle bronze wall-anchor collar pin
      const pinP = xform(rootOffset * 0.82, -thick * 0.5, 0);
      mbBronze.addBox(pinP[0], pinP[1], pinP[2], 0.08, thick + 0.02, treadDepth * 0.5, colBronze, {
        yaw,
        groundY: 0.36,
        aoStrength: 0.20,
      });
    };

    // Flight 1: 14 cantilevered open treads projecting Eastward from Burnt-Terracotta Wall (X = -7.29 -> -4.85)
    // Ascending South-to-North from (Z = -2.6, Y = 0.51) to (Z = -10.4, Y = 2.46 m)
    const f1Count = 14;
    const f1RailPts = [];
    for (let i = 0; i < f1Count; i++) {
      const u = i / (f1Count - 1);
      const tz = -2.6 - u * 7.8;
      const ty = 0.51 + i * 0.15;
      addCantileverTread(-6.05, ty, tz, 2.35, 0.36, 0.0, -1.05);
      f1RailPts.push([-4.95, ty + 0.94, tz]);
      if (i % 2 === 0 || i === f1Count - 1) {
        mbBronze.addCylinder(-4.95, ty - 0.04, tz, 0.018, 0.018, 0.98, 6, colBronze, {
          capBottom: false,
          groundY: 0.36,
          aoStrength: 0.20,
        });
      }
    }

    // Cantilevered Monolithic Mid-Landing Platform in North-West Corner (X in [-7.28, -3.70], Z in [-15.25, -10.85], Y = 2.62 m)
    mbStone.addBox(-5.49, 2.52, -13.05, 3.58, 0.20, 4.40, colIvoryPlaster, {
      groundY: 0.36,
      aoStrength: 0.24,
    });
    mbTimber.addBox(-5.49, 2.64, -13.05, 3.44, 0.05, 4.26, colHoneyWood, {
      skipBottom: true,
      groundY: 0.36,
      aoStrength: 0.18,
    });

    // Flight 2: 14 cantilevered open treads projecting Southward from North Gallery Wall (Z = -15.30 -> -12.85)
    // Ascending West-to-East from Mid-Landing (X = -3.35, Y = 2.77) to Mezzanine Gallery (X = +4.95, Y = 4.72 m)
    const f2Count = 14;
    const f2RailPts = [];
    for (let i = 0; i < f2Count; i++) {
      const u = i / (f2Count - 1);
      const tx = -3.35 + u * 8.30;
      const ty = 2.77 + i * 0.15;
      addCantileverTread(tx, ty, -14.08, 2.35, 0.36, Math.PI * 0.5, -1.05);
      f2RailPts.push([tx, ty + 0.94, -12.98]);
      if (i % 2 === 0 || i === f2Count - 1) {
        mbBronze.addCylinder(tx, ty - 0.04, -12.98, 0.018, 0.018, 0.98, 6, colBronze, {
          capBottom: false,
          groundY: 0.36,
          aoStrength: 0.20,
        });
      }
    }

    // Continuous flowing sculptural handrail ribbon uniting Flight 1 -> Mid-Landing -> Flight 2
    const fullHandrail = [
      [-4.95, 1.32, -2.15],
      ...f1RailPts,
      [-4.95, 3.56, -11.05],
      [-3.85, 3.56, -11.05],
      [-3.85, 3.65, -12.98],
      ...f2RailPts,
      [5.35, 5.76, -12.98],
    ];
    mbTimber.addTube(fullHandrail, 0.044, 8, colDarkWalnut, { groundY: 0.36, aoStrength: 0.18 });
    const lowerCable = fullHandrail.map((p) => [p[0], p[1] - 0.42, p[2]]);
    mbBronze.addTube(lowerCable, 0.018, 6, colBronze, { groundY: 0.36, aoStrength: 0.18 });

    // Mid-landing corner posts
    for (const [px, pz] of [
      [-4.95, -11.05],
      [-3.85, -11.05],
      [-3.85, -12.98],
    ]) {
      mbBronze.addCylinder(px, 2.62, pz, 0.022, 0.022, 0.96, 6, colBronze, {
        capBottom: false,
        groundY: 0.36,
        aoStrength: 0.20,
      });
    }

    childNodes.push(scene.addNode({ name: "Floating_Sculptural_Staircase", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Carved_Timber_Lattice_Screens (Turned Mudejar-Tapatio celosias & portal doors)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Carved_Timber_Lattice_Screens");
    const mbWood = grp.addPrimitive(matTimberSabino, "carved_turned_spindle_lattices");
    const mbBronze = grp.addPrimitive(matBronzeArt, "door_studs_and_hardware");

    // 4 Tall Gallery Window Celosia Screens filtering golden light on West & East exhibition walls
    // Window openings at X = ±11.55, Z = -10.85 and Z = -5.20, Y = 1.35 .. 6.35 m (width 3.6 m, height 5.0 m)
    for (const side of [-1, 1]) {
      const lx = side * 11.55;
      for (const lz of [-10.95, -5.10]) {
        addCarvedLatticeScreen(mbWood, lx, 1.35, lz, 3.65, 5.00, Math.PI * 0.5, 9, 4, colDarkWalnut, colHoneyWood);
      }
    }

    // Upper Cloister Overlook Celosia Screen spanning above the Gallery-to-Patio Archway (Z = -1.15, Y = 5.65 .. 8.35 m)
    addCarvedLatticeScreen(mbWood, -4.6, 5.65, -0.72, 4.4, 2.65, 0.0, 10, 2, colDarkWalnut, colHoneyWood);
    addCarvedLatticeScreen(mbWood, 4.6, 5.65, -0.72, 4.4, 2.65, 0.0, 10, 2, colDarkWalnut, colHoneyWood);

    // Monumental Double-Leaf Carved Sabino Entrance Doors + Arched Fanlight Lattice at South Portal (Z = +15.55)
    for (const side of [-1, 1]) {
      const dx = side * 1.05;
      mbWood.addBox(dx, 1.88, 15.55, 2.04, 3.04, 0.12, colDarkWalnut, { groundY: 0.36, aoStrength: 0.28 });
      // Coffered raised carved door panels
      for (let py = 0; py < 3; py++) {
        for (let px = -1; px <= 1; px += 2) {
          mbWood.addBox(dx + px * 0.44, 0.88 + py * 0.96, 15.47, 0.68, 0.74, 0.05, colHoneyWood, {
            groundY: 0.36,
            aoStrength: 0.24,
          });
          // Forged bronze colonial clavos (boss studs)
          mbBronze.addSphere(dx + px * 0.44, 0.88 + py * 0.96, 15.43, 0.045, 0.045, 0.03, 5, 6, colGoldBronze, {
            groundY: 0.36,
            aoStrength: 0.15,
          });
        }
      }
      // Bronze ring door knocker
      mbBronze.addRing(side * 0.24, 1.55, 15.43, 0.07, 0.10, 0.03, 10, colGoldBronze, {
        groundY: 0.36,
        aoStrength: 0.15,
      });
    }
    // Transom lattice screen above South entrance doors (Y = 3.42 .. 4.72 m)
    addCarvedLatticeScreen(mbWood, 0, 3.42, 15.55, 4.10, 1.28, 0.0, 11, 1, colDarkWalnut, colHoneyWood);

    childNodes.push(scene.addNode({ name: "Carved_Timber_Lattice_Screens", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Sunlit_Cloister_Courtyard (3-sided arched portales, terracotta tile eaves & citrus trees)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sunlit_Cloister_Courtyard");
    const mbPlaster = grp.addPrimitive(matStuccoWall, "cloister_arcades_and_parapets");
    const mbTile = grp.addPrimitive(matClayFloor, "cloister_terracotta_tile_roofs");
    const mbTimber = grp.addPrimitive(matTimberSabino, "cloister_eave_rafters");
    const mbTrees = grp.addPrimitive(matFoliageCitrus, "patio_orange_trees");

    // West & East Cloister Arcades facing Sunken Patio (X = ±7.75, Z in [-0.6, +11.4], 3 serene bays each)
    mbPlaster.addArcadeRow(-7.75, 0.36, 5.4, 3, 4.0, 4.44, 0.62, 0.68, colIvoryPlaster, {
      yaw: Math.PI * 0.5,
      segs: 16,
      plinthHeight: 0.34,
      corniceHeight: 0.36,
      keystone: false,
      groundY: 0.36,
      aoStrength: 0.28,
    });
    mbPlaster.addArcadeRow(7.75, 0.36, 5.4, 3, 4.0, 4.44, 0.62, 0.68, colIvoryPlaster, {
      yaw: -Math.PI * 0.5,
      segs: 16,
      plinthHeight: 0.34,
      corniceHeight: 0.36,
      keystone: false,
      groundY: 0.36,
      aoStrength: 0.28,
    });
    // South Cloister Arcade facing North into Sunken Patio (Z = +11.45, X in [-7.5, +7.5], 3 bays)
    mbPlaster.addArcadeRow(0, 0.36, 11.45, 3, 5.0, 4.44, 0.62, 0.72, colIvoryPlaster, {
      yaw: Math.PI,
      segs: 16,
      plinthHeight: 0.34,
      corniceHeight: 0.36,
      keystone: false,
      groundY: 0.36,
      aoStrength: 0.28,
    });

    // Upper Cloister Terrace Wall & Arcade Piers supporting the Sloped Terracotta Tile Eaves (Y = 4.80 .. 8.35 m)
    for (const side of [-1, 1]) {
      mbPlaster.addBox(side * 7.75, 5.38, 5.4, 0.54, 1.16, 12.2, shadeColor(colIvoryPlaster, 0.98), {
        groundY: 4.5,
        aoStrength: 0.20,
      });
      for (const pz of [-0.5, 3.45, 7.35, 11.3]) {
        mbPlaster.addBox(side * 7.75, 7.12, pz, 0.56, 2.35, 0.56, colIvoryPlaster, {
          groundY: 4.5,
          aoStrength: 0.20,
        });
      }
      // Exposed ambulatory wood ceiling beams
      for (let b = 0; b < 8; b++) {
        const bz = -0.2 + b * 1.62;
        mbTimber.addBox(side * 9.65, 4.58, bz, 3.6, 0.20, 0.15, colDarkWalnut, {
          groundY: 0.36,
          aoStrength: 0.32,
        });
      }
    }
    mbPlaster.addBox(0, 5.38, 11.45, 15.6, 1.16, 0.54, shadeColor(colIvoryPlaster, 0.98), {
      groundY: 4.5,
      aoStrength: 0.20,
    });
    for (const px of [-4.9, 0.0, 4.9]) {
      mbPlaster.addBox(px, 7.12, 11.45, 0.56, 2.35, 0.56, colIvoryPlaster, {
        groundY: 4.5,
        aoStrength: 0.20,
      });
    }

    // Sloped Tapatio Terracotta Barrel-Tile Cloister Roofs (teja de barro) framing the Open Sky Patio
    // West cloister roof sloping inward (+X) from outer wall Y = 9.95 m down to eave Y = 8.30 m
    mbTile.addPitchedTileRoof(-9.65, 8.30, 7.4, 4.1, 1.55, 16.4, colTerracotta, {
      yaw: 0.0,
      singleSlope: true,
      overhang: 0.32,
      tilePitch: 0.42,
      maxCourses: 34,
      groundY: 8.0,
    });
    // East cloister roof sloping inward (-X)
    mbTile.addPitchedTileRoof(9.65, 8.30, 7.4, 4.1, 1.55, 16.4, colTerracotta, {
      yaw: Math.PI,
      singleSlope: true,
      overhang: 0.32,
      tilePitch: 0.42,
      maxCourses: 34,
      groundY: 8.0,
    });
    // South cloister roof sloping inward (-Z)
    mbTile.addPitchedTileRoof(0, 8.30, 13.65, 15.0, 1.55, 4.2, colTerracotta, {
      ridgeAlong: "x",
      yaw: Math.PI,
      singleSlope: true,
      overhang: 0.32,
      tilePitch: 0.42,
      maxCourses: 32,
      groundY: 8.0,
    });

    // 4 Sculpted Artesanal Terracotta Planter Urns + Bitter-Orange Courtyard Trees (Naranjos) in Patio Corners
    const patioCorners = [
      [-5.35, 1.45, 1301],
      [5.35, 1.45, 1302],
      [-5.35, 9.35, 1303],
      [5.35, 9.35, 1304],
    ];
    for (const [ux, uz, seed] of patioCorners) {
      mbTile.addLathe(
        ux,
        0.14,
        uz,
        [
          [0.48, 0.0],
          [0.44, 0.14],
          [0.64, 0.46],
          [0.72, 0.72],
          [0.64, 0.88],
          [0.74, 0.96],
          [0.58, 0.98],
          [0.54, 0.78],
          [0.0, 0.78],
        ],
        20,
        shadeColor(colTerracotta, 0.92),
        { groundY: 0.14, aoStrength: 0.28 }
      );

      mbTrees.addTreeCluster(ux, 0.86, uz, 1, 0.5, 4.4, colDarkWalnut, colJade, {
        seed,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: 0.14,
        aoStrength: 0.22,
      });

      // Ripe golden-amber courtyard oranges nestled around the citrus canopy!
      for (let f = 0; f < 6; f++) {
        const fa = (TAU * f) / 6 + seed * 0.3;
        const fr = 0.88 + (f % 2) * 0.22;
        const fy = 3.35 + (f % 3) * 0.34;
        mbTile.addSphere(ux + Math.cos(fa) * fr, fy, uz + Math.sin(fa) * fr, 0.085, 0.085, 0.085, 5, 6, colAmber, {
          groundY: 0.14,
          aoStrength: 0.10,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Sunlit_Cloister_Courtyard", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Basalt_Reflection_Fountain (Quiet monolithic volcanic basalt courtyard basin)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Basalt_Reflection_Fountain");
    const mbBasalt = grp.addPrimitive(matBasaltStone, "monolithic_basalt_basin");
    const mbAccent = grp.addPrimitive(matStuccoWall, "fountain_stele_wall");
    const mbWood = grp.addPrimitive(matTimberSabino, "cantilevered_aqueduct_spout");
    const mbWater = grp.addPrimitive(matWaterMirror, "fountain_mirror_water_and_stream");

    const fx = 0.0;
    const fz = 5.45;
    const yPatio = 0.14;

    // Monolithic honed volcanic basalt square reflection basin (4.2 x 4.2 m, Y = 0.14 .. 0.78 m)
    mbBasalt.addBox(fx, yPatio + 0.08, fz, 4.20, 0.16, 4.20, colBasalt, {
      skipBottom: true,
      groundY: yPatio,
      aoStrength: 0.34,
    });
    // 4 thick monolithic basalt coping walls
    mbBasalt.addBox(fx, yPatio + 0.40, fz + 1.86, 4.20, 0.48, 0.48, colBasalt, {
      skipBottom: true,
      groundY: yPatio,
      aoStrength: 0.28,
    });
    mbBasalt.addBox(fx, yPatio + 0.40, fz - 1.86, 4.20, 0.48, 0.48, colBasalt, {
      skipBottom: true,
      groundY: yPatio,
      aoStrength: 0.28,
    });
    mbBasalt.addBox(fx - 1.86, yPatio + 0.40, fz, 0.48, 0.48, 3.24, colBasalt, {
      skipBottom: true,
      groundY: yPatio,
      aoStrength: 0.28,
    });
    mbBasalt.addBox(fx + 1.86, yPatio + 0.40, fz, 0.48, 0.48, 3.24, colBasalt, {
      skipBottom: true,
      groundY: yPatio,
      aoStrength: 0.28,
    });

    // Tranquil dark jade-basalt mirror water plane at Y = 0.58 m
    mbWater.addBox(fx, yPatio + 0.44, fz, 3.26, 0.04, 3.26, shadeColor(colJade, 0.55), {
      skipBottom: true,
      groundY: yPatio,
      aoStrength: 0.06,
    });

    // Asymmetric Luis Barragan burnt-terracotta stele wall & cantilevered carved timber gargola aqueduct
    mbAccent.addBox(fx - 1.35, yPatio + 1.15, fz - 1.86, 1.45, 2.30, 0.42, colTerracotta, {
      skipBottom: true,
      groundY: yPatio,
      aoStrength: 0.26,
    });
    // U-channel cantilevered Sabino aqueduct beam projecting over basin at Y = 1.92 m
    mbWood.addBox(fx - 1.15, yPatio + 1.76, fz - 1.10, 0.30, 0.14, 1.85, colDarkWalnut, {
      groundY: yPatio,
      aoStrength: 0.20,
    });
    mbWood.addBox(fx - 1.26, yPatio + 1.86, fz - 1.10, 0.07, 0.12, 1.85, colDarkWalnut, {
      groundY: yPatio,
      aoStrength: 0.20,
    });
    mbWood.addBox(fx - 1.04, yPatio + 1.86, fz - 1.10, 0.07, 0.12, 1.85, colDarkWalnut, {
      groundY: yPatio,
      aoStrength: 0.20,
    });
    mbWater.addBox(fx - 1.15, yPatio + 1.84, fz - 1.08, 0.15, 0.04, 1.80, shadeColor(colAmber, 0.92), {
      groundY: yPatio,
      aoStrength: 0.06,
    });

    // Graceful parabolic golden-ivory water stream pouring into concentric patio ripples
    const streamPts = [];
    for (let s = 0; s <= 10; s++) {
      const t = s / 10;
      const sz = fz - 0.16 + 0.56 * t;
      const sy = yPatio + 1.83 - 1.38 * t * t;
      streamPts.push([fx - 1.15, sy, sz]);
    }
    mbWater.addTube(streamPts, 0.036, 8, shadeColor(colIvoryPlaster, 1.02), {
      groundY: yPatio,
      aoStrength: 0.06,
    });
    const impX = fx - 1.15;
    const impZ = fz + 0.40;
    for (const [r0, r1] of [
      [0.10, 0.16],
      [0.28, 0.34],
      [0.52, 0.57],
      [0.82, 0.86],
    ]) {
      mbWater.addRing(impX, yPatio + 0.465, impZ, r0, r1, 0.018, 22, shadeColor(colAmber, 0.96), {
        groundY: yPatio,
        aoStrength: 0.04,
      });
    }

    // Monolithic carved basalt & sabino contemplation bench beside the fountain (X = +3.35, Z = +5.45)
    mbBasalt.addBox(3.35, yPatio + 0.22, fz - 1.05, 0.52, 0.44, 0.28, colBasalt, {
      skipBottom: true,
      groundY: yPatio,
      aoStrength: 0.32,
    });
    mbBasalt.addBox(3.35, yPatio + 0.22, fz + 1.05, 0.52, 0.44, 0.28, colBasalt, {
      skipBottom: true,
      groundY: yPatio,
      aoStrength: 0.32,
    });
    mbWood.addBox(3.35, yPatio + 0.48, fz, 0.62, 0.09, 2.85, colHoneyWood, {
      groundY: yPatio,
      aoStrength: 0.22,
    });

    childNodes.push(scene.addNode({ name: "Basalt_Reflection_Fountain", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Curated_Art_Plinths (Gallery pedestals, geometric sculptures & wall triptychs)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Curated_Art_Plinths");
    const mbPlinth = grp.addPrimitive(matStuccoWall, "gallery_exhibition_plinths");
    const mbBronze = grp.addPrimitive(matBronzeArt, "sculpted_bronze_exhibits");
    const mbCeramic = grp.addPrimitive(matClayFloor, "ceramic_and_relief_artworks");
    const mbWood = grp.addPrimitive(matTimberSabino, "art_shadowbox_frames");

    // 6 Curated Exhibition Plinths in the Main Exhibition Hall & Mezzanine
    const plinthSpecs = [
      [-1.8, 0.36, -11.2, 1.15, 1.08, "torus_knot"],
      [1.8, 0.36, -11.2, 1.05, 1.24, "brunido_vessel"],
      [-1.8, 0.36, -6.2, 1.05, 1.18, "equilibrium"],
      [1.8, 0.36, -6.2, 1.20, 0.98, "jade_totem"],
      [8.4, 4.80, -10.8, 0.88, 1.06, "brunido_vessel"],
      [8.4, 4.80, -5.6, 0.88, 1.12, "equilibrium"],
    ];

    for (const [px, yFloor, pz, w, h, kind] of plinthSpecs) {
      // Recessed walnut shadow toe-kick + monolithic ivory plaster museum pedestal
      mbWood.addBox(px, yFloor + 0.04, pz, w - 0.10, 0.08, w - 0.10, colDarkWalnut, {
        skipBottom: true,
        groundY: yFloor,
        aoStrength: 0.34,
      });
      mbPlinth.addBox(px, yFloor + 0.08 + (h - 0.08) * 0.5, pz, w, h - 0.08, w, colIvoryPlaster, {
        skipBottom: true,
        groundY: yFloor,
        aoStrength: 0.24,
      });
      const yTop = yFloor + h;

      if (kind === "torus_knot") {
        // Contemporary burnished-bronze sculptural ribbon loop
        mbWood.addCylinder(px, yTop, pz, 0.32, 0.30, 0.08, 18, colDarkWalnut, { groundY: yTop });
        const knotPts = [];
        for (let k = 0; k <= 36; k++) {
          const a = (TAU * k) / 36;
          const r = 0.28 + 0.11 * Math.cos(3 * a);
          const kx = px + r * Math.cos(2 * a);
          const kz = pz + r * Math.sin(2 * a);
          const ky = yTop + 0.48 + 0.24 * Math.sin(3 * a);
          knotPts.push([kx, ky, kz]);
        }
        mbBronze.addTube(knotPts, 0.055, 8, colGoldBronze, { groundY: yTop, aoStrength: 0.16 });
      } else if (kind === "brunido_vessel") {
        // Jalisco Tonala barro brunido sculpted ceramic amphora
        mbCeramic.addLathe(
          px,
          yTop,
          pz,
          [
            [0.16, 0.0],
            [0.14, 0.08],
            [0.34, 0.36],
            [0.38, 0.58],
            [0.24, 0.82],
            [0.14, 0.96],
            [0.20, 1.06],
            [0.16, 1.08],
            [0.11, 0.92],
            [0.0, 0.90],
          ],
          24,
          colTerracotta,
          { groundY: yTop, aoStrength: 0.20 }
        );
      } else if (kind === "equilibrium") {
        // Geometric modernist cone, disc & sphere bronze composition
        mbBronze.addLathe(
          px,
          yTop,
          pz,
          [
            [0.26, 0.0],
            [0.05, 0.54],
            [0.28, 0.58],
            [0.28, 0.63],
            [0.0, 0.63],
          ],
          20,
          colBronze,
          { groundY: yTop, aoStrength: 0.18 }
        );
        mbBronze.addSphere(px, yTop + 0.84, pz, 0.21, 0.21, 0.21, 10, 14, colGoldBronze, {
          groundY: yTop,
          aoStrength: 0.14,
        });
      } else {
        // Jade-patina stacked totem monolith (#2D6A4F + gold rings)
        mbBronze.addLathe(
          px,
          yTop,
          pz,
          [
            [0.28, 0.0],
            [0.22, 0.30],
            [0.12, 0.34],
            [0.25, 0.64],
            [0.11, 0.68],
            [0.20, 0.98],
            [0.0, 1.06],
          ],
          18,
          colJade,
          { groundY: yTop, aoStrength: 0.18 }
        );
        mbBronze.addRing(px, yTop + 0.31, pz, 0.12, 0.24, 0.04, 18, colGoldBronze, { groundY: yTop });
        mbBronze.addRing(px, yTop + 0.65, pz, 0.11, 0.22, 0.04, 18, colGoldBronze, { groundY: yTop });
      }
    }

    // Large Framed Geometric Barragan Triptych Relief Panels hung on North & East Gallery Walls
    for (let t = -1; t <= 1; t++) {
      const cx = 0.2 + t * 2.45;
      const cy = 2.65;
      const cz = -15.24;
      mbWood.addBox(cx, cy, cz, 1.85, 2.35, 0.10, colDarkWalnut, { groundY: 0.36, aoStrength: 0.22 });
      mbPlinth.addBox(cx, cy, cz + 0.04, 1.66, 2.16, 0.05, colIvoryPlaster, { groundY: 0.36, aoStrength: 0.16 });
      const artCol = t === -1 ? colTerracotta : t === 0 ? colGoldBronze : colJade;
      mbCeramic.addBox(cx - 0.18, cy + 0.22, cz + 0.08, 0.92, 1.18, 0.05, artCol, {
        groundY: 0.36,
        aoStrength: 0.14,
      });
      mbBronze.addBox(cx + 0.34, cy - 0.38, cz + 0.10, 0.56, 0.68, 0.04, colHoneyWood, {
        groundY: 0.36,
        aoStrength: 0.12,
      });
    }

    // Museum stanchion posts & tensioned cord around central exhibition court
    const stanchionPts = [
      [-3.1, 0.36, -12.6],
      [3.1, 0.36, -12.6],
      [3.1, 0.36, -4.8],
      [-3.1, 0.36, -4.8],
    ];
    for (let i = 0; i < stanchionPts.length; i++) {
      const [sx, sy, sz] = stanchionPts[i];
      const [nx, , nz] = stanchionPts[(i + 1) % stanchionPts.length];
      mbBronze.addCylinder(sx, sy, sz, 0.14, 0.14, 0.03, 12, colBronze, { capBottom: false, groundY: sy });
      mbBronze.addCylinder(sx, sy + 0.03, sz, 0.022, 0.022, 0.82, 8, colBronze, { capBottom: false, groundY: sy });
      mbBronze.addTube(
        [
          [sx, sy + 0.80, sz],
          [(sx + nx) * 0.5, sy + 0.72, (sz + nz) * 0.5],
          [nx, sy + 0.80, nz],
        ],
        0.014,
        5,
        colHoneyWood,
        { groundY: sy, aoStrength: 0.16 }
      );
    }

    childNodes.push(scene.addNode({ name: "Curated_Art_Plinths", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Gallery_Wash_Lights (Museum track spots, wall-graze bars & cloister lanterns)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Gallery_Wash_Lights");
    const mbBronze = grp.addPrimitive(matBronzeArt, "lighting_tracks_and_housings");
    const mbGlow = grp.addPrimitive(matAmberWash, "warm_amber_wash_emitters");

    // Suspended Bronze Museum Lighting Tracks under North Gallery Ceiling Vigas (Y = 8.85 m)
    const trackXList = [-3.2, 0.2, 3.6, 8.4];
    for (const tx of trackXList) {
      const trackY = tx > 5.0 ? 8.65 : 8.85;
      mbBronze.addTube(
        [
          [tx, trackY, -14.6],
          [tx, trackY, -8.4],
          [tx, trackY, -2.2],
        ],
        0.034,
        6,
        colBasalt,
        { groundY: 4.5, aoStrength: 0.16 }
      );
      // Suspension rods up to vigas
      for (const rz of [-13.8, -8.4, -3.0]) {
        mbBronze.addCylinder(tx, trackY, rz, 0.012, 0.012, 9.35 - trackY, 5, colBronze, {
          capBottom: false,
          capTop: false,
          groundY: 4.5,
        });
      }

      // 6 Articulated cylindrical museum track spotlights along each rail (24 total)
      for (let s = 0; s < 6; s++) {
        const sz = -13.8 + s * 2.25;
        mbBronze.addCylinder(tx, trackY - 0.14, sz, 0.025, 0.025, 0.14, 6, colBronze, {
          capBottom: false,
          groundY: 4.5,
        });
        mbBronze.addLathe(
          tx,
          trackY - 0.42,
          sz,
          [
            [0.085, 0.0],
            [0.092, 0.06],
            [0.076, 0.28],
            [0.0, 0.30],
          ],
          10,
          colBasalt,
          { groundY: 4.5, aoStrength: 0.14 }
        );
        mbGlow.addCylinder(tx, trackY - 0.43, sz, 0.074, 0.074, 0.03, 10, colAmber, {
          groundY: 4.5,
          aoStrength: 0.02,
        });
      }
    }

    // Recessed Golden-Amber Linear Floor/Cove Grazing Bars washing the Burnt-Terracotta Stair Wall & Triptychs
    for (let g = 0; g < 4; g++) {
      const gz = -13.2 + g * 3.1;
      mbBronze.addBox(-7.08, 0.38, gz, 0.18, 0.04, 2.20, colBasalt, { skipBottom: true, groundY: 0.36 });
      mbGlow.addBox(-7.08, 0.405, gz, 0.10, 0.03, 2.06, colAmber, { skipBottom: true, groundY: 0.36, aoStrength: 0.02 });
    }
    mbBronze.addBox(0.2, 0.38, -14.85, 7.2, 0.04, 0.18, colBasalt, { skipBottom: true, groundY: 0.36 });
    mbGlow.addBox(0.2, 0.405, -14.85, 6.9, 0.03, 0.10, colAmber, {
      skipBottom: true,
      groundY: 0.36,
      aoStrength: 0.02,
    });

    // 8 Warm Colonial Wrought-Bronze Cloister Wall Lanterns along the Courtyard Portales
    const sconceCoords = [
      [-11.18, 2.55, 1.4],
      [-11.18, 2.55, 5.4],
      [-11.18, 2.55, 9.4],
      [11.18, 2.55, 1.4],
      [11.18, 2.55, 5.4],
      [11.18, 2.55, 9.4],
      [-4.8, 2.55, 15.18],
      [4.8, 2.55, 15.18],
    ];
    for (const [lx, ly, lz] of sconceCoords) {
      mbBronze.addBox(lx, ly, lz, 0.16, 0.32, 0.16, colBasalt, { groundY: 0.36 });
      mbBronze.addLathe(
        lx,
        ly + 0.18,
        lz,
        [
          [0.18, 0.0],
          [0.09, 0.12],
          [0.02, 0.22],
        ],
        6,
        colBasalt,
        { groundY: 0.36 }
      );
      mbGlow.addCylinder(lx, ly - 0.10, lz, 0.10, 0.13, 0.28, 6, colAmber, {
        groundY: 0.36,
        aoStrength: 0.02,
      });
    }

    // Subtle submerged amber light under the Basalt Courtyard Fountain aqueduct impact zone
    mbGlow.addRing(0.0 - 1.15, 0.585, 5.45 + 0.40, 0.04, 0.12, 0.03, 12, colAmber, {
      groundY: 0.5,
      aoStrength: 0.02,
    });

    childNodes.push(scene.addNode({ name: "Warm_Gallery_Wash_Lights", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 9. Root Node (PatioClavigero_Root)
  // -------------------------------------------------------------------------
  scene.addNode({
    name: "PatioClavigero_Root",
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
    builderScript: "build_I13.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: clampOffset(entry.catedralOffsetM),
    yawDeg: entry.yawDeg ?? 0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I13:", JSON.stringify(stats));
}

function clampOffset(arr) {
  if (!Array.isArray(arr)) return [0, 0, 0];
  return arr.map((v) => clamp(Number(v) || 0, -1e6, 1e6));
}

buildI13();
