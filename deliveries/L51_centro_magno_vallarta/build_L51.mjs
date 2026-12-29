#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L51 — Centro Magno Vallarta Atrio y Fachada
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L51_centro_magno_vallarta.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCentroMagno() {
  const scene = new GltfSceneBuilder("L51_Centro_Magno_Vallarta");

  const matCantera = scene.addMaterial("Cantera_Postmoderna_Magno", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matTerracotta = scene.addMaterial("Terracota_Cornisas_Magno", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.68,
  });
  const matSteel = scene.addMaterial("Acero_Domo_Magno", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.36,
  });
  const matGlass = scene.addMaterial("Cristal_Atrio_Magno", {
    baseColorFactor: [0.88, 0.85, 0.76, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Palmas_Vallarta_Magno", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matGlow = scene.addMaterial("Marquesina_Ambar_Magno", {
    baseColorFactor: [1, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.54, 0.10],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colSand = hexToLinear("#DFC5A2");
  const colTerra = hexToLinear("#C86A3B");
  const colDark = hexToLinear("#3A3531");
  const colOrange = hexToLinear("#FF6B00");
  const colStoneMid = hexToLinear("#8A7B6A");
  const colAmber = hexToLinear("#FFB74D");
  const colJade = hexToLinear("#2D6A4F");
  const colCream = hexToLinear("#EFE3CE");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Vallarta_Forecourt_Plinth (96 x 68 m grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Vallarta_Forecourt_Plinth");
    const mb = grp.addPrimitive(matCantera, "vallarta_forecourt_plinth");

    mb.addBox(0, 0.15, 0, 96.0, 0.30, 68.0, colStoneMid, { groundY: 0.0, aoStrength: 0.26 });
    mb.addBox(0, 0.52, -4.0, 88.0, 0.44, 54.0, colSand, { groundY: 0.0, aoStrength: 0.28 });
    // Stepped South Av. Vallarta entrance stairs & geometric forecourt pavers
    for (let s = 0; s < 3; s++) {
      mb.addBox(4.0, 0.36 + s * 0.14, 24.4 - s * 0.65, 42.0 - s * 1.2, 0.14, 0.78, colCream, { groundY: 0.0 });
    }
    mb.addRing(-31.0, 0.30, 21.0, 12.2, 14.4, 0.05, 40, colTerra, { groundY: 0.30 });

    childNodes.push(scene.addNode({ name: "Vallarta_Forecourt_Plinth", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Corner_Rotunda_Tower (Iconic circular postmodern SW corner drum tower!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Corner_Rotunda_Tower");
    const mbStone = grp.addPrimitive(matCantera, "rotunda_stone_drum_columns");
    const mbTerra = grp.addPrimitive(matTerracotta, "rotunda_terracotta_bands");
    const mbGlass = grp.addPrimitive(matGlass, "rotunda_curtain_glazing");
    const mbSteel = grp.addPrimitive(matSteel, "rotunda_crown_truss");

    // Bold circular postmodern corner rotunda at SW corner (X = -31.0 m, Z = +16.0 m, height 25.8 m!)
    const rx = -31.0, rz = 16.0;
    // Recessed glass drum core (Y = 0.74 -> 22.8 m)
    mbGlass.addCylinder(rx, 0.74, rz, 9.6, 9.6, 22.0, 36, colCream, { groundY: 0.74 });
    // 24 Monumental fluted postmodern perimeter rotunda columns + Attic bases & capitals!
    for (let k = 0; k < 24; k++) {
      const a = (TAU * k) / 24;
      const cx = rx + 10.6 * Math.cos(a), cz = rz + 10.6 * Math.sin(a);
      mbStone.addCylinder(cx, 0.74, cz, 0.56, 0.50, 20.6, 24, colSand, {
        flutes: 12,
        fluteDepth: 0.075,
        rings: 5,
        groundY: 0.74,
      });
      mbTerra.addLathe(cx, 21.1, cz, [[0.50, 0.0], [0.72, 0.28], [0.78, 0.46]], 14, colTerra, { groundY: 20.0 });
    }
    // 4 Stepped projecting terracotta-and-stone circular ring bands wrapping the rotunda drum
    for (const [ry, h, col] of [[6.4, 0.95, colTerra], [12.4, 0.95, colSand], [18.4, 1.05, colTerra], [21.6, 1.45, colSand]]) {
      mbTerra.addRing(rx, ry, rz, 9.4, 11.4, h, 36, col, { groundY: ry });
    }
    // Iconic open postmodern circular steel skylight crown dome & lantern atop rotunda (Y = 23.0 -> 25.9 m)
    for (let k = 0; k < 18; k++) {
      const a = (TAU * k) / 18;
      const pts = [];
      for (let s = 0; s <= 6; s++) {
        const th = (Math.PI * 0.44 * s) / 6;
        pts.push([rx + 10.2 * Math.cos(th) * Math.cos(a), 22.8 + 3.1 * Math.sin(th), rz + 10.2 * Math.cos(th) * Math.sin(a)]);
      }
      mbSteel.addTube(pts, 0.16, 6, colDark, { groundY: 22.0 });
    }
    mbGlass.addLathe(rx, 22.8, rz, [[10.0, 0.0], [8.2, 1.5], [4.8, 2.6], [0.0, 3.0]], 24, colCream, { groundY: 22.0 });

    childNodes.push(scene.addNode({ name: "Corner_Rotunda_Tower", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Vaulted_Atrium_Skylight_Spine (Sweeping barrel glass skylight running X!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Vaulted_Atrium_Skylight_Spine");
    const mbSteel = grp.addPrimitive(matSteel, "skylight_barrel_steel_arches");
    const mbGlass = grp.addPrimitive(matGlass, "skylight_barrel_glass");

    // Full-length vaulted glass atrium skylight spine running from rotunda (X=-22) to East end (X=+38)
    const springY = 17.6, rise = 4.6, halfZ = 7.4, bays = 12, arcSegs = 12;
    for (let b = 0; b <= bays; b++) {
      const x = -22.0 + (60.0 * b) / bays;
      const pts = [];
      for (let s = 0; s <= arcSegs; s++) {
        const a = (Math.PI * s) / arcSegs;
        pts.push([x, springY + rise * Math.sin(a), -4.0 - halfZ * Math.cos(a)]);
      }
      mbSteel.addTube(pts, 0.22, 6, colDark, { groundY: 16.0 });
      if (b < bays) {
        const xN = -22.0 + (60.0 * (b + 1)) / bays;
        for (let s = 0; s < arcSegs; s++) {
          const a0 = (Math.PI * s) / arcSegs, a1 = (Math.PI * (s + 1)) / arcSegs;
          const z0 = -4.0 - halfZ * Math.cos(a0), y0 = springY + rise * Math.sin(a0);
          const z1 = -4.0 - halfZ * Math.cos(a1), y1 = springY + rise * Math.sin(a1);
          mbGlass.addFlatQuad([x, y0, z0], [xN, y0, z0], [xN, y1, z1], [x, y1, z1], colCream, { groundY: 16.0 });
        }
      }
    }
    // 5 Longitudinal steel purlin spine rails tying the barrel skylight ribs
    for (let p = 1; p <= 5; p++) {
      const a = (Math.PI * p) / 6;
      mbSteel.addTube([[-22.0, springY + rise * Math.sin(a), -4.0 - halfZ * Math.cos(a)], [38.0, springY + rise * Math.sin(a), -4.0 - halfZ * Math.cos(a)]], 0.14, 6, colTerra, {
        groundY: 16.0,
      });
    }

    childNodes.push(scene.addNode({ name: "Vaulted_Atrium_Skylight_Spine", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Colonnaded_Storefront_Arcade (Postmodern Av. Vallarta arcade & wings!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Colonnaded_Storefront_Arcade");
    const mbStone = grp.addPrimitive(matCantera, "mall_wings_and_vallarta_arcade");
    const mbGlass = grp.addPrimitive(matGlass, "storefront_glazing");
    const mbGlow = grp.addPrimitive(matGlow, "storefront_warm_interiors");

    // Main commercial block behind Vallarta colonnade (X = -24..+42, Z = -28..+20, Y = 0.74..17.6 m)
    mbStone.addBox(9.0, 9.15, -4.5, 66.0, 16.8, 44.0, colSand, { groundY: 0.74, aoStrength: 0.28 });
    // Iconic postmodern two-tier arched Av. Vallarta storefront arcade along South (+Z = +18.2 m)!
    mbStone.addArcadeRow(10.0, 0.74, 18.4, 11, 5.4, 6.4, 1.35, 0.75, colCream, { segs: 14, groundY: 0.74 });
    mbStone.addArcadeRow(10.0, 7.6, 18.4, 11, 5.4, 5.6, 1.15, 0.65, colSand, { segs: 12, groundY: 7.4 });
    // East flank secondary arcade (X = +42.4 m)
    mbStone.addArcadeRow(42.4, 0.74, -4.0, 7, 5.6, 6.4, 1.25, 0.72, colCream, { yaw: Math.PI * 0.5, segs: 12, groundY: 0.74 });

    // Recessed glazed boutique shopfronts with warm interior display illumination
    for (let i = 0; i < 11; i++) {
      const sx = -17.0 + i * 5.4;
      mbGlass.addBox(sx, 3.4, 17.3, 4.2, 4.8, 0.22, colDark, { groundY: 0.74 });
      mbGlow.addBox(sx, 3.4, 17.0, 3.6, 3.8, 0.14, shadeColor(colAmber, 0.62), { groundY: 0.74, aoStrength: 0.08 });
      mbGlass.addBox(sx, 10.2, 17.3, 4.2, 4.2, 0.22, colDark, { groundY: 7.4 });
    }

    childNodes.push(scene.addNode({ name: "Colonnaded_Storefront_Arcade", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Terracotta_Stepped_Cornices (Signature 1990s postmodern terracotta bands!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Terracotta_Stepped_Cornices");
    const mbTerra = grp.addPrimitive(matTerracotta, "postmodern_stepped_cornices");

    for (const [cy, ch] of [[7.2, 0.72], [13.4, 0.72], [17.4, 1.15]]) {
      mbTerra.addCorniceProfile(9.0, cy, -4.5, 0, 0.68, null, cy > 15 ? colTerra : shadeColor(colTerra, 0.94), {
        wrapRect: [67.0, 45.2],
        height: ch,
        groundY: cy - 0.5,
      });
    }
    // Stepped postmodern central entrance gable pediment facing Av. Vallarta (X = +10, Z = +19.2)
    for (let tier = 0; tier < 3; tier++) {
      mbTerra.addBox(10.0, 18.2 + tier * 1.15, 18.6, 18.0 - tier * 4.5, 1.15, 1.65, tier === 1 ? colCream : colTerra, {
        groundY: 17.0,
      });
    }

    childNodes.push(scene.addNode({ name: "Terracotta_Stepped_Cornices", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Exterior_Terrace_Decks (Cantilevered dining terraces + steel balustrades)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Exterior_Terrace_Decks");
    const mbStone = grp.addPrimitive(matCantera, "terrace_dining_decks");
    const mbSteel = grp.addPrimitive(matSteel, "terrace_rails_and_parasols");

    // Elevated dining terrace cantilevered along South-East Vallarta front (Y = 7.4 m, Z = +20.8 m)
    mbStone.addBox(10.0, 7.25, 21.0, 56.0, 0.55, 4.4, colCream, { groundY: 6.5 });
    mbSteel.addTube([[-18.0, 8.55, 23.0], [38.0, 8.55, 23.0]], 0.065, 6, colDark, { groundY: 7.5 });
    for (let x = -18.0; x <= 38.0; x += 2.0) {
      mbSteel.addCylinder(x, 7.52, 23.0, 0.032, 0.032, 1.05, 6, colDark, { groundY: 7.5 });
    }
    // 8 Cafe terrace tables & warm orange umbrellas overlooking Av. Vallarta
    for (let t = 0; t < 8; t++) {
      const tx = -12.0 + t * 6.4;
      mbSteel.addCylinder(tx, 7.52, 21.0, 0.20, 0.05, 0.80, 8, colDark, { groundY: 7.5 });
      mbStone.addCylinder(tx, 8.32, 21.0, 0.65, 0.65, 0.05, 12, colCream, { groundY: 7.5 });
      mbSteel.addCylinder(tx, 8.37, 21.0, 0.03, 0.03, 1.85, 6, colDark, { groundY: 8.0 });
      mbSteel.addLathe(tx, 9.95, 21.0, [[1.35, 0.0], [0.65, 0.35], [0.0, 0.56]], 10, t % 2 === 0 ? colOrange : colTerra, {
        groundY: 9.5,
      });
    }

    childNodes.push(scene.addNode({ name: "Exterior_Terrace_Decks", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Corner_Marquee_Sign_Pylon (Illuminated CENTRO MAGNO Vallarta pylon!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Corner_Marquee_Sign_Pylon");
    const mbStone = grp.addPrimitive(matTerracotta, "marquee_pylon_tower");
    const mbSteel = grp.addPrimitive(matSteel, "marquee_steel_crown");
    const mbGlow = grp.addPrimitive(matGlow, "marquee_backlit_panels");

    const px = 38.0, pz = 29.0;
    mbStone.addBox(px, 0.55, pz, 6.2, 1.10, 3.2, colStoneMid, { groundY: 0.0 });
    mbStone.addBox(px, 11.4, pz, 4.8, 20.6, 2.1, colTerra, { groundY: 1.1 });
    mbSteel.addBox(px, 22.0, pz, 5.4, 0.85, 2.5, colDark, { groundY: 20.0 });
    mbGlow.addBox(px, 19.6, pz, 4.2, 3.2, 2.25, colOrange, { groundY: 18.0, aoStrength: 0.04 });
    for (let i = 0; i < 5; i++) {
      mbGlow.addBox(px, 4.2 + i * 2.65, pz, 3.6, 1.85, 2.20, i % 2 === 0 ? colAmber : colCream, { groundY: 2.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Corner_Marquee_Sign_Pylon", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Palm_Planters_And_Lamps (Vallarta avenue palms & warm plaza lamps)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Palm_Planters_And_Lamps");
    const mbStone = grp.addPrimitive(matCantera, "vallarta_palm_planters");
    const mbFoliage = grp.addPrimitive(matFoliage, "vallarta_palms_foliage");
    const mbGlow = grp.addPrimitive(matGlow, "vallarta_plaza_lamps");

    // Rich Vallarta avenue palm & laurel promenade along South & West frontages!
    const xs = [-42, -30, -18, -6, 6, 18, 30, 40];
    for (let i = 0; i < xs.length; i++) {
      const px = xs[i], pz = 29.5;
      mbStone.addCylinder(px, 0.30, pz, 1.55, 1.45, 0.72, 16, colSand, { groundY: 0.30 });
      const h = 7.6 + (i % 3) * 0.85;
      mbStone.addCylinder(px, 1.0, pz, 0.30, 0.18, h, 10, colStoneMid, { rings: 4, groundY: 1.0 });
      for (let f = 0; f < 10; f++) {
        const a = (TAU * f) / 10 + i * 0.4;
        mbFoliage.addTube(
          [[px, 1.0 + h, pz], [px + 1.3 * Math.cos(a), 1.9 + h, pz + 1.3 * Math.sin(a)], [px + 2.6 * Math.cos(a), 0.7 + h, pz + 2.6 * Math.sin(a)]],
          0.16,
          6,
          colJade,
          { groundY: 1.0 }
        );
      }
      mbStone.addCylinder(px + 2.6, 0.30, 27.2, 0.14, 0.10, 3.6, 10, colDark, { groundY: 0.30 });
      mbGlow.addSphere(px + 2.6, 4.08, 27.2, 0.22, 0.26, 0.22, 8, 10, colAmber, { groundY: 3.5, aoStrength: 0.04 });
    }
    // Sculpted flanking botanical trees along West & North commercial gardens
    mbFoliage.addTreeCluster(-43.5, 0.30, -14.0, 4, 6.5, 9.2, colDark, colJade, { seed: 5101, planter: true, canopyLatSegs: 8, canopyLonSegs: 10 });
    mbFoliage.addTreeCluster(44.5, 0.30, -12.0, 4, 6.5, 9.2, colDark, colJade, { seed: 5102, planter: true, canopyLatSegs: 8, canopyLonSegs: 10 });
    mbFoliage.addTreeCluster(0.0, 0.30, -30.5, 5, 16.0, 8.8, colDark, colJade, { seed: 5103, planter: true, canopyLatSegs: 8, canopyLonSegs: 10 });

    childNodes.push(scene.addNode({ name: "Palm_Planters_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({
    name: "CentroMagno_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L51",
      location: "Av. Ignacio L. Vallarta, Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L51",
    title: "Centro Magno Vallarta Atrio y Fachada",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "L51_centro_magno_vallarta.glb",
    builderScript: "build_L51.mjs",
    lat: 20.67465,
    lon: -103.38215,
    catedralOffsetM: [-3602.4, 0.0, 229.2],
    yawDeg: 0.0,
    dimensionsM: { widthX: 96.0, heightY: 26.0, depthZ: 68.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "CentroMagno_Root",
      "Vallarta_Forecourt_Plinth",
      "Corner_Rotunda_Tower",
      "Vaulted_Atrium_Skylight_Spine",
      "Colonnaded_Storefront_Arcade",
      "Terracotta_Stepped_Cornices",
      "Exterior_Terrace_Decks",
      "Corner_Marquee_Sign_Pylon",
      "Palm_Planters_And_Lamps",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L51_centro_magno_vallarta.glb:", JSON.stringify(stats));
}

buildCentroMagno();
