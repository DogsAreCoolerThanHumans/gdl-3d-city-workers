#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L50 - Auditorio Telmex Exterior Escultorico
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Jose de Arimatea Moyao, Centro Cultural Universitario, Zapopan/GDL):
 *   - 132 x 34 x 98 m CCU concert esplanade & radial travertine podium grounded at Y = 0.000 m
 *   - Dramatic origami-folded metallic-bronze & titanium-charcoal exterior shell planes fanning
 *     from the 33.85 m stage fly-tower out across the 11,500-seat auditorium bowl
 *   - Soaring 52 m cantilevered concert marquee canopy suspended by 6 inclined tension masts & tie-rods
 *   - Twin monumental cascading exterior ticket & mezzanine stairways with viewing landings & rails
 *   - 9 giant arched 3D space-frame acoustic roof truss ribs with diagonal web struts across the roof
 *   - Panoramic curved 2-story warm-amber VIP glass foyer ribbon & 12 bronze concert entry portals
 *   - Twin folded-roof Taquillas Box-Office & VIP Cafe pavilions with queue stanchions on the plaza
 *   - 14 sculptural concert light pylons & illuminated media totems (strict Zero-Blue OLED palette)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD_ID = "L50";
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

function addOrientedQuad(mb, p0, p1, p2, p3, refDir, rgba, opts = {}) {
  const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const n = norm3(...cross3(u, v));
  if (n[0] * refDir[0] + n[1] * refDir[1] + n[2] * refDir[2] >= 0) {
    mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
  } else {
    mb.addFlatQuad(p0, p3, p2, p1, rgba, opts);
  }
}

/**
 * Builds a thick 3D folded architectural shell plate from 4 corner points (p0, p1, p2, p3)
 * extruded inward along -outDir by `thickness`, plus crisp standing-seam ribs across the face.
 */
function addFoldedShellPlate(mbFace, mbRib, p0, p1, p2, p3, outDir, thickness, faceCol, ribCol, ribCount = 5, groundY = 1.8) {
  const n = norm3(outDir[0], outDir[1], outDir[2]);
  const back = (p) => [p[0] - n[0] * thickness, p[1] - n[1] * thickness, p[2] - n[2] * thickness];
  const b0 = back(p0);
  const b1 = back(p1);
  const b2 = back(p2);
  const b3 = back(p3);

  addOrientedQuad(mbFace, p0, p1, p2, p3, n, faceCol, { groundY, aoStrength: 0.30 });
  addOrientedQuad(mbFace, b0, b1, b2, b3, [-n[0], -n[1], -n[2]], shadeColor(faceCol, 0.78), {
    groundY,
    aoStrength: 0.36,
  });
  // Perimeter edge closures
  addOrientedQuad(mbFace, p0, p1, b1, b0, [0, -1, 0], shadeColor(faceCol, 0.84), { groundY });
  addOrientedQuad(mbFace, p2, p3, b3, b2, [0, 1, 0], shadeColor(faceCol, 1.04), { groundY });
  addOrientedQuad(mbFace, p1, p2, b2, b1, n, shadeColor(faceCol, 0.90), { groundY });
  addOrientedQuad(mbFace, p3, p0, b0, b3, n, shadeColor(faceCol, 0.90), { groundY });

  // Standing-seam metallic architectural ribs running bottom-to-top across the folded facet
  for (let r = 0; r <= ribCount; r++) {
    const t = r / ribCount;
    const bot = [
      p0[0] + (p1[0] - p0[0]) * t + n[0] * 0.08,
      p0[1] + (p1[1] - p0[1]) * t + n[1] * 0.08,
      p0[2] + (p1[2] - p0[2]) * t + n[2] * 0.08,
    ];
    const top = [
      p3[0] + (p2[0] - p3[0]) * t + n[0] * 0.08,
      p3[1] + (p2[1] - p3[1]) * t + n[1] * 0.08,
      p3[2] + (p2[2] - p3[2]) * t + n[2] * 0.08,
    ];
    mbRib.addTube([bot, top], 0.075, 6, ribCol, { groundY, aoStrength: 0.24 });
  }
  // Horizontal panel seam battens across each folded shell facet
  for (let h = 1; h <= 3; h++) {
    const th = h / 4;
    const leftP = [
      p0[0] + (p3[0] - p0[0]) * th + n[0] * 0.07,
      p0[1] + (p3[1] - p0[1]) * th + n[1] * 0.07,
      p0[2] + (p3[2] - p0[2]) * th + n[2] * 0.07,
    ];
    const rightP = [
      p1[0] + (p2[0] - p1[0]) * th + n[0] * 0.07,
      p1[1] + (p2[1] - p1[1]) * th + n[1] * 0.07,
      p1[2] + (p2[2] - p1[2]) * th + n[2] * 0.07,
    ];
    mbRib.addTube([leftP, rightP], 0.055, 5, ribCol, { groundY, aoStrength: 0.24 });
  }
}

function buildL50() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L50_Auditorio_Telmex_Exterior_Escultorico");

  // Contemporary Monumental Concert Arena PBR Materials (Strict Zero-Blue!)
  const matEsplanade = scene.addMaterial("Travertino_Y_Basalto_Explanada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.84,
  });
  const matTitaniumShell = scene.addMaterial("Titanio_Grafito_Plegado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.64,
    roughnessFactor: 0.36,
  });
  const matBronzeShell = scene.addMaterial("Bronce_Metalico_Escultorico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.28,
  });
  const matDarkTruss = scene.addMaterial("Acero_Cerchas_Acusticas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.42,
  });
  const matMarqueeOrange = scene.addMaterial("Naranja_Marquesina_Concierto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.34,
  });
  const matFoyerGlass = scene.addMaterial("Cristal_Foyer_VIP_Ambar", {
    baseColorFactor: [1, 0.90, 0.72, 0.84],
    metallicFactor: 0.22,
    roughnessFactor: 0.14,
    alphaMode: "BLEND",
  });
  const matFoliage = scene.addMaterial("Arboles_CCU_Explanada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matConcertGlow = scene.addMaterial("Iluminacion_Ambar_Concierto", {
    baseColorFactor: [1, 0.88, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.58, 0.16],
  });

  // Zero-Blue Linear Palette matching WORK_QUEUE.json paletteHexes
  const cols = {
    titanium: hexToLinear("#4A4642"),
    titaniumLight: hexToLinear("#635D57"),
    travertine: hexToLinear("#D8C8B4"),
    travertineLight: hexToLinear("#EAE0D2"),
    concertOrange: hexToLinear("#FF6B00"),
    bronze: hexToLinear("#D8914E"),
    bronzeDeep: hexToLinear("#A86B32"),
    deepSteel: hexToLinear("#2C2927"),
    amberGlow: hexToLinear("#FFB74D"),
    foyerGlass: hexToLinear("#5C4632", 0.84),
    foliage: hexToLinear("#2D6A4F"),
    trunk: hexToLinear("#5B4330"),
  };

  const plazaY = 0.20;
  const podiumY = 1.80;

  const childNodes = [];

  // =========================================================================
  // PART 1: Concert_Esplanade_Plaza (132.0 x 98.0 m grounded strictly at Y = 0.0000 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Concert_Esplanade_Plaza");
    const mbStone = grp.addPrimitive(matEsplanade, "ccu_esplanade_podium_and_radial_inlays");
    const mbDark = grp.addPrimitive(matDarkTruss, "plaza_bollards_and_curbs");
    const mbTree = grp.addPrimitive(matFoliage, "ccu_perimeter_tree_groves");

    // Full 132.0 x 98.0 m grounded base slab (cy = 0.10, sy = 0.20 -> minY = 0.0000 m exact!)
    mbStone.addBox(0, 0.10, 0, 132.0, 0.20, 98.0, shadeColor(cols.travertine, 0.88), {
      groundY: 0.0,
      aoStrength: 0.22,
    });

    // Fan-shaped radial concert esplanade inlays radiating from the foyer center (0, +16 m) across Z = +18..+48 m
    for (let r = 0; r < 9; r++) {
      const a = -0.78 + (1.56 * r) / 8;
      const rayLen = 30.0;
      const midR = 29.0;
      mbStone.addBox(
        Math.sin(a) * midR,
        plazaY + 0.016,
        16.0 + Math.cos(a) * midR * 0.65,
        1.15,
        0.032,
        rayLen,
        r % 2 === 0 ? cols.travertineLight : cols.titaniumLight,
        { yaw: a, groundY: plazaY }
      );
    }
    // 3 Concentric curved esplanade arc bands across the front plaza
    for (const [rArc, colArc] of [
      [18.0, cols.travertineLight],
      [25.5, cols.titanium],
      [33.0, cols.travertineLight],
    ]) {
      const segs = 18;
      for (let i = 0; i < segs; i++) {
        const a0 = -0.82 + (1.64 * i) / segs;
        const a1 = -0.82 + (1.64 * (i + 1)) / segs;
        const p0 = [Math.sin(a0) * rArc * 1.45, plazaY + 0.02, 16.0 + Math.cos(a0) * rArc];
        const p1 = [Math.sin(a1) * rArc * 1.45, plazaY + 0.02, 16.0 + Math.cos(a1) * rArc];
        const p2 = [Math.sin(a1) * (rArc + 0.85) * 1.45, plazaY + 0.02, 16.0 + Math.cos(a1) * (rArc + 0.85)];
        const p3 = [Math.sin(a0) * (rArc + 0.85) * 1.45, plazaY + 0.02, 16.0 + Math.cos(a0) * (rArc + 0.85)];
        if (p2[2] < 48.2 && Math.abs(p2[0]) < 65.0) {
          addOrientedQuad(mbStone, p0, p1, p2, p3, [0, 1, 0], colArc, { groundY: plazaY });
        }
      }
    }

    // Raised Monumental Concert Podium Platform (Y = 0.20 -> 1.80 m) supporting the auditorium & foyer
    mbStone.addBox(0, 1.00, -11.5, 110.0, 1.60, 67.0, cols.travertine, {
      groundY: plazaY,
      aoStrength: 0.30,
    });

    // Broad 8-Step Ceremonial Front Podium Staircase (width = 66 m, Z = +22.0 -> +26.8 m)
    for (let st = 0; st < 8; st++) {
      const hStep = (st + 1) * 0.20;
      const zFront = 26.8 - st * 0.60;
      const depth = zFront - 21.9;
      mbStone.addBox(
        0,
        plazaY + hStep * 0.5,
        21.9 + depth * 0.5,
        66.0 - st * 0.5,
        hStep,
        depth,
        st % 2 === 0 ? cols.travertineLight : cols.travertine,
        { groundY: plazaY, aoStrength: 0.26 }
      );
    }

    // 32 Sleek Stainless/Charcoal Crowd-Control Security Bollards + 12 Sculpted Travertine Esplanade Benches
    for (let b = -12; b <= 12; b++) {
      if (Math.abs(b) < 2) continue;
      mbDark.addCylinder(b * 5.0, plazaY, 45.5, 0.14, 0.13, 0.96, 10, cols.deepSteel, { groundY: plazaY });
    }
    for (const bx of [-34.0, -24.0, -14.0, 14.0, 24.0, 34.0]) {
      for (const bz of [32.5, 39.5]) {
        mbStone.addBox(bx, plazaY + 0.25, bz, 3.6, 0.50, 0.95, cols.travertineLight, { groundY: plazaY });
        mbDark.addBox(bx, plazaY + 0.54, bz - 0.32, 3.4, 0.10, 0.24, cols.bronze, { groundY: plazaY });
      }
    }

    // 10 Lush CCU Perimeter Tree Planters & Multi-Canopy Shade Groves (strictly inside [-66, 66] x [-49, 49]!)
    const groveSpots = [
      [-58.5, 34.0, 411],
      [-58.5, 16.0, 412],
      [-58.5, -2.0, 413],
      [-58.5, -20.0, 414],
      [-58.5, -36.0, 415],
      [58.5, 34.0, 511],
      [58.5, 16.0, 512],
      [58.5, -2.0, 513],
      [58.5, -20.0, 514],
      [58.5, -36.0, 515],
    ];
    for (const [gx, gz, seed] of groveSpots) {
      mbStone.addBox(gx, plazaY + 0.34, gz, 5.2, 0.68, 9.6, cols.titanium, { groundY: plazaY });
      mbTree.addTreeCluster(gx, plazaY + 0.66, gz, 3, 2.0, 8.6, cols.trunk, cols.foliage, {
        seed,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: plazaY + 0.6,
      });
    }

    childNodes.push(scene.addNode({ name: "Concert_Esplanade_Plaza", mesh: grp.index }));
  }

  // =========================================================================
  // PART 2: Angled_Folding_Shell_Walls (Origami Bronze & Titanium Folding Arena Shell)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Angled_Folding_Shell_Walls");
    const mbTitanium = grp.addPrimitive(matTitaniumShell, "titanium_charcoal_folded_shells");
    const mbBronze = grp.addPrimitive(matBronzeShell, "metallic_bronze_origami_facets");
    const mbRibs = grp.addPrimitive(matDarkTruss, "shell_standing_seam_ribs_and_docks");
    const mbReveal = grp.addPrimitive(matConcertGlow, "shell_fold_amber_light_reveals");

    // 1. Rear Monumental Stage House & Fly-Tower (Z in [-43.5, -24.0], X in [-27.0, +27.0], Y = 1.80 -> 33.85 m!)
    mbTitanium.addBox(0, podiumY + 15.6, -33.8, 52.0, 31.2, 19.4, cols.titanium, {
      groundY: podiumY,
      aoStrength: 0.34,
    });
    // Angled bronze origami crown collar capping the stage fly-tower up to Y = 33.85 m (matches heightY = 34 m!)
    mbBronze.addBox(0, 33.35, -33.8, 53.6, 1.00, 20.8, cols.bronze, { groundY: 30.0 });
    // Sculpted angular backstage loading-dock canopies & acoustic louver panels on -Z rear facade
    for (const dx of [-16.0, 0.0, 16.0]) {
      mbRibs.addBox(dx, podiumY + 2.8, -43.6, 5.4, 5.6, 0.35, cols.deepSteel, { groundY: podiumY });
      mbBronze.addBox(dx, podiumY + 6.0, -44.2, 6.6, 0.38, 1.8, cols.bronze, { groundY: podiumY });
    }
    for (let lv = 0; lv < 7; lv++) {
      mbBronze.addBox(0, 18.5 + lv * 1.9, -43.65, 44.0, 0.42, 0.32, cols.bronze, { groundY: 16.0 });
    }

    // 2. Central Fan-Shaped Inner Auditorium Core Drum (ensuring 100% watertight solid backing behind origami folds)
    const coreStations = [
      [-25.0, 26.0, 28.5],
      [-14.0, 36.0, 26.8],
      [-2.0, 44.5, 25.0],
      [10.0, 48.0, 22.8],
      [16.5, 42.0, 19.5],
    ];
    for (let s = 0; s < coreStations.length - 1; s++) {
      const [z0, w0, h0] = coreStations[s];
      const [z1, w1, h1] = coreStations[s + 1];
      for (const sx of [-1, 1]) {
        addOrientedQuad(
          mbTitanium,
          [sx * w0, podiumY, z0],
          [sx * w1, podiumY, z1],
          [sx * w1, h1, z1],
          [sx * w0, h0, z0],
          [sx, 0, 0],
          cols.deepSteel,
          { groundY: podiumY, aoStrength: 0.38 }
        );
      }
      addOrientedQuad(
        mbTitanium,
        [-w0, h0, z0],
        [w0, h0, z0],
        [w1, h1, z1],
        [-w1, h1, z1],
        [0, 1, 0],
        cols.titanium,
        { groundY: 18.0 }
      );
    }

    // 3. DRAMATIC ORIGAMI FOLDING EXTERIOR SHELL PLANES (7 cascading overlapping concertina facets per side!)
    // Alternating outward-canting bronze & inward-pleated titanium-charcoal trapezoidal facets!
    const shellStations = [
      { z: -38.0, xBase: 26.8, xTop: 28.4, yTop: 32.2 },
      { z: -29.0, xBase: 28.5, xTop: 31.8, yTop: 30.8 },
      { z: -20.0, xBase: 34.5, xTop: 39.2, yTop: 29.0 },
      { z: -11.0, xBase: 40.2, xTop: 46.0, yTop: 27.4 },
      { z: -2.0, xBase: 45.8, xTop: 51.6, yTop: 25.6 },
      { z: 7.0, xBase: 48.6, xTop: 53.4, yTop: 23.6 },
      { z: 15.5, xBase: 44.5, xTop: 48.2, yTop: 21.2 },
      { z: 19.5, xBase: 35.5, xTop: 38.0, yTop: 18.8 },
    ];

    for (const sx of [-1, 1]) {
      for (let k = 0; k < shellStations.length - 1; k++) {
        const A = shellStations[k];
        const B = shellStations[k + 1];
        // Zig-zag concertina pleat offset creating bold origami light-and-shadow facets!
        const pleatA = (k % 2 === 0 ? 0.0 : 2.65);
        const pleatB = (k % 2 === 0 ? 2.65 : 0.0);
        const isBronze = k % 2 === 0;

        const p0 = [sx * (A.xBase + pleatA * 0.55), podiumY, A.z];
        const p1 = [sx * (B.xBase + pleatB * 0.55), podiumY, B.z];
        const p2 = [sx * (B.xTop + pleatB), B.yTop, B.z];
        const p3 = [sx * (A.xTop + pleatA), A.yTop, A.z];

        addFoldedShellPlate(
          isBronze ? mbBronze : mbTitanium,
          mbRibs,
          p0,
          p1,
          p2,
          p3,
          [sx, 0.22, 0.15],
          0.65,
          isBronze ? cols.bronze : cols.titanium,
          isBronze ? cols.deepSteel : cols.bronze,
          6,
          podiumY
        );

        // Glowing warm-amber vertical architectural reveal strip nestled inside every shell fold!
        const revX = sx * (B.xBase + 1.15);
        mbReveal.addTube(
          [
            [revX, podiumY + 0.5, B.z],
            [sx * (B.xTop + 1.35), B.yTop - 0.6, B.z],
          ],
          0.11,
          5,
          cols.amberGlow,
          { groundY: podiumY, aoStrength: 0.02 }
        );
      }
    }

    // 4. Sweeping Front Proscenium Brow Facets curving above the VIP Glass Foyer (Z = +16.5..+20.5 m, Y = 11.4 -> 22.8 m)
    const browSegs = 10;
    for (let i = 0; i < browSegs; i++) {
      const u0 = -1 + (2 * i) / browSegs;
      const u1 = -1 + (2 * (i + 1)) / browSegs;
      const x0 = u0 * 37.5;
      const x1 = u1 * 37.5;
      const z0 = 19.5 + 3.4 * (1 - u0 * u0);
      const z1 = 19.5 + 3.4 * (1 - u1 * u1);
      const yTop0 = 22.8 - 3.6 * u0 * u0;
      const yTop1 = 22.8 - 3.6 * u1 * u1;
      const isB = i % 2 === 0;
      addFoldedShellPlate(
        isB ? mbBronze : mbTitanium,
        mbRibs,
        [x0, 11.2, z0 - 0.8],
        [x1, 11.2, z1 - 0.8],
        [x1 * 1.03, yTop1, z1 + 0.9],
        [x0 * 1.03, yTop0, z0 + 0.9],
        [0, 0.15, 1],
        0.55,
        isB ? cols.bronze : cols.titaniumLight,
        cols.deepSteel,
        4,
        11.0
      );
    }

    childNodes.push(scene.addNode({ name: "Angled_Folding_Shell_Walls", mesh: grp.index }));
  }

  // =========================================================================
  // PART 3: Cantilevered_Marquee_Canopy (Soaring 54m Entrance Wing & Tension Masts)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cantilevered_Marquee_Canopy");
    const mbWing = grp.addPrimitive(matBronzeShell, "cantilevered_bronze_marquee_wing");
    const mbOrange = grp.addPrimitive(matMarqueeOrange, "concert_orange_marquee_fascia");
    const mbMast = grp.addPrimitive(matDarkTruss, "inclined_suspension_masts_and_cables");
    const mbLight = grp.addPrimitive(matConcertGlow, "marquee_coffered_soffit_lights");

    // Soaring segmented curved/folded marquee canopy wing cantilevering from Z = +17.5 m out to Z = +33.5 m!
    const wingSegs = 12;
    for (let i = 0; i < wingSegs; i++) {
      const u0 = -1 + (2 * i) / wingSegs;
      const u1 = -1 + (2 * (i + 1)) / wingSegs;
      const xIn0 = u0 * 28.0;
      const xIn1 = u1 * 28.0;
      const xOut0 = u0 * 24.5;
      const xOut1 = u1 * 24.5;
      const zIn0 = 18.8 + 2.8 * (1 - u0 * u0);
      const zIn1 = 18.8 + 2.8 * (1 - u1 * u1);
      const zOut0 = 31.8 + 2.4 * (1 - u0 * u0);
      const zOut1 = 31.8 + 2.4 * (1 - u1 * u1);
      const yIn = 9.8;
      const yOut0 = 13.6 + 0.9 * (1 - u0 * u0);
      const yOut1 = 13.6 + 0.9 * (1 - u1 * u1);

      const pIn0 = [xIn0, yIn, zIn0];
      const pIn1 = [xIn1, yIn, zIn1];
      const pOut1 = [xOut1, yOut1, zOut1];
      const pOut0 = [xOut0, yOut0, zOut0];

      addFoldedShellPlate(
        mbWing,
        mbMast,
        pIn0,
        pIn1,
        pOut1,
        pOut0,
        [0, 1, 0.25],
        0.58,
        cols.bronze,
        cols.deepSteel,
        3,
        9.0
      );

      // Glowing warm-amber soffit light strip under each canopy bay
      const mx = (xIn0 + xIn1 + xOut0 + xOut1) * 0.25;
      const my = (yIn + yIn + yOut0 + yOut1) * 0.25 - 0.62;
      const mz = (zIn0 + zIn1 + zOut0 + zOut1) * 0.25;
      mbLight.addBox(mx, my, mz, 2.8, 0.08, 7.6, cols.amberGlow, {
        groundY: 9.0,
        aoStrength: 0.02,
      });
    }

    // Vibrant Concert-Orange (#FF6B00) Leading-Edge Marquee Fascia Band + 3D "AUDITORIO" Block Reliefs
    mbOrange.addBox(0, 14.35, 33.8, 36.0, 0.95, 0.55, cols.concertOrange, { groundY: 12.0 });
    for (let ch = -6; ch <= 6; ch++) {
      if (ch === 0) continue;
      mbLight.addBox(ch * 2.35, 14.38, 34.12, 1.45, 0.58, 0.14, cols.amberGlow, {
        groundY: 12.0,
        aoStrength: 0.02,
      });
    }

    // 6 Inclined Structural Steel Suspension Masts & Diagonal Tie-Rod Tension Cables anchoring the cantilever!
    for (const mx of [-21.5, -13.0, -4.5, 4.5, 13.0, 21.5]) {
      const zBase = 19.2 + 2.4 * (1 - (mx / 28) * (mx / 28));
      const mastTop = [mx * 0.96, 26.4, zBase - 1.8];
      mbMast.addTube(
        [
          [mx, 9.6, zBase],
          mastTop,
        ],
        0.24,
        8,
        cols.deepSteel,
        { groundY: 9.0 }
      );
      // Forward tension forestay & aft backstay cables
      const zTip = 30.8 + 2.2 * (1 - (mx / 25) * (mx / 25));
      const yTip = 13.4 + 0.8 * (1 - (mx / 25) * (mx / 25));
      mbMast.addTube([mastTop, [mx * 0.92, yTip, zTip]], 0.055, 5, cols.bronze, { groundY: 12.0 });
      mbMast.addTube([mastTop, [mx, 21.5, zBase - 7.5]], 0.055, 5, cols.deepSteel, { groundY: 18.0 });
    }

    childNodes.push(scene.addNode({ name: "Cantilevered_Marquee_Canopy", mesh: grp.index }));
  }

  // =========================================================================
  // PART 4: Grand_Exterior_Stairways (Twin Cascading Upper-Concourse Ticket Stairs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Grand_Exterior_Stairways");
    const mbStair = grp.addPrimitive(matEsplanade, "cascading_travertine_stair_treads_and_landings");
    const mbGirder = grp.addPrimitive(matDarkTruss, "stair_steel_stringers_and_columns");
    const mbRail = grp.addPrimitive(matBronzeShell, "bronze_stair_handrails_and_balustrades");

    // Symmetrical East (+X) and West (-X) Monumental Exterior Balcony Stairways (X = +/- 40..51 m, Z = +4..+28 m)
    for (const sx of [-1, 1]) {
      // Lower Flight (Z = +26.5 -> +16.5 m, climbing from podiumY 1.80 m -> mid-landing Y = 6.60 m, 22 steps)
      const xFlight1 = sx * 42.5;
      const wStair = 6.4;
      for (let st = 0; st < 22; st++) {
        const t = st / 22;
        const sy = podiumY + (st + 1) * ((4.80) / 22);
        const sz = 26.2 - t * 9.8;
        mbStair.addBox(xFlight1, sy - 0.11, sz, wStair, 0.22, 0.52, cols.travertineLight, {
          groundY: podiumY,
        });
      }
      // Sloped steel box-girder stringers under Flight 1
      for (const sideOff of [-wStair * 0.46, wStair * 0.46]) {
        mbGirder.addTube(
          [
            [xFlight1 + sideOff, podiumY + 0.1, 26.4],
            [xFlight1 + sideOff, 6.45, 16.2],
          ],
          0.22,
          6,
          cols.deepSteel,
          { groundY: podiumY }
        );
        mbRail.addTube(
          [
            [xFlight1 + sideOff, podiumY + 1.15, 26.4],
            [xFlight1 + sideOff, 7.65, 16.2],
          ],
          0.048,
          5,
          cols.bronze,
          { groundY: podiumY }
        );
      }

      // Cantilevered Mid-Level Panorama Landing Deck (Y = 6.60 m, Z = +11.5..+16.4 m, X = +/- 45.2 m)
      mbStair.addBox(sx * 45.2, 6.42, 13.9, 12.2, 0.36, 5.2, cols.travertine, { groundY: podiumY });
      mbGirder.addCylinder(sx * 48.2, podiumY, 13.9, 0.38, 0.32, 6.24, 10, cols.deepSteel, {
        groundY: podiumY,
      });

      // Upper Flight (Z = +11.5 -> +2.0 m, X = +/- 48.0 m, climbing from Y = 6.60 m -> Upper Concourse Y = 11.20 m, 20 steps)
      const xFlight2 = sx * 48.0;
      for (let st = 0; st < 20; st++) {
        const t = st / 20;
        const sy = 6.60 + (st + 1) * (4.60 / 20);
        const sz = 11.3 - t * 9.2;
        mbStair.addBox(xFlight2, sy - 0.11, sz, wStair, 0.22, 0.52, cols.travertineLight, {
          groundY: 6.0,
        });
      }
      for (const sideOff of [-wStair * 0.46, wStair * 0.46]) {
        mbGirder.addTube(
          [
            [xFlight2 + sideOff, 6.45, 11.5],
            [xFlight2 + sideOff, 11.05, 2.0],
          ],
          0.22,
          6,
          cols.deepSteel,
          { groundY: 6.0 }
        );
        mbRail.addTube(
          [
            [xFlight2 + sideOff, 7.65, 11.5],
            [xFlight2 + sideOff, 12.25, 2.0],
          ],
          0.048,
          5,
          cols.bronze,
          { groundY: 6.0 }
        );
      }

      // Upper Balcony Concourse Entry Bridge Platform (Y = 11.20 m) connecting into upper shell portal
      mbStair.addBox(sx * 44.5, 11.02, -0.4, 13.4, 0.36, 4.8, cols.travertine, { groundY: 9.0 });
      mbGirder.addCylinder(sx * 48.5, podiumY, -0.4, 0.40, 0.34, 10.84, 10, cols.deepSteel, {
        groundY: podiumY,
      });

      // Balustrade vertical stanchions on both sides of both flights + landing guardrails
      for (const sideOff of [-wStair * 0.46, wStair * 0.46]) {
        for (let p = 0; p <= 20; p++) {
          const t = p / 20;
          mbGirder.addCylinder(
            xFlight1 + sideOff,
            podiumY + t * 4.80,
            26.2 - t * 9.8,
            0.032,
            0.032,
            1.05,
            5,
            cols.deepSteel,
            { groundY: podiumY }
          );
          mbGirder.addCylinder(
            xFlight2 + sideOff,
            6.60 + t * 4.60,
            11.3 - t * 9.2,
            0.032,
            0.032,
            1.05,
            5,
            cols.deepSteel,
            { groundY: 6.0 }
          );
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Grand_Exterior_Stairways", mesh: grp.index }));
  }

  // =========================================================================
  // PART 5: Acoustic_Roof_Truss_Ribs (13 Giant 3D Space-Frame Roof Trusses)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Acoustic_Roof_Truss_Ribs");
    const mbTruss = grp.addPrimitive(matDarkTruss, "arched_3d_spaceframe_roof_trusses");
    const mbShellDeck = grp.addPrimitive(matTitaniumShell, "stepped_acoustic_roof_decks");
    const mbBronzeCap = grp.addPrimitive(matBronzeShell, "roof_ridge_acoustic_attenuators");

    // 13 Monumental 3D Triangular Space-Frame Steel Trusses spanning East-West across the fan-shaped bowl!
    const nTrusses = 13;
    const archSegs = 22;
    const topGrid = [];

    for (let r = 0; r < nTrusses; r++) {
      const tr = r / (nTrusses - 1);
      const rz = -23.5 + tr * 38.5;
      const halfSpan = 30.5 + 18.5 * Math.sin(tr * Math.PI * 0.78);
      const baseCrownY = 27.6 - tr * 6.2;
      const archRise = 4.6 - tr * 1.1;
      const chordHalfZ = 0.55;

      const topChordF = [];
      const topChordB = [];
      const topCenter = [];
      const botChord = [];
      const webZigF = [];
      const webZigB = [];

      for (let i = 0; i <= archSegs; i++) {
        const u = -1 + (2 * i) / archSegs;
        const px = u * halfSpan;
        const domeLift = archRise * (1 - u * u);
        const yBot = baseCrownY + domeLift * 0.72;
        const yTop = yBot + 1.45 + 0.45 * (1 - u * u);
        const pF = [px, yTop, rz + chordHalfZ];
        const pB = [px, yTop, rz - chordHalfZ];
        const pBot = [px, yBot, rz];
        topChordF.push(pF);
        topChordB.push(pB);
        topCenter.push([px, yTop, rz]);
        botChord.push(pBot);
        webZigF.push(i % 2 === 0 ? pF : pBot);
        webZigB.push(i % 2 === 0 ? pB : pBot);
      }

      topGrid.push(topCenter);

      // Dual upper chords + lower spine chord + 3D V-web struts on both faces!
      mbTruss.addTube(topChordF, 0.16, 6, cols.deepSteel, { groundY: 22.0 });
      mbTruss.addTube(topChordB, 0.16, 6, cols.deepSteel, { groundY: 22.0 });
      mbTruss.addTube(botChord, 0.20, 6, cols.deepSteel, { groundY: 22.0 });
      mbTruss.addTube(webZigF, 0.09, 5, cols.bronze, { groundY: 22.0 });
      mbTruss.addTube(webZigB, 0.09, 5, cols.bronze, { groundY: 22.0 });

      for (let i = 0; i <= archSegs; i += 2) {
        mbTruss.addTube([topChordB[i], topChordF[i]], 0.08, 4, cols.deepSteel, { groundY: 22.0 });
      }
    }

    // Stepped metallic-titanium acoustic roof shell decks & 9 bronze longitudinal ridge purlins!
    for (let r = 0; r < nTrusses - 1; r++) {
      for (let i = 0; i < archSegs; i++) {
        const p00 = [topGrid[r][i][0], topGrid[r][i][1] - 0.85, topGrid[r][i][2]];
        const p01 = [topGrid[r][i + 1][0], topGrid[r][i + 1][1] - 0.85, topGrid[r][i + 1][2]];
        const p11 = [topGrid[r + 1][i + 1][0], topGrid[r + 1][i + 1][1] - 0.85, topGrid[r + 1][i + 1][2]];
        const p10 = [topGrid[r + 1][i][0], topGrid[r + 1][i][1] - 0.85, topGrid[r + 1][i][2]];
        addOrientedQuad(
          mbShellDeck,
          p00,
          p01,
          p11,
          p10,
          [0, 1, 0],
          (r + i) % 2 === 0 ? cols.titanium : cols.titaniumLight,
          { groundY: 22.0, aoStrength: 0.20 }
        );
      }
    }
    for (let idx = 2; idx <= 20; idx += 2) {
      const purlinPts = topGrid.map((row) => [row[idx][0], row[idx][1] - 0.12, row[idx][2]]);
      mbBronzeCap.addTube(purlinPts, 0.13, 5, cols.bronze, { groundY: 23.0 });
    }

    // Fly-tower rooftop acoustic HVAC silencer housings & stage rigging penthouses (capped <= 33.82 m)
    for (const hx of [-18.0, -9.0, 0.0, 9.0, 18.0]) {
      mbShellDeck.addBox(hx, 33.15, -33.8, 5.2, 1.30, 8.8, cols.titaniumLight, { groundY: 32.0 });
      for (const fanZ of [-36.0, -31.6]) {
        mbTruss.addCylinder(hx, 33.50, fanZ, 1.15, 1.10, 0.34, 12, cols.deepSteel, { groundY: 33.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Acoustic_Roof_Truss_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // PART 6: VIP_Glass_Foyer_Ribbon (Panoramic 2-Story Curved Glass Grand Foyer)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("VIP_Glass_Foyer_Ribbon");
    const mbGlass = grp.addPrimitive(matFoyerGlass, "curved_vip_foyer_curtain_wall");
    const mbMullion = grp.addPrimitive(matDarkTruss, "foyer_spider_mullions_and_transoms");
    const mbBronzeDoor = grp.addPrimitive(matBronzeShell, "bronze_concert_entry_portals");
    const mbInteriorGlow = grp.addPrimitive(matConcertGlow, "warm_foyer_chandelier_bands");

    const foyerCols = 28;
    const yBot = podiumY;
    const yMid = 6.50;
    const yTop = 11.25;

    const mezSlabPts = [];
    for (let c = 0; c <= foyerCols; c++) {
      const u = -1 + (2 * c) / foyerCols;
      const fx = u * 36.5;
      const fz = 18.2 + 3.6 * (1 - u * u);
      mezSlabPts.push([fx, yMid, fz - 0.25]);

      mbMullion.addBox(fx, (yBot + yTop) * 0.5, fz + 0.08, 0.14, yTop - yBot, 0.36, cols.deepSteel, {
        groundY: podiumY,
      });

      if (c % 2 === 0 && Math.abs(u) < 0.85) {
        // Interior double-height tapered bronze foyer columns & circular acoustic ring chandeliers visible behind glass!
        mbBronzeDoor.addCylinder(fx * 0.94, podiumY, fz - 2.4, 0.36, 0.28, yTop - yBot - 0.2, 12, cols.bronze, {
          groundY: podiumY,
        });
        mbInteriorGlow.addRing(fx * 0.92, yTop - 1.35, fz - 2.2, 0.95, 1.18, 0.14, 16, cols.amberGlow, {
          groundY: 9.0,
          aoStrength: 0.02,
        });
      }

      if (c < foyerCols) {
        const uNext = -1 + (2 * (c + 1)) / foyerCols;
        const fx1 = uNext * 36.5;
        const fz1 = 18.2 + 3.6 * (1 - uNext * uNext);

        addOrientedQuad(
          mbGlass,
          [fx, yBot + 2.8, fz],
          [fx1, yBot + 2.8, fz1],
          [fx1, yTop, fz1],
          [fx, yTop, fz],
          [0, 0, 1],
          cols.foyerGlass,
          { groundY: podiumY, aoStrength: 0.08 }
        );

        const midX = (fx + fx1) * 0.5;
        const midZ = (fz + fz1) * 0.5;
        if (Math.abs(u) < 0.62) {
          mbBronzeDoor.addBox(midX, yBot + 1.40, midZ + 0.05, 2.35, 2.80, 0.18, cols.bronze, {
            groundY: podiumY,
          });
          mbGlass.addBox(midX, yBot + 1.40, midZ + 0.15, 1.90, 2.35, 0.06, cols.foyerGlass, {
            groundY: podiumY,
          });
        } else {
          addOrientedQuad(
            mbGlass,
            [fx, yBot, fz],
            [fx1, yBot, fz1],
            [fx1, yBot + 2.8, fz1],
            [fx, yBot + 2.8, fz],
            [0, 0, 1],
            cols.foyerGlass,
            { groundY: podiumY }
          );
        }
      }
    }

    // Glowing warm-amber VIP Mezzanine slab ribbon & lobby ceiling chandelier trough visible behind the glass!
    mbBronzeDoor.addTube(mezSlabPts, 0.24, 6, cols.bronze, { groundY: 6.0 });
    mbInteriorGlow.addTube(
      mezSlabPts.map((p) => [p[0], p[1] + 0.18, p[2] - 0.55]),
      0.16,
      5,
      cols.amberGlow,
      { groundY: 6.0, aoStrength: 0.02 }
    );
    mbInteriorGlow.addTube(
      mezSlabPts.map((p) => [p[0], yTop - 0.45, p[2] - 0.65]),
      0.18,
      5,
      cols.amberGlow,
      { groundY: 10.0, aoStrength: 0.02 }
    );

    childNodes.push(scene.addNode({ name: "VIP_Glass_Foyer_Ribbon", mesh: grp.index }));
  }

  // =========================================================================
  // PART 7: Box_Office_Pavilion (Origami Taquillas & VIP Plaza Kiosk Pavilions)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Box_Office_Pavilion");
    const mbBody = grp.addPrimitive(matTitaniumShell, "taquilla_pavilion_walls");
    const mbRoof = grp.addPrimitive(matBronzeShell, "folded_butterfly_pavilion_roofs");
    const mbAccent = grp.addPrimitive(matMarqueeOrange, "taquilla_orange_sign_and_ropes");
    const mbGlass = grp.addPrimitive(matFoyerGlass, "ticket_booth_windows");
    const mbGlow = grp.addPrimitive(matConcertGlow, "ticket_counter_warm_lights");

    // Symmetrical West Box-Office (Taquillas) & East Official Merch/Cafe Pavilions at X = +/- 44.5 m, Z = +35.0 m
    for (const sx of [-1, 1]) {
      const px = sx * 44.5;
      const pz = 35.0;

      // Travertine plinth + faceted titanium kiosk body (16.4 x 7.2 m, Y = 0.20 -> 4.35 m)
      mbBody.addBox(px, plazaY + 2.08, pz, 16.4, 4.16, 7.2, cols.titanium, {
        groundY: plazaY,
        aoStrength: 0.34,
      });

      // Sculpted Origami Butterfly Cantilevered Bronze Roof overhanging 2.2 m on all sides!
      const rIn = [
        [px - 9.8, 4.25, pz - 5.2],
        [px + 9.8, 4.25, pz - 5.2],
        [px + 9.8, 4.25, pz + 0.2],
        [px - 9.8, 4.25, pz + 0.2],
      ];
      const rFront = [
        [px - 9.8, 4.25, pz + 0.2],
        [px + 9.8, 4.25, pz + 0.2],
        [px + 10.2, 5.45, pz + 5.6],
        [px - 10.2, 5.45, pz + 5.6],
      ];
      addFoldedShellPlate(mbRoof, mbBody, rIn[0], rIn[1], rIn[2], rIn[3], [0, 1, -0.15], 0.34, cols.bronze, cols.deepSteel, 5, 4.0);
      addFoldedShellPlate(mbRoof, mbBody, rFront[0], rFront[1], rFront[2], rFront[3], [0, 1, 0.22], 0.34, cols.bronze, cols.deepSteel, 5, 4.0);

      // 6 Glazed Ticket Windows with stainless deal counters & warm interior lighting
      for (let w = 0; w < 6; w++) {
        const wx = px - 6.25 + w * 2.50;
        mbGlass.addBox(wx, plazaY + 2.10, pz + 3.64, 1.75, 1.85, 0.10, cols.foyerGlass, { groundY: plazaY });
        mbRoof.addBox(wx, plazaY + 1.12, pz + 3.82, 1.95, 0.10, 0.45, cols.travertineLight, {
          groundY: plazaY,
        });
        mbGlow.addBox(wx, plazaY + 3.10, pz + 3.66, 1.65, 0.12, 0.08, cols.amberGlow, {
          groundY: plazaY,
          aoStrength: 0.02,
        });
      }

      // Orange Marquee Banner ("TAQUILLA" / "VIP CAFE") + Queue Stanchion Posts & Velvet-Orange Barrier Ropes!
      mbAccent.addBox(px, 5.15, pz + 5.62, 12.6, 0.52, 0.22, cols.concertOrange, { groundY: 4.5 });
      for (let q = 0; q < 5; q++) {
        const qx = px - 5.0 + q * 2.5;
        for (const qz of [pz + 5.4, pz + 8.0]) {
          mbBody.addCylinder(qx, plazaY, qz, 0.14, 0.14, 0.05, 8, cols.bronze, { groundY: plazaY });
          mbBody.addCylinder(qx, plazaY + 0.05, qz, 0.03, 0.03, 0.92, 6, cols.bronze, { groundY: plazaY });
        }
        if (q < 4) {
          const ropePts = [];
          for (let s = 0; s <= 6; s++) {
            const t = s / 6;
            ropePts.push([
              qx + t * 2.5,
              plazaY + 0.90 - 0.16 * 4 * t * (1 - t),
              pz + 8.0,
            ]);
          }
          mbAccent.addTube(ropePts, 0.024, 4, cols.concertOrange, { groundY: plazaY });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Box_Office_Pavilion", mesh: grp.index }));
  }

  // =========================================================================
  // PART 8: Warm_Plaza_Light_Pylons (14 Sculptural 13.5m Concert Light Pylons)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Plaza_Light_Pylons");
    const mbPylon = grp.addPrimitive(matDarkTruss, "sculptural_steel_light_pylon_towers");
    const mbBronze = grp.addPrimitive(matBronzeShell, "pylon_folded_bronze_fins");
    const mbOrange = grp.addPrimitive(matMarqueeOrange, "concert_event_banner_totems");
    const mbGlow = grp.addPrimitive(matConcertGlow, "warm_amber_pylon_blades_and_floods");

    // 14 Monumental Sculptural Light Pylons & Concert Poster Totems arrayed across the esplanade & perimeter!
    const pylonCoords = [
      [-28.0, 43.0],
      [-16.5, 44.5],
      [-5.5, 45.2],
      [5.5, 45.2],
      [16.5, 44.5],
      [28.0, 43.0],
      [-32.5, 29.0],
      [32.5, 29.0],
      [-56.0, 27.0],
      [56.0, 27.0],
      [-56.0, 2.0],
      [56.0, 2.0],
      [-56.0, -22.0],
      [56.0, -22.0],
    ];

    for (let i = 0; i < pylonCoords.length; i++) {
      const [lx, lz] = pylonCoords[i];
      const baseY = plazaY;

      // Stepped stone/steel pylon footing + tapered 13.2 m architectural steel lattice/fin tower
      mbPylon.addBox(lx, baseY + 0.35, lz, 0.92, 0.70, 0.92, cols.deepSteel, { groundY: baseY });
      mbPylon.addCylinder(lx, baseY + 0.70, lz, 0.24, 0.14, 12.6, 6, cols.deepSteel, {
        rings: 2,
        groundY: baseY,
      });
      // Angled folded bronze architectural wing fin rising up the pylon spine
      mbBronze.addBox(lx + (lx < 0 ? 0.18 : -0.18), baseY + 6.4, lz, 0.12, 10.6, 0.56, cols.bronze, {
        groundY: baseY,
      });

      // Vertical Glowing Warm-Amber Architectural Light Blade + Concert Event Banner Flag
      mbGlow.addBox(lx, baseY + 6.8, lz + (lz > 0 ? -0.22 : 0.22), 0.14, 9.4, 0.14, cols.amberGlow, {
        groundY: baseY,
        aoStrength: 0.02,
      });
      if (i < 8) {
        mbOrange.addBox(
          lx + (lx < 0 ? 0.52 : -0.52),
          baseY + 5.8,
          lz,
          0.78,
          3.4,
          0.06,
          i % 2 === 0 ? cols.concertOrange : cols.bronze,
          { groundY: baseY }
        );
      }

      // Triple Aimed Arena Floodlight Luminaires crowning the top of each 13.5 m pylon!
      for (const fy of [12.1, 12.7, 13.3]) {
        mbPylon.addBox(lx, baseY + fy, lz - 0.25, 0.64, 0.22, 0.42, cols.deepSteel, { groundY: 11.0 });
        mbGlow.addBox(lx, baseY + fy - 0.02, lz - 0.47, 0.54, 0.16, 0.06, cols.amberGlow, {
          groundY: 11.0,
          aoStrength: 0.02,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Warm_Plaza_Light_Pylons", mesh: grp.index }));
  }

  // Root node tying all 8 child groups together (9 total requiredParts)
  scene.addNode({
    name: "AuditorioTelmex_Root",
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
    builderScript: "build_L50.mjs",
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

buildL50();
