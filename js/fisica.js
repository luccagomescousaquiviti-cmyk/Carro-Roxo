'use strict';
/* Física: direção, drift, gravidade, rampas e colisões */
const controles={esq:0,dir:0,acel:0,re:0,drift:0};
// ajustes individuais de cada carro (velocidade máxima em km/h e gravidade em "g")
function ajustes(i){return Object.assign({vmax:CARROS[i].vmax,grav:1},guarda.ler('carro'+i,{}))}

function criarCarro(idx,x,z,yaw,tipo){const sp=CARROS[idx],original=construirMalha(sp,tipo==='jogador'?.2:.3),dados=original.slice();
  return{idx,sp,tipo,x,z,y:0,yaw,vx:0,vz:0,vy:0,pitch:0,volante:0,giro:0,espera:0,parado:0,original,dados,sujo:false,derrapando:false,freando:false,
    ajuste:ajustes(idx),danos:{frente:0,traseira:0,esquerda:0,direita:0},malha:null,longe:null,n:dados.length/STRIDE}}
const raio=c=>c.sp.larg/2+.05;
function circulos(c){const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),o=Math.max(.3,c.sp.comp/2-raio(c)+.1);return[o,0,-o].map(k=>[c.x+fx*k,c.z+fz*k])}
const paraLocal=(c,x,z)=>{const co=Math.cos(c.yaw),s=Math.sin(c.yaw);return[x*co-z*s,x*s+z*co]};
let aoBater=()=>{};
// nx,nz aponta para fora do obstáculo
function impacto(c,px,pz,nx,nz,prof){c.x+=nx*prof;c.z+=nz*prof;const vn=c.vx*nx+c.vz*nz;if(vn>=0)return;
  const[lx,lz]=paraLocal(c,px-c.x,pz-c.z),[dx,dz]=paraLocal(c,nx,nz),W=c.sp.larg/2,H=c.sp.comp/2;
  if(amassar(c,clamp(lx,-W,W),.75,clamp(lz,-H,H),dx,dz,-vn))aoBater(c,-vn);
  c.vx-=nx*vn*1.3;c.vz-=nz*vn*1.3;c.yaw+=clamp(lz*dx-lx*dz,-2,2)*-vn*.004}
function colidirCenario(c){const R=raio(c);for(const[cx,cz]of circulos(c)){
  for(const[a,b,d,e,h]of colisoresPerto(cx,cz)){if(cx<a-R||cx>b+R||cz<d-R||cz>e+R||c.y>h)continue;
    const qx=clamp(cx,a,b),qz=clamp(cz,d,e);let dx=cx-qx,dz=cz-qz,l=Math.hypot(dx,dz);if(l>=R)continue;
    if(l<1e-4){dx=c.x-(a+b)/2;dz=c.z-(d+e)/2;l=Math.hypot(dx,dz)||1;impacto(c,qx,qz,dx/l,dz/l,.3)}else impacto(c,qx,qz,dx/l,dz/l,R-l)}
  for(const r of rampas){const dx=cx-r.x,dz=cz-r.z,lx=dx*r.c-dz*r.s,lz=dx*r.s+dz*r.c,hw=r.w/2,hl=r.len/2;
    if(Math.abs(lx)>hw+.6||Math.abs(lz)>hl+.6)continue;const alto=(clamp(lz,-hl,hl)/r.len+.5)*r.h;if(c.y>alto-.7)continue;
    const px=hw+.6-Math.abs(lx),pz=hl+.6-lz;let nx,nz,p;if(px<pz){nx=Math.sign(lx)*r.c;nz=-Math.sign(lx)*r.s;p=px}else{nx=r.s;nz=r.c;p=pz}
    impacto(c,cx-nx*R,cz-nz*R,nx,nz,p)}}}
function colidirCarros(a,b){if(Math.abs(a.x-b.x)>7||Math.abs(a.z-b.z)>7||Math.abs(a.y-b.y)>1.6)return;
  const ma=a.sp.massa,mb=b.sp.massa,pa=mb/(ma+mb),pb=ma/(ma+mb);
  for(const[ax,az]of circulos(a))for(const[bx,bz]of circulos(b)){let dx=ax-bx,dz=az-bz;const l=Math.hypot(dx,dz),min=raio(a)+raio(b);if(l>=min||l<1e-4)continue;dx/=l;dz/=l;
    const p=min-l;a.x+=dx*p*pa;a.z+=dz*p*pa;b.x-=dx*p*pb;b.z-=dz*p*pb;const rv=(a.vx-b.vx)*dx+(a.vz-b.vz)*dz;if(rv>=0)continue;
    const mx=(ax+bx)/2,mz=(az+bz)/2;let bateu=false;
    for(const[c,s]of[[a,1],[b,-1]]){const[lx,lz]=paraLocal(c,mx-c.x,mz-c.z),[nx,nz]=paraLocal(c,dx*s,dz*s),W=c.sp.larg/2,H=c.sp.comp/2;bateu=amassar(c,clamp(lx,-W,W),.75,clamp(lz,-H,H),nx,nz,-rv)||bateu;if(c.tipo==='transito'&&-rv>2)c.parado=2.5}
    if(bateu)aoBater(a.tipo==='jogador'?a:b,-rv);
    const j=-rv*1.35;a.vx+=dx*j*pa;a.vz+=dz*j*pa;b.vx-=dx*j*pb;b.vz-=dz*j*pb}}

function dirigirJogador(c,dt){
  const vmax=c.ajuste.vmax/3.6,aderencia=c.sp.ader*Math.sqrt(c.ajuste.grav);
  let fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),vf=c.vx*fx+c.vz*fz;
  const drift=!!controles.drift&&Math.abs(vf)>4;
  c.volante+=((controles.esq-controles.dir)-c.volante)*Math.min(1,dt*8);
  const sinal=vf<-.5?-1:1,resp=clamp(Math.abs(vf)/8,0,1)*sinal;
  c.yaw+=c.volante*resp*(drift?2.5:2.0-Math.min(Math.abs(vf),45)*.022)*dt;
  fx=Math.sin(c.yaw);fz=Math.cos(c.yaw);vf=c.vx*fx+c.vz*fz;let vr=c.vx*fz-c.vz*fx;
  c.freando=false;
  if(controles.acel){if(vf<-.5)vf+=30*dt;else if(vf<vmax)vf=Math.min(vmax,vf+c.sp.acel*Math.max(.12,1-(vf/vmax)**3)*dt)}
  if(controles.re){if(vf>1){vf-=30*dt;c.freando=true}else if(vf>-Math.min(12,vmax))vf-=9*dt}
  if(!controles.acel&&!controles.re)vf-=vf*.45*dt;
  if(vf>vmax)vf=Math.max(vmax,vf-(30+(vf-vmax)*2)*dt);   // limite muda na hora
  const antes=Math.hypot(vf,vr);vr*=Math.exp(-(drift?1.5:aderencia)*dt);
  if(!drift)vf+=(vf<0?-1:1)*(antes-Math.hypot(vf,vr))*.8;else vf-=vf*.12*dt;
  c.derrapando=drift||Math.abs(vr)>5;
  c.vx=fx*vf+fz*vr;c.vz=fz*vf-fx*vr}

function moverCarro(c,dt){
  c.espera-=dt;const chao=alturaChao(c.x,c.z),noAr=c.y>chao+.15;
  if(c.tipo==='jogador'){if(!noAr)dirigirJogador(c,dt);else{c.derrapando=false;c.freando=false}}
  else if(c.tipo==='transito')dirigirIA(c,dt);
  else{const f=Math.exp(-1.8*dt);c.vx*=f;c.vz*=f;c.derrapando=false}
  c.x+=c.vx*dt;c.z+=c.vz*dt;c.giro+=(c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw))/c.sp.roda*dt;
  colidirCenario(c);
  // gravidade, rampas e saltos
  const g=c.tipo==='jogador'?c.ajuste.grav:1,h=alturaChao(c.x,c.z);
  // suspensão: a carroceria inclina e afunda conforme curva, freio e aterrissagem
  {const vf=c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw),a=clamp((vf-(c.vfAnt||0))/Math.max(dt,1e-3),-30,30),lat=clamp((c.yaw-(c.yawAnt??c.yaw))/Math.max(dt,1e-3)*vf,-40,40);c.vfAnt=vf;c.yawAnt=c.yaw;
   const mola=(k,v,alvo)=>{c[v]=(c[v]||0)+((alvo-(c[k]||0))*90-(c[v]||0)*11)*dt;c[k]=(c[k]||0)+c[v]*dt};
   mola('rolo','vRolo',c.sp.estilo==='moto'?-lat*.015:lat*.0022);mola('mergulho','vMerg',-a*.0022);mola('susp','vSusp',0);if(c.y<=h&&c.vy<-3)c.vSusp=-Math.min(1.5,-c.vy*.12)}
  c.vy-=22*g*dt;c.y+=c.vy*dt;
  if(c.y<=h){const sobe=h-c.y;if(c.vy<-13&&amassar(c,0,.4,c.sp.comp*.35,0,-.35,-c.vy-7))aoBater(c,-c.vy-7);
    const subida=(h-chao)/dt;c.y=h;c.vy=sobe<1?clamp(subida,0,16):0}
  const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),frente=alturaChao(c.x+fx*1.5,c.z+fz*1.5),atras=alturaChao(c.x-fx*1.5,c.z-fz*1.5),ar=c.y>h+.3;
  const alvo=ar?clamp(-c.vy*.025,-.35,.35):-Math.atan2(frente-atras,3);c.pitch+=(clamp(alvo,-.6,.6)-c.pitch)*Math.min(1,dt*(ar?3:12))}
