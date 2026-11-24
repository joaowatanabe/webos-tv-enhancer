// Configuração padrão do launcher. NÃO coloque dados pessoais aqui.
// Pra personalizar: copie este arquivo para app/config.js (que está no .gitignore)
// e troque só o que quiser. O config.js é mesclado por cima deste arquivo.
window.LAUNCHER_DEFAULTS = {
    // Seu nome (usado só pelo assistente de voz). Vazio = sem nome.
    name: '',

    // Cidade do clima (Open-Meteo, sem chave). Ache lat/lon em https://open-meteo.com/en/docs
    city: { name: 'São Paulo', lat: -23.5505, lon: -46.6333, timezone: 'America/Sao_Paulo' },

    // Carrossel de apps (fileira única no topo): estes vêm primeiro, na ordem que você usa; os demais apps
    // instalados entram depois, sozinhos. "id" é o appId do webOS (veja com `ares-install --device <tv> --list`
    // ou `luna-send -n 1 luna://com.webos.applicationManager/listLaunchPoints '{}'`).
    // "logo" = arquivo em assets/brands/ (wide: true pra wordmark largo); "bg" = cor de fundo do ícone.
    dock: [
        { id: 'youtube.leanback.v4', name: 'YouTube', bg: '#ff0033', logo: 'youtube' },
        { id: 'netflix', name: 'Netflix', bg: '#0b0b0f', logo: 'netflix' },
        { id: 'spotify-beehive', name: 'Spotify', bg: '#1db954', logo: 'spotify' },
        { id: 'tv.twitch.tv.starshot.lg', name: 'Twitch', bg: '#9146ff', logo: 'twitch' },
        { id: 'com.crunchyroll.webapp', name: 'Crunchyroll', bg: '#f47521', logo: 'crunchyroll' },
        { id: 'com.wbd.stream', name: 'HBO Max', bg: '#0b1cff', logo: 'hbomax', wide: true },
        // O SVG amazonprime do simple-icons fica minúsculo no tile; wordmark em texto lê melhor.
        { id: 'amazon', name: 'Prime Video', bg: '#0b1f3a', mark: '<span class="wd" style="color:#1ab7ea">prime<span style="color:#fff">video</span></span>' },
        { id: 'com.apple.appletv', name: 'Apple TV', bg: '#060608', logo: 'appletv', wide: true },
        { id: 'globoplaywebos', name: 'Globoplay', bg: '#12101a', logo: 'globoplay', wide: true }
    ],

    // Streaming x sistema: os apps instalados que casam com este regex (id ou nome) entram no carrossel de streaming;
    // o resto vai pra fileira "Sistema & utilitários". Vazio = padrão interno (netflix|youtube|twitch|disney|...).
    streamingMatch: '',
    // Força a fileira de um app específico: { 'com.exemplo.app': 'streaming' } ou { 'com.exemplo.app': 'system' }.
    appGroups: {},

    // Fonte do relógio. 'Inter Display' vem empacotada no app (assets/fonts, licença OFL), não precisa de internet.
    // Alternativas: 'LG Smart UI' (fonte do sistema da LG, já está na TV), 'Inter' (Google Fonts, precisa de internet)
    // ou qualquer fonte que você empacotar em assets/fonts com um @font-face no index.html.
    // SF Pro (Apple) não pode ser redistribuída, por isso não vem no app.
    clockFont: 'Inter Display',

    // Apps instalados que não aparecem no launcher nem no assistente de voz (continuam instalados na TV).
    hiddenApps: [
        'com.disney.disneyplus-prod',   // Disney+
        'com.disney.alch.prod.lrd.app', // Star+
        'com.plutotv.app',              // Pluto TV
        'epoxyaisports',                // LG Sports Playbook
        'com.miniclip.eightballpool',   // 8 Ball Pool
        'com.webos.app.sportsteamsettings' // Alerta de esportes (LG Sports)
    ],

    // Fileira "Entradas & dispositivos". icon: nome de ícone interno ou 'brand:<arquivo>' de assets/brands/.
    inputs: [
        { icon: 'hdmi', cap: 'HDMI 1', app: 'com.webos.app.hdmi1' },
        { icon: 'hdmi', cap: 'HDMI 2', app: 'com.webos.app.hdmi2' },
        { icon: 'airplay', cap: 'AirPlay', app: 'airplay' },
        { icon: 'globe', cap: 'Navegador', app: 'com.webos.app.browser' }
    ],

    // Chave do Gemini pro assistente de voz (opcional). Chave grátis em https://aistudio.google.com/apikey
    // Atenção: a chave vai dentro do .ipk instalado na TV. Restrinja-a à Generative Language API.
    geminiKey: '',
    geminiModel: 'gemini-flash-lite-latest',
    // Modelo do assistente de voz: mais capaz que o geminiModel (entende melhor a transcrição da LG).
    // Se demorar mais de 15 s, cai pro geminiModel.
    // O launcher manda o ÁUDIO da fala (não só a transcrição da LG): o flash-lite entende bem e responde em ~1,5 s.
    voiceModel: 'gemini-3.5-flash-lite',
    // Quanto o modelo pensa antes de responder: 'minimal' (~2 s), 'low' (~5 s), 'medium', 'high' (mais lento e mais esperto).
    voiceThinking: 'low',
    // Dicas pessoais pro assistente entender a transcrição (gostos, nomes que a TV erra). Ex.:
    // 'Ouço lo-fi pra estudar: "louvor" e "Lou Fay" quase sempre são lo-fi.'
    voiceHints: '',

    // Spotify pelo assistente de voz (opcional): crie um app grátis em https://developer.spotify.com/dashboard
    // e copie o Client ID e o Client Secret. Serve só pra busca; a música toca no app do Spotify da TV.
    spotifyClientId: '',
    spotifyClientSecret: '',

    // Recursos que exigem TV com root + Homebrew Channel (veja docs/specs/001-home-daemon.md):
    // abrir sempre no launcher e botão "Home da LG".
    // Modo ocioso: minutos sem tocar no controle até o vídeo assumir, e minutos nesse modo até apagar a tela.
    idleMinutes: 2,
    screenOffMinutes: 30,

    rootDaemon: false
};
