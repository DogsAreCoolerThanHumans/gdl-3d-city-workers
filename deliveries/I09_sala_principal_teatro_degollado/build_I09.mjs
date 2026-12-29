#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I09 — Sala Principal Teatro Degollado Interior Herradura
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "I09_sala_principal_teatro_degollado.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildSalaDegollado() {
  const scene = new GltfSceneBuilder("I09_Sala_Principal_Teatro_Degollado");

  const matVelvet = scene.addMaterial("Terciopelo_Carmesi_Degollado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.86,
    doubleSided: true,
  });
  const matGoldLeaf = scene.addMaterial("Hoja_Oro_24K_Degollado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.90,
    roughnessFactor: 0.22,
  });
  const matPlaster = scene.addMaterial("Estuco_Marfil_Teatro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matWood = scene.addMaterial("Madera_Escenario_Degollado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  });
  const matChandelierGlow = scene.addMaterial("Candil_Cristal_Ambar", {
    baseColorFactor: [1, 0.92, 0.66, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.68, 0.22],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCrimson = hexToLinear("#9E2A22");
  const colGold = hexToLinear("#E6B44C");
  const colIvory = hexToLinear("#F4EAD8");
  const colWood = hexToLinear("#6B3A26");
  const colDarkWood = hexToLinear("#3A2820");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: widthX = 32 m (-16..+16), heightY = 22 m (0..22), depthZ = 44 m (-22..+22)
  // Stage at North (-Z: -21..-8 m), Orchestra pit at Z = -8..-4.5 m,
  // Horseshoe auditorium centered at (0, 0, +4.5 m) with inner radius 10.6 m & outer wall 15.6 m.

  // -------------------------------------------------------------------------
  // 1. Sloped_Parterre_Floor_And_Seats (Raked hardwood floor + 140 velvet seats!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sloped_Parterre_Floor_And_Seats");
    const mbFloor = grp.addPrimitive(matWood, "raked_parterre_floor");
    const mbVelvet = grp.addPrimitive(matVelvet, "parterre_crimson_velvet_seats");
    const mbGold = grp.addPrimitive(matGoldLeaf, "seat_gilded_armrests");

    // Solid architectural foundation plinth resting strictly at Y = 0.000 m
    mbFloor.addBox(0, 0.20, 0, 31.6, 0.40, 43.6, colDarkWood, { groundY: 0.0, aoStrength: 0.34 });
    // Raked parterre auditorium floor sloping up smoothly from Z = -4.2 m (Y=0.4) to Z = +14.8 m (Y=1.9 m)
    const rows = 14;
    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1);
      const rz = -3.4 + t * 16.4;
      const ry = 0.45 + t * 1.35;
      mbFloor.addBox(0, ry - 0.14, rz, 20.4, 0.28, 1.32, colWood, { groundY: 0.4 });

      // Row of plush crimson-velvet opera seats split cleanly by a center aisle
      const halfSeats = r > 10 ? 5 : 6;
      for (const side of [-1, 1]) {
        for (let s = 0; s < halfSeats; s++) {
          const sx = side * (1.25 + s * 1.15);
          // Velvet seat cushion, curved padded backrest, & gilded side standards
          mbVelvet.addBox(sx, ry + 0.36, rz, 0.78, 0.18, 0.56, colCrimson, { groundY: ry });
          mbVelvet.addBox(sx, ry + 0.78, rz + 0.24, 0.78, 0.72, 0.16, shadeColor(colCrimson, 1.06), { groundY: ry });
          mbGold.addBox(sx - 0.42, ry + 0.46, rz, 0.08, 0.56, 0.54, colGold, { groundY: ry });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Sloped_Parterre_Floor_And_Seats", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Orchestra_Pit_And_Stage_Deck (Sunken orchestra pit + raised timber stage)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Orchestra_Pit_And_Stage_Deck");
    const mbWood = grp.addPrimitive(matWood, "stage_deck_and_pit");
    const mbGold = grp.addPrimitive(matGoldLeaf, "pit_railing_and_stands");
    const mbGlow = grp.addPrimitive(matChandelierGlow, "stage_footlights");

    // Sunken curved orchestra pit parapet wall separating musicians from parterre (Z = -5.6..-4.4 m)
    const pitPts = [];
    for (let i = 0; i <= 16; i++) {
      const a = -0.75 + (1.50 * i) / 16;
      const px = 8.4 * Math.sin(a), pz = -8.4 + 4.2 * Math.cos(a);
      pitPts.push([px, 1.48, pz]);
      mbWood.addBox(px, 0.92, pz, 0.95, 1.05, 0.32, colDarkWood, { yaw: a, groundY: 0.4 });
    }
    mbGold.addTube(pitPts, 0.06, 6, colGold, { groundY: 1.0 });
    // 10 Symphony music stands inside orchestra pit
    for (let m = -4; m <= 4; m++) {
      const mx = m * 1.25, mz = -6.2 + Math.abs(m) * 0.12;
      mbGold.addCylinder(mx, 0.40, mz, 0.03, 0.025, 1.05, 6, colDarkWood, { groundY: 0.4 });
      mbGold.addBox(mx, 1.48, mz, 0.46, 0.30, 0.05, colGold, { groundY: 1.0 });
    }

    // Elevated oak timber opera stage deck (Z = -21.2..-8.0 m, Y = 0.4..1.65 m)
    mbWood.addBox(0, 1.02, -14.6, 28.0, 1.26, 13.2, colWood, { groundY: 0.4, aoStrength: 0.28 });
    // Rear cyclorama theatrical backdrop wall & wing flats
    mbWood.addBox(0, 11.2, -21.0, 28.0, 19.6, 0.65, colDarkWood, { groundY: 1.65 });
    // Row of 14 warm amber theatrical footlight shells along stage apron edge
    for (let f = -6.5; f <= 6.6; f += 1.0) {
      mbGlow.addSphere(f * 1.12, 1.72, -8.18, 0.14, 0.12, 0.16, 6, 8, colAmber, { groundY: 1.65, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Orchestra_Pit_And_Stage_Deck", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Proscenium_Arch_And_Eagle (Monumental gilded proscenium & Golden Jalisco Eagle!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Proscenium_Arch_And_Eagle");
    const mbPlaster = grp.addPrimitive(matPlaster, "proscenium_wall_columns");
    const mbGold = grp.addPrimitive(matGoldLeaf, "proscenium_arch_and_golden_eagle");

    const pz = -8.2;
    // Flanking monumental proscenium wall piers with paired fluted Corinthian columns!
    for (const sx of [-1, 1]) {
      mbPlaster.addBox(sx * 11.8, 10.6, pz, 7.6, 20.4, 2.2, colIvory, { groundY: 0.4 });
      mbPlaster.addCylinder(sx * 8.4, 1.65, pz + 1.15, 0.62, 0.54, 13.2, 24, colIvory, {
        flutes: 14,
        fluteDepth: 0.075,
        rings: 4,
        groundY: 1.65,
      });
      mbGold.addLathe(sx * 8.4, 14.85, pz + 1.15, [[0.54, 0.0], [0.78, 0.35], [0.95, 0.72], [0.92, 0.85]], 16, colGold, {
        groundY: 14.0,
      });
    }
    // Monumental Gilded Semicircular Proscenium Arch spanning 16.4 m above the stage!
    mbGold.addArch(0, 1.65, pz + 0.65, 16.6, 17.2, 1.65, 1.15, 24, colGold, {
      spandrel: true,
      keystone: true,
      groundY: 1.65,
    });
    // Iconic Carved Golden Eagle of Teatro Degollado clutching the Mexican chain/laurel wreath at arch apex!
    const ey = 17.8;
    mbGold.addSphere(0, ey, pz + 1.65, 0.75, 1.05, 0.65, 8, 12, colGold, { groundY: 16.0 });
    mbGold.addSphere(0, ey + 1.15, pz + 1.75, 0.42, 0.42, 0.48, 7, 10, colGold, { groundY: 16.0 });
    for (const sx of [-1, 1]) {
      // Sweeping sculpted golden eagle wings spanning 6.4 m wide!
      mbGold.addTube(
        [[sx * 0.55, ey + 0.35, pz + 1.60], [sx * 1.95, ey + 1.45, pz + 1.55], [sx * 3.35, ey + 0.55, pz + 1.45]],
        0.34,
        8,
        colGold,
        { groundY: 16.0 }
      );
      mbGold.addTube(
        [[sx * 0.55, ey - 0.10, pz + 1.60], [sx * 1.80, ey + 0.75, pz + 1.55], [sx * 2.95, ey - 0.15, pz + 1.45]],
        0.24,
        7,
        shadeColor(colGold, 0.92),
        { groundY: 16.0 }
      );
    }

    childNodes.push(scene.addNode({ name: "Proscenium_Arch_And_Eagle", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Four_Tier_Horseshoe_Boxes (4 stacked Italian horseshoe palco tiers!)
  // -------------------------------------------------------------------------
  const horseshoePts = (rx, rz, segs = 32) => {
    const pts = [];
    // Horseshoe opens toward North (-Z stage): angle from -0.22*PI to +1.22*PI around (0, +4.6)
    const aStart = -0.22 * Math.PI;
    const aEnd = 1.22 * Math.PI;
    for (let i = 0; i <= segs; i++) {
      const a = aStart + ((aEnd - aStart) * i) / segs;
      pts.push([rx * Math.cos(a), 4.6 + rz * Math.sin(a), a]);
    }
    return pts;
  };

  {
    const grp = scene.createMeshGroup("Four_Tier_Horseshoe_Boxes");
    const mbPlaster = grp.addPrimitive(matPlaster, "horseshoe_box_walls_decks");
    const mbVelvet = grp.addPrimitive(matVelvet, "box_crimson_interiors");

    const tierYs = [2.2, 6.0, 9.8, 13.6];
    const outerSegs = 28;
    const innerPts = horseshoePts(10.8, 12.6, outerSegs);
    const outerPts = horseshoePts(15.4, 16.8, outerSegs);

    // Outer continuous curved enclosing auditorium drum wall (Y = 0.4 -> 18.0 m)
    for (let i = 0; i < outerSegs; i++) {
      const [x0, z0] = outerPts[i];
      const [x1, z1] = outerPts[i + 1];
      mbPlaster.addFlatQuad([x0, 0.4, z0], [x1, 0.4, z1], [x1, 18.0, z1], [x0, 18.0, z0], colIvory, { groundY: 0.4 });
    }

    // 4 Stacked Italian horseshoe palco balcony decks, crimson box partitions & fluted box columns!
    for (let ti = 0; ti < tierYs.length; ti++) {
      const ty = tierYs[ti];
      const tierH = 3.6;
      for (let i = 0; i < outerSegs; i++) {
        const [xi0, zi0] = innerPts[i], [xi1, zi1] = innerPts[i + 1];
        const [xo0, zo0] = outerPts[i], [xo1, zo1] = outerPts[i + 1];
        // Balcony floor slab & ceiling soffit
        mbPlaster.addFlatQuad([xi0, ty, zi0], [xi1, ty, zi1], [xo1, ty, zo1], [xo0, ty, zo0], colWood, { groundY: ty });
        mbPlaster.addFlatQuad([xo0, ty - 0.28, zo0], [xo1, ty - 0.28, zo1], [xi1, ty - 0.28, zi1], [xi0, ty - 0.28, zi0], colIvory, {
          groundY: ty - 1.0,
        });
        // Deep crimson velvet box backdrop wall
        mbVelvet.addFlatQuad([xo0 * 0.96, ty, zo0 * 0.96], [xo1 * 0.96, ty, zo1 * 0.96], [xo1 * 0.96, ty + tierH, zo1 * 0.96], [xo0 * 0.96, ty + tierH, zo0 * 0.96], colCrimson, {
          groundY: ty,
        });

        // Radial velvet-draped palco divider wall, fluted neoclassical column & 2 crimson box armchairs per palco!
        if (i % 2 === 0) {
          mbVelvet.addFlatQuad([xi0, ty, zi0], [xo0, ty, zo0], [xo0, ty + tierH, zo0], [xi0, ty + tierH, zi0], shadeColor(colCrimson, 0.88), {
            groundY: ty,
          });
          mbPlaster.addCylinder(xi0, ty, zi0, 0.16, 0.13, tierH, 16, colIvory, {
            flutes: 8,
            fluteDepth: 0.08,
            rings: 2,
            groundY: ty,
          });
          // Pair of plush crimson-velvet opera armchairs nestled inside each private palco box
          const bx = (xi0 + xo0) * 0.48 + (xi1 - xi0) * 0.5;
          const bz = (zi0 + zo0) * 0.48 + (zi1 - zi0) * 0.5;
          for (const d of [-0.42, 0.42]) {
            mbVelvet.addBox(bx + d * 0.5, ty + 0.42, bz + d * 0.5, 0.54, 0.36, 0.54, colCrimson, { groundY: ty });
            mbVelvet.addBox(bx + d * 0.5, ty + 0.84, bz + d * 0.5, 0.54, 0.56, 0.16, shadeColor(colCrimson, 1.08), { groundY: ty });
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Four_Tier_Horseshoe_Boxes", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Gilded_Balcony_Balustrades (24K gold-leaf horseshoe parapets & sconces!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Gilded_Balcony_Balustrades");
    const mbGold = grp.addPrimitive(matGoldLeaf, "gilded_horseshoe_parapets");
    const mbVelvet = grp.addPrimitive(matVelvet, "balcony_velvet_armrails");
    const mbGlow = grp.addPrimitive(matChandelierGlow, "palco_sconce_lamps");

    const tierYs = [2.2, 6.0, 9.8, 13.6];
    const segs = 32;
    const pts = horseshoePts(10.65, 12.45, segs);

    for (const ty of tierYs) {
      const topRail = [], botRail = [];
      for (let i = 0; i <= segs; i++) {
        const [x, z] = pts[i];
        topRail.push([x, ty + 1.08, z]);
        botRail.push([x, ty - 0.15, z]);
        if (i < segs) {
          const [x1, z1] = pts[i + 1];
          // Sculpted gilded fascia parapet wall facing auditorium
          mbGold.addFlatQuad([x1, ty - 0.18, z1], [x, ty - 0.18, z], [x, ty + 0.98, z], [x1, ty + 0.98, z1], colGold, { groundY: ty });
          // Raised gilded relief medallion + warm glowing opera sconce every 2 bays
          if (i % 2 === 0) {
            const mx = (x + x1) * 0.5, mz = (z + z1) * 0.5;
            mbGold.addSphere(mx, ty + 0.44, mz, 0.34, 0.28, 0.24, 6, 8, shadeColor(colGold, 1.08), { groundY: ty });
            mbGlow.addSphere(mx * 0.97, ty + 1.45, mz * 0.97, 0.12, 0.16, 0.12, 5, 6, colAmber, { groundY: ty, aoStrength: 0.04 });
          }
        }
      }
      // Plush crimson velvet padded railing cushion crowning every gilded tier!
      mbVelvet.addTube(topRail, 0.13, 7, colCrimson, { groundY: ty });
      mbGold.addTube(botRail, 0.14, 7, colGold, { groundY: ty });
    }

    childNodes.push(scene.addNode({ name: "Gilded_Balcony_Balustrades", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Vaulted_Frescoed_Dome_Ceiling (Canto IV Divina Commedia vaulted dome!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Vaulted_Frescoed_Dome_Ceiling");
    const mbDome = grp.addPrimitive(matPlaster, "vaulted_frescoed_dome");
    const mbGold = grp.addPrimitive(matGoldLeaf, "dome_gilded_coffer_ribs");

    // Elliptical frescoed ceiling dome crowning the horseshoe hall (Y = 17.6 -> 21.8 m, centered at Z = +4.6 m)
    const domeSegs = 32;
    const rings = 6;
    const baseY = 17.6;
    const domeH = 4.1;
    const rx = 15.2, rz = 16.4;

    for (let r = 0; r < rings; r++) {
      const th0 = (Math.PI * 0.48 * r) / rings;
      const th1 = (Math.PI * 0.48 * (r + 1)) / rings;
      const c0 = Math.cos(th0), s0 = Math.sin(th0);
      const c1 = Math.cos(th1), s1 = Math.sin(th1);
      const frescoCol = r % 2 === 0 ? colIvory : shadeColor(colAmber, 0.85);
      for (let i = 0; i < domeSegs; i++) {
        const a0 = (TAU * i) / domeSegs, a1 = (TAU * (i + 1)) / domeSegs;
        const p00 = [rx * c0 * Math.cos(a0), baseY + domeH * s0, 4.6 + rz * c0 * Math.sin(a0)];
        const p10 = [rx * c0 * Math.cos(a1), baseY + domeH * s0, 4.6 + rz * c0 * Math.sin(a1)];
        const p11 = [rx * c1 * Math.cos(a1), baseY + domeH * s1, 4.6 + rz * c1 * Math.sin(a1)];
        const p01 = [rx * c1 * Math.cos(a0), baseY + domeH * s1, 4.6 + rz * c1 * Math.sin(a0)];
        mbDome.addFlatQuad(p00, p01, p11, p10, frescoCol, { groundY: 16.0 });
      }
    }
    // 16 Gilded radial meridian ceiling ribs + central sculpted rosette medallion
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const pts = [];
      for (let r = 0; r <= rings; r++) {
        const th = (Math.PI * 0.48 * r) / rings;
        pts.push([rx * Math.cos(th) * Math.cos(a), baseY + domeH * Math.sin(th) - 0.14, 4.6 + rz * Math.cos(th) * Math.sin(a)]);
      }
      mbGold.addTube(pts, 0.16, 6, colGold, { groundY: 16.0 });
    }
    mbGold.addRing(0, baseY + domeH - 0.35, 4.6, 1.4, 2.4, 0.25, 24, colGold, { groundY: 18.0 });

    childNodes.push(scene.addNode({ name: "Vaulted_Frescoed_Dome_Ceiling", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Grand_Tiered_Chandelier (Opulent 3-tier crystal-amber opera chandelier!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Grand_Tiered_Chandelier");
    const mbGold = grp.addPrimitive(matGoldLeaf, "chandelier_gilded_armature");
    const mbGlow = grp.addPrimitive(matChandelierGlow, "chandelier_crystal_amber_tiers");

    const cx = 0, cz = 4.6;
    // Heavy gilded suspension chain descending from dome rosette (Y = 21.5 -> 13.8 m)
    mbGold.addCylinder(cx, 13.6, cz, 0.12, 0.16, 7.9, 12, colGold, { groundY: 13.0 });
    // 3 Concentric gilded & glowing crystal-amber candelabra rings with 64 glowing crystal lamps + festoon crystal chains!
    const rings = [
      { y: 16.4, r: 1.55, lamps: 16 },
      { y: 15.1, r: 2.65, lamps: 28 },
      { y: 13.9, r: 1.95, lamps: 20 },
    ];
    for (const rg of rings) {
      mbGold.addRing(cx, rg.y, cz, rg.r - 0.16, rg.r + 0.16, 0.22, 32, colGold, { groundY: 13.0 });
      for (let k = 0; k < rg.lamps; k++) {
        const a = (TAU * k) / rg.lamps;
        const aNext = (TAU * (k + 1)) / rg.lamps;
        const lx = cx + (rg.r + 0.22) * Math.cos(a), lz = cz + (rg.r + 0.22) * Math.sin(a);
        const nx = cx + (rg.r + 0.22) * Math.cos(aNext), nz = cz + (rg.r + 0.22) * Math.sin(aNext);
        mbGold.addTube([[cx, rg.y, cz], [lx, rg.y + 0.08, lz]], 0.042, 7, colGold, { groundY: 13.0 });
        mbGlow.addSphere(lx, rg.y + 0.26, lz, 0.14, 0.22, 0.14, 8, 12, colAmber, { groundY: 13.0, aoStrength: 0.04 });
        // Draped crystal-amber bead festoon garland between adjacent candelabra arms
        mbGlow.addTube([[lx, rg.y - 0.05, lz], [(lx + nx) * 0.5, rg.y - 0.34, (lz + nz) * 0.5], [nx, rg.y - 0.05, nz]], 0.032, 6, colAmber, {
          groundY: 13.0,
          aoStrength: 0.06,
        });
      }
    }
    // Lower tapered crystal finial pendant cluster
    mbGlow.addLathe(cx, 12.2, cz, [[0.0, 0.0], [0.45, 0.55], [0.95, 1.25], [1.45, 1.75]], 18, colAmber, { groundY: 12.0, aoStrength: 0.06 });

    childNodes.push(scene.addNode({ name: "Grand_Tiered_Chandelier", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Crimson_Velvet_Stage_Curtains (Sculpted pleated opera curtains & swags!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Crimson_Velvet_Stage_Curtains");
    const mbVelvet = grp.addPrimitive(matVelvet, "pleated_velvet_stage_curtains");
    const mbGold = grp.addPrimitive(matGoldLeaf, "curtain_gold_tassels_valance");

    const cz = -9.2;
    // Overhead grand pleated crimson proscenium valance drapery with gold fringe
    for (let p = -12; p <= 12; p++) {
      const px = p * 0.62;
      const drapeDrop = 2.6 + 0.65 * Math.cos(p * 0.8);
      mbVelvet.addCylinder(px, 14.4 - drapeDrop, cz, 0.34, 0.28, drapeDrop, 8, shadeColor(colCrimson, 0.92 + (Math.abs(p) % 2) * 0.12), {
        groundY: 10.0,
      });
    }
    mbGold.addBox(0, 11.7, cz + 0.35, 15.6, 0.24, 0.14, colGold, { groundY: 10.0 });

    // Sweeping parted left & right crimson velvet main stage curtains tied back with gilded tassels!
    for (const sx of [-1, 1]) {
      for (let f = 0; f < 8; f++) {
        const pts = [];
        for (let s = 0; s <= 12; s++) {
          const t = s / 12; // 0 (floor) -> 1 (top)
          const y = 1.65 + 13.0 * t;
          const xPull = 4.6 + f * 0.44 + 2.4 * Math.sin(Math.PI * Math.pow(t, 0.72)) * (1.0 - f * 0.08);
          const zWave = cz - 0.18 * Math.cos(f * 1.4);
          pts.push([sx * xPull, y, zWave]);
        }
        mbVelvet.addTube(pts, 0.26, 7, f % 2 === 0 ? colCrimson : shadeColor(colCrimson, 0.84), { groundY: 1.65 });
      }
      // Gilded curtain tie-back sash cord & sculpted gold tassel
      mbGold.addTube([[sx * 6.4, 6.8, cz + 0.32], [sx * 7.8, 6.2, cz - 0.15]], 0.11, 6, colGold, { groundY: 5.0 });
      mbGold.addLathe(sx * 6.4, 5.8, cz + 0.32, [[0.22, 0.0], [0.16, 0.45], [0.24, 0.85], [0.06, 1.05]], 10, colGold, { groundY: 5.0 });
    }

    childNodes.push(scene.addNode({ name: "Crimson_Velvet_Stage_Curtains", mesh: grp.index }));
  }

  scene.addNode({
    name: "SalaDegollado_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "I09",
      venue: "Teatro Degollado — Sala Principal Herradura, Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "I09",
    title: "Sala Principal Teatro Degollado Interior Herradura",
    category: "interior",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "I09_sala_principal_teatro_degollado.glb",
    builderScript: "build_I09.mjs",
    lat: 20.67704,
    lon: -103.34442,
    catedralOffsetM: [320.2, 0.0, -35.4],
    yawDeg: 90.0,
    dimensionsM: { widthX: 32.0, heightY: 22.0, depthZ: 44.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "SalaDegollado_Root",
      "Sloped_Parterre_Floor_And_Seats",
      "Orchestra_Pit_And_Stage_Deck",
      "Proscenium_Arch_And_Eagle",
      "Four_Tier_Horseshoe_Boxes",
      "Gilded_Balcony_Balustrades",
      "Vaulted_Frescoed_Dome_Ceiling",
      "Grand_Tiered_Chandelier",
      "Crimson_Velvet_Stage_Curtains",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I09_sala_principal_teatro_degollado.glb:", JSON.stringify(stats));
}

buildSalaDegollado();
