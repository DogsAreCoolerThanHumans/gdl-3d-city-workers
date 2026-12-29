#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L12 — Estadio Jalisco
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (1960 / 1970 & 1986 World Cup Cathedral, Guadalajara):
 *   - Elliptical monumental concrete stadium bowl (~204 x 238 m, Y = 0.000 m) with 64 signature
 *     exposed diagonal structural concrete Y-ribs, 3 concourse ring balconies with handrails,
 *     ground-level colonnade piers, & 4 monumental cardinal entry portals
 *   - Four iconic spiral/helical concrete pedestrian ramp towers positioned at the stadium
 *     quadrants with continuous ascending helical slabs, perimeter colonnade columns, & parapets
 *   - Two-tier stepped elliptical seating bowl (18 stepped tiers + vertical risers, 16 radial
 *     aisle stairs, crimson/ochre/stone section striping, west VIP/press gallery & pitch wall)
 *   - Sweeping elliptical cantilevered steel-and-concrete roof canopy with 64 radial structural
 *     trusses, cross-purlin compression rings, sculpted fascia, and North/South scoreboards
 *   - Full 105 x 68 m FIFA striped emerald pitch with crisp white touchlines, penalty areas,
 *     center circle, sculpted tubular goals, corner flags, advertising boards, and team dugouts
 *   - Four towering 44 m angled steel-lattice floodlight pylons with X-bracing, maintenance
 *     catwalks, and multi-row warm-white/amber stadium lamp banks
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L12_estadio_jalisco.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildEstadioJalisco() {
  const scene = new GltfSceneBuilder("L12_Estadio_Jalisco");

  // PBR Materials
  const matConcrete = scene.addMaterial("Concreto_Estadio_Jalisco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.84,
  });
  const matConcreteDark = scene.addMaterial("Concreto_Estructura_Gris", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.88,
  });
  const matSeating = scene.addMaterial("Gradas_Estadio_Jalisco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.78,
  });
  const matPitch = scene.addMaterial("Cesped_Estadio_Jalisco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.90,
  });
  const matSteel = scene.addMaterial("Acero_Torres_Techumbre", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.42,
    doubleSided: true,
  });
  const matFloodGlow = scene.addMaterial("Reflectores_Estadio_Calidos", {
    baseColorFactor: [1, 0.95, 0.82, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.98, 0.78, 0.42],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colConcLight = hexToLinear("#DBD6CE");
  const colConcMid = hexToLinear("#B8B0A4");
  const colGrassDark = hexToLinear("#2E6F3E");
  const colGrassLight = hexToLinear("#3B844B");
  const colSeatRed = hexToLinear("#C6412B");
  const colSeatGold = hexToLinear("#E8B944");
  const colDarkSteel = hexToLinear("#32302E");
  const colWhiteLine = hexToLinear("#F2EFE8");
  const colWarmLamp = hexToLinear("#FFE0A3");

  const childNodes = [];
  const SEGS = 64;

  const ellPt = (rx, rz, a) => [rx * Math.cos(a), rz * Math.sin(a)];

  const addEllipticalBand = (mb, rxIn, rzIn, yIn, rxOut, rzOut, yOut, segs, rgba, opts = {}) => {
    for (let i = 0; i < segs; i++) {
      const a0 = (TAU * i) / segs;
      const a1 = (TAU * (i + 1)) / segs;
      const [xi0, zi0] = ellPt(rxIn, rzIn, a0);
      const [xi1, zi1] = ellPt(rxIn, rzIn, a1);
      const [xo0, zo0] = ellPt(rxOut, rzOut, a0);
      const [xo1, zo1] = ellPt(rxOut, rzOut, a1);
      mb.addFlatQuad([xi0, yIn, zi0], [xi1, yIn, zi1], [xo1, yOut, zo1], [xo0, yOut, zo0], rgba, opts);
    }
  };

  const addEllipticalWall = (mb, rx0, rz0, y0, rx1, rz1, y1, segs, rgba, inward = false, opts = {}) => {
    for (let i = 0; i < segs; i++) {
      const a0 = (TAU * i) / segs;
      const a1 = (TAU * (i + 1)) / segs;
      const [x00, z00] = ellPt(rx0, rz0, a0);
      const [x01, z01] = ellPt(rx0, rz0, a1);
      const [x10, z10] = ellPt(rx1, rz1, a0);
      const [x11, z11] = ellPt(rx1, rz1, a1);
      if (!inward) {
        mb.addFlatQuad([x01, y0, z01], [x00, y0, z00], [x10, y1, z10], [x11, y1, z11], rgba, opts);
      } else {
        mb.addFlatQuad([x00, y0, z00], [x01, y0, z01], [x11, y1, z11], [x10, y1, z10], rgba, opts);
      }
    }
  };

  // -------------------------------------------------------------------------
  // 1. Exterior_Concrete_Rib_Facade (Plaza apron + 64 Y-ribs + 3 concourse decks)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Exterior_Concrete_Rib_Facade");
    const mbConc = grp.addPrimitive(matConcrete, "exterior_ribs_and_concourses");
    const mbDark = grp.addPrimitive(matConcreteDark, "plaza_and_recessed_drum");
    const mbSteel = grp.addPrimitive(matSteel, "concourse_safety_rails");

    // Elliptical perimeter plaza apron grounded strictly at Y = 0.000 m
    addEllipticalBand(mbDark, 56.0, 74.0, 0.30, 102.0, 120.0, 0.30, SEGS, colDarkSteel, { groundY: 0.0, aoStrength: 0.24 });
    addEllipticalWall(mbDark, 102.0, 120.0, 0.0, 102.0, 120.0, 0.30, SEGS, colConcMid, false, { groundY: 0.0, aoStrength: 0.28 });

    // Sloped outer stadium concrete shell drum (Y = 0.30 -> 26.8 m)
    addEllipticalWall(mbDark, 82.0, 99.0, 0.30, 92.5, 110.0, 26.8, SEGS, shadeColor(colConcMid, 0.84), false, {
      groundY: 0.0,
      aoStrength: 0.38,
    });

    // 3 projecting concourse ring decks + outer parapets + tubular steel balcony rails
    const ringDefs = [
      { y: 7.4, rx: 86.2, rz: 103.5, h: 1.45, w: 3.6 },
      { y: 16.4, rx: 90.2, rz: 107.6, h: 1.65, w: 3.8 },
      { y: 25.4, rx: 94.2, rz: 111.8, h: 1.85, w: 4.2 },
    ];
    for (const rd of ringDefs) {
      addEllipticalBand(mbConc, rd.rx - rd.w, rd.rz - rd.w, rd.y + rd.h, rd.rx, rd.rz, rd.y + rd.h, SEGS, colConcLight, {
        groundY: 0.0,
        aoStrength: 0.24,
      });
      addEllipticalBand(mbDark, rd.rx, rd.rz, rd.y, rd.rx - rd.w, rd.rz - rd.w, rd.y, SEGS, shadeColor(colConcMid, 0.78), {
        groundY: 0.0,
        aoStrength: 0.34,
      });
      addEllipticalWall(mbConc, rd.rx, rd.rz, rd.y, rd.rx, rd.rz, rd.y + rd.h, SEGS, colConcLight, false, {
        groundY: 0.0,
        aoStrength: 0.28,
      });
      // Continuous safety handrail above each concourse parapet
      const railPts = [];
      for (let i = 0; i <= SEGS; i++) {
        const a = (TAU * i) / SEGS;
        const [rx, rz] = ellPt(rd.rx - 0.15, rd.rz - 0.15, a);
        railPts.push([rx, rd.y + rd.h + 0.55, rz]);
      }
      mbSteel.addTube(railPts, 0.10, 5, colDarkSteel, { groundY: 0.0 });
    }

    // 64 signature outward-flaring concrete structural buttress ribs with Y-fork capitals & piers
    const numRibs = 64;
    for (let k = 0; k < numRibs; k++) {
      const a = (TAU * k) / numRibs;
      const [x0, z0] = ellPt(83.2, 100.4, a);
      const [xm, zm] = ellPt(89.2, 106.6, a);
      const [x1, z1] = ellPt(95.6, 113.2, a);
      // Primary inclined concrete spine
      mbConc.addTube([[x0, 0.85, z0], [xm, 14.0, zm], [x1, 27.5, z1]], 0.68, 6, colConcLight, {
        groundY: 0.0,
        aoStrength: 0.34,
      });
      // Ground-level concrete buttress footing pedestal + vertical arcade column
      mbDark.addBox(x0, 1.35, z0, 2.1, 2.1, 2.1, colConcMid, { yaw: -a, groundY: 0.30, aoStrength: 0.36 });
      mbConc.addBox(x0, 4.9, z0, 1.15, 5.2, 1.45, colConcLight, { yaw: -a, groundY: 0.30, aoStrength: 0.32 });
      // Upper cantilever bracket shoulder meeting roof ring
      mbConc.addBox(x1, 26.8, z1, 2.6, 1.9, 1.15, colConcLight, { yaw: -a, groundY: 0.30, aoStrength: 0.24 });
    }

    // 4 Grand cardinal entry gate portals (North, South, East, West) with ticket booths
    for (const [gx, gz, yaw] of [[0, 103.8, 0], [0, -103.8, Math.PI], [86.2, 0, Math.PI * 0.5], [-86.2, 0, -Math.PI * 0.5]]) {
      mbConc.addBox(gx, 3.8, gz, 20.0, 7.0, 4.6, colConcLight, { yaw, groundY: 0.30, aoStrength: 0.30 });
      mbDark.addBox(gx, 2.7, gz, 13.5, 4.8, 4.8, colDarkSteel, { yaw, groundY: 0.30, aoStrength: 0.40 });
      mbConc.addBox(gx, 7.6, gz, 21.6, 0.85, 5.4, colSeatRed, { yaw, groundY: 0.30, aoStrength: 0.22 });
    }

    childNodes.push(scene.addNode({ name: "Exterior_Concrete_Rib_Facade", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Helical_Access_Ramps (4 iconic spiral exterior pedestrian ramp towers)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Helical_Access_Ramps");
    const mbConc = grp.addPrimitive(matConcrete, "helical_ramp_decks");
    const mbCore = grp.addPrimitive(matConcreteDark, "helical_ramp_cores");
    const mbRail = grp.addPrimitive(matSteel, "helical_ramp_handrails");

    const rampAngles = [0.64, Math.PI - 0.64, Math.PI + 0.64, TAU - 0.64];
    for (let rIdx = 0; rIdx < rampAngles.length; rIdx++) {
      const a = rampAngles[rIdx];
      const [tx, tz] = ellPt(96.5, 114.2, a);
      const totalH = 26.2;
      const rCore = 2.6;
      const rOuter = 7.4;

      // Central structural concrete core tower + 8 exterior perimeter ramp support columns
      mbCore.addCylinder(tx, 0.30, tz, rCore, rCore, totalH, 16, colConcMid, { groundY: 0.30, aoStrength: 0.36 });
      mbConc.addCylinder(tx, totalH, tz, rOuter + 0.5, rOuter + 0.5, 0.72, 20, colConcLight, { groundY: 0.30, aoStrength: 0.22 });
      for (let col = 0; col < 8; col++) {
        const ca = (TAU * col) / 8;
        mbConc.addCylinder(tx + (rOuter + 0.25) * Math.cos(ca), 0.30, tz + (rOuter + 0.25) * Math.sin(ca), 0.36, 0.32, totalH, 6, colConcLight, {
          groundY: 0.30,
          aoStrength: 0.32,
        });
      }

      // Continuous 3-turn helical ramp deck + concrete safety parapet + upper steel handrail
      const turns = 3.0;
      const steps = 60;
      const railPts = [];
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps;
        const t1 = (s + 1) / steps;
        const ang0 = t0 * turns * TAU;
        const ang1 = t1 * turns * TAU;
        const y0 = 0.35 + t0 * (totalH - 0.65);
        const y1 = 0.35 + t1 * (totalH - 0.65);

        const ix0 = tx + rCore * Math.cos(ang0), iz0 = tz + rCore * Math.sin(ang0);
        const ix1 = tx + rCore * Math.cos(ang1), iz1 = tz + rCore * Math.sin(ang1);
        const ox0 = tx + rOuter * Math.cos(ang0), oz0 = tz + rOuter * Math.sin(ang0);
        const ox1 = tx + rOuter * Math.cos(ang1), oz1 = tz + rOuter * Math.sin(ang1);

        mbConc.addFlatQuad([ix0, y0, iz0], [ix1, y1, iz1], [ox1, y1, oz1], [ox0, y0, oz0], colConcLight, {
          groundY: 0.30,
          aoStrength: 0.26,
        });
        // Soffit underside of spiral ramp
        mbCore.addFlatQuad([ox0, y0 - 0.35, oz0], [ox1, y1 - 0.35, oz1], [ix1, y1 - 0.35, iz1], [ix0, y0 - 0.35, iz0], colConcMid, {
          groundY: 0.30,
          aoStrength: 0.34,
        });
        // Outer curved concrete safety parapet
        mbConc.addFlatQuad([ox1, y1, oz1], [ox0, y0, oz0], [ox0, y0 + 1.25, oz0], [ox1, y1 + 1.25, oz1], shadeColor(colConcLight, 0.94), {
          groundY: 0.30,
          aoStrength: 0.28,
        });
        railPts.push([ox0, y0 + 1.45, oz0]);
      }
      mbRail.addTube(railPts, 0.08, 5, colDarkSteel, { groundY: 0.30 });

      // Pedestrian connector bridges into Level 1, 2 & 3 concourses
      const [bx, bz] = ellPt(89.0, 106.5, a);
      for (const cy of [8.2, 17.2, 26.0]) {
        mbConc.addBox((tx + bx) * 0.5, cy, (tz + bz) * 0.5, 10.8, 1.25, 4.6, colConcLight, {
          yaw: -a,
          groundY: 0.30,
          aoStrength: 0.26,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Helical_Access_Ramps", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Two_Tier_Seating_Bowl (Stepped lower & upper grandstands + aisles + press box)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Two_Tier_Seating_Bowl");
    const mbSeats = grp.addPrimitive(matSeating, "stepped_seating_tiers");
    const mbConc = grp.addPrimitive(matConcrete, "tier_fascia_aisles_press");

    // Pitch perimeter retaining wall
    addEllipticalWall(mbConc, 44.5, 62.5, 0.30, 44.5, 62.5, 2.2, SEGS, colConcLight, true, { groundY: 0.30, aoStrength: 0.30 });

    // Lower seating bowl: 10 true stepped tiers (horizontal bench tread + vertical riser!)
    const lowerSteps = 10;
    for (let s = 0; s < lowerSteps; s++) {
      const t0 = s / lowerSteps;
      const t1 = (s + 1) / lowerSteps;
      const rx0 = 44.5 + 23.0 * t0, rz0 = 62.5 + 23.0 * t0;
      const rx1 = 44.5 + 23.0 * t1, rz1 = 62.5 + 23.0 * t1;
      const y0 = 2.2 + 10.4 * t0, y1 = 2.2 + 10.4 * t1;
      const seatCol = s % 3 === 0 ? colSeatRed : s % 3 === 1 ? colConcLight : colSeatGold;
      addEllipticalWall(mbConc, rx0, rz0, y0, rx0, rz0, y1, SEGS, shadeColor(colConcMid, 0.88), true, {
        groundY: 0.30,
        aoStrength: 0.30,
      });
      addEllipticalBand(mbSeats, rx0, rz0, y1, rx1, rz1, y1, SEGS, seatCol, { groundY: 0.30, aoStrength: 0.24 });
    }

    // Mid-bowl concrete concourse ring & projecting crimson upper-deck fascia
    addEllipticalBand(mbConc, 64.5, 82.5, 14.8, 70.0, 88.0, 14.8, SEGS, colConcLight, { groundY: 0.30, aoStrength: 0.24 });
    addEllipticalWall(mbConc, 64.5, 82.5, 13.0, 64.5, 82.5, 15.2, SEGS, colSeatRed, true, { groundY: 0.30, aoStrength: 0.26 });

    // Upper seating bowl: 10 true stepped tiers (tread + riser) rising from Y = 15.2 -> 26.8 m
    const upperSteps = 10;
    for (let s = 0; s < upperSteps; s++) {
      const t0 = s / upperSteps;
      const t1 = (s + 1) / upperSteps;
      const rx0 = 65.5 + 24.5 * t0, rz0 = 83.5 + 24.5 * t0;
      const rx1 = 65.5 + 24.5 * t1, rz1 = 83.5 + 24.5 * t1;
      const y0 = 15.2 + 11.6 * t0, y1 = 15.2 + 11.6 * t1;
      const seatCol = s < 3 ? colSeatGold : s < 7 ? colSeatRed : colConcMid;
      addEllipticalWall(mbConc, rx0, rz0, y0, rx0, rz0, y1, SEGS, shadeColor(colConcMid, 0.88), true, {
        groundY: 12.0,
        aoStrength: 0.30,
      });
      addEllipticalBand(mbSeats, rx0, rz0, y1, rx1, rz1, y1, SEGS, seatCol, { groundY: 12.0, aoStrength: 0.24 });
    }

    // 16 Radial concrete aisle stairways & vomitory portal canopies cutting cleanly up the bowl
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const [lx0, lz0] = ellPt(46.0, 64.0, a);
      const [lx1, lz1] = ellPt(66.5, 84.5, a);
      mbConc.addTube([[lx0, 2.5, lz0], [lx1, 13.0, lz1]], 0.72, 4, colConcLight, { groundY: 0.30 });
      const [ux0, uz0] = ellPt(66.5, 84.5, a);
      const [ux1, uz1] = ellPt(88.5, 106.5, a);
      mbConc.addTube([[ux0, 15.6, uz0], [ux1, 26.8, uz1]], 0.72, 4, colConcLight, { groundY: 12.0 });
    }

    // West flank VIP & Press Box gallery perched above mid-tier
    mbConc.addBox(-70.5, 15.8, 0, 5.4, 3.8, 52.0, colConcLight, { groundY: 12.0, aoStrength: 0.24 });
    mbSeats.addBox(-67.7, 15.8, 0, 0.35, 2.3, 49.0, colDarkSteel, { groundY: 12.0, aoStrength: 0.20 });

    childNodes.push(scene.addNode({ name: "Two_Tier_Seating_Bowl", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Cantilevered_Roof_Canopy (Elliptical shell + 64 trusses + purlin rings + scoreboards)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cantilevered_Roof_Canopy");
    const mbRoof = grp.addPrimitive(matSteel, "cantilevered_roof_shell");
    const mbConc = grp.addPrimitive(matConcrete, "roof_fascia_scoreboards");
    const mbGlow = grp.addPrimitive(matFloodGlow, "scoreboard_amber_displays");

    // Sweeping cantilevered roof shell top + underside soffit
    addEllipticalBand(mbRoof, 58.0, 76.0, 32.4, 96.5, 114.2, 27.6, SEGS, colConcLight, { groundY: 24.0, aoStrength: 0.18 });
    addEllipticalBand(mbRoof, 96.5, 114.2, 27.1, 58.0, 76.0, 31.9, SEGS, shadeColor(colConcMid, 0.78), {
      groundY: 24.0,
      aoStrength: 0.30,
    });
    // Inner compression ring lip & outer cantilevered fascia
    addEllipticalWall(mbConc, 58.0, 76.0, 31.8, 58.0, 76.0, 33.1, SEGS, colSeatRed, true, { groundY: 26.0, aoStrength: 0.18 });
    addEllipticalWall(mbConc, 96.5, 114.2, 27.0, 96.5, 114.2, 28.4, SEGS, colConcLight, false, { groundY: 24.0, aoStrength: 0.22 });

    // 64 Radial structural roof cantilever trusses (top chord + bottom chord)
    for (let k = 0; k < 64; k++) {
      const a = (TAU * k) / 64;
      const [xi, zi] = ellPt(58.5, 76.5, a);
      const [xo, zo] = ellPt(95.5, 113.2, a);
      mbRoof.addTube([[xo, 27.2, zo], [xi, 32.0, zi]], 0.34, 6, colDarkSteel, { groundY: 25.0, aoStrength: 0.22 });
      mbRoof.addTube([[xo, 28.2, zo], [xi, 32.7, zi]], 0.24, 5, colConcMid, { groundY: 25.0, aoStrength: 0.20 });
    }

    // 3 Concentric structural roof purlin rings beneath canopy
    for (const [rx, rz, ry] of [[65.0, 83.0, 31.0], [75.0, 93.0, 29.7], [85.0, 103.0, 28.4]]) {
      const pts = [];
      for (let i = 0; i <= SEGS; i++) {
        const a = (TAU * i) / SEGS;
        const [x, z] = ellPt(rx, rz, a);
        pts.push([x, ry, z]);
      }
      mbRoof.addTube(pts, 0.26, 5, colDarkSteel, { groundY: 25.0 });
    }

    // North & South Estadio Jalisco scoreboards perched above roof rim
    for (const sz of [-1, 1]) {
      mbConc.addBox(0, 36.0, sz * 88.0, 24.0, 7.6, 2.4, colDarkSteel, { groundY: 30.0, aoStrength: 0.22 });
      mbGlow.addBox(0, 36.0, sz * 86.6, 20.5, 5.4, 0.32, colWarmLamp, { groundY: 30.0, aoStrength: 0.08 });
      // Twin scoreboard structural support legs
      for (const sx of [-8.0, 8.0]) {
        mbRoof.addCylinder(sx, 31.0, sz * 88.0, 0.55, 0.45, 5.2, 8, colDarkSteel, { groundY: 30.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Cantilevered_Roof_Canopy", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Football_Pitch_And_Goals (105x68 m FIFA striped turf + goals + boards)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Football_Pitch_And_Goals");
    const mbPitch = grp.addPrimitive(matPitch, "fifa_striped_turf");
    const mbLines = grp.addPrimitive(matConcrete, "white_pitch_markings");
    const mbGoals = grp.addPrimitive(matSteel, "goals_boards_dugouts");

    // Stadium inner turf foundation at Y = 0.000 -> 0.30 m
    mbPitch.addBox(0, 0.15, 0, 88.0, 0.30, 124.0, shadeColor(colGrassDark, 0.85), { groundY: 0.0, aoStrength: 0.16 });

    // 14 alternating mown FIFA grass stripes (68 m x 105 m)
    const pitchW = 68.0;
    const pitchL = 105.0;
    const stripes = 14;
    const stripeLen = pitchL / stripes;
    for (let s = 0; s < stripes; s++) {
      const cz = -pitchL * 0.5 + (s + 0.5) * stripeLen;
      mbPitch.addBox(0, 0.32, cz, pitchW, 0.05, stripeLen + 0.02, s % 2 === 0 ? colGrassLight : colGrassDark, {
        groundY: 0.30,
        aoStrength: 0.10,
      });
    }

    // Crisp white FIFA pitch markings
    const ly = 0.36;
    const lw = 0.28;
    mbLines.addBox(-pitchW * 0.5, ly, 0, lw, 0.03, pitchL, colWhiteLine, { groundY: 0.3 });
    mbLines.addBox(pitchW * 0.5, ly, 0, lw, 0.03, pitchL, colWhiteLine, { groundY: 0.3 });
    mbLines.addBox(0, ly, -pitchL * 0.5, pitchW, 0.03, lw, colWhiteLine, { groundY: 0.3 });
    mbLines.addBox(0, ly, pitchL * 0.5, pitchW, 0.03, lw, colWhiteLine, { groundY: 0.3 });
    mbLines.addBox(0, ly, 0, pitchW, 0.03, lw, colWhiteLine, { groundY: 0.3 });
    mbLines.addRing(0, ly, 0, 9.0, 9.3, 0.03, 40, colWhiteLine, { groundY: 0.3 });
    mbLines.addCylinder(0, ly, 0, 0.35, 0.35, 0.03, 12, colWhiteLine, { groundY: 0.3 });

    for (const sz of [-1, 1]) {
      const gz = sz * (pitchL * 0.5);
      mbLines.addBox(0, ly, gz - sz * 16.5, 40.32, 0.03, lw, colWhiteLine, { groundY: 0.3 });
      for (const sx of [-20.16, 20.16]) {
        mbLines.addBox(sx, ly, gz - sz * 8.25, lw, 0.03, 16.5, colWhiteLine, { groundY: 0.3 });
      }
      mbLines.addBox(0, ly, gz - sz * 5.5, 18.32, 0.03, lw, colWhiteLine, { groundY: 0.3 });
      for (const sx of [-9.16, 9.16]) {
        mbLines.addBox(sx, ly, gz - sz * 2.75, lw, 0.03, 5.5, colWhiteLine, { groundY: 0.3 });
      }
      // Penalty spot
      mbLines.addCylinder(0, ly, gz - sz * 11.0, 0.28, 0.28, 0.03, 10, colWhiteLine, { groundY: 0.3 });

      // Sculpted tubular goal frame + rear net stanchions + corner flags
      const gW = 3.66;
      const gH = 2.44;
      const gD = 2.2;
      mbGoals.addTube([[-gW, 0.35, gz], [-gW, 0.35 + gH, gz], [gW, 0.35 + gH, gz], [gW, 0.35, gz]], 0.09, 6, colWhiteLine, {
        groundY: 0.35,
      });
      mbGoals.addTube(
        [[-gW, 0.35 + gH, gz], [-gW, 0.35 + gH * 0.88, gz + sz * gD], [-gW, 0.35, gz + sz * gD], [gW, 0.35, gz + sz * gD], [gW, 0.35 + gH * 0.88, gz + sz * gD], [gW, 0.35 + gH, gz]],
        0.06,
        5,
        colConcMid,
        { groundY: 0.35 }
      );
      for (const cx of [-pitchW * 0.5, pitchW * 0.5]) {
        mbGoals.addCylinder(cx, 0.35, gz, 0.04, 0.04, 1.55, 6, colSeatGold, { groundY: 0.35 });
      }
    }

    // Perimeter LED/painted pitch-side advertising boards + team dugouts
    for (const sx of [-38.5, 38.5]) {
      mbGoals.addBox(sx, 0.82, 0, 0.45, 1.05, 102.0, colSeatRed, { groundY: 0.30, aoStrength: 0.24 });
    }
    for (const sz of [-56.5, 56.5]) {
      mbGoals.addBox(0, 0.82, sz, 72.0, 1.05, 0.45, colSeatGold, { groundY: 0.30, aoStrength: 0.24 });
    }
    for (const dz of [-14.0, 14.0]) {
      mbGoals.addBox(-36.5, 1.45, dz, 2.2, 2.2, 9.5, colDarkSteel, { groundY: 0.30, aoStrength: 0.28 });
    }

    childNodes.push(scene.addNode({ name: "Football_Pitch_And_Goals", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Four_Floodlight_Towers (4 towering 44 m angled steel-lattice light pylons)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Four_Floodlight_Towers");
    const mbSteel = grp.addPrimitive(matSteel, "floodlight_pylon_lattices");
    const mbGlow = grp.addPrimitive(matFloodGlow, "floodlight_lamp_banks");

    const towerAngles = [0.92, Math.PI - 0.92, Math.PI + 0.92, TAU - 0.92];
    for (const a of towerAngles) {
      const [bx, bz] = ellPt(93.5, 111.0, a);
      const [tx, tz] = ellPt(85.0, 102.0, a);
      const baseY = 0.85; // Cleanly perched atop concrete footing pedestal so minY stays >= 0.000
      const topY = 42.8;

      const px = -Math.sin(a);
      const pz = Math.cos(a);

      // Grounded concrete tower footing block (Y = 0.000 -> 1.8 m)
      mbSteel.addBox(bx, 0.90, bz, 6.2, 1.80, 3.2, colConcMid, { yaw: -a + Math.PI * 0.5, groundY: 0.0, aoStrength: 0.36 });

      // Twin tapered structural steel legs rising to 42.8 m
      for (const side of [-1, 1]) {
        const legPts = [
          [bx + side * 2.2 * px, baseY, bz + side * 2.2 * pz],
          [(bx + tx) * 0.5 + side * 1.5 * px, 22.0, (bz + tz) * 0.5 + side * 1.5 * pz],
          [tx + side * 1.1 * px, topY, tz + side * 1.1 * pz],
        ];
        mbSteel.addTube(legPts, 0.48, 8, colDarkSteel, { groundY: 0.0, aoStrength: 0.28 });
      }

      // Horizontal & diagonal X-bracing lattice struts up each floodlight pylon
      const bays = 8;
      for (let h = 0; h < bays; h++) {
        const t0 = h / bays;
        const t1 = (h + 1) / bays;
        const x0 = bx + (tx - bx) * t0, z0 = bz + (tz - bz) * t0, y0 = baseY + (topY - baseY) * t0;
        const x1 = bx + (tx - bx) * t1, z1 = bz + (tz - bz) * t1, y1 = baseY + (topY - baseY) * t1;
        const sp0 = 2.2 - 1.1 * t0;
        const sp1 = 2.2 - 1.1 * t1;
        const L0 = [x0 - sp0 * px, y0, z0 - sp0 * pz];
        const R0 = [x0 + sp0 * px, y0, z0 + sp0 * pz];
        const L1 = [x1 - sp1 * px, y1, z1 - sp1 * pz];
        const R1 = [x1 + sp1 * px, y1, z1 + sp1 * pz];
        mbSteel.addTube([L1, R1], 0.20, 5, colConcMid, { groundY: 0.0 });
        mbSteel.addTube([L0, R1], 0.14, 4, colConcMid, { groundY: 0.0 });
        mbSteel.addTube([R0, L1], 0.14, 4, colConcMid, { groundY: 0.0 });
      }

      // Rectangular floodlight head frame + maintenance catwalk + 3x6 glowing lamp bank
      const yaw = Math.atan2(-tx, -tz);
      mbSteel.addBox(tx, topY + 0.6, tz, 12.2, 6.4, 1.4, colDarkSteel, { yaw, groundY: 36.0, aoStrength: 0.20 });
      mbSteel.addBox(tx, topY - 2.9, tz, 12.8, 0.35, 2.4, colConcMid, { yaw, groundY: 36.0, aoStrength: 0.22 });

      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      for (let r = -1; r <= 1; r++) {
        for (let col = -2.5; col <= 2.5; col += 1.0) {
          const lx = col * 1.85;
          const ly = topY + 0.6 + r * 1.80;
          const lz = 0.85;
          const wx = tx + lx * c + lz * s;
          const wz = tz - lx * s + lz * c;
          mbGlow.addBox(wx, ly, wz, 1.40, 1.15, 0.35, colWarmLamp, { yaw, groundY: 36.0, aoStrength: 0.05 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Four_Floodlight_Towers", mesh: grp.index }));
  }

  // Root node
  scene.addNode({
    name: "EstadioJalisco_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L12",
      inaugurated: 1960,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L12",
    title: "Estadio Jalisco",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L12_estadio_jalisco.glb",
    builderScript: "build_L12.mjs",
    lat: 20.70505,
    lon: -103.32825,
    catedralOffsetM: [2001.3, 0.0, -3136.6],
    yawDeg: 0.0,
    dimensionsM: { widthX: 210.0, heightY: 44.0, depthZ: 245.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "EstadioJalisco_Root",
      "Exterior_Concrete_Rib_Facade",
      "Helical_Access_Ramps",
      "Two_Tier_Seating_Bowl",
      "Cantilevered_Roof_Canopy",
      "Football_Pitch_And_Goals",
      "Four_Floodlight_Towers",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L12_estadio_jalisco.glb:", JSON.stringify(stats));
}

buildEstadioJalisco();
