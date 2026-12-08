# Sudoku do Ik

Sudoku em web app (PWA): instala no iPhone pelo Safari → Compartilhar → **Adicionar à Tela de Início**, abre em tela cheia e funciona offline.

**Jogar:** https://hdbjogo.github.io/sudoku/

- 4 níveis — **todo jogo é resolvível só com lógica, nunca precisa chutar**:
  - Fácil: único candidato / único lugar, bastante número preenchido (~36)
  - Médio: as mesmas técnicas do fácil, com menos números (30)
  - Difícil: + comparar linha/coluna com quadrado (candidatos travados), pares expostos/ocultos
  - Extremo: + trios, X-Wing, Swordfish, XY-Wing, XYZ-Wing, quadras
- O gerador só aceita jogos que um resolvedor lógico (só técnicas humanas, `logicSolve` em `sudoku-core.js`) termina com as técnicas do nível, e que exigem a técnica do nível. Um jogo de cada nível fica pronto de reserva (gerado num Web Worker), então "Novo jogo" é instantâneo
- Dica mostra o próximo passo lógico e o nome da técnica (ou corrige um número errado)
- Notas (lápis) que somem sozinhas ao colocar um número na linha/coluna/quadrado
- Desfazer, apagar, dica, erros em vermelho (opcional), destaque de números iguais
- Cronômetro (pausa fora do app), recordes por nível, salva o jogo automaticamente
- Tema claro/escuro conforme o sistema

Arquivos: `index.html` (visual), `app.js` (jogo), `sudoku-core.js` (gerador/resolvedor lógico), `worker.js` (gera em segundo plano), `sw.js` (offline — mude `CACHE` ao publicar mudanças), `manifest.webmanifest` + ícones (`icon.svg` é a fonte).
