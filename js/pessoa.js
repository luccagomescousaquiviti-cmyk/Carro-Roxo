'use strict';
/* Pessoas 3D: corpo articulado (11 partes) e animações calculadas, com transição suave entre poses */
const ROUPAS=[
  {pele:[.55,.31,.2],camisa:[.16,.03,.35],calca:[.02,.02,.03],sapato:[.7,.7,.75],cabelo:[.015,.01,.01]},
  {pele:[.72,.46,.33],camisa:[.5,.04,.03],calca:[.04,.07,.18],sapato:[.03,.03,.03],cabelo:[.1,.05,.02]},
  {pele:[.2,.1,.06],camisa:[.75,.55,.05],calca:[.1,.1,.12],sapato:[.3,.03,.02],cabelo:[.008,.008,.008]},
  {pele:[.65,.4,.28],camisa:[.03,.3,.18],calca:[.25,.18,.09],sapato:[.1,.05,.02],cabelo:[.35,.22,.06]},
  {pele:[.35,.18,.11],camisa:[.7,.72,.75],calca:[.015,.04,.1],sapato:[.02,.02,.02],cabelo:[.02,.012,.01]},
  {pele:[.8,.55,.42],camisa:[.03,.25,.55],calca:[.03,.03,.035],sapato:[.6,.6,.6],cabelo:[.25,.06,.02]},
  {pele:[.45,.25,.15],camisa:[.6,.1,.3],calca:[.3,.3,.32],sapato:[.05,.02,.1],cabelo:[.012,.008,.01]},
  {pele:[.7,.44,.3],camisa:[.06,.06,.07],calca:[.12,.2,.35],sapato:[.5,.3,.1],cabelo:[.45,.45,.47]}];
// sólido arredondado a partir de anéis [altura, raioX, raioZ, cor, deslocZ]
function solidoMalha(aneis){const o=[],N=8;
  const P=(r,i)=>{const t=i/N*6.2832;return[Math.cos(t)*r[1],r[0],Math.sin(t)*r[2]+(r[4]||0)]};
  const v=(p,n,c)=>o.push(...p,...n,...c,.8,0,0,0,...p,0);
  for(let a=0;a<aneis.length-1;a++)for(let i=0;i<N;i++){const A=aneis[a],B=aneis[a+1],t=(i+.5)/N*6.2832,c=B[3];
    const incl=(A[1]+A[2]-B[1]-B[2])/2/Math.max(.02,Math.abs(B[0]-A[0]));
    const nr=k=>{const u=k/N*6.2832;return norm([Math.cos(u),B[0]>A[0]?incl:-incl,Math.sin(u)])};
    const q=[[P(A,i),nr(i)],[P(A,i+1),nr(i+1)],[P(B,i+1),nr(i+1)],[P(B,i),nr(i)]];for(const k of[0,1,2,0,2,3])v(q[k][0],q[k][1],c)}
  return new Float32Array(o)}
let malhasRoupa=[];
function partesDaRoupa(n){if(malhasRoupa[n])return malhasRoupa[n];const r=ROUPAS[n],S=r.pele,C=r.camisa,K=r.calca,T=r.sapato,H=r.cabelo;
  const m=a=>{const d=solidoMalha(a);return{...meshVAO(d,LAYOUT_CARRO),n:d.length/STRIDE}};
  return malhasRoupa[n]={
    bacia:m([[-.1,.02,.02,K],[-.08,.15,.11,K],[.06,.15,.11,K],[.1,.14,.1,K]]),
    tronco:m([[0,.14,.1,C],[.2,.15,.11,C],[.4,.2,.12,C],[.52,.17,.1,C],[.55,.06,.05,C],[.6,.055,.055,S]]),
    cabeca:m([[0,.05,.05,S],[.04,.085,.095,S,.01],[.13,.105,.115,S],[.19,.11,.12,H,-.008],[.25,.085,.095,H,-.008],[.28,.01,.01,H,-.008]]),
    braco:m([[.04,.02,.02,C],[0,.062,.062,C],[-.17,.048,.048,C],[-.3,.042,.042,C]]),
    antebraco:m([[0,.042,.042,S],[-.24,.03,.03,S],[-.29,.042,.026,S],[-.35,.03,.018,S],[-.36,.005,.005,S]]),
    coxa:m([[.03,.05,.05,K],[-.05,.088,.09,K],[-.42,.055,.06,K],[-.45,.05,.055,K]]),
    canela:m([[0,.056,.06,K],[-.18,.056,.062,K],[-.38,.04,.042,K],[-.39,.055,.07,T,.02],[-.45,.062,.12,T,.05],[-.46,.01,.02,T,.05]])}}
// matriz: translação + rotação Y, X, Z
function trs(x,y,z,rx=0,ry=0,rz=0){const a=Math.cos(rx),b=Math.sin(rx),c=Math.cos(ry),d=Math.sin(ry),e=Math.cos(rz),f=Math.sin(rz);
  return new Float32Array([c*e+d*b*f,a*f,-d*e+c*b*f,0, -c*f+d*b*e,a*e,d*f+c*b*e,0, d*a,-b,c*a,0, x,y,z,1])}
const POSE0={baixo:0,incl:0,rolo:0,torcao:0,cabX:0,cabY:0,bEx:0,bDx:0,bEz:.08,bDz:-.08,cEx:-.15,cDx:-.15,pEx:0,pDx:0,jE:0,jD:0};
/* p.anim: 'andar' (parado→andar→correr→correr rápido pela velocidade), 'pular', 'cair', 'aterrissar',
   'sentar', 'conversar', 'interagir', 'entrar', 'pilotar', 'caido', 'acenar' */
function poseAlvo(p){const o={...POSE0},t=p.tempo;
  const v=p.vel||0,f=p.fase||0;
  if(p.anim==='andar'){
    if(v<.15){o.baixo=Math.sin(t*1.8)*.006;o.cabY=Math.sin(t*.45)*.25;o.bEx=o.bDx=Math.sin(t*1.8)*.03}
    else{const c=clamp((v-2.4)/2.2,0,1),r=clamp((v-5.5)/2.5,0,1),s=Math.sin(f),amp=clamp(v/2,0,1)*.5+c*.35+r*.25;
      o.pEx=-s*amp-c*.1;o.pDx=s*amp-c*.1;o.jE=Math.max(0,Math.cos(f))*(amp*1.5+c*.5)+.05;o.jD=Math.max(0,-Math.cos(f))*(amp*1.5+c*.5)+.05;
      o.bEx=s*amp*(.8+c*.4);o.bDx=-s*amp*(.8+c*.4);o.cEx=o.cDx=-.25-c*1.1;o.incl=.04+c*.14+r*.18;o.torcao=s*.09;o.baixo=-Math.abs(Math.cos(f))*(.04+c*.05)+c*.02}
    if(p.parando>0){o.incl-=p.parando*.5;o.jE+=p.parando;o.jD+=p.parando*.4}
  }else if(p.anim==='pular'){o.pEx=-.8;o.pDx=-.15;o.jE=1.3;o.jD=.7;o.bEx=o.bDx=-1.3;o.bEz=.4;o.bDz=-.4;o.incl=.12}
  else if(p.anim==='cair'){o.pEx=-.25;o.pDx=.2;o.jE=.5;o.jD=.8;o.bEz=1.3+Math.sin(t*11)*.2;o.bDz=-1.3+Math.sin(t*11)*.2;o.cEx=o.cDx=-.5}
  else if(p.anim==='aterrissar'){o.baixo=-.3;o.pEx=o.pDx=-.9;o.jE=o.jD=1.6;o.incl=.45;o.bEx=o.bDx=-.5}
  else if(p.anim==='sentar'){o.baixo=-.42;o.pEx=o.pDx=-1.5;o.jE=o.jD=1.5;o.bEx=o.bDx=-.35;o.cEx=o.cDx=-.8;o.cabY=Math.sin(t*.6)*.5}
  else if(p.anim==='conversar'){o.bEx=-.3+Math.sin(t*2.3)*.25;o.cEx=-1.1+Math.sin(t*3.1)*.35;o.bDx=-.1;o.cabX=Math.sin(t*2.7)*.09;o.cabY=Math.sin(t*.9)*.15}
  else if(p.anim==='interagir'){o.bDx=-1.25+Math.sin(t*6)*.12;o.cDx=-.35;o.incl=.18;o.cabX=.2}
  else if(p.anim==='acenar'){o.bDz=-2.5;o.cDx=-.4+Math.sin(t*9)*.45}
  else if(p.anim==='entrar'){o.baixo=-.3;o.pEx=-1.2;o.jE=1.3;o.pDx=-.4;o.jD=1;o.incl=.5;o.bEx=-1;o.cEx=-.6;o.cabX=.25}
  else if(p.anim==='pilotar'){o.baixo=-.32;o.incl=.5;o.pEx=o.pDx=-1.25;o.jE=o.jD=1.35;o.bEx=o.bDx=-1.15;o.cEx=o.cDx=-.35;o.cabX=-.35}
  return o}
function animar(p,dt){p.tempo=(p.tempo||0)+dt;p.fase=(p.fase||0)+(p.vel||0)*dt*(2.9-clamp((p.vel-2)/6,0,1)*1.3);p.parando=Math.max(0,(p.parando||0)-dt*.8);
  const alvo=poseAlvo(p);if(!p.pose)p.pose={...alvo};const k=1-Math.exp(-dt*(p.anim==='aterrissar'?22:13));
  for(const n in alvo)p.pose[n]+=(alvo[n]-p.pose[n])*k}
function desenharPessoa(prog,p,simples){const M=partesDaRoupa(p.roupa),o=p.pose||POSE0,e=p.escala||1;
  const parte=(m,mat)=>{gl.uniformMatrix4fv(prog.u('uModel'),false,mat);gl.bindVertexArray(m.vao);gl.drawArrays(gl.TRIANGLES,0,m.n);estat.chamadas++};
  let raiz=mul(trs(p.x,p.y,p.z,0,p.yaw,0),new Float32Array([e,0,0,0,0,e,0,0,0,0,e,0,0,0,0,1]));
  if(p.anim==='caido')raiz=mul(raiz,trs(0,.18,0,-1.5,0,0));
  const bacia=mul(raiz,trs(0,.93+o.baixo,0,0,0,p.inclinacao||0));
  const tronco=mul(bacia,trs(0,.06,0,o.incl,o.torcao,o.rolo));
  parte(M.bacia,bacia);parte(M.tronco,tronco);parte(M.cabeca,mul(tronco,trs(0,.58,0,o.cabX-o.incl*.6,o.cabY,0)));
  for(const[s,bx,bz,cx,px,j]of[[1,o.bEx,o.bEz,o.cEx,o.pEx,o.jE],[-1,o.bDx,o.bDz,o.cDx,o.pDx,o.jD]]){
    const br=mul(tronco,trs(s*.235,.46,0,bx,0,bz));parte(M.braco,br);if(!simples)parte(M.antebraco,mul(br,trs(0,-.29,0,cx,0,0)));
    const cxa=mul(bacia,trs(s*.095,-.02,0,px,0,0));parte(M.coxa,cxa);parte(M.canela,mul(cxa,trs(0,-.44,0,j,0,0)))}}
