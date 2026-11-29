# Sudoku

Sudoku em web app (PWA): instala no iPhone pelo Safari → Compartilhar → **Adicionar à Tela de Início**, abre em tela cheia e funciona offline.

**Jogar:** https://hdbjogo.github.io/sudoku/

- 4 níveis (Fácil, Médio, Difícil, Expert), jogos gerados na hora, sempre com solução única
- Notas (lápis) que somem sozinhas ao colocar um número na linha/coluna/quadrado
- Desfazer, apagar, dica, erros em vermelho (opcional), destaque de números iguais
- Cronômetro (pausa fora do app), recordes por nível, salva o jogo automaticamente
- Tema claro/escuro conforme o sistema

Arquivos: `index.html` (visual), `app.js` (jogo), `sudoku-core.js` (gerador/resolvedor), `sw.js` (offline — mude `CACHE` ao publicar mudanças), `manifest.webmanifest` + ícones (`icon.svg` é a fonte).
