'use strict';
/* Lugares especiais (interiores, posto, mirante com escada, túnel) e objetos empurráveis */
const bancos=[],portas=[],balcoes=[],bombas=[],lugares=[],degraus=[],objetos=[];
function construirLugares(){
  const quadra=(i,j)=>quadras.find(q=>q.i===i&&q.j===j);
  const caixa=(l,x,y,z,sx,sy,sz,cor,mat=[.7,0,0,0])=>l.push(inst(x,y,z,sx,sy,sz,cor,mat));
  const parede=(q,x,z,sx,sz,cor)=>{caixa(q.base,x,2.1,z,sx,4.2,sz,cor,[.8,0,0,5]);colisor(x,z,sx,sz,4.2)};
  // interiores abertos ao público
  for(const q of quadras.filter(q=>q.tipo==='interior')){const{x,z}=q,w=18,d=14,nome=q.nome,cor=q.corInt;
    caixa(q.base,x,.03,z,q.w,.06,q.d,[.2,.19,.22],[.85,0,0,5]);caixa(q.base,x,.07,z,w,.03,d,[.25,.14,.08],[.85,0,0,0]);
    parede(q,x-w/2,z,.3,d,cor);parede(q,x+w/2,z,.3,d,cor);parede(q,x,z-d/2,w,.3,cor);
    for(const s of[-1,1])parede(q,x+s*(w/4+.9),z+d/2,w/2-1.8,.3,cor);
    caixa(q.base,x,3.7,z+d/2,3.6,1,.3,cor);caixa(q.base,x,4.4,z,w+.4,.4,d+.4,[.12,.1,.14]);caixa(q.base,x,11,z-1,w-2,13,d-3,cor,[.7,.1,0,1]);
    caixa(q.detalhe,x,4.7,z+d/2+.25,9,1.6,.15,[.015,.012,.025]);letreiro(q.detalhe,nome,x,4.7,z+d/2+.36,1,[1,.7,.25]);
    for(const a of[-4.5,4.5])caixa(q.base,x+a,4.15,z,2.4,.08,.6,[1,.85,.6],[.5,0,2.6,0]);
    portas.push({x,z:z+d/2+1,dx:x,dz:z+d/2-2});lugares.push({x,z,w,d,nome,tipo:'interior'});
    // balcão, mesas ou prateleiras
    caixa(q.base,x,.65,z-3.6,9,1.2,1,[.2,.09,.03],[.4,0,0,5]);colisor(x,z-3.6,9,1,1.3);balcoes.push({x,z:z-2.4,nome});
    if(nome==='LOJA'||nome==='FARMA')for(const a of[-6,6])for(const b of[-1,2.5]){caixa(q.base,x+a,1,z+b,3.5,2,.7,[.3,.3,.33]);colisor(x+a,z+b,3.5,.7,2);
      for(let k=0;k<6;k++)caixa(q.detalhe,x+a-1.4+k*.55,2.2,z+b,.4,.4,.4,[hash(k,a,1),hash(k,b,2),.4])}
    else for(const a of[-5.5,5.5])for(const b of[-.5,3.2]){caixa(q.base,x+a,.75,z+b,1.3,.1,1.3,[.35,.2,.08]);caixa(q.base,x+a,.37,z+b,.15,.75,.15,[.1,.1,.1]);colisor(x+a,z+b,1.1,1.1,.9);
      for(const s of[-1,1]){caixa(q.base,x+a+s*1.05,.45,z+b,.55,.1,.55,[.5,.05,.05]);caixa(q.base,x+a+s*1.3,.8,z+b,.1,.7,.55,[.5,.05,.05]);bancos.push({x:x+a+s*1.0,z:z+b,yaw:-s*Math.PI/2})}}}
  // posto de gasolina com oficina
  for(const q of quadras.filter(q=>q.tipo==='posto')){const{x,z}=q;
    caixa(q.base,x,.03,z,q.w,.06,q.d,[.09,.09,.1],[.6,0,0,2]);
    caixa(q.base,x,4.8,z,16,.6,10,[.75,.05,.03],[.4,.3,0,0]);caixa(q.base,x,4.45,z,15,.08,9,[1,.95,.85],[.5,0,1.3,0]);
    for(const a of[-7,7]){caixa(q.base,x+a,2.3,z,.5,4.6,.5,[.7,.7,.72],[.3,.8,0,0]);colisor(x+a,z,.5,.5,5)}
    for(const a of[-3,3]){caixa(q.base,x+a,.85,z,.8,1.7,1.4,[.8,.8,.82],[.3,.4,0,0]);caixa(q.detalhe,x+a,1.3,z,.84,.4,1,[.1,.9,.4],[.5,0,1.5,0]);colisor(x+a,z,.8,1.4,1.7);bombas.push({x:x+a,z})}
    letreiro(q.detalhe,'POSTO',x,4.8,z+5.1,1,[1,1,1]);lugares.push({x,z,w:16,d:10,nome:'POSTO',tipo:'posto'})}
  // mirante com escada (no parque)
  const p=quadra(1,-1);if(p){const x=p.x+5.2,z=p.z-12;degraus.push({x0:x-2,x1:x+2,z0:z+2,z1:z+8,h:2.4,n:12});degraus.push({x0:x-4,x1:x+4,z0:z-4,z1:z+2,h:2.4,n:0});
    for(let k=0;k<12;k++){const h=2.4*(12-k)/12;caixa(p.base,x,h/2,z+2+.25+k*.5,4,h,.5,[.35,.33,.36],[.8,0,0,5])}
    caixa(p.base,x,1.2,z-1,8,2.4,6,[.3,.28,.32],[.8,0,0,5]);
    for(const s of[-3.9,3.9])caixa(p.detalhe,x+s,3,z-1,.12,1.2,6,[.6,.3,1],[.4,0,1.5,0]);caixa(p.detalhe,x,3,z-3.9,8,1.2,.12,[.6,.3,1],[.4,0,1.5,0])}
  // túnel sobre um trecho de avenida
  const t=novaQuadra(0,4.5*PASSO);for(const s of[-1,1]){caixa(t.base,s*9.6,3,4.5*PASSO,1,6,30,[.25,.23,.28],[.8,0,0,5]);colisor(s*9.6,4.5*PASSO,1,30,6)}
  caixa(t.base,0,6.4,4.5*PASSO,20.4,1,30,[.2,.19,.23],[.8,0,0,5]);for(let k=-2;k<=2;k++)caixa(t.base,0,5.85,4.5*PASSO+k*6,8,.08,.5,[1,.75,.4],[.5,0,3,0]);
  lugares.push({x:0,z:4.5*PASSO,w:18,d:30,nome:'TÚNEL',tipo:'tunel'});
  // bancos de praça e das calçadas
  for(const q of quadras){if(q.tipo==='parque')for(const s of[-1,1])bancos.push({x:q.x+s*6,z:q.z,yaw:-s*Math.PI/2});
    else if(q.tipo==='predios'&&rnd()<.6){const bx=q.x+(rnd()-.5)*q.w*.4,bz=q.z-q.d/2+1.9;caixa(q.detalhe,bx,.5,bz,2.2,.12,.6,[.22,.1,.03]);caixa(q.detalhe,bx,.9,bz-.3,2.2,.6,.1,[.22,.1,.03]);bancos.push({x:bx,z:bz+.1,yaw:0})}}}
/* altura extra de escadas e plataformas */
function alturaDegraus(x,z){let h=0;for(const d of degraus)if(x>d.x0&&x<d.x1&&z>d.z0&&z<d.z1){const t=d.n?1-(z-d.z0)/(d.z1-d.z0):1;h=Math.max(h,d.n?Math.ceil(t*d.n)/d.n*d.h:d.h)}return h}

/* ---------- objetos com massas diferentes: cones, caixas, latões e bolas ---------- */
const TIPOS_OBJ={cone:{r:.25,h:.7,massa:.3,atrito:3,cor:[.8,.2,.01]},caixa:{r:.45,h:.8,massa:1,atrito:4.5,cor:[.3,.17,.06]},latao:{r:.4,h:1.05,massa:2,atrito:2.5,cor:[.04,.18,.3]},bola:{r:.3,h:.55,massa:.15,atrito:.5,cor:[.8,.8,.85]}};
function criarObjetos(){objetos.length=0;const nomes=Object.keys(TIPOS_OBJ);
  for(let k=0;k<40;k++){const q=quadras[(k*13+5)%100],tipo=nomes[k%4];if(!q||q.i===undefined)continue;objetos.push({tipo,x:q.x-q.w/2+1.3+(k%3),z:q.z+(hash(k,1,2)-.5)*q.d*.7,y:0,vx:0,vz:0,vy:0,giro:0})}
  [['cone',5.5,16],['cone',5.5,18],['caixa',11,6],['latao',11,9],['bola',10.5,12]].forEach(([tipo,x,z])=>objetos.push({tipo,x,z,y:0,vx:0,vz:0,vy:0,giro:0}))}
function empurrar(o,x,z,r,vx,vz,massa){const t=TIPOS_OBJ[o.tipo],dx=o.x-x,dz=o.z-z,l=Math.hypot(dx,dz),min=t.r+r;if(l>=min||o.y>2)return false;
  const nx=l>1e-4?dx/l:1,nz=l>1e-4?dz/l:0;o.x=x+nx*min;o.z=z+nz*min;const rv=(vx-o.vx)*nx+(vz-o.vz)*nz;
  if(rv>0){const k=1.5*massa/(massa+t.massa);o.vx+=nx*rv*k;o.vz+=nz*rv*k;if(rv>4)o.vy=Math.min(5,rv*.18/t.massa+1)}return true}
function moverObjetos(dt){for(const o of objetos){
  for(const c of cars)if(Math.abs(c.x-o.x)<5&&Math.abs(c.z-o.z)<5)for(const[cx,cz]of circulos(c))empurrar(o,cx,cz,raio(c),c.vx,c.vz,c.sp.massa*5);
  if(!heroi.veiculo&&Math.abs(heroi.x-o.x)<2&&Math.abs(heroi.z-o.z)<2)empurrar(o,heroi.x,heroi.z,.3,heroi.vx,heroi.vz,.8);
  const v=Math.hypot(o.vx,o.vz);if(v<.02&&o.y<=0){o.vx=o.vz=0;continue} // em repouso: não calcula
  const t=TIPOS_OBJ[o.tipo],f=Math.exp(-(o.y>0?.1:t.atrito)*dt);o.vx*=f;o.vz*=f;o.x+=o.vx*dt;o.z+=o.vz*dt;o.giro+=v*dt*2;
  o.vy-=20*dt;o.y+=o.vy*dt;if(o.y<0){o.y=0;o.vy=o.vy<-2?-o.vy*(o.tipo==='bola'?.7:.2):0}
  for(const[a,b,c,d]of colisoresPerto(o.x,o.z)){const qx=clamp(o.x,a,b),qz=clamp(o.z,c,d),dx=o.x-qx,dz=o.z-qz,l=Math.hypot(dx,dz);
    if(l<t.r&&l>1e-4){o.x=qx+dx/l*t.r;o.z=qz+dz/l*t.r;const vn=(o.vx*dx+o.vz*dz)/l;if(vn<0){o.vx-=dx/l*vn*1.5;o.vz-=dz/l*vn*1.5}}}}}
const malhasObj={};
function desenharObjetos(prog,eye){for(const o of objetos){if(Math.hypot(o.x-eye[0],o.z-eye[2])>80)continue;const t=TIPOS_OBJ[o.tipo];
  if(!malhasObj[o.tipo]){const c=t.cor,r=t.r,h=t.h,a=o.tipo==='cone'?[[0,r*1.3,r*1.3,c],[.06,r*1.3,r*1.3,c],[.07,r*.8,r*.8,c],[h,.03,.03,c]]:o.tipo==='bola'?[[0,.02,.02,c],[h*.15,r*.8,r*.8,c],[h*.5,r,r,c],[h*.85,r*.8,r*.8,c],[h,.02,.02,c]]:[[0,.02,.02,c],[.01,r,r,c],[h,r,r,c],[h+.01,.02,.02,c]];
    const d=solidoMalha(a);malhasObj[o.tipo]={...meshVAO(d,LAYOUT_CARRO),n:d.length/STRIDE}}
  const m=malhasObj[o.tipo];gl.uniformMatrix4fv(prog.u('uModel'),false,trs(o.x,o.y,o.z,0,o.giro,o.tipo==='cone'&&Math.hypot(o.vx,o.vz)>1?1.3:0));gl.bindVertexArray(m.vao);gl.drawArrays(gl.TRIANGLES,0,m.n)}}
