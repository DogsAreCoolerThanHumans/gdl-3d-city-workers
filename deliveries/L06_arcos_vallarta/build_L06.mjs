#!/usr/bin/env node
/**
 * Shard Builder: L06 — Arcos Vallarta (Guadalajara, Jalisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Aurelio Aceves 1942 Neoclassical Monumental Gateway):
 *   - Grounded rusticated stone piers, pedestrian curbs & carved bollards (Y = 0.000 m)
 *   - Twin monumental semicircular vaulted vehicular arches with recessed coffers,
 *     radial voussoir rings, molded imposts & keystones spanning 26 m across Av. Vallarta
 *   - Upper 7-arch open observation gallery loggia with coupled neoclassical columns,
 *     semicircular arches & turned stone balustrades
 *   - Projecting dentil/modillion cornice & glazed terracotta-jade-ochre Jalisco tile frieze
 *   - Central sculpted Guadalajara heraldic crest pediment & turned rooftop urn finials
 *   - Flanking pedestrian side portals with wrought-iron grilles & warm colonial lanterns
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L06_arcos_vallarta.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function addVaultedArchZ(mb, cx, cy, zCenter, rInner, rOuter, depthZ, segs, rgba, opts = {}) {
  const halfD = depthZ * 0.5;
  const zF = zCenter + halfD;
  const zB = zCenter - halfD;
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const i0F = [cx + rInner * c0, cy + rInner * s0, zF];
    const o0F = [cx + rOuter * c0, cy + rOuter * s0, zF];
    const o1F = [cx + rOuter * c1, cy + rOuter * s1, zF];
    const i1F = [cx + rInner * c1, cy + rInner * s1, zF];
    const i0B = [cx + rInner * c0, cy + rInner * s0, zB];
    const o0B = [cx + rOuter * c0, cy + rOuter * s0, zB];
    const o1B = [cx + rOuter * c1, cy + rOuter * s1, zB];
    const i1B = [cx + rInner * c1, cy + rInner * s1, zB];

    mb.addFlatQuad(i0F, o0F, o1F, i1F, rgba, opts);
    mb.addFlatQuad(o0B, i0B, i1B, o1B, rgba, opts);
    mb.addFlatQuad(o0F, o0B, o1B, o1F, shadeColor(rgba, 1.03), opts);
    mb.addFlatQuad(i0B, i0F, i1F, i1B, shadeColor(rgba, 0.78), opts);
  }
}

function buildArcos() {
  const scene = new GltfSceneBuilder("L06_Arcos_Vallarta");

  const matCantera = scene.addMaterial("Cantera_Dorada_Arcos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Arcos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matTile = scene.addMaterial("Azulejo_Jalisco_Friso", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.10,
    roughnessFactor: 0.25,
  });
  const matIron = scene.addMaterial("Hierro_Forjado_Arcos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.68,
    roughnessFactor: 0.44,
  });
  const matAmberGlow = scene.addMaterial("Farol_Ambar_Arcos", {
    baseColorFactor: [1, 0.88, 0.58, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.95, 0.56, 0.16],
  });

  const colStone = hexToLinear("#DFC29B");
  const colWarm = hexToLinear("#C9A173");
  const colLight = hexToLinear("#E8D5BA");
  const colJade = hexToLinear("#2E6A4F");
  const colOchre = hexToLinear("#D9922A");
  const colIron = hexToLinear("#4A3A2E");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Stone_Base_Piers_And_Bollards (Grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stone_Base_Piers_And_Bollards");
    const mb = grp.addPrimitive(matCanteraCarved, "base_piers_bollards");

    // 3 Main Vehicular Arch Support Piers (Center x=0, Left x=-8.8, Right x=+8.8) + 2 Outer Flank Piers (x=±12.2)
    const pierSpecs = [
      { x: 0.0, w: 3.1, d: 8.6 },
      { x: -8.8, w: 2.6, d: 8.4 },
      { x: 8.8, w: 2.6, d: 8.4 },
      { x: -12.2, w: 1.5, d: 7.4 },
      { x: 12.2, w: 1.5, d: 7.4 },
    ];
    for (const p of pierSpecs) {
      // Grounded rusticated pedestal base (Y = 0.000 -> 1.35 m)
      mb.addBox(p.x, 0.675, 0.0, p.w + 0.52, 1.35, p.d + 0.52, colWarm, { groundY: 0.0, aoStrength: 0.36 });
      // Main ashlar pier shaft (Y = 1.35 -> 5.40 m)
      mb.addBox(p.x, 3.375, 0.0, p.w, 4.05, p.d, colStone, { groundY: 0.0, aoStrength: 0.32 });
      // Molded neoclassical impost capital at arch springing line (Y = 5.40 -> 5.95 m)
      mb.addBox(p.x, 5.68, 0.0, p.w + 0.44, 0.56, p.d + 0.44, colLight, { groundY: 4.5, aoStrength: 0.24 });

      // Paired engaged fluted pilasters on North/South (+Z / -Z) faces of main piers
      if (p.w >= 2.5) {
        for (const sz of [-1, 1]) {
          for (const sx of [-1, 1]) {
            mb.addCylinder(p.x + sx * (p.w * 0.34), 1.35, sz * (p.d * 0.5 + 0.14), 0.28, 0.25, 4.05, 16, colLight, {
              flutes: 8,
              fluteDepth: 0.07,
              groundY: 1.35,
              aoStrength: 0.30,
            });
          }
        }
      }
    }

    // 10 Carved stone protective pedestrian bollards flanking the piers on both road faces
    for (const bx of [-12.2, -9.2, -1.6, 1.6, 9.2, 12.2]) {
      for (const sz of [-1, 1]) {
        mb.addLathe(bx, 0.0, sz * 4.78, [
          [0.32, 0.0],
          [0.32, 0.22],
          [0.22, 0.40],
          [0.18, 0.85],
          [0.24, 0.98],
          [0.06, 1.18],
        ], 10, colLight, { groundY: 0.0, aoStrength: 0.30 });
      }
    }

    childNodes.push(scene.addNode({ name: "Stone_Base_Piers_And_Bollards", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Twin_Vaulted_Main_Arches (Twin 6.2 m semicircular coffered road vaults!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Twin_Vaulted_Main_Arches");
    const mb = grp.addPrimitive(matCantera, "twin_vaulted_arches");

    const archR = 2.95;
    const springY = 5.90;
    for (const ax of [-4.4, 4.4]) {
      // Main deep vaulted stone barrel arch ring (depthZ = 7.8 m)
      addVaultedArchZ(mb, ax, springY, 0.0, archR, archR + 0.82, 7.8, 20, colStone, { groundY: 5.0, aoStrength: 0.28 });
      // Projecting carved outer archivolt moldings on +Z and -Z faces
      for (const sz of [-1, 1]) {
        addVaultedArchZ(mb, ax, springY, sz * 4.08, archR - 0.08, archR + 0.56, 0.42, 20, colLight, { groundY: 5.0, aoStrength: 0.22 });
        // Carved projecting keystone at arch crown
        mb.addBox(ax, springY + archR + 0.38, sz * 4.28, 0.72, 0.98, 0.46, colLight, { groundY: 8.0, aoStrength: 0.20 });
      }
      // Coffered transverse & longitudinal barrel ribs recessed inside the vehicular vault soffit
      for (const rz of [-3.0, -1.5, 0.0, 1.5, 3.0]) {
        addVaultedArchZ(mb, ax, springY, rz, archR - 0.16, archR + 0.04, 0.32, 20, shadeColor(colWarm, 0.86), { groundY: 5.0, aoStrength: 0.32 });
      }
      for (let k = 1; k <= 5; k++) {
        const a = (Math.PI * k) / 6;
        const rx = ax + (archR - 0.10) * Math.cos(a);
        const ry = springY + (archR - 0.10) * Math.sin(a);
        mb.addBox(rx, ry, 0.0, 0.22, 0.22, 7.4, shadeColor(colWarm, 0.84), { groundY: 5.0, aoStrength: 0.32 });
      }
      // Spandrel wall fill connecting arch shoulders up to the main entablature at Y = 9.65 m
      for (const sx of [-1, 1]) {
        mb.addBox(ax + sx * 2.55, 8.25, 0.0, 1.85, 2.75, 7.6, colStone, { groundY: 6.0, aoStrength: 0.26 });
      }
      mb.addBox(ax, 9.35, 0.0, 6.2, 0.85, 7.6, colStone, { groundY: 8.5, aoStrength: 0.24 });
    }
    // Center pier spandrel masonry rising up to Y = 9.75 m
    mb.addBox(0.0, 7.82, 0.0, 3.1, 3.85, 7.8, colStone, { groundY: 5.5, aoStrength: 0.26 });

    childNodes.push(scene.addNode({ name: "Twin_Vaulted_Main_Arches", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Upper_Seven_Arch_Gallery_Loggia (Iconic 7-arch open observation loggia!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Upper_Seven_Arch_Gallery_Loggia");
    const mb = grp.addPrimitive(matCantera, "upper_seven_arch_loggia");

    const floorY = 10.75;
    // Observation gallery stone floor slab (Y = 10.45 .. 10.80 m)
    mb.addBox(0.0, 10.62, 0.0, 23.8, 0.36, 6.8, colLight, { groundY: 10.0, aoStrength: 0.22 });

    // 8 Paired Tuscan column stations framing the exact 7 open arches!
    const numArches = 7;
    const baySpan = 2.86;
    const xStart = -(numArches * baySpan) * 0.5;

    for (const sz of [-1, 1]) {
      const zCol = sz * 2.75;
      for (let i = 0; i <= numArches; i++) {
        const cx = xStart + i * baySpan;
        // Coupled fluted colonnette pair on plinth
        mb.addBox(cx, floorY + 0.18, zCol, 0.72, 0.36, 0.72, colWarm, { groundY: floorY, aoStrength: 0.26 });
        mb.addCylinder(cx, floorY + 0.36, zCol, 0.20, 0.17, 1.92, 16, colLight, {
          flutes: 8,
          fluteDepth: 0.07,
          groundY: floorY,
          aoStrength: 0.24,
        });
        mb.addBox(cx, floorY + 2.38, zCol, 0.56, 0.20, 0.56, colLight, { groundY: floorY + 2.0, aoStrength: 0.20 });

        if (i < numArches) {
          const ax = cx + baySpan * 0.5;
          // Semicircular upper gallery arch
          addVaultedArchZ(mb, ax, floorY + 2.48, zCol, 1.12, 1.44, 0.58, 12, colLight, { groundY: floorY + 2.0, aoStrength: 0.20 });
          // Turned stone gallery balustrade between piers
          mb.addBox(ax, floorY + 0.88, zCol, baySpan - 0.5, 0.14, 0.26, colLight, { groundY: floorY, aoStrength: 0.22 });
          for (let b = 1; b <= 5; b++) {
            mb.addCylinder(cx + (baySpan * b) / 6, floorY + 0.05, zCol, 0.065, 0.08, 0.78, 6, colLight, { groundY: floorY, aoStrength: 0.24 });
          }
        }
      }
      // Solid end piers enclosing the 7-arch gallery at x = ±11.2
      for (const sx of [-1, 1]) {
        mb.addBox(sx * 11.25, floorY + 1.85, 0.0, 1.85, 3.7, 6.2, colStone, { groundY: floorY, aoStrength: 0.24 });
      }
    }
    // Gallery roof ceiling slab at Y = 14.35 m
    mb.addBox(0.0, 14.38, 0.0, 24.4, 0.42, 7.2, colLight, { groundY: 14.0, aoStrength: 0.18 });

    childNodes.push(scene.addNode({ name: "Upper_Seven_Arch_Gallery_Loggia", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Cornice_And_Tile_Frieze_Band (Glazed terracotta/jade Jalisco tile frieze!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cornice_And_Tile_Frieze_Band");
    const mbStone = grp.addPrimitive(matCantera, "cornice_dentils_stone");
    const mbTile = grp.addPrimitive(matTile, "jalisco_tile_frieze");

    // Main mid-level classical entablature cornice (Y = 9.75 .. 10.60 m)
    mbStone.addBox(0.0, 10.18, 0.0, 26.2, 0.82, 8.9, colLight, { groundY: 9.5, aoStrength: 0.22 });
    // Crown upper cornice above 7-arch gallery (Y = 14.55 .. 15.15 m)
    mbStone.addBox(0.0, 14.85, 0.0, 25.8, 0.62, 7.9, colLight, { groundY: 14.0, aoStrength: 0.18 });

    // Glazed Jalisco Mosaic Tile Frieze Band ("GUADALAJARA HOSPITALARIA") on both +Z & -Z faces!
    for (const sz of [-1, 1]) {
      const zTile = sz * 4.22;
      for (let i = -24; i <= 24; i++) {
        const col = i % 3 === 0 ? colJade : colOchre;
        mbTile.addBox(i * 0.50, 9.68, zTile, 0.46, 0.54, 0.12, col, { groundY: 9.0, aoStrength: 0.14 });
      }
      // Carved dentil brackets under main mid-cornice & upper crown cornice
      for (let i = -22; i <= 22; i++) {
        mbStone.addBox(i * 0.56, 9.88, sz * 4.46, 0.22, 0.20, 0.30, colLight, { groundY: 9.5, aoStrength: 0.22 });
        mbStone.addBox(i * 0.56, 14.62, sz * 3.96, 0.22, 0.18, 0.28, colLight, { groundY: 14.0, aoStrength: 0.18 });
      }
    }

    childNodes.push(scene.addNode({ name: "Cornice_And_Tile_Frieze_Band", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Central_Crest_And_Finials (Guadalajara coat-of-arms crest + rooftop urns)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Crest_And_Finials");
    const mbStone = grp.addPrimitive(matCanteraCarved, "central_crest_urns_stone");
    const mbTile = grp.addPrimitive(matTile, "crest_heraldic_accent");

    // Sculpted central attic crest pedestal proportioned cleanly to ~15.8 m total height
    mbStone.addBox(0.0, 15.32, 0.0, 5.2, 0.62, 2.4, colStone, { groundY: 15.0, aoStrength: 0.20 });
    mbStone.addLathe(0.0, 15.62, 0.0, [
      [1.35, 0.0],
      [1.05, 0.22],
      [0.55, 0.44],
      [0.10, 0.68],
    ], 16, colLight, { groundY: 15.0, aoStrength: 0.16 });
    // Heraldic shield medallions & decorative scrolled volutes on both faces
    for (const sz of [-1, 1]) {
      mbTile.addSphere(0.0, 15.42, sz * 1.24, 0.68, 0.72, 0.16, 8, 12, colOchre, { groundY: 15.0, aoStrength: 0.14 });
      for (const sx of [-1, 1]) {
        mbStone.addTube([
          [sx * 2.6, 15.16, sz * 1.15],
          [sx * 3.4, 15.48, sz * 1.15],
          [sx * 4.4, 15.16, sz * 1.15],
        ], 0.18, 8, colLight, { groundY: 15.0 });
      }
    }

    // 12 Carved neoclassical rooftop stone urn finials crowning the monument corners & piers
    for (const ux of [-11.8, -8.8, -4.4, 4.4, 8.8, 11.8]) {
      for (const uz of [-3.3, 3.3]) {
        mbStone.addLathe(ux, 15.16, uz, [
          [0.34, 0.0],
          [0.20, 0.22],
          [0.38, 0.52],
          [0.14, 0.78],
          [0.03, 0.96],
        ], 12, colLight, { groundY: 15.0, aoStrength: 0.18 });
      }
    }

    childNodes.push(scene.addNode({ name: "Central_Crest_And_Finials", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Pedestrian_Side_Portals_And_Grilles (Side vaults + iron grilles + lamps)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Pedestrian_Side_Portals_And_Grilles");
    const mbStone = grp.addPrimitive(matCantera, "side_pedestrian_portals");
    const mbIron = grp.addPrimitive(matIron, "pedestrian_wrought_iron_grilles");
    const mbGlow = grp.addPrimitive(matAmberGlow, "arcos_warm_lanterns");

    for (const sx of [-1, 1]) {
      const px = sx * 10.65;
      // Side pedestrian vaulted arch bridging outer pier (x=±12.2) to main pier (x=±8.8)
      addVaultedArchZ(mbStone, px, 4.4, 0.0, 0.92, 1.48, 6.8, 12, colStone, { groundY: 3.5, aoStrength: 0.28 });
      mbStone.addBox(px, 7.65, 0.0, 2.8, 4.1, 6.8, colStone, { groundY: 5.5, aoStrength: 0.26 });

      // Decorative wrought-iron fanlight grille, concentric scroll ring & pedestrian gate pickets
      for (const sz of [-1, 1]) {
        for (let k = 0; k < 9; k++) {
          const a = (Math.PI * (k + 1)) / 10;
          mbIron.addTube([
            [px, 4.4, sz * 3.15],
            [px + 0.92 * Math.cos(a), 4.4 + 0.92 * Math.sin(a), sz * 3.15],
          ], 0.028, 6, colIron, { groundY: 4.0, aoStrength: 0.22 });
        }
        const ringPts = [];
        for (let k = 0; k <= 12; k++) {
          const a = (Math.PI * k) / 12;
          ringPts.push([px + 0.56 * Math.cos(a), 4.4 + 0.56 * Math.sin(a), sz * 3.15]);
        }
        mbIron.addTube(ringPts, 0.026, 6, colIron, { groundY: 4.0 });
        mbIron.addTube([[px - 0.92, 4.4, sz * 3.15], [px + 0.92, 4.4, sz * 3.15]], 0.036, 6, colIron, { groundY: 4.0 });
        // Warm colonial bracket lantern mounted on main piers facing road
        const lx = sx * 8.8;
        const lz = sz * 4.58;
        mbIron.addTube([[lx, 4.6, sz * 4.20], [lx, 4.75, lz], [lx, 4.55, lz]], 0.036, 6, colIron, { groundY: 4.0, aoStrength: 0.22 });
        mbGlow.addSphere(lx, 4.34, lz, 0.18, 0.24, 0.18, 8, 12, colAmber, { groundY: 4.0, aoStrength: 0.04 });
      }
    }

    childNodes.push(scene.addNode({ name: "Pedestrian_Side_Portals_And_Grilles", mesh: grp.index }));
  }

  scene.addNode({
    name: "Arcos_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L06",
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L06",
    title: "Arcos Vallarta",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L06_arcos_vallarta.glb",
    builderScript: "build_L06.mjs",
    lat: 20.67448,
    lon: -103.38490,
    catedralOffsetM: [-3888.3, 0.0, 248.0],
    yawDeg: 90.0,
    dimensionsM: {
      widthX: 26.0,
      heightY: 15.0,
      depthZ: 9.5,
    },
    uiAccentHex: "#D8914E",
    parts: [
      "Arcos_Root",
      "Stone_Base_Piers_And_Bollards",
      "Twin_Vaulted_Main_Arches",
      "Upper_Seven_Arch_Gallery_Loggia",
      "Cornice_And_Tile_Frieze_Band",
      "Central_Crest_And_Finials",
      "Pedestrian_Side_Portals_And_Grilles",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L06_arcos_vallarta.glb:", JSON.stringify(stats));
}

buildArcos();
