#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L23 — Paso a Desnivel Av. Lopez Mateos & Glorieta Colon
 * Project: gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..", "..");

const RAMP_FLAT_X = 29.8;
const RAMP_END_X = 59.0;
const ROAD_LOW_Y = 0.16;
const DECK_Y = 5.60;
const SOFFIT_Y = 4.78;
const TRENCH_HALF_Z = 11.6;
const ISLAND_R = 15.8;
const OVERPASS_OUTER_R = 31.0;

function loadEntry(shardId) {
  const queuePath = path.join(REPO_ROOT, "WORK_QUEUE.json");
  const queue = JSON.parse(fs.readFileSync(queuePath, "utf8"));
  const found = (queue.shards || []).find((s) => s.id === shardId);
  if (!found) throw new Error(`Shard entry missing: ${shardId}`);
  return found;
}

function rampY(x) {
  const ax = Math.abs(x);
  if (ax <= RAMP_FLAT_X) return ROAD_LOW_Y;
  if (ax >= RAMP_END_X) return DECK_Y;
  const t = (ax - RAMP_FLAT_X) / (RAMP_END_X - RAMP_FLAT_X);
  const s = t * t * (3.0 - 2.0 * t);
  return ROAD_LOW_Y + (DECK_Y - ROAD_LOW_Y) * s;
}

function rampSlope(x) {
  const ax = Math.abs(x);
  if (ax <= RAMP_FLAT_X || ax >= RAMP_END_X) return 0.0;
  const span = RAMP_END_X - RAMP_FLAT_X;
  const t = (ax - RAMP_FLAT_X) / span;
  const ds = (6.0 * t * (1.0 - t)) / span;
  return (DECK_Y - ROAD_LOW_Y) * ds * (x >= 0 ? 1.0 : -1.0);
}

function wallZOffset(x) {
  const ax = Math.abs(x);
  if (ax <= RAMP_FLAT_X) return TRENCH_HALF_Z + 0.35;
  const t = clamp((ax - RAMP_FLAT_X) / (RAMP_END_X - RAMP_FLAT_X), 0.0, 1.0);
  return TRENCH_HALF_Z + 0.35 + t * t * 1.45;
}

function addOcta(mb, cx, cy, cz, rx, ry, rz, rgba, opts = {}) {
  const top = [cx, cy + ry, cz];
  const bot = [cx, cy - ry, cz];
  const px = [cx + rx, cy, cz];
  const nx = [cx - rx, cy, cz];
  const pz = [cx, cy, cz + rz];
  const nz = [cx, cy, cz - rz];
  const faces = [
    [top, pz, px], [top, px, nz], [top, nz, nx], [top, nx, pz],
    [bot, px, pz], [bot, nz, px], [bot, nx, nz], [bot, pz, nx],
  ];
  for (const [a, b, c] of faces) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nxx = uy * vz - uz * vy;
    const nyy = uz * vx - ux * vz;
    const nzz = ux * vy - uy * vx;
    const shade = nyy > 0.25 ? 1.04 : 0.84;
    const i0 = mb.addVertex(a[0], a[1], a[2], nxx, nyy, nzz, 0, 0, shadeColor(rgba, shade));
    const i1 = mb.addVertex(b[0], b[1], b[2], nxx, nyy, nzz, 1, 0, shadeColor(rgba, shade));
    const i2 = mb.addVertex(c[0], c[1], c[2], nxx, nyy, nzz, 0.5, 1, shadeColor(rgba, shade));
    mb.addTriangle(i0, i1, i2);
  }
}

function addOrientedQuad(mb, p0, p1, p2, p3, rgba, opts = {}) {
  mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
}

/**
 * Add an angled solid box aligned along a ramp slope around Z axis.
 */
function addSlopedSlab(mb, x0, x1, z0, z1, y0Top, y1Top, thickness, rgba, opts = {}) {
  const b00 = [x0, y0Top - thickness, z0];
  const b10 = [x1, y1Top - thickness, z0];
  const b11 = [x1, y1Top - thickness, z1];
  const b01 = [x0, y0Top - thickness, z1];
  const t00 = [x0, y0Top, z0];
  const t10 = [x1, y1Top, z0];
  const t11 = [x1, y1Top, z1];
  const t01 = [x0, y0Top, z1];

  mb.addFlatQuad(t01, t11, t10, t00, rgba, opts); // +Y top
  mb.addFlatQuad(b00, b10, b11, b01, shadeColor(rgba, 0.70), opts); // -Y bottom
  mb.addFlatQuad(b01, b11, t11, t01, shadeColor(rgba, 0.88), opts); // +Z side
  mb.addFlatQuad(b10, b00, t00, t10, shadeColor(rgba, 0.88), opts); // -Z side
  mb.addFlatQuad(b11, b10, t10, t11, shadeColor(rgba, 0.84), opts); // +X
  mb.addFlatQuad(b00, b01, t01, t00, shadeColor(rgba, 0.84), opts); // -X
}

/**
 * Add a traffic safety cone with square weighted base, tapered orange cone, and twin ivory reflective collars.
 */
function addSafetyCone(mbOrange, mbIvory, mbRubber, cx, baseY, cz, tiltZ = 0.0) {
  if (Math.abs(tiltZ) < 0.01) {
    mbRubber.addBox(cx, baseY + 0.035, cz, 0.48, 0.07, 0.48, hexToLinear("#2C2A28"), { groundY: baseY });
    mbOrange.addLathe(
      cx, baseY + 0.07, cz,
      [
        [0.195, 0.00],
        [0.140, 0.30],
        [0.112, 0.46],
        [0.088, 0.62],
        [0.064, 0.78],
        [0.044, 0.88],
        [0.000, 0.88],
      ],
      10,
      hexToLinear("#FF6B00"),
      { groundY: baseY, aoStrength: 0.16 }
    );
    mbIvory.addLathe(
      cx, baseY + 0.07, cz,
      [
        [0.138, 0.31], [0.119, 0.42], [0.115, 0.42],
      ],
      10,
      hexToLinear("#F2EAD8"),
      { aoStrength: 0.06 }
    );
    mbIvory.addLathe(
      cx, baseY + 0.07, cz,
      [
        [0.095, 0.56], [0.076, 0.67], [0.072, 0.67],
      ],
      10,
      hexToLinear("#F2EAD8"),
      { aoStrength: 0.06 }
    );
  } else {
    // Slightly tipped playful cone resting on base corner
    const len = 0.88;
    const dx = Math.sin(tiltZ);
    const dy = Math.cos(tiltZ);
    const pts = [
      [cx, baseY + 0.14, cz],
      [cx + dx * len * 0.45, baseY + 0.14 + dy * len * 0.45, cz],
      [cx + dx * len, baseY + 0.14 + dy * len, cz],
    ];
    mbRubber.addBox(cx - dx * 0.06, baseY + 0.16, cz, 0.12, 0.32, 0.36, hexToLinear("#2C2A28"), { groundY: baseY });
    mbOrange.addTube([pts[0], pts[1]], 0.12, 8, hexToLinear("#FF6B00"), { aoStrength: 0.14 });
    mbIvory.addTube([
      [cx + dx * 0.36, baseY + 0.14 + dy * 0.36, cz],
      [cx + dx * 0.50, baseY + 0.14 + dy * 0.50, cz],
    ], 0.115, 8, hexToLinear("#F2EAD8"), { aoStrength: 0.06 });
    mbOrange.addTube([pts[1], pts[2]], 0.068, 8, hexToLinear("#FF6B00"), { aoStrength: 0.14 });
  }
}

/**
 * Add a curved-arm street light mast facing radially inward/outward with warm amber LED head.
 */
function addStreetLamp(mbSteel, mbGlow, bx, baseY, bz, yaw, height, armReach, steelCol, amberCol) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const localToWorld = (lx, ly, lz) => [bx + lx * c + lz * s, baseY + ly, bz - lx * s + lz * c];

  // Anchor base flange + tapered octagonal mast pole
  mbSteel.addBox(bx, baseY + 0.06, bz, 0.46, 0.12, 0.46, shadeColor(steelCol, 0.80), { yaw, groundY: baseY });
  mbSteel.addCylinder(bx, baseY + 0.12, bz, 0.16, 0.095, height - 1.1, 6, steelCol, { groundY: baseY, aoStrength: 0.24 });

  // Sweeping cantilever bracket arm
  const armPts = [
    localToWorld(0.0, height - 1.05, 0.0),
    localToWorld(armReach * 0.22, height - 0.30, 0.0),
    localToWorld(armReach * 0.62, height + 0.08, 0.0),
    localToWorld(armReach, height + 0.14, 0.0),
  ];
  mbSteel.addTube(armPts, 0.055, 4, steelCol, { aoStrength: 0.16 });

  // Cobra-head luminaire housing + warm amber LED emitter panel
  const head = localToWorld(armReach + 0.28, height + 0.15, 0.0);
  mbSteel.addBox(head[0], head[1] + 0.06, head[2], 0.92, 0.16, 0.42, shadeColor(steelCol, 0.85), { yaw });
  mbGlow.addBox(head[0], head[1] - 0.03, head[2], 0.72, 0.055, 0.32, amberCol, { yaw, aoStrength: 0.02 });
}

function buildL23() {
  const entry = loadEntry("L23");
  const scene = new GltfSceneBuilder("L23_Paso_Lopez_Mateos_Glorieta_Colon");

  const mats = {
    asphalt: scene.addMaterial("Asfalto_Arterial_GDL", { metallicFactor: 0.02, roughnessFactor: 0.90 }),
    concrete: scene.addMaterial("Concreto_Muro_Contencion", { metallicFactor: 0.02, roughnessFactor: 0.84 }),
    cantera: scene.addMaterial("Cantera_Glorieta_Colon", { metallicFactor: 0.02, roughnessFactor: 0.78 }),
    turf: scene.addMaterial("Cesped_Jardin_Glorieta", { metallicFactor: 0.01, roughnessFactor: 0.92 }),
    steel: scene.addMaterial("Acero_Tubular_Puente", { metallicFactor: 0.74, roughnessFactor: 0.38 }),
    bronze: scene.addMaterial("Bronce_Cristobal_Colon", { metallicFactor: 0.84, roughnessFactor: 0.32 }),
    safety: scene.addMaterial("Seguridad_Naranja_Vial", { metallicFactor: 0.05, roughnessFactor: 0.46 }),
    ivory: scene.addMaterial("Pintura_Vial_Crema", { metallicFactor: 0.02, roughnessFactor: 0.72 }),
    terracotta: scene.addMaterial("Franja_Terracota_Urbana", { metallicFactor: 0.02, roughnessFactor: 0.76 }),
    amberGlow: scene.addMaterial("Luminaria_Ambar_LED", {
      baseColorFactor: [1.0, 0.88, 0.62, 1.0],
      metallicFactor: 0.0,
      roughnessFactor: 0.22,
      emissiveFactor: [0.98, 0.56, 0.14],
    }),
  };

  const col = {
    asphalt: hexToLinear("#3D3A37"),
    asphaltLight: hexToLinear("#4D4944"),
    concrete: hexToLinear("#8A8279"),
    concreteDark: hexToLinear("#59544F"),
    concreteLight: hexToLinear("#A89F94"),
    cantera: hexToLinear("#D5BA96"),
    canteraLight: hexToLinear("#E5D1B4"),
    ochre: hexToLinear("#D8914E"),
    terracotta: hexToLinear("#C84B31"),
    orange: hexToLinear("#FF6B00"),
    amber: hexToLinear("#FFB74D"),
    ivory: hexToLinear("#F2EAD8"),
    steel: hexToLinear("#494540"),
    steelLight: hexToLinear("#7A736A"),
    bronzeDark: hexToLinear("#5B432C"),
    bronzeWarm: hexToLinear("#8E693F"),
    turf: hexToLinear("#3D6E3E"),
    turfMid: hexToLinear("#4E7F47"),
  };

  const childNodeIndices = [];

  // -------------------------------------------------------------------------
  // 1. Sunken Underpass Retaining Walls, Approach Ramps & Roadbed Deck
  //    CRITICAL: roadbed base sits strictly at Y = 0.000 m!
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sunken_Underpass_Walls_And_Deck");
    const mbAsph = grp.addPrimitive(mats.asphalt, "underpass_asphalt");
    const mbConc = grp.addPrimitive(mats.concrete, "underpass_retaining_walls");
    const mbTerr = grp.addPrimitive(mats.terracotta, "underpass_accent_bands");
    const mbMark = grp.addPrimitive(mats.ivory, "underpass_lane_markings");
    const mbGlow = grp.addPrimitive(mats.amberGlow, "tunnel_ceiling_strips");

    const xSegs = 34;
    const xMin = -RAMP_END_X;
    const xMax = RAMP_END_X;
    const dx = (xMax - xMin) / xSegs;

    // Swept roadbed slab + central Jersey median + flaring concrete retaining walls
    for (let i = 0; i < xSegs; i++) {
      const x0 = xMin + i * dx;
      const x1 = x0 + dx;
      const y0 = rampY(x0);
      const y1 = rampY(x1);
      const wz0 = wallZOffset(x0);
      const wz1 = wallZOffset(x1);
      const midX = (x0 + x1) * 0.5;
      const midY = (y0 + y1) * 0.5;

      // Asphalt carriageway slab (underpass basin bottom rests strictly at Y = 0.000!)
      const slabThick = 0.16;
      addSlopedSlab(mbAsph, x0, x1, -wz0, wz0, y0, y1, slabThick, i % 2 === 0 ? col.asphalt : col.asphaltLight, {
        groundY: 0.0,
        aoStrength: 0.22,
        uvScale: 0.25,
      });

      // Under-ramp solid concrete embankment fill down to Y = 0.000 so nothing floats
      if (y0 > 0.17 || y1 > 0.17) {
        const yBot = 0.0;
        mbConc.addFlatQuad([x0, yBot, wz0], [x1, yBot, wz1], [x1, y1 - 0.12, wz1], [x0, y0 - 0.12, wz0], col.concreteDark, { groundY: 0.0 });
        mbConc.addFlatQuad([x1, yBot, -wz1], [x0, yBot, -wz0], [x0, y0 - 0.12, -wz0], [x1, y1 - 0.12, -wz1], col.concreteDark, { groundY: 0.0 });
        if (i === 0) {
          mbConc.addFlatQuad([x0, yBot, -wz0], [x0, yBot, wz0], [x0, y0 - 0.12, wz0], [x0, y0 - 0.12, -wz0], col.concreteDark, { groundY: 0.0 });
        }
        if (i === xSegs - 1) {
          mbConc.addFlatQuad([x1, yBot, wz1], [x1, yBot, -wz1], [x1, y1 - 0.12, -wz1], [x1, y1 - 0.12, wz1], col.concreteDark, { groundY: 0.0 });
        }
      }

      // Central Jersey concrete median barrier (profiled flared wall)
      const medH = 1.05;
      addSlopedSlab(mbConc, x0, x1, -0.58, 0.58, y0 + 0.34, y1 + 0.34, 0.34, col.concreteLight, { groundY: 0.0 });
      addSlopedSlab(mbConc, x0, x1, -0.32, 0.32, y0 + medH, y1 + medH, 0.72, col.concrete, { groundY: 0.0 });
      if (i % 2 === 0) {
        addSlopedSlab(mbTerr, midX - 0.35, midX + 0.35, -0.09, 0.09, rampY(midX - 0.35) + medH + 0.20, rampY(midX + 0.35) + medH + 0.20, 0.20, col.orange, { aoStrength: 0.10 });
      }

      // Dashed highway lane markings (2 dashes per direction)
      if (i % 2 === 0) {
        for (const lz of [-8.0, -4.3, 4.3, 8.0]) {
          addSlopedSlab(mbMark, midX - 1.35, midX + 1.35, lz - 0.09, lz + 0.09, rampY(midX - 1.35) + 0.025, rampY(midX + 1.35) + 0.025, 0.02, col.ivory, { aoStrength: 0.08 });
        }
      }
      // Solid warm-ochre shoulder edge lines
      for (const side of [-1, 1]) {
        const edgeZ = side * (Math.min(wz0, wz1) - 0.75);
        addSlopedSlab(mbTerr, x0, x1, edgeZ - 0.09, edgeZ + 0.09, y0 + 0.025, y1 + 0.025, 0.02, col.ochre, { aoStrength: 0.10 });
      }

      // Sculpted concrete retaining walls; stay cleanly below SOFFIT_Y inside roundabout footprint
      const underDeck = Math.abs(midX) <= OVERPASS_OUTER_R + 0.4;
      const topY = underDeck ? SOFFIT_Y : DECK_Y + 0.22;

      for (const side of [-1, 1]) {
        const zIn0 = side * wz0;
        const zIn1 = side * wz1;
        const zOut0 = side * (wz0 + 1.35);
        const zOut1 = side * (wz1 + 1.35);

        if (side > 0) {
          mbConc.addFlatQuad([x0, 0.0, zIn0], [x1, 0.0, zIn1], [x1, topY, zIn1], [x0, topY, zIn0], col.concrete, { groundY: 0.0, aoStrength: 0.36 });
          mbConc.addFlatQuad([x1, 0.0, zOut1], [x0, 0.0, zOut0], [x0, topY, zOut0], [x1, topY, zOut1], col.concreteDark, { groundY: 0.0, aoStrength: 0.30 });
          mbConc.addFlatQuad([x0, topY, zIn0], [x1, topY, zIn1], [x1, topY, zOut1], [x0, topY, zOut0], col.concreteLight, { groundY: 0.0 });
        } else {
          mbConc.addFlatQuad([x1, 0.0, zIn1], [x0, 0.0, zIn0], [x0, topY, zIn0], [x1, topY, zIn1], col.concrete, { groundY: 0.0, aoStrength: 0.36 });
          mbConc.addFlatQuad([x0, 0.0, zOut0], [x1, 0.0, zOut1], [x1, topY, zOut1], [x0, topY, zOut0], col.concreteDark, { groundY: 0.0, aoStrength: 0.30 });
          mbConc.addFlatQuad([x0, topY, zOut0], [x1, topY, zOut1], [x1, topY, zIn1], [x0, topY, zIn0], col.concreteLight, { groundY: 0.0 });
        }

        // Smooth sloped terracotta/ochre anti-splash architectural stripe along wall
        if (midY < 4.1) {
          const zB0 = side * (wz0 - 0.05);
          const zB1 = side * (wz1 - 0.05);
          const yb0 = Math.min(y0 + 1.48, topY - 0.35);
          const yb1 = Math.min(y1 + 1.48, topY - 0.35);
          const sCol = Math.floor(i / 2) % 2 === 0 ? col.terracotta : col.ochre;
          addSlopedSlab(mbTerr, x0, x1, Math.min(zB0, zB1) - 0.05, Math.max(zB0, zB1) + 0.05, yb0, yb1, 0.44, sCol, { aoStrength: 0.18 });
        }

        // Structural concrete vertical ribs / expansion pilasters (coping only outside overpass!)
        if (i % 2 === 0 && Math.abs(x0) < RAMP_END_X - 2.0) {
          const ribH = Math.abs(x0) <= OVERPASS_OUTER_R + 0.8 ? SOFFIT_Y : DECK_Y + 0.22;
          mbConc.addBox(x0, ribH * 0.5, side * (wz0 - 0.10), 0.62, ribH, 0.38, shadeColor(col.concreteLight, 0.94), { groundY: 0.0, aoStrength: 0.34 });
          if (Math.abs(x0) > OVERPASS_OUTER_R + 0.9) {
            mbConc.addBox(x0, DECK_Y + 0.38, side * (wz0 + 0.55), 0.86, 0.24, 1.65, col.concreteLight, { aoStrength: 0.18 });
          }
        }

        // Smooth sloped concrete shoulder curb following exact ramp grade
        const czMin = side > 0 ? Math.min(wz0, wz1) - 0.68 : -(Math.max(wz0, wz1) + 0.02);
        const czMax = side > 0 ? Math.max(wz0, wz1) + 0.02 : -(Math.min(wz0, wz1) - 0.68);
        addSlopedSlab(mbConc, x0, x1, czMin, czMax, y0 + 0.28, y1 + 0.28, 0.30, col.concreteLight, { groundY: 0.0, aoStrength: 0.22 });
      }
    }

    // End wall caps sealing outer concrete retaining thickness at X = +-RAMP_END_X
    for (const sx of [-1, 1]) {
      const ex = sx * RAMP_END_X;
      const wz = wallZOffset(ex);
      for (const side of [-1, 1]) {
        mbConc.addBox(ex, DECK_Y * 0.5 + 0.11, side * (wz + 0.675), 0.4, DECK_Y + 0.22, 1.35, col.concreteDark, { groundY: 0.0 });
      }
    }

    // Sculpted V-shaped bridge pier bents along central median under Glorieta Colon deck
    for (const px of [-24.0, -14.0, -4.5, 4.5, 14.0, 24.0]) {
      // Base pedestal seated on roadbed slab
      mbConc.addBox(px, 0.52, 0.0, 2.2, 0.72, 1.16, col.concreteDark, { groundY: 0.0, aoStrength: 0.36 });
      // Twin angled V-struts rising to bridge soffit
      for (const dir of [-1, 1]) {
        const pts = [
          [px, 0.78, 0.0],
          [px + dir * 0.95, SOFFIT_Y, 0.0],
        ];
        mbConc.addTube(pts, 0.44, 6, col.concreteLight, { groundY: 0.0, aoStrength: 0.30 });
      }
      // Pier cap beam supporting soffit box girders
      mbConc.addBox(px, SOFFIT_Y - 0.18, 0.0, 3.6, 0.36, 1.65, shadeColor(col.concrete, 0.90), { aoStrength: 0.30 });
    }

    // Underpass ceiling structural ribs & glowing amber recessed tunnel luminaire strips
    for (let rx = -24.0; rx <= 24.0; rx += 6.0) {
      mbConc.addBox(rx, SOFFIT_Y - 0.16, 0.0, 0.72, 0.32, 23.6, col.concreteDark, { aoStrength: 0.34 });
    }
    for (const side of [-1, 1]) {
      for (let lx = -22.0; lx <= 22.0; lx += 8.8) {
        mbGlow.addBox(lx, SOFFIT_Y - 0.06, side * 5.8, 3.4, 0.08, 0.44, col.amber, { aoStrength: 0.04 });
      }
    }

    childNodeIndices.push(scene.addNode({ name: "Sunken_Underpass_Walls_And_Deck", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Surface Roundabout Overpass Deck, North/South Approaches & Plaza Island
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Surface_Roundabout_Overpass");
    const mbAsph = grp.addPrimitive(mats.asphalt, "overpass_asphalt");
    const mbConc = grp.addPrimitive(mats.concrete, "overpass_structure");
    const mbStone = grp.addPrimitive(mats.cantera, "island_cantera_paving");
    const mbTurf = grp.addPrimitive(mats.turf, "island_gardens");
    const mbMark = grp.addPrimitive(mats.ivory, "overpass_stripes");
    const mbTerr = grp.addPrimitive(mats.terracotta, "island_terracotta_inlays");

    // Circular roundabout deck ring (r = 15.8 .. 31.0 m, Y = 4.78 .. 5.60 m)
    mbAsph.addLathe(
      0, 0.0, 0,
      [
        [ISLAND_R, SOFFIT_Y],
        [OVERPASS_OUTER_R, SOFFIT_Y],
        [OVERPASS_OUTER_R, DECK_Y],
        [ISLAND_R, DECK_Y],
        [ISLAND_R, SOFFIT_Y],
      ],
      48,
      col.asphaltLight,
      { groundY: SOFFIT_Y, aoStrength: 0.22 }
    );
    // Concrete outer fascia rim skirt around roundabout
    mbConc.addRing(0, SOFFIT_Y - 0.14, 0, OVERPASS_OUTER_R - 0.55, OVERPASS_OUTER_R + 0.35, 1.06, 48, col.concreteLight, { groundY: SOFFIT_Y, aoStrength: 0.22 });
    mbTerr.addRing(0, DECK_Y - 0.18, 0, OVERPASS_OUTER_R + 0.34, OVERPASS_OUTER_R + 0.44, 0.24, 48, col.ochre, { aoStrength: 0.14 });

    // Concentric dashed roundabout lane markings
    for (const lr of [20.6, 25.8]) {
      const segs = 24;
      for (let i = 0; i < segs; i += 2) {
        const a = (Math.PI * 2 * i) / segs;
        mbMark.addBox(lr * Math.cos(a), DECK_Y + 0.02, lr * Math.sin(a), 0.18, 0.025, 2.2, col.ivory, { yaw: -a, aoStrength: 0.06 });
      }
    }

    // North & South surface overpass approach decks (Z = +-29 .. +-46.2 m)
    for (const sz of [-1, 1]) {
      const zStart = sz * 28.0;
      const zEnd = sz * 46.2;
      const zMid = (zStart + zEnd) * 0.5;
      const zLen = Math.abs(zEnd - zStart);
      mbAsph.addBox(0, (DECK_Y + SOFFIT_Y) * 0.5, zMid, 21.6, DECK_Y - SOFFIT_Y, zLen, col.asphalt, { aoStrength: 0.20 });
      // Sidewalks & raised curbs flanking North/South approaches
      for (const sx of [-1, 1]) {
        mbConc.addBox(sx * 11.4, DECK_Y + 0.11, zMid, 1.4, 0.22, zLen, col.concreteLight, { aoStrength: 0.18 });
        mbConc.addBox(sx * 10.6, SOFFIT_Y - 0.12, zMid, 0.72, 0.24, zLen, col.concrete, { aoStrength: 0.22 });
        // Solid viaduct pier columns grounded strictly at Y = 0.000
        for (const pz of [34.0, 42.5]) {
          mbConc.addCylinder(sx * 7.6, 0.0, sz * pz, 0.88, 0.78, SOFFIT_Y, 10, col.concrete, { groundY: 0.0, aoStrength: 0.34 });
          mbConc.addBox(sx * 7.6, 0.18, sz * pz, 2.3, 0.36, 2.3, col.concreteDark, { groundY: 0.0, aoStrength: 0.36 });
        }
      }
      // Solid abutment embankment box under far North/South stub end grounded at Y = 0.000
      mbConc.addBox(0, SOFFIT_Y * 0.5, sz * 44.8, 22.8, SOFFIT_Y, 3.0, col.concreteDark, { groundY: 0.0, aoStrength: 0.34 });

      // Crosswalk zebra stripes across North/South approaches
      for (let x = -7.5; x <= 7.5; x += 2.15) {
        mbMark.addBox(x, DECK_Y + 0.025, sz * 32.8, 0.72, 0.02, 3.2, col.ivory, { aoStrength: 0.06 });
      }
      // Surface median divider on North/South approach
      mbConc.addBox(0, DECK_Y + 0.16, sz * 39.5, 1.0, 0.32, 11.5, col.concreteLight, { aoStrength: 0.18 });
    }

    // Outer viaduct piers supporting the curved East/West/NW/NE/SW/SE roundabout flanks
    const pierAngles = [
      0.72, 1.15, Math.PI - 1.15, Math.PI - 0.72,
      Math.PI + 0.72, Math.PI + 1.15, -1.15, -0.72,
    ];
    for (const a of pierAngles) {
      const px = 26.8 * Math.cos(a);
      const pz = 26.8 * Math.sin(a);
      if (Math.abs(pz) > 13.8) {
        mbConc.addCylinder(px, 0.0, pz, 0.92, 0.80, SOFFIT_Y, 10, col.concrete, { groundY: 0.0, aoStrength: 0.34 });
        mbConc.addBox(px, 0.22, pz, 2.5, 0.44, 2.5, col.concreteDark, { yaw: -a, groundY: 0.0, aoStrength: 0.36 });
      }
    }

    // North/South structural retaining wing walls directly under central island edges (leaving tunnel open!)
    for (const sz of [-1, 1]) {
      mbConc.addBox(0, SOFFIT_Y * 0.5, sz * 14.0, 26.0, SOFFIT_Y, 4.0, col.concreteDark, { groundY: 0.0, aoStrength: 0.36 });
    }

    // Central raised Glorieta Colon plaza island deck (Y = 4.78 .. 6.18 m, r = 15.8 m)
    mbConc.addLathe(
      0, 0.0, 0,
      [
        [0.0, SOFFIT_Y],
        [ISLAND_R, SOFFIT_Y],
        [ISLAND_R, DECK_Y + 0.34],
        [ISLAND_R - 0.28, DECK_Y + 0.58],
        [0.0, DECK_Y + 0.58],
      ],
      40,
      col.cantera,
      { groundY: SOFFIT_Y, aoStrength: 0.20 }
    );
    // Decorative concentric paving bands & terracotta rings on island
    const islandY = DECK_Y + 0.58;
    mbTerr.addRing(0, islandY, 0, 14.4, 15.35, 0.045, 40, col.terracotta, { aoStrength: 0.14 });
    mbStone.addRing(0, islandY, 0, 7.6, 8.8, 0.05, 32, col.canteraLight, { aoStrength: 0.14 });
    // 4 curved garden turf crescents framed around the monument plaza
    for (let q = 0; q < 4; q++) {
      const a0 = q * (Math.PI * 0.5) + 0.22;
      const a1 = (q + 1) * (Math.PI * 0.5) - 0.22;
      const segs = 7;
      for (let s = 0; s < segs; s++) {
        const t0 = a0 + ((a1 - a0) * s) / segs;
        const t1 = a0 + ((a1 - a0) * (s + 1)) / segs;
        const rI = 9.3;
        const rO = 13.7;
        const yB = islandY + 0.18;
        mbTurf.addFlatQuad(
          [rI * Math.cos(t0), yB, rI * Math.sin(t0)],
          [rO * Math.cos(t0), yB, rO * Math.sin(t0)],
          [rO * Math.cos(t1), yB, rO * Math.sin(t1)],
          [rI * Math.cos(t1), yB, rI * Math.sin(t1)],
          s % 2 === 0 ? col.turf : col.turfMid,
          { aoStrength: 0.14 }
        );
        // Low cantera curb edge
        const rM = (rI + rO) * 0.5;
        mbStone.addBox(rO * Math.cos((t0 + t1) * 0.5), islandY + 0.12, rO * Math.sin((t0 + t1) * 0.5), 0.34, 0.24, 1.9, col.canteraLight, { yaw: -(t0 + t1) * 0.5 });
        mbStone.addBox(rI * Math.cos((t0 + t1) * 0.5), islandY + 0.12, rI * Math.sin((t0 + t1) * 0.5), 0.34, 0.24, 1.35, col.canteraLight, { yaw: -(t0 + t1) * 0.5 });
        void rM;
      }
      // Small ornamental sculpted shrub mound in each crescent
      const am = (a0 + a1) * 0.5;
      mbTurf.addSphere(11.5 * Math.cos(am), islandY + 0.72, 11.5 * Math.sin(am), 1.35, 0.72, 1.35, 5, 8, col.turf, { aoStrength: 0.24 });
    }

    childNodeIndices.push(scene.addNode({ name: "Surface_Roundabout_Overpass", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Central Monument Column & Heroic Bronze Cristobal Colon Sculpture
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Monument_Column");
    const mbStone = grp.addPrimitive(mats.cantera, "monument_cantera_column");
    const mbBronze = grp.addPrimitive(mats.bronze, "monument_bronze_statue");
    const mbGlow = grp.addPrimitive(mats.amberGlow, "monument_uplights");

    const baseY = DECK_Y + 0.58; // 6.18 m

    // 3-tier octagonal stepped stone plinth (6.18 -> 7.50 m)
    mbStone.addLathe(
      0, baseY, 0,
      [
        [6.5, 0.00], [6.5, 0.42], [5.8, 0.44],
        [5.8, 0.86], [5.1, 0.88],
        [5.1, 1.30], [4.4, 1.32], [0.0, 1.32],
      ],
      8,
      col.cantera,
      { groundY: baseY, aoStrength: 0.28 }
    );

    // Rusticated square pedestal dado (7.50 -> 10.35 m)
    const dadoBase = baseY + 1.32;
    mbStone.addBox(0, dadoBase + 0.22, 0, 4.4, 0.44, 4.4, col.canteraLight, { groundY: baseY, aoStrength: 0.24 });
    mbStone.addBox(0, dadoBase + 1.44, 0, 3.6, 2.04, 3.6, col.cantera, { groundY: baseY, aoStrength: 0.26 });
    // Corner pilasters
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbStone.addBox(sx * 1.72, dadoBase + 1.44, sz * 1.72, 0.54, 2.12, 0.54, col.canteraLight, { aoStrength: 0.22 });
        // Diagonal stone urn finials atop plinth ledge
        mbStone.addLathe(
          sx * 3.1, dadoBase + 0.0, sz * 3.1,
          [[0.38, 0.0], [0.24, 0.24], [0.46, 0.58], [0.36, 0.92], [0.18, 1.12], [0.02, 1.28]],
          8, col.canteraLight, { aoStrength: 0.20 }
        );
      }
    }
    // 4 recessed bronze commemorative plaques on pedestal faces
    for (let k = 0; k < 4; k++) {
      const a = (Math.PI * k) / 2;
      mbBronze.addBox(1.86 * Math.cos(a), dadoBase + 1.44, 1.86 * Math.sin(a), 0.10, 1.25, 2.15, col.bronzeDark, { yaw: -a, aoStrength: 0.18 });
      mbBronze.addBox(1.92 * Math.cos(a), dadoBase + 1.44, 1.92 * Math.sin(a), 0.04, 0.52, 1.68, col.bronzeWarm, { yaw: -a, aoStrength: 0.12 });
    }
    // Molded pedestal cornice cap
    mbStone.addBox(0, dadoBase + 2.66, 0, 4.5, 0.36, 4.5, col.canteraLight, { aoStrength: 0.18 });
    mbStone.addBox(0, dadoBase + 2.94, 0, 3.4, 0.22, 3.4, shadeColor(col.cantera, 0.94), { aoStrength: 0.18 });

    // Fluted classical monument column (10.56 -> 14.88 m)
    const colBaseY = dadoBase + 3.05;
    mbStone.addLathe(
      0, colBaseY, 0,
      [[1.28, 0.0], [1.34, 0.14], [1.14, 0.32], [1.02, 0.50]],
      18, col.canteraLight, { aoStrength: 0.22 }
    );
    mbStone.addCylinder(0, colBaseY + 0.50, 0, 0.96, 0.78, 3.25, 32, col.canteraLight, {
      flutes: 16,
      fluteDepth: 0.08,
      rings: 4,
      entasis: 0.035,
      capTop: false,
      capBottom: false,
      aoStrength: 0.22,
    });
    // Acanthus bell capital + abacus
    const capY = colBaseY + 3.75;
    mbStone.addLathe(
      0, capY, 0,
      [[0.78, 0.0], [0.92, 0.12], [0.84, 0.24], [1.16, 0.54], [1.30, 0.72], [0.0, 0.72]],
      18, col.canteraLight, { aoStrength: 0.18 }
    );
    mbStone.addBox(0, capY + 0.80, 0, 2.35, 0.22, 2.35, col.cantera, { aoStrength: 0.18 });

    // Cast-bronze pedestal orb & heroic sculpted Cristobal Colon statue (15.47 -> 17.68 m)
    const statY = capY + 0.91;
    mbBronze.addLathe(
      0, statY, 0,
      [[0.68, 0.0], [0.58, 0.18], [0.76, 0.42], [0.56, 0.64], [0.46, 0.72]],
      14, col.bronzeDark, { aoStrength: 0.16 }
    );
    // Flowing sculpted cloak & torso
    mbBronze.addLathe(
      0, statY + 0.72, 0,
      [[0.46, 0.0], [0.40, 0.52], [0.34, 0.92], [0.42, 1.24], [0.22, 1.44], [0.16, 1.56]],
      12, col.bronzeWarm, { aoStrength: 0.14 }
    );
    // Swept cloak drape & outstretched pointing arm (facing West toward Av. Americas)
    mbBronze.addTube(
      [[0.15, statY + 1.88, 0.0], [0.38, statY + 1.46, 0.24], [0.44, statY + 0.82, 0.16]],
      0.16, 6, col.bronzeDark, { aoStrength: 0.16 }
    );
    mbBronze.addTube(
      [[-0.28, statY + 1.94, 0.0], [-0.72, statY + 2.02, 0.16], [-1.06, statY + 2.18, 0.28]],
      0.085, 5, col.bronzeWarm, { aoStrength: 0.12 }
    );
    // Head + sculpted collar/cap
    mbBronze.addSphere(0, statY + 2.40, 0, 0.19, 0.23, 0.20, 6, 8, col.bronzeWarm, { aoStrength: 0.12 });
    mbBronze.addLathe(0, statY + 2.50, 0, [[0.24, 0.0], [0.22, 0.08], [0.10, 0.16], [0.0, 0.17]], 8, col.bronzeDark);

    // 4 architectural bronze uplights ringing the monument pedestal
    for (let k = 0; k < 4; k++) {
      const a = (Math.PI * k) / 2 + Math.PI / 4;
      const ux = 6.95 * Math.cos(a);
      const uz = 6.95 * Math.sin(a);
      mbBronze.addCylinder(ux, baseY, uz, 0.24, 0.22, 0.34, 8, col.steel, { groundY: baseY });
      mbGlow.addCylinder(ux, baseY + 0.32, uz, 0.18, 0.18, 0.06, 8, col.amber, { aoStrength: 0.02 });
    }

    childNodeIndices.push(scene.addNode({ name: "Central_Monument_Column", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Anti-Flood Steel Drainage Grates & Playful Storm-Safety Cone Cluster
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Drainage_Grates_And_Cones");
    const mbSteel = grp.addPrimitive(mats.steel, "drain_steel_grates");
    const mbDark = grp.addPrimitive(mats.asphalt, "drain_sump_recess");
    const mbOrange = grp.addPrimitive(mats.safety, "storm_cones_orange");
    const mbIvory = grp.addPrimitive(mats.ivory, "storm_cones_stripes");
    const mbGlow = grp.addPrimitive(mats.amberGlow, "barricade_beacons");

    // 2 full-width transverse heavy steel anti-flood trench grates at ramp feet (X = +-20.8)
    for (const tx of [-20.8, 20.8]) {
      for (const side of [-1, 1]) {
        const z0 = side > 0 ? 0.85 : -11.15;
        const z1 = side > 0 ? 11.15 : -0.85;
        const zMid = (z0 + z1) * 0.5;
        const spanZ = z1 - z0;
        // Dark sump basin liner beneath bars
        mbDark.addBox(tx, ROAD_LOW_Y + 0.008, zMid, 1.32, 0.016, spanZ, col.asphalt, { aoStrength: 0.38 });
        // Cast-iron perimeter trench frame
        mbSteel.addBox(tx - 0.68, ROAD_LOW_Y + 0.022, zMid, 0.12, 0.044, spanZ + 0.16, col.steel);
        mbSteel.addBox(tx + 0.68, ROAD_LOW_Y + 0.022, zMid, 0.12, 0.044, spanZ + 0.16, col.steel);
        // Parallel steel grate ribs
        const bars = 12;
        for (let b = 0; b <= bars; b++) {
          const bz = z0 + (spanZ * b) / bars;
          mbSteel.addBox(tx, ROAD_LOW_Y + 0.032, bz, 1.24, 0.036, 0.14, col.steelLight, { aoStrength: 0.28 });
        }
        // Cross stiffener straps
        for (const dx of [-0.32, 0.32]) {
          mbSteel.addBox(tx + dx, ROAD_LOW_Y + 0.028, zMid, 0.09, 0.026, spanZ, shadeColor(col.steel, 0.88));
        }
      }
    }

    // 6 longitudinal curb catch-basin steel grates along sump shoulders
    for (const side of [-1, 1]) {
      for (const gx of [-11.5, 0.0, 11.5]) {
        const gz = side * 10.75;
        mbDark.addBox(gx, ROAD_LOW_Y + 0.01, gz, 2.2, 0.02, 0.92, col.asphalt);
        mbSteel.addBox(gx, ROAD_LOW_Y + 0.03, gz, 2.32, 0.04, 0.12, col.steel);
        for (let s = -0.88; s <= 0.88; s += 0.35) {
          mbSteel.addBox(gx + s, ROAD_LOW_Y + 0.035, gz, 0.09, 0.03, 0.82, col.steelLight);
        }
      }
    }

    // Playful Guadalajara storm-safety cone cluster guarding the sump lane (Y = 0.16 m)
    const uprightCones = [
      [19.2, 8.8], [18.4, 7.6], [17.8, 6.2], [17.2, 4.9],
      [16.2, 4.1], [14.8, 4.1], [13.5, 4.3], [12.1, 4.6],
      [19.8, 4.3], [21.9, 5.1], [22.4, 6.8], [22.0, 8.4],
      [-19.5, -8.5], [-18.2, -7.1], [-17.4, -5.8], [-19.2, -4.8],
    ];
    for (const [cx, cz] of uprightCones) {
      addSafetyCone(mbOrange, mbIvory, mbDark, cx, ROAD_LOW_Y, cz, 0.0);
    }
    // 2 playfully tilted cones near the flood gauge
    addSafetyCone(mbOrange, mbIvory, mbDark, 15.6, ROAD_LOW_Y, 6.8, 0.38);
    addSafetyCone(mbOrange, mbIvory, mbDark, -18.8, ROAD_LOW_Y, -6.9, -0.34);

    // 3 striped A-frame municipal storm barricades with flashing amber beacons
    const barrCoords = [
      [15.4, 5.8, 0.25],
      [19.0, 6.1, -0.18],
      [-17.8, -6.7, 0.15],
    ];
    for (const [bx, bz, yaw] of barrCoords) {
      for (const side of [-0.72, 0.72]) {
        mbSteel.addTube(
          [
            [bx + side * Math.cos(yaw) - 0.30 * Math.sin(yaw), ROAD_LOW_Y, bz - side * Math.sin(yaw) - 0.30 * Math.cos(yaw)],
            [bx + side * Math.cos(yaw), ROAD_LOW_Y + 0.96, bz - side * Math.sin(yaw)],
            [bx + side * Math.cos(yaw) + 0.30 * Math.sin(yaw), ROAD_LOW_Y, bz - side * Math.sin(yaw) + 0.30 * Math.cos(yaw)],
          ],
          0.032, 4, col.steelLight
        );
      }
      mbOrange.addBox(bx, ROAD_LOW_Y + 0.78, bz, 1.65, 0.26, 0.08, col.orange, { yaw });
      mbIvory.addBox(bx, ROAD_LOW_Y + 0.78, bz, 0.42, 0.265, 0.09, col.ivory, { yaw });
      mbIvory.addBox(bx, ROAD_LOW_Y + 0.44, bz, 1.65, 0.20, 0.08, col.ivory, { yaw });
      mbOrange.addBox(bx, ROAD_LOW_Y + 0.44, bz, 0.48, 0.205, 0.09, col.orange, { yaw });
      addOcta(mbGlow, bx, ROAD_LOW_Y + 1.04, bz, 0.09, 0.11, 0.09, col.amber);
    }

    // 2 vertical water-level flood gauge depth posts bolted to retaining walls
    for (const [fx, fz] of [[22.4, 11.4], [-22.4, -11.4]]) {
      mbSteel.addBox(fx, ROAD_LOW_Y + 1.65, fz, 0.22, 3.3, 0.12, col.steel, { groundY: ROAD_LOW_Y });
      for (let t = 0; t < 8; t++) {
        const ty = ROAD_LOW_Y + 0.35 + t * 0.36;
        const tCol = t % 2 === 0 ? col.orange : col.ivory;
        const mbTarget = t % 2 === 0 ? mbOrange : mbIvory;
        mbTarget.addBox(fx, ty, fz + (fz > 0 ? -0.075 : 0.075), 0.24, 0.30, 0.045, tCol);
      }
    }

    // 2 roadside pump-station control cabinets nestled on retaining wall edge
    for (const [px, pz] of [[0.0, 11.35], [0.0, -11.35]]) {
      mbSteel.addBox(px, ROAD_LOW_Y + 0.95, pz, 0.85, 1.55, 0.42, col.steelLight, { groundY: ROAD_LOW_Y });
      mbOrange.addBox(px, ROAD_LOW_Y + 1.32, pz + (pz > 0 ? -0.22 : 0.22), 0.62, 0.24, 0.04, col.orange);
      addOcta(mbGlow, px, ROAD_LOW_Y + 1.82, pz, 0.08, 0.10, 0.08, col.amber);
    }

    childNodeIndices.push(scene.addNode({ name: "Drainage_Grates_And_Cones", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Tubular Overpass Guardrails, Clearance Gantries & Warm LED Mast Arms
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Overpass_Guardrails_And_Lamps");
    const mbSteel = grp.addPrimitive(mats.steel, "guardrails_and_poles");
    const mbOrange = grp.addPrimitive(mats.safety, "clearance_sign_fascia");
    const mbGlow = grp.addPrimitive(mats.amberGlow, "street_mast_led_heads");

    // Circular tubular guardrail around Glorieta Colon outer rim (skipping N/S road mouths)
    const rGuard = OVERPASS_OUTER_R + 0.12;
    const arcs = [
      [-1.16, 1.16],
      [Math.PI - 1.16, Math.PI + 1.16],
    ];
    for (const [a0, a1] of arcs) {
      const segs = 28;
      for (const ry of [DECK_Y + 0.56, DECK_Y + 1.06]) {
        const pts = [];
        for (let i = 0; i <= segs; i++) {
          const a = a0 + ((a1 - a0) * i) / segs;
          pts.push([rGuard * Math.cos(a), ry, rGuard * Math.sin(a)]);
        }
        mbSteel.addTube(pts, ry > DECK_Y + 0.8 ? 0.065 : 0.048, 4, col.steelLight, { aoStrength: 0.20 });
      }
      for (let i = 0; i <= segs; i += 2) {
        const a = a0 + ((a1 - a0) * i) / segs;
        mbSteel.addBox(rGuard * Math.cos(a), DECK_Y + 0.55, rGuard * Math.sin(a), 0.10, 1.10, 0.10, col.steel);
      }
    }

    // Approach stub guardrails (North & South)
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const gx = sx * 12.0;
        const z0 = sz * 28.5;
        const z1 = sz * 46.0;
        for (const ry of [DECK_Y + 0.62, DECK_Y + 1.12]) {
          mbSteel.addTube([[gx, ry, z0], [gx, ry, z1]], 0.055, 4, col.steelLight);
        }
        for (let z = 29.0; z <= 45.5; z += 4.1) {
          mbSteel.addBox(gx, DECK_Y + 0.60, sz * z, 0.10, 1.08, 0.10, col.steel);
        }
      }
    }

    // Top-of-retaining-wall safety guardrails flanking East & West ramps
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const ptsTop = [];
        const ptsMid = [];
        for (let x = 31.8; x <= RAMP_END_X - 0.6; x += 4.5) {
          const wx = sx * x;
          const wz = sz * (wallZOffset(wx) + 0.22);
          ptsTop.push([wx, DECK_Y + 1.24, wz]);
          ptsMid.push([wx, DECK_Y + 0.74, wz]);
          mbSteel.addBox(wx, DECK_Y + 0.68, wz, 0.09, 1.12, 0.09, col.steel);
        }
        mbSteel.addTube(ptsTop, 0.052, 4, col.steelLight);
        mbSteel.addTube(ptsMid, 0.042, 4, col.steelLight);
      }
    }

    // 2 overhead tunnel clearance warning gantries spanning symmetrically over East & West portals
    for (const sx of [-1, 1]) {
      const gx = sx * 36.2;
      const gy = rampY(gx);
      const gzHalf = wallZOffset(gx) + 0.15;
      for (const sz of [-1, 1]) {
        mbSteel.addBox(gx, (gy + 6.55) * 0.5, sz * gzHalf, 0.36, 6.55 - gy + 0.1, 0.36, col.steel, { groundY: 0.0 });
      }
      mbSteel.addBox(gx, 6.38, 0, 0.42, 0.38, gzHalf * 2.0 + 0.4, col.steel);
      // Full-span balanced safety clearance board facing oncoming traffic
      mbOrange.addBox(gx + sx * 0.24, 6.18, 0, 0.08, 0.82, gzHalf * 1.92, col.orange, { aoStrength: 0.08 });
      for (const bz of [-8.0, -4.0, 4.0, 8.0]) {
        mbGlow.addBox(gx + sx * 0.30, 6.18, bz, 0.06, 0.26, 1.35, col.amber, { aoStrength: 0.02 });
      }
      mbSteel.addBox(gx + sx * 0.29, 6.18, 0.0, 0.06, 0.82, 0.9, col.steel);
    }

    // 10 sweeping warm LED street mast arms around Glorieta Colon outer rim
    const lampAngles = [0.0, 0.56, 1.12, 2.02, 2.58, Math.PI, Math.PI + 0.56, Math.PI + 1.12, -1.12, -0.56];
    for (const a of lampAngles) {
      const lx = (OVERPASS_OUTER_R - 0.5) * Math.cos(a);
      const lz = (OVERPASS_OUTER_R - 0.5) * Math.sin(a);
      addStreetLamp(mbSteel, mbGlow, lx, DECK_Y, lz, -(a + Math.PI), 7.6, 2.8, col.steel, col.amber);
    }
    // 4 ramp-side tall street mast arms at East & West approaches
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lx = sx * 48.0;
        const lz = sz * (wallZOffset(lx) + 0.85);
        addStreetLamp(mbSteel, mbGlow, lx, DECK_Y + 0.22, lz, sz > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 7.2, 2.9, col.steel, col.amber);
      }
    }

    // 8 low warm-amber pedestrian pathway bollards around central monument island
    const islandY = DECK_Y + 0.58;
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
      const bx = 14.9 * Math.cos(a);
      const bz = 14.9 * Math.sin(a);
      mbSteel.addCylinder(bx, islandY, bz, 0.14, 0.13, 0.92, 6, col.steel, { groundY: islandY });
      mbGlow.addCylinder(bx, islandY + 0.72, bz, 0.135, 0.135, 0.16, 6, col.amber, { aoStrength: 0.02 });
      mbSteel.addCylinder(bx, islandY + 0.88, bz, 0.16, 0.16, 0.06, 6, col.steelLight);
    }

    childNodeIndices.push(scene.addNode({ name: "Overpass_Guardrails_And_Lamps", mesh: grp.index }));
  }

  // Root node
  scene.addNode({
    name: entry.requiredParts[0],
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  const stats = scene.writeGlb(outGlb);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "roomies-wave2-swarm",
    glbFile: entry.glbFile,
    builderScript: "build_L23.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };
  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL23();
