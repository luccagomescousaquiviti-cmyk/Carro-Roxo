'use strict';
/* Telas (menu e direção), controles por toque e laço principal */
const $=id=>document.getElementById(id);
let tela='menu',cars=[],jogador=null,vitrine=null,camYaw=0,anguloMenu=.7,arrastando=false,pausado=false;

/* ---------- menu ---------- */
function mostrarCarro(i){opcoes.carro=(i+CARROS.length)%CARROS.length;salvarOpcoes();
  if(vitrine){apagarMalha(vitrine.malha)}
  vitrine=criarCarro(opcoes.carro,0,0,0,'jogador');vitrine.y=.08;enviarCarro(vitrine);
  const s=vitrine.sp,a=vitrine.ajuste;$('nome').textContent=s.nome;$('numero').textContent=(opcoes.carro+1)+' de '+CARROS.length+' · '+s.estilo;
  $('barras').innerHTML=[['Velocidade',a.vmax/350],['Aceleração',s.acel/23],['Aderência',s.ader/11],['Peso',s.massa/2]].map(([n,v])=>`<div class="barra"><span>${n}</span><i style="width:${Math.round(v*130)}px"></i></div>`).join('')}
function ajustarTransito(){const n=QUALIDADES[opcoes.qualidade].transito;
  while(cars.length-1>n){const c=cars.pop();apagarMalha(c.malha);apagarMalha(c.longe)}
  while(cars.length-1<n){const c=criarCarro((cars.length*7+2)%CARROS.length,999,999,0,'transito');enviarCarro(c);cars.push(c);colocarNaRua(c,jogador.x,jogador.z)}}
function iniciar(){som.iniciar();
  for(const c of cars){apagarMalha(c.malha);apagarMalha(c.longe)}
  jogador=criarCarro(opcoes.carro,larguraRua(0)/4*-1,8,0,'jogador');enviarCarro(jogador);cars=[jogador];camYaw=0;skidN=0;skidI=0;last=null;
  ajustarTransito();tela='jogo';$('menu').hidden=true;$('jogoUI').hidden=false;$('painel').hidden=true}
function voltarMenu(){tela='menu';soltarTudo();$('menu').hidden=false;$('jogoUI').hidden=true;$('painel').hidden=true;mostrarCarro(opcoes.carro)}

/* ---------- configurações ---------- */
const carroAtual=()=>tela==='jogo'?jogador:vitrine;
function atualizarPainel(){const a=carroAtual().ajuste;$('vmax').value=a.vmax;$('grav').value=a.grav;
  $('vmaxTxt').textContent=a.vmax+' km/h';$('gravTxt').textContent=Number(a.grav).toFixed(2)+' g';$('dist').value=opcoes.distancia;$('distTxt').textContent=opcoes.distancia+' m';
  $('hora').textContent=opcoes.noite?'🌙 Noite':'☀ Dia';$('btSom').textContent=opcoes.som?'🔊 Som ligado':'🔇 Sem som';
  for(const b of $('quals').children)b.classList.toggle('sel',b.dataset.q===opcoes.qualidade)}
function mudarAjuste(k,v){const c=carroAtual();c.ajuste[k]=Number(v);guarda.gravar('carro'+c.idx,c.ajuste);atualizarPainel()}
function abrirPainel(){$('painel').hidden=false;atualizarPainel()}
$('vmax').oninput=e=>mudarAjuste('vmax',e.target.value);$('grav').oninput=e=>mudarAjuste('grav',e.target.value);
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>mudarAjuste('vmax',b.dataset.v));
document.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>mudarAjuste('grav',b.dataset.g));
$('padrao').onclick=()=>{const c=carroAtual();c.ajuste={vmax:c.sp.vmax,grav:1};guarda.gravar('carro'+c.idx,c.ajuste);atualizarPainel()};
document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{opcoes.qualidade=b.dataset.q;salvarOpcoes();redimensionar();if(tela==='jogo')ajustarTransito();atualizarPainel()});
$('dist').oninput=e=>{opcoes.distancia=Number(e.target.value);salvarOpcoes();atualizarPainel()};
$('hora').onclick=()=>{opcoes.noite=!opcoes.noite;salvarOpcoes();atualizarPainel()};
$('btSom').onclick=()=>{opcoes.som=!opcoes.som;salvarOpcoes();atualizarPainel()};
$('ant').onclick=()=>{mostrarCarro(opcoes.carro-1);if(!$('painel').hidden)atualizarPainel()};
$('prox').onclick=()=>{mostrarCarro(opcoes.carro+1);if(!$('painel').hidden)atualizarPainel()};
$('iniciar').onclick=iniciar;$('voltar').onclick=voltarMenu;$('cfg').onclick=abrirPainel;$('abrirOpc').onclick=abrirPainel;
$('fechar').onclick=()=>{$('painel').hidden=true;if(tela==='menu')mostrarCarro(opcoes.carro)};
$('fix').onclick=()=>{reparar(jogador);jogador.pitch=0};

/* ---------- controles por toque (vários dedos ao mesmo tempo) ---------- */
const toques={};
for(const id in controles){const el=$(id),s=toques[id]=new Set();
  const set=()=>{controles[id]=s.size?1:0;el.classList.toggle('on',s.size>0)};
  el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);s.add(e.pointerId);set()});
  for(const ev of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,e=>{s.delete(e.pointerId);set()})}
function soltarTudo(){for(const id in controles){toques[id].clear();controles[id]=0;$(id).classList.remove('on')}}
const TECLAS={ArrowLeft:'esq',ArrowRight:'dir',ArrowUp:'acel',ArrowDown:'re',' ':'drift'};
addEventListener('keydown',e=>{if(TECLAS[e.key])controles[TECLAS[e.key]]=1;if(e.key==='r'&&jogador)reparar(jogador)});
addEventListener('keyup',e=>{if(TECLAS[e.key])controles[TECLAS[e.key]]=0});
// arrastar no menu gira o carro
let ultimoX=0;cv.addEventListener('pointerdown',e=>{arrastando=true;ultimoX=e.clientX});
addEventListener('pointerup',()=>arrastando=false);addEventListener('pointermove',e=>{if(arrastando&&tela==='menu'){anguloMenu+=(e.clientX-ultimoX)*.012;ultimoX=e.clientX}});
aoBater=(c,v)=>{if(c===jogador)som.batida(v);else if(jogador&&Math.hypot(c.x-jogador.x,c.z-jogador.z)<30)som.batida(v*.3)};

/* ---------- laço principal ---------- */
function simular(dt){relogio+=dt;
  const vmax=Math.max(14,...cars.map(c=>Math.hypot(c.vx,c.vz))),n=Math.max(2,Math.ceil(vmax*dt/.45)); // passos curtos: não atravessa paredes
  for(let s=0;s<n;s++){const h=dt/n;for(const c of cars)moverCarro(c,h);for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++)colidirCarros(cars[i],cars[j])}
  marcarPneu(jogador);
  // mantém o trânsito em volta do jogador
  for(const c of cars)if(c!==jogador&&Math.hypot(c.x-jogador.x,c.z-jogador.z)>240){colocarNaRua(c,jogador.x,jogador.z);reparar(c)}
  let d=jogador.yaw-camYaw;d=Math.atan2(Math.sin(d),Math.cos(d));camYaw+=d*Math.min(1,dt*(controles.drift?2.5:5))}
function cameraJogo(){const p=jogador,fx=Math.sin(camYaw),fz=Math.cos(camYaw),dist=6.5+p.sp.comp*.55;
  let k=.05;while(k<1){const t=Math.min(1,k+.05),x=p.x-fx*dist*t,z=p.z-fz*dist*t;
    let bloq=false;for(const[a,b,c,d,h]of colisoresPerto(x,z))if(h>3&&b-a>2&&x>a-.6&&x<b+.6&&z>c-.6&&z<d+.6){bloq=true;break}if(bloq)break;k=t}
  return{eye:[p.x-fx*dist*k,p.y+2.4+p.sp.teto*.9+(1-k)*4,p.z-fz*dist*k],at:[p.x+fx*3,p.y+1,p.z+fz*3],alvo:p,lista:cars,isMenu:false}}
function cameraMenu(){const d=vitrine.sp.comp*1.45+1;
  return{eye:[Math.sin(anguloMenu)*d,2.5,Math.cos(anguloMenu)*d],at:[0,.55,0],alvo:vitrine,lista:[vitrine],isMenu:true}}
let anterior=performance.now();
function quadro(agora){const dt=Math.min(.05,Math.max(0,(agora-anterior)/1000));anterior=agora;requestAnimationFrame(quadro);if(pausado||document.hidden)return;
  if(tela==='menu'){if(!arrastando)anguloMenu+=dt*.35;desenhar(cameraMenu())}
  else{simular(dt);desenhar(cameraJogo());$('vel').textContent=Math.round(Math.hypot(jogador.vx,jogador.vz)*3.6);
    const D=jogador.danos,t=Object.entries(D).filter(e=>e[1]>0).map(([k,v])=>k+' '+Math.round(v*100)+'%');$('dano').textContent=t.length?'Dano: '+t.join(' · '):''}
  som.atualizar(tela==='jogo'?jogador:null,dt,tela==='jogo')}
document.addEventListener('visibilitychange',()=>{soltarTudo();if(som.ctx)document.hidden?som.ctx.suspend():som.ctx.resume()});
mostrarCarro(opcoes.carro);requestAnimationFrame(quadro);
window.jogo={get tela(){return tela},get jogador(){return jogador},get vitrine(){return vitrine},get cars(){return cars},controles,opcoes,estat,CARROS,colisores,simular,amassar,reparar,desenhar,cameraJogo,
  pausar:v=>pausado=v,voltarAoMenu:voltarMenu,gl};
