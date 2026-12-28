'use strict';
/* Deformação real da malha: amassa a região atingida, na direção do impacto e conforme a força */
function amassar(c,px,py,pz,dx,dz,vel){
  if(vel<3.5||c.espera>0)return false;c.espera=.18;
  const k=clamp((vel-3)/25,.05,1),R=.75+k*.95,d=c.dados,r=c.original;
  for(let i=0;i<d.length;i+=STRIDE){const ox=r[i],oy=r[i+1],oz=r[i+2],dist=Math.hypot(ox-px,(oy-py)*.8,oz-pz);if(dist>R)continue;
    const f=(1-dist/R)**1.2,q=Math.round(ox*8),s=Math.round(oy*8),t=Math.round(oz*8),a=f*(.65+.7*hash(q,s,t))*(.14+k*.55);
    d[i]+=dx*a;d[i+2]+=dz*a;d[i+1]+=(hash(t,q,1)-.5)*a*.5;
    const tx=d[i]-ox,ty=d[i+1]-oy,tz=d[i+2]-oz,m=Math.hypot(tx,ty,tz);if(m>.65){const e=.65/m;d[i]=ox+tx*e;d[i+1]=oy+ty*e;d[i+2]=oz+tz*e}
    d[i+16]=Math.min(1,d[i+16]+f*(.3+k))}
  const lado=Math.abs(pz)/c.sp.comp>Math.abs(px)/c.sp.larg?(pz>0?'frente':'traseira'):(px>0?'esquerda':'direita');
  c.danos[lado]=Math.min(1,c.danos[lado]+k*.6);c.sujo=true;return true}
function reparar(c){c.dados.set(c.original);c.sujo=true;c.danos={frente:0,traseira:0,esquerda:0,direita:0}}
