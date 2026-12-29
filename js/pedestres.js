'use strict';
/* NPCs: caminham nas calçadas, atravessam no sinal, conversam, sentam, entram em lojas e reagem */
const pedestres=[];
// cantos do circuito de calçada de uma quadra
const canto=(q,k)=>[q.x+[-1,1,1,-1][k&3]*(q.w/2-.8),q.z+[-1,-1,1,1][k&3]*(q.d/2-.8)];
const quadraDe=(i,j)=>i>=-NRUAS&&i<NRUAS&&j>=-NRUAS&&j<NRUAS?quadras[(i+NRUAS)*NRUAS*2+(j+NRUAS)]:null;
function novoPedestre(p,cx,cz){
  const perto=quadras.filter(q=>q.i!==undefined&&Math.abs(q.x-cx)<80&&Math.abs(q.z-cz)<80);if(!perto.length)return;
  const q=perto[Math.random()*perto.length|0],k=Math.random()*4|0,[ax,az]=canto(q,k),[bx,bz]=canto(q,k+1),t=Math.random();
  Object.assign(p,{q,k:(k+1)&3,sentido:1,x:ax+(bx-ax)*t,z:az+(bz-az)*t,y:0,yaw:0,vel:0,anim:'andar',estado:'andar',t:3+Math.random()*9,passo:1.1+Math.random()*.9,oculto:false,par:null,banco:null,travado:0,pose:null});
  if(Math.random()<.2){const o=pedestres.find(o=>o!==p&&o.estado==='andar'&&o.q===q);if(o){o.estado=p.estado='conversar';p.x=o.x+.9;p.z=o.z;p.par=o;o.par=p;p.t=o.t=8+Math.random()*10}}}
function popular(n){pedestres.length=Math.min(pedestres.length,n);while(pedestres.length<n){const p={roupa:1+pedestres.length%7,escala:.92+Math.random()*.13,tempo:Math.random()*9};pedestres.push(p);novoPedestre(p,heroi.x,heroi.z)}}
function irPara(p,x,z,v,dt){const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);if(d<.45)return true;
  let quero=Math.atan2(dx,dz);
  // desvia de outras pessoas e objetos à frente
  for(const o of[...pedestres,heroi,...objetos]){if(o===p||o.oculto||o.veiculo)continue;const ox=o.x-p.x,oz=o.z-p.z,l=Math.hypot(ox,oz);if(l<1.3&&ox*Math.sin(quero)+oz*Math.cos(quero)>0){quero+=(ox*Math.cos(quero)-oz*Math.sin(quero)>0?-.9:.9);break}}
  p.yaw+=clamp(Math.atan2(Math.sin(quero-p.yaw),Math.cos(quero-p.yaw)),-6*dt,6*dt);p.vel+=clamp(v-p.vel,-8*dt,5*dt);
  p.x+=Math.sin(p.yaw)*p.vel*dt;p.z+=Math.cos(p.yaw)*p.vel*dt;return false}
function atualizarPedestre(p,dt){const h=heroi,dh=Math.hypot(h.x-p.x,h.z-p.z);
  if(Math.hypot(p.x-h.x,p.z-h.z)>110){novoPedestre(p,h.x,h.z);return}
  if(p.estado!=='caido'&&!p.oculto)for(const c of cars){const dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz),v=Math.hypot(c.vx,c.vz);if(d>14||v<2)continue;
    if(circulos(c).some(([x,z])=>Math.hypot(x-p.x,z-p.z)<raio(c)+.3)){p.estado='caido';p.t=3.5;p.x+=c.vx*.12;p.z+=c.vz*.12;p.par=null;som.grito();break}
    if(v>9&&(c.vx*dx+c.vz*dz)/(v*d)>.85&&p.estado!=='fugir'){p.estado='fugir';p.t=2.5;const s=c.vx*dz-c.vz*dx>0?1:-1;p.fx=p.x-c.vz/v*s*6;p.fz=p.z+c.vx/v*s*6;p.par=null}}
  p.t-=dt;
  if(p.estado==='caido'){p.anim='caido';p.vel=0;if(p.t<0){p.estado='fugir';p.t=4;p.fx=p.q.x;p.fz=p.q.z;[p.fx,p.fz]=canto(p.q,p.k)}}
  else if(p.estado==='fugir'){p.anim='andar';if(irPara(p,p.fx,p.fz,5.5,dt)||p.t<0){p.estado='andar';p.t=5}}
  else if(p.estado==='conversar'){p.anim='conversar';p.vel=0;if(p.par&&p.par.estado==='conversar'){p.yaw=Math.atan2(p.par.x-p.x,p.par.z-p.z);if(p.t<0){p.estado='andar';p.t=6}}else{p.estado='andar';p.t=4}}
  else if(p.estado==='parado'){p.anim='andar';p.vel=0;if(p.t<0){p.estado='andar';p.t=5+Math.random()*9}}
  else if(p.estado==='acenar'){p.anim='acenar';p.vel=0;if(p.t<0){p.estado='andar';p.t=6}}
  else if(p.estado==='banco'){const b=p.banco;if(irPara(p,b.x,b.z,p.passo,dt)){p.estado='sentado';p.t=8+Math.random()*14;p.x=b.x;p.z=b.z;p.yaw=b.yaw}else{p.anim='andar';if(p.t<0){p.estado='andar';p.t=5}}}
  else if(p.estado==='sentado'){p.anim='sentar';p.vel=0;if(p.t<0){p.estado='andar';p.t=10;p.banco=null}}
  else if(p.estado==='porta'){p.anim='andar';const d=p.porta;if(irPara(p,p.fase2?d.dx:d.x,p.fase2?d.dz:d.z,p.passo,dt)){if(!p.fase2)p.fase2=true;else{p.estado='dentro';p.oculto=false;p.t=6+Math.random()*8}}else if(p.t<0){p.estado='andar';p.t=5}}
  else if(p.estado==='dentro'){p.anim=p.t%4>2?'conversar':'andar';p.vel=0;if(p.t<0){p.estado='sair';p.t=10}}
  else if(p.estado==='sair'){p.anim='andar';if(irPara(p,p.porta.x,p.porta.z,p.passo,dt)||p.t<0){p.estado='andar';p.t=12;const[x,z]=canto(p.q,p.k);p.x+=(x-p.x)*.02}}
  else if(p.estado==='esperar'){p.anim='andar';p.vel=0;if(corSemaforo(p.eixo,relogio)!==2){p.estado='atravessar';p.t=20}}
  else if(p.estado==='atravessar'){p.anim='andar';if(irPara(p,p.fx,p.fz,2.2,dt)){p.q=p.nq;p.k=p.nk;p.estado='andar';p.t=10}else if(p.t<0)novoPedestre(p,h.x,h.z)}
  else{p.anim='andar';
    if(dh<1.7&&!h.veiculo){p.vel=0;p.anim=dh<1.1?'conversar':'andar';p.yaw+=Math.atan2(Math.sin(Math.atan2(h.x-p.x,h.z-p.z)-p.yaw),Math.cos(Math.atan2(h.x-p.x,h.z-p.z)-p.yaw))*Math.min(1,dt*4)}
    else{const[x,z]=canto(p.q,p.k);if(irPara(p,x,z,p.passo,dt)){ // chegou à esquina: segue ou atravessa a rua
        const atual=p.k;const viz=[[[-1,0],[0,-1]],[[1,0],[0,-1]],[[1,0],[0,1]],[[-1,0],[0,1]]][atual][Math.random()*2|0],nq=quadraDe(p.q.i+viz[0],p.q.j+viz[1]);
        if(nq&&Math.random()<.35){const nk=viz[0]?atual^1:3-atual;[p.fx,p.fz]=canto(nq,nk);p.nq=nq;p.nk=(nk+(p.sentido>0?1:3))&3;p.eixo=viz[0]?0:1;p.estado='esperar'}
        else p.k=(p.k+(p.sentido>0?1:3))&3}
      if(p.t<0){const r=Math.random();p.t=6+Math.random()*10;
        if(r<.18){p.estado='parado';p.t=3+Math.random()*5}
        else if(r<.45){const b=bancos.find(b=>Math.hypot(b.x-p.x,b.z-p.z)<14&&!pedestres.some(o=>o.banco===b));if(b){p.banco=b;p.estado='banco';p.t=14}}
        else if(r<.65){const d=portas.find(d=>Math.hypot(d.x-p.x,d.z-p.z)<22);if(d){p.porta=d;p.fase2=false;p.estado='porta';p.t=18}}
        else if(r<.75)p.sentido=-p.sentido}}}
  if(p.estado!=='sentado'&&p.estado!=='caido')afastar(p,.3);
  // preso em um obstáculo: muda o rumo
  p.travado=p.vel>.4&&Math.hypot(p.x-(p.ux||0),p.z-(p.uz||0))<p.vel*dt*.35?p.travado+dt:0;p.ux=p.x;p.uz=p.z;
  if(p.travado>1.5){p.travado=0;p.k=(p.k+2)&3;p.estado='andar';p.t=4}
  p.y=chaoEm(p.x,p.z);if(dh<70)animar(p,dt)}
let meio=0;
function moverPedestres(dt){meio^=1;pedestres.forEach((p,i)=>{const longe=Math.abs(p.x-heroi.x)+Math.abs(p.z-heroi.z)>70; // distantes: metade das atualizações
  if(!longe)atualizarPedestre(p,dt);else if(i%2===meio)atualizarPedestre(p,dt*2)})}
