'use strict';
/* Cidade: ruas, avenidas, prédios, praças, estacionamentos, rampas. Dividida em quadras (chunks) para LOD */
const NRUAS=5,PASSO=50,LIM=NRUAS*PASSO+16;
const larguraRua=i=>i%3===0?18:12;           // múltiplos de 3 são avenidas
const temSemaforo=(i,j)=>(i%3===0||j%3===0)&&Math.abs(i)<NRUAS&&Math.abs(j)<NRUAS;
// ciclo dos semáforos: eixo 0 = ruas ao longo de X, eixo 1 = ao longo de Z. 0 vermelho, 1 amarelo, 2 verde
function corSemaforo(eixo,t){const f=(t+eixo*8)%16;return f<6?2:f<8?1:0}

const quadras=[],colisores=[],rampas=[],postes=[],grade=new Map();
const inst=(x,y,z,sx,sy,sz,cor,mat,yaw=0)=>[x,y,z,sx,sy,sz,...cor,yaw,...mat];
function colisor(x,z,sx,sz,h){const c=[x-sx/2,x+sx/2,z-sz/2,z+sz/2,h];colisores.push(c);
  for(let i=Math.floor(c[0]/25);i<=Math.floor(c[1]/25);i++)for(let j=Math.floor(c[2]/25);j<=Math.floor(c[3]/25);j++){const k=i+'|'+j;if(!grade.has(k))grade.set(k,[]);grade.get(k).push(c)}}
function colisoresPerto(x,z){const s=new Set(),gi=Math.floor(x/25),gj=Math.floor(z/25);
  for(let i=gi-1;i<=gi+1;i++)for(let j=gj-1;j<=gj+1;j++)for(const c of grade.get(i+'|'+j)||[])s.add(c);return s}

const FONTE={A:'010101111101101',B:'110101110101110',C:'111100100100111',D:'110101101101110',E:'111100110100111',H:'101101111101101',I:'111010010010111',
  L:'100100100100111',M:'101111111101101',N:'110101101101101',O:'111101101101111',P:'111101111100100',R:'110101110101101',T:'111010010010010',U:'101101101101111',Z:'111001010100111',F:'111100110100100',S:'111100111001111'};
function letreiro(lista,texto,x,y,z,face,cor){const s=.42,larg=texto.length*4*s;
  for(let i=0;i<texto.length;i++){const g=FONTE[texto[i]];if(!g)continue;for(let l=0;l<15;l++)if(g[l]==='1'){
    const u=(i*4+l%3)*s-larg/2,v=(2-(l/3|0))*s;lista.push(inst(x-u*face,y+v,z,s*.9,s*.9,.15,cor,[.4,0,3,0]))}}}

function novaQuadra(x,z){const q={x,z,base:[],detalhe:[],rampas:[]};quadras.push(q);return q}
function construirCidade(){
  const nova=novaQuadra;
  const NEON=[[.75,.4,1],[.15,.65,1],[1,.3,.5],[.2,1,.6],[1,.65,.15]],NOMES=['HOTEL','BAR','CAFE','PIZZA','CINE','BANCO','LOJA','FARMA'];
  const PRACAS={'0,1':'rampas','-3,2':'rampas','2,-3':'rampas','3,3':'rampas','-1,-1':'estac','1,2':'estac','-4,-2':'estac','3,-1':'estac','1,-1':'parque','-2,0':'parque','-3,-4':'parque','4,1':'parque'};
  const ESPECIAIS={'0,0':['interior','LANCHE',[.3,.08,.05]],'-1,0':['interior','LOJA',[.06,.15,.25]],'-2,-2':['interior','FARMA',[.08,.22,.14]],'2,1':['interior','CAFE',[.22,.14,.08]],'0,-1':['posto'],'-3,3':['posto']};
  const RESIDENCIAL=(i,j)=>Math.abs(i+.5)>2.6||Math.abs(j+.5)>3.4;
  const ramp=(q,x,z,yaw,w,len,h)=>{const r={x,z,yaw,c:Math.cos(yaw),s:Math.sin(yaw),w,len,h};rampas.push(r);q.rampas.push(inst(x,0,z,w,h,len,[.22,.2,.28],[.55,.3,0,5],yaw));
    for(const sd of[-1,1]){const ox=r.c*sd*(w/2-.15),oz=-r.s*sd*(w/2-.15);for(let i=0;i<8;i++){const t=(i+.5)/8-.5;
      q.base.push(inst(x+ox+r.s*t*len,(t+.5)*h+.06,z+oz+r.c*t*len,.18,.1,len/10,[.6,.3,1],[.5,0,2.2,0],yaw))}}};
  const arvore=(q,x,z)=>{q.detalhe.push(inst(x,1.3,z,.4,2.6,.4,[.09,.05,.02],[.9,0,0,0]),inst(x,3.2,z,2.6,1.7,2.6,[.03,.13,.04],[.9,0,0,8],rnd()*3),inst(x,4.3,z,1.6,1.1,1.6,[.04,.18,.05],[.9,0,0,8],rnd()*3));colisor(x,z,.5,.5,3)};
  for(let i=-NRUAS;i<NRUAS;i++)for(let j=-NRUAS;j<NRUAS;j++){
    const x0=i*PASSO+larguraRua(i)/2,x1=(i+1)*PASSO-larguraRua(i+1)/2,z0=j*PASSO+larguraRua(j)/2,z1=(j+1)*PASSO-larguraRua(j+1)/2;
    const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0,q=nova(x,z),tipo=ESPECIAIS[i+','+j]?ESPECIAIS[i+','+j][0]:PRACAS[i+','+j]||'predios';Object.assign(q,{i,j,w,d,tipo});
    if(ESPECIAIS[i+','+j]){[,q.nome,q.corInt]=ESPECIAIS[i+','+j];continue}
    if(tipo==='rampas'){ramp(q,x-8,z-4,0,8,12,3);ramp(q,x+8,z+4,Math.PI,8,12,3);continue}
    // calçada com meio-fio
    q.base.push(inst(x,.03,z,w,.06,d,[.2,.19,.22],[.85,0,0,5]));
    if(tipo==='parque'){q.base.push(inst(x,.07,z,w-6,.04,d-6,[.02,.09,.03],[.95,0,0,5]));
      for(const a of[-1,0,1])for(const b of[-1,0,1])if(a||b)arvore(q,x+a*w*.28,z+b*d*.28);
      q.detalhe.push(inst(x,.35,z,6,.6,6,[.3,.3,.34],[.5,0,0,5]),inst(x,.68,z,5.2,.1,5.2,[.1,.4,.7],[.05,.6,.35,0]),inst(x,1.4,z,.7,1.8,.7,[.4,.4,.45],[.4,.3,0,5]));colisor(x,z,6,6,1);
      for(const s of[-1,1]){q.detalhe.push(inst(x+s*6,.55,z,.7,.15,2.4,[.2,.09,.03],[.8,0,0,0]),inst(x+s*6.3,.95,z,.12,.7,2.4,[.2,.09,.03],[.8,0,0,0]));colisor(x+s*6,z,.8,2.4,1)}
    }else if(tipo==='estac'){q.base.push(inst(x,.07,z,w-4,.04,d-4,[.05,.05,.06],[.8,0,0,2]));
      for(let k=-4;k<=4;k++)for(const s of[-1,1]){const px=x+k*3.4;q.detalhe.push(inst(px-1.7,.1,z+s*d*.27,.14,.02,5.4,[.7,.7,.7],[.6,0,0,0]));
        if(rnd()<.45){const c=CARROS[rnd()*CARROS.length|0].cor,pz=z+s*d*.27;q.detalhe.push(inst(px,.72,pz,2,.7,4.2,c,[.25,.7,0,0]),inst(px,1.3,pz-s*.3,1.8,.5,2,[.04,.05,.09],[.06,.9,0,0]));
          for(const a of[-1,1])for(const b of[-1,1])q.detalhe.push(inst(px+a*.9,.4,pz+b*1.4,.3,.75,.75,[.01,.01,.01],[.9,0,0,0]));colisor(px,pz,2,4.2,1.6)}}
      q.detalhe.push(inst(x,1.6,z,.25,3.2,.25,[.1,.1,.12],[.4,.8,0,0]),inst(x,3.6,z,1.8,1.8,.2,[.03,.1,.6],[.4,0,.4,0]));letreiro(q.detalhe,'E',x,3.1,z+.15,1,[.9,.9,1]);colisor(x,z,.3,.3,4);
    }else if(RESIDENCIAL(i,j)){q.base.push(inst(x,.07,z,w-4,.04,d-4,[.02,.09,.03],[.95,0,0,5]));
      for(const a of[-1,1])for(const b of[-1,1]){const hx=x+a*w*.23,hz=z+b*d*.23,hw=7+rnd()*2,hd=6+rnd()*2,cor=[.15+rnd()*.3,.12+rnd()*.2,.1+rnd()*.2];
        q.base.push(inst(hx,1.8,hz,hw,3.6,hd,cor,[.85,0,0,5]),inst(hx,3.6,hz,hw+.6,2,hd+.6,[.22,.05,.03],[.7,0,0,5]));colisor(hx,hz,hw,hd,4);
        q.detalhe.push(inst(hx,1.05,hz+b*(hd/2+.03),1.1,2.1,.08,[.12,.06,.02],[.6,0,0,0]));for(const s of[-1,1])q.detalhe.push(inst(hx+s*hw*.3,1.9,hz+b*(hd/2+.03),1.4,1.1,.08,[.9,.65,.3],[.1,.2,.7,0]))}
      arvore(q,x,z)
    }else{const nx=rnd()<.6?2:1,nd=rnd()<.4?2:1;
      for(let a=0;a<nx;a++)for(let b=0;b<nd;b++){const bw=(w-7)/nx-1,bd=(d-7)/nd-1,bx=x-(w-7)/2+(a+.5)*(w-7)/nx,bz=z-(d-7)/2+(b+.5)*(d-7)/nd;
        const h=7+rnd()*rnd()*40+(Math.abs(i)<2&&Math.abs(j)<2?10:0),tom=.06+rnd()*.14,cor=[tom*(.8+rnd()*.5),tom*.9,tom*(.9+rnd()*.6)],neon=NEON[rnd()*NEON.length|0];
        q.base.push(inst(bx,h/2,bz,bw,h,bd,cor,[.7,.1,0,1]));colisor(bx,bz,bw,bd,h);
        q.detalhe.push(inst(bx,h+.2,bz,bw+.4,.4,bd+.4,neon,[.5,0,1.4,0]),inst(bx+bw*.2,h+1,bz,2,1.2,2,[.15,.15,.17],[.6,.5,0,0]));
        q.detalhe.push(inst(bx,1.4,bz+bd/2+.05,2.4,2.8,.1,[.03,.04,.07],[.05,.9,0,0]),inst(bx,3.1,bz+bd/2+.5,4,.18,1,neon,[.5,0,.5,0]));
        if(rnd()<.55){q.detalhe.push(inst(bx,4.6,bz+bd/2+.05,Math.min(bw,11),2.6,.1,[.015,.012,.025],[.5,.2,0,0]));letreiro(q.detalhe,NOMES[rnd()*NOMES.length|0].slice(0,Math.floor(Math.min(bw,11)/1.7)),bx,3.6,bz+bd/2+.18,1,neon)}}}
    // decoração da calçada: árvores, hidrantes, lixeiras, bancas
    if(tipo!=='parque'){for(const s of[-1,1])if(rnd()<.55)arvore(q,x+s*(w/2-1.6),z+(rnd()-.5)*d*.6);
      q.detalhe.push(inst(x0+1,.5,z+d*.3,.4,.9,.4,[.6,.02,.02],[.4,.4,0,0]),inst(x1-1,.6,z-d*.28,.7,1.1,.7,[.03,.15,.08],[.6,.3,0,0]));colisor(x0+1,z+d*.3,.4,.4,1);colisor(x1-1,z-d*.28,.7,.7,1.2)}}
  // postes, placas, semáforos, faixas de pedestre e pintura das ruas
  const perto=(x,z)=>{let m=null,md=1e9;for(const q of quadras){const d=(q.x-x)**2+(q.z-z)**2;if(d<md){md=d;m=q}}return m};
  const metal=[.1,.1,.12],mm=[.4,.8,0,0],tinta=[.55,.55,.55],amar=[.7,.5,.05],mt=[.55,0,.04,0];
  for(let i=-NRUAS;i<=NRUAS;i++){const c=i*PASSO,lw=larguraRua(i)/2;
    for(let j=-NRUAS;j<NRUAS;j++){const a=j*PASSO+larguraRua(j)/2+3.2,b=(j+1)*PASSO-larguraRua(j+1)/2-3.2,m=(a+b)/2;
      for(const eixoZ of[true,false]){const q=perto(eixoZ?c:m,eixoZ?m:c);
        const linha=(off,t,len,cor)=>q.detalhe.push(eixoZ?inst(c+off,.012,t,.16,.02,len,cor,mt):inst(t,.012,c+off,len,.02,.16,cor,mt));
        if(i%3===0){linha(-.22,m,b-a,amar);linha(.22,m,b-a,amar);for(let t=a+2;t<b-1;t+=6){linha(-lw/2,t,2.6,tinta);linha(lw/2,t,2.6,tinta)}}
        else for(let t=a+2;t<b-1;t+=6)linha(0,t,2.6,amar);
        // faixas de pedestre nas duas pontas
        for(const t of[a-1.6,b+1.6])for(let o=-lw+1;o<=lw-1;o+=1.3)q.detalhe.push(eixoZ?inst(c+o,.014,t,.7,.02,2.4,tinta,mt):inst(t,.014,c+o,2.4,.02,.7,tinta,mt));
        // poste de luz
        const px=eixoZ?c+lw+1:m,pz=eixoZ?m:c-lw-1,dx=eixoZ?-1:0,dz=eixoZ?0:1;
        if(Math.abs(px)<LIM-3&&Math.abs(pz)<LIM-3){q.detalhe.push(inst(px,3,pz,.26,6,.26,metal,mm),inst(px+dx*.9,6,pz+dz*.9,dx?2:.14,.14,dz?2:.14,metal,mm),inst(px+dx*1.7,5.85,pz+dz*1.7,.6,.16,.6,[1,.75,.55],[.5,0,3.5,7]));
          colisor(px,pz,.3,.3,6);postes.push([px+dx*1.7,5.6,pz+dz*1.7])}}}}
  for(let i=-NRUAS+1;i<NRUAS;i++)for(let j=-NRUAS+1;j<NRUAS;j++){const x=i*PASSO,z=j*PASSO,wx=larguraRua(i)/2+1.1,wz=larguraRua(j)/2+1.1,q=perto(x,z);
    for(const[sx,sz,eixo]of[[1,1,1],[-1,-1,1],[1,-1,0],[-1,1,0]]){const px=x+sx*wx,pz=z+sz*wz;
      if(temSemaforo(i,j)){q.detalhe.push(inst(px,2.2,pz,.22,4.4,.22,metal,mm),inst(px,5,pz,.6,1.7,.6,[.02,.02,.02],mm));
        [[1,.03,.02],[1,.6,0],[.05,1,.25]].forEach((cor,k)=>q.detalhe.push(inst(px,5.55-k*.52,pz,.68,.34,.68,cor,[.3,0,eixo*10+k,6])));colisor(px,pz,.3,.3,5)}
      else if(sx*sz>0){q.detalhe.push(inst(px,1.3,pz,.14,2.6,.14,metal,mm),inst(px,2.9,pz,1,1,.1,[.6,.02,.02],[.4,0,.25,0],.785),inst(px,2.9,pz,.7,.18,.14,[.9,.9,.9],[.4,0,.3,0]));colisor(px,pz,.25,.25,3)}}}
  // muros do limite
  const borda=nova(0,0);borda.sempre=true;
  for(const s of[-1,1]){colisor(s*LIM,0,2,LIM*2,2);colisor(0,s*LIM,LIM*2,2,2);
    borda.base.push(inst(s*LIM,.8,0,2,1.6,LIM*2,[.3,.28,.34],[.7,0,0,5]),inst(0,.8,s*LIM,LIM*2,1.6,2,[.3,.28,.34],[.7,0,0,5]),inst(s*(LIM-1.05),1.2,0,.1,.2,LIM*2,[.6,.3,1],[.5,0,2,0]),inst(0,1.2,s*(LIM-1.05),LIM*2,.2,.1,[.6,.3,1],[.5,0,2,0]))}
}
function alturaChao(x,z){let h=0;for(const r of rampas){const dx=x-r.x,dz=z-r.z,lx=dx*r.c-dz*r.s,lz=dx*r.s+dz*r.c;
  if(Math.abs(lx)<r.w/2&&Math.abs(lz)<r.len/2)h=Math.max(h,(lz/r.len+.5)*r.h)}return h}
