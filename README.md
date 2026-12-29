# Cidade Aurora (versão 0.1)

Mundo aberto 3D original para Android (WebGL2 dentro de um app Android).

## Implementado
- Personagem articulado: andar, correr, corrida rápida, parar, virar, pular, cair, aterrissar, interagir, sentar, entrar/sair de veículo
- Câmera em terceira pessoa (arrastar, pinça, colisão com paredes) e câmera de veículo
- Cidade: prédios, casas, avenidas, parques, estacionamentos, posto, túnel curto, mirante com escada, 4 interiores
- Pedestres: andam, atravessam no sinal, conversam, sentam, entram nos estabelecimentos, desviam e reagem
- Trânsito com semáforos, parada e frenagem; 20 carros e 2 motos; amassados e reparo
- Objetos empurráveis; chuva, poças, folhas, poeira, vento nas árvores; ciclo de dia e noite
- Sombras, reflexo planar no chão, brilho, cones de luz; na qualidade Alta: oclusão de ambiente e raios de sol
- Mini-mapa, relógio, velocidade, pausa, opções de gráficos, áudio e controles; limite de 30/60 FPS
- Instanciamento, LOD, carregamento de regiões por proximidade

## Ainda não tem
- Iluminação global e reflexos em tempo real na própria tela (SSR); na lataria e nos vidros o reflexo é simulado
- Texturas e modelos realistas feitos por artistas: tudo é gerado por código
- Ponte; portas de carro que abrem; desvio lateral do trânsito (os carros apenas freiam)
- Occlusion culling; missões; reposicionar botões arrastando
- Teste de desempenho em celular de verdade

## Gerar o APK
**Actions > Gerar APK** roda a cada envio. Abra a execução do ramo `mundo-aberto` e baixe **cidade-aurora-apk** em *Artifacts*.
Descompacte e instale o `app-debug.apk`.

## Testar no computador
`python3 testes/teste.py` (precisa do Playwright).
