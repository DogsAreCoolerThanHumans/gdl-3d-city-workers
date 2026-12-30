#!/usr/bin/env node
// Procedural glTF 2.0 (.glb) Builder — B8609: Bloque Real Vallarta Calle Sebastian Bach #2109 (MIT, author: agyr)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B8609","wave":28,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #2109","lat":20.665876,"lon":-103.426976,"catedralOffsetM":[-8262.7,0,1200.6],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":11.3,"heightY":17.1,"depthZ":12.6},"uiAccentHex":"#C87A3B","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"architecturalBrief":"Centimeter-exact 5-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 873.3m from spawn). Footprint 11.3x12.6m, height 17.1m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B8609_real_vallarta_calle_sebastian_bach_2109","glbFile":"B8609_real_vallarta_calle_sebastian_bach_2109.glb"};
const NODES = ["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"];

function hashStr(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h>>>0;}
function makeRng(seed){let s=(seed>>>0)||1;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
function warmHex(h,fb="#C88446"){const c=String(h||"").replace(/^#/,"").trim();if(!/^[0-9a-fA-F]{6}$/.test(c))return fb;const r=parseInt(c.slice(0,2),16),g=parseInt(c.slice(2,4),16),b=parseInt(c.slice(4,6),16);return((b>r+25&&b>90)||(g>135&&b>135&&r<95))?fb:"#"+c.toUpperCase();}
function mixC(a,b,t){const k=clamp(t,0,1);return[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k,a[3]+(b[3]-a[3])*k];}
function bx(mb,cx,cy,cz,sx,sy,sz,c,o){mb.addBox(cx,cy,cz,Math.max(0.008,sx),Math.max(0.008,sy),Math.max(0.008,sz),c,o);}
function cy(mb,cx,y0,cz,rb,rt,h,sg,c,o){mb.addCylinder(cx,y0,cz,Math.max(0.005,rb),Math.max(0.005,rt),Math.max(0.008,h),Math.max(5,sg),c,o);}
function sp(mb,cx,y,cz,rx,ry,rz,la,lo,c,o){mb.addSphere(cx,y,cz,Math.max(0.01,rx),Math.max(0.01,ry),Math.max(0.01,rz),Math.max(4,la),Math.max(6,lo),c,o);}

function splitWallZ(mb,hw,wz,th,y0,y1,ox0,ox1,oty,c,o){
  const h=y1-y0;if(h<=0.015)return;
  const lh=Math.min(oty,y1)-y0;
  if(lh>0.015){
    const lw=ox0+hw,rw=hw-ox1;
    if(lw>0.02)bx(mb,-hw+lw*0.5,y0+lh*0.5,wz,lw,lh,th,c,o);
    if(rw>0.02)bx(mb,ox1+rw*0.5,y0+lh*0.5,wz,rw,lh,th,c,o);
  }
  const uh=y1-Math.max(oty,y0);
  if(uh>0.02)bx(mb,0,Math.max(oty,y0)+uh*0.5,wz,hw*2,uh,th,c,o);
}

function detectStyle(b){
  const s=String(b||"").toLowerCase();
  if(s.includes("comercial vallarta"))return"vallarta";
  if(s.includes("lazaro cardenas"))return"chapalita";
  if(s.includes("arbolada zapopan")||s.includes("patria"))return"patria";
  if(s.includes("tapatia modernista"))return"modernista";
  return"galerias";
}

function addWin(ctx,o){
  const {cx,cy:wy,cz,w,h,side,lit,isG,front,bal,balD,louver,plant,awn,grille,ms,nBal,nSlat,frC,siC,glC,gwC,irC,wdC,teC,awC,lfC,ao}=o;
  const {mTr,mGl,mGw,mIr,mWd,mTe,mLf}=ctx;
  const isZ=side==="+Z"||side==="-Z", sg=(side==="+Z"||side==="+X")?1:-1;
  const pl=(u,y,n,su,sy,sn,mb,c,ex=ao)=>{if(isZ)bx(mb,cx+u,wy+y,cz+sg*n,su,sy,sn,c,ex);else bx(mb,cx+sg*n,wy+y,cz+u,sn,sy,su,c,ex);};
  const rw=front?0.10:0.08, rd=front?0.16:0.12, to=front?0.10:0.07;

  // Recessed glazing
  pl(0,0,-rd*0.35,w-0.10,h-0.10,0.035,lit?mGw:mGl,lit?gwC:glC,{...ao,aoStrength:lit?0.06:0.28});
  // Side jamb trim + sill + lintel
  if(front){
    pl(-w*0.5-rw*0.45,0,to*0.25,rw,h+0.04,rd+to*0.5,mTr,siC);
    pl(w*0.5+rw*0.45,0,to*0.25,rw,h+0.04,rd+to*0.5,mTr,siC);
  }
  if(!bal){
    pl(0,-h*0.5-0.055,to*0.65,w+rw*2.1,0.11,rd+to*1.3,mTr,shadeColor(siC,0.94));
    if(front&&w>=1.25){
      pl(-w*0.36,-h*0.5-0.16,to*0.52,0.10,0.10,0.16,mTr,shadeColor(siC,0.84));
      pl(w*0.36,-h*0.5-0.16,to*0.52,0.10,0.10,0.16,mTr,shadeColor(siC,0.84));
    }
  }
  pl(0,h*0.5+0.07,to*0.58,w+rw*2.2,0.13,rd+to*1.2,mTr,shadeColor(siC,1.03));
  if(front&&ms===0)pl(0,h*0.5+0.08,to*0.95,0.20,0.19,0.10,mTr,shadeColor(siC,1.07));

  // Mullions & sash frame
  const fz=-rd*0.14;
  if(front){
    pl(0,h*0.5-0.035,fz,w,0.065,0.06,mIr,frC);
    pl(0,-h*0.5+0.035,fz,w,0.065,0.06,mIr,frC);
  }
  const cols=(front&&ms===2&&w>=1.6)?2:1;
  for(let i=1;i<=cols;i++)pl(-w*0.5+(w*i)/(cols+1),0,fz+0.015,0.04,h-0.08,0.05,mIr,shadeColor(frC,1.06));
  pl(0,isG?h*0.24:(ms===1?0.05:h*0.18),fz+0.015,w-0.08,0.04,0.05,mIr,shadeColor(frC,1.06));

  // Commercial ground awning (toldo)
  if(awn&&side==="+Z"){
    const ad=0.68, aw=w+0.22, ay=h*0.5+0.06;
    for(let s=0;s<3;s++){const t=(s+0.5)/3;pl(0,ay-t*0.32,0.06+t*ad,aw,0.045,ad/3+0.03,mTe,s%2?shadeColor(awC,0.85):awC);}
    pl(0,ay-0.40,0.06+ad,aw,0.14,0.035,mTe,shadeColor(awC,0.92));
    pl(-aw*0.48,ay-0.18,0.06+ad*0.5,0.04,0.04,ad,mIr,irC);
    pl(aw*0.48,ay-0.18,0.06+ad*0.5,0.04,0.04,ad,mIr,irC);
  }

  // Residential ground herreria grille (proteccion)
  if(grille&&!awn){
    const gz=0.14, nb=Math.max(4,nBal);
    pl(0,h*0.38,gz,w+0.08,0.036,0.036,mIr,irC);
    pl(0,-h*0.38,gz,w+0.08,0.036,0.036,mIr,irC);
    for(let i=0;i<=nb;i++)pl(-w*0.5+(w*i)/nb,0,gz,0.024,h+0.02,0.024,mIr,irC);
  }

  // Timber louver screen (celosia / brise-soleil)
  if(louver&&!awn&&nSlat>0){
    const lw=clamp(w*0.26,0.32,0.52), lsg=(Math.round(Math.abs(cx*3+wy))%2===0)?1:-1;
    const uc=lsg*(w*0.5+rw+lw*0.5+0.04);
    for(let i=0;i<nSlat;i++)pl(uc-lw*0.5+(lw*(i+0.5))/nSlat,0,0.14,0.03,h+0.14,0.10,mWd,shadeColor(wdC,0.90+(i%2)*0.12));
    pl(uc,h*0.5+0.06,0.13,lw+0.05,0.04,0.13,mIr,irC);
    pl(uc,-h*0.5-0.06,0.13,lw+0.05,0.04,0.13,mIr,irC);
  }

  // Projecting Guadalajara balcony + herreria balustrade (cy properly added for foliage!)
  if(bal){
    const bd=clamp(balD,0.32,0.52), bw=w+0.42, sy=-h*0.5-0.08;
    pl(0,sy,bd*0.5,bw,0.13,bd,mTr,shadeColor(siC,0.94));
    pl(-bw*0.36,sy-0.13,bd*0.38,0.10,0.14,bd*0.64,mTr,shadeColor(siC,0.84));
    pl(bw*0.36,sy-0.13,bd*0.38,0.10,0.14,bd*0.64,mTr,shadeColor(siC,0.84));
    const rh=0.92, rb=sy+0.08, rt=rb+rh, fR=bd-0.05;
    pl(0,rt,fR,bw-0.04,0.05,0.05,mIr,irC);
    pl(0,rb+0.09,fR,bw-0.04,0.034,0.034,mIr,irC);
    pl(-bw*0.5+0.03,rt,bd*0.5,0.042,0.048,bd,mIr,irC);
    pl(bw*0.5-0.03,rt,bd*0.5,0.042,0.048,bd,mIr,irC);
    const nb=Math.max(3,nBal);
    for(let i=0;i<=nb;i++){
      const ux=-bw*0.5+0.04+((bw-0.08)*i)/nb;
      pl(ux,rb+rh*0.5,fR,0.026,rh,0.026,mIr,irC);
    }
    if(plant){
      const pw=clamp(bw*0.52,0.68,1.10);
      pl(0,rb+0.11,fR-0.11,pw,0.20,0.18,mTe,teC);
      const fy=wy+rb+0.28;
      if(isZ){
        sp(mLf,cx-pw*0.22,fy,cz+sg*(fR-0.11),0.14,0.12,0.12,4,6,lfC,ao);
        sp(mLf,cx+pw*0.22,fy,cz+sg*(fR-0.11),0.13,0.11,0.11,4,6,shadeColor(lfC,1.10),ao);
      }else{
        sp(mLf,cx+sg*(fR-0.11),fy,cz-pw*0.22,0.12,0.12,0.14,4,6,lfC,ao);
        sp(mLf,cx+sg*(fR-0.11),fy,cz+pw*0.22,0.11,0.11,0.13,4,6,shadeColor(lfC,1.10),ao);
      }
    }
  } else if(plant&&front&&isZ&&w>=1.1){
    const pw=w*0.66;
    pl(0,-h*0.5+0.07,0.16,pw,0.16,0.16,mTe,teC);
    sp(mLf,cx-pw*0.20,wy-h*0.5+0.22,cz+sg*0.16,0.13,0.11,0.11,4,6,lfC,ao);
    sp(mLf,cx+pw*0.20,wy-h*0.5+0.22,cz+sg*0.16,0.12,0.10,0.10,4,6,shadeColor(lfC,1.10),ao);
  }
}

function addSconce(mI,mG,x,y,z,sz,brC,gwC,ao){
  bx(mI,x,y,z+sz*0.03,0.11,0.22,0.06,brC,ao);
  bx(mI,x,y+0.02,z+sz*0.11,0.045,0.045,0.12,brC,ao);
  cy(mI,x,y+0.11,z+sz*0.16,0.08,0.045,0.055,6,brC,ao);
  sp(mG,x,y,z+sz*0.16,0.072,0.095,0.072,4,6,gwC,{...ao,aoStrength:0.06});
}

export function build(){
  const seed=hashStr(SHARD.id+"|"+SHARD.title+"|"+SHARD.architecturalBrief);
  const rng=makeRng(seed);
  const style=detectStyle(SHARD.architecturalBrief);
  const W=Number(SHARD.dimensionsM.widthX), H=Number(SHARD.dimensionsM.heightY), D=Number(SHARD.dimensionsM.depthZ);
  const floors=clamp(Math.round((H-0.8)/3.25),2,6);
  const swProj=clamp(D*0.14,1.35,1.72);
  const hw=W*0.5, hd=D*0.5, czB=-swProj*0.5;
  const zBack=czB-hd, zFront=czB+hd, swFrontZ=zFront+swProj;

  const curbH=0.18;
  const parapetH=clamp(0.76+(floors-2)*0.05,0.76,0.98);
  const roofY=H-parapetH, usableH=roofY-curbH;
  const gfH=clamp(usableH*(floors===2?0.575:0.34/(floors/3)+0.01),3.56,4.08);
  const ufCount=floors-1, ufH=(usableH-gfH)/ufCount;

  const pal=(SHARD.paletteHexes||[]).map((x)=>warmHex(x));
  const accHex=warmHex(SHARD.uiAccentHex,"#D8914E");
  const stC=mixC(hexToLinear(pal[0]||"#EFE7DB"),hexToLinear(pal[4]||"#F6EFE4"),rng()*0.25);
  const bandC=mixC(hexToLinear(pal[1]||"#C98548"),hexToLinear(pal[3]||"#B46B3C"),rng()*0.35);
  const canC=mixC(hexToLinear(pal[4]||"#F6EFE4"),hexToLinear("#DFD1BC"),0.45);
  const pliC=mixC(hexToLinear(pal[2]||"#524940"),hexToLinear("#63574B"),0.45);
  const irC=mixC(hexToLinear(pal[2]||"#524940"),hexToLinear("#2C251F"),0.66);
  const wdC=mixC(hexToLinear(pal[3]||"#B46B3C"),hexToLinear("#7E4D2B"),0.52);
  const uiAcc=hexToLinear(accHex);
  const concL=hexToLinear("#C5BBB0"), concM=hexToLinear("#A49A8E"), curbSt=hexToLinear("#8F8579");
  const tacC=hexToLinear("#D8914E"), glDark=hexToLinear("#3B3128");
  const glGlow=mixC(hexToLinear("#F6CA82"),hexToLinear("#FFB74D"),0.38);
  const lobWall=mixC(canC,hexToLinear("#EADCC8"),0.4);
  const lobTileA=mixC(canC,hexToLinear("#DCC9AE"),0.5), lobTileB=mixC(hexToLinear(pal[3]||"#B46B3C"),hexToLinear("#9A5734"),0.55);
  const brC=hexToLinear("#A68452"), stWarm=hexToLinear("#8D8071"), roofRed=hexToLinear("#9B452C");
  const tinC=rng()<0.5?hexToLinear("#3B342D"):hexToLinear("#AE9677"), solTube=hexToLinear("#2B231E");
  const awnC=style==="chapalita"?hexToLinear("#2D6A4F"):mixC(hexToLinear(pal[3]||"#B46B3C"),uiAcc,0.35);
  const lfC=hexToLinear("#3F6636");

  const builder=new GltfSceneBuilder(SHARD.id+"_Scene");
  const mConc=builder.addMaterial("Concrete_Banqueta",{roughnessFactor:0.90,metallicFactor:0.02});
  const mStuc=builder.addMaterial("Guadalajara_Stucco",{roughnessFactor:0.87,metallicFactor:0.02});
  const mCant=builder.addMaterial("Cantera_Trim",{roughnessFactor:0.80,metallicFactor:0.03});
  const mIron=builder.addMaterial("Herreria_Iron",{roughnessFactor:0.40,metallicFactor:0.72});
  const mWood=builder.addMaterial("Warm_Timber",{roughnessFactor:0.68,metallicFactor:0.04});
  const mTerr=builder.addMaterial("Terracotta_Roof",{roughnessFactor:0.82,metallicFactor:0.03});
  const mGlas=builder.addMaterial("Bronze_Glass",{roughnessFactor:0.18,metallicFactor:0.58});
  const mGlow=builder.addMaterial("Warm_Amber_Glow",{roughnessFactor:0.25,metallicFactor:0.05,emissiveFactor:[0.46,0.26,0.08]});
  const mLeaf=builder.addMaterial("Botanical_Olive",{roughnessFactor:0.84,metallicFactor:0.01});

  const gCurb=builder.createMeshGroup("banqueta_018m_curb");
  const gMass=builder.createMeshGroup("primary_building_mass");
  const gWin=builder.createMeshGroup("street_facade_windows");
  const gEnt=builder.createMeshGroup("entrance_main");
  const gRoof=builder.createMeshGroup("azotea_roof_parapet");
  const ao={groundY:0.0,aoStrength:0.34};

  // Entrance dimensions: strictly >= 2.4m clear wide, >= 3.2m clear tall
  const jambT=0.22, entClearW=clamp(W*0.26,2.52,3.38), entOpenW=entClearW+jambT*2;
  const entClearH=clamp(gfH-0.34,3.22,3.54), entOpenTopY=curbH+entClearH+0.06;
  const entX0=-entOpenW*0.5, entX1=entOpenW*0.5;
  const lobD=clamp(D*0.30,3.2,4.8), wallT=0.28;

  // Triangle-balanced density across 2F..6F targeting [7600, 10200] tris
  const nBays=clamp(Math.round((W-0.8)/(style==="vallarta"?3.4:3.2)),3,floors>=5?4:5);
  const nSideBays=floors>=5?2:clamp(Math.round(D/5.2),2,3);
  const nBackBays=floors>=5?2:clamp(Math.round(W/5.2),2,3);
  const sideFloors=floors<=2?1:2;
  const nBalFront=floors<=2?11:(floors===3?6:(floors===4?4:3));
  const nSlat=floors<=3?5:(floors===4?3:2);
  const curbCols=floors<=2?18:(floors===3?12:10);
  const quoinN=floors<=2?12:(floors<=4?9:8);

  // 1. BANQUETA 0.18M CURB (resting at Y=0.0000)
  {
    const cC=gCurb.addPrimitive(mConc,"curb_c"), cK=gCurb.addPrimitive(mCant,"curb_k");
    const cI=gCurb.addPrimitive(mIron,"curb_i"), cL=gCurb.addPrimitive(mLeaf,"curb_l"), cG=gCurb.addPrimitive(mGlow,"curb_g");
    bx(cC,0,curbH*0.46,zFront+swProj*0.5,W,curbH*0.92,swProj,concM,ao);
    const pRows=floors<=2?3:2, tw=(W-0.08)/curbCols, td=(swProj-0.22)/pRows;
    for(let r=0;r<pRows;r++)for(let i=0;i<curbCols;i++){
      const v=0.93+(((r*7+i*13+seed)%9)/9)*0.12;
      bx(cC,-hw+0.04+(i+0.5)*tw,curbH-0.012,zFront+0.04+(r+0.5)*td,tw-0.018,0.024,td-0.018,shadeColor(concL,v),ao);
    }
    const nCurbs=curbCols, cStep=W/nCurbs;
    for(let i=0;i<nCurbs;i++){
      const x=-hw+(i+0.5)*cStep, cH=Math.abs(x)<entClearW*0.55?0.075:curbH;
      const col=shadeColor(curbSt,0.92+((i*5)%4)*0.04);
      bx(cC,x,cH*0.5,swFrontZ-0.09,cStep-0.014,cH,0.16,col,ao);
      bx(cC,x,cH-0.018,swFrontZ-0.10,cStep-0.02,0.036,0.14,shadeColor(col,1.08),ao);
    }
    // Tactile amber podotactil strip with raised ridges
    const tacW=entClearW*0.92, tacZ=swFrontZ-0.34;
    bx(cG,0,curbH-0.004,tacZ,tacW,0.022,0.28,tacC,ao);
    const nRid=floors<=2?11:(floors===3?8:6);
    for(let i=0;i<nRid;i++){
      const rx=-tacW*0.44+(tacW*0.88*i)/(nRid-1);
      bx(cK,rx,curbH+0.010,tacZ,0.055,0.014,0.22,shadeColor(tacC,1.08),ao);
      if(floors<=2)bx(cK,rx,curbH+0.012,tacZ-0.06,0.04,0.012,0.04,shadeColor(tacC,1.14),ao);
    }
    // Bollards flanking curb ramp
    const bOx=entClearW*0.5+0.72, bols=[-bOx,bOx];
    if(hw>bOx+2.6)bols.push(-hw+0.88,hw-0.88);
    for(const x of bols){
      const z=swFrontZ-0.28;
      cy(cI,x,curbH,z,0.085,0.078,0.07,7,irC,ao);
      cy(cI,x,curbH+0.07,z,0.066,0.060,0.72,7,irC,ao);
      cy(cK,x,curbH+0.66,z,0.072,0.072,0.045,7,brC,ao);
    }
    // Corner planters with warm olive shrubs (inside footprint X)
    const pSides=[];
    if(hw-(entOpenW*0.5+0.9)>1.3)pSides.push(-1,1);
    else if(hw-(entOpenW*0.5+0.6)>0.85)pSides.push(rng()<0.5?-1:1);
    for(const ps of pSides){
      const px=ps*(hw-0.68), pz=zFront+swProj*0.52, pw=0.80, pd=clamp(swProj*0.42,0.54,0.68);
      bx(cK,px,curbH+0.21,pz,pw,0.42,pd,shadeColor(canC,0.88),ao);
      bx(cK,px,curbH+0.44,pz,pw+0.08,0.06,pd+0.08,canC,ao);
      bx(cC,px,curbH+0.41,pz,pw-0.14,0.04,pd-0.14,hexToLinear("#4D3B2C"),ao);
      const lobes=floors<=2?7:(floors===3?5:3);
      for(let l=0;l<lobes;l++){
        const a=(Math.PI*2*l)/lobes+ps*0.35, rr=l===0?0:0.16;
        sp(cL,px+Math.cos(a)*rr,curbH+0.56+(l===0?0.12:0.04),pz+Math.sin(a)*rr*0.7,l===0?0.21:0.15,0.17,0.16,4,6,shadeColor(lfC,0.88+(l%3)*0.12),ao);
      }
    }
    if(hw>entOpenW*0.5+2.8){
      const sx=(rng()<0.5?-1:1)*(entOpenW*0.5+1.48), sz=swFrontZ-0.52;
      bx(cI,sx-0.42,curbH+0.21,sz,0.06,0.42,0.34,irC,ao);
      bx(cI,sx+0.42,curbH+0.21,sz,0.06,0.42,0.34,irC,ao);
      for(let s=0;s<3;s++)bx(cK,sx,curbH+0.43,sz-0.10+s*0.10,1.06,0.04,0.08,wdC,ao);
    }
  }

  // 2. PRIMARY BUILDING MASS (split +Z front wall for open entrance_main)
  {
    const mS=gMass.addPrimitive(mStuc,"mass_s"), mK=gMass.addPrimitive(mCant,"mass_k");
    const mT=gMass.addPrimitive(mTerr,"mass_t"), mI=gMass.addPrimitive(mIron,"mass_i");
    bx(mK,0,curbH*0.5,czB,W,curbH,D,pliC,ao);
    const gfY0=curbH, gfY1=curbH+gfH, zw=zFront-wallT*0.5;
    splitWallZ(mS,hw,zw,wallT,gfY0,gfY1,entX0,entX1,entOpenTopY,shadeColor(stC,0.96),ao);
    const zocH=0.88;
    splitWallZ(mK,hw+0.04,zFront+0.02,0.08,gfY0,gfY0+zocH,entX0-0.05,entX1+0.05,gfY0+zocH+0.1,pliC,ao);
    splitWallZ(mK,hw+0.07,zFront+0.035,0.11,gfY0+zocH,gfY0+zocH+0.09,entX0-0.05,entX1+0.05,gfY0+zocH+0.2,shadeColor(pliC,1.15),ao);
    // Ground side/back walls + plinth wrap
    bx(mS,-hw+wallT*0.5,gfY0+gfH*0.5,czB,wallT,gfH,D,shadeColor(stC,0.95),ao);
    bx(mS,hw-wallT*0.5,gfY0+gfH*0.5,czB,wallT,gfH,D,shadeColor(stC,0.95),ao);
    bx(mS,0,gfY0+gfH*0.5,zBack+wallT*0.5,W,gfH,wallT,shadeColor(stC,0.93),ao);
    bx(mK,-hw-0.02,gfY0+zocH*0.5,czB,0.07,zocH,D+0.04,pliC,ao);
    bx(mK,hw+0.02,gfY0+zocH*0.5,czB,0.07,zocH,D+0.04,pliC,ao);
    bx(mK,0,gfY0+zocH*0.5,zBack-0.02,W+0.04,zocH,0.07,pliC,ao);
    // Upper stories + continuous stringcourses
    for(let fl=0;fl<ufCount;fl++){
      const fy0=gfY1+fl*ufH;
      const fc=fl%2===0?stC:mixC(stC,bandC,style==="galerias"?0.22:0.10);
      bx(mS,0,fy0+ufH*0.5,czB,W,ufH,D,shadeColor(fc,0.95+fl*0.015),ao);
      const bo=style==="galerias"?0.16:0.12, bh=fl===0?0.24:0.16;
      bx(mK,0,fy0,czB,W+bo*2,bh,D+bo*2,fl===ufCount-1?canC:shadeColor(canC,0.94),ao);
      if(fl===ufCount-1)bx(mT,0,fy0+ufH-0.32,zFront+0.04,W+0.08,0.22,0.08,bandC,ao);
    }
    // Front & side pilasters
    const pXs=[-hw+0.22,hw-0.22];
    const qS=entOpenW*0.5+0.28;if(hw-qS>1.8)pXs.push(-qS,qS);
    for(const px of pXs){
      const cor=Math.abs(px)>hw-0.5;
      bx(mK,px,curbH+usableH*0.5,zFront+0.055,cor?0.40:0.30,usableH,0.11,cor?canC:shadeColor(canC,0.96),ao);
      bx(mK,px,curbH+0.48,zFront+0.075,cor?0.48:0.38,0.96,0.15,shadeColor(pliC,1.05),ao);
      bx(mK,px,roofY-0.20,zFront+0.095,cor?0.52:0.42,0.24,0.17,shadeColor(canC,1.06),ao);
    }
    // Corner quoins (sillares) on front corners
    const qStep=usableH/quoinN;
    for(let i=0;i<quoinN;i++){
      const qy=curbH+(i+0.5)*qStep, lx=i%2===0?0.42:0.26, lz=i%2===0?0.26:0.42;
      const qc=shadeColor(canC,i%2===0?1.01:0.93);
      bx(mK,-hw+lx*0.34,qy,zFront-lz*0.32,lx,qStep*0.72,lz,qc,ao);
      bx(mK,hw-lx*0.34,qy,zFront-lz*0.32,lx,qStep*0.72,lz,qc,ao);
    }
    // Secondary side pilasters & stucco bands + rain downspouts
    for(const s of [-1,1]){
      const sx=s*(hw+0.04);
      bx(mK,sx,curbH+usableH*0.5,czB,0.08,usableH,0.32,shadeColor(canC,0.93),ao);
      bx(mS,sx-s*0.02,curbH+usableH*0.55,czB-D*0.24,0.04,usableH*0.5,D*0.18,shadeColor(bandC,0.94),ao);
      cy(mI,s*(hw+0.07),curbH,zBack+0.62,0.05,0.05,roofY-curbH,6,irC,ao);
      bx(mI,s*(hw+0.04),curbH+1.2,zBack+0.62,0.12,0.05,0.13,shadeColor(irC,1.15),ao);
      bx(mI,s*(hw+0.04),roofY-0.8,zBack+0.62,0.12,0.05,0.13,shadeColor(irC,1.15),ao);
    }
    // Subtle rear horizontal accent bands
    bx(mK,0,curbH+gfH,zBack-0.05,W,0.18,0.10,shadeColor(canC,0.92),ao);
  }

  // 3. STREET FACADE WINDOWS, BALCONIES, LOUVERS & AWNINGS
  {
    const ctx={
      mTr:gWin.addPrimitive(mCant,"win_tr"), mGl:gWin.addPrimitive(mGlas,"win_gl"),
      mGw:gWin.addPrimitive(mGlow,"win_gw"), mIr:gWin.addPrimitive(mIron,"win_ir"),
      mWd:gWin.addPrimitive(mWood,"win_wd"), mTe:gWin.addPrimitive(mTerr,"win_te"),
      mLf:gWin.addPrimitive(mLeaf,"win_lf"),
    };
    const ms=Math.floor(rng()*3);
    const commG=style==="vallarta"||style==="chapalita"||rng()<0.42;
    const balPat=Math.floor(rng()*4);

    // Ground floor windows flanking entrance_main
    const lClear=(entX0-0.32)-(-hw+0.50);
    if(lClear>=1.30){
      const gw=clamp(lClear*0.72,1.12,2.35), gh=commG?clamp(gfH-1.15,1.95,2.40):clamp(gfH-1.65,1.50,1.92);
      const gy=curbH+(commG?0.55+gh*0.5:1.05+gh*0.5), lx=-hw+0.50+lClear*0.5;
      for(const gx of [lx,-lx]){
        addWin(ctx,{cx:gx,cy:gy,cz:zFront,w:gw,h:gh,side:"+Z",lit:commG||rng()<0.5,isG:true,front:true,
          bal:false,balD:0,louver:false,plant:!commG,awn:commG,grille:!commG,ms,nBal:nBalFront,nSlat:0,
          frC:irC,siC:canC,glC:glDark,gwC:glGlow,irC,wdC,teC:hexToLinear(pal[3]||"#B46B3C"),awC:awnC,lfC,ao});
      }
    }
    if(commG){
      const sbY=curbH+gfH-0.30;
      bx(ctx.mWd,0,sbY,zFront+0.13,W-0.6,0.32,0.09,shadeColor(wdC,0.85),ao);
      bx(ctx.mGw,0,sbY-0.13,zFront+0.18,W-1.0,0.042,0.025,uiAcc,{...ao,aoStrength:0.06});
    }

    // Upper floor front (+Z) bays
    const uFW=W-1.2, bStep=uFW/nBays, bw=clamp(bStep*0.56,1.16,2.0), bh=clamp(ufH*0.62,1.45,2.02);
    for(let fl=0;fl<ufCount;fl++){
      const fy=curbH+gfH+fl*ufH+ufH*0.49;
      for(let bi=0;bi<nBays;bi++){
        const bxP=-uFW*0.5+(bi+0.5)*bStep;
        let bal=false;
        if(floors<=2)bal=true;
        else if(balPat===0)bal=floors<=4?true:(bi%2===0||fl===0);
        else if(balPat===1)bal=(bi+fl)%2===0;
        else if(balPat===2)bal=bi===Math.floor(nBays/2)||(fl===0&&bi%2===0);
        else bal=fl<ufCount-1&&bi%2===0;
        const lv=!bal&&(style==="galerias"||style==="patria"||floors<=3)&&(bi+fl)%2===1;
        const plt=bal?(floors<=3?true:(bi+fl)%3===0):(floors<=2||rng()<0.3);
        addWin(ctx,{cx:bxP,cy:fy,cz:zFront,w:bw,h:bh,side:"+Z",lit:rng()<0.38,isG:false,front:true,
          bal,balD:bal?clamp(0.36+(bi%2)*0.08,0.34,0.48):0,louver:lv,plant:plt,awn:false,grille:false,
          ms,nBal:nBalFront,nSlat:lv?nSlat:0,frC:irC,siC:canC,glC:glDark,gwC:glGlow,irC,wdC,
          teC:hexToLinear(pal[3]||"#B46B3C"),awC:awnC,lfC,ao});
      }
    }
    // Side (±X) & Rear (-Z) windows
    const swW=clamp((D/nSideBays)*0.36,1.02,1.68), swH=clamp(ufH*0.46,1.12,1.52);
    const bwW=clamp((W/nBackBays)*0.38,1.06,1.76), bwH=swH;
    for(let sf=0;sf<sideFloors;sf++){
      const flIdx=sideFloors===1?0:Math.round((sf*(ufCount-1))/Math.max(1,sideFloors-1));
      const fy=curbH+gfH+flIdx*ufH+ufH*0.54;
      for(let bi=0;bi<nSideBays;bi++){
        const bz=zBack+1.2+((D-2.4)*(bi+0.5))/nSideBays;
        for(const sg of [-1,1]){
          addWin(ctx,{cx:sg*hw,cy:fy,cz:bz,w:swW,h:swH,side:sg>0?"+X":"-X",lit:rng()<0.26,isG:false,front:false,
            bal:false,balD:0,louver:false,plant:false,awn:false,grille:false,ms:(ms+1)%3,nBal:3,nSlat:0,
            frC:irC,siC:canC,glC:glDark,gwC:glGlow,irC,wdC,teC:hexToLinear(pal[3]||"#B46B3C"),awC:awnC,lfC,ao});
        }
      }
      for(let bi=0;bi<nBackBays;bi++){
        const xp=-hw+1.2+((W-2.4)*(bi+0.5))/nBackBays;
        addWin(ctx,{cx:xp,cy:fy,cz:zBack,w:bwW,h:bwH,side:"-Z",lit:rng()<0.24,isG:false,front:false,
          bal:false,balD:0,louver:false,plant:false,awn:false,grille:false,ms,nBal:3,nSlat:0,
          frC:irC,siC:canC,glC:glDark,gwC:glGlow,irC,wdC,teC:hexToLinear(pal[3]||"#B46B3C"),awC:awnC,lfC,ao});
      }
    }
  }

  // 4. ENTRANCE_MAIN — Walkable Street Portal + Deep Warm Interior Lobby Alcove
  {
    const eK=gEnt.addPrimitive(mCant,"ent_k"), eS=gEnt.addPrimitive(mStuc,"ent_s");
    const eW=gEnt.addPrimitive(mWood,"ent_w"), eI=gEnt.addPrimitive(mIron,"ent_i");
    const eT=gEnt.addPrimitive(mTerr,"ent_t"), eGl=gEnt.addPrimitive(mGlas,"ent_gl"), eGw=gEnt.addPrimitive(mGlow,"ent_gw");
    const z0=zFront, z1=zFront-lobD, fy=curbH+0.02, cY=entOpenTopY-0.04, cH=cY-fy;

    // Walkable threshold step
    bx(eK,0,curbH+0.012,z0+0.08,entOpenW+0.30,0.024,0.44,shadeColor(pliC,0.90),ao);
    // Exterior molded doorframe jambs flanking clear opening
    for(const sg of [-1,1]){
      const jx=sg*(entClearW*0.5+jambT*0.5);
      bx(eK,jx,curbH+(entOpenTopY-curbH)*0.5,z0+0.04,jambT,entOpenTopY-curbH,0.44,canC,ao);
      bx(eK,jx,curbH+0.24,z0+0.08,jambT+0.08,0.48,0.50,shadeColor(pliC,1.05),ao);
    }
    // Lintel, crown cornice, glowing amber address transom
    const linW=entOpenW+0.58;
    bx(eK,0,entOpenTopY+0.08,z0+0.08,linW,0.16,0.48,shadeColor(canC,1.03),ao);
    bx(eK,0,entOpenTopY+0.20,z0+0.16,linW+0.18,0.08,0.58,shadeColor(canC,1.08),ao);
    bx(eI,0,entOpenTopY+0.09,z0+0.31,entClearW*0.66+0.10,0.16,0.06,irC,ao);
    bx(eGw,0,entOpenTopY+0.09,z0+0.34,entClearW*0.66,0.11,0.025,mixC(glGlow,uiAcc,0.42),{...ao,aoStrength:0.06});

    // Cantilevered marquesina canopy with wood soffit, downlights & tie rods
    const capD=clamp(swProj*0.56,0.84,1.02), capW=entOpenW+1.04, capY=entOpenTopY+0.22;
    bx(eI,0,capY,z0+capD*0.5,capW,0.085,capD,irC,ao);
    bx(eW,0,capY-0.05,z0+capD*0.5,capW-0.14,0.035,capD-0.12,wdC,ao);
    for(const dl of [-1,0,1])cy(eGw,dl*(capW*0.28),capY-0.075,z0+capD*0.52,0.06,0.06,0.02,7,glGlow,{...ao,aoStrength:0.06});
    for(const sg of [-1,1]){
      const tx=sg*(capW*0.42);
      eI.addTube([[tx,capY+0.04,z0+capD-0.12],[tx,capY+0.44,z0+0.04]],0.020,6,brC,ao);
    }
    addSconce(eI,eGw,-entOpenW*0.5-0.34,curbH+2.15,z0,1,brC,glGlow,ao);
    addSconce(eI,eGw,entOpenW*0.5+0.34,curbH+2.15,z0,1,brC,glGlow,ao);

    // Interior lobby floor checkerboard (NO solid wall across opening!)
    const tCols=floors<=3?6:4, tRows=floors<=3?6:4, ltw=(entClearW+0.16)/tCols, ltd=lobD/tRows;
    for(let r=0;r<tRows;r++)for(let i=0;i<tCols;i++){
      bx(eT,-(entClearW+0.16)*0.5+(i+0.5)*ltw,fy-0.015,z0-(r+0.5)*ltd,ltw-0.008,0.03,ltd-0.008,(r+i)%2?lobTileB:lobTileA,{...ao,aoStrength:0.18});
    }
    // Side lobby walls, wainscoting, baseboard & trim
    for(const sg of [-1,1]){
      const wx=sg*(entClearW*0.5+0.08);
      bx(eS,wx,fy+cH*0.5,z0-lobD*0.5,0.16,cH,lobD,lobWall,{...ao,aoStrength:0.18});
      bx(eW,wx-sg*0.095,fy+0.56,z0-lobD*0.5,0.04,1.12,lobD-0.12,wdC,ao);
      bx(eK,wx-sg*0.105,fy+0.07,z0-lobD*0.5,0.05,0.14,lobD-0.08,pliC,ao);
      bx(eW,wx-sg*0.11,fy+1.16,z0-lobD*0.5,0.06,0.06,lobD-0.08,shadeColor(wdC,1.15),ao);
    }
    // Brass mailbox bank (left) & glowing directory (right)
    const mbZ=z0-lobD*0.42, mbX=-entClearW*0.5+0.04;
    bx(eI,mbX,fy+1.56,mbZ,0.09,0.52,0.84,shadeColor(brC,0.88),ao);
    const mbR=floors<=3?3:2, mbC=floors<=3?4:3;
    for(let mr=0;mr<mbR;mr++)for(let mc=0;mc<mbC;mc++){
      bx(eK,mbX+0.048,fy+1.38+mr*(0.40/mbR),mbZ-0.30+mc*(0.66/(mbC-1)),0.02,0.11,0.15,brC,ao);
    }
    const dirX=entClearW*0.5-0.04;
    bx(eW,dirX,fy+1.62,mbZ,0.06,0.68,0.60,wdC,ao);
    bx(eGw,dirX-0.032,fy+1.62,mbZ,0.015,0.54,0.46,shadeColor(glGlow,0.88),{...ao,aoStrength:0.08});
    // Coffered ceiling & warm LED downlights
    bx(eS,0,cY+0.05,z0-lobD*0.5,entClearW+0.34,0.10,lobD+0.16,shadeColor(lobWall,0.92),{...ao,aoStrength:0.15});
    for(let i=0;i<3;i++){
      const bz=z0-0.55-((lobD-1.1)*i)/2;
      bx(eW,0,cY-0.06,bz,entClearW+0.04,0.12,0.14,shadeColor(wdC,0.92),ao);
      cy(eGw,0,cY-0.02,bz+(i<2?-0.38:0.38),0.10,0.10,0.024,7,glGlow,{...ao,aoStrength:0.05});
    }
    // Back interior vestibule wall + double walnut/glass doors
    bx(eS,0,fy+cH*0.5,z1-0.08,entClearW+0.32,cH,0.16,shadeColor(lobWall,0.88),ao);
    const dw=Math.min(entClearW*0.64,1.85), dh=Math.min(cH-0.48,2.38);
    bx(eGw,0,fy+dh*0.5,z1+0.02,dw-0.16,dh-0.14,0.03,shadeColor(glGlow,0.82),{...ao,aoStrength:0.05});
    bx(eGl,0,fy+dh*0.5,z1+0.05,dw-0.12,dh-0.10,0.025,glDark,ao);
    bx(eW,0,fy+dh+0.05,z1+0.06,dw+0.18,0.10,0.10,wdC,ao);
    bx(eW,-dw*0.5,fy+dh*0.5,z1+0.06,0.10,dh,0.10,wdC,ao);
    bx(eW,dw*0.5,fy+dh*0.5,z1+0.06,0.10,dh,0.10,wdC,ao);
    bx(eW,0,fy+dh*0.5,z1+0.07,0.08,dh,0.09,wdC,ao);
    cy(eI,-0.14,fy+0.85,z1+0.14,0.022,0.022,0.46,6,brC,ao);
    cy(eI,0.14,fy+0.85,z1+0.14,0.022,0.022,0.46,6,brC,ao);
    bx(eGw,0,fy+dh+0.24,z1+0.04,dw,0.22,0.03,shadeColor(glGlow,0.90),{...ao,aoStrength:0.05});
  }

  // 5. AZOTEA ROOF PARAPET, BULKHEAD, TINACO & SOLAR WATER HEATER
  {
    const rR=gRoof.addPrimitive(mTerr,"roof_r"), rK=gRoof.addPrimitive(mCant,"roof_k");
    const rS=gRoof.addPrimitive(mStuc,"roof_s"), rI=gRoof.addPrimitive(mIron,"roof_i");
    const rW=gRoof.addPrimitive(mWood,"roof_w"), rC=gRoof.addPrimitive(mConc,"roof_c"), rG=gRoof.addPrimitive(mGlow,"roof_g");
    bx(rR,0,roofY-0.08,czB,W-0.12,0.16,D-0.12,roofRed,ao);
    bx(rR,0,roofY+0.02,czB,W-0.56,0.04,D-0.56,shadeColor(roofRed,1.08),ao);
    const pT=0.28, co=0.07;
    bx(rS,0,roofY+parapetH*0.5,zFront-pT*0.5,W,parapetH,pT,stC,ao);
    bx(rS,0,roofY+parapetH*0.5,zBack+pT*0.5,W,parapetH,pT,stC,ao);
    bx(rS,-hw+pT*0.5,roofY+parapetH*0.5,czB,pT,parapetH,D-pT*2,stC,ao);
    bx(rS,hw-pT*0.5,roofY+parapetH*0.5,czB,pT,parapetH,D-pT*2,stC,ao);
    bx(rK,0,H+0.035,zFront-pT*0.5,W+co*2,0.07,pT+co*2,canC,ao);
    bx(rK,0,H+0.035,zBack+pT*0.5,W+co*2,0.07,pT+co*2,canC,ao);
    bx(rK,-hw+pT*0.5,H+0.035,czB,pT+co*2,0.07,D+co*2,canC,ao);
    bx(rK,hw-pT*0.5,H+0.035,czB,pT+co*2,0.07,D+co*2,canC,ao);
    rK.addCorniceProfile(0,roofY-0.14,czB,W,0.26,null,shadeColor(canC,1.04),{...ao,height:0.28,wrapRect:[W,D]});
    if(floors<=3){
      const nDent=clamp(Math.round(W/0.55),14,28);
      for(let i=0;i<nDent;i++){
        const dx=-hw+0.35+((W-0.70)*i)/(nDent-1);
        bx(rK,dx,roofY-0.17,zFront+0.12,0.12,0.14,0.18,shadeColor(canC,0.92),ao);
        if(floors<=2)bx(rK,dx,roofY-0.17,zBack-0.12,0.12,0.14,0.18,shadeColor(canC,0.90),ao);
      }
    }
    const crW=W*(0.34+rng()*0.16);
    bx(rK,0,H+0.16,zFront-pT*0.5,crW,0.20,pT+0.08,shadeColor(canC,1.05),ao);
    bx(rR,0,H+0.08,zFront-0.04,crW-0.28,0.09,0.09,bandC,ao);

    // Compact stair bulkhead (cubo de escalera, <= 1.20 * heightY)
    const bhW=clamp(W*0.22,2.0,2.7), bhD=clamp(D*0.22,2.2,2.9), bhH=clamp(parapetH+0.78,1.54,1.95);
    const bhS=rng()<0.5?-1:1, bhX=bhS*clamp(hw-bhW*0.5-1.1,0.6,hw*0.45), bhZ=zBack+bhD*0.5+1.05;
    bx(rS,bhX,roofY+bhH*0.5,bhZ,bhW,bhH,bhD,shadeColor(stC,0.94),ao);
    bx(rK,bhX,roofY+bhH+0.045,bhZ,bhW+0.20,0.09,bhD+0.20,canC,ao);
    bx(rI,bhX,roofY+0.90,bhZ+bhD*0.5+0.03,0.86,1.76,0.06,irC,ao);
    bx(rG,bhX,roofY+1.58,bhZ+bhD*0.5+0.065,0.34,0.13,0.025,shadeColor(glGlow,0.85),{...ao,aoStrength:0.06});

    // Classic warm Guadalajara tinaco on steel stand
    const tX=-bhS*clamp(hw-1.85,0.8,hw*0.45), tZ=zBack+2.05, stH=0.68, tR=0.54, tH=1.00;
    for(const sx of [-0.40,0.40])for(const sz of [-0.40,0.40]){
      bx(rC,tX+sx,roofY+0.08,tZ+sz,0.18,0.16,0.18,concM,ao);
      bx(rI,tX+sx,roofY+0.16+stH*0.5,tZ+sz,0.055,stH,0.055,irC,ao);
    }
    bx(rI,tX,roofY+0.16+stH,tZ,0.94,0.05,0.94,irC,ao);
    const tBY=roofY+0.19+stH;
    cy(rC,tX,tBY,tZ,tR,tR,tH*0.76,12,tinC,ao);
    cy(rC,tX,tBY+tH*0.26,tZ,tR+0.026,tR+0.026,0.06,12,shadeColor(tinC,0.92),ao);
    cy(rC,tX,tBY+tH*0.54,tZ,tR+0.026,tR+0.026,0.06,12,shadeColor(tinC,0.92),ao);
    cy(rC,tX,tBY+tH*0.76,tZ,tR,tR*0.42,tH*0.20,12,shadeColor(tinC,1.06),ao);
    cy(rI,tX,tBY+tH*0.96,tZ,tR*0.44,tR*0.44,0.08,10,shadeColor(tinC,0.85),ao);
    rC.addTube([[tX+tR*0.85,tBY+0.12,tZ],[tX+tR+0.22,tBY+0.12,tZ],[tX+tR+0.22,roofY+0.04,tZ]],0.032,6,concL,ao);

    // Solar water heater (calentador solar) — warm bronze/steel tank + evacuated dark tubes
    const sX=bhS*clamp(hw*0.22,0.5,hw-1.9), sZ=zFront-clamp(D*0.28,2.2,3.8), sW=1.64;
    for(const fx of [-sW*0.42,sW*0.42]){
      bx(rI,sX+fx,roofY+0.50,sZ-0.50,0.045,1.00,0.045,stWarm,ao);
      bx(rI,sX+fx,roofY+0.19,sZ+0.56,0.045,0.38,0.045,stWarm,ao);
      rI.addTube([[sX+fx,roofY+0.94,sZ-0.50],[sX+fx,roofY+0.32,sZ+0.56]],0.026,5,stWarm,ao);
    }
    bx(rI,sX,roofY+0.32,sZ+0.56,sW,0.05,0.055,stWarm,ao);
    rC.addTube([[sX-sW*0.48,roofY+1.04,sZ-0.44],[sX+sW*0.48,roofY+1.04,sZ-0.44]],0.21,10,stWarm,ao);
    const nT=floors<=2?10:8;
    for(let i=0;i<nT;i++){
      const tx=sX-sW*0.42+((sW*0.84)*i)/(nT-1);
      rI.addTube([[tx,roofY+0.92,sZ-0.36],[tx,roofY+0.34,sZ+0.52]],0.030,5,solTube,ao);
    }

    // Timber sun pergola / trellis
    if(style==="patria"||style==="galerias"||rng()<0.5){
      const pX=-bhS*clamp(hw*0.28,0.8,hw-1.9), pZ=zFront-clamp(D*0.26,2.0,3.2);
      const pW=clamp(W*0.25,2.0,3.0), pD=1.8, pH=clamp(parapetH+0.52,1.32,1.65);
      for(const px of [-pW*0.46,pW*0.46])for(const pz of [-pD*0.44,pD*0.44])bx(rW,pX+px,roofY+pH*0.5,pZ+pz,0.10,pH,0.10,shadeColor(wdC,0.88),ao);
      bx(rW,pX,roofY+pH,pZ-pD*0.44,pW+0.24,0.11,0.10,wdC,ao);
      bx(rW,pX,roofY+pH,pZ+pD*0.44,pW+0.24,0.11,0.10,wdC,ao);
      for(let i=0;i<6;i++)bx(rW,pX-pW*0.46+(pW*0.92*i)/5,roofY+pH+0.075,pZ,0.06,0.085,pD+0.20,shadeColor(wdC,1.04),ao);
    }

    // Mini-split AC condensers (top-discharge fan disc) + clay vent pipes
    for(let i=0;i<2;i++){
      const ax=-hw+1.3+i*1.15, az=czB;
      if(Math.abs(ax-bhX)<1.8&&Math.abs(az-bhZ)<1.8)continue;
      bx(rC,ax,roofY+0.34,az,0.82,0.56,0.38,concL,ao);
      bx(rC,ax,roofY+0.04,az,0.88,0.08,0.44,concM,ao);
      cy(rI,ax,roofY+0.62,az,0.16,0.16,0.035,8,irC,ao);
    }
    for(const sg of [-1,1]){
      const vx=sg*(hw-0.95), vz=zBack+1.15;
      cy(rR,vx,roofY,vz,0.07,0.07,0.68,7,shadeColor(roofRed,1.15),ao);
      cy(rK,vx,roofY+0.66,vz,0.095,0.085,0.055,7,canC,ao);
    }
  }

  builder.addNode({name:"banqueta_018m_curb",mesh:gCurb.index,isRoot:true});
  builder.addNode({name:"primary_building_mass",mesh:gMass.index,isRoot:true});
  builder.addNode({name:"street_facade_windows",mesh:gWin.index,isRoot:true});
  builder.addNode({name:"entrance_main",mesh:gEnt.index,isRoot:true});
  builder.addNode({name:"azotea_roof_parapet",mesh:gRoof.index,isRoot:true});

  const glbPath=path.join(__dirname,SHARD.glbFile);
  const stats=builder.writeGlb(glbPath);
  const manifest={
    id:SHARD.id, wave:SHARD.wave, title:SHARD.title, category:SHARD.category,
    version:"1.0.0", license:"MIT", author:"agyr", authorAlias:"agyr",
    glbFile:SHARD.glbFile, builderScript:"build_"+SHARD.id+".mjs",
    lat:SHARD.lat, lon:SHARD.lon, catedralOffsetM:SHARD.catedralOffsetM,
    yawDeg:SHARD.yawDeg, streetFrontAzimuthDeg:SHARD.streetFrontAzimuthDeg,
    dimensionsM:SHARD.dimensionsM, uiAccentHex:SHARD.uiAccentHex, parts:NODES,
    entrances:[{name:"entrance_main",facing:"+Z",widthM:Number(entClearW.toFixed(3)),heightM:Number(entClearH.toFixed(3)),position:[0,0.18,Number(zFront.toFixed(3))]}],
    stats:{bytes:stats.bytes,vertices:stats.vertices,triangles:stats.triangles,nodes:stats.nodes},
    triangles:stats.triangles, vertices:stats.vertices, kb:stats.kb,
  };
  const manifestPath=path.join(__dirname,"manifest.json");
  fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n","utf8");
  return{id:SHARD.id,manifest,stats,glbPath,manifestPath};
}

if(process.argv[1]&&path.resolve(process.argv[1])===__filename){
  const r=build();
  console.log("["+r.id+"] "+r.manifest.glbFile+" | "+r.stats.triangles+" tris | "+r.stats.kb+" KB | minY="+r.stats.bboxMin[1]);
}
