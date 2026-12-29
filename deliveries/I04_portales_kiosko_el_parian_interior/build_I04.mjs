#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I04 — Portales y Kiosko El Parián Interior Festivo
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "I04_portales_kiosko_el_parian_interior.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildParianInterior() {
  const scene = new GltfSceneBuilder("I04_Portales_Kiosko_El_Parian_Interior");

  const matCantera = scene.addMaterial("Cantera_Y_Portales_Parian", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matCantina = scene.addMaterial("Cantinas_Terracota_Parian", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.70, doubleSided: true });
  const matIron = scene.addMaterial("Kiosko_Hierro_Forjado_Parian", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.36 });
  const matBot = scene.addMaterial("Jardines_Parian_Tlaquepaque", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Guirnaldas_Focos_Parian", { baseColorFactor: [1, 0.90, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.58, 0.12] });

  const colTerra = hexToLinear("#C95734");
  const colGold = hexToLinear("#E6B655");
  const colCream = hexToLinear("#F2E6D4");
  const colJade = hexToLinear("#2D6A4F");
  const colBurgundy = hexToLinear("#8F3A26");
  const colAmber = hexToLinear("#FFB74D");
  const colDark = hexToLinear("#38322E");

  const childNodes = [];
  // Dimensions: 56 x 56 m (-28..+28 X/Z), heightY ~14.5 m

  // 1. Radial_Courtyard_Paving (56 x 56 m grounded radial stone courtyard!)
  {
    const grp = scene.createMeshGroup("Radial_Courtyard_Paving");
    const mb = grp.addPrimitive(matCantera, "parian_radial_paving");
    mb.addBox(0, 0.14, 0, 56.0, 0.28, 56.0, colCream, { groundY: 0.0, aoStrength: 0.24 });
    mb.addRing(0, 0.29, 0, 8.2, 10.6, 0.04, 40, colTerra, { groundY: 0.28 });
    mb.addRing(0, 0.29, 0, 16.5, 18.2, 0.04, 48, colGold, { groundY: 0.28 });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mb.addBox(14.0 * Math.cos(a), 0.295, 14.0 * Math.sin(a), 14.0, 0.03, 2.4, colTerra, { yaw: -a, groundY: 0.28 });
    }
    childNodes.push(scene.addNode({ name: "Radial_Courtyard_Paving", mesh: grp.index }));
  }

  // 2. Octagonal_Mariachi_Kiosko (Iconic Tlaquepaque octagonal wrought-iron bandstand!)
  {
    const grp = scene.createMeshGroup("Octagonal_Mariachi_Kiosko");
    const mbStone = grp.addPrimitive(matCantera, "kiosko_octagonal_plinth");
    const mbIron = grp.addPrimitive(matIron, "kiosko_filigree_columns_dome");
    const mbGlow = grp.addPrimitive(matGlow, "kiosko_lantern_crown");

    // Elevated stepped octagonal masonry bandstand base (r = 7.4 m, Y = 0.28 -> 2.15 m)
    mbStone.addLathe(0, 0.28, 0, [[7.6, 0.0], [7.6, 0.35], [7.0, 0.42], [7.0, 1.85], [7.2, 1.95], [0.0, 1.95]], 8, colCream, { phase: Math.PI / 8, groundY: 0.28 });
    // Ceremonial entry steps on North & South sides
    for (const dir of [-1, 1]) {
      for (let s = 0; s < 5; s++) mbStone.addBox(0, 0.45 + s * 0.35, dir * (8.4 - s * 0.42), 3.6, 0.35, 0.48, colCream, { groundY: 0.28 });
    }
    // 8 Ornate wrought-iron mariachi bandstand columns + balustrade + sweeping ogee cupola reaching Y = 14.4 m!
    const topY = 7.6;
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      const cx = 6.2 * Math.cos(a), cz = 6.2 * Math.sin(a);
      mbIron.addCylinder(cx, 2.23, cz, 0.22, 0.16, 5.4, 16, colJade, { flutes: 8, fluteDepth: 0.08, groundY: 2.2 });
      const pts = [];
      for (let s = 0; s <= 12; s++) {
        const u = s / 12, th = Math.PI * 0.48 * u;
        pts.push([6.4 * Math.cos(th) * Math.cos(a), topY + 5.2 * Math.sin(th), 6.4 * Math.cos(th) * Math.sin(a)]);
      }
      mbIron.addTube(pts, 0.14, 8, colDark, { groundY: 7.5 });
      // Wrought-iron railing pickets between adjacent columns
      const aN = (TAU * (k + 1)) / 8 + Math.PI / 8;
      if (k !== 1 && k !== 5) {
        const nx = 6.2 * Math.cos(aN), nz = 6.2 * Math.sin(aN);
        mbIron.addTube([[cx, 3.25, cz], [nx, 3.25, nz]], 0.05, 8, colDark, { groundY: 2.5 });
        for (let p = 1; p <= 7; p++) {
          const t = p / 8;
          mbIron.addCylinder(cx + (nx - cx) * t, 2.23, cz + (nz - cz) * t, 0.022, 0.022, 1.02, 6, colDark, { groundY: 2.2 });
        }
      }
    }
    mbIron.addLathe(0, topY, 0, [[6.7, 0.0], [6.2, 0.85], [4.6, 2.45], [2.2, 4.15], [0.85, 5.15], [0.15, 6.25]], 16, colBurgundy, { groundY: topY });
    mbGlow.addSphere(0, topY + 5.8, 0, 0.42, 0.52, 0.42, 10, 14, colAmber, { groundY: 12.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Octagonal_Mariachi_Kiosko", mesh: grp.index }));
  }

  // 3. Four_Inner_Cantina_Arcades (4 Inward-facing vaulted colonial Tlaquepaque portales!)
  {
    const grp = scene.createMeshGroup("Four_Inner_Cantina_Arcades");
    const mbStone = grp.addPrimitive(matCantera, "parian_inner_portales");
    const mbTile = grp.addPrimitive(matCantina, "portales_terracotta_roofs");

    // 4 Continuous inward-facing vaulted cantina portales enclosing the courtyard at ±22.5 m!
    mbStone.addArcadeRow(0, 0.28, -22.0, 9, 4.8, 5.8, 1.15, 0.65, colCream, { segs: 14, groundY: 0.28 });
    mbStone.addArcadeRow(0, 0.28, 22.0, 9, 4.8, 5.8, 1.15, 0.65, colCream, { yaw: Math.PI, segs: 14, groundY: 0.28 });
    mbStone.addArcadeRow(-22.0, 0.28, 0, 9, 4.8, 5.8, 1.15, 0.65, colCream, { yaw: Math.PI * 0.5, segs: 14, groundY: 0.28 });
    mbStone.addArcadeRow(22.0, 0.28, 0, 9, 4.8, 5.8, 1.15, 0.65, colCream, { yaw: -Math.PI * 0.5, segs: 14, groundY: 0.28 });
    // Perimeter terracotta & ochre cantina back walls & pitched barrel-tile eaves
    mbStone.addBox(0, 3.6, -26.8, 54.0, 6.6, 2.0, colTerra, { groundY: 0.28 });
    mbStone.addBox(0, 3.6, 26.8, 54.0, 6.6, 2.0, colGold, { groundY: 0.28 });
    mbStone.addBox(-26.8, 3.6, 0, 2.0, 6.6, 54.0, colBurgundy, { groundY: 0.28 });
    mbStone.addBox(26.8, 3.6, 0, 2.0, 6.6, 54.0, colTerra, { groundY: 0.28 });
    mbTile.addPitchedTileRoof(0, 6.1, -24.4, 52.0, 1.65, 6.4, colTerra, { ridgeAlong: "x", maxCourses: 28, groundY: 6.0 });
    mbTile.addPitchedTileRoof(0, 6.1, 24.4, 52.0, 1.65, 6.4, colTerra, { ridgeAlong: "x", maxCourses: 28, groundY: 6.0 });
    mbTile.addPitchedTileRoof(-24.4, 6.1, 0, 6.4, 1.65, 44.0, colTerra, { maxCourses: 24, groundY: 6.0 });
    mbTile.addPitchedTileRoof(24.4, 6.1, 0, 6.4, 1.65, 44.0, colTerra, { maxCourses: 24, groundY: 6.0 });
    childNodes.push(scene.addNode({ name: "Four_Inner_Cantina_Arcades", mesh: grp.index }));
  }

  // 4. Bistro_Tables_And_Chairs (36 Colorful Tlaquepaque equipal bistro tables & chairs!)
  {
    const grp = scene.createMeshGroup("Bistro_Tables_And_Chairs");
    const mbWood = grp.addPrimitive(matCantina, "cantina_tables_and_equipales");
    const mbIron = grp.addPrimitive(matIron, "table_pedestals");

    const clothCols = [colTerra, colGold, colJade, colBurgundy, colCream];
    let idx = 0;
    for (let ring = 0; ring < 2; ring++) {
      const r = ring === 0 ? 14.5 : 19.2, count = ring === 0 ? 12 : 16;
      for (let k = 0; k < count; k++) {
        const a = (TAU * k) / count + 0.18;
        const tx = r * Math.cos(a), tz = r * Math.sin(a);
        const col = clothCols[idx++ % clothCols.length];
        mbIron.addCylinder(tx, 0.28, tz, 0.22, 0.05, 0.76, 8, colDark, { groundY: 0.28 });
        mbWood.addCylinder(tx, 1.04, tz, 0.56, 0.56, 0.08, 14, col, { groundY: 0.9 });
        // 3 Pigskin equipal chairs around each cantina table
        for (let ch = 0; ch < 3; ch++) {
          const ca = a + (TAU * ch) / 3;
          mbWood.addCylinder(tx + 0.78 * Math.cos(ca), 0.28, tz + 0.78 * Math.sin(ca), 0.22, 0.26, 0.48, 8, colBurgundy, { groundY: 0.28 });
          mbWood.addBox(tx + 0.92 * Math.cos(ca), 0.84, tz + 0.92 * Math.sin(ca), 0.10, 0.44, 0.42, colGold, { yaw: -ca, groundY: 0.5 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Bistro_Tables_And_Chairs", mesh: grp.index }));
  }

  // 5. Garden_Hedges_And_Planters (4 Trimmed Tlaquepaque courtyard garden parterres + trees!)
  {
    const grp = scene.createMeshGroup("Garden_Hedges_And_Planters");
    const mbBot = grp.addPrimitive(matBot, "parian_garden_hedges_trees");
    const mbStone = grp.addPrimitive(matCantera, "garden_curbs");
    for (const [gx, gz, sd] of [[-12, -12, 401], [12, -12, 402], [-12, 12, 403], [12, 12, 404]]) {
      mbStone.addBox(gx, 0.48, gz, 5.8, 0.40, 5.8, colCream, { groundY: 0.28 });
      mbBot.addBox(gx, 0.78, gz, 5.2, 0.45, 5.2, colJade, { groundY: 0.48 });
      mbBot.addTreeCluster(gx, 0.78, gz, 2, 1.4, 6.8, colDark, colJade, { seed: sd, canopyLatSegs: 10, canopyLonSegs: 12 });
    }
    childNodes.push(scene.addNode({ name: "Garden_Hedges_And_Planters", mesh: grp.index }));
  }

  // 6. Papel_Picado_String_Canopy (Festive radiating papel picado banners across courtyard!)
  {
    const grp = scene.createMeshGroup("Papel_Picado_String_Canopy");
    const mbBan = grp.addPrimitive(matCantina, "papel_picado_banners");
    const mbWire = grp.addPrimitive(matIron, "banner_wires");
    const bCols = [colTerra, colGold, colAmber, colJade, colCream];
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      const p0 = [6.4 * Math.cos(a), 7.4, 6.4 * Math.sin(a)];
      const p1 = [21.8 * Math.cos(a), 6.2, 21.8 * Math.sin(a)];
      mbWire.addTube([p0, [14.0 * Math.cos(a), 6.1, 14.0 * Math.sin(a)], p1], 0.014, 5, colDark, { groundY: 5.5 });
      for (let f = 1; f <= 10; f++) {
        const u = f / 11;
        const fx = p0[0] + (p1[0] - p0[0]) * u, fz = p0[2] + (p1[2] - p0[2]) * u;
        const fy = 7.4 - 1.2 * u - 0.75 * Math.sin(Math.PI * u) - 0.28;
        mbBan.addBox(fx, fy, fz, 0.65, 0.48, 0.03, bCols[(k + f) % 5], { yaw: -a, groundY: 5.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Papel_Picado_String_Canopy", mesh: grp.index }));
  }

  // 7. Cantina_Bar_Counters (4 Classic wooden Tlaquepaque cantina bars under the portales!)
  {
    const grp = scene.createMeshGroup("Cantina_Bar_Counters");
    const mbBar = grp.addPrimitive(matCantina, "cantina_wooden_bars");
    for (const [bx, bz, yaw] of [[0, -24.6, 0], [0, 24.6, Math.PI], [-24.6, 0, Math.PI * 0.5], [24.6, 0, -Math.PI * 0.5]]) {
      mbBar.addBox(bx, 0.85, bz, 12.0, 1.15, 1.25, colBurgundy, { yaw, groundY: 0.28 });
      mbBar.addBox(bx, 1.46, bz, 12.4, 0.10, 1.55, colGold, { yaw, groundY: 1.0 });
    }
    childNodes.push(scene.addNode({ name: "Cantina_Bar_Counters", mesh: grp.index }));
  }

  // 8. Warm_Festive_String_Lights (84 Glowing warm amber festoon bulbs across El Parián!)
  {
    const grp = scene.createMeshGroup("Warm_Festive_String_Lights");
    const mbGlow = grp.addPrimitive(matGlow, "parian_festoon_bulbs");
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12 + Math.PI / 12;
      for (let f = 1; f <= 7; f++) {
        const u = f / 8, r = 6.5 + 15.0 * u;
        const fy = 7.2 - 1.0 * u - 0.65 * Math.sin(Math.PI * u);
        mbGlow.addSphere(r * Math.cos(a), fy, r * Math.sin(a), 0.11, 0.14, 0.11, 7, 10, colAmber, { groundY: 5.0, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Warm_Festive_String_Lights", mesh: grp.index }));
  }

  scene.addNode({ name: "ParianInterior_Root", children: childNodes, isRoot: true, extras: { shardId: "I04", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I04", title: "Portales y Kiosko El Parián Interior Festivo", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "I04_portales_kiosko_el_parian_interior.glb", builderScript: "build_I04.mjs",
    lat: 20.63945, lon: -103.3114, catedralOffsetM: [3753.1, 0.0, 4126.3], yawDeg: 0.0,
    dimensionsM: { widthX: 56.0, heightY: 15.0, depthZ: 56.0 }, uiAccentHex: "#FF6B00",
    parts: ["ParianInterior_Root", "Radial_Courtyard_Paving", "Octagonal_Mariachi_Kiosko", "Four_Inner_Cantina_Arcades", "Bistro_Tables_And_Chairs", "Garden_Hedges_And_Planters", "Papel_Picado_String_Canopy", "Cantina_Bar_Counters", "Warm_Festive_String_Lights"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I04_portales_kiosko_el_parian_interior.glb:", JSON.stringify(stats));
}

buildParianInterior();
