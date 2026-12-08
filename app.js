(() => {
  "use strict";
  const { generate, logicSolve, PEERS } = SudokuCore;
  // todo jogo é resolvível só com lógica, usando no máximo as técnicas do nível (ver sudoku-core.js)
  const DIFFS = [
    { id: "facil", name: "Fácil", sub: "Só números únicos" },
    { id: "normal", name: "Médio", sub: "Como o fácil, com menos números" },
    { id: "dificil", name: "Difícil", sub: "Comparar linhas e colunas" },
    { id: "muito", name: "Extremo", sub: "X-Wing, Swordfish, XY-Wing…" },
  ];
  const $ = (id) => document.getElementById(id);

  // ── salvar / carregar (o jogo continua de onde parou) ──
  const KEY = "sudoku.v1";
  let data = {};
  try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { data = {}; }
  data.settings = Object.assign({ errors: true, same: true }, data.settings);
  data.best = data.best || {};
  data.pool = data.pool || {};  // um jogo pronto de cada nível: "Novo jogo" sai na hora
  if (data.poolV !== 2) { data.pool = {}; data.poolV = 2; }  // níveis mudaram: descarta jogos prontos antigos
  const OLD = { medio: "normal", expert: "muito" };                 // nomes da primeira versão
  for (const [a, b] of Object.entries(OLD)) {
    if (data.best[a] != null && data.best[b] == null) data.best[b] = data.best[a];
    delete data.best[a];
  }
  let G = data.game || null;   // {diff, puzzle, solution, values, notes, hint, time, mistakes, hints, done}
  if (G && OLD[G.diff]) G.diff = OLD[G.diff];
  const save = () => { data.game = G; try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} };

  let history = [], selected = -1, notesMode = false;
  const isPeer = PEERS.map((p) => { const s = new Uint8Array(81); p.forEach((j) => (s[j] = 1)); return s; });
  const fmt = (s) => `${String((s / 60) | 0).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const diffOf = (id) => DIFFS.find((d) => d.id === id) || DIFFS[1];

  // ── montar o tabuleiro e o teclado ──
  const board = $("board"), cells = [];
  for (let i = 0; i < 81; i++) {
    const r = (i / 9) | 0, c = i % 9;
    const el = document.createElement("div");
    el.className = "cell" + (c === 2 || c === 5 ? " br" : "") + (r === 2 || r === 5 ? " bb" : "") + (c === 8 ? " c8" : "") + (r === 8 ? " r8" : "");
    el.setAttribute("role", "gridcell");
    el.innerHTML = '<span class="v"></span><div class="notes">' + "<span></span>".repeat(9) + "</div>";
    el.v = el.firstChild;
    el.n = [...el.lastChild.children];
    el.addEventListener("pointerdown", () => { selected = i; render(); });
    board.appendChild(el);
    cells.push(el);
  }
  const pad = $("pad"), keys = [];
  for (let d = 1; d <= 9; d++) {
    const b = document.createElement("button");
    b.className = "key";
    b.innerHTML = `${d}<small></small>`;
    b.addEventListener("click", () => input(d));
    pad.appendChild(b);
    keys.push(b);
  }

  // ── jogadas (cada uma guarda o necessário para desfazer) ──
  const editable = (i) => G && !G.done && i >= 0 && !G.puzzle[i] && !G.hint[i];

  function place(i, n, rec) {
    G.values[i] = n;
    G.notes[i] = 0;
    for (const j of PEERS[i]) {
      if (G.notes[j] & (1 << n)) { rec.peers.push([j, G.notes[j]]); G.notes[j] &= ~(1 << n); }
    }
  }

  function input(n) {
    if (!editable(selected)) return;
    const i = selected, rec = { i, v: G.values[i], n: G.notes[i], peers: [] };
    if (notesMode) {
      if (G.values[i]) return;
      G.notes[i] ^= 1 << n;
    } else if (G.values[i] === n) {
      G.values[i] = 0;                               // tocar o mesmo número de novo apaga
    } else {
      place(i, n, rec);
      if (n !== G.solution[i]) G.mistakes++;
      cells[i].classList.remove("pop"); void cells[i].offsetWidth; cells[i].classList.add("pop");
    }
    history.push(rec);
    after();
  }

  function erase() {
    if (!editable(selected)) return;
    const i = selected;
    if (!G.values[i] && !G.notes[i]) return;
    history.push({ i, v: G.values[i], n: G.notes[i], peers: [] });
    G.values[i] = 0;
    G.notes[i] = 0;
    after();
  }

  function undo() {
    if (!G || G.done) return;
    const rec = history.pop();
    if (!rec) return;
    G.values[rec.i] = rec.v;
    G.notes[rec.i] = rec.n;
    if (rec.hint) G.hint[rec.i] = 0;
    for (const [j, m] of rec.peers) G.notes[j] = m;
    selected = rec.i;
    after();
  }

  /** Dica: primeiro corrige um número errado; senão mostra o próximo passo lógico (com a técnica). */
  function hint() {
    if (!G || G.done) return;
    let i = -1, msg;
    const wrong = [];
    for (let k = 0; k < 81; k++) if (G.values[k] && G.values[k] !== G.solution[k]) wrong.push(k);
    if (wrong.length) {
      i = wrong.includes(selected) ? selected : wrong[0];
      msg = "Esse número estava errado";
    } else {
      const s = logicSolve(G.values, 4, true).first;   // só com o que está certo no tabuleiro
      if (s) { i = s.i; msg = `Dica: ${s.tech}`; }
      else {                                            // (não deveria acontecer) qualquer vazia
        i = G.values.findIndex((v) => !v);
        msg = "Dica";
      }
    }
    if (i < 0) return;
    const rec = { i, v: G.values[i], n: G.notes[i], peers: [], hint: true };
    place(i, G.solution[i], rec);
    G.hint[i] = 1;
    G.hints++;
    history.push(rec);
    selected = i;
    toast(msg);
    after();
  }

  let toastTimer = 0;
  function toast(text) {
    const t = $("toast");
    t.textContent = text;
    t.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("on"), 2600);
  }

  function after() {
    if (G.values.every((v, i) => v === G.solution[i])) win();
    save();
    render();
  }

  function win() {
    G.done = true;
    const prev = data.best[G.diff];
    const rec = prev == null || G.time < prev;
    if (rec) data.best[G.diff] = G.time;
    $("winTime").textContent = fmt(G.time);
    const extra = [];
    if (G.mistakes) extra.push(`${G.mistakes} erro${G.mistakes > 1 ? "s" : ""}`);
    if (G.hints) extra.push(`${G.hints} dica${G.hints > 1 ? "s" : ""}`);
    $("winInfo").innerHTML = `${diffOf(G.diff).name}${extra.length ? " · " + extra.join(" · ") : ""}<br>` +
      (rec ? '<span class="rec">Novo recorde!</span>' : `Recorde: ${fmt(prev)}`);
    selected = -1;
    setTimeout(() => $("win").showModal(), 350);
  }

  // ── geração em segundo plano (Web Worker); sem worker (ex.: arquivo local), gera aqui mesmo ──
  let worker = null, seq = 0;
  const pending = new Map();                         // nº do pedido → quem espera
  try {
    worker = new Worker("worker.js");
    worker.onmessage = (e) => {
      const cb = pending.get(e.data.id);
      pending.delete(e.data.id);
      if (cb) cb({ puzzle: e.data.puzzle, solution: e.data.solution });
    };
    worker.onerror = () => { worker = null; };
  } catch { worker = null; }

  function requestPuzzle(diff, cb) {
    if (worker) {
      pending.set(++seq, cb);
      worker.postMessage({ id: seq, diff });
    } else {
      setTimeout(() => cb(generate(diff)), 30);      // deixa o "Gerando…" aparecer antes
    }
  }

  let filling = null, wantStart = null;              // nível sendo preparado; jogo pedido enquanto isso
  function fillPool() {                              // um de cada vez, só com o worker (não trava a tela)
    if (!worker || filling) return;
    const miss = DIFFS.find((d) => !data.pool[d.id]);
    if (!miss) return;
    filling = miss.id;
    requestPuzzle(miss.id, (p) => {
      filling = null;
      if (wantStart && wantStart.diff === miss.id) {  // alguém já está esperando esse nível: vai direto
        const go = wantStart.go;
        wantStart = null;
        go(p);
      } else {
        data.pool[miss.id] = p;
        save();
        fillPool();
      }
    });
  }

  function newGame(diffId) {
    const d = diffOf(diffId);
    const start = ({ puzzle, solution }) => {
      G = { diff: d.id, puzzle, solution, values: puzzle.slice(), notes: new Array(81).fill(0),
            hint: new Array(81).fill(0), time: 0, mistakes: 0, hints: 0, done: false };
      history = [];
      selected = -1;
      notesMode = false;
      save();
      render();
      $("busy").classList.remove("on");
      fillPool();
    };
    const ready = data.pool[d.id];
    if (ready) {
      delete data.pool[d.id];
      start(ready);
    } else {
      $("busy").classList.add("on");
      if (filling === d.id) wantStart = { diff: d.id, go: start };   // já está sendo preparado
      else requestPuzzle(d.id, start);
    }
  }

  // ── desenhar ──
  function render() {
    if (!G) return;
    const sv = selected >= 0 ? G.values[selected] : 0;
    const counts = new Array(10).fill(0);
    for (const v of G.values) counts[v]++;
    for (let i = 0; i < 81; i++) {
      const el = cells[i], cl = el.classList, v = G.values[i], given = !!G.puzzle[i];
      cl.toggle("given", given);
      cl.toggle("hinted", !!G.hint[i]);
      cl.toggle("sel", i === selected);
      cl.toggle("peer", selected >= 0 && !!isPeer[selected][i]);
      cl.toggle("same", data.settings.same && !!sv && v === sv && i !== selected);
      cl.toggle("wrong", data.settings.errors && !!v && !given && v !== G.solution[i]);
      el.v.textContent = v || "";
      const m = v ? 0 : G.notes[i];
      for (let k = 0; k < 9; k++) {
        const on = m & (1 << (k + 1));
        el.n[k].textContent = on ? k + 1 : "";
        el.n[k].classList.toggle("hl", !!on && data.settings.same && sv === k + 1);
      }
    }
    keys.forEach((b, k) => {
      const left = 9 - counts[k + 1];
      b.classList.toggle("done", left <= 0);
      b.lastChild.textContent = left > 0 ? left : "";
    });
    pad.classList.toggle("notes-mode", notesMode);
    $("notes").classList.toggle("on", notesMode);
    $("notesTag").textContent = notesMode ? "on" : "off";
    $("diff").textContent = diffOf(G.diff).name;
    const bits = [];
    if (data.settings.errors) bits.push(`Erros: ${G.mistakes}`);
    if (G.hints) bits.push(`Dicas: ${G.hints}`);
    $("meta").textContent = bits.join(" · ");
    $("timer").textContent = fmt(G.time);
  }

  // ── cronômetro: só conta com o app na tela e sem menu aberto ──
  setInterval(() => {
    if (!G || G.done || document.hidden || $("menu").open || $("win").open) return;
    G.time++;
    $("timer").textContent = fmt(G.time);
    if (G.time % 5 === 0) save();
  }, 1000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
  window.addEventListener("pagehide", save);

  // ── menu ──
  const menu = $("menu");
  function openMenu() {
    $("diffs").innerHTML = "";
    for (const d of DIFFS) {
      const b = document.createElement("button");
      const best = data.best[d.id];
      b.innerHTML = `<b>${d.name}<small>${d.sub}</small></b><span>${best != null ? "recorde " + fmt(best) : ""}</span>`;
      b.addEventListener("click", () => { menu.close(); newGame(d.id); });
      $("diffs").appendChild(b);
    }
    $("optErrors").checked = data.settings.errors;
    $("optSame").checked = data.settings.same;
    $("menuClose").style.display = G && !G.done ? "" : "none";
    menu.showModal();
  }
  $("newBtn").addEventListener("click", openMenu);
  $("menuClose").addEventListener("click", () => menu.close());
  menu.addEventListener("click", (e) => { if (e.target === menu && G && !G.done) menu.close(); }); // toque fora fecha
  $("optErrors").addEventListener("change", (e) => { data.settings.errors = e.target.checked; save(); render(); });
  $("optSame").addEventListener("change", (e) => { data.settings.same = e.target.checked; save(); render(); });
  $("winNew").addEventListener("click", () => { $("win").close(); openMenu(); });

  $("undo").addEventListener("click", undo);
  $("erase").addEventListener("click", erase);
  $("hint").addEventListener("click", hint);
  $("notes").addEventListener("click", () => { notesMode = !notesMode; render(); });

  // teclado físico (computador / iPad com teclado)
  document.addEventListener("keydown", (e) => {
    if (menu.open || $("win").open) return;
    if (/^[1-9]$/.test(e.key)) input(+e.key);
    else if (["Backspace", "Delete", "0"].includes(e.key)) erase();
    else if (e.key === "n" || e.key === "N") { notesMode = !notesMode; render(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === "z") undo();
    else if (e.key.startsWith("Arrow")) {
      if (selected < 0) selected = 40;
      else {
        const r = (selected / 9) | 0, c = selected % 9;
        const [dr, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
        selected = ((r + dr + 9) % 9) * 9 + ((c + dc + 9) % 9);
      }
      render();
    } else return;
    e.preventDefault();
  });

  // ── início ──
  if (G && !G.done) { render(); fillPool(); }
  else newGame(G ? G.diff : "normal");

  if ("serviceWorker" in navigator && (location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname))) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
