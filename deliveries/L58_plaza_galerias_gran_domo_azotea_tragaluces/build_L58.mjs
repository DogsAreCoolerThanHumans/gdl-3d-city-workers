#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L58 — Plaza Galerías Gran Domo de Azotea y Cubierta de Tragaluces
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L58_plaza_galerias_gran_domo_azotea_tragaluces.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildGaleriasRoofDome() {
  const scene = new GltfSceneBuilder("L58_Plaza_Galerias_Gran_Domo_Azotea");

  const matConc = scene.addMaterial("Plinto_Y_Muros_Galerias", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matWhiteRoof = scene.addMaterial("Elastomerico_Blanco_Galerias", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.62 });
  const matTerra = scene.addMaterial("Pretiles_Terracota_Galerias", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.72 });
  const matSteel = scene.addMaterial("Acero_Domo_Solares_HVAC", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Domo_Tragaluces", { baseColorFactor: [0.88, 0.90, 0.84, 1], metallicFactor: 0.16, roughnessFactor: 0.10, doubleSided: true });

  const colWhite = hexToLinear("#F2EFE9");
  const colCream = hexToLinear("#DDD5C8");
  const colSand = hexToLinear("#C89D72");
  const colTerra = hexToLinear("#B5643E");
  const colDark = hexToLinear("#4A4744");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 96 x 82 m (-48..+48 X, -41..+41 Z), heightY = 20.5 m

  // 1. Base_Perimeter_Walls_016m_Plinth
  {
    const grp = scene.createMeshGroup("Base_Perimeter_Walls_016m_Plinth");
    const mb = grp.addPrimitive(matConc, "galerias_base_plinth");
    mb.addBox(0, 0.08, 0, 96.0, 0.16, 82.0, colCream, { groundY: 0.0, aoStrength: 0.26 });
    for (const sz of [-40.85, 40.85]) mb.addBox(0, 0.085, sz, 96.0, 0.17, 0.30, colWhite, { groundY: 0.0 });
    for (const sx of [-47.85, 47.85]) mb.addBox(sx, 0.085, 0, 0.30, 0.17, 82.0, colWhite, { groundY: 0.0 });
    childNodes.push(scene.addNode({ name: "Base_Perimeter_Walls_016m_Plinth", mesh: grp.index }));
  }

  // 2. MultiVolume_Mall_Core_Shell (Central stepped Plaza Galerías retail massing!)
  {
    const grp = scene.createMeshGroup("MultiVolume_Mall_Core_Shell");
    const mb = grp.addPrimitive(matConc, "galerias_core_shell");
    mb.addBox(0, 7.6, 0, 88.0, 14.8, 74.0, colCream, { groundY: 0.16, aoStrength: 0.28 });
    mb.addCorniceProfile(0, 14.6, 0, 0, 0.90, null, colWhite, { wrapRect: [88.8, 74.8], height: 0.96, groundY: 14.0 });
    // Architectural pilaster rhythm wrapping all 4 perimeter retail facades
    for (let x = -40; x <= 40; x += 8.0) {
      for (const sz of [-37.3, 37.3]) mb.addBox(x, 7.6, sz, 1.35, 14.6, 0.72, colSand, { groundY: 0.16 });
    }
    for (let z = -32; z <= 32; z += 8.0) {
      for (const sx of [-44.3, 44.3]) mb.addBox(sx, 7.6, z, 0.72, 14.6, 1.35, colSand, { groundY: 0.16 });
    }
    childNodes.push(scene.addNode({ name: "MultiVolume_Mall_Core_Shell", mesh: grp.index }));
  }

  // 3. BarrelVault_Atrium_Skylights (Cruciform barrel-vault glass skylight + central dome!)
  {
    const grp = scene.createMeshGroup("BarrelVault_Atrium_Skylights");
    const mbSteel = grp.addPrimitive(matSteel, "atrium_skylight_trusses");
    const mbGlass = grp.addPrimitive(matGlass, "atrium_skylight_glazing");

    const baseY = 15.0;
    // Central grand octagonal ribbed Plaza Galerías glass atrium dome + concentric purlin rings soaring to Y = 20.4 m!
    const rDome = 13.5, domeH = 5.2, nRibs = 24, rings = 8;
    for (let k = 0; k < nRibs; k++) {
      const a0 = (TAU * k) / nRibs, a1 = (TAU * (k + 1)) / nRibs;
      const pts = [];
      for (let r = 0; r <= rings; r++) {
        const th = (Math.PI * 0.46 * r) / rings;
        pts.push([rDome * Math.cos(th) * Math.cos(a0), baseY + domeH * Math.sin(th), rDome * Math.cos(th) * Math.sin(a0)]);
      }
      mbSteel.addTube(pts, 0.22, 12, colDark, { groundY: baseY });
      for (let r = 0; r < rings; r++) {
        const th0 = (Math.PI * 0.46 * r) / rings, th1 = (Math.PI * 0.46 * (r + 1)) / rings;
        mbGlass.addFlatQuad(
          [rDome * Math.cos(th0) * Math.cos(a0), baseY + domeH * Math.sin(th0), rDome * Math.cos(th0) * Math.sin(a0)],
          [rDome * Math.cos(th0) * Math.cos(a1), baseY + domeH * Math.sin(th0), rDome * Math.cos(th0) * Math.sin(a1)],
          [rDome * Math.cos(th1) * Math.cos(a1), baseY + domeH * Math.sin(th1), rDome * Math.cos(th1) * Math.sin(a1)],
          [rDome * Math.cos(th1) * Math.cos(a0), baseY + domeH * Math.sin(th1), rDome * Math.cos(th1) * Math.sin(a0)],
          colWhite,
          { groundY: baseY }
        );
      }
    }
    for (let r = 1; r < rings; r++) {
      const th = (Math.PI * 0.46 * r) / rings, rad = rDome * Math.cos(th);
      mbSteel.addRing(0, baseY + domeH * Math.sin(th), 0, rad - 0.14, rad + 0.14, 0.20, 48, colDark, { groundY: baseY });
    }
    const addBarrelWing = (alongX, sign) => {
      const len = 26.0, halfW = 5.4, rise = 3.4, bays = 14, segs = 16;
      for (let b = 0; b <= bays; b++) {
        const dist = 12.5 + (len * b) / bays;
        const pts = [];
        for (let s = 0; s <= segs; s++) {
          const a = (Math.PI * s) / segs;
          const u = -halfW * Math.cos(a), y = baseY + rise * Math.sin(a);
          pts.push(alongX ? [sign * dist, y, u] : [u, y, sign * dist]);
        }
        mbSteel.addTube(pts, 0.16, 10, colDark, { groundY: baseY });
        if (b < bays) {
          const distN = 12.5 + (len * (b + 1)) / bays;
          for (let s = 0; s < segs; s++) {
            const p0 = pts[s], p1 = pts[s + 1];
            const q0 = alongX ? [sign * distN, p0[1], p0[2]] : [p0[0], p0[1], sign * distN];
            const q1 = alongX ? [sign * distN, p1[1], p1[2]] : [p1[0], p1[1], sign * distN];
            mbGlass.addFlatQuad(p0, q0, q1, p1, colWhite, { groundY: baseY });
          }
        }
      }
    };
    addBarrelWing(true, -1);
    addBarrelWing(true, 1);
    addBarrelWing(false, -1);
    addBarrelWing(false, 1);
    childNodes.push(scene.addNode({ name: "BarrelVault_Atrium_Skylights", mesh: grp.index }));
  }

  // 4. White_Elastomeric_Waterproof_Decks
  {
    const grp = scene.createMeshGroup("White_Elastomeric_Waterproof_Decks");
    const mb = grp.addPrimitive(matWhiteRoof, "galerias_white_roof_decks");
    mb.addBox(0, 15.05, 0, 87.2, 0.12, 73.2, colWhite, { groundY: 15.0 });
    for (const [qx, qz] of [[-26, -21], [26, -21], [-26, 21], [26, 21]]) {
      mb.addBox(qx, 15.14, qz, 26.0, 0.06, 22.0, colWhite, { groundY: 15.0 });
    }
    childNodes.push(scene.addNode({ name: "White_Elastomeric_Waterproof_Decks", mesh: grp.index }));
  }

  // 5. Commercial_HVAC_Chiller_Yards (4 Screened commercial HVAC chiller yards in roof quadrants!)
  {
    const grp = scene.createMeshGroup("Commercial_HVAC_Chiller_Yards");
    const mbScr = grp.addPrimitive(matTerra, "chiller_louver_yards");
    const mbSteel = grp.addPrimitive(matSteel, "chiller_units_and_fans");
    for (const [qx, qz] of [[-28, -22], [28, 22]]) {
      mbScr.addBox(qx, 16.05, qz, 18.0, 1.9, 13.0, colSand, { groundY: 15.1 });
      for (let r = -1; r <= 1; r++) {
        for (let c = -1; c <= 1; c++) {
          const ux = qx + c * 4.8, uz = qz + r * 3.6;
          mbSteel.addBox(ux, 15.95, uz, 3.4, 1.5, 2.4, colWhite, { groundY: 15.1 });
          mbSteel.addRing(ux - 0.75, 16.72, uz, 0.42, 0.56, 0.14, 18, colDark, { groundY: 16.5 });
          mbSteel.addRing(ux + 0.75, 16.72, uz, 0.42, 0.56, 0.14, 18, colDark, { groundY: 16.5 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Commercial_HVAC_Chiller_Yards", mesh: grp.index }));
  }

  // 6. Rooftop_Solar_Photovoltaic_Banks (128 Commercial PV panels in NE & SW roof quadrants!)
  {
    const grp = scene.createMeshGroup("Rooftop_Solar_Photovoltaic_Banks");
    const mbSteel = grp.addPrimitive(matSteel, "galerias_solar_pv_banks");
    for (const [qx, qz] of [[28, -22], [-28, 22]]) {
      for (let row = 0; row < 5; row++) {
        const rz = qz - 8.5 + row * 4.2;
        for (let i = 0; i < 14; i++) {
          const px = qx - 11.5 + i * 1.78;
          mbSteel.addFlatQuad([px - 0.78, 15.42, rz + 0.9], [px + 0.78, 15.42, rz + 0.9], [px + 0.78, 16.08, rz - 0.9], [px - 0.78, 16.08, rz - 0.9], colDark, { groundY: 15.1 });
          mbSteel.addCylinder(px - 0.35, 15.12, rz - 0.8, 0.03, 0.03, 0.92, 12, colCream, { groundY: 15.1 });
          mbSteel.addCylinder(px + 0.35, 15.12, rz - 0.8, 0.03, 0.03, 0.92, 12, colCream, { groundY: 15.1 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Rooftop_Solar_Photovoltaic_Banks", mesh: grp.index }));
  }

  // 7. Parapet_Walls_And_Catwalks (Terracotta parapets + elevated roof maintenance catwalks!)
  {
    const grp = scene.createMeshGroup("Parapet_Walls_And_Catwalks");
    const mbTerra = grp.addPrimitive(matTerra, "galerias_terracotta_parapets");
    const mbSteel = grp.addPrimitive(matSteel, "roof_maintenance_catwalks");
    for (const sz of [-36.8, 36.8]) mbTerra.addBox(0, 15.85, sz, 88.2, 1.5, 0.45, colTerra, { groundY: 15.1 });
    for (const sx of [-43.8, 43.8]) mbTerra.addBox(sx, 15.85, 0, 0.45, 1.5, 73.6, colTerra, { groundY: 15.1 });
    // Steel roof maintenance catwalk rails ringing the central dome + twin upper safety handrails!
    mbSteel.addRing(0, 16.15, 0, 14.2, 15.4, 0.14, 64, colDark, { groundY: 15.1 });
    mbSteel.addRing(0, 17.05, 0, 15.25, 15.38, 0.08, 64, colTerra, { groundY: 16.5 });
    mbSteel.addRing(0, 16.62, 0, 15.25, 15.38, 0.06, 64, colDark, { groundY: 16.0 });
    for (let k = 0; k < 64; k++) {
      const a = (TAU * k) / 64;
      mbSteel.addCylinder(15.3 * Math.cos(a), 15.12, 15.3 * Math.sin(a), 0.04, 0.04, 1.95, 12, colDark, { groundY: 15.1 });
    }
    childNodes.push(scene.addNode({ name: "Parapet_Walls_And_Catwalks", mesh: grp.index }));
  }

  scene.addNode({ name: "Galerias_RoofDome_Root", children: childNodes, isRoot: true, extras: { shardId: "L58", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L58", title: "Plaza Galerias Gran Domo de Azotea y Cubierta de Tragaluces", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L58_plaza_galerias_gran_domo_azotea_tragaluces.glb", builderScript: "build_L58.mjs",
    lat: 20.67695, lon: -103.43265, catedralOffsetM: [-8852.6, 0.0, -25.5], yawDeg: 0.0,
    dimensionsM: { widthX: 96.0, heightY: 20.5, depthZ: 82.0 }, uiAccentHex: "#FF6B00",
    parts: ["Galerias_RoofDome_Root", "Base_Perimeter_Walls_016m_Plinth", "MultiVolume_Mall_Core_Shell", "BarrelVault_Atrium_Skylights", "White_Elastomeric_Waterproof_Decks", "Commercial_HVAC_Chiller_Yards", "Rooftop_Solar_Photovoltaic_Banks", "Parapet_Walls_And_Catwalks"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L58_plaza_galerias_gran_domo_azotea_tragaluces.glb:", JSON.stringify(stats));
}

buildGaleriasRoofDome();
