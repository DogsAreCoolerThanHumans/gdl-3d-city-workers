#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I02 — Capilla Mayor Hospicio Cabañas Cúpula Interior
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "I02_capilla_mayor_cabanas_interior.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCapillaCabanas() {
  const scene = new GltfSceneBuilder("I02_Capilla_Mayor_Hospicio_Cabanas_Interior");

  const matCantera = scene.addMaterial("Cantera_Tolsa_Cabanas", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78, doubleSided: true });
  const matMural = scene.addMaterial("Fresco_Hombre_De_Fuego_Orozco", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.64, doubleSided: true });
  const matWood = scene.addMaterial("Bancas_Museo_Cabanas", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.62 });
  const matGlow = scene.addMaterial("Linternilla_Y_Uplights_Cabanas", { baseColorFactor: [1, 0.90, 0.62, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.56, 0.12] });

  const colCantera = hexToLinear("#E2CBB0");
  const colCrimson = hexToLinear("#C84B31");
  const colFire = hexToLinear("#FF6B00");
  const colOchre = hexToLinear("#8F5A3C");
  const colDark = hexToLinear("#3A322C");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE3CE");

  const childNodes = [];
  // Dimensions: 34 x 42 m (-17..+17 X, -21..+21 Z), heightY = 32.5 m — UNESCO Greek-cross chapel interior!

  // 1. Inlaid_Cantera_Chapel_Floor
  {
    const grp = scene.createMeshGroup("Inlaid_Cantera_Chapel_Floor");
    const mb = grp.addPrimitive(matCantera, "inlaid_chapel_floor");
    mb.addBox(0, 0.15, 0, 34.0, 0.30, 42.0, colCantera, { groundY: 0.0, aoStrength: 0.24 });
    // Concentric inlaid stone compass rings directly beneath El Hombre de Fuego dome!
    for (const [r0, r1, col] of [[2.8, 3.6, colOchre], [5.8, 6.8, colDark], [9.2, 10.4, colOchre]]) {
      mb.addRing(0, 0.31, 0, r0, r1, 0.03, 48, col, { groundY: 0.30 });
    }
    for (let x = -14; x <= 14; x += 3.5) mb.addBox(x, 0.315, 0, 0.16, 0.02, 40.0, colDark, { groundY: 0.30 });
    for (let z = -18; z <= 18; z += 3.5) mb.addBox(0, 0.315, z, 32.0, 0.02, 0.16, colDark, { groundY: 0.30 });
    childNodes.push(scene.addNode({ name: "Inlaid_Cantera_Chapel_Floor", mesh: grp.index }));
  }

  // 2. Paired_Doric_Pier_Arcades (Monumental Manuel Tolsá paired neoclassical Doric columns!)
  {
    const grp = scene.createMeshGroup("Paired_Doric_Pier_Arcades");
    const mb = grp.addPrimitive(matCantera, "paired_doric_piers_and_walls");

    // Outer enclosing chapel perimeter walls (±16.6 X, ±20.6 Z, height 16.5 m)
    for (const sx of [-16.6, 16.6]) mb.addBox(sx, 8.4, 0, 0.8, 16.2, 41.2, colCantera, { groundY: 0.30 });
    for (const sz of [-20.6, 20.6]) mb.addBox(0, 8.4, sz, 33.2, 16.2, 0.8, colCantera, { groundY: 0.30 });

    // 4 Massive crossing piers + paired fluted Doric columns supporting the great dome arches!
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = sx * 8.2, pz = sz * 8.2;
        mb.addBox(px, 7.6, pz, 3.2, 14.6, 3.2, colIvory, { groundY: 0.30 });
        for (const [dx, dz] of [[-1.65, -0.75], [-1.65, 0.75], [1.65, -0.75], [1.65, 0.75]]) {
          mb.addCylinder(px + dx, 0.30, pz + dz, 0.44, 0.38, 13.8, 20, colCantera, { flutes: 12, fluteDepth: 0.07, rings: 4, groundY: 0.30 });
        }
      }
    }
    // Side nave neoclassical Doric colonnade arcades along West & East flanks
    mb.addArcadeRow(-9.8, 0.30, 0, 5, 6.8, 11.4, 1.25, 1.05, colIvory, { yaw: Math.PI * 0.5, segs: 14, groundY: 0.30 });
    mb.addArcadeRow(9.8, 0.30, 0, 5, 6.8, 11.4, 1.25, 1.05, colIvory, { yaw: -Math.PI * 0.5, segs: 14, groundY: 0.30 });
    childNodes.push(scene.addNode({ name: "Paired_Doric_Pier_Arcades", mesh: grp.index }));
  }

  // 3. Coffered_Barrel_Vaults (4 Monumental coffered neoclassical barrel vaults!)
  {
    const grp = scene.createMeshGroup("Coffered_Barrel_Vaults");
    const mb = grp.addPrimitive(matCantera, "coffered_barrel_vaults");
    const mbMural = grp.addPrimitive(matMural, "vault_fresco_panels");

    const springY = 14.2, rise = 5.4, halfW = 7.6, segs = 16;
    // North, South, West & East coffered barrel vaults spanning all 4 Greek-cross chapel arms with recessed coffer ribs!
    for (const [zA, zB] of [[-20.2, -8.4], [8.4, 20.2]]) {
      const bays = 12;
      for (let b = 0; b <= bays; b++) {
        const z = zA + ((zB - zA) * b) / bays;
        const pts = [];
        for (let s = 0; s <= 24; s++) {
          const a = (Math.PI * s) / 24;
          pts.push([-halfW * Math.cos(a), springY + rise * Math.sin(a), z]);
        }
        mb.addTube(pts, 0.24, 12, colIvory, { groundY: 14.0 });
        if (b < bays) {
          const zN = zA + ((zB - zA) * (b + 1)) / bays;
          for (let s = 0; s < 24; s++) {
            const p0 = pts[s], p1 = pts[s + 1];
            mbMural.addFlatQuad(p0, p1, [p1[0], p1[1], zN], [p0[0], p0[1], zN], (b + s) % 2 === 0 ? colCantera : shadeColor(colOchre, 0.92), { groundY: 14.0 });
          }
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Coffered_Barrel_Vaults", mesh: grp.index }));
  }

  // 4. Pendentive_Arches_And_Cornice (4 Great crossing triumphal arches + circular drum cornice!)
  {
    const grp = scene.createMeshGroup("Pendentive_Arches_And_Cornice");
    const mb = grp.addPrimitive(matCantera, "pendentives_and_crossing_arches");
    mb.addArch(0, 11.4, -8.2, 16.4, 8.2, 1.45, 0.95, 22, colIvory, { groundY: 11.0 });
    mb.addArch(0, 11.4, 8.2, 16.4, 8.2, 1.45, 0.95, 22, colIvory, { groundY: 11.0 });
    mb.addArch(-8.2, 11.4, 0, 16.4, 8.2, 1.45, 0.95, 22, colIvory, { yaw: Math.PI * 0.5, groundY: 11.0 });
    mb.addArch(8.2, 11.4, 0, 16.4, 8.2, 1.45, 0.95, 22, colIvory, { yaw: Math.PI * 0.5, groundY: 11.0 });
    mb.addRing(0, 18.8, 0, 7.6, 9.2, 0.95, 48, colIvory, { groundY: 18.0 });
    childNodes.push(scene.addNode({ name: "Pendentive_Arches_And_Cornice", mesh: grp.index }));
  }

  // 5. Double_Ring_Drum_Colonnade (Iconic Manuel Tolsá double-ring 32-column illuminated drum!)
  {
    const grp = scene.createMeshGroup("Double_Ring_Drum_Colonnade");
    const mb = grp.addPrimitive(matCantera, "double_ring_drum_columns");
    const mbGlow = grp.addPrimitive(matGlow, "drum_clerestory_windows");

    const dY = 19.6, dH = 5.6;
    // Outer drum wall + 16 inner & 16 outer fluted neoclassical Ionic drum columns (32 columns!)
    mb.addCylinder(0, dY, 0, 8.8, 8.8, dH, 40, colCantera, { capTop: false, capBottom: false, groundY: dY });
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      mb.addCylinder(7.65 * Math.cos(a), dY, 7.65 * Math.sin(a), 0.28, 0.24, dH, 16, colIvory, { flutes: 10, fluteDepth: 0.07, rings: 3, groundY: dY });
      mb.addCylinder(8.45 * Math.cos(a), dY, 8.45 * Math.sin(a), 0.26, 0.22, dH, 14, colCantera, { groundY: dY });
      const aW = a + Math.PI / 16;
      mbGlow.addBox(8.62 * Math.cos(aW), dY + 2.8, 8.62 * Math.sin(aW), 0.16, 3.6, 1.65, colAmber, { yaw: -aW, groundY: dY, aoStrength: 0.04 });
    }
    mb.addRing(0, dY + dH - 0.2, 0, 7.3, 9.0, 0.65, 48, colIvory, { groundY: dY + 5.0 });
    childNodes.push(scene.addNode({ name: "Double_Ring_Drum_Colonnade", mesh: grp.index }));
  }

  // 6. Warm_Mural_Hemispherical_Dome (José Clemente Orozco's fiery "El Hombre de Fuego" cupola!)
  {
    const grp = scene.createMeshGroup("Warm_Mural_Hemispherical_Dome");
    const mbMural = grp.addPrimitive(matMural, "orozco_fiery_dome_fresco");

    // 64x36 ultra-high-res hemispherical dome painted with swirling vertex-colored fiery crimson, orange & ochre Orozco flames!
    const domeY = 25.4, rD = 7.75, hD = 5.4, segs = 64, rings = 32;
    for (let r = 0; r < rings; r++) {
      const th0 = (Math.PI * 0.45 * r) / rings, th1 = (Math.PI * 0.45 * (r + 1)) / rings;
      for (let k = 0; k < segs; k++) {
        const a0 = (TAU * k) / segs, a1 = (TAU * (k + 1)) / segs;
        const swirl = Math.sin(a0 * 4.0 + r * 0.28);
        const col = r >= 22 ? (swirl > 0 ? colFire : colAmber) : r >= 11 ? (swirl > 0.2 ? colFire : colCrimson) : (swirl > 0 ? colOchre : colDark);
        mbMural.addFlatQuad(
          [rD * Math.cos(th0) * Math.cos(a0), domeY + hD * Math.sin(th0), rD * Math.cos(th0) * Math.sin(a0)],
          [rD * Math.cos(th1) * Math.cos(a0), domeY + hD * Math.sin(th1), rD * Math.cos(th1) * Math.sin(a0)],
          [rD * Math.cos(th1) * Math.cos(a1), domeY + hD * Math.sin(th1), rD * Math.cos(th1) * Math.sin(a1)],
          [rD * Math.cos(th0) * Math.cos(a1), domeY + hD * Math.sin(th0), rD * Math.cos(th0) * Math.sin(a1)],
          col,
          { groundY: 20.0, aoStrength: 0.08 }
        );
      }
    }
    // 16 Sculpted coffered plaster dome meridian ribs + 8 concentric molding rings framing Orozco's mural!
    for (let k = 0; k < 24; k++) {
      const a = (TAU * k) / 24;
      const pts = [];
      for (let r = 0; r <= 20; r++) {
        const th = (Math.PI * 0.45 * r) / 20;
        pts.push([(rD - 0.14) * Math.cos(th) * Math.cos(a), domeY + hD * Math.sin(th), (rD - 0.14) * Math.cos(th) * Math.sin(a)]);
      }
      mbMural.addTube(pts, 0.11, 12, colIvory, { groundY: 20.0 });
    }
    for (let r = 2; r < 14; r += 2) {
      const th = (Math.PI * 0.45 * r) / 16, rad = (rD - 0.12) * Math.cos(th);
      mbMural.addRing(0, domeY + hD * Math.sin(th), 0, rad - 0.10, rad + 0.10, 0.14, 48, colIvory, { groundY: 20.0 });
    }
    childNodes.push(scene.addNode({ name: "Warm_Mural_Hemispherical_Dome", mesh: grp.index }));
  }

  // 7. Skylight_Lantern_Crown (Soaring 32.5 m glowing skylight lantern crowning the cupola!)
  {
    const grp = scene.createMeshGroup("Skylight_Lantern_Crown");
    const mbStone = grp.addPrimitive(matCantera, "lantern_crown_columns");
    const mbGlow = grp.addPrimitive(matGlow, "lantern_oculus_light");
    const lanY = 30.2;
    mbStone.addRing(0, lanY, 0, 1.35, 1.95, 0.35, 24, colIvory, { groundY: lanY });
    for (let k = 0; k < 10; k++) {
      const a = (TAU * k) / 10;
      mbStone.addCylinder(1.55 * Math.cos(a), lanY, 1.55 * Math.sin(a), 0.14, 0.12, 1.85, 10, colIvory, { groundY: lanY });
    }
    mbGlow.addCylinder(0, lanY + 1.85, 0, 1.65, 0.35, 0.45, 24, colAmber, { groundY: lanY + 1.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Skylight_Lantern_Crown", mesh: grp.index }));
  }

  // 8. Museum_Viewing_Benches (Circular supine reclining museum benches for admiring Orozco's dome!)
  {
    const grp = scene.createMeshGroup("Museum_Viewing_Benches");
    const mbWood = grp.addPrimitive(matWood, "reclining_museum_benches");
    const mbGlow = grp.addPrimitive(matGlow, "gallery_floor_uplights");

    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      const bx = 5.4 * Math.cos(a), bz = 5.4 * Math.sin(a);
      mbWood.addBox(bx, 0.56, bz, 1.15, 0.16, 2.85, colOchre, { yaw: -a, groundY: 0.30 });
      mbWood.addBox(bx, 0.38, bz, 0.92, 0.16, 2.45, colDark, { yaw: -a, groundY: 0.30 });
      mbGlow.addCylinder(7.2 * Math.cos(a), 0.30, 7.2 * Math.sin(a), 0.16, 0.16, 0.22, 12, colAmber, { groundY: 0.30, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Museum_Viewing_Benches", mesh: grp.index }));
  }

  scene.addNode({ name: "CapillaCabanas_Root", children: childNodes, isRoot: true, extras: { shardId: "I02", muralist: "José Clemente Orozco", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I02", title: "Capilla Mayor Hospicio Cabañas Cúpula Interior", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "I02_capilla_mayor_cabanas_interior.glb", builderScript: "build_I02.mjs",
    lat: 20.67706, lon: -103.33758, catedralOffsetM: [1031.3, 0.0, -37.6], yawDeg: 90.0,
    dimensionsM: { widthX: 34.0, heightY: 32.5, depthZ: 42.0 }, uiAccentHex: "#FF6B00",
    parts: ["CapillaCabanas_Root", "Inlaid_Cantera_Chapel_Floor", "Paired_Doric_Pier_Arcades", "Coffered_Barrel_Vaults", "Pendentive_Arches_And_Cornice", "Double_Ring_Drum_Colonnade", "Warm_Mural_Hemispherical_Dome", "Skylight_Lantern_Crown", "Museum_Viewing_Benches"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I02_capilla_mayor_cabanas_interior.glb:", JSON.stringify(stats));
}

buildCapillaCabanas();
