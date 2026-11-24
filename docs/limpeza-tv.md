# Limpeza da LG C1 (webOS 6) — RAM, Processos e Telemetria

Registro da limpeza executada na TV LG OLED C1 (`<IP-DA-TV>`) sem modificar partições somente leitura (`squashfs`/`overlay` em `/`, `/etc`, `/usr`), preservando todos os apps de uso pessoal, serviços de voz, Homebrew Channel, LG Input Hook, Life's Good Without Spying, Free My TV (`org.webos.freemytv`), `/var/lib/webosbrew/fmtv/*`, bloqueio de atualização e `/var/luna/preferences/devmode_enabled`.

---

## 1. Medição ANTES vs DEPOIS

### Comparativo resumido

| Métrica | ANTES | DEPOIS | Diferença |
|---|---:|---:|---:|
| `free -m` — `Mem used` | 2016 MB | 1952 MB | **-64 MB** |
| `free -m` — `Mem free` | 55 MB | 104 MB | **+49 MB** |
| `free -m` — `Mem buff/cache` | 543 MB | 559 MB | +16 MB |
| `free -m` — `Mem available` | 519 MB | 586 MB | **+67 MB** |
| `free -m` — `Swap used / total` | 269 / 599 MB | 311 / 599 MB | +42 MB |
| `memorymanager/getCurrentMemState` — `usable` | 752 MB (`normal`) | 783 MB (`normal`, pico 796 MB) | **+31 a +44 MB** |

> **Contexto da medição:** durante todo o procedimento o app **Twitch** (`tv.twitch.tv.starshot.lg`) permaneceu em primeiro plano (~154–182 MB RSS) e **YouTube**, **Netflix**, **Navegador**, **AirPlay**, **Home** e **Voz** continuaram carregados em memória (nenhum deles foi fechado).

### Saídas brutas — ANTES

```text
# free -m (SSH)
Mem: total 2615, used 2016, free 55, buff/cache 543, available 519 MB
Swap: total 599, used 269 MB

# luna://com.webos.memorymanager/getCurrentMemState '{}'
{"prevLevel":"normal","usable":752,"returnValue":true,"currentLevel":"normal"}
```

### Saídas brutas — DEPOIS

```text
# free -m (SSH)
              total        used        free      shared  buff/cache   available
Mem:           2615        1952         104          15         559         586
Swap:           599         311         288

# luna://com.webos.memorymanager/getCurrentMemState '{}'
# Logo após fechar com.webos.app.lgchannels:
{"prevLevel":"normal","usable":796,"returnValue":true,"currentLevel":"normal"}
# Após confirmar adCookie="off":
{"prevLevel":"normal","usable":783,"returnValue":true,"currentLevel":"normal"}
```

---

## 2. Estado pré-existente (já configurado antes desta limpeza)

- `/etc/hosts` gerenciado pelo **Life's Good Without Spying** (`nospy-ctl.sh status`): `hosts=ours`, `blocklist=301`, `autostart=on`, com bloqueio ativo em `domains.acr=on`, `domains.smartad=on`, `domains.dashboard=on`, `domains.telemetry=on`, `domains.updates=on` (e `domains.lgrecommends=off`, `domains.lgchannels=off`, `ads.stop=off`, `voice.stop=off`). **Não alterado** nesta tarefa.
- Configurações Luna que **já estavam desligadas**:
  - Categoria `option`: `livePlus: "off"`, `faultLogUpload: false`, `livePromotion: "off"`, `promotionStreamer: "off"`, `webOSPromotionVideo: "off"`, `channelplusPopup: "off"`.
  - Categoria `general`: `homePromotion: "off"`, `screenSaverAd: "off"`, `customizedAd: "off"`, `adCookie: "off"`, `aiNudge: "off"`, `aiChannel: "off"`, `personalRecommend.value: "off"`.
  - Categoria `other`: `contentRecommendation: "off"`, `care365.value: "off"`, `weatherAllowed: false`.
  - `eulaStatus`: `acrAllowed: false`, `acrGdprAllowed: false`, `remoteDiagAllowed: false`, `thirdPartySharingAllowed: false`, `cookiesAllowed: false`, `customadsAllowed: false`.
- Daemons `livepick`, `acr2`, `adoverlay-service` e `crashreportd.service`: já não estavam em execução.

---

## 3. O que foi removido / desligado (comandos usados)

### 3.1. Remoção dos 3 apps solicitados (via `appInstallService/remove`)

Removidos de `/media/cryptofs` (caminho reversível via loja LG Apps):

| App | `appId` | Comando usado |
|---|---|---|
| LG Gaming Portal | `com.twin.app.gamingportal` | `node scripts/tv-root.mjs 'luna-send -n 1 luna://com.webos.appInstallService/remove "{\"id\":\"com.twin.app.gamingportal\"}"'` |
| Mercado Play | `com.mercadolibre.mercadoplay` | `node scripts/tv-root.mjs 'luna-send -n 1 luna://com.webos.appInstallService/remove "{\"id\":\"com.mercadolibre.mercadoplay\"}"'` |
| Apple Music | `com.apple.applemusic` | `node scripts/tv-root.mjs 'luna-send -n 1 luna://com.webos.appInstallService/remove "{\"id\":\"com.apple.applemusic\"}"'` |

### 3.2. Configurações de privacidade, ACR, anúncios e telemetria (via `com.webos.settingsservice/setSystemSettings`)

1. **Revogação de acordos de telemetria/ACR/anúncios no `eulaStatus`** (preservando explicitamente `generalTermsAllowed: true`, `networkAllowed: true`, `voiceAllowed: true` e `voice2Allowed: true` para não afetar loja, rede nem serviços de voz):
   - Alterados de `true` → `false`: `acrOnAllowed`, `acrAdAllowed`, `customAdAllowed`, `marketingOnAllowed`, `shoppingOnAllowed`, `additionalDataAllowed`, `chpAllowed`.
   ```sh
   node scripts/tv-root.mjs 'luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings "{\"settings\":{\"eulaStatus\":{\"additional3Allowed\":false,\"additionalDataAllowed\":false,\"takeOnAllowed\":false,\"additional2Allowed\":false,\"additional1Allowed\":false,\"marketingOnAllowed\":false,\"generalTermsAllowed\":true,\"chpAllowed\":false,\"customAdAllowed\":false,\"remoteDiagAllowed\":false,\"acrOnAllowed\":false,\"thirdPartySharingAllowed\":false,\"networkAllowed\":true,\"shoppingOnAllowed\":false,\"cookiesAllowed\":false,\"customadsAllowed\":false,\"additional5Allowed\":false,\"acrAllowed\":false,\"voice2Allowed\":true,\"voiceAllowed\":true,\"additional4Allowed\":false,\"acrGdprAllowed\":false,\"acrAdAllowed\":false}}}"'
   ```

2. **Categoria `option`** (`dbgLogUpload: false`, `watchedListCollection: "off"`, `hbbTvDeviceId: "off"`, `hbbTvDnt: "on"`, `channelplus: "off"`):
   ```sh
   node scripts/tv-root.mjs 'luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings "{\"category\":\"option\",\"settings\":{\"dbgLogUpload\":false,\"watchedListCollection\":\"off\",\"hbbTvDeviceId\":\"off\",\"hbbTvDnt\":\"on\",\"channelplus\":\"off\"}}"'
   ```

3. **Categoria `general`** (`lmt: "on"` = Limit Ad Tracking ligado, `doNotSellMyPersonalInformation: "on"`, e confirmação de `adCookie: "off"`):
   ```sh
   node scripts/tv-root.mjs 'luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings "{\"category\":\"general\",\"settings\":{\"lmt\":\"on\",\"doNotSellMyPersonalInformation\":\"on\"}}"'
   # Observação: ao alterar lmt/doNotSellMyPersonalInformation, o webOS mudou adCookie para "on"; revertido explicitamente para "off":
   node scripts/tv-root.mjs 'luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings "{\"category\":\"general\",\"settings\":{\"adCookie\":\"off\"}}"'
   ```

### 3.3. Daemons de telemetria, anúncios, LG Channels e pré-carregamento parados em tempo de execução

Sem alterar arquivos em partições somente leitura (`/` e `/etc` são `squashfs`/`overlay` `ro`):

```sh
ssh -i ~/.ssh/lgc1_root root@<IP-DA-TV> 'systemctl stop rdxd.service uploadd.service nudge.service remotelogger.service lgchannelurl.service preload-manager.service; pkill -x admanager 2>/dev/null || true'
```

| Serviço / Processo | Função | RAM aprox. antes | Estado depois |
|---|---|---:|---|
| `rdxd.service` (`/usr/sbin/rdxd -s`) | Diagnóstico remoto / upload de relatórios | ~2,1 MB | `inactive` |
| `uploadd.service` (`/usr/sbin/uploadd`) | Upload de telemetria/logs para a LG | ~4,4 MB | `inactive` |
| `nudge.service` (`/usr/sbin/nudge`) | Recomendações e banners promocionais (Nudge) | ~2,7 MB | parado (`failed`) |
| `remotelogger.service` (`/usr/sbin/remotelogger`) | Logger remoto LG | ~0,7 MB | `inactive` |
| `lgchannelurl.service` (`/usr/sbin/lgchannelurl`) | Atualizador de URLs do LG Channels | ~2,4 MB | `inactive` |
| `preload-manager.service` (`/usr/bin/webos-preload-manager`) | Pré-carrega apps periodicamente em RAM (`lgchannels`, `home`, `netflix`, `youtube`, `browser`, etc.) | ~2,0 MB + evita recargas | `inactive` |
| `/usr/sbin/admanager` (sobe sob demanda via `ls-hubd`) | Gerenciador de anúncios LG | ~4,3 MB | parado |

### 3.4. App em pré-carregamento fechado

```sh
node scripts/tv-root.mjs 'luna-send -n 1 luna://com.webos.applicationManager/closeByAppId "{\"id\":\"com.webos.app.lgchannels\"}"'
```

- `com.webos.app.lgchannels` (LG Channels): consumia **~48,2 MB RSS** em segundo plano (prioridade 1 no `preload-manager`). Fechado com `returnValue: true`. Como `preload-manager.service` foi parado antes, ele não voltou a ser pré-carregado.

---

## 4. Como desfazer cada item

1. **Reinstalar os 3 apps removidos** (`LG Gaming Portal`, `Mercado Play`, `Apple Music`):
   - Abrir o app **Apps** (LG Content Store, `com.webos.app.discovery`) na TV, buscar pelo nome e clicar em **Instalar**.
2. **Reverter `eulaStatus`** (reaceitar termos revogados):
   ```sh
   node scripts/tv-root.mjs 'luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings "{\"settings\":{\"eulaStatus\":{\"additional3Allowed\":false,\"additionalDataAllowed\":true,\"takeOnAllowed\":false,\"additional2Allowed\":false,\"additional1Allowed\":false,\"marketingOnAllowed\":true,\"generalTermsAllowed\":true,\"chpAllowed\":true,\"customAdAllowed\":true,\"remoteDiagAllowed\":false,\"acrOnAllowed\":true,\"thirdPartySharingAllowed\":false,\"networkAllowed\":true,\"shoppingOnAllowed\":true,\"cookiesAllowed\":false,\"customadsAllowed\":false,\"additional5Allowed\":false,\"acrAllowed\":false,\"voice2Allowed\":true,\"voiceAllowed\":true,\"additional4Allowed\":false,\"acrGdprAllowed\":false,\"acrAdAllowed\":true}}}"'
   ```
   *(Ou pela interface da TV: Configurações → Geral → Sistema → Informações Adicionais → Acordos de Usuário.)*
3. **Reverter categoria `option`**:
   ```sh
   node scripts/tv-root.mjs 'luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings "{\"category\":\"option\",\"settings\":{\"dbgLogUpload\":true,\"watchedListCollection\":\"on\",\"hbbTvDeviceId\":\"on\",\"hbbTvDnt\":\"off\",\"channelplus\":\"on\"}}"'
   ```
4. **Reverter categoria `general`**:
   ```sh
   node scripts/tv-root.mjs 'luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings "{\"category\":\"general\",\"settings\":{\"lmt\":\"off\",\"doNotSellMyPersonalInformation\":\"off\",\"adCookie\":\"off\"}}"'
   ```
5. **Religar os serviços systemd parados** (ou simplesmente reiniciar a TV):
   ```sh
   ssh -i ~/.ssh/lgc1_root root@<IP-DA-TV> 'systemctl start rdxd.service uploadd.service nudge.service remotelogger.service lgchannelurl.service preload-manager.service'
   ```
   *(O `/usr/sbin/admanager` é ativado automaticamente pelo `ls-hubd` se algum serviço o requisitar.)*
6. **Reabrir o LG Channels** (caso queira usar): basta abrir o ícone **LG Channels** normalmente ou rodar:
   ```sh
   node scripts/tv-root.mjs 'luna-send -n 1 luna://com.webos.applicationManager/launch "{\"id\":\"com.webos.app.lgchannels\"}"'
   ```

---

## 5. O que persiste vs o que volta depois de um reboot

| Item | Persiste no reboot? | Motivo |
|---|---|---|
| Remoção de `com.twin.app.gamingportal`, `com.mercadolibre.mercadoplay`, `com.apple.applemusic` | **Sim** | Apps de `/media/cryptofs` desinstalados via `appInstallService/remove`. |
| Configurações Luna (`eulaStatus`, `option`, `general`) | **Sim** | Gravadas em DB8 e `/var/luna/preferences/` (partição gravável). |
| Bloqueio de `/etc/hosts` (Life's Good Without Spying) | **Sim** | Reaplicado no boot via `/var/lib/webosbrew/init.d/50-lifesgoodwithoutspying`. |
| Parada dos daemons (`rdxd`, `uploadd`, `nudge`, `remotelogger`, `lgchannelurl`, `preload-manager`, `admanager`) | **Não (volta no boot)** | `/lib/systemd/system` e `/etc/systemd/system` ficam em partição somente leitura (`squashfs`/`overlay` `ro`); `systemctl stop` atua só na sessão atual. |
| Fechamento de `com.webos.app.lgchannels` em RAM | **Não (volta se `preload-manager` subir no boot)** | O `preload-manager` tem `com.webos.app.lgchannels` com `staticPriority: 1`, `preloadType: "periodic"`. |

Para reaplicar tudo rapidamente após um reboot, basta rodar `./scripts/limpeza-tv.sh` no Mac.

---

## 6. Processos que mais consomem RAM (DEPOIS) e análise de segurança

Top processos por `VmRSS` após a limpeza (com Twitch em primeiro plano):

| RSS (DEPOIS) | PID | Processo / App | Classificação | Seguro parar? |
|---:|---:|---|---|---|
| 153,7 MB | 5655 | `WebAppMgr` renderer → `tv.twitch.tv.starshot.lg` (**Twitch**) | App protegido (em primeiro plano) | Não mexer (em uso pelo dono) |
| 122,0 MB | 2841 | `WebAppMgr` (processo principal / browser engine webOS) | Infraestrutura de todos os web apps (inclui Free My TV) | **Não** |
| 81,0 MB | 8171 | `youtube.leanback.v4` (**YouTube** / Cobalt) | App protegido (pré-carregado / em segundo plano) | **Não mexido** (protegido). Pode fechar manualmente se não estiver usando (`closeByAppId`) |
| 77,1 MB | 2124 | `com.webos.app.home` (**Home nativa LG**) | **Não fechado de propósito** — app de sistema que o `fmtvd` observa para redirecionar para o launcher Free My TV; a TV relança automaticamente e fechar pode atrapalhar o fluxo do launcher | **Não fechar** |
| 65,4 MB | 1913 | `surface-manager` | Compositor gráfico do webOS | **Não** |
| 54,5 MB | 8296 | `netflix` (**Netflix**) | App protegido (pré-carregado / em segundo plano) | **Não mexido** (protegido). Pode fechar manualmente se não estiver usando (`closeByAppId`) |
| 35,6 MB | 8778 | `WebAppMgr` renderer → `org.webos.freemytv` (**Free My TV**) | Launcher principal (protegido) | **Não** |
| 30,8 MB | 5515 | `WebAppMgr` renderer → `airplay` (**AirPlay UI**) | **Não fechado de propósito** — o dono usa AirPlay pelo Mac; fechar pode desligar o receptor até reiniciar a TV | **Não fechar** |
| 26,2 MB | 9037 | `com.webos.app.voice` (**Voz**) | Serviço de voz (protegido) | **Não** |
| 19,2 MB | 2791 | `ss.gateway` | Gateway de serviços de sistema webOS | **Não** |
| 15,5 MB | 8404 | `com.webos.app.browser` (**Navegador Web**, +2 zygotes) | App protegido (pré-carregado em segundo plano) | **Não mexido** (protegido). Seguro fechar sob demanda quando não estiver navegando |
| 15,5 MB | 2531 | `micomservice` | Controle de hardware/energia (MICOM) | **Não** |
| 15,1 MB | 5025 | `WebAppMgr --type=utility` | Processo utilitário do motor web | **Não** |
| 14,1 MB | 1893 | `legacy-broadcast-atsc` | Sintonizador / pipeline de TV aberta | Não mexer (usado pelo sistema de TV) |
| 12,7 MB | 3074 | `org.webosbrew.hbchannel.service` | Homebrew Channel (protegido) | **Não** |
| 12,4 MB | 2184 | `iconnectivity` | Conectividade de rede/dispositivos | **Não** |
| 11,6 MB | 15796 | `starfish-media-pipeline` | Decodificação de vídeo ativa (Twitch) | **Não** |
| 11,1 MB | 3561 | `com.webos.service.homeconnect` | Painel de Controle / conexões domésticas | Não mexer |
| 10,0 MB | 3291 | `lginput2` | Controle remoto / Magic Remote | **Não** |
| 9,2 MB | 3611 | `sdx` | Serviço de conta/assinatura LG (usado por loja/apps) | Não mexer |
| 8,9 MB | 3321 | `mojodb-luna` | Banco DB8 do webOS | **Não** |
| 8,8 MB | 2885 | `MaliitServer` | Teclado virtual na tela | **Não** |
| 8,2 MB | 5693 | `pbs` | Playback/broadcast service | **Não** |
| 7,1 MB | 2119 | `com.webos.app.inputcommon` (`com.webos.app.hdmi1`) | Entrada HDMI 1 | **Não** |
| 7,0 MB | 3438 | `SettingsService` | Configurações do sistema | **Não** |

---

## 7. Lista de apps (`listLaunchPoints`) DEPOIS

Todos os 27 apps restantes retornados por `luna://com.webos.applicationManager/listLaunchPoints '{}'`. Os 3 removidos (`com.twin.app.gamingportal`, `com.mercadolibre.mercadoplay`, `com.apple.applemusic`) não aparecem mais; **Twitch** e todos os demais apps protegidos seguem presentes:

1. `youtube.leanback.v4` — YouTube
2. `netflix` — Netflix
3. `com.crunchyroll.webapp` — Crunchyroll
4. `amazon` — Prime Video
5. `com.wbd.stream` — HBO Max
6. `com.disney.disneyplus-prod` — Disney+
7. `com.disney.alch.prod.lrd.app` — Star+
8. `com.apple.appletv` — Apple TV
9. `spotify-beehive` — Spotify - Músicas e podcasts
10. `tv.twitch.tv.starshot.lg` — Twitch
11. `amazon.alexa.view` — Amazon Alexa
12. `com.webos.app.discovery` — Apps
13. `com.webos.app.homeconnect` — Painel de Controle
14. `com.webos.app.roomconnect` — Compartilhamento de Ambiente para Ambiente
15. `com.webos.app.lgchannels` — LG Channels *(app de sistema em partição `ro`; serviço e processo foram parados, mas o ícone permanece)*
16. `com.webos.app.igallery` — Galeria de Arte
17. `com.webos.app.sportsteamsettings` — Alerta de esportes
18. `com.webos.app.browser` — Navegador Web
19. `com.webos.app.mediadiscovery` — Reprodutor de Mídia
20. `globoplaywebos` — Globoplay
21. `com.plutotv.app` — Pluto TV
22. `epoxyaisports` — LG Sports Playbook
23. `com.miniclip.eightballpool` — 8 Ball Pool
24. `ooo.lew.lifesgoodwithoutspying` — Life's Good Without Spying
25. `org.webos.freemytv` — Free My TV
26. `org.webosbrew.hbchannel` — Homebrew Channel
27. `org.webosbrew.inputhook` — LG Input Hook

---

## 8. Recomendações não executadas

1. **Automatizar a parada dos daemons no boot (via `/var/lib/webosbrew/init.d/`)**: se quiser que `systemctl stop` (`rdxd`, `uploadd`, `nudge`, `remotelogger`, `lgchannelurl`, `preload-manager`) e o fechamento de `com.webos.app.lgchannels` sobrevivam a reboots sem precisar rodar `./scripts/limpeza-tv.sh` do Mac, vale criar um script pequeno em `/var/lib/webosbrew/init.d/90-limpeza-tv` (executado após o boot com `sleep 30`). Não criado agora para evitar alterações inesperadas no boot enquanto outro trabalho no launcher está em andamento.
2. **Fechar apps pesados de streaming em segundo plano quando não estiver usando**: **YouTube** (~81–99 MB), **Netflix** (~55–74 MB) e **Navegador Web** (~16–84 MB com zygotes) juntos ocupam ~150–250 MB em background porque o `preload-manager` os pré-carrega no boot (como ele agora está parado nesta sessão, se forem fechados manualmente eles só voltam quando o usuário abrir). Não foram fechados porque estão na lista de apps protegidos.
3. **Domínios extras no Life's Good Without Spying**: em `nospy-ctl.sh status`, `domains.lgrecommends` e `domains.lgchannels` estão `off`. Caso não use LG Channels nem recomendações da LG, ativar esses dois toggles dentro do app bloqueia os domínios deles no `/etc/hosts`. **Atenção:** evite ativar o toggle `ads.stop` do próprio Life's Good Without Spying sem revisar, pois o `ads_execs()` dele inclui `sportsalarm` (Alerta de esportes, que está na lista protegida).
4. **Quick Start+ (`quickStartMode: "on"`)**: hoje está ligado; manter ligado acelera o ligar da TV, mas impede cold boots reais, deixando RAM/swap acumulados por dias. Desligar (`"off"`) ou fazer um reboot completo ocasional devolve mais RAM disponível (especialmente os ~311 MB hoje em swap).
5. **Apps que podem ser revisados no futuro pelo dono**:
   - `com.disney.alch.prod.lrd.app` (**Star+**): o serviço Star+ foi descontinuado/integrado ao Disney+ na América Latina; se não tiver mais uso, pode ser removido via `appInstallService/remove`.
   - `com.webos.app.roomconnect` (Compartilhamento de Ambiente para Ambiente): se não usa outra TV LG na casa, não precisa usar.
   - `com.webos.app.lgchannels`: como reside em partição somente leitura, não foi removido; continuar parando `lgchannelurl.service` + `preload-manager.service` + fechando o processo já elimina o consumo de RAM (~50 MB).
6. **Não fechados de propósito**: `airplay` (usado pelo Mac) e `com.webos.app.home` (observado pelo `fmtvd` para redirecionar ao Free My TV). Não incluir esses dois em scripts automáticos de `closeByAppId`.
