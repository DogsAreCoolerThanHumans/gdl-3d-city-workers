#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I07 — Pasaje Morelos Cultural Subterráneo y Galerías
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "I07_pasaje_morelos_cultural_subterraneo.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPasajeMorelos() {
  const scene = new GltfSceneBuilder("I07_Pasaje_Morelos_Cultural_Subterraneo");

  const matTerrazzo = scene.addMaterial("Terrazo_Pasaje_Morelos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.40,
  });
  const matConcrete = scene.addMaterial("Concreto_Bovedas_Morelos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWood = scene.addMaterial("Librerias_Madera_Morelos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.70,
  });
  const matBrass = scene.addMaterial("Laton_Barandales_Morelos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.26,
  });
  const matGlass = scene.addMaterial("Cristal_Vitrinas_Morelos", {
    baseColorFactor: [0.90, 0.88, 0.80, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matGlow = scene.addMaterial("Vitrinas_Y_Arbotantes_Ambar", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCantera = hexToLinear("#D8C3A5");
  const colConcrete = hexToLinear("#5A524A");
  const colTerra = hexToLinear("#C86A3B");
  const colDark = hexToLinear("#3A342E");
  const colGold = hexToLinear("#E6B44C");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE5D6");

  const childNodes = [];
  // Dimensions: widthX = 24 m (-12..+12), heightY = 8.5 m, depthZ = 86 m (-43..+43)

  // -------------------------------------------------------------------------
  // 1. Terrazzo_Gallery_Walkway (24 x 86 m geometric terrazzo gallery floor!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Terrazzo_Gallery_Walkway");
    const mbFloor = grp.addPrimitive(matTerrazzo, "pasaje_terrazzo_floor");

    mbFloor.addBox(0, 0.14, 0, 24.0, 0.28, 86.0, colCantera, { groundY: 0.0, aoStrength: 0.24 });
    // Geometric brass-bordered terrazzo walkway bands along the 84 m underground cultural corridor
    for (let z = -40; z <= 40; z += 4.0) {
      mbFloor.addBox(0, 0.295, z, 22.0, 0.03, 0.28, colConcrete, { groundY: 0.28 });
      mbFloor.addBox(0, 0.30, z + 2.0, 3.6, 0.03, 1.8, (Math.round(z) % 8 === 0) ? colTerra : colIvory, { groundY: 0.28 });
    }
    for (const sx of [-6.5, 6.5]) {
      mbFloor.addBox(sx, 0.295, 0, 0.34, 0.03, 84.0, colGold, { groundY: 0.28 });
    }

    childNodes.push(scene.addNode({ name: "Terrazzo_Gallery_Walkway", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Vaulted_Concrete_Ceiling_Ribs (Rhythmic subterranean vaulted arches!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Vaulted_Concrete_Ceiling_Ribs");
    const mbConc = grp.addPrimitive(matConcrete, "vaulted_concrete_ribs_and_walls");

    // Outer subterranean retaining gallery walls (±11.6 m)
    for (const sx of [-11.6, 11.6]) {
      mbConc.addBox(sx, 3.2, 0, 0.80, 6.0, 85.0, colCantera, { groundY: 0.28 });
    }
    // 26 Sculpted rhythmic parabolic vaulted concrete ceiling ribs + fluted gallery wall columns!
    const numRibs = 26;
    const arcSegs = 22;
    for (let r = 0; r < numRibs; r++) {
      const rz = -41.0 + (82.0 * r) / (numRibs - 1);
      const pts = [];
      for (let s = 0; s <= arcSegs; s++) {
        const a = (Math.PI * s) / arcSegs;
        pts.push([-11.4 * Math.cos(a), 4.6 + 3.4 * Math.sin(a), rz]);
      }
      mbConc.addTube(pts, 0.32, 12, colConcrete, { groundY: 4.0 });
      // Fluted gallery side support pilasters under every rib
      for (const sx of [-11.2, 11.2]) {
        mbConc.addCylinder(sx, 0.28, rz, 0.32, 0.28, 4.4, 16, colCantera, { flutes: 8, fluteDepth: 0.07, rings: 2, groundY: 0.28 });
      }
      // Coffered concrete vault deck between ribs (leaving 3 central skylight lightwells open!)
      if (r < numRibs - 1) {
        const rzN = -41.0 + (82.0 * (r + 1)) / (numRibs - 1);
        const isLightwell = Math.abs(rz + 22) < 3.5 || Math.abs(rz) < 3.5 || Math.abs(rz - 22) < 3.5;
        for (let s = 0; s < arcSegs; s++) {
          if (isLightwell && s >= 6 && s <= 11) continue;
          const p0 = pts[s], p1 = pts[s + 1];
          mbConc.addFlatQuad(p0, p1, [p1[0], p1[1], rzN], [p0[0], p0[1], rzN], shadeColor(colCantera, 0.90), { groundY: 4.5 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Vaulted_Concrete_Ceiling_Ribs", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Recessed_Exhibition_Vitrines (Illuminated photography exhibition cases!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Recessed_Exhibition_Vitrines");
    const mbBrass = grp.addPrimitive(matBrass, "vitrine_brass_frames");
    const mbGlass = grp.addPrimitive(matGlass, "vitrine_glass_fronts");
    const mbGlow = grp.addPrimitive(matGlow, "vitrine_backlit_photo_prints");

    // 16 Illuminated fine-art photography & Centro Histórico exhibition vitrines lining the central spine & side bays!
    const vZs = [-30, -14, -6, 6, 14, 30];
    for (let i = 0; i < vZs.length; i++) {
      const vz = vZs[i];
      // Free-standing double-sided museum photography display monolith centered in gallery
      mbBrass.addBox(0, 1.65, vz, 0.65, 2.75, 4.2, colDark, { groundY: 0.28 });
      mbGlass.addBox(0, 1.85, vz, 0.72, 1.95, 3.8, colIvory, { groundY: 0.8 });
      for (const sx of [-0.34, 0.34]) {
        mbGlow.addBox(sx, 1.85, vz, 0.04, 1.55, 3.3, i % 2 === 0 ? colAmber : colGold, { groundY: 0.8, aoStrength: 0.04 });
      }
      // Side-wall recessed exhibition lightboxes on West & East walls
      for (const side of [-1, 1]) {
        mbBrass.addBox(side * 10.95, 2.15, vz, 0.35, 2.4, 3.8, colDark, { groundY: 0.8 });
        mbGlow.addBox(side * 10.75, 2.15, vz, 0.05, 1.85, 3.2, colAmber, { groundY: 0.8, aoStrength: 0.04 });
      }
    }

    childNodes.push(scene.addNode({ name: "Recessed_Exhibition_Vitrines", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Bookstore_Gallery_Alcoves (Independent Pasaje Morelos bookshop alcoves!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Bookstore_Gallery_Alcoves");
    const mbWood = grp.addPrimitive(matWood, "bookstore_shelving_counters");
    const mbBooks = grp.addPrimitive(matConcrete, "colorful_book_rows");

    const bookCols = [colTerra, colGold, colCantera, colDark, colIvory];
    // 12 Independent Guadalajara cultural bookstore & artisan print alcoves tucked into side walls (±9.2 m)
    for (const sx of [-1, 1]) {
      for (const az of [-22, -10, 0, 10, 22, 34]) {
        const bx = sx * 9.8;
        // Floor-to-ceiling timber bookcase bays + front reading/checkout counter
        mbWood.addBox(bx + sx * 1.1, 2.15, az, 0.45, 3.7, 5.2, colDark, { groundY: 0.28 });
        for (let sh = 0; sh < 5; sh++) {
          const sy = 0.72 + sh * 0.68;
          mbWood.addBox(bx + sx * 0.85, sy, az, 0.42, 0.06, 5.0, colTerra, { groundY: 0.28 });
          for (let b = -5; b <= 5; b++) {
            mbBooks.addBox(bx + sx * 0.85, sy + 0.22, az + b * 0.42, 0.26, 0.34 + (Math.abs(b) % 2) * 0.08, 0.32, bookCols[(sh + Math.abs(b)) % 5], {
              groundY: sy,
            });
          }
        }
        // Bookstore display counter table + stacked art catalogs
        mbWood.addBox(bx - sx * 1.2, 0.76, az, 0.85, 0.96, 3.4, colTerra, { groundY: 0.28 });
      }
    }

    childNodes.push(scene.addNode({ name: "Bookstore_Gallery_Alcoves", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Skylight_Atrium_Lightwells (3 Glazed street-level overhead lightwells!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Skylight_Atrium_Lightwells");
    const mbConc = grp.addPrimitive(matConcrete, "lightwell_shaft_curbs");
    const mbGlass = grp.addPrimitive(matGlass, "lightwell_skylight_glazing");
    const mbBrass = grp.addPrimitive(matBrass, "lightwell_steel_mullions");

    // 3 Dramatic sunken glazed skylight lightwells dropping daylight down into the underground gallery (Z = -22, 0, +22 m)
    for (const lz of [-22, 0, 22]) {
      mbConc.addBox(0, 7.65, lz, 8.8, 1.45, 7.2, colCantera, { groundY: 6.5 });
      mbGlass.addBox(0, 8.38, lz, 8.2, 0.14, 6.6, colIvory, { groundY: 7.5 });
      for (let i = -3; i <= 3; i++) {
        mbBrass.addBox(i * 1.25, 8.32, lz, 0.10, 0.24, 6.8, colDark, { groundY: 7.5 });
      }
      for (let j = -2; j <= 2; j++) {
        mbBrass.addBox(0, 8.32, lz + j * 1.55, 8.4, 0.24, 0.10, colDark, { groundY: 7.5 });
      }
    }

    childNodes.push(scene.addNode({ name: "Skylight_Atrium_Lightwells", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Stepped_Access_Stairways (Grand terrazzo staircases rising at N & S ends!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stepped_Access_Stairways");
    const mbStone = grp.addPrimitive(matTerrazzo, "grand_access_stairways");

    // Monumental stepped terrazzo stairways climbing from gallery floor up toward Plaza de la Liberación (-Z) & Plaza Tapatía (+Z)
    for (const dir of [-1, 1]) {
      const steps = 14;
      for (let s = 0; s < steps; s++) {
        const sy = 0.28 + s * 0.28;
        const sz = dir * (34.5 + s * 0.56);
        mbStone.addBox(0, sy * 0.5 + 0.14, sz, 11.4, sy, 0.62, s % 2 === 0 ? colCantera : colIvory, { groundY: 0.28 });
      }
    }

    childNodes.push(scene.addNode({ name: "Stepped_Access_Stairways", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Brass_Handrails_And_Benches (Brushed-brass stair rails & gallery benches!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Brass_Handrails_And_Benches");
    const mbBrass = grp.addPrimitive(matBrass, "brushed_brass_stair_rails");
    const mbWood = grp.addPrimitive(matWood, "gallery_hardwood_benches");

    // Brushed-brass double stair handrails ascending both grand access staircases
    for (const dir of [-1, 1]) {
      for (const sx of [-5.5, 0.0, 5.5]) {
        mbBrass.addTube([[sx, 1.35, dir * 34.5], [sx, 5.25, dir * 42.2]], 0.055, 10, colGold, { groundY: 0.5 });
        for (let p = 0; p < 6; p++) {
          const t = p / 5;
          mbBrass.addCylinder(sx, 0.28 + 3.9 * t, dir * (34.5 + 7.7 * t), 0.032, 0.032, 1.05, 8, colGold, { groundY: 0.28 });
        }
      }
    }
    // 12 Sculpted gallery slatted hardwood & brass visitor benches along gallery spine
    for (const bz of [-26, -18, -10, -2, 10, 18, 26]) {
      for (const sx of [-4.6, 4.6]) {
        mbWood.addBox(sx, 0.74, bz, 0.68, 0.10, 2.8, colTerra, { groundY: 0.28 });
        for (const dz of [-1.1, 1.1]) {
          mbBrass.addBox(sx, 0.50, bz + dz, 0.64, 0.44, 0.12, colGold, { groundY: 0.28 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Brass_Handrails_And_Benches", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Wall_Sconce_Array (36 Warm architectural sconces & ceiling pendants!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Wall_Sconce_Array");
    const mbBrass = grp.addPrimitive(matBrass, "sconce_brass_housings");
    const mbGlow = grp.addPrimitive(matGlow, "warm_amber_sconce_lamps");

    for (let z = -36; z <= 36; z += 4) {
      for (const sx of [-1, 1]) {
        mbBrass.addCylinder(sx * 11.12, 3.25, z, 0.12, 0.12, 0.48, 16, colGold, { groundY: 3.0 });
        mbGlow.addSphere(sx * 11.12, 3.80, z, 0.14, 0.14, 0.14, 10, 14, colAmber, { groundY: 3.0, aoStrength: 0.04 });
      }
      mbBrass.addCylinder(0, 6.2, z, 0.025, 0.025, 1.6, 10, colGold, { groundY: 6.0 });
      mbGlow.addBox(0, 6.12, z, 3.4, 0.14, 0.24, colAmber, { groundY: 6.0, aoStrength: 0.04 });
      mbGlow.addSphere(-1.5, 6.05, z, 0.14, 0.14, 0.14, 8, 10, colAmber, { groundY: 6.0, aoStrength: 0.04 });
      mbGlow.addSphere(1.5, 6.05, z, 0.14, 0.14, 0.14, 8, 10, colAmber, { groundY: 6.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Warm_Wall_Sconce_Array", mesh: grp.index }));
  }

  scene.addNode({
    name: "PasajeMorelos_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "I07",
      location: "Pasaje Morelos Subterráneo — Centro Histórico de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "I07",
    title: "Pasaje Morelos Cultural Subterráneo y Galerías",
    category: "interior",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "I07_pasaje_morelos_cultural_subterraneo.glb",
    builderScript: "build_I07.mjs",
    lat: 20.67652,
    lon: -103.3448,
    catedralOffsetM: [280.7, 0.0, 22.1],
    yawDeg: 90.0,
    dimensionsM: { widthX: 24.0, heightY: 8.5, depthZ: 86.0 },
    uiAccentHex: "#FFB74D",
    parts: [
      "PasajeMorelos_Root",
      "Terrazzo_Gallery_Walkway",
      "Vaulted_Concrete_Ceiling_Ribs",
      "Recessed_Exhibition_Vitrines",
      "Bookstore_Gallery_Alcoves",
      "Skylight_Atrium_Lightwells",
      "Stepped_Access_Stairways",
      "Brass_Handrails_And_Benches",
      "Warm_Wall_Sconce_Array",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I07_pasaje_morelos_cultural_subterraneo.glb:", JSON.stringify(stats));
}

buildPasajeMorelos();
