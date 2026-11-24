// Twitch sem login: token de reprodução e lista de lives em português pela GQL pública.
// No navegador vira window.PipTwitch (usa window.PipCore); no Node, module.exports (pra testar no Mac).
(function(root) {
    'use strict';
    var Core = root.PipCore || (typeof require === 'function' ? require('./core.js') : null);
    var CLIENT_ID = 'kimne78kx3ncx6brgo4mv6wki5h1ko'; // Client-ID público do site da Twitch

    // Rede travada não pode prender a tela: 8 s e desiste com Error('timeout').
    function timed(p) {
        return Core.withTimeout(p, 8000, null).then(function(r) { if (!r) throw new Error('timeout'); return r; });
    }

    function gql(query) {
        return timed(fetch('https://gql.twitch.tv/gql', {
            method: 'POST',
            headers: { 'Client-ID': CLIENT_ID, 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: query })
        })).then(function(r) { return r.json(); });
    }

    // login já validado pelo PipCore.parseSource (só letras, números e _).
    function token(login) {
        return gql('{ streamPlaybackAccessToken(channelName:"' + login +
            '", params:{platform:"web", playerBackend:"mediaplayer", playerType:"site"}) { value signature } }')
            .then(function(d) {
                var t = d && d.data && d.data.streamPlaybackAccessToken;
                if (!t || !t.value) throw new Error('offline');
                return t;
            });
    }

    // URL da variante pedida ('1080p60', '720p60'...); cai na primeira se não houver. Canal fora do ar: Error('offline').
    function streamUrl(login, want) {
        return token(login).then(function(t) { return timed(fetch(Core.usherUrl(login, t))); })
            .then(function(r) { if (!r.ok) throw new Error('offline'); return r.text(); })
            .then(function(master) {
                var url = Core.pickVariant(master, want);
                if (!url) throw new Error('offline');
                return url;
            });
    }

    function live(n) {
        return gql('{ streams(first:' + (n || 12) + ', options:{broadcasterLanguages:[PT]}) { edges { node { ' +
            'broadcaster { login displayName } viewersCount title game { displayName } } } } }')
            .then(function(d) {
                var edges = (d && d.data && d.data.streams && d.data.streams.edges) || [];
                return edges.map(function(e) {
                    var s = e.node;
                    return { login: s.broadcaster.login, name: s.broadcaster.displayName, viewers: s.viewersCount,
                        title: s.title || '', game: (s.game && s.game.displayName) || '' };
                });
            });
    }

    var api = { token: token, streamUrl: streamUrl, live: live };
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PipTwitch = api;
})(this);
