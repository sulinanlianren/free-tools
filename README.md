# 免费在线小工具箱

纯静态单页应用：`index.html` + `app.js`，没有后端、没有数据库、没有账号、不花钱。
所有工具都在访客的浏览器里运行，文件不上传，隐私就是卖点。

## 工具清单（共 11 个）

| 工具 | 怎么做 | 备注 |
|---|---|---|
| 图片压缩 | Canvas 重绘，质量滑块 + 最大边长滑块 | PNG 保持 PNG，其余转 JPG；显示省了多少 |
| 图片格式转换 | PNG / JPG / WebP 互转 | 转 JPG/WebP 时先铺白底（透明会丢） |
| 图片尺寸调整 | 按像素改宽高，可勾选保持比例 | 只填一边也能算出另一边 |
| ZIP 打包 / 解压 | JSZip（cdnjs CDN） | 多文件打包下载；解压后逐个文件下载；CDN 挂了有明确提示 |
| 在线翻译 | MyMemory 免费接口 → Google 免费接口 → 内置离线词典（约 90 个常用词句） | 请求从访客自己的浏览器发出，按访客自己的 IP 算额度；每次结果都标来源；失败就老实显示“翻译失败”，绝不把错误提示当译文 |
| JSON 格式化 / 校验 | JSON.parse + stringify | 格式不对会报错 |
| Base64 编解码 | TextEncoder/TextDecoder + btoa/atob | 中文按 UTF-8 处理 |
| 二维码生成 | qrcodejs（cdnjs CDN） | 可调尺寸，可下载 PNG；CDN 挂了有明确提示 |
| 随机密码生成器 | crypto.getRandomValues | 长度、字符种类可调，本地生成不记录 |
| 时间戳转换 | 秒/毫秒 ↔ 本地日期时间 | 按访客所在时区显示 |
| 文本工具 | 字数统计、按行去重、按行排序 | 纯本地处理 |

另加打赏区：Solana 钱包地址一键复制 + Solana Pay 打赏链接（SOL / USDC，金额由打赏人自定）。

## 部署办法（三选一，都是免费档）

### 方法一：Cloudflare Pages（推荐）
1. 注册一个免费 Cloudflare 账号（cloudflare.com，不用绑卡）。
2. 左侧 Workers & Pages → Create → Pages → Upload assets。
3. 项目名随便填（比如 tools-box），把 `index.html` 和 `app.js` 一起拖进去上传，点 Deploy。
4. 得到一个 `https://xxx.pages.dev` 的地址，打开就能用。
5. 以后改了文件，重新上传一遍就行。

### 方法二：Vercel
1. 注册一个免费 Vercel 账号（vercel.com）。
2. Add New → Project → 直接拖 `index.html` 和 `app.js` 所在的文件夹上传（或先推到 GitHub 再导入）。
3. Deploy，得到一个 `https://xxx.vercel.app` 的地址。

### 方法三：GitHub Pages
1. 在 GitHub 新建一个公开仓库（比如 `tools-box`），把 `index.html` 和 `app.js` 传上去。
2. 仓库 Settings → Pages → Branch 选 `main`，文件夹选 `/ (root)`，保存。
3. 等一两分钟，访问 `https://你的用户名.github.io/tools-box/` 就能用。
4. 注意：GitHub Pages 禁止用作电商，但本站是免费工具站、不卖东西，不违反这条；打赏链接只是放了一个钱包地址，和 GitHub 无关。

三种都不用买域名、不用买服务器、不用备案（用平台给的免费二级域名即可）。

## 实话

- 站本身零成本：静态托管免费档完全够用，访问量小的时候不会超限。
- 赚钱靠流量和打赏，不是靠站本身。刚上线不会有收入，也可能长期没什么收入：要有人用、觉得好用、愿意打赏，才有钱。打赏是自愿的，不强求。
- 翻译功能依赖免费接口：MyMemory 按 IP 计额度（匿名每天有限额），Google 免费接口偶尔会拦截数据中心 IP；访客用自己家里的网络一般能正常用，失败时会明确提示，不会假装翻出来了。
- 不要承诺收入、不要画饼。先让站跑起来、让人用得上，再看有没有打赏。
