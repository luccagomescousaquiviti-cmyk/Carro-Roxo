# Testes automáticos: python3 testes/teste.py  (precisa do Playwright)
import pathlib, sys
from playwright.sync_api import sync_playwright
raiz=pathlib.Path(__file__).resolve().parent.parent
fotos=pathlib.Path('/tmp/fotos2'); fotos.mkdir(exist_ok=True)
falhas=[]
def ok(nome,cond,info=''):
    print(('OK  ' if cond else 'FALHOU  ')+nome, info, flush=True)
    if not cond: falhas.append(nome)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    pg=b.new_page(viewport={'width':900,'height':420}); pg.set_default_timeout(90000)
    erros=[]; pg.on('pageerror',lambda e:erros.append(str(e))); pg.on('console',lambda m:m.type in('error','warning') and 'GPU stall' not in m.text and erros.append(m.text))
    J=pg.evaluate
    pg.goto((raiz/'index.html').as_uri()); pg.wait_for_function('window.jogo'); pg.wait_for_timeout(1500); pg.screenshot(path=fotos/'menu.png')
    pg.click('#iniciar'); J('jogo.congelar(true)')
    ok('JOGAR abre a cidade com pessoas e trânsito',J('jogo.tela')=='jogo' and J('jogo.pedestres.length')>10 and J('jogo.cars.length')>15,(J('jogo.pedestres.length'),J('jogo.cars.length')))
    roda=lambda s:J("(s)=>{for(let i=0;i<s*60;i++)jogo.simular(1/60)}",s)
    def por(x,z,yaw=0): J("([x,z,a])=>{Object.assign(jogo.heroi,{x,z,y:0,yaw:a,vel:0,vy:0,veiculo:null,acao:0,sentado:null});for(const k in jogo.entrada)jogo.entrada[k]=0;jogo.olhar(a,.22)}",[x,z,yaw])
    def andar(jy,correr=0,seg=2):
        por(6.8,-40); J(f'jogo.entrada.jy={jy};jogo.entrada.correr={correr}'); roda(seg); return J('jogo.heroi.vel')
    a,c,r=andar(.5),andar(1),andar(1,1); ok('Andar, correr e corrida rápida',1<a<3<c<6<r,(round(a,1),round(c,1),round(r,1)))
    J('jogo.entrada.jy=0;jogo.entrada.correr=0'); roda(1); ok('Parar',J('jogo.heroi.vel')<.1)
    anims=J("""(()=>{const h=jogo.heroi,s=new Set();jogo.entrada.pular=1;for(let i=0;i<90;i++){jogo.simular(1/60);s.add(h.anim)}return[...s]})()""")
    ok('Pulo, queda e aterrissagem',{'pular','cair','aterrissar'}<=set(anims),anims)
    por(0,0); J('jogo.entrada.jx=1'); roda(.4); ok('Personagem vira',abs(J('jogo.heroi.yaw'))>1)
    # parede de interior (lanchonete) e escada
    q=J("(()=>{const q=jogo.quadras.find(q=>q.nome==='LANCHE');return[q.x,q.z]})()")
    por(q[0]-6,q[1]+12,3.14159); J('jogo.entrada.jy=1'); roda(3); z=J('jogo.heroi.z'); ok('Parede bloqueia',z>q[1]+6.9,round(z-q[1],1))
    por(q[0],q[1]+11,3.14159); J('jogo.entrada.jy=1'); roda(1.6); ok('Entra no estabelecimento pela porta',J('jogo.lugar&&jogo.lugar.nome')=='LANCHE')
    pg.evaluate('jogo.entrada.jy=0'); roda(.5); J('jogo.congelar(false)'); pg.wait_for_timeout(2500); pg.screenshot(path=fotos/'interior.png'); J('jogo.congelar(true)')
    m=J("(()=>{const q=jogo.quadras.find(q=>q.i===1&&q.j===-1);return[q.x,q.z]})()")
    por(m[0]+5.2,m[1]-2,3.14159); J('jogo.entrada.jy=.6'); roda(3.4); y=J('jogo.heroi.y'); ok('Sobe a escada do mirante',y>2,round(y,2))
    b0=J("jogo.bancos[0]"); por(b0['x'],b0['z']+.9); ac=J('jogo.acaoDisponivel()&&jogo.acaoDisponivel().tipo'); J('jogo.interagir()'); roda(.5)
    ok('Sentar no banco',J('jogo.heroi.anim')=='sentar',ac)
    # objetos empurráveis
    o=J("(()=>{const o=jogo.objetos.find(o=>o.tipo==='caixa'&&o.x===11);return[o.x,o.z]})()"); por(o[0],o[1]-2,0); J('jogo.entrada.jy=1'); roda(.8)
    d=J("(()=>{const o=jogo.objetos.find(o=>o.tipo==='caixa'&&Math.abs(o.x-11)<3&&Math.abs(o.z-6)<8);return o?o.z-6:0})()"); ok('Empurrar objeto',d>.3,round(d,2))
    # veículos
    def entrar(filtro):
        c=J(f"(()=>{{const c=jogo.cars.find(c=>c.tipo==='parado'&&{filtro});const s=c.sp.larg/2+.55;return[c.x+Math.cos(c.yaw)*s,c.z-Math.sin(c.yaw)*s]}})()")
        por(c[0],c[1]); J('jogo.interagir()'); roda(1); return J('!!jogo.heroi.veiculo')
    ok('Entrar no carro (com animação)',entrar("c.sp.estilo!=='moto'"))
    J('jogo.controles.acel=1'); roda(2.5); v=J('Math.hypot(jogo.heroi.veiculo.vx,jogo.heroi.veiculo.vz)*3.6'); ok('Acelerar',v>40,round(v))
    ok('Não sai em movimento',J('jogo.sairDoVeiculo()')==False)
    J('jogo.controles.acel=0;jogo.controles.re=1'); roda(1); J('jogo.controles.re=0'); J('(()=>{const c=jogo.heroi.veiculo;c.vx=c.vz=0})()')
    r=J("(()=>{const c=jogo.heroi.veiculo;jogo.reparar(c);c.espera=0;jogo.amassar(c,0,.7,c.sp.comp/2,0,-1,20);const d=c.danos.frente;jogo.reparar(c);return[d,c.danos.frente]})()"); ok('Amassa e repara',r[0]>0 and r[1]==0)
    ok('Sair do carro',J('jogo.sairDoVeiculo()') and J('!jogo.heroi.veiculo'))
    roda(1); ok('Entrar na moto',entrar("c.sp.estilo==='moto'"))
    J('jogo.controles.acel=1;jogo.controles.esq=1'); roda(1.2); rolo=J('jogo.heroi.veiculo.rolo'); ok('Moto inclina na curva',abs(rolo)>.1,round(rolo,2))
    J('jogo.controles.acel=0;jogo.controles.esq=0;(()=>{const c=jogo.heroi.veiculo;c.vx=c.vz=0})()'); J('jogo.sairDoVeiculo()'); roda(1)
    # vida na cidade
    por(6.8,14); estados=set(); movidos=J('jogo.pedestres.map(p=>[p.x,p.z])')
    for i in range(12):
        roda(5); estados|=set(J('jogo.pedestres.map(p=>p.estado)'))
    depois=J('jogo.pedestres.map(p=>[p.x,p.z])'); n=sum(1 for a,d in zip(movidos,depois) if abs(a[0]-d[0])+abs(a[1]-d[1])>2)
    ok('Pedestres se movem',n>len(movidos)*.5,f'{n}/{len(movidos)}'); ok('Comportamentos variados',len(estados)>=5,sorted(estados))
    caiu=J("""(()=>{const p=jogo.pedestres[0],c=jogo.cars.find(c=>c.tipo==='parado');Object.assign(p,{x:30,z:0,estado:'parado',t:9});jogo.heroi.x=36;jogo.heroi.z=6;Object.assign(c,{x:30,z:-4,yaw:0,vx:0,vz:9,y:0});for(let i=0;i<45;i++)jogo.simular(1/60);return p.estado})()""")
    ok('Pedestre reage ao carro',caiu in('caido','fugir'),caiu)
    # fotos e gráficos
    J('jogo.ceu.hora=16.5;jogo.ceu.chuva=0;jogo.ceu.querChuva=0;jogo.opcoes.chuvaAuto=false'); por(6.8,12,0); roda(.2); J('jogo.congelar(false)'); pg.wait_for_timeout(3000); pg.screenshot(path=fotos/'tarde.png')
    for q in('baixa','alta','media'):
        pg.click('#pausa'); pg.click(f'[data-q="{q}"]'); pg.click('#fechar'); pg.wait_for_timeout(2500); e=J('jogo.gl.getError()'); ok('Qualidade '+q,e==0,e)
        if q=='alta': pg.screenshot(path=fotos/'alta.png')
    J('jogo.ceu.hora=21;jogo.ceu.chuva=1;jogo.ceu.querChuva=1'); pg.wait_for_timeout(3000); pg.screenshot(path=fotos/'chuva.png')
    pg.click('#pausa'); t=J('jogo.ceu.hora'); pg.wait_for_timeout(800); ok('Pausa congela o jogo',J('jogo.ceu.hora')==t); pg.screenshot(path=fotos/'pausa.png'); pg.click('#fechar')
    j=pg.locator('#joy').bounding_box(); pg.mouse.move(j['x']+j['width']/2,j['y']+j['height']/2); pg.mouse.down(); pg.mouse.move(j['x']+j['width']/2,j['y']+2); ok('Joystick por toque',J('jogo.entrada.jy')>.8); pg.mouse.up(); ok('Joystick solta',J('jogo.entrada.jy')==0)
    ok('Áudio ativo',J("!!som.ctx&&som.ctx.state!=='closed'"))
    ok('Sem erros no console',not erros,erros[:5]); b.close()
print('\nFALHAS:',falhas or 'nenhuma')
