#!/usr/bin/env node
/**
 * Shard Builder: L07 — Puente Matute Remus (Guadalajara, Jalisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (2011 Cable-Stayed Bridge, Av. Lázaro Cárdenas & López Mateos):
 *   - Grounded reinforced concrete abutment & support piers resting cleanly on Y = 0.000 m
 *   - 258 m elevated 6-lane asphalt bridge deck (Y = 7.4 m) with trapezoidal box-girder
 *     spine, median barrier, concrete Jersey safety parapets & lane markings
 *   - Twin sweeping white sculptural diamond/inverted-Y arch pylons rising 47.5 m above
 *     ground (at z = ±48 m) with signature curved legs, upper cross-struts & crisp chamfers
 *   - Symmetrical fan arrays of tensioned galvanized steel stay cables (2 x 2 x 16 = 64 cables!)
 *     anchoring from pylon crowns down into deck anchorage blisters
 *   - Curved sculptural deck light poles & warm Curry-Orange/Amber OLED pylon LED strips
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L07_puente_matute_remus.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildMatuteRemus() {
  const scene = new GltfSceneBuilder("L07_Puente_Matute_Remus");

  const matConcreteWhite = scene.addMaterial("Concreto_Blanco_Pilonos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.56,
  });
  const matConcreteGray = scene.addMaterial("Concreto_Estructural_Pilas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matAsphalt = scene.addMaterial("Asfalto_Calzada_6Carriles", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matSteelCable = scene.addMaterial("Acero_Tirantes_Galvanizado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.28,
  });
  const matOrangeLed = scene.addMaterial("LED_Ambar_Naranja_Matute", {
    baseColorFactor: [1, 0.62, 0.22, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [1.0, 0.44, 0.06],
  });
  const matWarmBeacon = scene.addMaterial("Luminaria_Calida_Puente", {
    baseColorFactor: [1, 0.90, 0.66, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.64, 0.24],
  });

  const colWhite = hexToLinear("#E8E3DC");
  const colConcrete = hexToLinear("#C7C2BA");
  const colAsphalt = hexToLinear("#484542");
  const colDark = hexToLinear("#2C2927");
  const colOrange = hexToLinear("#FF6B00");
  const colGold = hexToLinear("#D8914E");

  const childNodes = [];
  const deckY = 7.4;

  // -------------------------------------------------------------------------
  // 1. Concrete_Foundation_Piers (Grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Concrete_Foundation_Piers");
    const mb = grp.addPrimitive(matConcreteGray, "foundation_piers_abutments");

    // End approach abutments at z = ±124 m (ramped concrete retaining walls grounded at Y = 0)
    for (const sz of [-1, 1]) {
      mb.addBox(0.0, 3.2, sz * 124.0, 27.6, 6.4, 9.6, colConcrete, { groundY: 0.0, aoStrength: 0.34 });
      // Wing walls
      for (const sx of [-1, 1]) {
        mb.addBox(sx * 14.2, 2.6, sz * 124.0, 1.2, 5.2, 11.4, shadeColor(colConcrete, 0.92), { groundY: 0.0, aoStrength: 0.34 });
      }
    }

    // Sculpted V-shaped / twin concrete support piers under approach spans (z = ±92, ±48)
    for (const pz of [-92.0, -48.0, 48.0, 92.0]) {
      // Heavy pedestal plinth grounded cleanly at Y = 0.000 m
      for (const sx of [-1, 1]) {
        const px = sx * (Math.abs(pz) === 48 ? 14.4 : 8.5);
        mb.addBox(px, 0.55, pz, 4.4, 1.10, 5.4, shadeColor(colConcrete, 0.88), { groundY: 0.0, aoStrength: 0.36 });
        mb.addCylinder(px, 1.10, pz, 1.55, 1.32, deckY - 1.9, 14, colConcrete, { groundY: 0.0, aoStrength: 0.32 });
      }
      // Transverse cap beam supporting deck girder
      mb.addBox(0.0, deckY - 0.95, pz, 28.6, 1.35, 3.2, colWhite, { groundY: 5.0, aoStrength: 0.28 });
    }

    childNodes.push(scene.addNode({ name: "Concrete_Foundation_Piers", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Elevated_Deck_And_Jersey_Barriers (258 m 6-lane deck + box girder)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Elevated_Deck_And_Jersey_Barriers");
    const mbConcrete = grp.addPrimitive(matConcreteWhite, "deck_girder_barriers");
    const mbAsphalt = grp.addPrimitive(matAsphalt, "deck_six_lane_asphalt");

    const lenZ = 256.0;
    // Aerodynamic lower concrete box-girder spine under the deck (Y = 5.9 -> 7.1 m)
    mbConcrete.addBox(0.0, 6.45, 0.0, 21.8, 1.15, lenZ, colConcrete, { groundY: 5.5, aoStrength: 0.30 });
    // Main cantilevered bridge deck slab (width 28.4 m, Y = 7.02 -> 7.52 m)
    mbConcrete.addBox(0.0, 7.27, 0.0, 28.6, 0.50, lenZ, colWhite, { groundY: 6.5, aoStrength: 0.24 });

    // 6-lane dark asphalt wearing surface (3 lanes northbound, 3 southbound)
    mbAsphalt.addBox(0.0, 7.56, 0.0, 26.2, 0.12, lenZ - 0.4, colAsphalt, { groundY: 7.4, aoStrength: 0.16 });

    // Center raised concrete median Jersey barrier
    mbConcrete.addBox(0.0, 8.02, 0.0, 1.10, 0.92, lenZ, colWhite, { groundY: 7.5, aoStrength: 0.24 });

      // Outer stepped concrete Jersey safety barriers + galvanized steel edge handrails
    for (const sx of [-1, 1]) {
      mbConcrete.addBox(sx * 13.85, 8.08, 0.0, 0.86, 1.05, lenZ, colWhite, { groundY: 7.5, aoStrength: 0.24 });
      mbConcrete.addBox(sx * 14.32, 7.35, 0.0, 0.44, 0.72, lenZ, colConcrete, { groundY: 7.0, aoStrength: 0.26 });

      // Continuous tubular safety rail + stanchions atop outer Jersey barriers
      mbConcrete.addTube([[sx * 14.12, 8.95, -lenZ * 0.49], [sx * 14.12, 8.95, lenZ * 0.49]], 0.055, 6, colConcrete, { groundY: 7.5 });
      for (let p = -30; p <= 30; p++) {
        mbConcrete.addCylinder(sx * 14.12, 8.58, p * 4.1, 0.04, 0.04, 0.42, 6, colConcrete, { groundY: 7.5 });
      }

      // Dashed white lane divider markings across the 6 lanes
      for (const laneX of [sx * 4.4, sx * 8.6]) {
        for (let i = -24; i <= 24; i++) {
          mbConcrete.addBox(laneX, 7.64, i * 5.1, 0.16, 0.03, 2.3, colWhite, { groundY: 7.5, aoStrength: 0.08 });
        }
      }

      // Cable anchorage steel/concrete blisters projecting along deck outer edges
      for (let i = 0; i < 22; i++) {
        const zA = -114.0 + i * 10.85;
        if (Math.abs(Math.abs(zA) - 48.0) < 4.8) continue;
        mbConcrete.addBox(sx * 14.68, 7.55, zA, 0.86, 0.78, 1.48, colWhite, { groundY: 7.0, aoStrength: 0.24 });
      }
    }

    // Sculpted transverse structural diaphragm ribs beneath box-girder deck every 8 m
    for (let r = -15; r <= 15; r++) {
      mbConcrete.addBox(0.0, 6.72, r * 8.0, 27.6, 0.56, 0.48, shadeColor(colConcrete, 0.92), { groundY: 5.5, aoStrength: 0.30 });
    }

    childNodes.push(scene.addNode({ name: "Elevated_Deck_And_Jersey_Barriers", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. North_And_South_Sculpted_Pylons (Iconic twin 47.5 m sweeping white pylons!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("North_And_South_Sculpted_Pylons");
    const mbPylon = grp.addPrimitive(matConcreteWhite, "matute_sculpted_pylons");
    const mbLed = grp.addPrimitive(matOrangeLed, "pylon_warm_orange_leds");

    // Iconic Matute Remus twin sweeping diamond/arch pylons at z = -48 m and z = +48 m!
    for (const pz of [-48.0, 48.0]) {
      for (const sx of [-1, 1]) {
        // Grounded monumental pylon footing plinth resting cleanly at Y = 0.000 m
        mbPylon.addBox(sx * 15.2, 0.72, pz, 5.2, 1.44, 6.0, colConcrete, { groundY: 0.0, aoStrength: 0.34 });

        // Sweeping double-curved pylon leg rising from footing (Y = 1.2 m -> minY >= 0.000!)
        // outward around deck height then curving gracefully inward to meet at Y = 47.2 m!
        const legPts = [];
        const ledPts = [];
        const steps = 32;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const y = 1.2 + 46.0 * t;
          const flare = Math.sin(Math.PI * Math.pow(t, 0.72)) * 3.4;
          const x = sx * (15.2 * (1.0 - Math.pow(t, 1.32)) + flare + 0.9 * t);
          const zLean = pz + (pz > 0 ? 1 : -1) * Math.sin(Math.PI * t) * 2.2;
          legPts.push([x, y, zLean]);
          ledPts.push([x + sx * 0.85, y, zLean + (pz > 0 ? 0.95 : -0.95)]);
        }
        // Main massive sculpted concrete pylon leg (radius ~1.48 m, crisp 14-seg sweep)
        mbPylon.addTube(legPts, 1.48, 14, colWhite, { groundY: 0.0, aoStrength: 0.24 });
        // Architectural facet fin running up the outer spine of the pylon
        mbPylon.addTube(legPts.map(([x, y, z]) => [x + sx * 0.65, y, z]), 0.82, 8, shadeColor(colWhite, 0.95), { groundY: 0.0, aoStrength: 0.22 });
        // Warm Curry-Orange OLED architectural accent LED strip tracing the pylon edge!
        mbLed.addTube(ledPts.slice(4, 30), 0.16, 8, colOrange, { groundY: 6.0, aoStrength: 0.04 });
      }

      // Sculptural curved crown apex cap uniting both pylon legs at Y = 46.8 .. 48.2 m
      mbPylon.addBox(0.0, 46.6, pz, 5.4, 3.2, 3.4, colWhite, { groundY: 40.0, aoStrength: 0.14 });
      mbPylon.addCylinder(0.0, 47.6, pz, 2.2, 1.2, 0.9, 16, colWhite, { groundY: 45.0, aoStrength: 0.12 });

      // Upper & mid aerodynamic steel-concrete horizontal cross-bracing struts
      mbPylon.addBox(0.0, 35.8, pz + (pz > 0 ? 1.7 : -1.7), 15.6, 1.65, 2.1, colWhite, { groundY: 32.0, aoStrength: 0.18 });
      mbPylon.addBox(0.0, 22.8, pz + (pz > 0 ? 2.1 : -2.1), 24.8, 1.55, 2.0, colWhite, { groundY: 20.0, aoStrength: 0.20 });
    }

    childNodes.push(scene.addNode({ name: "North_And_South_Sculpted_Pylons", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Cable_Stay_Fan_Arrays (88 Symmetrical tensioned steel stay cables + damper sleeves!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cable_Stay_Fan_Arrays");
    const mbCable = grp.addPrimitive(matSteelCable, "stay_cable_fan_arrays");

    // Each pylon (z = -48, +48) fans 11 cables forward and 11 cables backward on BOTH sides (X = ±14.55)
    for (const pz of [-48.0, 48.0]) {
      for (const sx of [-1, 1]) {
        for (const dir of [-1, 1]) {
          for (let k = 0; k < 11; k++) {
            const f = k / 10;
            const yTop = 28.5 + f * 17.2;
            const tApprox = (yTop - 1.2) / 46.0;
            const flare = Math.sin(Math.PI * Math.pow(tApprox, 0.72)) * 3.4;
            const xTop = sx * (15.2 * (1.0 - Math.pow(tApprox, 1.32)) + flare + 0.9 * tApprox);
            const zTop = pz + (pz > 0 ? 1 : -1) * Math.sin(Math.PI * tApprox) * 2.2;

            const zDeck = pz + dir * (9.2 + k * 4.25);
            const xDeck = sx * 14.55;
            const yDeck = 7.75;

            // Smooth 4-segment natural catenary sweep
            const pts = [];
            for (let s = 0; s <= 4; s++) {
              const u = s / 4;
              const sag = 0.20 * (1 + f) * Math.sin(Math.PI * u);
              pts.push([
                xTop + (xDeck - xTop) * u,
                yTop + (yDeck - yTop) * u - sag,
                zTop + (zDeck - zTop) * u,
              ]);
            }
            mbCable.addTube(pts, 0.088, 7, colWhite, { groundY: 7.5, aoStrength: 0.14 });

            // Steel damper trumpet sleeve at deck anchorage
            const pA = pts[4];
            const pB = [
              pA[0] + (pts[3][0] - pA[0]) * 0.16,
              pA[1] + (pts[3][1] - pA[1]) * 0.16,
              pA[2] + (pts[3][2] - pA[2]) * 0.16,
            ];
            mbCable.addTube([pA, pB], 0.17, 7, colDark, { groundY: 7.5, aoStrength: 0.20 });
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Cable_Stay_Fan_Arrays", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Deck_Light_Poles_And_Warm_Beacons (Swept deck light masts & beacons)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Deck_Light_Poles_And_Warm_Beacons");
    const mbPole = grp.addPrimitive(matSteelCable, "deck_light_poles");
    const mbBeacon = grp.addPrimitive(matWarmBeacon, "deck_warm_luminaires");
    const mbLed = grp.addPrimitive(matOrangeLed, "deck_edge_orange_beacons");

    // 13 Center-median dual-arm curved streetlamp masts running the length of the bridge
    for (let i = -6; i <= 6; i++) {
      const lz = i * 19.5;
      mbPole.addCylinder(0.0, 8.45, lz, 0.13, 0.09, 6.2, 8, colConcrete, { groundY: 8.0, aoStrength: 0.20 });
      for (const sx of [-1, 1]) {
        mbPole.addTube([
          [0.0, 14.3, lz],
          [sx * 1.15, 14.9, lz],
          [sx * 2.35, 14.8, lz],
        ], 0.055, 5, colConcrete, { groundY: 14.0, aoStrength: 0.16 });
        mbBeacon.addBox(sx * 2.45, 14.70, lz, 0.52, 0.14, 0.28, colGold, { groundY: 14.0, aoStrength: 0.04 });
      }
    }
    // Warm Curry-Orange accent beacons crowning both pylon summits + deck edge strips
    for (const pz of [-48.0, 48.0]) {
      mbLed.addSphere(0.0, 48.55, pz, 0.42, 0.42, 0.42, 8, 10, colOrange, { groundY: 47.0, aoStrength: 0.04 });
    }
    for (const sx of [-1, 1]) {
      mbLed.addBox(sx * 14.56, 7.22, 0.0, 0.08, 0.14, 248.0, colOrange, { groundY: 7.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Deck_Light_Poles_And_Warm_Beacons", mesh: grp.index }));
  }

  scene.addNode({
    name: "Matute_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L07",
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L07",
    title: "Puente Matute Remus",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L07_puente_matute_remus.glb",
    builderScript: "build_L07.mjs",
    lat: 20.66475,
    lon: -103.39355,
    catedralOffsetM: [-4787.6, 0.0, 1325.3],
    yawDeg: 15.0,
    dimensionsM: {
      widthX: 32.0,
      heightY: 48.0,
      depthZ: 260.0,
    },
    uiAccentHex: "#FF6B00",
    parts: [
      "Matute_Root",
      "Concrete_Foundation_Piers",
      "Elevated_Deck_And_Jersey_Barriers",
      "North_And_South_Sculpted_Pylons",
      "Cable_Stay_Fan_Arrays",
      "Deck_Light_Poles_And_Warm_Beacons",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L07_puente_matute_remus.glb:", JSON.stringify(stats));
}

buildMatuteRemus();
