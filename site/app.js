for (const h of [5, 12, 19, 9, 24, 15, 20, 10, 5]) {
  const bar = el("b");
  bar.style.height = h + "px";
  $(".wave").append(bar);
}
for (const [x, y, size] of [
  [5, 56, 18],
  [8, 54, 8],
  [31, 19, 13],
  [43, 31, 20],
  [46, 28, 10],
  [54, 47, 12],
  [90, 35, 19],
  [93, 33, 10],
  [11, 73, 11],
  [50, 73, 21],
  [93, 67, 13],
  [54, 18, 9],
]) {
  const star = el("b");
  star.style.cssText =
    "left:" +
    x +
    "%;top:" +
    y +
    "%;width:" +
    size +
    "px;animation-delay:-" +
    (x % 6) +
    "s";
  $(".stars").append(star);
}
const rain = $(".rain-switch");
function setRain(on) {
  root.classList.toggle("raining", on);
  rain.setAttribute("aria-pressed", String(on));
  rain.title = on ? "关闭雨景" : "开启雨景";
  if (!on || $(".rainfall").childElementCount) return;
  for (let n = 0; n < 110; n++) {
    const drop = el("span");
    drop.style.cssText =
      "--static-top:" +
      Math.random() * 100 +
      "%;left:" +
      Math.random() * 145 +
      "%;height:" +
      (24 + Math.random() * 45) +
      "px;animation-delay:-" +
      Math.random() * 2 +
      "s;animation-duration:" +
      (1.2 + Math.random() * 1.4) +
      "s";
    $(".rainfall").append(drop);
  }
}
let rainEnabled = true;
try {
  rainEnabled = localStorage.getItem("hara-rain") !== "off";
} catch {}
setRain(rainEnabled);
rain.onclick = () => {
  rainEnabled = !rainEnabled;
  setRain(rainEnabled);
  try {
    localStorage.setItem("hara-rain", rainEnabled ? "on" : "off");
  } catch {}
};
const nav = all('nav a[href^="#"]');
function currentSection() {
  root.classList.toggle("scrolled", scrollY > 80);
  const selected =
    scrollY + innerHeight >= root.scrollHeight - 3
      ? nav.at(-1)
      : nav
          .filter(
            (a) => $(a.hash).getBoundingClientRect().top <= innerHeight * 0.32,
          )
          .at(-1) || nav[0];
  if (!selected.hasAttribute("aria-current")) {
    nav.forEach((a) => a.removeAttribute("aria-current"));
    selected.setAttribute("aria-current", "location");
  }
}
for (const type of ["scroll", "resize", "load"])
  addEventListener(type, currentSection, { passive: true });
currentSection();
function preview(src) {
  const box = el("div", null, "preview"),
    img = el("img");
  img.loading = "lazy";
  img.src = src;
  img.alt = "";
  box.append(img);
  return box;
}
let works = site.works;
function renderWorks() {
  for (const [type, target] of [
    ["歌曲投稿", "#songsList"],
    ["二创", "#creationsList"],
  ]) {
    const cards = works
      .filter((item) => type === item.type)
      .map((item) => {
        const a = el("a");
        a.href = "https://www.bilibili.com/video/" + item.bvid + "/";
        a.target = "_blank";
        a.rel = "noopener";
        const box = preview(item.cover || "assets/" + item.bvid + ".jpg");
        if (item.duration) box.append(el("span", item.duration));
        const info = el("div", null, "work-info");
        info.append(
          el("b", item.title),
          el("small", item.author),
          el("span", "去 B 站观看 ↗", "glass watch"),
        );
        a.append(box, info);
        return a;
      });
    $(target).replaceChildren(...cards);
  }
}
renderWorks();
for (const [i, item] of site.gallery.entries()) {
  const button = el("button");
  button.dataset.photo = i;
  button.append(preview(item.src), el("b", item.title));
  $("#photos").append(button);
}
const viewer = $("#viewer"),
  save = $(".saveGif");
if (location.protocol === "file:") {
  save.target = "_blank";
  save.rel = "noopener";
  save.lastChild.textContent = "打开 GIF 原图";
  save.title = "在新标签页中右键或长按保存";
}
const stickers = site.stickerNames.map((title, i) => {
  const base = "assets/stickers/" + String(i + 1).padStart(2, "0");
  const button = el("button"),
    thumbnail = el("img");
  thumbnail.loading = "lazy";
  thumbnail.alt = "";
  thumbnail.src = base + ".webp";
  button.append(thumbnail, el("span", title));
  button.onpointerenter = (e) => {
    if (
      e.pointerType === "mouse" &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      thumbnail.src = base + ".gif";
  };
  button.onpointerleave = () => (thumbnail.src = base + ".webp");
  button.onclick = () => showPhoto(i, stickers);
  $("#stickerList").append(button);
  return { title, src: base + ".gif" };
});
let active = 0,
  collection = site.gallery;
function showPhoto(index, items = collection) {
  collection = items;
  active = (index + items.length) % items.length;
  const item = items[active],
    animated = items === stickers;
  viewer.classList.toggle("stickerViewer", animated);
  viewer.setAttribute("aria-label", animated ? "表情包预览" : "相册大图");
  save.hidden = !animated;
  if (animated) {
    save.href = item.src;
    save.download = "池野原Hara-" + item.title + ".gif";
  }
  $("#large").src = item.src;
  $("#large").alt = item.title;
  $("#caption").textContent =
    item.title + "　" + (active + 1) + " / " + items.length;
  if (!viewer.open) viewer.showModal();
}
all("[data-photo]").forEach(
  (b) => (b.onclick = () => showPhoto(Number(b.dataset.photo), site.gallery)),
);
$(".prev").onclick = () => showPhoto(active - 1);
$(".next").onclick = () => showPhoto(active + 1);
viewer.onkeydown = (e) => {
  if (e.key === "ArrowLeft") showPhoto(active - 1);
  if (e.key === "ArrowRight") showPhoto(active + 1);
};
let start;
viewer.ontouchstart = (e) => {
  start = e.touches.length === 1 ? e.touches[0].clientX : null;
};
viewer.ontouchend = (e) => {
  if (start == null || e.touches.length) return;
  const diff = e.changedTouches[0].clientX - start;
  if (Math.abs(diff) > 60) showPhoto(active - Math.sign(diff));
  start = null;
};
site.story.forEach((text, i) => {
  $("#opening").append(el("p", text));
  if (i < 2) $(".read").before(el("p", text));
});
$(".read").onclick = () => {
  $("#reader").showModal();
  $("article").scrollTop = 0;
};
all(".close").forEach((b) => (b.onclick = () => b.closest("dialog").close()));
all("dialog").forEach((dialog) =>
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  }),
);
const medal = $(".medal");
let resetMedal;
medal.onclick = async () => {
  const label = $("span", medal);
  clearTimeout(resetMedal);
  try {
    await navigator.clipboard.writeText("小原朵");
    label.textContent = "已复制";
    resetMedal = setTimeout(() => (label.textContent = "小原朵"), 1600);
  } catch {
    window.prompt("复制粉丝牌名称", "小原朵");
  }
};
// The chat can link directly to a specific image, GIF or the reader.
const route = new URLSearchParams(location.search);
if (route.has("read")) $(".read").click();
for (const [key, items] of [
  ["sticker", stickers],
  ["photo", site.gallery],
]) {
  const i = Number(route.get(key)) - 1;
  if (
    !document.querySelector("dialog[open]") &&
    Number.isInteger(i) &&
    items[i]
  )
    showPhoto(i, items);
}
if (route.size)
  history.replaceState(null, "", location.pathname + location.hash);
const friends = $(".friends");
for (const item of site.friends) {
  const a = el("a", item.name + " ↗");
  a.href = item.url;
  a.target = "_blank";
  a.rel = "noopener";
  $("div", friends).append(a);
}
document.addEventListener("click", (event) => {
  if (!friends.contains(event.target)) friends.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && friends.open) {
    friends.open = false;
    $("summary", friends).focus();
  }
});
if (location.protocol === "file:")
  $(".ai-link").href = "http://127.0.0.1:4187/ai.html";

// The hero and song section share a single audio stream.
const audio = $("#single audio");
const seek = $("#single .seek");
const clockLabel = $("#single small");
const clockText = (seconds) =>
  Math.floor(seconds / 60) +
  ":" +
  String(Math.floor(seconds % 60)).padStart(2, "0");
function updateProgress() {
  if (!Number.isFinite(audio.duration)) return;
  seek.max = audio.duration;
  seek.value = audio.currentTime;
  const value =
    clockText(audio.currentTime) +
    " / " +
    clockText(Math.round(audio.duration));
  seek.setAttribute("aria-valuetext", value);
  clockLabel.textContent = value;
}
function setPlaying(on) {
  root.classList.toggle("playing", on);
  $(".listen").setAttribute("aria-label", on ? "暂停忽略不计" : "播放忽略不计");
  $(".song-play span").textContent = on
    ? "暂停播放"
    : audio.currentTime > 0 && !audio.ended
      ? "继续播放"
      : "播放初投稿";
}
async function toggleMusic() {
  if (!audio.paused) {
    audio.pause();
    return;
  }
  try {
    if (audio.error) audio.load();
    await audio.play();
  } catch (error) {
    if (error.name === "AbortError") return;
    setPlaying(false);
    $(".song-play span").textContent = "重新播放";
    clockLabel.textContent = "播放失败，请重试";
  }
}
audio.onplaying = () => {
  setPlaying(true);
  seek.hidden = false;
  updateProgress();
};
audio.onpause = () => setPlaying(false);
audio.onended = () => {
  setPlaying(false);
  seek.hidden = true;
  clockLabel.textContent = "池野原 Hara · 初投稿";
};
audio.ontimeupdate = () => {
  if (!audio.ended) updateProgress();
};
seek.oninput = () => {
  audio.currentTime = Number(seek.value);
  updateProgress();
};
$(".listen").onclick = toggleMusic;
$(".song-play").onclick = toggleMusic;
