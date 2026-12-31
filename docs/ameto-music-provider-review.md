# 伴学页扫码登录与本人歌单调研

2026 年 12 月 27 日 · 适用于本项目的 MusicForUrl v2.4.2 和 Cloudflare Workers 部署。下方源码链接固定到核对时的提交。此次只做调研与隔离测试，没有改动网站登录流程。

## 结论

QQ 音乐优先参考 **Folia 使用的 qq-music-api**。手机 QQ 有一条适用于普通 Worker 的 HTTP 路线，QQ 音乐 App 扫码另需在二维码有效期内保持连接。可以复用本站登录界面和访客隔离逻辑，服务端要适配音乐授权结果、歌单格式和曲目读取。尚无证据证明把现有回调地址改掉就能让本站登录成功。

本地上一次实测中，QQ 互联在匿名请求阶段就拒绝了 [MusicForUrl 的回调](https://github.com/znc15/MusicForUrl/blob/v2.4.2/lib/qqmusic.js#L399-L426)，错误码为 `100010`，见[本机复现记录](./ameto-music-login.md#供上游排查的匿名复现)。开源项目能提供兼容实现的参考，但没有向本站授予腾讯的应用权限。目前[腾讯正式接入说明](https://y.qq.com/music_developer/#/docs/openapi#/overview)写明暂不接受个人开发者申请 OpenAPI。

## QQ 音乐候选

| 项目 | 核实到的证据 | 与本站的适配性 |
| --- | --- | --- |
| [qq-music-api 3.3.9](https://github.com/yakult-green-tea/qq-music-api/blob/6262cf0288a6e6934d5ca3f557cf4125090fc3b3/package.json#L1-L5) 和 [Folia](https://github.com/chthollyphile/folia-major/blob/dee99ca420944f16d0f54c6a318ccfe04f7654ce/package.json#L282-L289) | 两者是同一套后端。自 [3.3.3](https://github.com/yakult-green-tea/qq-music-api/blob/6262cf0288a6e6934d5ca3f557cf4125090fc3b3/CHANGELOG.md#L212-L225) 起，普通 Serverless 支持手机 QQ。另有微信、QQ 音乐 App 通道。[登录通道表](https://github.com/yakult-green-tea/qq-music-api/blob/6262cf0288a6e6934d5ca3f557cf4125090fc3b3/docs/README.md#L126-L140)与[库接口](https://github.com/yakult-green-tea/qq-music-api/blob/6262cf0288a6e6934d5ca3f557cf4125090fc3b3/docs/README.md#L407-L423)均已核对。 | 首选参考。TypeScript、MIT 后端，支持 Web 标准请求。Folia 应用本身为 AGPL。只评估需要的只读部分，不整套移入。 |
| [qqmusic-api-enhanced 1.0.11](https://github.com/Cosmosuperbaka/qqmusic-api-enhanced/blob/74ac6d8a160eba91683cbdc96821dd15d5068e80/README.md#L12-L24) | 有三种扫码和[用户歌单](https://github.com/Cosmosuperbaka/qqmusic-api-enhanced/blob/74ac6d8a160eba91683cbdc96821dd15d5068e80/module/user_playlist.ts)，App 扫码的[测试使用模拟连接](https://github.com/Cosmosuperbaka/qqmusic-api-enhanced/blob/74ac6d8a160eba91683cbdc96821dd15d5068e80/test/login_qr.test.ts#L95-L153)。 | Node.js / Bun，依赖其原生运行能力。可比较状态管理，不能假设在 Worker 上行为相同。 |
| [L-1124/QQMusicApi](https://github.com/L-1124/QQMusicApi/blob/06692aa1e68e0b5c3fadab75b04fab2b42a84314/docs/tutorial/login.md#L3-L52) | 三种扫码。用户模块区分[本人创建](https://github.com/L-1124/QQMusicApi/blob/06692aa1e68e0b5c3fadab75b04fab2b42a84314/qqmusic_api/modules/user.py#L237-L250)和[收藏](https://github.com/L-1124/QQMusicApi/blob/06692aa1e68e0b5c3fadab75b04fab2b42a84314/qqmusic_api/modules/user.py#L306-L328)。 | Python、GPL。只参考状态与歌单分类，避免增加 Python 服务。 |
| [music-lib](https://github.com/guohuiyuan/music-lib/blob/cd52402dbd1575adca80284039bf81f45f0192f4/README.md#L32-L47) | Go 库中 QQ、网易云和酷狗同时列出扫码与本人歌单。QQ 的[个人歌单实现](https://github.com/guohuiyuan/music-lib/blob/cd52402dbd1575adca80284039bf81f45f0192f4/qq/user_playlist.go#L14-L65)会组合多类记录。 | Go、AGPL。适合交叉核对平台能力和歌单归属。 |
| [MyGo QQ 音乐插件](https://github.com/Lorpaves/mygo-music-qqmusic/blob/478c5c0949b13d7aa0a0ef441fd40a1390886603/README.md#L58-L69) | 作者 11 月 7 日记录了微信实际扫码和账号歌单读取。12 月 1 日另有贡献者加载含 873 首歌的自建歌单的记录。 | 有实测记录，但没有证明你的手机 QQ 账号在本站也能成功。微信账号未必对应你原有的歌单。 |

Folia 的[部署说明](https://github.com/chthollyphile/folia-major/blob/dee99ca420944f16d0f54c6a318ccfe04f7654ce/docs/qq-music-deployment.md#L9-L32)区分两种运行环境。普通 Cloudflare 可以用手机 QQ 的网页流程。QQ 音乐 App 的实现通过 MQTT 接收状态，Cloudflare 上由 Durable Object 保持连接。Node 常驻进程与普通 Worker 的能力不同。[登录故障记录](https://github.com/chthollyphile/folia-major/issues/484)和[自建歌单读取逻辑](https://github.com/chthollyphile/folia-major/blob/dee99ca420944f16d0f54c6a318ccfe04f7654ce/sources/qq/core/qqProvider.ts#L236-L266)也说明，扫码确认、收到可用会话、读到非公开歌单是三个独立的验收点。

证据边界也不同。[手机 QQ 网页登录测试](https://github.com/yakult-green-tea/qq-music-api/blob/6262cf0288a6e6934d5ca3f557cf4125090fc3b3/tests/serverless.ptlogin-channel.test.ts#L154-L200)覆盖跨请求完成登录，但上游由测试模拟。[Folia 用户反馈](https://github.com/chthollyphile/folia-major/issues/529)记录了登录后能读取歌单，未注明是手机 QQ 网页通道。两项合起来仍不能证明当前部署能用这条通道同步指定账号。

## 对接 MusicForUrl 的具体差异

1. **手机扫码和音乐会话。** MusicForUrl 期待网页返回后已有可验证的音乐登录状态，再建立站内会话。候选项目还会单独向音乐服务确认身份，站内应用只接收对应的会话结果。移植必须使用平台允许本站接收的授权，保持回调、状态和账号匹配。不能把手机确认当成已登录，也不能把其他应用的登录结果转交本站。
2. **只保留自建。** 候选后端在[组装列表](https://github.com/yakult-green-tea/qq-music-api/blob/6262cf0288a6e6934d5ca3f557cf4125090fc3b3/src/services/auth/authenticatedReads.ts#L274-L371)时把创建和收藏合并。[Folia 的分类逻辑](https://github.com/chthollyphile/folia-major/blob/dee99ca420944f16d0f54c6a318ccfe04f7654ce/sources/qq/core/qqNormalize.ts#L361-L371)说明他人歌单也有目录号。应在合并之前取自建分支，核对会话账号和创建者，过滤系统目录、无效编号与归属冲突。客户端不传账号。
3. **保持本站接口。** 候选返回[歌单数组及翻页标记](https://github.com/yakult-green-tea/qq-music-api/blob/6262cf0288a6e6934d5ca3f557cf4125090fc3b3/src/services/user/userPlaylistResponse.ts#L41-L61)。本站的[服务适配器](../server/ameto/musicforurl.ts)还要核对每项的账号与稳定歌单编号。为非公开自建歌单读取详情时也必须使用同一访客的有效授权。权限失败与真正的空歌单应分开显示。
4. **验证范围。** 只读列表和曲目元数据。歌单读取不代表能播放全部曲目。保留原有官方播放器、四小时站内会话、按平台和访客隔离、退出清除逻辑。无需增加搜索、推荐、分享链接或写操作。

## 其他平台

| 平台 | 判断和证据 |
| --- | --- |
| 网易云音乐 | 保留现有 [MusicForUrl 实现](https://github.com/znc15/MusicForUrl/blob/v2.4.2/cloudflare/src/netease.js#L133-L199)。本次独立会话能出码和等待扫码，随后主动取消。没有登录真实账号。 |
| 酷狗音乐 | **最值得验证的新增平台。** [上游能力表](https://github.com/znc15/MusicForUrl/blob/v2.4.2/cloudflare/src/platforms.js#L46-L71)显示已有扫码、缺少个人曲库。[KuGouMusicApi](https://github.com/MakcRe/KuGouMusicApi/blob/ea838d367cd13650920448e4777c52fabbbc72f3/docs/README.md#L511-L542)提供二维码登录和[创建及收藏歌单](https://github.com/MakcRe/KuGouMusicApi/blob/ea838d367cd13650920448e4777c52fabbbc72f3/docs/README.md#L756-L769)。先验证 MusicForUrl 的 Web 会话能否读取本人目录，再按[歌单与专辑分类](https://github.com/chthollyphile/folia-major/blob/dee99ca420944f16d0f54c6a318ccfe04f7654ce/sources/kugou/core/kugouProvider.ts#L501-L515)及创建者筛选。普通版和概念版还需分开测试。 |
| 波点音乐 | [bodian-music-api](https://github.com/Mintcolour/bodian-music-api/blob/f31adb5077c14bfb95fcf02130528d11ffc31fab/README.md#L1-L8)有扫码与个人曲库，要求 Node.js 24 或 Electron 主进程。[测试说明](https://github.com/Mintcolour/bodian-music-api/blob/f31adb5077c14bfb95fcf02130528d11ffc31fab/README.md#L60-L84)明确使用模拟响应。移植到普通 Worker 的成本较高。 |
| 汽水音乐 | [Folia 桌面接入记录](https://github.com/chthollyphile/folia-major/pull/760)和[用户反馈](https://github.com/chthollyphile/folia-major/issues/854)支持抖音扫码后读取账号歌单。[music-lib](https://github.com/guohuiyuan/music-lib/blob/cd52402dbd1575adca80284039bf81f45f0192f4/README.md#L32-L47)标注该渠道扫码未通。未核实普通 Worker 上可用的完整流程。 |
| 哔哩哔哩 | [bili-music](https://github.com/YOUYUDAWANG/bili-music/blob/a842ff3af470c5f1e33232e3a135e0c3449bbe46/README.md#L1-L8)支持扫码后把收藏夹当歌单。收藏夹的语义不同，先不混进本人的音乐自建歌单。 |
| 酷我音乐、咪咕音乐 | [MusicForUrl 酷我接口](https://github.com/znc15/MusicForUrl/blob/v2.4.2/cloudflare/src/index.js#L236-L286)提供密码或短信登录。[咪咕候选](https://github.com/Domdkw/miguMusic-api-enhanced/blob/6ed8066753aaecc0973211ae6cf3bbbb724e96bd/README.md#L16-L23)有自建歌单管理，登录说明没有扫码。本次未核实到同时满足两项要求的网页实现。 |

本站[私有服务](../server/ameto/musicforurl-worker.mjs)和[同源会话入口](../functions/api/ameto/music-session.ts)只允许 QQ 与网易云。新增平台还需独立的登录状态、歌单归属验证和曲目展示能力。仅添加按钮无法完成接入。

## 本次验证记录

- 本地独立内存实例调用现有网易云接口，依次得到未登录、已生成二维码、等待扫码、已取消。未保存二维码或会话信息。
- 用模拟服务向当前 QQ 适配器提供候选格式，原样输入会被拒绝。只换外层字段得到空列表。先取模拟自建来源并核对账号，五条候选中仅一条有效。再用 101 条模拟记录测试翻页，首批 100 条全被过滤时仍能读到下一页本人的歌单。
- 独立模拟七条酷狗记录，排除收藏、专辑、其他账号和归属不明的条目，保留一条。这只验证筛选规则，没有验证酷狗账号授权。
- 本次未运行第三方登录服务。没有取得真实 QQ、酷狗、波点或汽水账号授权，没有调用播放或下载接口。

真正验收时，在测试部署中由用户用原 QQ 号确认一次，核对一张已知自建歌单的名称和曲目数，若有非公开歌单再核对其详情。另一浏览器未登录时应看不到任何一张，原浏览器刷新能恢复，退出后旧会话不得继续读取。若授权配置被拒绝，应停在该步骤，不反复要求用户扫码。
