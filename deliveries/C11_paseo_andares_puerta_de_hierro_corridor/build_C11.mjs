#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C11 — Paseo Andares & Puerta de Hierro Boulevard Corporativo
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C11_paseo_andares_puerta_de_hierro_corridor.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildAndaresBoulevard() {
  const scene = new GltfSceneBuilder("C11_Paseo_Andares_Puerta_De_Hierro_Corridor");

  const matTrav = scene.addMaterial("Travertino_PuertaDeHierro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.70,
  });
  const matBasalt = scene.addMaterial("Basalto_Boulevard_Andares", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.80,
  });
  const matBronze = scene.addMaterial("Bronce_Cepillado_Andares", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.26,
  });
  const matGlass = scene.addMaterial("Cristal_Corporativo_Andares", {
    baseColorFactor: [0.34, 0.32, 0.30, 1],
    metallicFactor: 0.30,
    roughnessFactor: 0.10,
  });
  const matFoliage = scene.addMaterial("Palmas_Olivos_Andares", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matWater = scene.addMaterial("Espejo_Agua_Boulevard", {
    baseColorFactor: [0.46, 0.68, 0.60, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.08,
  });
  const matGlow = scene.addMaterial("Uplights_VIP_Ambar", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colIvory = hexToLinear("#EAE0D2");
  const colCharcoal = hexToLinear("#2C2825");
  const colGold = hexToLinear("#D8914E");
  const colStoneMid = hexToLinear("#8A7B6A");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: widthX = 46 m (-23..+23), heightY = 34 m, depthZ = 190 m (-95..+95)

  // -------------------------------------------------------------------------
  // 1. Travertine_Boulevard_Deck (46 x 188 m grounded luxury boulevard, Y = 0)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Travertine_Boulevard_Deck");
    const mbBasalt = grp.addPrimitive(matBasalt, "boulevard_asphalt_bed");
    const mbTrav = grp.addPrimitive(matTrav, "boulevard_travertine_promenades");

    mbBasalt.addBox(0, 0.10, 0, 46.0, 0.20, 188.0, colCharcoal, { groundY: 0.0, aoStrength: 0.26 });
    // Central manicured median island (X = -2.8..+2.8 m) + wide West & East travertine luxury promenades
    mbTrav.addBox(0, 0.28, 0, 5.6, 0.36, 178.0, colIvory, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      mbTrav.addBox(sx * 16.5, 0.34, 0, 13.0, 0.48, 188.0, colIvory, { groundY: 0.0 });
      for (let z = -88; z <= 88; z += 8.0) {
        mbBasalt.addBox(sx * 12.2, 0.59, z, 3.6, 0.03, 0.45, colStoneMid, { groundY: 0.58 });
      }
    }

    childNodes.push(scene.addNode({ name: "Travertine_Boulevard_Deck", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. West_Corporate_Podium_Block (33.5 m brushed-bronze corporate podiums!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("West_Corporate_Podium_Block");
    const mbTrav = grp.addPrimitive(matTrav, "west_corporate_travertine");
    const mbGlass = grp.addPrimitive(matGlass, "west_corporate_curtainwall");
    const mbBronze = grp.addPrimitive(matBronze, "west_corporate_bronze_fins");

    // 3 Monumental terraced Puerta de Hierro corporate podium blocks along West edge (-X = -18.5 m)
    const blocks = [
      { z: -58, len: 52, h: 32.8 },
      { z: 0, len: 54, h: 26.5 },
      { z: 58, len: 50, h: 33.4 },
    ];
    for (const b of blocks) {
      mbGlass.addBox(-18.8, 0.58 + b.h * 0.5, b.z, 7.6, b.h, b.len - 1.6, colCharcoal, { groundY: 0.58 });
      // Stepped cantilevered ivory travertine floor slab bands every 4.2 m
      const floors = Math.floor(b.h / 4.2);
      for (let f = 1; f <= floors; f++) {
        mbTrav.addBox(-18.2, 0.58 + f * 4.2, b.z, 8.8, 0.55, b.len, colIvory, { groundY: 0.58 });
      }
      // Rhythmic vertical brushed-bronze architectural sun-shading fins along full height facing boulevard!
      const nFins = Math.floor(b.len / 2.6);
      for (let i = 0; i <= nFins; i++) {
        const fz = b.z - b.len * 0.5 + (b.len * i) / nFins;
        mbBronze.addBox(-13.7, 0.58 + b.h * 0.5, fz, 0.65, b.h, 0.22, colGold, { groundY: 0.58 });
      }
    }

    childNodes.push(scene.addNode({ name: "West_Corporate_Podium_Block", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. East_Luxury_Promenade_Block (Open-air Paseo Andares flagship boutiques!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("East_Luxury_Promenade_Block");
    const mbTrav = grp.addPrimitive(matTrav, "east_luxury_retail_blocks");
    const mbGlass = grp.addPrimitive(matGlass, "east_boutique_glazing");
    const mbBronze = grp.addPrimitive(matBronze, "east_bronze_arcades");
    const mbGlow = grp.addPrimitive(matGlow, "east_boutique_warm_showcases");

    // 3 Stepped 2-story & 3-story open-air luxury retail pavilions lining East boulevard (+X = +18.5 m)
    for (const [bz, blen, bh] of [[-58, 50, 14.5], [0, 56, 17.5], [58, 50, 14.5]]) {
      mbTrav.addBox(18.8, 0.58 + bh * 0.5, bz, 7.8, bh, blen, colIvory, { groundY: 0.58 });
      mbTrav.addArcadeRow(14.55, 0.58, bz, Math.floor(blen / 5.4), 5.2, 6.4, 1.25, 0.65, colIvory, {
        yaw: -Math.PI * 0.5,
        segs: 14,
        groundY: 0.58,
      });
      mbTrav.addCorniceProfile(18.8, 0.58 + bh - 0.3, bz, 0, 0.85, null, colIvory, { wrapRect: [8.4, blen + 0.6], height: 0.92, groundY: bh });
      const bays = Math.floor(blen / 6.0);
      for (let i = 0; i < bays; i++) {
        const fz = bz - blen * 0.5 + (i + 0.5) * (blen / bays);
        mbGlass.addBox(14.7, 4.4, fz, 0.24, 6.8, 4.8, colCharcoal, { groundY: 0.58 });
        mbGlow.addBox(14.9, 4.4, fz, 0.14, 5.6, 4.0, shadeColor(colAmber, 0.62), { groundY: 0.58, aoStrength: 0.08 });
        mbBronze.addBox(14.55, 0.58 + bh * 0.5, fz - 2.6, 0.48, bh, 0.42, colGold, { groundY: 0.58 });
      }
    }

    childNodes.push(scene.addNode({ name: "East_Luxury_Promenade_Block", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Cantilevered_Timber_Canopies (Sweeping slatted Andares shade canopies!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cantilevered_Timber_Canopies");
    const mbBronze = grp.addPrimitive(matBronze, "cantilevered_timber_louvers");
    const mbSteel = grp.addPrimitive(matBasalt, "canopy_steel_columns");

    // 3 Sweeping cantilevered slatted hardwood-and-steel luxury promenade canopies along East & West walkways!
    for (const cz of [-58, 0, 58]) {
      for (const sx of [-1, 1]) {
        const cx = sx * 12.2;
        for (let z = cz - 20; z <= cz + 20; z += 5.0) {
          mbSteel.addCylinder(cx, 0.58, z, 0.20, 0.17, 5.6, 10, colCharcoal, { groundY: 0.58 });
          mbSteel.addTube([[cx, 6.1, z], [cx - sx * 2.2, 6.45, z]], 0.12, 6, colCharcoal, { groundY: 5.5 });
        }
        // Dense rhythmic cantilevered timber shading slats
        for (let s = 0; s < 24; s++) {
          const sz = cz - 21.0 + (42.0 * s) / 23;
          mbBronze.addBox(cx - sx * 0.85, 6.42, sz, 4.2, 0.16, 0.28, s % 2 === 0 ? colGold : colStoneMid, { groundY: 6.0 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Cantilevered_Timber_Canopies", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Linear_Reflecting_Basins (Black-basalt luxury reflecting water channels!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Linear_Reflecting_Basins");
    const mbBasalt = grp.addPrimitive(matBasalt, "reflecting_basin_curbs");
    const mbWater = grp.addPrimitive(matWater, "reflecting_water_mirrors");
    const mbBronze = grp.addPrimitive(matBronze, "reflecting_basin_jets");

    // 4 Sleek linear black-basalt reflecting pools with vertical laminar water jets along East luxury promenade!
    for (const pz of [-42, -16, 16, 42]) {
      mbBasalt.addBox(12.2, 0.78, pz, 2.8, 0.42, 18.0, colCharcoal, { groundY: 0.58 });
      mbWater.addBox(12.2, 0.94, pz, 2.2, 0.08, 17.4, colJade, { groundY: 0.58 });
      for (let j = -3; j <= 3; j++) {
        mbBronze.addCylinder(12.2, 0.94, pz + j * 2.4, 0.08, 0.05, 0.14, 10, colGold, { groundY: 0.9 });
        mbWater.addLathe(12.2, 1.06, pz + j * 2.4, [[0.04, 0.0], [0.06, 0.8], [0.09, 1.25], [0.0, 1.45]], 10, colIvory, { groundY: 1.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Linear_Reflecting_Basins", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Manicured_Palm_Median (Lush Puerta de Hierro palm & olive median!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Manicured_Palm_Median");
    const mbTrunk = grp.addPrimitive(matTrav, "median_palm_trunks");
    const mbLeaf = grp.addPrimitive(matFoliage, "median_palms_and_olives");

    // 19 Sculpted tall royal boulevard palms + lush clipped olive tree groves lining the 180 m Puerta de Hierro corridor!
    for (let i = 0; i < 19; i++) {
      const pz = -86.0 + i * 9.5;
      if (Math.abs(pz) < 6.0) continue;
      const h = 8.4 + (i % 3) * 1.1;
      mbTrunk.addCylinder(0, 0.46, pz, 0.30, 0.18, h, 12, colStoneMid, { rings: 5, groundY: 0.46 });
      for (let f = 0; f < 12; f++) {
        const a = (TAU * f) / 12 + i * 0.4;
        mbLeaf.addTube(
          [[0, 0.46 + h, pz], [1.35 * Math.cos(a), 1.45 + h, pz + 1.35 * Math.sin(a)], [2.75 * Math.cos(a), 0.15 + h, pz + 2.75 * Math.sin(a)]],
          0.16,
          7,
          colJade,
          { groundY: 0.5 }
        );
      }
      mbLeaf.addBox(0, 0.72, pz + 4.75, 3.2, 0.52, 4.6, shadeColor(colJade, 1.12), { groundY: 0.46 });
    }
    // Lush sculpted Puerta de Hierro olive & laurel promenade groves flanking both boulevard walkways
    for (const [gx, gz, sd] of [
      [-11.5, -82.0, 1101], [11.5, -82.0, 1102], [-11.5, -28.0, 1103], [11.5, -28.0, 1104],
      [-11.5, 28.0, 1105], [11.5, 28.0, 1106], [-11.5, 82.0, 1107], [11.5, 82.0, 1108],
    ]) {
      mbLeaf.addTreeCluster(gx, 0.58, gz, 3, 4.2, 7.8, colCharcoal, colJade, { seed: sd, planter: true, canopyLatSegs: 8, canopyLonSegs: 10 });
    }

    childNodes.push(scene.addNode({ name: "Manicured_Palm_Median", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Warm_Bollard_Lighting (48 Warm architectural bollards & double mast lamps!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Bollard_Lighting");
    const mbDark = grp.addPrimitive(matBasalt, "boulevard_bollards_and_masts");
    const mbGlow = grp.addPrimitive(matGlow, "boulevard_warm_amber_leds");

    for (let z = -84; z <= 84; z += 12) {
      // Central median contemporary double-arm LED boulevard streetlamp
      mbDark.addCylinder(0, 0.46, z + 3.0, 0.14, 0.10, 6.8, 10, colCharcoal, { groundY: 0.46 });
      for (const sx of [-1, 1]) {
        mbDark.addTube([[0, 7.1, z + 3.0], [sx * 1.85, 7.45, z + 3.0]], 0.06, 6, colCharcoal, { groundY: 6.5 });
        mbGlow.addBox(sx * 1.95, 7.36, z + 3.0, 0.65, 0.12, 0.34, colAmber, { groundY: 6.5, aoStrength: 0.04 });
        // Sidewalk architectural bronze light bollards
        mbDark.addCylinder(sx * 10.4, 0.58, z, 0.13, 0.11, 1.05, 10, colCharcoal, { groundY: 0.58 });
        mbGlow.addCylinder(sx * 10.4, 1.44, z, 0.12, 0.12, 0.16, 10, colAmber, { groundY: 1.0, aoStrength: 0.04 });
      }
    }

    childNodes.push(scene.addNode({ name: "Warm_Bollard_Lighting", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Valet_Dropoff_Portico (Grand central VIP valet porte-cochère!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Valet_Dropoff_Portico");
    const mbBronze = grp.addPrimitive(matBronze, "valet_porte_cochere_canopy");
    const mbTrav = grp.addPrimitive(matTrav, "valet_podium_and_piers");
    const mbGlow = grp.addPrimitive(matGlow, "valet_warm_ceiling_glow");

    // Sculptural cantilevered brushed-bronze VIP Valet Porte-Cochère spanning the central Andares entry (Z = -10..+10 m)
    mbBronze.addBox(10.8, 6.45, 0, 9.6, 0.68, 22.0, colGold, { groundY: 6.0 });
    mbGlow.addBox(10.8, 6.06, 0, 8.2, 0.08, 20.0, colAmber, { groundY: 5.5, aoStrength: 0.04 });
    for (const pz of [-9.5, 9.5]) {
      mbTrav.addBox(6.6, 3.35, pz, 1.35, 5.6, 1.85, colIvory, { groundY: 0.58 });
    }
    // VIP Valet podium desk, sculptural bronze monument ring & red-velvet stanchion bollards
    mbTrav.addBox(11.4, 1.15, 0, 1.4, 1.15, 2.2, colCharcoal, { groundY: 0.58 });
    mbBronze.addBox(11.4, 1.75, 0, 1.5, 0.08, 2.3, colGold, { groundY: 1.0 });
    // Contemporary Puerta de Hierro twin interlocking bronze torus roundabout sculpture centered at Z = 0, X = 0
    const scPts = [];
    const scPts2 = [];
    for (let i = 0; i <= 36; i++) {
      const a = (TAU * i) / 36;
      scPts.push([0.6 * Math.sin(2 * a), 4.2 + 2.4 * Math.sin(a), 2.4 * Math.cos(a)]);
      scPts2.push([1.8 * Math.cos(a), 4.2 + 1.8 * Math.sin(a), 0.55 * Math.sin(2 * a)]);
    }
    mbBronze.addTube(scPts, 0.36, 14, colGold, { groundY: 1.0 });
    mbBronze.addTube(scPts2, 0.28, 12, colAmber, { groundY: 1.0 });
    mbTrav.addCylinder(0, 0.46, 0, 2.2, 1.9, 1.25, 24, colIvory, { groundY: 0.46 });
    // 16 Luxury valet stanchion bollards lining the porte-cochère curb
    for (let s = -7; s <= 7; s++) {
      mbBronze.addLathe(7.4, 0.58, s * 1.25, [[0.14, 0.0], [0.14, 0.06], [0.035, 0.12], [0.035, 0.92], [0.075, 1.02]], 10, colGold, {
        groundY: 0.58,
      });
    }

    childNodes.push(scene.addNode({ name: "Valet_Dropoff_Portico", mesh: grp.index }));
  }

  scene.addNode({
    name: "AndaresBoulevard_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "C11",
      corridor: "Paseo Andares & Puerta de Hierro Boulevard, Zapopan",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "C11",
    title: "Paseo Andares & Puerta de Hierro Boulevard Corporativo",
    category: "corridor",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "C11_paseo_andares_puerta_de_hierro_corridor.glb",
    builderScript: "build_C11.mjs",
    lat: 20.7092,
    lon: -103.4112,
    catedralOffsetM: [-6622.6, 0.0, -3596.0],
    yawDeg: 35.0,
    dimensionsM: { widthX: 46.0, heightY: 34.0, depthZ: 190.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "AndaresBoulevard_Root",
      "Travertine_Boulevard_Deck",
      "West_Corporate_Podium_Block",
      "East_Luxury_Promenade_Block",
      "Cantilevered_Timber_Canopies",
      "Linear_Reflecting_Basins",
      "Manicured_Palm_Median",
      "Warm_Bollard_Lighting",
      "Valet_Dropoff_Portico",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C11_paseo_andares_puerta_de_hierro_corridor.glb:", JSON.stringify(stats));
}

buildAndaresBoulevard();
