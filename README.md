# Carro Roxo

Jogo de direção 3D em mundo aberto para Android (WebGL2 dentro de um app Android).

## O que tem
- 20 carros originais, com prévia 3D, medidas, desempenho e som de motor próprios
- Cidade com avenidas, prédios, parques, estacionamentos, semáforos, placas e rampas
- Trânsito controlado pela IA, com colisão e dano
- Deformação da lataria por região atingida, vidro trincado e botão Reparar
- Drift, velocidade máxima e gravidade ajustáveis por carro
- Dia/noite, sombras, reflexo planar no asfalto, brilho, cones de luz, instanciamento e LOD
- Qualidade baixa/média/alta e distância de visão

## Gerar o APK
**Actions > Gerar APK** (roda sozinho a cada envio). Abra a execução mais recente e baixe **carro-roxo-apk** em *Artifacts*.
Descompacte e instale o `app-debug.apk`. Se o celular recusar, desinstale a versão antiga antes.

No computador: instale o Android Studio, copie os passos de `.github/workflows/apk.yml` e rode `gradle assembleDebug`.

## Arquivos
| Arquivo | Sistema |
|---|---|
| js/carros.js | os 20 carros |
| js/cidade.js | cidade |
| js/fisica.js | direção, gravidade, colisões |
| js/danos.js | amassados e reparo |
| js/transito.js | IA |
| js/render.js | gráficos |
| js/audio.js | som |
| js/principal.js | menu e controles |

## Testar
`python3 testes/teste.py` (precisa do Playwright).

## Limitações
Os efeitos são versões leves para celular: o reflexo planar é só no asfalto (na lataria é reflexo de ambiente), a luz volumétrica usa cones e os sons são sintetizados.
