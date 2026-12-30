// 单独的数据适配层。接入数据源时只需把 loadUpdates 的返回值转换成 README 中的结构。
(() => {
  async function loadUpdates() {
    const response = await fetch(site.syncUrl, {
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    if (!response.ok) throw Error("HTTP " + response.status);
    return response.json();
  }
  function displayList(title, rows, key) {
    if (!Array.isArray(rows)) return;
    const ul = el("ul");
    for (const row of rows) {
      if (!row || typeof row.title !== "string" || !row.title.trim()) continue;
      const li = el("li", [row[key], row.title].filter(Boolean).join("　·　"));
      ul.append(li);
    }
    if (ul.childElementCount) $("#updates").append(el("h2", title), ul);
  }
  function update(data) {
    $("#liveLabel").textContent =
      data.live === true
        ? "正在直播"
        : data.live === false
          ? "未开播 · 直播间"
          : "进入直播间";
    $("#updates").replaceChildren();
    displayList("直播周表", data.schedule, "time");
    displayList("歌单", data.songs, "artist");
    $("#updates").hidden = !$("#updates").childElementCount;
    const hasUpdates = !$("#updates").hidden;
    $(".scroll").href = hasUpdates ? "#updates" : "#story";
    $(".scroll").setAttribute(
      "aria-label",
      hasUpdates ? "查看最新动态" : "向下阅读角色故事",
    );
    const merged = new Map();
    if (Array.isArray(data.works)) {
      for (const item of data.works) {
        if (
          !item ||
          !/^BV[a-zA-Z0-9]{10}$/.test(item.bvid) ||
          !["二创", "歌曲投稿"].includes(item.type) ||
          !item.title ||
          !item.author ||
          !/^(https:\/\/|assets\/|\/[^/])/.test(item.cover)
        )
          continue;
        merged.set(item.bvid, item);
      }
    }
    for (const item of site.works)
      if (!merged.has(item.bvid)) merged.set(item.bvid, item);
    works = [...merged.values()];
    renderWorks();
    currentSection();
  }
  async function refresh() {
    try {
      update(await loadUpdates());
    } catch (error) {
      update({});
      console.warn("同步失败，保留本地内容", error);
    } finally {
      setTimeout(
        refresh,
        Math.max(30, Number(site.refreshSeconds) || 300) * 1000,
      );
    }
  }
  if (site.syncUrl) refresh();
})();
