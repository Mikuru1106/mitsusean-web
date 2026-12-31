# 伴学页在线音乐

在 `/ameto/index.html` 进入「音乐列表 → 在线音乐」。选择 QQ 音乐或网易云音乐，点「获取二维码」。在服务可用时，QQ 音乐使用手机 QQ 扫码，网易云音乐使用网易云音乐 App。请先核对手机端显示的登录信息，再决定是否确认。

**QQ 音乐实测状态**　2026 年 12 月 27 日，伴学页改用 MusicForUrl 内的 QPlay 扫码流程。本地已通过模拟账号和 Cloudflare 本地运行环境测试。当前站点没有获批的 QQ 音乐应用，未进行真实账号登录和歌单同步验收。此时点「获取二维码」会提示站点缺少授权，不会向腾讯发起登录、生成二维码或保存新会话。

登录后只显示当前平台、当前账号创建的歌单和其中的曲目。收藏的他人歌单、搜索、推荐及手动分享链接不会混入。退出会关闭该账号的播放器并恢复独立链接入口。本地曲库、计时器和场景不依赖音乐服务。

平台入口需要同时支持扫码登录和当前登录账号的个人歌单。按 [MusicForUrl v2.4.2 的账号能力表](https://github.com/znc15/MusicForUrl/blob/v2.4.2/cloudflare/PLATFORMS.md)，酷狗扫码只确认身份，酷我使用密码或短信。这两家都没有个人歌单接口，因此不展示它们的扫码入口。公开歌单解析不能代替本人歌单同步。

## 本地运行

使用 Node.js 24、npm 和 Git。在初次安装、重新运行 `npm ci` 清空依赖或更新音乐服务代码后，先在项目根目录准备私有服务。

```sh
npm ci
npm run ameto:music
npm run dev
```

平时只需 `npm run dev`。Vite 的开发和预览服务器均在同一进程中运行私有服务，首次请求二维码时才加载。数据库使用内存 SQLite，重启服务后登录失效。只在本机回环地址使用 HTTP。SQLite 的实验性提示不影响本地测试。

安装脚本只获取 [MusicForUrl v2.4.2](https://github.com/znc15/MusicForUrl/releases/tag/v2.4.2) 的 Worker 源码、MIT 许可、数据库结构和依赖清单。固定提交 `81936bceed93ff6280d7830e1c0a4ab34bddb6d2`，检查整组文件的 SHA-256，再通过上游锁文件安装依赖，禁用安装脚本。产物放在 `node_modules/.ameto-musicforurl/`。页面请求不会下载或安装软件，也不调用公共演示站。

QQ 适配器的[源码补丁](../vendor/musicforurl/qqmusic.patch)和[网页授权处理](../vendor/musicforurl/qq-web-authorization.cjs)随站点源码保存。`npm run ameto:music` 使用 Git 在私有构建目录的独立副本上应用补丁，再打包修改后的 QQ 适配器和个人歌单路由。不会修改已校验的上游副本、Git 暂存区或其他平台。更新补丁后重新打包，本地 Vite 在下一次音乐请求时加载新版本并保留内存数据库。更换数据库结构后仍需重启。运行时不依赖 Git。

## QQ 音乐扫码与个人歌单

腾讯的[接入说明](https://y.qq.com/music_developer/#/docs/openapi#/overview)要求合作方创建应用并通过审核，暂不支持个人开发者申请。需要为同一应用开通[扫码登录](https://y.qq.com/music_developer/#/docs/openapi#/login)和[个人歌单目录及歌单详情](https://y.qq.com/music_developer/#/docs/openapi#/feature/playlist)。音乐会员资格不包含这些站点权限。

获批后，将 `AMETO_QQ_QPLAY` 作为一份 JSON 格式的服务端密钥配置。必需的字符串字段为 `appId`、`appKey` 和 `packageName`，分别使用平台分配的应用 ID、应用密钥和登记的包名。本地通过启动 Vite 进程的环境变量传入，生效时要重启开发服务器。线上仅在 MusicForUrl 私有 Worker 中配置该 Secret。请勿把真实值写入源码、命令参数、客户端变量或聊天记录。

[QPlay 适配器](../vendor/musicforurl/qq-qplay.cjs)在 MusicForUrl 内发起申请。页面使用站点自己的二维码，按手机确认结果轮询。每次确认只能兑换一次授权。服务验证当前登录用户可读取个人歌单后才签发站内会话。授权期间取消扫码也会撤销正在验证的请求。配置缺失、被拒或歌单权限不足时，页面不会切换到其他应用登录。

扫码时使用随机的浏览器设备标识。它与登录状态分开，通过本站限定路径的 HttpOnly Cookie 保存 30 天，不含账号或访问令牌。登录会话最长 4 小时，平台令牌提前到期时一并失效。站点不保留刷新令牌。退出会撤销站内登录，设备标识本身无法访问歌单。

每次 QPlay 授权成功后，MusicForUrl 都会用本次登录的随机编号和平台返回的账号生成独立的数据库记录。同一账号在两台设备登录时，后一次登录不会覆盖前一次。更换账号后，旧歌单凭据不能用于新会话。恢复标签页、返回歌单或曲目前，服务会再次核对本站的登录记录。若另一标签页已退出该会话，仍在加载的数据会作废。其他独立登录不受影响。

可在打包后运行 `node --test scripts/ameto-musicforurl-test.mjs` 验证。测试使用模拟的腾讯接口，覆盖多人反向确认、同账号不同设备、同一浏览器不同账号、交叉使用歌单凭据以及加载中退出。真实扫码和本人歌单内容仍需使用获批应用单独验收。

## 数据与播放范围

- [MusicForUrl 的平台说明](https://github.com/znc15/MusicForUrl/blob/v2.4.2/cloudflare/PLATFORMS.md)列出了两个平台各自的登录和用户歌单能力。这是第三方项目。平台可能调整扫码、访问或播放策略。上线前请核对平台使用条件，并向访客说明本站处理的账号信息、会话和歌单数据。
- 浏览器只通过同源 `POST /api/ameto/music-session` 发起请求。二维码最多显示两分钟，切换平台、关闭面板或取消扫码会结束轮询。只有手机确认且服务返回有效账号后，网站才发放登录会话。
- MusicForUrl 在私有数据库中保留账号标识、基础资料、加密登录状态和会话令牌摘要。网站把服务会话封装在限定路径的加密 HttpOnly Cookie 中，按来源、平台和随机会话编号隔离。标签页只在 sessionStorage 内保存随机引用。登录最长四小时。退出后撤销服务会话，清理过期账号及关联歌单。定期清理间隔为 15 分钟。
- 每次打开或刷新列表都按当前登录身份查询。服务端核对歌单创建者，给本次会话签发歌单凭据。浏览器不能指定账号、直接提交任意歌单编号、代传平台登录凭据或选择服务地址。
- QQ 音乐使用当前账号的个人目录，排除收藏和系统歌单，去重后向页面每次返回最多 100 条。目录缺少系统类型标记时，按「我喜欢」「默认列表」两个名称排除内置列表，同名的自建歌单也可能被隐藏。曲目详情要求歌单编号匹配且平台明确返回本人创建，按平台每页 25 首、页面每次最多 50 首读取。无权访问和空列表会分开处理。
- QPlay 只读取歌单名称、封面、曲目数量、歌名和歌手等资料。OpenAPI 的歌曲编号不直接用于网页播放器。使用已有嵌入能力的曲目仍按原策略播放。
- 用户主动选歌时才在原页创建平台官方播放器。播放器自行判断版权、地区、会员和浏览器播放权限，可能需要再点一次播放。扫码状态不会传给第三方 iframe。没有开放 MusicForUrl 的搜索、媒体解析、转发、下载或分享链接生成接口。
- 不要记录请求头、扫码图片、查询串、平台凭据、账号或歌单内容。不要把密钥放到 `VITE_*`、网页、版本库或聊天中。

## 旧版 QQ 互联回调故障记录

下面是 MusicForUrl v2.4.2 旧版网页授权的复现记录。当前伴学页的 QPlay 登录使用轮询，不依赖该回调。

QQ 互联的 `100010` 表示[回调地址与应用登记的配置不匹配](https://cloud.tencent.com/developer/article/2387146)。当前回调在 QQ 音乐域名下，修改本站域名、端口或网页等待时长不能改变该登记。不要用其他应用的回调地址接收授权。

此前在不带账号和 Cookie 的请求中复现了 `100010`。本地编号 `Q1421` 与这次拒绝对应。

### 供上游排查的匿名复现

使用 v2.4.2 的 `lib/qqmusic.js` 中 `authQQMusic` 构造的授权入口，不携带任何登录状态。保持原有的应用、回调和授权类型，使用一次性的随机 `state`。关闭自动跳转，只跟进同源且与本次绑定一致的登录页。

| 请求阶段 | 实测结果 |
| --- | --- |
| QQ 互联授权入口 | HTTP 302，目标为同一服务的登录页 |
| 登录页 | HTTP 302，目标为同一服务的错误页，`error=100010` |
| QQ 音乐回调 | 未到达，未签发可用的音乐授权 |

对照结果中，平台返回的应用、回调、响应类型和随机状态都与请求一致。无需提交二维码、完整请求或响应地址、账号或日志即可复现。`Q1421` 是本站的跳转分类，单独看该编号无法确定平台错误码。

### 旧版手机 QQ 已确认，但页面未登录

手机 QQ 确认后，MusicForUrl 还要完成 QQ 音乐授权并核对账号。只有返回通过校验的账号和服务会话，页面才会打开歌单。网页没有接收平台密码或手动导入登录凭据的入口。

- 二维码过期时请重新获取。已经发出的确认请求如果在倒计时结束后返回，页面会在本次请求的时限内继续等待结果。
- 网页会话中断时请确认浏览器允许本站使用 Cookie。本地服务重启或更换访问地址也会让旧会话失效。
- 提示「未收到 QQ 音乐的登录授权」表示手机确认成功后，服务没有取得可验证的音乐授权。提示「QQ 互联的网页没有返回可用的音乐授权」表示授权请求停在 HTML 页面且没有可接受的自动回跳。这两种情况都不会创建音乐会话或请求歌单。点「返回登录」只会回到初始界面，不会重新申请二维码。
- 每次网页授权都使用新的随机 `state`。QQ 互联内部中转和最终回调分开检查。服务仅处理上游 HTTPS 白名单内的 HTTP 重定向、即时 `Refresh` 响应头，或不含脚本的简短 HTML 头部里的即时刷新指令。网页头部最多检查 8 KiB，限时两秒。不会执行脚本、转发页面、填写表单或代用户确认授权。
- 最终回调必须指向原定 QQ 音乐地址，包含与本次请求匹配的唯一 `state` 和有效的单个授权码。只向该地址转交所需字段。收到回调后仍需验证音乐会话和扫码账号。用户取消、状态错误、缺少授权码或回调地址不符时终止本次登录。
- 账号格式检查只接受正十进制账号及其带前导零或小写 `o` 前缀的表示。全程按字符串比较，避免大整数舍入。账号不同、格式无效、缺少授权或回调域名不受信任时均停止登录。
- 构建时兼容回调地址里的十六进制转义和 Workers 的多值响应头接口。解析出的地址继续接受上游 HTTPS 和域名校验，不改变会话作用域。
- 构建脚本为固定版本的 MusicForUrl 保留有限的授权错误类别。调试时只查看页面上的状态说明，不复制扫码图片、平台响应、请求头或登录地址。

本机 HTTP 回环地址上的 QQ 授权校验失败时，页面可能显示 `Q` 加四位数字。四位依次表示跳转阶段、目标类型、响应字段类型和本次请求是否匹配。编号仅由固定分类组成，不含任何地址、账号、授权码或会话值。网站不会把编号写入存储，线上 HTTPS 响应不含此字段。分类规则见 [QQ 授权源码里的 validateHop](../vendor/musicforurl/qq-web-authorization.cjs)。

[MusicForUrl 原有的 QQ 授权处理](https://github.com/znc15/MusicForUrl/blob/v2.4.2/lib/qqmusic.js#L399-L425)将结果返回到 QQ 音乐域名。[扫码接口](https://github.com/znc15/MusicForUrl/blob/v2.4.2/cloudflare/src/index.js#L147-L219)没有提供把交互式网页授权交还当前扫码会话的步骤。若返回的网页要求交互或只显示服务错误，自动回跳补丁无法代为完成。真实验收需要在扫码后核对本人歌单，并确认刷新、退出及访客隔离。腾讯音乐另有[正式接入示例](https://github.com/tencentmusic/QQMusic_Innovation_QPlay_OpenID_Demo_Golang)，需要应用配置与手机可达的回调服务。

## Cloudflare Pages 上线

生产和预览环境分别使用独立的私有 Worker、D1 和密钥。仓库主站配置不会自动创建云资源。以下步骤只用于站点负责人决定发布时。

1. 在根目录运行 `npm run ameto:music`。按 [D1 创建说明](https://developers.cloudflare.com/d1/get-started/) 建立空数据库 `mitsusean-ameto-music`，专供此 Worker 使用。
2. 把 `server/ameto/musicforurl.example.toml` 复制到 `.wrangler/ameto-music/wrangler.toml`，替换 `database_id`。保留 `workers_dev = false`、`preview_urls = false` 和关闭日志的设置，无需公开域名。
3. 用下列命令初始化新库、检查构建并部署私有服务。为此服务单独设置随机的 `ENCRYPTION_KEY`，至少 32 个字符，使用交互式 Secret 输入。密钥配置完成前不要连接用户流量。

```sh
npx wrangler d1 execute mitsusean-ameto-music --config .wrangler/ameto-music/wrangler.toml --remote --file node_modules/.ameto-musicforurl/schema.sql
npx wrangler deploy --config .wrangler/ameto-music/wrangler.toml --dry-run
npx wrangler deploy --config .wrangler/ameto-music/wrangler.toml
npx wrangler secret put ENCRYPTION_KEY --config .wrangler/ameto-music/wrangler.toml
```

4. 在 Pages 设置中添加独立的 `AMETO_MUSIC_SESSION_KEY` Secret，取 32 个随机字节的标准 Base64 编码。通过 [Pages 服务绑定](https://developers.cloudflare.com/pages/functions/bindings/#service-bindings) 将 `AMETO_MUSICFORURL` 指向上面的私有 Worker。若由 Wrangler 管理 Pages 配置，在对应环境配置中加入以下绑定。

```toml
[[services]]
binding = "AMETO_MUSICFORURL"
service = "mitsusean-ameto-music"
```

5. 一起构建并部署主站、`functions/` 和 `server/`，保留 `public/_routes.json` 对 `/api/*` 的转发。仅上传 `dist` 无法提供扫码。验收时分别用两个独立浏览器确认账户、刷新、退出和播放器权限。

## 验证

```sh
node --test scripts/ameto-library-test.mjs scripts/ameto-music-test.mjs scripts/ameto-musicforurl-test.mjs
npm run build
```

测试覆盖扫码状态转换、拒绝或取消、跨账号与跨平台隔离、歌单分页、错误响应、退出和播放器编号。新装依赖后先执行准备命令，确保私有 Worker 测试也会运行。自动化测试不会登录真实账号或请求音乐。

如需单独回归 QQ 适配，先运行 `npm run ameto:music`，再运行 `node --test --test-name-pattern="QPlay|unconfigured site" scripts/ameto-musicforurl-test.mjs`。测试使用本地内存数据库和模拟响应，覆盖手机确认、歌单权限、访客隔离、曲目分页、退出和取消。真实验收还需用手机扫码，核对授权页所列应用、实际自建歌单、其中的曲目及退出后的状态。只有模拟测试通过或页面显示空列表时，不能确认真实同步成功。

## 保留的合作方接口

已配置 `AMETO_MUSICFORURL` 时优先使用私有服务。没有该绑定时保留原合作方接入方式。只有取得对应平台授权并完成配置的环境才会启用下面的后备接口。`AMETO_MUSIC_SESSION_KEY` 仍为必需项。

| 名称 | 用途 |
| --- | --- |
| `AMETO_NETEASE_APP_ID` | 获批应用的 ID。 |
| `AMETO_NETEASE_PRIVATE_KEY` | 配套 PKCS#8 RSA 私钥，PEM 格式。 |
| `AMETO_NETEASE_DEVICE` | 平台批准的设备参数 JSON。 |
| `AMETO_QQ_MUSIC` | 合作方 QQ 音乐服务的私有 Service Binding。 |

## QQ 音乐私有服务约定

下表的路由是本项目与合作方适配服务之间的内部约定。调用均为 JSON POST，经 `AMETO_QQ_MUSIC.fetch` 传输。服务负责平台签名、回调验证、挑战与访客匹配、限流和过期清理。仅在验证授权成功后返回已授权会话。合作服务应返回短时、不可猜的引用作为 `token`。

| 操作 | 入参 | 返回字段 |
| --- | --- | --- |
| `/start` | `deviceId` | 平台签发的 `qr`，以及 `challenge`、匿名 `token`、秒数 `expiresIn` |
| `/poll` | `deviceId, token, challenge` | `state` 取 `waiting, confirm, denied, expired, authorized` 之一。成功时另发独立的 `token` 和 `expiresIn` |
| `/lists` | `deviceId, token, offset, limit` | `total` 和 `items`，每项只包含该会话拥有的歌单 `id, title, count, cover` |
| `/tracks` | 同上，附歌单 `id` | `total` 和 `items`，每项含 `title, artist`。仅当平台允许嵌入时提供数字字符串 `webId` |
| `/logout` | `deviceId, token`，取消时另附 `challenge` | 清除本次关联并返回 `state: signedOut` |
