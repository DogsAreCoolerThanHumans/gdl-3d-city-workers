#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L25 — Paraninfo Enrique Díaz de León UdeG (MUSA)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L25_paraninfo_udeg_musa.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildParaninfoMusa() {
  const scene = new GltfSceneBuilder("L25_Paraninfo_UdeG_MUSA");

  const matCantera = scene.addMaterial("Cantera_Renacentista_MUSA", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matTrim = scene.addMaterial("Cantera_Marfil_Molduras_MUSA", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.74 });
  const matCopper = scene.addMaterial("Cupula_Cobre_Paraninfo", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.74, roughnessFactor: 0.34 });
  const matBronze = scene.addMaterial("Puertas_Bronce_MUSA", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Galerias_MUSA", { baseColorFactor: [0.28, 0.26, 0.24, 1], metallicFactor: 0.22, roughnessFactor: 0.10 });
  const matGlow = scene.addMaterial("Faroles_Y_Ventanas_MUSA", { baseColorFactor: [1, 0.90, 0.62, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.60, 0.16] });

  const colCantera = hexToLinear("#DFC5A2");
  const colWarmStone = hexToLinear("#C9A173");
  const colIvory = hexToLinear("#E8D4B7");
  const colCopper = hexToLinear("#8A6242");
  const colDark = hexToLinear("#4A3C31");
  const colAmber = hexToLinear("#FFB74D");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 78 x 56 m (-39..+39 X, -28..+28 Z), heightY = 25.8 m
  // Semicircular corner rotunda centered at (0, 0, +12.0 m) facing Av. Juárez/Vallarta (+Z), flanked by symmetrical gallery wings!

  // 1. Forecourt_Plinth_And_Steps (78 x 56 m grounded strictly at Y = 0.000 m)
  {
    const grp = scene.createMeshGroup("Forecourt_Plinth_And_Steps");
    const mb = grp.addPrimitive(matCantera, "musa_forecourt_plinth");

    mb.addBox(0, 0.15, 0, 78.0, 0.30, 56.0, colWarmStone, { groundY: 0.0, aoStrength: 0.26 });
    mb.addBox(0, 0.95, -4.0, 68.0, 1.30, 38.0, colCantera, { groundY: 0.0 });
    mb.addCylinder(0, 0.30, 12.0, 13.8, 13.8, 1.30, 40, colCantera, { groundY: 0.30 });
    // Monumental curving ceremonial stair podium wrapping the front semicircular rotunda!
    for (let s = 0; s < 6; s++) {
      mb.addCylinder(0, 0.30 + s * 0.22, 12.0, 17.6 - s * 0.62, 17.6 - s * 0.62, 0.22, 40, shadeColor(colIvory, 0.92 + s * 0.015), { groundY: 0.30 });
    }
    // Corner landscaped UdeG laurel forecourt groves on all 4 corners
    mb.addTreeCluster(-31.0, 0.30, 20.0, 4, 4.8, 8.8, colDark, colJade, { seed: 2501, planter: true, canopyLatSegs: 11, canopyLonSegs: 13 });
    mb.addTreeCluster(31.0, 0.30, 20.0, 4, 4.8, 8.8, colDark, colJade, { seed: 2502, planter: true, canopyLatSegs: 11, canopyLonSegs: 13 });
    mb.addTreeCluster(-33.0, 0.30, -22.0, 3, 4.2, 8.6, colDark, colJade, { seed: 2503, planter: true, canopyLatSegs: 10, canopyLonSegs: 12 });
    mb.addTreeCluster(33.0, 0.30, -22.0, 3, 4.2, 8.6, colDark, colJade, { seed: 2504, planter: true, canopyLatSegs: 10, canopyLonSegs: 12 });
    childNodes.push(scene.addNode({ name: "Forecourt_Plinth_And_Steps", mesh: grp.index }));
  }

  // 2. Semicircular_Corner_Rotunda (Iconic 1918 French Renaissance corner drum!)
  {
    const grp = scene.createMeshGroup("Semicircular_Corner_Rotunda");
    const mbStone = grp.addPrimitive(matCantera, "rotunda_stone_drum");
    const mbTrim = grp.addPrimitive(matTrim, "rotunda_entablature_columns");
    const mbGlow = grp.addPrimitive(matGlow, "rotunda_arched_windows");

    const rx = 0, rz = 12.0, baseY = 1.60;
    mbStone.addCylinder(rx, baseY, rz, 11.4, 11.4, 13.6, 40, colCantera, { groundY: baseY });
    // Projecting classical cornice rings at mid-story & roof entablature
    mbTrim.addRing(rx, baseY + 6.4, rz, 11.2, 12.2, 0.72, 40, colIvory, { groundY: baseY + 6.0 });
    mbTrim.addRing(rx, baseY + 13.0, rz, 11.2, 12.6, 1.05, 40, colIvory, { groundY: baseY + 12.0 });
    // 16 Monumental fluted Ionic columns ringing the semicircular front drum + glowing Renaissance arched windows!
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const cx = rx + 12.05 * Math.cos(a), cz = rz + 12.05 * Math.sin(a);
      mbTrim.addCylinder(cx, baseY + 0.4, cz, 0.46, 0.40, 12.4, 20, colIvory, { flutes: 12, fluteDepth: 0.07, rings: 4, groundY: baseY });
      const aMid = a + Math.PI / 16;
      mbGlow.addBox(rx + 11.48 * Math.cos(aMid), baseY + 9.6, rz + 11.48 * Math.sin(aMid), 0.18, 3.6, 1.8, shadeColor(colAmber, 0.65), {
        yaw: -aMid,
        groundY: baseY + 7.0,
        aoStrength: 0.08,
      });
    }
    childNodes.push(scene.addNode({ name: "Semicircular_Corner_Rotunda", mesh: grp.index }));
  }

  // 3. Ribbed_Cupola_And_Lantern (Ribbed copper-toned French Renaissance cupola!)
  {
    const grp = scene.createMeshGroup("Ribbed_Cupola_And_Lantern");
    const mbCopper = grp.addPrimitive(matCopper, "ribbed_copper_cupola");
    const mbTrim = grp.addPrimitive(matTrim, "cupola_drum_and_lantern");

    const rx = 0, rz = 12.0, baseY = 15.6;
    // Attic drum cylinder + 16 sculpted oculus dormers
    mbTrim.addCylinder(rx, baseY, rz, 10.2, 10.0, 2.2, 36, colIvory, { groundY: baseY });
    // Bell-shaped French Renaissance copper cupola dome rising to Y = 23.6 m!
    const prof = [];
    for (let i = 0; i <= 14; i++) {
      const th = (Math.PI * 0.48 * i) / 14;
      prof.push([Math.max(1.85, 10.0 * Math.cos(th)), 5.8 * Math.sin(th)]);
    }
    mbCopper.addLathe(rx, baseY + 2.2, rz, prof, 32, colCopper, { groundY: baseY + 2.0 });
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const pts = prof.map(([r, y]) => [rx + (r + 0.16) * Math.cos(a), baseY + 2.2 + y, rz + (r + 0.16) * Math.sin(a)]);
      mbCopper.addTube(pts, 0.14, 7, shadeColor(colCopper, 1.15), { groundY: baseY + 2.0 });
    }
    // Crown colonnaded cupola lantern & finial spire reaching Y = 25.8 m
    const lanY = baseY + 7.9;
    for (let k = 0; k < 10; k++) {
      const a = (TAU * k) / 10;
      mbTrim.addCylinder(rx + 1.65 * Math.cos(a), lanY, rz + 1.65 * Math.sin(a), 0.14, 0.12, 1.65, 10, colIvory, { groundY: lanY });
    }
    mbCopper.addLathe(rx, lanY + 1.65, rz, [[1.95, 0.0], [1.25, 0.55], [0.35, 1.15], [0.04, 1.65]], 18, colCopper, { groundY: lanY + 1.5 });
    childNodes.push(scene.addNode({ name: "Ribbed_Cupola_And_Lantern", mesh: grp.index }));
  }

  // 4 & 5. North_Gallery_Arcade_Wing & South_Gallery_Arcade_Wing (West & East symmetrical museum wings!)
  const buildWing = (name, sx) => {
    const grp = scene.createMeshGroup(name);
    const mbStone = grp.addPrimitive(matCantera, `${name}_masonry`);
    const mbTrim = grp.addPrimitive(matTrim, `${name}_arcades_cornices`);
    const mbGlass = grp.addPrimitive(matGlass, `${name}_gallery_windows`);

    const cx = sx * 21.0, cz = -4.0, w = 26.0, d = 32.0, baseY = 1.60;
    mbStone.addBox(cx, baseY + 6.8, cz, w, 13.6, d, colCantera, { groundY: baseY, aoStrength: 0.28 });
    // Continuous classical Renaissance 2-story front arched gallery arcade facing +Z & outer flank!
    mbTrim.addArcadeRow(cx, baseY, cz + d * 0.5 + 0.2, 5, 4.8, 5.8, 1.15, 0.65, colIvory, { segs: 14, groundY: baseY });
    mbTrim.addArcadeRow(cx, baseY + 6.2, cz + d * 0.5 + 0.2, 5, 4.8, 5.8, 1.05, 0.58, colIvory, { segs: 14, groundY: baseY + 6.0 });
    mbTrim.addArcadeRow(cx + sx * (w * 0.5 + 0.2), baseY, cz, 6, 4.8, 5.8, 1.15, 0.65, colIvory, { yaw: sx * Math.PI * 0.5, segs: 12, groundY: baseY });
    mbTrim.addCorniceProfile(cx, baseY + 13.1, cz, 0, 0.85, null, colIvory, { wrapRect: [w + 0.6, d + 0.6], height: 0.92, groundY: baseY + 12.0 });
    for (let i = -2; i <= 2; i++) {
      mbGlass.addBox(cx + i * 4.8, baseY + 3.0, cz + d * 0.5 - 0.2, 2.8, 3.6, 0.16, colDark, { groundY: baseY });
      mbGlass.addBox(cx + i * 4.8, baseY + 9.2, cz + d * 0.5 - 0.2, 2.8, 3.4, 0.16, colDark, { groundY: baseY + 6.0 });
    }
    childNodes.push(scene.addNode({ name, mesh: grp.index }));
  };
  buildWing("North_Gallery_Arcade_Wing", -1);
  buildWing("South_Gallery_Arcade_Wing", 1);

  // 6. Paired_Ionic_Pilasters (Fluted Ionic pilasters + central rear assembly hall!)
  {
    const grp = scene.createMeshGroup("Paired_Ionic_Pilasters");
    const mbTrim = grp.addPrimitive(matTrim, "paired_ionic_pilasters");
    const baseY = 1.60;
    // Central Paraninfo main auditorium mass linking both wings (-12..+12 X, -20..+8 Z)
    mbTrim.addBox(0, baseY + 7.2, -6.0, 24.0, 14.4, 28.0, colCantera, { groundY: baseY });
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const px = sx * (11.0 + i * 4.6);
        for (const dx of [-0.36, 0.36]) {
          mbTrim.addCylinder(px + dx, baseY + 0.4, 12.4, 0.22, 0.20, 12.2, 14, colIvory, { flutes: 8, fluteDepth: 0.06, groundY: baseY });
          mbTrim.addCylinder(px + dx, baseY + 0.4, -20.4, 0.22, 0.20, 12.2, 14, colIvory, { flutes: 8, fluteDepth: 0.06, groundY: baseY });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Paired_Ionic_Pilasters", mesh: grp.index }));
  }

  // 7. Roof_Balustrade_And_Crest (Carved Renaissance cantera roof balustrade & urns!)
  {
    const grp = scene.createMeshGroup("Roof_Balustrade_And_Crest");
    const mbTrim = grp.addPrimitive(matTrim, "carved_roof_balustrades_urns");
    const ry = 15.65;
    for (const sz of [-20.0, 12.0]) {
      mbTrim.addBox(0, ry + 1.15, sz, 68.0, 0.22, 0.45, colIvory, { groundY: ry });
      for (let x = -33; x <= 33; x += 1.5) {
        if (sz > 0 && Math.abs(x) < 12.5) continue;
        mbTrim.addLathe(x, ry, sz, [[0.14, 0.0], [0.10, 0.28], [0.15, 0.56], [0.09, 0.85], [0.14, 1.05]], 10, colIvory, { groundY: ry });
      }
      for (let x = -33; x <= 33; x += 6.6) {
        if (sz > 0 && Math.abs(x) < 12.5) continue;
        mbTrim.addLathe(x, ry + 1.25, sz, [[0.24, 0.0], [0.16, 0.26], [0.34, 0.62], [0.12, 0.96], [0.04, 1.15]], 12, colIvory, { groundY: ry + 1.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Roof_Balustrade_And_Crest", mesh: grp.index }));
  }

  // 8. Bronze_Entry_Doors_And_Lamps (Monumental bronze doors & Av. Juárez lamps!)
  {
    const grp = scene.createMeshGroup("Bronze_Entry_Doors_And_Lamps");
    const mbBronze = grp.addPrimitive(matBronze, "monumental_bronze_doors_lamps");
    const mbGlow = grp.addPrimitive(matGlow, "forecourt_lantern_globes");

    // 3 Grand recessed bronze museum entrance doors in the front rotunda
    for (const a of [Math.PI * 0.36, Math.PI * 0.50, Math.PI * 0.64]) {
      const dx = 11.45 * Math.cos(a), dz = 12.0 + 11.45 * Math.sin(a);
      mbBronze.addBox(dx, 3.85, dz, 0.32, 4.4, 2.6, colDark, { yaw: -a, groundY: 1.6 });
    }
    // 10 Monumental bronze French-Renaissance streetlamp standards along Av. Juárez forecourt!
    for (let x = -32; x <= 32; x += 8) {
      mbBronze.addLathe(x, 0.30, 26.2, [[0.26, 0.0], [0.26, 0.25], [0.16, 1.15], [0.085, 4.65], [0.20, 4.88]], 12, colDark, { groundY: 0.30 });
      mbGlow.addSphere(x, 5.38, 26.2, 0.26, 0.30, 0.26, 8, 12, colAmber, { groundY: 4.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Bronze_Entry_Doors_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "ParaninfoMusa_Root", children: childNodes, isRoot: true, extras: { shardId: "L25", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L25", title: "Paraninfo Enrique Díaz de León UdeG (MUSA)", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L25_paraninfo_udeg_musa.glb", builderScript: "build_L25.mjs",
    lat: 20.67548, lon: -103.35962, catedralOffsetM: [-1260.1, 0.0, 137.3], yawDeg: 90.0,
    dimensionsM: { widthX: 78.0, heightY: 26.0, depthZ: 56.0 }, uiAccentHex: "#D8914E",
    parts: ["ParaninfoMusa_Root", "Forecourt_Plinth_And_Steps", "Semicircular_Corner_Rotunda", "Ribbed_Cupola_And_Lantern", "North_Gallery_Arcade_Wing", "South_Gallery_Arcade_Wing", "Paired_Ionic_Pilasters", "Roof_Balustrade_And_Crest", "Bronze_Entry_Doors_And_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L25_paraninfo_udeg_musa.glb:", JSON.stringify(stats));
}

buildParaninfoMusa();
