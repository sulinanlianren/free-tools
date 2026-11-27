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
    throw new Error('不是有效的 Base64');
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
function sortLines(text) {
  return text.split('\n').sort(function (a, b) { return a.localeCompare(b, 'zh'); }).join('\n');
}

/* 随机密码（用系统加密随机数） */
function generatePassword(length, opts) {
  var chars = '';
  if (opts.lower) chars += 'abcdefghijklmnopqrstuvwxyz';
  if (opts.upper) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (opts.digits) chars += '0123456789';
  if (opts.symbols) chars += '!@#$%^&*()-_=+[]{};:,.<>?';
  if (!chars) throw new Error('至少选一种字符');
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

/* ---------------- 浏览器端逻辑（Node 下不执行） ---------------- */
if (typeof document !== 'undefined') {
  var TOOLS = [
    ['img-compress', '图片压缩'], ['img-convert', '图片格式转换'], ['img-resize', '图片尺寸调整'],
    ['zip', 'ZIP打包/解压'], ['translate', '在线翻译'], ['json', 'JSON格式化'],
    ['base64', 'Base64编解码'], ['qrcode', '二维码生成'], ['password', '随机密码'],
    ['timestamp', '时间戳转换'], ['text', '文本工具']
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
        img.onerror = function () { reject(new Error('图片读取失败')); };
        img.src = reader.result;
      };
      reader.onerror = function () { reject(new Error('文件读取失败')); };
      reader.readAsDataURL(file);
    });
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (b) {
        if (b) resolve(b); else reject(new Error('图片生成失败，你的浏览器可能不支持这个格式'));
      }, type, quality);
    });
  }

  function init() {
    /* 导航 */
    var nav = $('nav');
    TOOLS.forEach(function (t) {
      var b = document.createElement('button');
      b.textContent = t[1];
      b.setAttribute('data-tool', t[0]);
      b.addEventListener('click', function () { showTool(t[0]); });
      nav.appendChild(b);
    });
    var first = (location.hash || '').replace('#', '');
    var known = TOOLS.some(function (t) { return t[0] === first; });
    showTool(known ? first : TOOLS[0][0]);

    /* CDN 加载失败提示（不要静默坏掉） */
    if (typeof JSZip === 'undefined') {
      setText('zip-warn', '提示：ZIP 组件（JSZip）没有加载成功，可能是网络问题，刷新页面再试；其他工具不受影响。');
      $('zip-make').disabled = true;
      $('zip-open').disabled = true;
    }
    if (typeof QRCode === 'undefined') {
      setText('qr-warn', '提示：二维码组件没有加载成功，可能是网络问题，刷新页面再试；其他工具不受影响。');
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
      if (!file) { setText('cmp-info', '请先选择一张图片。'); return; }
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
          setText('cmp-info', '原图 ' + img.width + '×' + img.height + '（' + formatSize(file.size) + '）→ 压缩后 ' +
            w + '×' + h + '（' + formatSize(blob.size) + '），省了 ' +
            Math.max(0, Math.round((1 - blob.size / file.size) * 100)) + '%。');
          var dl = $('cmp-download');
          dl.href = url;
          dl.download = 'compressed-' + file.name.replace(/\.[^.]+$/, '') + (type === 'image/png' ? '.png' : '.jpg');
          dl.hidden = false;
        });
      }).catch(function (e) { setText('cmp-info', '压缩失败：' + e.message); });
    });

    /* 2 图片格式转换 */
    $('conv-run').addEventListener('click', function () {
      var file = $('conv-file').files[0];
      if (!file) { setText('conv-info', '请先选择一张图片。'); return; }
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
          setText('conv-info', '已转为 ' + ext.replace('.', '').toUpperCase() + '，' + img.width + '×' + img.height +
            '，大小 ' + formatSize(blob.size) + '。');
          var dl = $('conv-download');
          dl.href = url;
          dl.download = 'converted-' + file.name.replace(/\.[^.]+$/, '') + ext;
          dl.hidden = false;
        });
      }).catch(function (e) { setText('conv-info', '转换失败：' + e.message); });
    });

    /* 3 图片尺寸调整 */
    $('rs-run').addEventListener('click', function () {
      var file = $('rs-file').files[0];
      if (!file) { setText('rs-info', '请先选择一张图片。'); return; }
      var wInput = parseInt($('rs-width').value, 10);
      var hInput = parseInt($('rs-height').value, 10);
      if (!wInput && !hInput) { setText('rs-info', '请至少填一个宽度或高度。'); return; }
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
          setText('rs-info', '原图 ' + img.width + '×' + img.height + ' → 调整后 ' + w + '×' + h +
            '，大小 ' + formatSize(blob.size) + '。');
          var dl = $('rs-download');
          dl.href = url;
          dl.download = 'resized-' + file.name.replace(/\.[^.]+$/, '') + (type === 'image/png' ? '.png' : '.jpg');
          dl.hidden = false;
        });
      }).catch(function (e) { setText('rs-info', '调整失败：' + e.message); });
    });

    /* 4 ZIP 打包/解压 */
    $('zip-make').addEventListener('click', function () {
      if (typeof JSZip === 'undefined') { setText('zip-list', 'ZIP 组件没有加载成功，请刷新页面再试。'); return; }
      var files = $('zip-files').files;
      if (!files.length) { setText('zip-list', '请先选择要打包的文件（可多选）。'); return; }
      var zip = new JSZip();
      for (var i = 0; i < files.length; i++) zip.file(files[i].name, files[i]);
      var self = this;
      self.disabled = true;
      zip.generateAsync({ type: 'blob' }).then(function (blob) {
        var url = URL.createObjectURL(blob);
        var dl = $('zip-download');
        dl.href = url; dl.download = 'files.zip'; dl.hidden = false;
        setText('zip-list', '已打包 ' + files.length + ' 个文件，共 ' + formatSize(blob.size) + '，点“下载 ZIP”保存。');
        self.disabled = false;
      }).catch(function (e) {
        setText('zip-list', '打包失败：' + e.message);
        self.disabled = false;
      });
    });
    $('zip-open').addEventListener('change', function () {
      if (typeof JSZip === 'undefined') { setText('zip-list', 'ZIP 组件没有加载成功，请刷新页面再试。'); return; }
      var file = this.files[0];
      if (!file) return;
      setText('zip-list', '正在解压……');
      JSZip.loadAsync(file).then(function (zip) {
        var names = Object.keys(zip.files);
        if (!names.length) { setText('zip-list', '这个 ZIP 是空的。'); return; }
        var list = document.createElement('ul');
        list.className = 'filelist';
        names.forEach(function (name) {
          var entry = zip.files[name];
          var li = document.createElement('li');
          if (entry.dir) { li.textContent = name + '（文件夹）'; }
          else {
            var a = document.createElement('a');
            a.href = '#'; a.textContent = name + '（点我下载）';
            a.addEventListener('click', function (ev) {
              ev.preventDefault();
              entry.async('blob').then(function (blob) { downloadBlob(blob, name.split('/').pop()); });
            });
            li.appendChild(a);
          }
          list.appendChild(li);
        });
        var box = $('zip-list');
        box.textContent = 'ZIP 里有 ' + names.length + ' 项，点击文件名可单独下载：';
        box.appendChild(list);
      }).catch(function () { setText('zip-list', '解压失败：这个文件不是有效的 ZIP。'); });
    });

    /* 5 在线翻译 */
    $('tr-run').addEventListener('click', function () {
      var text = $('tr-text').value.trim();
      if (!text) { setText('tr-result', '请先输入要翻译的文字。'); setText('tr-source', ''); return; }
      var dir = $('tr-dir').value;
      var toEn = dir === 'zh-en' ? true : (dir === 'en-zh' ? false : !hasChinese(text));
      var sl = toEn ? 'zh-CN' : 'en-GB';
      var tl = toEn ? 'en-GB' : 'zh-CN';
      var self = this;
      self.disabled = true;
      setText('tr-result', '翻译中……');
      setText('tr-source', '');
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 15000);
      var ctrl2 = new AbortController();
      var timer2 = setTimeout(function () { ctrl2.abort(); }, 15000);
      fetch(buildMyMemoryUrl(text, sl, tl), { signal: ctrl.signal })
        .then(function (r) { return r.text(); })
        .then(function (body) {
          clearTimeout(timer);
          var t = parseMyMemory(body);
          if (t) { clearTimeout(timer2); return { text: t, via: 'MyMemory 免费接口' }; }
          return fetch(buildGoogleUrl(text, sl, tl), { signal: ctrl2.signal }).then(function (r) { return r.text(); })
            .then(function (body2) {
              clearTimeout(timer2);
              var t2 = parseGoogleFree(body2);
              if (t2) return { text: t2, via: 'Google 免费接口（备用）' };
              return null;
            })
            .catch(function () { clearTimeout(timer2); return null; });
        })
        .catch(function () { return null; })
        .then(function (res) {
          if (!res) {
            var off = translateOfflineDict(text, toEn);
            if (off) res = { text: off, via: '内置离线词典（无网络也能查常用词）' };
          }
          self.disabled = false;
          if (res) {
            setText('tr-result', res.text);
            setText('tr-source', '来源：' + res.via);
          } else {
            setText('tr-result', '');
            setText('tr-source', '翻译失败：网络不通，或免费接口今天的额度用完了。\n已试过 MyMemory 和 Google 免费接口，离线词典里也没有这句话。\n可以换个网络（比如切 4G/5G）再试，或明天再来。');
          }
        });
    });

    /* 6 JSON */
    $('json-format').addEventListener('click', function () {
      try {
        setText('json-output', formatJson($('json-input').value, 2));
        setText('json-msg', '');
      } catch (e) { setText('json-msg', 'JSON 格式不对：' + e.message); setText('json-output', ''); }
    });
    $('json-minify').addEventListener('click', function () {
      try {
        setText('json-output', formatJson($('json-input').value, 0));
        setText('json-msg', '');
      } catch (e) { setText('json-msg', 'JSON 格式不对：' + e.message); setText('json-output', ''); }
    });

    /* 7 Base64 */
    $('b64-encode').addEventListener('click', function () {
      try { setText('b64-output', b64encode($('b64-input').value)); setText('b64-msg', ''); }
      catch (e) { setText('b64-msg', '编码失败：' + e.message); }
    });
    $('b64-decode').addEventListener('click', function () {
      try { setText('b64-output', b64decode($('b64-input').value)); setText('b64-msg', ''); }
      catch (e) { setText('b64-msg', '解码失败：' + e.message); setText('b64-output', ''); }
    });

    /* 8 二维码 */
    $('qr-make').addEventListener('click', function () {
      if (typeof QRCode === 'undefined') { setText('qr-warn', '二维码组件没有加载成功，请刷新页面再试。'); return; }
      var text = $('qr-text').value.trim();
      if (!text) { setText('qr-warn', '请先输入要生成二维码的内容。'); return; }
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
      } catch (e) { setText('qr-warn', '生成失败：' + e.message); }
    });

    /* 9 随机密码 */
    $('pw-make').addEventListener('click', function () {
      try {
        setText('pw-output', generatePassword(parseInt($('pw-length').value, 10), {
          lower: $('pw-lower').checked, upper: $('pw-upper').checked,
          digits: $('pw-digits').checked, symbols: $('pw-symbols').checked
        }));
      } catch (e) { setText('pw-output', '生成失败：' + e.message); }
    });
    $('pw-copy').addEventListener('click', function () {
      var pw = $('pw-output').textContent;
      if (!pw) return;
      copyText(pw, 'pw-output', '已复制');
    });

    /* 10 时间戳 */
    $('ts-to-date').addEventListener('click', function () {
      var ts = parseInt($('ts-input').value.trim(), 10);
      if (isNaN(ts)) { setText('ts-output', '请输入数字时间戳。'); return; }
      var r = timestampToDate(ts, $('ts-unit').value);
      if (!r) { setText('ts-output', '这个时间戳转不出有效日期。'); return; }
      setText('ts-output', '本地时间：' + r.local + '\n标准格式：' + r.iso);
    });
    $('ts-now').addEventListener('click', function () {
      var now = Date.now();
      $('ts-input').value = $('ts-unit').value === 's' ? String(Math.floor(now / 1000)) : String(now);
      setText('ts-output', '当前本地时间：' + new Date(now).toLocaleString() +
        '\n秒：' + Math.floor(now / 1000) + '\n毫秒：' + now);
    });
    $('ts-to-ts').addEventListener('click', function () {
      var r = dateToTimestamp($('ts-date').value.trim());
      if (!r) { setText('ts-output', '日期解析失败，请用 2026-11-27 10:30:00 这样的格式。'); return; }
      setText('ts-output', '时间戳（秒）：' + r.s + '\n时间戳（毫秒）：' + r.ms);
    });

    /* 11 文本工具 */
    $('txt-count').addEventListener('click', function () {
      var c = countText($('txt-input').value);
      setText('txt-stats', '总字符 ' + c.chars + ' 个（含空格）\n不含空格 ' + c.nonSpace + ' 个\n英文单词约 ' + c.words + ' 个\n共 ' + c.lines + ' 行');
      setText('txt-output', '');
    });
    $('txt-dedupe').addEventListener('click', function () {
      var r = dedupeLines($('txt-input').value);
      setText('txt-output', r.text);
      setText('txt-stats', '去掉了 ' + r.removed + ' 行重复内容。');
    });
    $('txt-sort').addEventListener('click', function () {
      setText('txt-output', sortLines($('txt-input').value));
      setText('txt-stats', '已按行排序。');
    });

    /* 打赏：复制地址 */
    $('donate-copy').addEventListener('click', function () {
      copyText(WALLET_ADDRESS, 'donate-msg', '钱包地址已复制，去钱包里粘贴就能打赏。');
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
    catch (e) { setText(msgId, '复制失败，请长按地址手动复制。'); }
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
    formatSize: formatSize
  };
}
