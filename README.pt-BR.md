# webos-tv-enhancer

[English](README.md) · **Português**

Launcher estilo Apple TV e um pacote de melhorias para TVs LG com **webOS**. A tela inicial da TV vira uma home limpa: vídeo aerial de fundo, relógio, carrossel com os seus apps de streaming e clima. Em TVs com root, ela também abre sozinha ao ligar a TV, tem assistente de voz (Gemini) no microfone do Magic Remote e **PIP** (HDMI + live da Twitch ao mesmo tempo).

> Projeto independente, sem vínculo com a LG, a Apple ou os serviços de streaming. Marcas e logos pertencem aos respectivos donos.

![Home: relógio, carrossel de streaming e clima](docs/screenshots/01-home.jpg)

## Sumário

- [Recursos](#recursos)
- [TVs compatíveis](#tvs-compatíveis)
- [Instalação passo a passo](#instalação-passo-a-passo)
- [Configuração (`config.js` campo a campo)](#configuração-configjs-campo-a-campo)
- [Root (opcional): abrir sempre, voz e PIP](#root-opcional-abrir-sempre-voz-e-pip)
- [Atualizar e desinstalar](#atualizar-e-desinstalar)
- [Problemas comuns](#problemas-comuns)
- [Prompts para usar com IA](#prompts-para-usar-com-ia)
- [Arquitetura](#arquitetura)
- [Créditos e licenças](#créditos-e-licenças)

## Recursos

| Recurso | O que faz | Precisa de root? |
|---|---|---|
| **Home limpa** | Só o relógio no topo (fonte Inter Display empacotada, algarismos tabulares que não "pulam") e nada de faixa escura em cima do vídeo | não |
| **Carrossel de streaming** | Uma fileira só com os apps de streaming: primeiro os do seu `config.js`, depois os outros de streaming que estiverem instalados. Rola um ícone por vez, estilo Netflix. Todos os ícones seguem o mesmo molde (mesmo tamanho, raio e logo branco sobre a cor da marca) | não |
| **Aprende o seu horário** | Ao voltar para a home, o foco cai no app que você mais abre naquele período do dia (manhã, tarde ou noite) | não |
| **Clima** | Open-Meteo (sem chave): agora, próximas 5 horas e condições (pôr do sol, umidade, vento, UV). Visual sóbrio, sem gradiente | não |
| **Entradas & dispositivos** | HDMI, AirPlay, navegador e o atalho do PIP | não |
| **Sistema & utilitários** | Apps de sistema, utilitários e homebrew em fileira própria, com ícones monocromáticos. A classificação streaming × sistema é configurável | não |
| **Apps abertos** | O que está rodando e quanta memória está livre. O botão **vermelho** fecha o app em foco, e há um "Fechar todos" | lista: sim |
| **Ajustes rápidos** | Plano de fundo, modo de imagem, som, desligar a tela e configurações | não |
| **Fundos aerial** | 289 vídeos da Apple em 12 temas, por streaming (0 MB no disco), em Full HD. Também há o fundo "Preto (OLED)" | não |
| **Modo ocioso** | Sem mexer no controle, o vídeo toma a tela e sobra só um cartão com hora e clima, que troca de canto. Depois de um tempo a tela apaga sozinha | não |
| **Proteção do OLED** | Pixel shift a cada minuto e cartão do modo ocioso que muda de lugar | não |
| **Abrir sempre no launcher** | Abre ao ligar a TV e no botão Home. O atalho "Home da LG" volta para a home original | **sim** |
| **Assistente de voz** | Segure o microfone do Magic Remote e fale, em qualquer app. Responde perguntas (Gemini) e executa comandos: abrir app, tocar no YouTube ou no Spotify, volume, trocar o fundo, apagar a tela | **sim** |
| **PIP** | HDMI + live da Twitch (ou link de vídeo) ao mesmo tempo, usando o segundo scaler de vídeo da TV. Pelo controle dá para inverter, escolher o canto e o tamanho e controlar o som de cada fonte | **sim** |

### Galeria

| | |
|---|---|
| ![Carrossel com foco](docs/screenshots/02-carrossel.jpg) **Carrossel**: rola um ícone por vez | ![Assistente de voz](docs/screenshots/06-voz.jpg) **Voz**: resposta do Gemini no balão ✦ |
| ![Entradas e Sistema](docs/screenshots/03-entradas-sistema.jpg) **Entradas** (com PIP) e **Sistema & utilitários** | ![Apps abertos](docs/screenshots/04-apps-abertos.jpg) **Apps abertos**: memória livre e botão vermelho fecha |
| ![Ajustes rápidos](docs/screenshots/05-ajustes-rapidos.jpg) **Ajustes rápidos** | ![Plano de fundo](docs/screenshots/07-plano-de-fundo.jpg) **Seletor de plano de fundo**: 12 temas |
| ![Modo ocioso](docs/screenshots/08-modo-ocioso.jpg) **Modo ocioso**: só o vídeo e um cartão com hora e clima | **PIP**: o jogo do HDMI ocupa a tela e a live fica no canto (ou o contrário). Os dois vídeos rodam nos planos de vídeo da TV, por isso ele não aparece em capturas do navegador. Detalhes em [`docs/specs/004-pip.md`](docs/specs/004-pip.md) |

> As capturas foram feitas num navegador em 1920×1080 com dados simulados (lista de apps, clima de exemplo). Na TV, os ícones e o fundo são os reais.

## TVs compatíveis

**Testado de verdade:** **LG OLED C1 (OLED48C1PSA), webOS 6.5.3** (firmware 03.53.45), instalado de um Mac com `@webos-tools/cli`. Tudo da tabela acima funciona nesse modelo.

**Esperado, mas não testado.** Relatos nas issues são bem-vindos:

| TV | Launcher (sem root) | Root (abrir sempre, voz) | PIP |
|---|---|---|---|
| Outros webOS 6 (2021: C1, G1, B1, A1, QNED/NanoCell 2021) | deve funcionar | depende do firmware ter root disponível | provável nos modelos com o mesmo chip (C1/G1); incerto nos outros |
| webOS 5 (2020: CX, GX, BX…) | deve funcionar (Chromium 68, o código é ES5) | depende do firmware | incerto |
| webOS 22/23/24 (2022+) | deve funcionar | root costuma estar fechado nos firmwares novos | desnecessário: a LG tem Multi View nativo a partir de 2022 |
| webOS 4.x ou anterior | não testado, provavelmente com problemas de layout | — | — |

**Limites conhecidos**

- **Developer Mode** é obrigatório para instalar (a LG não publica este app na loja). A sessão do Developer Mode **expira** e precisa ser renovada no app. Se expirar, a TV **apaga os apps de desenvolvedor**. Com root, dá para tornar isso permanente (ver [Root](#root-opcional-abrir-sempre-voz-e-pip)).
- Um app de desenvolvedor não pode substituir a home da LG. "Abrir sempre no launcher" só existe com root.
- A interface é desenhada para 1920×1080. Em painéis 4K a TV amplia, e textos e logos (SVG) continuam nítidos. Os vídeos de fundo são Full HD.
- O PIP usa APIs não documentadas da LG e foi validado só no C1.

## Instalação passo a passo

### 1. Ativar o Developer Mode na TV

1. Crie uma conta em [webostv.developer.lge.com](https://webostv.developer.lge.com) e entre com ela na TV.
2. Na LG Content Store, instale o app **Developer Mode**, abra-o, ligue **Dev Mode Status** e reinicie a TV.
3. Abra o app de novo, ligue **Key Server** e anote o **IP** e a **passphrase** que aparecem.

Guia oficial: <https://webostv.developer.lge.com/develop/getting-started/developer-mode-app>

### 2. Preparar o computador (Mac, Linux ou Windows)

```bash
# Node.js 18+ instalado
npm install -g @webos-tools/cli
ares-setup-device            # "add": dê um nome (ex.: minhatv), informe o IP da TV, porta 9922, usuário prisoner
ares-novacom --device minhatv --getkey   # digite a passphrase que aparece no app Developer Mode
ares-device --device minhatv --system-info   # testa a conexão
```

### 3. Baixar e configurar

```bash
git clone https://github.com/joaowatanabe/webos-tv-enhancer.git
cd webos-tv-enhancer
cp .env.example .env                       # DEVICE=minhatv (nome dado no ares-setup-device)
cp app/config.example.js app/config.js     # sua configuração pessoal (fica fora do git)
```

Edite `app/config.js` mudando só o que quiser. O resto vem de `config.example.js`. No mínimo, ajuste a cidade do clima:

```js
window.LAUNCHER_CONFIG = {
    city: { name: 'Curitiba', lat: -25.4284, lon: -49.2733, timezone: 'America/Sao_Paulo' }
};
```

### 4. Instalar na TV

```bash
./scripts/deploy.sh          # empacota (ares-package), instala (ares-install) e abre (ares-launch)
./scripts/deploy.sh --no-launch
```

O app aparece na lista de apps da TV como **Free My TV**.

## Configuração (`config.js` campo a campo)

O `app/config.js` é mesclado por cima de [`app/config.example.js`](app/config.example.js). Ele está no `.gitignore`: guarde nele as suas chaves e preferências.

| Campo | Padrão | O que faz |
|---|---|---|
| `name` | `''` | Seu nome. Só o assistente de voz usa |
| `city` | São Paulo | `{ name, lat, lon, timezone }` do clima (Open-Meteo). Ache lat/lon em [open-meteo.com](https://open-meteo.com/en/docs) |
| `dock` | YouTube, Netflix, Spotify, Twitch, Crunchyroll, HBO Max, Prime Video, Apple TV, Globoplay | Apps de streaming fixos no começo do carrossel, na ordem. Cada item tem `id` (appId do webOS), `name`, `bg` (cor do ícone), `logo` (arquivo em `assets/brands/`, sem `.svg`) e `wide: true` para wordmarks largos. Também aceita `mark` (HTML) no lugar do logo |
| `streamingMatch` | `''` (lista interna) | Regex aplicado ao id e ao nome dos apps instalados. Quem casar vai para o carrossel, o resto vai para **Sistema & utilitários** |
| `appGroups` | `{}` | Força a fileira de um app: `{ 'com.exemplo.app': 'streaming' }` ou `'system'` |
| `hiddenApps` | Disney+, Star+, Pluto TV, LG Sports, 8 Ball Pool, Alerta de esportes | appIds que não aparecem no launcher nem na voz. Eles continuam instalados |
| `clockFont` | `'Inter Display'` | Fonte do relógio. `'Inter Display'` vem empacotada e funciona offline. Alternativas: `'LG Smart UI'` (fonte do sistema da TV), `'Inter'` (Google Fonts, precisa de internet) ou uma fonte sua em `assets/fonts/` com `@font-face`. A SF Pro da Apple não pode ser redistribuída |
| `inputs` | HDMI 1, HDMI 2, AirPlay, Navegador | Fileira de entradas: `{ icon, cap, app }`. `icon` pode ser `hdmi`, `airplay`, `globe` ou `brand:<arquivo>` (ex.: `brand:playstation5`) |
| `idleMinutes` | `2` | Minutos sem tocar no controle até entrar o modo ocioso |
| `screenOffMinutes` | `30` | Minutos no modo ocioso até apagar a tela (a TV continua ligada) |
| `geminiKey` | `''` | Chave do Gemini para o assistente de voz (grátis em [aistudio.google.com/apikey](https://aistudio.google.com/apikey)) |
| `geminiModel` / `voiceModel` | flash-lite | Modelos do Gemini. O `voiceModel` é tentado primeiro e o `geminiModel` é o reserva |
| `voiceThinking` | `'low'` | Quanto o modelo pensa: `minimal`, `low`, `medium` ou `high` |
| `voiceHints` | `''` | Dicas para a voz entender nomes que a TV transcreve errado |
| `spotifyClientId` / `spotifyClientSecret` | `''` | App grátis no [Spotify Developer](https://developer.spotify.com/dashboard). Usado só para busca: a música toca no app do Spotify da TV |
| `rootDaemon` | `false` | `true` só em TV com root + Homebrew Channel. Liga abrir sempre, voz, PIP e "Apps abertos" |

**Achar o `id` de um app instalado:** `ares-install --device minhatv --list`, ou, com root, `luna-send -n 1 luna://com.webos.applicationManager/listLaunchPoints '{}'`.

## Root (opcional): abrir sempre, voz e PIP

Com a TV rooteada (ex.: [RootMyTV](https://rootmy.tv) ou [faultmanager-autoroot](https://github.com/throwaway96/faultmanager-autoroot), conforme o firmware) e o [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel) com o serviço elevado, ligue `rootDaemon: true`. Na primeira abertura, o launcher instala um serviço pequeno (`app/system/fmtvd.sh`) em `/var/lib/webosbrew/`, que roda no boot e:

- abre o launcher quando a TV liga e quando a home da LG aparece (botão Home, sair de um app). Tem trava anti-loop: no máximo 3 aberturas por minuto;
- escuta o botão de microfone em qualquer app e passa o áudio para o assistente (`app/system/voiceagent.js` → Gemini);
- monta o HDMI na saída secundária para o PIP (`app/system/pip.sh`).

Para voltar à home original: **Ajustes rápidos → Home da LG** (vale até você abrir outro app) ou **Abrir sempre aqui: não** (desliga de vez). Detalhes em [`docs/specs/001-home-daemon.md`](docs/specs/001-home-daemon.md), [`002-ia-no-controle.md`](docs/specs/002-ia-no-controle.md) e [`004-pip.md`](docs/specs/004-pip.md).

> Com root, dá para impedir que a expiração do Developer Mode apague os apps. A ordem segura: root → Homebrew elevado → SSH root testado → `devmode_enabled` como diretório → só então remover o app Developer Mode. Nunca remova o Developer Mode antes de ter root.

**Controle:** as setas navegam, **OK** abre, **Voltar** sobe para o carrossel ou fecha o seletor, e o **vermelho** fecha o app em foco em "Apps abertos". No PIP, **OK** abre o painel.

## Atualizar e desinstalar

- **Atualizar:** `git pull`, suba a `version` em `app/appinfo.json` e rode `./scripts/deploy.sh` de novo. Seu `config.js` é mantido.
- **Desinstalar o app:** `ares-install --device minhatv --remove org.webos.freemytv`.
- **Desinstalar o serviço root:** `rm /var/lib/webosbrew/init.d/fmtv && rm -r /var/lib/webosbrew/fmtv` (via SSH root) e reinicie a TV.

## Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| `ares-install ... All configured authentication methods failed` ou timeout | O **IP da TV mudou** (DHCP) e agora aponta para outro aparelho | Fixe o IP da TV no roteador e atualize: `ares-setup-device --modify minhatv -i "host=<novo IP>"` |
| O app sumiu da TV | A sessão do **Developer Mode expirou** | Abra o app Developer Mode, renove a sessão e rode o deploy de novo |
| Clima "indisponível" | TV sem internet ou `city` errada | Confira lat/lon e o fuso (`timezone`) |
| Um app não abre pelo carrossel | `id` errado no `dock` | Confira o appId com `ares-install --list` |
| A voz não responde | Sem root, `geminiKey` vazia ou cota do Gemini esgotada | Confira `rootDaemon: true` e a chave. Os logs do serviço ficam em `/tmp` na TV |
| PIP: "Sem sinal no HDMI" | Aparelho do HDMI desligado | Ligue o console ou o aparelho e escolha a porta no painel |
| Fundo preto | Sem internet ou plano de fundo "Preto (OLED)" | Ajustes rápidos → Plano de fundo |
| Depurar na TV | — | `ares-inspect --device minhatv org.webos.freemytv` abre o DevTools. Com root, a DevTools fica na porta 9998 (`scripts/tv-eval.mjs`) |

## Prompts para usar com IA

Prompts prontos para colar no **Claude Code**, **Codex** ou outro agente de código aberto na pasta do projeto. Troque o que está entre `<>`.

**Instalar na minha TV**
```text
Quero instalar este launcher na minha TV LG <modelo, ex.: OLED C1> com webOS <versão>. Leia o README.pt-BR.md e me guie
passo a passo: Developer Mode, ares-setup-device (IP <IP da TV>), .env, app/config.js com a cidade <cidade> e o deploy.
Rode os comandos que puder e pare para me pedir o que só eu consigo fazer na TV (passphrase, confirmar na tela).
```

**Adicionar um app ao carrossel**
```text
Adicione o app <nome, ex.: Disney+> ao carrossel de streaming. Descubra o appId real (ares-install --list ou listLaunchPoints),
não invente. Siga o padrão dos ícones: SVG branco em app/assets/brands/<nome>.svg (Simple Icons, se houver), cor de fundo
oficial da marca em "bg" e mesmo tamanho dos outros. Mude só o meu app/config.js e registre a fonte do logo em SOURCES.md.
```

**Trocar a cidade do clima**
```text
Troque a cidade do clima para <cidade, estado/país>. Ache lat, lon e timezone corretos (Open-Meteo) e atualize "city" no
meu app/config.js. Não mexa no config.example.js.
```

**Mudar fonte ou cores**
```text
Quero o relógio com a fonte <fonte> e um visual <descrição, ex.: mais quente, menos contraste>. Se a fonte tiver licença
livre (OFL), empacote o .woff2 em app/assets/fonts com @font-face e use clockFont no config. Mostre um screenshot antes e
depois em 1920x1080 sem mudar o layout.
```

**Criar uma fileira nova**
```text
Crie uma fileira "<nome, ex.: Jogos>" abaixo de "Sistema & utilitários" com os apps <lista ou critério>. Siga o padrão
de RAILS e addRailItem em app/index.html, mantenha a navegação pelas setas e o código em ES5 (Chromium 79), e deixe os
itens configuráveis no config.
```

**Depurar um app que não abre**
```text
O app <nome> não abre pelo launcher (toast "<mensagem>"). Investigue: confira o appId com listLaunchPoints, veja o
console com ares-inspect e rode o launch via luna. Explique a causa antes de corrigir.
```

**Mudar quando a tela apaga**
```text
Quero que o modo ocioso entre depois de <N> minutos e a tela apague depois de <M> minutos. Ajuste idleMinutes e
screenOffMinutes no meu config.js e explique como testar sem esperar.
```

## Arquitetura

```mermaid
flowchart LR
    subgraph TV["TV LG (webOS)"]
        L["Launcher<br/>app/index.html"] -->|luna:// applicationManager| AM["Apps e entradas"]
        L -->|fetch| OM["Open-Meteo<br/>(clima)"]
        L -->|vídeo| AE["Aerials da Apple<br/>(streaming)"]
        L -->|location.replace| P["PIP<br/>app/pip.html"]
        subgraph Root["Com root (Homebrew Channel)"]
            D["fmtvd.sh<br/>(boot, Home, microfone)"] --> V["voiceagent.js"]
            P --> PS["pip.sh<br/>(HDMI na SUB0, som)"]
        end
        D -->|abre| L
        V -->|Gemini| G["Google Gemini"]
        V -->|relaunch com voz| L
        L -->|exec| HB["hbchannel.service"]
    end
    Dev["Seu computador<br/>scripts/deploy.sh"] -->|ares-package/install| L
```

```
app/
  index.html            launcher (HTML + CSS + JS, ES5)
  pip.html, pip/        tela do PIP (core.js testado, twitch.js, pip.js)
  config.example.js     configuração padrão (versionada)
  config.js             sua configuração (gitignored)
  aerials.js            catálogo dos 289 vídeos de fundo
  system/               serviços root: fmtvd.sh, voiceagent.js, pip.sh, init.d-fmtv
  assets/brands/        logos (fontes em SOURCES.md)
  assets/fonts/         Inter Display (OFL)
scripts/                deploy.sh, tv-root.mjs, tv-eval.mjs, tv-shot.sh, limpeza-tv.sh
test/                   testes (node --test test/*.test.js)
docs/                   specs, roadmap, limpeza da TV, screenshots
```

**Limites do webOS 6 (Chromium 79)** que guiaram o código: nada de `backdrop-filter` sobre vídeo (o vídeo roda num plano de hardware), um único `<video>` no fundo, sem `aspect-ratio` nem `gap` em flexbox, JS em ES5 e só animações de `transform`/`opacity`.

**Testes:** `node --test test/*.test.js` (lógica do PIP e o `pip.sh` com um `luna-send` falso).

## Segurança

- `app/config.js` e `.env` ficam fora do git. Nunca versione chaves.
- A chave do Gemini vai dentro do `.ipk` instalado na TV (é um app web e roda no cliente). Restrinja a chave à Generative Language API no Google Cloud.
- O serviço root roda como root na TV: leia `app/system/` antes de ligar `rootDaemon`.

## Créditos e licenças

- Código: **MIT** ([`LICENSE`](LICENSE)). Começou como fork do [FreeMyTvWebOS](https://github.com/danielthejoker18/FreeMyTvWebOS) (MIT, © 2026 Daniel) e foi reescrito.
- Fonte **Inter / Inter Display** de Rasmus Andersson, **SIL Open Font License 1.1** ([`app/assets/fonts/Inter-OFL.txt`](app/assets/fonts/Inter-OFL.txt)).
- Ícones de marca: [Simple Icons](https://simpleicons.org) (CC0) e Wikimedia Commons; veja [`app/assets/brands/SOURCES.md`](app/assets/brands/SOURCES.md). **Logos e nomes são marcas registradas dos respectivos donos** e aparecem só como atalhos para os apps, sem endosso.
- Vídeos aerial: servidos diretamente pelos servidores da Apple (nada é redistribuído aqui). Catálogo levantado do Lumen Launcher.
- Clima: [Open-Meteo](https://open-meteo.com) (CC BY 4.0).
- Comunidade webOS homebrew: [webosbrew](https://www.webosbrew.org), Homebrew Channel, RootMyTV, faultmanager-autoroot.

## Playlists do autor

Música que eu escuto enquanto construo isto. O autor (@wabe) é DJ e produtor de música eletrônica.

- [PROGRESSIVE H A U S](https://open.spotify.com/playlist/1x59JEpekAHTtSm4ITKRs2): progressive e melodic house
- [W A B E H A U S](https://open.spotify.com/playlist/6XQBBoTg7yuku3jscVEzm6): house
- [TECHNO WABE](https://open.spotify.com/playlist/69nY6nGEjGjY3Q5ssyC9ZS): techno
- [DeeP Haus](https://open.spotify.com/playlist/2tUwfUHYnb2SvemNOh3XvV): deep house
- [W A B E Z A D A](https://open.spotify.com/playlist/6ZQv721uMJPVksYXRXZiAA)
- [ROAD](https://open.spotify.com/playlist/6Nxr2GZ1yuzfs4oAT2Ejjj)
- [Perfil no Spotify](https://open.spotify.com/user/12142982263)
