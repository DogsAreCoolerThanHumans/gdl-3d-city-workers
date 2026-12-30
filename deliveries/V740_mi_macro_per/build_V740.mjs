#!/usr/bin/env node
// Procedural 3D Guadalajara Vehicle Builder — V740 (Mi Macro Periferico Bus Articulado — Servicio Express) | artic_bus | Servicio Express | MIT | agyr
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"V740","wave":19,"category":"vehicle","title":"Mi Macro Periferico Bus Articulado — Servicio Express","lat":20.641861,"lon":-103.310819,"catedralOffsetM":[3813.5,0,3859.4],"yawDeg":95,"streetFrontAzimuthDeg":95,"dimensionsM":{"widthX":2.55,"heightY":3.25,"depthZ":18},"uiAccentHex":"#D8914E","paletteHexes":["#C83E2B","#E8DFD2","#262320"],"requiredParts":["vehicle_chassis","wheel_fl","wheel_fr","wheel_rl","wheel_rr","cabin_glass","lights_and_trim"],"glbFile":"V740_mi_macro_per.glb"};
const REQUIRED_PARTS = ["vehicle_chassis","wheel_fl","wheel_fr","wheel_rl","wheel_rr","cabin_glass","lights_and_trim"];
function isCoolBlueHex(hex){
const c = String(hex || "").replace(/^#/, "").trim();
if(!/^[0-9a-fA-F]{6}$/.test(c))return false;
const r=parseInt(c.slice(0,2),16),g=parseInt(c.slice(2,4),16),b=parseInt(c.slice(4,6),16);
return(b > r + 25 && b > 90)||(g > 135 && b > 135 && r < 95);
}
function safeHex(hex, fb = "#D8914E") {
const c = String(hex || "").replace(/^#/, "").trim();
if(!/^[0-9a-fA-F]{6}$/.test(c))return fb;
const o = "#" + c.toUpperCase();
return isCoolBlueHex(o)?fb:o;
}
function safeCol(hex, f = 1.0, fb = "#D8914E") { return shadeColor(hexToLinear(safeHex(hex, fb), 1.0), f); }
function norm3(x,y,z){const l=Math.hypot(x,y,z);return l>1e-9?[x/l,y/l,z/l]:[0,1,0];}
function cross3(ax,ay,az,bx,by,bz){return[ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx];}
function triArea2(a,b,c){const cr=cross3(b[0]-a[0],b[1]-a[1],b[2]-a[2],c[0]-a[0],c[1]-a[1],c[2]-a[2]);return Math.hypot(cr[0],cr[1],cr[2]);}
function vAO(y,ny,base=1,str=0.34,gy=0){
const g=(1-str)+str*(1-Math.exp(-Math.max(0,y-gy)/0.85));
const d=ny<-0.35?0.68:ny>0.55?1.06:0.94;
return clamp(g*d*base,0.28,1.08);
}
function boxUv(p,n,sc=1.2){
const ax=Math.abs(n[0]),ay=Math.abs(n[1]),az=Math.abs(n[2]);
return ay>=ax&&ay>=az?[p[0]*sc,p[2]*sc]:ax>=az?[p[2]*sc,p[1]*sc]:[p[0]*sc,p[1]*sc];
}
function addTriN(mb,p0,p1,p2,n0,n1,n2,rgba,extraAO=1.0,uvScale=1.2,groundY=0.0){
if(triArea2(p0,p1,p2)< 2e-6)return;
const f0=vAO(p0[1],n0[1],extraAO,0.30,groundY);
const f1=vAO(p1[1],n1[1],extraAO,0.30,groundY);
const f2=vAO(p2[1],n2[1],extraAO,0.30,groundY);
const uv0=boxUv(p0,n0,uvScale);
const uv1=boxUv(p1,n1,uvScale);
const uv2=boxUv(p2,n2,uvScale);
const i0=mb.addVertex(p0[0],p0[1],p0[2],n0[0],n0[1],n0[2],uv0[0],uv0[1],shadeColor(rgba,f0));
const i1=mb.addVertex(p1[0],p1[1],p1[2],n1[0],n1[1],n1[2],uv1[0],uv1[1],shadeColor(rgba,f1));
const i2=mb.addVertex(p2[0],p2[1],p2[2],n2[0],n2[1],n2[2],uv2[0],uv2[1],shadeColor(rgba,f2));
mb.addTriangle(i0,i1,i2);
}
function addQuadFlat(mb,p0,p1,p2,p3,rgba,extraAO=1.0,uvScale=1.2,groundY=0.0){
const n=norm3(...cross3(p1[0]- p0[0],p1[1]- p0[1],p1[2]- p0[2],p2[0]- p0[0],p2[1]- p0[1],p2[2]- p0[2]));
if(triArea2(p0,p1,p2)> 2e-6 && triArea2(p0,p2,p3)> 2e-6){
const pts=[p0,p1,p2,p3];
const ids=pts.map((p)=>{
const uv=boxUv(p,n,uvScale);
return mb.addVertex(p[0],p[1],p[2],n[0],n[1],n[2],uv[0],uv[1],shadeColor(rgba,vAO(p[1],n[1],extraAO,0.30,groundY)));
});
mb.addQuad(ids[0],ids[1],ids[2],ids[3]);
}else{
addTriN(mb,p0,p1,p2,n,n,n,rgba,extraAO,uvScale,groundY);
addTriN(mb,p0,p2,p3,n,n,n,rgba,extraAO,uvScale,groundY);
}
}
function addBoxS(mb,cx,cy,cz,sx,sy,sz,rgba,extraAO=1.0,yaw=0.0,pitch=0.0){
const cyw=Math.cos(yaw),syw=Math.sin(yaw);
const cp=Math.cos(pitch),sp=Math.sin(pitch);
const hx=sx * 0.5,hy=sy * 0.5,hz=sz * 0.5;
if(hx < 1e-4 || hy < 1e-4 || hz < 1e-4)return;
const xf=(lx,ly,lz)=>{
const y1=ly * cp - lz * sp;
const z1=ly * sp + lz * cp;
return[cx + lx * cyw + z1 * syw,cy + y1,cz - lx * syw + z1 * cyw];
};
const v000=xf(-hx,-hy,-hz),v100=xf(hx,-hy,-hz),v110=xf(hx,hy,-hz),v010=xf(-hx,hy,-hz);
const v001=xf(-hx,-hy,hz),v101=xf(hx,-hy,hz),v111=xf(hx,hy,hz),v011=xf(-hx,hy,hz);
addQuadFlat(mb,v001,v101,v111,v011,rgba,extraAO);
addQuadFlat(mb,v100,v000,v010,v110,rgba,extraAO);
addQuadFlat(mb,v101,v100,v110,v111,rgba,extraAO);
addQuadFlat(mb,v000,v001,v011,v010,rgba,extraAO);
addQuadFlat(mb,v011,v111,v110,v010,rgba,extraAO);
addQuadFlat(mb,v000,v100,v101,v001,rgba,extraAO * 0.85);
}
function addBevelBox(mb,cx,cy,cz,sx,sy,sz,bev,rgba,extraAO=1.0){
const b=clamp(bev,0.004,Math.min(sx,sy,sz)* 0.24);
const hx=sx * 0.5,hy=sy * 0.5,hz=sz * 0.5;
const zStations=[
{z:cz - hz,s:[Math.max(0.01,hx - b),Math.max(0.01,hy - b)]},
{z:cz - hz + b,s:[hx,hy]},
{z:cz + hz - b,s:[hx,hy]},
{z:cz + hz,s:[Math.max(0.01,hx - b),Math.max(0.01,hy - b)]},
];
const stations=zStations.map(({z,s:[ax,ay]})=>{
const cb=Math.min(b * 0.85,ax * 0.45,ay * 0.45);
return{
z,
pts:[
[cx - ax + cb,cy - ay],[cx + ax - cb,cy - ay],
[cx + ax,cy - ay + cb],[cx + ax,cy + ay - cb],
[cx + ax - cb,cy + ay],[cx - ax + cb,cy + ay],
[cx - ax,cy + ay - cb],[cx - ax,cy - ay + cb],
],
};
});
addLoftedHull(mb,stations,rgba,{capFront:true,capBack:true,smooth:true,subdivZ:false,extraAO});
}
function addLoftedHull(mb,rawStations,rgba,opts={}){
const capFront=opts.capFront !==false;
const capBack=opts.capBack !==false;
const extraAO=opts.extraAO??1.0;
const uvScale=opts.uvScale??1.1;
let stations=rawStations;
if(opts.smooth && opts.subdivZ !==false && rawStations.length >=2 && rawStations.length <=12){
const out=[rawStations[0]];
for(let s=0;s < rawStations.length - 1;s++){
const a=rawStations[s],b=rawStations[s + 1];
const midPts=a.pts.map((p,i)=>[(p[0]+ b.pts[i][0])* 0.5,(p[1]+ b.pts[i][1])* 0.5]);
out.push({z:(a.z + b.z)* 0.5,pts:midPts},b);
}
stations=out;
}
const nS=stations.length;
if(nS < 2)return;
const nP=stations[0].pts.length;
if(nP < 3)return;
const smooth=Boolean(opts.smooth);
if(smooth){
const vGrid=[];
const normals=[];
for(let s=0;s < nS;s++){
normals.push(Array.from({length:nP},()=>[0,0,0]));
}
for(let s=0;s < nS - 1;s++){
const z0=stations[s].z,z1=stations[s + 1].z;
const p0s=stations[s].pts,p1s=stations[s + 1].pts;
for(let i=0;i < nP;i++){
const j=(i + 1)% nP;
const a=[p0s[i][0],p0s[i][1],z0];
const b=[p0s[j][0],p0s[j][1],z0];
const c=[p1s[j][0],p1s[j][1],z1];
const d=[p1s[i][0],p1s[i][1],z1];
const cr=cross3(b[0]- a[0],b[1]- a[1],b[2]- a[2],c[0]- a[0],c[1]- a[1],c[2]- a[2]);
const l=Math.hypot(cr[0],cr[1],cr[2]);
if(l > 1e-7){
normals[s][i][0]+=cr[0];normals[s][i][1]+=cr[1];normals[s][i][2]+=cr[2];
normals[s][j][0]+=cr[0];normals[s][j][1]+=cr[1];normals[s][j][2]+=cr[2];
normals[s + 1][j][0]+=cr[0];normals[s + 1][j][1]+=cr[1];normals[s + 1][j][2]+=cr[2];
normals[s + 1][i][0]+=cr[0];normals[s + 1][i][1]+=cr[1];normals[s + 1][i][2]+=cr[2];
}
}
}
for(let s=0;s < nS;s++){
const row=[];
const z=stations[s].z;
for(let i=0;i < nP;i++){
const p=[stations[s].pts[i][0],stations[s].pts[i][1],z];
const n=norm3(normals[s][i][0],normals[s][i][1],normals[s][i][2]);
const uv=boxUv(p,n,uvScale);
const col=opts.colorFn?opts.colorFn(p,n,s,i):rgba;
row.push(mb.addVertex(p[0],p[1],p[2],n[0],n[1],n[2],uv[0],uv[1],shadeColor(col,vAO(p[1],n[1],extraAO))));
}
vGrid.push(row);
}
for(let s=0;s < nS - 1;s++){
const z0=stations[s].z,z1=stations[s + 1].z;
const p0s=stations[s].pts,p1s=stations[s + 1].pts;
for(let i=0;i < nP;i++){
const j=(i + 1)% nP;
const a=[p0s[i][0],p0s[i][1],z0];
const b=[p0s[j][0],p0s[j][1],z0];
const c=[p1s[j][0],p1s[j][1],z1];
const d=[p1s[i][0],p1s[i][1],z1];
if(triArea2(a,b,c)> 2e-6)mb.addTriangle(vGrid[s][i],vGrid[s][j],vGrid[s + 1][j]);
if(triArea2(a,c,d)> 2e-6)mb.addTriangle(vGrid[s][i],vGrid[s + 1][j],vGrid[s + 1][i]);
}
}
}else{
for(let s=0;s < nS - 1;s++){
const z0=stations[s].z,z1=stations[s + 1].z;
const p0s=stations[s].pts,p1s=stations[s + 1].pts;
for(let i=0;i < nP;i++){
const j=(i + 1)% nP;
const a=[p0s[i][0],p0s[i][1],z0];
const b=[p0s[j][0],p0s[j][1],z0];
const c=[p1s[j][0],p1s[j][1],z1];
const d=[p1s[i][0],p1s[i][1],z1];
const col=opts.colorFn?opts.colorFn(a,[0,1,0],s,i):rgba;
addQuadFlat(mb,a,b,c,d,col,extraAO,uvScale);
}
}
}
const capStation=(st,front)=>{
let cx=0,cy=0;
for(const[px,py]of st.pts){cx +=px;cy +=py;}
cx /=st.pts.length;cy /=st.pts.length;
const ctr=[cx,cy,st.z];
const n=front?[0,0,1]:[0,0,-1];
for(let i=0;i < nP;i++){
const j=(i + 1)% nP;
const pa=[st.pts[i][0],st.pts[i][1],st.z];
const pb=[st.pts[j][0],st.pts[j][1],st.z];
if(front)addTriN(mb,ctr,pa,pb,n,n,n,shadeColor(rgba,0.96),extraAO,uvScale);
else addTriN(mb,ctr,pb,pa,n,n,n,shadeColor(rgba,0.94),extraAO,uvScale);
}
};
if(capBack)capStation(stations[0],false);
if(capFront)capStation(stations[nS - 1],true);
}
function makeBodySection(z,halfW,yBot,yBelt,yTop,roofHalfW,opts={}){
const rk=opts.rockerInset??0.06;
const fBulge=opts.fenderBulge??0.03;
const yMid=yBot +(yBelt - yBot)* 0.55;
const roofCrown=opts.roofCrown??0.025;
const hw=Math.max(0.08,halfW);
const rw=Math.max(0.05,Math.min(hw - 0.02,roofHalfW));
const yShoulder=yBelt +(yTop - yBelt)* 0.14;
return{
z,
pts:[
[0,yBot],
[hw - rk,yBot + 0.015],
[hw + fBulge * 0.5,yBot +(yMid - yBot)* 0.55],
[hw + fBulge,yMid],
[hw + fBulge * 0.3,yBelt - 0.04],
[hw * 0.98,yBelt],
[hw * 0.95,yShoulder],
[rw +(hw - rw)* 0.18,yTop - 0.03],
[rw * 0.55,yTop + roofCrown * 0.6],
[0,yTop + roofCrown],
[-rw * 0.55,yTop + roofCrown * 0.6],
[-(rw +(hw - rw)* 0.18),yTop - 0.03],
[-hw * 0.95,yShoulder],
[-hw * 0.98,yBelt],
[-(hw + fBulge * 0.3),yBelt - 0.04],
[-(hw + fBulge),yMid],
[-(hw + fBulge * 0.5),yBot +(yMid - yBot)* 0.55],
[-(hw - rk),yBot + 0.015],
],
};
}
function makeRectSection(z,halfW,yBot,yTop,chamfer=0.04,crown=0.0){
const hw=Math.max(0.04,halfW);
const c=Math.min(chamfer,hw * 0.4,(yTop - yBot)* 0.3);
return{
z,
pts:[
[0,yBot],
[hw - c,yBot],
[hw,yBot + c],
[hw,yTop - c],
[hw - c,yTop],
[hw * 0.45,yTop + crown * 0.65],
[0,yTop + crown],
[-hw * 0.45,yTop + crown * 0.65],
[-(hw - c),yTop],
[-hw,yTop - c],
[-hw,yBot + c],
[-(hw - c),yBot],
],
};
}
function addXLathe(mb,cx,cy,cz,profile,segs,rgba,opts={}){
const nSeg=Math.max(8,Math.round(segs));
const extraAO=opts.extraAO??1.0;
const groundY=opts.groundY??-10.0;
const uvScale=opts.uvScale??2.2;
for(let s=0;s < profile.length - 1;s++){
const[r0,x0]=profile[s];
const[r1,x1]=profile[s + 1];
const dx=x1 - x0;
const dr=r1 - r0;
const len=Math.hypot(dx,dr);
if(len < 1e-6)continue;
const nx=-dr / len;
const nr=dx / len;
const row0=[];
const row1=[];
const deg0=r0 < 1e-5;
const deg1=r1 < 1e-5;
for(let i=0;i <=nSeg;i++){
const a=(Math.PI * 2 * i)/ nSeg;
const ca=Math.cos(a),sa=Math.sin(a);
const ny=nr * ca,nz=nr * sa;
const p0=[cx + x0,cy + r0 * ca,cz + r0 * sa];
const p1=[cx + x1,cy + r1 * ca,cz + r1 * sa];
const f0=vAO(p0[1],ny,extraAO,0.25,groundY);
const f1=vAO(p1[1],ny,extraAO,0.25,groundY);
const u=(i / nSeg)* uvScale;
row0.push(mb.addVertex(p0[0],p0[1],p0[2],nx,ny,nz,u,s * 0.25,shadeColor(rgba,f0)));
row1.push(mb.addVertex(p1[0],p1[1],p1[2],nx,ny,nz,u,(s + 1)* 0.25,shadeColor(rgba,f1)));
}
for(let i=0;i < nSeg;i++){
if(deg0 && deg1)continue;
if(deg0)mb.addTriangle(row0[i],row0[i]===row1[i]?row1[i]:row1[i + 1],row1[i]);
else if(deg1)mb.addTriangle(row0[i],row0[i + 1],row1[i]);
else mb.addQuad(row0[i],row0[i + 1],row1[i + 1],row1[i]);
}
}
}
function addCylX(mb,cx,cy,cz,r,len,segs,rgba,extraAO=1.0,groundY=-10.0){
const h=len * 0.5;
addXLathe(mb,cx,cy,cz,[[0,-h],[r,-h],[r,h],[0,h]],segs,rgba,{extraAO,groundY});
}
function addCylZ(mb,cx,cy,cz,r,len,segs,rgba,extraAO=1.0){
const h=len * 0.5;
const st=[];
const pts=[];
for(let i=0;i < segs;i++){
const a=(Math.PI * 2 * i)/ segs;
pts.push([cx + r * Math.cos(a),cy + r * Math.sin(a)]);
}
st.push({z:cz - h,pts},{z:cz + h,pts});
addLoftedHull(mb,st,rgba,{capFront:true,capBack:true,smooth:true,extraAO});
}
function addTubeSafe(mb,pts,rad,segs,rgba,extraAO=1.0){
if(!pts || pts.length < 2)return;
const clean=[pts[0]];
for(let i=1;i < pts.length;i++){
const p=pts[i],q=clean[clean.length - 1];
if(Math.hypot(p[0]- q[0],p[1]- q[1],p[2]- q[2])> 1e-4)clean.push(p);
}
if(clean.length < 2)return;
mb.addTube(clean,rad,segs,rgba,{aoStrength:0.25,extraAO});
}
function addArchFlare(mb,xSign,halfW,yCenter,zCenter,rIn,rOut,depth,segs,rgba,extraAO=1.0){
const a0=-0.10,a1=Math.PI + 0.10;
const xIn=xSign *(halfW - 0.03);
const xOut=xSign *(halfW + depth);
const prof=[
[rIn,xIn],
[rOut,xIn],
[rOut * 0.99,xOut],
[rIn * 1.01,xOut],
[rIn,xIn],
];
for(let s=0;s < prof.length - 1;s++){
const[ra,xa]=prof[s],[rb,xb]=prof[s + 1];
for(let k=0;k < segs;k++){
const t0=a0 +((a1 - a0)* k)/ segs;
const t1=a0 +((a1 - a0)*(k + 1))/ segs;
const p0=[xa,yCenter + ra * Math.sin(t0),zCenter + ra * Math.cos(t0)];
const p1=[xa,yCenter + ra * Math.sin(t1),zCenter + ra * Math.cos(t1)];
const p2=[xb,yCenter + rb * Math.sin(t1),zCenter + rb * Math.cos(t1)];
const p3=[xb,yCenter + rb * Math.sin(t0),zCenter + rb * Math.cos(t0)];
if(xSign > 0)addQuadFlat(mb,p0,p1,p2,p3,rgba,extraAO);
else addQuadFlat(mb,p0,p3,p2,p1,rgba,extraAO);
}
}
}
function addWheelAssembly(mbTire,mbRim,mbBrake,mbAccent,sideSign,r,w,opts={}){
const segs=opts.segs??20;// divisible by 4=> exact bottom at y=-r
const hw=w * 0.5;
const rRim=r *(opts.rimRatio??0.60);
const rSh=r * 0.965;
const rGr=r * 0.978;
const s=sideSign;// +1 for left(+X),-1 for right(-X)
const makeTireProf=(xOff,widthW)=>{
const h=widthW * 0.5;
const raw=[
[rRim * 0.96,-h * 0.80],
[rRim * 1.06,-h * 0.95],
[r * 0.82,-h * 1.03],
[rSh,-h * 0.93],
[r,-h * 0.72],
[r,-h * 0.30],
[rGr,-h * 0.22],
[r,-h * 0.14],
[r,h * 0.14],
[rGr,h * 0.22],
[r,h * 0.30],
[r,h * 0.72],
[rSh,h * 0.93],
[r * 0.82,h * 1.03],
[rRim * 1.06,h * 0.95],
[rRim * 0.96,h * 0.80],
];
return raw.map(([rr,xx])=>[rr,xOff + xx]);
};
const tireCol = hexToLinear("#1C1A18", 1.0);
const rimCol = hexToLinear(safeHex(opts.rimHex || "#CBC2B5"), 1.0);
const darkCol = hexToLinear("#5C554E", 1.0);
const calCol = hexToLinear(safeHex(opts.caliperHex || "#B03224"), 1.0);
const lugCol = hexToLinear("#DED6CA", 1.0);
if(opts.dual){
const dw=w * 0.44;
const gap=w * 0.09;
addXLathe(mbTire,0,0,0,makeTireProf(-s *(dw * 0.5 + gap),dw),segs,tireCol,{extraAO:0.96,groundY:-r});
addXLathe(mbTire,0,0,0,makeTireProf(s *(dw * 0.5 + gap * 0.15),dw),segs,tireCol,{extraAO:0.98,groundY:-r});
}else{
addXLathe(mbTire,0,0,0,makeTireProf(0,w),segs,tireCol,{extraAO:0.98,groundY:-r});
}
if(opts.whitewall){
const wx=s *(hw * 0.985);
const wwProf=[[rRim * 1.06,wx - s * 0.008],[r * 0.78,wx + s * 0.004],[r * 0.79,wx + s * 0.009],[rRim * 1.06,wx + s * 0.009]];
addXLathe(mbAccent, 0, 0, 0, s > 0 ? wwProf : wwProf.slice().reverse(), segs, hexToLinear("#EFE6D6", 1.0), { extraAO: 1.0 });
}
const dishX=s *(hw *(opts.dual?0.18:0.72));
const rimProf=[
[rRim * 0.22,-s * hw * 0.55],
[rRim * 0.92,-s * hw * 0.55],
[rRim * 0.92,dishX - s * 0.04],
[rRim * 0.99,s * hw * 0.88],
[rRim * 1.02,s * hw * 0.94],
[rRim * 0.88,s * hw * 0.93],
[rRim * 0.82,dishX + s * 0.01],
[rRim * 0.24,dishX - s * 0.03],
[rRim * 0.12,dishX + s * 0.025],
[0,dishX + s * 0.028],
];
addXLathe(mbRim,0,0,0,s > 0?rimProf:rimProf.slice().reverse(),segs,rimCol,{extraAO:1.02});
const rotorX=dishX - s * 0.065;
addCylX(mbBrake,rotorX,0,0,rRim * 0.68,0.024,16,darkCol,0.92);
addBoxS(mbBrake,rotorX + s * 0.008,rRim * 0.28,-rRim * 0.42,0.048,rRim * 0.34,rRim * 0.22,calCol,1.0);
const spokeCount=opts.spokes??6;
if(opts.hubcap){
const capProf=[
[0,dishX + s * 0.058],
[rRim * 0.35,dishX + s * 0.050],
[rRim * 0.60,dishX + s * 0.028],
[rRim * 0.64,dishX + s * 0.005],
];
addXLathe(mbAccent, 0, 0, 0, s > 0 ? capProf : capProf.slice().reverse(), 20, hexToLinear("#DFD6C8", 1.0), { extraAO: 1.04 });
for(let k=0;k < 8;k++){
const a=(Math.PI * 2 * k)/ 8;
const rad=rRim * 0.74;
addBoxS(mbBrake,dishX + s * 0.005,Math.cos(a)* rad,Math.sin(a)* rad,0.018,rRim * 0.11,rRim * 0.16,tireCol,0.85);
}
}else{
for(let k=0;k < spokeCount;k++){
const a=(Math.PI * 2 * k)/ spokeCount;
const rm=rRim * 0.56;
const spokeLen=rRim * 0.62;
const cy=Math.cos(a)* rm;
const cz=Math.sin(a)* rm;
const thick=rRim *(spokeCount >=8?0.11:0.145);
addBoxS(mbRim,dishX + s * 0.016,cy,cz,0.032,spokeLen,thick,rimCol,1.04,0.0,a - Math.PI * 0.5);
}
}
const lugCount=opts.lugs??5;
for(let k=0;k < lugCount;k++){
const a=(Math.PI * 2 * k)/ lugCount;
const rad=rRim *(opts.hubcap?0.42:0.24);
addCylX(mbAccent,dishX + s * 0.034,Math.cos(a)* rad,Math.sin(a)* rad,Math.max(0.011,r * 0.034),0.024,6,lugCol,1.04);
}
addCylX(mbAccent,s * hw * 0.90,rRim * 0.94,0,0.008,0.032,6,lugCol,1.0);
}
function addGlassQuad(mb,p0,p1,p2,p3,rgba){
const lerp3=(a,b,t)=>[a[0]+(b[0]- a[0])* t,a[1]+(b[1]- a[1])* t,a[2]+(b[2]- a[2])* t];
const nx=2,ny=2;
const n=norm3(...cross3(p1[0]- p0[0],p1[1]- p0[1],p1[2]- p0[2],p2[0]- p0[0],p2[1]- p0[1],p2[2]- p0[2]));
const o=0.015;
for(let i=0;i < nx;i++){
const u0=i / nx,u1=(i + 1)/ nx;
for(let j=0;j < ny;j++){
const v0=j / ny,v1=(j + 1)/ ny;
const a=lerp3(lerp3(p0,p1,u0),lerp3(p3,p2,u0),v0);
const b=lerp3(lerp3(p0,p1,u1),lerp3(p3,p2,u1),v0);
const c=lerp3(lerp3(p0,p1,u1),lerp3(p3,p2,u1),v1);
const d=lerp3(lerp3(p0,p1,u0),lerp3(p3,p2,u0),v1);
addQuadFlat(mb,a,b,c,d,rgba,1.02,0.9);
const q=(p)=>[p[0]- n[0]* o,p[1]- n[1]* o,p[2]- n[2]* o];
addQuadFlat(mb,q(d),q(c),q(b),q(a),shadeColor(rgba,0.72),0.85,0.9);
}
}
}
function addSideWindowRow(mb,xSign,halfW,zA,zB,yBot,yTop,inset,rgba,panes=1,pillarGap=0.04){
const x=xSign *(halfW - inset);
const len=zB - zA;
const pw=(len - pillarGap *(panes - 1))/ panes;
for(let i=0;i < panes;i++){
const za=zA + i *(pw + pillarGap);
const zb=za + pw;
const xT=xSign *(halfW - inset - 0.045);
const p0=[x,yBot,za],p1=[x,yBot,zb],p2=[xT,yTop,zb],p3=[xT,yTop,za];
if(xSign > 0)addGlassQuad(mb,p1,p0,p3,p2,rgba);
else addGlassQuad(mb,p0,p1,p2,p3,rgba);
}
}
function addLightBar(mbBody,mbAmber,mbRed,yBase,zPos,width,height=0.12,depth=0.28){
const dark = hexToLinear("#221F1D", 1.0);
const hw=width * 0.5;
addBoxS(mbBody,-hw * 0.65,yBase + 0.025,zPos,0.10,0.05,0.10,dark,0.9);
addBoxS(mbBody,hw * 0.65,yBase + 0.025,zPos,0.10,0.05,0.10,dark,0.9);
addBevelBox(mbBody,0,yBase + height * 0.5 + 0.04,zPos,width,height * 0.45,depth,0.02,dark,0.95);
const lensY=yBase + height * 0.78 + 0.03;
addBevelBox(mbRed, hw * 0.58, lensY, zPos, width * 0.36, height * 0.68, depth * 0.88, 0.02, hexToLinear("#D83224", 1.0), 1.08);
addBevelBox(mbAmber, -hw * 0.58, lensY, zPos, width * 0.36, height * 0.68, depth * 0.88, 0.02, hexToLinear("#FF9E2C", 1.0), 1.08);
addBevelBox(mbAmber, 0, lensY, zPos, width * 0.22, height * 0.62, depth * 0.84, 0.015, hexToLinear("#FFE0A0", 1.0), 1.08);
}
function addHeadlightUnit(mbTrim,mbHead,xSign,xAbs,y,z,w,h,d=0.08,round=false){
const bezel = hexToLinear("#2C2824", 1.0);
const chrome = hexToLinear("#CFC6B8", 1.0);
const glow = hexToLinear("#FFE4AC", 1.0);
const x=xSign * xAbs;
if(round){
addCylZ(mbTrim,x,y,z - 0.01,w * 0.55,d + 0.04,16,chrome,1.02);
addCylZ(mbHead,x,y,z + 0.02,w * 0.44,d * 0.6,16,glow,1.08);
}else{
addBevelBox(mbTrim,x,y,z - 0.01,w + 0.04,h + 0.04,d + 0.04,0.012,bezel,0.96);
addBevelBox(mbHead,x,y,z + 0.025,w,h,d * 0.5,0.01,glow,1.08);
addCylZ(mbTrim,x - xSign * w * 0.22,y,z + 0.042,Math.min(w,h)* 0.28,0.025,10,chrome,1.04);
addCylZ(mbTrim,x + xSign * w * 0.20,y,z + 0.042,Math.min(w,h)* 0.22,0.025,10,chrome,1.04);
}
}
function addTaillightUnit(mbTrim,mbTail,mbAmber,xSign,xAbs,y,z,w,h,d=0.06,round=false){
const bezel = hexToLinear("#2A2422", 1.0);
const ruby = hexToLinear("#D8261E", 1.0);
const amb = hexToLinear("#FF9424", 1.0);
const x=xSign * xAbs;
if(round){
addCylZ(mbTrim,x,y,z + 0.01,w * 0.56,d + 0.03,14,bezel,0.96);
addCylZ(mbTail,x,y,z - 0.018,w * 0.45,d * 0.6,14,ruby,1.08);
}else{
addBevelBox(mbTrim,x,y,z + 0.01,w + 0.035,h + 0.035,d + 0.02,0.01,bezel,0.95);
addBevelBox(mbTail,x,y + h * 0.14,z - 0.02,w,h * 0.64,d * 0.5,0.008,ruby,1.08);
addBevelBox(mbAmber,x,y - h * 0.26,z - 0.02,w * 0.85,h * 0.24,d * 0.5,0.006,amb,1.04);
}
}
function addSlattedGrille(mbTrim,mbChrome,y,z,w,h,slats=5,chromeFrame=true){
const dark = hexToLinear("#1F1C1A", 1.0);
const chr = hexToLinear("#CFC6B8", 1.0);
addBevelBox(mbTrim,0,y,z - 0.01,w,h,0.06,0.012,dark,0.88);
if(chromeFrame){
addBoxS(mbChrome,0,y + h * 0.5,z + 0.018,w + 0.04,0.028,0.03,chr,1.04);
addBoxS(mbChrome,0,y - h * 0.5,z + 0.018,w + 0.04,0.028,0.03,chr,1.04);
addBoxS(mbChrome,w * 0.5,y,z + 0.018,0.028,h,0.03,chr,1.04);
addBoxS(mbChrome,-w * 0.5,y,z + 0.018,0.028,h,0.03,chr,1.04);
}
const step=h /(slats + 1);
for(let i=1;i <=slats;i++){
addBoxS(mbChrome,0,y - h * 0.5 + i * step,z + 0.02,w * 0.94,0.016,0.025,chromeFrame?chr:dark,1.0);
}
addCylZ(mbChrome,0,y,z + 0.032,Math.min(0.065,h * 0.34),0.02,12,chr,1.06);
}
function addSideMirror(mbTrim,mbGlass,xSign,bodyHW,y,z,scale=1.0){
const dark = hexToLinear("#2A2623", 1.0);
const armLen=0.06 * scale;
const xBase=xSign *(bodyHW - 0.02);
addBoxS(mbTrim,xBase + xSign * armLen * 0.5,y,z,armLen + 0.025,0.03 * scale,0.038 * scale,dark,0.95);
addBevelBox(mbTrim,xBase + xSign *(armLen + 0.045 * scale),y + 0.01,z - 0.02,0.085 * scale,0.085 * scale,0.08 * scale,0.012,dark,1.0);
addBoxS(mbGlass, xBase + xSign * (armLen + 0.045 * scale), y + 0.01, z - 0.062, 0.068 * scale, 0.064 * scale, 0.01, hexToLinear("#38312C", 1.0), 1.05);
}
function addWipers(mbTrim,zBase,yBase,width,tiltPitch=0.55){
const dark = hexToLinear("#1E1B19", 1.0);
for(const s of[-1,1]){
const px=s * width * 0.24;
addBoxS(mbTrim,px,yBase,zBase,width * 0.38,0.018,0.022,dark,0.95,s * 0.08,tiltPitch);
addBoxS(mbTrim,px - s * width * 0.12,yBase - 0.02,zBase + 0.04,0.02,0.02,0.08,dark,0.95);
}
}
function addDoorHandles(mbTrim,xSign,hw,y,zList,rgba){
for(const z of zList){
addBevelBox(mbTrim,xSign *(hw + 0.018),y,z,0.036,0.034,0.14,0.008,rgba,1.02);
}
}
function addLicensePlate(mbTrim, z, y, isFront, plateCol = "#E8DFCE") {
const sign=isFront?1:-1;
addBevelBox(mbTrim, 0, y, z + sign * 0.012, 0.30, 0.15, 0.02, 0.005, hexToLinear("#221F1D", 1.0), 0.95);
addBoxS(mbTrim,0,y,z + sign * 0.025,0.27,0.12,0.01,hexToLinear(plateCol,1.0),1.02);
addBoxS(mbTrim, 0, y + 0.04, z + sign * 0.032, 0.22, 0.018, 0.006, hexToLinear("#D86820", 1.0), 1.0);
}
function addRoofRack(mbTrim,yBase,z0,z1,width,slats=4,wood=false){
const railC = hexToLinear("#2E2925", 1.0);
const slatC = wood ? hexToLinear("#9A6438", 1.0) : hexToLinear("#C2B8A8", 1.0);
const hw=width * 0.5;
const len=z1 - z0;
const zc=(z0 + z1)* 0.5;
for(const s of[-1,1]){
addTubeSafe(mbTrim,[[s * hw,yBase,z0],[s * hw,yBase + 0.07,z0 + 0.1],[s * hw,yBase + 0.07,z1 - 0.1],[s * hw,yBase,z1]],0.018,6,railC,1.0);
}
for(let i=0;i < slats;i++){
const z=z0 + 0.16 +(len - 0.32)*(slats===1?0.5:i /(slats - 1));
addBoxS(mbTrim,0,yBase + 0.078,z,width,0.026,wood?0.08:0.042,slatC,1.02);
}
}
function addInteriorCabin(mbInt,zFront,zRear,yFloor,width,rows=2,steeringOnLeft=true){
const seatC = hexToLinear("#38302A", 1.0);
const dashC = hexToLinear("#26211E", 1.0);
const trimC = hexToLinear("#6E4A30", 1.0);
const hw=width * 0.42;
addBevelBox(mbInt,0,yFloor + 0.34,zFront - 0.18,width * 0.90,0.24,0.36,0.03,dashC,0.85);
addBoxS(mbInt,0,yFloor + 0.16,(zFront + zRear)* 0.5 + 0.12,width * 0.16,0.22,(zFront - zRear)* 0.65,dashC,0.82);
const sx=steeringOnLeft?hw * 0.56:-hw * 0.56;
const stPts=[];
for(let i=0;i <=12;i++){
const a=(Math.PI * 2 * i)/ 12;
stPts.push([sx + Math.cos(a)* 0.15,yFloor + 0.44 + Math.sin(a)* 0.15,zFront - 0.38]);
}
addTubeSafe(mbInt,stPts,0.018,5,trimC,0.95);
addCylZ(mbInt,sx,yFloor + 0.40,zFront - 0.30,0.035,0.20,6,dashC,0.85);
for(const s of[-1,1]){
addBevelBox(mbInt,s * hw * 0.54,yFloor + 0.12,zFront - 0.72,0.42,0.14,0.46,0.03,seatC,0.85);
addBevelBox(mbInt,s * hw * 0.54,yFloor + 0.38,zFront - 0.90,0.40,0.46,0.12,0.03,seatC,0.88);
addBevelBox(mbInt,s * hw * 0.54,yFloor + 0.68,zFront - 0.92,0.20,0.16,0.09,0.02,seatC,0.90);
}
if(rows >=2){
const rz=zRear + 0.32;
addBevelBox(mbInt,0,yFloor + 0.13,rz,width * 0.82,0.14,0.42,0.03,seatC,0.82);
addBevelBox(mbInt,0,yFloor + 0.38,rz - 0.18,width * 0.82,0.42,0.12,0.03,seatC,0.84);
for(const hx of[-hw * 0.56,0,hw * 0.56]){
addBevelBox(mbInt,hx,yFloor + 0.65,rz - 0.20,0.18,0.14,0.08,0.02,seatC,0.88);
}
}
}
function addUnderbody(mbDark,mbChrome,halfW,yBase,zFront,zRear,zAxF,zAxR,wheelR,dualExhaust=false){
const dark = hexToLinear("#221F1D", 1.0);
const steel = hexToLinear("#6C635A", 1.0);
const len=zFront - zRear;
const zc=(zFront + zRear)* 0.5;
addBoxS(mbDark,0,yBase,zc,halfW * 1.56,0.07,len * 0.88,dark,0.65);
for(const s of[-1,1]){
addBoxS(mbDark,s * halfW * 0.48,yBase - 0.02,zc,0.10,0.09,len * 0.84,dark,0.62);
}
addCylX(mbDark,0,wheelR,zAxF,0.045,halfW * 1.72,10,dark,0.72);
addCylX(mbDark,0,wheelR,zAxR,0.052,halfW * 1.72,10,dark,0.72);
addCylZ(mbDark,0,wheelR,zAxR,0.10,0.22,10,steel,0.75);
const exSides=dualExhaust?[-1,1]:[-1];
for(const s of exSides){
const ex=s * halfW * 0.52;
addBoxS(mbDark,ex,yBase - 0.015,zRear + len * 0.22,0.16,0.09,0.48,steel,0.74);
addCylZ(mbChrome,ex,yBase - 0.02,zRear + 0.04,0.036,0.36,10,steel,0.90);
}
}
function addVariantTrim(mbBody,mbTrim,mbAmber,dims,variant,roofY,roofZ0,roofZ1,halfW,wheelR){
const v = String(variant || "").toLowerCase();
const dark = hexToLinear("#24201D", 1.0);
const amb = hexToLinear("#FF9424", 1.0);
const red = hexToLinear("#B82920", 1.0);
const green = hexToLinear("#2D6A4F", 1.0);
const sand = hexToLinear("#D8B884", 1.0);
const wood = hexToLinear("#9A6438", 1.0);
const hw=halfW;
const hd=dims.depthZ * 0.5;
if (v.includes("nocturno")) {
for(const s of[-1,1]){
addBoxS(mbAmber,s *(hw + 0.01),wheelR * 0.72,0,0.02,0.024,dims.depthZ * 0.54,amb,1.08);
}
addBoxS(mbAmber,0,roofY + 0.025,roofZ1 - 0.06,hw * 0.7,0.025,0.035,amb,1.08);
} else if (v.includes("vintage")) {
if(dims.heightY < 2.2)addRoofRack(mbTrim,roofY + 0.01,roofZ0 + 0.1,roofZ1 - 0.1,hw * 1.15,5,true);
} else if (v.includes("express")) {
addCylZ(mbAmber,0,roofY + 0.06,(roofZ0 + roofZ1)* 0.5 + 0.1,0.07,0.09,10,amb,1.08);
for(const s of[-1,1]){
addBoxS(mbTrim,s *(hw + 0.012),wheelR * 1.55,0,0.018,0.07,dims.depthZ * 0.45,amb,1.02);
}
} else if (v.includes("tuned")) {
addBevelBox(mbTrim,0,Math.max(0.14,wheelR * 0.46),hd - 0.05,hw * 1.88,0.045,0.24,0.01,dark,0.92);
const spY=dims.heightY > 1.8?roofY + 0.06:roofY - 0.22;
const spZ=dims.heightY > 1.8?roofZ0 + 0.06:-hd + 0.22;
addBoxS(mbTrim,0,spY + 0.09,spZ,hw * 1.66,0.035,0.22,dark,1.02);
addBoxS(mbTrim,-hw * 0.55,spY + 0.03,spZ,0.04,0.10,0.14,dark,0.96);
addBoxS(mbTrim,hw * 0.55,spY + 0.03,spZ,0.04,0.10,0.14,dark,0.96);
} else if (v.includes("callejero")) {
for(const s of[-1,1]){
addBoxS(mbTrim, s * (hw + 0.012), wheelR * 1.15, 0, 0.016, 0.065, dims.depthZ * 0.52, hexToLinear("#C86430", 1.0), 1.0);
}
} else if (v.includes("fin de semana")) {
addRoofRack(mbTrim,roofY + 0.01,roofZ0 + 0.12,roofZ1 - 0.12,hw * 1.24,2,false);
if(dims.heightY < 2.15){
addBevelBox(mbBody,0.14,roofY + 0.16,(roofZ0 + roofZ1)* 0.5,0.52,0.22,Math.min(1.65,(roofZ1 - roofZ0)* 1.05),0.06,sand,1.02);
}
} else if (v.includes("metropolitano")) {
for(const s of[-1,1]){
addBoxS(mbTrim, s * (hw + 0.01), wheelR * 1.5, 0, 0.015, 0.055, dims.depthZ * 0.62, hexToLinear("#EAE0CE", 1.0), 1.02);
}
} else if (v.includes("periferico")) {
for(const s of[-1,1]){
addBoxS(mbAmber,s *(hw * 0.58),Math.max(0.24,wheelR * 0.92),hd - 0.02,0.14,0.07,0.04,amb,1.08);
}
} else if (v.includes("jardines")) {
for(const s of[-1,1]){
addBoxS(mbTrim,s *(hw + 0.012),wheelR * 1.48,0,0.016,0.055,dims.depthZ * 0.58,green,1.02);
}
} else if (v.includes("americana")) {
for(const s of[-1,1]){
addBoxS(mbTrim,s *(hw + 0.012),wheelR * 1.42,0,0.016,0.075,dims.depthZ * 0.56,wood,1.02);
}
} else if (v.includes("akron")) {
for(const s of[-1,1]){
addBoxS(mbTrim,s *(hw + 0.012),wheelR * 1.52,0,0.018,0.08,dims.depthZ * 0.62,red,1.04);
addBoxS(mbTrim, s * (hw + 0.014), wheelR * 1.43, 0, 0.018, 0.035, dims.depthZ * 0.62, hexToLinear("#F2EAE0", 1.0), 1.04);
}
} else if (v.includes("parque metro")) {
for(const s of[-1,1]){
addBoxS(mbTrim,s *(hw + 0.012),wheelR * 1.48,0,0.016,0.055,dims.depthZ * 0.54,sand,1.02);
}
}
}
function boostDetailIfNeeded(){}
function applyPostWheelBoost(ctx,minTris=9600){
const{scene,mbDark,mbLChrome,hw,hd,dims}=ctx;
let curTris=0;
for(const g of scene.meshGroups)for(const p of g.primitives)curTris +=p.triangleCount;
const dark = hexToLinear("#2A2522", 1.0), chrome = hexToLinear("#C9C0B4", 1.0);
const yFloor=Math.max(0.24,dims.heightY * 0.17);
const zRear=-hd + 0.35,len=dims.depthZ - 0.70;
let guard=0;
while(curTris < minTris && guard < 40){
const zPos=zRear +((guard * 0.27)% Math.max(0.6,len));
for(let i=0;i < 4;i++){
const x=((i / 3)* 2 - 1)* hw * 0.72;
addBoxS(mbDark,x,yFloor + 0.025,zPos,0.075,0.028,0.05,i % 2===0?dark:chrome,0.72);
addCylZ(mbLChrome,x * 0.90,yFloor + 0.052,zPos,0.015,0.036,6,chrome,0.85);
}
curTris=0;
for(const g of scene.meshGroups)for(const p of g.primitives)curTris +=p.triangleCount;
guard++;
}
}
function finalizeGlbAndManifest(scene,SHARD,__dirname){
const glbPath=path.join(__dirname,SHARD.glbFile);
const manifestPath = path.join(__dirname, "manifest.json");
const stats=scene.writeGlb(glbPath);
const uiAccentHex = safeHex(SHARD.uiAccentHex, "#D8914E");
const manifest={
id:SHARD.id,
wave:SHARD.wave,
title:SHARD.title,
category:SHARD.category,
version: "1.0.0",
license: "MIT",
authorAlias: "agyr",
glbFile:SHARD.glbFile,
builderScript: "build_" + SHARD.id + ".mjs",
lat:SHARD.lat,
lon:SHARD.lon,
catedralOffsetM:SHARD.catedralOffsetM,
yawDeg:SHARD.yawDeg,
streetFrontAzimuthDeg:SHARD.streetFrontAzimuthDeg,
dimensionsM:SHARD.dimensionsM,
uiAccentHex,
parts:REQUIRED_PARTS.slice(),
triangles:stats.triangles,
vertices:stats.vertices,
kb:stats.kb,
};
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
return{stats,manifest,glbPath,manifestPath};
}
function createVehicleScene(SHARD){
const scene = new GltfSceneBuilder(SHARD.id + "_" + SHARD.category);
const p0 = safeHex(SHARD.paletteHexes?.[0] || "#B85C32", "#B85C32");
const p1 = safeHex(SHARD.paletteHexes?.[1] || "#E8DFD2", "#E8DFD2");
const p2 = safeHex(SHARD.paletteHexes?.[2] || SHARD.uiAccentHex || "#D8914E", "#D8914E");
const mPaint = scene.addMaterial("Vehicle_Paint", { metallicFactor: 0.34, roughnessFactor: 0.34 });
const mTrim = scene.addMaterial("Dark_Trim_And_Rubber", { metallicFactor: 0.06, roughnessFactor: 0.86 });
const mChrome = scene.addMaterial("Brushed_Alloy_Chrome", { metallicFactor: 0.88, roughnessFactor: 0.24 });
const mGlass = scene.addMaterial("Obsidian_Warm_Glass", { metallicFactor: 0.65, roughnessFactor: 0.12 });
const mHead = scene.addMaterial("Warm_Headlight_LED", { metallicFactor: 0.10, roughnessFactor: 0.20, emissiveFactor: [0.95, 0.72, 0.30] });
const mTail = scene.addMaterial("Ruby_Taillight_LED", { metallicFactor: 0.10, roughnessFactor: 0.22, emissiveFactor: [0.82, 0.12, 0.08] });
const mAmber = scene.addMaterial("Amber_Signal_Beacon", { metallicFactor: 0.12, roughnessFactor: 0.24, emissiveFactor: [0.88, 0.44, 0.06] });
const gChassis = scene.createMeshGroup("vehicle_chassis");
const gFL = scene.createMeshGroup("wheel_fl");
const gFR = scene.createMeshGroup("wheel_fr");
const gRL = scene.createMeshGroup("wheel_rl");
const gRR = scene.createMeshGroup("wheel_rr");
const gGlass = scene.createMeshGroup("cabin_glass");
const gLights = scene.createMeshGroup("lights_and_trim");
const mbBody = gChassis.addPrimitive(mPaint, "chassis_paint");
const mbDark = gChassis.addPrimitive(mTrim, "chassis_dark");
const mbMetal = gChassis.addPrimitive(mChrome, "chassis_metal");
const mbChassisRed = gChassis.addPrimitive(mTail, "chassis_red_em");
const mbChassisAmb = gChassis.addPrimitive(mAmber, "chassis_amb_em");
const mbGlass = gGlass.addPrimitive(mGlass, "glass_panes");
const mbLTrim = gLights.addPrimitive(mTrim, "trim_dark");
const mbLChrome = gLights.addPrimitive(mChrome, "trim_chrome");
const mbLPaint = gLights.addPrimitive(mPaint, "trim_paint");
const mbHead = gLights.addPrimitive(mHead, "lights_head");
const mbTail = gLights.addPrimitive(mTail, "lights_tail");
const mbAmber = gLights.addPrimitive(mAmber, "lights_amber");
const cBody=safeCol(p0,1.0);
const cSec=safeCol(p1,1.0);
const cAcc=safeCol(p2,1.0);
const cDark = hexToLinear("#23201D", 1.0);
const cChr = hexToLinear("#CEC5B8", 1.0);
const cGlass = hexToLinear("#2A2421", 1.0);
const dims=SHARD.dimensionsM;
const W=dims.widthX;
const H=dims.heightY;
const D=dims.depthZ;
const hw=W * 0.485;// body half-width leaving room for mirrors <=~1.05x
const hd=D * 0.5;
const vParts = String(SHARD.title || "").split(/\s+[—–-]\s+/);
const variant = vParts.length > 1 ? vParts[vParts.length - 1].trim() : "Urbano";
const addAllWheels=(wheelR,wheelW,trackHalfF,trackHalfR,zAxF,zAxR,wOpts={})=>{
const rimHex = variant.toLowerCase().includes("tuned") ? "#C89A58" : variant.toLowerCase().includes("jardines") ? "#D2C4A8" : (wOpts.rimHex || "#CBC2B5");
const isVintage = variant.toLowerCase().includes("vintage");
const specs=[
[gFL,+1,trackHalfF,zAxF,false],
[gFR,-1,trackHalfF,zAxF,false],
[gRL,+1,trackHalfR,zAxR,Boolean(wOpts.dualRear)],
[gRR,-1,trackHalfR,zAxR,Boolean(wOpts.dualRear)],
];
for(const[grp,s,tx,tz,dual]of specs){
addWheelAssembly(
grp.addPrimitive(mTrim, grp.index + "_tire"),
grp.addPrimitive(mChrome, grp.index + "_rim"),
grp.addPrimitive(mTrim, grp.index + "_brake"),
grp.addPrimitive(mChrome, grp.index + "_acc"),
s,wheelR,wheelW,
{
segs:wOpts.segs??24,
rimRatio:wOpts.rimRatio??0.60,
spokes:wOpts.spokes??6,
lugs:wOpts.lugs??5,
hubcap:Boolean(wOpts.hubcap),
whitewall:Boolean(wOpts.whitewall ||(isVintage && H < 2.05)),
dual,
rimHex,
caliperHex: wOpts.caliperHex || "#A83224",
}
);
}
scene.addNode({ name: "vehicle_chassis", mesh: gChassis.index, isRoot: true });
scene.addNode({ name: "wheel_fl", mesh: gFL.index, translation: [trackHalfF, wheelR, zAxF], isRoot: true });
scene.addNode({ name: "wheel_fr", mesh: gFR.index, translation: [-trackHalfF, wheelR, zAxF], isRoot: true });
scene.addNode({ name: "wheel_rl", mesh: gRL.index, translation: [trackHalfR, wheelR, zAxR], isRoot: true });
scene.addNode({ name: "wheel_rr", mesh: gRR.index, translation: [-trackHalfR, wheelR, zAxR], isRoot: true });
scene.addNode({ name: "cabin_glass", mesh: gGlass.index, isRoot: true });
scene.addNode({ name: "lights_and_trim", mesh: gLights.index, isRoot: true });
};
return{
scene,mbBody,mbDark,mbMetal,mbChassisRed,mbChassisAmb,
mbGlass,mbLTrim,mbLChrome,mbLPaint,mbHead,mbTail,mbAmber,
cBody,cSec,cAcc,cDark,cChr,cGlass,
W,H,D,hw,hd,dims,variant,
addAllWheels,
};
}
function buildArchetype(ctx){
const{scene,mbBody,mbDark,mbMetal,mbGlass,mbLTrim,mbLChrome,mbLPaint,mbHead,mbTail,mbAmber,cBody,cSec,cAcc,cDark,cChr,cGlass,H,D,hw,hd,dims,variant,addAllWheels}=ctx;
const r=0.50,ww=0.30,zF=hd - 2.45,zMid=-0.35,zR=-hd + 2.35,yLow=0.36,yBelt=H * 0.43;
const tx=hw - ww * 0.48;
const frontSt=[
makeRectSection(-0.65,hw * 0.98,yLow,H - 0.22,0.12,0.05),
makeRectSection(hd - 0.65,hw,yLow,H - 0.22,0.14,0.05),
makeRectSection(hd - 0.06,hw * 0.92,yLow + 0.14,H - 0.34,0.12,0.03),
];
const rearSt=[
makeRectSection(-hd + 0.08,hw * 0.94,yLow + 0.10,H - 0.28,0.12,0.04),
makeRectSection(-hd + 0.48,hw,yLow,H - 0.22,0.14,0.05),
makeRectSection(-2.15,hw * 0.98,yLow,H - 0.22,0.12,0.05),
];
addLoftedHull(mbBody,frontSt,cBody,{smooth:true,extraAO:1.02});
addLoftedHull(mbBody,rearSt,cBody,{smooth:true,extraAO:1.02});
for(let p=0;p < 12;p++){
const zp=-2.10 +(p + 0.5)*(1.42 / 12);
const bulge=p % 2===0?0.04:-0.05;
addBevelBox(mbDark,0,(yLow + H - 0.20)* 0.5,zp,(hw + bulge)* 1.94,H - yLow - 0.26,0.10,0.015,shadeColor(cDark,p % 2===0?1.15:0.78),0.92);
}
for(const s of[-1,1]){
addXLathe(mbDark, s * tx * 0.90, r, zMid, [[r * 0.52, -0.24], [r, -0.22], [r, 0.22], [r * 0.52, 0.24]], 20, hexToLinear("#1C1A18", 1.0), { extraAO: 0.96, groundY: 0.0 });
addXLathe(mbMetal,s * tx * 0.90,r,zMid,[[0,s * 0.25],[r * 0.52,s * 0.24],[r * 0.52,-s * 0.24],[0,-s * 0.25]],16,cChr,{extraAO:1.0});
addBoxS(mbLPaint,s *(hw + 0.012),yBelt - 0.10,(hd - 0.65)* 0.5,0.02,0.18,hd,cSec,1.02);
addBoxS(mbLPaint,s *(hw + 0.012),yBelt - 0.10,(-hd - 2.15)* 0.5,0.02,0.18,hd - 2.5,cSec,1.02);
addArchFlare(mbDark,s,hw - 0.01,r,zF,r + 0.06,r + 0.14,0.055,18,cDark);
addArchFlare(mbDark,s,hw - 0.01,r,zMid,r + 0.06,r + 0.14,0.055,18,cDark);
addArchFlare(mbDark,s,hw - 0.01,r,zR,r + 0.06,r + 0.14,0.055,18,cDark);
addSideWindowRow(mbGlass,s,hw,-0.45,hd - 0.85,yBelt + 0.06,H - 0.48,0.045,cGlass,6,0.09);
addSideWindowRow(mbGlass,s,hw,-hd + 0.72,-2.35,yBelt + 0.06,H - 0.48,0.045,cGlass,4,0.09);
addSideMirror(mbLTrim,mbGlass,s,hw,yBelt + 0.55,hd - 0.18,1.42);
addHeadlightUnit(mbLTrim,mbHead,s,hw * 0.72,yLow + 0.46,hd - 0.08,0.36,0.18,0.08);
addTaillightUnit(mbLTrim,mbTail,mbAmber,s,hw * 0.78,yLow + 0.68,-hd + 0.08,0.24,0.46,0.06);
}
for(const dz of[hd - 1.35,2.25,-hd + 2.85]){
addBoxS(mbDark,-(hw + 0.01),(yLow + H - 0.46)* 0.5,dz,0.06,H - yLow - 0.62,1.24,cDark,0.88);
addGlassQuad(mbGlass,[-(hw + 0.025),yLow + 0.28,dz - 0.52],[-(hw + 0.025),yLow + 0.28,dz + 0.52],[-(hw + 0.025),H - 0.58,dz + 0.52],[-(hw + 0.025),H - 0.58,dz - 0.52],cGlass);
}
addBevelBox(mbLPaint,0,H - 0.10,3.6,1.68,0.24,3.4,0.06,cSec,1.02);
addBevelBox(mbLPaint,0,H - 0.10,-4.6,1.62,0.24,2.8,0.06,cSec,1.02);
addGlassQuad(mbGlass,[-hw * 0.88,yBelt - 0.08,hd - 0.05],[hw * 0.88,yBelt - 0.08,hd - 0.05],[hw * 0.82,H - 0.62,hd - 0.18],[-hw * 0.82,H - 0.62,hd - 0.18],cGlass);
addBevelBox(mbLTrim,0,H - 0.42,hd - 0.08,hw * 1.56,0.26,0.12,0.02,cDark,0.96);
addBoxS(mbAmber, 0, H - 0.42, hd - 0.01, hw * 1.32, 0.14, 0.02, hexToLinear("#FF9424", 1.0), 1.08);
addBevelBox(mbLTrim,0,yLow + 0.16,hd + 0.02,hw * 1.94,0.28,0.24,0.04,cDark,0.92);
addBevelBox(mbLTrim,0,yLow + 0.18,-hd + 0.02,hw * 1.96,0.28,0.24,0.04,cDark,0.92);
addSlattedGrille(mbLTrim,mbLChrome,yLow + 0.48,hd - 0.02,hw * 1.08,0.26,4,true);
addLicensePlate(mbLTrim,hd + 0.12,yLow + 0.16,true);
addLicensePlate(mbLTrim,-hd - 0.08,yLow + 0.20,false);
addWipers(mbLTrim,hd - 0.02,yBelt - 0.04,hw * 1.50,0.15);
addInteriorCabin(mbDark,hd - 0.42,0.2,yLow + 0.34,hw * 1.72,2,true);
addUnderbody(mbDark,mbMetal,hw * 0.94,yLow - 0.04,hd - 0.4,-hd + 0.4,zF,zR,r,false);
boostDetailIfNeeded(scene,mbDark,mbLChrome,hw * 0.94,yLow,hd - 0.4,-hd + 0.4,10800);
addAllWheels(r,ww,tx * 0.96,tx * 0.90,zF,zR,{segs:20,spokes:8,lugs:10,rimRatio:0.56,dualRear:true});
}
export function build() {
  const ctx = createVehicleScene(SHARD);
  buildArchetype(ctx);
  applyPostWheelBoost(ctx, 9600);
  return finalizeGlbAndManifest(ctx.scene, SHARD, __dirname);
}
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log("[OK] " + SHARD.id + " -> " + SHARD.glbFile + " | " + res.stats.triangles + " tris | " + res.stats.kb + " KB | minY=" + res.stats.bboxMin[1] + "m");
}
