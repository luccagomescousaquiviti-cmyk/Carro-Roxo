'use strict';
/* Personagem do jogador: movimento com gravidade, escadas, obstáculos, interação e veículos */
const entrada={jx:0,jy:0,correr:0,pular:0};
const heroi={x:6,y:0,z:14,yaw:Math.PI,vx:0,vz:0,vy:0,vel:0,roupa:0,anim:'andar',acao:0,tipoAcao:'',veiculo:null,aterrissa:0,sentado:null,inclinacao:0};
const chaoEm=(x,z)=>Math.max(alturaChao(x,z),alturaDegraus(x,z));
// empurra um círculo para fora de paredes e postes
function afastar(p,r){for(const[a,b,c,d,h]of colisoresPerto(p.x,p.z)){if(p.y>h-.2)continue;const qx=clamp(p.x,a,b),qz=clamp(p.z,c,d);let dx=p.x-qx,dz=p.z-qz,l=Math.hypot(dx,dz);
    if(l>=r)continue;if(l<1e-4){const s=[p.x-a,b-p.x,p.z-c,d-p.z],m=Math.min(...s),k=s.indexOf(m);if(k===0)p.x=a-r;else if(k===1)p.x=b+r;else if(k===2)p.z=c-r;else p.z=d+r}else{p.x=qx+dx/l*r;p.z=qz+dz/l*r}}}
function moverHeroi(dt,camYaw){const h=heroi;
  if(h.veiculo&&!h.acao){const c=h.veiculo;h.x=c.x;h.z=c.z;h.y=c.y;h.yaw=c.yaw;return}
  if(h.acao>0){h.acao-=dt;
    if(h.tipoAcao==='entrar'){const c=h.alvo,[px,pz]=porta(c);const k=Math.min(1,dt*9);h.x+=(px-h.x)*k;h.z+=(pz-h.z)*k;h.yaw=c.yaw-Math.PI/2;h.anim=h.acao>.35?'interagir':'entrar';
      if(h.acao<=0){h.acao=0;h.veiculo=c;c.tipo='jogador';c.parado=0;c.rota=null;cars.splice(cars.indexOf(c),1);cars.unshift(c)}}
    else if(h.tipoAcao==='sair'){h.anim='entrar';if(h.acao<=0){h.acao=0;h.anim='andar'}}
    else{h.anim='interagir';if(h.acao<=0){h.acao=0;h.anim='andar'}}
    h.vel=0;h.vx=h.vz=0;animar(h,dt);return}
  if(h.sentado){h.anim='sentar';h.vel=0;if(Math.hypot(entrada.jx,entrada.jy)>.3||entrada.pular){h.sentado=null;h.anim='andar'}else{animar(h,dt);return}}
  // direção relativa à câmera
  const mag=Math.min(1,Math.hypot(entrada.jx,entrada.jy)),chao=chaoEm(h.x,h.z),noAr=h.y>chao+.08;
  let alvo=mag<.12?0:mag<.65?1.2+mag*1.8:entrada.correr?8:5;
  const antes=h.vel;h.vel+=clamp(alvo-h.vel,-(noAr?2:16)*dt,(noAr?2:11)*dt);if(antes>3&&alvo===0&&!noAr)h.parando=Math.max(h.parando||0,.45);
  let giro=0;if(mag>=.12){const quero=camYaw+Math.atan2(-entrada.jx,entrada.jy);const d=Math.atan2(Math.sin(quero-h.yaw),Math.cos(quero-h.yaw));giro=clamp(d,-11*dt,11*dt);h.yaw+=giro}
  h.inclinacao+=(clamp(-giro/Math.max(dt,1e-3)*h.vel*.004,-.22,.22)-h.inclinacao)*Math.min(1,dt*8);
  h.vx=Math.sin(h.yaw)*h.vel;h.vz=Math.cos(h.yaw)*h.vel;
  const ax=h.x,az=h.z;h.x+=h.vx*dt;h.z+=h.vz*dt;afastar(h,.32);
  for(const c of cars)for(const[cx,cz]of circulos(c)){const dx=h.x-cx,dz=h.z-cz,l=Math.hypot(dx,dz),min=raio(c)+.28;if(l<min&&l>1e-4&&h.y<1.4){h.x=cx+dx/l*min;h.z=cz+dz/l*min}}
  h.x=clamp(h.x,-LIM+1.5,LIM-1.5);h.z=clamp(h.z,-LIM+1.5,LIM-1.5);
  // degrau alto demais funciona como parede
  if(chaoEm(h.x,h.z)>h.y+.45){h.x=ax;h.z=az;h.vel=0}
  // gravidade e pulo
  const novo=chaoEm(h.x,h.z);
  if(entrada.pular&&!noAr&&h.aterrissa<=0){h.vy=6.6;h.y+=.09;entrada.pular=0}
  if(h.y>novo+.08||h.vy<-2){h.vy-=19*dt;h.y+=h.vy*dt;if(h.y<=novo){if(h.vy<-4)h.aterrissa=.22;h.y=novo;h.vy=0}}
  else{if(h.vy>0){h.y+=h.vy*dt;h.vy-=19*dt}else{h.y+=(novo-h.y)*Math.min(1,dt*18);h.vy=0}}
  h.aterrissa-=dt;h.anim=h.y>novo+.12?(h.vy>0?'pular':'cair'):h.aterrissa>0?'aterrissar':'andar';
  animar(h,dt)}
const porta=c=>{const s=c.sp.larg/2+.55;return[c.x+Math.cos(c.yaw)*s,c.z-Math.sin(c.yaw)*s]};
// o que o botão AÇÃO faria agora
function acaoDisponivel(){const h=heroi;if(h.veiculo||h.acao||h.sentado)return null;
  let carro=null,md=3;for(const c of cars){const[px,pz]=porta(c),d=Math.min(Math.hypot(px-h.x,pz-h.z),Math.hypot(c.x-h.x,c.z-h.z)-c.sp.larg/2);if(d<md&&Math.hypot(c.vx,c.vz)<3){md=d;carro=c}}
  if(carro)return{rotulo:'ENTRAR',tipo:'entrar',alvo:carro};
  for(const b of balcoes)if(Math.hypot(b.x-h.x,b.z-h.z)<3)return{rotulo:'PEDIR',tipo:'balcao',alvo:b};
  for(const b of bancos)if(Math.hypot(b.x-h.x,b.z-h.z)<1.5)return{rotulo:'SENTAR',tipo:'sentar',alvo:b};
  for(const p of pedestres)if(Math.hypot(p.x-h.x,p.z-h.z)<2.2&&p.estado!=='caido')return{rotulo:'FALAR',tipo:'falar',alvo:p};
  return null}
function interagir(){const a=acaoDisponivel();if(!a)return false;const h=heroi;
  if(a.tipo==='entrar'){h.tipoAcao='entrar';h.acao=.75;h.alvo=a.alvo;a.alvo.parado=3}
  else if(a.tipo==='sentar'){h.sentado=a.alvo;h.x=a.alvo.x;h.z=a.alvo.z;h.yaw=a.alvo.yaw}
  else if(a.tipo==='balcao'){h.tipoAcao='balcao';h.acao=1.2;h.yaw=Math.PI;avisar('Pedido feito. Volte sempre!')}
  else{const p=a.alvo;h.tipoAcao='falar';h.acao=1;h.yaw=Math.atan2(p.x-h.x,p.z-h.z);p.estado='acenar';p.t=2.5;p.yaw=h.yaw+Math.PI;avisar(FALAS[Math.random()*FALAS.length|0])}
  return true}
const FALAS=['"Oi! Bonito dia, né?"','"Vai chover mais tarde, leva guarda-chuva."','"O lanche dali é ótimo."','"Cuidado ao atravessar!"','"Já subiu no mirante do parque?"'];
function sairDoVeiculo(){const h=heroi,c=h.veiculo;if(!c||h.acao||Math.hypot(c.vx,c.vz)>6){if(c&&!h.acao)avisar('Pare o veículo para sair');return false}
  let[px,pz]=porta(c);const t={x:px,z:pz,y:c.y};afastar(t,.32);
  if(Math.hypot(t.x-px,t.z-pz)>.3){t.x=c.x-Math.cos(c.yaw)*(c.sp.larg/2+.55);t.z=c.z+Math.sin(c.yaw)*(c.sp.larg/2+.55);afastar(t,.32)}
  Object.assign(h,{x:t.x,z:t.z,y:chaoEm(t.x,t.z),yaw:c.yaw,veiculo:null,tipoAcao:'sair',acao:.45,vel:0,vy:0,sentado:null});c.tipo='parado';c.derrapando=false;c.volante=0;return true}
