#!/usr/bin/env node
/**
 * Wave-3 Landmark Shard Builder: L31 - Estadio Akron Volcan Geometrico Complejo Exterior
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Jean-Marie Massaud & Daniel Pouzet Volcanic Stadium Complex,
 * Bajio / Zapopan, Guadalajara, 214.4 x 51.5 x 214.4 m, grounded strictly at Y = 0.0000 m):
 *   - Concave grass-clad elliptical Volcanic Crater Earth Berm rising from Y = 0.40 m to the
 *     Y = 17.6 m panoramic crater-rim concourse
 *   - 8 monumental radial board-formed concrete canyon entry portals piercing the green volcano
 *   - 16 inclined steel V-masts (peaks at Y = 51.5 m) with radial tension/backstay cables
 *   - Floating white PTFE tensile Cloud Roof Ring (Y = 34.5..45.2 m) with 16 catenary scallops
 *     hovering above the open 360-degree crater-rim breezeway
 *   - 4 sweeping curved elevated spiral pedestrian concourse ramp bridges climbing the volcano
 *   - Multi-tier Chivas Rojiblanco (#C83226 & #EAE4DA) interior seating bowl, VIP glass suite
 *     frieze, and lined emerald football pitch with goalposts
 *   - Ceremonial Chivas crimson-and-ivory striped approach esplanade, fan totems & tree groves
 *   - 360-degree inner catwalk stadium broadcast floodlight array & glowing crater-rim frieze
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "L31";
const BUILDER_NAME = "build_L31.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function aoShade(rgba, y, ny, groundY = 0.0, aoStrength = 0.32, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStrength) + aoStrength * (1.0 - Math.exp(-h / 8.0));
  const dir = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.26, 1.06));
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/**
 * Vertex-shared lofted surface across K stations of M 3D points each.
 */
function addLoftSurface(mb, stations, rgba, opts = {}) {
  const K = stations.length;
  if (K < 2) return;
  const M = stations[0].length;
  if (M < 2) return;
  const closed = Boolean(opts.closedLoop);
  const flip = Boolean(opts.flip);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.26;
  const extra = opts.extraAO ?? 1.0;
  const cols = closed ? M + 1 : M;

  const ringStarts = [];
  for (let k = 0; k < K; k++) {
    const start = mb.vertexCount;
    ringStarts.push(start);
    const prevR = stations[Math.max(0, k - 1)];
    const nextR = stations[Math.min(K - 1, k + 1)];
    const curR = stations[k];

    for (let c = 0; c < cols; c++) {
      const j = c % M;
      const jPrev = closed ? (j - 1 + M) % M : Math.max(0, j - 1);
      const jNext = closed ? (j + 1) % M : Math.min(M - 1, j + 1);
      const p = curR[j];
      const tk = [nextR[j][0] - prevR[j][0], nextR[j][1] - prevR[j][1], nextR[j][2] - prevR[j][2]];
      const tj = [curR[jNext][0] - curR[jPrev][0], curR[jNext][1] - curR[jPrev][1], curR[jNext][2] - curR[jPrev][2]];
      let [nx, ny, nz] = norm3(...cross3(tk, tj));
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      const col = opts.colorAt ? opts.colorAt(k, j, p) : rgba;
      mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        c * 0.5, k * 0.5,
        aoShade(col, p[1], ny, groundY, aoStr, extra)
      );
    }
  }

  for (let k = 0; k < K - 1; k++) {
    const a0 = ringStarts[k];
    const b0 = ringStarts[k + 1];
    for (let c = 0; c < cols - 1; c++) {
      if (!flip) mb.addQuad(a0 + c, b0 + c, b0 + c + 1, a0 + c + 1);
      else mb.addQuad(a0 + c, a0 + c + 1, b0 + c + 1, b0 + c);
    }
  }
}

function buildEstadioAkron() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L31_Estadio_Akron_Volcan_Geometrico");

  // Strictly Zero-Blue Stadium & Volcanic Landscape PBR Materials
  const matVolcanoGrass = scene.addMaterial("Pradera_Volcanica_Y_Cancha", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.86,
  });
  const matPtfeCloud = scene.addMaterial("Membrana_PTFE_Nube_Blanca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.42,
    doubleSided: true,
  });
  const matConcrete = scene.addMaterial("Concreto_Arquitectonico_Portales", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matChivasCrimson = scene.addMaterial("Gradas_Y_Franjas_Rojiblancas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.58,
  });
  const matStructuralSteel = scene.addMaterial("Acero_Mastiles_Y_Tensores", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.30,
  });
  const matVipGlass = scene.addMaterial("Cristal_Palcos_Bronce", {
    baseColorFactor: [0.34, 0.29, 0.25, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.10,
  });
  const matFloodlightGlow = scene.addMaterial("Reflectores_Y_Friso_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.58, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.66, 0.18],
  });

  // Zero-Blue Linear Colors from WORK_QUEUE.json paletteHexes
  const colBermDeep = hexToLinear("#3D6E3E");
  const colBermBright = hexToLinear("#4F7E4E");
  const colCloudWhite = hexToLinear("#EAE4DA");
  const colConcrete = hexToLinear("#CFC7BA");
  const colCrimson = hexToLinear("#C83226");
  const colCharcoal = hexToLinear("#2E2B28");
  const colPlazaStone = hexToLinear("#6B645C");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Elliptical Stadium Proportions inside 214.4 x 51.5 x 214.4 m (major axis along Z: 1.07, minor along X: 0.94)
  const ex = 0.94;
  const ez = 1.06;
  const plazaY = 0.40;
  const rimY = 17.60; // Crater rim concourse promenade height
  const rBermOuter = 96.0;
  const rBermRim = 67.5;

  // =========================================================================
  // 1. Ceremonial_Approach_Plaza (Grounded at Y = 0.0000 m + Rojiblanco Walk)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Ceremonial_Approach_Plaza");
    const mbPlaza = grp.addPrimitive(matConcrete, "esplanade_base_and_ticket_pavilions");
    const mbStripe = grp.addPrimitive(matChivasCrimson, "chivas_rojiblanco_ceremonial_stripes");
    const mbTrees = grp.addPrimitive(matVolcanoGrass, "bajio_oak_and_pine_groves");

    // Full 214.4 x 214.4 m grounded Bajio esplanade plinth resting strictly at Y = 0.0000 m!
    mbPlaza.addBox(0, 0.20, 0, 214.4, 0.40, 214.4, colPlazaStone, {
      groundY: 0.0,
      aoStrength: 0.22,
    });
    // Circular/elliptical lighter travertine ring apron framing the base of the green volcano
    mbPlaza.addCylinder(0, plazaY, 0, 102.5, 102.0, 0.10, 64, shadeColor(colConcrete, 0.95), {
      groundY: plazaY,
    });

    // Ceremonial South (+Z) & North (-Z) Chivas Jersey-Striped Fan Approach Esplanades!
    for (const dir of [-1, 1]) {
      for (let s = -4; s <= 4; s++) {
        const sx = s * 3.8;
        const stripeCol = Math.abs(s) % 2 === 0 ? colCrimson : colCloudWhite;
        mbStripe.addBox(sx, plazaY + 0.13, dir * 99.5, 3.2, 0.06, 14.5, stripeCol, {
          groundY: plazaY,
          aoStrength: 0.10,
        });
      }
      // Sculptural Angular Red-and-White Stadium Entrance Monument Totem at +Z = 103 m
      mbStripe.addBox(dir * 22.0, plazaY + 5.2, dir * 101.0, 2.8, 10.4, 1.6, colCrimson, {
        yaw: 0.35,
        groundY: plazaY,
      });
      mbPlaza.addBox(dir * 22.0, plazaY + 8.6, dir * 101.0, 3.1, 2.2, 1.8, colCloudWhite, {
        yaw: 0.35,
        groundY: plazaY,
      });
    }

    // 4 Low Minimalist Ticket & Fan-Store Concrete Pavilions at the 4 Esplanade Quadrants
    for (const qx of [-1, 1]) {
      for (const qz of [-1, 1]) {
        const px = qx * 86.0;
        const pz = qz * 86.0;
        mbPlaza.addBox(px, plazaY + 1.85, pz, 12.0, 3.5, 7.5, colConcrete, {
          yaw: Math.atan2(px, pz),
          groundY: plazaY,
        });
        mbStripe.addBox(px, plazaY + 3.72, pz, 13.2, 0.28, 8.6, colCrimson, {
          yaw: Math.atan2(px, pz),
          groundY: plazaY,
        });
      }
    }

    // 24 Zapopan Bajio Oak & Pine Tree Clusters framing the Outer Parkland Perimeter (r ~ 100 m)
    for (let t = 0; t < 24; t++) {
      const a = (TAU * t) / 24 + 0.13;
      // Leave the 4 cardinal approach axes clear!
      if (Math.abs(Math.sin(a * 2)) < 0.28) continue;
      const rx = 98.5 * Math.cos(a);
      const rz = 98.5 * Math.sin(a);
      if (Math.abs(rx) > 102 || Math.abs(rz) > 102) continue;
      mbTrees.addTreeCluster(rx, plazaY + 0.08, rz, 3, 3.2, 9.2 + (t % 3) * 1.4, colCharcoal, colBermDeep, {
        seed: 2100 + t * 37,
        trunkSegs: 8,
        canopyLatSegs: 7,
        canopyLonSegs: 11,
        groundY: plazaY,
      });
    }

    childNodes.push(scene.addNode({ name: "Ceremonial_Approach_Plaza", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Volcanic_Crater_Earth_Berm (Concave Grass-Clad Volcanic Cone!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Volcanic_Crater_Earth_Berm");
    const mbBerm = grp.addPrimitive(matVolcanoGrass, "sculpted_grass_volcanic_cone");
    const mbProm = grp.addPrimitive(matConcrete, "crater_rim_concourse_promenade");

    // 14-ring x 80-sector smooth concave volcanic grass berm rising from R=96 (Y=0.5) to R=67.5 (Y=17.6)
    // With 8 sculpted canyon portal indentations where the radial concrete entry tunnels pierce the slope!
    const RINGS = 14;
    const SEGS = 80;
    const bermStations = [];
    for (let k = 0; k <= RINGS; k++) {
      const t = k / RINGS; // 0 = outer foot, 1 = upper crater rim
      const r = rBermOuter + (rBermRim - rBermOuter) * t;
      // Concave volcanic slope curve: gentle foot flaring upward to dramatic steep crater rim!
      const baseH = plazaY + 0.10 + (rimY - plazaY - 0.10) * Math.pow(t, 1.38);
      const ring = [];
      for (let j = 0; j < SEGS; j++) {
        const a = (TAU * j) / SEGS;
        // Subtle geometric volcanic facet ribs (16 facets echoing the 16 masts) + 8 portal valley cuts
        const portalProximity = Math.pow(Math.max(0, Math.cos(4 * a)), 14);
        const valleyDip = portalProximity * (1.0 - t) * 4.2;
        const facetRipple = 0.28 * Math.sin(16 * a) * Math.sin(t * Math.PI);
        const y = Math.max(plazaY + 0.08, baseH - valleyDip + facetRipple);
        ring.push([r * ex * Math.cos(a), y, r * ez * Math.sin(a)]);
      }
      bermStations.push(ring);
    }
    addLoftSurface(mbBerm, bermStations, colBermDeep, {
      closedLoop: true,
      groundY: plazaY,
      aoStrength: 0.26,
      colorAt: (k, j) => {
        const band = (k + Math.floor(j / 5)) % 2 === 0;
        return band ? colBermBright : colBermDeep;
      },
    });

    // Panoramic 360-Degree Crater-Rim Concourse Deck at Y = 17.60 m (R = 59.5..68.0 m)
    const concourseSt = [
      [],
      [],
    ];
    for (let j = 0; j < SEGS; j++) {
      const a = (TAU * j) / SEGS;
      concourseSt[0].push([68.0 * ex * Math.cos(a), rimY, 68.0 * ez * Math.sin(a)]);
      concourseSt[1].push([58.5 * ex * Math.cos(a), rimY + 0.12, 58.5 * ez * Math.sin(a)]);
    }
    addLoftSurface(mbProm, concourseSt, colConcrete, { closedLoop: true, groundY: 15.0 });

    childNodes.push(scene.addNode({ name: "Volcanic_Crater_Earth_Berm", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Radial_Concrete_Entry_Portals (8 Sculpted Canyon Tunnels into Volcano)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Radial_Concrete_Entry_Portals");
    const mbPortal = grp.addPrimitive(matConcrete, "radial_canyon_concrete_wing_walls");
    const mbStair = grp.addPrimitive(matChivasCrimson, "portal_grand_entry_stairs");

    // 8 Monumental Sloped Concrete Canyon Portals cutting radially into the Volcano at 45-deg intervals!
    for (let p = 0; p < 8; p++) {
      const a = (TAU * p) / 8;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const yaw = -a + Math.PI * 0.5;
      const rMid = 81.5;
      const cx = rMid * ex * ca;
      const cz = rMid * ez * sa;

      // Twin battered architectural concrete canyon wing-walls framing the grand stair ramp
      const wx = -sa;
      const wz = ca;
      for (const side of [-1, 1]) {
        const wallX = cx + wx * (side * 5.2);
        const wallZ = cz + wz * (side * 5.2);
        mbPortal.addBox(wallX, plazaY + 5.8, wallZ, 1.15, 11.6, 25.0, colCloudWhite, {
          yaw,
          groundY: plazaY,
          aoStrength: 0.30,
        });
      }
      // Concrete portal lintel bridge carrying the upper crater-rim grass across the tunnel mouth!
      const lintelX = 72.5 * ex * ca;
      const lintelZ = 72.5 * ez * sa;
      mbPortal.addBox(lintelX, 13.8, lintelZ, 11.6, 2.2, 7.5, colConcrete, { yaw, groundY: 10.0 });

      // 10 Grand Stepped Stadium Entry Flights climbing through each Radial Canyon Portal
      for (let st = 0; st < 10; st++) {
        const t = st / 9;
        const rStep = 93.5 - t * 21.0;
        const sy = plazaY + 0.55 + t * 10.2;
        mbStair.addBox(
          rStep * ex * ca,
          sy * 0.5 + plazaY * 0.5,
          rStep * ez * sa,
          9.0,
          sy - plazaY,
          2.3,
          st % 2 === 0 ? colConcrete : colCrimson,
          { yaw, groundY: plazaY }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Radial_Concrete_Entry_Portals", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Inclined_Steel_Canopy_Masts (16 Raked Steel Masts & Stay Cables -> 51.5m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Inclined_Steel_Canopy_Masts");
    const mbMast = grp.addPrimitive(matStructuralSteel, "sixteen_inclined_steel_masts_and_cables");
    const mbBase = grp.addPrimitive(matConcrete, "mast_concrete_anchor_pedestals");

    // 16 Dramatic Outward/Inward Raked Cigar-Tapered Steel Masts around the Crater Rim + Tension Cables!
    const N_MASTS = 16;
    for (let m = 0; m < N_MASTS; m++) {
      const a = (TAU * m) / N_MASTS + TAU / (N_MASTS * 2);
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      // Concrete anchor pier embedded in crater rim (R = 71 m, Y = 15.5 m)
      const basePts = [71.5 * ex * ca, 15.2, 71.5 * ez * sa];
      // Mast peak rising cleanly to Y = 51.40 m!
      const peakPts = [66.0 * ex * ca, 51.40, 66.0 * ez * sa];
      // Outer ground backstay tie-down anchor block at volcano foot (R = 93 m, Y = 2.4 m)
      const anchorPts = [92.5 * ex * ca, 2.40, 92.5 * ez * sa];
      // Inner roof compression-ring pickup point (R = 39 m, Y = 39.2 m)
      const innerRingPts = [39.0 * ex * ca, 39.2, 39.0 * ez * sa];
      const outerRoofPts = [74.5 * ex * ca, 36.8, 74.5 * ez * sa];

      mbBase.addCylinder(basePts[0], 13.5, basePts[2], 1.45, 1.15, 2.4, 10, colConcrete, { groundY: 12.0 });
      mbBase.addBox(anchorPts[0], 1.6, anchorPts[2], 2.2, 1.8, 2.2, colConcrete, {
        yaw: -a,
        groundY: plazaY,
      });

      // Primary inclined tubular steel mast + V-strut outrigger arm supporting the floating cloud breezeway!
      mbMast.addTube([basePts, [(basePts[0] + peakPts[0]) * 0.5, 33.5, (basePts[2] + peakPts[2]) * 0.5], peakPts], 0.62, 10, colCloudWhite, {
        groundY: 15.0,
        aoStrength: 0.20,
      });
      // Diagonal steel V-props spanning the open 18m panoramic air gap between crater rim & floating cloud!
      const aPrev = a - 0.14;
      const aNext = a + 0.14;
      for (const aLeg of [aPrev, aNext]) {
        mbMast.addTube(
          [basePts, [63.5 * ex * Math.cos(aLeg), 36.2, 63.5 * ez * Math.sin(aLeg)]],
          0.32,
          7,
          colCharcoal,
          { groundY: 15.0 }
        );
      }

      // High-tensile steel suspension stay cables radiating from the 51.4m mast tip!
      mbMast.addTube([peakPts, innerRingPts], 0.09, 6, colCharcoal, { groundY: 35.0 });
      mbMast.addTube([peakPts, outerRoofPts], 0.09, 6, colCharcoal, { groundY: 35.0 });
      mbMast.addTube([peakPts, anchorPts], 0.085, 6, colCharcoal, { groundY: 2.4 });
    }

    childNodes.push(scene.addNode({ name: "Inclined_Steel_Canopy_Masts", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Floating_Cloud_Roof_Ring (Undulating White PTFE Tensile Cloud Canopy!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Floating_Cloud_Roof_Ring");
    const mbCloud = grp.addPrimitive(matPtfeCloud, "ptfe_tensile_cloud_membrane");
    const mbRing = grp.addPrimitive(matStructuralSteel, "inner_tension_catwalk_ring");

    // Sculpted Double-Curved Aerodynamic Toroidal Cloud Canopy hovering at Y = 35.0..44.2 m!
    // Features 16 tensile catenary ridge peaks aligned with the 16 masts and smooth valleys between!
    const N_RAD = 12;
    const N_AZ = 96;
    const rIn = 37.5;
    const rOut = 76.5;

    const upperCloud = [];
    const lowerCloud = [];
    for (let k = 0; k <= N_RAD; k++) {
      const u = k / N_RAD; // 0 = inner oculus, 1 = outer leading edge
      const r = rIn + (rOut - rIn) * u;
      // Aerodynamic airfoil thickness & camber across radial chord!
      const archCamber = 4.6 * Math.sin(u * Math.PI);
      const thickness = 2.4 * Math.sin(u * Math.PI);

      const rowUp = [];
      const rowLo = [];
      for (let j = 0; j < N_AZ; j++) {
        const a = (TAU * j) / N_AZ;
        // 16 tensile ridges peaking at mast azimuths
        const scallop = 1.65 * Math.sin(u * Math.PI) * (0.5 - 0.5 * Math.cos(16 * a));
        const baseElev = 38.2 - 1.6 * u + archCamber + scallop;
        rowUp.push([r * ex * Math.cos(a), baseElev + thickness * 0.5, r * ez * Math.sin(a)]);
        rowLo.push([r * ex * Math.cos(a), baseElev - thickness * 0.5, r * ez * Math.sin(a)]);
      }
      upperCloud.push(rowUp);
      lowerCloud.push(rowLo);
    }

    addLoftSurface(mbCloud, upperCloud, colCloudWhite, {
      closedLoop: true,
      groundY: 34.0,
      aoStrength: 0.14,
    });
    addLoftSurface(mbCloud, lowerCloud, shadeColor(colCloudWhite, 0.90), {
      closedLoop: true,
      flip: true,
      groundY: 34.0,
      aoStrength: 0.22,
    });

    // Inner Elliptical Steel Tension Compression Ring Tube framing the Stadium Sky Oculus
    const ringPts = [];
    for (let j = 0; j <= 64; j++) {
      const a = (TAU * j) / 64;
      ringPts.push([37.2 * ex * Math.cos(a), 38.0, 37.2 * ez * Math.sin(a)]);
    }
    mbRing.addTube(ringPts, 0.42, 8, colCharcoal, { groundY: 35.0 });

    childNodes.push(scene.addNode({ name: "Floating_Cloud_Roof_Ring", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Spiral_Concourse_Bridges (4 Sweeping Curved Volcano Access Ramps!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Spiral_Concourse_Bridges");
    const mbBridge = grp.addPrimitive(matConcrete, "spiral_concrete_concourse_bridges");
    const mbRail = grp.addPrimitive(matStructuralSteel, "bridge_columns_and_guardrails");

    // 4 Sweeping Curved Elevated Pedestrian Concourse Bridges wrapping smoothly up the Volcano Flanks!
    for (let b = 0; b < 4; b++) {
      const aStart = b * (Math.PI * 0.5) + 0.18;
      const aSweep = 0.58;
      const steps = 22;
      const deckSt = [];
      const outerRail = [];
      const innerRail = [];

      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const a = aStart + t * aSweep;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const rCenter = 98.0 - t * 29.5;
        const y = plazaY + 0.45 + t * (rimY - plazaY - 0.35);

        const rI = rCenter - 2.4;
        const rO = rCenter + 2.4;
        deckSt.push([
          [rI * ex * ca, y - 0.45, rI * ez * sa],
          [rO * ex * ca, y - 0.45, rO * ez * sa],
          [rO * ex * ca, y, rO * ez * sa],
          [rI * ex * ca, y, rI * ez * sa],
          [rI * ex * ca, y - 0.45, rI * ez * sa],
        ]);
        outerRail.push([rO * ex * ca, y + 1.05, rO * ez * sa]);
        innerRail.push([rI * ex * ca, y + 1.05, rI * ez * sa]);

        // Slender cylindrical steel support piers anchored cleanly into the berm below
        if (k > 1 && k < steps && k % 4 === 0) {
          mbRail.addCylinder(rCenter * ex * ca, plazaY + 0.5, rCenter * ez * sa, 0.38, 0.34, Math.max(1.0, y - 0.9), 8, colCharcoal, {
            groundY: plazaY,
          });
        }
      }
      addLoftSurface(mbBridge, deckSt, colCloudWhite, { groundY: plazaY, aoStrength: 0.22 });
      mbRail.addTube(outerRail, 0.08, 6, colCrimson, { groundY: plazaY });
      mbRail.addTube(innerRail, 0.08, 6, colCrimson, { groundY: plazaY });
    }

    childNodes.push(scene.addNode({ name: "Spiral_Concourse_Bridges", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Interior_Bowl_Upper_Tier (Chivas Rojiblanco Seating, VIP Suites & Pitch)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Bowl_Upper_Tier");
    const mbPitch = grp.addPrimitive(matVolcanoGrass, "emerald_football_pitch_turf");
    const mbSeats = grp.addPrimitive(matChivasCrimson, "chivas_rojiblanco_seating_tiers");
    const mbBowl = grp.addPrimitive(matConcrete, "pitch_lines_vomitories_and_goals");
    const mbVip = grp.addPrimitive(matVipGlass, "vip_palcos_glass_ring");

    const pitchY = 1.60;
    // Regulation-proportioned Emerald Football Pitch inside Crater Floor (64 x 92 m, striped mowing bands!)
    for (let m = -5; m <= 5; m++) {
      const bandCol = Math.abs(m) % 2 === 0 ? colBermBright : colBermDeep;
      mbPitch.addBox(0, pitchY, m * 8.2, 62.0, 0.16, 8.2, bandCol, { groundY: 1.4, aoStrength: 0.10 });
    }
    // Crisp white touchlines, halfway line, center circle, penalty boxes & twin goalposts!
    const pitchW = 54.0;
    const pitchL = 82.0;
    for (const sx of [-pitchW * 0.5, pitchW * 0.5]) {
      mbBowl.addBox(sx, pitchY + 0.10, 0, 0.24, 0.03, pitchL, colCloudWhite, { groundY: pitchY });
    }
    for (const sz of [-pitchL * 0.5, 0.0, pitchL * 0.5]) {
      mbBowl.addBox(0, pitchY + 0.10, sz, pitchW, 0.03, 0.24, colCloudWhite, { groundY: pitchY });
    }
    mbBowl.addRing(0, pitchY + 0.09, 0, 7.6, 7.9, 0.03, 28, colCloudWhite, { groundY: pitchY });
    for (const dir of [-1, 1]) {
      const gz = dir * (pitchL * 0.5);
      // Penalty box
      mbBowl.addBox(0, pitchY + 0.10, gz - dir * 13.0, 32.0, 0.03, 0.22, colCloudWhite, { groundY: pitchY });
      for (const px of [-16.0, 16.0]) {
        mbBowl.addBox(px, pitchY + 0.10, gz - dir * 6.5, 0.22, 0.03, 13.0, colCloudWhite, { groundY: pitchY });
      }
      // Goalposts & crossbar
      mbBowl.addTube(
        [[-3.66, pitchY, gz], [-3.66, pitchY + 2.44, gz], [3.66, pitchY + 2.44, gz], [3.66, pitchY, gz]],
        0.09,
        6,
        colCloudWhite,
        { groundY: pitchY }
      );
    }

    // Stepped Lower Seating Bowl (Y = 1.8 -> 13.5 m) + Double-Tier Glazed VIP Palcos Ring (Y = 13.5..17.5 m)
    // + Cantilevered Upper Tier Seating Bowl rising above Crater Rim (Y = 18.0 -> 30.5 m)!
    const SEGS = 64;
    const buildSteppedBowl = (r0, y0, r1, y1, nSteps) => {
      const st = [];
      for (let k = 0; k <= nSteps; k++) {
        const t0 = k / nSteps;
        const rTread = r0 + (r1 - r0) * t0;
        const yTread = y0 + (y1 - y0) * t0;
        const ringA = [];
        for (let j = 0; j < SEGS; j++) {
          const a = (TAU * j) / SEGS;
          ringA.push([rTread * ex * Math.cos(a), yTread, rTread * ez * Math.sin(a)]);
        }
        st.push(ringA);
        if (k < nSteps) {
          const yNext = y0 + (y1 - y0) * ((k + 1) / nSteps);
          const ringB = [];
          for (let j = 0; j < SEGS; j++) {
            const a = (TAU * j) / SEGS;
            ringB.push([rTread * ex * Math.cos(a), yNext, rTread * ez * Math.sin(a)]);
          }
          st.push(ringB);
        }
      }
      addLoftSurface(mbSeats, st, colCrimson, {
        closedLoop: true,
        flip: true,
        groundY: 2.0,
        aoStrength: 0.24,
        colorAt: (k, j) => {
          // Iconic Chivas Crimson & White mosaic pattern around the seating bowl!
          if (j % 8 === 0) return colConcrete; // radial aisle stairs
          return (Math.floor(k / 3) + Math.floor(j / 4)) % 4 === 0 ? colCloudWhite : colCrimson;
        },
      });
    };

    // Lower crater bowl (R = 35..54 m, Y = 2.0..13.4 m, 9 tiers)
    buildSteppedBowl(35.5, 2.0, 53.5, 13.4, 9);

    // Mid-Bowl 2-Level VIP Palcos / Luxury Suites Glazed Ribbon (R = 54..57.5 m, Y = 13.4..17.6 m)
    const vipSt = [[], []];
    for (let j = 0; j < SEGS; j++) {
      const a = (TAU * j) / SEGS;
      vipSt[0].push([54.2 * ex * Math.cos(a), 13.4, 54.2 * ez * Math.sin(a)]);
      vipSt[1].push([55.5 * ex * Math.cos(a), 17.6, 55.5 * ez * Math.sin(a)]);
    }
    addLoftSurface(mbVip, vipSt, colCharcoal, { closedLoop: true, flip: true, groundY: 13.0 });

    // Upper Grandstand Bowl hovering between Crater Rim and Floating Cloud (R = 56..68 m, Y = 19.2..30.6 m, 8 tiers)
    buildSteppedBowl(55.5, 19.2, 68.5, 30.6, 8);
    // Exterior curved concrete back-shell of upper bowl
    const backShell = [[], []];
    for (let j = 0; j < SEGS; j++) {
      const a = (TAU * j) / SEGS;
      backShell[0].push([68.8 * ex * Math.cos(a), 30.8, 68.8 * ez * Math.sin(a)]);
      backShell[1].push([56.5 * ex * Math.cos(a), 19.0, 56.5 * ez * Math.sin(a)]);
    }
    addLoftSurface(mbBowl, backShell, colCloudWhite, { closedLoop: true, flip: true, groundY: 18.0 });

    childNodes.push(scene.addNode({ name: "Interior_Bowl_Upper_Tier", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Perimeter_Floodlight_Crown (360-Deg Broadcast Lights & Glowing Frieze)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Floodlight_Crown");
    const mbHousing = grp.addPrimitive(matStructuralSteel, "floodlight_gantry_housings");
    const mbGlow = grp.addPrimitive(matFloodlightGlow, "broadcast_led_floodlights_and_frieze");

    // 48 High-Output Broadcast Stadium LED Floodlight Banks mounted around the Inner Cloud Oculus Catwalk!
    for (let f = 0; f < 48; f++) {
      const a = (TAU * f) / 48;
      const fx = 37.2 * ex * Math.cos(a);
      const fz = 37.2 * ez * Math.sin(a);
      const yaw = -a + Math.PI * 0.5;
      mbHousing.addBox(fx, 37.45, fz, 2.35, 0.72, 0.52, colCharcoal, { yaw, groundY: 36.0 });
      mbGlow.addBox(36.7 * ex * Math.cos(a), 37.38, 36.7 * ez * Math.sin(a), 2.10, 0.54, 0.24, colAmber, {
        yaw,
        groundY: 36.0,
        aoStrength: 0.02,
      });
    }

    // Illuminated 360-Degree Panoramic Crater-Rim Frieze Ribbon & 16 Mast-Crown Beacon Finials!
    const friezePts = [];
    for (let j = 0; j <= 64; j++) {
      const a = (TAU * j) / 64;
      friezePts.push([60.5 * ex * Math.cos(a), 18.45, 60.5 * ez * Math.sin(a)]);
    }
    mbGlow.addTube(friezePts, 0.30, 6, colAmber, { groundY: 17.5, aoStrength: 0.02 });

    for (let m = 0; m < 16; m++) {
      const a = (TAU * m) / 16 + TAU / 32;
      mbGlow.addSphere(66.0 * ex * Math.cos(a), 51.45, 66.0 * ez * Math.sin(a), 0.35, 0.25, 0.35, 5, 8, colAmber, {
        groundY: 50.0,
        aoStrength: 0.02,
      });
    }

    // 28 Perimeter Esplanade Light Poles illuminating the Approach Walkways
    for (let p = 0; p < 28; p++) {
      const a = (TAU * p) / 28;
      const lx = 97.0 * ex * Math.cos(a);
      const lz = 97.0 * ez * Math.sin(a);
      mbHousing.addCylinder(lx, plazaY, lz, 0.22, 0.14, 7.8, 7, colCharcoal, { groundY: plazaY });
      mbGlow.addSphere(lx, plazaY + 8.0, lz, 0.36, 0.24, 0.36, 5, 8, colAmber, {
        groundY: 7.0,
        aoStrength: 0.03,
      });
    }

    childNodes.push(scene.addNode({ name: "Perimeter_Floodlight_Crown", mesh: grp.index }));
  }

  // Root assembly node
  scene.addNode({
    name: "AkronGeometrico_Root",
    children: childNodes,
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
    author: AUTHOR_ALIAS,
    glbFile: entry.glbFile,
    builderScript: BUILDER_NAME,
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
