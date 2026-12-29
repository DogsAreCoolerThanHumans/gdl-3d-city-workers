#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C23 — Av. Patria Borde Escénico Bosque Los Colomos
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C23_av_patria_colomos_edge_corridor.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildAvPatriaColomosEdge() {
  const scene = new GltfSceneBuilder("C23_Av_Patria_Colomos_Edge_Corridor");

  const matRoad = scene.addMaterial("Asfalto_Av_Patria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.88,
  });
  const matStone = scene.addMaterial("Muro_Piedra_Colomos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matTrack = scene.addMaterial("Pista_Corredores_Ciclovia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matTimber = scene.addMaterial("Madera_Decks_Kiosko", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
  });
  const matForest = scene.addMaterial("Pinos_Eucaliptos_Colomos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.86,
  });
  const matGlow = scene.addMaterial("Luminarias_Sendero_Ambar", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colPine = hexToLinear("#3D6B48");
  const colStoneWall = hexToLinear("#8A7662");
  const colCantera = hexToLinear("#D8C4A8");
  const colAsphalt = hexToLinear("#4A4642");
  const colJade = hexToLinear("#2D6A4F");
  const colWood = hexToLinear("#D8914E");
  const colTerra = hexToLinear("#C8623B");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE5D6");

  const childNodes = [];
  // Dimensions: widthX = 40 m (-20..+20), heightY = 19 m, depthZ = 180 m (-90..+90)
  // East (+X: +4..+20): Bosque Los Colomos forest edge, stone wall & linear running/cycle parkway;
  // Center (-6..+4): Av. Patria parkway roadway; West (-20..-6): Contemporary Colomos residential row!

  // -------------------------------------------------------------------------
  // 1. Parkway_Roadway_And_Curbs (40 x 178 m grounded strictly at Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Parkway_Roadway_And_Curbs");
    const mbRoad = grp.addPrimitive(matRoad, "patria_parkway_roadway");
    const mbCurb = grp.addPrimitive(matStone, "parkway_curbs_and_medians");

    mbRoad.addBox(0, 0.08, 0, 40.0, 0.16, 178.0, colAsphalt, { groundY: 0.0, aoStrength: 0.24 });
    // Raised East forest parkway esplanade (+4.2..+20.0 m) & West residential sidewalk (-20.0..-6.2 m)
    mbCurb.addBox(12.1, 0.20, 0, 15.8, 0.24, 178.0, colPine, { groundY: 0.0 });
    mbCurb.addBox(-13.1, 0.20, 0, 13.8, 0.24, 178.0, colCantera, { groundY: 0.0 });
    // Beveled concrete roadside curbs & dashed lane divider lines
    mbCurb.addBox(4.3, 0.22, 0, 0.42, 0.28, 178.0, colCantera, { groundY: 0.0 });
    mbCurb.addBox(-6.3, 0.22, 0, 0.42, 0.28, 178.0, colCantera, { groundY: 0.0 });
    for (let z = -84; z <= 84; z += 7.0) {
      mbCurb.addBox(-1.0, 0.172, z, 0.18, 0.025, 3.2, colIvory, { groundY: 0.16 });
    }

    childNodes.push(scene.addNode({ name: "Parkway_Roadway_And_Curbs", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Linear_Cycle_And_Jog_Track (Separated terracotta jog track + jade ciclovía!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Linear_Cycle_And_Jog_Track");
    const mbTrack = grp.addPrimitive(matTrack, "linear_jog_and_cycle_lanes");

    // Terracotta rubberized Colomos runner's track (+5.2..+8.0 m) & jade-green protected cycleway (+8.4..+11.2 m)
    mbTrack.addBox(6.6, 0.34, 0, 2.8, 0.06, 176.0, colTerra, { groundY: 0.32 });
    mbTrack.addBox(9.8, 0.34, 0, 2.8, 0.06, 176.0, colJade, { groundY: 0.32 });
    // Painted metric 100 m runner distance stripes & directional arrows
    for (let z = -80; z <= 80; z += 10.0) {
      mbTrack.addBox(6.6, 0.375, z, 2.4, 0.015, 0.24, colIvory, { groundY: 0.34 });
      mbTrack.addBox(9.8, 0.375, z, 0.18, 0.015, 2.8, colIvory, { groundY: 0.34 });
    }
    // Protective low reflective bollards separating Av. Patria traffic from runners
    for (let z = -84; z <= 84; z += 6.0) {
      mbTrack.addCylinder(4.85, 0.32, z, 0.09, 0.08, 0.85, 8, colAsphalt, { groundY: 0.32 });
      mbTrack.addCylinder(4.85, 0.96, z, 0.092, 0.092, 0.14, 8, colAmber, { groundY: 0.8 });
    }

    childNodes.push(scene.addNode({ name: "Linear_Cycle_And_Jog_Track", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Forest_Stone_Perimeter_Wall (Stone-faced Bosque Los Colomos perimeter wall!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Forest_Stone_Perimeter_Wall");
    const mbStone = grp.addPrimitive(matStone, "colomos_stone_wall_piers");
    const mbIron = grp.addPrimitive(matRoad, "forest_perimeter_wrought_grilles");

    // Dressed volcanic-stone dwarf perimeter wall + rhythmic stone pilasters + wrought-iron view grilles at X = +12.4 m!
    mbStone.addBox(12.4, 0.92, 0, 0.62, 1.24, 176.0, colStoneWall, { groundY: 0.32 });
    for (let z = -84; z <= 84; z += 8.0) {
      mbStone.addBox(12.4, 1.56, z, 1.05, 2.52, 1.05, colCantera, { groundY: 0.32 });
      mbStone.addBox(12.4, 2.92, z, 1.22, 0.20, 1.22, colIvory, { groundY: 2.5 });
      if (z < 84) {
        // Horizontal iron rails & 10 vertical bars opening views into Bosque Los Colomos pines!
        mbIron.addTube([[12.4, 2.58, z + 0.5], [12.4, 2.58, z + 7.5]], 0.04, 6, colAsphalt, { groundY: 1.5 });
        for (let p = 1; p <= 10; p++) {
          mbIron.addCylinder(12.4, 1.52, z + (8.0 * p) / 11, 0.020, 0.020, 1.15, 5, colAsphalt, { groundY: 1.5 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Forest_Stone_Perimeter_Wall", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Colomos_Pine_Canopy_Edge (Lush soaring Bosque Los Colomos pine/eucalyptus edge!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Colomos_Pine_Canopy_Edge");
    const mbForest = grp.addPrimitive(matForest, "colomos_pines_and_eucalyptus");

    // Dense scenic towering Bosque Los Colomos canopy rising 14–18.8 m along the entire +X forest border (38 trees!)
    for (let i = 0; i < 13; i++) {
      const tz = -82.0 + i * 13.6;
      mbForest.addTreeCluster(16.2, 0.32, tz, 3, 3.6, 14.6 + (i % 3) * 1.4, colStoneWall, i % 2 === 0 ? colPine : colJade, {
        seed: 2300 + i * 37,
        canopyLatSegs: 9,
        canopyLonSegs: 11,
      });
    }

    childNodes.push(scene.addNode({ name: "Colomos_Pine_Canopy_Edge", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Opposite_Residential_Row (Contemporary Colomos Providencia residential row!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Opposite_Residential_Row");
    const mbStone = grp.addPrimitive(matStone, "residential_stucco_volumes");
    const mbWood = grp.addPrimitive(matTimber, "residential_wood_louvers");
    const mbGlow = grp.addPrimitive(matGlow, "residential_warm_windows");

    // 5 Contemporary Zapopan/Providencia residential condo buildings opposite the forest (-X = -15.5 m)
    const bldgs = [
      { z: -68, len: 30, h: 13.5, col: colIvory },
      { z: -34, len: 32, h: 16.8, col: colCantera },
      { z: 0, len: 30, h: 12.2, col: colIvory },
      { z: 34, len: 32, h: 17.5, col: colCantera },
      { z: 68, len: 30, h: 14.0, col: colIvory },
    ];
    for (const b of bldgs) {
      mbStone.addBox(-15.5, 0.32 + b.h * 0.5, b.z, 8.6, b.h, b.len, b.col, { groundY: 0.32 });
      mbStone.addCorniceProfile(-15.5, 0.32 + b.h - 0.3, b.z, 0, 0.65, null, colIvory, {
        wrapRect: [9.0, b.len + 0.4],
        height: 0.70,
        groundY: b.h,
      });
      // Cantilevered contemporary balconies, hardwood louvers & warm apartment glazing
      const floors = Math.floor(b.h / 3.6);
      for (let f = 1; f < floors; f++) {
        const fy = 0.32 + f * 3.6;
        mbStone.addBox(-10.8, fy, b.z, 1.4, 0.28, b.len - 2.0, colIvory, { groundY: fy });
        for (let w = -2; w <= 2; w++) {
          mbGlow.addBox(-11.12, fy + 1.6, b.z + w * 4.8, 0.14, 2.2, 3.0, shadeColor(colAmber, 0.62), { groundY: fy, aoStrength: 0.08 });
          mbWood.addBox(-10.3, fy + 1.6, b.z + w * 4.8 + 1.8, 0.24, 2.6, 0.65, colWood, { groundY: fy });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Opposite_Residential_Row", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Timber_Rest_Decks (Stepped hardwood runner rest decks & benches!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Timber_Rest_Decks");
    const mbWood = grp.addPrimitive(matTimber, "timber_rest_decks_benches");
    const mbSteel = grp.addPrimitive(matRoad, "deck_frames_and_bike_racks");

    for (const dz of [-54, -18, 18, 54]) {
      // Raised slatted hardwood deck tucked beside the cycleway (+11.2..+14.2 m)
      for (let s = 0; s < 10; s++) {
        mbWood.addBox(12.2, 0.44, dz - 4.5 + s * 1.0, 2.8, 0.08, 0.85, s % 2 === 0 ? colWood : colStoneWall, { groundY: 0.32 });
      }
      // Curved timber runner bench + steel U-shaped bicycle parking hoops
      mbWood.addBox(11.6, 0.84, dz, 0.62, 0.10, 3.8, colWood, { groundY: 0.44 });
      for (const rz of [-3.2, -2.4, 2.4, 3.2]) {
        mbSteel.addTube([[11.6, 0.44, dz + rz], [11.6, 1.15, dz + rz], [12.3, 1.15, dz + rz], [12.3, 0.44, dz + rz]], 0.032, 6, colAsphalt, {
          groundY: 0.44,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Timber_Rest_Decks", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Trailside_Kiosk_Pavilion (Drinking-fountain & hydration pavilion!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Trailside_Kiosk_Pavilion");
    const mbWood = grp.addPrimitive(matTimber, "hydration_kiosk_timber_roof");
    const mbStone = grp.addPrimitive(matStone, "drinking_fountain_pedestals");
    const mbSteel = grp.addPrimitive(matRoad, "kiosk_steel_frame");

    for (const kz of [-36, 36]) {
      const kx = 12.2;
      for (const [cx, cz] of [[kx - 1.2, kz - 2.4], [kx + 1.2, kz - 2.4], [kx + 1.2, kz + 2.4], [kx - 1.2, kz + 2.4]]) {
        mbSteel.addCylinder(cx, 0.32, cz, 0.08, 0.075, 3.2, 8, colAsphalt, { groundY: 0.32 });
      }
      mbWood.addBox(kx, 3.58, kz, 3.2, 0.24, 5.8, colWood, { groundY: 3.2 });
      // Hydration counter & twin stainless runner drinking fountains (bebederos)
      mbStone.addBox(kx, 0.82, kz, 1.2, 0.96, 2.8, colCantera, { groundY: 0.32 });
      mbStone.addCylinder(kx - 0.85, 0.32, kz - 1.6, 0.22, 0.26, 0.95, 14, colCantera, { groundY: 0.32 });
      mbStone.addCylinder(kx - 0.85, 0.32, kz + 1.6, 0.22, 0.26, 0.72, 14, colCantera, { groundY: 0.32 });
    }

    childNodes.push(scene.addNode({ name: "Trailside_Kiosk_Pavilion", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Trail_Luminaires (32 Contemporary warm trail & parkway lamps!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Trail_Luminaires");
    const mbSteel = grp.addPrimitive(matRoad, "trail_lamp_masts");
    const mbGlow = grp.addPrimitive(matGlow, "trail_warm_amber_heads");

    for (let z = -84; z <= 84; z += 12) {
      // Jogging trail warm architectural lamp post (+8.2 m between runner track & cycleway)
      mbSteel.addCylinder(8.2, 0.32, z, 0.09, 0.065, 4.2, 10, colAsphalt, { groundY: 0.32 });
      mbGlow.addBox(8.2, 4.55, z, 0.65, 0.14, 0.28, colAmber, { groundY: 4.0, aoStrength: 0.04 });
      // Opposite West sidewalk boulevard streetlamp (-6.8 m)
      mbSteel.addCylinder(-6.8, 0.32, z + 6.0, 0.11, 0.08, 6.2, 10, colAsphalt, { groundY: 0.32 });
      mbGlow.addBox(-5.8, 6.45, z + 6.0, 0.95, 0.14, 0.32, colAmber, { groundY: 6.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Warm_Trail_Luminaires", mesh: grp.index }));
  }

  scene.addNode({
    name: "AvPatriaEdge_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "C23",
      corridor: "Av. Patria Scenic Edge — Bosque Los Colomos, Zapopan",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "C23",
    title: "Av. Patria Borde Escénico Bosque Los Colomos",
    category: "corridor",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "C23_av_patria_colomos_edge_corridor.glb",
    builderScript: "build_C23.mjs",
    lat: 20.7034,
    lon: -103.4006,
    catedralOffsetM: [-5520.5, 0.0, -2953.9],
    yawDeg: 45.0,
    dimensionsM: { widthX: 40.0, heightY: 19.0, depthZ: 180.0 },
    uiAccentHex: "#2D6A4F",
    parts: [
      "AvPatriaEdge_Root",
      "Parkway_Roadway_And_Curbs",
      "Linear_Cycle_And_Jog_Track",
      "Forest_Stone_Perimeter_Wall",
      "Colomos_Pine_Canopy_Edge",
      "Opposite_Residential_Row",
      "Timber_Rest_Decks",
      "Trailside_Kiosk_Pavilion",
      "Warm_Trail_Luminaires",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C23_av_patria_colomos_edge_corridor.glb:", JSON.stringify(stats));
}

buildAvPatriaColomosEdge();
