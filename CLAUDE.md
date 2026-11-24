# lg-c1-launcher

Launcher web estilo Apple TV para LG webOS 6. Nunca leia nem imprima `app/config.js` ou `.env` (têm chaves); use `app/config.example.js` e `.env.example`.

## graphify

O projeto tem um grafo de conhecimento em `graphify-out/` (não versionado).

- Para perguntas sobre o código, rode primeiro `graphify query "<pergunta>"`; use `graphify path "<A>" "<B>"` para relações e `graphify explain "<conceito>"` para um conceito.
- Leia `graphify-out/GRAPH_REPORT.md` só para visão geral da arquitetura ou quando query/path/explain não bastarem.
- Depois de mudar código, rode `graphify update .` (só AST, sem custo de API). O hook post-commit já faz isso a cada commit.
- Exclusões ficam em `.graphifyignore`; `app/config.js` e `.env` nunca entram no grafo.
