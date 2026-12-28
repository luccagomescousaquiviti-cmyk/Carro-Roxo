'use strict';
const cv=document.getElementById('c');
const gl=cv.getContext('webgl2',{antialias:false,powerPreference:'high-performance'});
if(!gl){document.getElementById('err').textContent='Este celular não suporta WebGL2';throw 0}
const HDR=!!gl.getExtension('EXT_color_buffer_float');

/* ---------- matemática ---------- */
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
function mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function persp(f,a,n,far){const t=1/Math.tan(f/2);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(far+n)/(n-far),-1,0,0,2*far*n/(n-far),0])}
function look(e,t){let z=[e[0]-t[0],e[1]-t[1],e[2]-t[2]];const n=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};z=n(z);
const x=n([z[2],0,-z[0]]),y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];const d=(a)=>-(a[0]*e[0]+a[1]*e[1]+a[2]*e[2]);
return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,d(x),d(y),d(z),1])}
function model(x,y,z,yaw,pitch){const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
return new Float32Array([c,0,-s,0, s*sp,cp,c*sp,0, s*cp,-sp,c*cp,0, x,y,z,1])}

/* ---------- shaders ---------- */
function prog(vs,fs){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);gl.shaderSource(h,'#version 300 es\nprecision highp float;\n'+s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));const u={};return{p,u:n=>u[n]!==undefined?u[n]:u[n]=gl.getUniformLocation(p,n)}}

const VOUT=`out vec3 vW,vN,vC,vL;out vec4 vM;out float vD;uniform mat4 uVP;`;
const vsInst=`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;
layout(location=6)in vec3 iPos;layout(location=7)in vec3 iSize;layout(location=8)in vec4 iCol;layout(location=9)in vec4 iMat;${VOUT}
void main(){float c=cos(iCol.a),s=sin(iCol.a);mat3 R=mat3(c,0,-s,0,1,0,s,0,c);
vec3 w=R*(aP*iSize)+iPos;vW=w;vN=normalize(R*(aN/iSize));vC=iCol.rgb;vM=iMat;vD=0.;vL=aP*iSize;gl_Position=uVP*vec4(w,1);}`;
const vsMesh=`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in vec4 aM;layout(location=4)in vec3 aO;layout(location=5)in float aD;${VOUT}
uniform mat4 uModel;
void main(){vec4 w=uModel*vec4(aP,1);vW=w.xyz;vN=mat3(uModel)*aN;vC=aC;vM=aM;vD=aD;vL=aO;gl_Position=uVP*w;}`;
const fsScene=`in vec3 vW,vN,vC,vL;in vec4 vM;in float vD;out vec4 o;
uniform vec3 uEye,uFwd,uCar;uniform vec3 uLamp[8];uniform sampler2D uNoise,uRefl;uniform vec2 uRes;uniform float uIsRefl;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(vec3(.16,.07,.22),vec3(.012,.014,.05),pow(y,.45));
c+=vec3(.55,.55,.8)*pow(max(dot(d,normalize(vec3(.4,.55,.3))),0.),300.)*3.;return c;}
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
if(t==1||t==2||t==5){vec3 an=abs(N);vec2 uv=an.y>.5?vW.xz:(an.x>.5?vW.zy:vW.xy);float s=t==2?.16:.11;
vec4 n=texture(uNoise,uv*s);vec4 n2=texture(uNoise,uv*s*.13);alb*=.6+.8*n.r;rough*=.7+.6*n.g;
float e=1./256.;float hx=texture(uNoise,uv*s+vec2(e,0)).r-n.r,hy=texture(uNoise,uv*s+vec2(0,e)).r-n.r;
vec3 b=an.y>.5?vec3(hx,0,hy):(an.x>.5?vec3(0,hy,hx):vec3(hx,hy,0));N=normalize(N-b*2.2);
if(t==2){wet=smoothstep(.5,.68,n2.r);vec2 m=mod(vW.xz+22.,44.)-22.;
 float cx=step(abs(m.x),.14)*step(7.,abs(m.y))*step(.45,fract(vW.z/5.));float cz=step(abs(m.y),.14)*step(7.,abs(m.x))*step(.45,fract(vW.x/5.));
 float edge=step(abs(abs(m.x)-6.2),.1)*step(7.,abs(m.y))+step(abs(abs(m.y)-6.2),.1)*step(7.,abs(m.x));
 alb=mix(alb,vec3(.7,.55,.12),min(cx+cz,1.));alb=mix(alb,vec3(.55),min(edge,1.));rough=mix(rough,.08,wet);alb*=1.-wet*.5;N=normalize(mix(N,vec3(0,1,0),wet*.9));}}
vec3 glow=vec3(0);
// janelas emissivas dos prédios
if(t==1&&abs(vN.y)<.5){vec2 uv=vec2(abs(vN.x)>.5?vW.z:vW.x,vW.y);vec2 g=uv/vec2(2.2,2.8),c=floor(g),f=fract(g);
float win=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.78)*step(3.,vW.y);float r=h2(c+floor(vL.xz*0.)+floor(vC.rg*97.));
if(win>0.){alb=vec3(.02);rough=.12;metal=.4;if(r>.62)glow=(r>.9?vec3(.5,.8,1.):r>.78?vec3(1,.75,.4):vec3(.75,.5,1.))*1.5;}}
if(t==3){float s=texture(uNoise,(vL.xz+vL.y)*.9).b;alb*=.85+.3*s;
 float scr=smoothstep(.62,.75,texture(uNoise,vec2(vL.x+vL.y,vL.z*.12)*1.7).a);alb=mix(alb,vec3(.34,.33,.36),clamp(vD*1.6,0.,1.)*scr);alb*=1.-clamp(vD,0.,1.)*.35;rough=mix(rough,.6,clamp(vD*1.4,0.,1.));}
float crack=0.;if(t==4&&vD>.04){vec2 p=(vL.xy+vL.zz*vec2(.7,.9))*7.;crack=1.-smoothstep(.02,.02+.09*clamp(vD,0.,1.),voro(p));
 rough=mix(rough,.7,crack);alb=mix(alb,vec3(.75,.8,.9),crack);metal*=1.-crack;glow+=vec3(.12,.13,.17)*crack;}
vec3 col=brdf(N,V,normalize(vec3(.4,.55,.3)),vec3(.55,.6,.95),alb,rough,metal);
col+=alb*mix(vec3(.045,.03,.06),vec3(.11,.11,.2),N.y*.5+.5)*(1.-metal*.6);
for(int i=0;i<8;i++){vec3 d=uLamp[i]-vW;float l=length(d);float at=clamp(1.-l/24.,0.,1.);if(at>0.)col+=brdf(N,V,d/l,vec3(3.4,2.3,1.9)*at*at,alb,rough,metal);}
if(t<3){vec3 d=uCar+vec3(0,.3,0)-vW;float l=length(d);float at=clamp(1.-l/7.,0.,1.);col+=alb*vec3(2.4,1.3,5.)*at*at*max(dot(N,d/l),.15);
 vec3 h=vW-(uCar+uFwd*2.);float hl=length(h);float spot=smoothstep(.82,.97,dot(h/hl,normalize(uFwd+vec3(0,-.12,0))));col+=brdf(N,V,-h/hl,vec3(2.6,2.4,2.8)*spot*clamp(1.-hl/34.,0.,1.),alb,rough,metal);}
vec3 R=reflect(-V,N);vec3 F0=mix(vec3(.04),alb,metal);vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*pow(clamp(1.-dot(N,V),0.,1.),5.);
vec3 env=mix(sky(R),vec3(.09,.06,.13),rough);if(t>=3){env+=vec3(.5,.35,.9)*smoothstep(.93,1.,sin(R.x*7.)*sin(R.z*6.))*(1.-rough)*step(0.,R.y);}
col+=env*F*(t>=3?2.2:1.);
// reflexo planar no asfalto
if(t==2&&uIsRefl<.5){vec2 uv=gl_FragCoord.xy/uRes+N.xz*.018;float bl=(1.-wet)*.006;
vec3 r=(texture(uRefl,uv+vec2(bl,bl*2.)).rgb+texture(uRefl,uv-vec2(bl,bl*2.)).rgb+texture(uRefl,uv+vec2(0,bl*4.)).rgb)/3.;
float fr=.04+.96*pow(clamp(1.-V.y,0.,1.),4.);col+=r*mix(fr*.25+.02,fr*.7+.18,wet);}
col+=glow+vC*emis;
float fog=1.-exp(-pow(length(uEye-vW)*.0065,1.7));col=mix(col,vec3(.09,.045,.14),fog);
o=vec4(${HDR?'col':'col/(1.+col*.35)'},1);}`;

const pInst=prog(vsInst,fsScene),pMesh=prog(vsMesh,fsScene);
const pSky=prog(`out vec2 v;void main(){vec2 p=vec2(gl_VertexID==1?3:-1,gl_VertexID==2?3:-1);v=p;gl_Position=vec4(p,.9999,1);}`,
`in vec2 v;out vec4 o;uniform vec3 uF,uR,uU;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
void main(){vec3 d=normalize(uF+uR*v.x+uU*v.y);float y=max(d.y,0.);vec3 c=mix(vec3(.16,.07,.22),vec3(.012,.014,.05),pow(y,.45));
c+=vec3(.7,.7,1.)*pow(max(dot(d,normalize(vec3(.4,.55,.3))),0.),900.)*4.;vec2 g=floor(vec2(atan(d.x,d.z),d.y)*220.);c+=step(.996,h(g))*step(.06,d.y)*.7;o=vec4(c,1);}`);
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
const pFinal=prog(QUAD,`in vec2 v;out vec4 o;uniform sampler2D uT,uB;
void main(){vec3 c=texture(uT,v).rgb+texture(uB,v).rgb*.85;c*=1.15;
c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.16);
c*=mix(vec3(.93,.95,1.12),vec3(1.06,.99,.97),smoothstep(.1,.8,l));c=pow(clamp(c,0.,1.),vec3(1./2.2));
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
function instanced(verts,list){const vao=gl.createVertexArray();gl.bindVertexArray(vao);
let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
for(const[l,off]of[[0,0],[1,12]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,24,off)}
b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(list.flat()),gl.STATIC_DRAW);
for(const[l,n,off]of[[6,3,0],[7,3,12],[8,4,24],[9,4,40]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,56,off);gl.vertexAttribDivisor(l,1)}
return{vao,n:verts.length/6,count:list.length}}

/* ---------- cidade ---------- */
const boxes=[],wedges=[],colliders=[],ramps=[],lamps=[],LIM=150;
const inst=(x,y,z,sx,sy,sz,col,mat,yaw=0)=>[x,y,z,sx,sy,sz,...col,yaw,...mat];
function solid(x,z,sx,sz,h,col,mat){boxes.push(inst(x,h/2,z,sx,h,sz,col,mat));colliders.push([x-sx/2,x+sx/2,z-sz/2,z+sz/2])}
function ramp(x,z,yaw,w,len,h){ramps.push({x,z,c:Math.cos(yaw),s:Math.sin(yaw),w,len,h});wedges.push(inst(x,0,z,w,h,len,[.22,.2,.28],[.55,.3,0,5],yaw));
for(const sd of[-1,1]){const ox=Math.cos(yaw)*sd*(w/2-.15),oz=-Math.sin(yaw)*sd*(w/2-.15);
for(let i=0;i<8;i++){const t=(i+.5)/8-.5;boxes.push(inst(x+ox+Math.sin(yaw)*t*len,(t+.5)*h+.06,z+oz+Math.cos(yaw)*t*len,.18,.1,len/10,[.6,.3,1],[.5,0,2.2,0],yaw))}}}
boxes.push(inst(0,-.5,0,LIM*2+40,1,LIM*2+40,[.06,.06,.075],[.75,0,0,2]));
const open=new Set(['0,0','-2,1','1,-2','2,2']);
for(let i=-3;i<3;i++)for(let j=-3;j<3;j++){const x=i*44+22,z=j*44+22;
if(open.has(i+','+j)){ramp(x-7,z-4,0,7,10,2.8);ramp(x+7,z+4,Math.PI,7,10,2.8);continue}
boxes.push(inst(x,.03,z,30,.06,30,[.2,.19,.22],[.85,0,0,5]));
const two=rnd()<.6;for(const k of(two?[-1,1]:[0])){const h=9+rnd()*26,tone=.06+rnd()*.12;
const col=[tone*(.8+rnd()*.5),tone*.85,tone*(1+rnd()*.6)],w=two?11:24;solid(x+k*6.8,z,w,24,h,col,[.7,.1,0,1]);
boxes.push(inst(x+k*6.8,h+.2,z,w+.4,.4,24.4,rnd()<.5?[.55,.25,1]:[.15,.6,1],[.5,0,1.6,0]))}}
ramp(0,38,0,6,9,2.2);ramp(-44,-30,Math.PI,6,9,2.2);ramp(30,-44,Math.PI/2,6,9,2.2);ramp(-25,88,-Math.PI/2,6,9,2.6);ramp(88,20,0,6,12,3.4);
for(const s of[-1,1]){solid(s*LIM,0,2,LIM*2,1.4,[.3,.28,.34],[.7,0,0,5]);solid(0,s*LIM,LIM*2,2,1.4,[.3,.28,.34],[.7,0,0,5]);
boxes.push(inst(s*(LIM-1.05),1,0,.1,.2,LIM*2,[.6,.3,1],[.5,0,2,0]),inst(0,1,s*(LIM-1.05),LIM*2,.2,.1,[.6,.3,1],[.5,0,2,0]))}
for(let i=-3;i<=3;i++)for(let j=-3;j<3;j++)for(const[x,z,dx,dz]of[[i*44+7.6,j*44+22,-1,0],[j*44+22,i*44-7.6,0,1]]){
if(Math.abs(x)>146||Math.abs(z)>146)continue;solid(x,z,.3,.3,6,[.1,.1,.12],[.4,.8,0,0]);
boxes.push(inst(x+dx*.9,6,z+dz*.9,dx?2:.14,.14,dz?2:.14,[.1,.1,.12],[.4,.8,0,0]),inst(x+dx*1.7,5.85,z+dz*1.7,.6,.16,.6,[1,.75,.55],[.5,0,3.5,0]));
lamps.push([x+dx*1.7,5.6,z+dz*1.7])}
const gBox=instanced(boxTris(),boxes),gWedge=instanced(wedgeTris(),wedges);

/* ---------- malhas com cor (carros, cones) ---------- */
function meshVAO(data,layout,dynamic){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
gl.bufferData(gl.ARRAY_BUFFER,data,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);const st=layout.reduce((a,l)=>a+l[1],0)*4;let off=0;
for(const[l,n]of layout){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,st,off);off+=n*4}return{vao,buf}}
const CAR_L=[[0,3],[1,3],[2,3],[3,4],[4,3],[5,1]],STR=17;
// sh(p): deforma a caixa para dar formato ao carro
function part(out,c,s,col,mat,sh){const B=boxTris();for(let f=0;f<6;f++){const q=B.slice(f*36,f*36+36),n=q.slice(3,6);
const P=i=>q.slice(i*6,i*6+3),o=P(0),corners=[P(0),P(1),P(2),P(5)];
// cantos da face em ordem
const a=corners[0],b=corners[1],d=corners[2],e=corners[3];const len=(u,v)=>Math.hypot(...u.map((x,k)=>(v[k]-x)*s[k]));
const nu=Math.max(1,Math.ceil(len(a,b)/.22)),nv=Math.max(1,Math.ceil(len(a,e)/.22));
const at=(u,v)=>{let p=[0,1,2].map(k=>{const t=a[k]+(b[k]-a[k])*u,w=e[k]+(d[k]-e[k])*u;return t+(w-t)*v});let r=p.map((x,k)=>x*s[k]+c[k]);if(sh)r=sh(r,p);return r};
for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const Q=[at(i/nu,j/nv),at((i+1)/nu,j/nv),at((i+1)/nu,(j+1)/nv),at(i/nu,(j+1)/nv)];
const u=[0,1,2].map(k=>Q[2][k]-Q[0][k]),v=[0,1,2].map(k=>Q[3][k]-Q[1][k]);let m=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...m)||1;m=m.map(x=>x/l);
if(m[0]*n[0]+m[1]*n[1]+m[2]*n[2]<0)m=m.map(x=>-x);for(const k of[0,1,2,0,2,3])out.push(...Q[k],...m,...col,...mat,...Q[k],0)}}}
function carModel(paint,player){const o=[],pm=[.22,.75,0,3],blk=[.015,.015,.02],bm=[.35,.6,0,3],gm=[.05,.9,0,4],glass=[.05,.06,.11],white=[.8,.8,.86];
const nose=r=>{const t=clamp((r[2]-.8)/1.4,0,1);if(r[1]>.8)r[1]-=t*t*.22;const e=clamp((Math.abs(r[2])-1.6)/.65,0,1);r[0]*=1-e*e*.14;return r};
part(o,[0,.68,0],[2,.5,4.4],paint,pm,nose);
part(o,[0,.42,0],[2.06,.16,4.1],blk,bm,nose);
part(o,[0,.55,2.2],[1.86,.34,.22],blk,bm);part(o,[0,.58,-2.22],[1.9,.34,.2],blk,bm);
const cab=(r,p)=>{if(p[1]>0){r[0]*=.82;r[2]=p[2]>0?r[2]-.65:r[2]+.38}return r};
part(o,[0,1.17,-.3],[1.78,.5,2.35],glass,gm,cab);
part(o,[0,1.45,-.43],[1.5,.09,1.36],paint,pm);
for(const x of[-.3,.3]){part(o,[x,.945,1.42],[.2,.02,1.5],white,pm,nose);part(o,[x,1.505,-.43],[.2,.02,1.36],white,pm);part(o,[x,.945,-1.82],[.2,.02,.72],white,pm)}
for(const x of[-1,1]){part(o,[x*.99,.74,-.1],[.04,.09,2.1],blk,bm);part(o,[x*1.03,1.02,.55],[.22,.13,.24],blk,bm);
part(o,[x*.66,.76,2.215],[.46,.12,.06],[.9,.92,1],[.2,0,3.2,3]);part(o,[x*.64,.78,-2.24],[.55,.11,.05],[1,.03,.08],[.2,0,2.6,3]);
part(o,[x*.62,1.08,-2.02],[.1,.3,.16],blk,bm);
part(o,[x*1.04,.36,0],[.05,.07,2.1],[.62,.35,1],[.4,0,player?3.4:.6,3])}
part(o,[0,1.27,-2.06],[1.96,.08,.42],blk,bm);part(o,[0,1.3,-2.28],[1.96,.05,.03],[.62,.35,1],[.4,0,player?2.6:.4,3]);
return new Float32Array(o)}
function wheelModel(){const o=[],N=18,R=.42,w=.18;const v=(p,n,c,m)=>o.push(...p,...n,...c,...m,...p,0);
const tri=(a,b,c,n,col,m)=>{v(a,n,col,m);v(b,n,col,m);v(c,n,col,m)};
for(let i=0;i<N;i++){const a=i/N*6.2832,b=(i+1)/N*6.2832,P=(an,r,x)=>[x,Math.sin(an)*r,Math.cos(an)*r];const nm=[0,Math.sin((a+b)/2),Math.cos((a+b)/2)];
tri(P(a,R,-w),P(b,R,-w),P(b,R,w),nm,[.012,.012,.014],[.85,0,0,3]);tri(P(a,R,-w),P(b,R,w),P(a,R,w),nm,[.012,.012,.014],[.85,0,0,3]);
for(const s of[-1,1]){const x=s*w,n=[s,0,0];tri(P(a,R,x),P(b,R,x),P(b,.3,x),n,[.015,.015,.018],[.8,0,0,3]);tri(P(a,R,x),P(b,.3,x),P(a,.3,x),n,[.015,.015,.018],[.8,0,0,3]);
tri(P(a,.3,x),P(b,.3,x),P(b,.23,x*1.04),n,[.62,.35,1],[.3,0,1.3,3]);tri(P(a,.3,x),P(b,.23,x*1.04),P(a,.23,x*1.04),n,[.62,.35,1],[.3,0,1.3,3]);
tri([x*.9,0,0],P(a,.23,x*1.04),P(b,.23,x*1.04),n,i%4<2?[.55,.55,.62]:[.04,.04,.05],[.25,1,0,3])}}
return new Float32Array(o)}
const wheelData=wheelModel(),wheel={...meshVAO(wheelData,CAR_L),n:wheelData.length/STR};

/* ---------- carros ---------- */
function makeCar(x,z,yaw,paint,type){const rest=carModel(paint,type==='p'),data=rest.slice();
return{x,z,y:0,yaw,vx:0,vz:0,vy:0,pitch:0,steer:0,spin:0,type,rest,data,dirty:false,cool:0,n:data.length/STR,...meshVAO(data,CAR_L,true)}}
const player=makeCar(0,6,0,[.09,.012,.2],'p');
const cars=[player,
makeCar(3,22,0,[.5,.5,.55],'s'),makeCar(-3,62,Math.PI,[.02,.2,.35],'s'),makeCar(22,3,Math.PI/2,[.4,.03,.05],'s'),
makeCar(20,26,.6,[.45,.28,.02],'s'),makeCar(-66,66,1.2,[.03,.25,.12],'s'),
makeCar(-41,0,0,[.35,.35,.4],'t'),makeCar(47,-80,0,[.3,.02,.1],'t'),makeCar(-85,41,Math.PI/2,[.03,.06,.3],'t')];
function hash(a,b,c){const s=Math.sin(a*12.9+b*78.2+c*37.7)*43758.5;return s-Math.floor(s)}
// amassa a parte que bateu
function dent(car,px,py,pz,dx,dz,speed){if(speed<3.5||car.cool>0)return;car.cool=.18;
const k=clamp((speed-3)/22,.05,1),R=.75+k*.85,d=car.data,r=car.rest;
for(let i=0;i<d.length;i+=STR){const ox=r[i],oy=r[i+1],oz=r[i+2];const dist=Math.hypot(ox-px,(oy-py)*.8,oz-pz);if(dist>R)continue;
const f=(1-dist/R)**1.3,n=.65+.7*hash(Math.round(ox*8),Math.round(oy*8),Math.round(oz*8));const a=f*n*(.12+k*.5);
d[i]+=dx*a;d[i+2]+=dz*a;d[i+1]+=(hash(Math.round(oz*7),Math.round(ox*7),1)-.5)*a*.45;
const tx=d[i]-ox,ty=d[i+1]-oy,tz=d[i+2]-oz,m=Math.hypot(tx,ty,tz);if(m>.6){const s=.6/m;d[i]=ox+tx*s;d[i+1]=oy+ty*s;d[i+2]=oz+tz*s}
d[i+16]=Math.min(1,d[i+16]+f*(.3+k))}
car.dirty=true}
function repair(){player.data.set(player.rest);player.dirty=true;if(Math.abs(player.pitch)>1)player.pitch=0}
// converte ponto/direção do mundo para o carro
const toLocal=(c,x,z)=>{const co=Math.cos(c.yaw),s=Math.sin(c.yaw);return[x*co-z*s,x*s+z*co]};
const circles=c=>{const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);return[1.35,0,-1.35].map(o=>[c.x+fx*o,c.z+fz*o])};
const RAD=1.05;
function groundAt(x,z){let h=0;for(const r of ramps){const dx=x-r.x,dz=z-r.z;const lx=dx*r.c-dz*r.s,lz=dx*r.s+dz*r.c;
if(Math.abs(lx)<r.w/2&&Math.abs(lz)<r.len/2)h=Math.max(h,(lz/r.len+.5)*r.h)}return h}
// nx,nz aponta para fora do obstáculo
function hit(c,px,pz,nx,nz,depth){c.x+=nx*depth;c.z+=nz*depth;const vn=c.vx*nx+c.vz*nz;if(vn<0){
const[lx,lz]=toLocal(c,px-c.x,pz-c.z),[dx,dz]=toLocal(c,nx,nz);dent(c,clamp(lx,-1.05,1.05),.75,clamp(lz,-2.3,2.3),dx,dz,-vn);
c.vx-=nx*vn*1.3;c.vz-=nz*vn*1.3;c.yaw+=clamp(lz*dx-lx*dz,-2,2)*-vn*.004}}
function collide(c){for(const[cx,cz]of circles(c)){
for(const[a,b,d,e]of colliders){if(cx<a-RAD||cx>b+RAD||cz<d-RAD||cz>e+RAD)continue;if(c.y>6.2)continue;
const qx=clamp(cx,a,b),qz=clamp(cz,d,e);let dx=cx-qx,dz=cz-qz,l=Math.hypot(dx,dz);
if(l>=RAD)continue;if(l<1e-4){dx=c.x-(a+b)/2;dz=c.z-(d+e)/2;l=Math.hypot(dx,dz)||1;hit(c,qx,qz,dx/l,dz/l,.3)}else hit(c,qx,qz,dx/l,dz/l,RAD-l)}
// laterais e parte alta das rampas
for(const r of ramps){const dx=cx-r.x,dz=cz-r.z;const lx=dx*r.c-dz*r.s,lz=dx*r.s+dz*r.c;const hw=r.w/2,hl=r.len/2;
if(Math.abs(lx)>hw+.6||Math.abs(lz)>hl+.6)continue;const top=(clamp(lz,-hl,hl)/r.len+.5)*r.h;if(c.y>top-.7)continue;
const px=hw+.6-Math.abs(lx),pz=hl+.6-lz;let nx,nz,dep;if(px<pz){nx=Math.sign(lx)*r.c;nz=-Math.sign(lx)*r.s;dep=px}else{nx=r.s;nz=r.c;dep=pz}hit(c,cx-nx*RAD,cz-nz*RAD,nx,nz,dep)}}}
function carCar(a,b){if(Math.hypot(a.x-b.x,a.z-b.z)>6||Math.abs(a.y-b.y)>1.4)return;
for(const[ax,az]of circles(a))for(const[bx,bz]of circles(b)){let dx=ax-bx,dz=az-bz;const l=Math.hypot(dx,dz);if(l>=RAD*2||l<1e-4)continue;dx/=l;dz/=l;
const p=(RAD*2-l)/2;a.x+=dx*p;a.z+=dz*p;b.x-=dx*p;b.z-=dz*p;const rv=(a.vx-b.vx)*dx+(a.vz-b.vz)*dz;if(rv>=0)continue;
const mx=(ax+bx)/2,mz=(az+bz)/2;for(const[c,s]of[[a,1],[b,-1]]){const[lx,lz]=toLocal(c,mx-c.x,mz-c.z),[nx,nz]=toLocal(c,dx*s,dz*s);dent(c,clamp(lx,-1.05,1.05),.75,clamp(lz,-2.3,2.3),nx,nz,-rv)}
const j=-rv*.68;a.vx+=dx*j;a.vz+=dz*j;b.vx-=dx*j;b.vz-=dz*j;if(b.type==='t')b.type='s';if(a.type==='t')a.type='s'}}

/* ---------- marcas de pneu ---------- */
const MAXS=700,skid=meshVAO(new Float32Array(MAXS*60),[[0,3],[1,3],[2,4]],true);let skidI=0,skidN=0,last=null;
function addSkid(){const fx=Math.sin(player.yaw),fz=Math.cos(player.yaw);const pts=[1,-1].map(s=>[player.x-fx*1.4+fz*s*.92,player.z-fz*1.4-fx*s*.92,player.y+.08]);
if(last&&Math.hypot(pts[0][0]-last[0][0],pts[0][1]-last[0][1])<.4)return;
if(last)for(let k=0;k<2;k++){const a=last[k],b=pts[k],w=.15,q=[[a[0]-fz*w,a[2],a[1]+fx*w],[a[0]+fz*w,a[2],a[1]-fx*w],[b[0]+fz*w,b[2],b[1]-fx*w],[b[0]-fz*w,b[2],b[1]+fx*w]];
const v=new Float32Array([0,1,2,0,2,3].flatMap(i=>[...q[i],0,1,0,.004,.002,.006,.75]));gl.bindBuffer(gl.ARRAY_BUFFER,skid.buf);gl.bufferSubData(gl.ARRAY_BUFFER,skidI*240,v);skidI=(skidI+1)%(MAXS);skidN=Math.min(MAXS,skidN+1)}
last=pts}

/* ---------- cones de luz ---------- */
function cone(o,a,b,r0,r1,col,al){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d),z=d.map(v=>v/l);let x=Math.abs(z[1])>.9?[1,0,0]:[z[2],0,-z[0]];
const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];const N=16;
const P=(c,r,i)=>{const t=i/N*6.2832,n=[0,1,2].map(k=>x[k]*Math.cos(t)+y[k]*Math.sin(t));return[[c[0]+n[0]*r,c[1]+n[1]*r,c[2]+n[2]*r],n]};
for(let i=0;i<N;i++){const q=[[P(a,r0,i),al],[P(a,r0,i+1),al],[P(b,r1,i+1),0],[P(b,r1,i),0]];for(const k of[0,1,2,0,2,3]){const[[p,n],aa]=q[k];o.push(...p,...n,...col,aa)}}}
const lampCones=[];for(const p of lamps)cone(lampCones,p,[p[0],.1,p[2]],.3,3,[1,.66,.5],.11);
const headCones=[];for(const x of[-.66,.66])cone(headCones,[x,.76,2.25],[x*1.5,.25,12],.12,1.5,[.7,.65,1],.13);
const fxL=[[0,3],[1,3],[2,4]];
const vLamp={...meshVAO(new Float32Array(lampCones),fxL),n:lampCones.length/10},vHead={...meshVAO(new Float32Array(headCones),fxL),n:headCones.length/10};

/* ---------- render targets ---------- */
function target(w,h,depth){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
gl.texImage2D(gl.TEXTURE_2D,0,HDR?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,HDR?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
for(const[p,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,p,v);
const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);let d=null;
if(depth){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}
return{f,t,d,w,h}}
let main,refl,b1,b2;
function resize(){const s=Math.min(devicePixelRatio||1,1280/Math.max(innerWidth,innerHeight));const w=Math.max(2,innerWidth*s|0),h=Math.max(2,innerHeight*s|0);
for(const t of[main,refl,b1,b2])if(t){gl.deleteFramebuffer(t.f);gl.deleteTexture(t.t);if(t.d)gl.deleteRenderbuffer(t.d)}
cv.width=w;cv.height=h;main=target(w,h,true);refl=target(w>>1,h>>1,true);b1=target(w>>2,h>>2);b2=target(w>>2,h>>2)}
addEventListener('resize',resize);resize();

/* ---------- controles ---------- */
const key={l:0,r:0,g:0,k:0,d:0};
for(const id in key){const el=document.getElementById(id),touches=new Set();
const set=()=>{key[id]=touches.size?1:0;el.classList.toggle('on',!!key[id])};
el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);touches.add(e.pointerId);set()});
for(const ev of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,e=>{touches.delete(e.pointerId);set()})}
document.getElementById('fix').addEventListener('pointerdown',e=>{e.preventDefault();repair()});
const KB={ArrowLeft:'l',ArrowRight:'r',ArrowUp:'g',ArrowDown:'k',' ':'d'};
addEventListener('keydown',e=>{if(KB[e.key])key[KB[e.key]]=1;if(e.key==='r')repair()});addEventListener('keyup',e=>{if(KB[e.key])key[KB[e.key]]=0});

/* ---------- física ---------- */
function step(dt){for(const c of cars){c.cool-=dt;let fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);
let vf=c.vx*fx+c.vz*fz,vr=c.vx*fz-c.vz*fx;const ground=groundAt(c.x,c.z),air=c.y>ground+.15;
if(c===player&&!air){const drift=key.d&&Math.abs(vf)>4;
if(key.g)vf+=(vf<0?30:vf<34?15*(1-vf/48):0)*dt;
if(key.k)vf-=(vf>1?30:vf>-11?9:0)*dt;
vf-=vf*(key.g||key.k?.12:.55)*dt;if(drift)vf-=vf*.18*dt;
c.steer+=((key.l-key.r)-c.steer)*Math.min(1,dt*8);
const sp=clamp(Math.abs(vf)/8,0,1)*Math.sign(vf||1);
c.yaw+=c.steer*sp*(drift?2.9:1.9-Math.min(Math.abs(vf),34)*.022)*dt;
// no drift o carro escorrega de lado
if(drift&&c.steer)vr+=c.steer*Math.abs(vf)*.55*dt;
vr*=Math.exp(-(drift?1.25:9)*dt);
if(drift||Math.abs(vr)>4)addSkid();else last=null
}else if(c.type==='t'){vf+=(9-vf)*dt;vr=0;if(Math.abs(c.x+fx*8)>140||Math.abs(c.z+fz*8)>140)c.yaw+=Math.PI}
else if(!air){vf*=Math.exp(-.9*dt);vr*=Math.exp(-5*dt)}
// reprojeta a velocidade mantendo o escorregão
if(c===player&&!air){const ox=fx,oz=fz;c.vx=ox*vf+oz*vr;c.vz=oz*vf-ox*vr}else{c.vx=fx*vf+fz*vr;c.vz=fz*vf-fx*vr}
c.x+=c.vx*dt;c.z+=c.vz*dt;c.spin+=vf/.42*dt;
collide(c);
// altura: rampas e pulos
const h=groundAt(c.x,c.z);fx=Math.sin(c.yaw);fz=Math.cos(c.yaw);
c.vy-=22*dt;c.y+=c.vy*dt;
if(c.y<=h){const climb=(h-c.y);if(c.vy<-13)dent(c,0,.45,1.6,0,-.35,-c.vy-7);const rise=(h-ground)/dt;c.y=h;c.vy=climb<1?clamp(rise,0,16):0}
const front=groundAt(c.x+fx*1.5,c.z+fz*1.5),back=groundAt(c.x-fx*1.5,c.z-fz*1.5);
const target=c.y>h+.3?clamp(-c.vy*.025,-.35,.35):-Math.atan2(front-back,3);c.pitch+=(clamp(target,-.6,.6)-c.pitch)*Math.min(1,dt*(c.y>h+.3?3:12))}
for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++)carCar(cars[i],cars[j])}

/* ---------- desenho ---------- */
let cam=[0,4,-4],camYaw=0;const lampU=new Float32Array(24);
function scene(vp,eye,isRefl){const fwd=[Math.sin(player.yaw),0,Math.cos(player.yaw)];
for(const p of[pInst,pMesh]){gl.useProgram(p.p);gl.uniformMatrix4fv(p.u('uVP'),false,vp);gl.uniform3fv(p.u('uEye'),eye);gl.uniform3fv(p.u('uFwd'),fwd);
gl.uniform3f(p.u('uCar'),player.x,player.y,player.z);gl.uniform3fv(p.u('uLamp[0]'),lampU);gl.uniform1f(p.u('uIsRefl'),isRefl);gl.uniform2f(p.u('uRes'),main.w,main.h);
gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,noise);gl.uniform1i(p.u('uNoise'),0);
gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,isRefl?null:refl.t);gl.uniform1i(p.u('uRefl'),1)}
gl.useProgram(pInst.p);
// na passada do reflexo o chão (primeira instância) não é desenhado
if(!isRefl){gl.bindVertexArray(gBox.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,gBox.n,gBox.count)}else{gl.bindVertexArray(boxNoFloor.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,boxNoFloor.n,boxNoFloor.count)}
gl.bindVertexArray(gWedge.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,gWedge.n,gWedge.count);
gl.useProgram(pMesh.p);
for(const c of cars){const m=model(c.x,c.y,c.z,c.yaw,c.pitch);gl.uniformMatrix4fv(pMesh.u('uModel'),false,m);gl.bindVertexArray(c.vao);gl.drawArrays(gl.TRIANGLES,0,c.n);
gl.bindVertexArray(wheel.vao);for(const x of[-.98,.98])for(const z of[1.45,-1.45]){const st=z>0&&c===player?c.steer*.45:0;
gl.uniformMatrix4fv(pMesh.u('uModel'),false,mul(m,model(x,.42,z,st,c.spin%6.2832)));gl.drawArrays(gl.TRIANGLES,0,wheel.n)}}}
const boxNoFloor=instanced(boxTris(),boxes.slice(1));
const I=model(0,0,0,0,0);
function render(){const fx=Math.sin(camYaw),fz=Math.cos(camYaw);
let k=.05;while(k<1){const t=Math.min(1,k+.05),x=player.x-fx*9*t,z=player.z-fz*9*t;
if(colliders.some(([a,b,c,d])=>b-a>2&&d-c>1&&x>a-.6&&x<b+.6&&z>c-.6&&z<d+.6))break;k=t}
const eye=[player.x-fx*9*k,player.y+3.8+(1-k)*4,player.z-fz*9*k];
const at=[player.x+fx*3,player.y+1,player.z+fz*3];
const asp=cv.width/cv.height,fov=1.05,proj=persp(fov,asp,.3,420),view=look(eye,at),vp=mul(proj,view);
const near=lamps.map(p=>[(p[0]-player.x-fx*10)**2+(p[2]-player.z-fz*10)**2,p]).sort((a,b)=>a[0]-b[0]);
for(let i=0;i<8;i++)lampU.set(near[i][1],i*3);
for(const c of cars)if(c.dirty){gl.bindBuffer(gl.ARRAY_BUFFER,c.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,c.data);c.dirty=false}
gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);
// 1) reflexo planar: cena espelhada no chão
gl.bindFramebuffer(gl.FRAMEBUFFER,refl.f);gl.viewport(0,0,refl.w,refl.h);gl.clearColor(.09,.045,.14,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
const mirror=new Float32Array([1,0,0,0,0,-1,0,0,0,0,1,0,0,0,0,1]);scene(mul(vp,mirror),eye,1);
// 2) cena principal
gl.bindFramebuffer(gl.FRAMEBUFFER,main.f);gl.viewport(0,0,main.w,main.h);gl.clear(gl.DEPTH_BUFFER_BIT);
gl.depthMask(false);gl.disable(gl.DEPTH_TEST);gl.useProgram(pSky.p);const t=Math.tan(fov/2);
gl.uniform3f(pSky.u('uF'),-view[2],-view[6],-view[10]);gl.uniform3f(pSky.u('uR'),view[0]*t*asp,view[4]*t*asp,view[8]*t*asp);gl.uniform3f(pSky.u('uU'),view[1]*t,view[5]*t,view[9]*t);
gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
scene(vp,eye,0);
// marcas de pneu e luz volumétrica
gl.useProgram(pFx.p);gl.uniformMatrix4fv(pFx.u('uVP'),false,vp);gl.uniform3fv(pFx.u('uEye'),eye);gl.enable(gl.BLEND);gl.depthMask(false);
gl.uniformMatrix4fv(pFx.u('uModel'),false,I);
if(skidN){gl.uniform1f(pFx.u('uMode'),1);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.bindVertexArray(skid.vao);gl.drawArrays(gl.TRIANGLES,0,skidN*6)}
gl.uniform1f(pFx.u('uMode'),0);gl.blendFunc(gl.ONE,gl.ONE);gl.bindVertexArray(vLamp.vao);gl.drawArrays(gl.TRIANGLES,0,vLamp.n);
gl.uniformMatrix4fv(pFx.u('uModel'),false,model(player.x,player.y,player.z,player.yaw,player.pitch));gl.bindVertexArray(vHead.vao);gl.drawArrays(gl.TRIANGLES,0,vHead.n);
// 3) brilho (bloom) e correção de cor
gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true);gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);
gl.useProgram(pBlur.p);gl.uniform1i(pBlur.u('uT'),0);
let src=main;for(const[dst,dx,dy,cut]of[[b1,1/b1.w,0,HDR?1:.6],[b2,0,1/b1.h,0],[b1,2.5/b1.w,0,0],[b2,0,2.5/b1.h,0]]){
gl.bindFramebuffer(gl.FRAMEBUFFER,dst.f);gl.viewport(0,0,dst.w,dst.h);gl.bindTexture(gl.TEXTURE_2D,src.t);gl.uniform2f(pBlur.u('uD'),dx,dy);gl.uniform1f(pBlur.u('uCut'),cut);gl.drawArrays(gl.TRIANGLES,0,3);src=dst}
gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.useProgram(pFinal.p);
gl.bindTexture(gl.TEXTURE_2D,main.t);gl.uniform1i(pFinal.u('uT'),0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,b2.t);gl.uniform1i(pFinal.u('uB'),1);gl.drawArrays(gl.TRIANGLES,0,3)}

const hud=document.getElementById('hud');let prev=performance.now();
function frame(now){const dt=Math.min(.05,(now-prev)/1000);prev=now;step(dt/2);step(dt/2);
let d=player.yaw-camYaw;d=Math.atan2(Math.sin(d),Math.cos(d));camYaw+=d*Math.min(1,dt*(key.d?2.5:5));
render();hud.textContent=Math.round(Math.hypot(player.vx,player.vz)*3.6)+' km/h';requestAnimationFrame(frame)}
requestAnimationFrame(frame);
window.jogo={player,cars,key,repair,dent};
