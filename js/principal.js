'use strict';
/* Telas, controles por toque, câmera em terceira pessoa, relógio, clima, mini-mapa e laço principal */
const $=id=>document.getElementById(id);
let tela='menu',cars=[],camYaw=0,camPitch=.22,zoom=1,arrastou=0,pausado=false,lugarAtual=null,congelado=false;
const ceu={hora:17,dia:1,sol:[.487,.721,.494],chuva:0,querChuva:0,proximoClima:90};
function atualizarCeu(dt){ceu.hora=(ceu.hora+dt/40)%24; // 1 hora do jogo = 40 s
  const a=(ceu.hora-6)/12*Math.PI,alt=Math.sin(a);ceu.dia=clamp(alt*3+.35,0,1);
  ceu.sol=ceu.dia>.05?norm([Math.cos(a)*.8,Math.max(.18,alt),.4]):norm([.4,.7,.35]);
  if(opcoes.chuvaAuto){ceu.proximoClima-=dt;if(ceu.proximoClima<0){ceu.querChuva=ceu.querChuva?0:1;ceu.proximoClima=ceu.querChuva?45:150}}
  ceu.chuva+=clamp(ceu.querChuva-ceu.chuva,-dt*.12,dt*.12)}
let tAviso=0;function avisar(t){$('aviso').textContent=t;tAviso=2.5}

/* ---------- mundo ---------- */
const VAGAS=[[0,10.5,10,0],[20,10.5,22,Math.PI],[18,-10.5,8,0],[3,-10.5,26,0],[1,10.5,-24,Math.PI],[4,-10.5,-34,0],[13,9,42,Math.PI],[15,-9,48,0],[20,10.5,30,0],[21,-10.5,32,0],[12,8,-46,Math.PI/2*0]];
function ajustarPopulacao(){const Q=QUALIDADES[opcoes.qualidade],n=()=>cars.filter(c=>c.tipo==='transito').length;
  while(n()>Q.transito){const i=cars.findIndex(c=>c.tipo==='transito'),[c]=cars.splice(i,1);apagarMalha(c.malha);apagarMalha(c.longe)}
  while(n()<Q.transito){const c=criarCarro((cars.length*7+2)%NCARROS,999,999,0,'transito');enviarCarro(c);cars.push(c);colocarNaRua(c,heroi.x,heroi.z)}
  popular(Q.pessoas)}
function iniciar(){som.iniciar();
  for(const c of cars){apagarMalha(c.malha);apagarMalha(c.longe)}cars=[];pedestres.length=0;skidN=0;skidI=0;last=null;
  Object.assign(heroi,{x:6.8,y:0,z:14,yaw:0,vx:0,vz:0,vy:0,vel:0,veiculo:null,acao:0,sentado:null,anim:'andar',pose:null});
  for(const[i,x,z,yaw]of VAGAS){const c=criarCarro(i,x,z,yaw,'parado');enviarCarro(c);cars.push(c)}
  criarObjetos();ajustarPopulacao();camYaw=0;tela='jogo';$('menu').hidden=true;$('jogoUI').hidden=false;$('painel').hidden=true;pausado=false}
function voltarMenu(){tela='menu';pausado=false;soltarTudo();$('menu').hidden=false;$('jogoUI').hidden=true;$('painel').hidden=true;
  Object.assign(heroi,{x:0,y:.08,z:0,yaw:0,veiculo:null,anim:'andar',vel:0,pose:null,acao:0,sentado:null})}

/* ---------- controles ---------- */
const toques={},botoes=['esq','dir','acel','re','drift','correr'];
for(const id of botoes){const el=$(id),s=toques[id]=new Set();
  const set=()=>{const v=s.size?1:0;if(id==='correr')entrada.correr=v;else controles[id]=v;el.classList.toggle('on',!!v)};
  el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);s.add(e.pointerId);set()});
  for(const ev of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,e=>{s.delete(e.pointerId);set()})}
const toque=(id,f)=>$(id).addEventListener('pointerdown',e=>{e.preventDefault();f()});
toque('pular',()=>{entrada.pular=1;setTimeout(()=>entrada.pular=0,180)});toque('acao',interagir);toque('sair',sairDoVeiculo);
toque('buzina',()=>{som.buzina();const c=heroi.veiculo;if(c)for(const p of pedestres)if(Math.hypot(p.x-c.x,p.z-c.z)<12&&p.estado==='andar'){p.estado='acenar';p.t=1.5}});
toque('fix',()=>{const c=heroi.veiculo;if(c){reparar(c);avisar('Veículo reparado')}});
let idJoy=null;const joy=$('joy'),pino=joy.firstElementChild;
function moverJoy(e){const r=joy.getBoundingClientRect(),R=r.width/2;let x=(e.clientX-r.left-R)/R,y=(e.clientY-r.top-R)/R;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}
  entrada.jx=x;entrada.jy=-y;pino.style.transform=`translate(${x*R*.8}px,${y*R*.8}px)`}
function soltarJoy(){idJoy=null;entrada.jx=entrada.jy=0;pino.style.transform=''}
joy.addEventListener('pointerdown',e=>{e.preventDefault();idJoy=e.pointerId;joy.setPointerCapture(e.pointerId);moverJoy(e)});
joy.addEventListener('pointermove',e=>{if(e.pointerId===idJoy)moverJoy(e)});
for(const ev of['pointerup','pointercancel','lostpointercapture'])joy.addEventListener(ev,e=>{if(e.pointerId===idJoy)soltarJoy()});
// arrastar gira a câmera; pinça ajusta a distância
const dedos=new Map();let pinca=0;const olhar=$('olhar');
olhar.addEventListener('pointerdown',e=>{olhar.setPointerCapture(e.pointerId);dedos.set(e.pointerId,[e.clientX,e.clientY]);pinca=0});
olhar.addEventListener('pointermove',e=>{const a=dedos.get(e.pointerId);if(!a)return;const dx=e.clientX-a[0],dy=e.clientY-a[1];dedos.set(e.pointerId,[e.clientX,e.clientY]);
  if(dedos.size===2){const[p,q]=[...dedos.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(pinca)zoom=clamp(zoom*pinca/d,.6,1.8);pinca=d}
  else{camYaw-=dx*.006*opcoes.sens;camPitch=clamp(camPitch+dy*.004*opcoes.sens,-.15,1.1);arrastou=2}});
for(const ev of['pointerup','pointercancel','lostpointercapture'])olhar.addEventListener(ev,e=>{dedos.delete(e.pointerId);pinca=0});
function soltarTudo(){for(const id of botoes){toques[id].clear();$(id).classList.remove('on')}for(const k in controles)controles[k]=0;entrada.correr=entrada.pular=0;soltarJoy();dedos.clear()}
const TECLAS={ArrowLeft:'esq',ArrowRight:'dir',ArrowUp:'acel',ArrowDown:'re',' ':'drift'};
function tecla(e,v){if(heroi.veiculo){if(TECLAS[e.key])controles[TECLAS[e.key]]=v}else{if(e.key==='ArrowUp')entrada.jy=v;if(e.key==='ArrowDown')entrada.jy=-v;if(e.key==='ArrowLeft')entrada.jx=-v;if(e.key==='ArrowRight')entrada.jx=v;if(e.key===' ')entrada.pular=v;if(e.key==='Shift')entrada.correr=v}
  if(v&&e.key==='e')heroi.veiculo?sairDoVeiculo():interagir()}
addEventListener('keydown',e=>tecla(e,1));addEventListener('keyup',e=>tecla(e,0));

/* ---------- pausa e configurações ---------- */
function aplicarOpcoes(){document.documentElement.style.setProperty('--t',opcoes.botao);document.documentElement.style.setProperty('--o',opcoes.opacidade);document.body.classList.toggle('canhoto',opcoes.canhoto);salvarOpcoes();
  for(const e of document.querySelectorAll('[data-o]'))e.value=opcoes[e.dataset.o];$('horario').value=ceu.hora;$('zoom').value=zoom;
  for(const b of $('quals').children)b.classList.toggle('sel',b.dataset.q===opcoes.qualidade);for(const b of $('fpss').children)b.classList.toggle('sel',+b.dataset.f===opcoes.fps);
  $('chuva').classList.toggle('sel',ceu.querChuva>0);$('chuvaAuto').classList.toggle('sel',opcoes.chuvaAuto);$('canhoto').classList.toggle('sel',opcoes.canhoto)}
document.querySelectorAll('[data-o]').forEach(e=>e.oninput=()=>{opcoes[e.dataset.o]=Number(e.value);aplicarOpcoes()});
document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{opcoes.qualidade=b.dataset.q;redimensionar();ajustarPopulacao();aplicarOpcoes()});
document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{opcoes.fps=+b.dataset.f;aplicarOpcoes()});
$('horario').oninput=e=>{ceu.hora=+e.target.value;atualizarCeu(0)};$('zoom').oninput=e=>zoom=+e.target.value;
$('chuva').onclick=()=>{opcoes.chuvaAuto=false;ceu.querChuva=ceu.querChuva?0:1;aplicarOpcoes()};
$('chuvaAuto').onclick=()=>{opcoes.chuvaAuto=!opcoes.chuvaAuto;aplicarOpcoes()};
$('canhoto').onclick=()=>{opcoes.canhoto=!opcoes.canhoto;aplicarOpcoes()};
$('pausa').onclick=()=>{soltarTudo();pausado=true;$('painel').hidden=false;aplicarOpcoes()};
$('fechar').onclick=()=>{pausado=false;$('painel').hidden=true};$('iniciar').onclick=iniciar;$('voltar').onclick=voltarMenu;
aoBater=(c,v)=>{if(c===heroi.veiculo)som.batida(v);else if(Math.hypot(c.x-heroi.x,c.z-heroi.z)<30)som.batida(v*.3)};

/* ---------- simulação ---------- */
function simular(dt){relogio+=dt;atualizarCeu(dt);
  if(!heroi.veiculo)for(const k in controles)controles[k]=0;
  const vmax=Math.max(14,...cars.map(c=>Math.hypot(c.vx,c.vz))),n=Math.max(2,Math.ceil(vmax*dt/.45));
  // física só perto do jogador
  const ativos=cars.filter(c=>c.tipo!=='parado'||Math.abs(c.x-heroi.x)+Math.abs(c.z-heroi.z)<90);
  for(let s=0;s<n;s++){const h=dt/n;for(const c of ativos)moverCarro(c,h);for(let i=0;i<ativos.length;i++)for(let j=i+1;j<ativos.length;j++)colidirCarros(ativos[i],ativos[j])}
  moverHeroi(dt,camYaw);moverPedestres(dt);moverObjetos(dt);atualizarPoeira(dt);
  const v=heroi.veiculo;if(v){marcarPneu(v);
    for(const b of bombas)if(Math.hypot(v.x-b.x,v.z-b.z)<4&&Math.hypot(v.vx,v.vz)<1&&Object.values(v.danos).some(x=>x>0)){reparar(v);avisar('Posto: veículo consertado')}}
  for(const c of cars)if(c.tipo==='transito'&&Math.hypot(c.x-heroi.x,c.z-heroi.z)>240){colocarNaRua(c,heroi.x,heroi.z);reparar(c)}
  lugarAtual=lugares.find(l=>Math.abs(heroi.x-l.x)<l.w/2&&Math.abs(heroi.z-l.z)<l.d/2)||null;
  arrastou-=dt;if(v&&arrastou<0&&Math.hypot(v.vx,v.vz)>2){const d=Math.atan2(Math.sin(v.yaw-camYaw),Math.cos(v.yaw-camYaw));camYaw+=d*Math.min(1,dt*(controles.drift?2.5:4.5));camPitch+=(.2-camPitch)*Math.min(1,dt*2)}
  if((tAviso-=dt)<0)$('aviso').textContent=''}
let alvoCam=null,distCam=5;
function cameraJogo(dt=.016){const v=heroi.veiculo,p=v||heroi,dentro=lugarAtual&&lugarAtual.tipo==='interior';
  const at=[p.x,p.y+(v?1.2:1.55),p.z];if(!alvoCam||Math.hypot(alvoCam[0]-at[0],alvoCam[2]-at[2])>8)alvoCam=at.slice();else for(let i=0;i<3;i++)alvoCam[i]+=(at[i]-alvoCam[i])*Math.min(1,dt*14);
  const quer=(v?6+v.sp.comp*.55:dentro?2.6:4.6)*zoom,cp=Math.cos(camPitch),dir=[-Math.sin(camYaw)*cp,Math.sin(camPitch)+(v?.12:0),-Math.cos(camYaw)*cp];
  // não atravessa paredes: avança pelo raio até encontrar um obstáculo
  let d=.5;while(d<quer){const t=Math.min(quer,d+.25),x=alvoCam[0]+dir[0]*t,y=alvoCam[1]+dir[1]*t,z=alvoCam[2]+dir[2]*t;let bloq=false;
    for(const[a,b,c,e,h]of colisoresPerto(x,z))if(h>1.7&&y<h+.3&&b-a>.8&&x>a-.3&&x<b+.3&&z>c-.3&&z<e+.3){bloq=true;break}if(bloq)break;d=t}
  distCam+=(d-distCam)*(d<distCam?1:Math.min(1,dt*4));
  let ey=Math.max(.35,alvoCam[1]+dir[1]*distCam);if(dentro)ey=Math.min(ey,3.9);
  return{eye:[alvoCam[0]+dir[0]*distCam,ey,alvoCam[2]+dir[2]*distCam],at:alvoCam,alvo:p,lista:cars,isMenu:false}}
const cameraMenu=()=>({eye:[Math.sin(camYaw)*4,1.7,Math.cos(camYaw)*4],at:[0,1,0],alvo:heroi,lista:[],isMenu:true});

/* ---------- mini-mapa ---------- */
const mapa=$('mapa').getContext('2d');
function desenharMapa(){const p=heroi.veiculo||heroi,m=mapa,E=1.25;m.setTransform(1,0,0,1,0,0);m.clearRect(0,0,200,200);
  m.translate(100,100);m.rotate(camYaw);m.scale(-E,-E);m.translate(-p.x,-p.z);
  m.strokeStyle='#6b6880';for(let i=-NRUAS;i<=NRUAS;i++){m.lineWidth=larguraRua(i)*.8;m.beginPath();m.moveTo(i*PASSO,-LIM);m.lineTo(i*PASSO,LIM);m.moveTo(-LIM,i*PASSO);m.lineTo(LIM,i*PASSO);m.stroke()}
  for(const q of quadras)if(q.tipo==='parque'){m.fillStyle='#2f6b3f';m.fillRect(q.x-q.w/2,q.z-q.d/2,q.w,q.d)}
  for(const l of lugares){m.fillStyle=l.tipo==='posto'?'#ef4444':l.tipo==='tunel'?'#3f3d4f':'#f59e0b';m.fillRect(l.x-l.w/2,l.z-l.d/2,l.w,l.d)}
  const ponto=(x,z,r,c)=>{m.fillStyle=c;m.beginPath();m.arc(x,z,r,0,7);m.fill()};
  for(const c of cars)if(c!==heroi.veiculo)ponto(c.x,c.z,2.2,c.tipo==='parado'?'#60a5fa':'#ddd');
  for(const n of pedestres)ponto(n.x,n.z,1.1,'#86efac');
  ponto(p.x,p.z,3.6,'#c084fc');m.strokeStyle='#fff';m.lineWidth=1.6;m.beginPath();m.moveTo(p.x,p.z);m.lineTo(p.x+Math.sin(p.yaw)*9,p.z+Math.cos(p.yaw)*9);m.stroke()}

/* ---------- laço principal ---------- */
let anterior=performance.now(),nq=0,fpsMedido=0;
function quadro(agora){requestAnimationFrame(quadro);if(congelado||document.hidden){anterior=agora;return}
  if(agora-anterior<1000/opcoes.fps-3)return;const dt=Math.min(.05,Math.max(0,(agora-anterior)/1000));anterior=agora;
  if(tela==='menu'){camYaw+=dt*.4;heroi.anim='andar';animar(heroi,dt);desenhar(cameraMenu())}
  else{if(!pausado)simular(dt);desenhar(cameraJogo(dt));
    const v=heroi.veiculo;$('ape').hidden=!!v;$('dirigindo').hidden=!v;$('velBox').hidden=!v;
    const a=acaoDisponivel();$('acao').hidden=!a;if(a)$('acao').textContent=a.rotulo;
    const h=ceu.hora|0;$('hora').textContent=String(h).padStart(2,'0')+':'+String((ceu.hora%1*60)|0).padStart(2,'0')+(ceu.chuva>.3?' 🌧':ceu.dia>.5?' ☀':' 🌙');
    if(v){$('vel').textContent=Math.round(Math.hypot(v.vx,v.vz)*3.6);const t=Object.entries(v.danos).filter(e=>e[1]>0).map(([k,x])=>k+' '+Math.round(x*100)+'%');$('dano').textContent=t.join(' · ')}
    if(++nq%3===0)desenharMapa()}
  som.atualizar(tela==='jogo'?heroi.veiculo:null,dt,tela==='jogo'&&!pausado)}
document.addEventListener('visibilitychange',()=>{soltarTudo();if(som.ctx)document.hidden?som.ctx.suspend():som.ctx.resume()});
atualizarCeu(0);aplicarOpcoes();voltarMenu();requestAnimationFrame(quadro);
window.jogo={get tela(){return tela},get cars(){return cars},get pausado(){return pausado},get lugar(){return lugarAtual},heroi,pedestres,objetos,entrada,controles,opcoes,estat,ceu,bancos,balcoes,quadras,
  simular,interagir,sairDoVeiculo,acaoDisponivel,amassar,reparar,desenhar,cameraJogo,congelar:v=>congelado=v,voltarAoMenu:voltarMenu,gl,
  olhar(y,p){camYaw=y;camPitch=p}};
