#!/usr/bin/env node
/**
 * Wave-3 Landmark Shard Builder: L41 — Biblioteca Publica del Estado Juan Jose Arreola
 * Centro Cultural Universitario (CCU), Zapopan / Guadalajara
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
const entry = (queueData.shards || []).find((s) => s.id === "L41");
if (!entry) {
  throw new Error("Shard L41 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Vertex-shared hexagonal airfoil sun-shading blade from y0 to y1 centered at (cx, cz),
 * rotated around Y by `yaw`. Uses shared ring vertices for compact binary footprint.
 */
function addAirfoilFin(mb, cx, y0, y1, cz, chord, thick, yaw, rgba, rings = 3) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const hc = chord * 0.5;
  const ht = thick * 0.5;

  // 6-point tapered airfoil section in local (lx, lz)
  const sec = [
    [0.0, hc],
    [ht, hc * 0.42],
    [ht, -hc * 0.42],
    [0.0, -hc],
    [-ht, -hc * 0.42],
    [-ht, hc * 0.42],
  ];
  // Outward unit normals in local (nx, nz)
  const localNorms = sec.map((p, i) => {
    const nxt = sec[(i + 1) % 6];
    const prev = sec[(i + 5) % 6];
    const tx = nxt[0] - prev[0];
    const tz = nxt[1] - prev[1];
    const len = Math.hypot(tx, tz) || 1;
    return [tz / len, -tx / len];
  });

  const xform = (lx, lz) => [cx + lx * cy + lz * sy, cz - lx * sy + lz * cy];
  const nRings = Math.max(1, rings);
  const ringStarts = [];

  for (let r = 0; r <= nRings; r++) {
    const t = r / nRings;
    const y = y0 + (y1 - y0) * t;
    const shade = 0.84 + 0.18 * t;
    const cRing = shadeColor(rgba, shade);
    const start = mb.vertexCount;
    ringStarts.push(start);
    for (let i = 0; i <= 6; i++) {
      const k = i % 6;
      const [wx, wz] = xform(sec[k][0], sec[k][1]);
      const [nx, nz] = xform(localNorms[k][0] - cx * 0, localNorms[k][1]);
      const rnx = localNorms[k][0] * cy + localNorms[k][1] * sy;
      const rnz = -localNorms[k][0] * sy + localNorms[k][1] * cy;
      void nx;
      void nz;
      mb.addVertex(wx, y, wz, rnx, 0, rnz, i / 6, (y - y0) * 0.35, cRing);
    }
  }

  for (let r = 0; r < nRings; r++) {
    const a0 = ringStarts[r];
    const b0 = ringStarts[r + 1];
    for (let i = 0; i < 6; i++) {
      mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
    }
  }

  // Top & bottom caps
  const cTop = shadeColor(rgba, 1.03);
  const topStart = mb.vertexCount;
  for (let k = 0; k < 6; k++) {
    const [wx, wz] = xform(sec[k][0], sec[k][1]);
    mb.addVertex(wx, y1, wz, 0, 1, 0, sec[k][0], sec[k][1], cTop);
  }
  mb.addQuad(topStart + 0, topStart + 5, topStart + 4, topStart + 1);
  mb.addQuad(topStart + 1, topStart + 4, topStart + 3, topStart + 2);

  const cBot = shadeColor(rgba, 0.70);
  const botStart = mb.vertexCount;
  for (let k = 0; k < 6; k++) {
    const [wx, wz] = xform(sec[k][0], sec[k][1]);
    mb.addVertex(wx, y0, wz, 0, -1, 0, sec[k][0], sec[k][1], cBot);
  }
  mb.addQuad(botStart + 0, botStart + 1, botStart + 4, botStart + 5);
  mb.addQuad(botStart + 1, botStart + 2, botStart + 3, botStart + 4);
}

/**
 * Vertex-shared coffered soffit ceiling panel centered at (cx, ySoffit, cz)
 * with recessed inner coffer pocket and baked cavity AO.
 */
function addSoffitCoffer(mb, cx, ySoffit, cz, wX, dZ, recessH, rgbaFrame, rgbaCavity) {
  const hx0 = wX * 0.5;
  const hz0 = dZ * 0.5;
  const hx1 = wX * 0.34;
  const hz1 = dZ * 0.34;
  const y0 = ySoffit;
  const y1 = ySoffit + recessH;

  const outer = [
    [cx - hx0, y0, cz + hz0],
    [cx + hx0, y0, cz + hz0],
    [cx + hx0, y0, cz - hz0],
    [cx - hx0, y0, cz - hz0],
  ];
  const innerLow = [
    [cx - hx1, y0, cz + hz1],
    [cx + hx1, y0, cz + hz1],
    [cx + hx1, y0, cz - hz1],
    [cx - hx1, y0, cz - hz1],
  ];
  const innerHigh = [
    [cx - hx1, y1, cz + hz1],
    [cx + hx1, y1, cz + hz1],
    [cx + hx1, y1, cz - hz1],
    [cx - hx1, y1, cz - hz1],
  ];

  // Downward-facing frame border + inner coffer ceiling
  for (let s = 0; s < 4; s++) {
    const n = (s + 1) % 4;
    mb.addFlatQuad(outer[s], innerLow[s], innerLow[n], outer[n], rgbaFrame, { groundY: 3.2, aoStrength: 0.25 });
    // Sloped/vertical coffer wall facing inward
    mb.addFlatQuad(innerLow[s], innerHigh[s], innerHigh[n], innerLow[n], shadeColor(rgbaCavity, 0.86), {
      groundY: 3.2,
      aoStrength: 0.3,
    });
  }
  mb.addFlatQuad(innerHigh[0], innerHigh[3], innerHigh[2], innerHigh[1], shadeColor(rgbaCavity, 0.76), {
    groundY: 3.2,
    aoStrength: 0.3,
  });
}

function buildL41() {
  const scene = new GltfSceneBuilder("L41_Biblioteca_Publica_Juan_Jose_Arreola");

  // Zero-Blue Linear PBR Materials
  const matTravertineLight = scene.addMaterial("Travertino_Claro_CCU", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.74,
  });
  const matTravertineCarved = scene.addMaterial("Cantera_Arena_Esplanada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matParotaTimber = scene.addMaterial("Madera_Parota_Celosia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  });
  const matBronzeDark = scene.addMaterial("Bronce_Arquitectonico_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Bronce_Reflectivo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.42,
    roughnessFactor: 0.16,
  });
  const matWaterJade = scene.addMaterial("Espejo_Agua_Jade_Calido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.10,
  });
  const matFoliage = scene.addMaterial("Follaje_CCU_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
  });
  const matAmberGlow = scene.addMaterial("Luz_Ambar_Lectura", {
    baseColorFactor: [1, 0.90, 0.68, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.94, 0.58, 0.18],
  });

  // Palette colors from WORK_QUEUE.json (#EAE0D2, #C9A882, #3A3531, #D8914E, #2D6A4F, #FFB74D)
  const colIvoryStone = hexToLinear("#EAE0D2");
  const colSandStone = hexToLinear("#C9A882");
  const colCharcoalBronze = hexToLinear("#3A3531");
  const colParota = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");

  const colStoneTrim = shadeColor(colIvoryStone, 0.92);
  const colDarkGlass = shadeColor(colCharcoalBronze, 1.15);
  const colBronzeTrim = shadeColor(colParota, 0.58);
  const colTrunk = shadeColor(colCharcoalBronze, 1.25);

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Ceremonial_Esplanade_Steps (112 x 74 m base at Y = 0.000 m, podium Y = 3.20 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Ceremonial_Esplanade_Steps");
    const mbPlaza = grp.addPrimitive(matTravertineCarved, "esplanade_stone_deck");
    const mbStone = grp.addPrimitive(matTravertineLight, "podium_and_grand_stairs");
    const mbBronze = grp.addPrimitive(matBronzeDark, "stair_handrails_bronze");

    // Grounded 112 x 74 m civic esplanade slab (minY = 0.0000 m)
    mbPlaza.addBox(0, 0.12, 0, 112.0, 0.24, 74.0, colSandStone, { groundY: 0.0, aoStrength: 0.24 });

    // Inlaid honed travertine rhythmic plaza bands across south forecourt & side walks
    for (let ix = -5; ix <= 5; ix++) {
      mbStone.addBox(ix * 9.6, 0.25, 26.2, 0.55, 0.02, 19.6, colIvoryStone, {
        skipBottom: true,
        groundY: 0.0,
        aoStrength: 0.12,
      });
    }
    for (let iz = 0; iz < 4; iz++) {
      mbStone.addBox(0, 0.25, 18.5 + iz * 5.2, 108.0, 0.02, 0.48, colIvoryStone, {
        skipBottom: true,
        groundY: 0.0,
        aoStrength: 0.12,
      });
    }
    // Perimeter stone curb framing the 112 x 74 m plot
    mbStone.addBox(0, 0.22, 36.65, 112.0, 0.20, 0.70, colIvoryStone, { groundY: 0.0, aoStrength: 0.22 });
    mbStone.addBox(0, 0.22, -36.65, 112.0, 0.20, 0.70, colIvoryStone, { groundY: 0.0, aoStrength: 0.22 });
    mbStone.addBox(-55.65, 0.22, 0, 0.70, 0.20, 72.6, colIvoryStone, { groundY: 0.0, aoStrength: 0.22 });
    mbStone.addBox(55.65, 0.22, 0, 0.70, 0.20, 72.6, colIvoryStone, { groundY: 0.0, aoStrength: 0.22 });

    // Main Elevated Library Podium (X in [-47, +47], Z in [-31.5, +16.0], Y = 0.24 .. 3.20 m)
    mbStone.addBox(0, 1.72, -7.75, 94.0, 2.96, 47.5, colIvoryStone, {
      skipBottom: true,
      groundY: 0.24,
      aoStrength: 0.34,
    });
    mbStone.addCorniceProfile(0, 2.82, -7.75, 94.0, 0.32, null, colStoneTrim, {
      wrapRect: [94.0, 47.5],
      height: 0.38,
      groundY: 0.24,
      aoStrength: 0.22,
    });
    // Podium stone inlay paving strips on upper plaza
    for (let ix = -6; ix <= 6; ix++) {
      mbPlaza.addBox(ix * 7.2, 3.21, -7.75, 0.42, 0.02, 46.8, shadeColor(colSandStone, 1.04), {
        skipBottom: true,
        groundY: 3.2,
        aoStrength: 0.08,
      });
    }

    // Broad Ceremonial Grand Staircase (South Esplanade Z = +34.0 -> +16.0, X in [-21.5, +21.5])
    const numSteps = 18;
    const stairZ0 = 34.0;
    const stairZ1 = 16.0;
    const yBase = 0.24;
    const yPodium = 3.20;
    const stepRun = (stairZ0 - stairZ1) / numSteps;
    const stepRise = (yPodium - yBase) / numSteps;

    for (let s = 0; s < numSteps; s++) {
      const yTop = yBase + (s + 1) * stepRise;
      const zFront = stairZ0 - s * stepRun;
      const zCenter = (zFront + stairZ1) * 0.5;
      const dZ = zFront - stairZ1;
      const stepTone = s === 8 ? shadeColor(colSandStone, 1.06) : shadeColor(colIvoryStone, 0.95 + (s % 2) * 0.04);
      mbStone.addBox(0, yBase + (s + 0.5) * stepRise, zCenter, 43.0, stepRise, dZ, stepTone, {
        skipBottom: true,
        groundY: 0.24,
        aoStrength: 0.26,
      });
      // Bullnose projecting tread lip
      mbStone.addBox(0, yTop - 0.025, zFront + 0.04, 43.08, 0.05, 0.10, colIvoryStone, {
        skipBottom: true,
        groundY: 0.24,
        aoStrength: 0.18,
      });
    }

    // Sculpted stepped cheek walls & flanking accessible ramp terraces
    for (const sx of [-1, 1]) {
      const cxCheek = sx * 22.15;
      for (let t = 0; t < 6; t++) {
        const zSeg = 32.5 - t * 3.0;
        const hSeg = 0.85 + t * 0.48;
        mbStone.addBox(cxCheek, 0.24 + hSeg * 0.5, zSeg, 1.30, hSeg, 3.15, colStoneTrim, {
          skipBottom: true,
          groundY: 0.24,
          aoStrength: 0.30,
        });
      }
      // Accessible gentle switchback ramp deck on East/West north approaches (Z = -34.8 .. -31.5)
      for (let r = 0; r < 8; r++) {
        const rx = sx * (18.0 + r * 3.4);
        const rh = 0.37 * (8 - r);
        mbStone.addBox(rx, 0.24 + rh * 0.5, -33.2, 3.45, rh, 3.4, shadeColor(colSandStone, 1.02), {
          skipBottom: true,
          groundY: 0.24,
          aoStrength: 0.28,
        });
      }
    }

    // 5 Brushed-bronze ceremonial handrails descending the grand staircase
    for (const rx of [-21.2, -10.6, 0.0, 10.6, 21.2]) {
      const railPts = [
        [rx, yPodium + 0.96, 15.6],
        [rx, yPodium + 0.96, 16.2],
        [rx, (yPodium + yBase) * 0.5 + 0.96, 25.0],
        [rx, yBase + 0.96, 34.0],
        [rx, yBase + 0.96, 34.6],
      ];
      mbBronze.addTube(railPts, 0.042, 6, colBronzeTrim, { groundY: 0.24, aoStrength: 0.22 });
      const midRailPts = railPts.map((p) => [p[0], p[1] - 0.38, p[2]]);
      mbBronze.addTube(midRailPts, 0.026, 5, colCharcoalBronze, { groundY: 0.24, aoStrength: 0.22 });

      for (let p = 0; p <= 6; p++) {
        const u = p / 6;
        const pz = 16.0 + u * 18.0;
        const py = yPodium * (1 - u) + yBase * u;
        mbBronze.addCylinder(rx, py, pz, 0.036, 0.032, 0.96, 6, colCharcoalBronze, {
          capBottom: false,
          groundY: 0.24,
          aoStrength: 0.26,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Ceremonial_Esplanade_Steps", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Main_Six_Story_Reading_Block (Y = 3.20 .. 29.60 m, twin wings + central atrium)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Main_Six_Story_Reading_Block");
    const mbStone = grp.addPrimitive(matTravertineLight, "six_story_travertine_slabs");
    const mbGlass = grp.addPrimitive(matWarmGlass, "reading_floors_glazing");
    const mbMetal = grp.addPrimitive(matBronzeDark, "curtain_wall_mullions");
    const mbGlow = grp.addPrimitive(matAmberGlow, "interior_reading_stacks_glow");

    const basePodiumY = 3.20;
    const storyH = 4.40;
    const stories = 6; // Top of 6th floor = 3.20 + 26.40 = 29.60 m

    // Twin wings: West (-26.5, -7.5) width 37 m, East (+26.5, -7.5) width 37 m, depth 39 m (Z in [-27, +12])
    const wingCentersX = [-26.5, 26.5];
    const wingW = 37.0;
    const wingD = 39.0;
    const wingCz = -7.5;

    for (const wx of wingCentersX) {
      // Recessed warm dark interior core block behind glazing
      mbStone.addBox(wx, basePodiumY + (stories * storyH) * 0.5, wingCz, wingW - 5.0, stories * storyH - 0.2, wingD - 5.0, shadeColor(colSandStone, 0.72), {
        skipBottom: true,
        groundY: basePodiumY,
        aoStrength: 0.36,
      });

      for (let st = 0; st < stories; st++) {
        const yFloor = basePodiumY + st * storyH;
        const yCeil = yFloor + storyH;
        // Ground story (st=0) is inset behind shaded terrace loggias
        const inset = st === 0 ? 2.4 : 0.0;
        const curW = wingW - inset * 2;
        const curD = wingD - inset * 2;

        // Glazed curtain wall volume for this story
        mbGlass.addBox(wx, yFloor + storyH * 0.5, wingCz, curW - 0.5, storyH - 0.52, curD - 0.5, colDarkGlass, {
          skipBottom: true,
          groundY: basePodiumY,
          aoStrength: 0.26,
        });

        // Warm interior reading floor ceiling light strip visible behind glass perimeter
        mbGlow.addBox(wx, yCeil - 0.62, wingCz, curW - 1.1, 0.16, curD - 1.1, colAmber, {
          skipBottom: false,
          groundY: basePodiumY,
          aoStrength: 0.05,
        });

        // Expressed honed travertine floor spandrel slab & molded edge cornice
        mbStone.addBox(wx, yCeil - 0.26, wingCz, wingW + 0.4, 0.52, wingD + 0.4, colIvoryStone, {
          groundY: basePodiumY,
          aoStrength: 0.26,
        });
        mbStone.addCorniceProfile(wx, yCeil - 0.48, wingCz, wingW + 0.4, 0.22, null, colStoneTrim, {
          wrapRect: [wingW + 0.4, wingD + 0.4],
          height: 0.26,
          groundY: basePodiumY,
          aoStrength: 0.20,
        });

        // Curtain-wall bronze structural mullions around perimeter
        const hx = (curW - 0.42) * 0.5;
        const hz = (curD - 0.42) * 0.5;
        for (let mx = -8; mx <= 8; mx++) {
          const px = wx + mx * (curW / 17.5);
          mbMetal.addBox(px, yFloor + storyH * 0.48, wingCz + hz, 0.10, storyH - 0.54, 0.14, colCharcoalBronze, {
            skipBottom: true,
            groundY: basePodiumY,
            aoStrength: 0.25,
          });
          mbMetal.addBox(px, yFloor + storyH * 0.48, wingCz - hz, 0.10, storyH - 0.54, 0.14, colCharcoalBronze, {
            skipBottom: true,
            groundY: basePodiumY,
            aoStrength: 0.25,
          });
        }
        for (let mz = -8; mz <= 8; mz++) {
          const pz = wingCz + mz * (curD / 17.5);
          mbMetal.addBox(wx + hx, yFloor + storyH * 0.48, pz, 0.14, storyH - 0.54, 0.10, colCharcoalBronze, {
            skipBottom: true,
            groundY: basePodiumY,
            aoStrength: 0.25,
          });
          mbMetal.addBox(wx - hx, yFloor + storyH * 0.48, pz, 0.14, storyH - 0.54, 0.10, colCharcoalBronze, {
            skipBottom: true,
            groundY: basePodiumY,
            aoStrength: 0.25,
          });
        }
      }

      // 10 Monumental full-height travertine structural columns per wing
      const colCoords = [
        [wx - 17.2, wingCz + 18.2],
        [wx - 5.8, wingCz + 18.2],
        [wx + 5.8, wingCz + 18.2],
        [wx + 17.2, wingCz + 18.2],
        [wx - 17.2, wingCz - 18.2],
        [wx - 5.8, wingCz - 18.2],
        [wx + 5.8, wingCz - 18.2],
        [wx + 17.2, wingCz - 18.2],
        [wx - 17.2, wingCz],
        [wx + 17.2, wingCz],
      ];
      for (const [cx, cz] of colCoords) {
        mbStone.addCylinder(cx, basePodiumY, cz, 0.62, 0.56, stories * storyH, 16, colIvoryStone, {
          rings: 4,
          capTop: false,
          capBottom: false,
          groundY: basePodiumY,
          aoStrength: 0.30,
        });
        mbMetal.addRing(cx, basePodiumY, cz, 0.58, 0.72, 0.28, 16, colCharcoalBronze, {
          groundY: basePodiumY,
          aoStrength: 0.32,
        });
      }
    }

    // Central Glazed Atrium Connector Concourse (X in [-8.0, +8.0], Z in [-25.0, +10.5], Y = 3.20 .. 29.60 m)
    mbGlass.addBox(0, basePodiumY + 13.2, -7.25, 16.2, 26.2, 35.5, colDarkGlass, {
      skipBottom: true,
      groundY: basePodiumY,
      aoStrength: 0.24,
    });
    // Skybridges & atrium balcony decks connecting East & West reading wings across all 6 stories
    for (let st = 1; st <= stories; st++) {
      const yDeck = basePodiumY + st * storyH;
      mbStone.addBox(0, yDeck - 0.24, -7.25, 16.6, 0.48, 36.2, colIvoryStone, {
        groundY: basePodiumY,
        aoStrength: 0.24,
      });
      if (st < stories) {
        mbGlow.addBox(0, yDeck - 0.54, -7.25, 14.8, 0.14, 33.0, colAmber, {
          groundY: basePodiumY,
          aoStrength: 0.05,
        });
      }
    }

    // Monumental Grand Entrance Portal Frame on South Atrium Facade (Z = +10.6 .. +13.2, Y = 3.20 .. 12.00 m)
    mbStone.addBox(-6.6, 7.60, 11.8, 1.4, 8.80, 2.6, colIvoryStone, { skipBottom: true, groundY: 3.2, aoStrength: 0.30 });
    mbStone.addBox(6.6, 7.60, 11.8, 1.4, 8.80, 2.6, colIvoryStone, { skipBottom: true, groundY: 3.2, aoStrength: 0.30 });
    mbStone.addBox(0, 11.55, 11.8, 14.8, 0.90, 2.8, colIvoryStone, { groundY: 3.2, aoStrength: 0.24 });
    // Twin circular bronze revolving door drums + vestibule canopy
    for (const dx of [-3.1, 3.1]) {
      mbMetal.addRing(dx, 3.20, 11.6, 1.25, 1.38, 2.85, 20, colCharcoalBronze, { groundY: 3.2, aoStrength: 0.28 });
      mbGlass.addCylinder(dx, 3.22, 11.6, 1.24, 1.24, 2.75, 20, colDarkGlass, {
        capBottom: false,
        groundY: 3.2,
        aoStrength: 0.20,
      });
      mbGlow.addCylinder(dx, 5.90, 11.6, 1.15, 1.15, 0.10, 16, colAmber, { groundY: 3.2, aoStrength: 0.05 });
    }

    childNodes.push(scene.addNode({ name: "Main_Six_Story_Reading_Block", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Vertical_Timber_Sun_Fins (Rhythmic wave-modulated parota & travertine brise-soleil)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Vertical_Timber_Sun_Fins");
    const mbTimber = grp.addPrimitive(matParotaTimber, "vertical_parota_sun_fins");
    const mbStoneFin = grp.addPrimitive(matTravertineLight, "vertical_travertine_accent_fins");
    const mbBrackets = grp.addPrimitive(matBronzeDark, "fin_outrigger_rails");

    const yFinBot = 7.62;
    const yFinTop = 25.18; // Stories 2..5 continuous rhythmic veil (upper story 6 wrapped by cantilevered overhang fins)

    // Helper to populate a facade run of modulated vertical fins + horizontal bronze tie-rails
    const addFinArray = (x0, z0, x1, z1, normalAngle, count, phaseShift) => {
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) / count;
        const fx = x0 + (x1 - x0) * u;
        const fz = z0 + (z1 - z0) * u;
        // Sinusoidal architectural brise-soleil rotation & chord modulation
        const wave = Math.sin(u * Math.PI * 3.0 + phaseShift);
        const yaw = normalAngle + 0.36 * wave;
        const chord = 0.82 + 0.24 * Math.cos(u * Math.PI * 2.0 + phaseShift);
        const isStone = i % 5 === 0;
        const targetMb = isStone ? mbStoneFin : mbTimber;
        const finCol = isStone
          ? shadeColor(colIvoryStone, 0.96 + 0.06 * wave)
          : shadeColor(colParota, 0.92 + 0.14 * wave);
        addAirfoilFin(targetMb, fx, yFinBot, yFinTop, fz, chord, isStone ? 0.17 : 0.13, yaw, finCol, 3);
      }

      // Horizontal bronze tie-rod tubes at each intermediate slab elevation
      for (const ry of [9.8, 14.2, 18.6, 23.0]) {
        mbBrackets.addTube(
          [
            [x0, ry, z0],
            [(x0 + x1) * 0.5, ry, (z0 + z1) * 0.5],
            [x1, ry, z1],
          ],
          0.038,
          5,
          colCharcoalBronze,
          { groundY: 7.6, aoStrength: 0.20 }
        );
      }
    };

    // West Wing (-45.0 .. -8.0 in X, -27.0 .. +12.0 in Z)
    addFinArray(-44.6, 12.65, -8.4, 12.65, 0.0, 28, 0.0); // South face
    addFinArray(-8.4, -27.65, -44.6, -27.65, Math.PI, 28, 0.8); // North face
    addFinArray(-45.65, -26.6, -45.65, 11.6, -Math.PI * 0.5, 30, 1.5); // West outer face

    // East Wing (+8.0 .. +45.0 in X, -27.0 .. +12.0 in Z)
    addFinArray(8.4, 12.65, 44.6, 12.65, 0.0, 28, 0.4); // South face
    addFinArray(44.6, -27.65, 8.4, -27.65, Math.PI, 28, 1.2); // North face
    addFinArray(45.65, 11.6, 45.65, -26.6, Math.PI * 0.5, 30, 2.1); // East outer face

    // Central Atrium South & North high sun-louvers (Y = 12.05 .. 25.15 m)
    for (let i = 0; i < 12; i++) {
      const u = (i + 0.5) / 12;
      const fx = -7.0 + 14.0 * u;
      const wave = Math.sin(u * Math.PI * 2.0);
      addAirfoilFin(mbTimber, fx, 12.05, 25.15, 11.15, 0.78, 0.13, 0.25 * wave, colParota, 2);
      addAirfoilFin(mbTimber, fx, 7.65, 25.15, -25.65, 0.78, 0.13, Math.PI - 0.25 * wave, colParota, 3);
    }

    // Upper 6th-story cantilevered perimeter sun-fins (Y = 25.65 .. 29.85 m) wrapping the grand overhang
    const addUpperFinRun = (x0, z0, x1, z1, normalAngle, count) => {
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) / count;
        const fx = x0 + (x1 - x0) * u;
        const fz = z0 + (z1 - z0) * u;
        const yaw = normalAngle + 0.28 * Math.cos(u * TAU);
        addAirfoilFin(mbTimber, fx, 25.65, 29.85, fz, 0.92, 0.14, yaw, shadeColor(colParota, 1.04), 1);
      }
    };
    addUpperFinRun(-48.5, 16.85, 48.5, 16.85, 0.0, 56);
    addUpperFinRun(48.5, -30.85, -48.5, -30.85, Math.PI, 44);
    addUpperFinRun(-49.65, -30.0, -49.65, 16.0, -Math.PI * 0.5, 26);
    addUpperFinRun(49.65, 16.0, 49.65, -30.0, Math.PI * 0.5, 26);

    childNodes.push(scene.addNode({ name: "Vertical_Timber_Sun_Fins", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Cantilevered_Upper_Overhang (Y = 25.20 .. 30.75 m projecting crown & coffered soffits)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cantilevered_Upper_Overhang");
    const mbStone = grp.addPrimitive(matTravertineLight, "cantilevered_crown_fascia");
    const mbSoffit = grp.addPrimitive(matParotaTimber, "coffered_parota_soffits");
    const mbSteel = grp.addPrimitive(matBronzeDark, "cantilever_diagonal_struts");

    // Lower cantilevered deck slab at Y = 25.20 .. 25.68 m projecting out to X = [-50, +50], Z = [-31.2, +17.2]
    // Constructed as 4 perimeter projecting cantilever beams around the 6th-story core
    // South grand cantilever (Z = +12.0 .. +17.4, X in [-50.0, +50.0])
    mbStone.addBox(0, 25.44, 14.7, 100.0, 0.48, 5.4, colIvoryStone, { groundY: 20.0, aoStrength: 0.22 });
    // North cantilever (Z = -31.4 .. -27.0)
    mbStone.addBox(0, 25.44, -29.2, 100.0, 0.48, 4.4, colIvoryStone, { groundY: 20.0, aoStrength: 0.22 });
    // West & East cantilevers (X = ±45.0 .. ±50.0, Z in [-27.0, +12.0])
    mbStone.addBox(-47.5, 25.44, -7.5, 5.0, 0.48, 39.0, colIvoryStone, { groundY: 20.0, aoStrength: 0.22 });
    mbStone.addBox(47.5, 25.44, -7.5, 5.0, 0.48, 39.0, colIvoryStone, { groundY: 20.0, aoStrength: 0.22 });

    // Coffered warm parota-timber soffit pockets under the South, East, and West cantilevers
    for (let ix = -11; ix <= 11; ix++) {
      addSoffitCoffer(
        mbSoffit,
        ix * 4.2,
        25.19,
        14.8,
        3.85,
        4.4,
        0.24,
        colParota,
        shadeColor(colParota, 0.78)
      );
    }
    for (let iz = -5; iz <= 3; iz++) {
      addSoffitCoffer(mbSoffit, -47.5, 25.19, iz * 4.2, 4.2, 3.85, 0.22, colParota, shadeColor(colParota, 0.78));
      addSoffitCoffer(mbSoffit, 47.5, 25.19, iz * 4.2, 4.2, 3.85, 0.22, colParota, shadeColor(colParota, 0.78));
    }

    // Upper Monumental Roof Crown Slab & Molded Cornice Brow (Y = 29.85 .. 30.78 m, 102 x 50.4 m)
    mbStone.addBox(0, 30.22, -7.0, 101.6, 0.74, 49.8, colIvoryStone, { groundY: 25.0, aoStrength: 0.18 });
    mbStone.addCorniceProfile(0, 30.10, -7.0, 101.6, 0.55, null, colStoneTrim, {
      wrapRect: [101.6, 49.8],
      height: 0.68,
      groundY: 25.0,
      aoStrength: 0.16,
    });

    // Diagonal structural bronze-steel raking struts bracing the grand cantilevers
    const southStrutX = [-44.0, -35.2, -26.4, -17.6, -8.8, 8.8, 17.6, 26.4, 35.2, 44.0];
    for (const sx of southStrutX) {
      mbSteel.addTube(
        [
          [sx, 16.4, 12.1],
          [sx, 20.8, 14.3],
          [sx, 25.22, 16.5],
        ],
        0.16,
        8,
        colCharcoalBronze,
        { groundY: 16.0, aoStrength: 0.22 }
      );
    }
    for (const side of [-1, 1]) {
      for (const sz of [-23.0, -12.5, -2.0, 8.5]) {
        mbSteel.addTube(
          [
            [side * 45.1, 16.4, sz],
            [side * 47.3, 20.8, sz],
            [side * 49.4, 25.22, sz],
          ],
          0.15,
          8,
          colCharcoalBronze,
          { groundY: 16.0, aoStrength: 0.22 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Cantilevered_Upper_Overhang", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Central_Skylight_Atrium_Roof (Y = 30.58 .. 33.92 m soaring central skylight drum)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Skylight_Atrium_Roof");
    const mbStone = grp.addPrimitive(matTravertineLight, "skylight_drum_curb");
    const mbMetal = grp.addPrimitive(matBronzeDark, "skylight_dome_ribs");
    const mbGlass = grp.addPrimitive(matWarmGlass, "skylight_clerestory_glazing");
    const mbGlow = grp.addPrimitive(matAmberGlow, "skylight_lantern_glow");

    const drumCz = -7.0;
    const baseRoofY = 30.58;

    // Sculpted circular travertine skylight drum plinth (r = 12.6 m, Y = 30.58 .. 32.10 m)
    mbStone.addLathe(
      0,
      baseRoofY,
      drumCz,
      [
        [10.2, 0.0],
        [12.8, 0.0],
        [12.8, 0.45],
        [12.35, 0.58],
        [12.35, 1.32],
        [12.65, 1.44],
        [12.65, 1.56],
        [10.6, 1.56],
        [10.6, 0.0],
      ],
      48,
      colIvoryStone,
      { groundY: baseRoofY, aoStrength: 0.22 }
    );

    // Warm glowing translucent clerestory drum core & reflective glass skin
    mbGlass.addCylinder(0, baseRoofY + 0.45, drumCz, 12.22, 11.85, 1.65, 48, colDarkGlass, {
      capBottom: false,
      groundY: baseRoofY,
      aoStrength: 0.14,
    });
    mbGlow.addCylinder(0, baseRoofY + 0.52, drumCz, 11.4, 11.1, 1.35, 36, colAmber, {
      capBottom: false,
      groundY: baseRoofY,
      aoStrength: 0.04,
    });

    // 24 Curved radial bronze structural dome ribs arching to upper compression oculus (maxY = 33.92 m)
    const numRibs = 24;
    for (let k = 0; k < numRibs; k++) {
      const a = (TAU * k) / numRibs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const pts = [];
      for (let s = 0; s <= 6; s++) {
        const t = s / 6;
        const r = 12.25 * (1 - t * 0.78);
        const h = baseRoofY + 1.52 + 1.72 * Math.sin(t * Math.PI * 0.5);
        pts.push([r * ca, h, drumCz + r * sa]);
      }
      mbMetal.addTube(pts, 0.11, 6, colCharcoalBronze, { groundY: baseRoofY, aoStrength: 0.16 });
    }

    // Concentric daylighting louver rings & central compression lantern crown (reaches Y = 33.92 m)
    for (const [rIn, rOut, yOff] of [
      [9.4, 9.95, 2.15],
      [6.8, 7.32, 2.68],
      [4.2, 4.72, 3.06],
    ]) {
      mbStone.addRing(0, baseRoofY + yOff, drumCz, rIn, rOut, 0.16, 48, colIvoryStone, {
        groundY: baseRoofY,
        aoStrength: 0.14,
      });
    }
    mbStone.addLathe(
      0,
      baseRoofY + 3.02,
      drumCz,
      [
        [2.75, 0.0],
        [2.92, 0.18],
        [2.45, 0.26],
        [0.0, 0.32],
      ],
      32,
      colIvoryStone,
      { groundY: baseRoofY, aoStrength: 0.12 }
    );

    // Flanking East & West rooftop North-light sawtooth skylight monitors over reading wings
    for (const wx of [-26.5, 26.5]) {
      for (let m = -1; m <= 1; m++) {
        const mz = drumCz + m * 10.5;
        mbStone.addPitchedTileRoof(wx, baseRoofY, mz, 22.0, 1.45, 5.4, colStoneTrim, {
          ridgeAlong: "x",
          singleSlope: true,
          overhang: 0.25,
          maxCourses: 18,
          groundY: baseRoofY,
        });
        mbGlow.addBox(wx, baseRoofY + 0.68, mz - 2.45, 21.2, 0.95, 0.24, colAmber, {
          groundY: baseRoofY,
          aoStrength: 0.05,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Central_Skylight_Atrium_Roof", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Shaded_Terrace_Loggias (Ground-podium colonnades, reading pergolas & furniture)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Shaded_Terrace_Loggias");
    const mbStone = grp.addPrimitive(matTravertineLight, "loggia_colonnade_pillars");
    const mbTimber = grp.addPrimitive(matParotaTimber, "terrace_pergolas_and_benches");
    const mbMetal = grp.addPrimitive(matBronzeDark, "terrace_balustrades");

    // Shaded podium reading terraces on East & West flanks (X = ±46.5, Z in [-26, +12], Y = 3.20 .. 7.60 m)
    // and South colonnade loggias (Z = +13.5, X in [±10 .. ±44])
    for (const side of [-1, 1]) {
      const lx = side * 45.4;
      // 8 sculpted colonnade pillars along outer East/West reading loggias
      for (let i = 0; i < 8; i++) {
        const lz = -24.5 + i * 5.1;
        mbStone.addLathe(
          lx,
          3.20,
          lz,
          [
            [0.54, 0.0],
            [0.54, 0.22],
            [0.44, 0.34],
            [0.42, 4.02],
            [0.54, 4.18],
            [0.56, 4.38],
          ],
          16,
          colIvoryStone,
          { groundY: 3.2, aoStrength: 0.30 }
        );
      }

      // Parota timber pergola shade canopy spanning outer reading terrace (X = side * 46.2, Y = 6.95 m)
      mbTimber.addBox(side * 46.0, 7.12, -6.6, 3.6, 0.24, 38.4, colParota, { groundY: 3.2, aoStrength: 0.22 });
      for (let p = 0; p < 28; p++) {
        const pz = -25.4 + p * 1.38;
        mbTimber.addBox(side * 46.1, 6.90, pz, 3.9, 0.18, 0.12, shadeColor(colParota, 0.94), {
          groundY: 3.2,
          aoStrength: 0.24,
        });
      }

      // Podium edge bronze guardrails along East, West, and North terrace drops
      const railX = side * 46.7;
      mbMetal.addTube(
        [
          [railX, 4.25, -31.0],
          [railX, 4.25, -8.0],
          [railX, 4.25, 15.6],
        ],
        0.042,
        6,
        colBronzeTrim,
        { groundY: 3.2, aoStrength: 0.20 }
      );
      mbMetal.addTube(
        [
          [railX, 3.78, -31.0],
          [railX, 3.78, -8.0],
          [railX, 3.78, 15.6],
        ],
        0.028,
        5,
        colCharcoalBronze,
        { groundY: 3.2, aoStrength: 0.20 }
      );
      for (let rp = 0; rp <= 16; rp++) {
        const rz = -31.0 + rp * 2.91;
        mbMetal.addCylinder(railX, 3.20, rz, 0.035, 0.032, 1.06, 6, colCharcoalBronze, {
          capBottom: false,
          groundY: 3.2,
          aoStrength: 0.24,
        });
      }

      // Outdoor shaded reading tables & benches along East/West podium loggia
      for (let tb = 0; tb < 5; tb++) {
        const tz = -21.0 + tb * 7.4;
        const tx = side * 45.2;
        mbStone.addCylinder(tx, 3.20, tz, 0.28, 0.22, 0.74, 10, colStoneTrim, {
          capBottom: false,
          groundY: 3.2,
          aoStrength: 0.30,
        });
        mbTimber.addBox(tx, 3.98, tz, 1.25, 0.08, 2.40, colParota, { groundY: 3.2, aoStrength: 0.22 });
        // Flanking timber reading benches
        for (const bx of [-0.92, 0.92]) {
          mbTimber.addBox(tx + bx, 3.66, tz, 0.42, 0.07, 2.20, shadeColor(colParota, 0.92), {
            groundY: 3.2,
            aoStrength: 0.26,
          });
          mbStone.addBox(tx + bx, 3.42, tz - 0.80, 0.36, 0.44, 0.16, colStoneTrim, {
            skipBottom: true,
            groundY: 3.2,
            aoStrength: 0.32,
          });
          mbStone.addBox(tx + bx, 3.42, tz + 0.80, 0.36, 0.44, 0.16, colStoneTrim, {
            skipBottom: true,
            groundY: 3.2,
            aoStrength: 0.32,
          });
        }
      }

      // South Podium Loggia balustrade & reading pergolas flanking the grand stair head (Z = +15.6)
      mbMetal.addTube(
        [
          [side * 22.4, 4.25, 15.7],
          [side * 34.5, 4.25, 15.7],
          [side * 46.7, 4.25, 15.7],
        ],
        0.042,
        6,
        colBronzeTrim,
        { groundY: 3.2, aoStrength: 0.20 }
      );
      for (let sp = 0; sp <= 8; sp++) {
        const sx = side * (22.4 + sp * 3.03);
        mbMetal.addCylinder(sx, 3.20, 15.7, 0.035, 0.032, 1.06, 6, colCharcoalBronze, {
          capBottom: false,
          groundY: 3.2,
          aoStrength: 0.24,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Shaded_Terrace_Loggias", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Reflecting_Water_Channel (Twin ceremonial reflecting basins & cascades)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Reflecting_Water_Channel");
    const mbBasin = grp.addPrimitive(matTravertineLight, "water_channel_stone_curbs");
    const mbWater = grp.addPrimitive(matWaterJade, "reflecting_water_surface");
    const mbBronze = grp.addPrimitive(matBronzeDark, "fountain_weirs_and_spouts");
    const mbGlow = grp.addPrimitive(matAmberGlow, "submerged_channel_lights");

    const colDarkBasin = shadeColor(colCharcoalBronze, 0.85);
    const colJadeWater = shadeColor(colJade, 0.88);
    const colRipple = shadeColor(colSandStone, 1.15);

    // Twin reflecting channels on East & West of the ceremonial grand staircase (X in [±24.2 .. ±46.8], Z in [17.4 .. 32.6])
    for (const side of [-1, 1]) {
      const cx = side * 35.5;
      const cz = 25.0;
      const wX = 22.4;
      const dZ = 14.8;

      // Carved travertine coping frame (Y = 0.24 .. 0.72 m)
      mbBasin.addBox(cx, 0.48, cz + dZ * 0.5, wX + 0.8, 0.48, 0.65, colIvoryStone, {
        skipBottom: true,
        groundY: 0.24,
        aoStrength: 0.26,
      });
      mbBasin.addBox(cx, 0.48, cz - dZ * 0.5, wX + 0.8, 0.48, 0.65, colIvoryStone, {
        skipBottom: true,
        groundY: 0.24,
        aoStrength: 0.26,
      });
      mbBasin.addBox(cx - wX * 0.5, 0.48, cz, 0.65, 0.48, dZ, colIvoryStone, {
        skipBottom: true,
        groundY: 0.24,
        aoStrength: 0.26,
      });
      mbBasin.addBox(cx + wX * 0.5, 0.48, cz, 0.65, 0.48, dZ, colIvoryStone, {
        skipBottom: true,
        groundY: 0.24,
        aoStrength: 0.26,
      });

      // Dark stone submerged basin floor + jade-patina reflecting water plane
      mbBasin.addBox(cx, 0.30, cz, wX - 0.5, 0.12, dZ - 0.5, colDarkBasin, {
        skipBottom: true,
        groundY: 0.24,
        aoStrength: 0.35,
      });
      mbWater.addBox(cx, 0.58, cz, wX - 0.55, 0.06, dZ - 0.55, colJadeWater, {
        skipBottom: true,
        groundY: 0.24,
        aoStrength: 0.08,
      });

      // Stepped cascade weir wall along podium wall at Z = 16.4 .. 18.2 descending from Y = 1.90 m
      for (let tier = 0; tier < 3; tier++) {
        const ty = 1.72 - tier * 0.38;
        const tz = 16.6 + tier * 0.62;
        mbBasin.addBox(cx, 0.24 + (ty - 0.24) * 0.5, tz, wX - 1.4, ty - 0.24, 0.66, colStoneTrim, {
          skipBottom: true,
          groundY: 0.24,
          aoStrength: 0.28,
        });
        mbBronze.addBox(cx, ty + 0.02, tz + 0.33, wX - 1.8, 0.05, 0.16, colBronzeTrim, {
          groundY: 0.24,
          aoStrength: 0.18,
        });
        // Warm golden cascade water sheet lip
        mbWater.addBox(cx, ty - 0.15, tz + 0.38, wX - 2.2, 0.34, 0.05, shadeColor(colJade, 1.15), {
          groundY: 0.24,
          aoStrength: 0.10,
        });
      }

      // 4 Sculpted bronze bubbler nozzles & concentric ripple rings in each reflecting basin
      for (let j = 0; j < 4; j++) {
        const jx = cx - 7.2 + j * 4.8;
        const jz = 26.2;
        mbBronze.addLathe(
          jx,
          0.36,
          jz,
          [
            [0.24, 0.0],
            [0.18, 0.22],
            [0.08, 0.34],
          ],
          12,
          colBronzeTrim,
          { groundY: 0.24, aoStrength: 0.20 }
        );
        // Low sculpted golden-ivory water dome & concentric ripple rings (Zero-Blue!)
        mbWater.addLathe(
          jx,
          0.61,
          jz,
          [
            [0.34, 0.0],
            [0.24, 0.18],
            [0.11, 0.34],
            [0.0, 0.40],
          ],
          14,
          colRipple,
          { groundY: 0.6, aoStrength: 0.08 }
        );
        mbWater.addRing(jx, 0.615, jz, 0.58, 0.66, 0.02, 18, colRipple, { groundY: 0.6, aoStrength: 0.06 });
        mbWater.addRing(jx, 0.612, jz, 0.98, 1.05, 0.015, 20, shadeColor(colJade, 1.18), {
          groundY: 0.6,
          aoStrength: 0.06,
        });
        // Submerged warm amber ring uplight
        mbGlow.addRing(jx, 0.56, jz, 0.18, 0.28, 0.04, 12, colAmber, { groundY: 0.5, aoStrength: 0.02 });
      }

      // 5 Floating travertine stepping-stone bridge pads crossing the channel
      for (let st = 0; st < 5; st++) {
        const sz = 20.2 + st * 2.4;
        mbBasin.addBox(cx + side * 8.2, 0.64, sz, 2.2, 0.12, 1.45, colIvoryStone, {
          groundY: 0.5,
          aoStrength: 0.16,
        });
      }
      // Linear submerged amber cove glow along basin inner edge
      mbGlow.addBox(cx, 0.56, cz + dZ * 0.5 - 0.42, wX - 1.4, 0.06, 0.12, colAmber, {
        groundY: 0.5,
        aoStrength: 0.02,
      });
    }

    childNodes.push(scene.addNode({ name: "Reflecting_Water_Channel", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Plaza_Trees_And_Bollards (CCU botanical planters, bollards, benches & totem)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Plaza_Trees_And_Bollards");
    const mbStone = grp.addPrimitive(matTravertineCarved, "planters_benches_and_totem");
    const mbFoliage = grp.addPrimitive(matFoliage, "jalisco_plaza_trees");
    const mbMetal = grp.addPrimitive(matBronzeDark, "bollard_housings_and_signage");
    const mbGlow = grp.addPrimitive(matAmberGlow, "bollard_lantern_rings");

    // 10 Sculpted circular double-rim travertine tree planters along East & West esplanade avenues
    const treePositions = [
      [-51.2, 28.5, 4101, true],
      [-51.2, 15.0, 4102, false],
      [-51.2, 1.5, 4103, false],
      [-51.2, -12.0, 4104, true],
      [-51.2, -25.5, 4105, false],
      [51.2, 28.5, 4106, true],
      [51.2, 15.0, 4107, false],
      [51.2, 1.5, 4108, false],
      [51.2, -12.0, 4109, true],
      [51.2, -25.5, 4110, false],
    ];

    for (const [tx, tz, seed, isGoldenPrimavera] of treePositions) {
      // Sculpted circular travertine bench-planter ring resting on esplanade at Y = 0.24 m
      mbStone.addLathe(
        tx,
        0.24,
        tz,
        [
          [1.65, 0.0],
          [1.95, 0.0],
          [1.95, 0.46],
          [2.12, 0.50],
          [2.12, 0.60],
          [1.52, 0.60],
          [1.52, 0.36],
          [0.0, 0.36],
        ],
        20,
        colIvoryStone,
        { groundY: 0.24, aoStrength: 0.28 }
      );

      // Zero-Blue botanical foliage: deep emerald-jade Laurel (#2D6A4F) or golden-ochre Primavera (#D8914E / #FFB74D)
      const leafCol = isGoldenPrimavera ? shadeColor(colParota, 1.08) : colJade;
      mbFoliage.addTreeCluster(tx, 0.58, tz, 1, 1.2, 8.8, colTrunk, leafCol, {
        seed,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: 0.24,
        aoStrength: 0.24,
      });
    }

    // 24 Sculpted bronze-and-travertine illuminated pathway bollards across South Esplanade & flanks
    const bollardCoords = [];
    for (let i = -5; i <= 5; i++) {
      bollardCoords.push([i * 9.6, 35.2]);
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        bollardCoords.push([side * 48.2, 32.0 - j * 11.2]);
      }
    }
    for (const [bx, bz] of bollardCoords) {
      mbStone.addCylinder(bx, 0.24, bz, 0.16, 0.15, 0.52, 12, colIvoryStone, {
        capBottom: false,
        groundY: 0.24,
        aoStrength: 0.28,
      });
      mbGlow.addCylinder(bx, 0.76, bz, 0.13, 0.13, 0.18, 12, colAmber, {
        capBottom: false,
        capTop: false,
        groundY: 0.24,
        aoStrength: 0.04,
      });
      mbMetal.addLathe(
        bx,
        0.94,
        bz,
        [
          [0.16, 0.0],
          [0.16, 0.16],
          [0.0, 0.22],
        ],
        12,
        colCharcoalBronze,
        { groundY: 0.24, aoStrength: 0.18 }
      );
    }

    // 8 Monolithic travertine-and-parota esplanade benches along South approach
    for (const side of [-1, 1]) {
      for (let b = 0; b < 4; b++) {
        const bx = side * (26.5 + b * 6.2);
        const bz = 33.8;
        mbStone.addBox(bx, 0.44, bz, 2.6, 0.40, 0.68, colIvoryStone, {
          skipBottom: true,
          groundY: 0.24,
          aoStrength: 0.28,
        });
        mbMetal.addBox(bx, 0.68, bz, 2.68, 0.08, 0.74, colParota, {
          groundY: 0.24,
          aoStrength: 0.20,
        });
      }
    }

    // Monumental CCU Biblioteca Totem Pylon at South-East Esplanade Plaza (X = +23.4, Z = +34.4, Y = 0.24 .. 6.80 m)
    mbStone.addBox(23.4, 0.50, 34.4, 2.4, 0.52, 1.2, colSandStone, {
      skipBottom: true,
      groundY: 0.24,
      aoStrength: 0.30,
    });
    mbMetal.addBox(23.4, 3.78, 34.4, 1.65, 6.04, 0.46, colCharcoalBronze, {
      skipBottom: true,
      groundY: 0.24,
      aoStrength: 0.22,
    });
    mbMetal.addBox(23.4, 4.40, 34.65, 1.28, 3.40, 0.06, colParota, {
      groundY: 0.24,
      aoStrength: 0.16,
    });
    mbGlow.addBox(23.4, 6.35, 34.66, 1.18, 0.22, 0.06, colAmber, {
      groundY: 0.24,
      aoStrength: 0.04,
    });

    childNodes.push(scene.addNode({ name: "Plaza_Trees_And_Bollards", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 9. Root Node (BiblioArreola_Root)
  // -------------------------------------------------------------------------
  scene.addNode({
    name: "BiblioArreola_Root",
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
    builderScript: "build_L41.mjs",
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
  console.log("Built L41:", JSON.stringify(stats));
}

function clampOffset(arr) {
  if (!Array.isArray(arr)) return [0, 0, 0];
  return arr.map((v) => clamp(Number(v) || 0, -1e6, 1e6));
}

buildL41();
