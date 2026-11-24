# Roadmap

## Feito
- v1.12.0: PIP ([004](specs/004-pip.md)): item "PIP" nas Entradas abre a `pip.html` com dois vídeos — o grande na saída MAIN e o canto na saída secundária SUB0 (o C1 tem o scaler, a LG só liberou Multi View em 2022). HDMI ou Twitch/link em qualquer um dos dois; OK abre o painel (inverter, fontes com "Ao vivo agora" em português, som de cada fonte misturado, posição, tamanho, sair pro HDMI da LG). HDMI no canto e som por fonte vão pelo `pip.sh` (root); o `fmtvd` esconde a SUB0 quando outro app entra.
- v1.3.x: design aprovado em código, aerials por streaming, clima Open-Meteo, 3 fileiras; blur removido (faixa preta + lentidão).
- v1.4.0: modo relógio OLED, seletor de plano de fundo, dock que aprende, logos oficiais de HBO Max e Apple TV.
- v1.5.0: config externa (`config.js`) pra uso público; relógio redesenhado (serifado, flutua devagar, barra de segundos); frase do dia via Gemini; serviço root `fmtvd`: abre sempre no launcher, "Home da LG", bloqueia o protetor da LG — ver [specs/001](specs/001-home-daemon.md).
- v1.10.0: modo ocioso: após 2 min sem tocar no controle, o vídeo assume e sobra um cartão de vidro com hora e clima, que troca de canto a cada 5 min; a tela apaga após 30 min nesse modo. O primeiro toque só acorda. O `fmtvd` volta a barrar o protetor da LG com o launcher na frente. Falta validar na TV: bloqueio do protetor, troca de canto e apagar a tela (retomar o vídeo depois).
- v1.9.0: fundo com 289 vídeos em 12 temas (Apple tvOS 26, AerialCommunity, RobinFrcd e Fire TV Ambient; catálogo em `app/aerials.js`); seletor com rolagem.
- v1.7.0–1.8.0: assistente de voz em qualquer app ([002](specs/002-ia-no-controle.md)): o botão de microfone (Input Hook) aciona o `voiceagent.js`, que grava o áudio do controle pelo `voiceinput` e manda pro Gemini (function calling): YouTube, Spotify (busca + playlists do usuário via OAuth), abrir apps, volume. Balão ✦ na home, toast nos outros apps. Botão Home abre o launcher direto (Input Hook). Fileira "Apps abertos" com RAM livre e botão vermelho pra fechar. UI com mais contraste, fundo escurece ao descer, clima colorido pela temperatura; animações só com transform/opacity. Vídeo de fundo liberado quando o launcher sai da frente.
- v1.6.0: modo relógio removido (ficava duplicado com o relógio da LG); o `fmtvd` não barra mais o protetor de tela da LG.

## Próximos
| # | Item | Spec | Observação |
|---|---|---|---|
| 1 | Limpeza da TV: telemetria, vídeos de demonstração, bloqueio de anúncios | — | em andamento (autorizado pelo João) |
| 2 | Aviso de voz bonito dentro dos apps (overlay próprio em vez do toast) | [002](specs/002-ia-no-controle.md) | testar janela flutuante no webOS |
| 3 | PIP fase 2: voz ("coloca a live do X no canto") | [004](specs/004-pip.md) | função `pip(grande, canto)` no voiceagent |
| 4 | PIP fase 3: botão PIP no menu da engrenagem (QuickSettings da LG via bind mount, com trava `qs-off`) | [004](specs/004-pip.md) | risco aceito pelo João |
| 5 | PIP fase 4: qualquer app instalado + HDMI no canto | [004](specs/004-pip.md) | spike |

## Descartado
- Fundo com pôsteres de séries/filmes ([003](specs/003-fundo-posteres.md)): o João preferiu ampliar as fontes de vídeo.
- Widget do Spotify: o login (OAuth) dá trabalho demais pro ganho.
