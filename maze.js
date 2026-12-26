// A maze whose only way out writes a word, and the network that finds it.
// Part 1 builds the maze. Part 2 is the network of Elsayed, Heakl, Shaker, Khan and Khan (MIT license), its weights unchanged.
"use strict";

// ---------------------------------------------------------------- letters
// One sign is a small drawing. A # is a square of 2 x 2 rooms. Every sign must hang together, because the way walks around it.
// The number is the row of the first line of the drawing: 0 is the top of an a, 4 is the line it stands on, 6 the end of a g.
const SIGNS = {
  a: [0, "###", "..#", "###", "#.#", "###"],
  b: [-2, "#..", "#..", "###", "#.#", "#.#", "#.#", "###"],
  c: [0, "###", "#..", "#..", "#..", "###"],
  d: [-2, "..#", "..#", "###", "#.#", "#.#", "#.#", "###"],
  e: [0, "###", "#.#", "###", "#..", "###"],
  f: [-2, ".##", ".#.", "###", ".#.", ".#.", ".#.", ".#."],
  g: [0, "###", "#.#", "#.#", "#.#", "###", "..#", "###"],
  h: [-2, "#..", "#..", "###", "#.#", "#.#", "#.#", "#.#"],
  i: [0, "#", "#", "#", "#", "#"],
  j: [0, ".#", ".#", ".#", ".#", ".#", ".#", "##"],
  k: [-2, "#..", "#..", "#.#", "###", "##.", "###", "#.#"],
  l: [-2, "#.", "#.", "#.", "#.", "#.", "#.", "##"],
  m: [0, "#####", "#.#.#", "#.#.#", "#.#.#", "#.#.#"],
  n: [0, "###", "#.#", "#.#", "#.#", "#.#"],
  o: [0, "###", "#.#", "#.#", "#.#", "###"],
  p: [0, "###", "#.#", "#.#", "#.#", "###", "#..", "#.."],
  q: [0, "###", "#.#", "#.#", "#.#", "###", "..#", "..#"],
  r: [0, "###", "#..", "#..", "#..", "#.."],
  s: [0, "###", "#..", "###", "..#", "###"],
  t: [-2, ".#.", ".#.", "###", ".#.", ".#.", ".#.", ".##"],
  u: [0, "#.#", "#.#", "#.#", "#.#", "###"],
  v: [0, "#.#", "#.#", "#.#", "###", ".#."],
  w: [0, "#.#.#", "#.#.#", "#.#.#", "#.#.#", "#####"],
  x: [0, "#.#", "###", ".#.", "###", "#.#"],
  y: [0, "#.#", "#.#", "#.#", "#.#", "###", "..#", "###"],
  z: [0, "###", ".##", ".#.", "##.", "###"],
  0: [-2, "###", "#.#", "#.#", "#.#", "#.#", "#.#", "###"],
  1: [-2, ".#.", "##.", ".#.", ".#.", ".#.", ".#.", "###"],
  2: [-2, "###", "..#", "..#", "###", "#..", "#..", "###"],
  3: [-2, "###", "..#", "..#", "###", "..#", "..#", "###"],
  4: [-2, "#.#", "#.#", "#.#", "###", "..#", "..#", "..#"],
  5: [-2, "###", "#..", "#..", "###", "..#", "..#", "###"],
  6: [-2, "###", "#..", "#..", "###", "#.#", "#.#", "###"],
  7: [-2, "###", "..#", "..#", "..#", "..#", "..#", "..#"],
  8: [-2, "###", "#.#", "#.#", "###", "#.#", "#.#", "###"],
  9: [-2, "###", "#.#", "#.#", "###", "..#", "..#", "###"],
  "-": [2, "##"],
  ".": [4, "#"],
  "\u2665": [-1, "###.###", "#.###.#", "#.....#", "##...##", ".##.##.", "..###.."],
};
// A closed ring can't be walked around in one go, so every ring is open in one place, where it hurts least: row, column, row, column.
const GAPS = { a: "2,1,2,2", b: "0,0,0,1", d: "0,1,0,2", e: "1,2,2,2", g: "0,1,0,2", o: "0,0,0,1", p: "4,0,4,1", q: "0,1,0,2",
  0: "-2,0,-2,1", 6: "1,0,1,1", 8: "-2,0,-2,1 4,1,4,2", 9: "1,1,1,2", "\u2665": "4,2,4,3" };
const ROOMS = 63, WIDTH = 28;                      // what fits: the network's tables end at 128 cells per side

const plain = text => text.toLowerCase().replace(/<3|\u2764\ufe0f?/g, "\u2665").replace(/\u0131/g, "i").replace(/\u00df/g, "ss").replace(/\u00e6/g, "ae").replace(/\u00f8/g, "o")
  .replace(/\u0142/g, "l").replace(/\u0111/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2013\u2014_]/g, "-").replace(/\s+/g, " ").trim();
const wide = s => [...s].reduce((sum, x) => sum + (x === " " ? 2 : SIGNS[x][1].length + 1), -1);

// Breaks a text into lines. Returns null if a sign is missing or if it doesn't fit.
function lines(text) {
  const out = [];
  let unknown = [...plain(text)].find(x => x !== " " && !SIGNS[x]);
  if (unknown) return { error: "I can't draw " + unknown + " yet. Letters, numbers, a dot, a dash and a \u2665 work." };
  for (let word of plain(text).split(" ").filter(Boolean)) {
    const last = out.length - 1;
    if (out.length && wide(out[last] + " " + word) <= WIDTH) { out[last] += " " + word; continue; }
    while (wide(word) > WIDTH) {
      let k = word.length;
      while (wide(word.slice(0, k)) > WIDTH) k--;
      out.push(word.slice(0, k));
      word = word.slice(k);
    }
    if (word) out.push(word);
  }
  if (!out.length) return { error: "" };
  // How high a line is: 4 rooms for the top of an h, 10 for an a, then 6 if something hangs down like a g, else 2. The last line needs no way back under it.
  const high = out.map(row => [...row].reduce(([a, b], s) => s === " " ? [a, b] : [Math.max(a, -2 * SIGNS[s][0]), Math.max(b, SIGNS[s][0] + SIGNS[s].length - 2 > 4 ? 6 : 2)], [0, 2]));
  const all = high.reduce((sum, [a, b]) => sum + a + 10 + b, -1);
  if (all > ROOMS) return { error: "That's too long for this maze." };
  return { rows: out, high, all };
}

function dice(text) {                              // the same word always gives the same maze
  let a = 2166136261;
  for (const x of text) a = Math.imul(a ^ x.codePointAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The closed walk around a sign, opened under one of its feet. Every room of every square is visited once.
function walk(name) {
  const [top, ...drawing] = SIGNS[name], closed = new Set((GAPS[name] || "").split(" ")), has = (r, c) => (drawing[r - top] || "")[c] === "#", cells = [];
  drawing.forEach((row, r) => [...row].forEach((x, c) => x === "#" && cells.push([r + top, c])));
  const feet = cells.filter(([r, c]) => !has(r + 1, c)).sort((a, b) => b[0] - a[0] || a[1] - b[1]), foot = feet.find(([r]) => r <= 4) || feet[0];
  const link = new Map(), key = (r, c) => r * 1000 + c;
  const add = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) (link.get(p) || link.set(p, new Set()).get(p)).add(q); };
  const cut = (a, b) => { link.get(a).delete(b); link.get(b).delete(a); };
  for (const [R, C] of cells) {
    const r = 2 * R, c = 2 * C;
    add(key(r, c), key(r, c + 1)); add(key(r, c + 1), key(r + 1, c + 1)); add(key(r + 1, c + 1), key(r + 1, c)); add(key(r + 1, c), key(r, c));
  }
  const seen = new Set([key(...foot)]), list = [foot];              // squares are joined like a tree, so the walk never closes too early
  while (list.length) {
    const [R, C] = list.pop();
    for (const [a, b] of [[R - 1, C], [R, C - 1], [R, C + 1], [R + 1, C]]) {
      if (!has(a, b) || seen.has(key(a, b)) || closed.has([Math.min(R, a), Math.min(C, b), Math.max(R, a), Math.max(C, b)].join())) continue;
      seen.add(key(a, b));
      list.push([a, b]);
      const r = 2 * Math.min(R, a), c = 2 * Math.min(C, b);
      if (a === R) { cut(key(r, c + 1), key(r + 1, c + 1)); cut(key(r, c + 2), key(r + 1, c + 2)); add(key(r, c + 1), key(r, c + 2)); add(key(r + 1, c + 1), key(r + 1, c + 2)); }
      else { cut(key(r + 1, c), key(r + 1, c + 1)); cut(key(r + 2, c), key(r + 2, c + 1)); add(key(r + 1, c), key(r + 2, c)); add(key(r + 1, c + 1), key(r + 2, c + 1)); }
    }
  }
  if (seen.size !== cells.length) throw new Error("a sign falls apart");
  const first = key(2 * foot[0] + 1, 2 * foot[1]), last = key(2 * foot[0] + 1, 2 * foot[1] + 1), path = [first];
  for (let before = last; path[path.length - 1] !== last;) {
    const here = path[path.length - 1], next = [...link.get(here)].find(x => x !== before);
    before = here;
    path.push(next);
  }
  return path.map(k => { const r = Math.round(k / 1000); return [r, k - r * 1000]; });
}

function build(text) {
  const got = lines(text);
  if (!got.rows) return got;
  const rows = got.rows, w = Math.max(...rows.map(wide));
  const N = Math.min(ROOMS, Math.max(2 * w + 7, got.all + 4, 25)), used = new Uint8Array(N * N), signs = [], tops = [];     // rooms per side, taken rooms, the walks, the row where every line begins
  rows.forEach((row, k) => {
    tops.push(k ? tops[k - 1] + 10 + got.high[k - 1][1] + got.high[k][0] : Math.floor((N - got.all) / 2) + got.high[0][0]);
    let x = Math.floor((N - 2 * wide(row)) / 2);
    signs.push([]);
    for (const s of row) {
      if (s === " ") { x += 4; continue; }
      const path = walk(s).map(([r, c]) => [r + tops[k], c + x]);
      for (const [r, c] of path) used[r * N + c] = 1;
      signs[k].push(path);
      x += 2 * SIGNS[s][1].length + 2;
    }
  });
  const way = [];
  const beside = new Int16Array(N * N);                                             // how many signs to come stand right next to a room
  const mark = (path, by) => { for (const [r, c] of path) for (let a = r - 1; a <= r + 1; a++) for (let b = c - 1; b <= c + 1; b++) if (a >= 0 && b >= 0 && a < N && b < N) beside[a * N + b] += by; };
  signs.flat().forEach(path => mark(path, 1));
  const go = (to, low, high) => {                                                  // the shortest free walk to a room, between two rows; of two equal ones, the one that leaves more room beside the signs to come
    const from = way[way.length - 1], start = from[0] * N + from[1], end = to[0] * N + to[1], back = new Int32Array(N * N).fill(-1), cost = new Float64Array(N * N).fill(Infinity), rows = [[start]];
    back[start] = start;
    cost[start] = 0;
    for (let price = 0; price < rows.length; price++) for (const x of rows[price] || []) {
      if (cost[x] !== price) continue;
      if (x === end) { price = rows.length; break; }
      const r = Math.floor(x / N), c = x % N;
      for (const [a, b] of [[r + 1, c], [r, c - 1], [r, c + 1], [r - 1, c]]) {
        const y = a * N + b;
        if (a < low || a > high || b < 0 || b >= N || used[y]) continue;
        const sum = price + 30 + (beside[y] ? 1 : 0);
        if (sum < cost[y]) { cost[y] = sum; back[y] = x; (rows[sum] || (rows[sum] = [])).push(y); }
      }
    }
    if (back[end] < 0) throw new Error("no room for the way");
    const piece = [];
    for (let x = end; x !== start; x = back[x]) piece.push([Math.floor(x / N), x % N]);
    for (const p of piece.reverse()) { way.push(p); used[p[0] * N + p[1]] = 1; }
  };
  const left = Math.min(...signs.map(s => s[0].reduce((m, p) => Math.min(m, p[1]), N))) - 2;
  signs.forEach((line, k) => {
    const base = tops[k] + 10, bottom = Math.min(N - 1, base + got.high[k][1] - 1);  // the row under the letters, the last row before the next line
    if (!k) { way.push([base, left]); used[base * N + left] = 1; }
    else { const back = tops[k - 1] + 9 + got.high[k - 1][1]; go([back, left], tops[k - 1] + 10, back); go([base, left], back, base); }
    for (const path of line) {
      const [a, b] = [path[0], path[path.length - 1]];
      go([a[0] + 1, a[1]], a[0] < base - 1 ? a[0] + 1 : base, bottom);
      way.push(...path, [b[0] + 1, b[1]]);
      mark(path, -1);
      used[(b[0] + 1) * N + b[1]] = 1;
      if (a[0] < base - 1) go([base, b[1]], b[0] + 1, base);
    }
    if (k === signs.length - 1) { const end = way[way.length - 1]; if (end[1] + 2 < N && !used[end[0] * N + end[1] + 1] && !used[end[0] * N + end[1] + 2]) go([end[0], end[1] + 2], end[0], end[0]); }
  });
  // everything else: dead ends, grown at random from the way
  const roll = dice(plain(text)), n = 2 * N + 1, cells = new Uint8Array(n * n), seen = new Uint8Array(N * N), at = (r, c) => (2 * r + 1) * n + 2 * c + 1;
  way.forEach(([r, c], i) => { seen[r * N + c] = 1; cells[at(r, c)] = 1; if (i) cells[(at(r, c) + at(...way[i - 1])) / 2] = 1; });
  const live = way.slice();
  for (let i = live.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [live[i], live[j]] = [live[j], live[i]]; }
  while (live.length) {
    const k = roll() < .85 ? live.length - 1 : Math.floor(roll() * live.length), [r, c] = live[k];
    const free = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N && !seen[a * N + b]);
    if (!free.length) { live.splice(k, 1); continue; }
    const [a, b] = free[Math.floor(roll() * free.length)];
    seen[a * N + b] = 1;
    cells[at(a, b)] = 1;
    cells[(at(a, b) + at(r, c)) / 2] = 1;
    live.push([a, b]);
  }
  cells[at(...way[0])] = 2;                                                         // 0 wall, 1 open, 2 start, 3 way out: the network's own order of signs
  cells[at(...way[way.length - 1])] = 3;
  return { n, cells, way: way.length, start: at(...way[0]), goal: at(...way[way.length - 1]) };
}

// ---------------------------------------------------------------- the network
// One block, again and again. In every loop a cell looks at the 5 x 5 cells around it (4 heads), then adds a small step of its own.
// Cells further away get a weight below e^-400, too small to change a number, so leaving them out changes nothing. A cell is worked
// out again only if one of its 25 changed in the last loop: otherwise the same sum would come out.
function times(w, from, at, to, off) { const { r, c, v } = w, m = v.length; for (let k = 0; k < m; k++) to[off + c[k]] += from[at + r[k]] * v[k]; }
function plus(w, to) { const { c, v } = w, m = v.length; for (let k = 0; k < m; k++) to[c[k]] += v[k]; }
class Network {
  constructor(net, maze) {
    const D = this.D = 35, n = this.n = maze.n, m = n * n;
    this.list = {};                                                                 // the weights that aren't zero: their rows, columns and values
    for (const name in net) {
      const [shape, idx, val] = net[name], w = shape[1] || 1;
      this.list[name] = { r: Int32Array.from(idx, i => shape.length > 1 ? Math.floor(i / w) : 0), c: Int32Array.from(idx, i => shape.length > 1 ? i % w : i), v: Float64Array.from(val) };
    }
    const table = (name, i, to) => { const { r, c, v } = this.list[name]; for (let k = 0; k < v.length; k++) if (r[k] === i) to[c[k]] += v[k]; };
    const rows = [], cols = [], signs = [];
    for (let i = 0; i < n; i++) { table("emb.row", i, rows[i] = new Float64Array(D)); table("emb.col", i, cols[i] = new Float64Array(D)); }
    for (let i = 0; i < 5; i++) table("emb.char", i, signs[i] = new Float64Array(D));
    this.h = new Float64Array(m * D);
    for (let i = 0; i < m; i++) for (let d = 0; d < D; d++) this.h[i * D + d] = rows[Math.floor(i / n)][d] + cols[i % n][d] + signs[maze.cells[i]][d];
    this.k = new Float64Array(m * 32); this.v = new Float64Array(m * 32);
    this.answer = new Uint8Array(m); this.first = new Int32Array(m).fill(-1); this.since = new Int32Array(m);
    this.todo = Array.from({ length: m }, (_, i) => i); this.loop = 0; this.done = false; this.marked = 0;
    for (let i = 0; i < m; i++) { this.keys(i); this.answer[i] = this.read(i); }
  }
  keys(i) {
    const { h, k, v, D } = this, from = i * 32;
    k.fill(0, from, from + 32); v.fill(0, from, from + 32);
    times(this.list["L0.Wk"], h, i * D, k, from); times(this.list["L0.Wv"], h, i * D, v, from);
  }
  read(i) {
    const s = new Float64Array(5);
    times(this.list["out.W"], this.h, i * this.D, s, 0);
    plus(this.list["out.b"], s);
    let best = 0;
    for (let k = 1; k < 5; k++) if (s[k] > s[best]) best = k;
    return best;                                                                    // 4 is the sign o: on the way
  }
  step() {
    if (this.done) return false;
    const { n, D, h, k, v, todo } = this, now = this.loop + 1, root = Math.sqrt(8), W = this.list;
    const Wq = W["L0.Wq"], Wo = W["L0.Wo"], W1 = W["L0.W1"], b1 = W["L0.b1"], W2 = W["L0.W2"], b2 = W["L0.b2"];
    const q = new Float64Array(32), mix = new Float64Array(32), score = new Float64Array(25), near = new Int32Array(25), inner = new Float64Array(86), x = new Float64Array(D);
    const fresh = new Float64Array(todo.length * D), old = [];
    for (const i of todo) {
      const r = Math.floor(i / n), c = i % n, own = i * D;
      q.fill(0); mix.fill(0); inner.fill(0);
      times(Wq, h, own, q, 0);
      let count = 0;
      for (let a = Math.max(0, r - 2); a <= Math.min(n - 1, r + 2); a++) for (let b = Math.max(0, c - 2); b <= Math.min(n - 1, c + 2); b++) near[count++] = a * n + b;
      for (let head = 0; head < 32; head += 8) {
        let top = -Infinity, sum = 0;
        for (let j = 0; j < count; j++) {
          const at = near[j] * 32;
          let s = 0;
          for (let d = head; d < head + 8; d++) s += q[d] * k[at + d];
          score[j] = s /= root;
          if (s > top) top = s;
        }
        for (let j = 0; j < count; j++) { const s = score[j] - top; sum += score[j] = s < -746 ? 0 : Math.exp(s); }      // below -746 the result is 0 anyway
        for (let j = 0; j < count; j++) if (score[j]) { const e = score[j] / sum, at = near[j] * 32; for (let d = head; d < head + 8; d++) mix[d] += e * v[at + d]; }
      }
      for (let d = 0; d < D; d++) x[d] = h[own + d];
      times(Wo, mix, 0, x, 0);
      times(W1, x, 0, inner, 0);
      plus(b1, inner);
      for (let d = 0; d < 86; d++) if (inner[d] < 0) inner[d] = 0;
      times(W2, inner, 0, x, 0);
      plus(b2, x);
      for (let d = 0; d < D; d++) if (x[d] !== h[own + d]) { fresh.set(x, old.length * D); old.push(i); break; }
    }
    if (!old.length) { this.done = true; return false; }
    this.loop = now;
    const next = [], stamp = this.stamp || (this.stamp = new Int32Array(n * n));
    old.forEach((i, j) => {
      h.set(fresh.subarray(j * D, j * D + D), i * D);
      this.keys(i);
      if (this.first[i] < 0) this.first[i] = now;
      const s = this.read(i);
      if (s !== this.answer[i]) { this.marked += (s === 4) - (this.answer[i] === 4); this.answer[i] = s; this.since[i] = now; }
      const r = Math.floor(i / n), c = i % n;
      for (let a = Math.max(0, r - 2); a <= Math.min(n - 1, r + 2); a++) for (let b = Math.max(0, c - 2); b <= Math.min(n - 1, c + 2); b++) if (stamp[a * n + b] !== now) { stamp[a * n + b] = now; next.push(a * n + b); }
    });
    this.todo = next;
    return true;
  }
}
