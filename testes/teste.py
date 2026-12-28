# Testes automáticos: python3 testes/teste.py  (precisa do Playwright)
import pathlib, sys
from playwright.sync_api import sync_playwright
raiz=pathlib.Path(__file__).resolve().parent.parent
fotos=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/fotos'); fotos.mkdir(exist_ok=True)
falhas=[]
def ok(nome,cond,info=''):
    print(('OK  ' if cond else 'FALHOU  ')+nome, info)
    if not cond: falhas.append(nome)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    pg=b.new_page(viewport={'width':900,'height':420}); pg.set_default_timeout(120000)
    erros=[]; pg.on('pageerror',lambda e:erros.append(str(e))); pg.on('console',lambda m:m.type in("error","warning") and "GPU stall" not in m.text and erros.append(m.text))
    pg.goto((raiz/'index.html').as_uri()); pg.wait_for_function('window.jogo')
    pg.wait_for_timeout(1500); pg.screenshot(path=fotos/'menu.png')
    nomes=[]
    for i in range(20):
        nomes.append(pg.inner_text('#nome')); pg.click('#prox')
    ok('20 carros diferentes no menu',len(set(nomes))==20)
    pg.click('#iniciar'); pg.evaluate('jogo.pausar(true)')
    ok('INICIAR abre a cidade',pg.evaluate("jogo.tela")=='jogo' and pg.evaluate('jogo.cars.length')>5)
    # física: sem trânsito por perto
    prep="""(a)=>{const j=jogo.jogador;Object.assign(j,{x:a[0],z:a[1],yaw:a[2],vx:0,vz:0,vy:0,y:0,espera:0});jogo.reparar(j);
      for(const k in jogo.controles)jogo.controles[k]=0;for(const c of jogo.cars)if(c!==j){c.x=c.z=9999;c.rota=null;c.vx=c.vz=0}}"""
    pg.evaluate('jogo.cars.length=1')
    roda=lambda s:pg.evaluate("(s)=>{for(let i=0;i<s*60;i++)jogo.simular(1/60)}",s)
    vel=lambda:pg.evaluate('Math.hypot(jogo.jogador.vx,jogo.jogador.vz)*3.6')
    pg.evaluate(prep,[-4.5,-200,0]); pg.evaluate('jogo.controles.acel=1'); roda(3)
    v=vel(); ok('ACELERAR aumenta a velocidade',v>80,round(v))
    pg.evaluate('jogo.controles.acel=0;jogo.controles.re=1'); roda(4)
    vz=pg.evaluate('jogo.jogador.vz'); ok('RÉ/FREIO freia e anda para trás',vz<-2,round(vz,1))
    for lado,sinal in (('esq',1),('dir',-1)):
        pg.evaluate(prep,[0,0,0]); pg.evaluate(f"jogo.jogador.vz=12;jogo.controles.{lado}=1;jogo.controles.acel=1"); roda(.5)
        y=pg.evaluate('jogo.jogador.yaw'); ok(lado.upper()+' vira o carro',y*sinal>.3,round(y,2))
    def desliza(drift):
        pg.evaluate(prep,[0,0,0]); pg.evaluate(f"jogo.jogador.vz=25;jogo.controles.esq=1;jogo.controles.acel=1;jogo.controles.drift={drift}"); roda(.7)
        return pg.evaluate("(()=>{const j=jogo.jogador;return Math.abs(j.vx*Math.cos(j.yaw)-j.vz*Math.sin(j.yaw))})()")
    a,c=desliza(0),desliza(1); ok('DRIFT derrapa mais que a curva normal',c>a*2,(round(a,1),round(c,1)))
    # danos por lado
    for nome,args in (('frente',[0,1,0,-1,0,2.2]),('traseira',[0,-1,0,1,0,-2.2]),('esquerda',[1,0,-1,0,1,0]),('direita',[-1,0,1,0,-1,0])):
        r=pg.evaluate("""([sx,sz,dx,dz,lx,lz])=>{const j=jogo.jogador;jogo.reparar(j);j.espera=0;const W=j.sp.larg/2,H=j.sp.comp/2;
          jogo.amassar(j,sx*W,.75,sz*H,dx,dz,20);let n=0,longe=0;for(let i=0;i<j.dados.length;i+=17){const m=Math.hypot(j.dados[i]-j.original[i],j.dados[i+2]-j.original[i+2]);
          if(m>.05){n++;const x=j.original[i],z=j.original[i+2];if(x*sx/W+z*sz/H<-.5)longe++}}return{n,longe,d:j.danos}}""",[args[0],args[1],args[2],args[3],0,0])
        ok('Amassa a '+nome,r['n']>50 and r['longe']==0 and r['d'][nome]>0,(r['n'],r['longe']))
    # batida de verdade no muro
    lim=pg.evaluate('LIM')
    def bate(v):
        pg.evaluate(prep,[-4.5,lim-12,0]); pg.evaluate(f'jogo.jogador.vz={v}'); roda(1.2)
        return pg.evaluate("(()=>{let s=0;const j=jogo.jogador;for(let i=0;i<j.dados.length;i+=17)s+=Math.hypot(j.dados[i]-j.original[i],j.dados[i+1]-j.original[i+1],j.dados[i+2]-j.original[i+2]);return[s,j.danos.frente,j.z]})()")
    fraca,forte=bate(12),bate(45)
    ok('Batida no muro amassa a frente e não atravessa',forte[1]>0 and forte[2]<lim,round(forte[2],1))
    ok('Batida forte amassa mais que a fraca',forte[0]>fraca[0]*1.5,(round(fraca[0]),round(forte[0])))
    pg.evaluate('jogo.pausar(false)'); pg.wait_for_timeout(1500); pg.screenshot(path=fotos/'batida.png'); pg.evaluate('jogo.pausar(true)')
    pg.click('#fix')
    ok('REPARAR restaura a lataria',pg.evaluate("jogo.jogador.dados.every((v,i)=>v===jogo.jogador.original[i])"))
    # configurações
    pg.click('#cfg'); pg.fill('#vmax','90'); pg.evaluate(prep,[-4.5,-240,0]); pg.evaluate('jogo.controles.acel=1'); roda(8)
    v=vel(); ok('Velocidade máxima baixa é respeitada',80<v<=91,round(v))
    pg.click('[data-v="280"]'); roda(3); v2=vel(); ok('Mudança de velocidade vale na hora',v2>120,round(v2))
    def salto(g):
        pg.click(f'[data-g="{g}"]'); pg.evaluate(prep,[0,0,0])
        return pg.evaluate("(()=>{const j=jogo.jogador;j.y=8;let t=0;while(j.y>0&&t<20){jogo.simular(1/60);t+=1/60}return t})()")
    tb,tn,ta=salto('0.4'),salto('1'),salto('1.9'); ok('Gravidade muda a queda',tb>tn>ta,(round(tb,2),round(tn,2),round(ta,2)))
    pg.click('#padrao'); pg.click('#fechar')
    # trânsito e colisão entre carros
    pg.click('#voltar'); ok('MENU volta à seleção',pg.evaluate('jogo.tela')=='menu')
    pg.click('#iniciar'); pg.evaluate('jogo.pausar(true)')
    antes=pg.evaluate('jogo.cars.slice(1).map(c=>[c.x,c.z])'); roda(20)
    depois=pg.evaluate('jogo.cars.slice(1).map(c=>[c.x,c.z])')
    andou=sum(1 for a,d in zip(antes,depois) if abs(a[0]-d[0])+abs(a[1]-d[1])>15); ok('Trânsito circula',andou>=len(antes)*.6,f'{andou}/{len(antes)}')
    r=pg.evaluate("""(()=>{const j=jogo.jogador,o=jogo.cars[1];jogo.reparar(j);jogo.reparar(o);Object.assign(j,{x:0,z:0,yaw:0,vx:0,vz:0,espera:0});
      Object.assign(o,{x:0,z:9,yaw:Math.PI,vx:0,vz:-22,y:0,espera:0,parado:5});for(let i=0;i<40;i++)jogo.simular(1/60);return[j.danos.frente,o.danos.frente]})()""")
    ok('Carro da IA bate e amassa os dois',r[0]>0 and r[1]>0)
    # toque: segurar o botão
    pg.evaluate('jogo.pausar(false)'); bb=pg.locator('#acel').bounding_box(); pg.mouse.move(bb['x']+50,bb['y']+50); pg.mouse.down()
    ok('Botão segurado fica ativo',pg.evaluate('jogo.controles.acel')==1); pg.mouse.up(); ok('Soltar desativa',pg.evaluate('jogo.controles.acel')==0)
    # gráficos
    pg.evaluate(prep,[-4.5,-30,0]); pg.wait_for_timeout(2500); pg.screenshot(path=fotos/'noite.png')
    for q in ('baixa','alta','media'):
        pg.click('#cfg'); pg.click(f'[data-q="{q}"]'); pg.click('#fechar'); pg.wait_for_timeout(1500)
        e=pg.evaluate('jogo.gl.getError()'); ok('Qualidade '+q+' sem erro gráfico',e==0,e)
    pg.click('#cfg'); pg.click('#hora'); pg.click('#fechar'); pg.wait_for_timeout(2500); pg.screenshot(path=fotos/'dia.png')
    ok('LOD: quadras distantes sem detalhes',pg.evaluate('jogo.estat.quadrasLonge')>0,pg.evaluate('JSON.stringify(jogo.estat)'))
    ok('Áudio ativo',pg.evaluate("!!som.ctx && som.ctx.state!=='closed'"))
    ok('Sem erros no console',not erros,erros[:5])
    b.close()
print('\nFALHAS:',falhas or 'nenhuma')
