'use strict';
/* Carros controlados pela IA: seguem as faixas, viram nos cruzamentos, respeitam semáforos */
const DIRS=[[1,0],[0,1],[-1,0],[0,-1]]; // +x, +z, -x, -z
let relogio=0;
const faixa=(dir,i,j)=>larguraRua(dir%2===0?j:i)/4;  // afastamento da faixa da direita
function ponto(i,j,dir,sinal){const[dx,dz]=DIRS[dir],meia=larguraRua(dir%2===0?i:j)/2+3,o=faixa(dir,i,j);
  return[i*PASSO+dx*meia*sinal-dz*o,j*PASSO+dz*meia*sinal+dx*o]}
function colocarNaRua(c,px,pz){
  for(let tent=0;tent<60;tent++){const dir=Math.random()*4|0,i=(Math.random()*(NRUAS*2-1)|0)-NRUAS+1,j=(Math.random()*(NRUAS*2-1)|0)-NRUAS+1,[dx,dz]=DIRS[dir];
    const[ax,az]=ponto(i,j,dir,-1),x=ax-dx*12,z=az-dz*12,d=Math.hypot(x-px,z-pz);
    if(tent<50&&(d<45||d>190))continue;if(cars.some(o=>o!==c&&Math.hypot(o.x-x,o.z-z)<10))continue;
    Object.assign(c,{x,z,y:0,vx:0,vz:0,vy:0,yaw:Math.atan2(dx,dz),rota:{i,j,dir,fase:'chegando',alvo:[ax,az]},parado:0,preso:0});return}}
function dirigirIA(c,dt){
  if(!c.rota)return;
  if(c.parado>0){c.parado-=dt;const f=Math.exp(-1.6*dt);c.vx*=f;c.vz*=f;return}
  const r=c.rota,[tx,tz]=r.alvo,dist=Math.hypot(tx-c.x,tz-c.z),fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);
  const quero=Math.atan2(tx-c.x,tz-c.z);let dif=Math.atan2(Math.sin(quero-c.yaw),Math.cos(quero-c.yaw));
  let v=Math.abs(dif)>.5?5:11;
  if(r.fase==='chegando'&&dist<14&&temSemaforo(r.i,r.j)&&corSemaforo(r.dir%2,relogio)!==2)v=dist<3.5?0:Math.min(v,dist);
  for(const o of[...cars,...pedestres,heroi]){if(o===c||o.veiculo||o.oculto)continue;const ox=o.x-c.x,oz=o.z-c.z,a=ox*fx+oz*fz;if(a>0&&a<11&&Math.abs(ox*fz-oz*fx)<2.2)v=Math.min(v,Math.max(0,a-6))}
  c.yaw+=clamp(dif,-2.2*dt,2.2*dt);
  const atual=c.vx*fx+c.vz*fz,nv=atual+clamp(v-atual,-18*dt,6*dt);
  c.vx=Math.sin(c.yaw)*nv;c.vz=Math.cos(c.yaw)*nv;
  c.preso=nv<.5?(c.preso||0)+dt:0;
  if(c.preso>18){colocarNaRua(c,heroi.x,heroi.z);reparar(c);return}
  if(dist<3.5||(dist<9&&Math.abs(dif)>1.7)){
    if(r.fase==='chegando'){ // escolhe seguir reto, virar à esquerda ou à direita
      const op=[r.dir,r.dir,(r.dir+1)%4,(r.dir+3)%4].filter(d=>{const[dx,dz]=DIRS[d];return Math.abs(r.i+dx)<NRUAS&&Math.abs(r.j+dz)<NRUAS});
      const nd=op.length?op[Math.random()*op.length|0]:(r.dir+1)%4;
      r.dir=nd;r.fase='saindo';r.alvo=ponto(r.i,r.j,nd,1)}
    else{const[dx,dz]=DIRS[r.dir];let ni=r.i+dx,nj=r.j+dz;
      if(Math.abs(ni)>=NRUAS||Math.abs(nj)>=NRUAS){colocarNaRua(c,heroi.x,heroi.z);return}
      r.i=ni;r.j=nj;r.fase='chegando';r.alvo=ponto(ni,nj,r.dir,-1)}}}
