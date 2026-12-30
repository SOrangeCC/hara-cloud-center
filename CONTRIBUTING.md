# 小原朵共建指南

## 提建议、补作品、报错

先在 [Issues](https://github.com/SOrangeCC/hara-cloud-center/issues) 搜一下有没有相同话题。已有讨论可以点 👍 或补充细节。新话题点 [New issue](https://github.com/SOrangeCC/hara-cloud-center/issues/new/choose)，选中文模板。没有编程经验也欢迎参与。

补充作品请附原作者、原投稿链接、分类和建议署名。只提供公开链接也可以。请勿直接上传未经授权的音视频，截图记得遮住账号隐私。不要公开密钥、聊天隐私或未修复漏洞的利用细节。

## 提交修改

1. 点击 Fork，在自己的副本中新建分支。小改动可以直接在 GitHub 网页编辑文件。
2. 改友情站、作品或故事请编辑 site/data.js。主页交互在 site/app.js，聊天界面在 site/ai.js，服务端在 site/server.py。较大的功能请先开 Issue 讨论。
3. 在仓库根目录运行 `python -B site/server.py`，访问 http://127.0.0.1:4187/ 。检查相关链接和交互。界面修改请查看手机、桌面和日夜主题。无需使用真实 API 密钥测试静态页面。
4. 提交后点 Contribute → Open pull request，目标选 SOrangeCC/hara-cloud-center 的 main。说明改动、测试结果和相关 Issue，例如 Closes #12。
5. 维护者审核并合并后另行部署。合并不会自动改变线上网站。

一次 PR 尽量只做一件事。提交的原创代码沿用项目 MIT 许可。新增素材请注明来源、作者和许可范围。
