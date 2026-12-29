#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P14 — Pack Paisaje Agave Azul y Piedra Volcánica
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P14_pack_paisaje_agave_piedra_volcanica.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * High-density sculpted Agave tequilana rosette: central pineapple heart (piña) +
 * 3 concentric tiers of thick curved sword-like fleshy sage-jade leaves (Zero-Blue!).
 */
function addSculptedAgave(mb, cx, y0, cz, scale, colBase, colDark, seed) {
  const rng = makeRng(seed);
  // Central basal piña core
  mb.addSphere(cx, y0 + 0.34 * scale, cz, 0.32 * scale, 0.36 * scale, 0.32 * scale, 7, 10, colDark, { groundY: y0 });

  const tiers = [
    { count: 18, elev: 0.22, reach: 1.58, w: 0.14, col: colDark },
    { count: 16, elev: 0.56, reach: 1.42, w: 0.13, col: colBase },
    { count: 12, elev: 0.94, reach: 1.18, w: 0.11, col: shadeColor(colBase, 1.12) },
    { count: 8, elev: 1.28, reach: 0.86, w: 0.09, col: shadeColor(colBase, 1.18) },
  ];

  for (let ti = 0; ti < tiers.length; ti++) {
    const t = tiers[ti];
    for (let k = 0; k < t.count; k++) {
      const a = (TAU * k) / t.count + ti * 0.42 + (rng() - 0.5) * 0.14;
      const len = t.reach * scale * (0.90 + 0.22 * rng());
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = -sa, pz = ca; // lateral width tangent

      // 6-segment tapered arching fleshy agave sword blade (thick at base -> razor spine tip)
      const segs = 6;
      const pts = [];
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const r = (0.16 + len * u) * Math.cos(t.elev * (1.0 - 0.25 * u));
        const y = y0 + 0.22 * scale + len * u * Math.sin(t.elev) - 0.22 * scale * u * u * (1.1 - ti * 0.25);
        pts.push([cx + r * ca, Math.max(y0 + 0.06, y), cz + r * sa]);
      }
      for (let s = 0; s < segs; s++) {
        const u0 = s / segs, u1 = (s + 1) / segs;
        const hw0 = t.w * scale * (1.0 - 0.78 * u0);
        const hw1 = t.w * scale * (1.0 - 0.88 * u1);
        const thick0 = hw0 * 0.42, thick1 = hw1 * 0.35;
        const p0 = pts[s], p1 = pts[s + 1];
        const L0 = [p0[0] - px * hw0, p0[1] + thick0 * 0.3, p0[2] - pz * hw0];
        const R0 = [p0[0] + px * hw0, p0[1] + thick0 * 0.3, p0[2] + pz * hw0];
        const B0 = [p0[0], p0[1] - thick0, p0[2]];
        const L1 = [p1[0] - px * hw1, p1[1] + thick1 * 0.3, p1[2] - pz * hw1];
        const R1 = [p1[0] + px * hw1, p1[1] + thick1 * 0.3, p1[2] + pz * hw1];
        const B1 = [p1[0], p1[1] - thick1, p1[2]];
        const lc = shadeColor(t.col, 0.92 + 0.14 * u1);
        mb.addFlatQuad(L0, R0, R1, L1, lc, { groundY: y0, aoStrength: 0.22 });
        mb.addFlatQuad(B0, L0, L1, B1, shadeColor(lc, 0.80), { groundY: y0, aoStrength: 0.28 });
        mb.addFlatQuad(R0, B0, B1, R1, shadeColor(lc, 0.84), { groundY: y0, aoStrength: 0.28 });
      }
    }
  }
}

function buildPaisajeAgaveVolcanico() {
  const scene = new GltfSceneBuilder("P14_Pack_Paisaje_Agave_Piedra_Volcanica");

  const matRedEarth = scene.addMaterial("Tierra_Roja_Tequila_Jalisco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.94,
  });
  const matAgave = scene.addMaterial("Agave_Tequilana_Salvia_Jade", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
  });
  const matBasalt = scene.addMaterial("Piedra_Volcanica_Basalto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.90,
  });
  const matPinaWood = scene.addMaterial("Pinas_Agave_Y_Madera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matSteel = scene.addMaterial("Coa_De_Jima_Acero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.32,
  });

  // Palette from WORK_QUEUE.json (STRICT Zero-Blue sage-jade & volcanic earth)
  const colSage = hexToLinear("#4F7252");
  const colSageDark = hexToLinear("#3A5A3E");
  const colRedEarth = hexToLinear("#7A5234");
  const colBasalt = hexToLinear("#5A524B");
  const colPinaCream = hexToLinear("#C8A67D");
  const colOchreWood = hexToLinear("#D8914E");
  const colSilver = hexToLinear("#CFCBC4");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Furrowed_RedEarth_Terraces (18 x 14 m Jalisco volcanic soil ridges, Y=0)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Furrowed_RedEarth_Terraces");
    const mb = grp.addPrimitive(matRedEarth, "red_earth_furrowed_mounds");

    // Base volcanic red-earth terrain plinth resting strictly at Y = 0.000 m
    mb.addBox(0, 0.14, 0, 17.8, 0.28, 13.8, colRedEarth, { groundY: 0.0, aoStrength: 0.30 });
    // 6 Sculpted parallel Jalisco agave agricultural furrow ridges running along X
    for (let r = 0; r < 6; r++) {
      const fz = -5.0 + r * 2.0;
      const ridgeH = 0.30 + (r % 2) * 0.08;
      mb.addBox(0, 0.28 + ridgeH * 0.4, fz, 16.4, ridgeH * 0.8, 1.32, shadeColor(colRedEarth, 0.92 + (r % 3) * 0.06), {
        groundY: 0.0,
        aoStrength: 0.28,
      });
      mb.addBox(0, 0.28 + ridgeH * 0.85, fz, 16.0, ridgeH * 0.3, 0.72, shadeColor(colRedEarth, 1.06), { groundY: 0.0 });
    }

    childNodes.push(scene.addNode({ name: "Furrowed_RedEarth_Terraces", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Mature_Agave_Rosettes_6x (6 large sculpted mature Agave tequilana!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Mature_Agave_Rosettes_6x");
    const mb = grp.addPrimitive(matAgave, "mature_agave_rosettes");

    const maturePos = [
      [-6.0, -3.0, 1.18], [-1.5, -3.0, 1.26], [3.2, -3.0, 1.15],
      [-5.2, 1.0, 1.22], [0.0, 1.0, 1.32], [4.6, 1.0, 1.18],
    ];
    for (let i = 0; i < maturePos.length; i++) {
      const [ax, az, sc] = maturePos[i];
      addSculptedAgave(mb, ax, 0.42, az, sc, colSage, colSageDark, 4100 + i * 97);
    }

    childNodes.push(scene.addNode({ name: "Mature_Agave_Rosettes_6x", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Juvenile_Agave_Cluster_6x (6 young hijuelo rosettes along foreground furrows)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Juvenile_Agave_Cluster_6x");
    const mb = grp.addPrimitive(matAgave, "juvenile_agave_rosettes");

    const juvPos = [
      [-6.8, 4.8, 0.72], [-3.8, 4.8, 0.80], [-0.8, 4.8, 0.68],
      [2.2, 4.8, 0.76], [5.8, -1.0, 0.74], [-7.2, -0.8, 0.70],
    ];
    for (let i = 0; i < juvPos.length; i++) {
      const [ax, az, sc] = juvPos[i];
      addSculptedAgave(mb, ax, 0.40, az, sc, shadeColor(colSage, 1.08), colSageDark, 7200 + i * 113);
    }

    childNodes.push(scene.addNode({ name: "Juvenile_Agave_Cluster_6x", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Volcanic_Basalt_Outcrops (Stacked porous dark volcanic Jalisco boulders)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Volcanic_Basalt_Outcrops");
    const mb = grp.addPrimitive(matBasalt, "volcanic_basalt_boulders");

    const rng = makeRng(8844);
    const outcropCenters = [[-6.8, -5.2], [6.8, -4.8], [7.2, 3.6], [-2.5, -5.4]];
    for (const [ox, oz] of outcropCenters) {
      for (let k = 0; k < 8; k++) {
        const bx = ox + (rng() - 0.5) * 2.6;
        const bz = oz + (rng() - 0.5) * 2.0;
        const rx = 0.45 + rng() * 0.75;
        const ry = 0.32 + rng() * 0.52;
        const rz = 0.42 + rng() * 0.68;
        mb.addSphere(bx, 0.28 + ry * 0.68, bz, rx, ry, rz, 6, 8, shadeColor(colBasalt, 0.78 + rng() * 0.38), {
          groundY: 0.28,
          aoStrength: 0.34,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Volcanic_Basalt_Outcrops", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Dry_Stacked_Stone_Field_Wall (Traditional Jalisco cerca de piedra seca!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Dry_Stacked_Stone_Field_Wall");
    const mb = grp.addPrimitive(matBasalt, "dry_stacked_cerca_de_piedra");

    const rng = makeRng(3311);
    // Dry-stacked volcanic fieldstone wall running along the North (-Z = -6.2 m) & East (+X = +8.1 m) edges
    const courses = 5;
    for (let c = 0; c < courses; c++) {
      const cy = 0.36 + c * 0.24;
      for (let i = 0; i < 26; i++) {
        const sx = -8.2 + i * 0.64 + (c % 2) * 0.22;
        if (sx > 8.1) continue;
        const bw = 0.56 + rng() * 0.14;
        const bh = 0.22 + rng() * 0.06;
        const bd = 0.62 - c * 0.04 + rng() * 0.12;
        mb.addBox(sx, cy, -6.15 + (rng() - 0.5) * 0.08, bw, bh, bd, shadeColor(colBasalt, 0.80 + rng() * 0.34), {
          yaw: (rng() - 0.5) * 0.14,
          groundY: 0.28,
          aoStrength: 0.32,
        });
      }
      for (let j = 0; j < 14; j++) {
        const sz = -5.6 + j * 0.64 + (c % 2) * 0.20;
        if (sz > 3.0) continue;
        mb.addBox(8.05 + (rng() - 0.5) * 0.08, cy, sz, 0.62 - c * 0.04, 0.23, 0.58, shadeColor(colBasalt, 0.82 + rng() * 0.32), {
          yaw: (rng() - 0.5) * 0.12,
          groundY: 0.28,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Dry_Stacked_Stone_Field_Wall", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Harvested_Pinas_And_Coa_Tools (Trimmed golden agave piñas + Jimador coas!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Harvested_Pinas_And_Coa_Tools");
    const mbPina = grp.addPrimitive(matPinaWood, "harvested_agave_pinas");
    const mbSteel = grp.addPrimitive(matSteel, "jimador_coa_blades");

    // 7 Trimmed harvested agave piñas stacked in a rustic harvest pyramid at SE clearing (X = +4.8, Z = +4.6)
    const pinaCoords = [
      [4.2, 0.62, 4.4, 0.38], [5.0, 0.62, 4.3, 0.40], [5.8, 0.62, 4.5, 0.36],
      [4.5, 0.62, 5.1, 0.37], [5.4, 0.62, 5.2, 0.39],
      [4.7, 1.18, 4.7, 0.36], [5.4, 1.16, 4.75, 0.35],
    ];
    for (const [px, py, pz, r] of pinaCoords) {
      // Sculpted pineapple-diamond trimmed agave heart with cut leaf-base scales
      mbPina.addSphere(px, py, pz, r, r * 1.12, r, 8, 12, colPinaCream, { groundY: 0.28, aoStrength: 0.26 });
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8;
        mbPina.addBox(px + r * 0.88 * Math.cos(a), py, pz + r * 0.88 * Math.sin(a), 0.14, 0.18, 0.14, colOchreWood, {
          yaw: -a,
          groundY: 0.28,
        });
      }
    }

    // Two authentic Jimador Coa de Jima harvesting tools leaning against the piña stack!
    for (const [cx, cz, tiltX] of [[3.55, 4.55, 0.32], [6.25, 4.85, -0.28]]) {
      mbPina.addTube([[cx, 0.32, cz], [cx + tiltX, 1.98, cz - 0.18]], 0.028, 8, colOchreWood, { groundY: 0.28 });
      // Flat razor-round steel coa blade disc at base of shaft
      mbSteel.addCylinder(cx, 0.30, cz, 0.13, 0.13, 0.025, 16, colSilver, { groundY: 0.28 });
    }

    childNodes.push(scene.addNode({ name: "Harvested_Pinas_And_Coa_Tools", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Barrel_Cacti_And_Nopal_Pads (Biznagas & prickly-pear nopales!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Barrel_Cacti_And_Nopal_Pads");
    const mbCactus = grp.addPrimitive(matAgave, "biznagas_and_nopal_pads");
    const mbBloom = grp.addPrimitive(matPinaWood, "cactus_golden_crowns");

    // 4 Ribbed Jalisco barrel cacti (biznagas) nestled beside volcanic boulders
    for (const [bx, bz, sc] of [[-5.6, -4.6, 0.55], [5.8, -4.4, 0.62], [6.4, 2.8, 0.48], [-1.8, -4.8, 0.52]]) {
      mbCactus.addCylinder(bx, 0.30, bz, sc * 0.82, sc * 0.72, sc * 1.15, 24, colSageDark, {
        flutes: 12,
        fluteDepth: 0.14,
        rings: 3,
        entasis: sc * 0.16,
        groundY: 0.28,
      });
      mbBloom.addSphere(bx, 0.30 + sc * 1.18, bz, sc * 0.36, sc * 0.16, sc * 0.36, 6, 8, colOchreWood, { groundY: 0.28 });
    }

    // 3 Sculpted multi-pad Mexican nopal prickly-pear clusters with warm tuna fruits
    for (const [nx, nz] of [[-7.4, 2.2], [7.2, -1.6], [1.4, -4.8]]) {
      mbCactus.addSphere(nx, 0.68, nz, 0.12, 0.36, 0.26, 7, 10, colSage, { groundY: 0.28 });
      mbCactus.addSphere(nx + 0.14, 1.24, nz + 0.16, 0.10, 0.34, 0.24, 7, 10, colSage, { groundY: 0.28 });
      mbCactus.addSphere(nx - 0.12, 1.18, nz - 0.18, 0.10, 0.32, 0.22, 7, 10, colSageDark, { groundY: 0.28 });
      mbCactus.addSphere(nx + 0.08, 1.78, nz + 0.08, 0.09, 0.28, 0.20, 6, 8, shadeColor(colSage, 1.10), { groundY: 0.28 });
      mbBloom.addSphere(nx + 0.08, 2.08, nz + 0.08, 0.06, 0.08, 0.06, 5, 6, colOchreWood, { groundY: 1.5 });
    }

    childNodes.push(scene.addNode({ name: "Barrel_Cacti_And_Nopal_Pads", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Rustic_Timber_Fence_Posts (Weathered hacienda mezquite posts & rails + sign)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rustic_Timber_Fence_Posts");
    const mbWood = grp.addPrimitive(matPinaWood, "rustic_mezquite_fence_posts");

    // Weathered mezquite ranch fence line framing the West (-X = -8.2 m) & South-West border
    const posts = [
      [-8.2, -4.5], [-8.2, -2.0], [-8.2, 0.5], [-8.2, 3.0], [-8.2, 5.8],
      [-5.6, 6.2], [-3.0, 6.2], [-0.4, 6.2],
    ];
    for (let i = 0; i < posts.length; i++) {
      const [px, pz] = posts[i];
      mbWood.addCylinder(px, 0.28, pz, 0.13, 0.11, 1.55 + (i % 2) * 0.12, 8, colRedEarth, { groundY: 0.28 });
      if (i < posts.length - 1 && i !== 4) {
        const [nx, nz] = posts[i + 1];
        for (const ry of [0.88, 1.42]) {
          mbWood.addTube([[px, ry, pz], [nx, ry, nz]], 0.055, 6, colOchreWood, { groundY: 0.28 });
        }
      }
    }
    // Tall carved wooden Tequila heritage field-marker arch post (rising to ~3.45 m matching heightY = 3.8 m!)
    mbWood.addCylinder(-8.2, 0.28, 5.8, 0.18, 0.15, 3.25, 10, colRedEarth, { groundY: 0.28 });
    mbWood.addCylinder(-5.6, 0.28, 6.2, 0.18, 0.15, 3.25, 10, colRedEarth, { groundY: 0.28 });
    mbWood.addTube([[-8.4, 3.45, 5.75], [-5.4, 3.45, 6.25]], 0.12, 8, colOchreWood, { groundY: 3.0 });
    mbWood.addBox(-6.9, 2.95, 6.0, 2.15, 0.62, 0.12, colPinaCream, { yaw: -0.15, groundY: 2.5 });

    childNodes.push(scene.addNode({ name: "Rustic_Timber_Fence_Posts", mesh: grp.index }));
  }

  scene.addNode({
    name: "AgaveVolcanico_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P14",
      heritage: "UNESCO Paisaje Agavero de Jalisco",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P14",
    title: "Pack Paisaje Agave Azul y Piedra Volcánica",
    category: "props",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "P14_pack_paisaje_agave_piedra_volcanica.glb",
    builderScript: "build_P14.mjs",
    lat: 20.6795,
    lon: -103.3724,
    catedralOffsetM: [-2588.7, 0.0, -307.8],
    yawDeg: 0.0,
    dimensionsM: { widthX: 18.0, heightY: 3.8, depthZ: 14.0 },
    uiAccentHex: "#2D6A4F",
    parts: [
      "AgaveVolcanico_Root",
      "Furrowed_RedEarth_Terraces",
      "Mature_Agave_Rosettes_6x",
      "Juvenile_Agave_Cluster_6x",
      "Volcanic_Basalt_Outcrops",
      "Dry_Stacked_Stone_Field_Wall",
      "Harvested_Pinas_And_Coa_Tools",
      "Barrel_Cacti_And_Nopal_Pads",
      "Rustic_Timber_Fence_Posts",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P14_pack_paisaje_agave_piedra_volcanica.glb:", JSON.stringify(stats));
}

buildPaisajeAgaveVolcanico();
