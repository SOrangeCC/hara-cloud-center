const tracks = [...(window.haraClips || [])];
for (const work of site.works.filter(w=>w.type==="歌曲投稿")) {
  if (!tracks.some(t=>t.bvid===work.bvid)) tracks.push({...work,label:"投稿"});
}
const key = "hara-favorite-clips";
let stars = new Set(), filter = "全部", byName = false;
try { stars = new Set(JSON.parse(localStorage.getItem(key)||"[]")); } catch {}
const query = $("input");
function render() {
  const term = query.value.trim().toLowerCase();
  const rows = tracks.filter(t =>
    (filter==="全部" || (filter==="收藏" ? stars.has(t.bvid) : t.label===filter)) &&
    [t.title,t.original,t.bvid].join(" ").toLowerCase().includes(term));
  if (byName) rows.sort((a,b)=>a.title.localeCompare(b.title,"zh-CN"));
  for (const button of all("[data-filter]")) button.setAttribute("aria-pressed",button.dataset.filter===filter);
  $('[role=status]').textContent = rows.length+" 条记录 · "+rows.filter(t=>t.label==="池半首").length+" 条半首";
  const list = $("#tracks");
  list.replaceChildren();
  if (!rows.length) list.append(el("p",term?"没有匹配的歌曲，试试其他关键词。":filter==="收藏"?"点歌曲右侧的爱心，收藏喜欢的演唱。":"暂未收录此类歌切。"));
  for (const t of rows) {
    const row = el("div",null,"songRow");
    const link = el("a");
    link.href="https://www.bilibili.com/video/"+t.bvid+"/";
    link.target="_blank";
    link.rel="noopener";
    link.title=t.original||t.title;
    const details=el("span");
    const date=t.created?new Date(t.created*1000).toLocaleDateString("zh-CN",{timeZone:"Asia/Shanghai"}):"池野原 Hara";
    details.append(el("strong",t.title+" ↗"),el("small",[date,t.duration].filter(Boolean).join("　·　")));
    const half=t.label==="池半首";
    link.append(el("b",half?"半首":t.label,half?"half":""),details);
    const star=el("button");
    function paint(){
      const on=stars.has(t.bvid);
      star.textContent=on?"♥":"♡";
      star.setAttribute("aria-pressed",on);
      star.setAttribute("aria-label",(on?"取消收藏":"收藏")+t.title);
    }
    paint();
    star.onclick=()=>{
      if(stars.has(t.bvid)) stars.delete(t.bvid); else stars.add(t.bvid);
      try { localStorage.setItem(key,JSON.stringify([...stars])); }
      catch { $("#note").textContent="浏览器无法保存收藏，刷新后将丢失。"; }
      if(filter==="收藏") render(); else paint();
    };
    row.append(link,star);
    list.append(row);
  }
}
for (const button of all("[data-filter]")) button.onclick=()=>{filter=button.dataset.filter;render();};
query.oninput=render;
$("#sort").onclick=()=>{
  byName=!byName;
  $("#sort").textContent=byName?"歌名 A–Z":"最新投稿 ↓";
  render();
};
render();
