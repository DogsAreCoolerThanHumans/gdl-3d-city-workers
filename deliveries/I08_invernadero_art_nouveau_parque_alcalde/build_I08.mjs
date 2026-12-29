#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I08 — Invernadero Art-Nouveau Parque Alcalde Interior
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "I08_invernadero_art_nouveau_parque_alcalde.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildInvernaderoAlcalde() {
  const scene = new GltfSceneBuilder("I08_Invernadero_Art_Nouveau_Parque_Alcalde");

  const matIron = scene.addMaterial("Hierro_Forjado_Invernadero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.38,
  });
  const matStone = scene.addMaterial("Cantera_Y_Adoquin_Botanico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matGlass = scene.addMaterial("Cristal_Domo_Invernadero", {
    baseColorFactor: [0.88, 0.92, 0.86, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Palmas_Helechos_Invernadero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matWater = scene.addMaterial("Estanque_Koi_Invernadero", {
    baseColorFactor: [0.54, 0.76, 0.66, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.10,
  });
  const matGlow = scene.addMaterial("Globos_Conservatorio_Ambar", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colJadeDeep = hexToLinear("#2D6A4F");
  const colFern = hexToLinear("#4A7856");
  const colIronDark = hexToLinear("#353634");
  const colCantera = hexToLinear("#D8C3A5");
  const colGold = hexToLinear("#E89B2D");
  const colAmber = hexToLinear("#FFB74D");
  const colSoil = hexToLinear("#5C4634");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Cobbled_Botanical_Paths (34 x 48 m conservatory floor + cobbled walks)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cobbled_Botanical_Paths");
    const mbStone = grp.addPrimitive(matStone, "conservatory_cobbled_floor");

    mbStone.addBox(0, 0.14, 0, 34.0, 0.28, 48.0, shadeColor(colCantera, 0.84), { groundY: 0.0, aoStrength: 0.26 });
    // Central axial & transverse cobbled promenade strips + perimeter stone dado base wall
    mbStone.addBox(0, 0.30, 0, 4.6, 0.06, 46.0, colCantera, { groundY: 0.28 });
    mbStone.addBox(0, 0.30, 0, 32.0, 0.06, 4.6, colCantera, { groundY: 0.28 });
    mbStone.addRing(0, 0.30, 0, 6.2, 8.8, 0.06, 40, colCantera, { groundY: 0.28 });
    // Low perimeter carved stone conservatory dwarf walls (±16.6 X, ±23.6 Z)
    for (const sx of [-16.6, 16.6]) {
      mbStone.addBox(sx, 0.84, 0, 0.68, 1.12, 47.4, colCantera, { groundY: 0.28 });
    }
    for (const sz of [-23.6, 23.6]) {
      mbStone.addBox(-10.5, 0.84, sz, 12.6, 1.12, 0.68, colCantera, { groundY: 0.28 });
      mbStone.addBox(10.5, 0.84, sz, 12.6, 1.12, 0.68, colCantera, { groundY: 0.28 });
    }

    childNodes.push(scene.addNode({ name: "Cobbled_Botanical_Paths", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Cast_Iron_Filigree_Arches (Soaring curved Art-Nouveau iron barrel trusses!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cast_Iron_Filigree_Arches");
    const mbIron = grp.addPrimitive(matIron, "art_nouveau_iron_ribs");
    const mbGlass = grp.addPrimitive(matGlass, "conservatory_curved_glazing");

    const halfW = 16.4, wallTop = 5.4, ridgeH = 12.6;
    const ribZs = [-23.2, -18.5, -13.8, -9.2, 9.2, 13.8, 18.5, 23.2];
    const arcSegs = 16;

    // 8 Soaring curved Art-Nouveau double-chord filigree iron arch trusses spanning North & South conservatory wings!
    for (let r = 0; r < ribZs.length; r++) {
      const rz = ribZs[r];
      const outerPts = [], innerPts = [];
      for (let s = 0; s <= arcSegs; s++) {
        const a = (Math.PI * s) / arcSegs;
        const x = -halfW * Math.cos(a);
        const y = wallTop + (ridgeH - wallTop) * Math.sin(a);
        outerPts.push([x, y, rz]);
        innerPts.push([x * 0.94, y - 0.58, rz]);
        // Filigree iron web tie strut connecting inner & outer truss chords
        if (s > 0 && s < arcSegs) {
          mbIron.addTube([outerPts[s], innerPts[s]], 0.065, 6, colIronDark, { groundY: 4.0 });
        }
      }
      mbIron.addTube(outerPts, 0.16, 7, colIronDark, { groundY: 4.0 });
      mbIron.addTube(innerPts, 0.12, 7, colIronDark, { groundY: 4.0 });
      // Vertical perimeter fluted cast-iron columns rising from stone dwarf wall
      for (const sx of [-halfW, halfW]) {
        mbIron.addCylinder(sx, 1.40, rz, 0.20, 0.17, wallTop - 1.35, 12, colIronDark, { groundY: 1.4 });
      }
      // Curved conservatory glass barrel vault panels between adjacent ribs in same wing
      if (r !== 3 && r < ribZs.length - 1) {
        const rzNext = ribZs[r + 1];
        for (let s = 0; s < arcSegs; s++) {
          const p0 = outerPts[s], p1 = outerPts[s + 1];
          mbGlass.addFlatQuad(p0, p1, [p1[0], p1[1], rzNext], [p0[0], p0[1], rzNext], colCantera, { groundY: 5.0 });
        }
      }
    }
    // 7 Longitudinal steel purlin bars running full length of North & South vaulted wings
    for (const [zA, zB] of [[-23.2, -9.2], [9.2, 23.2]]) {
      for (let p = 1; p < 8; p++) {
        const a = (Math.PI * p) / 8;
        mbIron.addTube([[-halfW * Math.cos(a), wallTop + (ridgeH - wallTop) * Math.sin(a), zA], [-halfW * Math.cos(a), wallTop + (ridgeH - wallTop) * Math.sin(a), zB]], 0.085, 6, colIronDark, {
          groundY: 5.0,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Cast_Iron_Filigree_Arches", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Central_Glass_Dome_Lantern (16.4 m ribbed Art-Nouveau central glass cupola!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Glass_Dome_Lantern");
    const mbIron = grp.addPrimitive(matIron, "central_dome_iron_ribs");
    const mbGlass = grp.addPrimitive(matGlass, "central_dome_glass_shell");

    const baseY = 7.2, rDome = 11.4, domeH = 7.4;
    const nRibs = 16, rings = 7;

    // 16 Curved wrought-iron meridian ribs + concentric purlin rings rising to central glass lantern (Y = 16.4 m!)
    for (let k = 0; k < nRibs; k++) {
      const a0 = (TAU * k) / nRibs, a1 = (TAU * (k + 1)) / nRibs;
      const pts = [];
      for (let r = 0; r <= rings; r++) {
        const th = (Math.PI * 0.44 * r) / rings;
        pts.push([rDome * Math.cos(th) * Math.cos(a0), baseY + domeH * Math.sin(th), rDome * Math.cos(th) * Math.sin(a0)]);
      }
      mbIron.addTube(pts, 0.16, 7, colIronDark, { groundY: 7.0 });
      // Support iron column under each of the 16 dome ribs
      mbIron.addCylinder(rDome * Math.cos(a0), 0.28, rDome * Math.sin(a0), 0.22, 0.18, baseY - 0.28, 12, colIronDark, { groundY: 0.28 });
      // Glass dome facets
      for (let r = 0; r < rings; r++) {
        const th0 = (Math.PI * 0.44 * r) / rings, th1 = (Math.PI * 0.44 * (r + 1)) / rings;
        const p00 = [rDome * Math.cos(th0) * Math.cos(a0), baseY + domeH * Math.sin(th0), rDome * Math.cos(th0) * Math.sin(a0)];
        const p10 = [rDome * Math.cos(th0) * Math.cos(a1), baseY + domeH * Math.sin(th0), rDome * Math.cos(th0) * Math.sin(a1)];
        const p11 = [rDome * Math.cos(th1) * Math.cos(a1), baseY + domeH * Math.sin(th1), rDome * Math.cos(th1) * Math.sin(a1)];
        const p01 = [rDome * Math.cos(th1) * Math.cos(a0), baseY + domeH * Math.sin(th1), rDome * Math.cos(th1) * Math.sin(a0)];
        mbGlass.addFlatQuad(p00, p10, p11, p01, colCantera, { groundY: 7.0 });
      }
    }
    for (let r = 0; r <= rings; r++) {
      const th = (Math.PI * 0.44 * r) / rings;
      const rad = rDome * Math.cos(th);
      const y = baseY + domeH * Math.sin(th);
      mbIron.addRing(0, y, 0, rad - 0.12, rad + 0.12, 0.18, 32, colIronDark, { groundY: 7.0 });
    }
    // Crown Art-Nouveau ventilator cupola lantern + bronze spire finial reaching Y = 16.45 m
    mbIron.addLathe(0, baseY + domeH * Math.sin(Math.PI * 0.44), 0, [[2.4, 0.0], [2.4, 0.95], [1.6, 1.45], [0.4, 1.85], [0.04, 2.25]], 16, colIronDark, {
      groundY: 14.0,
    });

    childNodes.push(scene.addNode({ name: "Central_Glass_Dome_Lantern", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Raised_Stone_Planting_Beds (Carved stone conservatory botanical beds)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Raised_Stone_Planting_Beds");
    const mbStone = grp.addPrimitive(matStone, "raised_cantera_planter_beds");
    const mbSoil = grp.addPrimitive(matFoliage, "planter_rich_soil_beds");

    // 4 Grand quadrant stone botanical planting beds + 4 perimeter conservatory side beds
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bx = sx * 9.6, bz = sz * 15.2;
        mbStone.addBox(bx, 0.62, bz, 9.2, 0.68, 10.8, colCantera, { groundY: 0.28, aoStrength: 0.28 });
        mbStone.addBox(bx, 0.98, bz, 9.6, 0.12, 11.2, shadeColor(colCantera, 1.06), { groundY: 0.28 });
        mbSoil.addBox(bx, 0.92, bz, 8.4, 0.16, 10.0, colSoil, { groundY: 0.28 });
      }
    }

    childNodes.push(scene.addNode({ name: "Raised_Stone_Planting_Beds", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Tropical_Palm_And_Fern_Clusters (Lush indoor palms, ferns & agaves!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tropical_Palm_And_Fern_Clusters");
    const mbTrunk = grp.addPrimitive(matStone, "conservatory_palm_trunks");
    const mbLeaf = grp.addPrimitive(matFoliage, "palms_ferns_and_agaves");

    // 12 Sculpted soaring tropical conservatory palms inside the 4 botanical beds + central island!
    const palmSpots = [
      [-9.6, -15.2, 6.8], [-11.8, -17.5, 5.4], [-7.4, -12.8, 5.8],
      [9.6, -15.2, 7.2], [11.8, -17.5, 5.6], [7.4, -12.8, 5.4],
      [-9.6, 15.2, 7.0], [-11.8, 17.5, 5.2], [-7.4, 12.8, 5.8],
      [9.6, 15.2, 6.8], [11.8, 17.5, 5.6], [7.4, 12.8, 5.4],
    ];
    for (let i = 0; i < palmSpots.length; i++) {
      const [px, pz, h] = palmSpots[i];
      mbTrunk.addCylinder(px, 0.98, pz, 0.28, 0.16, h, 10, colSoil, { rings: 4, groundY: 0.98 });
      const topY = 0.98 + h;
      for (let f = 0; f < 10; f++) {
        const a = (TAU * f) / 10 + i * 0.5;
        const reach = 2.4 + (f % 2) * 0.55;
        mbLeaf.addTube(
          [[px, topY, pz], [px + reach * 0.5 * Math.cos(a), topY + 0.95, pz + reach * 0.5 * Math.sin(a)], [px + reach * Math.cos(a), topY - 0.35, pz + reach * Math.sin(a)]],
          0.16,
          6,
          f % 2 === 0 ? colJadeDeep : colFern,
          { groundY: 1.0 }
        );
      }
    }
    // Dense understory tropical ferns & botanical foliage clusters filling all 4 planting beds!
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbLeaf.addTreeCluster(sx * 9.6, 0.98, sz * 15.2, 5, 3.8, 3.2, colSoil, colFern, {
          seed: 810 + (sx + 2) * 31 + (sz + 2) * 17,
          canopyLatSegs: 8,
          canopyLonSegs: 10,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Tropical_Palm_And_Fern_Clusters", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Koi_Stream_And_Footbridge (Circular central koi pond + arched iron bridge!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Koi_Stream_And_Footbridge");
    const mbStone = grp.addPrimitive(matStone, "koi_pond_stone_rim");
    const mbWater = grp.addPrimitive(matWater, "koi_pond_water_surface");
    const mbIron = grp.addPrimitive(matIron, "arched_iron_footbridge");

    // Central circular botanical koi pond beneath the great glass dome (r = 5.8 m)
    mbStone.addRing(0, 0.28, 0, 5.4, 6.1, 0.52, 36, colCantera, { groundY: 0.28 });
    mbWater.addCylinder(0, 0.64, 0, 5.38, 5.38, 0.06, 36, colJadeDeep, { capBottom: false, groundY: 0.28 });
    // Arched Art-Nouveau cast-iron pedestrian footbridge curving cleanly over the koi pond along Z!
    const segs = 16;
    const railL = [], railR = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const z = -6.2 + 12.4 * u;
      const y = 0.42 + 1.35 * Math.sin(Math.PI * u);
      railL.push([-1.25, y + 0.95, z]);
      railR.push([1.25, y + 0.95, z]);
      if (i < segs) {
        const uN = (i + 1) / segs;
        const zN = -6.2 + 12.4 * uN, yN = 0.42 + 1.35 * Math.sin(Math.PI * uN);
        mbStone.addFlatQuad([-1.25, y, z], [1.25, y, z], [1.25, yN, zN], [-1.25, yN, zN], colSoil, { groundY: 0.3 });
      }
      if (i % 2 === 0) {
        mbIron.addCylinder(-1.25, y, z, 0.032, 0.032, 0.95, 6, colIronDark, { groundY: 0.4 });
        mbIron.addCylinder(1.25, y, z, 0.032, 0.032, 0.95, 6, colIronDark, { groundY: 0.4 });
      }
    }
    mbIron.addTube(railL, 0.05, 6, colIronDark, { groundY: 0.8 });
    mbIron.addTube(railR, 0.05, 6, colIronDark, { groundY: 0.8 });

    childNodes.push(scene.addNode({ name: "Koi_Stream_And_Footbridge", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Elevated_Iron_Catwalk (Circular Art-Nouveau observation mezzanine balcony!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Elevated_Iron_Catwalk");
    const mbIron = grp.addPrimitive(matIron, "elevated_iron_catwalk_deck");

    // Circular suspended cast-iron botanical canopy viewing catwalk at Y = 5.4 m (r = 8.4..11.2 m)
    mbIron.addRing(0, 5.25, 0, 8.4, 11.2, 0.22, 36, colIronDark, { groundY: 5.0 });
    mbIron.addRing(0, 6.45, 0, 8.45, 8.58, 0.08, 36, colGold, { groundY: 5.2 });
    for (let k = 0; k < 36; k++) {
      const a = (TAU * k) / 36;
      mbIron.addCylinder(8.52 * Math.cos(a), 5.45, 8.52 * Math.sin(a), 0.025, 0.025, 1.02, 6, colIronDark, { groundY: 5.4 });
    }
    // Twin spiral wrought-iron access stairs climbing from floor up to the elevated viewing catwalk
    for (const sx of [-12.2, 12.2]) {
      mbIron.addCylinder(sx, 0.28, 0, 0.16, 0.16, 6.2, 12, colIronDark, { groundY: 0.28 });
      for (let st = 0; st < 20; st++) {
        const a = (TAU * st) / 14;
        const sy = 0.52 + st * 0.25;
        mbIron.addBox(sx + 0.85 * Math.cos(a), sy, 0.85 * Math.sin(a), 1.35, 0.06, 0.34, colIronDark, { yaw: -a, groundY: 0.28 });
      }
    }

    childNodes.push(scene.addNode({ name: "Elevated_Iron_Catwalk", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Conservatory_Globes (Vintage glowing Art-Nouveau globes & standards)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Conservatory_Globes");
    const mbIron = grp.addPrimitive(matIron, "conservatory_lamp_posts");
    const mbGlow = grp.addPrimitive(matGlow, "vintage_warm_amber_globes");

    // 16 Vintage fluted cast-iron conservatory lamp standards + 16 hanging dome globes!
    for (const sx of [-3.2, 3.2]) {
      for (const lz of [-20, -14, -8, 8, 14, 20]) {
        mbIron.addLathe(sx, 0.28, lz, [[0.18, 0.0], [0.18, 0.16], [0.11, 0.85], [0.06, 3.45], [0.14, 3.62]], 10, colIronDark, { groundY: 0.28 });
        mbGlow.addSphere(sx, 4.08, lz, 0.20, 0.24, 0.20, 8, 12, colAmber, { groundY: 3.5, aoStrength: 0.04 });
      }
    }
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      const gx = 7.6 * Math.cos(a), gz = 7.6 * Math.sin(a);
      mbIron.addCylinder(gx, 8.8, gz, 0.02, 0.02, 3.2, 6, colIronDark, { groundY: 8.5 });
      mbGlow.addSphere(gx, 8.6, gz, 0.26, 0.30, 0.26, 8, 12, colAmber, { groundY: 8.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Warm_Conservatory_Globes", mesh: grp.index }));
  }

  scene.addNode({
    name: "InvernaderoAlcalde_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "I08",
      location: "Parque Alcalde, Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "I08",
    title: "Invernadero Art-Nouveau Parque Alcalde Interior",
    category: "interior",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "I08_invernadero_art_nouveau_parque_alcalde.glb",
    builderScript: "build_I08.mjs",
    lat: 20.69215,
    lon: -103.35145,
    catedralOffsetM: [-410.7, 0.0, -1708.3],
    yawDeg: 0.0,
    dimensionsM: { widthX: 34.0, heightY: 16.5, depthZ: 48.0 },
    uiAccentHex: "#2D6A4F",
    parts: [
      "InvernaderoAlcalde_Root",
      "Cobbled_Botanical_Paths",
      "Cast_Iron_Filigree_Arches",
      "Central_Glass_Dome_Lantern",
      "Raised_Stone_Planting_Beds",
      "Tropical_Palm_And_Fern_Clusters",
      "Koi_Stream_And_Footbridge",
      "Elevated_Iron_Catwalk",
      "Warm_Conservatory_Globes",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I08_invernadero_art_nouveau_parque_alcalde.glb:", JSON.stringify(stats));
}

buildInvernaderoAlcalde();
