#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C34 — Av. Vallarta Tramo Galerías a Rafael Sanzio Calzada Sur
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C34_av_vallarta_tramo_galerias_rafael_sanzio_sur.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildVallartaGaleriasSur() {
  const scene = new GltfSceneBuilder("C34_Av_Vallarta_Tramo_Galerias_Sur");

  const matConcrete = scene.addMaterial("Banqueta_Vallarta_Galerias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matShowroom = scene.addMaterial("Fachadas_Showrooms_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.68,
  });
  const matAzotea = scene.addMaterial("Azotea_Blanca_Elastomerica_V", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.64,
  });
  const matSteel = scene.addMaterial("Acero_Showroom_Solares_V", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Showrooms_Vallarta", {
    baseColorFactor: [0.28, 0.27, 0.25, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Palmas_Ficus_Vallarta_Sur", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matGlow = scene.addMaterial("Senaletica_Showroom_Ambar", {
    baseColorFactor: [1, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.54, 0.10],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colIvory = hexToLinear("#EAE4DA");
  const colSand = hexToLinear("#D4C2AB");
  const colTerra = hexToLinear("#B8663E");
  const colWhite = hexToLinear("#F5F2EC");
  const colDark = hexToLinear("#393634");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#46825A");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: widthX = 124 m (-62..+62), heightY = 19 m, depthZ = 44 m (-22..+22)
  // North side (-Z = -22..-13 m): Av. Vallarta lateral asphalt frontage & drop-off bays;
  // Wide 0.16 m raised banqueta at Z = -13..-8 m; Multi-volume commercial showrooms & retail plazas at Z = -8..+20 m!

  // -------------------------------------------------------------------------
  // 1. Wide_Banquetas_016m_BeveledCurbs (124 x 44 m commercial corridor, Y=0)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Wide_Banquetas_016m_BeveledCurbs");
    const mbConc = grp.addPrimitive(matConcrete, "vallarta_wide_banquetas_016m");

    mbConc.addBox(0, 0.02, 0, 124.0, 0.04, 44.0, colDark, { groundY: 0.0 });
    // Continuous 0.16 m raised wide commercial banqueta & retail forecourt deck (Z = -13.2..+21.4 m)
    mbConc.addBox(0, 0.08, 4.1, 122.4, 0.16, 34.6, colIvory, { groundY: 0.0, aoStrength: 0.26 });
    // Crisp beveled concrete roadside curb bordering Av. Vallarta lateral (-Z = -13.25 m) & ends
    mbConc.addBox(0, 0.082, -13.25, 122.8, 0.165, 0.28, colWhite, { groundY: 0.0 });
    for (const sx of [-61.3, 61.3]) {
      mbConc.addBox(sx, 0.082, 4.1, 0.28, 0.165, 34.8, colWhite, { groundY: 0.0 });
    }
    for (let x = -58; x <= 58; x += 4.0) {
      mbConc.addBox(x, 0.164, -10.8, 0.04, 0.01, 4.6, colDark, { groundY: 0.16 });
    }

    childNodes.push(scene.addNode({ name: "Wide_Banquetas_016m_BeveledCurbs", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Wheelchair_Corner_Ramps_Tactile (4 corner & mid-block tactile ADA ramps!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Wheelchair_Corner_Ramps_Tactile");
    const mbConc = grp.addPrimitive(matConcrete, "vallarta_ada_ramps");
    const mbTact = grp.addPrimitive(matGlow, "vallarta_yellow_tactile_mats");

    for (const cx of [-60.0, -20.0, 20.0, 60.0]) {
      mbConc.addBox(cx, 0.09, -12.4, 2.4, 0.14, 1.8, colWhite, { groundY: 0.0 });
      mbTact.addBox(cx, 0.168, -12.0, 1.85, 0.02, 0.65, colAmber, { groundY: 0.16, aoStrength: 0.10 });
      for (let i = 0; i < 6; i++) {
        mbTact.addCylinder(cx + (i - 2.5) * 0.26, 0.175, -12.0, 0.032, 0.025, 0.016, 8, colOrange, { groundY: 0.16 });
      }
    }

    childNodes.push(scene.addNode({ name: "Wheelchair_Corner_Ramps_Tactile", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Commercial_Driveway_Aprons (Recessed drop-off & showroom driveway aprons!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Commercial_Driveway_Aprons");
    const mbConc = grp.addPrimitive(matConcrete, "commercial_driveway_aprons");
    const mbSteel = grp.addPrimitive(matSteel, "driveway_drain_grates_bollards");

    for (const dx of [-42.0, -4.0, 36.0]) {
      mbConc.addFlatQuad(
        [dx - 4.2, 0.04, -13.5],
        [dx + 4.2, 0.04, -13.5],
        [dx + 4.2, 0.168, -9.8],
        [dx - 4.2, 0.168, -9.8],
        colWhite,
        { groundY: 0.0 }
      );
      for (let g = -7; g <= 7; g++) {
        mbSteel.addBox(dx + g * 0.52, 0.168, -9.6, 0.24, 0.02, 0.36, colDark, { groundY: 0.16 });
      }
      for (const bx of [dx - 4.8, dx + 4.8]) {
        mbSteel.addCylinder(bx, 0.16, -12.4, 0.11, 0.10, 0.95, 10, colDark, { groundY: 0.16 });
      }
    }

    childNodes.push(scene.addNode({ name: "Commercial_Driveway_Aprons", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. OffAsphalt_Palm_TreePits (Royal Vallarta palms + lush ficus tree pits!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("OffAsphalt_Palm_TreePits");
    const mbStone = grp.addPrimitive(matConcrete, "vallarta_palm_tree_pits");
    const mbBot = grp.addPrimitive(matBotanical, "vallarta_palms_and_ficus");

    // 14 Tall royal Vallarta avenue palms + 16 lush ficus shade trees in off-asphalt sidewalk tree pits!
    const palmXs = [-56, -46, -34, -24, -14, -4, 6, 16, 26, 36, 46, 56, -50, 50];
    for (let i = 0; i < palmXs.length; i++) {
      const px = palmXs[i], pz = i >= 12 ? 17.5 : -11.4;
      mbStone.addRing(px, 0.16, pz, 0.85, 1.12, 0.16, 16, colWhite, { groundY: 0.16 });
      const h = 8.4 + (i % 3) * 1.1;
      mbStone.addCylinder(px, 0.16, pz, 0.28, 0.16, h, 14, colSand, { rings: 6, groundY: 0.16 });
      for (let f = 0; f < 12; f++) {
        const a = (TAU * f) / 12 + i * 0.4;
        mbBot.addTube(
          [[px, 0.16 + h, pz], [px + 1.35 * Math.cos(a), 1.15 + h, pz + 1.35 * Math.sin(a)], [px + 2.75 * Math.cos(a), -0.1 + h, pz + 2.75 * Math.sin(a)]],
          0.16,
          8,
          f % 2 === 0 ? colJade : colJadeLight,
          { groundY: 0.2 }
        );
      }
    }
    for (const [fx, fz, sd] of [
      [-58, -2, 3401], [-58, 12, 3402], [-36, 18.8, 3403], [-18, 18.8, 3404],
      [0, 18.8, 3405], [18, 18.8, 3406], [36, 18.8, 3407], [58, 12, 3408],
      [58, -2, 3409], [-28, -11.4, 3410], [10, -11.4, 3411], [40, -11.4, 3412],
      [-48, 18.8, 3413], [48, 18.8, 3414], [-8, -11.4, 3415], [22, -11.4, 3416],
    ]) {
      mbBot.addTreeCluster(fx, 0.16, fz, 2, 1.6, 8.8, colDark, sd % 2 === 0 ? colJade : colJadeLight, {
        seed: sd,
        planter: true,
        canopyLatSegs: 10,
        canopyLonSegs: 12,
      });
    }

    childNodes.push(scene.addNode({ name: "OffAsphalt_Palm_TreePits", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. MultiVolume_Showroom_Blocks (4 Contemporary glazed Vallarta showrooms!)
  // -------------------------------------------------------------------------
  const roofs = [];
  {
    const grp = scene.createMeshGroup("MultiVolume_Showroom_Blocks");
    const mbShow = grp.addPrimitive(matShowroom, "showroom_architectural_shells");
    const mbGlass = grp.addPrimitive(matGlass, "showroom_curtain_glass");
    const mbSteel = grp.addPrimitive(matSteel, "showroom_mullions_and_canopies");
    const mbGlow = grp.addPrimitive(matGlow, "showroom_marquee_fascia");

    const showrooms = [
      { cx: -42.0, w: 30.0, d: 24.0, h: 12.6, col: colIvory, accent: colOrange },
      { cx: -10.0, w: 28.0, d: 25.0, h: 17.2, col: colSand, accent: colTerra },
      { cx: 20.0, w: 26.0, d: 24.0, h: 11.4, col: colWhite, accent: colOrange },
      { cx: 46.5, w: 23.0, d: 24.0, h: 15.2, col: colTerra, accent: colAmber },
    ];
    for (const sh of showrooms) {
      const cz = 5.5;
      roofs.push({ cx: sh.cx, cz, w: sh.w, d: sh.d, y: 0.16 + sh.h });
      // Main architectural showroom volume + deep cantilevered entrance canopy over Av. Vallarta (-Z = -6.5 m)
      mbShow.addBox(sh.cx, 0.16 + sh.h * 0.5, cz, sh.w, sh.h, sh.d, sh.col, { groundY: 0.16, aoStrength: 0.28 });
      mbShow.addCorniceProfile(sh.cx, 0.16 + sh.h - 0.35, cz, 0, 0.72, null, colWhite, {
        wrapRect: [sh.w + 0.4, sh.d + 0.4],
        height: 0.78,
        groundY: sh.h,
      });
      // Dramatic full-height glazed automotive/flagship retail curtain wall facing Av. Vallarta (-Z)
      const fz = cz - sh.d * 0.5;
      mbGlass.addBox(sh.cx, 0.16 + sh.h * 0.48, fz - 0.08, sh.w - 2.4, sh.h - 1.8, 0.18, colDark, { groundY: 0.16 });
      const bays = Math.floor(sh.w / 3.2);
      for (let i = 0; i <= bays; i++) {
        const mx = sh.cx - (sh.w - 2.4) * 0.5 + ((sh.w - 2.4) * i) / bays;
        mbSteel.addBox(mx, 0.16 + sh.h * 0.48, fz - 0.16, 0.18, sh.h - 1.6, 0.32, colDark, { groundY: 0.16 });
      }
      // Horizontal floor spandrel bands + cantilevered steel entrance awning + glowing warm showroom marquee sign
      mbSteel.addBox(sh.cx, 5.4, fz - 1.85, sh.w - 4.0, 0.36, 3.6, colDark, { groundY: 5.0 });
      mbGlow.addBox(sh.cx, 0.16 + sh.h - 1.2, fz - 0.24, sh.w * 0.56, 1.15, 0.22, sh.accent, { groundY: sh.h - 2.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "MultiVolume_Showroom_Blocks", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. White_Elastomeric_Azoteas (Satellite-proportioned crisp white roofs!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("White_Elastomeric_Azoteas");
    const mbAz = grp.addPrimitive(matAzotea, "white_elastomeric_azoteas");
    const mbWall = grp.addPrimitive(matShowroom, "azotea_parapet_walls");

    for (const r of roofs) {
      mbAz.addBox(r.cx, r.y + 0.04, r.cz, r.w - 0.5, 0.08, r.d - 0.5, colWhite, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz - r.d * 0.5 + 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx, r.y + 0.52, r.cz + r.d * 0.5 - 0.16, r.w, 1.04, 0.32, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx - r.w * 0.5 + 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colIvory, { groundY: r.y });
      mbWall.addBox(r.cx + r.w * 0.5 - 0.16, r.y + 0.52, r.cz, 0.32, 1.04, r.d, colIvory, { groundY: r.y });
    }

    childNodes.push(scene.addNode({ name: "White_Elastomeric_Azoteas", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Rooftop_Skylights_Solar_HVAC (Dense PV banks, barrel skylights & HVAC!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rooftop_Skylights_Solar_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "rooftop_pv_and_hvac_arrays");
    const mbGlass = grp.addPrimitive(matGlass, "rooftop_skylight_monitors");
    const mbScreen = grp.addPrimitive(matShowroom, "hvac_acoustic_screens");

    for (const r of roofs) {
      // 3 Commercial solar PV rows x 10 tilted panels per showroom roof (120 panels total!)
      for (let row = 0; row < 3; row++) {
        const rz = r.cz - 6.2 + row * 4.4;
        for (let i = 0; i < 10; i++) {
          const px = r.cx - r.w * 0.40 + (r.w * 0.80 * i) / 9;
          mbSteel.addFlatQuad([px - 0.80, r.y + 0.32, rz + 0.9], [px + 0.80, r.y + 0.32, rz + 0.9], [px + 0.80, r.y + 0.95, rz - 0.9], [px - 0.80, r.y + 0.95, rz - 0.9], colDark, {
            groundY: r.y,
          });
          mbSteel.addCylinder(px, r.y + 0.04, rz - 0.8, 0.03, 0.03, 0.90, 10, colSand, { groundY: r.y });
        }
      }
      // Twin pyramidal commercial skylights + screened rooftop chiller/HVAC corral with twin fan rings!
      for (const sx of [-4.2, 4.2]) {
        mbGlass.addLathe(r.cx + sx, r.y + 0.28, r.cz - 8.2, [[1.65, 0.0], [1.10, 0.55], [0.0, 0.95]], 4, colWhite, {
          phase: Math.PI / 4,
          groundY: r.y,
        });
      }
      mbScreen.addBox(r.cx, r.y + 0.65, r.cz + 7.2, 8.4, 1.30, 4.8, colSand, { groundY: r.y });
      for (const hx of [-2.2, 2.2]) {
        mbSteel.addBox(r.cx + hx, r.y + 0.56, r.cz + 7.2, 2.4, 1.05, 1.65, colWhite, { groundY: r.y });
        mbSteel.addRing(r.cx + hx, r.y + 1.10, r.cz + 7.2, 0.38, 0.52, 0.06, 16, colDark, { groundY: r.y + 1.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Rooftop_Skylights_Solar_HVAC", mesh: grp.index }));
  }

  scene.addNode({
    name: "Vallarta_Galerias_Sur_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "C34",
      corridor: "Av. Vallarta Sur — Plaza Galerías a Rafael Sanzio, Zapopan",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "C34",
    title: "Av. Vallarta Tramo Galerias a Rafael Sanzio Calzada Sur",
    category: "corridor",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "C34_av_vallarta_tramo_galerias_rafael_sanzio_sur.glb",
    builderScript: "build_C34.mjs",
    lat: 20.67805,
    lon: -103.43095,
    catedralOffsetM: [-8675.9, 0.0, -147.3],
    yawDeg: 92.0,
    dimensionsM: { widthX: 124.0, heightY: 19.0, depthZ: 44.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "Vallarta_Galerias_Sur_Root",
      "Wide_Banquetas_016m_BeveledCurbs",
      "Wheelchair_Corner_Ramps_Tactile",
      "Commercial_Driveway_Aprons",
      "OffAsphalt_Palm_TreePits",
      "MultiVolume_Showroom_Blocks",
      "White_Elastomeric_Azoteas",
      "Rooftop_Skylights_Solar_HVAC",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C34_av_vallarta_tramo_galerias_rafael_sanzio_sur.glb:", JSON.stringify(stats));
}

buildVallartaGaleriasSur();
