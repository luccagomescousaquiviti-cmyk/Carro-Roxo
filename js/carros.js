'use strict';
/* 20 carros originais: medidas, desempenho, motor (som) e geração da malha deformável */
const STRIDE=17; // posição3 normal3 cor3 material4 posiçãoOriginal3 dano1

// perfil da cabine: [base do parabrisa, frente do teto, fim do teto, base traseira] em fração do meio-comprimento
const ESTILOS={
  esportivo:{cab:[.30,-.02,-.34,-.70],nariz:.70,rabo:.95,afN:.16,afT:.06},
  super:    {cab:[.46,.04,-.20,-.78],nariz:.55,rabo:1.0,afN:.24,afT:.05},
  cupe:     {cab:[.34,.04,-.34,-.66],nariz:.80,rabo:.92,afN:.12,afT:.08},
  seda:     {cab:[.38,.12,-.34,-.62],nariz:.84,rabo:.94,afN:.09,afT:.08},
  hatch:    {cab:[.46,.18,-.76,-.96],nariz:.82,rabo:1.0,afN:.12,afT:.04},
  suv:      {cab:[.40,.22,-.82,-.96],nariz:.92,rabo:1.0,afN:.06,afT:.03},
  van:      {cab:[.80,.60,-.90,-.97],nariz:.90,rabo:1.0,afN:.08,afT:.02},
  picape:   {cab:[.40,.20,-.14,-.22],nariz:.92,rabo:1.0,afN:.06,afT:.02},
  classico: {cab:[.22,.04,-.36,-.56],nariz:.90,rabo:.80,afN:.10,afT:.18},
  moto:{cab:[0,0,0,0],nariz:1,rabo:1,afN:0,afT:0},
  conversivel:{cab:[.24,.02,-.30,-.50],nariz:.76,rabo:.94,afN:.14,afT:.10,aberto:true}};

function carro(nome,estilo,comp,larg,cintura,teto,roda,vao,cor,vmax,acel,ader,massa,som,extras){
  return{nome,estilo,comp,larg,cintura,teto,roda,vao,cor,vmax,acel,ader,massa,som:{base:som[0],onda:som[1],grave:som[2]},extras:extras||''}}
const CARROS=[
  carro('Carro Roxo','esportivo',4.4,2.00,.92,1.46,.42,.20,[.10,.012,.22],230,17,9.5,1.0,[55,'sawtooth',.5],'faixas aerofolio neon'),
  carro('Vespa V12','super',4.5,2.10,.80,1.16,.43,.14,[.55,.30,.00],300,21,10.5,1.0,[72,'sawtooth',.7],'aerofolio'),
  carro('Trovão 8','cupe',4.8,2.02,.96,1.44,.44,.22,[.45,.02,.02],240,18,8.0,1.2,[38,'square',.9],'faixas'),
  carro('Executivo S','seda',5.0,1.96,.98,1.52,.40,.24,[.015,.02,.03],210,12,9.0,1.3,[46,'triangle',.5],''),
  carro('Pipoca','hatch',3.5,1.70,.90,1.56,.34,.22,[.02,.35,.45],150,11,9.5,.75,[84,'square',.2],''),
  carro('Montanha 4x4','suv',4.7,2.10,1.18,2.00,.52,.42,[.04,.14,.06],170,12,8.0,1.6,[34,'sawtooth',.9],'bagageiro quebramato'),
  carro('Carga Leve','van',5.2,2.05,1.10,2.30,.42,.30,[.70,.70,.72],140,8,7.5,1.8,[40,'triangle',.7],''),
  carro('Touro','picape',5.4,2.14,1.14,1.92,.53,.40,[.10,.10,.12],175,13,7.5,1.9,[32,'square',1],'quebramato'),
  carro('Saudade 68','classico',4.9,1.94,.94,1.50,.40,.26,[.05,.30,.28],160,9,6.5,1.3,[44,'square',.6],'cromado'),
  carro('Brisa','conversivel',4.2,1.90,.86,1.28,.39,.18,[.65,.04,.20],200,14,9.0,.9,[66,'sawtooth',.4],''),
  carro('Táxi Girassol','seda',4.6,1.88,.96,1.52,.38,.24,[.80,.48,.00],180,11,9.0,1.2,[52,'triangle',.4],'taxi'),
  carro('Patrulha 7','seda',4.9,2.00,.98,1.52,.42,.24,[.02,.03,.08],250,17,9.5,1.3,[42,'sawtooth',.8],'sirene quebramato'),
  carro('Lâmina','super',4.7,2.16,.74,1.10,.42,.12,[.01,.01,.012],320,23,11,.95,[92,'sawtooth',.5],'aerofolio neon'),
  carro('Areia Brava','picape',4.6,2.18,1.16,1.90,.60,.55,[.80,.22,.01],180,14,7.0,1.4,[48,'square',.8],'bagageiro quebramato'),
  carro('Cápsula','hatch',3.0,1.66,.92,1.66,.32,.20,[.50,.65,.10],130,12,10,.65,[130,'sine',.1],''),
  carro('Rali Poeira','hatch',4.1,1.96,.96,1.50,.42,.30,[.02,.08,.55],220,19,8.5,.95,[78,'sawtooth',.6],'faixas aerofolio'),
  carro('Imperador','suv',5.3,2.18,1.20,2.04,.50,.34,[.16,.01,.03],190,12,8.5,2.0,[36,'triangle',1],'cromado'),
  carro('Cometa GT','cupe',4.5,2.04,.88,1.34,.42,.17,[.02,.22,.70],270,19,10,1.05,[63,'sawtooth',.6],'aerofolio faixas'),
  carro('Elétron','seda',4.6,1.98,.90,1.40,.41,.18,[.55,.60,.68],260,22,10.5,1.4,[180,'sine',0],'neon'),
  carro('Caminhoneta Vó','classico',4.4,1.90,1.02,1.76,.40,.32,[.35,.45,.55],120,7,6.5,1.4,[30,'square',.8],'bagageiro'),
  carro('Zumbido 600','moto',2.1,.75,.85,1.2,.34,.3,[.6,.02,.02],240,22,11,.35,[120,'sawtooth',.3],''),
  carro('Entrega 125','moto',1.9,.70,.80,1.15,.31,.3,[.02,.3,.5],110,11,10,.25,[150,'square',.2],'')];
const NCARROS=20; // os demais são motos

/* ---------- geometria ---------- */
function construirMalha(sp,det){
  const tris=[],H=sp.comp/2,W=sp.larg/2,E=ESTILOS[sp.estilo],paint=[sp.cor,[.22,.75,0,3]];
  const preto=[[.015,.015,.02],[.38,.5,0,3]],vidro=[[.04,.05,.09],[.05,.9,0,4]],cromo=[[.7,.7,.74],[.15,1,0,3]],branco=[[.8,.8,.86],[.22,.7,0,3]];
  const neonCor=sp.nome==='Elétron'?[.2,.8,1]:[.62,.35,1];
  const tem=x=>sp.extras.includes(x);
  const passo=det;
  const tri=(a,b,c,m)=>tris.push([a,b,c,m]);
  // quadrilátero subdividido (interpolação bilinear), para ter vértices para amassar
  function quad(a,b,c,d,m){const len=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
    const nu=Math.max(1,Math.ceil(Math.max(len(a,b),len(d,c))/passo)),nv=Math.max(1,Math.ceil(Math.max(len(a,d),len(b,c))/passo));
    const at=(u,v)=>[0,1,2].map(k=>{const p=a[k]+(b[k]-a[k])*u,q=d[k]+(c[k]-d[k])*u;return p+(q-p)*v});
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const p=at(i/nu,j/nv),q=at((i+1)/nu,j/nv),r=at((i+1)/nu,(j+1)/nv),s=at(i/nu,(j+1)/nv);tri(p,q,r,m);tri(p,r,s,m)}}
  function caixa(cx,cy,cz,sx,sy,sz,m){const x=[cx-sx/2,cx+sx/2],y=[cy-sy/2,cy+sy/2],z=[cz-sz/2,cz+sz/2],p=(i,j,k)=>[x[i],y[j],z[k]];
    quad(p(1,0,0),p(1,1,0),p(1,1,1),p(1,0,1),m);quad(p(0,0,1),p(0,1,1),p(0,1,0),p(0,0,0),m);
    quad(p(0,1,0),p(0,1,1),p(1,1,1),p(1,1,0),m);quad(p(0,0,1),p(0,0,0),p(1,0,0),p(1,0,1),m);
    quad(p(0,0,1),p(1,0,1),p(1,1,1),p(0,1,1),m);quad(p(1,0,0),p(0,0,0),p(0,1,0),p(1,1,0),m)}
  const suave=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
  const meiaL=z=>{const f=z/H;return W*(1-E.afN*suave((f-.55)/.45)-E.afT*suave((-f-.6)/.4))};
  const topo=z=>{const f=z/H;const base=sp.cintura;return base-(base-sp.vao)*((1-E.nariz)*suave((f-.3)/.7)+(1-E.rabo)*suave((-f-.4)/.6))};
  const eixo=sp.comp*.32;
  const fundo=z=>{let y=sp.vao;for(const c of[eixo,-eixo]){const d=Math.abs(z-c),r=sp.roda*1.18;if(d<r)y=Math.max(y,sp.roda+Math.sqrt(r*r-d*d))}return y};
  if(sp.estilo==='moto'){const r=sp.roda,v=sp.comp*.32;
    caixa(0,r+.18,0,.3,.34,v*1.2,preto);caixa(0,r+.45,.18,.36,.24,.6,paint);caixa(0,r+.42,-.38,.3,.12,.6,preto);caixa(0,r+.45,-.72,.26,.16,.3,paint);
    caixa(0,r+.45,v-.12,.34,.34,.28,paint);caixa(0,r+.78,v-.2,.7,.06,.06,cromo);for(const x of[-.14,.14]){caixa(x,r+.3,v-.07,.07,.75,.1,cromo);caixa(x,r+.06,-v*.6,.07,.09,v*.9,preto)}
    caixa(0,r+.55,v+.04,.22,.16,.05,[[.9,.92,1],[.2,0,3.2,3]]);caixa(0,r+.45,-.89,.18,.08,.05,[[1,.03,.06],[.2,0,2.4,3]]);caixa(.22,r,-.6,.11,.11,.8,cromo)
  }else{
  // corpo: seções transversais ao longo do comprimento
  const secao=z=>{const w=meiaL(z),t=topo(z),b=Math.min(fundo(z),t-.16),m=b+(t-b)*.55;
    return[[w*.90,b],[w,Math.min(b+.14,m)],[w*1.02,m],[w*.95,t-.07],[w*.80,t],[0,t+.04],[-w*.80,t],[-w*.95,t-.07],[-w*1.02,m],[-w,Math.min(b+.14,m)],[-w*.90,b]].map(p=>[p[0],p[1],z])};
  const nz=Math.ceil(sp.comp/passo);
  for(let i=0;i<nz;i++){const z0=-H+sp.comp*i/nz,z1=-H+sp.comp*(i+1)/nz,a=secao(z0),b=secao(z1);
    for(let k=0;k<a.length-1;k++)quad(a[k],a[k+1],b[k+1],b[k],(k===0||k===9)?preto:paint);
    quad(a[10],a[0],b[0],b[10],preto)}
  for(const z of[-H,H]){const s=secao(z);for(let k=0;k<5;k++){const a=s[k],b=s[k+1],c=s[9-k],d=s[10-k];
    if(z>0)quad(d,a,b,c,paint);else quad(a,d,c,b,paint)}}
  // cabine
  const [z1,z2,z3,z4]=E.cab.map(f=>f*H),T=sp.teto;
  const wb=z=>meiaL(z)*.88,wt=meiaL((z2+z3)/2)*(sp.estilo==='van'||sp.estilo==='suv'?.82:.72);
  if(!E.aberto){
    const corte=[z4,z3,z2,z1],alt=[topo(z4),T,T,topo(z1)];
    for(let s=0;s<3;s++){const za=corte[s],zb=corte[s+1],ha=alt[s],hb=alt[s+1];
      const la=ha>=T?wt:wb(za),lb=hb>=T?wt:wb(zb);
      for(const x of[1,-1]){const a=[x*wb(za),topo(za),za],b=[x*wb(zb),topo(zb),zb],c=[x*lb,hb,zb],d=[x*la,ha,za];
        if(x>0)quad(a,d,c,b,vidro);else quad(a,b,c,d,vidro)}
      quad([-la,ha,za],[-lb,hb,zb],[lb,hb,zb],[la,ha,za],s===1?paint:vidro)}
    // colunas
    const zm=(z2+z3)/2;for(const x of[1,-1]){quad([x*(wb(zm)+.012),topo(zm),zm-.06],[x*(wt+.012),T,zm-.06],[x*(wt+.012),T,zm+.06],[x*(wb(zm)+.012),topo(zm),zm+.06],paint)}
  }else{
    for(const x of[-1,1]){quad([x*wb(z1),topo(z1),z1],[x*wt,T,z2],[x*(wt-.08),T,z2],[x*(wb(z1)-.08),topo(z1),z1],preto);
      caixa(x*W*.42,sp.cintura+.14,z3,W*.5,.34,.2,preto)}
    quad([-wb(z1),topo(z1)+.02,z1],[-wt,T,z2],[wt,T,z2],[wb(z1),topo(z1)+.02,z1],vidro)}
  if(sp.estilo==='picape'){const zi=-H+.12,zf=z4-.1;
    for(const x of[-1,1])caixa(x*(W-.1),sp.cintura+.18,(zi+zf)/2,.14,.36,zf-zi,paint);
    caixa(0,sp.cintura+.18,zi,sp.larg-.2,.36,.12,paint);caixa(0,sp.cintura+.06,(zi+zf)/2,sp.larg-.34,.04,zf-zi,preto)}
  // acabamentos
  const yf=topo(H),yt=topo(-H);
  caixa(0,sp.vao+.1,H+.04,meiaL(H)*1.9,.2,.16,tem('cromado')?cromo:preto);
  caixa(0,sp.vao+.1,-H-.04,meiaL(-H)*1.9,.2,.16,tem('cromado')?cromo:preto);
  caixa(0,(sp.vao+yf)/2+.05,H+.012,meiaL(H)*.85,Math.max(.1,(yf-sp.vao)*.35),.03,tem('cromado')?cromo:preto);
  for(const x of[-1,1]){
    caixa(x*meiaL(H)*.68,yf-.11,H+.025,meiaL(H)*.42,.12,.05,[[.9,.92,1],[.2,0,3.2,3]]);
    caixa(x*meiaL(-H)*.66,yt-.11,-H-.025,meiaL(-H)*.46,.11,.05,[[1,.03,.06],[.2,0,2.4,3]]);
    caixa(x*(wb(z1)+.14),topo(z1)+.1,z1-.1,.22,.14,.22,paint);
    caixa(x*(W*1.02),sp.cintura*.8,(z2+z3)/2+.2,.04,.04,.24,cromo);
    if(tem('neon'))caixa(x*(W*1.01),sp.vao+.06,0,.05,.07,eixo*1.3,[neonCor,[.4,0,3.4,3]])}
  if(tem('faixas'))for(const x of[-.3,.3])for(const[a,b]of[[z1+.05,H-.02],[z3,z2],[-H+.02,Math.min(z4,-H+.6)]]){
    const n=Math.max(1,Math.ceil((b-a)/passo));for(let i=0;i<n;i++){const p=a+(b-a)*i/n,q=a+(b-a)*(i+1)/n,noTeto=a===z3;
      const ya=(noTeto?T:topo(p)+.04*(1-.3/(meiaL(p)*.8)))+.015,yb=(noTeto?T:topo(q)+.04*(1-.3/(meiaL(q)*.8)))+.015;
      quad([x-.1,ya,p],[x-.1,yb,q],[x+.1,yb,q],[x+.1,ya,p],branco)}}
  if(tem('aerofolio')){for(const x of[-1,1])caixa(x*W*.6,yt+.15,-H+.22,.08,.3,.14,preto);caixa(0,yt+.32,-H+.18,sp.larg*.96,.07,.4,preto)}
  if(tem('bagageiro')){for(const x of[-1,1])caixa(x*wt*.85,T+.14,(z2+z3)/2,.07,.07,z2-z3,preto);for(let i=0;i<3;i++)caixa(0,T+.18,z3+(z2-z3)*(i+.5)/3,wt*1.9,.05,.08,preto)}
  if(tem('quebramato')){for(const x of[-.5,0,.5])caixa(x*W,sp.vao+.3,H+.16,.08,.5,.08,cromo);caixa(0,sp.vao+.5,H+.16,W*1.3,.08,.08,cromo)}
  if(tem('taxi'))caixa(0,T+.13,(z2+z3)/2,.7,.2,.28,[[1,.85,.3],[.4,0,2,3]]);
  if(tem('sirene')){caixa(-.3,T+.1,(z2+z3)/2,.5,.13,.24,[[1,.02,.02],[.3,0,3,3]]);caixa(.3,T+.1,(z2+z3)/2,.5,.13,.24,[[.03,.1,1],[.3,0,3,3]]);
    for(const x of[-1,1])caixa(x*(W*1.025),sp.cintura*.72,0,.02,.34,1.6,branco)}
  }
  // normais suaves (preservando quinas) e buffer final
  const faces=tris.map(t=>norm(cross([0,1,2].map(k=>t[1][k]-t[0][k]),[0,1,2].map(k=>t[2][k]-t[0][k]))));
  const chave=p=>Math.round(p[0]*200)+','+Math.round(p[1]*200)+','+Math.round(p[2]*200),mapa=new Map();
  tris.forEach((t,i)=>{for(let v=0;v<3;v++){const k=chave(t[v]);let l=mapa.get(k);if(!l)mapa.set(k,l=[]);l.push(i)}});
  const out=new Float32Array(tris.length*3*STRIDE);let o=0;
  tris.forEach((t,i)=>{const n=faces[i],m=t[3];for(let v=0;v<3;v++){const p=t[v];let x=0,y=0,z=0;
    for(const j of mapa.get(chave(p))){const q=faces[j];const d=q[0]*n[0]+q[1]*n[1]+q[2]*n[2];const s=tris[j][3]===m?d:-2;if(s>.6){x+=q[0];y+=q[1];z+=q[2]}}
    const l=Math.hypot(x,y,z)||1;out.set([p[0],p[1],p[2],x/l,y/l,z/l,...m[0],...m[1],p[0],p[1],p[2],0],o);o+=STRIDE}});
  return out}

// roda de raio 1, escalada por carro
function construirRoda(){const o=[],N=18,w=.42,R=1;
  const v=(p,n,c,m)=>o.push(...p,...n,...c,...m,...p,0),tri=(a,b,c,n,col,m)=>{v(a,n,col,m);v(b,n,col,m);v(c,n,col,m)};
  for(let i=0;i<N;i++){const a=i/N*6.2832,b=(i+1)/N*6.2832,P=(an,r,x)=>[x,Math.sin(an)*r,Math.cos(an)*r],nm=[0,Math.sin((a+b)/2),Math.cos((a+b)/2)];
    const pneu=[.012,.012,.014],borr=[.85,0,0,3];tri(P(a,R,-w),P(b,R,-w),P(b,R,w),nm,pneu,borr);tri(P(a,R,-w),P(b,R,w),P(a,R,w),nm,pneu,borr);
    for(const s of[-1,1]){const x=s*w,n=[s,0,0];tri(P(a,R,x),P(b,R,x),P(b,.68,x),n,pneu,borr);tri(P(a,R,x),P(b,.68,x),P(a,.68,x),n,pneu,borr);
      tri(P(a,.68,x),P(b,.68,x),P(b,.56,x*1.05),n,[.55,.55,.62],[.25,1,0,3]);tri(P(a,.68,x),P(b,.56,x*1.05),P(a,.56,x*1.05),n,[.55,.55,.62],[.25,1,0,3]);
      tri([x*.85,0,0],P(a,.56,x*1.05),P(b,.56,x*1.05),n,i%4<2?[.55,.55,.62]:[.04,.04,.05],[.25,1,0,3])}}
  return new Float32Array(o)}
