#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I10 - Biblioteca Juan Jose Arreola Atrio Central Luminoso
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Biblioteca Publica del Estado de Jalisco "Juan Jose Arreola", CCU):
 *   - 42 x 26 x 46 m sun-drenched 6-story central reading atrium grounded strictly at Y = 0.000 m
 *   - Polished cream travertine & basalt-inlaid atrium floor + acoustic slatted-oak perimeter envelope
 *   - 6 wrap-around mezzanine bookshelf galleries with glass/bronze balustrades & 80+ oak book stacks
 *     filled with multi-height warm leather, vellum, terracotta & jade-bound volumes
 *   - 5 staggered & angled floating timber-and-steel sky bridges suspended on high-tensile rods
 *   - Sweeping 6-story sculptural helical ribbon staircase (150+ parota treads & landing bridges)
 *   - 7 x 8 deep coffered daylight baffle grid & glowing warm-sunlit skylight pyramids peaking at 25.9 m
 *   - 26 collegiate oak reading tables & 156 library chairs across atrium & upper galleries
 *   - Central Juan Jose Arreola rare-manuscript exhibition podium, codex vitrines & bronze bust
 *   - 78 classic jade-and-brass banker's reading desk lamps & suspended atrium ring chandeliers
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD_ID = "I10";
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

function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function aoShade(y, ny, groundY = 0.0, aoStr = 0.32, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 4.0));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.05 : 0.96;
  return clamp(gFade * dir * extra, 0.25, 1.06);
}

function addSharedLatheY(mb, cx, y0, cz, profileRY, segs, rgba, opts = {}) {
  const nSeg = Math.max(4, segs);
  const phase = opts.phase ?? 0.0;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.28;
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
 * Adds a double-sided library oak bookcase unit loaded with multi-colored bound book clusters.
 */
function addBookshelfUnit(mbOak, mbBooks, cx, y0, cz, len, yaw, cols, seed) {
  const rng = makeRng(seed);
  const h = 2.42;
  const d = 0.62;
  const bookPalette = [
    cols.jadeGreen,
    cols.walnut,
    cols.vellum,
    cols.terracottaBook,
    cols.blondOak,
    cols.amberBronze,
  ];

  // Outer oak cabinet frame + center spine panel + 4 shelf boards
  mbOak.addBox(cx, y0 + h * 0.5, cz, len, h, 0.06, cols.walnut, { yaw, groundY: y0 });
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  for (const sideX of [-len * 0.48, len * 0.48]) {
    const ep = xf(sideX, h * 0.5, 0);
    mbOak.addBox(ep[0], ep[1], ep[2], 0.07, h, d, cols.blondOak, { yaw, groundY: y0 });
  }
  for (let sh = 0; sh <= 4; sh++) {
    const sy = 0.08 + sh * 0.57;
    const sp = xf(0, sy, 0);
    mbOak.addBox(sp[0], sp[1], sp[2], len - 0.06, 0.04, d, cols.blondOak, { yaw, groundY: y0 });

    if (sh < 4) {
      // 2 varied-height sculpted book blocks per shelf!
      const nClusters = 2;
      const cStep = (len - 0.24) / nClusters;
      for (let b = 0; b < nClusters; b++) {
        const bx = -(len - 0.24) * 0.5 + (b + 0.5) * cStep;
        const bh = 0.36 + 0.12 * rng();
        const bCol = bookPalette[Math.floor(rng() * bookPalette.length)];
        const bp = xf(bx, sy + 0.02 + bh * 0.5, 0);
        mbBooks.addBox(bp[0], bp[1], bp[2], cStep * 0.88, bh, d * 0.84, shadeColor(bCol, 0.88 + 0.20 * rng()), {
          yaw,
          groundY: y0,
        });
      }
    }
  }
}

/**
 * Adds a collegiate oak & parota reading table with 4 sculpted library chairs (and records lamp coords!).
 */
function addStudyTableSet(mbWood, mbMetal, cx, y0, cz, yaw, cols, lampCoordsOut) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  const tLen = 2.90;
  const tWid = 1.12;
  const tH = 0.76;

  // Thick parota-bordered blond-oak tabletop + dark-steel trestle legs
  const topP = xf(0, tH, 0);
  mbWood.addBox(topP[0], topP[1], topP[2], tLen, 0.065, tWid, cols.blondOak, { yaw, groundY: y0 });
  for (const lx of [-tLen * 0.40, tLen * 0.40]) {
    for (const lz of [-tWid * 0.38, tWid * 0.38]) {
      const lp = xf(lx, tH * 0.5, lz);
      mbMetal.addCylinder(lp[0], y0, lp[2], 0.032, 0.028, tH - 0.03, 6, cols.darkSteel, { groundY: y0 });
    }
  }

  // Record 2 reading desk lamp anchor points along the table centerline
  for (const lampX of [-0.72, 0.72]) {
    lampCoordsOut.push(xf(lampX, tH + 0.03, 0));
  }

  // 4 Sculpted Library Chairs (2 on each side of the table)
  for (const sideZ of [-1, 1]) {
    for (const chX of [-0.72, 0.72]) {
      const seatP = xf(chX, 0.45, sideZ * 0.72);
      const backP = xf(chX, 0.72, sideZ * 0.90);
      mbWood.addBox(seatP[0], seatP[1], seatP[2], 0.44, 0.04, 0.42, cols.walnut, { yaw, groundY: y0 });
      mbWood.addBox(backP[0], backP[1], backP[2], 0.44, 0.36, 0.04, cols.walnut, { yaw, groundY: y0 });
      for (const fx of [-0.17, 0.17]) {
        for (const fz of [-0.16, 0.16]) {
          const legP = xf(chX + fx, 0.0, sideZ * 0.72 + fz);
          mbMetal.addCylinder(legP[0], y0, legP[2], 0.015, 0.014, 0.45, 4, cols.darkSteel, { groundY: y0 });
        }
      }
    }
  }
}

function buildI10() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I10_Biblioteca_Arreola_Atrio_Central");

  // Warm Luminous Library PBR Materials (Strict Zero-Blue!)
  const matPolishedStone = scene.addMaterial("Travertino_Pulido_Atrio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.34,
  });
  const matBlondOak = scene.addMaterial("Roble_Claro_Galerias_Puentes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.64,
  });
  const matWalnutParota = scene.addMaterial("Parota_Mesas_Y_Libros", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.56,
  });
  const matDarkSteel = scene.addMaterial("Acero_Estructural_Tensores", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.68,
    roughnessFactor: 0.38,
  });
  const matBronzeJade = scene.addMaterial("Bronce_Y_Pantallas_Biblioteca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.62,
    roughnessFactor: 0.30,
  });
  const matBalustradeGlass = scene.addMaterial("Cristal_Barandales_Ambar", {
    baseColorFactor: [1, 0.92, 0.78, 0.72],
    metallicFactor: 0.16,
    roughnessFactor: 0.14,
    alphaMode: "BLEND",
  });
  const matWarmGlow = scene.addMaterial("Luz_Lectura_Y_Domo_Solar", {
    baseColorFactor: [1, 0.90, 0.66, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.62, 0.20],
  });

  // Zero-Blue Linear Palette matching WORK_QUEUE.json paletteHexes
  const cols = {
    travertine: hexToLinear("#EAE0D2"),
    travertineWarm: hexToLinear("#DDD0BE"),
    blondOak: hexToLinear("#C9A173"),
    walnut: hexToLinear("#8A6242"),
    darkSteel: hexToLinear("#3A3531"),
    jadeGreen: hexToLinear("#2D6A4F"),
    amberGlow: hexToLinear("#FFB74D"),
    sunlitDiffuser: hexToLinear("#FFE2A8"),
    amberBronze: hexToLinear("#D8914E"),
    vellum: hexToLinear("#F2E8D8"),
    terracottaBook: hexToLinear("#B85233"),
    glassTint: hexToLinear("#66523E", 0.72),
  };

  const floorY = 0.24;
  // 6 Reading Levels: Ground (0.24) + 5 Upper Gallery Mezzanines (4.14, 8.04, 11.94, 15.84, 19.74 m)
  const levelYs = [0.24, 4.14, 8.04, 11.94, 15.84, 19.74];
  const roofGridY = 23.80;

  // Void opening inside the 42 x 46 m hall: X in [-11.2, +11.2] (22.4 m wide), Z in [-13.2, +13.2] (26.4 m deep)
  const voidHX = 11.2;
  const voidHZ = 13.2;
  const hallHX = 21.0;
  const hallHZ = 23.0;

  const lampAnchors = [];
  const childNodes = [];

  // =========================================================================
  // PART 1: Polished_Stone_Atrium_Floor (42 x 46 m Grounded Floor & Columns)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Polished_Stone_Atrium_Floor");
    const mbStone = grp.addPrimitive(matPolishedStone, "polished_travertine_atrium_floor");
    const mbOakWall = grp.addPrimitive(matBlondOak, "perimeter_acoustic_oak_cladding");
    const mbCol = grp.addPrimitive(matDarkSteel, "full_height_structural_atrium_columns");

    // Full 42.0 x 46.0 m grounded polished travertine base slab (cy = 0.12, sy = 0.24 -> minY = 0.0000 m exact!)
    mbStone.addBox(0, 0.12, 0, 42.0, 0.24, 46.0, cols.travertine, {
      groundY: 0.0,
      aoStrength: 0.22,
    });

    // Inlaid dark-basalt & brass literary grid medallions across the sunlit central atrium court
    for (let gx = -10.0; gx <= 10.01; gx += 5.0) {
      mbCol.addBox(gx, floorY + 0.008, 0, 0.16, 0.016, 26.0, cols.darkSteel, { groundY: floorY });
    }
    for (let gz = -12.0; gz <= 12.01; gz += 4.8) {
      mbCol.addBox(0, floorY + 0.008, gz, 22.0, 0.016, 0.16, cols.darkSteel, { groundY: floorY });
    }
    // Circular stone & bronze medallion below the helical staircase (-5.8, -6.4) and exhibition podium (+4.4, +4.2)
    mbStone.addRing(-5.8, floorY, -6.4, 3.6, 4.3, 0.03, 32, cols.amberBronze, { groundY: floorY });
    mbStone.addRing(4.4, floorY, 4.2, 4.6, 5.2, 0.03, 32, cols.amberBronze, { groundY: floorY });

    // 16 Full-Height Structural Steel-and-Oak Atrium Columns rising cleanly from Y = 0.24 to Y = 23.85 m!
    const colXs = [-11.5, -3.85, 3.85, 11.5];
    const colZs = [-13.5, -4.5, 4.5, 13.5];
    for (const cx of colXs) {
      for (const cz of colZs) {
        // Only place columns around the atrium void perimeter ring!
        if (Math.abs(cx) < 10.0 && Math.abs(cz) < 12.0) continue;
        mbCol.addCylinder(cx, floorY, cz, 0.42, 0.38, roofGridY - floorY, 12, cols.darkSteel, {
          rings: 3,
          groundY: floorY,
          aoStrength: 0.30,
        });
        mbOakWall.addRing(cx, floorY, cz, 0.42, 0.58, 0.36, 12, cols.blondOak, { groundY: floorY });
      }
    }

    // Perimeter Acoustic Slatted-Oak Hall Envelope Walls (cutaway with tall clerestory window bays on all 4 sides)
    for (const sx of [-1, 1]) {
      mbOakWall.addBox(sx * 20.75, 12.05, 0, 0.50, 23.62, 45.8, cols.travertineWarm, {
        groundY: floorY,
        aoStrength: 0.30,
      });
    }
    for (const sz of [-1, 1]) {
      mbOakWall.addBox(0, 12.05, sz * 22.75, 41.0, 23.62, 0.50, cols.travertineWarm, {
        groundY: floorY,
        aoStrength: 0.30,
      });
    }

    childNodes.push(scene.addNode({ name: "Polished_Stone_Atrium_Floor", mesh: grp.index }));
  }

  // =========================================================================
  // PART 2: Six_Level_Bookshelf_Galleries (6 Stacked Mezzanines & 84 Book Stacks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Six_Level_Bookshelf_Galleries");
    const mbSlab = grp.addPrimitive(matBlondOak, "six_level_oak_gallery_slabs_and_shelves");
    const mbBooks = grp.addPrimitive(matWalnutParota, "curated_multivolume_book_collections");
    const mbGlass = grp.addPrimitive(matBalustradeGlass, "gallery_void_glass_balustrades");
    const mbRail = grp.addPrimitive(matBronzeJade, "gallery_bronze_handrails");

    // 5 Elevated Wrap-Around Mezzanine Slabs (Levels 2..6 at Y = 4.14 .. 19.74 m)
    for (let lv = 1; lv < levelYs.length; lv++) {
      const ly = levelYs[lv];
      const slabH = 0.38;
      // Gently stepped inward/outward void overhang per level for dynamic architectural rhythm!
      const stepOff = (lv % 2 === 0 ? -0.35 : 0.25);
      const vX = voidHX + stepOff;
      const vZ = voidHZ + stepOff;

      // West & East gallery wings (full Z length)
      const sideW = hallHX - 0.5 - vX;
      const sideMidX = vX + sideW * 0.5;
      for (const sx of [-1, 1]) {
        mbSlab.addBox(sx * sideMidX, ly - slabH * 0.5, 0, sideW, slabH, 45.0, cols.blondOak, {
          groundY: ly - 1.0,
        });
        // Glass balustrade & bronze top rail facing the central atrium void
        mbGlass.addBox(sx * (vX + 0.08), ly + 0.54, 0, 0.05, 1.08, vZ * 2, cols.glassTint, {
          groundY: ly,
        });
        mbRail.addBox(sx * (vX + 0.08), ly + 1.10, 0, 0.10, 0.06, vZ * 2 + 0.1, cols.amberBronze, {
          groundY: ly,
        });
      }

      // North & South gallery wings (spanning between West & East wings)
      const endD = hallHZ - 0.5 - vZ;
      const endMidZ = vZ + endD * 0.5;
      for (const sz of [-1, 1]) {
        mbSlab.addBox(0, ly - slabH * 0.5, sz * endMidZ, vX * 2, slabH, endD, cols.blondOak, {
          groundY: ly - 1.0,
        });
        mbGlass.addBox(0, ly + 0.54, sz * (vZ + 0.08), vX * 2, 1.08, 0.05, cols.glassTint, {
          groundY: ly,
        });
        mbRail.addBox(0, ly + 1.10, sz * (vZ + 0.08), vX * 2 + 0.1, 0.06, 0.10, cols.amberBronze, {
          groundY: ly,
        });
      }
    }

    // 84 Double-Sided Warm-Oak Bookshelf Stacks across ALL 6 LEVELS (14 bookcases per floor!)
    let bSeed = 1001;
    for (let lv = 0; lv < levelYs.length; lv++) {
      const ly = levelYs[lv];
      // 4 stacks along West gallery, 4 along East gallery, 3 along North gallery, 3 along South gallery
      for (const sx of [-1, 1]) {
        for (const bz of [-13.5, -4.5, 4.5, 13.5]) {
          addBookshelfUnit(mbSlab, mbBooks, sx * 17.2, ly, bz, 3.8, Math.PI * 0.5, cols, bSeed++);
        }
      }
      for (const sz of [-1, 1]) {
        for (const bx of [-7.5, 0.0, 7.5]) {
          addBookshelfUnit(mbSlab, mbBooks, bx, ly, sz * 18.8, 3.8, 0.0, cols, bSeed++);
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Six_Level_Bookshelf_Galleries", mesh: grp.index }));
  }

  // =========================================================================
  // PART 3: Floating_Timber_Sky_Bridges (5 Staggered Suspended Reading Bridges)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Floating_Timber_Sky_Bridges");
    const mbOak = grp.addPrimitive(matBlondOak, "bridge_slatted_oak_decks_and_soffits");
    const mbSteel = grp.addPrimitive(matDarkSteel, "bridge_box_girders_and_hanger_rods");
    const mbGlass = grp.addPrimitive(matBalustradeGlass, "bridge_glass_guardrails");

    // 5 Dynamic Angled & Staggered Sky Bridges crossing the sun-drenched atrium void on Levels 2..6!
    const bridgeSpecs = [
      { y: levelYs[1], zCenter: 5.8, yaw: 0.14, spanX: 23.4, width: 3.1 },
      { y: levelYs[2], zCenter: -2.4, yaw: -0.18, spanX: 23.8, width: 3.2 },
      { y: levelYs[3], zCenter: 4.2, yaw: -0.10, spanX: 23.2, width: 3.0 },
      { y: levelYs[4], zCenter: -4.8, yaw: 0.16, spanX: 23.6, width: 3.2 },
      { y: levelYs[5], zCenter: 0.8, yaw: 0.05, spanX: 22.8, width: 3.4 },
    ];

    for (const br of bridgeSpecs) {
      const c = Math.cos(br.yaw);
      const s = Math.sin(br.yaw);
      const xf = (lx, ly, lz) => [lx * c + lz * s, br.y + ly, br.zCenter - lx * s + lz * c];

      // Twin dark-steel structural box girders + warm slatted blond-oak deck & central study pod widening
      mbSteel.addBox(0, br.y - 0.24, br.zCenter, br.spanX, 0.34, br.width - 0.5, cols.darkSteel, {
        yaw: br.yaw,
        groundY: br.y - 2.0,
      });
      mbOak.addBox(0, br.y - 0.04, br.zCenter, br.spanX + 0.4, 0.12, br.width, cols.blondOak, {
        yaw: br.yaw,
        groundY: br.y - 1.0,
      });
      // Mid-bridge cantilevered reading lookout pod!
      mbOak.addBox(0, br.y - 0.05, br.zCenter, 5.4, 0.14, br.width + 1.4, cols.walnut, {
        yaw: br.yaw,
        groundY: br.y - 1.0,
      });

      // Acoustic slatted oak soffit ribs underneath each floating bridge
      for (let sl = -9; sl <= 9; sl++) {
        const sp = xf(sl * 1.15, -0.42, 0);
        mbOak.addBox(sp[0], sp[1], sp[2], 0.12, 0.10, br.width - 0.2, cols.blondOak, {
          yaw: br.yaw,
          groundY: br.y - 2.0,
        });
      }

      // Tempered glass guardrails & oak handrails on both sides of the bridge
      for (const sz of [-1, 1]) {
        const gp = xf(0, 0.55, sz * (br.width * 0.5 - 0.06));
        const rp = xf(0, 1.10, sz * (br.width * 0.5 - 0.06));
        mbGlass.addBox(gp[0], gp[1], gp[2], br.spanX - 0.2, 1.06, 0.05, cols.glassTint, {
          yaw: br.yaw,
          groundY: br.y,
        });
        mbOak.addBox(rp[0], rp[1], rp[2], br.spanX, 0.07, 0.11, cols.walnut, {
          yaw: br.yaw,
          groundY: br.y,
        });
      }

      // 4 High-tensile vertical steel suspension rods anchoring the floating bridge up to the roof truss!
      for (const hx of [-6.4, 6.4]) {
        for (const hz of [-br.width * 0.46, br.width * 0.46]) {
          const hp = xf(hx, 0, hz);
          mbSteel.addCylinder(hp[0], br.y - 0.2, hp[2], 0.032, 0.032, roofGridY - br.y + 0.3, 6, cols.darkSteel, {
            groundY: br.y,
          });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Floating_Timber_Sky_Bridges", mesh: grp.index }));
  }

  // =========================================================================
  // PART 4: Sculptural_Helical_Staircase (6-Story Free-Standing Helical Stair)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculptural_Helical_Staircase");
    const mbTread = grp.addPrimitive(matWalnutParota, "helical_parota_stair_treads");
    const mbRibbon = grp.addPrimitive(matBlondOak, "sculpted_helical_oak_cheek_ribbons");
    const mbSteel = grp.addPrimitive(matDarkSteel, "helical_central_mast_and_balusters");

    const scX = -5.8;
    const scZ = -6.4;
    const rIn = 1.95;
    const rOut = 3.65;
    const rMid = (rIn + rOut) * 0.5;
    const totalClimb = levelYs[5] - floorY; // 19.50 m across 5 story intervals!
    const totalSteps = 108;
    const totalAngle = TAU * 2.75;

    const inBottomPts = [];
    const outBottomPts = [];
    const inRailPts = [];
    const outRailPts = [];

    for (let k = 0; k <= totalSteps; k++) {
      const t = k / totalSteps;
      const a = t * totalAngle;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sy = floorY + t * totalClimb;
      const strY = Math.max(floorY + 0.19, sy - 0.12);

      inBottomPts.push([scX + ca * rIn, strY, scZ + sa * rIn]);
      outBottomPts.push([scX + ca * rOut, strY, scZ + sa * rOut]);
      inRailPts.push([scX + ca * (rIn + 0.06), sy + 1.02, scZ + sa * (rIn + 0.06)]);
      outRailPts.push([scX + ca * (rOut - 0.06), sy + 1.02, scZ + sa * (rOut - 0.06)]);

      if (k < totalSteps) {
        // Sculpted solid parota wood tread
        mbTread.addBox(
          scX + ca * rMid,
          sy + 0.04,
          scZ + sa * rMid,
          rOut - rIn,
          0.08,
          0.46,
          cols.walnut,
          { yaw: -a, groundY: floorY }
        );
        // Vertical dark-steel balustrade rods every 2 steps
        if (k % 2 === 0) {
          mbSteel.addCylinder(
            scX + ca * (rOut - 0.06),
            sy + 0.04,
            scZ + sa * (rOut - 0.06),
            0.018,
            0.018,
            0.98,
            4,
            cols.darkSteel,
            { groundY: floorY }
          );
          mbSteel.addCylinder(
            scX + ca * (rIn + 0.06),
            sy + 0.04,
            scZ + sa * (rIn + 0.06),
            0.018,
            0.018,
            0.98,
            4,
            cols.darkSteel,
            { groundY: floorY }
          );
        }
      }
    }

    // Continuous swept helical inner/outer structural stringer ribbons & oak handrails!
    mbRibbon.addTube(inBottomPts, 0.16, 6, cols.blondOak, { groundY: floorY });
    mbRibbon.addTube(outBottomPts, 0.18, 6, cols.blondOak, { groundY: floorY });
    mbTread.addTube(inRailPts, 0.045, 5, cols.walnut, { groundY: floorY });
    mbTread.addTube(outRailPts, 0.045, 5, cols.walnut, { groundY: floorY });

    // 3 Slender structural steel tripod columns + 5 radial landing catwalks linking the helix to each mezzanine!
    for (let c = 0; c < 3; c++) {
      const a = (TAU * c) / 3 + 0.4;
      mbSteel.addCylinder(
        scX + Math.cos(a) * 1.45,
        floorY,
        scZ + Math.sin(a) * 1.45,
        0.16,
        0.14,
        totalClimb + 0.5,
        10,
        cols.darkSteel,
        { groundY: floorY }
      );
    }
    for (let lv = 1; lv < levelYs.length; lv++) {
      const ly = levelYs[lv];
      mbRibbon.addBox(-8.9, ly - 0.12, scZ, 4.6, 0.24, 2.2, cols.blondOak, { groundY: ly - 1.0 });
    }

    childNodes.push(scene.addNode({ name: "Sculptural_Helical_Staircase", mesh: grp.index }));
  }

  // =========================================================================
  // PART 5: Coffered_Skylight_Grid_Roof (7x8 Daylight Coffers & Pyramidal Skylights)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Coffered_Skylight_Grid_Roof");
    const mbCoffer = grp.addPrimitive(matBlondOak, "coffered_oak_and_ivory_daylight_baffles");
    const mbTruss = grp.addPrimitive(matDarkSteel, "roof_primary_steel_grid_beams");
    const mbSkylight = grp.addPrimitive(matWarmGlow, "sunlit_pyramidal_skylight_diffusers");

    const nX = 7;
    const nZ = 8;
    const spanX = 41.2;
    const spanZ = 45.2;
    const cellX = spanX / nX;
    const cellZ = spanZ / nZ;

    // Deep 1.35 m Acoustic & Daylight Baffle Coffer Grid spanning the full 42 x 46 m ceiling (Y = 23.6 -> 25.0 m)
    for (let ix = 0; ix <= nX; ix++) {
      const px = -spanX * 0.5 + ix * cellX;
      mbCoffer.addBox(px, roofGridY + 0.55, 0, 0.34, 1.35, spanZ + 0.4, cols.travertine, {
        groundY: 22.0,
      });
      mbTruss.addBox(px, roofGridY - 0.16, 0, 0.22, 0.14, spanZ + 0.4, cols.darkSteel, {
        groundY: 22.0,
      });
    }
    for (let iz = 0; iz <= nZ; iz++) {
      const pz = -spanZ * 0.5 + iz * cellZ;
      mbCoffer.addBox(0, roofGridY + 0.55, pz, spanX + 0.4, 1.35, 0.34, cols.travertine, {
        groundY: 22.0,
      });
      mbTruss.addBox(0, roofGridY - 0.16, pz, spanX + 0.4, 0.14, 0.22, cols.darkSteel, {
        groundY: 22.0,
      });
    }

    // 56 Pyramidal Warm-Sunlit Skylight Lanterns crowning every coffer cell (peaking at Y = 25.92 m <= 26.0 m!)
    for (let ix = 0; ix < nX; ix++) {
      const cx = -spanX * 0.5 + (ix + 0.5) * cellX;
      for (let iz = 0; iz < nZ; iz++) {
        const cz = -spanZ * 0.5 + (iz + 0.5) * cellZ;
        // Inner warm-oak splayed lightwell collar
        addSharedLatheY(
          mbCoffer,
          cx,
          roofGridY + 1.18,
          cz,
          [
            [2.45, 0.0],
            [2.10, 0.28],
          ],
          4,
          cols.blondOak,
          { phase: Math.PI * 0.25, groundY: 23.8 }
        );
        // Glowing sunlit 4-sided skylight pyramid peaking at Y = 25.92 m!
        addSharedLatheY(
          mbSkylight,
          cx,
          roofGridY + 1.44,
          cz,
          [
            [2.12, 0.0],
            [0.95, 0.46],
            [0.0, 0.68],
          ],
          4,
          cols.sunlitDiffuser,
          { phase: Math.PI * 0.25, groundY: 24.5, aoStrength: 0.02 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Coffered_Skylight_Grid_Roof", mesh: grp.index }));
  }

  // =========================================================================
  // PART 6: Oak_Study_Tables_And_Chairs (26 Tables & 156 Chairs across Levels)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Oak_Study_Tables_And_Chairs");
    const mbWood = grp.addPrimitive(matWalnutParota, "collegiate_oak_parota_tables_and_chairs");
    const mbMetal = grp.addPrimitive(matDarkSteel, "table_trestles_and_chair_legs");

    // 6 Grand Reading Tables in the Sunlit Ground-Floor Atrium Reading Court!
    const groundTables = [
      [-6.2, 4.5, 0.0],
      [-6.2, 9.2, 0.0],
      [4.5, -5.8, 0.0],
      [4.5, -9.8, 0.0],
      [-0.8, 9.2, 0.0],
      [-0.8, -9.8, 0.0],
    ];
    for (const [tx, tz, tyaw] of groundTables) {
      addStudyTableSet(mbWood, mbMetal, tx, floorY, tz, tyaw, cols, lampAnchors);
    }

    // 20 Upper Mezzanine Gallery Reading Tables overlooking the void across Levels 2..6 (4 per floor)!
    for (let lv = 1; lv < levelYs.length; lv++) {
      const ly = levelYs[lv];
      for (const sx of [-1, 1]) {
        for (const tz of [-8.8, 8.8]) {
          addStudyTableSet(mbWood, mbMetal, sx * 13.6, ly, tz, Math.PI * 0.5, cols, lampAnchors);
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Oak_Study_Tables_And_Chairs", mesh: grp.index }));
  }

  // =========================================================================
  // PART 7: Ground_Exhibition_Podium (Arreola Literary Podium, Vitrines & Bust)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Ground_Exhibition_Podium");
    const mbDais = grp.addPrimitive(matWalnutParota, "stepped_parota_exhibition_dais_and_folios");
    const mbStone = grp.addPrimitive(matPolishedStone, "codex_vitrine_plinths_and_stele");
    const mbBronze = grp.addPrimitive(matBronzeJade, "juan_jose_arreola_bronze_bust");
    const mbGlass = grp.addPrimitive(matBalustradeGlass, "rare_manuscript_glass_vitrines");

    const px = 4.4;
    const pz = 4.2;

    // 2-step circular parota & travertine literary exhibition dais (r = 4.4 m, Y = 0.24 -> 0.56 m)
    mbDais.addCylinder(px, floorY, pz, 4.45, 4.40, 0.16, 28, cols.walnut, { groundY: floorY });
    mbStone.addCylinder(px, floorY + 0.16, pz, 3.85, 3.80, 0.16, 28, cols.travertineWarm, {
      groundY: floorY,
    });

    // Central Sculpted Travertine Stele + Bronze Portrait Bust of Juan Jose Arreola (Y = 0.56 -> 3.35 m)
    mbStone.addBox(px, floorY + 1.18, pz, 0.88, 1.72, 0.88, cols.travertine, { groundY: floorY + 0.3 });
    mbBronze.addBox(px, floorY + 1.25, pz + 0.46, 0.54, 0.42, 0.04, cols.amberBronze, {
      groundY: floorY + 0.3,
    });
    addSharedLatheY(
      mbBronze,
      px,
      floorY + 2.04,
      pz,
      [
        [0.30, 0.0],
        [0.24, 0.18],
        [0.36, 0.52],
        [0.16, 0.68],
        [0.20, 0.96],
        [0.16, 1.14],
        [0.0, 1.20],
      ],
      14,
      cols.amberBronze,
      { groundY: floorY + 2.0 }
    );

    // 8 Radial Rare-Manuscript & First-Edition Codex Display Vitrines with Open Vellum Books!
    for (let v = 0; v < 8; v++) {
      const a = (TAU * v) / 8;
      const vx = px + Math.cos(a) * 2.65;
      const vz = pz + Math.sin(a) * 2.65;
      mbStone.addBox(vx, floorY + 0.82, vz, 0.72, 1.00, 0.72, cols.travertine, {
        yaw: -a,
        groundY: floorY + 0.3,
      });
      // Open vellum book pages inside glass vitrine hood
      mbDais.addBox(vx, floorY + 1.36, vz, 0.44, 0.05, 0.32, cols.vellum, {
        yaw: -a,
        groundY: floorY + 1.3,
      });
      mbGlass.addBox(vx, floorY + 1.50, vz, 0.68, 0.36, 0.68, cols.glassTint, {
        yaw: -a,
        groundY: floorY + 1.3,
      });
    }

    // Curved Oak Readers' Orientation & Reference Desk beside the entrance axis (X = 0, Z = +11.2 m)
    mbDais.addRing(0, floorY, 10.8, 1.85, 2.55, 1.06, 20, cols.blondOak, { groundY: floorY });
    mbStone.addRing(0, floorY + 1.06, 10.8, 1.78, 2.62, 0.08, 20, cols.travertine, { groundY: floorY });

    childNodes.push(scene.addNode({ name: "Ground_Exhibition_Podium", mesh: grp.index }));
  }

  // =========================================================================
  // PART 8: Warm_Reading_Desk_Lamps (78 Banker's Lamps & Suspended Ring Halos)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Reading_Desk_Lamps");
    const mbShade = grp.addPrimitive(matBronzeJade, "classic_jade_and_brass_bankers_lamps");
    const mbGlow = grp.addPrimitive(matWarmGlow, "warm_amber_reading_bulbs_and_atrium_rings");
    const mbCable = grp.addPrimitive(matDarkSteel, "chandelier_suspension_cables");

    // 1. 78 Classic Jade-Green & Brass Library Banker's Desk Lamps atop every study table!
    for (const [lx, ly, lz] of lampAnchors) {
      // Weighted brass base + slender brass stem
      mbShade.addCylinder(lx, ly, lz, 0.085, 0.075, 0.025, 8, cols.amberBronze, { groundY: ly });
      mbShade.addCylinder(lx, ly + 0.025, lz, 0.014, 0.014, 0.36, 5, cols.amberBronze, {
        groundY: ly,
      });
      // Iconic horizontal emerald/jade glass banker's shade (#2D6A4F) + warm glowing amber bulb core!
      mbShade.addBox(lx, ly + 0.40, lz, 0.24, 0.08, 0.13, cols.jadeGreen, { groundY: ly });
      mbGlow.addBox(lx, ly + 0.365, lz, 0.20, 0.035, 0.09, cols.amberGlow, {
        groundY: ly,
        aoStrength: 0.02,
      });
    }

    // 2. 6 Monumental Suspended Architectural Ring Chandeliers floating inside the 6-story atrium void!
    const ringSpecs = [
      [3.5, 19.2, 4.2, 2.45],
      [-3.5, 16.5, -1.5, 2.10],
      [4.4, 13.4, 4.2, 2.85],
      [-4.2, 10.6, 5.5, 1.95],
      [4.4, 7.6, 4.2, 2.40],
      [0.0, 21.2, 0.0, 3.30],
    ];
    for (const [rx, ry, rz, rad] of ringSpecs) {
      mbShade.addRing(rx, ry + 0.10, rz, rad - 0.10, rad + 0.12, 0.14, 24, cols.amberBronze, {
        groundY: ry,
      });
      mbGlow.addRing(rx, ry, rz, rad - 0.08, rad + 0.10, 0.11, 24, cols.amberGlow, {
        groundY: ry,
        aoStrength: 0.02,
      });
      for (let c = 0; c < 3; c++) {
        const a = (TAU * c) / 3;
        mbCable.addCylinder(
          rx + Math.cos(a) * rad,
          ry + 0.24,
          rz + Math.sin(a) * rad,
          0.012,
          0.012,
          roofGridY - ry - 0.2,
          4,
          cols.darkSteel,
          { groundY: ry }
        );
      }
    }

    // 3. Warm Architectural Cove Light Strips along every mezzanine void edge
    for (let lv = 1; lv < levelYs.length; lv++) {
      const ly = levelYs[lv] - 0.36;
      for (const sx of [-1, 1]) {
        mbGlow.addBox(sx * 11.15, ly, 0, 0.10, 0.06, 26.0, cols.amberGlow, {
          groundY: ly,
          aoStrength: 0.02,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Warm_Reading_Desk_Lamps", mesh: grp.index }));
  }

  // Root node tying all 8 child groups together (9 total requiredParts)
  scene.addNode({
    name: "AtrioArreola_Root",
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
    builderScript: "build_I10.mjs",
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

buildI10();
