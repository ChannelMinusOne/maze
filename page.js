"use strict";
const $ = id => document.getElementById(id), HOME = "https://channelminusone.github.io/maze/";
const WALL = [21, 23, 28], FLOOR = [74, 78, 90], SEEN = [44, 74, 128], FRONT = [126, 196, 255], WAY = [255, 200, 30], PAPER = "#f0ece2", YELLOW = "#ffc81e", DARK = "#15171c";
let word = "", maze = null, network = null, run = 0;

// The word travels in the part of the link after the #. Browsers don't send that part to anybody. It's scrambled only so that nobody reads it by accident.
const hide = text => btoa(String.fromCharCode(...new TextEncoder().encode(text).map((b, i) => b ^ (90 + 7 * i & 255)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const reveal = code => { try { return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (x, i) => x.charCodeAt(0) ^ (90 + 7 * i & 255))); } catch { return ""; } };

const small = document.createElement("canvas");
function draw(canvas, size, dim) {
  const { n, cells, start, goal } = maze, net = network, loop = net ? net.loop : 0, pen = canvas.getContext("2d");
  small.width = small.height = n;
  const image = new ImageData(n, n), d = image.data;
  for (let i = 0; i < n * n; i++) {
    let c = WALL;
    if (cells[i]) {
      c = FLOOR;
      if (net && net.answer[i] === 4) c = WAY;
      else {
        if (net && net.first[i] >= 0) { const g = Math.exp((net.first[i] - loop) / 26); c = SEEN.map((s, k) => s * (1 - g) + FRONT[k] * g); }
        if (dim) c = c.map((s, k) => s + (WALL[k] + (s - WALL[k]) * .16 - s) * dim);
      }
    }
    d[4 * i] = c[0]; d[4 * i + 1] = c[1]; d[4 * i + 2] = c[2]; d[4 * i + 3] = 255;
  }
  small.getContext("2d").putImageData(image, 0, 0);
  pen.imageSmoothingEnabled = false;
  pen.drawImage(small, 0, 0, size, size);
  const k = size / n, dot = (i, r, color) => {
    const x = (i % n + .5) * k, y = (Math.floor(i / n) + .5) * k;
    pen.fillStyle = DARK; pen.beginPath(); pen.arc(x, y, (r + .6) * k, 0, 7); pen.fill();
    pen.fillStyle = color; pen.beginPath(); pen.arc(x, y, r * k, 0, 7); pen.fill();
  };
  dot(start, 1.25, net && net.marked ? YELLOW : PAPER);
  dot(goal, 1.5, net && net.done ? YELLOW : PAPER);
}

function show(text) {
  const made = build(text);
  if (made.error !== undefined) return made.error || "Type a word first.";
  run++;
  word = plain(text);
  maze = made;
  network = null;
  const canvas = $("maze");
  canvas.width = canvas.height = Math.max(Math.ceil(1000 / made.n), 8) * made.n;
  draw(canvas, canvas.width, 0);
  canvas.setAttribute("aria-label", "A square maze. Two dots mark the start and the way out.");
  $("find").hidden = false; $("find").disabled = false; $("save").hidden = true; $("note").textContent = "";
  return "";
}

function find() {
  const mine = ++run, canvas = $("maze"), far = 2 * (maze.way - 1), slow = matchMedia("(prefers-reduced-motion: reduce)").matches;
  network = new Network(NET, maze);
  $("find").disabled = true; $("save").hidden = true;
  $("note").textContent = "";
  let last = performance.now(), owed = 0;
  const frame = now => {
    if (mine !== run) return;
    const gap = Math.min(500, now - last), speed = network.marked ? far / 6 : far / 2.6;   // loops per second: the wave takes about 3 seconds, the way back 6
    owed = Math.min(owed + gap / 1000 * speed, speed);
    last = now;
    const until = performance.now() + (slow ? 400 : Math.max(13, gap * .6));             // where pictures come slowly, do more work between two of them
    while ((slow || owed >= 1) && !network.done && performance.now() < until) { network.step(); owed--; }
    draw(canvas, canvas.width, 0);
    network.done ? fade(performance.now()) : requestAnimationFrame(frame);
  };
  const fade = from => {
    const step = () => {
      if (mine !== run) return;
      const u = slow ? 1 : Math.min(1, (performance.now() - from) / 1100);
      draw(canvas, canvas.width, u * u * (3 - 2 * u));
      if (u < 1) return requestAnimationFrame(step);
      $("find").hidden = true; $("save").hidden = false; $("send").hidden = $("post").hidden = false;
      canvas.setAttribute("aria-label", "The maze, solved. The way out writes: " + word);
      $("note").textContent = network.loop.toLocaleString("en") + " loops, " + far.toLocaleString("en") + " steps, and no other way out.";
    };
    step();
  };
  requestAnimationFrame(frame);
}

const TEXT = "There's a word in this maze.", link = () => HOME + "#" + hide(word);
const post = () => window.open("https://x.com/intent/post?text=" + encodeURIComponent(TEXT) + "&url=" + encodeURIComponent(link()), "_blank", "noopener");
async function send() {
  const url = link(), text = TEXT;
  if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: text, text, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(url); $("note").textContent = "Link copied. Whoever opens it gets the maze, not the word."; }
  catch { $("note").textContent = url; }
}

function save() {
  const size = maze.n * Math.ceil(1200 / maze.n), out = document.createElement("canvas"), pen = out.getContext("2d");
  out.width = size; out.height = size + 74;
  pen.fillStyle = DARK; pen.fillRect(0, 0, size, size + 74);
  draw(out, size, 1);
  pen.fillStyle = "#a3a18f"; pen.font = "30px Bahnschrift, 'DIN Alternate', 'Segoe UI', sans-serif"; pen.textAlign = "right";
  pen.fillText("channelminusone.github.io/maze", size - 30, size + 42);
  out.toBlob(blob => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "maze.png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }, "image/png");
}

$("find").onclick = find;
$("send").onclick = send;
$("save").onclick = save;
$("post").onclick = post;
$("make").onsubmit = e => {
  e.preventDefault();
  const trouble = show($("word").value);
  $("trouble").textContent = trouble;
  if (trouble) return;
  $("title").textContent = "Your word is in here";
  $("lead").textContent = "Send the maze to somebody, or watch the network find the way out first.";
  $("send").hidden = $("post").hidden = false;
  $("word").blur();
  $("title").scrollIntoView({ behavior: "smooth", block: "start" });
};
function arrive() {
  const sent = reveal(location.hash.slice(1));
  if (sent && !show(sent)) {
    $("title").textContent = "Somebody hid a word in this maze";
    $("lead").textContent = "The only way out writes it. Look for it yourself, or send in a network that nobody ever trained.";
    $("send").hidden = $("post").hidden = true;
  } else show("hello");
}
addEventListener("hashchange", arrive);
arrive();
