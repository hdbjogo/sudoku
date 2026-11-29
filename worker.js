// Gera jogos fora da tela principal (o nível Difícil às vezes leva ~1-2 s para achar um bom jogo).
importScripts("sudoku-core.js");
onmessage = (e) => {
  const { id, diff } = e.data;
  const { puzzle, solution } = SudokuCore.generate(diff);
  postMessage({ id, diff, puzzle, solution });
};
