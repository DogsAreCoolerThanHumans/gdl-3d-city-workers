#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I54 — Centro Magno Atrio Escaleras y Cine
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I54_centro_magno_atrio_escaleras_y_cine.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildCentroMagnoCineAtrio() {
  const scene = new GltfSceneBuilder("I54_Centro_Magno_Atrio_Escaleras_Cine");

  const matFloor = scene.addMaterial("Marmol_CentroMagno_I54", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.44 });
  const matWall = scene.addMaterial("Muros_Cine_CentroMagno_I54", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.72 });
  const matSteel = scene.addMaterial("Escaleras_Electricas_Acero_I54", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matGlass = scene.addMaterial("Cristal_Atrio_Magno_I54", { baseColorFactor: [0.88, 0.90, 0.86, 0.40], metallicFactor: 0.20, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matCinema = scene.addMaterial("Dulceria_Taquilla_Cine_I54", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.42 });
  const matGlow = scene.addMaterial("Marquesinas_Cine_Ambar_I54", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colIvory = hexToLinear("#EDE6DA");
  const colSand = hexToLinear("#C7B8A1");
  const colTimber = hexToLinear("#8C6D4F");
  const colDark = hexToLinear("#383430");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colRed = hexToLinear("#B83B28");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m — Iconic Av. Vallarta Centro Magno multi-level atrium with criss-cross glass escalators & glowing multiplex cinema lobby!

  // 1. Walkable_Floor_Slab_Y0 (Polished checkered marble mall atrium floor + red cinema entrance carpet!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mb = grp.addPrimitive(matFloor, "centromagno_marble_floor");
    const mbCine = grp.addPrimitive(matCinema, "cinema_red_carpet");
    mb.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colIvory, { groundY: 0.0 });
    for (let ix = -9; ix <= 9; ix++) {
      for (let iz = -8; iz <= 8; iz++) mb.addBox(ix * 2.2, 0.248, iz * 2.1, 2.12, 0.02, 2.02, (Math.abs(ix) + Math.abs(iz)) % 2 === 0 ? colIvory : colSand, { groundY: 0.24 });
    }
    mbCine.addBox(0, 0.26, -11.5, 16.0, 0.024, 12.0, colRed, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Two-level retail galleries + illuminated Cinema Multiplex hall entrances on North wall!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbWall = grp.addPrimitive(matWall, "centromagno_walls");
    const mbGlow = grp.addPrimitive(matGlow, "cinema_poster_lightboxes");

    for (const sx of [-21.6, 21.6]) mbWall.addBox(sx, 6.8, 0, 0.8, 13.2, 37.6, colSand, { groundY: 0.24 });
    mbWall.addBox(0, 6.8, -18.6, 43.2, 13.2, 0.8, colDark, { groundY: 0.24 });
    for (const sx of [-13.5, 13.5]) mbWall.addBox(sx, 6.8, 18.6, 16.2, 13.2, 0.8, colIvory, { groundY: 0.24 });
    mbWall.addBox(0, 10.2, 18.6, 11.0, 6.4, 0.8, colIvory, { groundY: 7.0 });
    // 10 Illuminated movie poster lightboxes lining the Cinema Concourse wall (-18.1 Z)!
    for (let p = -4; p <= 4; p++) {
      mbWall.addBox(p * 3.2, 8.2, -18.08, 1.85, 2.55, 0.14, colGold, { groundY: 6.5 });
      mbGlow.addBox(p * 3.2, 8.2, -17.98, 1.62, 2.30, 0.06, Math.abs(p) % 2 === 0 ? colAmber : colOrange, { groundY: 6.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbWall = grp.addPrimitive(matWall, "centromagno_columns");
    const mbSteel = grp.addPrimitive(matSteel, "centromagno_column_rings");
    for (const sx of [-14.2, 14.2]) {
      for (let z = -15; z <= 15; z += 6.0) {
        mbWall.addCylinder(sx, 0.24, z, 0.42, 0.36, 12.6, 22, colIvory, { flutes: 10, fluteDepth: 0.05, groundY: 0.24 });
        mbSteel.addRing(sx, 5.6, z, 0.38, 0.48, 0.22, 20, colGold, { groundY: 5.5 });
      }
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Two-tier U-shaped Cinema & Food-Court Mezzanines + Signature Criss-Cross Twin Glass Escalator Banks!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbWall = grp.addPrimitive(matWall, "centromagno_mezzanine_slabs");
    const mbGlass = grp.addPrimitive(matGlass, "centromagno_escalator_glass");
    const mbSteel = grp.addPrimitive(matSteel, "centromagno_crisscross_escalators");

    // Level 2 Mezzanine Balcony (Y = 5.6 m) wrapping West, East & North Cinema Concourse!
    for (const sx of [-17.8, 17.8]) {
      mbWall.addBox(sx, 5.6, 0, 7.2, 0.38, 36.4, colIvory, { groundY: 5.4 });
      const rx = sx > 0 ? 14.3 : -14.3;
      mbGlass.addBox(rx, 6.4, 0, 0.08, 1.15, 36.0, [0.88, 0.90, 0.86, 0.42], { groundY: 5.8 });
      mbSteel.addTube([[rx, 7.0, -18.0], [rx, 7.0, 18.0]], 0.044, 12, colGold, { groundY: 6.8 });
    }
    mbWall.addBox(0, 5.6, -13.5, 29.0, 0.38, 9.6, colDark, { groundY: 5.4 });
    mbGlass.addBox(0, 6.4, -8.8, 28.4, 1.15, 0.08, [0.88, 0.90, 0.86, 0.42], { groundY: 5.8 });
    mbSteel.addTube([[-14.2, 7.0, -8.8], [14.2, 7.0, -8.8]], 0.044, 12, colOrange, { groundY: 6.8 });

    // FOUR Signature Criss-Cross Center-Atrium Escalators climbing between Level 1 (0.24m) and Level 2 Cinema Lobby (5.6m)!
    for (const [ex, dir] of [[-4.8, 1], [-2.2, -1], [2.2, 1], [4.8, -1]]) {
      for (let st = 0; st < 22; st++) {
        const u = st / 22;
        const ez = (dir > 0 ? 8.5 - u * 15.5 : -7.0 + u * 15.5);
        mbSteel.addBox(ex, 0.38 + u * 5.2, ez, 1.35, 0.22, 0.68, colDark, { groundY: 0.24 });
      }
      for (const dx of [-0.72, 0.72]) {
        const zA = dir > 0 ? 8.6 : -7.1, zB = dir > 0 ? -7.1 : 8.6;
        mbSteel.addTube([[ex + dx, 1.35, zA], [ex + dx, 6.55, zB]], 0.052, 14, colOrange, { groundY: 1.2 });
        mbGlass.addFlatQuad([ex + dx, 0.4, zA], [ex + dx, 5.6, zB], [ex + dx, 6.5, zB], [ex + dx, 1.3, zA], [0.88, 0.90, 0.86, 0.40], { groundY: 0.4 });
      }
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Iconic Centro Magno vaulted tubular steel space-frame skylight barrel vault!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbSteel = grp.addPrimitive(matSteel, "magno_barrel_vault_trusses");
    const mbGlass = grp.addPrimitive(matGlass, "magno_skylight_glazing");

    const ribs = 14, segs = 22;
    for (let r = 0; r < ribs; r++) {
      const rz = -17.5 + (35.0 * r) / (ribs - 1);
      const topPts = [], botPts = [];
      for (let s = 0; s <= segs; s++) {
        const u = s / segs, x = -21.0 + 42.0 * u;
        const arch = 3.2 * Math.sin(Math.PI * u);
        topPts.push([x, 10.4 + arch, rz]);
        botPts.push([x, 9.6 + arch * 0.82, rz]);
      }
      mbSteel.addTube(topPts, 0.12, 14, colDark, { groundY: 10.0 });
      mbSteel.addTube(botPts, 0.10, 12, colGold, { groundY: 9.5 });
      for (let s = 0; s < segs; s++) mbSteel.addTube([botPts[s], topPts[s + 1]], 0.044, 8, colSand, { groundY: 9.5 });
    }
    mbGlass.addBox(0, 13.4, 0, 42.6, 0.10, 36.6, [0.88, 0.90, 0.86, 0.34], { groundY: 13.0 });
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (Multiplex Cinema Box Office Ticket Island, Dulcería Popcorn Concession Counter with Glass Poppers & Velvet Stanchion Queue!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbCine = grp.addPrimitive(matCinema, "cinema_boxoffice_and_concessions");
    const mbSteel = grp.addPrimitive(matSteel, "popcorn_poppers_and_stanchions");
    const mbGlow = grp.addPrimitive(matGlow, "cinema_marquee_headers");

    // Multiplex Dulcería / Popcorn Concession Bar on Upper Cinema Concourse (Y = 5.78 m, Z = -15.5 m)
    mbCine.addBox(0, 6.32, -15.0, 14.0, 1.05, 1.85, colDark, { groundY: 5.78 });
    mbCine.addBox(0, 6.86, -15.0, 14.3, 0.08, 2.0, colGold, { groundY: 6.8 });
    mbGlow.addBox(0, 9.25, -14.8, 12.6, 0.85, 0.24, colOrange, { groundY: 8.5, aoStrength: 0.04 });
    // 4 Glass-and-Gold Cinema Popcorn Machines glowing with warm golden popcorn!
    for (const px of [-4.5, -1.5, 1.5, 4.5]) {
      mbSteel.addBox(px, 7.36, -15.0, 0.85, 0.96, 0.72, colRed, { groundY: 6.8 });
      mbGlow.addBox(px, 7.36, -14.62, 0.68, 0.72, 0.06, colAmber, { groundY: 6.9, aoStrength: 0.04 });
    }
    // Ground-floor Ticket Box Office Kiosk Island (Z = +12.5 m) + Brass Queue Stanchions & Velvet Ropes!
    mbCine.addCylinder(0, 0.24, 12.5, 2.4, 2.4, 1.08, 28, colDark, { groundY: 0.24 });
    mbCine.addCylinder(0, 3.25, 12.5, 2.8, 2.6, 0.56, 28, colRed, { groundY: 3.0 });
    mbGlow.addRing(0, 3.45, 12.5, 2.75, 2.88, 0.22, 32, colAmber, { groundY: 3.2, aoStrength: 0.04 });
    for (let s = -4; s <= 4; s++) {
      mbSteel.addCylinder(s * 1.4, 0.24, -10.5, 0.06, 0.03, 0.92, 12, colGold, { groundY: 0.24 });
      if (s < 4) mbCine.addTube([[s * 1.4, 1.08, -10.5], [(s + 0.5) * 1.4, 0.92, -10.5], [(s + 1) * 1.4, 1.08, -10.5]], 0.024, 8, colRed, { groundY: 0.8 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGlow = grp.addPrimitive(matGlow, "magno_cinema_amber_coves");
    for (const sx of [-14.4, 14.4]) mbGlow.addBox(sx, 5.42, 0, 0.22, 0.10, 35.8, colAmber, { groundY: 5.2, aoStrength: 0.04 });
    mbGlow.addBox(0, 5.42, -8.8, 28.0, 0.14, 0.24, colOrange, { groundY: 5.2, aoStrength: 0.04 });
    for (let z = -14; z <= 14; z += 4.0) {
      for (const lx of [-10, 0, 10]) mbGlow.addSphere(lx, 9.4, z, 0.22, 0.22, 0.22, 12, 16, colAmber, { groundY: 9.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I54_Root", children: childNodes, isRoot: true, extras: { shardId: "I54", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I54", title: "Centro Magno Atrio Escaleras y Cine", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I54_centro_magno_atrio_escaleras_y_cine.glb", builderScript: "build_I54.mjs",
    lat: 20.6748, lon: -103.3824, catedralOffsetM: [-3628.4, 0.0, 212.6], yawDeg: 0.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#FFB74D",
    parts: ["I54_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I54_centro_magno_atrio_escaleras_y_cine.glb:", JSON.stringify(stats));
}

buildCentroMagnoCineAtrio();
