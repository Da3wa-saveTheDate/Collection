const C = window.INVITE, $ = s => document.querySelector(s);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.classList.add("js");

$(".hosts").hidden = !C.parents;
$("#map").href = C.mapUrl;

// language: English is what index.html already says, Arabic comes from ar.js
const EN = { play: "Play music", pause: "Pause music", preview: "Preview only: this reply was not sent.", sending: "Sending…", sent: "Thank you. Your reply has reached us.", failed: "Your reply didn't go through. Please try again." };
const AR = { ...window.ARABIC, and: "و" };
const slots = [["i", "textContent"], ["label", "ariaLabel"], ["alt", "alt"], ["title", "title"]];
for (const [k, prop] of slots) document.querySelectorAll(`[data-${k}]`).forEach(e => { EN[e.dataset[k]] = e[prop]; });
let lang, statusKey = "";
const t = k => (lang === "ar" ? AR : EN)[k] ?? EN[k];
const num = n => lang === "ar" ? String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]) : String(n);
const say = k => { statusKey = k; $("#status").textContent = k && t(k); };
function setLang(to) {
  lang = to === "ar" ? "ar" : "en";
  const ar = lang === "ar", d = { ...C, ...(ar && C.ar) };
  Object.assign(document.documentElement, { lang, dir: ar ? "rtl" : "ltr" });
  Object.assign(d, { parent0: d.parents?.[0], parent1: d.parents?.[1], sign: ar ? `${d.groom} و${d.bride}` : `${d.groom} & ${d.bride}` });
  document.querySelectorAll("[data-t]").forEach(e => { if (d[e.dataset.t]) e.textContent = d[e.dataset.t]; });
  for (const [k, prop] of slots) document.querySelectorAll(`[data-${k}]`).forEach(e => { e[prop] = t(e.dataset[k]); });
  document.querySelectorAll("option").forEach(o => { o.textContent = num(o.value); });
  document.title = d.sign;
  Object.assign($("#lang"), { textContent: ar ? "English" : "العربية", lang: ar ? "en" : "ar" });
  const f = $("#mapframe"), n = f.cloneNode(); n.src = d.mapEmbed; f.replaceWith(n); // a new frame keeps the Back button clean
  say(statusKey); tick(); labelSound();
}

// opening
const intro = $("#intro"), music = $("#music"), sound = $("#sound");
let video;
if (C.introVideo) {
  video = Object.assign(document.createElement("video"), { src: C.introVideo, muted: true, playsInline: true, preload: "auto" });
  video.setAttribute("playsinline", "");
  $(".intro-art").after(video);
}
function reveal() {
  if (intro.classList.contains("fade")) return;
  intro.classList.add("fade");
  document.body.classList.remove("closed");
  $("#main").inert = false;
  sound.hidden = false;
  setTimeout(() => intro.remove(), still ? 0 : 2300);
}
$("#open").onclick = () => {
  if (intro.classList.contains("opening")) return;
  intro.classList.add("opening");
  setMusic(true);
  if (!video || still) return reveal();
  video.onplaying = () => intro.classList.add("playing");
  video.onended = video.onerror = reveal;
  video.play().catch(reveal);
  setTimeout(() => { if (!intro.classList.contains("playing")) reveal(); }, 4000); // slow connection
  setTimeout(reveal, 12000);
};

// music
async function setMusic(on) {
  music.volume = .6;
  if (on) { try { await music.play(); } catch { on = false; } } else music.pause();
  sound.setAttribute("aria-pressed", on); labelSound();
}
function labelSound() { sound.ariaLabel = t(sound.getAttribute("aria-pressed") === "true" ? "pause" : "play"); }
sound.onclick = () => setMusic(music.paused);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !music.paused) { music.pause(); music.dataset.resume = 1; }
  else if (!document.hidden && music.dataset.resume) { delete music.dataset.resume; setMusic(true); }
});

// countdown
const cells = Object.fromEntries([...document.querySelectorAll("[data-c]")].map(e => [e.dataset.c, e]));
function tick() {
  const m = Math.max(0, Math.floor((new Date(C.dateISO) - Date.now()) / 6e4));
  cells.d.textContent = num(Math.floor(m / 1440)); cells.h.textContent = num(Math.floor(m / 60) % 24); cells.m.textContent = num(m % 60);
}
setInterval(tick, 10000);

// a link ending in ?lang=ar opens in Arabic; otherwise the guest's last choice
let saved; try { saved = localStorage.lang; } catch {}
setLang(new URLSearchParams(location.search).get("lang") || saved || C.startLang);
$("#lang").onclick = () => { setLang(lang === "ar" ? "en" : "ar"); try { localStorage.lang = lang; } catch {} };
let lastY = 0; // the button steps aside while reading down
addEventListener("scroll", () => { const y = scrollY; if (Math.abs(y - lastY) < 6) return; $("#lang").classList.toggle("away", y > lastY && y > 120); lastY = y; }, { passive: true });

// sections rise in
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12 });
document.querySelectorAll(".rise").forEach(e => io.observe(e));

// snow
const cv = $("#snow"), g = cv.getContext("2d");
let W, H, flakes = [];
function size() {
  const d = Math.min(devicePixelRatio || 1, 2);
  W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  flakes = Array.from({ length: Math.round(W * H / 5200) }, () => { const z = Math.random(); return { x: Math.random() * W, y: Math.random() * H, z, r: .8 + z * 2.4, p: Math.random() * 7 }; });
  if (still) draw(0);
}
function draw(dt) {
  g.clearRect(0, 0, W, H); g.fillStyle = "#fff"; g.shadowColor = "#5b6f9466"; g.shadowBlur = 3;
  for (const f of flakes) {
    f.p += dt * .7; f.y += dt * (14 + f.z * 34); f.x += Math.sin(f.p) * dt * (6 + f.z * 10);
    if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
    g.globalAlpha = .45 + f.z * .5; g.beginPath(); g.arc(f.x, f.y, f.r, 0, 7); g.fill();
  }
}
size(); addEventListener("resize", () => { if (cv.clientWidth !== W || Math.abs(cv.clientHeight - H) > 120) size(); });
if (!still) { let t = performance.now(); requestAnimationFrame(function loop(n) { draw(Math.min(.05, (n - t) / 1000)); t = n; requestAnimationFrame(loop); }); }

// replies
$("#form").onsubmit = async e => {
  e.preventDefault();
  const b = e.target.querySelector("button");
  if (!C.rsvpEndpoint) return say("preview");
  b.disabled = true; say("sending");
  try {
    const r = await fetch(C.rsvpEndpoint, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(e.target) });
    if (!r.ok) throw 0;
    say("sent"); e.target.reset();
  } catch { say("failed"); }
  b.disabled = false;
};
