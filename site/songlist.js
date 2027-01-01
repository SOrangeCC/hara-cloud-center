"use strict";
const songs = [...(window.haraClips || [])];
for (const w of site.works.filter((w) => w.type === "歌曲投稿")) {
  if (!songs.some((s) => s.bvid === w.bvid))
    songs.push({ ...w, label: "投稿" });
}
const lookup = new Map(songs.map((s) => [s.bvid, s])),
  initial = "BV1qY2czaEhz";
const valid = (id) => lookup.has(id);
for (const song of songs) {
  const parts =
    window.pinyinPro?.pinyin(song.title, { toneType: "none", type: "array" }) ||
    [];
  song.pinyin = parts.join("") + " " + parts.map((x) => x[0]).join("");
}
const audio = $("audio"),
  panel = $("#panel"),
  inside = $("#inside"),
  query = $("input[type=search]");
const prefsKey = "hara-music-v2",
  starKey = "hara-favorite-clips";
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function cleanIds(ids) {
  return [...new Set((Array.isArray(ids) ? ids : []).filter(valid))];
}
function normalize(d = {}) {
  const lists = (Array.isArray(d.lists) ? d.lists : [])
    .slice(0, 80)
    .filter((l) => typeof l?.name === "string")
    .map((l) => ({ name: l.name.slice(0, 40), ids: cleanIds(l.ids) }));
  const meta = {};
  for (const s of songs) {
    const v = d.meta?.[s.bvid] || {};
    meta[s.bvid] = {
      rating: [1, 2, 3, 4, 5].includes(v.rating) ? v.rating : 0,
      artist: String(v.artist || "").slice(0, 60),
      language: String(v.language || "未标注").slice(0, 16),
      tags: String(v.tags || "").slice(0, 80),
    };
  }
  return {
    lists,
    meta,
    stars: cleanIds(d.stars),
    history: (Array.isArray(d.history) ? d.history : [])
      .filter(
        (x) =>
          valid(x?.id) &&
          Number.isFinite(x.time) &&
          Math.abs(x.time) < 8640000000000000,
      )
      .slice(0, 500),
  };
}
let profile = normalize(read(prefsKey, { stars: read(starKey, []) }));
let tab = "全部",
  filter = "全部",
  chosen = 0,
  ascending = false,
  visible = [],
  historyDay = "",
  historyMode = "收听",
  page = 0;
const pick = (id) => lookup.get(id),
  meta = (id) => profile.meta[id];
const url = (id) => "https://www.bilibili.com/video/" + id + "/";
function date(t) {
  return new Date(t).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
}
function notify(text) {
  const n = $("#toast");
  (panel.open ? panel : document.body).append(n);
  n.textContent = text;
  n.hidden = false;
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => (n.hidden = true), 3600);
}
function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    notify("浏览器无法保存，当前更改仅在本页有效");
    return false;
  }
}
function save() {
  store(prefsKey, profile);
  store(starKey, profile.stars);
  scheduleSync();
}
function btn(label, fn, cls = "") {
  const b = el("button", label, cls);
  b.onclick = fn;
  return b;
}
function actions(...buttons) {
  const a = el("div", null, "songActions");
  a.append(...buttons);
  return a;
}
function show(title, ...nodes) {
  $("#panel h2").textContent = title;
  inside.replaceChildren(...nodes);
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
$("#dismiss").onclick = () => panel.close();
panel.onclose = () => {
  document.body.append($("#toast"));
  $("#toast").hidden = true;
};
function option(value) {
  return new Option(value, value);
}
function toggleStar(id) {
  const i = profile.stars.indexOf(id);
  if (i < 0) profile.stars.unshift(id);
  else profile.stars.splice(i, 1);
  save();
  render();
  updateDock();
}
function selectTab(value) {
  tab = value;
  page = 0;
  historyDay = "";
  render();
}
function resetFilters() {
  query.value = "";
  filter = "全部";
  ascending = false;
  historyDay = "";
  for (const id of ["field", "age", "times", "language", "order"])
    $("#" + id).selectedIndex = 0;
  $("#direction").textContent = "倒序 ↓";
  page = 0;
  render();
}
function matches(t) {
  const m = meta(t.bvid),
    q = query.value.trim().toLowerCase(),
    who = "池野原 Hara " + m.artist;
  const text =
    $("#field").value === "歌名"
      ? t.title + " " + t.pinyin
      : $("#field").value === "歌手"
        ? who
        : [who, t.title, t.original, t.bvid, t.label, m.tags, t.pinyin].join(
            " ",
          );
  const days = (Date.now() / 1000 - t.created) / 86400,
    age = Number($("#age").value),
    times = Number($("#times").value);
  return (
    text.toLowerCase().includes(q) &&
    (filter === "全部" ||
      (filter === "音频" ? hasAudio(t.bvid) : t.label === filter)) &&
    (!age || (t.created && (age < 0 ? days > 90 : days <= age))) &&
    (!times || (times === 1 ? versions(t) === 1 : versions(t) >= times)) &&
    ($("#language").selectedIndex === 0 || m.language === $("#language").value)
  );
}
function versions(t) {
  return songs.filter((s) => s.title === t.title).length;
}
function plays(id) {
  return profile.history.filter((x) => x.id === id).length;
}
function render() {
  for (const key of ["tab", "filter"])
    for (const b of all("[data-" + key + "]"))
      b.setAttribute(
        "aria-pressed",
        b.dataset[key] === (key === "tab" ? tab : filter),
      );
  const sub = $("#sub");
  sub.replaceChildren();
  let rows = songs.map((t) => ({ ...t }));
  if (tab === "收藏") {
    rows = profile.stars.map(pick);
    sub.append(
      actions(
        btn("存档管理", archives),
        btn("清空收藏", () => {
          if (confirm("清空全部收藏？")) {
            profile.stars = [];
            save();
            render();
            updateDock();
          }
        }),
      ),
    );
  }
  if (tab === "歌单") {
    const l = profile.lists[chosen];
    rows = l ? l.ids.map(pick) : [];
    if (l) {
      const sel = el("select");
      sel.ariaLabel = "选择歌单";
      profile.lists.forEach((x) => sel.add(option(x.name)));
      sel.selectedIndex = chosen;
      sel.onchange = () => {
        chosen = sel.selectedIndex;
        render();
      };
      sub.append(
        sel,
        btn("改名", () => listForm(null, chosen)),
        btn("删除", () => {
          if (confirm("删除此歌单？")) {
            profile.lists.splice(chosen, 1);
            chosen = 0;
            save();
            render();
          }
        }),
      );
    }
    sub.append(
      btn("＋ 新建", () => listForm()),
      btn("加入队列中的歌", () => {
        if (!l) return listForm();
        l.ids = cleanIds([...l.ids, ...queue]);
        save();
        render();
      }),
    );
  }
  if (tab === "历史") {
    const personal = historyMode === "收听";
    rows = personal
      ? profile.history.map((x) => ({ ...pick(x.id), stamp: x.time }))
      : rows
          .filter((s) => s.created)
          .map((s) => ({ ...s, stamp: s.created * 1000 }));
    const days = el("select");
    days.ariaLabel = "日期";
    days.add(new Option("全部日期", ""));
    for (const day of new Set(rows.map((r) => date(r.stamp))))
      days.add(option(day));
    days.value = historyDay;
    days.onchange = () => {
      historyDay = days.value;
      page = 0;
      render();
    };
    sub.append(
      btn(personal ? "收听历史 ⇄" : "投稿历史 ⇄", () => {
        historyMode = personal ? "投稿" : "收听";
        selectTab("历史");
      }),
      days,
    );
    if (personal)
      sub.append(
        btn("清空记录", () => {
          if (confirm("清空本机收听记录？")) {
            profile.history = [];
            save();
            render();
          }
        }),
      );
    if (historyDay) rows = rows.filter((r) => date(r.stamp) === historyDay);
  }
  rows = rows.filter(matches);
  const order = $("#order").selectedIndex;
  function value(s) {
    return [
      s.created || 0,
      s.title,
      meta(s.bvid).artist,
      meta(s.bvid).rating,
      plays(s.bvid),
      versions(s),
    ][order];
  }
  if (order || tab === "全部")
    rows.sort(
      (a, b) =>
        (ascending ? 1 : -1) *
        (typeof value(a) === "string"
          ? value(a).localeCompare(value(b), "zh")
          : value(a) - value(b)),
    );
  else if (ascending) rows.reverse();
  visible = cleanIds(rows.map((s) => s.bvid));
  const status = $("[role=status]");
  status.textContent =
    rows.length +
    " 条 · 半首 " +
    rows.filter((t) => t.label === "池半首").length;
  $("#all").disabled = $("#shuffle").disabled = !rows.length;
  const list = $("#tracks");
  list.replaceChildren();
  if (!rows.length)
    list.append(
      el(
        "p",
        tab === "歌单"
          ? "通过歌曲右侧 ··· 将歌加入自建歌单。"
          : "暂时没有记录，试试清空筛选。",
      ),
    );
  if (tab === "历史" && rows.length > 20) {
    page = Math.min(page, Math.ceil(rows.length / 20) - 1);
    sub.append(
      btn("上一页", () => {
        if (page > 0) {
          page--;
          render();
        }
      }),
      el("small", page + 1 + " / " + Math.ceil(rows.length / 20)),
      btn("下一页", () => {
        if ((page + 1) * 20 < rows.length) {
          page++;
          render();
        }
      }),
    );
    rows = rows.slice(page * 20, page * 20 + 20);
  }
  for (const t of rows) {
    const id = t.bvid,
      m = meta(id),
      row = el("div", null, "songRow" + (current === id ? " playing" : ""));
    const listen = btn(
      "",
      () => {
        if (!queue.includes(id)) queue.push(id);
        start(id);
      },
      "playTrack",
    );
    const details = el("span"),
      half = t.label === "池半首";
    const info = [
      t.stamp
        ? date(t.stamp)
        : t.created
          ? date(t.created * 1000)
          : "池野原 Hara",
      t.duration,
      hasAudio(id) ? "音频" : "B站",
      m.artist,
      m.rating ? "★ " + m.rating : "",
    ].filter(Boolean);
    details.append(el("strong", t.title), el("small", info.join(" · ")));
    listen.title = t.original || t.title;
    listen.append(
      el("b", half ? "半首" : t.label, half ? "half" : ""),
      details,
    );
    const star = btn(profile.stars.includes(id) ? "♥" : "♡", () =>
      toggleStar(id),
    );
    star.setAttribute("aria-pressed", profile.stars.includes(id));
    star.ariaLabel = "收藏" + t.title;
    const more = btn("···", () => detail(id), "extras");
    more.ariaLabel = t.title + " 更多操作";
    row.append(listen, star, more);
    list.append(row);
  }
}
for (const b of all("[data-tab]")) b.onclick = () => selectTab(b.dataset.tab);
for (const b of all("[data-filter]"))
  b.onclick = () => {
    filter = b.dataset.filter;
    page = 0;
    render();
  };
query.oninput = () => {
  page = 0;
  render();
};
for (const s of all("main select"))
  s.onchange = () => {
    ascending = [1, 2].includes($("#order").selectedIndex);
    $("#direction").textContent = ascending ? "升序 ↑" : "倒序 ↓";
    render();
  };
$("#direction").onclick = () => {
  ascending = !ascending;
  $("#direction").textContent = ascending ? "升序 ↑" : "倒序 ↓";
  render();
};
$("#more").onclick = () => ($("#advanced").hidden = !$("#advanced").hidden);
$("#clear").onclick = resetFilters;
const localFiles = new Map(),
  lyrics = new Map();
const onlineFeatures =
  location.protocol !== "file:" &&
  ["localhost", "127.0.0.1", "hara.qd.je"].includes(location.hostname);
const libraryPath = (id) =>
  /^(mp3|m4a|wav|ogg|flac|opus)$/.test(window.haraAudio?.[id])
    ? "assets/audio/" + id + "." + window.haraAudio[id]
    : null;
const hasAudio = (id) =>
  id === initial || localFiles.has(id) || !!libraryPath(id);
let queue = cleanIds(read("hara-queue", [initial])),
  current = read("hara-current", initial);
if (!valid(current)) current = initial;
let playMode = Number(read("hara-loop", 0)) || 0,
  playingId = "",
  lastUrl = "",
  deadline = 0,
  shuffleBag = [],
  pip = null;
const modes = ["循环", "单曲", "随机", "顺序"];
function updateDock() {
  $("#now").textContent = pick(current).title;
  $("#source").textContent = hasAudio(current)
    ? localFiles.has(current)
      ? "本地音频"
      : current === initial
        ? "池野原 Hara · 初投稿"
        : "池野原 Hara · 歌切"
    : "B 站 · " + pick(current).label;
  $("#like").textContent = profile.stars.includes(current) ? "♥" : "♡";
  $("#queue").textContent = "队列 " + queue.length;
  $("#loop").textContent = modes[playMode];
  const live = playingId && (!audio.paused || !$("#frame").hidden);
  $("#toggle").textContent = live ? (!$("#frame").hidden ? "■" : "Ⅱ") : "▶";
  $("#toggle").ariaLabel = live
    ? !$("#frame").hidden
      ? "关闭视频"
      : "暂停"
    : "播放";
  store("hara-queue", queue);
  store("hara-loop", playMode);
  store("hara-current", current);
}
function stop() {
  audio.pause();
  $("#frame").replaceChildren();
  $("#frame").hidden = $("#embedTip").hidden = true;
  document.body.classList.remove("video");
  playingId = "";
  updateDock();
}
function start(id, resume = 0, autoplay = true) {
  if (!valid(id)) return;
  if (!queue.includes(id)) queue.push(id);
  stop();
  current = playingId = id;
  panel.close();
  if (lastUrl) {
    URL.revokeObjectURL(lastUrl);
    lastUrl = "";
  }
  audio.hidden = !hasAudio(id);
  if (hasAudio(id)) {
    audio.src = localFiles.has(id)
      ? (lastUrl = URL.createObjectURL(localFiles.get(id)))
      : libraryPath(id) || "assets/ignore.m4a";
    audio.currentTime = resume;
    if (autoplay)
      audio.play().catch((err) => {
        if (err.name !== "AbortError") notify("请点击播放，或检查音频格式");
      });
  } else {
    const video = el("iframe");
    video.title = pick(id).title;
    video.allow = "autoplay; fullscreen; picture-in-picture";
    video.allowFullscreen = true;
    video.referrerPolicy = "strict-origin-when-cross-origin";
    video.src =
      "https://player.bilibili.com/player.html?bvid=" +
      id +
      "&page=1&autoplay=1&danmaku=0";
    $("#frame").append(video);
    $("#frame").hidden = $("#embedTip").hidden = false;
    $("#embedTip a").href = url(id);
    document.body.classList.add("video");
  }
  if (autoplay) {
    profile.history.unshift({ id, time: Date.now() });
    profile.history.length = Math.min(500, profile.history.length);
    store(prefsKey, profile);
  }
  updateDock();
  render();
  showLyrics();
}
function move(step, ended = false) {
  if (!queue.length) return;
  if (ended && playMode === 1) return start(current);
  let pos = queue.indexOf(current);
  if (ended && playMode === 3 && pos >= queue.length - 1) return stop();
  if (playMode === 2 && queue.length > 1) {
    shuffleBag = shuffleBag.filter(
      (id) => id !== current && queue.includes(id),
    );
    if (!shuffleBag.length) shuffleBag = queue.filter((id) => id !== current);
    return start(
      shuffleBag.splice(Math.floor(Math.random() * shuffleBag.length), 1)[0],
    );
  }
  start(queue[pos < 0 ? 0 : (pos + step + queue.length) % queue.length]);
}
function toggle() {
  if (!playingId) return start(current);
  if (!audio.hidden) {
    if (audio.paused) audio.play().catch(() => notify("请重新选择歌曲"));
    else audio.pause();
  } else stop();
}
function playList(random) {
  if (!visible.length) return;
  queue = [...visible];
  playMode = random ? 2 : 0;
  shuffleBag = [];
  start(queue[random ? Math.floor(Math.random() * queue.length) : 0]);
}
$("#all").onclick = () => playList(false);
$("#shuffle").onclick = () => playList(true);
$("#toggle").onclick = toggle;
$("#prev").onclick = () => move(-1);
$("#next").onclick = () => move(1);
$("#loop").onclick = () => {
  playMode = (playMode + 1) % modes.length;
  updateDock();
  notify("播放模式：" + modes[playMode] + " · 自动切歌仅适用于音频");
};
$("#like").onclick = () => toggleStar(current);
$("#current").onclick = () => detail(current);
audio.volume = Math.min(1, Math.max(0, Number(read("hara-volume", 0.8)) || 0));
audio.onvolumechange = () => store("hara-volume", audio.volume);
audio.onended = () => move(1, true);
audio.onplay = audio.onpause = updateDock;
audio.ontimeupdate = () => {
  showLyrics();
  if (Math.floor(audio.currentTime) % 5 === 0 && playingId && !audio.hidden)
    store("hara-resume", [current, audio.currentTime]);
};
function queueView() {
  show(
    "播放队列 · " + queue.length,
    actions(
      btn("清空", () => {
        queue = [];
        stop();
        audio.removeAttribute("src");
        audio.load();
        queueView();
      }),
      btn("存为歌单", () => listForm(null, -1, true)),
    ),
  );
  for (const [i, id] of queue.entries()) {
    const row = el("div", null, "entry");
    row.append(
      btn(pick(id).title, () => start(id), current === id ? "active" : ""),
      btn("↑", () => {
        if (i) {
          queue.splice(i, 1);
          queue.splice(i - 1, 0, id);
          updateDock();
          queueView();
        }
      }),
      btn("移除", () => {
        queue.splice(i, 1);
        if (id === playingId) stop();
        updateDock();
        queueView();
      }),
    );
    inside.append(row);
  }
}
$("#queue").onclick = queueView;
function listForm(id, index = -1, fromQueue = false) {
  const input = el("input");
  input.placeholder = "歌单名称";
  input.maxLength = 40;
  input.value = profile.lists[index]?.name || "";
  show(
    index < 0 ? "新建歌单" : "修改歌单名",
    input,
    actions(
      btn("保存", () => {
        const name = input.value.trim();
        if (
          !name ||
          profile.lists.some((l, i) => l.name === name && i !== index)
        )
          return notify("请输入未使用的歌单名");
        if (index < 0) {
          if (profile.lists.length >= 80) return notify("最多 80 个歌单");
          profile.lists.push({
            name,
            ids: fromQueue ? [...queue] : id ? [id] : [],
          });
          chosen = profile.lists.length - 1;
        } else profile.lists[index].name = name;
        save();
        panel.close();
        render();
        notify("歌单已保存");
      }),
    ),
  );
  input.focus();
}
function importFolder() {
  const input = el("input");
  input.type = "file";
  input.multiple = true;
  input.accept = "audio/*,.lrc";
  input.onchange = async () => {
    let count = 0,
      missed = 0;
    for (const file of input.files) {
      const base = file.name.replace(/\.[^.]+$/, "").trim();
      const candidates = songs.filter(
        (t) => base.includes(t.bvid) || base === t.title,
      );
      if (candidates.length !== 1) {
        missed++;
        continue;
      }
      const id = candidates[0].bvid;
      if (/\.lrc$/i.test(file.name)) {
        if (!(await loadLrc(id, file))) {
          missed++;
          continue;
        }
      } else if (
        file.type.startsWith("audio/") ||
        /\.(mp3|m4a|ogg|flac|wav|aac|opus)$/i.test(file.name)
      )
        localFiles.set(id, file);
      else {
        missed++;
        continue;
      }
      count++;
    }
    panel.close();
    render();
    updateDock();
    notify("已载入 " + count + " 个文件，未匹配 " + missed + " 个");
  };
  input.click();
}
async function loadLrc(id, file) {
  if (file.size > 500000) return false;
  const lines = [];
  for (const line of (await file.text()).split("\n")) {
    const words = line.replace(/\[.*?\]/g, "").trim();
    for (const match of line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g))
      lines.push([Number(match[1]) * 60 + Number(match[2]), words]);
  }
  if (!lines.length) return false;
  lyrics.set(
    id,
    lines.sort((a, b) => a[0] - b[0]),
  );
  showLyrics();
  return true;
}
function attach(id, kind) {
  const input = el("input");
  input.type = "file";
  input.accept = kind === "audio" ? "audio/*" : ".lrc,.txt";
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    if (kind === "audio") {
      localFiles.set(id, file);
      start(id);
    } else {
      notify(
        (await loadLrc(id, file))
          ? "歌词已载入"
          : "请使用包含时间戳且小于 500 KB 的 LRC 文件",
      );
    }
  };
  input.click();
}
function showLyrics() {
  const l =
    lyrics.get(current)?.findLast((x) => x[0] <= audio.currentTime)?.[1] || "";
  const caption = $("#caption");
  caption.hidden = audio.hidden || !l;
  caption.textContent = l;
  if (pip && !pip.closed)
    pip.document.body.textContent =
      pick(current).title + " · " + (audio.hidden ? "B 站播放中" : l || "♫");
}
async function mini() {
  if (!window.documentPictureInPicture)
    return notify("此浏览器不支持歌词画中画");
  try {
    pip = await documentPictureInPicture.requestWindow({
      width: 440,
      height: 120,
    });
    pip.document.body.style.cssText =
      "background:#132548;color:white;text-align:center;font:600 21px sans-serif;padding:16px";
    showLyrics();
  } catch {
    notify("无法打开画中画");
  }
}
function detail(id) {
  const t = pick(id),
    m = meta(id),
    link = el("a", "在 B 站打开原视频 ↗");
  link.href = url(id);
  link.target = "_blank";
  link.rel = "noopener";
  const artist = el("input");
  artist.placeholder = "原唱 / 歌手（个人标注）";
  artist.value = m.artist;
  artist.maxLength = 60;
  const tags = el("input");
  tags.placeholder = "个人标签，如 夏天、晚安";
  tags.value = m.tags;
  tags.maxLength = 80;
  const lang = $("#language").cloneNode(true);
  lang.removeAttribute("id");
  lang.remove(0);
  lang.value = m.language;
  const rating = actions();
  function paint() {
    rating.replaceChildren(
      ...[1, 2, 3, 4, 5].map((n) =>
        btn(n <= m.rating ? "★" : "☆", () => {
          m.rating = n === m.rating ? 0 : n;
          save();
          render();
          paint();
        }),
      ),
    );
  }
  paint();
  const lists = actions(btn("＋ 新建歌单", () => listForm(id)));
  for (const l of profile.lists)
    lists.append(
      btn((l.ids.includes(id) ? "✓ " : "") + l.name, () => {
        l.ids = l.ids.includes(id)
          ? l.ids.filter((x) => x !== id)
          : [...l.ids, id];
        save();
        render();
        detail(id);
      }),
    );
  function copy(s) {
    navigator.clipboard.writeText(s).then(
      () => notify("已复制"),
      () => notify("无法写入剪贴板"),
    );
  }
  show(
    t.title,
    el("p", t.original || "池野原 Hara · 歌曲投稿"),
    link,
    actions(
      btn("播放", () => start(id)),
      btn("下一首播放", () => {
        if (id !== current) {
          queue = queue.filter((x) => x !== id);
          queue.splice(queue.indexOf(current) + 1, 0, id);
          if (playMode === 2) playMode = 0;
          updateDock();
        }
        notify("已加入队列");
      }),
      btn("加入队列", () => {
        queue = cleanIds([...queue, id]);
        updateDock();
        notify("已加入队列");
      }),
      btn("复制歌名", () => copy(t.title)),
      btn("复制歌名和歌手", () =>
        copy(t.title + " · " + (m.artist || "池野原 Hara")),
      ),
      btn("复制歌手", () => copy(m.artist || "池野原 Hara")),
    ),
    el("h3", "我的评分 · 已选播 " + plays(id) + " 次"),
    rating,
    el("h3", "加入或移出歌单"),
    lists,
    el("h3", "本地播放"),
    el(
      "p",
      "选择有权使用的文件，仅在本次页面打开期间有效。歌词跟随音频时间轴。",
    ),
    actions(
      btn("载入音频", () => attach(id, "audio")),
      btn("载入 LRC", () => attach(id, "lyrics")),
      btn("歌词画中画", mini),
    ),
    el("h3", "个人标注"),
    artist,
    tags,
    actions(
      lang,
      btn("保存标注", () => {
        m.artist = artist.value.trim();
        m.tags = tags.value.trim();
        m.language = lang.value;
        save();
        render();
        notify("已保存");
      }),
    ),
  );
  if (versions(t) > 1)
    inside.append(
      el("h3", "其他演唱版本"),
      actions(
        ...songs
          .filter((s) => s.title === t.title && s !== t)
          .map((s) => btn(s.original || s.title, () => start(s.bvid))),
      ),
    );
}
let cloud = read("hara-sync", null),
  uploading = false,
  dirty = false,
  autoTimer,
  room = null,
  joining = false;
async function api(payload) {
  const res = await fetch("/api/music", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error("云端暂不可用，请使用本地存档");
  const result = await res.json();
  if (result.error) throw Error(result.error);
  return result;
}
function safe(fn) {
  return async () => {
    try {
      await fn();
    } catch (e) {
      notify(e.message || "操作失败");
    }
  };
}
function snapshot() {
  return { stars: profile.stars, lists: profile.lists, meta: profile.meta };
}
function scheduleSync() {
  if (!onlineFeatures || !cloud?.auto) return;
  clearTimeout(autoTimer);
  autoTimer = setTimeout(() => pushCloud(false), 1400);
}
async function pushCloud(create) {
  if (uploading) {
    dirty = true;
    return;
  }
  if (!create && !cloud) return;
  uploading = true;
  try {
    const old = create ? null : cloud;
    const result = await api({
      kind: "save",
      key: old?.key,
      rev: old?.rev,
      data: snapshot(),
    });
    if (!create && old !== cloud) return;
    cloud = { key: result.key, rev: result.rev, auto: !!old?.auto };
    store("hara-sync", cloud);
    if (create) archives();
    else if (!cloud.auto) notify("云端已更新");
  } catch (e) {
    if (cloud) {
      cloud.auto = false;
      store("hara-sync", cloud);
    }
    notify(e.message);
  } finally {
    uploading = false;
    if (dirty) {
      dirty = false;
      scheduleSync();
    }
  }
}
function replaceProfile(data) {
  if (!Array.isArray(data?.stars) || !Array.isArray(data?.lists))
    throw Error("不是云朵歌单存档");
  if (!confirm("用此存档覆盖当前收藏、歌单和标注？本机收听历史会保留。"))
    return false;
  cloud = null;
  store("hara-sync", null);
  profile = normalize({ ...data, history: profile.history });
  chosen = 0;
  save();
  render();
  updateDock();
  return true;
}
function archives() {
  const code = el("input");
  code.value = cloud?.key || "";
  code.placeholder = "粘贴私人存档码";
  code.autocomplete = "off";
  const file = el("input");
  file.type = "file";
  file.accept = ".json";
  file.hidden = true;
  file.onchange = safe(async () => {
    if (!file.files.length) return;
    if (file.files[0].size > 200000) throw Error("存档过大");
    if (replaceProfile(JSON.parse(await file.files[0].text()))) archives();
  });
  show(
    "收藏与歌单存档",
    el("p", "包含收藏、歌单、评分和个人标注。不包含音频、歌词及收听记录。"),
    actions(
      btn("下载存档", () => {
        const a = el("a");
        a.download = "Hara-songs.json";
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(snapshot())], { type: "application/json" }),
        );
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }),
      btn("导入本地存档", () => file.click()),
    ),
    file,
    el("h3", "私人云存档"),
    el(
      "p",
      "自愿上传至本站，最后写入 180 天后过期。持码人可读取和改写，请私下保存。自动上传遇到版本冲突会暂停。",
    ),
    code,
    actions(
      btn("新建云存档", () => pushCloud(true)),
      btn(
        "读取存档",
        safe(async () => {
          const key = code.value.trim();
          if (!key) throw Error("请先输入存档码");
          const r = await api({ kind: "save", key });
          if (replaceProfile(r.data)) {
            cloud = { key, rev: r.rev, auto: false };
            store("hara-sync", cloud);
            archives();
          }
        }),
      ),
      btn(
        "复制存档码",
        safe(async () => {
          await navigator.clipboard.writeText(code.value);
          notify("已复制");
        }),
      ),
    ),
  );
  if (!onlineFeatures) {
    while (inside.children.length > 3) inside.lastElementChild.remove();
    return;
  }
  if (cloud)
    inside.append(
      actions(
        btn("上传当前更改", () => pushCloud(false)),
        btn(cloud.auto ? "关闭自动上传" : "开启自动上传", () => {
          cloud.auto = !cloud.auto;
          store("hara-sync", cloud);
          archives();
          scheduleSync();
        }),
        btn("断开云端", () => {
          cloud = null;
          store("hara-sync", null);
          archives();
        }),
      ),
    );
}
function roomData() {
  return {
    id: current,
    pos: audio.hidden ? 0 : audio.currentTime,
    paused: audio.hidden ? !playingId : audio.paused,
  };
}
async function pollRoom() {
  if (!room || joining) return;
  joining = true;
  const state = room;
  try {
    if (state.owner) {
      const r = await api({
        kind: "room",
        key: state.key,
        owner: state.owner,
        rev: state.rev,
        data: roomData(),
      });
      state.rev = r.rev;
    } else {
      const r = await api({ kind: "room", key: state.key });
      if (room !== state) return;
      const d = r.data;
      if (!valid(d.id)) throw Error("本地歌单缺少这首歌，请刷新");
      if (d.paused) {
        if (!audio.hidden) audio.pause();
        else stop();
        return;
      }
      const pos = d.pos + Math.max(0, r.now - d.time);
      if (playingId !== d.id) start(d.id, pos);
      else if (hasAudio(current)) {
        if (Math.abs(audio.currentTime - pos) > 3) audio.currentTime = pos;
        if (audio.paused) audio.play().catch(() => {});
      }
    }
  } catch (e) {
    if (room === state) room = null;
    notify(e.message);
  } finally {
    joining = false;
  }
}
setInterval(pollRoom, 5000);
function together() {
  const field = el("input");
  field.placeholder = "输入房间号";
  field.value = room?.key || "";
  show(
    "一起听",
    el(
      "p",
      "房主共享当前曲目和播放进度，每 5 秒更新。音频需双方都可用；B 站只能跟随切歌，请自行点播放。房间号一小时未更新即过期。",
    ),
    field,
  );
  if (room)
    inside.append(
      el("p", room.owner ? "你是房主" : "正在跟听"),
      actions(
        btn(
          "复制房间号",
          safe(async () => {
            await navigator.clipboard.writeText(room.key);
            notify("已复制");
          }),
        ),
        btn("退出", () => {
          room = null;
          together();
        }),
      ),
    );
  else
    inside.append(
      actions(
        btn(
          "创建房间",
          safe(async () => {
            room = await api({ kind: "room", data: roomData() });
            together();
          }),
        ),
        btn(
          "加入房间",
          safe(async () => {
            const key = field.value.trim();
            if (!key) throw Error("请输入房间号");
            await api({ kind: "room", key });
            room = { key };
            panel.close();
            await pollRoom();
          }),
        ),
      ),
    );
}
function timerPanel() {
  const input = el("input");
  input.type = "number";
  input.min = "1";
  input.max = "720";
  input.value = "30";
  function set(minutes) {
    if (minutes && !(minutes >= 1 && minutes <= 720))
      return notify("请输入 1–720 分钟");
    deadline = minutes ? Date.now() + minutes * 60000 : 0;
    tick();
    panel.close();
  }
  show(
    "睡眠定时",
    el("p", "到时暂停音频或关闭嵌入视频。单位为分钟。"),
    input,
    actions(
      ...[15, 30, 60].map((n) => btn(n + " 分", () => set(n))),
      btn("开始", () => {
        if (input.reportValidity() && input.value) set(Number(input.value));
      }),
      btn("取消定时", () => set(0)),
    ),
  );
}
function tick() {
  if (deadline && Date.now() >= deadline) {
    deadline = 0;
    if (audio.hidden) stop();
    else audio.pause();
    notify("睡眠定时已结束");
  }
  $("#timer").textContent = deadline
    ? Math.ceil((deadline - Date.now()) / 60000) + " 分"
    : "定时";
}
setInterval(tick, 1000);
document.addEventListener("visibilitychange", tick);
$("#timer").onclick = timerPanel;
function settings() {
  show(
    "听歌设置",
    actions(
      btn("收藏与存档", archives),
      ...(onlineFeatures ? [btn("一起听", together)] : []),
      btn("睡眠定时", timerPanel),
      btn("歌词画中画", mini),
      btn("刷新歌单", () => location.reload()),
    ),
    el("h3", "本地曲库"),
    el(
      "p",
      "选择你有权使用的音频与 LRC，以歌名或 BV 号命名。同名版本请用 BV 号。文件仅在本页使用，不会上传。",
    ),
    actions(
      btn("批量载入音频和歌词", importFolder),
      btn("播放站内音频", () => {
        panel.close();
        resetFilters();
        selectTab("全部");
        filter = "音频";
        render();
        playList(false);
      }),
    ),
    el("h3", "播放偏好"),
    el(
      "p",
      "循环、随机、自动切歌、进度和歌词跟随适用于音频。B 站视频请使用内嵌控件。空格播放或暂停音频，左右方向键切歌。",
    ),
    actions(
      ...[0.75, 1, 1.25, 1.5, 2].map((speed) =>
        btn(speed + "×", () => {
          audio.defaultPlaybackRate = audio.playbackRate = speed;
          store("hara-speed", speed);
          notify("音频速度 " + speed + "×");
        }),
      ),
    ),
    el("h3", "背景"),
    actions(
      ...["跟随主题", "晨曦", "午后", "日落", "星夜"].map((v, i) =>
        btn(v, () => {
          document.body.dataset.sky = i;
          store("hara-sky", i);
        }),
      ),
    ),
    el(
      "p",
      "歌切来源为 UP 主 336666910。按投稿时间归档，不等同于直播场次。参考小松绿歌单的布局和交互。",
    ),
  );
}
$("#prefs").onclick = settings;
document.body.dataset.sky = read("hara-sky", 0);
audio.playbackRate = audio.defaultPlaybackRate = read("hara-speed", 1);
document.addEventListener("keydown", (e) => {
  if (
    panel.open ||
    e.target.closest("input,button,a,audio,select,textarea") ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (e.code === "Space" && !audio.hidden) {
    e.preventDefault();
    toggle();
  }
  if (e.key === "ArrowLeft") move(-1);
  if (e.key === "ArrowRight") move(1);
});
const resume = read("hara-resume", []);
audio.hidden = !hasAudio(current);
if (hasAudio(current)) {
  audio.src = libraryPath(current) || "assets/ignore.m4a";
  playingId = initial === current ? initial : current;
  if (resume[0] === current) audio.currentTime = resume[1];
}
updateDock();
render();
