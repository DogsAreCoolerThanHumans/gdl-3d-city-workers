#!/usr/bin/env node
/**
 * Wave-2 Shard Builder: L20 — Estadio Akron Volcán Esférico
 * Zero external dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural composition (Zapopan, Guadalajara):
 *   - Sweeping circular-to-oval double-curved green turf volcano berm shell
 *     with tonal grass bands, organic contour undulations, 8 carved concrete
 *     portal entry canyons & top crater concourse promenade
 *   - Iconic floating undulating white PTFE tensile cloud roof ring hovering
 *     ~12 m above the crater rim, supported on 32 angled white steel V-struts,
 *     with radial seam ribs, tension tie cables, floodlight catwalk truss ring
 *     & 2 suspended curved jumbotron scoreboards
 *   - Authentic 2-tier oval terraced seating bowl (12 lower + 14 upper real
 *     riser steps) with Chivas red/cream/gold seat mosaics, mid-tier glazed
 *     VIP skyboxes, radial stair aisles & perimeter ribbon boards
 *   - Grounded emerald FIFA soccer pitch (12 mowed stripes), raised white field
 *     markings, perimeter track/run-off apron, 2 sculpted 3D goals with netting,
 *     corner flags & team dugout benches
 *   - Monumental wide terraced approach concourse stairs & outer apron grounded
 *     strictly at Y = 0.000 m with dual bronze handrails & warm bollards
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REPO_ROOT = path.resolve(__dirname, "../..");
const WORK_QUEUE_PATH = path.join(REPO_ROOT, "WORK_QUEUE.json");

const TAU = Math.PI * 2;

function loadQueueEntry(shardId) {
  const raw = fs.readFileSync(WORK_QUEUE_PATH, "utf8");
  const data = JSON.parse(raw);
  const entry = (data.shards ?? []).find((s) => s.id === shardId);
  if (!entry) {
    throw new Error(`Shard entry ${shardId} not found in WORK_QUEUE.json`);
  }
  return entry;
}

/**
 * Smooth volcanic rim height modulation: higher on grandstands (+Z/-Z), subtly dipping behind goals (+X/-X).
 */
function craterRimY(a) {
  return 25.8 + 1.85 * Math.sin(a) * Math.sin(a) + 0.55 * Math.cos(4 * a);
}

/**
 * Computes undulating floating white cloud roof elevation and thickness.
 */
function cloudSurface(a, rFrac) {
  // rFrac in [0..1] from inner oculus edge to outer cloud billow rim
  const billow = Math.sin(rFrac * Math.PI);
  const wave = 1.65 * Math.sin(a) * Math.sin(a) + 0.95 * Math.cos(2 * a) + 0.55 * Math.sin(6 * a);
  const yMid = 41.2 + 2.2 * billow + wave * (0.45 + 0.55 * rFrac);
  const halfThick = 0.36 + 1.85 * Math.pow(billow, 0.78);
  return { yTop: yMid + halfThick, yBot: yMid - halfThick, yMid };
}

/**
 * Adds a double-sided thin curved rectangular strip along an oval arc.
 */
function addGoalFrame(mbWhite, mbNet, goalX, signX, yPitch) {
  const halfW = 3.66;
  const h = 2.44;
  const d = 1.65;
  const gx = goalX;
  const bx = goalX + signX * d;

  // Front goalposts & crossbar
  mbWhite.addTube([[gx, yPitch, -halfW], [gx, yPitch + h, -halfW], [gx, yPitch + h, halfW], [gx, yPitch, halfW]], 0.085, 6, hexToLinear("#F2ECE2"), { groundY: yPitch, aoStrength: 0.14 });
  // Rear angled stanchion supports
  mbWhite.addTube([[gx, yPitch + h, -halfW], [bx, yPitch, -halfW]], 0.055, 5, hexToLinear("#E0D8CC"), { groundY: yPitch, aoStrength: 0.16 });
  mbWhite.addTube([[gx, yPitch + h, halfW], [bx, yPitch, halfW]], 0.055, 5, hexToLinear("#E0D8CC"), { groundY: yPitch, aoStrength: 0.16 });
  mbWhite.addTube([[bx, yPitch, -halfW], [bx, yPitch, halfW]], 0.055, 5, hexToLinear("#E0D8CC"), { groundY: yPitch, aoStrength: 0.16 });

  // Translucent net ribs
  const netCol = hexToLinear("#DDD6CA", 0.55);
  mbNet.addFlatQuad([bx, yPitch, -halfW], [bx, yPitch, halfW], [gx, yPitch + h, halfW], [gx, yPitch + h, -halfW], netCol, { groundY: yPitch, aoStrength: 0.05 });
  mbNet.addFlatQuad([gx, yPitch, -halfW], [bx, yPitch, -halfW], [gx, yPitch + h, -halfW], [gx, yPitch, -halfW], netCol, { groundY: yPitch, aoStrength: 0.05 });
  mbNet.addFlatQuad([bx, yPitch, halfW], [gx, yPitch, halfW], [gx, yPitch + h, halfW], [bx, yPitch, halfW], netCol, { groundY: yPitch, aoStrength: 0.05 });
}

function buildEstadioAkron() {
  const entry = loadQueueEntry("L20");
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L20_Estadio_Akron_Volcan_Esferico");

  // PBR Materials (Zero-Blue OLED warm Zapopan palette)
  const matBermGrass = scene.addMaterial("Pasto_Volcan_Akron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.90,
    doubleSided: true,
  });
  const matCloudMembrane = scene.addMaterial("Membrana_Nube_PTFE", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.42,
    doubleSided: true,
  });
  const matConcrete = scene.addMaterial("Concreto_Arquitectonico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matDarkSteel = scene.addMaterial("Acero_Oscuro_Cercha", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.36,
  });
  const matWhiteSteel = scene.addMaterial("Acero_Blanco_Puntales", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.56,
    roughnessFactor: 0.30,
  });
  const matSeats = scene.addMaterial("Butacas_Mosaico_Bowl", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
  });
  const matPitch = scene.addMaterial("Cesped_Cancha_FIFA", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.86,
  });
  const matSkyboxGlass = scene.addMaterial("Cristal_Palcos_VIP", {
    baseColorFactor: [1, 1, 1, 0.78],
    metallicFactor: 0.38,
    roughnessFactor: 0.14,
    alphaMode: "BLEND",
  });
  const matNet = scene.addMaterial("Red_Porteria_Sutil", {
    baseColorFactor: [1, 1, 1, 0.42],
    metallicFactor: 0.0,
    roughnessFactor: 0.70,
    doubleSided: true,
    alphaMode: "BLEND",
  });
  const matFloodGlow = scene.addMaterial("Reflector_Ambar_Estadio", {
    baseColorFactor: [1, 0.92, 0.72, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.98, 0.68, 0.24],
  });
  const matChivasGlow = scene.addMaterial("Liston_Terracota_Akron", {
    baseColorFactor: [1, 0.46, 0.22, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.28,
    emissiveFactor: [0.78, 0.22, 0.08],
  });
  const matBronze = scene.addMaterial("Bronce_Barandal_Akron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.32,
  });

  // Linear Colors (Zero-Blue OLED)
  const colGrassA = hexToLinear("#3D6E3E");
  const colGrassB = hexToLinear("#4A7E4B");
  const colGrassDark = hexToLinear("#2F5A33");
  const colPitchA = hexToLinear("#2D6A4F");
  const colPitchB = hexToLinear("#3E7E57");
  const colTrack = hexToLinear("#322C28");
  const colRedClay = hexToLinear("#7E3828");
  const colCloud = hexToLinear("#E7E1D6");
  const colCloudSoffit = hexToLinear("#CFC6B8");
  const colCloudRib = hexToLinear("#D8D2C6");
  const colConcrete = hexToLinear("#BDB4A6");
  const colConcDark = hexToLinear("#5C544B");
  const colDarkSteel = hexToLinear("#2B2825");
  const colSeatRed = hexToLinear("#B5482E");
  const colSeatRedDark = hexToLinear("#8B331F");
  const colSeatCream = hexToLinear("#E4DCCB");
  const colGold = hexToLinear("#E8B73F");
  const colBronze = hexToLinear("#B8844A");
  const colLineWhite = hexToLinear("#F2ECE2");
  const colAmber = hexToLinear("#FFB74D");
  const colGlass = hexToLinear("#4D4339", 1.0);

  const childNodeIndices = [];

  // Shared stadium plan constants (fits strictly inside 195 x 48 x 195 m)
  const rxBase = 91.5, rzBase = 86.5;
  const rxLip = 74.0, rzLip = 62.5;
  const radSegs = 96;

  // =========================================================================
  // 1. Green_Volcano_Berm_Shell (sweeping turf crater + 8 entry portals)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Green_Volcano_Berm_Shell");
    const mbGrass = grp.addPrimitive(matBermGrass, "volcano_turf_shell");
    const mbConc = grp.addPrimitive(matConcrete, "volcano_entry_portals");
    const mbDark = grp.addPrimitive(matDarkSteel, "volcano_portal_interiors");
    const mbGlow = grp.addPrimitive(matChivasGlow, "volcano_portal_accents");
    const mbBronze = grp.addPrimitive(matBronze, "volcano_rim_parapet");

    const elevRings = 16;

    const bermPt = (a, t) => {
      // Smooth concave volcanic hillside sweeping from circular base (t=0) up to oval crater lip (t=1)
      const curve = Math.pow(t, 0.88);
      const rx = rxBase + (rxLip - rxBase) * curve;
      const rz = rzBase + (rzLip - rzBase) * curve;
      const pleat = Math.sin(t * Math.PI) * (0.45 * Math.sin(16 * a) + 0.25 * Math.cos(8 * a));
      const yRim = craterRimY(a);
      const y = 0.35 + (yRim - 0.35) * Math.pow(t, 1.06);
      return [(rx + pleat) * Math.cos(a), y, (rz + pleat) * Math.sin(a)];
    };

    for (let r = 0; r < elevRings; r++) {
      const t0 = r / elevRings;
      const t1 = (r + 1) / elevRings;
      const waveTone = 0.96 + 0.04 * Math.sin(r * 1.35);
      const grassTone = shadeColor(r % 2 === 0 ? colGrassA : colGrassB, waveTone * (0.90 + 0.12 * t0));
      for (let i = 0; i < radSegs; i++) {
        const a0 = (TAU * i) / radSegs;
        const a1 = (TAU * (i + 1)) / radSegs;
        const p00 = bermPt(a0, t0);
        const p10 = bermPt(a1, t0);
        const p11 = bermPt(a1, t1);
        const p01 = bermPt(a0, t1);
        mbGrass.addFlatQuad(p00, p01, p11, p10, grassTone, { groundY: 0.0, aoStrength: 0.30, uvScale: 0.06 });
      }
    }

    // Outer grounded circular retaining curb wall (Y = 0.000 -> 1.15 m)
    for (let i = 0; i < radSegs; i++) {
      const a0 = (TAU * i) / radSegs;
      const a1 = (TAU * (i + 1)) / radSegs;
      const b0 = [(rxBase + 0.8) * Math.cos(a0), 0.0, (rzBase + 0.8) * Math.sin(a0)];
      const b1 = [(rxBase + 0.8) * Math.cos(a1), 0.0, (rzBase + 0.8) * Math.sin(a1)];
      const t0 = [(rxBase + 0.25) * Math.cos(a0), 1.15, (rzBase + 0.25) * Math.sin(a0)];
      const t1 = [(rxBase + 0.25) * Math.cos(a1), 1.15, (rzBase + 0.25) * Math.sin(a1)];
      mbConc.addFlatQuad(b0, t0, t1, b1, colConcrete, { groundY: 0.0, aoStrength: 0.36 });
    }

    // Crater upper concourse promenade rim deck sealing berm seamlessly to bowl top
    const railPts = [];
    for (let i = 0; i < radSegs; i++) {
      const a0 = (TAU * i) / radSegs;
      const a1 = (TAU * (i + 1)) / radSegs;
      const y0 = craterRimY(a0);
      const y1 = craterRimY(a1);
      const o0 = [rxLip * Math.cos(a0), y0, rzLip * Math.sin(a0)];
      const o1 = [rxLip * Math.cos(a1), y1, rzLip * Math.sin(a1)];
      const in0 = [(rxLip - 5.2) * Math.cos(a0), y0 + 0.15, (rzLip - 5.2) * Math.sin(a0)];
      const in1 = [(rxLip - 5.2) * Math.cos(a1), y1 + 0.15, (rzLip - 5.2) * Math.sin(a1)];
      const drop0 = [(rxLip - 5.2) * Math.cos(a0), y0 - 2.6, (rzLip - 5.2) * Math.sin(a0)];
      const drop1 = [(rxLip - 5.2) * Math.cos(a1), y1 - 2.6, (rzLip - 5.2) * Math.sin(a1)];
      mbConc.addFlatQuad(o0, in0, in1, o1, colConcrete, { groundY: y0 - 2, aoStrength: 0.20 });
      mbConc.addFlatQuad(in0, drop0, drop1, in1, colConcDark, { groundY: y0 - 4, aoStrength: 0.30 });
      railPts.push([(rxLip - 0.35) * Math.cos(a0), y0 + 1.12, (rzLip - 0.35) * Math.sin(a0)]);
    }
    railPts.push(railPts[0]);
    mbBronze.addTube(railPts, 0.14, 5, colBronze, { groundY: 24.0, aoStrength: 0.16 });

    // 8 Monumental carved concrete canyon entry portals around volcano skirt
    const portalCount = 8;
    for (let k = 0; k < portalCount; k++) {
      const a = (TAU * k) / portalCount;
      const isCardinal = k % 2 === 0;
      const ca = Math.cos(a), sa = Math.sin(a);
      const yaw = -Math.atan2(rzBase * sa, rxBase * ca);
      const pR = 0.20;
      const [px, py, pz] = bermPt(a, pR);
      const tx = -sa, tz = ca; // tangent along berm
      const w = isCardinal ? 14.5 : 10.5;
      const h = isCardinal ? 10.6 : 8.4;
      const yFloor = isCardinal ? 5.2 : 0.0;
      const cheekH = h + (py - yFloor);
      const cheekCY = (yFloor + py + h) * 0.5;
      // Left & right sculpted portal cheek piers flanking open dark concourse recess
      for (const side of [-1, 1]) {
        const cxP = px + ca * 2.2 + tx * side * (w * 0.5 + 1.0);
        const czP = pz + sa * 2.2 + tz * side * (w * 0.5 + 1.0);
        mbConc.addBox(cxP, cheekCY, czP, 5.8, cheekH, 2.2, colConcrete, { yaw, groundY: 0.0, aoStrength: 0.30 });
      }
      // Solid recessed dark tunnel back wall sitting cleanly behind portal cheeks
      mbDark.addBox(px + ca * 1.4, py + h * 0.44, pz + sa * 1.4, 2.2, h * 0.92, w + 0.6, colDarkSteel, { yaw, groundY: 0.0, aoStrength: 0.38 });
      // Signature Chivas terracotta glowing accent lintel bar above open mouth
      mbGlow.addBox(px + ca * 4.95, py + h * 0.86, pz + sa * 4.95, 0.48, 0.72, w + 0.4, colSeatRed, { yaw, groundY: 4.0, aoStrength: 0.06 });
      // Overhead sculpted concrete canopy brow framing portal top
      mbConc.addBox(px + ca * 3.0, py + h + 0.45, pz + sa * 3.0, 6.2, 1.35, w + 4.8, shadeColor(colConcrete, 1.05), { yaw, groundY: 4.0, aoStrength: 0.20 });
    }

    // Scattered stylized landscaped terrace shrubs hugging lower berm contours
    for (let k = 0; k < 28; k++) {
      const a = (TAU * k) / 28 + 0.14;
      if (Math.abs((a % (TAU / 8)) - 0.0) < 0.12) continue;
      const t = 0.12 + (k % 3) * 0.18;
      const [sx, sy, sz] = bermPt(a, t);
      mbGrass.addSphere(sx + Math.cos(a) * 0.3, sy + 0.65, sz + Math.sin(a) * 0.3, 2.2, 1.25, 2.2, 5, 7, k % 2 === 0 ? colGrassDark : colGrassB, { groundY: 0.0, aoStrength: 0.30 });
    }

    childNodeIndices.push(scene.addNode({ name: "Green_Volcano_Berm_Shell", mesh: grp.index }));
  }

  // =========================================================================
  // 2. White_Cloud_Tensile_Roof (floating undulating PTFE cloud + 32 V-struts)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("White_Cloud_Tensile_Roof");
    const mbCloud = grp.addPrimitive(matCloudMembrane, "cloud_membrane_shell");
    const mbStrut = grp.addPrimitive(matWhiteSteel, "cloud_v_struts");
    const mbDark = grp.addPrimitive(matDarkSteel, "cloud_floodlight_truss");
    const mbFlood = grp.addPrimitive(matFloodGlow, "cloud_floodlight_banks");
    const mbHalo = grp.addPrimitive(matChivasGlow, "cloud_soffit_halo");

    const rxIn = 46.5, rzIn = 34.5;
    const rxOut = 83.5, rzOut = 72.5;
    const rRings = 10;

    const cloudXY = (a, rFrac) => {
      const scallop = Math.sin(8 * a) * 1.15 * rFrac + Math.cos(4 * a) * 0.85 * rFrac;
      const rx = rxIn + (rxOut - rxIn) * rFrac + scallop;
      const rz = rzIn + (rzOut - rzIn) * rFrac + scallop;
      return [rx * Math.cos(a), rz * Math.sin(a)];
    };

    // Double-curved closed billowing PTFE cloud ring (top + bottom soffit)
    for (let r = 0; r < rRings; r++) {
      const f0 = r / rRings;
      const f1 = (r + 1) / rRings;
      const s0 = r / rRings;
      for (let i = 0; i < radSegs; i++) {
        const a0 = (TAU * i) / radSegs;
        const a1 = (TAU * (i + 1)) / radSegs;

        const [x00, z00] = cloudXY(a0, f0);
        const [x10, z10] = cloudXY(a1, f0);
        const [x11, z11] = cloudXY(a1, f1);
        const [x01, z01] = cloudXY(a0, f1);

        const c00 = cloudSurface(a0, f0);
        const c10 = cloudSurface(a1, f0);
        const c11 = cloudSurface(a1, f1);
        const c01 = cloudSurface(a0, f1);

        // Top glowing cloud skin (outward +Y normal)
        mbCloud.addFlatQuad(
          [x00, c00.yTop, z00],
          [x10, c10.yTop, z10],
          [x11, c11.yTop, z11],
          [x01, c01.yTop, z01],
          shadeColor(colCloud, 0.96 + 0.05 * Math.sin(s0 * Math.PI)),
          { groundY: 36, aoStrength: 0.14, uvScale: 0.05 }
        );
        // Underside cloud soffit (outward -Y normal)
        mbCloud.addFlatQuad(
          [x01, c01.yBot, z01],
          [x11, c11.yBot, z11],
          [x10, c10.yBot, z10],
          [x00, c00.yBot, z00],
          colCloudSoffit,
          { groundY: 34, aoStrength: 0.24, uvScale: 0.05 }
        );
      }
    }

    // Smooth outer & inner PTFE edge closure rims
    for (const [fEdge, flip] of [[0.0, true], [1.0, false]]) {
      const cablePts = [];
      for (let i = 0; i <= radSegs; i++) {
        const a = (TAU * i) / radSegs;
        const [x, z] = cloudXY(a, fEdge);
        const c = cloudSurface(a, fEdge);
        cablePts.push([x, c.yMid, z]);
      }
      mbStrut.addTube(cablePts, fEdge > 0.5 ? 0.42 : 0.34, 6, colCloudRib, { groundY: 36, aoStrength: 0.16 });
      if (flip) {
        // Warm Chivas-heritage terracotta accent halo tucked along inner oculus lip
        const haloPts = [];
        for (let i = 0; i <= radSegs; i++) {
          const a = (TAU * i) / radSegs;
          const [x, z] = cloudXY(a, 0.05);
          const c = cloudSurface(a, 0.05);
          haloPts.push([x, c.yBot - 0.15, z]);
        }
        mbHalo.addTube(haloPts, 0.22, 5, colSeatRed, { groundY: 36, aoStrength: 0.04 });
      }
    }

    // 32 Radial structural membrane seam ribs on top & underside
    const nRibs = 32;
    for (let k = 0; k < nRibs; k++) {
      const a = (TAU * k) / nRibs;
      const topRib = [];
      const botRib = [];
      for (let s = 0; s <= 8; s++) {
        const f = s / 8;
        const [x, z] = cloudXY(a, f);
        const c = cloudSurface(a, f);
        topRib.push([x, c.yTop + 0.14, z]);
        botRib.push([x, c.yBot - 0.14, z]);
      }
      mbStrut.addTube(topRib, 0.18, 5, colCloudRib, { groundY: 36, aoStrength: 0.16 });
      mbStrut.addTube(botRib, 0.16, 5, colCloudSoffit, { groundY: 34, aoStrength: 0.24 });
    }

    // 32 Iconic inclined white steel V-struts suspending the cloud ring above the berm!
    for (let k = 0; k < 32; k++) {
      const a = (TAU * k) / 32;
      const aL = a - 0.042;
      const aR = a + 0.042;
      const yAnchor = craterRimY(a) - 0.4;
      const ax = (rxLip - 2.6) * Math.cos(a);
      const az = (rzLip - 2.6) * Math.sin(a);
      const [hxL, hzL] = cloudXY(aL, 0.46);
      const [hxR, hzR] = cloudXY(aR, 0.46);
      const cL = cloudSurface(aL, 0.46);
      const cR = cloudSurface(aR, 0.46);
      // Inclined V-legs rising from concrete crater concourse up into cloud underside
      mbStrut.addTube([[ax, yAnchor, az], [hxL, cL.yBot + 0.2, hzL]], 0.36, 6, colCloud, { groundY: yAnchor, aoStrength: 0.24 });
      mbStrut.addTube([[ax, yAnchor, az], [hxR, cR.yBot + 0.2, hzR]], 0.36, 6, colCloud, { groundY: yAnchor, aoStrength: 0.24 });
      // Concrete socket pedestal shoe at concourse anchor
      mbDark.addCylinder(ax, yAnchor - 0.3, az, 0.82, 0.65, 1.15, 8, colConcDark, { groundY: yAnchor - 0.5, aoStrength: 0.30 });
      // Outer diagonal tension tie-rod bracing the cantilevered lip
      const [txO, tzO] = cloudXY(a, 0.86);
      const cO = cloudSurface(a, 0.86);
      mbStrut.addTube([[ax, yAnchor + 0.8, az], [txO, cO.yBot + 0.1, tzO]], 0.14, 5, colCloudRib, { groundY: yAnchor, aoStrength: 0.20 });
    }

    // Inner continuous floodlight catwalk truss ring & warm LED floodlight banks
    const trussPts = [];
    for (let i = 0; i <= 64; i++) {
      const a = (TAU * i) / 64;
      const [x, z] = cloudXY(a, 0.02);
      const c = cloudSurface(a, 0.02);
      trussPts.push([x * 0.96, c.yBot - 1.35, z * 0.96]);
    }
    mbDark.addTube(trussPts, 0.38, 6, colDarkSteel, { groundY: 36, aoStrength: 0.26 });

    for (let k = 0; k < 24; k++) {
      const a = (TAU * k) / 24;
      const [x, z] = cloudXY(a, 0.02);
      const c = cloudSurface(a, 0.02);
      const lx = x * 0.96, lz = z * 0.96;
      const ly = c.yBot - 1.35;
      const yaw = -Math.atan2(rzIn * Math.sin(a), rxIn * Math.cos(a));
      mbDark.addTube([[x, c.yBot + 0.2, z], [lx, ly, lz]], 0.14, 4, colDarkSteel, { groundY: ly, aoStrength: 0.22 });
      // Emissive warm amber/gold stadium floodlight cluster aimed toward pitch
      mbFlood.addBox(lx, ly - 0.12, lz, 0.52, 0.92, 3.2, colAmber, { yaw, groundY: ly, aoStrength: 0.04 });
    }

    // 2 Suspended curved jumbotron scoreboard frames hovering above both goal ends (±X)
    for (const side of [-1, 1]) {
      const sx = side * 42.5;
      mbDark.addBox(sx, 36.2, 0, 1.4, 5.2, 16.5, colDarkSteel, { groundY: 33, aoStrength: 0.20 });
      mbFlood.addBox(sx - side * 0.78, 36.2, 0, 0.22, 4.1, 14.8, colGold, { groundY: 33, aoStrength: 0.06 });
      for (const sz of [-6.5, 6.5]) {
        mbDark.addTube([[sx, 38.8, sz], [side * 46.5, 42.2, sz]], 0.22, 5, colDarkSteel, { groundY: 38, aoStrength: 0.18 });
      }
    }

    childNodeIndices.push(scene.addNode({ name: "White_Cloud_Tensile_Roof", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Interior_Oval_Seating_Bowl (2-tier stepped oval bowl + VIP skybox ribbon)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Oval_Seating_Bowl");
    const mbSeats = grp.addPrimitive(matSeats, "bowl_stepped_seats");
    const mbConc = grp.addPrimitive(matConcrete, "bowl_aisles_and_walls");
    const mbGlass = grp.addPrimitive(matSkyboxGlass, "bowl_vip_skyboxes");
    const mbGlow = grp.addPrimitive(matChivasGlow, "bowl_ribbon_led");
    const mbAmber = grp.addPrimitive(matFloodGlow, "bowl_skybox_glow");

    const bowlSegs = 64;

    const addSeatingTier = (nSteps, rx0, rz0, y0, rx1, rz1, y1, isUpper) => {
      for (let s = 0; s < nSteps; s++) {
        const t0 = s / nSteps;
        const t1 = (s + 1) / nSteps;
        const rxa = rx0 + (rx1 - rx0) * t0;
        const rza = rz0 + (rz1 - rz0) * t0;
        const rxb = rx0 + (rx1 - rx0) * t1;
        const rzb = rz0 + (rz1 - rz0) * t1;
        const ya = y0 + (y1 - y0) * t0;
        const yb = y0 + (y1 - y0) * t1;

        for (let i = 0; i < bowlSegs; i++) {
          const a0 = (TAU * i) / bowlSegs;
          const a1 = (TAU * (i + 1)) / bowlSegs;
          const isAisle = (i % 4 === 0);

          // Chivas Guadalajara iconic mosaic: terracotta red + cream + subtle gold stripe bands
          let col;
          if (isAisle) {
            col = shadeColor(colConcrete, 0.92);
          } else if ((s === 3 || s === 9) && !isUpper) {
            col = colGold;
          } else if (((i + s * (isUpper ? 1 : 0)) % 5 === 0) || (s % 4 === 2 && i % 2 === 0)) {
            col = colSeatCream;
          } else if (s % 2 === 0) {
            col = colSeatRed;
          } else {
            col = colSeatRedDark;
          }

          const pB0 = [rxa * Math.cos(a0), ya, rza * Math.sin(a0)];
          const pB1 = [rxa * Math.cos(a1), ya, rza * Math.sin(a1)];
          const pT0 = [rxa * Math.cos(a0), yb, rza * Math.sin(a0)];
          const pT1 = [rxa * Math.cos(a1), yb, rza * Math.sin(a1)];
          const pBack0 = [rxb * Math.cos(a0), yb, rzb * Math.sin(a0)];
          const pBack1 = [rxb * Math.cos(a1), yb, rzb * Math.sin(a1)];

          const mbTarget = isAisle ? mbConc : mbSeats;
          // Riser facing INWARD toward pitch (verified CCW from center)
          mbTarget.addFlatQuad(pB0, pB1, pT1, pT0, shadeColor(col, 0.88), { groundY: y0, aoStrength: 0.28, uvScale: 0.2 });
          // Seat tread facing UPWARD (+Y)
          mbTarget.addFlatQuad(pT0, pT1, pBack1, pBack0, col, { groundY: y0, aoStrength: 0.16, uvScale: 0.2 });
        }
      }
    };

    // Pitch-side concrete perimeter wall & glowing warm LED ribbon board (facing inward)
    for (let i = 0; i < bowlSegs; i++) {
      const a0 = (TAU * i) / bowlSegs;
      const a1 = (TAU * (i + 1)) / bowlSegs;
      const wx0 = 49.0 * Math.cos(a0), wz0 = 35.5 * Math.sin(a0);
      const wx1 = 49.0 * Math.cos(a1), wz1 = 35.5 * Math.sin(a1);
      mbConc.addFlatQuad([wx0, 0.45, wz0], [wx1, 0.45, wz1], [wx1, 1.85, wz1], [wx0, 1.85, wz0], colConcDark, { groundY: 0.45, aoStrength: 0.30 });
      mbGlow.addFlatQuad(
        [wx0 * 0.996, 1.05, wz0 * 0.996],
        [wx1 * 0.996, 1.05, wz1 * 0.996],
        [wx1 * 0.996, 1.72, wz1 * 0.996],
        [wx0 * 0.996, 1.72, wz0 * 0.996],
        i % 2 === 0 ? colSeatRed : colGold,
        { groundY: 1.0, aoStrength: 0.05 }
      );
    }

    // Lower seating bowl (12 real stepped risers: Y = 1.85 -> 13.4 m)
    addSeatingTier(12, 49.2, 35.8, 1.85, 62.5, 49.5, 13.4, false);

    // Mid-tier VIP Club Skybox Ribbon (Y = 13.4 -> 17.6 m, facing inward)
    for (let i = 0; i < bowlSegs; i++) {
      const a0 = (TAU * i) / bowlSegs;
      const a1 = (TAU * (i + 1)) / bowlSegs;
      const f0 = [62.2 * Math.cos(a0), 13.4, 49.2 * Math.sin(a0)];
      const f1 = [62.2 * Math.cos(a1), 13.4, 49.2 * Math.sin(a1)];
      const g0 = [63.2 * Math.cos(a0), 13.8, 50.2 * Math.sin(a0)];
      const g1 = [63.2 * Math.cos(a1), 13.8, 50.2 * Math.sin(a1)];
      // Balcony slab fascia
      mbConc.addFlatQuad(f0, f1, [f1[0], 14.1, f1[2]], [f0[0], 14.1, f0[2]], colSeatCream, { groundY: 13.0, aoStrength: 0.22 });
      mbConc.addFlatQuad(
        [61.6 * Math.cos(a0), 17.1, 48.6 * Math.sin(a0)],
        [61.6 * Math.cos(a1), 17.1, 48.6 * Math.sin(a1)],
        [61.6 * Math.cos(a1), 17.8, 48.6 * Math.sin(a1)],
        [61.6 * Math.cos(a0), 17.8, 48.6 * Math.sin(a0)],
        colConcrete,
        { groundY: 16.5, aoStrength: 0.22 }
      );
      // Skybox warm interior glow strip & tinted panoramic glazing
      if (i % 3 !== 0) {
        mbAmber.addFlatQuad([g0[0] * 1.008, 14.3, g0[2] * 1.008], [g1[0] * 1.008, 14.3, g1[2] * 1.008], [g1[0] * 1.008, 16.6, g1[2] * 1.008], [g0[0] * 1.008, 16.6, g0[2] * 1.008], colAmber, { groundY: 14.0, aoStrength: 0.08 });
      }
      mbGlass.addFlatQuad(g0, g1, [g1[0], 17.1, g1[2]], [g0[0], 17.1, g0[2]], colGlass, { groundY: 13.8, aoStrength: 0.06 });
    }

    // Upper seating bowl (14 real stepped risers: Y = 17.8 -> 26.8 m meeting crater lip seamlessly!)
    addSeatingTier(14, 61.6, 48.8, 17.8, rxLip - 4.8, rzLip - 4.8, 25.8, true);

    childNodeIndices.push(scene.addNode({ name: "Interior_Oval_Seating_Bowl", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Pitch_And_Track_Base (grounded slab + emerald FIFA pitch + goals)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Pitch_And_Track_Base");
    const mbPitch = grp.addPrimitive(matPitch, "fifa_striped_pitch");
    const mbTrack = grp.addPrimitive(matConcrete, "oval_runoff_track");
    const mbLines = grp.addPrimitive(matWhiteSteel, "pitch_white_markings");
    const mbNet = grp.addPrimitive(matNet, "goal_nets");
    const mbDark = grp.addPrimitive(matDarkSteel, "dugout_benches");

    // Solid grounded stadium foundation disk (strictly Y = 0.000 -> 0.42 m!)
    mbTrack.addLathe(0, 0.0, 0, [[0, 0], [rxBase + 0.4, 0], [rxBase + 0.4, 0.42], [0, 0.42]], 48, colTrack, { groundY: 0.0, aoStrength: 0.28 });

    // Oval terracotta-clay track/runoff surround right inside lower bowl walls (clean upward +Y triangles)
    const trackSegs = 48;
    const trC = mbTrack.addVertex(0, 0.48, 0, 0, 1, 0, 0, 0, colRedClay);
    for (let i = 0; i < trackSegs; i++) {
      const a0 = (TAU * i) / trackSegs;
      const a1 = (TAU * (i + 1)) / trackSegs;
      const v0 = mbTrack.addVertex(49.5 * Math.cos(a0), 0.48, 36.2 * Math.sin(a0), 0, 1, 0, Math.cos(a0), Math.sin(a0), colRedClay);
      const v1 = mbTrack.addVertex(49.5 * Math.cos(a1), 0.48, 36.2 * Math.sin(a1), 0, 1, 0, Math.cos(a1), Math.sin(a1), colRedClay);
      mbTrack.addTriangle(trC, v1, v0);
    }

    // Lush 12-stripe mowed emerald FIFA soccer pitch (80 x 52 m, Y = 0.56 m)
    const pW = 80.0, pD = 52.0;
    const nStripes = 12;
    const yPitch = 0.56;
    for (let s = 0; s < nStripes; s++) {
      const x0 = -pW * 0.5 + (pW * s) / nStripes;
      const x1 = -pW * 0.5 + (pW * (s + 1)) / nStripes;
      mbPitch.addBox((x0 + x1) * 0.5, yPitch - 0.02, 0, pW / nStripes + 0.02, 0.06, pD, s % 2 === 0 ? colPitchA : colPitchB, {
        groundY: 0.45,
        aoStrength: 0.08,
      });
    }

    // Raised crisp white painted FIFA field markings (+0.03 m above turf for orbit legibility)
    const yL = yPitch + 0.032;
    const lw = 0.42;
    // Touchlines & goal lines
    mbLines.addBox(0, yL, pD * 0.5 - 1.2, pW - 2.4, 0.035, lw, colLineWhite, { groundY: yPitch, aoStrength: 0.04 });
    mbLines.addBox(0, yL, -pD * 0.5 + 1.2, pW - 2.4, 0.035, lw, colLineWhite, { groundY: yPitch, aoStrength: 0.04 });
    mbLines.addBox(pW * 0.5 - 1.2, yL, 0, lw, 0.035, pD - 2.4, colLineWhite, { groundY: yPitch, aoStrength: 0.04 });
    mbLines.addBox(-pW * 0.5 + 1.2, yL, 0, lw, 0.035, pD - 2.4, colLineWhite, { groundY: yPitch, aoStrength: 0.04 });
    // Halfway line & center circle
    mbLines.addBox(0, yL, 0, lw, 0.035, pD - 2.4, colLineWhite, { groundY: yPitch, aoStrength: 0.04 });
    mbLines.addRing(0, yL - 0.015, 0, 7.15, 7.57, 0.035, 36, colLineWhite, { groundY: yPitch, aoStrength: 0.04 });
    mbLines.addCylinder(0, yL - 0.015, 0, 0.46, 0.46, 0.04, 10, colLineWhite, { groundY: yPitch, aoStrength: 0.04 });
    // Penalty boxes & 6-yard goal boxes
    for (const s of [-1, 1]) {
      const gx = s * (pW * 0.5 - 1.2);
      // 18-yard box (12.8 x 29 m scaled cleanly)
      mbLines.addBox(gx - s * 12.8, yL, 0, lw, 0.035, 29.0, colLineWhite, { groundY: yPitch, aoStrength: 0.04 });
      for (const zS of [-1, 1]) {
        mbLines.addBox(gx - s * 6.4, yL, zS * 14.5, 12.8, 0.035, lw, colLineWhite, { groundY: yPitch, aoStrength: 0.04 });
        mbLines.addBox(gx - s * 2.2, yL, zS * 6.8, 4.4, 0.035, lw, colLineWhite, { groundY: yPitch, aoStrength: 0.04 });
      }
      mbLines.addBox(gx - s * 4.4, yL, 0, lw, 0.035, 13.6, colLineWhite, { groundY: yPitch, aoStrength: 0.04 });
      // Sculpted 3D goals + nets
      addGoalFrame(mbLines, mbNet, gx, s, yPitch);
    }

    // 4 Corner flags & 2 team dugout benches along North touchline
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const fx = sx * (pW * 0.5 - 1.2);
        const fz = sz * (pD * 0.5 - 1.2);
        mbLines.addCylinder(fx, yPitch, fz, 0.035, 0.035, 1.45, 5, colGold, { groundY: yPitch, aoStrength: 0.12 });
      }
    }
    for (const dx of [-14.0, 14.0]) {
      mbDark.addBox(dx, yPitch + 1.0, -pD * 0.5 - 1.8, 8.8, 2.0, 1.8, colDarkSteel, { groundY: yPitch, aoStrength: 0.22 });
    }

    childNodeIndices.push(scene.addNode({ name: "Pitch_And_Track_Base", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Approach_Concourse_Stairs (4 grand curved staircases + perimeter apron)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Approach_Concourse_Stairs");
    const mbConc = grp.addPrimitive(matConcrete, "approach_stair_stone");
    const mbDark = grp.addPrimitive(matDarkSteel, "approach_dark_risers");
    const mbBronze = grp.addPrimitive(matBronze, "approach_handrails");
    const mbGlow = grp.addPrimitive(matFloodGlow, "approach_bollard_glow");

    // 4 Wide monumental terraced approach staircases rising from outer ground (Y=0.000) to berm skirt portals!
    const stairDirs = [
      { a: Math.PI * 0.5, w: 24.0, steps: 14 }, // Grand South +Z main plaza stair
      { a: -Math.PI * 0.5, w: 18.0, steps: 12 }, // North -Z
      { a: 0.0, w: 16.0, steps: 12 },            // East +X
      { a: Math.PI, w: 16.0, steps: 12 },        // West -X
    ];
    for (const sd of stairDirs) {
      const ca = Math.cos(sd.a), sa = Math.sin(sd.a);
      const yaw = -sd.a;
      const rStart = Math.abs(sa) > 0.5 ? 92.2 : 95.8;
      const rEnd = Math.abs(sa) > 0.5 ? 81.0 : 85.2;
      const yTop = 5.4;

      for (let st = 0; st < sd.steps; st++) {
        const u = st / sd.steps;
        const r = rStart + (rEnd - rStart) * u;
        const y = (yTop * (st + 0.5)) / sd.steps;
        const stepH = yTop / sd.steps;
        const wFan = sd.w + (1 - u) * 5.2;
        mbConc.addBox(r * ca, y * 0.5, r * sa, 1.35, y, wFan, shadeColor(colConcrete, 0.90 + u * 0.10), {
          yaw,
          groundY: 0.0,
          aoStrength: 0.28,
        });
        // Subtle dark tread nosing shadow edge
        mbDark.addBox((r + 0.56) * ca, y - stepH * 0.14, (r + 0.56) * sa, 0.18, 0.09, wFan + 0.06, colConcDark, {
          yaw,
          groundY: y - 1,
          aoStrength: 0.26,
        });
      }

      // Flanking chamfered concrete cheek walls + bronze dual handrails
      for (const side of [-1, 1]) {
        const rx = -sa * side;
        const rz = ca * side;
        const hw = sd.w * 0.52 + 1.2;
        mbConc.addBox(
          (rStart + rEnd) * 0.5 * ca + rx * hw,
          yTop * 0.42,
          (rStart + rEnd) * 0.5 * sa + rz * hw,
          Math.abs(rStart - rEnd) + 0.6,
          yTop * 0.84,
          1.45,
          colConcrete,
          { yaw, groundY: 0.0, aoStrength: 0.28 }
        );
        // Sloped bronze handrail along outer cheek & mid-stair centerline
        const pBot = [rStart * ca + rx * hw, 1.05, rStart * sa + rz * hw];
        const pTop = [rEnd * ca + rx * hw, yTop + 1.05, rEnd * sa + rz * hw];
        mbBronze.addTube([pBot, pTop], 0.085, 5, colBronze, { groundY: 0.5, aoStrength: 0.18 });
      }
      // Center bronze handrail
      mbBronze.addTube(
        [[rStart * ca, 1.05, rStart * sa], [rEnd * ca, yTop + 1.05, rEnd * sa]],
        0.075,
        5,
        colBronze,
        { groundY: 0.5, aoStrength: 0.18 }
      );

      // Pair of warm bollard beacons framing stair arrival mouth
      for (const side of [-1, 1]) {
        const bx = (rStart + 0.9) * ca - sa * side * (sd.w * 0.5 + 2.8);
        const bz = (rStart + 0.9) * sa + ca * side * (sd.w * 0.5 + 2.8);
        mbDark.addCylinder(bx, 0.0, bz, 0.22, 0.18, 1.35, 8, colDarkSteel, { groundY: 0.0, aoStrength: 0.28 });
        mbGlow.addCylinder(bx, 1.12, bz, 0.20, 0.20, 0.24, 8, colAmber, { groundY: 1.0, aoStrength: 0.04 });
        mbDark.addCylinder(bx, 1.36, bz, 0.24, 0.22, 0.08, 8, colDarkSteel, { groundY: 1.0, aoStrength: 0.14 });
      }
    }

    // Ring of subtle warm perimeter walkway bollard lamps around outer berm ring
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16 + 0.196;
      const bx = (rxBase + 1.8) * Math.cos(a);
      const bz = (rzBase + 1.8) * Math.sin(a);
      mbDark.addCylinder(bx, 0.0, bz, 0.18, 0.15, 1.15, 7, colDarkSteel, { groundY: 0.0, aoStrength: 0.28 });
      mbGlow.addCylinder(bx, 0.92, bz, 0.17, 0.17, 0.20, 7, colAmber, { groundY: 0.9, aoStrength: 0.04 });
    }

    childNodeIndices.push(scene.addNode({ name: "Approach_Concourse_Stairs", mesh: grp.index }));
  }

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

  const stats = scene.writeGlb(outGlb);
  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "roomies-wave2-swarm",
    glbFile: entry.glbFile,
    builderScript: "build_L20.mjs",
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

buildEstadioAkron();
