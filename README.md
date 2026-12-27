# Meus Parques

App pessoal (PWA) para planejar e acompanhar as atrações de EPCOT, Universal Studios Florida, Islands of Adventure e Epic Universe. Versão 1.2.0.

- HTML, CSS e JavaScript puros, sem etapa de build. Todos os arquivos ficam na raiz do repositório.
- `atracoes.js`: catálogo embutido (versão 1.2.0, 103 atrações). Os `id` são a chave do progresso salvo: não os mude.
- Dados do usuário: só no aparelho (`localStorage`), com cópia em arquivo pela tela Progresso.
- Filas e horários: ThemeParks.wiki, com atualização a cada 5 minutos enquanto o app está aberto.
- `mapa.js`: traçado, banheiros, água e restaurantes dos quatro parques, a partir do ThemeParks.wiki e do OpenStreetMap (licença ODbL). O mapa funciona sem internet.
- Para publicar uma versão nova: mude `VERSAO` em `app.js` e em `sw.js`. O iPhone passa a usá-la na segunda abertura.
- Projeto pessoal, sem vínculo com Disney ou Universal.
