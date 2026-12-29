#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L16 — Glorieta Niños Héroes / Chapultepec Sur
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Monumental Roundabout, Av. Chapultepec & Niños Héroes, Guadalajara):
 *   - Roundabout_Curb_And_Lawn: Circular 62 m diameter cantera traffic curb (Y = 0.000 m),
 *     mounded radial turf parterres, ornamental flowering shrub rings, & 12 garden palms/laurels
 *   - Stepped_Stone_Podium: Monumental 6-tier stepped circular & octagonal carved cantera podium
 *     rising to Y = 5.4 m with axial ceremonial staircases & sculpted corner plinths
 *   - Tall_Fluted_Obelisk_Shaft: Soaring 41.5 m fluted neoclassical commemorative column/obelisk
 *     with Attic base moldings, 24 deep vertical flutes, carved capital drum, & stepped finial
 *   - Bronze_Crest_And_Reliefs: 6 Commemorative bronze Niños Héroes sculptural bas-relief plaques,
 *     winged bronze Patria crest sculpture facing North (+Chapultepec), laurel wreaths & flaming urns
 *   - Radial_Walkways_And_Bollards: 6 Radial flagstone walkways, concentric promenade ring,
 *     36 perimeter protective stone bollards & 12 warm architectural uplight flood fixtures
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L16_glorieta_ninos_heroes_chapu.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildGlorietaNinosHeroes() {
  const scene = new GltfSceneBuilder("L16_Glorieta_Ninos_Heroes_Chapu");

  const matCantera = scene.addMaterial("Cantera_Monumento_NinosHeroes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matStoneDark = scene.addMaterial("Piedra_Guarnicion_Glorieta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.86,
  });
  const matBronze = scene.addMaterial("Bronce_Relieves_Heroes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.30,
  });
  const matLawn = scene.addMaterial("Cesped_Parterres_Glorieta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.88,
  });
  const matIron = scene.addMaterial("Hierro_Bolardos_Glorieta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.70,
    roughnessFactor: 0.42,
  });
  const matGlow = scene.addMaterial("Reflectores_Ambar_Obelisco", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCanteraLight = hexToLinear("#D9C5A8");
  const colCanteraWarm = hexToLinear("#B89B74");
  const colDark = hexToLinear("#2E2B28");
  const colBronzeDark = hexToLinear("#8A6F4E");
  const colLawn = hexToLinear("#4F6B4E");
  const colGold = hexToLinear("#E6B462");
  const colLawnBright = hexToLinear("#60825C");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Roundabout_Curb_And_Lawn (r = 30.8 m, grounded strictly at Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Roundabout_Curb_And_Lawn");
    const mbStone = grp.addPrimitive(matStoneDark, "roundabout_outer_curb");
    const mbLawn = grp.addPrimitive(matLawn, "roundabout_turf_parterres");

    // Outer dressed granite traffic curb ring resting strictly at Y = 0.000 m
    mbStone.addLathe(
      0, 0.0, 0,
      [[29.6, 0.0], [30.8, 0.0], [30.8, 0.28], [30.65, 0.34], [29.6, 0.34], [29.6, 0.0]],
      64,
      colCanteraWarm,
      { groundY: 0.0, aoStrength: 0.30 }
    );
    // Gently mounded emerald roundabout turf lawn (r = 0..29.7 m)
    mbLawn.addLathe(
      0, 0.0, 0,
      [[0.0, 0.0], [29.7, 0.0], [29.7, 0.30], [24.0, 0.62], [16.5, 0.72], [12.0, 0.56], [0.0, 0.45]],
      64,
      colLawn,
      { groundY: 0.0, aoStrength: 0.24 }
    );

    // 12 Sculpted cypress/laurel accent trees & curved parterre hedges across the 6 radial lawn wedges
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12 + Math.PI / 12;
      const r = k % 2 === 0 ? 22.8 : 19.2;
      const tx = r * Math.cos(a), tz = r * Math.sin(a);
      mbStone.addCylinder(tx, 0.45, tz, 0.26, 0.16, 2.4, 8, colDark, { groundY: 0.45 });
      mbLawn.addSphere(tx, 3.8, tz, 1.85, 2.45, 1.85, 7, 10, k % 2 === 0 ? colLawnBright : colLawn, { groundY: 0.45, aoStrength: 0.22 });
      mbLawn.addSphere(tx, 5.6, tz, 1.35, 1.65, 1.35, 6, 8, colLawnBright, { groundY: 0.45, aoStrength: 0.18 });
    }
    // 24 Low trimmed boxwood parterre spheres bordering the inner plaza ring
    for (let k = 0; k < 24; k++) {
      const a = (TAU * k) / 24;
      mbLawn.addSphere(15.2 * Math.cos(a), 0.92, 15.2 * Math.sin(a), 0.78, 0.46, 0.78, 5, 8, colLawnBright, { groundY: 0.5 });
    }

    childNodes.push(scene.addNode({ name: "Roundabout_Curb_And_Lawn", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Stepped_Stone_Podium (Monumental 6-tier podium + octagonal drum pedestal)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stepped_Stone_Podium");
    const mbStone = grp.addPrimitive(matCantera, "monument_stepped_podium");

    // 6-tier monumental circular stepped stone base (r = 12.6 -> 8.2 m, Y = 0.40 -> 2.80 m)
    const stepsProf = [];
    for (let s = 0; s < 6; s++) {
      const r = 12.6 - s * 0.76;
      const y0 = 0.40 + s * 0.40;
      const y1 = y0 + 0.40;
      stepsProf.push([r, y0], [r, y1]);
    }
    stepsProf.push([0.0, 2.80]);
    mbStone.addLathe(0, 0.0, 0, stepsProf, 48, colCanteraLight, { groundY: 0.40, aoStrength: 0.30 });

    // Heavy carved octagonal pedestal plinth supporting the obelisk shaft (Y = 2.80 -> 8.2 m)
    mbStone.addLathe(
      0, 2.80, 0,
      [
        [6.6, 0.0], [6.6, 0.65], [6.1, 0.75], [5.8, 1.15],
        [5.4, 1.25], [5.2, 4.45], [5.75, 4.75], [5.95, 5.15], [5.2, 5.45], [0.0, 5.45],
      ],
      8,
      colCanteraLight,
      { phase: Math.PI / 8, groundY: 2.80, aoStrength: 0.28 }
    );

    // 6 Projecting heroic commemorative buttress piers radiating from podium (honoring the 6 Niños Héroes!)
    for (let k = 0; k < 6; k++) {
      const a = (TAU * k) / 6;
      const px = 6.2 * Math.cos(a), pz = 6.2 * Math.sin(a);
      mbStone.addBox(px, 4.85, pz, 2.4, 4.2, 1.85, colCanteraWarm, { yaw: -a, groundY: 2.80, aoStrength: 0.30 });
      mbStone.addBox(px, 7.15, pz, 2.75, 0.42, 2.2, colCanteraLight, { yaw: -a, groundY: 2.80 });
    }

    childNodes.push(scene.addNode({ name: "Stepped_Stone_Podium", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Tall_Fluted_Obelisk_Shaft (Soaring 41.5 m fluted commemorative shaft!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tall_Fluted_Obelisk_Shaft");
    const mbStone = grp.addPrimitive(matCantera, "fluted_obelisk_column");

    const baseY = 8.20;
    // Classical stepped Attic torus & scotia column base (Y = 8.20 -> 10.6 m)
    mbStone.addLathe(
      0, baseY, 0,
      [[4.2, 0.0], [4.2, 0.55], [3.85, 0.85], [3.55, 1.35], [3.75, 1.85], [3.35, 2.40]],
      36,
      colCanteraLight,
      { groundY: baseY, aoStrength: 0.26 }
    );

    // Monumental 24-flute tapered neoclassical column/obelisk shaft (Y = 10.6 -> 37.6 m!)
    mbStone.addCylinder(0, baseY + 2.40, 0, 3.25, 2.35, 27.0, 48, colCanteraLight, {
      flutes: 24,
      fluteDepth: 0.075,
      rings: 8,
      entasis: 0.14,
      capTop: false,
      capBottom: false,
      groundY: baseY,
      aoStrength: 0.28,
    });

    // Sculpted circular entablature rings & stepped commemorative capital crown (Y = 37.6 -> 41.8 m)
    mbStone.addLathe(
      0, baseY + 29.4, 0,
      [
        [2.35, 0.0], [2.75, 0.35], [2.45, 0.72], [3.15, 1.35],
        [3.35, 1.85], [2.95, 2.25], [2.15, 2.75], [1.45, 3.35], [0.0, 3.85],
      ],
      36,
      colCanteraLight,
      { groundY: 36.0, aoStrength: 0.20 }
    );

    // 4 Carved stone necking collar bands dividing the shaft cleanly into monumental drums
    for (const ry of [17.5, 24.5, 31.5]) {
      mbStone.addRing(0, ry, 0, 2.45, 3.22 - (ry - 10) * 0.028, 0.42, 36, colCanteraWarm, { groundY: ry });
    }

    childNodes.push(scene.addNode({ name: "Tall_Fluted_Obelisk_Shaft", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Bronze_Crest_And_Reliefs (6 Hero plaques, bronze Patria crest & urns)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Bronze_Crest_And_Reliefs");
    const mbBronze = grp.addPrimitive(matBronze, "bronze_crest_medallions_urns");

    // 6 Sculpted bronze hero relief medallions & ceremonial flaming bronze urns on the 6 podium piers
    for (let k = 0; k < 6; k++) {
      const a = (TAU * k) / 6;
      const rx = 7.45 * Math.cos(a), rz = 7.45 * Math.sin(a);
      // Framed bronze hero relief plaque on front of each buttress pier
      mbBronze.addBox(rx, 5.15, rz, 0.18, 1.95, 1.25, colBronzeDark, { yaw: -a, groundY: 2.8 });
      mbBronze.addSphere(rx + 0.10 * Math.cos(a), 5.35, rz + 0.10 * Math.sin(a), 0.38, 0.46, 0.38, 7, 10, colGold, { groundY: 2.8 });

      // Sculpted ceremonial bronze torch urn atop each of the 6 hero piers (Y = 7.36 -> 9.65 m)
      const ux = 6.2 * Math.cos(a), uz = 6.2 * Math.sin(a);
      mbBronze.addLathe(
        ux, 7.36, uz,
        [[0.55, 0.0], [0.35, 0.32], [0.72, 0.85], [0.64, 1.38], [0.38, 1.72], [0.46, 1.98], [0.10, 2.28]],
        16,
        colBronzeDark,
        { groundY: 7.0 }
      );
    }

    // Heroic Bronze Winged Patria / Eagle Crest Sculpture facing North (-Z toward Av. Chapultepec) at Y = 11.2 m
    mbBronze.addBox(0, 11.2, -3.55, 2.4, 3.6, 0.85, colBronzeDark, { groundY: 8.2 });
    mbBronze.addSphere(0, 13.35, -3.65, 0.52, 0.62, 0.52, 8, 10, colGold, { groundY: 8.2 });
    // Sweeping bronze wings framing crest
    for (const sx of [-1, 1]) {
      mbBronze.addTube(
        [[sx * 0.65, 11.8, -3.65], [sx * 2.25, 13.8, -3.35], [sx * 3.45, 12.6, -2.85]],
        0.34,
        7,
        colGold,
        { groundY: 8.2 }
      );
    }

    // Golden bronze laurel crown wreath & summit finial orb crowning obelisk at Y = 41.2..42.1 m
    const wreathPts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 24;
      wreathPts.push([2.75 * Math.cos(a), 38.6, 2.75 * Math.sin(a)]);
    }
    mbBronze.addTube(wreathPts, 0.24, 6, colGold, { groundY: 36.0 });
    mbBronze.addSphere(0, 41.75, 0, 0.52, 0.52, 0.52, 8, 12, colGold, { groundY: 38.0 });

    childNodes.push(scene.addNode({ name: "Bronze_Crest_And_Reliefs", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Radial_Walkways_And_Bollards (6 radial paths, 36 bollards & 12 uplights)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Radial_Walkways_And_Bollards");
    const mbStone = grp.addPrimitive(matStoneDark, "radial_flagstone_walkways");
    const mbIron = grp.addPrimitive(matIron, "perimeter_iron_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "obelisk_warm_uplights");

    // Concentric outer pedestrian stroll ring (r = 25.8..29.4 m) & inner plaza ring (r = 12.6..14.8 m)
    mbStone.addRing(0, 0.30, 0, 25.8, 29.5, 0.12, 64, colCanteraLight, { groundY: 0.0 });
    mbStone.addRing(0, 0.42, 0, 12.5, 14.9, 0.14, 48, colCanteraWarm, { groundY: 0.0 });

    // 6 Radial flagstone ceremonial promenade walkways linking perimeter ring to central podium
    for (let k = 0; k < 6; k++) {
      const a = (TAU * k) / 6;
      const rMid = 20.2;
      mbStone.addBox(rMid * Math.cos(a), 0.52, rMid * Math.sin(a), 14.2, 0.24, 3.2, colCanteraLight, {
        yaw: -a,
        groundY: 0.0,
        aoStrength: 0.22,
      });
    }

    // 36 Protective cast-iron bollards with golden cap rings encircling the roundabout perimeter
    for (let k = 0; k < 36; k++) {
      const a = (TAU * k) / 36;
      const bx = 29.2 * Math.cos(a), bz = 29.2 * Math.sin(a);
      mbIron.addLathe(bx, 0.34, bz, [[0.14, 0.0], [0.14, 0.14], [0.10, 0.88], [0.13, 0.96], [0.02, 1.08]], 8, colDark, {
        groundY: 0.34,
      });
    }

    // 12 Warm architectural uplight fixtures ringing the podium to illuminate the fluted obelisk
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12 + 0.12;
      const ux = 13.8 * Math.cos(a), uz = 13.8 * Math.sin(a);
      mbIron.addBox(ux, 0.72, uz, 0.65, 0.38, 0.52, colDark, { yaw: -a, groundY: 0.56 });
      mbGlow.addCylinder(ux, 0.92, uz, 0.22, 0.24, 0.10, 8, colGold, { groundY: 0.56, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Radial_Walkways_And_Bollards", mesh: grp.index }));
  }

  scene.addNode({
    name: "NinosHeroes_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L16",
      location: "Av. Chapultepec & Niños Héroes, Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L16",
    title: "Glorieta Niños Héroes / Chapultepec Sur",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L16_glorieta_ninos_heroes_chapu.glb",
    builderScript: "build_L16.mjs",
    lat: 20.6669,
    lon: -103.3686,
    catedralOffsetM: [-2193.7, 0.0, 1087.2],
    yawDeg: 0.0,
    dimensionsM: { widthX: 62.0, heightY: 42.0, depthZ: 62.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "NinosHeroes_Root",
      "Roundabout_Curb_And_Lawn",
      "Stepped_Stone_Podium",
      "Tall_Fluted_Obelisk_Shaft",
      "Bronze_Crest_And_Reliefs",
      "Radial_Walkways_And_Bollards",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L16_glorieta_ninos_heroes_chapu.glb:", JSON.stringify(stats));
}

buildGlorietaNinosHeroes();
