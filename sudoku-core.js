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

  // ───────── resolvedor lógico: só técnicas humanas, nunca chuta ─────────
  // nível de cada técnica = nível de dificuldade em que ela passa a ser exigida
  const UNITS = [];
  for (let k = 0; k < 9; k++) {
    UNITS.push([...Array(9)].map((_, c) => k * 9 + c));                       // linha
    UNITS.push([...Array(9)].map((_, r) => r * 9 + k));                       // coluna
    UNITS.push([...Array(9)].map((_, x) => ((k / 3) | 0) * 27 + (k % 3) * 3 + ((x / 3) | 0) * 9 + (x % 3))); // quadrado
  }
  const ROWS = UNITS.filter((_, n) => n % 3 === 0), COLS = UNITS.filter((_, n) => n % 3 === 1);
  const BOXES = UNITS.filter((_, n) => n % 3 === 2);
  const SEES = PEERS.map((p) => { const s = new Uint8Array(81); p.forEach((j) => (s[j] = 1)); return s; });
  const TECH = {
    nakedSingle: [1, "Único candidato"], hiddenSingle: [1, "Único lugar"],
    locked: [2, "Candidatos travados"], nakedPair: [2, "Par exposto"], hiddenPair: [2, "Par oculto"],
    nakedTriple: [3, "Trio exposto"], hiddenTriple: [3, "Trio oculto"], xWing: [3, "X-Wing"],
    nakedQuad: [4, "Quadra exposta"], hiddenQuad: [4, "Quadra oculta"], swordfish: [4, "Swordfish"],
    xyWing: [4, "XY-Wing"], xyzWing: [4, "XYZ-Wing"],
  };

  function combos(arr, k, start = 0, cur = [], out = []) {
    if (cur.length === k) { out.push(cur.slice()); return out; }
    for (let i = start; i <= arr.length - (k - cur.length); i++) {
      cur.push(arr[i]); combos(arr, k, i + 1, cur, out); cur.pop();
    }
    return out;
  }
  const bitsOf = (m) => { const o = []; for (let v = 1; v <= 9; v++) if (m & (1 << v)) o.push(v); return o; };

  /** Resolve só com lógica, usando técnicas até `maxLevel` (1–4), sempre a mais simples que funcionar.
   *  Devolve {solved, grid, level (técnica mais difícil usada), first}. `first` = primeira casa
   *  descoberta {i, v, tech, level}; com stopAtFirst para assim que descobre uma (para a dica). */
  function logicSolve(grid, maxLevel = 4, stopAtFirst = false) {
    const g = grid.slice(), cand = new Array(81).fill(0);
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      let m = 0x3fe;
      for (const p of PEERS[i]) if (g[p]) m &= ~(1 << g[p]);
      cand[i] = m;
    }
    let level = 0, first = null, hardest = null;   // hardest: técnica mais difícil desde a última casa
    const use = (t) => {
      const [lv] = TECH[t];
      level = Math.max(level, lv);
      if (!hardest || lv > TECH[hardest][0]) hardest = t;
    };
    const place = (i, v, t) => {
      use(t);
      g[i] = v; cand[i] = 0;
      for (const p of PEERS[i]) cand[p] &= ~(1 << v);
      if (!first) first = { i, v, tech: TECH[hardest][1], level: TECH[hardest][0] };
      hardest = null;
    };
    const elim = (cells, mask) => {                 // tira `mask` dessas casas; diz se mudou algo
      let ch = false;
      for (const i of cells) if (cand[i] & mask) { cand[i] &= ~mask; ch = true; }
      return ch;
    };

    const steps = [
      () => {                                        // único candidato
        for (let i = 0; i < 81; i++) {
          if (!g[i] && popcount(cand[i]) === 1) { place(i, bitsOf(cand[i])[0], "nakedSingle"); return true; }
        }
        return false;
      },
      () => {                                        // único lugar na linha/coluna/quadrado
        for (const u of UNITS) {
          for (let v = 1; v <= 9; v++) {
            let at = -1, n = 0;
            for (const i of u) if (cand[i] & (1 << v)) { at = i; n++; }
            if (n === 1) { place(at, v, "hiddenSingle"); return true; }
          }
        }
        return false;
      },
      ["locked", () => {                             // candidatos travados (apontando / reivindicando)
        for (let v = 1; v <= 9; v++) {
          const bit = 1 << v;
          for (const box of BOXES) {
            const cs = box.filter((i) => cand[i] & bit);
            if (cs.length < 2) continue;
            for (const lines of [ROWS, COLS]) {
              const line = lines.find((l) => cs.every((i) => l.includes(i)));
              if (line && elim(line.filter((i) => !box.includes(i)), bit)) { use("locked"); return true; }
            }
          }
          for (const line of [...ROWS, ...COLS]) {
            const cs = line.filter((i) => cand[i] & bit);
            if (cs.length < 2) continue;
            const box = BOXES.find((b) => cs.every((i) => b.includes(i)));
            if (box && elim(box.filter((i) => !line.includes(i)), bit)) { use("locked"); return true; }
          }
        }
        return false;
      }],
      ...[[2, "nakedPair", "hiddenPair"], [3, "nakedTriple", "hiddenTriple"], [4, "nakedQuad", "hiddenQuad"]]
        .flatMap(([k, naked, hidden]) => [
          [naked, () => {                            // k casas com só k números entre elas
            for (const u of UNITS) {
              const open = u.filter((i) => !g[i] && popcount(cand[i]) <= k);
              for (const cs of combos(open, k)) {
                const m = cs.reduce((a, i) => a | cand[i], 0);
                if (popcount(m) === k && elim(u.filter((i) => !g[i] && !cs.includes(i)), m)) { use(naked); return true; }
              }
            }
            return false;
          }],
          [hidden, () => {                           // k números que só cabem nas mesmas k casas
            for (const u of UNITS) {
              const digs = [];
              for (let v = 1; v <= 9; v++) {
                const n = u.filter((i) => cand[i] & (1 << v)).length;
                if (n >= 1 && n <= k) digs.push(v);
              }
              for (const ds of combos(digs, k)) {
                const dm = ds.reduce((a, v) => a | (1 << v), 0);
                const cs = u.filter((i) => cand[i] & dm);
                if (cs.length === k && elim(cs, 0x3fe & ~dm)) { use(hidden); return true; }
              }
            }
            return false;
          }],
        ]),
      ...[[2, "xWing"], [3, "swordfish"]].map(([k, name]) => [name, () => {  // peixes
        for (let v = 1; v <= 9; v++) {
          const bit = 1 << v;
          for (const [base, cover] of [[ROWS, COLS], [COLS, ROWS]]) {
            const lines = [];
            base.forEach((l, n) => {
              const pos = [];
              l.forEach((i, x) => { if (cand[i] & bit) pos.push(x); });
              if (pos.length >= 2 && pos.length <= k) lines.push([n, pos]);
            });
            for (const set of combos(lines, k)) {
              const xs = [...new Set(set.flatMap(([, p]) => p))];
              if (xs.length !== k) continue;
              const rows = set.map(([n]) => n);
              const cells = xs.flatMap((x) => cover[x].filter((_, y) => !rows.includes(y)));
              if (elim(cells, bit)) { use(name); return true; }
            }
          }
        }
        return false;
      }]),
      ["xyWing", () => {
        const bi = [];
        for (let i = 0; i < 81; i++) if (!g[i] && popcount(cand[i]) === 2) bi.push(i);
        for (const p of bi) {
          const wings = bi.filter((w) => SEES[p][w] && popcount(cand[w] & cand[p]) === 1);
          for (const [a, b] of combos(wings, 2)) {
            const z = cand[a] & cand[b] & ~cand[p];
            if (popcount(z) !== 1 || (cand[a] & cand[p]) === (cand[b] & cand[p])) continue;
            const cells = [];
            for (let i = 0; i < 81; i++) if (i !== a && i !== b && SEES[a][i] && SEES[b][i]) cells.push(i);
            if (elim(cells, z)) { use("xyWing"); return true; }
          }
        }
        return false;
      }],
      ["xyzWing", () => {
        for (let p = 0; p < 81; p++) {
          if (g[p] || popcount(cand[p]) !== 3) continue;
          const wings = PEERS[p].filter((w) => !g[w] && popcount(cand[w]) === 2 && (cand[w] & ~cand[p]) === 0);
          for (const [a, b] of combos(wings, 2)) {
            const z = cand[a] & cand[b];
            if (popcount(z) !== 1 || (cand[a] | cand[b]) !== cand[p]) continue;
            const cells = [];
            for (let i = 0; i < 81; i++) if (i !== p && i !== a && i !== b && SEES[p][i] && SEES[a][i] && SEES[b][i]) cells.push(i);
            if (elim(cells, z)) { use("xyzWing"); return true; }
          }
        }
        return false;
      }],
    ].map((s) => (Array.isArray(s) ? s : [null, s]))
      .map(([name, fn]) => ({ lv: name ? TECH[name][0] : 1, fn }))
      .filter((s) => s.lv <= maxLevel)
      .sort((a, b) => a.lv - b.lv);

    for (;;) {
      if (stopAtFirst && first) break;
      if (!g.includes(0)) break;
      if (!steps.some((s) => s.fn())) break;         // sem jogada lógica nesse nível
    }
    return { solved: !g.includes(0), grid: g, level, first };
  }

  // configuração de cada nível: técnica mais difícil permitida (level), técnica que o jogo tem que
  // exigir (need), mínimo de pistas e se pode tirar números fora da simetria (mais buraco = mais difícil)
  //  Fácil   — só únicos, bastante número
  //  Médio   — só únicos também, mas com menos números
  //  Difícil — precisa comparar linha/coluna com quadrado (candidatos travados) e pares
  //  Extremo — trios, X-Wing, Swordfish, XY-Wing...
  const LEVELS = {
    facil:   { level: 1, need: 1, minClues: 36, free: false },
    normal:  { level: 1, need: 1, minClues: 30, free: true },
    dificil: { level: 2, need: 2, minClues: 24, free: true },
    muito:   { level: 4, need: 3, minClues: 20, free: true },
  };

  /** Uma tentativa: grade nova, tira números enquanto o jogo continuar com solução única
   *  E resolvível só com lógica até o nível pedido. */
  function dig(L, rand) {
    const solution = search(new Array(81).fill(0), 1, rand).solution;
    const g = solution.slice();
    let left = 81;
    const tryRemove = (cells) => {
      const old = cells.map((i) => g[i]);
      cells.forEach((i) => (g[i] = 0));
      if (left - cells.length >= L.minClues && logicSolve(g, L.level).solved) left -= cells.length;
      else cells.forEach((i, k) => (g[i] = old[k]));
    };
    for (const i of shuffle([...Array(41).keys()], rand)) tryRemove(i === 40 ? [40] : [i, 80 - i]);  // simétrico
    if (L.free) for (const i of shuffle([...Array(81).keys()], rand)) if (g[i]) tryRemove([i]);
    return { puzzle: g, solution, level: logicSolve(g, L.level).level, clues: left };
  }

  /** Conferência final, independente do gerador: o jogo tem exatamente uma solução (busca completa)
   *  e a lógica do nível, sem chutar, chega nessa mesma solução. */
  function verify(p, maxLevel) {
    const s = search(p.puzzle, 2);
    if (s.count !== 1 || s.solution.join() !== p.solution.join()) return false;
    const l = logicSolve(p.puzzle, maxLevel);
    return l.solved && l.grid.join() === p.solution.join();
  }

  /** Gera {puzzle, solution, level} do nível pedido ("facil" | "normal" | "dificil" | "muito").
   *  Sempre resolvível só com lógica; tenta até o jogo exigir a técnica do nível (limite de tempo). */
  function generate(diff, rand = Math.random, budgetMs = 2500) {
    const L = LEVELS[diff] || LEVELS.normal;
    const t0 = Date.now();
    let best = null;
    do {
      const r = dig(L, rand);
      if (!verify(r, L.level)) continue;              // nunca entrega jogo que não fecha só com lógica
      if (!best || r.level > best.level || (r.level === best.level && r.clues < best.clues)) best = r;
      if (best.level >= L.need) break;
    } while (Date.now() - t0 < budgetMs || !best);
    return best;
  }

  const api = { generate, verify, search, logicSolve, LEVELS, TECH, PEERS, BOX };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SudokuCore = api;
})(this);
