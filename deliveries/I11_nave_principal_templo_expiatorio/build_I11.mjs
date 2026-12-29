#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I11 — Nave Principal Templo Expiatorio Bóvedas y Vitrales
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "I11_nave_principal_templo_expiatorio.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildNaveExpiatorio() {
  const scene = new GltfSceneBuilder("I11_Nave_Principal_Templo_Expiatorio");

  const matLimestone = scene.addMaterial("Cantera_Gotica_Expiatorio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matMarble = scene.addMaterial("Marmol_Ajedrezado_Nave", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.34,
  });
  const matWalnut = scene.addMaterial("Nogal_Bancas_Expiatorio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
  });
  const matBronze = scene.addMaterial("Bronce_Candiles_Goticos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.28,
  });
  const matStainedGlass = scene.addMaterial("Vitrales_Ambar_Oro_Expiatorio", {
    baseColorFactor: [1, 0.84, 0.44, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colStoneLight = hexToLinear("#DFC5A2");
  const colStoneMid = hexToLinear("#C49A74");
  const colVitralGold = hexToLinear("#E8892B");
  const colBronze = hexToLinear("#8A5E3B");
  const colWalnut = hexToLinear("#4A3628");
  const colAmber = hexToLinear("#FFB74D");
  const colMarbleCream = hexToLinear("#EFE5D6");

  const childNodes = [];
  // Dimensions: widthX = 34 m (-17..+17), heightY = 32 m (0..32), depthZ = 62 m (-31..+31)
  // High Altar Sanctuary at North (-Z: -30..-16), Central Nave (-16..+26), Western Rose Wall (+30).
  const bayZs = [-24, -16, -8, 0, 8, 16, 24];

  // -------------------------------------------------------------------------
  // 1. Checkered_Marble_Nave_Floor (34 x 62 m checkered marble floor + sanctuary steps)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Checkered_Marble_Nave_Floor");
    const mbFloor = grp.addPrimitive(matMarble, "checkered_marble_floor");

    mbFloor.addBox(0, 0.15, 0, 34.0, 0.30, 62.0, colStoneMid, { groundY: 0.0, aoStrength: 0.24 });
    // Checkered cream & dark-walnut marble floor tiles down the grand processional aisle!
    for (let r = 0; r < 18; r++) {
      const tz = -15.0 + r * 2.5;
      for (let c = -3; c <= 3; c++) {
        const tx = c * 2.5;
        mbFloor.addBox(tx, 0.32, tz, 2.42, 0.04, 2.42, (r + Math.abs(c)) % 2 === 0 ? colMarbleCream : colWalnut, { groundY: 0.30 });
      }
    }
    // 5 Ceremonial marble sanctuary steps ascending to the High Altar presbytery (Z = -29..-16 m)
    for (let s = 0; s < 5; s++) {
      mbFloor.addBox(0, 0.40 + s * 0.20, -23.0 - s * 0.45, 18.0, 0.20, 14.0 - s * 0.9, shadeColor(colMarbleCream, 0.96 + s * 0.01), {
        groundY: 0.30,
      });
    }

    childNodes.push(scene.addNode({ name: "Checkered_Marble_Nave_Floor", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Clustered_Gothic_Columns (14 monumental clustered Neo-Gothic stone piers!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Clustered_Gothic_Columns");
    const mbStone = grp.addPrimitive(matLimestone, "clustered_gothic_piers");

    for (const bz of bayZs) {
      for (const sx of [-1, 1]) {
        const px = sx * 7.8;
        // Stepped octagonal Gothic plinth base
        mbStone.addLathe(px, 0.30, bz, [[1.35, 0.0], [1.35, 0.45], [1.12, 0.65], [0.98, 1.45]], 8, colStoneMid, {
          phase: Math.PI / 8,
          groundY: 0.30,
        });
        // Central masonry core + 8 engaged slender Gothic colonnette shafts rising to vault springline (Y = 19.6 m!)
        mbStone.addCylinder(px, 1.75, bz, 0.72, 0.68, 17.8, 12, colStoneLight, { groundY: 1.5 });
        for (let k = 0; k < 8; k++) {
          const a = (TAU * k) / 8;
          mbStone.addCylinder(px + 0.76 * Math.cos(a), 1.75, bz + 0.76 * Math.sin(a), 0.19, 0.18, 17.8, 8, shadeColor(colStoneLight, 1.03), {
            groundY: 1.5,
          });
        }
        // Foliated Gothic capital crown & abacus
        mbStone.addLathe(px, 19.55, bz, [[0.85, 0.0], [1.15, 0.45], [1.38, 0.95], [1.30, 1.12]], 12, colMarbleCream, { groundY: 18.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Clustered_Gothic_Columns", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Ribbed_Groin_Vault_Ceiling (Soaring quadripartite pointed Gothic vaults!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Ribbed_Groin_Vault_Ceiling");
    const mbStone = grp.addPrimitive(matLimestone, "quadripartite_vault_ribs_web");
    const mbBoss = grp.addPrimitive(matBronze, "gilded_vault_key_bosses");

    const springY = 20.6;
    const crownY = 31.2; // Soaring 31.2 m Gothic nave vault apex!
    const halfX = 7.8;

    for (let i = 0; i < bayZs.length - 1; i++) {
      const z0 = bayZs[i], z1 = bayZs[i + 1], zM = (z0 + z1) * 0.5;
      // Pointed transverse Gothic arch rib at z0
      const transPts = [];
      for (let s = 0; s <= 14; s++) {
        const u = s / 14;
        const x = -halfX + 2 * halfX * u;
        const y = springY + (crownY - springY) * Math.pow(Math.sin(Math.PI * u), 0.76);
        transPts.push([x, y, z0]);
      }
      mbStone.addTube(transPts, 0.28, 8, colStoneLight, { groundY: 18.0 });

      // Crossed diagonal quadripartite groin vault ribs intersecting cleanly at central boss (0, crownY, zM)!
      for (const [xA, zA, xB, zB] of [[-halfX, z0, halfX, z1], [halfX, z0, -halfX, z1]]) {
        const dPts = [];
        for (let s = 0; s <= 16; s++) {
          const u = s / 16;
          dPts.push([xA + (xB - xA) * u, springY + (crownY - springY) * Math.pow(Math.sin(Math.PI * u), 0.72), zA + (zB - zA) * u]);
        }
        mbStone.addTube(dPts, 0.24, 7, colStoneMid, { groundY: 18.0 });
      }
      // Sculpted gilded bronze ceiling boss medallion at rib intersection
      mbBoss.addSphere(0, crownY - 0.15, zM, 0.55, 0.35, 0.55, 8, 12, colAmber, { groundY: 28.0 });

      // Pointed vault masonry web shells arching over each bay
      for (let s = 0; s < 14; s++) {
        const p0 = transPts[s], p1 = transPts[s + 1];
        mbStone.addFlatQuad(p0, p1, [p1[0], p1[1], z1], [p0[0], p0[1], z1], shadeColor(colStoneLight, 0.90), { groundY: 18.0 });
      }
    }
    // Central longitudinal ridge spine rib linking all vault bosses
    mbStone.addTube([[0, crownY, bayZs[0]], [0, crownY, bayZs[bayZs.length - 1]]], 0.26, 8, colStoneMid, { groundY: 28.0 });

    childNodes.push(scene.addNode({ name: "Ribbed_Groin_Vault_Ceiling", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Traceried_Rose_And_Lancet_Windows (Western rose window + glowing clerestory!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Traceried_Rose_And_Lancet_Windows");
    const mbStone = grp.addPrimitive(matLimestone, "gothic_window_tracery_walls");
    const mbVitral = grp.addPrimitive(matStainedGlass, "glowing_amber_gold_vitrales");

    // Tall outer clerestory walls + enclosing West (+30.4 m) & East Apse (-30.4 m) walls
    mbStone.addBox(0, 15.8, 30.4, 33.6, 31.0, 1.0, colStoneLight, { groundY: 0.3 });
    mbStone.addBox(0, 15.8, -30.4, 33.6, 31.0, 1.0, colStoneLight, { groundY: 0.3 });
    for (const sx of [-16.6, 16.6]) {
      mbStone.addBox(sx, 10.6, 0, 0.8, 20.6, 61.0, colStoneLight, { groundY: 0.3 });
    }

    // Monumental 9.2 m Traceried Western Rose Window centered on West facade wall (Z = +29.8 m, Y = 21.0 m)!
    const rRose = 4.6, ry = 21.0, rz = 29.7;
    mbStone.addRing(0, ry - rRose, rz, 0.1, 0.2, 0.1, 6, colStoneMid); // placeholder anchor removed—use clean tube rings!
    const roseOuter = [], roseInner = [];
    for (let i = 0; i <= 32; i++) {
      const a = (TAU * i) / 32;
      roseOuter.push([rRose * Math.cos(a), ry + rRose * Math.sin(a), rz]);
      roseInner.push([rRose * 0.48 * Math.cos(a), ry + rRose * 0.48 * Math.sin(a), rz]);
    }
    mbStone.addTube(roseOuter, 0.34, 8, colStoneMid, { groundY: 16.0 });
    mbStone.addTube(roseInner, 0.22, 8, colStoneMid, { groundY: 16.0 });
    // 16 Radiating stone Gothic rose tracery mullions & glowing amber stained-glass petals!
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      mbStone.addTube([[0, ry, rz], [rRose * Math.cos(a), ry + rRose * Math.sin(a), rz]], 0.12, 6, colStoneMid, { groundY: 16.0 });
      const aM = a + Math.PI / 16;
      mbVitral.addSphere(rRose * 0.72 * Math.cos(aM), ry + rRose * 0.72 * Math.sin(aM), rz + 0.12, 0.78, 0.78, 0.12, 7, 10, k % 2 === 0 ? colVitralGold : colAmber, {
        groundY: 16.0,
        aoStrength: 0.04,
      });
    }
    mbVitral.addSphere(0, ry, rz + 0.12, 2.1, 2.1, 0.12, 8, 16, colAmber, { groundY: 16.0, aoStrength: 0.04 });

    // 12 Pairs of soaring glowing pointed-lancet stained-glass clerestory windows lining both nave walls!
    for (let i = 0; i < bayZs.length - 1; i++) {
      const zM = (bayZs[i] + bayZs[i + 1]) * 0.5;
      for (const sx of [-1, 1]) {
        const wx = sx * 8.2;
        mbStone.addArch(wx, 14.2, zM, 4.4, 7.6, 0.65, 0.38, 12, colStoneLight, { yaw: Math.PI * 0.5, pointed: true, groundY: 14.0 });
        mbVitral.addBox(wx + sx * 0.12, 17.6, zM, 0.18, 6.2, 3.4, i % 2 === 0 ? colAmber : colVitralGold, { groundY: 14.0, aoStrength: 0.04 });
        // Side aisle glowing stained-glass windows along outer walls (±16.1 m)
        mbVitral.addBox(sx * 16.1, 7.8, zM, 0.18, 7.4, 3.2, colVitralGold, { groundY: 4.0, aoStrength: 0.04 });
      }
    }

    childNodes.push(scene.addNode({ name: "Traceried_Rose_And_Lancet_Windows", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Carved_High_Altar_Baldachin (Limestone Neo-Gothic altar canopy + pinnacles!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Carved_High_Altar_Baldachin");
    const mbStone = grp.addPrimitive(matLimestone, "gothic_baldachin_canopy");
    const mbBronze = grp.addPrimitive(matBronze, "altar_tabernacle_cross_candelabras");
    const mbGlow = grp.addPrimitive(matStainedGlass, "sanctuary_candle_glow");

    const az = -23.5, baseY = 1.30;
    // Carved marble altar mensa table + gilded bronze tabernacle & tall altar crucifix
    mbStone.addBox(0, baseY + 0.62, az, 4.6, 1.24, 1.95, colMarbleCream, { groundY: baseY });
    mbBronze.addBox(0, baseY + 1.68, az - 0.35, 1.15, 0.92, 0.85, colAmber, { groundY: baseY + 1.2 });
    mbBronze.addCylinder(0, baseY + 2.15, az - 0.35, 0.08, 0.06, 2.45, 10, colAmber, { groundY: baseY + 2.0 });
    mbBronze.addBox(0, baseY + 3.85, az - 0.35, 1.25, 0.16, 0.16, colAmber, { groundY: baseY + 2.0 });

    // 4 Clustered Neo-Gothic Baldachin Spire Columns & Pointed Gable Canopy soaring to Y = 14.8 m!
    for (const [cx, cz] of [[-3.2, az - 2.6], [3.2, az - 2.6], [3.2, az + 2.6], [-3.2, az + 2.6]]) {
      mbStone.addCylinder(cx, baseY, cz, 0.34, 0.28, 7.6, 14, colStoneLight, { flutes: 8, fluteDepth: 0.07, groundY: baseY });
      // Soaring crocketed Gothic corner pinnacle spire
      mbStone.addLathe(cx, baseY + 7.6, cz, [[0.52, 0.0], [0.36, 1.6], [0.16, 3.6], [0.02, 5.2]], 8, colMarbleCream, { groundY: baseY + 7.0 });
    }
    // 4 Pointed Gothic Baldachin canopy arches + central pyramidal spire crown
    mbStone.addArch(0, baseY + 5.8, az + 2.6, 6.4, 3.8, 0.55, 0.42, 12, colMarbleCream, { pointed: true, groundY: baseY + 5.5 });
    mbStone.addArch(0, baseY + 5.8, az - 2.6, 6.4, 3.8, 0.55, 0.42, 12, colMarbleCream, { pointed: true, groundY: baseY + 5.5 });
    mbStone.addLathe(0, baseY + 9.2, az, [[3.6, 0.0], [2.2, 2.4], [0.8, 4.6], [0.04, 6.2]], 8, colStoneLight, { groundY: baseY + 9.0 });

    // 6 Tall brass sanctuary candelabras with warm glowing candles flanking altar
    for (const sx of [-2.0, -1.4, -0.8, 0.8, 1.4, 2.0]) {
      mbBronze.addCylinder(sx, baseY + 1.24, az - 0.55, 0.06, 0.03, 0.92, 8, colBronze, { groundY: baseY + 1.2 });
      mbGlow.addSphere(sx, baseY + 2.24, az - 0.55, 0.05, 0.11, 0.05, 5, 6, colAmber, { groundY: baseY + 2.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Carved_High_Altar_Baldachin", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Side_Aisle_Pointed_Arcades (Pointed Gothic nave-to-aisle arcades!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Side_Aisle_Pointed_Arcades");
    const mbStone = grp.addPrimitive(matLimestone, "pointed_gothic_nave_arcades");

    // Continuous 6-bay pointed Gothic aisle arcades along both East (-7.8) & West (+7.8) nave colonnades!
    mbStone.addArcadeRow(-7.8, 0.30, 0.0, 6, 8.0, 13.8, 1.15, 1.25, colStoneLight, {
      yaw: Math.PI * 0.5,
      pointed: true,
      segs: 14,
      groundY: 0.30,
    });
    mbStone.addArcadeRow(7.8, 0.30, 0.0, 6, 8.0, 13.8, 1.15, 1.25, colStoneLight, {
      yaw: -Math.PI * 0.5,
      pointed: true,
      segs: 14,
      groundY: 0.30,
    });
    // Side aisle ribbed ceiling slabs at Y = 14.2 m
    for (const sx of [-12.2, 12.2]) {
      mbStone.addBox(sx, 14.1, 0.0, 8.6, 0.65, 60.0, colStoneMid, { groundY: 13.5 });
    }

    childNodes.push(scene.addNode({ name: "Side_Aisle_Pointed_Arcades", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Walnut_Nave_Pews_Rows (36 Dark-walnut carved choir & nave pews!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Walnut_Nave_Pews_Rows");
    const mbWood = grp.addPrimitive(matWalnut, "carved_walnut_pews");

    // 18 Rows x 2 sides = 36 sculpted dark-walnut wooden church pews with kneelers & gothic end standards!
    for (let r = 0; r < 18; r++) {
      const pz = -13.5 + r * 2.15;
      for (const sx of [-1, 1]) {
        const px = sx * 4.15;
        mbWood.addBox(px, 0.78, pz, 4.6, 0.07, 0.44, colWalnut, { groundY: 0.30 }); // Seat plank
        mbWood.addBox(px, 1.14, pz + 0.22, 4.6, 0.62, 0.07, shadeColor(colWalnut, 1.12), { groundY: 0.30 }); // Backrest
        mbWood.addBox(px, 0.44, pz + 0.42, 4.4, 0.06, 0.20, colBronze, { groundY: 0.30 }); // Padded kneeler rail
        for (const ex of [-2.28, 0.0, 2.28]) {
          mbWood.addBox(px + ex, 0.92, pz + 0.08, 0.12, 1.24, 0.56, colWalnut, { groundY: 0.30 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Walnut_Nave_Pews_Rows", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Gothic_Bronze_Chandeliers (10 Hanging Neo-Gothic bronze wheel chandeliers!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Gothic_Bronze_Chandeliers");
    const mbBronze = grp.addPrimitive(matBronze, "gothic_wheel_chandeliers");
    const mbGlow = grp.addPrimitive(matStainedGlass, "chandelier_candle_bulbs");

    // 10 Monumental suspended Neo-Gothic circular bronze wheel chandeliers + grand Western pipe-organ loft!
    for (let i = 0; i < 5; i++) {
      const cz = -12.0 + i * 8.0;
      for (const sx of [-4.2, 4.2]) {
        const cy = 9.4;
        mbBronze.addCylinder(sx, cy + 0.2, cz, 0.035, 0.035, 18.2, 10, colBronze, { groundY: 9.0 });
        mbBronze.addRing(sx, cy, cz, 1.18, 1.38, 0.26, 28, colBronze, { groundY: 9.0 });
        mbBronze.addRing(sx, cy + 0.85, cz, 0.65, 0.78, 0.18, 24, colBronze, { groundY: 9.0 });
        for (let k = 0; k < 14; k++) {
          const a = (TAU * k) / 14;
          const lx = sx + 1.28 * Math.cos(a), lz = cz + 1.28 * Math.sin(a);
          mbBronze.addTube([[sx, cy + 1.45, cz], [lx, cy + 0.22, lz]], 0.025, 6, colBronze, { groundY: 9.0 });
          mbGlow.addSphere(lx, cy + 0.42, lz, 0.09, 0.15, 0.09, 8, 10, colAmber, { groundY: 9.0, aoStrength: 0.04 });
        }
      }
    }
    // Monumental 32-pipe gilded bronze cathedral choir pipe organ array beneath the Western rose window (Z = +28.2 m)!
    mbBronze.addBox(0, 9.2, 28.2, 12.8, 2.2, 2.4, colWalnut, { groundY: 8.0 });
    for (let p = -15; p <= 15; p++) {
      const ph = 3.2 + 3.8 * Math.cos((Math.PI * p) / 16) + 1.2 * Math.abs(Math.sin(p * 0.5));
      mbBronze.addCylinder(p * 0.36, 10.3, 27.6, 0.11, 0.11, ph, 10, colAmber, { groundY: 10.0 });
    }

    childNodes.push(scene.addNode({ name: "Gothic_Bronze_Chandeliers", mesh: grp.index }));
  }

  scene.addNode({
    name: "NaveExpiatorio_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "I11",
      architect: "Adamo Boari — Templo Expiatorio Interior",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "I11",
    title: "Nave Principal Templo Expiatorio Bóvedas y Vitrales",
    category: "interior",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "I11_nave_principal_templo_expiatorio.glb",
    builderScript: "build_I11.mjs",
    lat: 20.67576,
    lon: -103.35905,
    catedralOffsetM: [-1200.8, 0.0, 106.3],
    yawDeg: 0.0,
    dimensionsM: { widthX: 34.0, heightY: 32.0, depthZ: 62.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "NaveExpiatorio_Root",
      "Checkered_Marble_Nave_Floor",
      "Clustered_Gothic_Columns",
      "Ribbed_Groin_Vault_Ceiling",
      "Traceried_Rose_And_Lancet_Windows",
      "Carved_High_Altar_Baldachin",
      "Side_Aisle_Pointed_Arcades",
      "Walnut_Nave_Pews_Rows",
      "Gothic_Bronze_Chandeliers",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I11_nave_principal_templo_expiatorio.glb:", JSON.stringify(stats));
}

buildNaveExpiatorio();
