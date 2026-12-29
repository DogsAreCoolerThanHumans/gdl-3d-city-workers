#!/usr/bin/env node
/**
 * Wave-3 Landmark Shard Builder: L42 — Faro de Guadalajara Mirador y Pabellon Escultorico
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Contributor: agyr
 *
 * Architectural scope (46 x 44 x 46 m, centered at XZ = 0,0, grounded at Y = 0.000 m):
 *   - Volcanic_Cliff_Amphitheater: 46 x 46 m Barranca de Huentitan volcanic basalt rim base
 *     seated at Y = 0.000 m, sculpted cliff terrain relief, and 7-tier semicircular stone
 *     amphitheater overlooking the canyon rim.
 *   - Cultural_Gallery_Base_Pavilion: Circular dodecagonal ivory-concrete & corten cultural
 *     exhibition pavilion (Y = 3.20 -> 8.60 m) with 12 radial portal fins and roof promenade.
 *   - Tapering_Fluted_Beacon_Shaft: 24-flute hyperbolic tapering lighthouse tower rising from
 *     Y = 8.60 m to Y = 35.60 m with 12 sculptural orange-corten ribs and glowing stair slots.
 *   - Spiral_Observation_Deck: Sweeping 540-degree cantilevered helical exterior ramp ascending
 *     around the beacon shaft up to the 360-degree panoramic sky-deck at Y = 33.60 m.
 *   - Warm_Amber_Lantern_Crown: Concentric Fresnel-inspired warm amber optical prism rings,
 *     diagrid steel lantern cage, faceted dome, and beacon mast reaching Y = 43.65 m.
 *   - Cantilevered_Lookout_Balcony: Dramatic V-prow canyon skywalk projecting over the volcanic
 *     amphitheater on twin tapered corten box-girder trusses with viewing oculus.
 *   - Steel_Guardrails_And_Stairs: Continuous helical ramp handrails, sky-deck perimeter rails,
 *     and twin ceremonial exterior stairways linking all levels.
 *   - Agave_And_Stone_Terraces: Stepped volcanic-basalt dry-stacked retaining walls, boulders,
 *     and 26 sculpted Jalisco agave rosettes with tall flowering quiote stalks.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueRaw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueRaw.shards || []).find((s) => s.id === "L42");
if (!entry) {
  throw new Error("Shard L42 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Vertex-shared indexed 3D relief grid (~0.52 vertices/tri).
 */
function addReliefGrid(mb, x0, x1, z0, z1, nx, nz, evalFn) {
  const start = mb.vertexCount;
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const heights = new Float32Array((nx + 1) * (nz + 1));
  const colors = new Array((nx + 1) * (nz + 1));

  for (let iz = 0; iz <= nz; iz++) {
    const z = z0 + iz * dz;
    for (let ix = 0; ix <= nx; ix++) {
      const x = x0 + ix * dx;
      const sample = evalFn(x, z, ix, iz);
      const idx = iz * (nx + 1) + ix;
      heights[idx] = sample.y;
      colors[idx] = sample.rgba;
    }
  }

  for (let iz = 0; iz <= nz; iz++) {
    const z = z0 + iz * dz;
    for (let ix = 0; ix <= nx; ix++) {
      const x = x0 + ix * dx;
      const idx = iz * (nx + 1) + ix;
      const y = heights[idx];
      const hL = heights[iz * (nx + 1) + Math.max(0, ix - 1)];
      const hR = heights[iz * (nx + 1) + Math.min(nx, ix + 1)];
      const hD = heights[Math.max(0, iz - 1) * (nx + 1) + ix];
      const hU = heights[Math.min(nz, iz + 1) * (nx + 1) + ix];
      const spanX = (Math.min(nx, ix + 1) - Math.max(0, ix - 1)) * dx || 1;
      const spanZ = (Math.min(nz, iz + 1) - Math.max(0, iz - 1)) * dz || 1;
      const nrmX = -(hR - hL) / spanX;
      const nrmZ = -(hU - hD) / spanZ;
      mb.addVertex(x, y, z, nrmX, 1.0, nrmZ, x * 0.3, z * 0.3, colors[idx]);
    }
  }

  const stride = nx + 1;
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = start + iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      mb.addQuad(a, c, d, b);
    }
  }
}

/**
 * Vertex-shared 3D helical cantilevered ramp slab spiraling around Y axis from y0 to y1.
 */
function addHelicalRampSlab(mb, y0, y1, rInnerFn, rOuterFn, a0, a1, thickness, steps, colTop, colSide, colSoffit) {
  const topStart = mb.vertexCount;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = a0 + (a1 - a0) * t;
    const y = y0 + (y1 - y0) * t;
    const rIn = rInnerFn(t);
    const rOut = rOuterFn(t);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Top inner & outer
    mb.addVertex(rIn * ca, y, rIn * sa, 0, 1, 0, 0, t * 18, colTop);
    mb.addVertex(rOut * ca, y, rOut * sa, 0, 1, 0, 1, t * 18, colTop);
  }
  for (let i = 0; i < steps; i++) {
    const k = topStart + i * 2;
    mb.addQuad(k, k + 2, k + 3, k + 1);
  }

  // Soffit underside
  const botStart = mb.vertexCount;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = a0 + (a1 - a0) * t;
    const y = y0 + (y1 - y0) * t - thickness;
    const rIn = rInnerFn(t);
    const rOut = rOuterFn(t);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    mb.addVertex(rIn * ca, y, rIn * sa, 0, -1, 0, 0, t * 18, colSoffit);
    mb.addVertex(rOut * ca, y, rOut * sa, 0, -1, 0, 1, t * 18, colSoffit);
  }
  for (let i = 0; i < steps; i++) {
    const k = botStart + i * 2;
    mb.addQuad(k, k + 1, k + 3, k + 2);
  }

  // Outer fascia edge ribbon
  const sideStart = mb.vertexCount;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = a0 + (a1 - a0) * t;
    const y = y0 + (y1 - y0) * t;
    const rOut = rOuterFn(t);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    mb.addVertex(rOut * ca, y, rOut * sa, ca, 0, sa, 0, t * 18, colSide);
    mb.addVertex(rOut * ca, y - thickness, rOut * sa, ca, 0, sa, 1, t * 18, colSide);
  }
  for (let i = 0; i < steps; i++) {
    const k = sideStart + i * 2;
    mb.addQuad(k, k + 2, k + 3, k + 1);
  }
}

/**
 * Sculpted Barranca de Huentitan Agave rosette with optional tall flowering quiote stalk.
 */
function addBarrancaAgave(mbPlant, mbStalk, cx, y0, cz, radius, height, hasQuiote, colAgave, colStalk, colBloom) {
  const rings = [
    { count: 10, pitch: 0.28, len: 1.0, w: 0.095 },
    { count: 8, pitch: 0.62, len: 0.88, w: 0.082 },
    { count: 5, pitch: 1.05, len: 0.72, w: 0.068 },
  ];
  for (let r = 0; r < rings.length; r++) {
    const rg = rings[r];
    for (let i = 0; i < rg.count; i++) {
      const a = (TAU * i) / rg.count + r * 0.42;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const pts = [];
      for (let s = 0; s <= 4; s++) {
        const t = s / 4;
        const reach = radius * rg.len * t * Math.cos(rg.pitch * 0.55);
        const by = y0 + height * rg.len * Math.sin(rg.pitch + 0.26) * Math.pow(t, 0.82) - 0.06 * t * t;
        pts.push([cx + ca * reach, by, cz + sa * reach]);
      }
      mbPlant.addTube(pts, rg.w * (1 - r * 0.14), 4, shadeColor(colAgave, 0.88 + 0.09 * r), {
        groundY: y0,
      });
    }
  }
  if (hasQuiote) {
    mbStalk.addCylinder(cx, y0 + 0.2, cz, 0.065, 0.032, 3.4, 6, colStalk, { groundY: y0 });
    for (let b = 0; b < 5; b++) {
      const by = y0 + 2.3 + b * 0.28;
      const ba = b * 1.4;
      const bx = cx + 0.28 * Math.cos(ba);
      const bz = cz + 0.28 * Math.sin(ba);
      mbStalk.addTube([[cx, by - 0.08, cz], [bx, by, bz]], 0.018, 4, colStalk, { groundY: y0 });
      mbPlant.addSphere(bx, by + 0.04, bz, 0.18, 0.09, 0.18, 4, 6, colBloom, { groundY: y0 });
    }
  }
}

function buildL42() {
  const scene = new GltfSceneBuilder("L42_Faro_De_Guadalajara_Mirador");

  // Warm Zero-Blue Sculptural Beacon Materials
  const matIvoryConcrete = scene.addMaterial("Concreto_Escultorico_Marfil", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matVolcanicBasalt = scene.addMaterial("Basalto_Volcanico_Barranca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.90,
  });
  const matCortenOrange = scene.addMaterial("Acero_Corten_Y_Naranja_Faro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.48,
    roughnessFactor: 0.42,
  });
  const matDarkSteel = scene.addMaterial("Acero_Estructural_Mirador", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matXeriscape = scene.addMaterial("Agave_Barranca_Huentitan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matFresnelBeacon = scene.addMaterial("Faro_Fresnel_Ambar_Calido", {
    baseColorFactor: [1, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.58, 0.14],
  });

  // Palette from WORK_QUEUE.json: ["#E8E2D6", "#FF6B00", "#D8914E", "#4A4540", "#2D6A4F", "#FFB74D"]
  const colIvory = hexToLinear("#E8E2D6");
  const colIvoryWarm = hexToLinear("#D9CFC0");
  const colBeaconOrange = hexToLinear("#FF6B00");
  const colCorten = hexToLinear("#D8914E");
  const colCortenDeep = hexToLinear("#A86832");
  const colBasalt = hexToLinear("#4A4540");
  const colBasaltDeep = hexToLinear("#36322E");
  const colAgave = hexToLinear("#2D6A4F");
  const colAgaveBright = hexToLinear("#3C7D5E");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Helper returning tower radius at height Y in [8.6, 35.8]
  const towerRadiusAt = (y) => {
    const t = Math.max(0, Math.min(1, (y - 8.60) / 27.20));
    return 5.35 - 2.05 * Math.pow(t, 0.78);
  };

  // =========================================================================
  // 1. Volcanic_Cliff_Amphitheater (46 x 46 m Barranca rim base + 7-tier stone amphitheater)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Volcanic_Cliff_Amphitheater");
    const mbRock = grp.addPrimitive(matVolcanicBasalt, "volcanic_cliff_base_and_amphitheater_tiers");
    const mbStone = grp.addPrimitive(matIvoryConcrete, "amphitheater_cantera_seat_copings");
    const mbGlow = grp.addPrimitive(matFresnelBeacon, "amphitheater_step_uplights");

    // Grounded 46.0 x 46.0 m volcanic rock base slab strictly seated at Y = 0.000 m (X in [-23,+23], Z in [-23,+23])
    mbRock.addBox(0, 0.08, 0, 46.0, 0.16, 46.0, colBasaltDeep, { groundY: 0.0, aoStrength: 0.22 });

    // Sculpted Barranca de Huentitan volcanic rim terrain relief rising toward the central promontory
    addReliefGrid(mbRock, -22.8, 22.8, -22.8, 22.8, 48, 48, (x, z, ix, iz) => {
      const rCenter = Math.hypot(x, z + 3.0);
      // Tower promontory plateau around (0, -3.0), sloping down toward the +Z canyon rim amphitheater
      let h = 3.04;
      if (rCenter > 13.0) {
        const drop = Math.min(1.0, (rCenter - 13.0) / 11.5);
        h = 3.04 * (1.0 - 0.88 * Math.pow(drop, 1.15));
      }
      // Carve amphitheater bowl on +Z canyon overlook side (z > 4.0, |x| < 12.0)
      const rAmp = Math.hypot(x, z - 15.5);
      if (z > 3.0 && rAmp < 11.8) {
        h = Math.min(h, 0.22 + 0.24 * Math.max(0, (rAmp - 4.2)));
      }
      const crag = 0.07 * Math.sin(ix * 0.9) * Math.cos(iz * 1.1);
      const y = Math.max(0.16, h + (rCenter > 12.8 ? crag : 0.0));
      const base = rCenter <= 13.2 ? colIvoryWarm : ((ix + iz) % 3 === 0 ? colBasalt : colBasaltDeep);
      return { y, rgba: shadeColor(base, 0.93 + 0.10 * ((ix * 5 + iz * 3) % 4) * 0.3) };
    });

    // Circular focal performance stage at (0, 0.24, +15.5) + 7 semicircular stepped stone amphitheater tiers!
    const ampZ = 15.5;
    mbStone.addCylinder(0, 0.16, ampZ, 4.10, 4.15, 0.16, 28, colCorten, { groundY: 0.16 });
    mbGlow.addRing(0, 0.32, ampZ, 3.65, 3.85, 0.03, 24, colAmber, { groundY: 0.3, aoStrength: 0.04 });

    for (let tier = 0; tier < 7; tier++) {
      const rIn = 4.35 + tier * 1.05;
      const rOut = rIn + 0.98;
      const ty = 0.32 + tier * 0.39;
      const segs = 20;
      // Semicircular arc facing +Z canyon (angles PI to 2*PI around ampZ -> curving back toward tower!)
      for (let s = 0; s < segs; s++) {
        const a0 = Math.PI + (Math.PI * s) / segs;
        const a1 = Math.PI + (Math.PI * (s + 1)) / segs;
        const am = (a0 + a1) * 0.5;
        const arcW = (rOut + rIn) * 0.5 * (Math.PI / segs) + 0.05;
        const cx = ((rIn + rOut) * 0.5) * Math.cos(am);
        const cz = ampZ + ((rIn + rOut) * 0.5) * Math.sin(am);
        mbRock.addBox(cx, ty * 0.5 + 0.08, cz, 1.02, ty - 0.16, arcW, colBasalt, {
          yaw: -am,
          groundY: 0.16,
          aoStrength: 0.32,
        });
        mbStone.addBox(cx, ty + 0.04, cz, 1.08, 0.08, arcW + 0.02, tier % 2 === 0 ? colIvory : colCorten, {
          yaw: -am,
          groundY: 0.3,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Volcanic_Cliff_Amphitheater", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Cultural_Gallery_Base_Pavilion (Circular dodecagonal gallery podium Y = 3.04 -> 8.60 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cultural_Gallery_Base_Pavilion");
    const mbPav = grp.addPrimitive(matIvoryConcrete, "cultural_gallery_drum_and_radial_fins");
    const mbTrim = grp.addPrimitive(matCortenOrange, "gallery_corten_fascias_and_portal");
    const mbGlow = grp.addPrimitive(matFresnelBeacon, "gallery_warm_exhibition_windows");

    const cz = -3.0;
    const y0 = 3.04;
    const pavH = 5.56; // Top terrace at Y = 8.60 m

    // Stepped circular podium & main glazed/ivory gallery drum
    mbPav.addCylinder(0, y0, cz, 12.2, 11.8, 0.48, 24, colIvoryWarm, { groundY: y0 });
    mbPav.addCylinder(0, y0 + 0.48, cz, 10.4, 10.4, pavH - 0.84, 24, colIvory, {
      rings: 2,
      groundY: y0,
      aoStrength: 0.32,
    });
    // Warm amber exhibition clerestory window band around the gallery drum
    mbGlow.addCylinder(0, y0 + 1.35, cz, 10.48, 10.48, 2.55, 24, shadeColor(colAmber, 0.78), {
      capTop: false,
      capBottom: false,
      groundY: y0 + 1.0,
      aoStrength: 0.06,
    });

    // 12 Sculptural Radial Concrete & Corten Portal Buttress Fins framing the gallery bays
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      const fx = 10.65 * Math.cos(a);
      const fz = cz + 10.65 * Math.sin(a);
      mbPav.addBox(fx, y0 + pavH * 0.5, fz, 2.10, pavH - 0.20, 0.52, colIvory, {
        yaw: -a,
        groundY: y0,
        aoStrength: 0.30,
      });
      mbTrim.addBox(
        11.62 * Math.cos(a),
        y0 + pavH * 0.5,
        cz + 11.62 * Math.sin(a),
        0.24,
        pavH - 0.50,
        0.32,
        k % 2 === 0 ? colBeaconOrange : colCorten,
        { yaw: -a, groundY: y0 }
      );
    }

    // Coffered Circular Gallery Roof Promenade Deck at Y = 8.60 m
    mbPav.addLathe(
      0, 8.20, cz,
      [
        [10.4, 0.00],
        [11.9, 0.18],
        [12.1, 0.40],
        [0.0, 0.40],
      ],
      32,
      colIvory,
      { groundY: 7.5 }
    );
    mbTrim.addRing(0, 8.60, cz, 9.2, 9.8, 0.04, 32, colCorten, { groundY: 8.5 });

    childNodes.push(scene.addNode({ name: "Cultural_Gallery_Base_Pavilion", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Tapering_Fluted_Beacon_Shaft (24-flute tapering tower Y = 8.60 -> 35.60 m + corten ribs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Tapering_Fluted_Beacon_Shaft");
    const mbShaft = grp.addPrimitive(matIvoryConcrete, "fluted_tapering_lighthouse_shaft");
    const mbRibs = grp.addPrimitive(matCortenOrange, "sculptural_vertical_corten_orange_ribs");
    const mbSlot = grp.addPrimitive(matFresnelBeacon, "vertical_stairwell_amber_light_slots");

    const cz = -3.0;
    const yBase = 8.60;
    const shaftH = 27.00; // Y = 8.60 -> 35.60 m

    // Molded circular tower collar base on the gallery roof deck
    mbShaft.addLathe(
      0, yBase, cz,
      [
        [6.15, 0.00],
        [6.05, 0.42],
        [5.55, 0.78],
        [5.38, 1.10],
      ],
      32,
      colIvoryWarm,
      { groundY: yBase, aoStrength: 0.30 }
    );

    // 24-flute hyperbolic tapering lighthouse shaft with crisp flute cavity AO!
    mbShaft.addCylinder(0, yBase + 1.05, cz, 5.35, 3.30, shaftH - 1.05, 48, colIvory, {
      flutes: 24,
      fluteDepth: 0.075,
      rings: 14,
      entasis: -0.18,
      groundY: yBase,
      aoStrength: 0.30,
    });

    // 12 Sculptural Tapered Vertical Corten-Orange Fins & Glowing Stairwell Light Slots
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ribPts = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const y = yBase + 1.1 + (shaftH - 2.2) * t;
        const rad = towerRadiusAt(y) + 0.16;
        ribPts.push([rad * ca, y, cz + rad * sa]);
      }
      mbRibs.addTube(ribPts, 0.13, 6, k % 3 === 0 ? colBeaconOrange : colCorten, { groundY: yBase });

      // Recessed glowing vertical stairwell slit windows on the 4 cardinal axes
      if (k % 3 === 0) {
        for (let w = 0; w < 5; w++) {
          const wy = yBase + 4.2 + w * 4.5;
          const wr = towerRadiusAt(wy) + 0.02;
          mbSlot.addBox(wr * ca, wy, cz + wr * sa, 0.12, 2.4, 0.22, colAmber, {
            yaw: -a,
            groundY: wy - 1.0,
            aoStrength: 0.04,
          });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Tapering_Fluted_Beacon_Shaft", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Spiral_Observation_Deck (540-deg cantilevered helical ramp + Y = 33.6 m panoramic sky-deck)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Spiral_Observation_Deck");
    const mbDeck = grp.addPrimitive(matIvoryConcrete, "helical_ramp_and_upper_sky_deck");
    const mbOutrigger = grp.addPrimitive(matDarkSteel, "cantilevered_radial_ramp_outriggers");
    const mbAccent = grp.addPrimitive(matCortenOrange, "sky_deck_fascia_and_viewfinders");

    const cz = -3.0;
    const rampY0 = 8.65;
    const rampY1 = 33.60;
    const rampA0 = Math.PI * 0.5;
    const rampA1 = rampA0 + TAU * 1.5; // 540-degree dramatic exterior spiral climb!

    // Translate local ramp coordinates around tower center (0, Y, cz) by wrapping a temporary mesh shift or direct helper:
    // Build helical ramp directly centered at (0, Y, cz)
    {
      const steps = 96;
      const thickness = 0.34;
      const rInFn = (t) => towerRadiusAt(rampY0 + (rampY1 - rampY0) * t) - 0.05;
      const rOutFn = (t) => rInFn(t) + 1.95;

      const topStart = mbDeck.vertexCount;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = rampA0 + (rampA1 - rampA0) * t;
        const y = rampY0 + (rampY1 - rampY0) * t;
        const rIn = rInFn(t);
        const rOut = rOutFn(t);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        mbDeck.addVertex(rIn * ca, y, cz + rIn * sa, 0, 1, 0, 0, t * 24, colIvory);
        mbDeck.addVertex(rOut * ca, y, cz + rOut * sa, 0, 1, 0, 1, t * 24, colIvoryWarm);
      }
      for (let i = 0; i < steps; i++) {
        const k = topStart + i * 2;
        mbDeck.addQuad(k, k + 2, k + 3, k + 1);
      }

      const botStart = mbDeck.vertexCount;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = rampA0 + (rampA1 - rampA0) * t;
        const y = rampY0 + (rampY1 - rampY0) * t - thickness;
        const rIn = rInFn(t);
        const rOut = rOutFn(t);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        mbDeck.addVertex(rIn * ca, y, cz + rIn * sa, 0, -1, 0, 0, t * 24, shadeColor(colIvoryWarm, 0.78));
        mbDeck.addVertex(rOut * ca, y, cz + rOut * sa, 0, -1, 0, 1, t * 24, shadeColor(colIvoryWarm, 0.78));
      }
      for (let i = 0; i < steps; i++) {
        const k = botStart + i * 2;
        mbDeck.addQuad(k, k + 1, k + 3, k + 2);
      }

      const sideStart = mbAccent.vertexCount;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = rampA0 + (rampA1 - rampA0) * t;
        const y = rampY0 + (rampY1 - rampY0) * t;
        const rOut = rOutFn(t);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        mbAccent.addVertex(rOut * ca, y, cz + rOut * sa, ca, 0, sa, 0, t * 24, colCorten);
        mbAccent.addVertex(rOut * ca, y - thickness, cz + rOut * sa, ca, 0, sa, 1, t * 24, colCortenDeep);
      }
      for (let i = 0; i < steps; i++) {
        const k = sideStart + i * 2;
        mbAccent.addQuad(k, k + 2, k + 3, k + 1);
      }

      // 36 Radial Cantilevered Steel Outrigger Struts bracing the helical ramp into the tower shaft
      for (let b = 1; b < 36; b++) {
        const t = b / 36;
        const a = rampA0 + (rampA1 - rampA0) * t;
        const y = rampY0 + (rampY1 - rampY0) * t;
        const rIn = rInFn(t);
        const rOut = rOutFn(t) - 0.12;
        mbOutrigger.addTube(
          [
            [rIn * Math.cos(a), y - 1.15, cz + rIn * Math.sin(a)],
            [rOut * Math.cos(a), y - 0.28, cz + rOut * Math.sin(a)],
          ],
          0.08,
          5,
          colBasaltDeep,
          { groundY: y - 2.0 }
        );
      }
    }

    // 360-Degree Cantilevered Panoramic Observation Sky-Deck at Y = 33.60 m (r = 7.40 m)
    mbDeck.addLathe(
      0, 32.85, cz,
      [
        [3.42, 0.00],
        [5.80, 0.42],
        [7.45, 0.62],
        [7.45, 0.85],
        [3.32, 0.85],
      ],
      36,
      colIvory,
      { groundY: 32.0 }
    );
    mbAccent.addRing(0, 33.48, cz, 7.38, 7.54, 0.26, 36, colBeaconOrange, { groundY: 33.0 });

    // 6 Panoramic Coin-Operated Canyon Binocular Viewfinders around the Sky-Deck
    for (let v = 0; v < 6; v++) {
      const a = (TAU * v) / 6;
      const vx = 6.55 * Math.cos(a);
      const vz = cz + 6.55 * Math.sin(a);
      mbOutrigger.addCylinder(vx, 33.70, vz, 0.11, 0.07, 1.32, 8, colBasaltDeep, { groundY: 33.7 });
      mbAccent.addBox(vx, 35.06, vz, 0.36, 0.16, 0.22, colBeaconOrange, { yaw: -a, groundY: 33.7 });
    }

    childNodes.push(scene.addNode({ name: "Spiral_Observation_Deck", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Warm_Amber_Lantern_Crown (Fresnel optical rings + diagrid cage + dome Y = 35.4 -> 43.65 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lantern_Crown");
    const mbGlow = grp.addPrimitive(matFresnelBeacon, "fresnel_warm_amber_beacon_lens_drum");
    const mbCage = grp.addPrimitive(matDarkSteel, "diagrid_lantern_mullions_and_spire");
    const mbDome = grp.addPrimitive(matCortenOrange, "aerodynamic_corten_beacon_cupola");

    const cz = -3.0;

    // Sculpted upper lantern service gallery & cornice ring (Y = 35.40 -> 36.10 m)
    mbDome.addLathe(
      0, 35.40, cz,
      [
        [3.30, 0.00],
        [4.25, 0.36],
        [4.32, 0.70],
        [3.10, 0.70],
      ],
      32,
      colCorten,
      { groundY: 35.0 }
    );

    // Concentric Fresnel-Inspired Stepped Optical Warm-Amber Glass Beacon Core (Y = 36.10 -> 39.85 m)
    mbGlow.addCylinder(0, 36.10, cz, 2.75, 2.75, 3.75, 24, colAmber, {
      rings: 3,
      groundY: 36.0,
      aoStrength: 0.02,
    });
    for (let f = 0; f < 5; f++) {
      const fy = 36.45 + f * 0.68;
      const rLens = 2.95 + (2 - Math.abs(2 - f)) * 0.14;
      mbGlow.addRing(0, fy, cz, 2.72, rLens, 0.24, 24, f === 2 ? colBeaconOrange : colAmber, {
        groundY: 36.0,
        aoStrength: 0.02,
      });
    }

    // 12 Helical Diagrid Dark-Steel Lantern Mullions enveloping the Fresnel lens drum
    for (let m = 0; m < 12; m++) {
      const a0 = (TAU * m) / 12;
      for (const twist of [-1, 1]) {
        const pts = [];
        for (let s = 0; s <= 6; s++) {
          const t = s / 6;
          const a = a0 + twist * (TAU / 12) * t;
          pts.push([3.32 * Math.cos(a), 36.10 + 3.78 * t, cz + 3.32 * Math.sin(a)]);
        }
        mbCage.addTube(pts, 0.055, 5, colBasaltDeep, { groundY: 36.0 });
      }
    }

    // Faceted Copper-Corten Aerodynamic Lighthouse Cupola + Aviation Beacon Spire reaching Y = 43.65 m!
    mbDome.addLathe(
      0, 39.85, cz,
      [
        [3.85, 0.00],
        [3.72, 0.22],
        [2.95, 0.92],
        [1.75, 1.56],
        [0.65, 1.92],
        [0.24, 2.05],
      ],
      24,
      colBeaconOrange,
      { groundY: 39.5 }
    );
    mbCage.addCylinder(0, 41.90, cz, 0.14, 0.04, 1.55, 8, colBasaltDeep, { groundY: 41.5 });
    mbGlow.addSphere(0, 43.52, cz, 0.14, 0.14, 0.14, 6, 8, colBeaconOrange, { groundY: 43.0, aoStrength: 0.02 });

    childNodes.push(scene.addNode({ name: "Warm_Amber_Lantern_Crown", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cantilevered_Lookout_Balcony (Dramatic V-prow Barranca skywalk projecting to Z = +21.6 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cantilevered_Lookout_Balcony");
    const mbTruss = grp.addPrimitive(matCortenOrange, "cantilevered_v_prow_corten_girders");
    const mbDeck = grp.addPrimitive(matIvoryConcrete, "skywalk_deck_and_viewing_oculus");
    const mbOculus = grp.addPrimitive(matFresnelBeacon, "skywalk_amber_canyon_oculus_ring");

    // Projects southward (+Z) from gallery terrace edge (Z = +8.8 m) out to Z = +21.4 m at Y = 8.60 m!
    const zStart = 8.4;
    const zTip = 21.2;

    // Tapered V-plan concrete & timber lookout deck + glowing canyon floor oculus near the prow!
    const segsZ = 10;
    for (let i = 0; i < segsZ; i++) {
      const t0 = i / segsZ;
      const t1 = (i + 1) / segsZ;
      const zm = zStart + (zTip - zStart) * ((t0 + t1) * 0.5);
      const dz = (zTip - zStart) / segsZ + 0.04;
      const w = 6.8 * (1.0 - 0.62 * ((t0 + t1) * 0.5));
      mbDeck.addBox(0, 8.48, zm, w, 0.24, dz, i % 2 === 0 ? colIvory : colIvoryWarm, {
        groundY: 7.5,
        aoStrength: 0.24,
      });
    }

    // Twin deep tapered Corten-Orange cantilevered box-girder trusses beneath the V-prow skywalk
    for (const side of [-1, 1]) {
      const upperChord = [[side * 3.1, 8.36, zStart], [side * 1.15, 8.36, zTip - 0.3]];
      const lowerChord = [[side * 3.3, 5.45, zStart - 0.4], [side * 1.15, 7.92, zTip - 0.3]];
      mbTruss.addTube(upperChord, 0.22, 6, colCorten, { groundY: 5.0 });
      mbTruss.addTube(lowerChord, 0.24, 6, colBeaconOrange, { groundY: 5.0 });
      for (let d = 0; d <= 6; d++) {
        const t = d / 6;
        const ux = side * (3.1 - 1.95 * t);
        const uz = zStart + (zTip - 0.3 - zStart) * t;
        const ly = 5.45 + (7.92 - 5.45) * t;
        mbTruss.addTube([[ux, 8.36, uz], [ux, ly, uz]], 0.12, 5, colCortenDeep, { groundY: 5.0 });
      }
    }

    // Canyon abyss viewing oculus & warm evening safety ring near the skywalk tip (Z = +18.2)
    mbDeck.addRing(0, 8.60, 18.2, 0.85, 1.28, 0.10, 20, colCorten, { groundY: 8.5 });
    mbOculus.addCylinder(0, 8.56, 18.2, 0.85, 0.85, 0.08, 20, shadeColor(colAmber, 0.82), {
      groundY: 8.5,
      aoStrength: 0.04,
    });

    childNodes.push(scene.addNode({ name: "Cantilevered_Lookout_Balcony", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Steel_Guardrails_And_Stairs (Helical ramp rails, sky-deck rails & exterior grand stairs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Steel_Guardrails_And_Stairs");
    const mbSteel = grp.addPrimitive(matDarkSteel, "spiral_guardrails_posts_and_stairs");
    const mbTread = grp.addPrimitive(matIvoryConcrete, "ceremonial_exterior_stair_treads");

    const cz = -3.0;
    const rampY0 = 8.65;
    const rampY1 = 33.60;
    const rampA0 = Math.PI * 0.5;
    const rampA1 = rampA0 + TAU * 1.5;

    // Continuous 540-degree helical top & mid handrails + 54 vertical guardrail stanchions
    for (const hOff of [0.52, 1.08]) {
      const railPts = [];
      for (let i = 0; i <= 90; i++) {
        const t = i / 90;
        const a = rampA0 + (rampA1 - rampA0) * t;
        const y = rampY0 + (rampY1 - rampY0) * t + hOff;
        const r = towerRadiusAt(y - hOff) + 1.84;
        railPts.push([r * Math.cos(a), y, cz + r * Math.sin(a)]);
      }
      mbSteel.addTube(railPts, hOff > 0.9 ? 0.042 : 0.024, 5, colBasaltDeep, { groundY: 8.5 });
    }
    for (let p = 0; p <= 54; p++) {
      const t = p / 54;
      const a = rampA0 + (rampA1 - rampA0) * t;
      const y = rampY0 + (rampY1 - rampY0) * t;
      const r = towerRadiusAt(y) + 1.84;
      mbSteel.addCylinder(r * Math.cos(a), y, cz + r * Math.sin(a), 0.032, 0.032, 1.10, 5, colBasaltDeep, {
        capTop: false,
        capBottom: false,
        groundY: y,
      });
    }

    // 360-Degree Panoramic Sky-Deck Guardrail Ring at Y = 33.70 -> 34.82 m (r = 7.36 m)
    for (const ry of [34.25, 34.80]) {
      const ringPts = [];
      for (let i = 0; i <= 36; i++) {
        const a = (TAU * i) / 36;
        ringPts.push([7.36 * Math.cos(a), ry, cz + 7.36 * Math.sin(a)]);
      }
      mbSteel.addTube(ringPts, ry > 34.5 ? 0.045 : 0.024, 5, colBasaltDeep, { groundY: 33.7 });
    }
    for (let i = 0; i < 36; i++) {
      const a = (TAU * i) / 36;
      mbSteel.addCylinder(7.36 * Math.cos(a), 33.70, cz + 7.36 * Math.sin(a), 0.032, 0.032, 1.12, 5, colBasaltDeep, {
        capTop: false,
        capBottom: false,
        groundY: 33.7,
      });
    }

    // Guardrail around the V-prow Cantilevered Lookout Balcony (Y = 8.60 -> 9.68 m)
    const prowRail = [
      [-3.25, 9.68, 8.6],
      [-1.25, 9.68, 21.1],
      [1.25, 9.68, 21.1],
      [3.25, 9.68, 8.6],
    ];
    mbSteel.addTube(prowRail, 0.042, 5, colBasaltDeep, { groundY: 8.6 });
    for (let s = 0; s <= 8; s++) {
      const t = s / 8;
      for (const side of [-1, 1]) {
        const px = side * (3.25 - 2.0 * t);
        const pz = 8.6 + 12.5 * t;
        mbSteel.addCylinder(px, 8.60, pz, 0.03, 0.03, 1.08, 5, colBasaltDeep, { capTop: false, capBottom: false, groundY: 8.6 });
      }
    }

    // Twin Curved Exterior Ceremonial Stairways ascending from Promontory (Y = 3.04) to Gallery Terrace (Y = 8.60)
    for (const side of [-1, 1]) {
      const steps = 22;
      for (let st = 0; st < steps; st++) {
        const t = st / steps;
        const a = side * (Math.PI * 0.22 + t * Math.PI * 0.48);
        const r = 12.85;
        const sy = 3.16 + t * 5.44;
        const sx = r * Math.sin(a);
        const sz = cz + r * Math.cos(a);
        mbTread.addBox(sx, sy, sz, 1.65, 0.14, 0.56, colIvory, { yaw: a, groundY: 3.0 });
        mbSteel.addCylinder(
          (r + 0.78) * Math.sin(a),
          sy,
          cz + (r + 0.78) * Math.cos(a),
          0.026,
          0.026,
          1.02,
          4,
          colBasaltDeep,
          { capTop: false, capBottom: false, groundY: 3.0 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Steel_Guardrails_And_Stairs", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Agave_And_Stone_Terraces (Stepped volcanic retaining walls & 26 Barranca agave clusters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Agave_And_Stone_Terraces");
    const mbWall = grp.addPrimitive(matVolcanicBasalt, "dry_stacked_volcanic_retaining_terraces");
    const mbAgave = grp.addPrimitive(matXeriscape, "barranca_agave_rosettes_and_blooms");
    const mbStalk = grp.addPrimitive(matCortenOrange, "tall_agave_quiote_flowering_stalks");

    // Curved dry-stacked volcanic basalt retaining terrace walls & weathered boulders
    const terraceSpots = [
      [-15.5, 11.0, 1.45, 0.45], [15.5, 11.0, 1.45, -0.45],
      [-17.5, 2.5, 1.95, 0.20], [17.5, 2.5, 1.95, -0.20],
      [-16.0, -14.5, 1.65, -0.55], [16.0, -14.5, 1.65, 0.55],
      [0.0, -19.2, 1.55, 1.57],
    ];
    for (const [wx, wz, wy, wyaw] of terraceSpots) {
      mbWall.addBox(wx, wy * 0.5 + 0.10, wz, 1.15, wy, 6.40, colBasalt, {
        yaw: wyaw,
        groundY: 0.16,
        aoStrength: 0.36,
      });
      // Sculpted volcanic cliff boulders adjacent to retaining terrace
      mbWall.addSphere(wx + 1.1 * Math.cos(wyaw), wy * 0.45 + 0.2, wz + 1.1 * Math.sin(wyaw), 0.85, 0.58, 0.72, 5, 7, colBasaltDeep, {
        groundY: 0.16,
      });
    }

    // 26 Sculpted Barranca de Huentitan Agave Rosettes (8 with tall golden flowering quiote stalks!)
    const agaveCoords = [
      [-13.8, 14.5, 1.35, true], [13.8, 14.5, 1.35, true],
      [-16.8, 13.0, 1.05, false], [16.8, 13.0, 1.05, false],
      [-19.2, 8.5, 0.85, true], [19.2, 8.5, 0.85, true],
      [-15.4, 5.5, 1.75, false], [15.4, 5.5, 1.75, false],
      [-18.8, -1.5, 1.25, false], [18.8, -1.5, 1.25, false],
      [-16.5, -8.5, 1.65, true], [16.5, -8.5, 1.65, true],
      [-19.0, -13.5, 0.95, false], [19.0, -13.5, 0.95, false],
      [-13.5, -16.8, 1.55, false], [13.5, -16.8, 1.55, false],
      [-7.5, -18.8, 1.45, true], [7.5, -18.8, 1.45, true],
      [-3.2, -19.8, 1.25, false], [3.2, -19.8, 1.25, false],
      [-20.2, 16.5, 0.45, false], [20.2, 16.5, 0.45, false],
      [-11.5, 19.2, 0.42, false], [11.5, 19.2, 0.42, false],
      [-19.8, -18.5, 0.50, false], [19.8, -18.5, 0.50, false],
    ];
    for (let i = 0; i < agaveCoords.length; i++) {
      const [ax, az, ay, quiote] = agaveCoords[i];
      addBarrancaAgave(
        mbAgave,
        mbStalk,
        ax,
        ay,
        az,
        0.92 + (i % 3) * 0.16,
        0.95 + (i % 2) * 0.18,
        quiote,
        i % 2 === 0 ? colAgave : colAgaveBright,
        colCortenDeep,
        colAmber
      );
    }

    childNodes.push(scene.addNode({ name: "Agave_And_Stone_Terraces", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Root Node (FaroGDL_Root)
  // =========================================================================
  scene.addNode({
    name: "FaroGDL_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_L42.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L42:", JSON.stringify(stats));
}

buildL42();
