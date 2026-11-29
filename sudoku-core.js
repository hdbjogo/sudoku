// Motor do sudoku: resolvedor (conta soluções) e gerador com solução única. Sem DOM, para testar no Node.
(function (root) {
  "use strict";
  const BOX = (i) => ((i / 27) | 0) * 3 + (((i % 9) / 3) | 0);

  // vizinhos de cada célula (mesma linha, coluna ou quadrado), sem ela mesma
  const PEERS = [];
  for (let i = 0; i < 81; i++) {
    const set = new Set();
    for (let j = 0; j < 81; j++) {
      if (j !== i && ((j / 9 | 0) === (i / 9 | 0) || j % 9 === i % 9 || BOX(j) === BOX(i))) set.add(j);
    }
    PEERS.push([...set]);
  }

  function shuffle(a, rand) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = (rand() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function popcount(m) {
    let n = 0;
    while (m) { m &= m - 1; n++; }
    return n;
  }

  /** Procura soluções (até `limit`). Escolhe sempre a célula com menos candidatos.
   *  Com `rand`, testa os candidatos em ordem aleatória (para gerar grades novas). */
  function search(grid, limit = 2, rand = null) {
    const g = grid.slice();
    const R = new Int32Array(9), C = new Int32Array(9), B = new Int32Array(9);
    for (let i = 0; i < 81; i++) {
      const v = g[i];
      if (!v) continue;
      const bit = 1 << v, r = (i / 9) | 0, c = i % 9, b = BOX(i);
      if ((R[r] | C[c] | B[b]) & bit) return { count: 0, solution: null }; // pistas em conflito
      R[r] |= bit; C[c] |= bit; B[b] |= bit;
    }
    let count = 0, first = null;
    (function rec() {
      let best = -1, bm = 0, bn = 10;
      for (let i = 0; i < 81; i++) {
        if (g[i]) continue;
        const m = ~(R[(i / 9) | 0] | C[i % 9] | B[BOX(i)]) & 0x3fe;
        const n = popcount(m);
        if (n < bn) { bn = n; best = i; bm = m; if (n <= 1) break; }
      }
      if (best < 0) {
        count++;
        if (!first) first = g.slice();
        return count >= limit;
      }
      if (bn === 0) return false;
      const r = (best / 9) | 0, c = best % 9, b = BOX(best);
      const vals = [];
      for (let v = 1; v <= 9; v++) if (bm & (1 << v)) vals.push(v);
      if (rand) shuffle(vals, rand);
      for (const v of vals) {
        const bit = 1 << v;
        g[best] = v; R[r] |= bit; C[c] |= bit; B[b] |= bit;
        if (rec()) return true;
        R[r] &= ~bit; C[c] &= ~bit; B[b] &= ~bit; g[best] = 0;
      }
      return false;
    })();
    return { count, solution: first };
  }

  /** Gera {puzzle, solution} com solução única, tirando números até sobrarem ~`clues` pistas.
   *  Tira em pares simétricos (fica bonito) e depois avulsos, se ainda precisar. */
  function generate(clues, rand = Math.random) {
    const solution = search(new Array(81).fill(0), 1, rand).solution;
    const g = solution.slice();
    let left = 81;
    for (const i of shuffle([...Array(41).keys()], rand)) {
      if (left <= clues) break;
      const j = 80 - i, a = g[i], b = g[j];
      g[i] = 0; g[j] = 0;
      if (search(g, 2).count === 1) left -= i === j ? 1 : 2;
      else { g[i] = a; g[j] = b; }
    }
    for (const i of shuffle([...Array(81).keys()], rand)) {
      if (left <= clues) break;
      if (!g[i]) continue;
      const a = g[i];
      g[i] = 0;
      if (search(g, 2).count === 1) left--;
      else g[i] = a;
    }
    return { puzzle: g, solution };
  }

  const api = { generate, search, PEERS, BOX };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SudokuCore = api;
})(this);
