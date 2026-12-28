'use strict';
/* Todo o som é sintetizado no aparelho (WebAudio): motor, aceleração, freio, drift, batida e cidade */
const som={ctx:null,
  iniciar(){if(this.ctx){this.ctx.resume();return}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const a=this.ctx=new C();
    this.geral=a.createGain();this.geral.connect(a.destination);
    const buf=a.createBuffer(1,a.sampleRate*2,a.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this.ruido=buf;
    const ganho=(dest,v=0)=>{const g=a.createGain();g.gain.value=v;g.connect(dest);return g};
    const laco=(tipo,f,q,dest)=>{const s=a.createBufferSource();s.buffer=buf;s.loop=true;const fl=a.createBiquadFilter();fl.type=tipo;fl.frequency.value=f;fl.Q.value=q;s.connect(fl);fl.connect(dest);s.start();return fl};
    this.motorG=ganho(this.geral);this.filtro=a.createBiquadFilter();this.filtro.type='lowpass';this.filtro.connect(this.motorG);
    this.osc=[0,1].map(()=>{const o=a.createOscillator();o.connect(this.filtro);o.start();return o});
    this.sub=a.createOscillator();this.subG=ganho(this.filtro);this.sub.connect(this.subG);this.sub.start();
    this.aspG=ganho(this.geral);this.asp=laco('bandpass',700,.7,this.aspG);
    this.freioG=ganho(this.geral);laco('bandpass',2900,14,this.freioG);
    this.driftG=ganho(this.geral);laco('bandpass',1100,5,this.driftG);
    this.cidadeG=ganho(this.geral,.05);laco('lowpass',320,.5,this.cidadeG);
    this.proxima=2},
  atualizar(c,dt,ativo){const a=this.ctx;if(!a)return;const t=a.currentTime,liso=(p,v)=>p.setTargetAtTime(v,t,.06);
    liso(this.geral.gain,opcoes.som&&ativo?1:0);if(!c)return;
    const v=Math.hypot(c.vx,c.vz),vmax=c.ajuste.vmax/3.6,m=c.sp.som,marchas=m.base>150?1:6,passo=vmax/marchas;
    const rpm=marchas===1?v/vmax:Math.min(1,(v%passo)/passo*.75+Math.min(marchas-1,Math.floor(v/passo))*.05+(v>.5?.1:0));
    const carga=controles.acel?1:0,f=m.base*(1+rpm*2.2+carga*.15);
    this.osc[0].type=m.onda;this.osc[1].type=m.onda;this.sub.type='sine';
    liso(this.osc[0].frequency,f);liso(this.osc[1].frequency,f*1.012+m.grave*3);liso(this.sub.frequency,f/2);
    liso(this.subG.gain,m.grave);liso(this.filtro.frequency,250+rpm*1600+carga*900+m.base*3);
    liso(this.motorG.gain,.05+carga*.05+rpm*.03);
    liso(this.aspG.gain,carga*(.02+rpm*.05));liso(this.asp.frequency,500+rpm*1800);
    liso(this.freioG.gain,c.freando&&v>5?Math.min(.22,v*.008):0);
    liso(this.driftG.gain,c.derrapando&&v>5&&c.y<alturaChao(c.x,c.z)+.2?Math.min(.3,v*.012):0);
    this.proxima-=dt;if(this.proxima<0){this.proxima=4+Math.random()*7;Math.random()<.5?this.buzina():this.passaro()}},
  nota(f,ini,dur,vol,tipo){const a=this.ctx,o=a.createOscillator(),g=a.createGain(),t=a.currentTime+ini;o.type=tipo;o.frequency.value=f;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.02);g.gain.setValueAtTime(vol,t+dur-.03);g.gain.linearRampToValueAtTime(0,t+dur);o.connect(g);g.connect(this.geral);o.start(t);o.stop(t+dur+.05)},
  buzina(){const f=300+Math.random()*150;this.nota(f,0,.35,.012,'square');this.nota(f*1.26,0,.35,.012,'square')},
  passaro(){for(let i=0;i<3;i++)this.nota(2400+Math.random()*900,i*.13,.08,.012,'sine')},
  batida(vel){const a=this.ctx;if(!a)return;const t=a.currentTime,s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),k=clamp(vel/28,.12,1);
    s.buffer=this.ruido;f.type='lowpass';f.frequency.setValueAtTime(800+k*3500,t);f.frequency.exponentialRampToValueAtTime(120,t+.4);
    g.gain.setValueAtTime(k*.8,t);g.gain.exponentialRampToValueAtTime(.001,t+.25+k*.4);s.connect(f);f.connect(g);g.connect(this.geral);s.start(t,Math.random());s.stop(t+.8);
    this.nota(70,0,.14,k*.3,'sine')}};
