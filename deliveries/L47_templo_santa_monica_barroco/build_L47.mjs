#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L47 — Templo de Santa Mónica Barroco Salómonico
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L47_templo_santa_monica_barroco.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Spiraled Solomonic Baroque grapevine column (twisted helical shaft + Attic base + Corinthian capital!)
 */
function addSolomonicColumn(mb, cx, y0, cz, r, h, rgba, capRgba) {
  mb.addBox(cx, y0 + 0.16, cz, r * 2.6, 0.32, r * 2.6, shadeColor(rgba, 0.90), { groundY: y0 });
  const shaftH = h - 0.72;
  const pts = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * 3.5 * TAU;
    const sway = r * 0.32 * Math.sin(Math.PI * t);
    pts.push([cx + sway * Math.cos(a), y0 + 0.32 + shaftH * t, cz + sway * Math.sin(a)]);
  }
  mb.addTube(pts, r * 0.88, 10, rgba, { groundY: y0, aoStrength: 0.30 });
  // Helical carved grapevine relief ribbon winding up the Solomonic shaft
  const vinePts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * 3.5 * TAU + Math.PI;
    vinePts.push([cx + r * 0.96 * Math.cos(a), y0 + 0.34 + shaftH * t, cz + r * 0.96 * Math.sin(a)]);
  }
  mb.addTube(vinePts, r * 0.22, 6, capRgba, { groundY: y0 });
  mb.addLathe(cx, y0 + h - 0.40, cz, [[r * 0.85, 0.0], [r * 1.25, 0.18], [r * 1.48, 0.34], [r * 1.42, 0.40]], 14, capRgba, {
    groundY: y0,
  });
}

function buildTemploSantaMonica() {
  const scene = new GltfSceneBuilder("L47_Templo_Santa_Monica_Barroco");

  const matCantera = scene.addMaterial("Cantera_Barroca_SantaMonica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matCarved = scene.addMaterial("Cantera_Labrada_Salomonica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matIron = scene.addMaterial("Reja_Hierro_Forjado_Atrio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.42,
  });
  const matBronze = scene.addMaterial("Bronce_Campanas_Puertas_SM", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.34,
  });
  const matGlow = scene.addMaterial("Vitrales_Y_Faroles_SM", {
    baseColorFactor: [1, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.96, 0.58, 0.14],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colStone = hexToLinear("#D8B48E");
  const colWarm = hexToLinear("#B8885C");
  const colIvory = hexToLinear("#E6CFAF");
  const colBronze = hexToLinear("#8A5E3B");
  const colDark = hexToLinear("#3A322C");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Iconic 1733 single-nave church oriented along Z (-24..+24 m, widthX = 18 m centered at X = -4 m),
  // with famous twin side baroque portals facing East (+X = +5.2 m) onto Calle Santa Mónica,
  // and corner statue of San Cristóbal at SE corner (+5.4, +24.2)!

  // -------------------------------------------------------------------------
  // 1. Stone_Atrium_And_Iron_Fence (46 x 64 m grounded atrium + wrought-iron fence)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stone_Atrium_And_Iron_Fence");
    const mbStone = grp.addPrimitive(matCantera, "atrium_flagstone_and_curbs");
    const mbIron = grp.addPrimitive(matIron, "atrium_wrought_iron_fence");

    // Grounded 46 x 64 m stone atrium esplanade resting strictly at Y = 0.000 m
    mbStone.addBox(0, 0.15, 0, 46.0, 0.30, 64.0, colWarm, { groundY: 0.0, aoStrength: 0.28 });
    mbStone.addBox(-4.0, 0.62, 0, 22.0, 0.64, 52.0, colStone, { groundY: 0.0 });
    // Stepped stone entry stoops facing East (+X) portals
    for (const pz of [-10.0, 10.0]) {
      for (let s = 0; s < 3; s++) {
        mbStone.addBox(8.2 - s * 0.48, 0.40 + s * 0.18, pz, 0.55, 0.18, 9.5 - s * 0.4, colIvory, { groundY: 0.30 });
      }
    }
    // Wrought-iron colonial atrium perimeter fence & carved stone gate piers along East (+21.8 m) & South (+30.8 m)
    for (let z = -28; z <= 28; z += 7) {
      mbStone.addBox(21.8, 1.35, z, 0.92, 2.1, 0.92, colIvory, { groundY: 0.30 });
      mbStone.addLathe(21.8, 2.40, z, [[0.32, 0.0], [0.20, 0.28], [0.36, 0.62], [0.04, 0.95]], 10, colIvory, { groundY: 2.0 });
      if (z < 28 && z !== -7 && z !== 7) {
        mbStone.addBox(21.8, 0.66, z + 3.5, 0.54, 0.72, 6.2, colStone, { groundY: 0.30 });
        mbIron.addTube([[21.8, 2.25, z + 0.4], [21.8, 2.25, z + 6.6]], 0.042, 6, colDark, { groundY: 1.0 });
        for (let p = 1; p <= 10; p++) {
          mbIron.addCylinder(21.8, 1.02, z + (7.0 * p) / 11, 0.020, 0.020, 1.36, 6, colDark, { groundY: 1.0 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Stone_Atrium_And_Iron_Fence", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Twin_Solomonic_Baroque_Portals (Main nave + twin iconic East portals!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Twin_Solomonic_Baroque_Portals");
    const mbStone = grp.addPrimitive(matCantera, "nave_masonry_and_portals");
    const mbBronze = grp.addPrimitive(matBronze, "carved_baroque_church_doors");

    // Solid 1733 single-nave carved stone church body (X = -13..+5 m, Z = -24..+24 m, Y = 0.94..16.8 m)
    mbStone.addBox(-4.0, 8.85, 0, 18.2, 15.8, 48.0, colStone, { groundY: 0.94, aoStrength: 0.30 });
    // Deep exterior stone buttresses lining both West & East nave walls
    for (const bz of [-22, -16, -4, 4, 16, 22]) {
      mbStone.addBox(-13.8, 8.2, bz, 1.85, 14.6, 1.65, colWarm, { groundY: 0.94 });
      mbStone.addBox(5.8, 8.2, bz, 1.85, 14.6, 1.65, colWarm, { groundY: 0.94 });
    }
    // Wraparound baroque carved cornice entablature crowning nave walls (Y = 16.4 m)
    mbStone.addCorniceProfile(-4.0, 16.3, 0, 0, 0.85, null, colIvory, { wrapRect: [19.2, 49.0], height: 0.95, groundY: 15.0 });

    // Twin famous East side Baroque retablo portal backings + heavy studded dark-timber double doors (Z = -10 & +10 m)!
    for (const pz of [-10.0, 10.0]) {
      mbStone.addBox(5.55, 8.2, pz, 1.15, 14.4, 9.6, colIvory, { groundY: 0.94 });
      mbBronze.addBox(5.92, 3.65, pz, 0.28, 5.4, 3.2, colDark, { groundY: 0.94 });
      // Brass decorative door studs grid
      for (let r = 0; r < 5; r++) {
        for (let c = -2; c <= 2; c++) {
          mbBronze.addSphere(6.08, 1.7 + r * 0.95, pz + c * 0.56, 0.06, 0.06, 0.06, 5, 6, colAmber, { groundY: 1.0 });
        }
      }
      // Tier 1 & Tier 2 projecting carved baroque retablo cornices
      mbStone.addBox(6.15, 8.2, pz, 1.45, 0.65, 9.8, colIvory, { groundY: 7.5 });
      mbStone.addBox(6.05, 14.8, pz, 1.35, 0.62, 8.6, colIvory, { groundY: 14.0 });
    }

    childNodes.push(scene.addNode({ name: "Twin_Solomonic_Baroque_Portals", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Corner_SanCristobal_Niche (Iconic monumental SE corner San Cristóbal!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Corner_SanCristobal_Niche");
    const mbCarved = grp.addPrimitive(matCarved, "san_cristobal_corner_niche");
    const mbBronze = grp.addPrimitive(matBronze, "san_cristobal_statue_and_staff");

    // Santa Mónica's world-famous chamfered corner niche housing the giant statue of San Cristóbal (X = +5.3, Z = +24.3)!
    const cx = 5.35, cz = 24.35;
    mbCarved.addLathe(cx, 0.94, cz, [[1.85, 0.0], [1.85, 0.72], [1.45, 1.15], [1.35, 2.85], [1.75, 3.25], [1.65, 3.45]], 12, colIvory, {
      groundY: 0.94,
    });
    // Scalloped Baroque shell canopy hood overarching the corner statue (Y = 9.4..12.8 m)
    mbCarved.addLathe(cx, 9.4, cz, [[1.95, 0.0], [1.75, 0.85], [1.25, 1.85], [0.45, 2.65], [0.06, 3.35]], 14, colIvory, { groundY: 9.0 });
    // Monumental 4.8 m sculpted statue of San Cristóbal bearing the Christ Child & towering palm staff!
    mbBronze.addLathe(
      cx + 0.35, 4.40, cz + 0.35,
      [[0.75, 0.0], [0.62, 1.2], [0.78, 2.5], [0.52, 3.3], [0.36, 3.85], [0.44, 4.35], [0.12, 4.75]],
      16,
      colIvory,
      { groundY: 4.0 }
    );
    // Flanking corner Solomonic framing columns & palm staff
    addSolomonicColumn(mbCarved, cx - 1.45, 4.35, cz + 1.15, 0.24, 5.2, colStone, colIvory);
    addSolomonicColumn(mbCarved, cx + 1.15, 4.35, cz - 1.45, 0.24, 5.2, colStone, colIvory);
    mbBronze.addCylinder(cx + 0.95, 4.35, cz + 0.85, 0.06, 0.05, 5.2, 8, colBronze, { groundY: 4.0 });

    childNodes.push(scene.addNode({ name: "Corner_SanCristobal_Niche", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Carved_Grapevine_Columns (24 Spiraled Solomonic grapevine columns!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Carved_Grapevine_Columns");
    const mbCarved = grp.addPrimitive(matCarved, "solomonic_grapevine_columns_24x");

    // 12 Spiraled Solomonic columns per East Baroque portal (6 lower tier + 6 upper tier = 24 total!)
    for (const pz of [-10.0, 10.0]) {
      for (const dz of [-4.2, -2.9, -1.9, 1.9, 2.9, 4.2]) {
        addSolomonicColumn(mbCarved, 6.28, 0.94, pz + dz, 0.28, 7.1, colStone, colIvory);
        addSolomonicColumn(mbCarved, 6.18, 8.52, pz + dz * 0.88, 0.24, 6.1, colStone, colIvory);
      }
    }

    childNodes.push(scene.addNode({ name: "Carved_Grapevine_Columns", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Trefoil_Arches_And_Crests (Undulating trefoil arches, niches & mixtilinear crests!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Trefoil_Arches_And_Crests");
    const mbCarved = grp.addPrimitive(matCarved, "trefoil_arches_and_baroque_crests");
    const mbGlow = grp.addPrimitive(matGlow, "portal_choral_stained_glass");

    for (const pz of [-10.0, 10.0]) {
      // Undulating trefoil Baroque doorway arch crown
      const pts = [];
      for (let s = 0; s <= 18; s++) {
        const u = s / 18;
        const a = Math.PI * u;
        const rMod = 1.75 + 0.26 * Math.sin(3 * a);
        pts.push([6.24, 5.45 + rMod * Math.sin(a), pz - rMod * Math.cos(a)]);
      }
      mbCarved.addTube(pts, 0.24, 8, colIvory, { groundY: 5.0 });
      // Upper-tier carved baroque shell medallion, glowing amber oculus window & scrolled crest gable (Y = 15.1..19.8 m)
      mbGlow.addSphere(6.16, 11.4, pz, 0.18, 1.35, 1.15, 8, 12, colAmber, { groundY: 10.0, aoStrength: 0.04 });
      mbCarved.addBox(5.75, 16.8, pz, 0.95, 3.2, 6.2, colStone, { groundY: 15.0 });
      mbCarved.addLathe(5.75, 18.4, pz, [[0.85, 0.0], [0.52, 0.65], [0.92, 1.35], [0.08, 2.25]], 12, colIvory, { groundY: 18.0 });
      // Sweeping baroque S-scroll volutes descending from portal crest
      for (const s of [-1, 1]) {
        mbCarved.addTube([[5.85, 18.2, pz + s * 2.2], [5.85, 16.4, pz + s * 3.8], [5.85, 15.1, pz + s * 4.8]], 0.36, 8, colIvory, {
          groundY: 14.5,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Trefoil_Arches_And_Crests", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Ribbed_Masonry_Cupola (Octagonal drum + ribbed baroque masonry dome!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Ribbed_Masonry_Cupola");
    const mbStone = grp.addPrimitive(matCantera, "baroque_drum_and_cupola");
    const mbBronze = grp.addPrimitive(matBronze, "cupola_iron_cross");
    const mbGlow = grp.addPrimitive(matGlow, "cupola_drum_windows");

    const cx = -4.0, cz = -12.0, dY = 16.8;
    // Octagonal windowed baroque crossing drum (Y = 16.8 -> 22.8 m)
    mbStone.addCylinder(cx, dY, cz, 6.4, 6.3, 6.0, 8, colStone, { phase: Math.PI / 8, groundY: dY });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      mbStone.addCylinder(cx + 6.55 * Math.cos(a), dY, cz + 6.55 * Math.sin(a), 0.34, 0.30, 6.0, 10, colIvory, { groundY: dY });
      const aF = a + Math.PI / 8;
      mbGlow.addBox(cx + 6.05 * Math.cos(aF), dY + 3.0, cz + 6.05 * Math.sin(aF), 0.22, 3.0, 1.65, colAmber, {
        yaw: -aF,
        groundY: dY,
        aoStrength: 0.04,
      });
    }
    // Ribbed baroque masonry dome shell + 16 projecting stone ribs + lantern + cross (reaches Y = 31.8 m!)
    const domeY = dY + 6.0;
    const prof = [];
    for (let i = 0; i <= 12; i++) {
      const th = (Math.PI * 0.46 * i) / 12;
      prof.push([Math.max(1.25, 6.0 * Math.cos(th)), 5.8 * Math.sin(th)]);
    }
    mbStone.addLathe(cx, domeY, cz, prof, 24, colWarm, { groundY: domeY });
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const pts = prof.map(([r, y]) => [cx + (r + 0.14) * Math.cos(a), domeY + y, cz + (r + 0.14) * Math.sin(a)]);
      mbStone.addTube(pts, 0.13, 6, colIvory, { groundY: domeY });
    }
    const lanY = domeY + 5.7;
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mbStone.addCylinder(cx + 1.35 * Math.cos(a), lanY, cz + 1.35 * Math.sin(a), 0.14, 0.12, 1.85, 8, colIvory, { groundY: lanY });
    }
    mbStone.addLathe(cx, lanY + 1.85, cz, [[1.65, 0.0], [1.15, 0.65], [0.35, 1.15], [0.0, 1.35]], 16, colWarm, { groundY: lanY + 1.5 });
    mbBronze.addCylinder(cx, lanY + 3.1, cz, 0.07, 0.05, 1.75, 8, colAmber, { groundY: lanY + 2.5 });
    mbBronze.addBox(cx, lanY + 4.2, cz, 1.05, 0.14, 0.14, colAmber, { groundY: lanY + 2.5 });

    childNodes.push(scene.addNode({ name: "Ribbed_Masonry_Cupola", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Stepped_Belfry_Espadana (Signature colonial Baroque pierced bell-gable!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stepped_Belfry_Espadana");
    const mbStone = grp.addPrimitive(matCarved, "stepped_baroque_espadana");
    const mbBronze = grp.addPrimitive(matBronze, "espadana_hanging_bells");

    // Iconic tiered Baroque bell-gable espadaña rising over the South end wall (Z = +23.2 m, Y = 16.8 -> 27.6 m)
    const ez = 23.2, baseY = 16.8;
    mbStone.addArcadeRow(-4.0, baseY, ez, 3, 3.2, 5.2, 1.35, 0.72, colIvory, { segs: 12, groundY: baseY });
    mbStone.addArch(-4.0, baseY + 5.2, ez, 3.4, 3.8, 1.25, 0.58, 12, colIvory, { groundY: baseY + 5.0 });
    mbStone.addLathe(-4.0, baseY + 9.1, ez, [[0.65, 0.0], [0.35, 0.55], [0.72, 1.15], [0.06, 1.85]], 12, colIvory, { groundY: baseY + 9.0 });
    // 4 Cast-bronze bells suspended inside the pierced espadaña belfry arches!
    for (const [bx, by] of [[-7.2, baseY + 2.2], [-4.0, baseY + 2.2], [-0.8, baseY + 2.2], [-4.0, baseY + 6.6]]) {
      mbBronze.addLathe(bx, by, ez, [[0.58, 0.0], [0.48, 0.22], [0.34, 0.68], [0.28, 1.08], [0.10, 1.28]], 14, colBronze, { groundY: by });
    }

    childNodes.push(scene.addNode({ name: "Stepped_Belfry_Espadana", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Carved_Stone_Gargoyles (Sculpted colonial dragon-head roof rain spouts!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Carved_Stone_Gargoyles");
    const mbCarved = grp.addPrimitive(matCarved, "carved_baroque_gargoyles");
    const mbGlow = grp.addPrimitive(matGlow, "atrium_colonial_lanterns");

    // 14 Projecting sculpted baroque stone rain-spout gargoyles (gárgolas) lining the upper nave cornice + atrium orange trees!
    for (let z = -20; z <= 20; z += 5.0) {
      for (const [gx, dir] of [[5.6, 1], [-13.6, -1]]) {
        mbCarved.addTube([[gx, 16.1, z], [gx + dir * 1.45, 16.0, z], [gx + dir * 1.85, 15.85, z]], 0.24, 10, colIvory, { groundY: 15.0 });
        mbCarved.addSphere(gx + dir * 1.85, 15.90, z, 0.28, 0.26, 0.24, 8, 10, colStone, { groundY: 15.0 });
      }
    }
    // Sculpted colonial atrium courtyard trees & carved stone benches framing the East baroque forecourt!
    mbCarved.addTreeCluster(16.5, 0.30, -22.0, 3, 4.2, 7.4, colDark, hexToLinear("#2D6A4F"), { seed: 4701, planter: true, canopyLatSegs: 8, canopyLonSegs: 10 });
    mbCarved.addTreeCluster(16.5, 0.30, 22.0, 3, 4.2, 7.4, colDark, hexToLinear("#2D6A4F"), { seed: 4702, planter: true, canopyLatSegs: 8, canopyLonSegs: 10 });
    // 8 Warm colonial atrium lamp standards illuminating the twin East Solomonic portals
    for (const lz of [-24, -16, -10, -2, 2, 10, 16, 24]) {
      mbCarved.addLathe(13.5, 0.30, lz, [[0.22, 0.0], [0.22, 0.20], [0.14, 1.05], [0.08, 4.45], [0.18, 4.65]], 12, colDark, { groundY: 0.30 });
      mbGlow.addCylinder(13.5, 4.95, lz, 0.14, 0.20, 0.46, 8, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Carved_Stone_Gargoyles", mesh: grp.index }));
  }

  scene.addNode({
    name: "SantaMonica_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L47",
      builtYear: 1733,
      location: "Calle Santa Mónica, Centro Histórico de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L47",
    title: "Templo de Santa Mónica Barroco Salómonico",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "L47_templo_santa_monica_barroco.glb",
    builderScript: "build_L47.mjs",
    lat: 20.68085,
    lon: -103.35045,
    catedralOffsetM: [-306.7, 0.0, -457.3],
    yawDeg: 0.0,
    dimensionsM: { widthX: 46.0, heightY: 32.0, depthZ: 64.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "SantaMonica_Root",
      "Stone_Atrium_And_Iron_Fence",
      "Twin_Solomonic_Baroque_Portals",
      "Corner_SanCristobal_Niche",
      "Carved_Grapevine_Columns",
      "Trefoil_Arches_And_Crests",
      "Ribbed_Masonry_Cupola",
      "Stepped_Belfry_Espadana",
      "Carved_Stone_Gargoyles",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L47_templo_santa_monica_barroco.glb:", JSON.stringify(stats));
}

buildTemploSantaMonica();
