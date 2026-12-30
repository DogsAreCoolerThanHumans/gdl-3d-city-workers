#!/usr/bin/env node
/**
 * Standalone Procedural Builder: B7894 - Bloque Real Vallarta Calle Sebastian Bach #1394
 * Wave 27 (block) | License: MIT | Author: agyr
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {"id":"B7894","wave":27,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #1394","lat":20.667627,"lon":-103.426291,"catedralOffsetM":[-8191.5,0,1006.7],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":18.3,"heightY":17.1,"depthZ":11},"uiAccentHex":"#C87A3B","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"architecturalBrief":"Centimeter-exact 5-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 670.1m from spawn). Footprint 18.3x11.0m, height 17.1m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B7894_real_vallarta_calle_sebastian_bach_1394","glbFile":"B7894_real_vallarta_calle_sebastian_bach_1394.glb"};
const D = {"style":"tapatia_modernista","stories":5,"balPat":0,"curbStep":1.313,"bayStep":1.813,"tactStep":0.813,"agaveBlades":7,"quoins":9,"dentils":14,"balusters":3,"balPlanters":false,"louvers":2,"celRows":4,"tinSegs":12,"solTubes":8,"solSegs":8,"vents":2,"maxSideBays":3,"maxRearBays":3};

const hash = (s) => {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h >>> 0;
};
const mkRng = (seed) => {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const warmHex = (hex, fb = "#D8914E") => {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return fb;
  let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const l = Math.round(r * 0.35 + g * 0.45 + b * 0.2);
    r = clamp(l + 38, 40, 235); g = clamp(l + 12, 30, 200); b = clamp(l - 28, 16, 145);
  }
  const h = (n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0").toUpperCase();
  return "#" + h(r) + h(g) + h(b);
};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 1];
const AO_G = { aoStrength: 0.35, groundY: 0 };

function qZ(mb, cx, cy, z, w, h, dir, col, ao = 0.22) {
  const hw = w * 0.5, hh = h * 0.5, o = { aoStrength: ao, groundY: 0 };
  if (dir >= 0) mb.addFlatQuad([cx - hw, cy - hh, z], [cx + hw, cy - hh, z], [cx + hw, cy + hh, z], [cx - hw, cy + hh, z], col, o);
  else mb.addFlatQuad([cx + hw, cy - hh, z], [cx - hw, cy - hh, z], [cx - hw, cy + hh, z], [cx + hw, cy + hh, z], col, o);
}
function qX(mb, x, cy, cz, d, h, dir, col, ao = 0.22) {
  const hd = d * 0.5, hh = h * 0.5, o = { aoStrength: ao, groundY: 0 };
  if (dir >= 0) mb.addFlatQuad([x, cy - hh, cz + hd], [x, cy - hh, cz - hd], [x, cy + hh, cz - hd], [x, cy + hh, cz + hd], col, o);
  else mb.addFlatQuad([x, cy - hh, cz - hd], [x, cy - hh, cz + hd], [x, cy + hh, cz + hd], [x, cy + hh, cz - hd], col, o);
}

function addCurbStone(mb, cx, cz, w, d, h, col) {
  const lip = Math.min(0.055, d * 0.22), hw = w * 0.5, hd = d * 0.5;
  const x0 = cx - hw, x1 = cx + hw, zb = cz - hd, zf = cz + hd, zv = zf - lip, ym = h - lip;
  mb.addFlatQuad([x0, 0, zf], [x1, 0, zf], [x1, ym, zf], [x0, ym, zf], shadeColor(col, 0.90), AO_G);
  mb.addFlatQuad([x0, ym, zf], [x1, ym, zf], [x1, h, zv], [x0, h, zv], shadeColor(col, 1.04), AO_G);
  mb.addFlatQuad([x0, h, zv], [x1, h, zv], [x1, h, zb], [x0, h, zb], col, AO_G);
  mb.addFlatQuad([x1, 0, zb], [x0, 0, zb], [x0, h, zb], [x1, h, zb], shadeColor(col, 0.85), AO_G);
  mb.addFlatQuad([x1, 0, zf], [x1, 0, zb], [x1, h, zb], [x1, h, zv], shadeColor(col, 0.92), AO_G);
  mb.addFlatQuad([x1, 0, zf], [x1, h, zv], [x1, ym, zf], [x1, ym, zf], shadeColor(col, 0.92), AO_G);
  mb.addFlatQuad([x0, 0, zb], [x0, 0, zf], [x0, ym, zf], [x0, h, zv], shadeColor(col, 0.88), AO_G);
  mb.addFlatQuad([x0, 0, zb], [x0, h, zv], [x0, h, zb], [x0, h, zb], shadeColor(col, 0.88), AO_G);
}

function addPlanter(mbSt, mbFo, cx, y0, cz, rx, rz, h, stCol, lfCol, blades) {
  const t = 0.09, r = 0.05;
  mbSt.addBox(cx, y0 + h * 0.5, cz + rz * 0.5 - t * 0.5, rx, h, t, stCol, AO_G);
  mbSt.addBox(cx, y0 + h * 0.5, cz - rz * 0.5 + t * 0.5, rx, h, t, stCol, AO_G);
  mbSt.addBox(cx - rx * 0.5 + t * 0.5, y0 + h * 0.5, cz, t, h, Math.max(0.08, rz - t * 2), stCol, AO_G);
  mbSt.addBox(cx + rx * 0.5 - t * 0.5, y0 + h * 0.5, cz, t, h, Math.max(0.08, rz - t * 2), stCol, AO_G);
  mbSt.addBox(cx, y0 + h + r * 0.5, cz, rx + 0.05, r, rz + 0.05, shadeColor(stCol, 1.07), AO_G);
  const sy = y0 + h - 0.04;
  mbSt.addBox(cx, sy - 0.03, cz, Math.max(0.1, rx - t * 2), 0.06, Math.max(0.1, rz - t * 2), shadeColor(stCol, 0.34), AO_G);
  const n = Math.max(2, Math.round(rx / 0.85));
  for (let p = 0; p < n; p++) {
    const px = n === 1 ? cx : cx - rx * 0.28 + (p / (n - 1)) * rx * 0.56;
    for (let i = 0; i < blades; i++) {
      const a = (i / blades) * Math.PI * 2 + p * 0.65, tr = i % 2 === 0 ? 1 : 0.68;
      const len = Math.min(0.42, rz * 0.68) * tr, rs = 0.32 + 0.16 * (1 - tr * 0.4);
      const ca = Math.cos(a), sa = Math.sin(a), sx = -sa * 0.044, sz = ca * 0.044;
      const lc = shadeColor(lfCol, 0.88 + (i % 3) * 0.11);
      mbFo.addFlatQuad(
        [px + ca * 0.03 - sx, sy + 0.04, cz + sa * 0.03 - sz],
        [px + ca * 0.03 + sx, sy + 0.04, cz + sa * 0.03 + sz],
        [px + ca * len, sy + rs, cz + sa * len],
        [px + ca * len, sy + rs, cz + sa * len],
        lc, { aoStrength: 0.22 }
      );
    }
  }
}

function addFrontWin(mbT, mbI, mbG, mbL, cx, cy, zOut, w, h, rec, o) {
  const ct = o.ct, ir = o.ir, gl = o.gl, lw = o.lw;
  const zg = zOut - rec, zf = zg + 0.04, zm = zOut - rec * 0.5;
  // Crisp jamb reveals (inward quads - ultra lean & shadow-accurate)
  mbT.addFlatQuad([cx - w * 0.5, cy - h * 0.5, zOut], [cx - w * 0.5, cy - h * 0.5, zg], [cx - w * 0.5, cy + h * 0.5, zg], [cx - w * 0.5, cy + h * 0.5, zOut], shadeColor(ct, 0.85), AO_G);
  mbT.addFlatQuad([cx + w * 0.5, cy - h * 0.5, zg], [cx + w * 0.5, cy - h * 0.5, zOut], [cx + w * 0.5, cy + h * 0.5, zOut], [cx + w * 0.5, cy + h * 0.5, zg], shadeColor(ct, 0.85), AO_G);
  mbT.addFlatQuad([cx - w * 0.5, cy + h * 0.5, zOut], [cx - w * 0.5, cy + h * 0.5, zg], [cx + w * 0.5, cy + h * 0.5, zg], [cx + w * 0.5, cy + h * 0.5, zOut], shadeColor(ct, 0.72), AO_G);
  mbT.addFlatQuad([cx - w * 0.5, cy - h * 0.5, zg], [cx - w * 0.5, cy - h * 0.5, zOut], [cx + w * 0.5, cy - h * 0.5, zOut], [cx + w * 0.5, cy - h * 0.5, zg], shadeColor(ct, 0.96), AO_G);
  // Projecting sill & hood
  const sp = o.sill ?? 0.13, hp = o.hood ?? 0.14;
  mbT.addBox(cx, cy - h * 0.5 - 0.055, zOut + sp * 0.5 - 0.01, w + 0.22, 0.11, sp + 0.06, shadeColor(ct, 1.04), { ...AO_G, skipBottom: o.skipBot });
  mbT.addBox(cx, cy + h * 0.5 + 0.06, zOut + hp * 0.5 - 0.01, w + 0.24, 0.12, hp + 0.06, shadeColor(ct, 1.02), { ...AO_G, skipBottom: false });
  if (o.casings) {
    qZ(mbT, cx - w * 0.5 - 0.06, cy, zOut + 0.03, 0.12, h + 0.04, 1, shadeColor(ct, 0.98), 0.30);
    qZ(mbT, cx + w * 0.5 + 0.06, cy, zOut + 0.03, 0.12, h + 0.04, 1, shadeColor(ct, 0.98), 0.30);
  }
  // Lean iron frame, mullion & transom
  const iw = Math.max(0.24, w - 0.08), ih = Math.max(0.24, h - 0.08);
  qZ(mbI, cx, cy + ih * 0.5 - 0.03, zf, iw, 0.06, 1, ir, 0.30);
  qZ(mbI, cx, cy - ih * 0.5 + 0.03, zf, iw, 0.06, 1, ir, 0.30);
  qZ(mbI, cx - iw * 0.5 + 0.03, cy, zf, 0.06, ih, 1, ir, 0.30);
  qZ(mbI, cx + iw * 0.5 - 0.03, cy, zf, 0.06, ih, 1, ir, 0.30);
  qZ(mbI, cx, cy, zf, 0.045, ih, 1, ir, 0.30);
  if (o.cols === 3) {
    qZ(mbI, cx - iw * 0.17, cy, zf, 0.04, ih, 1, ir, 0.30);
    qZ(mbI, cx + iw * 0.17, cy, zf, 0.04, ih, 1, ir, 0.30);
  }
  qZ(mbI, cx, cy + ih * 0.22, zf, iw, 0.045, 1, ir, 0.30);
  if (o.grille) {
    const nb = clamp(Math.round(iw / 0.38), 2, 5);
    for (let b = 1; b < nb; b++) {
      qZ(mbI, cx - iw * 0.5 + (iw * b) / nb, cy, zOut - 0.015, 0.028, ih, 1, shadeColor(ir, 0.86), 0.28);
    }
    qZ(mbI, cx, cy - ih * 0.10, zOut - 0.015, iw, 0.028, 1, shadeColor(ir, 0.86), 0.28);
  }
  if (o.louvers) {
    for (let l = 0; l < o.louvers; l++) {
      const ly = cy - ih * 0.34 + (l / Math.max(1, o.louvers - 1)) * ih * 0.68;
      qZ(mbI, cx, ly, zOut + 0.025, iw * 0.94, 0.035, 1, shadeColor(o.wood ?? ir, 0.94), 0.28);
    }
  }
  if (o.lit) {
    qZ(mbL, cx, cy, zg - 0.024, iw - 0.02, ih - 0.02, 1, lw, 0.08);
    qZ(mbG, cx, cy, zg + 0.008, iw - 0.02, ih - 0.02, 1, shadeColor(gl, 1.15), 0.16);
  } else {
    qZ(mbG, cx, cy, zg + 0.008, iw - 0.02, ih - 0.02, 1, gl, 0.20);
  }
}

function addSideWin(mbT, mbI, mbG, mbL, xOut, cy, cz, w, h, dir, o) {
  const ct = o.ct, ir = o.ir, gl = o.gl, lw = o.lw, iw = w - 0.08, ih = h - 0.08;
  mbT.addBox(xOut + dir * 0.055, cy - h * 0.5 - 0.05, cz, 0.13, 0.10, w + 0.20, shadeColor(ct, 1.04), { ...AO_G, skipBottom: true });
  mbT.addBox(xOut + dir * 0.05, cy + h * 0.5 + 0.055, cz, 0.11, 0.11, w + 0.20, shadeColor(ct, 1.02), AO_G);
  qX(mbI, xOut + dir * 0.055, cy, cz - iw * 0.5 + 0.03, 0.06, ih, dir, ir, 0.30);
  qX(mbI, xOut + dir * 0.055, cy, cz + iw * 0.5 - 0.03, 0.06, ih, dir, ir, 0.30);
  qX(mbI, xOut + dir * 0.055, cy, cz, 0.04, ih, dir, ir, 0.30);
  qX(mbI, xOut + dir * 0.055, cy + ih * 0.20, cz, iw, 0.04, dir, ir, 0.30);
  if (o.lit) qX(mbL, xOut + dir * 0.022, cy, cz, iw - 0.04, ih - 0.04, dir, lw, 0.08);
  qX(mbG, xOut + dir * 0.036, cy, cz, iw - 0.04, ih - 0.04, dir, o.lit ? shadeColor(gl, 1.15) : gl, 0.18);
}

function addRearWin(mbT, mbI, mbG, mbL, cx, cy, zOut, w, h, o) {
  const ct = o.ct, ir = o.ir, gl = o.gl, lw = o.lw, iw = w - 0.08, ih = h - 0.08;
  mbT.addBox(cx, cy - h * 0.5 - 0.05, zOut - 0.055, w + 0.20, 0.10, 0.13, shadeColor(ct, 1.04), { ...AO_G, skipBottom: true });
  mbT.addBox(cx, cy + h * 0.5 + 0.055, zOut - 0.05, w + 0.20, 0.11, 0.11, shadeColor(ct, 1.02), AO_G);
  qZ(mbI, cx - iw * 0.5 + 0.03, cy, zOut - 0.055, 0.06, ih, -1, ir, 0.30);
  qZ(mbI, cx + iw * 0.5 - 0.03, cy, zOut - 0.055, 0.06, ih, -1, ir, 0.30);
  qZ(mbI, cx, cy, zOut - 0.055, 0.04, ih, -1, ir, 0.30);
  qZ(mbI, cx, cy + ih * 0.20, zOut - 0.055, iw, 0.04, -1, ir, 0.30);
  if (o.lit) qZ(mbL, cx, cy, zOut - 0.022, iw - 0.04, ih - 0.04, -1, lw, 0.08);
  qZ(mbG, cx, cy, zOut - 0.036, iw - 0.04, ih - 0.04, -1, o.lit ? shadeColor(gl, 1.15) : gl, 0.18);
}

function addBalcony(mbT, mbI, mbW, mbF, cx, ySlab, fz, bw, bd, rh, o) {
  const ct = o.ct, ir = o.ir, wd = o.wd, ac = o.ac, br = o.br;
  mbT.addBox(cx, ySlab - 0.075, fz + bd * 0.5, bw, 0.15, bd, shadeColor(ct, 0.99), AO_G);
  mbW.addBox(cx, ySlab - 0.165, fz + bd * 0.48, bw - 0.08, 0.03, bd - 0.08, shadeColor(wd, 0.90), AO_G);
  const nc = Math.max(2, Math.round(bw / 1.3));
  for (let i = 0; i < nc; i++) {
    const bx = cx - bw * 0.38 + (i / (nc - 1)) * bw * 0.76;
    mbT.addBox(bx, ySlab - 0.25, fz + bd * 0.34, 0.12, 0.18, bd * 0.62, shadeColor(ct, 0.90), AO_G);
  }
  const rz = fz + bd - 0.04, xL = cx - bw * 0.5 + 0.04, xR = cx + bw * 0.5 - 0.04;
  if (o.solidLow) {
    const lh = rh * 0.5;
    mbT.addBox(cx, ySlab + lh * 0.5, rz, bw, lh, 0.09, shadeColor(ac, 0.96), AO_G);
    mbT.addBox(xL, ySlab + lh * 0.5, fz + bd * 0.5, 0.09, lh, bd, shadeColor(ac, 0.92), AO_G);
    mbT.addBox(xR, ySlab + lh * 0.5, fz + bd * 0.5, 0.09, lh, bd, shadeColor(ac, 0.92), AO_G);
    mbT.addBox(cx, ySlab + lh + 0.03, rz, bw + 0.06, 0.06, 0.13, ct, AO_G);
  }
  const p0 = ySlab + (o.solidLow ? rh * 0.5 : 0), ph = ySlab + rh - p0;
  mbI.addBox(cx, ySlab + rh, rz, bw, 0.046, 0.052, ir, AO_G);
  mbI.addBox(xL, ySlab + rh, fz + bd * 0.5, 0.048, 0.046, bd, ir, AO_G);
  mbI.addBox(xR, ySlab + rh, fz + bd * 0.5, 0.048, 0.046, bd, ir, AO_G);
  for (const px of [xL, xR]) {
    mbI.addBox(px, p0 + ph * 0.5, rz, 0.05, ph, 0.05, ir, { ...AO_G, skipBottom: true });
    mbI.addBox(px, ySlab + rh + 0.03, rz, 0.07, 0.035, 0.07, br, { ...AO_G, skipBottom: true });
  }
  if (!o.solidLow) mbI.addBox(cx, ySlab + 0.09, rz, bw - 0.04, 0.032, 0.032, ir, AO_G);
  const nb = Math.max(3, o.balusters);
  for (let i = 1; i < nb; i++) {
    const bx = xL + ((xR - xL) * i) / nb;
    mbI.addBox(bx, p0 + ph * 0.5, rz, 0.024, ph, 0.024, shadeColor(ir, 0.90), { ...AO_G, skipBottom: true });
  }
  if (o.planter && bw >= 1.5) {
    const pw = Math.min(0.86, bw * 0.44), px = cx + (o.pSide ?? 1) * bw * 0.22, pz = rz - 0.14;
    mbW.addBox(px, ySlab + 0.11, pz, pw, 0.22, 0.20, shadeColor(ac, 0.86), AO_G);
    mbF.addSphere(px - pw * 0.22, ySlab + 0.26, pz, 0.10, 0.09, 0.09, 4, 5, o.fol, { aoStrength: 0.22 });
    mbF.addSphere(px + pw * 0.22, ySlab + 0.26, pz, 0.10, 0.09, 0.09, 4, 5, shadeColor(o.fol, 1.08), { aoStrength: 0.22 });
  }
}

function addCelosia(mb, cx, y0, zf, w, h, rows, cols, col) {
  const cw = w / cols, ch = h / rows, bt = Math.min(0.055, cw * 0.20, ch * 0.22);
  for (let r = 0; r <= rows; r++) mb.addBox(cx, y0 + r * ch, zf, w, bt, 0.08, shadeColor(col, 0.95 + (r % 2) * 0.05), AO_G);
  for (let r = 0; r < rows; r++) {
    const ry = y0 + (r + 0.5) * ch, off = (r % 2) * cw * 0.5;
    for (let c = 0; c < cols; c++) {
      const bx = cx - w * 0.5 + (c + 0.5) * cw + off;
      if (bx > cx - w * 0.5 + bt && bx < cx + w * 0.5 - bt) {
        mb.addBox(bx, ry, zf, bt, Math.max(0.04, ch - bt * 0.5), 0.075, col, AO_G);
      }
    }
  }
}

export function build() {
  const W = SHARD.dimensionsM.widthX, H = SHARD.dimensionsM.heightY, Z = SHARD.dimensionsM.depthZ;
  const stories = D.stories, style = D.style;
  const seed = hash(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = mkRng(seed);
  const pal = (SHARD.paletteHexes || []).map((c) => warmHex(c));

  const stuccoCol = hexToLinear(pal[0] || "#EDE4D7");
  const accentCol = hexToLinear(pal[1] || "#D8914E");
  const ironCol = hexToLinear(pal[2] || "#4A433B");
  const terraCol = hexToLinear(pal[3] || "#C46E42");
  const canteraCol = hexToLinear(pal[4] || "#F4ECE0");
  const concCol = hexToLinear("#9A8F81"), curbCol = hexToLinear("#A99E8E"), jointCol = hexToLinear("#5B5248");
  const tactCol = hexToLinear("#C99238"), basaltCol = hexToLinear("#5D5348"), woodCol = hexToLinear("#7A4E2C");
  const brassCol = hexToLinear("#C49A48"), glassCol = hexToLinear("#2A221B"), glowCol = hexToLinear("#E3A14D");
  const roofCol = hexToLinear(rng() > 0.4 ? "#A34730" : "#8F4A36");
  const tankCol = hexToLinear(rng() > 0.45 ? "#26221E" : "#B8A488");
  const pipeCol = hexToLinear("#8C6A4A"), solMetCol = hexToLinear("#766B5E"), solTubeCol = hexToLinear("#241F1A");
  const folCol = hexToLinear(rng() > 0.5 ? "#3E6235" : "#4E6A36");
  const tLight = hexToLinear("#E4D4BE"), tDark = hexToLinear("#9C5B38"), hvacCol = hexToLinear("#8E8375");

  const curbD = clamp(Z * 0.145, 1.55, 2.25);
  const swMaxZ = Z * 0.5, frontZ = swMaxZ - curbD, backZ = -Z * 0.5 + 0.24;
  const bD = frontZ - backZ, bW = W - 0.48, hw = bW * 0.5, wallT = 0.34, swH = 0.18;
  const parH = clamp(0.84 + stories * 0.03, 0.88, 1.06), roofY = H - parH, usableH = roofY - swH;
  const gfH = clamp(usableH / stories + 0.45, 3.60, 4.05), gfTopY = swH + gfH;
  const ufH = (usableH - gfH) / Math.max(1, stories - 1);
  const doorW = clamp(bW * 0.30, 2.65, 3.55), doorH = clamp(gfH - 0.28, 3.26, 3.66);
  const lobD = clamp(bD * 0.30, 2.6, 3.9), lobBackZ = frontZ - lobD;

  const sc = new GltfSceneBuilder(SHARD.id + "_" + SHARD.category);
  const mConc = sc.addMaterial("Concrete_Warm", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mStuc = sc.addMaterial("Stucco_GDL", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mCant = sc.addMaterial("Cantera_Trim", { roughnessFactor: 0.80, metallicFactor: 0.03 });
  const mIron = sc.addMaterial("Herreria_Bronze", { roughnessFactor: 0.42, metallicFactor: 0.72 });
  const mGlas = sc.addMaterial("Glass_SmokedAmber", { roughnessFactor: 0.16, metallicFactor: 0.38 });
  const mGlow = sc.addMaterial("Warm_Interior_Glow", { roughnessFactor: 0.35, metallicFactor: 0.05, emissiveFactor: [0.22, 0.11, 0.025] });
  const mWood = sc.addMaterial("Cedar_Wood", { roughnessFactor: 0.68, metallicFactor: 0.04 });
  const mRoof = sc.addMaterial("Azotea_Waterproof", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const mSol = sc.addMaterial("Solar_Collector", { roughnessFactor: 0.24, metallicFactor: 0.58 });
  const mTank = sc.addMaterial("Tinaco_Roto", { roughnessFactor: 0.62, metallicFactor: 0.08 });
  const mFol = sc.addMaterial("Agave_Foliage", { roughnessFactor: 0.78, metallicFactor: 0.0 });

  // NODE 0: banqueta_018m_curb
  const gCurb = sc.createMeshGroup("banqueta_018m_curb");
  const cConc = gCurb.addPrimitive(mConc, "curb_conc"), cTr = gCurb.addPrimitive(mCant, "curb_trim");
  const cIr = gCurb.addPrimitive(mIron, "curb_iron"), cFo = gCurb.addPrimitive(mFol, "curb_fol");
  const nCs = clamp(Math.round(W / D.curbStep), 6, 28), csD = 0.24, csW = W / nCs;
  for (let i = 0; i < nCs; i++) {
    addCurbStone(cConc, -W * 0.5 + (i + 0.5) * csW, swMaxZ - csD * 0.5, csW - 0.018, csD, swH, shadeColor(curbCol, 0.94 + ((i * 7 + seed) % 5) * 0.028));
  }
  const dkMaxZ = swMaxZ - csD, dkD = Math.max(0.6, dkMaxZ - frontZ), dkCz = frontZ + dkD * 0.5;
  const nDk = clamp(Math.round(W / D.bayStep), 4, 24), dkW = W / nDk;
  for (let i = 0; i < nDk; i++) {
    cConc.addBox(-W * 0.5 + (i + 0.5) * dkW, swH * 0.5, dkCz, dkW - 0.015, swH, dkD, shadeColor(concCol, 0.95 + ((i * 5 + seed) % 4) * 0.025), AO_G);
  }
  cTr.addBox(0, swH - 0.03, dkCz, W, 0.06, 0.03, jointCol, AO_G);
  const nTa = clamp(Math.round(W / D.tactStep), 8, 40), taW = (W - 0.4) / nTa;
  for (let i = 0; i < nTa; i++) {
    cTr.addBox(-W * 0.5 + 0.2 + (i + 0.5) * taW, swH + 0.009, dkMaxZ - 0.24, taW * 0.72, 0.018, 0.24, shadeColor(tactCol, 0.94 + (i % 2) * 0.08), { aoStrength: 0.22 });
  }
  const drX = W * 0.5 - 1.15;
  cIr.addBox(drX, swH + 0.009, dkMaxZ - 0.12, 0.76, 0.018, 0.34, shadeColor(ironCol, 0.78), AO_G);
  for (let g = 0; g < 6; g++) cIr.addBox(drX - 0.28 + (g / 5) * 0.56, swH + 0.018, dkMaxZ - 0.12, 0.03, 0.016, 0.26, shadeColor(ironCol, 0.55), AO_G);
  cIr.addBox(-W * 0.5 + 0.95, swH + 0.009, frontZ + dkD * 0.42, 0.52, 0.018, 0.42, shadeColor(ironCol, 0.85), AO_G);
  const bolX = Math.min(W * 0.5 - 0.42, doorW * 0.5 + 0.68);
  for (const s of [-1, 1]) {
    cIr.addCylinder(s * bolX, swH, dkMaxZ - 0.42, 0.072, 0.068, 0.68, 8, ironCol, AO_G);
    cIr.addCylinder(s * bolX, swH + 0.68, dkMaxZ - 0.42, 0.076, 0.060, 0.06, 8, brassCol, { aoStrength: 0.24 });
    cIr.addCylinder(s * bolX, swH + 0.74, dkMaxZ - 0.42, 0.060, 0.025, 0.04, 8, ironCol, { aoStrength: 0.24 });
  }
  if (W >= 11.2 && W * 0.5 - (doorW * 0.5 + 0.95) >= 1.15) {
    const pLen = Math.min(1.55, W * 0.5 - (doorW * 0.5 + 1.2)), pD = Math.min(0.62, dkD * 0.44);
    for (const s of [-1, 1]) {
      addPlanter(cTr, cFo, s * (W * 0.5 - pLen * 0.5 - 0.24), swH, dkMaxZ - 0.52, pLen, pD, 0.34, canteraCol, folCol, D.agaveBlades);
    }
  }

  // NODE 1: primary_building_mass
  const gMass = sc.createMeshGroup("primary_building_mass");
  const mS = gMass.addPrimitive(mStuc, "mass_stucco"), mC = gMass.addPrimitive(mCant, "mass_cantera");
  const mA = gMass.addPrimitive(mStuc, "mass_accent"), mI = gMass.addPrimitive(mIron, "mass_hw");
  mC.addBox(0, swH * 0.5, (frontZ + backZ) * 0.5, bW + 0.04, swH, bD + 0.04, shadeColor(basaltCol, 0.92), { aoStrength: 0.45, groundY: 0 });
  const pierW = (bW - doorW) * 0.5, fwZ = frontZ - wallT * 0.5;
  mS.addBox(-doorW * 0.5 - pierW * 0.5, swH + gfH * 0.5, fwZ, pierW, gfH, wallT, stuccoCol, { aoStrength: 0.42 });
  mS.addBox(doorW * 0.5 + pierW * 0.5, swH + gfH * 0.5, fwZ, pierW, gfH, wallT, stuccoCol, { aoStrength: 0.42 });
  const lBand = gfTopY - (swH + doorH);
  if (lBand > 0.02) mS.addBox(0, swH + doorH + lBand * 0.5, fwZ, doorW, lBand, wallT, stuccoCol, AO_G);
  const gfCoreD = Math.max(1.2, lobBackZ - backZ);
  mS.addBox(0, swH + gfH * 0.5, backZ + gfCoreD * 0.5, bW, gfH, gfCoreD, shadeColor(stuccoCol, 0.96), { aoStrength: 0.42 });
  const swW = Math.max(0.25, pierW - 0.02), swD = Math.max(0.6, lobD - wallT), swCz = lobBackZ + swD * 0.5;
  mS.addBox(-doorW * 0.5 - swW * 0.5 - 0.02, swH + gfH * 0.5, swCz, swW, gfH, swD, stuccoCol, { aoStrength: 0.42 });
  mS.addBox(doorW * 0.5 + swW * 0.5 + 0.02, swH + gfH * 0.5, swCz, swW, gfH, swD, stuccoCol, { aoStrength: 0.42 });
  const zH = 0.88;
  for (const s of [-1, 1]) {
    mC.addBox(s * (doorW * 0.5 + pierW * 0.5), swH + zH * 0.5, frontZ + 0.02, pierW + 0.04, zH, 0.05, basaltCol, { aoStrength: 0.40 });
    mC.addBox(s * (doorW * 0.5 + pierW * 0.5), swH + zH + 0.04, frontZ + 0.035, pierW + 0.06, 0.08, 0.08, shadeColor(canteraCol, 0.96), AO_G);
    mC.addBox(s * (hw + 0.02), swH + zH * 0.5, (frontZ + backZ) * 0.5, 0.05, zH, bD + 0.04, basaltCol, { aoStrength: 0.40 });
  }
  mC.addBox(0, swH + zH * 0.5, backZ - 0.02, bW + 0.04, zH, 0.05, basaltCol, { aoStrength: 0.40 });

  const recZ = frontZ - 0.26, upH = roofY - gfTopY, ufD = Math.max(2.0, recZ - backZ);
  mS.addBox(0, gfTopY + upH * 0.5, backZ + ufD * 0.5, bW, upH, ufD, stuccoCol, { aoStrength: 0.38 });
  const nFB = clamp(Math.round(bW / 2.65), 2, 7), bayW = bW / nFB;
  const winWF = clamp(bayW * 0.56, 1.05, 1.85), winHU = clamp(ufH * 0.56, 1.25, 1.85);
  const sillOff = clamp(ufH * 0.22, 0.58, 0.95), fPierD = 0.26, fPierCz = frontZ - fPierD * 0.5, fPierW = bayW - winWF;
  const accBay = style === "tapatia_modernista" ? (seed % nFB) : (style === "galerias_contemp" ? 0 : -1);

  for (let fl = 1; fl < stories; fl++) {
    const f0 = gfTopY + (fl - 1) * ufH, f1 = f0 + ufH, sy = f0 + sillOff, hy = Math.min(f1 - 0.28, sy + winHU);
    const spC = (style === "vallarta_moderno" && fl % 2 === 1) ? mix(stuccoCol, accentCol, 0.28)
      : (style === "galerias_contemp" && fl === stories - 1 ? mix(stuccoCol, accentCol, 0.40) : stuccoCol);
    mS.addBox(0, f0 + (sy - f0) * 0.5, fPierCz, bW, Math.max(0.18, sy - f0), fPierD, spC, AO_G);
    mS.addBox(0, hy + (f1 - hy) * 0.5, fPierCz, bW, Math.max(0.18, f1 - hy), fPierD, spC, AO_G);
    for (let b = 0; b <= nFB; b++) {
      const pw = (b === 0 || b === nFB) ? fPierW * 0.5 : fPierW;
      const px = b === 0 ? -hw + pw * 0.5 : b === nFB ? hw - pw * 0.5 : -hw + b * bayW;
      const useA = b === accBay || (b === accBay + 1 && accBay >= 0 && style === "tapatia_modernista");
      mA.addBox(px, sy + (hy - sy) * 0.5, fPierCz, Math.max(0.22, pw), Math.max(0.6, hy - sy), fPierD, useA ? accentCol : spC, AO_G);
    }
    mC.addCorniceProfile(0, f0 - 0.08, (frontZ + backZ) * 0.5, bW, 0.14, [[0, 0], [0.10, 0.02], [0.14, 0.12], [0.09, 0.19], [0, 0.19]], shadeColor(canteraCol, 0.99), { wrapRect: [bW, bD], aoStrength: 0.34 });
  }
  mC.addCorniceProfile(0, gfTopY - 0.12, (frontZ + backZ) * 0.5, bW, 0.18, [[0, 0], [0.12, 0.03], [0.18, 0.16], [0.16, 0.25], [0, 0.25]], shadeColor(canteraCol, 1.02), { wrapRect: [bW, bD], aoStrength: 0.32 });

  if (style === "vallarta_moderno") {
    for (let b = 0; b <= nFB; b++) if (b === 0 || b === nFB || b % 2 === 0)
      mC.addBox(-hw + b * bayW, gfTopY + upH * 0.5, frontZ + 0.11, 0.16, upH + 0.16, 0.24, canteraCol, AO_G);
  } else if (style === "galerias_contemp") {
    const fb = Math.min(2, nFB), fs0 = seed % Math.max(1, nFB - fb + 1), fCx = -hw + (fs0 + fb * 0.5) * bayW, fW = fb * bayW + 0.18;
    mA.addBox(fCx - fW * 0.5 + 0.09, gfTopY + upH * 0.5, frontZ + 0.10, 0.18, upH + 0.22, 0.22, terraCol, AO_G);
    mA.addBox(fCx + fW * 0.5 - 0.09, gfTopY + upH * 0.5, frontZ + 0.10, 0.18, upH + 0.22, 0.22, terraCol, AO_G);
    mA.addBox(fCx, roofY + 0.08, frontZ + 0.10, fW, 0.20, 0.22, terraCol, AO_G);
  } else if (style === "tapatia_modernista") {
    const s = rng() > 0.5 ? 1 : -1;
    mA.addBox(s * (hw - 0.14), swH + (roofY - swH) * 0.52, frontZ + 0.13, 0.28, roofY - swH + 0.50, 0.30, accentCol, AO_G);
  } else {
    for (let b = 0; b <= nFB; b++) {
      const px = -hw + b * bayW;
      if (Math.abs(px) > doorW * 0.5 + 0.25) {
        mC.addBox(px, swH + gfH * 0.5, frontZ + 0.08, 0.34, gfH, 0.16, shadeColor(canteraCol, 0.96), AO_G);
        mC.addBox(px, swH + 0.22, frontZ + 0.11, 0.42, 0.44, 0.22, basaltCol, { aoStrength: 0.40 });
        mC.addBox(px, gfTopY - 0.18, frontZ + 0.12, 0.44, 0.20, 0.24, shadeColor(canteraCol, 1.04), AO_G);
      }
    }
  }
  const qN = D.quoins, qStep = (roofY - swH - zH - 0.3) / qN;
  for (let i = 0; i < qN; i++) {
    const qy = swH + zH + 0.15 + (i + 0.5) * qStep, wd = i % 2 === 0 ? 0.38 : 0.24, qh = Math.max(0.16, qStep * 0.72);
    for (const sx of [-1, 1]) {
      mC.addBox(sx * (hw - wd * 0.5 + 0.03), qy, frontZ + 0.02, wd, qh, 0.06, shadeColor(canteraCol, 0.94), AO_G);
      mC.addBox(sx * (hw + 0.02), qy, backZ + wd * 0.5 - 0.03, 0.06, qh, wd, shadeColor(canteraCol, 0.92), AO_G);
    }
  }
  mC.addCorniceProfile(0, roofY - 0.34, (frontZ + backZ) * 0.5, bW, 0.22, [[0, 0], [0.08, 0.03], [0.14, 0.12], [0.22, 0.22], [0.22, 0.34], [0, 0.34]], shadeColor(canteraCol, 1.04), { wrapRect: [bW, bD], aoStrength: 0.30 });
  const dStep = bW / D.dentils;
  for (let i = 0; i < D.dentils; i++) {
    const dx = -hw + (i + 0.5) * dStep;
    mC.addBox(dx, roofY - 0.26, frontZ + 0.10, dStep * 0.44, 0.11, 0.10, shadeColor(canteraCol, 1.05), { ...AO_G, skipBottom: true });
    mC.addBox(dx, roofY - 0.26, backZ - 0.10, dStep * 0.44, 0.11, 0.10, shadeColor(canteraCol, 1.00), { ...AO_G, skipBottom: true });
  }
  mC.addBox(doorW * 0.5 + 0.46, swH + 1.95, frontZ + 0.025, 0.36, 0.22, 0.04, terraCol, { aoStrength: 0.25 });
  mI.addBox(doorW * 0.5 + 0.46, swH + 1.95, frontZ + 0.048, 0.28, 0.14, 0.018, brassCol, { aoStrength: 0.22 });
  const rdX = hw * 0.42;
  mC.addBox(rdX, swH + 1.15, backZ - 0.04, 1.18, 2.30, 0.10, shadeColor(canteraCol, 0.90), AO_G);
  mI.addBox(rdX, swH + 1.12, backZ - 0.075, 0.98, 2.18, 0.04, shadeColor(ironCol, 0.85), AO_G);
  mI.addBox(rdX + 0.34, swH + 1.04, backZ - 0.105, 0.06, 0.22, 0.04, brassCol, { aoStrength: 0.28 });

  // NODE 2: street_facade_windows
  const gWin = sc.createMeshGroup("street_facade_windows");
  const wT = gWin.addPrimitive(mCant, "win_trim"), wI = gWin.addPrimitive(mIron, "win_iron");
  const wG = gWin.addPrimitive(mGlas, "win_glass"), wL = gWin.addPrimitive(mGlow, "win_glow");
  const wW = gWin.addPrimitive(mWood, "win_wood"), wF = gWin.addPrimitive(mFol, "win_fol");

  if (pierW >= 1.55) {
    const gw = Math.min(pierW - 0.72, style === "vallarta_moderno" ? 2.4 : 1.75);
    for (const s of [-1, 1]) {
      addFrontWin(wT, wI, wG, wL, s * (doorW * 0.5 + pierW * 0.5), swH + 1.98, frontZ, gw, 2.05, 0.16, {
        ct: canteraCol, ir: ironCol, gl: glassCol, lw: glowCol, lit: true, cols: gw > 1.9 ? 3 : 2,
        grille: style !== "vallarta_moderno", casings: true, sill: 0.15, hood: 0.16,
      });
    }
  }
  const bPat = D.balPat;
  for (let fl = 1; fl < stories; fl++) {
    const f0 = gfTopY + (fl - 1) * ufH, f1 = f0 + ufH, sy = f0 + sillOff, hy = Math.min(f1 - 0.28, sy + winHU);
    const wCy = (sy + hy) * 0.5, wH = Math.max(0.75, hy - sy);
    for (let b = 0; b < nFB; b++) {
      const wx = -hw + (b + 0.5) * bayW;
      const hasBal = (bPat === 0 && b === Math.floor(nFB / 2)) || (bPat === 1 && (fl + b) % 2 === 0)
        || (bPat === 2 && fl % 2 === 1) || (bPat === 3);
      addFrontWin(wT, wI, wG, wL, wx, wCy, frontZ, winWF, wH, 0.18, {
        ct: canteraCol, ir: ironCol, gl: glassCol, lw: glowCol, lit: rng() < 0.42, cols: winWF > 1.45 ? 3 : 2,
        louvers: style === "vallarta_moderno" && fl % 2 === 0 ? D.louvers : 0, wood: woodCol,
        casings: style === "lazaro_cardenas", sill: hasBal ? 0.08 : 0.14, hood: style === "lazaro_cardenas" ? 0.28 : 0.15,
      });
      if (style === "tapatia_modernista" && b === accBay && D.celRows > 0) {
        addCelosia(wW, wx, sy + 0.05, frontZ + 0.055, winWF * 0.52, wH * 0.90, D.celRows, 3, terraCol);
      }
      if (hasBal) {
        addBalcony(wT, wI, wW, wF, wx, f0 + 0.10, frontZ, Math.min(bayW - 0.36, winWF + 0.42), clamp(curbD * 0.38, 0.56, 0.80), 0.94, {
          ct: canteraCol, ir: ironCol, wd: woodCol, ac: accentCol, br: brassCol, fol: folCol,
          balusters: D.balusters, solidLow: style === "galerias_contemp" && fl === stories - 1,
          planter: D.balPlanters && (b + fl + seed) % 3 === 0, pSide: b % 2 === 0 ? 1 : -1,
        });
      }
    }
  }
  const nSB = clamp(Math.round(bD / 3.4), 2, D.maxSideBays), sBD = bD / nSB, sWW = clamp(sBD * 0.42, 0.95, 1.55);
  const nRB = clamp(Math.round(bW / 3.6), 2, D.maxRearBays), rBW = bW / nRB;
  for (let fl = 1; fl < stories; fl++) {
    const f0 = gfTopY + (fl - 1) * ufH, wCy = f0 + sillOff + winHU * 0.5, wH = Math.min(winHU, ufH * 0.54);
    for (let sb = 0; sb < nSB; sb++) {
      const wz = backZ + (sb + 0.5) * sBD;
      addSideWin(wT, wI, wG, wL, -hw, wCy, wz, sWW, wH, -1, { ct: canteraCol, ir: ironCol, gl: glassCol, lw: glowCol, lit: rng() < 0.25 });
      addSideWin(wT, wI, wG, wL, hw, wCy, wz, sWW, wH, 1, { ct: canteraCol, ir: ironCol, gl: glassCol, lw: glowCol, lit: rng() < 0.25 });
    }
    for (let rb = 0; rb < nRB; rb++) {
      addRearWin(wT, wI, wG, wL, -hw + (rb + 0.5) * rBW, wCy, backZ, clamp(rBW * 0.40, 0.95, 1.55), wH, { ct: canteraCol, ir: ironCol, gl: glassCol, lw: glowCol, lit: rng() < 0.22 });
    }
  }

  // NODE 3: entrance_main (open walkable street-aligned portal + deep alcove)
  const gEnt = sc.createMeshGroup("entrance_main");
  const eT = gEnt.addPrimitive(mCant, "ent_cantera"), eW = gEnt.addPrimitive(mStuc, "ent_walls");
  const eWd = gEnt.addPrimitive(mWood, "ent_wood"), eIr = gEnt.addPrimitive(mIron, "ent_iron");
  const eGl = gEnt.addPrimitive(mGlas, "ent_glass"), eLw = gEnt.addPrimitive(mGlow, "ent_glow");
  const eTop = swH + doorH, lCz = lobBackZ + lobD * 0.5;
  eT.addBox(0, swH + 0.008, frontZ + 0.06, doorW + 0.52, 0.016, 0.44, shadeColor(tLight, 0.98), { aoStrength: 0.26 });
  const nTX = clamp(Math.round(doorW / 0.65), 4, 6), nTZ = clamp(Math.round(lobD / 0.72), 4, 6);
  const tW = doorW / nTX, tD = lobD / nTZ;
  for (let ix = 0; ix < nTX; ix++) for (let iz = 0; iz < nTZ; iz++) {
    eT.addBox(-doorW * 0.5 + (ix + 0.5) * tW, swH + 0.012, lobBackZ + (iz + 0.5) * tD, tW - 0.008, 0.024, tD - 0.008, (ix + iz) % 2 ? tDark : tLight, { aoStrength: 0.22, skipBottom: true });
  }
  for (const s of [-1, 1]) {
    eW.addBox(s * (doorW * 0.5 + 0.04), swH + doorH * 0.5, lCz, 0.08, doorH, lobD, shadeColor(stuccoCol, 1.02), { aoStrength: 0.28 });
    eT.addBox(s * (doorW * 0.5 - 0.01), swH + 0.55, lCz, 0.04, 1.10, lobD - 0.08, shadeColor(canteraCol, 0.88), { aoStrength: 0.26 });
    eT.addBox(s * (doorW * 0.5 - 0.02), swH + 1.12, lCz, 0.06, 0.06, lobD - 0.08, shadeColor(woodCol, 0.92), { aoStrength: 0.24 });
    const sz = frontZ - lobD * 0.45;
    eIr.addBox(s * (doorW * 0.5 - 0.04), swH + 2.15, sz, 0.06, 0.28, 0.14, brassCol, { aoStrength: 0.18 });
    eLw.addBox(s * (doorW * 0.5 - 0.075), swH + 2.15, sz, 0.04, 0.20, 0.10, glowCol, { aoStrength: 0.08 });
  }
  eW.addBox(0, eTop + 0.03, lCz, doorW + 0.14, 0.06, lobD + 0.08, shadeColor(canteraCol, 0.95), { aoStrength: 0.20 });
  for (let b = 0; b < 3; b++) eWd.addBox(0, eTop - 0.025, lobBackZ + 0.55 + (b / 2) * (lobD - 1.10), doorW - 0.06, 0.05, 0.12, shadeColor(woodCol, 0.90), { aoStrength: 0.20 });
  eLw.addBox(0, eTop - 0.012, lCz, doorW * 0.42, 0.024, lobD * 0.48, glowCol, { aoStrength: 0.06 });
  eW.addBox(0, swH + doorH * 0.5, lobBackZ + 0.04, doorW + 0.14, doorH, 0.08, shadeColor(stuccoCol, 0.98), { aoStrength: 0.24 });
  const idW = Math.min(1.95, doorW * 0.72), idH = Math.min(2.65, doorH - 0.48), idZ = lobBackZ + 0.10;
  eWd.addBox(0, swH + idH * 0.5, idZ, idW + 0.18, idH + 0.12, 0.08, shadeColor(woodCol, 0.85), { aoStrength: 0.22 });
  qZ(eLw, 0, swH + idH * 0.55, idZ + 0.042, idW - 0.14, idH - 0.24, 1, shadeColor(glowCol, 0.92), 0.08);
  qZ(eGl, 0, swH + idH * 0.55, idZ + 0.056, idW - 0.14, idH - 0.24, 1, shadeColor(glassCol, 1.15), 0.14);
  eIr.addBox(0, swH + idH * 0.52, idZ + 0.072, 0.055, idH - 0.08, 0.036, ironCol, { aoStrength: 0.22 });
  for (const hs of [-1, 1]) eIr.addBox(hs * 0.16, swH + 1.15, idZ + 0.085, 0.036, 0.56, 0.04, brassCol, { aoStrength: 0.16 });
  const mbX = doorW * 0.5 - 0.26;
  eIr.addBox(mbX, swH + 1.48, lobBackZ + 0.12, 0.34, 0.52, 0.08, shadeColor(brassCol, 0.88), { aoStrength: 0.22 });
  for (let r = 0; r < 3; r++) eIr.addBox(mbX, swH + 1.32 + r * 0.15, lobBackZ + 0.165, 0.28, 0.02, 0.02, ironCol, { aoStrength: 0.22 });
  const lfW = Math.min(0.95, lobD * 0.38);
  for (const s of [-1, 1]) {
    const lx = s * (doorW * 0.5 - 0.048), lz = frontZ - 0.18 - lfW * 0.5;
    eWd.addBox(lx, swH + doorH * 0.44, lz, 0.055, doorH * 0.86, lfW, shadeColor(woodCol, 0.90), { aoStrength: 0.26 });
    eIr.addBox(lx - s * 0.038, swH + 1.12, lz + lfW * 0.32, 0.03, 0.44, 0.03, brassCol, { aoStrength: 0.18 });
  }
  const jW = 0.30;
  for (const s of [-1, 1]) {
    const jx = s * (doorW * 0.5 + jW * 0.5);
    eT.addBox(jx, swH + doorH * 0.5, frontZ + 0.085, jW, doorH, 0.20, shadeColor(canteraCol, 0.99), AO_G);
    eT.addBox(s * (doorW * 0.5 + 0.04), swH + doorH * 0.5, frontZ - 0.02, 0.09, doorH, 0.16, shadeColor(canteraCol, 0.92), AO_G);
    eT.addBox(jx, swH + 0.24, frontZ + 0.11, jW + 0.10, 0.48, 0.26, basaltCol, { aoStrength: 0.38 });
    eT.addBox(jx, eTop - 0.08, frontZ + 0.12, jW + 0.12, 0.22, 0.28, shadeColor(canteraCol, 1.05), { aoStrength: 0.28 });
    const lx = s * (doorW * 0.5 + jW + 0.24);
    eIr.addBox(lx, swH + 2.38, frontZ + 0.08, 0.08, 0.12, 0.14, ironCol, { aoStrength: 0.24 });
    eLw.addBox(lx, swH + 2.48, frontZ + 0.14, 0.12, 0.22, 0.12, glowCol, { aoStrength: 0.08 });
    eIr.addBox(lx, swH + 2.61, frontZ + 0.14, 0.16, 0.05, 0.16, brassCol, { aoStrength: 0.18 });
  }
  const eHY = eTop + 0.12;
  eT.addBox(0, eHY, frontZ + 0.10, doorW + jW * 2 + 0.18, 0.26, 0.24, shadeColor(canteraCol, 1.03), { aoStrength: 0.28 });
  eT.addBox(0, eHY + 0.04, frontZ + 0.23, 0.32, 0.36, 0.10, shadeColor(canteraCol, 1.08), { aoStrength: 0.24 });
  if (lBand >= 0.24) {
    const ty = eTop + lBand * 0.45;
    eIr.addBox(0, ty, frontZ + 0.02, doorW - 0.10, Math.min(0.18, lBand * 0.55), 0.06, ironCol, { aoStrength: 0.24 });
    for (let tb = -3; tb <= 3; tb++) eIr.addBox(tb * doorW * 0.12, ty, frontZ + 0.035, 0.03, Math.min(0.16, lBand * 0.5), 0.03, brassCol, { aoStrength: 0.22 });
  }
  const canY = Math.min(gfTopY - 0.08, eTop + 0.22), canD = clamp(curbD * 0.58, 0.85, 1.25), canW = doorW + jW * 2 + 0.36;
  eIr.addBox(0, canY, frontZ + canD * 0.5, canW, 0.09, canD, ironCol, { aoStrength: 0.28 });
  eWd.addBox(0, canY - 0.048, frontZ + canD * 0.48, canW - 0.16, 0.03, canD - 0.14, shadeColor(woodCol, 0.94), { aoStrength: 0.24 });
  eLw.addBox(0, canY - 0.068, frontZ + canD * 0.48, canW * 0.55, 0.02, 0.14, glowCol, { aoStrength: 0.06 });
  for (const s of [-1, 1]) eIr.addTube([[s * canW * 0.40, canY + 0.04, frontZ + canD * 0.82], [s * canW * 0.40, Math.min(gfTopY + 0.45, canY + 0.72), frontZ + 0.04]], 0.024, 6, ironCol, { aoStrength: 0.25 });

  // NODE 4: azotea_roof_parapet
  const gRoof = sc.createMeshGroup("azotea_roof_parapet");
  const rD = gRoof.addPrimitive(mRoof, "roof_deck"), rP = gRoof.addPrimitive(mStuc, "roof_parapet");
  const rT = gRoof.addPrimitive(mCant, "roof_coping"), rK = gRoof.addPrimitive(mTank, "roof_tinaco");
  const rM = gRoof.addPrimitive(mIron, "roof_metal"), rS = gRoof.addPrimitive(mSol, "roof_solar");
  const pT = 0.28, rCz = (frontZ + backZ) * 0.5, pCy = roofY + parH * 0.5;
  rD.addBox(0, roofY + 0.05, rCz, bW - pT * 1.4, 0.10, bD - pT * 1.4, roofCol, { aoStrength: 0.26 });
  rD.addBox(0, roofY + 0.14, frontZ - pT - 0.06, bW - pT * 2, 0.10, 0.12, shadeColor(roofCol, 0.84), { aoStrength: 0.26 });
  rD.addBox(0, roofY + 0.14, backZ + pT + 0.06, bW - pT * 2, 0.10, 0.12, shadeColor(roofCol, 0.84), { aoStrength: 0.26 });
  rP.addBox(0, pCy, frontZ - pT * 0.5, bW, parH, pT, stuccoCol, { aoStrength: 0.30 });
  rP.addBox(0, pCy, backZ + pT * 0.5, bW, parH, pT, stuccoCol, { aoStrength: 0.30 });
  rP.addBox(-hw + pT * 0.5, pCy, rCz, pT, parH, Math.max(0.5, bD - pT * 2), stuccoCol, { aoStrength: 0.30 });
  rP.addBox(hw - pT * 0.5, pCy, rCz, pT, parH, Math.max(0.5, bD - pT * 2), stuccoCol, { aoStrength: 0.30 });
  const cY = roofY + parH + 0.04, nCX = clamp(Math.round(bW / 1.5), 4, 16), cWX = bW / nCX;
  for (let i = 0; i < nCX; i++) {
    rT.addBox(-hw + (i + 0.5) * cWX, cY, frontZ - pT * 0.5, cWX - 0.02, 0.08, pT + 0.12, shadeColor(canteraCol, 1.03), { aoStrength: 0.24 });
    rT.addBox(-hw + (i + 0.5) * cWX, cY, backZ + pT * 0.5, cWX - 0.02, 0.08, pT + 0.12, shadeColor(canteraCol, 0.99), { aoStrength: 0.26 });
  }
  const nCZ = clamp(Math.round(bD / 1.6), 4, 16), cDZ = (bD - pT * 2) / nCZ;
  for (let i = 0; i < nCZ; i++) {
    rT.addBox(-hw + pT * 0.5, cY, backZ + pT + (i + 0.5) * cDZ, pT + 0.12, 0.08, cDZ - 0.02, shadeColor(canteraCol, 1.01), { aoStrength: 0.25 });
    rT.addBox(hw - pT * 0.5, cY, backZ + pT + (i + 0.5) * cDZ, pT + 0.12, 0.08, cDZ - 0.02, shadeColor(canteraCol, 1.01), { aoStrength: 0.25 });
  }
  for (const sx of [-1, 1]) for (const sz of [frontZ - pT * 0.5, backZ + pT * 0.5]) {
    rT.addBox(sx * (hw - pT * 0.5), cY + 0.06, sz, pT + 0.18, 0.12, pT + 0.18, shadeColor(canteraCol, 1.05), { aoStrength: 0.22 });
  }
  for (const sx of [-1, 1]) {
    rM.addBox(sx * (hw + 0.10), roofY + 0.22, backZ + 1.8, 0.26, 0.11, 0.14, pipeCol, { aoStrength: 0.26 });
    rM.addBox(sx * (hw + 0.10), roofY + 0.22, frontZ - 2.0, 0.26, 0.11, 0.14, pipeCol, { aoStrength: 0.26 });
  }
  rM.addCylinder(hw + 0.09, swH, backZ + 0.65, 0.048, 0.048, roofY - swH + 0.24, 8, pipeCol, AO_G);
  const nTin = W >= 14.5 || stories >= 5 ? 2 : 1;
  const tBX = -hw + Math.min(2.4, bW * 0.26), tBZ = backZ + Math.min(2.4, bD * 0.26), sH = 0.38, tY0 = roofY + 0.10 + sH;
  const tProf = [[0.08, 0], [0.54, 0], [0.56, 0.10], [0.53, 0.20], [0.57, 0.34], [0.53, 0.48], [0.57, 0.62], [0.52, 0.78], [0.42, 0.92], [0.24, 1.00], [0.24, 1.08], [0.06, 1.08]];
  for (let t = 0; t < nTin; t++) {
    const tx = tBX + t * 1.48;
    for (let l = 0; l < 4; l++) {
      const a = (l * Math.PI) / 2 + Math.PI / 4, lx = tx + Math.cos(a) * 0.44, lz = tBZ + Math.sin(a) * 0.44;
      rT.addBox(lx, roofY + 0.13, lz, 0.18, 0.06, 0.18, concCol, { aoStrength: 0.28, skipBottom: true });
      rM.addBox(lx, roofY + 0.10 + sH * 0.5, lz, 0.055, sH, 0.055, ironCol, { aoStrength: 0.28, skipBottom: true });
    }
    rM.addCylinder(tx, tY0 - 0.03, tBZ, 0.57, 0.57, 0.05, D.tinSegs, ironCol, { aoStrength: 0.26 });
    rK.addLathe(tx, tY0, tBZ, tProf, D.tinSegs, shadeColor(tankCol, 0.96 + t * 0.08), { aoStrength: 0.24 });
    rM.addTube([[tx + 0.52, tY0 + 0.12, tBZ], [tx + 0.72, tY0 + 0.12, tBZ], [tx + 0.72, roofY + 0.12, tBZ]], 0.026, 6, pipeCol, { aoStrength: 0.26 });
    rM.addTube([[tx, tY0 + 1.05, tBZ + 0.20], [tx, tY0 + 1.24, tBZ + 0.20], [tx, tY0 + 1.24, tBZ + 0.34], [tx, tY0 + 1.12, tBZ + 0.34]], 0.022, 6, pipeCol, { aoStrength: 0.24 });
  }
  const solX = Math.min(hw - 2.1, tBX + nTin * 1.48 + 1.45), solZ = backZ + Math.min(2.6, bD * 0.30);
  const rkW = clamp(D.solTubes * 0.155, 1.2, 2.3), rkD = 1.48, tkY = roofY + 1.12;
  for (const s of [-1, 1]) {
    const rx = solX + s * rkW * 0.44;
    rM.addTube([[rx, roofY + 0.10, solZ + rkD * 0.45], [rx, tkY - 0.12, solZ - rkD * 0.40]], 0.028, 6, solMetCol, { aoStrength: 0.26 });
    rM.addTube([[rx, roofY + 0.10, solZ - rkD * 0.40], [rx, tkY - 0.12, solZ - rkD * 0.40]], 0.028, 6, solMetCol, { aoStrength: 0.26 });
  }
  rM.addBox(solX, roofY + 0.26, solZ + rkD * 0.44, rkW, 0.06, 0.08, solMetCol, { aoStrength: 0.26 });
  rM.addTube([[solX - rkW * 0.54, tkY, solZ - rkD * 0.40], [solX + rkW * 0.54, tkY, solZ - rkD * 0.40]], 0.21, D.solSegs, shadeColor(canteraCol, 0.88), { aoStrength: 0.22 });
  rM.addSphere(solX - rkW * 0.54, tkY, solZ - rkD * 0.40, 0.06, 0.21, 0.21, 5, 8, solMetCol, { aoStrength: 0.22 });
  rM.addSphere(solX + rkW * 0.54, tkY, solZ - rkD * 0.40, 0.06, 0.21, 0.21, 5, 8, solMetCol, { aoStrength: 0.22 });
  for (let i = 0; i < D.solTubes; i++) {
    const tx = solX - rkW * 0.45 + (i / Math.max(1, D.solTubes - 1)) * rkW * 0.90;
    rS.addTube([[tx, roofY + 0.27, solZ + rkD * 0.44], [tx, tkY - 0.08, solZ - rkD * 0.36]], 0.036, 6, solTubeCol, { aoStrength: 0.24 });
  }
  const nHv = W >= 14 ? 2 : 1;
  for (let h = 0; h < nHv; h++) {
    const hx = hw - 1.45 - h * 1.25, hz = rCz + 0.8;
    rM.addBox(hx, roofY + 0.50, hz, 0.92, 0.72, 0.42, hvacCol, { aoStrength: 0.26 });
    rM.addTube([[hx - 0.14, roofY + 0.50, hz + 0.20], [hx - 0.14, roofY + 0.50, hz + 0.24]], 0.23, 10, ironCol, { aoStrength: 0.24 });
    for (let g = 0; g < 3; g++) rM.addBox(hx + 0.28, roofY + 0.33 + g * 0.16, hz + 0.22, 0.22, 0.03, 0.03, shadeColor(ironCol, 0.80), { aoStrength: 0.26 });
  }
  const hx0 = -hw + bW * 0.55, hz0 = rCz - 0.5, hh0 = stories >= 3 ? 0.92 : 0.62;
  rP.addBox(hx0, roofY + 0.10 + hh0 * 0.5, hz0, 1.95, hh0, 1.65, shadeColor(stuccoCol, 0.97), { aoStrength: 0.28 });
  rT.addBox(hx0, roofY + 0.10 + hh0 + 0.05, hz0, 2.12, 0.10, 1.82, shadeColor(canteraCol, 1.03), { aoStrength: 0.24 });
  rS.addBox(hx0, roofY + 0.10 + hh0 + 0.13, hz0, 1.48, 0.08, 1.18, shadeColor(glassCol, 1.25), { aoStrength: 0.20 });
  for (let v = 0; v < D.vents; v++) {
    const vx = -hw + 1.2 + ((v + 0.5) / Math.max(1, D.vents)) * (bW - 2.4), vz = frontZ - 1.55 - (v % 2) * 0.65;
    rM.addCylinder(vx, roofY + 0.10, vz, 0.055, 0.055, 0.52, 8, pipeCol, { aoStrength: 0.26 });
    rM.addCylinder(vx, roofY + 0.62, vz, 0.095, 0.045, 0.09, 8, shadeColor(ironCol, 0.85), { aoStrength: 0.24 });
  }

  sc.addNode({ name: "banqueta_018m_curb", mesh: gCurb.index, isRoot: true });
  sc.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });
  sc.addNode({ name: "street_facade_windows", mesh: gWin.index, isRoot: true });
  sc.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
  sc.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index, isRoot: true });

  const stats = sc.writeGlb(path.join(__dirname, SHARD.glbFile));
  const manifest = {
    id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category,
    version: "1.0.0", license: "MIT", author: "agyr", authorAlias: "agyr",
    glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM, uiAccentHex: SHARD.uiAccentHex, parts: SHARD.requiredParts,
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: Number(doorW.toFixed(3)), heightM: Number(doorH.toFixed(3)), position: [0, 0.18, Number(frontZ.toFixed(3))] }],
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
  };
  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { manifest, stats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { stats } = build();
  console.log("[BUILT] " + SHARD.id + " | " + stats.triangles + " tris | " + stats.kb + " KB | minY=" + stats.bboxMin[1] + " | maxY=" + stats.bboxMax[1]);
}
