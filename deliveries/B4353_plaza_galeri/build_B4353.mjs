const SHARD = {
  "id": "B4353",
  "wave": 18,
  "category": "block",
  "title": "Bloque Plaza Galerias Calle Wolfgang Amadeus Mozart #4353",
  "lat": 20.673264,
  "lon": -103.432241,
  "catedralOffsetM": [
    -8810.1,
    0,
    382.6
  ],
  "yawDeg": 103.1,
  "streetFrontAzimuthDeg": 103.1,
  "targetTris": {
    "min": 9055,
    "max": 28000
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 14,
    "heightY": 11.2,
    "depthZ": 13.3
  },
  "uiAccentHex": "#FF6B00",
  "paletteHexes": [
    "#D7D5CD",
    "#C87D4B",
    "#3B3734"
  ],
  "architecturalBrief": "OSM 3F Calle Wolfgang Amadeus Mozart; 0.16m banqueta, entrance_main +Z, azotea.",
  "requiredParts": [
    "banqueta_curb",
    "building_mass",
    "facade_windows",
    "entrance_main",
    "azotea_roof"
  ],
  "glbFile": "B4353_plaza_galeri.glb"
};

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeWarmHex(hex, fallback = "#C88A5A") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const wr = clamp(Math.max(r, Math.round(b * 0.9), 130), 0, 255);
    const wg = clamp(Math.min(g, Math.round(wr * 0.8)), 0, 255);
    const wb = clamp(Math.min(b, Math.round(wr * 0.56)), 0, 255);
    return "#" + [wr, wg, wb].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
  }
  return "#" + clean.toUpperCase();
}

function blendHex(hexA, hexB, t) {
  const a = sanitizeWarmHex(hexA).slice(1);
  const b = sanitizeWarmHex(hexB).slice(1);
  const out = [];
  for (let i = 0; i < 6; i += 2) {
    const va = parseInt(a.slice(i, i + 2), 16);
    const vb = parseInt(b.slice(i, i + 2), 16);
    out.push(clamp(Math.round(va + (vb - va) * t), 0, 255).toString(16).padStart(2, "0"));
  }
  return "#" + out.join("").toUpperCase();
}

function darkenHex(hex, factor) {
  const clean = sanitizeWarmHex(hex).slice(1);
  const out = [];
  for (let i = 0; i < 6; i += 2) {
    const v = parseInt(clean.slice(i, i + 2), 16);
    out.push(clamp(Math.round(v * factor), 0, 255).toString(16).padStart(2, "0"));
  }
  return sanitizeWarmHex("#" + out.join(""), "#3A312A");
}

function countSceneTris(scene) {
  let total = 0;
  for (const grp of scene.meshGroups) {
    for (const prim of grp.primitives) {
      total += prim.triangleCount;
    }
  }
  return total;
}

function pickStyle(title, floors, W, D, rng) {
  const low = String(title || "").toLowerCase();
  const styles = [
    "colonial_cantera",
    "modern_zapopan",
    "celosia_terracotta",
    "corridor_mixed",
    "neoclassical_tapatio",
    "industrial_contemporary",
  ];
  if (W * D >= 900) return rng() < 0.68 ? "industrial_contemporary" : "corridor_mixed";
  if (low.includes("vallarta") || low.includes("sanzio") || low.includes("galerias")) {
    const pool = ["corridor_mixed", "modern_zapopan", "celosia_terracotta", "neoclassical_tapatio"];
    return pool[Math.floor(rng() * pool.length)];
  }
  if (floors >= 5) {
    const pool = ["modern_zapopan", "corridor_mixed", "celosia_terracotta", "neoclassical_tapatio"];
    return pool[Math.floor(rng() * pool.length)];
  }
  return styles[Math.floor(rng() * styles.length)];
}

export function build() {
  const seed = fnv1a(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed);

  const W = Math.max(4.0, Number(SHARD.dimensionsM.widthX));
  const H = Math.max(4.5, Number(SHARD.dimensionsM.heightY));
  const D = Math.max(4.0, Number(SHARD.dimensionsM.depthZ));
  const xHalf = W * 0.5;
  const zBack = -D * 0.5;
  const zFront = D * 0.5;

  const briefMatch = String(SHARD.architecturalBrief || "").match(/OSM\s+(\d+)F/i);
  const floors = briefMatch ? clamp(parseInt(briefMatch[1], 10), 2, 12) : clamp(Math.round(H / 3.35), 2, 10);
  const style = pickStyle(SHARD.title, floors, W, D, rng);

  const sidewalkH = 0.16;
  const sidewalkFrontExt = clamp(D * 0.15, 0.62, Math.min(2.1, D * 0.185));
  const sidewalkSideExt = clamp(W * 0.055, 0.20, Math.min(0.85, W * 0.082));
  const curbFrontZ = zFront + sidewalkFrontExt;
  const curbHalfX = xHalf + sidewalkSideExt;
  const maxRearProj = Math.min(0.22, D * 0.032);
  const maxSideProj = Math.max(0.08, sidewalkSideExt * 0.85);
  const maxFrontProj = Math.max(0.18, sidewalkFrontExt * 0.78);

  const parapetH = clamp(H * 0.075, 0.56, 0.90);
  const roofY = H - parapetH * 0.86;
  const maxRoofTopY = H * 1.195;
  const bodyH = Math.max(2.6, roofY - sidewalkH);

  const groundMult = style === "corridor_mixed" ? 1.18 : style === "industrial_contemporary" ? 1.22 : 1.08;
  const groundH = clamp(
    (bodyH / floors) * groundMult,
    Math.min(3.05, bodyH * 0.46),
    Math.min(4.65, bodyH * 0.58)
  );
  const groundTopY = sidewalkH + groundH;
  const upperFloors = Math.max(1, floors - 1);
  const upperH = Math.max(1.2, roofY - groundTopY);
  const floorH = upperH / upperFloors;
  const hasTopRecess = style === "modern_zapopan" && upperFloors >= 3 && W >= 8.0 && D >= 7.0;
  const topInset = hasTopRecess ? Math.min(0.45, Math.min(W, D) * 0.06) : 0;
  const mainFacadeTopY = hasTopRecess ? roofY - floorH : roofY;
  const roofW = W - topInset * 2;
  const roofD = D - topInset * 2;
  const roofZOff = -topInset * 0.25;
  const rXHalf = roofW * 0.5;
  const rZFront = roofZOff + roofD * 0.5;
  const rZBack = roofZOff - roofD * 0.5;

  const uiHex = sanitizeWarmHex(SHARD.uiAccentHex, "#FF6B00");
  const rawPal = Array.isArray(SHARD.paletteHexes) ? SHARD.paletteHexes : [];
  const wallHex = sanitizeWarmHex(rawPal[0], "#C89B74");
  const trimHex = sanitizeWarmHex(rawPal[1], blendHex(wallHex, "#E0CBB0", 0.55));
  const rawDarkHex = sanitizeWarmHex(rawPal[2], "#3A312A");
  const darkHex = darkenHex(rawDarkHex, 0.72);
  const stonePlinthHex = blendHex(trimHex, "#6B5E52", 0.45);
  const terraHex = blendHex("#B85A3A", wallHex, 0.22);
  const woodHex = blendHex("#7A4E2D", rawPal[1] || "#8B5E3C", 0.28);
  const sidewalkHex = blendHex("#9C9082", trimHex, 0.14);
  const foliageHex = ["#3A5E39", "#466B3B", "#2D6A4F", "#4D6938"][Math.floor(rng() * 4)];
  const brassHex = blendHex("#BA8B42", uiHex, 0.18);
  const tinacoHex = rng() < 0.72 ? "#2E2925" : "#B8A48C";

  const C_WALL = hexToLinear(wallHex);
  const C_WALL_ALT = hexToLinear(blendHex(wallHex, trimHex, 0.34));
  const C_TRIM = hexToLinear(trimHex);
  const C_PLINTH = hexToLinear(stonePlinthHex);
  const C_DARK = hexToLinear(darkHex);
  const C_WOOD = hexToLinear(woodHex);
  const C_TERRA = hexToLinear(terraHex);
  const C_GLASS = hexToLinear("#2A211B");
  const C_GLOW = hexToLinear(blendHex("#E29A48", uiHex, 0.22));
  const C_SIDEWALK = hexToLinear(sidewalkHex);
  const C_CURB = hexToLinear(blendHex(sidewalkHex, "#70665C", 0.45));
  const C_TACTILE = hexToLinear("#C98A2E");
  const C_FOLIAGE = hexToLinear(foliageHex);
  const C_BRASS = hexToLinear(brassHex);
  const C_TINACO = hexToLinear(tinacoHex);

  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");

  const matWall = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const matTrim = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.82, metallicFactor: 0.02 });
  const matDark = scene.addMaterial("Wrought_Iron_Dark", { roughnessFactor: 0.44, metallicFactor: 0.62 });
  const matWood = scene.addMaterial("Parota_Wood", { roughnessFactor: 0.72, metallicFactor: 0.04 });
  const matTerra = scene.addMaterial("Terracotta_Clay", { roughnessFactor: 0.84, metallicFactor: 0.0 });
  const matGlass = scene.addMaterial("Warm_Bronze_Glass", { roughnessFactor: 0.14, metallicFactor: 0.36 });
  const matGlow = scene.addMaterial("Warm_Amber_Glow", {
    roughnessFactor: 0.25,
    metallicFactor: 0.0,
    emissiveFactor: [0.68, 0.33, 0.07],
  });
  const matSidewalk = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.90, metallicFactor: 0.0 });
  const matFoliage = scene.addMaterial("Olive_Foliage", { roughnessFactor: 0.86, metallicFactor: 0.0 });
  const matBrass = scene.addMaterial("Antique_Brass", { roughnessFactor: 0.32, metallicFactor: 0.78 });

  const makeGroup = (name) => {
    const g = scene.createMeshGroup(name);
    const prims = {
      wall: g.addPrimitive(matWall, name + "_wall"),
      trim: g.addPrimitive(matTrim, name + "_trim"),
      dark: g.addPrimitive(matDark, name + "_dark"),
      wood: g.addPrimitive(matWood, name + "_wood"),
      terra: g.addPrimitive(matTerra, name + "_terra"),
      glass: g.addPrimitive(matGlass, name + "_glass"),
      glow: g.addPrimitive(matGlow, name + "_glow"),
      sw: g.addPrimitive(matSidewalk, name + "_sw"),
      fol: g.addPrimitive(matFoliage, name + "_fol"),
      brass: g.addPrimitive(matBrass, name + "_brass"),
    };
    scene.addNode({ name, mesh: g.index, isRoot: true });
    return prims;
  };

  const gCurb = makeGroup("banqueta_curb");
  const gMass = makeGroup("building_mass");
  const gWin = makeGroup("facade_windows");
  const gEnt = makeGroup("entrance_main");
  const gRoof = makeGroup("azotea_roof");

  // Door / open recessed lobby geometry constants (+Z street front)
  const doorW = clamp(W * 0.34, 1.55, Math.min(4.4, Math.max(1.55, W - 1.9)));
  const maxOffset = Math.max(0, xHalf - doorW * 0.5 - 1.35);
  const doorCX = W >= 10.5 ? clamp((rng() - 0.5) * Math.min(W * 0.24, 3.0), -maxOffset, maxOffset) : 0;
  const doorX0 = doorCX - doorW * 0.5;
  const doorX1 = doorCX + doorW * 0.5;
  const lobbyD = clamp(D * 0.38, 1.65, Math.min(4.1, D * 0.52));
  const lobbyBackZ = zFront - lobbyD;
  const doorOpenH = clamp(groundH * 0.84, Math.min(2.45, groundH - 0.28), Math.max(2.35, groundH - 0.34));
  const doorTopY = sidewalkH + doorOpenH;

  // =========================================================================
  // 1. BANQUETA_CURB (Y = 0.0000 .. 0.1600m)
  // =========================================================================
  {
    const curbW = curbHalfX * 2;
    const frontLen = curbFrontZ - (zFront - 0.06);
    // Main raised front sidewalk slab (bottom exactly Y = 0.0)
    gCurb.sw.addBox(0, sidewalkH * 0.5, (zFront - 0.06 + curbFrontZ - 0.14) * 0.5, curbW, sidewalkH, Math.max(0.25, frontLen - 0.14), C_SIDEWALK);
    // Beveled curbstone step along +Z street edge
    gCurb.sw.addBox(0, 0.06, curbFrontZ - 0.07, curbW, 0.12, 0.14, C_CURB);
    gCurb.sw.addBox(0, 0.14, curbFrontZ - 0.09, curbW, 0.04, 0.10, shadeColor(C_CURB, 1.06));
    // Side curb returns along +/-X back to zBack
    const sideLen = zFront - zBack;
    if (sidewalkSideExt >= 0.18 && sideLen > 0.2) {
      gCurb.sw.addBox(-xHalf - sidewalkSideExt * 0.5, sidewalkH * 0.5, (zBack + zFront) * 0.5, sidewalkSideExt, sidewalkH, sideLen, C_CURB);
      gCurb.sw.addBox(xHalf + sidewalkSideExt * 0.5, sidewalkH * 0.5, (zBack + zFront) * 0.5, sidewalkSideExt, sidewalkH, sideLen, C_CURB);
    }
    // Flagstone paver tiles on top of sidewalk (capped count)
    const paverCols = clamp(Math.round(curbW / Math.max(1.2, curbW / 14)), 3, 14);
    const paverRows = clamp(Math.round((frontLen - 0.16) / 0.85), 1, 3);
    const pw = (curbW - 0.08) / paverCols;
    const pd = Math.max(0.2, (frontLen - 0.20) / paverRows);
    for (let r = 0; r < paverRows; r++) {
      const pz = zFront - 0.02 + (r + 0.5) * pd;
      for (let c = 0; c < paverCols; c++) {
        const px = -curbHalfX + 0.04 + (c + 0.5) * pw;
        const tint = 0.93 + (((r * 7 + c * 13) % 5) * 0.032);
        gCurb.sw.addBox(px, sidewalkH + 0.009, pz, Math.max(0.18, pw - 0.045), 0.018, Math.max(0.18, pd - 0.045), shadeColor(C_SIDEWALK, tint));
      }
    }
    // Tactile amber warning strip aligned with entrance_main
    const tacZ = curbFrontZ - 0.24;
    if (tacZ > zFront + 0.18) {
      const tacW = Math.min(doorW + 0.35, curbW - 0.4);
      const bumpCount = clamp(Math.round(tacW / 0.32), 4, 10);
      const bw = tacW / bumpCount;
      for (let i = 0; i < bumpCount; i++) {
        const bx = doorCX - tacW * 0.5 + (i + 0.5) * bw;
        gCurb.terra.addBox(bx, sidewalkH + 0.015, tacZ, Math.max(0.08, bw - 0.04), 0.022, 0.18, C_TACTILE);
      }
    }
    // Curb bollards flanking entrance (never blocking opening)
    const bollardZ = curbFrontZ - 0.22;
    if (sidewalkFrontExt >= 0.65 && W >= 5.2) {
      const bxSpots = [];
      const leftB = doorX0 - 0.45;
      const rightB = doorX1 + 0.45;
      if (leftB > -curbHalfX + 0.25) bxSpots.push(leftB);
      if (rightB < curbHalfX - 0.25) bxSpots.push(rightB);
      if (W >= 12.0) {
        bxSpots.push(-curbHalfX + 0.65, curbHalfX - 0.65);
      }
      for (const bx of bxSpots) {
        gCurb.dark.addCylinder(bx, sidewalkH, bollardZ, 0.068, 0.056, 0.72, 8, C_DARK);
        gCurb.brass.addRing(bx, sidewalkH + 0.54, bollardZ, 0.048, 0.066, 0.05, 8, C_BRASS);
        gCurb.dark.addSphere(bx, sidewalkH + 0.75, bollardZ, 0.058, 0.042, 0.058, 5, 8, C_DARK);
      }
    }
    // Sidewalk terracotta planters with shrubs outside door corridor
    if (sidewalkFrontExt >= 0.92 && W >= 7.2) {
      const pZ = zFront + sidewalkFrontExt * 0.48;
      const pSpots = [];
      const lx = Math.max(-xHalf + 0.55, doorX0 - 1.15);
      const rx = Math.min(xHalf - 0.55, doorX1 + 1.15);
      if (doorX0 - lx >= 0.95) pSpots.push(lx);
      if (rx - doorX1 >= 0.95) pSpots.push(rx);
      if (W >= 22.0) {
        if (-xHalf + 2.2 < lx - 2.0) pSpots.push(-xHalf + 2.2);
        if (xHalf - 2.2 > rx + 2.0) pSpots.push(xHalf - 2.2);
      }
      const pSize = clamp(sidewalkFrontExt * 0.46, 0.36, 0.58);
      for (let i = 0; i < pSpots.length; i++) {
        const px = pSpots[i];
        gCurb.terra.addBox(px, sidewalkH + 0.22, pZ, pSize, 0.44, pSize * 0.92, C_TERRA);
        gCurb.terra.addBox(px, sidewalkH + 0.46, pZ, pSize + 0.06, 0.06, pSize * 0.92 + 0.06, shadeColor(C_TERRA, 1.08));
        gCurb.dark.addBox(px, sidewalkH + 0.43, pZ, pSize - 0.08, 0.04, pSize * 0.92 - 0.08, shadeColor(C_DARK, 0.85));
        gCurb.fol.addSphere(px, sidewalkH + 0.68, pZ, pSize * 0.50, 0.24, pSize * 0.44, 5, 8, shadeColor(C_FOLIAGE, 0.92 + (i % 3) * 0.07));
        gCurb.fol.addSphere(px + 0.12, sidewalkH + 0.80, pZ - 0.04, pSize * 0.34, 0.18, pSize * 0.30, 5, 8, shadeColor(C_FOLIAGE, 1.08));
      }
    }
  }

  // =========================================================================
  // 2. BUILDING_MASS (hollow ground-floor alcove on +Z, upper stories, trim)
  // =========================================================================
  {
    const plinthH = clamp(groundH * 0.18, 0.48, 0.82);
    const coreD = Math.max(0.8, lobbyBackZ - zBack);
    const coreCZ = (zBack + lobbyBackZ) * 0.5;
    // Ground-floor rear solid core (behind lobby alcove)
    gMass.wall.addBox(0, groundTopY * 0.5, coreCZ, W, groundTopY, coreD, C_WALL);

    // Left front wing beside open alcove
    const lw = Math.max(0.25, doorX0 - (-xHalf));
    gMass.wall.addBox(-xHalf + lw * 0.5, groundTopY * 0.5, (lobbyBackZ + zFront) * 0.5, lw, groundTopY, lobbyD, C_WALL);
    // Right front wing beside open alcove
    const rw = Math.max(0.25, xHalf - doorX1);
    gMass.wall.addBox(doorX1 + rw * 0.5, groundTopY * 0.5, (lobbyBackZ + zFront) * 0.5, rw, groundTopY, lobbyD, C_WALL);
    // Header / spandrel block above the entrance opening
    const hdrH = Math.max(0.18, groundTopY - doorTopY);
    gMass.wall.addBox(doorCX, doorTopY + hdrH * 0.5, (lobbyBackZ + zFront) * 0.5, doorW, hdrH, lobbyD, C_WALL);

    // Stepped zocalo plinth wrapping exterior (skipping open alcove on +Z)
    const pProjF = Math.min(0.08, maxFrontProj * 0.4);
    const pProjS = Math.min(0.06, maxSideProj * 0.5);
    const pProjB = Math.min(0.06, maxRearProj * 0.5);
    gMass.trim.addBox(-xHalf + lw * 0.5, plinthH * 0.5, zFront + pProjF * 0.5, lw + 0.02, plinthH, pProjF + 0.08, C_PLINTH);
    gMass.trim.addBox(doorX1 + rw * 0.5, plinthH * 0.5, zFront + pProjF * 0.5, rw + 0.02, plinthH, pProjF + 0.08, C_PLINTH);
    gMass.trim.addBox(-xHalf - pProjS * 0.5, plinthH * 0.5, 0, pProjS + 0.08, plinthH, D, C_PLINTH);
    gMass.trim.addBox(xHalf + pProjS * 0.5, plinthH * 0.5, 0, pProjS + 0.08, plinthH, D, C_PLINTH);
    gMass.trim.addBox(0, plinthH * 0.5, zBack - pProjB * 0.5, W, plinthH, pProjB + 0.08, C_PLINTH);

    // Ground-to-upper belt cornice
    const beltH = clamp(0.24, 0.18, 0.34);
    const beltProj = Math.min(0.16, maxSideProj * 0.72, maxRearProj * 0.85, maxFrontProj * 0.45);
    gMass.trim.addCorniceProfile(0, groundTopY - beltH * 0.5, 0, W, Math.max(0.10, beltProj), null, C_TRIM, {
      wrapRect: [W, D],
      height: beltH,
    });

    // Upper stories with subtle architectural articulation
    for (let fl = 0; fl < upperFloors; fl++) {
      const y0 = groundTopY + fl * floorH;
      const isTopRecess = hasTopRecess && fl === upperFloors - 1;
      const inset = isTopRecess ? topInset : 0;
      const fW = W - inset * 2;
      const fD = D - inset * 2;
      const storyColor = fl % 2 === 1 && (style === "modern_zapopan" || style === "corridor_mixed") ? C_WALL_ALT : C_WALL;
      gMass.wall.addBox(0, y0 + floorH * 0.5, -inset * 0.25, fW, floorH, fD, storyColor);

      if (fl < upperFloors - 1) {
        const sbProj = Math.min(0.12, beltProj * 0.85);
        gMass.trim.addCorniceProfile(0, y0 + floorH - 0.10, -inset * 0.25, fW, Math.max(0.10, sbProj), null, C_TRIM, {
          wrapRect: [fW, fD],
          height: 0.16,
        });
      }
    }

    // Mitered wrap main roofline cornice at roofY
    const cornProj = Math.min(0.20, maxSideProj * 0.85, maxRearProj * 0.90, maxFrontProj * 0.65);
    gMass.trim.addCorniceProfile(0, roofY - 0.28, roofZOff, roofW, Math.max(0.11, cornProj), null, C_TRIM, {
      wrapRect: [roofW, roofD],
      height: 0.28,
    });

    // Corner pilasters / quoins on all 4 vertical edges
    const pilW = clamp(W * 0.042, 0.22, 0.52);
    const pilP = Math.min(0.09, maxSideProj * 0.65, maxRearProj * 0.72);
    const corners = [
      [-xHalf + pilW * 0.42, zFront + pilP * 0.35],
      [xHalf - pilW * 0.42, zFront + pilP * 0.35],
      [-xHalf + pilW * 0.42, zBack - pilP * 0.35],
      [xHalf - pilW * 0.42, zBack - pilP * 0.35],
    ];
    for (const [cx, cz] of corners) {
      gMass.trim.addBox(cx, mainFacadeTopY * 0.5, cz, pilW, mainFacadeTopY, Math.max(0.12, pilP + 0.10), shadeColor(C_TRIM, 0.96));
    }

    // Side/corridor warm sign band fascia above ground floor for commercial mixed style
    if (style === "corridor_mixed" || style === "industrial_contemporary") {
      const bandW = Math.min(W - 0.6, doorW * 2.2);
      gMass.terra.addBox(doorCX, groundTopY - 0.32, zFront + 0.07, Math.max(1.8, bandW), 0.38, 0.10, shadeColor(C_TERRA, 0.94));
      gMass.brass.addBox(doorCX, groundTopY - 0.14, zFront + 0.11, Math.max(1.6, bandW - 0.2), 0.05, 0.05, C_BRASS);
    }

    // Vertical structural bay pilasters on wider buildings
    if (W >= 12.0) {
      const bayPilCount = clamp(Math.floor(W / 6.5), 2, 7);
      for (let i = 1; i < bayPilCount; i++) {
        const px = -xHalf + (W * i) / bayPilCount;
        if (px > doorX0 - 0.45 && px < doorX1 + 0.45) {
          // Upper floors only over entrance bay
          gMass.trim.addBox(px, (groundTopY + mainFacadeTopY) * 0.5, zFront + 0.04, 0.24, Math.max(0.4, mainFacadeTopY - groundTopY), 0.12, C_TRIM);
        } else {
          gMass.trim.addBox(px, mainFacadeTopY * 0.5, zFront + 0.04, 0.24, mainFacadeTopY, 0.12, C_TRIM);
        }
        gMass.trim.addBox(px, mainFacadeTopY * 0.5, zBack - 0.04, 0.24, mainFacadeTopY, 0.12, C_TRIM);
      }
    }
    // Rear service meter cabinet for 360 realism
    if (W >= 6.0) {
      gMass.dark.addBox(-xHalf + 1.2, sidewalkH + 1.05, zBack - 0.06, 0.68, 0.85, 0.14, C_DARK);
      gMass.trim.addBox(xHalf - 1.3, sidewalkH + 0.9, zBack - 0.05, 0.55, 0.62, 0.12, shadeColor(C_TRIM, 0.92));
    }
  }

  // =========================================================================
  // 3. ENTRANCE_MAIN (deep open recessed lobby alcove on +Z)
  // =========================================================================
  {
    // Interior tiled lobby floor & exterior threshold step
    gEnt.trim.addBox(doorCX, sidewalkH * 0.5 + 0.015, lobbyBackZ + (lobbyD + 0.16) * 0.5, doorW, sidewalkH + 0.03, lobbyD + 0.16, shadeColor(C_TRIM, 0.94));
    gEnt.dark.addBox(doorCX, sidewalkH + 0.038, zFront + 0.06, Math.min(doorW - 0.18, 2.2), 0.016, 0.42, shadeColor(C_DARK, 0.85));

    // Interior lobby left & right side walls + parota wood wainscoting
    const lwThick = 0.07;
    const lwZ = (lobbyBackZ + zFront) * 0.5;
    const lwD = Math.max(0.4, lobbyD - 0.08);
    gEnt.wall.addBox(doorX0 + lwThick * 0.5, sidewalkH + doorOpenH * 0.5, lwZ, lwThick, doorOpenH, lwD, shadeColor(C_WALL_ALT, 0.96));
    gEnt.wall.addBox(doorX1 - lwThick * 0.5, sidewalkH + doorOpenH * 0.5, lwZ, lwThick, doorOpenH, lwD, shadeColor(C_WALL_ALT, 0.96));
    const dadoH = Math.min(1.08, doorOpenH * 0.42);
    gEnt.wood.addBox(doorX0 + lwThick + 0.02, sidewalkH + dadoH * 0.5, lwZ, 0.04, dadoH, lwD - 0.06, C_WOOD);
    gEnt.wood.addBox(doorX1 - lwThick - 0.02, sidewalkH + dadoH * 0.5, lwZ, 0.04, dadoH, lwD - 0.06, C_WOOD);

    // Interior lobby ceiling soffit & warm amber downlights
    gEnt.trim.addBox(doorCX, doorTopY - 0.04, lwZ, doorW - 0.04, 0.08, lobbyD, shadeColor(C_TRIM, 0.90));
    const lightCount = doorW >= 2.8 ? 2 : 1;
    for (let li = 0; li < lightCount; li++) {
      const lx = lightCount === 1 ? doorCX : doorCX + (li === 0 ? -doorW * 0.22 : doorW * 0.22);
      gEnt.dark.addCylinder(lx, doorTopY - 0.11, lobbyBackZ + lobbyD * 0.52, 0.13, 0.13, 0.04, 10, C_DARK);
      gEnt.glow.addCylinder(lx, doorTopY - 0.125, lobbyBackZ + lobbyD * 0.52, 0.095, 0.095, 0.022, 10, C_GLOW);
    }

    // Recessed interior vestibule back wall & double parota doors
    const backZ = lobbyBackZ + 0.09;
    gEnt.wall.addBox(doorCX, sidewalkH + doorOpenH * 0.5, lobbyBackZ + 0.04, doorW - 0.04, doorOpenH, 0.08, shadeColor(C_WALL_ALT, 0.88));
    const leafSpan = Math.min(doorW - 0.34, 2.25);
    const leafH = Math.min(doorOpenH * 0.76, 2.38);
    const leafW = leafSpan * 0.5 - 0.03;
    for (const side of [-1, 1]) {
      const dx = doorCX + side * (leafW * 0.5 + 0.02);
      gEnt.wood.addBox(dx, sidewalkH + leafH * 0.5 + 0.02, backZ + 0.04, leafW, leafH, 0.07, C_WOOD);
      // Raised door panels
      gEnt.wood.addBox(dx, sidewalkH + leafH * 0.30, backZ + 0.085, leafW * 0.68, leafH * 0.28, 0.03, shadeColor(C_WOOD, 1.12));
      gEnt.wood.addBox(dx, sidewalkH + leafH * 0.72, backZ + 0.085, leafW * 0.68, leafH * 0.32, 0.03, shadeColor(C_WOOD, 1.12));
      // Brass kickplate & pull handle
      gEnt.brass.addBox(dx, sidewalkH + 0.14, backZ + 0.09, leafW * 0.86, 0.18, 0.025, C_BRASS);
      gEnt.brass.addCylinder(doorCX + side * 0.10, sidewalkH + 0.96, backZ + 0.13, 0.022, 0.022, 0.36, 8, C_BRASS);
    }
    // Interior door transom glazing above doors
    const transH = Math.max(0.28, doorOpenH - leafH - 0.16);
    gEnt.glass.addBox(doorCX, sidewalkH + leafH + 0.08 + transH * 0.5, backZ + 0.04, leafSpan + 0.06, transH, 0.04, C_GLASS);
    gEnt.dark.addBox(doorCX, sidewalkH + leafH + 0.06, backZ + 0.06, leafSpan + 0.12, 0.07, 0.08, C_DARK);

    // Exterior sculpted entry jambs / pilasters framing +Z opening
    const jambW = clamp(doorW * 0.09, 0.18, 0.30);
    const jambD = Math.min(0.24, maxFrontProj * 0.45);
    for (const sx of [doorX0 - jambW * 0.38, doorX1 + jambW * 0.38]) {
      gEnt.trim.addBox(sx, sidewalkH + doorOpenH * 0.5, zFront + jambD * 0.42, jambW, doorOpenH, jambD, C_TRIM);
      gEnt.trim.addBox(sx, sidewalkH + 0.18, zFront + jambD * 0.48, jambW + 0.08, 0.36, jambD + 0.06, shadeColor(C_TRIM, 0.90));
      gEnt.trim.addBox(sx, doorTopY - 0.08, zFront + jambD * 0.50, jambW + 0.10, 0.18, jambD + 0.08, shadeColor(C_TRIM, 1.05));
    }

    // Exterior profiled lintel + optional colonnade arch header
    const lintelProj = Math.min(0.28, maxFrontProj * 0.52);
    gEnt.trim.addBox(doorCX, doorTopY + 0.13, zFront + lintelProj * 0.42, doorW + jambW * 2.1, 0.26, lintelProj + 0.14, C_TRIM);
    if ((style === "colonial_cantera" || style === "neoclassical_tapatio") && doorW >= 1.9 && doorOpenH >= 2.65) {
      gEnt.trim.addArch(doorCX, doorTopY - 0.55, zFront + 0.06, doorW + 0.12, 0.62, 0.18, 0.20, 12, shadeColor(C_TRIM, 1.03), {
        spandrel: false,
        keystone: true,
      });
    }

    // High exterior transom bar & mullioned glass near top edge (leaves main alcove wide open!)
    const extTransH = clamp(doorOpenH * 0.14, 0.24, 0.42);
    const extTransY = doorTopY - extTransH * 0.5 - 0.04;
    gEnt.dark.addBox(doorCX, doorTopY - extTransH - 0.06, zFront - 0.08, doorW - 0.08, 0.06, 0.08, C_DARK);
    gEnt.glass.addBox(doorCX, extTransY, zFront - 0.08, doorW - 0.12, extTransH, 0.03, C_GLASS);
    const tmCount = clamp(Math.round(doorW / 0.72), 2, 5);
    for (let i = 1; i < tmCount; i++) {
      const mx = doorX0 + (doorW * i) / tmCount;
      gEnt.dark.addBox(mx, extTransY, zFront - 0.065, 0.04, extTransH + 0.04, 0.06, C_DARK);
    }

    // Cantilevered entry canopy / marquis projecting strictly within sidewalk
    const canD = clamp(sidewalkFrontExt * 0.66, 0.36, 1.25);
    const canY = doorTopY + 0.06;
    const canW = Math.min(W - 0.3, doorW + jambW * 2.2 + 0.36);
    gEnt.dark.addBox(doorCX, canY, zFront + canD * 0.5, canW, 0.08, canD, C_DARK);
    gEnt.wood.addBox(doorCX, canY - 0.045, zFront + canD * 0.48, canW - 0.10, 0.03, canD - 0.08, C_WOOD);
    // Diagonal tie-rods / support struts
    for (const side of [-1, 1]) {
      const tx = doorCX + side * (canW * 0.38);
      if (canY + 0.45 < roofY - 0.2) {
        gEnt.dark.addTube(
          [
            [tx, canY + 0.03, zFront + canD * 0.80],
            [tx, canY + 0.42, zFront + 0.04],
          ],
          0.022,
          6,
          C_DARK
        );
      }
    }

    // Flanking warm bronze wall sconces
    for (const side of [-1, 1]) {
      const sx = doorCX + side * (doorW * 0.5 + jambW + 0.14);
      if (Math.abs(sx) < xHalf - 0.18) {
        const sy = Math.min(doorTopY - 0.36, sidewalkH + 1.92);
        gEnt.dark.addBox(sx, sy, zFront + 0.06, 0.12, 0.22, 0.10, C_DARK);
        gEnt.glow.addSphere(sx, sy + 0.02, zFront + 0.14, 0.072, 0.095, 0.072, 6, 8, C_GLOW);
        gEnt.dark.addCylinder(sx, sy + 0.11, zFront + 0.14, 0.088, 0.035, 0.07, 8, C_DARK);
      }
    }

    // Brass address plaque
    const plqX = doorX1 + jambW + 0.24;
    if (plqX < xHalf - 0.28) {
      gEnt.brass.addBox(plqX, sidewalkH + 1.52, zFront + 0.055, 0.28, 0.16, 0.03, C_BRASS);
      gEnt.dark.addBox(plqX, sidewalkH + 1.52, zFront + 0.045, 0.33, 0.21, 0.025, C_DARK);
    }
  }

  const triGoalMin = SHARD.targetTris.min + 450;
  const triGoalMax = Math.min(SHARD.targetTris.max - 1200, SHARD.targetTris.min + 4200);
  const triTarget = Math.min(triGoalMax - 600, Math.max(triGoalMin + 350, SHARD.targetTris.min + 950));
  const roomForExtra = (pad = 900) => countSceneTris(scene) + pad < triGoalMax;

  // =========================================================================
  // 4. FACADE_WINDOWS (all 4 facades, sills, jambs, mullions, balconies)
  // =========================================================================
  const windowSites = [];
  function addWindow(face, cx, cy, zBase, w, h, hasBalcony, hasShutters) {
    // face: '+Z' | '-Z' | '+X' | '-X'
    const isZ = face === "+Z" || face === "-Z";
    const sgn = face === "+Z" || face === "+X" ? 1 : -1;
    const isLit = rng() < 0.24;
    const paneColor = isLit ? C_GLOW : C_GLASS;
    const panePrim = isLit ? gWin.glow : gWin.glass;

    const place = (prim, lx, ly, lz, sx, sy, sz, rgba) => {
      if (isZ) {
        prim.addBox(cx + lx, cy + ly, zBase + sgn * lz, sx, sy, sz, rgba);
      } else {
        prim.addBox(zBase + sgn * lz, cy + ly, cx + lx, sz, sy, sx, rgba);
      }
    };

    const projCap = isZ ? (sgn > 0 ? maxFrontProj : maxRearProj) : maxSideProj;
    const frameD = Math.min(0.11, projCap * 0.55);
    // Recessed glass pane
    place(panePrim, 0, 0, 0.015, w - 0.10, h - 0.10, 0.03, paneColor);
    // Outer stone jambs, sill, lintel
    place(gWin.trim, -w * 0.5, 0, frameD * 0.5, 0.11, h + 0.04, frameD, C_TRIM);
    place(gWin.trim, w * 0.5, 0, frameD * 0.5, 0.11, h + 0.04, frameD, C_TRIM);
    place(gWin.trim, 0, -h * 0.5 - 0.04, frameD * 0.68, w + 0.22, 0.10, Math.min(0.18, projCap * 0.72), shadeColor(C_TRIM, 1.04));
    place(gWin.trim, 0, h * 0.5 + 0.05, frameD * 0.62, w + 0.24, 0.12, Math.min(0.17, projCap * 0.70), shadeColor(C_TRIM, 1.03));
    if ((style === "neoclassical_tapatio" || style === "colonial_cantera") && roomForExtra(1400)) {
      place(gWin.trim, 0, h * 0.5 + 0.15, frameD * 0.70, w + 0.30, 0.07, Math.min(0.20, projCap * 0.76), C_TRIM);
    }
    // Dark metal frame & mullions
    place(gWin.dark, 0, 0, 0.04, 0.045, h - 0.08, 0.05, C_DARK);
    place(gWin.dark, 0, h * 0.12, 0.04, w - 0.08, 0.042, 0.05, C_DARK);
    if (w >= 1.5 && roomForExtra(1400)) {
      place(gWin.dark, -w * 0.22, 0, 0.04, 0.036, h - 0.08, 0.045, C_DARK);
      place(gWin.dark, w * 0.22, 0, 0.04, 0.036, h - 0.08, 0.045, C_DARK);
    }

    // Optional Juliet / cantilevered balcony on +Z upper floors
    if (hasBalcony && roomForExtra(1200)) {
      const balD = clamp(projCap * 0.62, 0.26, 0.58);
      const balW = w + 0.32;
      const slabY = -h * 0.5 - 0.12;
      place(gWin.trim, 0, slabY, balD * 0.5, balW, 0.12, balD, shadeColor(C_TRIM, 0.96));
      const railH = 0.88;
      place(gWin.dark, 0, slabY + 0.12 + railH, balD - 0.04, balW - 0.06, 0.045, 0.045, C_DARK);
      place(gWin.dark, 0, slabY + 0.16, balD - 0.04, balW - 0.06, 0.04, 0.04, C_DARK);
      place(gWin.dark, -balW * 0.5 + 0.04, slabY + 0.12 + railH, balD * 0.5, 0.045, 0.045, balD - 0.04, C_DARK);
      place(gWin.dark, balW * 0.5 - 0.04, slabY + 0.12 + railH, balD * 0.5, 0.045, 0.045, balD - 0.04, C_DARK);
      const balCount = clamp(Math.round(balW / 0.26), 4, 7);
      for (let b = 0; b <= balCount; b++) {
        const bx = -balW * 0.5 + 0.06 + ((balW - 0.12) * b) / balCount;
        const post = b === 0 || b === balCount;
        place(gWin.dark, bx, slabY + 0.14 + railH * 0.5, balD - 0.04, post ? 0.05 : 0.028, railH - 0.04, post ? 0.05 : 0.028, C_DARK);
      }
    }

    // Optional shutter panels
    if (hasShutters && roomForExtra(1400)) {
      const shW = Math.min(0.32, w * 0.28);
      for (const side of [-1, 1]) {
        place(gWin.wood, side * (w * 0.5 + shW * 0.5 + 0.07), 0, 0.055, shW, h - 0.04, 0.04, C_WOOD);
      }
    }

    windowSites.push({ face, cx, cy, zBase, w, h, sgn, isZ, projCap });
  }

  // +Z Ground floor flanking windows (avoiding entrance opening and jambs!)
  {
    const gy = sidewalkH + groundH * 0.52;
    const gh = clamp(groundH * 0.46, 1.1, 1.85);
    const leftSpan = (doorX0 - 0.35) - (-xHalf + 0.45);
    if (leftSpan >= 1.35) {
      const cnt = clamp(Math.floor(leftSpan / 3.4), 1, 3);
      const step = leftSpan / cnt;
      for (let i = 0; i < cnt; i++) {
        const wx = -xHalf + 0.45 + (i + 0.5) * step;
        const ww = clamp(step * 0.55, 0.85, 1.9);
        addWindow("+Z", wx, gy, zFront, ww, gh, false, style === "colonial_cantera");
      }
    }
    const rightSpan = (xHalf - 0.45) - (doorX1 + 0.35);
    if (rightSpan >= 1.35) {
      const cnt = clamp(Math.floor(rightSpan / 3.4), 1, 3);
      const step = rightSpan / cnt;
      for (let i = 0; i < cnt; i++) {
        const wx = doorX1 + 0.35 + (i + 0.5) * step;
        const ww = clamp(step * 0.55, 0.85, 1.9);
        addWindow("+Z", wx, gy, zFront, ww, gh, false, style === "colonial_cantera");
      }
    }
  }

  // +Z Upper floors windows
  {
    const usableW = Math.max(2.2, W - 1.2);
    const maxCols = upperFloors >= 4 ? 5 : 8;
    const cols = clamp(Math.round(usableW / Math.max(3.2, usableW / maxCols)), 1, maxCols);
    const step = usableW / cols;
    const ww = clamp(step * 0.52, 0.92, 2.05);
    const wh = clamp(floorH * 0.54, 1.15, 1.95);
    for (let fl = 0; fl < upperFloors; fl++) {
      const isTopRecess = hasTopRecess && fl === upperFloors - 1;
      const inset = isTopRecess ? topInset : 0;
      const fZ = zFront - inset - inset * 0.25;
      const cy = groundTopY + fl * floorH + floorH * 0.53;
      const bal = style !== "industrial_contemporary" && fl < 2 && cols <= 6;
      const shut = style === "colonial_cantera" || style === "neoclassical_tapatio";
      for (let c = 0; c < cols; c++) {
        const wx = -usableW * 0.5 + (c + 0.5) * step;
        addWindow("+Z", wx, cy, fZ, ww, wh, bal && (c % 2 === 0 || cols <= 3), shut && c % 2 === 1);
      }
    }
  }

  // -Z Rear windows (all floors)
  {
    const usableW = Math.max(2.2, W - 1.4);
    const maxCols = upperFloors >= 4 ? 4 : 6;
    const cols = clamp(Math.round(usableW / Math.max(3.8, usableW / maxCols)), 1, maxCols);
    const step = usableW / cols;
    const ww = clamp(step * 0.46, 0.85, 1.75);
    for (let c = 0; c < cols; c++) {
      const wx = -usableW * 0.5 + (c + 0.5) * step;
      addWindow("-Z", wx, sidewalkH + groundH * 0.56, zBack, ww, clamp(groundH * 0.42, 1.0, 1.55), false, false);
    }
    for (let fl = 0; fl < upperFloors; fl++) {
      const isTopRecess = hasTopRecess && fl === upperFloors - 1;
      const inset = isTopRecess ? topInset : 0;
      const cy = groundTopY + fl * floorH + floorH * 0.54;
      for (let c = 0; c < cols; c++) {
        const wx = -usableW * 0.5 + (c + 0.5) * step;
        addWindow("-Z", wx, cy, zBack + inset - inset * 0.25, ww, clamp(floorH * 0.48, 1.05, 1.65), false, false);
      }
    }
  }

  // +/-X Side windows
  {
    const usableD = Math.max(2.2, D - 1.4);
    const maxCols = upperFloors >= 4 ? 3 : 5;
    const cols = clamp(Math.round(usableD / Math.max(4.0, usableD / maxCols)), 1, maxCols);
    const step = usableD / cols;
    const ww = clamp(step * 0.45, 0.82, 1.65);
    for (const face of ["+X", "-X"]) {
      const baseX = face === "+X" ? xHalf : -xHalf;
      for (let c = 0; c < cols; c++) {
        const wz = -usableD * 0.5 + (c + 0.5) * step;
        addWindow(face, wz, sidewalkH + groundH * 0.56, baseX, ww, clamp(groundH * 0.40, 0.98, 1.50), false, false);
      }
      for (let fl = 0; fl < upperFloors; fl++) {
        const isTopRecess = hasTopRecess && fl === upperFloors - 1;
        const inset = isTopRecess ? topInset : 0;
        const fx = face === "+X" ? baseX - inset : baseX + inset;
        const cy = groundTopY + fl * floorH + floorH * 0.54;
        for (let c = 0; c < cols; c++) {
          const wz = -usableD * 0.5 + (c + 0.5) * step;
          addWindow(face, wz, cy, fx, ww, clamp(floorH * 0.48, 1.0, 1.62), false, style === "celosia_terracotta" && c % 2 === 0);
        }
      }
    }
  }

  // =========================================================================
  // 5. AZOTEA_ROOF (deck, parapet, tinaco, bulkhead, pergola, HVAC, solar)
  // =========================================================================
  const roofMaxAdd = Math.max(0.8, maxRoofTopY - roofY);
  const parapetTop = roofY + parapetH;
  const parT = clamp(Math.min(roofW, roofD) * 0.036, 0.16, 0.30);
  let pergolaBuilt = false;
  let pergX = 0, pergZ = 0, pergW = 0, pergD = 0, pergH = 0;
  let casX = 0, casZ = 0, casW = 0, casD = 0;
  {
    // Roof slab
    gRoof.trim.addBox(0, roofY - 0.04, roofZOff, Math.max(1.0, roofW - 0.08), 0.10, Math.max(1.0, roofD - 0.08), shadeColor(C_SIDEWALK, 0.88));
    // Perimeter parapet walls + coping cap
    gRoof.wall.addBox(0, roofY + parapetH * 0.5, rZFront - parT * 0.5, roofW, parapetH, parT, C_WALL);
    gRoof.wall.addBox(0, roofY + parapetH * 0.5, rZBack + parT * 0.5, roofW, parapetH, parT, C_WALL);
    gRoof.wall.addBox(-rXHalf + parT * 0.5, roofY + parapetH * 0.5, roofZOff, parT, parapetH, Math.max(0.4, roofD - parT * 2), C_WALL);
    gRoof.wall.addBox(rXHalf - parT * 0.5, roofY + parapetH * 0.5, roofZOff, parT, parapetH, Math.max(0.4, roofD - parT * 2), C_WALL);

    const copeH = 0.075;
    gRoof.trim.addBox(0, parapetTop + copeH * 0.5, rZFront - parT * 0.5, roofW + 0.08, copeH, parT + 0.08, C_TRIM);
    gRoof.trim.addBox(0, parapetTop + copeH * 0.5, rZBack + parT * 0.5, roofW + 0.08, copeH, parT + 0.08, C_TRIM);
    gRoof.trim.addBox(-rXHalf + parT * 0.5, parapetTop + copeH * 0.5, roofZOff, parT + 0.08, copeH, roofD - parT * 1.4, C_TRIM);
    gRoof.trim.addBox(rXHalf - parT * 0.5, parapetTop + copeH * 0.5, roofZOff, parT + 0.08, copeH, roofD - parT * 1.4, C_TRIM);

    // Corner piers on parapet
    const cpH = Math.min(0.24, Math.max(0.10, roofMaxAdd - parapetH - 0.08));
    for (const sx of [-rXHalf + parT * 0.6, rXHalf - parT * 0.6]) {
      for (const sz of [rZBack + parT * 0.6, rZFront - parT * 0.6]) {
        gRoof.trim.addBox(sx, parapetTop + copeH + cpH * 0.5, sz, parT + 0.10, cpH, parT + 0.10, shadeColor(C_TRIM, 1.04));
      }
    }

    // Tinaco water tank(s) on steel tripod/quad stand (classic matte charcoal or beige, NEVER blue)
    const tinCount = roofW * roofD >= 380 ? 2 : 1;
    const tinStandH = clamp(roofMaxAdd * 0.28, 0.28, 0.62);
    const tinH = clamp(roofMaxAdd * 0.44, 0.68, 1.15);
    const tinR = clamp(Math.min(roofW, roofD) * 0.095, 0.36, 0.58);
    const tinBaseX = -rXHalf + Math.min(roofW * 0.26, tinR + 1.05);
    const tinBaseZ = rZBack + Math.min(roofD * 0.26, tinR + 1.05);
    for (let t = 0; t < tinCount; t++) {
      const tx = tinBaseX + t * (tinR * 2.55);
      const tz = tinBaseZ;
      if (tx + tinR > rXHalf - 0.5) break;
      const legOff = tinR * 0.72;
      for (const lx of [-legOff, legOff]) {
        for (const lz of [-legOff, legOff]) {
          gRoof.dark.addBox(tx + lx, roofY + tinStandH * 0.5, tz + lz, 0.055, tinStandH, 0.055, C_DARK);
        }
      }
      gRoof.dark.addBox(tx, roofY + tinStandH, tz, tinR * 1.9, 0.055, tinR * 1.9, C_DARK);
      const ty = roofY + tinStandH + 0.025;
      gRoof.dark.addCylinder(tx, ty, tz, tinR, tinR, tinH, 12, C_TINACO);
      gRoof.dark.addRing(tx, ty + tinH * 0.28, tz, tinR - 0.015, tinR + 0.025, 0.06, 12, shadeColor(C_TINACO, 1.12));
      gRoof.dark.addRing(tx, ty + tinH * 0.64, tz, tinR - 0.015, tinR + 0.025, 0.06, 12, shadeColor(C_TINACO, 1.12));
      gRoof.dark.addCylinder(tx, ty + tinH, tz, tinR, tinR * 0.55, 0.14, 12, shadeColor(C_TINACO, 1.05));
      gRoof.dark.addCylinder(tx, ty + tinH + 0.14, tz, tinR * 0.34, tinR * 0.34, 0.08, 10, shadeColor(C_TINACO, 0.85));
      gRoof.dark.addCylinder(tx + tinR + 0.08, roofY, tz, 0.032, 0.032, tinStandH + tinH * 0.25, 6, C_DARK);
    }

    // Stair bulkhead / access caseta
    casW = clamp(roofW * 0.24, 1.45, Math.min(3.8, roofW * 0.36));
    casD = clamp(roofD * 0.24, 1.45, Math.min(3.8, roofD * 0.36));
    const casH = Math.min(roofMaxAdd - 0.16, Math.max(parapetH + 0.55, 1.45));
    casX = rXHalf - parT - casW * 0.5 - Math.min(0.4, roofW * 0.05);
    casZ = rZBack + parT + casD * 0.5 + Math.min(0.4, roofD * 0.05);
    gRoof.wall.addBox(casX, roofY + casH * 0.5, casZ, casW, casH, casD, C_WALL_ALT);
    gRoof.trim.addBox(casX, roofY + casH + 0.05, casZ, casW + 0.18, 0.10, casD + 0.18, C_TRIM);
    gRoof.dark.addBox(casX, roofY + Math.min(casH - 0.18, 1.05) * 0.5 + 0.02, casZ + casD * 0.5 + 0.02, Math.min(0.85, casW * 0.48), Math.min(casH - 0.18, 1.05), 0.05, C_DARK);

    // Rooftop pergola / shade canopy (front terrace zone)
    pergW = clamp(roofW * 0.48, 2.0, Math.min(9.0, Math.max(2.0, roofW - parT * 2 - 0.8)));
    pergD = clamp(roofD * 0.36, 1.6, Math.min(5.2, Math.max(1.6, roofD - parT * 2 - 0.8)));
    pergH = Math.min(roofMaxAdd - 0.24, Math.max(parapetH + 0.42, 1.38));
    pergX = clamp(-rXHalf * 0.12, -rXHalf + parT + pergW * 0.5 + 0.25, rXHalf - parT - pergW * 0.5 - 0.25);
    pergZ = rZFront - parT - pergD * 0.5 - Math.min(0.45, roofD * 0.08);
    if (pergZ - pergD * 0.5 > casZ + casD * 0.35 || roofW >= 7.0) {
      pergolaBuilt = true;
      const pPost = 0.09;
      for (const lx of [-pergW * 0.46, pergW * 0.46]) {
        for (const lz of [-pergD * 0.44, pergD * 0.44]) {
          gRoof.wood.addBox(pergX + lx, roofY + pergH * 0.5, pergZ + lz, pPost, pergH, pPost, C_WOOD);
        }
      }
      gRoof.wood.addBox(pergX, roofY + pergH, pergZ - pergD * 0.44, pergW + 0.24, 0.12, 0.12, C_WOOD);
      gRoof.wood.addBox(pergX, roofY + pergH, pergZ + pergD * 0.44, pergW + 0.24, 0.12, 0.12, C_WOOD);
      const baseSlatN = clamp(Math.round(pergW / 0.55), 5, 14);
      for (let s = 0; s < baseSlatN; s++) {
        const sx = pergX - pergW * 0.48 + ((pergW * 0.96) * s) / (baseSlatN - 1);
        gRoof.wood.addBox(sx, roofY + pergH + 0.09, pergZ, 0.06, 0.07, pergD + 0.20, shadeColor(C_WOOD, 1.06));
      }
    }

    // HVAC condenser units
    const hvacCount = clamp(Math.floor((roofW * roofD) / 220) + 1, 1, 4);
    for (let h = 0; h < hvacCount; h++) {
      const hx = clamp(rXHalf - parT - 0.95 - h * 1.15, -rXHalf + 0.95, rXHalf - 0.95);
      const hz = clamp(roofZOff + 0.15 + (h % 2) * 0.9, rZBack + 1.0, rZFront - 1.0);
      gRoof.dark.addBox(hx, roofY + 0.06, hz, 0.88, 0.12, 0.62, C_PLINTH);
      gRoof.trim.addBox(hx, roofY + 0.42, hz, 0.78, 0.60, 0.52, shadeColor(C_SIDEWALK, 0.95));
      gRoof.dark.addCylinder(hx, roofY + 0.42, hz + 0.27, 0.22, 0.22, 0.03, 10, C_DARK);
      gRoof.dark.addRing(hx, roofY + 0.42, hz + 0.26, 0.19, 0.23, 0.04, 10, C_BRASS);
    }

    // Roof scuppers (gargolas) on side parapet
    for (const side of [-1, 1]) {
      const sx = side * (rXHalf + Math.min(0.12, maxSideProj * 0.6));
      gRoof.trim.addBox(sx, roofY + 0.16, roofZOff + rZBack * 0.25, 0.18, 0.10, 0.16, C_TERRA);
    }

    // Solar water heater (warm bronze/copper tubes + charcoal tank — ZERO blue!)
    const solX = clamp(casX - casW * 0.65 - 0.85, -rXHalf + 1.2, rXHalf - 1.2);
    const solZ = clamp(rZBack + parT + 1.15, rZBack + 0.9, rZFront - 1.2);
    if (roofW >= 6.0 && roofD >= 5.6 && roofMaxAdd >= 1.15) {
      gRoof.dark.addBox(solX - 0.48, roofY + 0.36, solZ, 0.05, 0.72, 0.05, C_DARK);
      gRoof.dark.addBox(solX + 0.48, roofY + 0.36, solZ, 0.05, 0.72, 0.05, C_DARK);
      gRoof.dark.addCylinder(solX - 0.55, roofY + 0.78, solZ - 0.15, 0.18, 0.18, 1.10, 10, C_TINACO);
      for (let i = 0; i < 6; i++) {
        const tx = solX - 0.45 + i * 0.18;
        gRoof.brass.addTube(
          [
            [tx, roofY + 0.74, solZ - 0.08],
            [tx, roofY + 0.18, solZ + 0.72],
          ],
          0.028,
          6,
          shadeColor(C_BRASS, 0.86 + (i % 2) * 0.12)
        );
      }
    }
  }

  // =========================================================================
  // 6. ADAPTIVE TRIANGLE BUDGET ENGINE (deterministic authentic detail passes)
  // =========================================================================
  const needMore = () => countSceneTris(scene) < triTarget;

  // Pass A: Facade roofline dentil cornice blocks on all 4 facades
  if (needMore()) {
    const dentY = roofY - 0.31;
    const dentSides = [
      { isZ: true, pos: rZFront + Math.min(0.06, maxFrontProj * 0.25), span: roofW - 0.6, off: 0 },
      { isZ: true, pos: rZBack - Math.min(0.06, maxRearProj * 0.35), span: roofW - 0.6, off: 0 },
      { isZ: false, pos: rXHalf + Math.min(0.06, maxSideProj * 0.35), span: roofD - 0.6, off: roofZOff },
      { isZ: false, pos: -rXHalf - Math.min(0.06, maxSideProj * 0.35), span: roofD - 0.6, off: roofZOff },
    ];
    for (const s of dentSides) {
      if (!needMore()) break;
      const cnt = clamp(Math.round(s.span / 0.34), 8, 42);
      for (let i = 0; i < cnt && needMore(); i++) {
        const u = s.off - s.span * 0.5 + ((i + 0.5) * s.span) / cnt;
        if (s.isZ) {
          gMass.trim.addBox(u, dentY, s.pos, 0.13, 0.11, 0.09, shadeColor(C_TRIM, 1.05));
        } else {
          gMass.trim.addBox(s.pos, dentY, u, 0.09, 0.11, 0.13, shadeColor(C_TRIM, 1.05));
        }
      }
    }
  }

  // Pass B: Terracotta celosia / parota louver blades across window frames
  if (needMore()) {
    for (let wi = 0; wi < windowSites.length && needMore(); wi++) {
      const ws = windowSites[wi];
      const fins = clamp(Math.round(ws.h / 0.22), 4, 8);
      const isTerra = style === "celosia_terracotta" || wi % 3 === 0;
      const prim = isTerra ? gWin.terra : gWin.wood;
      const col = isTerra ? C_TERRA : C_WOOD;
      for (let k = 0; k < fins && needMore(); k++) {
        const fy = ws.cy - ws.h * 0.42 + ((ws.h * 0.84) * k) / Math.max(1, fins - 1);
        const lz = 0.075;
        if (ws.isZ) {
          prim.addBox(ws.cx, fy, ws.zBase + ws.sgn * lz, Math.max(0.18, ws.w - 0.14), 0.028, 0.055, col);
        } else {
          prim.addBox(ws.zBase + ws.sgn * lz, fy, ws.cx, 0.055, 0.028, Math.max(0.18, ws.w - 0.14), col);
        }
      }
    }
  }

  // Pass C: Decorative roof parapet balusters around all 4 parapet tops
  if (needMore()) {
    const capSpace = Math.max(0.08, roofMaxAdd - parapetH - 0.09);
    const bH = clamp(capSpace * 0.72, 0.12, 0.26);
    const edges = [
      { isZ: true, pos: rZFront - parT * 0.5, span: roofW - 0.8, off: 0 },
      { isZ: true, pos: rZBack + parT * 0.5, span: roofW - 0.8, off: 0 },
      { isZ: false, pos: rXHalf - parT * 0.5, span: roofD - 0.8, off: roofZOff },
      { isZ: false, pos: -rXHalf + parT * 0.5, span: roofD - 0.8, off: roofZOff },
    ];
    for (const e of edges) {
      if (!needMore()) break;
      const cnt = clamp(Math.round(e.span / 0.28), 8, 60);
      for (let i = 0; i < cnt && needMore(); i++) {
        const u = e.off - e.span * 0.5 + ((i + 0.5) * e.span) / cnt;
        if (e.isZ) {
          gRoof.trim.addBox(u, parapetTop + 0.075 + bH * 0.5, e.pos, 0.08, bH, 0.08, shadeColor(C_TRIM, 1.03));
        } else {
          gRoof.trim.addBox(e.pos, parapetTop + 0.075 + bH * 0.5, u, 0.08, bH, 0.08, shadeColor(C_TRIM, 1.03));
        }
      }
    }
  }

  // Pass D: Azotea pergola fine terracotta barrel-tile courses & cross slats
  if (needMore() && pergolaBuilt) {
    const tileCols = clamp(Math.round(pergW / 0.19), 8, 36);
    const tileRows = clamp(Math.round(pergD / 0.28), 5, 16);
    for (let r = 0; r < tileRows && needMore(); r++) {
      const rz = pergZ - pergD * 0.44 + ((pergD * 0.88) * r) / Math.max(1, tileRows - 1);
      for (let c = 0; c < tileCols && needMore(); c++) {
        const rx = pergX - pergW * 0.46 + ((pergW * 0.92) * c) / Math.max(1, tileCols - 1);
        gRoof.terra.addBox(rx, roofY + pergH + 0.145, rz, Math.max(0.08, pergW / tileCols * 0.72), 0.055, Math.max(0.10, pergD / tileRows * 0.78), shadeColor(C_TERRA, 0.90 + ((r + c) % 4) * 0.055));
      }
    }
  }

  // Pass E: Upper-facade terracotta celosia breeze-block relief grid (front + back)
  if (needMore()) {
    const bandY0 = groundTopY + 0.12;
    const bandY1 = mainFacadeTopY - 0.42;
    if (bandY1 > bandY0 + 0.5) {
      const strips = [
        { x: -xHalf + 0.55, z: zFront + 0.06 },
        { x: xHalf - 0.55, z: zFront + 0.06 },
        { x: -xHalf + 0.55, z: zBack - 0.06 },
        { x: xHalf - 0.55, z: zBack - 0.06 },
      ];
      for (const st of strips) {
        if (!needMore()) break;
        const rows = clamp(Math.round((bandY1 - bandY0) / 0.24), 4, 34);
        for (let r = 0; r < rows && needMore(); r++) {
          const ry = bandY0 + ((bandY1 - bandY0) * r) / Math.max(1, rows - 1);
          for (let c = 0; c < 4 && needMore(); c++) {
            const ox = (c - 1.5) * 0.16;
            gMass.terra.addBox(st.x + ox, ry, st.z, 0.09, 0.09, 0.07, shadeColor(C_TERRA, 0.92 + ((r + c) % 3) * 0.06));
          }
        }
      }
    }
  }

  // Pass F: Rooftop terracotta tile pavers & gravel ballast grid (skips caseta footprint)
  if (needMore()) {
    const innerW = Math.max(1.2, roofW - parT * 2 - 0.45);
    const innerD = Math.max(1.2, roofD - parT * 2 - 0.45);
    let passIdx = 0;
    while (needMore() && passIdx < 3) {
      const cols = clamp(12 + passIdx * 6, 8, 28);
      const rows = clamp(10 + passIdx * 5, 8, 24);
      const dx = innerW / cols;
      const dz = innerD / rows;
      const yOff = 0.02 + passIdx * 0.015;
      for (let r = 0; r < rows && needMore(); r++) {
        const pz = roofZOff - innerD * 0.5 + (r + 0.5) * dz;
        for (let c = 0; c < cols && needMore(); c++) {
          const px = -innerW * 0.5 + (c + 0.5) * dx;
          if (Math.abs(px - casX) < casW * 0.55 && Math.abs(pz - casZ) < casD * 0.55) continue;
          const sz = clamp(0.18 + passIdx * 0.02, 0.08, Math.min(dx, dz) * 0.62);
          gRoof.sw.addBox(px, roofY + yOff, pz, sz, 0.032, sz * 0.92, shadeColor(C_SIDEWALK, 0.86 + ((r * 5 + c * 3 + passIdx) % 5) * 0.04));
        }
      }
      passIdx++;
    }
  }

  // Pass G: Final fine rustication quoins along facade corners (fallback guarantee)
  if (needMore()) {
    const cornerPos = [
      [-xHalf + 0.20, zFront + 0.075],
      [xHalf - 0.20, zFront + 0.075],
      [-xHalf + 0.20, zBack - 0.075],
      [xHalf - 0.20, zBack - 0.075],
    ];
    let layer = 0;
    while (needMore() && layer < 40) {
      const qy = sidewalkH + 0.35 + ((mainFacadeTopY - sidewalkH - 0.8) * (layer + 0.5)) / 40;
      for (let ci = 0; ci < cornerPos.length && needMore(); ci++) {
        const [qx, qz] = cornerPos[ci];
        gMass.trim.addBox(qx, qy, qz, 0.26, 0.11, 0.06, shadeColor(C_TRIM, layer % 2 === 0 ? 1.04 : 0.92));
      }
      layer++;
    }
  }

  // =========================================================================
  // Build GLB and manifest.json
  // =========================================================================
  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(glbPath);

  const manifest = {
    id: SHARD.id,
    wave: SHARD.wave,
    title: SHARD.title,
    category: SHARD.category,
    version: "1.0.0",
    license: "MIT",
    authorAlias: "agyr",
    glbFile: SHARD.glbFile,
    builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat,
    lon: SHARD.lon,
    catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg,
    streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM,
    uiAccentHex: uiHex,
    parts: SHARD.requiredParts,
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };

  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { glbPath, manifestPath, stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log(
    "Built " + res.manifest.id + " | " + res.stats.triangles + " tris | " + res.stats.vertices + " verts | " + res.stats.kb + " KB"
  );
}
