# 池野原 Hara · 云朵中心

[访问网站](https://hara.qd.je/) · [AI 池野原](https://hara.qd.je/ai.html) · [提建议或报错](https://github.com/SOrangeCC/hara-cloud-center/issues/new/choose) · [参与共建](CONTRIBUTING.md)

![池野原 Hara 云朵中心](media/Hara-16x9.png)

小原朵一起维护的非官方粉丝站。听初投稿、读那场雨的故事、看二创与相册，也可以和 AI 池野原互发表情。支持日夜主题和雨景开关。

## 快速开始

网站在 [site](site/) 下，前端无需构建。用 Python 3.10+ 在仓库根目录运行

```sh
python -B site/server.py
```

打开 [本机首页](http://127.0.0.1:4187/)。按 Ctrl+C 停止。无需密钥即可浏览、播放歌曲和下载表情。仅部署静态站时发布 site/ 内的 HTML、CSS、JS 和 assets/，AI 对话需要另接服务端。

## AI 池野原

在启动前为服务进程设置以下环境变量。程序不会自动加载 .env 文件。

| 变量 | 用途 |
| --- | --- |
| HARA_API_URL | 受信任的 HTTPS 接口完整地址，兼容流式 /v1/chat/completions |
| HARA_MODEL | 模型名，默认 Qwen4-35B-A3B |
| HARA_KEY_FILE | 存放密钥的纯文本文件路径，放在仓库和网站目录外 |
| HARA_API_KEY | 未指定密钥文件时使用 |
| HARA_PORT | 本机端口，默认 4187 |
| HARA_PUBLIC_ORIGIN | 对外部署时的完整站点来源，如 https://example.org |

服务只监听回环地址。线上由 HTTPS 反向代理提供静态文件，并将同源 POST /api/chat 转给本机服务，保留原始 Host 和 Origin，由代理覆盖 X-Hara-Client 为真实客户端 IP，禁用流式响应缓冲。自行配置访问控制和费用限额。不要在前端或公开 Issue 中填写密钥。

发送消息时，模型提供方会收到角色故事、站内资源目录、当前消息和最近最多六轮问答。表情以名称传给模型，回复中的资源编号由网页渲染为动图或链接。服务代码不把聊天写入磁盘。AI 回复不代表主播本人。

## 宣传素材

[一分钟宣传片](media/Hara.mp4) · [16:9 封面](media/Hara-16x9.png) · [4:3 封面](media/Hara-4x3.png)

以下网站文件路径相对于 site/。

## 内容维护

- `data.js` 存放 B 站链接、作品、相册、表情名称和同步配置。作品封面默认路径为 `assets/对应BV号.jpg`。首页推荐位在 `index.html` 的 `#single` 中单独配置。
- `data.js` 的 `story` 供首页摘要、阅读窗口和 AI 共用。原文中连续重复的句段各保留一次。`friends` 控制页脚折叠的友情站列表。
- `style.css` 管理日夜配色、玻璃控件、动效和不同尺寸的布局。导航自动标出当前栏目。主题默认跟随系统，用户手动选择后存入本机浏览器。
- 首页使用 `assets/outline.css` 中针对原画绘制的矢量遮罩，保持相册立绘完整。大屏和高密度屏幕可选用 `hara-2x.webp`，它是由同构图的 [公开 JPEG 原图](https://i0.hdslb.com/bfs/new_dyn/b3d96484518a6775290bc782a077b2ce413748120.jpg) 通过 [Anime4K CNN x2](https://github.com/bloc97/Anime4K) 预渲染的版本。替换成其他造型时请重新制作匹配的遮罩。
- `assets/stickers` 目录中的 GIF 按 01 至 20 编号，WebP 为相应静态预览。标题按图意拟定，按顺序存放在 `data.js` 的 `stickerNames`。修改表情后应一并更新 `assets/Hara-GIF.zip` 和 `index.html` 中的数量。
- 立绘版权归 VirtuaReal，投稿、二创、美图与表情版权归各原作者。日景、夜景和故事场景为本站生成的配图。

## 预留同步接口

目前 `data.js` 中的 `syncUrl` 为空，页面不请求任何同步数据。直播状态、周表、歌单和作品增量都支持单独提供。拿到具体接入方式后，将同源 JSON 路径填入 `syncUrl`，或在 `sync.js` 的 `loadUpdates()` 中把返回值转换为下方结构。需要密钥的请求应由后端处理。

以下仅为测试数据。

```json
{
  "live": true,
  "schedule": [{ "time": "周五 20:00", "title": "示例场次" }],
  "songs": [{ "title": "示例歌曲", "artist": "示例歌手" }],
  "works": [
    {
      "type": "歌曲投稿",
      "title": "忽略不计",
      "author": "池野原Hara",
      "duration": "04:33",
      "bvid": "BV1qY2czaEhz",
      "cover": "assets/BV1qY2czaEhz.jpg"
    }
  ]
}
```

- `live` 为布尔值，省略时只显示进入直播间。没有周表或歌单数据时对应区域隐藏。
- 作品类型接受“歌曲投稿”和“二创”。远端作品按 BV 号与本地作品合并，同一 BV 号优先展示远端内容。封面支持 HTTPS、站内绝对路径或 `assets/` 相对路径。
- 启用后默认每 300 秒刷新，最短 30 秒。请求超过 10 秒或数据加载失败时自动恢复本地内容。

## 媒体和显示

首页的《忽略不计》使用用户提供的视频音轨，文件为 assets/ignore.m4a。首页和歌曲投稿栏共用一个播放器。歌名链接打开原投稿。歌曲投稿和二创作品分栏显示。首次访问默认显示雨景，访客可自行关闭，选择保存在浏览器中。

## 许可与署名

本仓库原创程序代码采用 [MIT](LICENSE) 许可。角色、名称、故事、签名、立绘、头像、图片、投稿、歌曲、表情及宣传影音等内容不在代码许可范围内，相关权利归各自权利人。转载或二次使用请自行确认授权。作品来源见 [站点数据](site/data.js) 和 [池野原的个人空间](https://space.bilibili.com/1353427874)。如需更正署名或移除素材，请提交 Issue 并附公开来源，请勿公开私人证明材料。

## 云朵歌单

打开 [歌单](https://hara.qd.je/songlist.html) 搜索歌名、拼音、BV 号或个人标签。交互参考 [小松绿歌单](https://github.com/FTFwen/xiaosonglu-songlist-web)。拼音索引使用 [pinyin-pro](https://github.com/zh-lx/pinyin-pro)，见 [MIT 许可](site/assets/pinyin-pro.LICENSE)。

点击歌名在站内播放。自备音频可使用队列、连播、倍速、睡眠定时和 LRC 歌词。浏览器须支持 Document Picture-in-Picture 才能弹出独立歌词窗。歌单只播放音频。未匹配音源的记录保留收藏功能，自动跳过。可载入本地 MP4，仅播放声音。投稿日期与实际直播日期可能不同。

访客可在听歌设置里载入本机音频和 LRC，文件以 BV 号或唯一歌名命名，仅当前页面使用。维护者可将获准公开播放的文件按 BV 号命名后放到 site/assets/audio/，运行 `python site/index_audio.py`，一起发布文件和生成的 library.js。请勿将私人曲库提交到公开仓库。

收藏、歌单、评分和个人标注默认保存在浏览器，可导出 JSON。云存档与一起听使用 POST /api/music。本地 server.py 已接入，独立部署可运行 python site/music_api.py，将该路径反向代理至 127.0.0.1:4196。设置 HARA_PUBLIC_ORIGIN、HARA_MUSIC_DB 和可选的 HARA_MUSIC_PORT，数据库需置于静态目录外。其他域名需在 songlist.js 的 onlineFeatures 中加入部署主机名。限制请求大小与访问频率，监控磁盘占用。持码即可读取或修改存档，云存档最后写入 180 天后过期。一起听仅共享当前 BV 号和进度，房主停止更新一小时后过期。

[歌切来源](https://space.bilibili.com/336666910/upload/video) 限 UID 336666910。只按标题中的【池歌】【池半首】收录，半首单独标记，同歌不同 BV 保留。数据快照为 site/clips.js，静态浏览不需要额外依赖。

在独立 Python 环境中运行以下命令更新快照。

```sh
python -m pip install bilibili-api-python==17.4.2 httpx
python site/sync_songs.py
```

默认从最新页向前增量合并，遇到已收录记录停止。可用 --page 2 补指定页，--full 顺序补历史，--output 指定 clips.js 路径。线上每 6 小时增量更新，仓库提供发布时快照。遇到限流保留已同步数据。不会自动删除旧条目，失效链接可通过 Issue 反馈。
