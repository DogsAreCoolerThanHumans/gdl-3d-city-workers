#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L10 — El Parián de Tlaquepaque
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (San Pedro Tlaquepaque, 1878 Mariachi & Cantina Quadrangle):
 *   - Grounded 74 x 74 m colonial stone plaza & central cobbled garden courtyard (Y = 0.000 m)
 *     with 4 carved stone quadrant planters & ornamental garden trees
 *   - Four vibrant colonial terracotta-and-ochre arcaded facades (portales) with true
 *     semicircular voussoir arches, Tuscan stone columns, recessed cantina storefronts,
 *     and inner courtyard colonnades
 *   - Stepped colonial corner pediments, central entry arch gables, molded cornices,
 *     balustrade parapets, and carved stone urn finials
 *   - Iconic central octagonal wrought-iron Mariachi Kiosco with stepped cantera podium,
 *     8 ornate cast-iron columns, filigree balustrade, scalloped copper-patina dome & finial
 *   - Pitched terracotta barrel-tile roof eaves overhanging all 4 wings with wood vigas
 *   - Catenary-draped festive papel picado string banners, cantina bistro tables/chairs,
 *     and warm colonial hanging lanterns illuminating every portal bay
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L10_el_parian_tlaquepaque.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildElParian() {
  const scene = new GltfSceneBuilder("L10_El_Parian_Tlaquepaque");

  // PBR Materials
  const matStucco = scene.addMaterial("Estuco_Colonial_Tlaquepaque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matCantera = scene.addMaterial("Cantera_Labrada_Parian", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matTile = scene.addMaterial("Teja_Barro_Tlaquepaque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Hierro_Forjado_Kiosco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.70,
    roughnessFactor: 0.42,
  });
  const matCopper = scene.addMaterial("Cobre_Patina_Kiosco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.55,
    roughnessFactor: 0.46,
  });
  const matGlow = scene.addMaterial("Farol_Ambar_Mariachi", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.95, 0.58, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colTerracotta = hexToLinear("#C95734");
  const colOchre = hexToLinear("#E6B655");
  const colIvory = hexToLinear("#E8D4B7");
  const colJade = hexToLinear("#2D6A4F");
  const colCantinaRed = hexToLinear("#9E3A26");
  const colDarkWood = hexToLinear("#3E322B");
  const colCantera = hexToLinear("#D6BD9C");
  const colCobble = hexToLinear("#9B8D7E");
  const colAmber = hexToLinear("#FFB74D");
  const colGold = hexToLinear("#D8914E");

  const childNodes = [];

  // Quadrangle geometry: outer footprint 74x74 m (-37..37), arcade wings span radius 24..34 m
  const outerHalf = 34.0;
  const innerHalf = 24.5;

  // -------------------------------------------------------------------------
  // 1. Courtyard_Paving_And_Planters (Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Courtyard_Paving_And_Planters");
    const mbStone = grp.addPrimitive(matCantera, "paving_and_planter_curbs");
    const mbFoliage = grp.addPrimitive(matStucco, "garden_trees_and_hedges");
    const mbTrunk = grp.addPrimitive(matStucco, "garden_tree_trunks");

    // Outer colonial stone sidewalk apron resting strictly at Y = 0.000
    mbStone.addBox(0, 0.12, 0, 74.0, 0.24, 74.0, colCobble, { groundY: 0.0, aoStrength: 0.26 });
    // Raised arcade floor deck & central plaza slab (Y = 0.24 -> 0.42 m)
    mbStone.addBox(0, 0.33, 0, 70.0, 0.18, 70.0, colCantera, { groundY: 0.0, aoStrength: 0.24 });
    // Central circular flagstone compass ring around Kiosco
    mbStone.addRing(0, 0.42, 0, 7.6, 10.4, 0.04, 48, colIvory, { groundY: 0.42, aoStrength: 0.16 });
    // Four axial promenade walkway slabs leading from the 4 central entry portals to the Kiosco
    mbStone.addBox(0, 0.43, 0, 5.2, 0.04, 48.0, colIvory, { groundY: 0.42, aoStrength: 0.14 });
    mbStone.addBox(0, 0.43, 0, 48.0, 0.04, 5.2, colIvory, { groundY: 0.42, aoStrength: 0.14 });

    // 4 quadrant colonial garden planters in the courtyard corners with sculpted trees
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const qx = sx * 14.5;
        const qz = sz * 14.5;
        // Carved cantera planter box curb
        mbStone.addBox(qx, 0.72, qz, 11.2, 0.60, 11.2, colCantera, { groundY: 0.42, aoStrength: 0.30 });
        mbStone.addBox(qx, 1.04, qz, 11.6, 0.12, 11.6, colIvory, { groundY: 0.42, aoStrength: 0.22 });
        // Lush lawn bed inside planter
        mbFoliage.addBox(qx, 0.96, qz, 10.2, 0.16, 10.2, colJade, { groundY: 0.42, aoStrength: 0.24 });

        // Sculpted laurel tree in each quadrant planter
        mbTrunk.addCylinder(qx, 1.02, qz, 0.36, 0.22, 3.6, 8, colDarkWood, { groundY: 1.0, aoStrength: 0.34 });
        const canopyOffsets = [
          [0, 5.6, 0, 3.2, 2.1, 3.2],
          [-1.6, 4.9, 1.2, 2.2, 1.6, 2.2],
          [1.7, 5.1, -1.1, 2.1, 1.5, 2.1],
          [0.4, 6.6, 0.5, 2.0, 1.4, 2.0],
        ];
        for (const [ox, oy, oz, rx, ry, rz] of canopyOffsets) {
          mbFoliage.addSphere(qx + ox, oy, qz + oz, rx, ry, rz, 6, 9, shadeColor(colJade, 0.92 + (oy - 4.8) * 0.06), {
            groundY: 1.0,
            aoStrength: 0.24,
          });
        }
        // Bougainvillea terracotta accent blooms at planter corners
        for (const bx of [-3.4, 3.4]) {
          mbFoliage.addSphere(qx + bx, 1.48, qz + (bx > 0 ? -3.4 : 3.4), 0.95, 0.65, 0.95, 5, 7, colTerracotta, {
            groundY: 1.0,
            aoStrength: 0.20,
          });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Courtyard_Paving_And_Planters", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Four_Perimeter_Portales_Arcades (Semicircular colonnaded portales)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Four_Perimeter_Portales_Arcades");
    const mbStucco = grp.addPrimitive(matStucco, "portales_stucco_arches");
    const mbCantera = grp.addPrimitive(matCantera, "portales_stone_columns");
    const mbDark = grp.addPrimitive(matIron, "cantina_doors_recesses");

    // Helper: add one arcaded colonial wing along local X from -halfSpan..+halfSpan, rotated by yaw
    const addPortalWing = (yaw, wallColor, trimColor) => {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const toW = (lx, ly, lz) => [lx * c + lz * s, ly, -lx * s + lz * c];

      const numBays = 15;
      const span = 58.0; // -29..29 m
      const bayW = span / numBays;
      const baseY = 0.42;
      const colH = 4.45;
      const wallTopY = 7.45;

      // Inner recessed cantina wall separating outer street portal from inner courtyard portal
      const midZ = (outerHalf + innerHalf) * 0.5; // 29.25 m
      for (let b = 0; b < numBays; b++) {
        const bx = -span * 0.5 + (b + 0.5) * bayW;
        if (b === 7) continue; // Central grand pedestrian archway through to courtyard!

        // Solid dividing cantina hall core between outer & inner colonnades
        const [wx, wy, wz] = toW(bx, baseY + 3.4, midZ);
        mbStucco.addBox(wx, wy, wz, bayW + 0.04, 6.8, 3.6, shadeColor(wallColor, 0.92), {
          yaw,
          groundY: baseY,
          aoStrength: 0.34,
        });
        // Arched wooden cantina double doors on inner courtyard side
        const [dx, dy, dz] = toW(bx, baseY + 1.55, midZ - 1.85);
        mbDark.addBox(dx, dy, dz, 1.55, 3.10, 0.16, colDarkWood, { yaw, groundY: baseY, aoStrength: 0.38 });
        // Molded stone window surround above doorway
        const [ux, uy, uz] = toW(bx, baseY + 4.9, midZ - 1.86);
        mbCantera.addBox(ux, uy, uz, 1.45, 1.35, 0.18, colIvory, { yaw, groundY: baseY, aoStrength: 0.24 });
      }

      // Build both outer arcade (z = outerHalf) and inner courtyard arcade (z = innerHalf)
      for (const zLine of [outerHalf, innerHalf]) {
        const isOuter = zLine === outerHalf;
        const colColor = isOuter ? colCantera : colIvory;

        // Tuscan columns / stone piers between bays
        for (let i = 0; i <= numBays; i++) {
          const px = -span * 0.5 + i * bayW;
          const [cx, cy, cz] = toW(px, baseY, zLine);
          // Square base plinth
          mbCantera.addBox(cx, baseY + 0.34, cz, 0.78, 0.68, 0.78, shadeColor(colColor, 0.92), {
            yaw,
            groundY: baseY,
            aoStrength: 0.34,
          });
          // Fluted / tapered stone column shaft
          mbCantera.addCylinder(cx, baseY + 0.68, cz, 0.27, 0.23, colH - 1.04, 10, colColor, {
            capTop: false,
            capBottom: false,
            groundY: baseY,
            aoStrength: 0.30,
          });
          // Molded Tuscan capital block
          mbCantera.addBox(cx, baseY + colH - 0.18, cz, 0.76, 0.36, 0.76, colIvory, {
            yaw,
            groundY: baseY,
            aoStrength: 0.22,
          });
        }

        // True semicircular arch spandrels over every bay
        const archR = bayW * 0.42;
        const springY = baseY + colH;
        for (let b = 0; b < numBays; b++) {
          const bx = -span * 0.5 + (b + 0.5) * bayW;
          const archSegs = 6;
          for (let sIdx = 0; sIdx < archSegs; sIdx++) {
            const a0 = (Math.PI * sIdx) / archSegs;
            const a1 = (Math.PI * (sIdx + 1)) / archSegs;
            const am = (a0 + a1) * 0.5;
            const x0 = bx - archR * Math.cos(a0);
            const x1 = bx - archR * Math.cos(a1);
            const y0 = springY + archR * Math.sin(a0);
            const y1 = springY + archR * Math.sin(a1);

            // Extruded carved arch voussoir ring segment
            const segLen = Math.hypot(x1 - x0, y1 - y0);
            const [vx, vy, vz] = toW((x0 + x1) * 0.5, (y0 + y1) * 0.5 + 0.14, zLine);
            mbCantera.addBox(vx, vy, vz, segLen * 1.12, 0.32, 0.74, trimColor, {
              yaw,
              groundY: baseY,
              aoStrength: 0.24,
            });
            // Spandrel wall infill from arch extrados up to cornice line
            const spandrelH = Math.max(0.25, wallTopY - Math.max(y0, y1));
            const [sx, sy, sz] = toW((x0 + x1) * 0.5, Math.max(y0, y1) + spandrelH * 0.5, zLine);
            mbStucco.addBox(sx, sy, sz, Math.abs(x1 - x0) + 0.08, spandrelH, 0.62, wallColor, {
              yaw,
              groundY: baseY,
              aoStrength: 0.24,
            });
          }
          // Left/right vertical spandrel haunches connecting pier to arch top
          for (const side of [-1, 1]) {
            const hx = bx + side * (bayW * 0.46);
            const [shx, shy, shz] = toW(hx, springY + (wallTopY - springY) * 0.5, zLine);
            mbStucco.addBox(shx, shy, shz, bayW * 0.16, wallTopY - springY, 0.62, wallColor, {
              yaw,
              groundY: baseY,
              aoStrength: 0.26,
            });
          }
        }

        // Continuous upper frieze & projecting molded colonial cornice along wing
        const [fx, fy, fz] = toW(0, wallTopY + 0.22, zLine);
        mbCantera.addBox(fx, fy, fz, span + 1.6, 0.44, 1.05, colIvory, { yaw, groundY: baseY, aoStrength: 0.22 });
      }
    };

    // Four vibrant colonial facades (alternating Tlaquepaque terracotta & warm marigold-ochre)
    addPortalWing(0, colTerracotta, colIvory);
    addPortalWing(Math.PI * 0.5, colOchre, colCantera);
    addPortalWing(Math.PI, colTerracotta, colIvory);
    addPortalWing(-Math.PI * 0.5, colOchre, colCantera);

    // Four solid colonial corner anchor pavilions joining adjacent wings cleanly
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbStucco.addBox(sx * 31.6, 4.15, sz * 31.6, 6.4, 7.5, 6.4, colCantinaRed, {
          groundY: 0.42,
          aoStrength: 0.34,
        });
        mbCantera.addBox(sx * 31.6, 7.95, sz * 31.6, 6.9, 0.55, 6.9, colIvory, {
          groundY: 0.42,
          aoStrength: 0.22,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Four_Perimeter_Portales_Arcades", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Corner_Pediments_And_Parapets (Ornate gables, urn finials, balustrades)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Corner_Pediments_And_Parapets");
    const mbCantera = grp.addPrimitive(matCantera, "pediments_parapets_urns");
    const mbStucco = grp.addPrimitive(matStucco, "pediment_infill_panels");

    const topY = 8.05;

    // 4 central entry baroque/neoclassical stepped gables (one centered on each outer facade)
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const toW = (lx, ly, lz) => [lx * c + lz * s, ly, -lx * s + lz * c];

      // Stepped entry crest rising from Y = 8.05 -> 12.6 m
      const tiers = [
        { w: 9.6, h: 1.45, y: topY + 0.72, col: colTerracotta },
        { w: 6.8, h: 1.35, y: topY + 2.12, col: colOchre },
        { w: 4.2, h: 1.10, y: topY + 3.35, col: colIvory },
      ];
      for (const t of tiers) {
        const [gx, gy, gz] = toW(0, t.y, outerHalf);
        mbStucco.addBox(gx, gy, gz, t.w, t.h, 0.72, t.col, { yaw, groundY: topY, aoStrength: 0.22 });
        mbCantera.addBox(gx, t.y + t.h * 0.5 + 0.10, gz, t.w + 0.45, 0.22, 0.96, colIvory, {
          yaw,
          groundY: topY,
          aoStrength: 0.18,
        });
      }
      // Sculpted stone urn finial crowning center entry gable
      const [ux, uy, uz] = toW(0, topY + 4.02, outerHalf);
      mbCantera.addLathe(
        ux, uy, uz,
        [[0.40, 0.0], [0.22, 0.25], [0.46, 0.65], [0.34, 1.05], [0.18, 1.30], [0.26, 1.45], [0.02, 1.72]],
        12,
        colCantera,
        { groundY: topY, aoStrength: 0.18 }
      );

      // Balustrade parapet rail and periodic carved stone finials along each wing
      for (const lx of [-24, -18, -12, -6, 6, 12, 18, 24]) {
        const [px, py, pz] = toW(lx, topY + 0.55, outerHalf);
        mbCantera.addBox(px, py, pz, 0.68, 1.10, 0.68, colCantera, { yaw, groundY: topY, aoStrength: 0.24 });
        mbCantera.addSphere(px, topY + 1.32, pz, 0.24, 0.28, 0.24, 6, 8, colIvory, { groundY: topY, aoStrength: 0.18 });
      }
      const [rx, ry, rz] = toW(0, topY + 0.48, outerHalf);
      mbCantera.addBox(rx, ry, rz, 58.0, 0.85, 0.34, colIvory, { yaw, groundY: topY, aoStrength: 0.24 });
    }

    // 4 Corner pavilion scrolled pediments & obelisk finials
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 31.6;
        const cz = sz * 31.6;
        mbCantera.addBox(cx, topY + 0.85, cz, 5.8, 1.35, 5.8, colCantera, { groundY: topY, aoStrength: 0.24 });
        mbCantera.addLathe(
          cx, topY + 1.52, cz,
          [[1.6, 0.0], [1.2, 0.5], [0.65, 1.8], [0.35, 2.8], [0.04, 3.4]],
          8,
          colIvory,
          { groundY: topY, aoStrength: 0.18 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Corner_Pediments_And_Parapets", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Central_Mariachi_Kiosco (Iconic octagonal wrought-iron bandstand)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Mariachi_Kiosco");
    const mbStone = grp.addPrimitive(matCantera, "kiosco_octagonal_podium");
    const mbIron = grp.addPrimitive(matIron, "kiosco_cast_iron_structure");
    const mbCopper = grp.addPrimitive(matCopper, "kiosco_scalloped_dome");
    const mbGlow = grp.addPrimitive(matGlow, "kiosco_warm_chandeliers");

    const baseY = 0.42;
    const deckY = 1.92;
    const rDeck = 5.4;

    // Octagonal stepped cantera podium (Y = 0.42 -> 1.92 m)
    mbStone.addLathe(
      0, baseY, 0,
      [
        [6.4, 0.0],
        [6.4, 0.38],
        [6.0, 0.40],
        [6.0, 0.78],
        [5.6, 0.80],
        [5.6, 1.48],
        [5.72, 1.54],
        [0.0, 1.54],
      ],
      8,
      colCantera,
      { phase: Math.PI / 8, groundY: baseY, aoStrength: 0.30 }
    );

    // South approach staircase to kiosco bandstand
    for (let st = 0; st < 6; st++) {
      mbStone.addBox(0, baseY + 0.12 + st * 0.25, 6.75 - st * 0.26, 2.6, 0.24, 0.42, colIvory, {
        groundY: baseY,
        aoStrength: 0.26,
      });
    }

    // 8 Ornate cast-iron columns with decorative scroll arches & wrought-iron balustrade
    const colTopY = deckY + 4.85;
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      const aNext = (TAU * (k + 1)) / 8 + Math.PI / 8;
      const cx = rDeck * 0.92 * Math.cos(a);
      const cz = rDeck * 0.92 * Math.sin(a);

      // Ornate turned cast-iron column
      mbIron.addLathe(
        cx, deckY, cz,
        [
          [0.24, 0.0], [0.22, 0.32], [0.15, 0.65], [0.18, 0.82],
          [0.12, 1.05], [0.10, 4.15], [0.18, 4.45], [0.26, 4.72], [0.22, 4.85],
        ],
        10,
        colDarkWood,
        { groundY: deckY, aoStrength: 0.28 }
      );

      // Skip balustrade on South entrance bay (k === 1)
      const nx = rDeck * 0.92 * Math.cos(aNext);
      const nz = rDeck * 0.92 * Math.sin(aNext);
      if (k !== 1) {
        mbIron.addTube([[cx, deckY + 1.02, cz], [nx, deckY + 1.02, nz]], 0.045, 5, colDarkWood, { groundY: deckY });
        mbIron.addTube([[cx, deckY + 0.22, cz], [nx, deckY + 0.22, nz]], 0.04, 5, colDarkWood, { groundY: deckY });
        for (let p = 1; p <= 6; p++) {
          const t = p / 7;
          const bx = cx + (nx - cx) * t;
          const bz = cz + (nz - cz) * t;
          mbIron.addCylinder(bx, deckY, bz, 0.024, 0.024, 1.02, 5, colDarkWood, {
            capTop: false,
            capBottom: false,
            groundY: deckY,
          });
        }
      }

      // Upper filigree iron spandrel arch connecting column tops
      const archPts = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const ax = cx + (nx - cx) * t;
        const az = cz + (nz - cz) * t;
        const ay = colTopY - 0.85 + 0.78 * Math.sin(Math.PI * t);
        archPts.push([ax, ay, az]);
      }
      mbIron.addTube(archPts, 0.055, 6, colGold, { groundY: deckY, aoStrength: 0.20 });

      // Hanging warm amber globe lantern under each bay
      mbGlow.addSphere((cx + nx) * 0.5, colTopY - 0.58, (cz + nz) * 0.5, 0.18, 0.22, 0.18, 6, 8, colAmber, {
        groundY: colTopY - 1.0,
        aoStrength: 0.06,
      });
    }

    // Scalloped octagonal verdigris copper dome, clerestory cupola, and tall gilt finial (Y = 6.77 -> 15.6 m)
    mbCopper.addLathe(
      0, colTopY, 0,
      [
        [5.85, 0.00],
        [5.95, 0.34],
        [5.35, 0.85],
        [4.95, 1.85],
        [4.10, 3.05],
        [2.65, 4.10],
        [1.42, 4.75],
        [1.52, 5.45],
        [1.22, 6.20],
        [0.45, 7.15],
        [0.10, 7.95],
        [0.02, 8.75],
      ],
      16,
      colJade,
      { phase: Math.PI / 8, groundY: colTopY, aoStrength: 0.24 }
    );
    // Decorative gilt dome ribs & finial orb
    mbIron.addSphere(0, colTopY + 8.10, 0, 0.34, 0.34, 0.34, 8, 10, colGold, { groundY: colTopY, aoStrength: 0.14 });
    // Central chandelier under dome soffit
    mbGlow.addSphere(0, colTopY + 0.45, 0, 0.42, 0.38, 0.42, 7, 10, colAmber, { groundY: colTopY, aoStrength: 0.05 });

    childNodes.push(scene.addNode({ name: "Central_Mariachi_Kiosco", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Terracotta_Tile_Eaves (Pitched barrel-tile colonial roofs & wood vigas)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Terracotta_Tile_Eaves");
    const mbTile = grp.addPrimitive(matTile, "terracotta_tile_roofs");
    const mbWood = grp.addPrimitive(matStucco, "roof_vigas_corbels");

    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const toW = (lx, ly, lz) => [lx * c + lz * s, ly, -lx * s + lz * c];

      const halfLen = 29.8;
      const ridgeZ = (outerHalf + innerHalf) * 0.5;
      const ridgeY = 9.45;
      const eaveY = 7.75;

      // Outer pitched tile roof slope + inner courtyard pitched tile slope
      for (const [zEave, dir] of [[outerHalf + 1.1, 1], [innerHalf - 1.1, -1]]) {
        const p0 = toW(-halfLen, ridgeY, ridgeZ);
        const p1 = toW(halfLen, ridgeY, ridgeZ);
        const p2 = toW(halfLen, eaveY, zEave);
        const p3 = toW(-halfLen, eaveY, zEave);
        if (dir > 0) {
          mbTile.addFlatQuad(p0, p1, p2, p3, colTerracotta, { groundY: 7.4, aoStrength: 0.24 });
        } else {
          mbTile.addFlatQuad(p1, p0, p3, p2, shadeColor(colTerracotta, 0.94), { groundY: 7.4, aoStrength: 0.24 });
        }

        // Sculpted terracotta barrel-tile ridge courses along roof slope
        for (let r = -28; r <= 28; r += 2.8) {
          const [rx0, ry0, rz0] = toW(r, ridgeY + 0.08, ridgeZ);
          const [rx1, ry1, rz1] = toW(r, eaveY + 0.08, zEave);
          mbTile.addTube([[rx0, ry0, rz0], [rx1, ry1, rz1]], 0.14, 5, colCantinaRed, { groundY: 7.4, aoStrength: 0.20 });
          // Exposed dark wood viga beam tail under eave
          const [vx, vy, vz] = toW(r, eaveY - 0.14, zEave - dir * 0.45);
          mbWood.addBox(vx, vy, vz, 0.18, 0.20, 1.35, colDarkWood, { yaw, groundY: 7.0, aoStrength: 0.30 });
        }
      }
      // Roof ridge tile cap beam
      const [capX, capY, capZ] = toW(0, ridgeY + 0.16, ridgeZ);
      mbTile.addBox(capX, capY, capZ, halfLen * 2.0, 0.32, 0.52, colCantinaRed, { yaw, groundY: 7.4, aoStrength: 0.20 });
    }

    childNodes.push(scene.addNode({ name: "Terracotta_Tile_Eaves", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Festive_Banners_And_Warm_Lanterns (Papel picado, tables & portal lamps)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Festive_Banners_And_Warm_Lanterns");
    const mbBanners = grp.addPrimitive(matTile, "papel_picado_banners");
    const mbFurniture = grp.addPrimitive(matIron, "cantina_tables_chairs");
    const mbGlow = grp.addPrimitive(matGlow, "portal_warm_lanterns");

    const bannerCols = [colTerracotta, colOchre, colJade, colIvory, colCantinaRed];

    // 8 catenary festive papel picado banner strings radiating from central Kiosco to the 4 portales
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      const r0 = 5.6;
      const r1 = 24.0;
      const y0 = 6.95;
      const y1 = 7.45;
      const segs = 12;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const r = r0 + (r1 - r0) * t;
        const sag = 1.65 * 4.0 * t * (1.0 - t);
        pts.push([r * Math.cos(a), y0 + (y1 - y0) * t - sag, r * Math.sin(a)]);
      }
      mbFurniture.addTube(pts, 0.022, 4, colDarkWood, { groundY: 4.0, aoStrength: 0.16 });

      // Triangular/rectangular hanging papel picado flags along catenary cord
      for (let i = 0; i < segs; i++) {
        const pA = pts[i];
        const pB = pts[i + 1];
        const flagH = 0.58;
        const col = bannerCols[(k + i) % bannerCols.length];
        mbBanners.addFlatQuad(
          pA,
          pB,
          [pB[0], pB[1] - flagH, pB[2]],
          [pA[0], pA[1] - flagH, pA[2]],
          col,
          { groundY: 3.0, aoStrength: 0.12 }
        );
      }
    }

    // Cantina bistro tables & hanging warm amber lanterns along all 4 courtyard portales
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const toW = (lx, ly, lz) => [lx * c + lz * s, ly, -lx * s + lz * c];

      for (let b = -6; b <= 6; b++) {
        if (b === 0) continue; // Keep central walkway open
        const lx = b * 4.2;

        // Warm hanging colonial lantern under inner portal arch
        const [gx, gy, gz] = toW(lx, 4.45, innerHalf + 1.8);
        mbFurniture.addCylinder(gx, gy + 0.20, gz, 0.02, 0.02, 0.72, 4, colDarkWood, { groundY: 4.0 });
        mbGlow.addCylinder(gx, gy - 0.18, gz, 0.14, 0.19, 0.36, 6, colAmber, { groundY: 4.0, aoStrength: 0.05 });

        // Bistro cantina table & 2 chairs tucked inside the shaded portal gallery
        if (Math.abs(b) % 2 === 1) {
          const [tx, ty, tz] = toW(lx, 0.42, innerHalf + 2.1);
          // Round bistro pedestal table
          mbFurniture.addCylinder(tx, ty, tz, 0.22, 0.06, 0.74, 8, colDarkWood, { groundY: ty });
          mbFurniture.addCylinder(tx, ty + 0.74, tz, 0.46, 0.46, 0.05, 10, colIvory, { groundY: ty });
          // Two flanking chairs
          for (const cs of [-0.72, 0.72]) {
            const [chx, chy, chz] = toW(lx + cs, 0.42, innerHalf + 2.1);
            mbFurniture.addBox(chx, chy + 0.44, chz, 0.42, 0.06, 0.42, colTerracotta, { yaw, groundY: chy });
            mbFurniture.addBox(chx + (cs > 0 ? 0.18 : -0.18) * c, chy + 0.68, chz - (cs > 0 ? 0.18 : -0.18) * s, 0.06, 0.48, 0.42, colDarkWood, {
              yaw,
              groundY: chy,
            });
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Festive_Banners_And_Warm_Lanterns", mesh: grp.index }));
  }

  // Root node
  scene.addNode({
    name: "Parian_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L10",
      location: "San Pedro Tlaquepaque, Jalisco",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L10",
    title: "El Parián de Tlaquepaque",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L10_el_parian_tlaquepaque.glb",
    builderScript: "build_L10.mjs",
    lat: 20.63945,
    lon: -103.31145,
    catedralOffsetM: [3747.9, 0.0, 4126.3],
    yawDeg: 0.0,
    dimensionsM: { widthX: 74.0, heightY: 16.5, depthZ: 74.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "Parian_Root",
      "Courtyard_Paving_And_Planters",
      "Four_Perimeter_Portales_Arcades",
      "Corner_Pediments_And_Parapets",
      "Central_Mariachi_Kiosco",
      "Terracotta_Tile_Eaves",
      "Festive_Banners_And_Warm_Lanterns",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L10_el_parian_tlaquepaque.glb:", JSON.stringify(stats));
}

buildElParian();
