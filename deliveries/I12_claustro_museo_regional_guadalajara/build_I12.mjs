#!/usr/bin/env node
/**
 * Wave-3 Interior Shard Builder: I12 - Claustro Barroco Museo Regional de Guadalajara
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (18th-Century Baroque Cloister, Antiguo Seminario de San Jose /
 * Museo Regional de Guadalajara, 41.6 x 15.75 x 41.6 m, grounded strictly at Y = 0.0000 m):
 *   - Broad vaulted ground & upper perimeter ambulatories with quarry-tile floors, 20 curved
 *     stone barrel/groin ceiling vaults, 20 carved museum gallery portals, and corner stair
 *   - 40 semicircular golden-cantera Baroque arches (20 ground story + 20 upper story, 5 per side)
 *     with chamfered fluted pilasters, proud keystones, and carved Baroque spandrel medallions
 *   - Upper-story balustraded arcade with 80 turned stone balusters, crowning dentil cornice,
 *     mixtilinear rooftop parapet, 24 Baroque urn finials, and 12 carved stone gargoyle spouts
 *   - Sunken colonial courtyard garden with 8 cantera-curbed parterre beds, axial steps & benches
 *   - 8-lobed Baroque carved cantera central fountain with scalloped bowls & emerald-jade water
 *   - 8 courtyard bitter-orange trees (naranjos del claustro) studded with golden-orange fruits
 *   - 16 curated museum archaeological monolith & shaft-tomb ceramic vessel pedestal displays
 *   - 20 forged wrought-iron S-scroll wall bracket lanterns + 4 corner chandeliers in warm amber
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "I12";
const BUILDER_NAME = "build_I12.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function aoShade(rgba, y, ny, groundY = 0.0, aoStrength = 0.36, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStrength) + aoStrength * (1.0 - Math.exp(-h / 3.4));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.25, 1.06));
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function addLoftSurface(mb, stations, rgba, opts = {}) {
  const K = stations.length;
  if (K < 2) return;
  const M = stations[0].length;
  if (M < 2) return;
  const flip = Boolean(opts.flip);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;

  const ringStarts = [];
  for (let k = 0; k < K; k++) {
    const start = mb.vertexCount;
    ringStarts.push(start);
    const prevR = stations[Math.max(0, k - 1)];
    const nextR = stations[Math.min(K - 1, k + 1)];
    const curR = stations[k];

    for (let j = 0; j < M; j++) {
      const jPrev = Math.max(0, j - 1);
      const jNext = Math.min(M - 1, j + 1);
      const p = curR[j];
      const tk = [nextR[j][0] - prevR[j][0], nextR[j][1] - prevR[j][1], nextR[j][2] - prevR[j][2]];
      const tj = [curR[jNext][0] - curR[jPrev][0], curR[jNext][1] - curR[jPrev][1], curR[jNext][2] - curR[jPrev][2]];
      let [nx, ny, nz] = norm3(...cross3(tk, tj));
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        j * 0.5, k * 0.5,
        aoShade(rgba, p[1], ny, groundY, aoStr, extra)
      );
    }
  }

  for (let k = 0; k < K - 1; k++) {
    const a0 = ringStarts[k];
    const b0 = ringStarts[k + 1];
    for (let j = 0; j < M - 1; j++) {
      if (!flip) mb.addQuad(a0 + j, b0 + j, b0 + j + 1, a0 + j + 1);
      else mb.addQuad(a0 + j, a0 + j + 1, b0 + j + 1, b0 + j);
    }
  }
}

function addBaroqueUrn(mb, cx, y0, cz, scale, rgba, groundY = 0.0) {
  const s = scale;
  mb.addLathe(
    cx,
    y0,
    cz,
    [
      [0.26 * s, 0.00],
      [0.26 * s, 0.15 * s],
      [0.15 * s, 0.28 * s],
      [0.29 * s, 0.66 * s],
      [0.30 * s, 0.88 * s],
      [0.18 * s, 1.12 * s],
      [0.22 * s, 1.24 * s],
      [0.10 * s, 1.62 * s],
      [0.00, 1.82 * s],
    ],
    8,
    rgba,
    { groundY, aoStrength: 0.24 }
  );
}

function buildClaustroRegional() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I12_Claustro_Barroco_Museo_Regional_Guadalajara");

  // Strictly Zero-Blue Guadalajara Baroque Cloister PBR Materials
  const matCanteraGolden = scene.addMaterial("Cantera_Dorada_Claustro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Barroca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.70,
  });
  const matQuarryTile = scene.addMaterial("Barro_Y_Cedro_Colonial", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matArtifactStone = scene.addMaterial("Monolitos_Basalto_Y_Ceramica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.62,
  });
  const matWroughtIron = scene.addMaterial("Hierro_Forjado_Virreinal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.38,
  });
  const matGardenFoliage = scene.addMaterial("Naranjos_Y_Jardin_Claustro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matJadeWater = scene.addMaterial("Agua_Fuente_Esmeralda", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.18,
  });
  const matAmberGlow = scene.addMaterial("Faroles_Y_Salas_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.58, 0.16],
  });

  // Zero-Blue Linear Colors from WORK_QUEUE.json paletteHexes
  const colCanteraLight = hexToLinear("#D9B892");
  const colCanteraHoney = hexToLinear("#C4976C");
  const colQuarryCedar = hexToLinear("#8A5E3B");
  const colCitrusGreen = hexToLinear("#3D6E39");
  const colDarkWalnut = hexToLinear("#4A3C31");
  const colBasalt = hexToLinear("#453E38");
  const colJade = hexToLinear("#2D6A4F");
  const colOrangeFruit = hexToLinear("#E88424");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Core Cloister Plan: 41.6 x 15.75 x 41.6 m centered at (0,0), grounded strictly at Y = 0.0000 m
  //   Sunken Patio: [-11.5..+11.5] x [-11.5..+11.5] at Y = 0.22 m
  //   40-Arch Cloister Ring: +-11.5 m (5 bays of 4.60 m = 23.0 m per side!)
  //   Vaulted Ambulatory Corridor: +-11.5 .. +-16.5 m (5.0 m clear width)
  //   Perimeter Museum Gallery Walls: +-16.5 .. +-20.8 m
  const patioY = 0.22;
  const amb1Y = 0.56;
  const amb2Y = 7.10;
  const roofY = 13.45;
  const rArcade = 11.50;
  const rWall = 16.50;
  const bayW = 4.60; // 5 * 4.60 = 23.00 m = 2 * 11.50 m!

  // =========================================================================
  // 1. Vaulted_Ambulatory_Walkways (Grounded Base, Vaults, Walls & Portals)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Vaulted_Ambulatory_Walkways");
    const mbTile = grp.addPrimitive(matQuarryTile, "ambulatory_quarry_tile_floors_and_doors");
    const mbWalls = grp.addPrimitive(matCanteraGolden, "ambulatory_walls_and_vaults");
    const mbFrames = grp.addPrimitive(matCanteraCarved, "gallery_door_architraves");
    const mbGlow = grp.addPrimitive(matAmberGlow, "museum_hall_interior_glow");

    // Full 41.6 x 41.6 m stone base slab grounded strictly at Y = 0.0000 m!
    mbWalls.addBox(0, 0.11, 0, 41.6, 0.22, 41.6, colBasalt, {
      groundY: 0.0,
      aoStrength: 0.24,
    });

    // Raised Ground-Floor Ambulatory Ring (Y = 0.22 -> 0.56 m) & Upper-Floor Gallery Ring (Y = 6.80 -> 7.10 m)
    const outerHalf = 20.65;
    const slabHalf = 20.48;
    const band = slabHalf - rArcade;
    const mid = (slabHalf + rArcade) * 0.5;
    for (const [yBot, yTop] of [[0.22, amb1Y], [6.80, amb2Y], [13.15, roofY]]) {
      const h = yTop - yBot;
      const cy = yBot + h * 0.5;
      mbTile.addBox(0, cy, -mid, slabHalf * 2, h, band, colQuarryCedar, { groundY: yBot });
      mbTile.addBox(0, cy, mid, slabHalf * 2, h, band, colQuarryCedar, { groundY: yBot });
      mbTile.addBox(-mid, cy, 0, band, h, rArcade * 2, colQuarryCedar, { groundY: yBot });
      mbTile.addBox(mid, cy, 0, band, h, rArcade * 2, colQuarryCedar, { groundY: yBot });
    }

    // Perimeter Museum Gallery Backing Walls (+-16.5..+-20.8 m, rising to roofY = 13.45 m)
    const wallMid = (outerHalf + rWall) * 0.5; // 18.65 m
    const wallThick = outerHalf - rWall; // 4.30 m
    const wallH = 13.15 - amb1Y;
    const wallCy = amb1Y + wallH * 0.5;
    mbWalls.addBox(0, wallCy, -wallMid, outerHalf * 2, wallH, wallThick, shadeColor(colCanteraLight, 0.96), {
      groundY: amb1Y,
      aoStrength: 0.34,
    });
    mbWalls.addBox(0, wallCy, wallMid, outerHalf * 2, wallH, wallThick, shadeColor(colCanteraLight, 0.96), {
      groundY: amb1Y,
      aoStrength: 0.34,
    });
    mbWalls.addBox(-wallMid, wallCy, 0, wallThick, wallH, rWall * 2, shadeColor(colCanteraLight, 0.96), {
      groundY: amb1Y,
      aoStrength: 0.34,
    });
    mbWalls.addBox(wallMid, wallCy, 0, wallThick, wallH, rWall * 2, shadeColor(colCanteraLight, 0.96), {
      groundY: amb1Y,
      aoStrength: 0.34,
    });

    // Curved Colonial Stone Barrel-Vault Soffits & Exposed Cedar Beams spanning all 4 Ambulatory Corridors!
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const xf = (lx, ly, lz) => [lx * c + lz * s, ly, -lx * s + lz * c];

      for (const baseLevelY of [amb1Y, amb2Y]) {
        const crownY = baseLevelY + 6.18;
        const springY = baseLevelY + 5.15;
        const vaultSt = [];
        for (let k = 0; k <= 10; k++) {
          const lx = -rWall + (k / 10) * (rWall * 2);
          const row = [];
          for (let j = 0; j <= 8; j++) {
            const a = (j / 8) * Math.PI;
            const lz = 14.0 + Math.cos(a) * 2.45;
            const ly = springY + Math.sin(a) * (crownY - springY);
            row.push(xf(lx, ly, lz));
          }
          vaultSt.push(row);
        }
        addLoftSurface(mbWalls, vaultSt, shadeColor(colCanteraLight, 0.90), {
          groundY: baseLevelY,
          aoStrength: 0.32,
        });

        // Transverse carved cantera vault ribs & 3 Baroque Museum Gallery Portals per side per story!
        for (let b = 0; b <= 5; b++) {
          const bx = -rArcade + b * bayW;
          const pMid = xf(bx, springY + 0.1, 14.0);
          mbFrames.addBox(pMid[0], pMid[1], pMid[2], 0.36, 0.36, 4.9, colCanteraHoney, {
            yaw,
            groundY: baseLevelY,
          });
        }
        for (const doorBay of [-1, 0, 1]) {
          const dx = doorBay * (bayW * 2);
          const dp = xf(dx, baseLevelY + 1.95, rWall - 0.08);
          mbFrames.addBox(dp[0], dp[1], dp[2], 2.35, 3.90, 0.30, colCanteraHoney, {
            yaw,
            groundY: baseLevelY,
          });
          // Carved Baroque pediment molding over exhibition doorway
          const ped = xf(dx, baseLevelY + 4.02, rWall - 0.16);
          mbFrames.addGabledRoof(ped[0], ped[1], ped[2], 2.55, 0.45, 0.42, colCanteraHoney, {
            yaw,
            ridgeAlong: "z",
            overhang: 0.08,
            thickness: 0.10,
            groundY: baseLevelY,
          });
          const door = xf(dx, baseLevelY + 1.80, rWall - 0.02);
          if (doorBay === 0) {
            // Central open museum hall portal glowing warmly with amber exhibition light
            mbGlow.addBox(door[0], door[1], door[2], 1.68, 3.45, 0.24, colAmber, {
              yaw,
              groundY: baseLevelY,
              aoStrength: 0.06,
            });
          } else {
            mbTile.addBox(door[0], door[1], door[2], 1.72, 3.48, 0.24, colDarkWalnut, {
              yaw,
              groundY: baseLevelY,
            });
          }
        }
      }
    }

    // Exterior 360-degree Baroque museum beltcourse, cornice, pilasters & two stories of colonial windows!
    mbFrames.addCorniceProfile(0, amb2Y - 0.35, 0, 1, 0.26, null, colCanteraHoney, {
      wrapRect: [outerHalf * 2, outerHalf * 2],
      height: 0.36,
      groundY: 5.0,
    });
    mbFrames.addCorniceProfile(0, roofY - 0.65, 0, 1, 0.35, null, colCanteraHoney, {
      wrapRect: [outerHalf * 2, outerHalf * 2],
      height: 0.65,
      groundY: 10.0,
    });
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const xf = (lx, ly, lz) => [lx * c + lz * s, ly, -lx * s + lz * c];
      for (let w = -2; w <= 2; w++) {
        const lx = w * 6.8;
        for (const wy of [3.55, 9.85]) {
          const wp = xf(lx, wy, outerHalf + 0.06);
          mbFrames.addBox(wp[0], wp[1], wp[2], 2.15, 2.75, 0.22, colCanteraHoney, { yaw, groundY: 2.0 });
          const gp = xf(lx, wy, outerHalf + 0.12);
          mbGlow.addBox(gp[0], gp[1], gp[2], 1.55, 2.20, 0.14, colAmber, { yaw, groundY: 2.0, aoStrength: 0.06 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Vaulted_Ambulatory_Walkways", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Ground_Story_40_Arch_Cloister (20 Ground-Story Baroque Arches, 5x4)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Ground_Story_40_Arch_Cloister");
    const mbArch = grp.addPrimitive(matCanteraGolden, "ground_20_baroque_arches");
    const mbRelief = grp.addPrimitive(matCanteraCarved, "chamfered_pilasters_and_spandrels");

    const h1 = amb2Y - amb1Y; // 6.54 m
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const ax = s * rArcade;
      const az = c * rArcade;

      // 5 Semicircular Baroque Cantera Arches per side (5 x 4 = 20 ground-story arches!)
      mbArch.addArcadeRow(ax, amb1Y, az, 5, bayW, h1, 0.78, 0.72, colCanteraLight, {
        yaw,
        segs: 16,
        plinthHeight: 0.55,
        corniceHeight: 0.62,
        keystone: true,
        groundY: amb1Y,
        aoStrength: 0.32,
      });

      // Chamfered & Fluted Baroque Pilasters + Carved Floral Spandrel Medallions facing the Courtyard!
      for (let j = 0; j <= 5; j++) {
        const lx = -rArcade + j * bayW;
        const px = ax + c * lx - s * 0.42;
        const pz = az - s * lx - c * 0.42;
        mbRelief.addCylinder(px, amb1Y + 0.55, pz, 0.28, 0.25, 3.65, 16, colCanteraHoney, {
          flutes: 8,
          rings: 2,
          groundY: amb1Y,
        });
        // Carved Baroque spandrel rosette medallion above each pier!
        mbRelief.addSphere(
          ax + c * lx - s * 0.44,
          amb1Y + 5.15,
          az - s * lx - c * 0.44,
          0.32,
          0.36,
          0.16,
          7,
          10,
          colCanteraHoney,
          { groundY: amb1Y }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Ground_Story_40_Arch_Cloister", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Upper_Story_Balustraded_Arcade (20 Upper Arches + 80 Turned Balusters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Upper_Story_Balustraded_Arcade");
    const mbArch = grp.addPrimitive(matCanteraGolden, "upper_20_baroque_arches");
    const mbBaluster = grp.addPrimitive(matCanteraCarved, "turned_balusters_finials_and_spouts");

    const h2 = roofY - amb2Y; // 6.35 m
    const balProf = [
      [0.10, 0.00],
      [0.06, 0.12],
      [0.13, 0.30],
      [0.12, 0.46],
      [0.06, 0.60],
      [0.10, 0.68],
    ];

    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const ax = s * rArcade;
      const az = c * rArcade;

      // 5 Upper-Story Semicircular Baroque Arches per side (completing the famous 40-Arch Cloister!)
      mbArch.addArcadeRow(ax, amb2Y, az, 5, bayW, h2, 0.72, 0.66, colCanteraLight, {
        yaw,
        segs: 16,
        plinthHeight: 1.02,
        corniceHeight: 0.68,
        keystone: true,
        groundY: amb2Y,
        aoStrength: 0.26,
      });

      // Upper Fluted Baroque Pilasters, Spandrel Medallions, Rooftop Urn Finials & Gargoyle Rain Spouts
      for (let j = 0; j <= 5; j++) {
        const lx = -rArcade + j * bayW;
        const px = ax + c * lx - s * 0.38;
        const pz = az - s * lx - c * 0.38;
        mbBaluster.addCylinder(px, amb2Y + 1.02, pz, 0.25, 0.22, 3.10, 16, colCanteraHoney, {
          flutes: 8,
          rings: 2,
          groundY: amb2Y,
        });
        mbBaluster.addSphere(px, amb2Y + 5.05, pz, 0.28, 0.32, 0.15, 6, 8, colCanteraHoney, {
          groundY: amb2Y,
        });
        // Crowning Baroque Urn Finial above every upper cloister pier (topping at Y = 15.72 m!)
        addBaroqueUrn(mbBaluster, ax + c * lx, roofY + 0.88, az - s * lx, 0.76, colCanteraHoney, roofY);

        // Carved Cantera Gargoyle Cannon Rain Spouts projecting into the Courtyard on middle piers
        if (j > 0 && j < 5) {
          const sp0 = [ax + c * lx - s * 0.20, roofY - 0.18, az - s * lx - c * 0.20];
          const sp1 = [ax + c * lx - s * 1.42, roofY - 0.26, az - s * lx - c * 1.42];
          mbBaluster.addTube([sp0, sp1], 0.12, 8, colCanteraHoney, { groundY: 12.0 });
        }

        // 4 Turned Cantera Balusters + Sill & Handrail inside each of the 20 Upper Arch Bays (80 balusters!)
        if (j < 5) {
          const bayCx = ax + c * (lx + bayW * 0.5);
          const bayCz = az - s * (lx + bayW * 0.5);
          mbBaluster.addBox(bayCx, amb2Y + 0.12, bayCz, bayW - 0.66, 0.22, 0.44, colCanteraHoney, {
            yaw,
            groundY: amb2Y,
          });
          mbBaluster.addBox(bayCx, amb2Y + 0.96, bayCz, bayW - 0.66, 0.14, 0.48, colCanteraHoney, {
            yaw,
            groundY: amb2Y,
          });
          for (let b = 0; b < 4; b++) {
            const bOff = lx + 0.95 + b * 0.90;
            mbBaluster.addLathe(
              ax + c * bOff,
              amb2Y + 0.22,
              az - s * bOff,
              balProf,
              8,
              colCanteraLight,
              { groundY: amb2Y }
            );
          }
        }
      }

      // Mixtilinear Carved Courtyard Rooftop Parapet Wall (Y = 13.45 -> 14.33 m)
      mbArch.addBox(ax, roofY + 0.44, az, rArcade * 2 + 0.4, 0.88, 0.48, colCanteraLight, {
        yaw,
        groundY: roofY,
      });
    }

    childNodes.push(scene.addNode({ name: "Upper_Story_Balustraded_Arcade", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Sunken_Courtyard_Garden (Patio Hundido, Axial Steps, Parterres & Benches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sunken_Courtyard_Garden");
    const mbStone = grp.addPrimitive(matCanteraGolden, "courtyard_paving_steps_and_benches");
    const mbHedge = grp.addPrimitive(matGardenFoliage, "sunken_parterre_turf_and_boxwood");

    // Sunken Courtyard Cantera & Basalt Flagstone Pavement (22.8 x 22.8 m at Y = 0.22 m)
    mbStone.addBox(0, patioY + 0.02, 0, 22.8, 0.04, 22.8, shadeColor(colCanteraHoney, 0.90), {
      groundY: patioY,
      aoStrength: 0.16,
    });
    // Perimeter stone retaining curb around sunken patio + 4 axial 2-riser stone stairs up to ambulatory!
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const sx = Math.sin(yaw) * 10.6;
      const sz = Math.cos(yaw) * 10.6;
      mbStone.addBox(sx, patioY + 0.17, sz, 3.8, 0.34, 0.95, colCanteraLight, { yaw, groundY: patioY });
      const sx2 = Math.sin(yaw) * 10.15;
      const sz2 = Math.cos(yaw) * 10.15;
      mbStone.addBox(sx2, patioY + 0.09, sz2, 4.1, 0.18, 1.50, colCanteraHoney, { yaw, groundY: patioY });
    }

    // 4 Quadrant Carved Cantera-Curbed Garden Parterres with Manicured Turf & Clipped Boxwood Borders
    for (const qx of [-1, 1]) {
      for (const qz of [-1, 1]) {
        const cx = qx * 5.85;
        const cz = qz * 5.85;
        // Carved cantera low garden curb wall + rich green garden bed (leaving central fountain & paths clear!)
        mbStone.addBox(cx, patioY + 0.16, cz, 7.1, 0.28, 7.1, colCanteraHoney, { groundY: patioY });
        mbHedge.addBox(cx, patioY + 0.31, cz, 6.5, 0.06, 6.5, shadeColor(colCitrusGreen, 0.88), { groundY: patioY });
        // Clipped perimeter boxwood hedge ring around each quadrant
        for (const s of [-1, 1]) {
          mbHedge.addBox(cx, patioY + 0.48, cz + s * 2.95, 6.2, 0.32, 0.42, colCitrusGreen, { groundY: patioY });
          mbHedge.addBox(cx + s * 2.95, patioY + 0.48, cz, 0.42, 0.32, 5.4, colCitrusGreen, { groundY: patioY });
        }
      }
    }

    // 8 Carved Baroque Cantera Courtyard Benches facing the Central Fountain
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      const bx = 4.55 * Math.sin(a);
      const bz = 4.55 * Math.cos(a);
      mbStone.addBox(bx, patioY + 0.46, bz, 1.85, 0.10, 0.54, colCanteraLight, { yaw: a, groundY: patioY });
      for (const off of [-0.68, 0.68]) {
        mbStone.addBox(
          bx + Math.cos(a) * off,
          patioY + 0.24,
          bz - Math.sin(a) * off,
          0.22,
          0.44,
          0.48,
          colCanteraHoney,
          { yaw: a, groundY: patioY }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Sunken_Courtyard_Garden", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Central_Carved_Stone_Fountain (8-Lobed Baroque Cantera Fountain)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Central_Carved_Stone_Fountain");
    const mbFountain = grp.addPrimitive(matCanteraCarved, "baroque_quatrefoil_stone_fountain");
    const mbWater = grp.addPrimitive(matJadeWater, "fountain_emerald_water_and_jets");

    // Stepped Octagonal Plinth + Moulded 8-Lobed Quatrefoil Baroque Stone Basin at (0, patioY, 0)
    mbFountain.addLathe(
      0,
      patioY,
      0,
      [
        [3.35, 0.00],
        [3.35, 0.18],
        [2.95, 0.20],
        [2.95, 0.36],
        [2.58, 0.38],
        [2.52, 0.92],
        [2.72, 1.06],
        [2.32, 1.06],
        [2.32, 0.62],
        [0.00, 0.62],
      ],
      8,
      colCanteraHoney,
      { groundY: patioY, aoStrength: 0.28 }
    );
    // 4 Semicircular Baroque Quatrefoil Lobes & Lion-Mask Spout Bosses around Basin Rim
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI * 0.5;
      const lx = Math.sin(a) * 1.95;
      const lz = Math.cos(a) * 1.95;
      mbFountain.addCylinder(lx, patioY + 0.36, lz, 1.15, 1.22, 0.70, 14, colCanteraHoney, { groundY: patioY });
      mbWater.addCylinder(lx, patioY + 0.64, lz, 0.96, 0.96, 0.28, 12, colJade, { groundY: patioY });
    }
    mbWater.addCylinder(0, patioY + 0.64, 0, 2.30, 2.30, 0.28, 16, colJade, {
      groundY: patioY,
      aoStrength: 0.10,
    });

    // Sculpted Fluted Baroque Central Pedestal, Two Scalloped Stone Bowls & Water Plume
    mbFountain.addLathe(
      0,
      patioY + 0.62,
      0,
      [
        [0.64, 0.00],
        [0.42, 0.32],
        [0.36, 0.92],
        [1.38, 1.32],
        [1.46, 1.46],
        [0.34, 1.42],
        [0.26, 2.18],
        [0.84, 2.48],
        [0.90, 2.58],
        [0.18, 2.54],
        [0.24, 2.95],
        [0.08, 3.35],
        [0.00, 3.45],
      ],
      18,
      colCanteraLight,
      { groundY: patioY, aoStrength: 0.22 }
    );
    mbWater.addCylinder(0, patioY + 3.95, 0, 0.12, 0.03, 0.75, 10, shadeColor(colCanteraLight, 1.15), {
      groundY: patioY,
      aoStrength: 0.05,
    });

    childNodes.push(scene.addNode({ name: "Central_Carved_Stone_Fountain", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Courtyard_Orange_Trees (8 Mature Colonial Bitter-Orange Trees & Fruits)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Courtyard_Orange_Trees");
    const mbBark = grp.addPrimitive(matQuarryTile, "orange_tree_trunks_and_branches");
    const mbLeaves = grp.addPrimitive(matGardenFoliage, "orange_tree_citrus_canopies");
    const mbOranges = grp.addPrimitive(matCanteraCarved, "ripe_golden_courtyard_oranges");

    const treeCoords = [
      [-5.85, -5.85], [5.85, -5.85], [-5.85, 5.85], [5.85, 5.85],
      [-7.65, -4.15], [7.65, -4.15], [-4.15, 7.65], [4.15, 7.65],
    ];
    for (let i = 0; i < treeCoords.length; i++) {
      const [tx, tz] = treeCoords[i];
      const isPrimary = i < 4;
      const h = isPrimary ? 5.9 : 4.6;
      const y0 = patioY + 0.32;

      mbLeaves.addTreeCluster(tx, y0, tz, 1, 0.3, h, colDarkWalnut, colCitrusGreen, {
        seed: 710 + i * 31,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 9,
        groundY: y0,
      });
      mbBark.addRing(tx, y0, tz, 0.32, 0.50, 0.14, 10, colCanteraHoney, { groundY: y0 });

      // 8 Ripe Golden-Orange Citrus Fruits nestled around each tree's outer canopy!
      const rFruitOrbit = h * 0.28;
      const yFruit = y0 + h * 0.68;
      for (let f = 0; f < 8; f++) {
        const a = (TAU * f) / 8 + i * 0.4;
        const fy = yFruit + ((f % 3) - 1) * 0.28;
        mbOranges.addSphere(
          tx + rFruitOrbit * Math.cos(a),
          fy,
          tz + rFruitOrbit * Math.sin(a),
          0.095,
          0.095,
          0.095,
          5,
          6,
          colOrangeFruit,
          { groundY: y0, aoStrength: 0.10 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Courtyard_Orange_Trees", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Archaeological_Pedestal_Displays (16 Pre-Hispanic Monoliths & Vessels)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Archaeological_Pedestal_Displays");
    const mbPedestal = grp.addPrimitive(matCanteraGolden, "museum_cantera_display_pedestals");
    const mbArtifact = grp.addPrimitive(matArtifactStone, "jalisco_monoliths_and_vessels");

    // 16 Curated Museum Plinths arranged along the 4 Ground-Floor Vaulted Cloister Ambulatories
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);

      for (let p = 0; p < 4; p++) {
        const lx = -6.9 + p * 4.6;
        const px = c * lx + s * 14.2;
        const pz = -s * lx + c * 14.2;

        // Stepped museum exhibition plinth + brass/dark label plaque
        mbPedestal.addBox(px, amb1Y + 0.52, pz, 0.96, 1.04, 0.96, colCanteraHoney, {
          yaw,
          groundY: amb1Y,
          aoStrength: 0.32,
        });
        mbPedestal.addBox(px, amb1Y + 1.08, pz, 1.08, 0.08, 1.08, colCanteraLight, { yaw, groundY: amb1Y });
        mbArtifact.addBox(px - s * 0.50, amb1Y + 0.72, pz - c * 0.50, 0.42, 0.24, 0.04, colDarkWalnut, {
          yaw,
          groundY: amb1Y,
        });

        const topY = amb1Y + 1.12;
        if ((side + p) % 3 === 0) {
          // Pre-Hispanic West-Mexico (Tumbas de Tiro Jalisco) Tripod Polychrome Ceramic Vessel
          mbArtifact.addLathe(
            px,
            topY,
            pz,
            [
              [0.18, 0.00],
              [0.36, 0.22],
              [0.38, 0.44],
              [0.20, 0.66],
              [0.26, 0.78],
              [0.18, 0.78],
              [0.00, 0.62],
            ],
            14,
            colQuarryCedar,
            { groundY: topY }
          );
        } else if ((side + p) % 3 === 1) {
          // Carved Volcanic Basalt Pre-Hispanic Anthropomorphic Stela Monolith
          mbArtifact.addBox(px, topY + 0.58, pz, 0.48, 1.16, 0.32, colBasalt, { yaw, groundY: topY });
          mbArtifact.addSphere(px, topY + 1.32, pz, 0.24, 0.28, 0.20, 7, 10, colBasalt, { groundY: topY });
        } else {
          // Sculpted Basalt Metate / Ceremonial Ring Stone Monolith
          mbArtifact.addRing(px, topY + 0.38, pz, 0.16, 0.42, 0.18, 14, colBasalt, { groundY: topY });
          mbArtifact.addBox(px, topY + 0.19, pz, 0.52, 0.38, 0.24, colBasalt, { yaw, groundY: topY });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Archaeological_Pedestal_Displays", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Wrought_Iron_Cloister_Lamps (24 Wall-Bracket Faroles & Chandeliers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wrought_Iron_Cloister_Lamps");
    const mbIron = grp.addPrimitive(matWroughtIron, "forged_scroll_brackets_and_cages");
    const mbGlow = grp.addPrimitive(matAmberGlow, "warm_amber_cloister_lanterns");

    // 20 Forged Wrought-Iron S-Scroll Wall Lanterns along Ground & Upper Ambulatories
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);

      for (const [levelY, indices] of [[amb1Y + 3.45, [-1, 0, 1]], [amb2Y + 3.25, [-1, 1]]]) {
        for (const idx of indices) {
          const lx = idx * bayW;
          const wallX = c * lx + s * (rWall - 0.05);
          const wallZ = -s * lx + c * (rWall - 0.05);
          const lampX = c * lx + s * (rWall - 0.72);
          const lampZ = -s * lx + c * (rWall - 0.72);

          // Forged S-scroll iron wall bracket arm
          mbIron.addTube(
            [
              [wallX, levelY - 0.32, wallZ],
              [(wallX + lampX) * 0.5, levelY + 0.14, (wallZ + lampZ) * 0.5],
              [lampX, levelY + 0.05, lampZ],
            ],
            0.025,
            6,
            colDarkWalnut,
            { groundY: levelY - 2.0 }
          );
          // Hexagonal colonial farol crown & warm glowing amber glass lantern
          mbIron.addLathe(lampX, levelY - 0.02, lampZ, [[0.24, 0], [0.10, 0.14], [0, 0.22]], 6, colDarkWalnut, {
            groundY: levelY - 2.0,
          });
          mbGlow.addCylinder(lampX, levelY - 0.44, lampZ, 0.13, 0.19, 0.42, 6, colAmber, {
            groundY: levelY - 2.0,
            aoStrength: 0.03,
          });
        }
      }
    }

    // 4 Suspended Colonial Wrought-Iron Chandeliers in the 4 Vaulted Ambulatory Corner Bays
    for (const cx of [-14.0, 14.0]) {
      for (const cz of [-14.0, 14.0]) {
        mbIron.addCylinder(cx, amb1Y + 4.25, cz, 0.022, 0.022, 1.55, 6, colDarkWalnut, { groundY: 4.0 });
        mbIron.addRing(cx, amb1Y + 4.20, cz, 0.52, 0.58, 0.06, 12, colDarkWalnut, { groundY: 4.0 });
        for (let k = 0; k < 6; k++) {
          const a = (TAU * k) / 6;
          mbGlow.addCylinder(cx + 0.55 * Math.cos(a), amb1Y + 4.26, cz + 0.55 * Math.sin(a), 0.045, 0.035, 0.20, 6, colAmber, {
            groundY: 4.0,
            aoStrength: 0.02,
          });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Wrought_Iron_Cloister_Lamps", mesh: grp.index }));
  }

  // Root assembly node
  scene.addNode({
    name: "ClaustroRegional_Root",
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
    author: AUTHOR_ALIAS,
    glbFile: entry.glbFile,
    builderScript: BUILDER_NAME,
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

buildClaustroRegional();
