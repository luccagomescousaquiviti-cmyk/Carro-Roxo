'use strict';
/* Matemática, estado global e preferências salvas */
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
let semente=7;const rnd=()=>(semente=(semente*16807)%2147483647)/2147483647;
function hash(a,b,c){const s=Math.sin(a*12.9+b*78.2+c*37.7)*43758.5;return s-Math.floor(s)}
function mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function persp(f,a,n,far){const t=1/Math.tan(f/2);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(far+n)/(n-far),-1,0,0,2*far*n/(n-far),0])}
function ortho(h,n,f){return new Float32Array([1/h,0,0,0,0,1/h,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1])}
const norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function look(e,t){const z=norm([e[0]-t[0],e[1]-t[1],e[2]-t[2]]),x=norm(cross([0,1,0],z)),y=cross(z,x),d=a=>-(a[0]*e[0]+a[1]*e[1]+a[2]*e[2]);
  return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,d(x),d(y),d(z),1])}
function matModelo(x,y,z,yaw,pitch){const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  return new Float32Array([c,0,-s,0, s*sp,cp,c*sp,0, s*cp,-sp,c*cp,0, x,y,z,1])}

const guarda={ler(k,d){try{const v=localStorage.getItem('cr_'+k);return v===null?d:JSON.parse(v)}catch(e){return d}},
  gravar(k,v){try{localStorage.setItem('cr_'+k,JSON.stringify(v))}catch(e){}}};

const QUALIDADES={
  baixa:{escala:720,sombra:0,reflexo:false,brilho:false,volume:false,transito:6,pessoas:12},
  media:{escala:1100,sombra:1024,reflexo:true,brilho:true,volume:true,transito:10,pessoas:22},
  alta:{escala:1600,sombra:2048,reflexo:true,brilho:true,volume:true,transito:15,pessoas:34}};

const opcoes=Object.assign({qualidade:'media',distancia:220,volume:1,ambiente:1,fps:60,botao:1,opacidade:.85,sens:1,canhoto:false,chuvaAuto:true},guarda.ler('opcoes2',{}));
const salvarOpcoes=()=>guarda.gravar('opcoes2',opcoes);
