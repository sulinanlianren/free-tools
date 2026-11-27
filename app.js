/* 免费在线小工具箱 - 全部逻辑
 * 所有处理都在访客浏览器本地完成；翻译请求直接从访客浏览器发到免费接口。
 * 本文件没有任何 key / 私钥 / 秘密。打赏钱包地址只出现在页面上，不参与任何逻辑。
 */
'use strict';

/* ---------------- 纯函数（可在 Node 里直接测试） ---------------- */

var WALLET_ADDRESS = '6ARVwxsNDXJ4sxEU1XRTV5H5zEVR4CU1TFydi6xytUV8';
var USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

function buildMyMemoryUrl(text, sl, tl) {
  return 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) +
    '&langpair=' + encodeURIComponent(sl + '|' + tl);
}

function buildGoogleUrl(text, sl, tl) {
  return 'https://translate.googleapis.com/translate_a/single?client=gtx' +
    '&sl=' + encodeURIComponent(sl) + '&tl=' + encodeURIComponent(tl) +
    '&dt=t&q=' + encodeURIComponent(text);
}

/* 解析 MyMemory 返回：成功返回译文，额度用完/失败返回 null（绝不把警告当译文） */
function parseMyMemory(body) {
  try {
    var obj = JSON.parse(body);
    if (obj.responseStatus !== 200) return null;
    var t = obj.responseData ? String(obj.responseData.translatedText || '').trim() : '';
    if (!t) return null;
    if (t.indexOf('MYMEMORY WARNING') === 0 || t.indexOf('QUERY LENGTH LIMIT') !== -1) return null;
    return t;
  } catch (e) { return null; }
}

/* 解析 Google 免费接口返回：成功返回译文，失败返回 null */
function parseGoogleFree(body) {
  try {
    var outer = JSON.parse(body);
    if (!outer || !outer[0]) return null;
    var sb = '';
    for (var i = 0; i < outer[0].length; i++) {
      var seg = outer[0][i];
      if (seg && seg[0]) sb += seg[0];
    }
    sb = sb.trim();
    return sb ? sb : null;
  } catch (e) { return null; }
}

/* 内置离线词典：约 90 个常用词句。整句精确匹配；英文按单词逐个查，全认识才返回。 */
var OFFLINE_DICT = (function () {
  var pairs = [
    ['你好', 'Hello'], ['您好', 'Hello'], ['早上好', 'Good morning'],
    ['下午好', 'Good afternoon'], ['晚上好', 'Good evening'], ['晚安', 'Good night'],
    ['再见', 'Goodbye'], ['谢谢', 'Thank you'], ['谢谢你', 'Thank you'],
    ['不客气', "You're welcome"], ['请', 'Please'], ['对不起', 'Sorry'],
    ['没关系', "It's okay"], ['没事', "It's okay"], ['是', 'Yes'],
    ['不是', 'No'], ['好的', 'OK'], ['好', 'Good'], ['你好吗', 'How are you'],
    ['我很好', "I'm fine"], ['我爱你', 'I love you'], ['爱', 'Love'],
    ['朋友', 'Friend'], ['家人', 'Family'], ['时间', 'Time'],
    ['今天', 'Today'], ['明天', 'Tomorrow'], ['昨天', 'Yesterday'],
    ['现在', 'Now'], ['水', 'Water'], ['饭', 'Food'], ['苹果', 'Apple'],
    ['香蕉', 'Banana'], ['猫', 'Cat'], ['狗', 'Dog'], ['学习', 'Study'],
    ['工作', 'Work'], ['学校', 'School'], ['医院', 'Hospital'],
    ['火车站', 'Train station'], ['机场', 'Airport'], ['酒店', 'Hotel'],
    ['多少钱', 'How much'], ['太贵了', 'Too expensive'], ['便宜一点', 'Cheaper, please'],
    ['我要这个', 'I want this'], ['不要', 'No, thanks'], ['明白了', 'I understand'],
    ['不明白', "I don't understand"], ['帮助', 'Help'], ['厕所在哪里', 'Where is the toilet'],
    ['请问', 'Excuse me'], ['吃饭', 'Have a meal'], ['喝水', 'Drink water'],
    ['hello', '你好'], ['hi', '你好'], ['good morning', '早上好'],
    ['good afternoon', '下午好'], ['good evening', '晚上好'], ['good night', '晚安'],
    ['goodbye', '再见'], ['bye', '再见'], ['thank you', '谢谢'],
    ['thanks', '谢谢'], ["you're welcome", '不客气'], ['please', '请'],
    ['sorry', '对不起'], ['excuse me', '请问'], ['yes', '是的'],
    ['no', '不'], ['ok', '好的'], ['how are you', '你好吗'],
    ["i'm fine", '我很好'], ['i love you', '我爱你'], ['love', '爱'],
    ['friend', '朋友'], ['family', '家人'], ['time', '时间'],
    ['today', '今天'], ['tomorrow', '明天'], ['yesterday', '昨天'],
    ['now', '现在'], ['water', '水'], ['food', '食物'],
    ['apple', '苹果'], ['banana', '香蕉'], ['cat', '猫'],
    ['dog', '狗'], ['study', '学习'], ['work', '工作'],
    ['school', '学校'], ['hospital', '医院'], ['airport', '机场'],
    ['hotel', '酒店'], ['station', '车站'], ['money', '钱'],
    ['cheap', '便宜'], ['expensive', '贵'], ['good', '好'],
    ['bad', '坏'], ['big', '大'], ['small', '小'],
    ['hot', '热'], ['cold', '冷'], ['happy', '开心'],
    ['beautiful', '漂亮'], ['help', '帮助'], ['i understand', '我明白了'],
    ['how much', '多少钱'], ['where is the toilet', '厕所在哪里']
  ];
  var d = {};
  for (var i = 0; i < pairs.length; i++) d[pairs[i][0].toLowerCase()] = pairs[i][1];
  return d;
})();

function translateOfflineDict(text, toEn) {
  var key = String(text).trim().toLowerCase();
  if (OFFLINE_DICT[key]) return OFFLINE_DICT[key];
  if (!toEn) {
    var words = key.split(/\s+/);
    if (words.length > 1 && words.length <= 8) {
      var out = [];
      for (var i = 0; i < words.length; i++) {
        var t = OFFLINE_DICT[words[i].replace(/[^a-z']/g, '')];
        if (!t) return null;
        out.push(t);
      }
      return out.join(' ');
    }
  }
  return null;
}

function hasChinese(text) { return /[\u4e00-\u9fa5]/.test(text); }

/* Base64（UTF-8） */
function b64encode(text) {
  var bytes = new TextEncoder().encode(text);
  var bin = '';
  for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function b64decode(b64) {
  var clean = String(b64).replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 !== 0) {
    throw new Error('ERR_INVALID_B64');
  }
  var bin = atob(clean);
  var bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/* JSON */
function formatJson(text, indent) {
  var obj = JSON.parse(text);
  return JSON.stringify(obj, null, indent);
}

/* 时间戳 */
function timestampToDate(ts, unit) {
  var ms = unit === 's' ? ts * 1000 : ts;
  var d = new Date(ms);
  if (isNaN(d.getTime())) return null;
  return { local: d.toLocaleString(), iso: d.toISOString(), ms: d.getTime() };
}
function dateToTimestamp(str) {
  var d = new Date(str);
  if (isNaN(d.getTime())) d = new Date(str.replace(' ', 'T'));
  if (isNaN(d.getTime())) return null;
  return { s: Math.floor(d.getTime() / 1000), ms: d.getTime() };
}

/* 文本 */
function countText(text) {
  var lines = text === '' ? 0 : text.split('\n').length;
  return {
    chars: text.length,
    nonSpace: text.replace(/\s/g, '').length,
    words: (text.match(/[A-Za-z0-9_]+/g) || []).length,
    lines: lines
  };
}
function dedupeLines(text) {
  var seen = {};
  var kept = [];
  var removed = 0;
  text.split('\n').forEach(function (line) {
    var k = line.trim();
    if (seen[k]) { removed++; return; }
    seen[k] = true;
    kept.push(line);
  });
  return { text: kept.join('\n'), removed: removed };
}
function sortLines(text, locale) {
  return text.split('\n').sort(function (a, b) { return a.localeCompare(b, locale || 'zh'); }).join('\n');
}

/* 随机密码（用系统加密随机数） */
function generatePassword(length, opts) {
  var chars = '';
  if (opts.lower) chars += 'abcdefghijklmnopqrstuvwxyz';
  if (opts.upper) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (opts.digits) chars += '0123456789';
  if (opts.symbols) chars += '!@#$%^&*()-_=+[]{};:,.<>?';
  if (!chars) throw new Error('ERR_NO_CHARSET');
  var rnd = new Uint32Array(length);
  var c = (typeof globalThis !== 'undefined' && globalThis.crypto) ? globalThis.crypto : null;
  if (c && c.getRandomValues) {
    c.getRandomValues(rnd);
  } else {
    for (var i = 0; i < length; i++) rnd[i] = Math.floor(Math.random() * 4294967296);
  }
  var out = '';
  for (var j = 0; j < length; j++) out += chars[rnd[j] % chars.length];
  return out;
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1024 / 1024).toFixed(2) + ' MB';
}

/* ---------------- 界面语言（中 / 英） ---------------- */
var currentLang = 'zh';
var I18N = {
  zh: {
    'meta-title': '免费在线小工具箱 - 图片压缩、ZIP打包、翻译、JSON、二维码，全部免费',
    'meta-description': '免费在线小工具箱：图片压缩、格式转换、尺寸调整、ZIP打包解压、在线翻译、JSON格式化、Base64编解码、二维码生成、随机密码、时间戳转换、文本工具。全部在浏览器本地运行，文件不上传，无需注册登录。',
    'site-title': '免费在线小工具箱',
    'site-subtitle': '11 个常用小工具，全部免费，免登录。所有处理都在你的浏览器里完成，文件不会上传到任何服务器。',
    'nav-aria': '工具导航',
    'privacy': '隐私说明：本站是纯静态页面，没有后端、没有账号、不放追踪代码。你选的文件只在你自己的浏览器里处理，不会上传。翻译功能调用的是免费翻译接口，请求直接从你的浏览器发到接口方，按你自己的网络和 IP 计算额度。',
    'nav-img-compress': '图片压缩',
    'nav-img-convert': '图片格式转换',
    'nav-img-resize': '图片尺寸调整',
    'nav-zip': 'ZIP打包/解压',
    'nav-translate': '在线翻译',
    'nav-json': 'JSON格式化',
    'nav-base64': 'Base64编解码',
    'nav-qrcode': '二维码生成',
    'nav-password': '随机密码',
    'nav-timestamp': '时间戳转换',
    'nav-text': '文本工具',
    'tool-img-compress-desc': '在浏览器里压缩图片，改质量和最大边长，适合发图前瘦身。',
    'img-select': '选择图片',
    'cmp-quality-label': '质量：',
    'cmp-max-label': '最大边长：',
    'cmp-max-suffix': ' px（超过会按比例缩小）',
    'cmp-run': '压缩',
    'cmp-download': '下载压缩后的图片',
    'msg-select-image': '请先选择一张图片。',
    'cmp-done': '原图 {w0}×{h0}（{s0}）→ 压缩后 {w}×{h}（{s}），省了 {pct}%。',
    'err-compress-failed': '压缩失败：{msg}',
    'tool-img-convert-desc': 'PNG、JPG、WebP 之间互转。转 JPG / WebP 时背景会变成白色（不支持透明）。',
    'conv-format-label': '目标格式',
    'conv-run': '转换',
    'conv-download': '下载转换后的图片',
    'conv-done': '已转为 {fmt}，{w}×{h}，大小 {s}。',
    'err-convert-failed': '转换失败：{msg}',
    'tool-img-resize-desc': '按像素改宽高，勾选“保持比例”时改一边、另一边自动算。',
    'rs-width-label': '宽度 px',
    'rs-height-label': '高度 px',
    'rs-width-ph': '例如 800',
    'rs-height-ph': '例如 600',
    'rs-lock': '保持宽高比例',
    'rs-run': '调整尺寸',
    'rs-download': '下载调整后的图片',
    'msg-enter-size': '请至少填一个宽度或高度。',
    'rs-done': '原图 {w0}×{h0} → 调整后 {w}×{h}，大小 {s}。',
    'err-resize-failed': '调整失败：{msg}',
    'tool-zip-desc': '选多个文件打成一个 ZIP，或者打开 ZIP 看里面的文件、逐个下载。都在本地完成。',
    'zip-pack-label': '打包：选择多个文件',
    'zip-make': '打包成 ZIP',
    'zip-download': '下载 ZIP',
    'zip-open-label': '解压：选择一个 ZIP 文件',
    'zip-warn': '提示：ZIP 组件（JSZip）没有加载成功，可能是网络问题，刷新页面再试；其他工具不受影响。',
    'msg-zip-no-lib': 'ZIP 组件没有加载成功，请刷新页面再试。',
    'msg-zip-no-files': '请先选择要打包的文件（可多选）。',
    'zip-packed': '已打包 {n} 个文件，共 {s}，点“下载 ZIP”保存。',
    'err-zip-pack-failed': '打包失败：{msg}',
    'zip-extracting': '正在解压……',
    'zip-empty': '这个 ZIP 是空的。',
    'zip-list-head': 'ZIP 里有 {n} 项，点击文件名可单独下载：',
    'zip-folder': '（文件夹）',
    'zip-download-one': '（点我下载）',
    'err-zip-invalid': '解压失败：这个文件不是有效的 ZIP。',
    'tool-translate-desc': '先试 MyMemory 免费接口，不行再试 Google 免费接口，最后是内置离线词典（约 90 个常用词句）。请求从你的浏览器直接发出，按你自己的网络和 IP 计算免费额度。',
    'tr-text-label': '要翻译的文字',
    'tr-text-ph': '输入中文或英文，例如：今天天气真不错，我们去爬山吧',
    'tr-dir-label': '方向',
    'tr-dir-auto': '自动判断（有中文就翻成英文，否则翻成中文）',
    'tr-dir-zh-en': '中文 → 英文',
    'tr-dir-en-zh': '英文 → 中文',
    'tr-run': '翻译',
    'msg-enter-text': '请先输入要翻译的文字。',
    'tr-working': '翻译中……',
    'tr-via-mymemory': 'MyMemory 免费接口',
    'tr-via-google': 'Google 免费接口（备用）',
    'tr-via-dict': '内置离线词典（无网络也能查常用词）',
    'tr-source': '来源：{via}',
    'tr-failed': '翻译失败：网络不通，或免费接口今天的额度用完了。\n已试过 MyMemory 和 Google 免费接口，离线词典里也没有这句话。\n可以换个网络（比如切 4G/5G）再试，或明天再来。',
    'tool-json-desc': '粘贴 JSON，格式化成易读的样子，或者压成一行；写错了会告诉你错在哪一行附近。',
    'json-input-label': 'JSON 文本',
    'json-input-ph': '{"name":"小明","age":18}',
    'json-format': '格式化',
    'json-minify': '压缩成一行',
    'err-json-invalid': 'JSON 格式不对：{msg}',
    'tool-base64-desc': '文本和 Base64 互转，中文也没问题（按 UTF-8 处理）。',
    'b64-input-label': '输入',
    'b64-input-ph': '输入要编码的文本，或要解码的 Base64',
    'b64-encode': '编码',
    'b64-decode': '解码',
    'err-b64-encode-failed': '编码失败：{msg}',
    'err-b64-decode-failed': '解码失败：{msg}',
    'tool-qrcode-desc': '把文字、网址、WiFi 信息等生成二维码，扫码就能用。',
    'qr-text-label': '内容',
    'qr-text-ph': '例如 https://example.com',
    'qr-size-label': '尺寸：',
    'qr-size-suffix': ' px',
    'qr-make': '生成二维码',
    'qr-download': '下载二维码图片',
    'qr-warn': '提示：二维码组件没有加载成功，可能是网络问题，刷新页面再试；其他工具不受影响。',
    'msg-qr-no-lib': '二维码组件没有加载成功，请刷新页面再试。',
    'msg-qr-empty': '请先输入要生成二维码的内容。',
    'err-qr-failed': '生成失败：{msg}',
    'tool-password-desc': '密码在你的浏览器里用系统随机数生成，不会上传、不会记录。',
    'pw-length-label': '长度：',
    'pw-length-suffix': ' 位',
    'pw-lower': '小写字母',
    'pw-upper': '大写字母',
    'pw-digits': '数字',
    'pw-symbols': '符号',
    'pw-make': '生成密码',
    'pw-copy': '复制密码',
    'copied': '已复制',
    'err-pw-failed': '生成失败：{msg}',
    'tool-timestamp-desc': '时间戳和日期时间互转，时间按你手机/电脑所在的时区显示。',
    'ts-input-label': '时间戳',
    'ts-input-ph': '例如 1793073600 或 1793073600000',
    'ts-unit-label': '单位',
    'ts-unit-s': '秒',
    'ts-unit-ms': '毫秒',
    'ts-to-date': '时间戳 → 日期',
    'ts-now': '当前时间戳',
    'ts-date-label': '日期时间',
    'ts-date-ph': '例如 2026-11-27 10:30:00',
    'ts-to-ts': '日期 → 时间戳',
    'msg-ts-number': '请输入数字时间戳。',
    'msg-ts-invalid': '这个时间戳转不出有效日期。',
    'ts-date-out': '本地时间：{local}\n标准格式：{iso}',
    'ts-now-out': '当前本地时间：{local}\n秒：{s}\n毫秒：{ms}',
    'msg-ts-date-failed': '日期解析失败，请用 2026-11-27 10:30:00 这样的格式。',
    'ts-ts-out': '时间戳（秒）：{s}\n时间戳（毫秒）：{ms}',
    'tool-text-desc': '字数统计、按行去重、按行排序，粘贴文本就能用。',
    'txt-input-label': '文本',
    'txt-input-ph': '粘贴文本，每行一条也可以',
    'txt-count': '字数统计',
    'txt-dedupe': '按行去重',
    'txt-sort': '按行排序',
    'txt-stats': '总字符 {c} 个（含空格）\n不含空格 {n} 个\n英文单词约 {w} 个\n共 {l} 行',
    'txt-deduped': '去掉了 {n} 行重复内容。',
    'txt-sorted': '已按行排序。',
    'donate-aria': '打赏支持',
    'donate-title': '打赏支持',
    'donate-desc': '本站全部免费，服务器、域名都不花钱，但维护也要花时间。如果你觉得好用，打赏随意，支持一下。',
    'donate-addr-label': 'Solana 钱包地址：',
    'donate-copy': '一键复制地址',
    'donate-sol': '用 SOL 打赏（金额自定）',
    'donate-usdc': '用 USDC 打赏（金额自定）',
    'donate-copied': '钱包地址已复制，去钱包里粘贴就能打赏。',
    'donate-copy-failed': '复制失败，请长按地址手动复制。',
    'footer-note': '免费在线小工具箱 · 全部工具在浏览器本地运行，不上传文件，不登录，不追踪。',
    'err-img-read': '图片读取失败',
    'err-file-read': '文件读取失败',
    'err-canvas': '图片生成失败，你的浏览器可能不支持这个格式',
    'err-invalid-b64': '不是有效的 Base64',
    'err-no-charset': '至少选一种字符'
  },
  en: {
    'meta-title': 'Free Online Toolbox - Image Compression, ZIP, Translation, JSON, QR Codes, All Free',
    'meta-description': 'Free online toolbox: image compression, format conversion, resizing, ZIP pack/unpack, online translation, JSON formatting, Base64, QR code generation, random passwords, timestamp conversion, text tools. Everything runs locally in your browser — no uploads, no sign-up.',
    'site-title': 'Free Online Toolbox',
    'site-subtitle': '11 handy tools, all free, no sign-up. Everything is processed in your browser — your files are never uploaded to any server.',
    'nav-aria': 'Tool navigation',
    'privacy': 'Privacy: this site is a purely static page — no backend, no accounts, no tracking code. Files you select are processed only in your own browser and never uploaded. Translation calls free translation APIs directly from your browser, and free quota is counted per your own network and IP.',
    'nav-img-compress': 'Image Compression',
    'nav-img-convert': 'Image Format Converter',
    'nav-img-resize': 'Image Resizer',
    'nav-zip': 'ZIP Pack & Unpack',
    'nav-translate': 'Online Translator',
    'nav-json': 'JSON Formatter',
    'nav-base64': 'Base64 Encoder',
    'nav-qrcode': 'QR Code Generator',
    'nav-password': 'Random Password',
    'nav-timestamp': 'Timestamp Converter',
    'nav-text': 'Text Tools',
    'tool-img-compress-desc': 'Compress images in your browser — adjust quality and max dimension. Great for slimming images down before sharing.',
    'img-select': 'Choose an image',
    'cmp-quality-label': 'Quality:',
    'cmp-max-label': 'Max dimension:',
    'cmp-max-suffix': ' px (larger images will be scaled down)',
    'cmp-run': 'Compress',
    'cmp-download': 'Download compressed image',
    'msg-select-image': 'Please choose an image first.',
    'cmp-done': 'Original {w0}×{h0} ({s0}) → compressed {w}×{h} ({s}), {pct}% smaller.',
    'err-compress-failed': 'Compression failed: {msg}',
    'tool-img-convert-desc': 'Convert between PNG, JPG and WebP. When converting to JPG / WebP the background becomes white (transparency is not supported).',
    'conv-format-label': 'Target format',
    'conv-run': 'Convert',
    'conv-download': 'Download converted image',
    'conv-done': 'Converted to {fmt}, {w}×{h}, {s}.',
    'err-convert-failed': 'Conversion failed: {msg}',
    'tool-img-resize-desc': 'Resize by pixels. With "Keep aspect ratio" checked, changing one side calculates the other automatically.',
    'rs-width-label': 'Width (px)',
    'rs-height-label': 'Height (px)',
    'rs-width-ph': 'e.g. 800',
    'rs-height-ph': 'e.g. 600',
    'rs-lock': 'Keep aspect ratio',
    'rs-run': 'Resize',
    'rs-download': 'Download resized image',
    'msg-enter-size': 'Please enter at least a width or a height.',
    'rs-done': 'Original {w0}×{h0} → resized {w}×{h}, {s}.',
    'err-resize-failed': 'Resize failed: {msg}',
    'tool-zip-desc': 'Select multiple files to pack into a ZIP, or open a ZIP to see its files and download them one by one. All done locally.',
    'zip-pack-label': 'Pack: choose multiple files',
    'zip-make': 'Pack into ZIP',
    'zip-download': 'Download ZIP',
    'zip-open-label': 'Unpack: choose a ZIP file',
    'zip-warn': 'Note: the ZIP component (JSZip) failed to load, possibly a network issue. Refresh the page and try again; other tools are unaffected.',
    'msg-zip-no-lib': 'The ZIP component failed to load. Please refresh the page and try again.',
    'msg-zip-no-files': 'Please choose files to pack first (multiple allowed).',
    'zip-packed': 'Packed {n} files, {s} in total. Click "Download ZIP" to save.',
    'err-zip-pack-failed': 'Packing failed: {msg}',
    'zip-extracting': 'Extracting…',
    'zip-empty': 'This ZIP is empty.',
    'zip-list-head': 'This ZIP contains {n} items. Click a file name to download it:',
    'zip-folder': ' (folder)',
    'zip-download-one': ' (click to download)',
    'err-zip-invalid': 'Extraction failed: this is not a valid ZIP file.',
    'tool-translate-desc': 'Tries the MyMemory free API first, then the Google free API, then the built-in offline dictionary (about 90 common phrases). Requests go straight from your browser, and free quota is counted per your own network and IP.',
    'tr-text-label': 'Text to translate',
    'tr-text-ph': 'Enter Chinese or English, e.g. The weather is nice today, let us go hiking',
    'tr-dir-label': 'Direction',
    'tr-dir-auto': 'Auto-detect (Chinese → English, otherwise English → Chinese)',
    'tr-dir-zh-en': 'Chinese → English',
    'tr-dir-en-zh': 'English → Chinese',
    'tr-run': 'Translate',
    'msg-enter-text': 'Please enter text to translate first.',
    'tr-working': 'Translating…',
    'tr-via-mymemory': 'MyMemory free API',
    'tr-via-google': 'Google free API (fallback)',
    'tr-via-dict': 'Built-in offline dictionary (works without network)',
    'tr-source': 'Source: {via}',
    'tr-failed': 'Translation failed: the network is unreachable, or the free quota for today is used up.\nAlready tried the MyMemory and Google free APIs, and the offline dictionary does not have this phrase.\nTry switching networks (for example, switch to 4G/5G) or come back tomorrow.',
    'tool-json-desc': 'Paste JSON to pretty-print it, or compress it to one line. If it is invalid, you will be told roughly which line is wrong.',
    'json-input-label': 'JSON text',
    'json-input-ph': '{"name":"Alex","age":18}',
    'json-format': 'Format',
    'json-minify': 'Minify to one line',
    'err-json-invalid': 'Invalid JSON: {msg}',
    'tool-base64-desc': 'Convert between text and Base64. Chinese works too (handled as UTF-8).',
    'b64-input-label': 'Input',
    'b64-input-ph': 'Enter text to encode, or Base64 to decode',
    'b64-encode': 'Encode',
    'b64-decode': 'Decode',
    'err-b64-encode-failed': 'Encoding failed: {msg}',
    'err-b64-decode-failed': 'Decoding failed: {msg}',
    'tool-qrcode-desc': 'Turn text, URLs, WiFi info and more into a QR code — just scan it.',
    'qr-text-label': 'Content',
    'qr-text-ph': 'e.g. https://example.com',
    'qr-size-label': 'Size:',
    'qr-size-suffix': ' px',
    'qr-make': 'Generate QR code',
    'qr-download': 'Download QR code image',
    'qr-warn': 'Note: the QR code component failed to load, possibly a network issue. Refresh the page and try again; other tools are unaffected.',
    'msg-qr-no-lib': 'The QR code component failed to load. Please refresh the page and try again.',
    'msg-qr-empty': 'Please enter content for the QR code first.',
    'err-qr-failed': 'Generation failed: {msg}',
    'tool-password-desc': 'Passwords are generated in your browser using the system random number generator. Nothing is uploaded or recorded.',
    'pw-length-label': 'Length:',
    'pw-length-suffix': ' characters',
    'pw-lower': 'Lowercase letters',
    'pw-upper': 'Uppercase letters',
    'pw-digits': 'Digits',
    'pw-symbols': 'Symbols',
    'pw-make': 'Generate password',
    'pw-copy': 'Copy password',
    'copied': 'Copied',
    'err-pw-failed': 'Generation failed: {msg}',
    'tool-timestamp-desc': 'Convert between timestamps and date-times. Times are shown in your phone or computer time zone.',
    'ts-input-label': 'Timestamp',
    'ts-input-ph': 'e.g. 1793073600 or 1793073600000',
    'ts-unit-label': 'Unit',
    'ts-unit-s': 'Seconds',
    'ts-unit-ms': 'Milliseconds',
    'ts-to-date': 'Timestamp → Date',
    'ts-now': 'Current timestamp',
    'ts-date-label': 'Date & time',
    'ts-date-ph': 'e.g. 2026-11-27 10:30:00',
    'ts-to-ts': 'Date → Timestamp',
    'msg-ts-number': 'Please enter a numeric timestamp.',
    'msg-ts-invalid': 'This timestamp does not convert to a valid date.',
    'ts-date-out': 'Local time: {local}\nISO format: {iso}',
    'ts-now-out': 'Current local time: {local}\nSeconds: {s}\nMilliseconds: {ms}',
    'msg-ts-date-failed': 'Could not parse the date. Please use a format like 2026-11-27 10:30:00.',
    'ts-ts-out': 'Timestamp (seconds): {s}\nTimestamp (milliseconds): {ms}',
    'tool-text-desc': 'Count characters, remove duplicate lines, or sort lines — just paste your text.',
    'txt-input-label': 'Text',
    'txt-input-ph': 'Paste text (one item per line works too)',
    'txt-count': 'Count characters',
    'txt-dedupe': 'Remove duplicate lines',
    'txt-sort': 'Sort lines',
    'txt-stats': '{c} characters total (including spaces)\n{n} without spaces\nAbout {w} English words\n{l} lines',
    'txt-deduped': 'Removed {n} duplicate lines.',
    'txt-sorted': 'Sorted by line.',
    'donate-aria': 'Support us',
    'donate-title': 'Support us',
    'donate-desc': 'This site is completely free — hosting and the domain cost nothing, but maintenance still takes time. If you find it useful, tips are welcome — any amount helps.',
    'donate-addr-label': 'Solana wallet address:',
    'donate-copy': 'Copy address',
    'donate-sol': 'Tip with SOL (any amount)',
    'donate-usdc': 'Tip with USDC (any amount)',
    'donate-copied': 'Wallet address copied. Paste it in your wallet to tip.',
    'donate-copy-failed': 'Copy failed. Please long-press the address to copy it manually.',
    'footer-note': 'Free Online Toolbox · All tools run locally in your browser. No uploads, no sign-up, no tracking.',
    'err-img-read': 'Failed to read the image',
    'err-file-read': 'Failed to read the file',
    'err-canvas': 'Failed to generate the image. Your browser may not support this format',
    'err-invalid-b64': 'Not valid Base64',
    'err-no-charset': 'Select at least one character type'
  }
};
function t(key, vars) {
  var dict = I18N[currentLang] || I18N.zh;
  var s = (dict && dict[key] !== undefined) ? dict[key] : (I18N.zh[key] !== undefined ? I18N.zh[key] : key);
  if (vars) {
    for (var k in vars) {
      if (Object.prototype.hasOwnProperty.call(vars, k)) s = s.split('{' + k + '}').join(String(vars[k]));
    }
  }
  return s;
}
/* 候选译文与原文相同（忽略大小写与首尾空格）时，接口等于没翻出来 */
function isEcho(text, candidate) {
  if (!candidate) return true;
  return String(candidate).trim().toLowerCase() === String(text).trim().toLowerCase();
}
/* 最终兜底：结果是原文回显就不展示，直接判失败 */
function guardResult(text, res) {
  if (!res) return null;
  if (isEcho(text, res.text)) return null;
  return res;
}
function trErr(e) {
  var code = (e && e.message) ? String(e.message) : '';
  if (code.indexOf('ERR_') === 0) {
    var key = 'err-' + code.slice(4).toLowerCase().split('_').join('-');
    if (I18N[currentLang][key] !== undefined || I18N.zh[key] !== undefined) return t(key);
  }
  return code;
}
function detectLang() {
  try {
    if (typeof location !== 'undefined' && location.search) {
      var q = new URLSearchParams(location.search).get('lang');
      if (q === 'en' || q === 'zh') return q;
    }
  } catch (e) {}
  try {
    if (typeof localStorage !== 'undefined') {
      var saved = localStorage.getItem('tools-lang');
      if (saved === 'en' || saved === 'zh') return saved;
    }
  } catch (e) {}
  try {
    if (typeof navigator !== 'undefined' && navigator.language && /^en/i.test(navigator.language)) return 'en';
  } catch (e) {}
  return 'zh';
}
function setLang(lang) {
  currentLang = (lang === 'en') ? 'en' : 'zh';
  try { if (typeof localStorage !== 'undefined') localStorage.setItem('tools-lang', currentLang); } catch (e) {}
  if (typeof document !== 'undefined') applyI18n();
}
function applyI18n(doc) {
  var d = doc || (typeof document !== 'undefined' ? document : null);
  if (!d) return;
  if (d.documentElement && d.documentElement.setAttribute) d.documentElement.setAttribute('lang', currentLang === 'en' ? 'en' : 'zh-CN');
  if (typeof d.title === 'string') d.title = t('meta-title');
  var md = d.querySelector ? d.querySelector('meta[name="description"]') : null;
  if (md && md.setAttribute) md.setAttribute('content', t('meta-description'));
  var els = d.querySelectorAll ? d.querySelectorAll('[data-i18n]') : [];
  for (var i = 0; i < els.length; i++) els[i].textContent = t(els[i].getAttribute('data-i18n'));
  var phs = d.querySelectorAll ? d.querySelectorAll('[data-i18n-ph]') : [];
  for (var j = 0; j < phs.length; j++) phs[j].setAttribute('placeholder', t(phs[j].getAttribute('data-i18n-ph')));
  var arias = d.querySelectorAll ? d.querySelectorAll('[data-i18n-aria]') : [];
  for (var k = 0; k < arias.length; k++) arias[k].setAttribute('aria-label', t(arias[k].getAttribute('data-i18n-aria')));
  var navBtns = d.querySelectorAll ? d.querySelectorAll('#nav button') : [];
  for (var m = 0; m < navBtns.length; m++) navBtns[m].textContent = t('nav-' + navBtns[m].getAttribute('data-tool'));
  var zhBtn = d.getElementById ? d.getElementById('lang-zh') : null;
  var enBtn = d.getElementById ? d.getElementById('lang-en') : null;
  if (zhBtn && zhBtn.classList) zhBtn.classList.toggle('active', currentLang === 'zh');
  if (enBtn && enBtn.classList) enBtn.classList.toggle('active', currentLang === 'en');
}
/* ---------------- 浏览器端逻辑（Node 下不执行） ---------------- */
if (typeof document !== 'undefined') {
  var TOOLS = [
    ['img-compress', 'nav-img-compress'], ['img-convert', 'nav-img-convert'], ['img-resize', 'nav-img-resize'],
    ['zip', 'nav-zip'], ['translate', 'nav-translate'], ['json', 'nav-json'],
    ['base64', 'nav-base64'], ['qrcode', 'nav-qrcode'], ['password', 'nav-password'],
    ['timestamp', 'nav-timestamp'], ['text', 'nav-text']
  ];

  function $(id) { return document.getElementById(id); }
  function setText(id, text) { var el = $(id); if (el) el.textContent = text; }
  function showTool(id) {
    TOOLS.forEach(function (t) {
      $('tool-' + t[0]).classList.toggle('active', t[0] === id);
    });
    Array.prototype.forEach.call(document.querySelectorAll('#nav button'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-tool') === id);
    });
    if (history.replaceState) history.replaceState(null, '', '#' + id);
    window.scrollTo(0, 0);
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
  }

  function loadImageFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = function () { reject(new Error('ERR_IMG_READ')); };
        img.src = reader.result;
      };
      reader.onerror = function () { reject(new Error('ERR_FILE_READ')); };
      reader.readAsDataURL(file);
    });
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (b) {
        if (b) resolve(b); else reject(new Error('ERR_CANVAS'));
      }, type, quality);
    });
  }

  function init() {
    setLang(detectLang());
    $('lang-zh').addEventListener('click', function () { setLang('zh'); });
    $('lang-en').addEventListener('click', function () { setLang('en'); });
    /* 导航 */
    var nav = $('nav');
    TOOLS.forEach(function (tool) {
      var b = document.createElement('button');
      b.textContent = t(tool[1]);
      b.setAttribute('data-tool', tool[0]);
      b.addEventListener('click', function () { showTool(tool[0]); });
      nav.appendChild(b);
    });
    var first = (location.hash || '').replace('#', '');
    var known = TOOLS.some(function (t) { return t[0] === first; });
    showTool(known ? first : TOOLS[0][0]);

    /* CDN 加载失败提示（不要静默坏掉） */
    if (typeof JSZip === 'undefined') {
      setText('zip-warn', t('zip-warn'));
      $('zip-make').disabled = true;
      $('zip-open').disabled = true;
    }
    if (typeof QRCode === 'undefined') {
      setText('qr-warn', t('qr-warn'));
      $('qr-make').disabled = true;
    }

    /* 滑块数值显示 */
    $('cmp-quality').addEventListener('input', function () { setText('cmp-quality-val', this.value); });
    $('cmp-max').addEventListener('input', function () { setText('cmp-max-val', this.value); });
    $('qr-size').addEventListener('input', function () { setText('qr-size-val', this.value); });
    $('pw-length').addEventListener('input', function () { setText('pw-length-val', this.value); });

    /* 1 图片压缩 */
    $('cmp-run').addEventListener('click', function () {
      var file = $('cmp-file').files[0];
      if (!file) { setText('cmp-info', t('msg-select-image')); return; }
      var quality = parseFloat($('cmp-quality').value);
      var maxDim = parseInt($('cmp-max').value, 10);
      loadImageFile(file).then(function (img) {
        var scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        var w = Math.max(1, Math.round(img.width * scale));
        var h = Math.max(1, Math.round(img.height * scale));
        var canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        var type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        return canvasToBlob(canvas, type, quality).then(function (blob) {
          var url = URL.createObjectURL(blob);
          var prev = $('cmp-result');
          prev.src = url; prev.hidden = false;
          setText('cmp-info', t('cmp-done', { w0: img.width, h0: img.height, s0: formatSize(file.size),
            w: w, h: h, s: formatSize(blob.size),
            pct: Math.max(0, Math.round((1 - blob.size / file.size) * 100)) }));
          var dl = $('cmp-download');
          dl.href = url;
          dl.download = 'compressed-' + file.name.replace(/\.[^.]+$/, '') + (type === 'image/png' ? '.png' : '.jpg');
          dl.hidden = false;
        });
      }).catch(function (e) { setText('cmp-info', t('err-compress-failed', { msg: trErr(e) })); });
    });

    /* 2 图片格式转换 */
    $('conv-run').addEventListener('click', function () {
      var file = $('conv-file').files[0];
      if (!file) { setText('conv-info', t('msg-select-image')); return; }
      var type = $('conv-format').value;
      var ext = type === 'image/png' ? '.png' : (type === 'image/webp' ? '.webp' : '.jpg');
      loadImageFile(file).then(function (img) {
        var canvas = document.createElement('canvas');
        canvas.width = img.width; canvas.height = img.height;
        var ctx = canvas.getContext('2d');
        if (type !== 'image/png') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
        ctx.drawImage(img, 0, 0);
        return canvasToBlob(canvas, type, 0.92).then(function (blob) {
          var url = URL.createObjectURL(blob);
          var prev = $('conv-result');
          prev.src = url; prev.hidden = false;
          setText('conv-info', t('conv-done', { fmt: ext.replace('.', '').toUpperCase(), w: img.width, h: img.height, s: formatSize(blob.size) }));
          var dl = $('conv-download');
          dl.href = url;
          dl.download = 'converted-' + file.name.replace(/\.[^.]+$/, '') + ext;
          dl.hidden = false;
        });
      }).catch(function (e) { setText('conv-info', t('err-convert-failed', { msg: trErr(e) })); });
    });

    /* 3 图片尺寸调整 */
    $('rs-run').addEventListener('click', function () {
      var file = $('rs-file').files[0];
      if (!file) { setText('rs-info', t('msg-select-image')); return; }
      var wInput = parseInt($('rs-width').value, 10);
      var hInput = parseInt($('rs-height').value, 10);
      if (!wInput && !hInput) { setText('rs-info', t('msg-enter-size')); return; }
      var lock = $('rs-lock').checked;
      loadImageFile(file).then(function (img) {
        var w, h;
        if (lock) {
          if (wInput) { w = wInput; h = Math.max(1, Math.round(wInput * img.height / img.width)); }
          else { h = hInput; w = Math.max(1, Math.round(hInput * img.width / img.height)); }
        } else {
          w = wInput || img.width;
          h = hInput || img.height;
        }
        var canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        var type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        return canvasToBlob(canvas, type, 0.92).then(function (blob) {
          var url = URL.createObjectURL(blob);
          var prev = $('rs-result');
          prev.src = url; prev.hidden = false;
          setText('rs-info', t('rs-done', { w0: img.width, h0: img.height, w: w, h: h, s: formatSize(blob.size) }));
          var dl = $('rs-download');
          dl.href = url;
          dl.download = 'resized-' + file.name.replace(/\.[^.]+$/, '') + (type === 'image/png' ? '.png' : '.jpg');
          dl.hidden = false;
        });
      }).catch(function (e) { setText('rs-info', t('err-resize-failed', { msg: trErr(e) })); });
    });

    /* 4 ZIP 打包/解压 */
    $('zip-make').addEventListener('click', function () {
      if (typeof JSZip === 'undefined') { setText('zip-list', t('msg-zip-no-lib')); return; }
      var files = $('zip-files').files;
      if (!files.length) { setText('zip-list', t('msg-zip-no-files')); return; }
      var zip = new JSZip();
      for (var i = 0; i < files.length; i++) zip.file(files[i].name, files[i]);
      var self = this;
      self.disabled = true;
      zip.generateAsync({ type: 'blob' }).then(function (blob) {
        var url = URL.createObjectURL(blob);
        var dl = $('zip-download');
        dl.href = url; dl.download = 'files.zip'; dl.hidden = false;
        setText('zip-list', t('zip-packed', { n: files.length, s: formatSize(blob.size) }));
        self.disabled = false;
      }).catch(function (e) {
        setText('zip-list', t('err-zip-pack-failed', { msg: trErr(e) }));
        self.disabled = false;
      });
    });
    $('zip-open').addEventListener('change', function () {
      if (typeof JSZip === 'undefined') { setText('zip-list', t('msg-zip-no-lib')); return; }
      var file = this.files[0];
      if (!file) return;
      setText('zip-list', t('zip-extracting'));
      JSZip.loadAsync(file).then(function (zip) {
        var names = Object.keys(zip.files);
        if (!names.length) { setText('zip-list', t('zip-empty')); return; }
        var list = document.createElement('ul');
        list.className = 'filelist';
        names.forEach(function (name) {
          var entry = zip.files[name];
          var li = document.createElement('li');
          if (entry.dir) { li.textContent = name + t('zip-folder'); }
          else {
            var a = document.createElement('a');
            a.href = '#'; a.textContent = name + t('zip-download-one');
            a.addEventListener('click', function (ev) {
              ev.preventDefault();
              entry.async('blob').then(function (blob) { downloadBlob(blob, name.split('/').pop()); });
            });
            li.appendChild(a);
          }
          list.appendChild(li);
        });
        var box = $('zip-list');
        box.textContent = t('zip-list-head', { n: names.length });
        box.appendChild(list);
      }).catch(function () { setText('zip-list', t('err-zip-invalid')); });
    });

    /* 5 在线翻译 */
    $('tr-run').addEventListener('click', function () {
      var text = $('tr-text').value.trim();
      if (!text) { setText('tr-result', t('msg-enter-text')); setText('tr-source', ''); return; }
      var dir = $('tr-dir').value;
      var toEn = dir === 'zh-en' ? true : (dir === 'en-zh' ? false : !hasChinese(text));
      var sl = toEn ? 'zh-CN' : 'en-GB';
      var tl = toEn ? 'en-GB' : 'zh-CN';
      var self = this;
      self.disabled = true;
      setText('tr-result', t('tr-working'));
      setText('tr-source', '');
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 15000);
      /* 每个接口各包成永不抛错的尝试：MyMemory 请求本身失败（断网/超时）时
         也要去试 Google；MyMemory 成功时也不得因为变量遮蔽把结果丢掉。 */
      function tryMyMemory() {
        return fetch(buildMyMemoryUrl(text, sl, tl), { signal: ctrl.signal })
          .then(function (r) { return r.text(); })
          .then(function (body) {
            clearTimeout(timer);
            var mm = parseMyMemory(body);
            if (mm && !isEcho(text, mm)) return { text: mm, via: t('tr-via-mymemory') };
            return null;
          })
          .catch(function () { clearTimeout(timer); return null; });
      }
      function tryGoogle() {
        var ctrl2 = new AbortController();
        var timer2 = setTimeout(function () { ctrl2.abort(); }, 15000);
        return fetch(buildGoogleUrl(text, sl, tl), { signal: ctrl2.signal })
          .then(function (r) { return r.text(); })
          .then(function (body2) {
            clearTimeout(timer2);
            var g = parseGoogleFree(body2);
            if (g && !isEcho(text, g)) return { text: g, via: t('tr-via-google') };
            return null;
          })
          .catch(function () { clearTimeout(timer2); return null; });
      }
      tryMyMemory().then(function (res) { return res || tryGoogle(); })
        .then(function (res) {
          if (!res) {
            var off = translateOfflineDict(text, toEn);
            if (off) res = { text: off, via: t('tr-via-dict') };
          }
          self.disabled = false;
          res = guardResult(text, res);
          if (res) {
            setText('tr-result', res.text);
            setText('tr-source', t('tr-source', { via: res.via }));
          } else {
            setText('tr-result', '');
            setText('tr-source', t('tr-failed'));
          }
        });
    });

    /* 6 JSON */
    $('json-format').addEventListener('click', function () {
      try {
        setText('json-output', formatJson($('json-input').value, 2));
        setText('json-msg', '');
      } catch (e) { setText('json-msg', t('err-json-invalid', { msg: e.message })); setText('json-output', ''); }
    });
    $('json-minify').addEventListener('click', function () {
      try {
        setText('json-output', formatJson($('json-input').value, 0));
        setText('json-msg', '');
      } catch (e) { setText('json-msg', t('err-json-invalid', { msg: e.message })); setText('json-output', ''); }
    });

    /* 7 Base64 */
    $('b64-encode').addEventListener('click', function () {
      try { setText('b64-output', b64encode($('b64-input').value)); setText('b64-msg', ''); }
      catch (e) { setText('b64-msg', t('err-b64-encode-failed', { msg: trErr(e) })); }
    });
    $('b64-decode').addEventListener('click', function () {
      try { setText('b64-output', b64decode($('b64-input').value)); setText('b64-msg', ''); }
      catch (e) { setText('b64-msg', t('err-b64-decode-failed', { msg: trErr(e) })); setText('b64-output', ''); }
    });

    /* 8 二维码 */
    $('qr-make').addEventListener('click', function () {
      if (typeof QRCode === 'undefined') { setText('qr-warn', t('msg-qr-no-lib')); return; }
      var text = $('qr-text').value.trim();
      if (!text) { setText('qr-warn', t('msg-qr-empty')); return; }
      var size = parseInt($('qr-size').value, 10);
      var box = $('qr-box');
      box.innerHTML = '';
      try {
        new QRCode(box, { text: text, width: size, height: size, correctLevel: QRCode.CorrectLevel.M });
        setText('qr-warn', '');
        var dl = $('qr-download');
        setTimeout(function () {
          var canvas = box.querySelector('canvas');
          var img = box.querySelector('img');
          if (canvas) { dl.href = canvas.toDataURL('image/png'); dl.download = 'qrcode.png'; dl.hidden = false; }
          else if (img) { dl.href = img.src; dl.download = 'qrcode.png'; dl.hidden = false; }
        }, 100);
      } catch (e) { setText('qr-warn', t('err-qr-failed', { msg: trErr(e) })); }
    });

    /* 9 随机密码 */
    $('pw-make').addEventListener('click', function () {
      try {
        setText('pw-output', generatePassword(parseInt($('pw-length').value, 10), {
          lower: $('pw-lower').checked, upper: $('pw-upper').checked,
          digits: $('pw-digits').checked, symbols: $('pw-symbols').checked
        }));
      } catch (e) { setText('pw-output', t('err-pw-failed', { msg: trErr(e) })); }
    });
    $('pw-copy').addEventListener('click', function () {
      var pw = $('pw-output').textContent;
      if (!pw) return;
      copyText(pw, 'pw-output', t('copied'));
    });

    /* 10 时间戳 */
    $('ts-to-date').addEventListener('click', function () {
      var ts = parseInt($('ts-input').value.trim(), 10);
      if (isNaN(ts)) { setText('ts-output', t('msg-ts-number')); return; }
      var r = timestampToDate(ts, $('ts-unit').value);
      if (!r) { setText('ts-output', t('msg-ts-invalid')); return; }
      setText('ts-output', t('ts-date-out', { local: r.local, iso: r.iso }));
    });
    $('ts-now').addEventListener('click', function () {
      var now = Date.now();
      $('ts-input').value = $('ts-unit').value === 's' ? String(Math.floor(now / 1000)) : String(now);
      setText('ts-output', t('ts-now-out', { local: new Date(now).toLocaleString(), s: Math.floor(now / 1000), ms: now }));
    });
    $('ts-to-ts').addEventListener('click', function () {
      var r = dateToTimestamp($('ts-date').value.trim());
      if (!r) { setText('ts-output', t('msg-ts-date-failed')); return; }
      setText('ts-output', t('ts-ts-out', { s: r.s, ms: r.ms }));
    });

    /* 11 文本工具 */
    $('txt-count').addEventListener('click', function () {
      var c = countText($('txt-input').value);
      setText('txt-stats', t('txt-stats', { c: c.chars, n: c.nonSpace, w: c.words, l: c.lines }));
      setText('txt-output', '');
    });
    $('txt-dedupe').addEventListener('click', function () {
      var r = dedupeLines($('txt-input').value);
      setText('txt-output', r.text);
      setText('txt-stats', t('txt-deduped', { n: r.removed }));
    });
    $('txt-sort').addEventListener('click', function () {
      setText('txt-output', sortLines($('txt-input').value, currentLang === 'en' ? 'en' : 'zh'));
      setText('txt-stats', t('txt-sorted'));
    });

    /* 打赏：复制地址 */
    $('donate-copy').addEventListener('click', function () {
      copyText(WALLET_ADDRESS, 'donate-msg', t('donate-copied'));
    });
  }

  function copyText(text, msgId, okMsg) {
    function done() { setText(msgId, okMsg); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, msgId, okMsg); });
    } else { fallbackCopy(text, msgId, okMsg); }
  }
  function fallbackCopy(text, msgId, okMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); setText(msgId, okMsg); }
    catch (e) { setText(msgId, t('donate-copy-failed')); }
    ta.remove();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
}

/* Node 测试导出 */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    WALLET_ADDRESS: WALLET_ADDRESS,
    USDC_MINT: USDC_MINT,
    buildMyMemoryUrl: buildMyMemoryUrl,
    buildGoogleUrl: buildGoogleUrl,
    parseMyMemory: parseMyMemory,
    parseGoogleFree: parseGoogleFree,
    translateOfflineDict: translateOfflineDict,
    hasChinese: hasChinese,
    b64encode: b64encode,
    b64decode: b64decode,
    formatJson: formatJson,
    timestampToDate: timestampToDate,
    dateToTimestamp: dateToTimestamp,
    countText: countText,
    dedupeLines: dedupeLines,
    sortLines: sortLines,
    generatePassword: generatePassword,
    formatSize: formatSize,
    I18N: I18N,
    t: t,
    isEcho: isEcho,
    guardResult: guardResult,
    trErr: trErr,
    detectLang: detectLang,
    setLang: setLang,
    applyI18n: applyI18n
  };
}
