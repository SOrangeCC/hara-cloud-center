const historyBox = $(".history");
const messages = $("#messages");
const compose = $(".compose");
const input = $("textarea");
const action = $(".compose [type=submit]");
const picker = $("#picker"), draft = $("#draftGif");
let selected = 0;
function sticker(id, preview = false) {
  const img = el("img");
  img.src = "assets/stickers/" + String(id).padStart(2, "0") + (preview ? ".webp" : ".gif");
  img.alt = site.stickerNames[id - 1];
  img.className = "chatGif";
  return img;
}
function choose(id) {
  selected = id;
  draft.hidden = !id;
  draft.replaceChildren();
  if (id) draft.append(sticker(id));
  picker.close();
  resize();
}
site.stickerNames.forEach((name, i) => {
  const button = el("button");
  button.append(sticker(i + 1, true), name);
  button.onclick = () => choose(i + 1);
  $("#choices").append(button);
});
$("#pickGif").onclick = () => picker.showModal();
draft.onclick = () => choose(0);
const confirmReset = $("#confirm");
let turns = [];
let activeRequest = null;
function resize() {
  input.style.height = "auto";
  input.style.height = input.scrollHeight + "px";
  action.disabled = !activeRequest && !input.value.trim() && !selected;
}
function bottom() {
  historyBox.scrollTop = historyBox.scrollHeight;
}
function line(role, text) {
  const row = el("div", null, "line " + role);
  if (role === "assistant") {
    const avatar = el("img");
    avatar.src = "assets/umbrella.webp";
    avatar.alt = "池野原";
    row.append(avatar);
  }
  const reply = el("div", null, "reply");
  const body = el("div", text, "message");
  reply.append(body);
  row.append(reply);
  messages.append(row);
  bottom();
  return { body, reply, row };
}
function pending(request) {
  activeRequest = request;
  compose.classList.toggle("pending", !!request);
  action.setAttribute("aria-label", request ? "停止生成" : "发送消息");
  resize();
}
function cards(container, links) {
  for (const link of links) {
    const url = new URL(link.href, location.href);
    if (!["http:", "https:"].includes(url.protocol)) continue;
    const card = el("a", link.title + " ↗", "glass");
    card.href = url.href;
    card.target = "_blank";
    card.rel = "noopener";
    card.title = link.note;
    const id = Number(url.searchParams.get("sticker"));
    if (url.origin === location.origin && Number.isInteger(id) && site.stickerNames[id - 1]) {
      card.className = "gifLink";
      card.replaceChildren(sticker(id));
    }
    container.append(card);
  }
}
async function send(text, retry = false, id = selected, resend = false) {
  text = text.trim();
  if ((!text && !id) || activeRequest) return;
  $(".welcome").hidden = true;
  if (!retry) {
    const user = line("user", text);
    user.body.hidden = !text;
    if (id) user.reply.append(sticker(id));
    if (!resend) {
      input.value = "";
      choose(0);
    }
  }
  const { row, reply, body } = line("assistant", "正在想…");
  body.classList.add("loading");
  const request = new AbortController();
  pending(request);
  const current = { role: "user", content: id
    ? text + "【发来站内表情「" + site.stickerNames[id-1] + "」，请自然回应并附上一张合适的本站动态表情资源卡片】"
    : text };
  let answer = "",
    finished = false;
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      signal: request.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: turns.slice(-12).concat(current) }),
    });
    if (!res.ok)
      throw new Error("聊天服务暂时不可用，请确认已启动本站的 AI 服务。");
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    while (!finished) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += chunk.value;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const raw of lines) {
        if (!raw) continue;
        const event = JSON.parse(raw);
        if (event.error) throw new Error(event.error);
        const nearEnd =
          historyBox.scrollHeight -
            historyBox.clientHeight -
            historyBox.scrollTop <
          90;
        answer += event.delta || "";
        const display = answer
          .replace(/\[\[R\d+\]\]/g, "")
          .replace(/\[\[?R?\d*\]?$/, "")
          .trim();
        if (display) {
          body.classList.remove("loading");
          body.textContent = display;
        }
        if (event.done) {
          finished = true;
          if (!display) body.hidden = true;
          cards(reply, event.links || []);
          turns.push(current, {
            role: "assistant",
            content: answer.slice(0, 2300),
          });
          turns = turns.slice(-12);
        }
        if (nearEnd) bottom();
      }
    }
    if (!finished) throw new Error("回复中断了，请重试。");
  } catch (err) {
    body.classList.remove("loading");
    const reason = request.signal.aborted
      ? "已停止生成"
      : err instanceof TypeError
        ? "聊天服务未连接，请使用本站的本机预览地址。"
        : err.message;
    body.textContent =
      (answer ? answer.replace(/\[\[R\d+\]\]/g, "").trim() + "\n\n" : "") +
      reason;
    const again = el("button", "重新发送", "glass");
    again.onclick = () => {
      if (activeRequest) return;
      const last = row === messages.lastElementChild;
      if (last) row.remove();
      send(text, last, id, true);
    };
    reply.append(again);
    bottom();
  } finally {
    if (request === activeRequest) pending(null);
  }
}
input.oninput = resize;
input.onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
    e.preventDefault();
    if (!activeRequest) send(input.value);
  }
};
compose.onsubmit = (e) => {
  e.preventDefault();
  send(input.value);
};
action.onclick = (e) => {
  if (activeRequest) {
    e.preventDefault();
    activeRequest.abort();
  }
};
all(".suggestions button").forEach(
  (button) => (button.onclick = () => send(button.textContent)),
);
$(".reset").onclick = () => {
  if (!messages.childElementCount && !input.value && !selected) {
    input.focus();
    return;
  }
  confirmReset.returnValue = "no";
  confirmReset.showModal();
};
confirmReset.onclose = () => {
  if (confirmReset.returnValue !== "yes") return;
  activeRequest?.abort();
  pending(null);
  turns = [];
  choose(0);
  messages.replaceChildren();
  input.value = "";
  resize();
  $(".welcome").hidden = false;
};
if (location.protocol === "file:") {
  const a = el("a", "打开本机聊天页面 ↗", "glass primary");
  a.href = "http://127.0.0.1:4187/ai.html";
  $(".suggestions").replaceChildren(a);
  compose.hidden = true;
}
resize();
