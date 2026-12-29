'use strict';
/* Renderização WebGL2: PBR, sombras, reflexo planar, instanciamento, LOD, luz volumétrica, brilho e cor */
const cv=document.getElementById('c');
const gl=cv.getContext('webgl2',{antialias:false,powerPreference:'high-performance'});
if(!gl){document.getElementById('err').textContent='Este celular não suporta WebGL2';throw new Error('sem WebGL2')}
const HDR=!!gl.getExtension('EXT_color_buffer_float');

/* ---------- shaders ---------- */
function prog(vs,fs){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);gl.shaderSource(h,'#version 300 es\nprecision highp float;\n'+s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));const u={};return{p,u:n=>u[n]!==undefined?u[n]:u[n]=gl.getUniformLocation(p,n)}}

const VOUT=`out vec3 vW,vN,vC,vL;out vec4 vM;out float vD;uniform mat4 uVP;`;
const vsInst=`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;
layout(location=6)in vec3 iPos;layout(location=7)in vec3 iSize;layout(location=8)in vec4 iCol;layout(location=9)in vec4 iMat;${VOUT}
uniform float uTime;void main(){float c=cos(iCol.a),s=sin(iCol.a);mat3 R=mat3(c,0,-s,0,1,0,s,0,c);
vec3 w=R*(aP*iSize)+iPos;if(iMat.w>7.5){w.x+=sin(uTime*1.7+iPos.x+iPos.z)*.12*(aP.y+.7);w.z+=cos(uTime*1.3+iPos.x)*.08*(aP.y+.7);}vW=w;vN=normalize(R*(aN/iSize));vC=iCol.rgb;vM=iMat;vD=0.;vL=aP*iSize;gl_Position=uVP*vec4(w,1);}`;
const vsMesh=`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in vec4 aM;layout(location=4)in vec3 aO;layout(location=5)in float aD;${VOUT}
uniform mat4 uModel;
void main(){vec4 w=uModel*vec4(aP,1);vW=w.xyz;vN=mat3(uModel)*aN;vC=aC;vM=aM;vD=aD;vL=aO;gl_Position=uVP*w;}`;
const fsScene=`in vec3 vW,vN,vC,vL;in vec4 vM;in float vD;out vec4 o;
uniform vec3 uEye,uFwd,uCar;uniform vec3 uLamp[8];uniform sampler2D uNoise,uRefl;uniform vec2 uRes;uniform float uIsRefl,uDay,uTime,uShadowOn,uReflOn,uGarage;uniform mat4 uSM;uniform highp sampler2DShadow uShadow;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
uniform vec3 uSun;uniform float uRain;
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 n=mix(vec3(.16,.07,.22),vec3(.012,.014,.05),pow(y,.45));vec3 dd=mix(vec3(.62,.72,.85),vec3(.12,.3,.68),pow(y,.6));
vec3 c=mix(n,dd,uDay);c+=mix(vec3(.55,.55,.8),vec3(1.,.9,.7)*2.,uDay)*pow(max(dot(d,uSun),0.),300.)*3.;return mix(c,vec3(dot(c,vec3(.3,.5,.2))),uRain*.7);}
float shadow(vec3 N){if(uShadowOn<.5)return 1.;vec4 p=uSM*vec4(vW+N*.12,1);vec3 q=p.xyz*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.)return 1.;
float s=0.,e=1./float(textureSize(uShadow,0).x);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)s+=texture(uShadow,vec3(q.xy+vec2(x,y)*e,q.z-.0015));return s/9.;}
float voro(vec2 p){vec2 i=floor(p),f=fract(p);float a=8.,b=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);
vec2 r=g+vec2(h2(i+g),h2(i+g+7.3))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
vec3 brdf(vec3 N,vec3 V,vec3 L,vec3 rad,vec3 alb,float rough,float metal){
vec3 H=normalize(V+L);float nl=max(dot(N,L),0.),nv=max(dot(N,V),.001),nh=max(dot(N,H),0.),vh=clamp(dot(V,H),0.,1.);
float a=rough*rough,a2=a*a;float dn=nh*nh*(a2-1.)+1.;float D=a2/(3.14159*dn*dn+1e-5);
float k=(rough+1.)*(rough+1.)/8.;float G=nl/(nl*(1.-k)+k)*nv/(nv*(1.-k)+k);
vec3 F0=mix(vec3(.04),alb,metal);vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
return ((1.-F)*(1.-metal)*alb+min(D*G*F/(4.*nl*nv+1e-4)*3.14159,vec3(6)))*rad*nl;}
void main(){
int t=int(vM.w+.5);vec3 alb=vC;float rough=vM.x,metal=vM.y,emis=vM.z;vec3 N=normalize(dot(vN,vN)>1e-8?vN:vec3(0,1,0));vec3 V=normalize(uEye-vW);float wet=0.;
if(t>=3&&vD>.03){vec3 f=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(f,V)<0.)f=-f;N=f;}
if(!gl_FrontFacing&&t>=3)N=-N;
// textura PBR: albedo, rugosidade e relevo
if(t==1||t==2||t==5||t==8){vec3 an=abs(N);vec2 uv=an.y>.5?vW.xz:(an.x>.5?vW.zy:vW.xy);float s=t==2?.16:.11;
vec4 n=texture(uNoise,uv*s);vec4 n2=texture(uNoise,uv*s*.13);alb*=.6+.8*n.r;rough*=.7+.6*n.g;
float e=1./256.;float hx=texture(uNoise,uv*s+vec2(e,0)).r-n.r,hy=texture(uNoise,uv*s+vec2(0,e)).r-n.r;
vec3 b=an.y>.5?vec3(hx,0,hy):(an.x>.5?vec3(0,hy,hx):vec3(hx,hy,0));N=normalize(N-b*2.2);
if(t==2){wet=max(smoothstep(.5,.68,n2.r)*(1.-uDay*.8),uRain*smoothstep(.25,.55,n2.r));
 rough=mix(rough,.08,wet);alb*=1.-wet*.5;N=normalize(mix(N,vec3(0,1,0),wet*.9));}}
vec3 glow=vec3(0);
if(t==6){float code=vM.z;float axis=floor(code/10.+.01),k=code-axis*10.;float f=mod(uTime+axis*8.,16.);float cur=f<6.?2.:(f<8.?1.:0.);
 float on=1.-step(.5,abs(cur-k));alb=vC*(.04+on*.5);emis=on*3.;}
if(t==7){emis*=1.-uDay;}
// janelas emissivas dos prédios
if(t==1&&abs(vN.y)<.5){vec2 uv=vec2(abs(vN.x)>.5?vW.z:vW.x,vW.y);vec2 g=uv/vec2(2.2,2.8),c=floor(g),f=fract(g);
float win=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.78)*step(3.,vW.y);float r=h2(c+floor(vL.xz*0.)+floor(vC.rg*97.));
if(win>0.){alb=vec3(.02);rough=.12;metal=.4;if(r>.62)glow=(r>.9?vec3(.5,.8,1.):r>.78?vec3(1,.75,.4):vec3(.75,.5,1.))*1.5*(1.-uDay);}}
if(t==3){float s=texture(uNoise,(vL.xz+vL.y)*.9).b;alb*=.85+.3*s;
 float scr=smoothstep(.62,.75,texture(uNoise,vec2(vL.x+vL.y,vL.z*.12)*1.7).a);alb=mix(alb,vec3(.34,.33,.36),clamp(vD*1.6,0.,1.)*scr);alb*=1.-clamp(vD,0.,1.)*.35;rough=mix(rough,.6,clamp(vD*1.4,0.,1.));}
float crack=0.;if(t==4&&vD>.04){vec2 p=(vL.xy+vL.zz*vec2(.7,.9))*7.;crack=1.-smoothstep(.02,.02+.09*clamp(vD,0.,1.),voro(p));
 rough=mix(rough,.7,crack);alb=mix(alb,vec3(.75,.8,.9),crack);metal*=1.-crack;glow+=vec3(.12,.13,.17)*crack;}
float sh=shadow(N);vec3 col=brdf(N,V,uSun,mix(vec3(.55,.6,.95),vec3(2.7,2.5,2.2),uDay),alb,rough,metal)*sh;
col+=alb*mix(mix(vec3(.045,.03,.06),vec3(.11,.11,.2),N.y*.5+.5),mix(vec3(.22,.2,.18),vec3(.42,.5,.66),N.y*.5+.5),uDay)*(1.-metal*.6)*(.75+.25*sh);
for(int i=0;i<8;i++){vec3 d=uLamp[i]-vW;float l=length(d);float at=clamp(1.-l/24.,0.,1.);if(at>0.)col+=brdf(N,V,d/l,mix(vec3(3.4,2.3,1.9),vec3(.5,.48,.62)*uGarage,max(uDay,uGarage))*at*at*max(1.-uDay,uGarage),alb,rough,metal);}
if(t<3&&uDay<.5&&uGarage<.5){vec3 d=uCar+vec3(0,.3,0)-vW;float l=length(d);float at=clamp(1.-l/7.,0.,1.);col+=alb*vec3(2.4,1.3,5.)*at*at*max(dot(N,d/l),.15);
 vec3 h=vW-(uCar+uFwd*2.);float hl=length(h);float spot=smoothstep(.82,.97,dot(h/hl,normalize(uFwd+vec3(0,-.12,0))));col+=brdf(N,V,-h/hl,vec3(2.6,2.4,2.8)*spot*clamp(1.-hl/34.,0.,1.),alb,rough,metal);}
vec3 R=reflect(-V,N);vec3 F0=mix(vec3(.04),alb,metal);vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*pow(clamp(1.-dot(N,V),0.,1.),5.);
vec3 env=mix(sky(R),mix(vec3(.09,.06,.13),vec3(.4,.42,.5),uDay),rough);if(t>=3&&R.y<.25){float b=step(.45+.4*h2(floor(vec2(atan(R.x,R.z)*9.,0.))),R.y*3.+.5);env=mix(mix(vec3(.04,.03,.07),vec3(.2,.2,.22),uDay),env,max(b,rough));}if(t>=3){env+=vec3(.5,.35,.9)*smoothstep(.93,1.,sin(R.x*7.)*sin(R.z*6.))*(1.-rough)*step(0.,R.y);}
col+=env*F*(t>=3?2.2:1.);
// reflexo planar no asfalto
if(t==2&&uIsRefl<.5&&uReflOn>.5){vec2 uv=gl_FragCoord.xy/uRes+N.xz*.018;float bl=(1.-wet)*.006;
vec3 r=(texture(uRefl,uv+vec2(bl,bl*2.)).rgb+texture(uRefl,uv-vec2(bl,bl*2.)).rgb+texture(uRefl,uv+vec2(0,bl*4.)).rgb)/3.;
float fr=.04+.96*pow(clamp(1.-V.y,0.,1.),4.);col+=r*mix(fr*.25+.02,fr*.7+.18,wet)*(1.-uDay*.6);}
col+=glow+vC*emis*(t==3?1.-smoothstep(.2,.6,vD):1.);
float fog=1.-exp(-pow(length(uEye-vW)*.0065,1.7));col=mix(col,mix(vec3(.09,.045,.14),vec3(.55,.65,.8),uDay),fog*(1.-uGarage));
o=vec4(${HDR?'col':'col/(1.+col*.35)'},1);}`;

const pInst=prog(vsInst,fsScene),pMesh=prog(vsMesh,fsScene);
const pSky=prog(`out vec2 v;void main(){vec2 p=vec2(gl_VertexID==1?3:-1,gl_VertexID==2?3:-1);v=p;gl_Position=vec4(p,.9999,1);}`,
`in vec2 v;out vec4 o;uniform vec3 uF,uR,uU;uniform float uDay,uRain;uniform vec3 uSun;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
void main(){vec3 d=normalize(uF+uR*v.x+uU*v.y);float y=max(d.y,0.);
vec3 n=mix(vec3(.16,.07,.22),vec3(.012,.014,.05),pow(y,.45));vec3 dd=mix(vec3(.62,.72,.85),vec3(.12,.3,.68),pow(y,.6));vec3 c=mix(n,dd,uDay);
c+=mix(vec3(.7,.7,1.),vec3(1.,.9,.7)*2.,uDay)*pow(max(dot(d,uSun),0.),900.)*6.*(1.-uRain);c=mix(c,vec3(dot(c,vec3(.3,.5,.2))),uRain*.8);vec2 g=floor(vec2(atan(d.x,d.z),d.y)*220.);c+=step(.996,h(g))*step(.06,d.y)*.7*(1.-uDay);o=vec4(c,1);}`);
const pDepthI=prog(`layout(location=0)in vec3 aP;layout(location=6)in vec3 iPos;layout(location=7)in vec3 iSize;layout(location=8)in vec4 iCol;uniform mat4 uVP;
void main(){float c=cos(iCol.a),s=sin(iCol.a);gl_Position=uVP*vec4(mat3(c,0,-s,0,1,0,s,0,c)*(aP*iSize)+iPos,1);}`,`void main(){}`);
const pDepthM=prog(`layout(location=0)in vec3 aP;uniform mat4 uVP,uModel;void main(){gl_Position=uVP*uModel*vec4(aP,1);}`,`void main(){}`);
// luz volumétrica (cones) e efeitos transparentes
const pFx=prog(`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;uniform mat4 uVP,uModel;out vec3 vW,vN;out vec4 vC;
void main(){vec4 w=uModel*vec4(aP,1);vW=w.xyz;vN=mat3(uModel)*aN;vC=aC;gl_Position=uVP*w;}`,
`in vec3 vW,vN;in vec4 vC;out vec4 o;uniform vec3 uEye;uniform float uMode;
void main(){if(uMode>.5){o=vC;return;}vec3 V=normalize(uEye-vW);float f=pow(abs(dot(normalize(vN),V)),2.5);
float near=smoothstep(1.5,9.,length(uEye-vW));o=vec4(vC.rgb*vC.a*f*near,1);}`);
const QUAD=`out vec2 v;void main(){vec2 p=vec2(gl_VertexID==1?3:-1,gl_VertexID==2?3:-1);v=p*.5+.5;gl_Position=vec4(p,0,1);}`;
const pBlur=prog(QUAD,`in vec2 v;out vec4 o;uniform sampler2D uT;uniform vec2 uD;uniform float uCut;
vec3 s(vec2 p){vec3 c=texture(uT,p).rgb;return max(c-uCut,0.);}
void main(){vec3 c=s(v)*.227;c+=(s(v+uD*1.385)+s(v-uD*1.385))*.316;c+=(s(v+uD*3.23)+s(v-uD*3.23))*.07;o=vec4(c,1);}`);
// correção de cor
const pFinal=prog(QUAD,`in vec2 v;out vec4 o;uniform sampler2D uT,uB,uZ;uniform float uBloom,uDay,uAO,uRays;uniform vec2 uSunUV;
float lin(vec2 p){float z=texture(uZ,p).r*2.-1.;return .6*600./(600.3-z*599.7);}
void main(){vec3 c=texture(uT,v).rgb+texture(uB,v).rgb*.85*uBloom;c*=mix(1.15,.78,uDay);
if(uAO>.5){float z=lin(v),oc=0.;vec2 px=1./vec2(textureSize(uZ,0));float R=clamp(60./z,3.,28.);for(int i=0;i<8;i++){float a=float(i)*2.39996+fract(sin(dot(v,vec2(91.3,47.1)))*437.)*6.28;vec2 o=vec2(cos(a),sin(a))*px*R*(.35+float(i)/10.);
 float d=z-.5*(lin(v+o)+lin(v-o));oc+=clamp(d*2.5,0.,1.)*clamp(1.-d/2.,0.,1.);}c*=1.-clamp(oc/8.*1.6,0.,.55)*clamp(1.-z/90.,0.,1.);}
if(uRays>0.){vec2 p=v,st=(uSunUV-v)/28.;float s=0.,w=1.;for(int i=0;i<28;i++){p+=st;if(texture(uZ,clamp(p,0.,1.)).r>.99999)s+=w*max(0.,1.-length((p-uSunUV)*vec2(2.,1.))*1.6);w*=.95;}c+=vec3(1.,.78,.45)*s*.045*uRays;}
c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.16);
c*=mix(mix(vec3(.93,.95,1.12),vec3(.98,1.,1.04),uDay),vec3(1.06,.99,.97),smoothstep(.1,.8,l));c=pow(clamp(c,0.,1.),vec3(1./2.2));
vec2 q=v-.5;c*=1.-dot(q,q)*.5;o=vec4(c,1);}`);


/* ---------- textura de ruído (gerada no aparelho) ---------- */
function noiseTex(){const S=256,d=new Uint8Array(S*S*4);for(let ch=0;ch<4;ch++){const acc=new Float32Array(S*S);
for(const[f,a]of[[8,.35],[32,.3],[64,.2],[128,.15]]){const g=Array.from({length:f*f},rnd);const st=S/f;
for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=x/st|0,j=y/st|0;let u=x/st-i,v=y/st-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
const at=(p,q)=>g[(q%f)*f+(p%f)];acc[y*S+x]+=a*((at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v)}}
for(let i=0;i<S*S;i++)d[i*4+ch]=acc[i]*255}
const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,S,S,0,gl.RGBA,gl.UNSIGNED_BYTE,d);gl.generateMipmap(gl.TEXTURE_2D);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);return t}
const noise=noiseTex();


/* ---------- geometria instanciada ---------- */
function boxTris(){const o=[];for(let a=0;a<3;a++)for(const s of[-1,1]){const n=[0,0,0];n[a]=s;const u=(a+1)%3,v=(a+2)%3;
const p=(i,j)=>{const q=[0,0,0];q[a]=s*.5;q[u]=i*.5;q[v]=j*.5;return q};let c=[p(-1,-1),p(1,-1),p(1,1),p(-1,-1),p(1,1),p(-1,1)];if(s<0)c=[c[0],c[2],c[1],c[3],c[5],c[4]];
for(const q of c)o.push(...q,...n)}return o}
function wedgeTris(){const o=[],t=(a,b,c)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...n);for(const p of[a,b,c])o.push(...p,n[0]/l,n[1]/l,n[2]/l)};
const A=[-.5,0,-.5],B=[.5,0,-.5],C=[.5,1,.5],D=[-.5,1,.5],E=[-.5,0,.5],F=[.5,0,.5];
t(A,C,B);t(A,D,C);t(E,F,C);t(E,C,D);t(A,E,D);t(B,C,F);return o}
function buffer(data,dinamico){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,dinamico?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);return b}
const vCaixa=buffer(new Float32Array(boxTris())),vCunha=buffer(new Float32Array(wedgeTris()));
function instanciar(vbuf,nv,lista){if(!lista.length)return null;const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbuf);
  for(const[l,off]of[[0,0],[1,12]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,24,off)}
  const ib=buffer(new Float32Array(lista.flat()));
  for(const[l,n,off]of[[6,3,0],[7,3,12],[8,4,24],[9,4,40]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,56,off);gl.vertexAttribDivisor(l,1)}
  return{vao,ib,n:nv,count:lista.length}}
function apagarMalha(m){if(!m)return;gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.buf)}
function meshVAO(data,layout,dynamic){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const buf=buffer(data,dynamic);const st=layout.reduce((a,l)=>a+l[1],0)*4;let off=0;
  for(const[l,n]of layout){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,st,off);off+=n*4}return{vao,buf}}
const LAYOUT_CARRO=[[0,3],[1,3],[2,3],[3,4],[4,3],[5,1]];
const dadosRoda=construirRoda(),roda={...meshVAO(dadosRoda,LAYOUT_CARRO),n:dadosRoda.length/STRIDE};
function enviarCarro(c){c.malha=meshVAO(c.dados,LAYOUT_CARRO,true);
  if(c.tipo==='transito'&&c.sp.estilo!=='moto'){const d=construirMalha(c.sp,1.2);c.longe={...meshVAO(d,LAYOUT_CARRO),n:d.length/STRIDE}}}

/* ---------- cidade e garagem na placa de vídeo ---------- */
const chao=instanciar(vCaixa,36,[inst(0,-.5,0,LIM*2+60,1,LIM*2+60,[.06,.06,.075],[.75,0,0,2])]);
function carregar(q){if(q.carregada)return;q.carregada=true;q.gBase=instanciar(vCaixa,36,q.base);q.gDet=instanciar(vCaixa,36,q.detalhe);q.gRamp=instanciar(vCunha,wedgeTris().length/6,q.rampas)}
function descarregar(q){if(!q.carregada)return;q.carregada=false;for(const k of['gBase','gDet','gRamp']){const m=q[k];if(m){gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.ib)}q[k]=null}}
// streaming: só as regiões próximas ficam na memória de vídeo
function transmitir(x,z){let n=0;for(const q of quadras){const d=Math.hypot(q.x-x,q.z-z);if(q.sempre||d<opcoes.distancia+40){if(!q.carregada&&n<6){carregar(q);n++}}else if(d>opcoes.distancia+110)descarregar(q)}}
const listaGaragem=[inst(0,-.5,0,60,1,60,[.05,.045,.07],[.25,.3,0,0]),inst(0,.04,0,8.4,.08,8.4,[.1,.08,.14],[.2,.6,0,0],.785),inst(0,.03,0,8.4,.08,8.4,[.1,.08,.14],[.2,.6,0,0])];
for(let i=-3;i<=3;i++)listaGaragem.push(inst(i*4.5,3,-12,.18,6,.18,i%2?[.15,.6,1]:[.6,.3,1],[.5,0,2.4,0]),inst(i*4.5+2.2,3,-12.5,4.4,6,.3,[.03,.025,.05],[.6,.2,0,0]));
const garagem=instanciar(vCaixa,36,listaGaragem);
function desenharInst(m){if(!m)return 0;gl.bindVertexArray(m.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,m.n,m.count);return 1}

/* ---------- marcas de pneu ---------- */
const MAXS=700,skid=meshVAO(new Float32Array(MAXS*60),[[0,3],[1,3],[2,4]],true);let skidI=0,skidN=0,last=null;
function marcarPneu(c){if(!c.derrapando||c.y>alturaChao(c.x,c.z)+.2){last=null;return}
  const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),e=c.sp.comp*.32,m=c.sp.larg/2-.1;
  const pts=[1,-1].map(s=>[c.x-fx*e+fz*s*m,c.z-fz*e-fx*s*m,c.y+.08]);
  if(last&&Math.hypot(pts[0][0]-last[0][0],pts[0][1]-last[0][1])<.4)return;
  if(last&&Math.hypot(pts[0][0]-last[0][0],pts[0][1]-last[0][1])<6)for(let k=0;k<2;k++){const a=last[k],b=pts[k],w=.15,q=[[a[0]-fz*w,a[2],a[1]+fx*w],[a[0]+fz*w,a[2],a[1]-fx*w],[b[0]+fz*w,b[2],b[1]-fx*w],[b[0]-fz*w,b[2],b[1]+fx*w]];
    const v=new Float32Array([0,1,2,0,2,3].flatMap(i=>[...q[i],0,1,0,.004,.002,.006,.75]));gl.bindBuffer(gl.ARRAY_BUFFER,skid.buf);gl.bufferSubData(gl.ARRAY_BUFFER,skidI*240,v);skidI=(skidI+1)%MAXS;skidN=Math.min(MAXS,skidN+1)}
  last=pts}

/* ---------- luz volumétrica (cones) ---------- */
function cone(o,a,b,r0,r1,col,al){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d),z=d.map(v=>v/l);let x=Math.abs(z[1])>.9?[1,0,0]:[z[2],0,-z[0]];
const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];const N=16;
const P=(c,r,i)=>{const t=i/N*6.2832,n=[0,1,2].map(k=>x[k]*Math.cos(t)+y[k]*Math.sin(t));return[[c[0]+n[0]*r,c[1]+n[1]*r,c[2]+n[2]*r],n]};
for(let i=0;i<N;i++){const q=[[P(a,r0,i),al],[P(a,r0,i+1),al],[P(b,r1,i+1),0],[P(b,r1,i),0]];for(const k of[0,1,2,0,2,3]){const[[p,n],aa]=q[k];o.push(...p,...n,...col,aa)}}}
const fxL=[[0,3],[1,3],[2,4]];
const conesPostes=[];for(const p of postes)cone(conesPostes,p,[p[0],.1,p[2]],.3,3,[1,.66,.5],.11);
const conesFarol=[];for(const x of[-.66,.66])cone(conesFarol,[x,.76,2.25],[x*1.5,.25,12],.12,1.5,[.7,.65,1],.13);
const POR_POSTE=16*6;
const vPostes={...meshVAO(new Float32Array(conesPostes),fxL)},vFarol={...meshVAO(new Float32Array(conesFarol),fxL),n:conesFarol.length/10};

/* ---------- alvos de desenho ---------- */
function target(w,h,depth){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
gl.texImage2D(gl.TEXTURE_2D,0,HDR?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,HDR?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
for(const[p,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,p,v);
const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);let d=null;
if(depth){d=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,d);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);for(const p of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0)}
return{f,t,d,w,h}}
let main,refl,b1,b2,sombra;
function alvoSombra(n){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,n,n,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  for(const[p,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE]])gl.texParameteri(gl.TEXTURE_2D,p,v);
  const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);return{f,t,n}}
function redimensionar(){const Q=QUALIDADES[opcoes.qualidade],s=Math.min(devicePixelRatio||1,Q.escala/Math.max(innerWidth,innerHeight));
  const w=Math.max(8,innerWidth*s|0),h=Math.max(8,innerHeight*s|0);
  for(const t of[main,refl,b1,b2,sombra])if(t){gl.deleteFramebuffer(t.f);gl.deleteTexture(t.t);if(t.d)gl.deleteTexture(t.d)}
  cv.width=w;cv.height=h;main=target(w,h,true);refl=target(w>>1,h>>1,true);b1=target(w>>2,h>>2);b2=target(w>>2,h>>2);sombra=alvoSombra(Q.sombra||4)}
addEventListener('resize',redimensionar);redimensionar();

/* ---------- desenho ---------- */
const lampU=new Float32Array(24),I=matModelo(0,0,0,0,0),estat={chamadas:0,quadrasPerto:0,quadrasLonge:0};
let matSombra=I;
function escala(m,sx,sy,sz){return mul(m,new Float32Array([sx,0,0,0,0,sy,0,0,0,0,sz,0,0,0,0,1]))}
function desenharCarros(prog,lista,eye,depth){
  for(const c of lista){const d=Math.hypot(c.x-eye[0],c.z-eye[2]);if(d>opcoes.distancia)continue;
    const rodas=matModelo(c.x,c.y,c.z,c.yaw,c.pitch),moto=c.sp.estilo==='moto',base=moto?mul(rodas,trs(0,0,0,0,0,c.rolo||0)):rodas,m=mul(base,trs(0,clamp(c.susp||0,-.12,.1),0,moto?0:clamp(c.mergulho||0,-.06,.06),0,moto?0:clamp(c.rolo||0,-.08,.08))),dano=c.danos.frente+c.danos.traseira+c.danos.esquerda+c.danos.direita;
    const usaLonge=c.longe&&d>70&&!dano,malha=usaLonge?c.longe:c.malha;
    gl.uniformMatrix4fv(prog.u('uModel'),false,m);gl.bindVertexArray(malha.vao);gl.drawArrays(gl.TRIANGLES,0,usaLonge?c.longe.n:c.n);estat.chamadas++;
    if(d>110||(depth&&d>60))continue;const r=c.sp.roda;
    gl.bindVertexArray(roda.vao);for(const x of moto?[0]:[-1,1])for(const z of[1,-1]){const st=z>0?c.volante*.45:0;
      gl.uniformMatrix4fv(prog.u('uModel'),false,escala(mul(base,matModelo(x*(c.sp.larg/2-r*.2),r,z*c.sp.comp*.32,st,c.giro%6.2832)),r,r,r));gl.drawArrays(gl.TRIANGLES,0,roda.n);estat.chamadas++}}}
// quadras visíveis: descarta as distantes e as que estão atrás da câmera; LOD = sem detalhes ao longe
function visiveis(eye,fwd){transmitir(eye[0],eye[2]);const l=[];for(const q of quadras){const dx=q.x-eye[0],dz=q.z-eye[2],d=Math.hypot(dx,dz);
    if(!q.sempre&&(d>opcoes.distancia+30||(d>45&&dx*fwd[0]+dz*fwd[2]<d*.25)))continue;l.push([q,d])}return l}
function cena(vp,cam,espelho){const{eye,lista,alvo,isMenu}=cam,fwd=[Math.sin(alvo.yaw),0,Math.cos(alvo.yaw)];
  for(const p of[pInst,pMesh]){gl.useProgram(p.p);gl.uniformMatrix4fv(p.u('uVP'),false,vp);gl.uniform3fv(p.u('uEye'),eye);gl.uniform3fv(p.u('uFwd'),fwd);
    gl.uniform3f(p.u('uCar'),alvo.x,alvo.sp?alvo.y:-999,alvo.z);gl.uniform3fv(p.u('uSun'),ceu.sol);gl.uniform1f(p.u('uRain'),isMenu?0:ceu.chuva);gl.uniform3fv(p.u('uLamp[0]'),lampU);gl.uniform1f(p.u('uIsRefl'),espelho);gl.uniform2f(p.u('uRes'),main.w,main.h);
    gl.uniform1f(p.u('uDay'),isMenu?0:ceu.dia);gl.uniform1f(p.u('uGarage'),isMenu?1:0);gl.uniform1f(p.u('uTime'),relogio);
    gl.uniform1f(p.u('uShadowOn'),QUALIDADES[opcoes.qualidade].sombra&&!isMenu?1:0);gl.uniformMatrix4fv(p.u('uSM'),false,matSombra);
    const comReflexo=QUALIDADES[opcoes.qualidade].reflexo;gl.uniform1f(p.u('uReflOn'),comReflexo?1:0);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,noise);gl.uniform1i(p.u('uNoise'),0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,espelho||!comReflexo?noise:refl.t);gl.uniform1i(p.u('uRefl'),1);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,sombra.t);gl.uniform1i(p.u('uShadow'),2)}
  gl.useProgram(pInst.p);
  if(isMenu){if(!espelho)estat.chamadas+=desenharInst(garagem)}
  else{if(!espelho)estat.chamadas+=desenharInst(chao);
    let perto=0,longe=0;for(const[q,d]of visiveis(eye,fwd)){estat.chamadas+=desenharInst(q.gBase)+desenharInst(q.gRamp);
      if(q.sempre||(d<Math.min(110,opcoes.distancia*.55)&&(!espelho||d<60))){estat.chamadas+=desenharInst(q.gDet);perto++}else longe++}
    if(!espelho){estat.quadrasPerto=perto;estat.quadrasLonge=longe}}
  gl.useProgram(pMesh.p);desenharCarros(pMesh,lista,eye,false);desenharExtras(pMesh,cam,espelho?1:0)}
function mapaDeSombra(cam){const a=cam.alvo,dir=ceu.sol,H=55,tx=2*H/sombra.n;
  const cx=Math.round(a.x/tx)*tx,cz=Math.round(a.z/tx)*tx;
  matSombra=mul(ortho(H,1,220),look([cx+dir[0]*100,dir[1]*100,cz+dir[2]*100],[cx,0,cz]));
  gl.bindFramebuffer(gl.FRAMEBUFFER,sombra.f);gl.viewport(0,0,sombra.n,sombra.n);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(pDepthI.p);gl.uniformMatrix4fv(pDepthI.u('uVP'),false,matSombra);
  for(const q of quadras)if(q.carregada&&(q.sempre||Math.hypot(q.x-a.x,q.z-a.z)<H+35)){desenharInst(q.gBase);desenharInst(q.gRamp);desenharInst(q.gDet)}
  gl.useProgram(pDepthM.p);gl.uniformMatrix4fv(pDepthM.u('uVP'),false,matSombra);desenharCarros(pDepthM,cam.lista,[a.x,0,a.z],true);desenharExtras(pDepthM,cam,2)}
// cam = {eye, at, alvo (carro), lista (carros), isMenu}
function desenhar(cam){
  const Q=QUALIDADES[opcoes.qualidade],{eye,at,alvo,lista,isMenu}=cam,dia=!isMenu&&ceu.dia>.5;estat.chamadas=0;
  if(isMenu){lampU.set([6,5,6, -6,5,5, 0,6,-6, 7,3,-2, -7,3,-2, 0,7,3, 3,2,7, -3,2,7])}
  else{const fx=Math.sin(alvo.yaw),fz=Math.cos(alvo.yaw);const p=postes.map(p=>[(p[0]-alvo.x-fx*10)**2+(p[2]-alvo.z-fz*10)**2,p]).sort((a,b)=>a[0]-b[0]);
    for(let i=0;i<8;i++)lampU.set(p[i][1],i*3)}
  for(const c of lista)if(c.sujo){gl.bindBuffer(gl.ARRAY_BUFFER,c.malha.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,c.dados);c.sujo=false}
  const asp=cv.width/cv.height,fov=1.05,proj=persp(fov,asp,.3,600),view=look(eye,at),vp=mul(proj,view);
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);gl.clearColor(.09,.045,.14,1);
  if(Q.sombra&&!isMenu)mapaDeSombra(cam);
  // 1) reflexo planar: cena espelhada no chão
  if(Q.reflexo){gl.bindFramebuffer(gl.FRAMEBUFFER,refl.f);gl.viewport(0,0,refl.w,refl.h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    cena(mul(vp,new Float32Array([1,0,0,0,0,-1,0,0,0,0,1,0,0,0,0,1])),cam,1)}
  // 2) cena principal
  gl.bindFramebuffer(gl.FRAMEBUFFER,main.f);gl.viewport(0,0,main.w,main.h);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.depthMask(false);gl.disable(gl.DEPTH_TEST);gl.useProgram(pSky.p);const t=Math.tan(fov/2);gl.uniform1f(pSky.u('uDay'),isMenu?0:ceu.dia);gl.uniform1f(pSky.u('uRain'),isMenu?0:ceu.chuva);gl.uniform3fv(pSky.u('uSun'),ceu.sol);
  gl.uniform3f(pSky.u('uF'),-view[2],-view[6],-view[10]);gl.uniform3f(pSky.u('uR'),view[0]*t*asp,view[4]*t*asp,view[8]*t*asp);gl.uniform3f(pSky.u('uU'),view[1]*t,view[5]*t,view[9]*t);
  gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
  cena(vp,cam,0);
  // marcas de pneu e luz volumétrica
  if(!isMenu){gl.useProgram(pFx.p);gl.uniformMatrix4fv(pFx.u('uVP'),false,vp);gl.uniform3fv(pFx.u('uEye'),eye);gl.enable(gl.BLEND);gl.depthMask(false);
    gl.uniformMatrix4fv(pFx.u('uModel'),false,I);
    if(skidN){gl.uniform1f(pFx.u('uMode'),1);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.bindVertexArray(skid.vao);gl.drawArrays(gl.TRIANGLES,0,skidN*6)}
    if(Q.volume&&!dia){gl.uniform1f(pFx.u('uMode'),0);gl.blendFunc(gl.ONE,gl.ONE);gl.bindVertexArray(vPostes.vao);
      for(let i=0;i<postes.length;i++)if(Math.hypot(postes[i][0]-eye[0],postes[i][2]-eye[2])<80)gl.drawArrays(gl.TRIANGLES,i*POR_POSTE,POR_POSTE);
      if(alvo.sp&&alvo.sp.estilo!=='moto'&&alvo.danos.frente<.6){gl.uniformMatrix4fv(pFx.u('uModel'),false,matModelo(alvo.x,alvo.y+alvo.sp.cintura-.92,alvo.z,alvo.yaw,alvo.pitch));gl.bindVertexArray(vFarol.vao);gl.drawArrays(gl.TRIANGLES,0,vFarol.n)}}}
  if(!isMenu){const n=montarParticulas(eye);if(n){gl.useProgram(pFx.p);gl.enable(gl.BLEND);gl.depthMask(false);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.uniformMatrix4fv(pFx.u('uModel'),false,I);gl.uniform1f(pFx.u('uMode'),1);
    gl.bindVertexArray(vPart.vao);gl.bindBuffer(gl.ARRAY_BUFFER,vPart.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,dadosPart,0,n*10);gl.drawArrays(gl.TRIANGLES,0,n)}}
  // 3) brilho (bloom) e correção de cor
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true);gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);
  if(Q.brilho){gl.useProgram(pBlur.p);gl.uniform1i(pBlur.u('uT'),0);
    let src=main;for(const[dst,dx,dy,cut]of[[b1,1/b1.w,0,HDR?(dia?2.2:1):.6],[b2,0,1/b1.h,0],[b1,2.5/b1.w,0,0],[b2,0,2.5/b1.h,0]]){
      gl.bindFramebuffer(gl.FRAMEBUFFER,dst.f);gl.viewport(0,0,dst.w,dst.h);gl.bindTexture(gl.TEXTURE_2D,src.t);gl.uniform2f(pBlur.u('uD'),dx,dy);gl.uniform1f(pBlur.u('uCut'),cut);gl.drawArrays(gl.TRIANGLES,0,3);src=dst}}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.useProgram(pFinal.p);
  gl.uniform1f(pFinal.u('uBloom'),Q.brilho?1:0);gl.uniform1f(pFinal.u('uDay'),isMenu?0:ceu.dia);
  gl.bindTexture(gl.TEXTURE_2D,main.t);gl.uniform1i(pFinal.u('uT'),0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,b2.t);gl.uniform1i(pFinal.u('uB'),1);
  const alta=opcoes.qualidade==='alta'&&!isMenu;gl.uniform1f(pFinal.u('uAO'),alta?1:0);
  const s=ceu.sol,cx=vp[0]*s[0]+vp[4]*s[1]+vp[8]*s[2],cy=vp[1]*s[0]+vp[5]*s[1]+vp[9]*s[2],cw=vp[3]*s[0]+vp[7]*s[1]+vp[11]*s[2];
  gl.uniform1f(pFinal.u('uRays'),alta&&cw>0?ceu.dia*(1-ceu.chuva):0);gl.uniform2f(pFinal.u('uSunUV'),cx/cw*.5+.5,cy/cw*.5+.5);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,main.d);gl.uniform1i(pFinal.u('uZ'),2);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindTexture(gl.TEXTURE_2D,null)}

/* ---------- pessoas e objetos ---------- */
function desenharExtras(prog,cam,passe){const{eye,isMenu}=cam;
  if(isMenu){desenharPessoa(prog,heroi);return}
  desenharObjetos(prog,passe===2?[heroi.x,0,heroi.z]:eye);
  const lim=passe===0?75:30;
  for(const p of pedestres)if(!p.oculto){const d=Math.hypot(p.x-eye[0],p.z-eye[2]);if(d<lim)desenharPessoa(prog,p,d>35)}
  const v=heroi.veiculo;
  if(!v)desenharPessoa(prog,heroi);
  else if(v.sp.estilo==='moto')desenharPessoa(prog,{roupa:0,x:v.x-Math.sin(v.yaw)*.2,z:v.z-Math.cos(v.yaw)*.2,y:v.y+.12,yaw:v.yaw,pose:poseAlvo({anim:'pilotar',tempo:0}),inclinacao:v.rolo||0})}
/* ---------- partículas: chuva, poeira e folhas ao vento ---------- */
const MAXP=900*6,dadosPart=new Float32Array(MAXP*10),vPart=meshVAO(dadosPart,[[0,3],[1,3],[2,4]],true),poeira=[];
function montarParticulas(eye){let n=0;
  const quad=(a,b,c,d,cor)=>{if(n+6>MAXP)return;for(const p of[a,b,c,a,c,d]){dadosPart.set([p[0],p[1],p[2],0,1,0,cor[0],cor[1],cor[2],cor[3]],n*10);n++}};
  const t=relogio,dentro=lugarAtual&&lugarAtual.tipo!=='posto';
  if(ceu.chuva>.02&&!dentro)for(let i=0;i<Math.floor(600*ceu.chuva);i++){const x=eye[0]+(hash(i,1,0)-.5)*30,z=eye[2]+(hash(i,2,0)-.5)*30,y=12-((t*14+hash(i,3,0)*12)%12);quad([x,y,z],[x+.02,y,z],[x+.08,y+.55,z],[x+.06,y+.55,z],[.55,.65,.85,.3])}
  // folhas: caem das árvores e são levadas pelo vento
  for(let i=0;i<50;i++){const x=((hash(i,4,0)*60+t*(1.5+hash(i,8,0))-eye[0])%60+60)%60-30+eye[0],z=eye[2]+(hash(i,5,0)-.5)*50+Math.sin(t+i)*1.5,y=Math.abs(Math.sin(t*.7+i*1.7))*2.2*hash(i,6,0)+.08,a=t*3+i;
    quad([x-.09*Math.cos(a),y,z-.09*Math.sin(a)],[x,y+.04,z+.07],[x+.09*Math.cos(a),y,z+.09*Math.sin(a)],[x,y-.02,z-.07],[.12,.2,.02,.9])}
  for(const p of poeira){const s=p.s,c=[.3,.24,.18,p.vida*.35];quad([p.x-s,p.y,p.z],[p.x,p.y+s,p.z],[p.x+s,p.y,p.z],[p.x,p.y-s,p.z],c);quad([p.x,p.y,p.z-s],[p.x,p.y+s,p.z],[p.x,p.y,p.z+s],[p.x,p.y-s,p.z],c)}
  return n}
function atualizarPoeira(dt){const v=heroi.veiculo;
  if(v&&v.derrapando&&v.y<.2&&ceu.chuva<.3&&poeira.length<60)poeira.push({x:v.x-Math.sin(v.yaw)*1.6+(Math.random()-.5),y:.3,z:v.z-Math.cos(v.yaw)*1.6+(Math.random()-.5),s:.2,vida:1});
  if(!v&&heroi.vel>6&&heroi.y<.1&&Math.random()<dt*14&&poeira.length<60)poeira.push({x:heroi.x,y:.1,z:heroi.z,s:.08,vida:.7});
  for(let i=poeira.length-1;i>=0;i--){const p=poeira[i];p.vida-=dt*1.2;p.s+=dt*.7;p.y+=dt*.4;p.x+=dt*.5;if(p.vida<=0)poeira.splice(i,1)}}
