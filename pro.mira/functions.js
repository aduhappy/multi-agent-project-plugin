// Sandboxed read-only overview & health analysis for Multi-Agent Workbench.
// Self-contained ES module: zero external dependencies, zero network access, read-only parsing.

const EMPTY_CELL_VALUES = new Set(['', '-', '--', '—', '–', '无', 'none', 'nil', 'n/a', 'na']);
const VALID_CARRIERS = new Set(['本地', '云端沙箱', '双端']);

function stripFencesOnly(text) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(/^\s*(`{3,}|~{3,})/);
    if (m) {
      if (!inFence) {
        inFence = true;
        fenceChar = m[1][0];
        fenceLen = m[1].length;
        continue;
      }
      if (m[1][0] === fenceChar && m[1].length >= fenceLen && /^\s*(`+|~+)\s*$/.test(line)) {
        inFence = false;
        continue;
      }
    }
    if (inFence) continue;
    out.push(line);
  }
  return out.join('\n');
}

function stripFencesAndComments(text) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;
  let inComment = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!inComment) {
      const m = line.match(/^\s*(`{3,}|~{3,})/);
      if (m) {
        if (!inFence) {
          inFence = true;
          fenceChar = m[1][0];
          fenceLen = m[1].length;
          continue;
        }
        if (m[1][0] === fenceChar && m[1].length >= fenceLen && /^\s*(`+|~+)\s*$/.test(line)) {
          inFence = false;
          continue;
        }
      }
      if (inFence) {
        continue;
      }
    }
    let clean = '';
    let pos = 0;
    let touchedComment = inComment;
    while (pos < line.length) {
      if (inComment) {
        touchedComment = true;
        const end = line.indexOf('-->', pos);
        if (end === -1) {
          pos = line.length;
        } else {
          inComment = false;
          pos = end + 3;
        }
      } else {
        const start = line.indexOf('<!--', pos);
        if (start === -1) {
          clean += line.slice(pos);
          pos = line.length;
        } else {
          touchedComment = true;
          clean += line.slice(pos, start);
          inComment = true;
          pos = start + 4;
        }
      }
    }
    // Any line inside or reduced to empty by an HTML comment (including blank/space-only
    // lines within a multi-line comment) is omitted so tables are never split by comments.
    if (touchedComment && clean.trim().length === 0) {
      continue;
    }
    out.push(clean);
  }
  return out.join('\n');
}

function extractSection(cleanText, headingRegex) {
  const lines = String(cleanText || '').split('\n');
  let start = -1;
  let level = 2;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s+(.*)$/);
    if (m && headingRegex.test(m[2].trim())) {
      start = i + 1;
      level = m[1].length;
      break;
    }
  }
  if (start === -1) return '';
  const buf = [];
  for (let j = start; j < lines.length; j++) {
    const hm = lines[j].match(/^(#{1,6})\s+/);
    if (hm && hm[1].length <= level) break;
    buf.push(lines[j]);
  }
  return buf.join('\n').trim();
}

function splitTableCells(row) {
  const tokens = row.slice(1, -1).split(/(`+|\\\||\|)/);
  const cells = [];
  let cell = '';
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    // Only an equal-length closing run protects pipes inside code.
    if (token[0] === '`') {
      const end = tokens.indexOf(token, i + 1);
      if (end !== -1) {
        cell += tokens.slice(i, end + 1).join('');
        i = end;
        continue;
      }
    }
    if (token === '|') {
      cells.push(cell.trim());
      cell = '';
    } else {
      cell += token === '\\|' ? '|' : token;
    }
  }
  cells.push(cell.trim());
  return cells;
}

function parseMarkdownTable(sectionText) {
  const lines = String(sectionText || '').split('\n').map(l => l.trim());
  let headers = null;
  const rows = [];
  let ended = false;
  let splitRows = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!/^\|.*\|$/.test(lines[i])) {
      if (headers && rows.length > 0) ended = true;
      continue;
    }
    const cells = splitTableCells(lines[i]);
    if (cells.every(c => /^:?-{2,}:?$/.test(c))) continue;
    if (ended) {
      splitRows += 1;
      continue;
    }
    if (!headers) {
      headers = cells;
    } else {
      rows.push(cells);
    }
  }
  return { headers: headers || [], rows, hasSplitTable: splitRows > 0, splitRows };
}

function classifyDocType(name, cleanText) {
  const base = String(name || '').split(/[\\/]/).pop() || '';
  if (/^ROOT_AGENTS\.md$/i.test(base) || /Scope\s*[:：]\s*index\b/i.test(cleanText)) {
    return 'root_agents';
  }
  if (/^任务卡_README\.md$/i.test(base)) {
    return 'card_index';
  }
  if (/^AGENTS\.md$/i.test(base)) {
    return 'agents';
  }
  if (/##\s*任务卡清单/.test(cleanText) && /\|\s*编号\s*\|/.test(cleanText)) {
    return 'card_index';
  }
  if (/##\s*线目录索引/.test(cleanText) && /线级入口/.test(cleanText)) {
    return 'root_agents';
  }
  if (/##\s*3\.5\s*决策登记表/.test(cleanText) || /##\s*4\.\s*下一步任务看板/.test(cleanText)) {
    return 'agents';
  }
  return 'unknown';
}

function classifyStatus(statusText, isChecked) {
  const s = String(statusText || '').trim();
  if (s.includes('🗄') || s.includes('作废')) return 'archived';
  if (s.includes('✅') || s.includes('已收口')) return 'done';
  if (isChecked === true) return 'done';
  if (s.includes('🟡') || s.includes('待复核')) return 'waiting_review';
  if (s.includes('🔵') || s.includes('待收口')) return 'waiting_close';
  if (s.includes('⏳') || s.includes('执行中')) return 'in_progress';
  if (s.includes('⛔') || s.includes('退回')) return 'returned';
  if (s.includes('🟠') || s.includes('待裁定')) return 'pending_decision';
  if (s.includes('⏸') || s.includes('暂缓')) return 'paused';
  if (s.includes('⬜') || s.includes('可派')) return 'ready';
  return 'other';
}

function isPlaceholderText(text) {
  const s = String(text || '').trim();
  return /【待填|【例[:：]|\[TODO\]|<TODO>/.test(s);
}

function isAnchorPlaceholder(text) {
  const s = String(text || '').trim();
  return /【待填|【例|\[TODO\]|<TODO>|<[^>\s]+>/i.test(s);
}

// Self-contained Unicode 13.0.0 (Python 3.10.19 str.casefold()) full mapping table:
// 1,490 changed code points across all 1,112,064 Unicode scalar values (1,114,112 code points minus 2,048 surrogates), zero JS-host Unicode version drift.
const CASEFOLD_U13_RANGES = [[65,90,1,32],[192,214,1,32],[216,222,1,32],[256,302,2,1],[306,310,2,1],[313,327,2,1],[330,374,2,1],[377,381,2,1],[416,420,2,1],[459,475,2,1],[478,494,2,1],[504,542,2,1],[546,562,2,1],[582,590,2,1],[904,906,1,37],[913,929,1,32],[931,939,1,32],[984,1006,2,1],[1021,1023,1,-130],[1024,1039,1,80],[1040,1071,1,32],[1120,1152,2,1],[1162,1214,2,1],[1217,1229,2,1],[1232,1326,2,1],[1329,1366,1,48],[4256,4293,1,7264],[5112,5117,1,-8],[7312,7354,1,-3008],[7357,7359,1,-3008],[7680,7828,2,1],[7840,7934,2,1],[7944,7951,1,-8],[7960,7965,1,-8],[7976,7983,1,-8],[7992,7999,1,-8],[8008,8013,1,-8],[8025,8031,2,-8],[8040,8047,1,-8],[8136,8139,1,-86],[8544,8559,1,16],[9398,9423,1,26],[11264,11310,1,48],[11367,11371,2,1],[11392,11490,2,1],[42560,42604,2,1],[42624,42650,2,1],[42786,42798,2,1],[42802,42862,2,1],[42878,42886,2,1],[42902,42920,2,1],[42932,42942,2,1],[43888,43967,1,-38864],[65313,65338,1,32],[66560,66599,1,40],[66736,66771,1,40],[68736,68786,1,64],[71840,71871,1,32],[93760,93791,1,32],[125184,125217,1,34]];
const CASEFOLD_U13_EXC = [[181,"\u03bc"],[223,"ss"],[304,"i\u0307"],[329,"\u02bcn"],[376,"\u00ff"],[383,"s"],[385,"\u0253"],[386,"\u0183"],[388,"\u0185"],[390,"\u0254"],[391,"\u0188"],[393,"\u0256"],[394,"\u0257"],[395,"\u018c"],[398,"\u01dd"],[399,"\u0259"],[400,"\u025b"],[401,"\u0192"],[403,"\u0260"],[404,"\u0263"],[406,"\u0269"],[407,"\u0268"],[408,"\u0199"],[412,"\u026f"],[413,"\u0272"],[415,"\u0275"],[422,"\u0280"],[423,"\u01a8"],[425,"\u0283"],[428,"\u01ad"],[430,"\u0288"],[431,"\u01b0"],[433,"\u028a"],[434,"\u028b"],[435,"\u01b4"],[437,"\u01b6"],[439,"\u0292"],[440,"\u01b9"],[444,"\u01bd"],[452,"\u01c6"],[453,"\u01c6"],[455,"\u01c9"],[456,"\u01c9"],[458,"\u01cc"],[496,"j\u030c"],[497,"\u01f3"],[498,"\u01f3"],[500,"\u01f5"],[502,"\u0195"],[503,"\u01bf"],[544,"\u019e"],[570,"\u2c65"],[571,"\u023c"],[573,"\u019a"],[574,"\u2c66"],[577,"\u0242"],[579,"\u0180"],[580,"\u0289"],[581,"\u028c"],[837,"\u03b9"],[880,"\u0371"],[882,"\u0373"],[886,"\u0377"],[895,"\u03f3"],[902,"\u03ac"],[908,"\u03cc"],[910,"\u03cd"],[911,"\u03ce"],[912,"\u03b9\u0308\u0301"],[944,"\u03c5\u0308\u0301"],[962,"\u03c3"],[975,"\u03d7"],[976,"\u03b2"],[977,"\u03b8"],[981,"\u03c6"],[982,"\u03c0"],[1008,"\u03ba"],[1009,"\u03c1"],[1012,"\u03b8"],[1013,"\u03b5"],[1015,"\u03f8"],[1017,"\u03f2"],[1018,"\u03fb"],[1216,"\u04cf"],[1415,"\u0565\u0582"],[4295,"\u2d27"],[4301,"\u2d2d"],[7296,"\u0432"],[7297,"\u0434"],[7298,"\u043e"],[7299,"\u0441"],[7300,"\u0442"],[7301,"\u0442"],[7302,"\u044a"],[7303,"\u0463"],[7304,"\ua64b"],[7830,"h\u0331"],[7831,"t\u0308"],[7832,"w\u030a"],[7833,"y\u030a"],[7834,"a\u02be"],[7835,"\u1e61"],[7838,"ss"],[8016,"\u03c5\u0313"],[8018,"\u03c5\u0313\u0300"],[8020,"\u03c5\u0313\u0301"],[8022,"\u03c5\u0313\u0342"],[8064,"\u1f00\u03b9"],[8065,"\u1f01\u03b9"],[8066,"\u1f02\u03b9"],[8067,"\u1f03\u03b9"],[8068,"\u1f04\u03b9"],[8069,"\u1f05\u03b9"],[8070,"\u1f06\u03b9"],[8071,"\u1f07\u03b9"],[8072,"\u1f00\u03b9"],[8073,"\u1f01\u03b9"],[8074,"\u1f02\u03b9"],[8075,"\u1f03\u03b9"],[8076,"\u1f04\u03b9"],[8077,"\u1f05\u03b9"],[8078,"\u1f06\u03b9"],[8079,"\u1f07\u03b9"],[8080,"\u1f20\u03b9"],[8081,"\u1f21\u03b9"],[8082,"\u1f22\u03b9"],[8083,"\u1f23\u03b9"],[8084,"\u1f24\u03b9"],[8085,"\u1f25\u03b9"],[8086,"\u1f26\u03b9"],[8087,"\u1f27\u03b9"],[8088,"\u1f20\u03b9"],[8089,"\u1f21\u03b9"],[8090,"\u1f22\u03b9"],[8091,"\u1f23\u03b9"],[8092,"\u1f24\u03b9"],[8093,"\u1f25\u03b9"],[8094,"\u1f26\u03b9"],[8095,"\u1f27\u03b9"],[8096,"\u1f60\u03b9"],[8097,"\u1f61\u03b9"],[8098,"\u1f62\u03b9"],[8099,"\u1f63\u03b9"],[8100,"\u1f64\u03b9"],[8101,"\u1f65\u03b9"],[8102,"\u1f66\u03b9"],[8103,"\u1f67\u03b9"],[8104,"\u1f60\u03b9"],[8105,"\u1f61\u03b9"],[8106,"\u1f62\u03b9"],[8107,"\u1f63\u03b9"],[8108,"\u1f64\u03b9"],[8109,"\u1f65\u03b9"],[8110,"\u1f66\u03b9"],[8111,"\u1f67\u03b9"],[8114,"\u1f70\u03b9"],[8115,"\u03b1\u03b9"],[8116,"\u03ac\u03b9"],[8118,"\u03b1\u0342"],[8119,"\u03b1\u0342\u03b9"],[8120,"\u1fb0"],[8121,"\u1fb1"],[8122,"\u1f70"],[8123,"\u1f71"],[8124,"\u03b1\u03b9"],[8126,"\u03b9"],[8130,"\u1f74\u03b9"],[8131,"\u03b7\u03b9"],[8132,"\u03ae\u03b9"],[8134,"\u03b7\u0342"],[8135,"\u03b7\u0342\u03b9"],[8140,"\u03b7\u03b9"],[8146,"\u03b9\u0308\u0300"],[8147,"\u03b9\u0308\u0301"],[8150,"\u03b9\u0342"],[8151,"\u03b9\u0308\u0342"],[8152,"\u1fd0"],[8153,"\u1fd1"],[8154,"\u1f76"],[8155,"\u1f77"],[8162,"\u03c5\u0308\u0300"],[8163,"\u03c5\u0308\u0301"],[8164,"\u03c1\u0313"],[8166,"\u03c5\u0342"],[8167,"\u03c5\u0308\u0342"],[8168,"\u1fe0"],[8169,"\u1fe1"],[8170,"\u1f7a"],[8171,"\u1f7b"],[8172,"\u1fe5"],[8178,"\u1f7c\u03b9"],[8179,"\u03c9\u03b9"],[8180,"\u03ce\u03b9"],[8182,"\u03c9\u0342"],[8183,"\u03c9\u0342\u03b9"],[8184,"\u1f78"],[8185,"\u1f79"],[8186,"\u1f7c"],[8187,"\u1f7d"],[8188,"\u03c9\u03b9"],[8486,"\u03c9"],[8490,"k"],[8491,"\u00e5"],[8498,"\u214e"],[8579,"\u2184"],[11360,"\u2c61"],[11362,"\u026b"],[11363,"\u1d7d"],[11364,"\u027d"],[11373,"\u0251"],[11374,"\u0271"],[11375,"\u0250"],[11376,"\u0252"],[11378,"\u2c73"],[11381,"\u2c76"],[11390,"\u023f"],[11391,"\u0240"],[11499,"\u2cec"],[11501,"\u2cee"],[11506,"\u2cf3"],[42873,"\ua77a"],[42875,"\ua77c"],[42877,"\u1d79"],[42891,"\ua78c"],[42893,"\u0265"],[42896,"\ua791"],[42898,"\ua793"],[42922,"\u0266"],[42923,"\u025c"],[42924,"\u0261"],[42925,"\u026c"],[42926,"\u026a"],[42928,"\u029e"],[42929,"\u0287"],[42930,"\u029d"],[42931,"\uab53"],[42946,"\ua7c3"],[42948,"\ua794"],[42949,"\u0282"],[42950,"\u1d8e"],[42951,"\ua7c8"],[42953,"\ua7ca"],[42997,"\ua7f6"],[64256,"ff"],[64257,"fi"],[64258,"fl"],[64259,"ffi"],[64260,"ffl"],[64261,"st"],[64262,"st"],[64275,"\u0574\u0576"],[64276,"\u0574\u0565"],[64277,"\u0574\u056b"],[64278,"\u057e\u0576"],[64279,"\u0574\u056d"]];
const CASEFOLD_U13_MAP = (() => {
  const m = new Map();
  for (let i = 0; i < CASEFOLD_U13_RANGES.length; i++) {
    const [start, end, step, delta] = CASEFOLD_U13_RANGES[i];
    for (let cp = start; cp <= end; cp += step) {
      m.set(cp, String.fromCodePoint(cp + delta));
    }
  }
  for (let i = 0; i < CASEFOLD_U13_EXC.length; i++) {
    m.set(CASEFOLD_U13_EXC[i][0], CASEFOLD_U13_EXC[i][1]);
  }
  return m;
})();

function unicodeCasefold(str) {
  let out = '';
  for (const ch of String(str || '')) {
    const mapped = CASEFOLD_U13_MAP.get(ch.codePointAt(0));
    out += mapped !== undefined ? mapped : ch;
  }
  return out;
}

function isUnicodeWs(ch) {
  return /^\s$/u.test(ch);
}

function isUnicodeAlnum(ch) {
  return /^[\p{L}\p{N}]$/u.test(ch);
}

function parseInlines(text) {
  const s = String(text || '');
  if (s.indexOf('`') === -1) return s ? [{ kind: 'text', raw: s, content: s }] : [];
  const spans = [];
  const n = s.length;
  let pos = 0;
  let textStart = 0;
  while (pos < n) {
    if (s[pos] !== '`') {
      pos += 1;
      continue;
    }
    let runEnd = pos;
    while (runEnd < n && s[runEnd] === '`') runEnd += 1;
    const tickLen = runEnd - pos;
    let searchPos = runEnd;
    let closeStart = -1;
    while (searchPos < n) {
      const idx = s.indexOf('`', searchPos);
      if (idx === -1) break;
      let cEnd = idx;
      while (cEnd < n && s[cEnd] === '`') cEnd += 1;
      if (cEnd - idx === tickLen) {
        closeStart = idx;
        break;
      }
      searchPos = cEnd;
    }
    if (closeStart !== -1) {
      if (pos > textStart) {
        const rawTxt = s.slice(textStart, pos);
        spans.push({ kind: 'text', raw: rawTxt, content: rawTxt });
      }
      const rawCode = s.slice(pos, closeStart + tickLen);
      const inner = s.slice(runEnd, closeStart);
      spans.push({ kind: 'code', raw: rawCode, content: inner });
      pos = closeStart + tickLen;
      textStart = pos;
    } else {
      pos = runEnd;
    }
  }
  if (textStart < n) {
    const rawTxt = s.slice(textStart);
    spans.push({ kind: 'text', raw: rawTxt, content: rawTxt });
  }
  return spans;
}

function decodeHtmlEntities(t) {
  if (t.indexOf('&') === -1) return t;
  const named = {
    amp: '&', AMP: '&', lt: '<', LT: '<', gt: '>', GT: '>',
    quot: '"', QUOT: '"', apos: "'", nbsp: '\u00a0',
    sol: '/', bsol: '\\', lowbar: '_', colon: ':',
  };
  return t.replace(/&(#[xX][0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (m, body) => {
    if (body[0] === '#') {
      const cp = body[1] === 'x' || body[1] === 'X'
        ? parseInt(body.slice(2), 16)
        : parseInt(body.slice(1), 10);
      if (Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff)) {
        return String.fromCodePoint(cp);
      }
      return m;
    }
    return Object.prototype.hasOwnProperty.call(named, body) ? named[body] : m;
  });
}

function stripAsteriskEmphasis(str) {
  if (str.indexOf('*') === -1) return str;
  const chars = Array.from(str);
  const n = chars.length;
  const runs = [];
  let i = 0;
  while (i < n) {
    if (chars[i] === '*') {
      let j = i;
      while (j < n && chars[j] === '*') j += 1;
      const before = i > 0 ? chars[i - 1] : ' ';
      const after = j < n ? chars[j] : ' ';
      const bWs = isUnicodeWs(before);
      const aWs = isUnicodeWs(after);
      const bPunct = !bWs && !isUnicodeAlnum(before);
      const aPunct = !aWs && !isUnicodeAlnum(after);
      const leftFlank = !aWs && (!aPunct || bWs || bPunct);
      const rightFlank = !bWs && (!bPunct || aWs || aPunct);
      runs.push([i, j - i, j - i, leftFlank, rightFlank]);
      i = j;
    } else {
      i += 1;
    }
  }
  if (runs.length < 2) return str;
  const removeMask = new Array(n).fill(false);
  const openStack = [];
  for (let idx = 0; idx < runs.length; idx++) {
    const run = runs[idx];
    if (run[4]) {
      while (run[2] > 0) {
        let matchedPos = -1;
        for (let k = openStack.length - 1; k >= 0; k--) {
          const op = runs[openStack[k]];
          if (op[2] <= 0) continue;
          if ((op[3] && op[4]) || (run[3] && run[4])) {
            const tot = op[1] + run[1];
            if (tot % 3 === 0 && (op[1] % 3 !== 0 || run[1] % 3 !== 0)) continue;
          }
          matchedPos = k;
          break;
        }
        if (matchedPos === -1) break;
        const op = runs[openStack[matchedPos]];
        const use = (op[2] >= 2 && run[2] >= 2) ? 2 : 1;
        const opEnd = op[0] + op[2];
        for (let p = opEnd - use; p < opEnd; p++) removeMask[p] = true;
        const clStart = run[0] + (run[1] - run[2]);
        for (let p = clStart; p < clStart + use; p++) removeMask[p] = true;
        op[2] -= use;
        run[2] -= use;
        openStack.splice(matchedPos + 1);
        if (op[2] === 0) openStack.splice(matchedPos, 1);
      }
    }
    if (run[3] && run[2] > 0) openStack.push(idx);
  }
  let out = '';
  for (let idx = 0; idx < n; idx++) {
    if (!removeMask[idx]) out += chars[idx];
  }
  return out;
}

function stripUnderscoreEmphasis(str) {
  if (str.indexOf('_') === -1) return str;
  let s = str;
  for (let pass = 0; pass < 4; pass++) {
    const prev = s;
    const chars = Array.from(s);
    const n = chars.length;
    const out = [];
    let i = 0;
    while (i < n) {
      if (chars[i] === '_') {
        let j = i;
        while (j < n && chars[j] === '_') j += 1;
        const runLen = j - i;
        const before = i > 0 ? chars[i - 1] : ' ';
        if ((runLen === 1 || runLen === 2) && !isUnicodeAlnum(before)) {
          let pos = j;
          let found = -1;
          while (pos < n) {
            let k = -1;
            for (let p = pos; p <= n - runLen; p++) {
              if (chars[p] === '_' && (runLen === 1 || chars[p + 1] === '_')) {
                k = p;
                break;
              }
            }
            if (k === -1) break;
            const endK = k + runLen;
            const leftOk = (k === j) || (chars[k - 1] !== '_');
            const rightOk = (endK === n) || (chars[endK] !== '_' && !isUnicodeAlnum(chars[endK]));
            let hasNewline = false;
            for (let p = j; p < k; p++) {
              if (chars[p] === '\n') { hasNewline = true; break; }
            }
            if (leftOk && rightOk && k > j && !hasNewline) {
              found = k;
              break;
            }
            pos = k + 1;
          }
          if (found !== -1) {
            for (let p = j; p < found; p++) out.push(chars[p]);
            i = found + runLen;
            continue;
          }
        }
        for (let p = i; p < j; p++) out.push(chars[p]);
        i = j;
      } else {
        out.push(chars[i]);
        i += 1;
      }
    }
    s = out.join('');
    if (s === prev) break;
  }
  return s;
}

function renderHeaderVisibleText(line) {
  const shield = [
    ['*', '\ue001'],
    ['_', '\ue002'],
    ['<', '\ue003'],
    ['&', '\ue004'],
    ['[', '\ue005'],
    [']', '\ue006'],
  ];
  const cleaned = String(line || '').replace(/<!--[\s\S]*?-->/g, '');
  const spans = parseInlines(cleaned);
  const parts = [];
  for (let i = 0; i < spans.length; i++) {
    const sp = spans[i];
    if (sp.kind === 'code') {
      let c = sp.content;
      for (let j = 0; j < shield.length; j++) {
        c = c.split(shield[j][0]).join(shield[j][1]);
      }
      parts.push(c);
    } else {
      let t = sp.raw;
      t = t.replace(/\[([^\]\r\n]+)\]\([^)\r\n]*\)/g, '$1');
      const pairedHtmlTagRe = /<(a|abbr|b|bdi|bdo|cite|code|data|del|dfn|em|font|i|ins|kbd|mark|q|rp|rt|ruby|s|samp|small|span|strong|sub|sup|time|u|var)(?:\s+[^<>\r\n]*)?>([\s\S]*?)<\/\1\s*>/gi;
      let prevT;
      do {
        prevT = t;
        t = t.replace(pairedHtmlTagRe, '$2');
      } while (t !== prevT);
      t = t.replace(/<(?:br|wbr)(?:\s+[^<>\r\n]*)?\/?>/gi, '');
      t = decodeHtmlEntities(t);
      parts.push(t);
    }
  }
  let s = parts.join('');
  s = stripAsteriskEmphasis(s);
  s = s.replace(/\*\*([^*\r\n]+?[:：])\*\*/g, '$1');
  s = stripUnderscoreEmphasis(s);
  for (let j = 0; j < shield.length; j++) {
    s = s.split(shield[j][1]).join(shield[j][0]);
  }
  return s;
}

function stripOuterMarkdown(raw) {
  let s = String(raw || '').trim();
  while (s.length >= 2) {
    if (s.startsWith('`') && s.endsWith('`')) {
      const inner = s.slice(1, -1);
      if (inner.trim().length > 0 && !inner.includes('`')) {
        s = inner.trim();
      }
      break;
    }
    let next = s;
    const m3s = s.match(/^\*\*\*([^\s*](?:[^*]*[^\s*])?)\*\*\*$/);
    const m2s = !m3s && s.match(/^\*\*([^\s*](?:[^*]*[^\s*])?)\*\*$/);
    const m1s = !m3s && !m2s && s.match(/^\*([^\s*](?:[^*]*[^\s*])?)\*$/);
    const m3u = !m3s && !m2s && !m1s && s.match(/^___([^\s_](?:[^_]*[^\s_])?)___$/);
    const m2u = !m3s && !m2s && !m1s && !m3u && s.match(/^__([^\s_](?:[^_]*[^\s_])?)__$/);
    const m1u = !m3s && !m2s && !m1s && !m3u && !m2u && s.match(/^_([^\s_](?:[^_]*[^\s_])?)_$/);
    if (m3s) next = m3s[1].trim();
    else if (m2s) next = m2s[1].trim();
    else if (m1s) next = m1s[1].trim();
    else if (m3u) next = m3u[1].trim();
    else if (m2u) next = m2u[1].trim();
    else if (m1u) next = m1u[1].trim();
    if (next === s) break;
    s = next;
  }
  return s;
}

function extractScopeAnchorDetailed(cleanText) {
  const lines = String(cleanText || '').split('\n');
  const found = [];
  const seenCi = new Set();
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (/^\s*#{2,6}(?:\s|$)/.test(ln)) break;
    const rawLine = ln.replace(/^\s*(?:>\s*)+/, '').trim();
    if (!rawLine) continue;
    const s = renderHeaderVisibleText(rawLine).trim();
    const m = s.match(/^(?:[-*+]\s+)?(?:路径锚点|项目路径标识|Scope\s*Anchor)\s*[:：]\s*(.*)$/i);
    if (!m) continue;
    const val = m[1].replace(/^[ \t`*]+|[ \t`*]+$/g, '');
    if (!val || isAnchorPlaceholder(val)) continue;
    const key = unicodeCasefold(val);
    if (!seenCi.has(key)) {
      seenCi.add(key);
      found.push(val);
    }
  }
  if (found.length > 1) {
    return {
      anchor: '',
      issues: [`入口存在多个相互矛盾的路径锚点声明（${found.slice(0, 4).join(' / ')}），请仅保留唯一有效路径锚点`],
    };
  }
  return {
    anchor: found.length === 1 ? found[0] : '',
    issues: [],
  };
}

function buildA003Check(docType, bytes) {
  const kb = (bytes / 1024).toFixed(1);
  if (docType === 'agents') {
    if (bytes <= 15 * 1024) {
      return {
        code: 'A003',
        title: '入口体积分级门控（软线 15 KB / 硬线 25 KB）',
        status: 'pass',
        detail: `当前 ${kb} KB（≤ 15 KB 软线，健康）`,
      };
    }
    if (bytes <= 25 * 1024) {
      return {
        code: 'A003',
        title: '入口体积分级门控（软线 15 KB / 硬线 25 KB）',
        status: 'warn',
        detail: `当前 ${kb} KB（已超 15 KB 软预警线，硬红线 25 KB，建议精简 §3 或迁出 §3.5）`,
      };
    }
    return {
      code: 'A003',
      title: '入口体积分级门控（软线 15 KB / 硬线 25 KB）',
      status: 'fail',
      detail: `当前 ${kb} KB（已超 25 KB 硬红线，请运行 archive_status.py 归档旧决策或旧快照）`,
    };
  }
  if (docType === 'root_agents') {
    return {
      code: 'A003',
      title: '根索引体积 ≤ 25 KB',
      status: bytes <= 25 * 1024 ? 'pass' : 'warn',
      detail: bytes <= 25 * 1024
        ? `当前 ${kb} KB（上限 25 KB）`
        : `当前 ${kb} KB（已超 25 KB 建议上限，请保持根索引精简）`,
    };
  }
  if (docType === 'card_index') {
    if (bytes <= 10 * 1024) {
      return {
        code: 'A003',
        title: '任务卡索引体积（软线 10 KB）',
        status: 'pass',
        detail: `当前 ${kb} KB（≤ 10 KB 软线，健康）`,
      };
    }
    if (bytes <= 15 * 1024) {
      return {
        code: 'A003',
        title: '任务卡索引体积（软线 10 KB）',
        status: 'warn',
        detail: `当前 ${kb} KB（已超 10 KB 软预警线，建议精简表内细节）`,
      };
    }
    return {
      code: 'A003',
      title: '任务卡索引体积（软线 10 KB）',
      status: 'warn',
      detail: `当前 ${kb} KB（已超 15 KB，建议运行 archive_status.py --archive-cards 与 sync_board.py --recent-closed 归档旧批）`,
    };
  }
  return null;
}

function isSubstantiveBlocker(val) {
  const cleaned = String(val || '')
    .replace(/[*`]/g, '')
    .replace(/[。.;；\s]+$/g, '')
    .trim();
  if (!cleaned) return false;
  if (isPlaceholderText(cleaned)) return false;
  const low = cleaned.toLowerCase();
  if (['无', '暂无', '没有', '无阻塞', 'none', 'nil', 'n/a', 'na', '-', '--', '—'].includes(low)) {
    return false;
  }
  return true;
}

function computeCardStats(items, foldedCount = 0) {
  const byStatus = {
    done: 0,
    waiting_review: 0,
    waiting_close: 0,
    in_progress: 0,
    ready: 0,
    returned: 0,
    pending_decision: 0,
    paused: 0,
    archived: 0,
    other: 0,
  };
  for (let i = 0; i < items.length; i++) {
    const b = items[i].bucket || 'other';
    if (Object.prototype.hasOwnProperty.call(byStatus, b)) {
      byStatus[b] += 1;
    } else {
      byStatus.other += 1;
    }
  }
  const visibleTotal = items.length;
  const visibleDone = byStatus.done;
  const archived = byStatus.archived;
  const folded = Math.max(0, Number(foldedCount) || 0);
  const total = visibleTotal + folded;
  const done = visibleDone;
  const open = visibleTotal - visibleDone - archived;
  const completionPct = folded > 0 ? null : (total > 0 ? Math.round((done / total) * 100) : 0);
  return {
    total,
    done,
    open,
    archived,
    folded,
    visibleTotal,
    visibleDone,
    waitingReview: byStatus.waiting_review,
    waitingClose: byStatus.waiting_close,
    inProgress: byStatus.in_progress,
    ready: byStatus.ready,
    returned: byStatus.returned,
    pendingDecision: byStatus.pending_decision,
    paused: byStatus.paused,
    other: byStatus.other,
    completionPct,
    byStatus,
  };
}

function extractLinkOrPath(cell) {
  const raw = String(cell || '').trim();
  const lm = raw.match(/\[([^\]]+)\]\(([^)]+)\)/);
  if (lm) {
    return { label: lm[1].replace(/`/g, '').trim(), path: lm[2].trim() };
  }
  const cm = raw.match(/`([^`]+)`/);
  if (cm) {
    return { label: cm[1].trim(), path: cm[1].trim() };
  }
  return { label: raw, path: raw };
}

function isValidMdPath(candidate) {
  const p = String(candidate || '').trim();
  if (!p) return false;
  if (/[\s\r\n。；，（）！？、：:"'<>|?*]/.test(p)) return false;
  if (!/\.md$/i.test(p)) return false;
  if (/^https?:\/\//i.test(p)) return false;
  return true;
}

function extractValidMdPath(raw) {
  const paths = extractAllValidMdPaths(raw);
  return paths.length > 0 ? paths[0].path : '';
}

function extractAllValidMdPaths(raw) {
  const s = String(raw || '');
  if (!s) return [];
  const out = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`/g;
  let m;
  while ((m = re.exec(s)) !== null) {
    const cand = (m[2] !== undefined ? m[2] : m[3] || '').trim();
    if (isValidMdPath(cand)) {
      out.push({ path: cand, index: m.index, end: m.index + m[0].length });
    }
  }
  return out;
}

function isPlaceholderMdPath(p) {
  return /YYYY|XXXX|<[^>]+>|【/i.test(String(p || ''));
}

function extractClauseForIndex(line, idx) {
  const s = String(line || '');
  let start = 0;
  for (let i = idx - 1; i >= 0; i--) {
    const ch = s[i];
    if (ch === '。' || ch === '；' || ch === ';') {
      start = i + 1;
      break;
    }
  }
  let end = s.length;
  for (let i = idx; i < s.length; i++) {
    const ch = s[i];
    if (ch === '。' || ch === '；' || ch === ';') {
      end = i;
      break;
    }
  }
  return s.slice(start, end);
}

const SPLIT_NEG_OR_COND_RE =
  /(?:暂不|暂未|不要|并未|尚未|不按卷|未按卷|未迁出|无需|超\s*A003[^。；\n]*时|体积线时|过大时|过长时|超过[^。；\n]*时|超限时|满\s*\d+\s*条(?:后|时)|若需|如需|如果|当[^。；\n]*时|未来[^。；\n]*再|之后再)/;

const FORMAL_SPLIT_VERB_RE =
  /(?:决策(?:登记表)?|本表|本节|原表)?\s*已按卷(?:迁出|拆分|分卷|归档)|(?:决策(?:登记表)?|本表|本节|原表)\s*已分卷(?:迁出|拆分|归档)/;

const ARCHIVE_NEG_OR_COND_RE =
  /(?:暂不|暂未|不要|并未|尚未|未迁|未移|未归档|不迁|不归档|无需|超\s*A003[^。；\n]*时|体积线时|过大时|过长时|超过[^。；\n]*时|超限时|满\s*\d+\s*条|若|如果|当[^。；\n]*时|可(?:以)?(?:按规矩)?(?:原样)?(?:迁|移|归档)|须(?:将|原样)?(?:迁|移|归档)|应(?:原样)?(?:迁|移|归档))/;

const OCCURRED_ARCHIVE_VERB_RE =
  /(?:已(?:原样|完整|全部|全量|整表|整体|按期|统一)?(?:归档|迁出|迁至|迁到|迁移|移至|移到|转存|外迁)|已完成(?:全文|已取代)?(?:迁移|迁出|归档))/;

function extractBoundActiveIndexPath(line) {
  const s = String(line || '');
  const directRe = /(?:完整)?活跃索引(?:文件|路径)?\s*(?:见|位于|在|[:：])\s*(?:\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`)/;
  const dm = s.match(directRe);
  if (dm) {
    const cand = (dm[2] !== undefined ? dm[2] : dm[3] || '').trim();
    if (isValidMdPath(cand) && !isPlaceholderMdPath(cand)) return cand;
  }
  const paths = extractAllValidMdPaths(s);
  for (let i = 0; i < paths.length; i++) {
    const p = paths[i].path;
    if (isPlaceholderMdPath(p)) continue;
    const base = p.split('/').pop() || p;
    if (/活跃索引/.test(base)) return p;
  }
  return '';
}

function parseFormalSplitLine(rawLine) {
  const t = String(rawLine || '').trim();
  if (!t || /^\|.*\|$/.test(t)) return null;
  if (SPLIT_NEG_OR_COND_RE.test(t)) return null;
  const vm = t.match(FORMAL_SPLIT_VERB_RE);
  if (!vm) return null;

  const splitClause = extractClauseForIndex(t, vm.index);
  const activeIndexPath = extractBoundActiveIndexPath(t);
  const mTot = splitClause.match(/共\s*(\d+)\s*条/);
  const mAct = splitClause.match(/ACTIVE\s*(\d+)\s*条/i);
  const mSup = splitClause.match(/SUPERSEDED\s*(\d+)\s*条/i);
  const mVol = splitClause.match(/分\s*(\d+)\s*卷/);

  return {
    total: mTot ? parseInt(mTot[1], 10) : null,
    active: mAct ? parseInt(mAct[1], 10) : null,
    superseded: mSup ? parseInt(mSup[1], 10) : null,
    volumeCount: mVol ? parseInt(mVol[1], 10) : null,
    activeIndexPath,
  };
}

function parseStandaloneActiveIndexLine(rawLine) {
  const t = String(rawLine || '').trim();
  if (!t || /^\|.*\|$/.test(t)) return '';
  if (SPLIT_NEG_OR_COND_RE.test(t)) return '';
  if (/维护规范|维护说明|操作规范|使用说明|协作规矩/.test(t)) return '';
  const directRe = /(?:完整)?活跃索引(?:文件|路径)?\s*(?:见|位于|在|[:：])\s*(?:\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`)/;
  const dm = t.match(directRe);
  if (!dm) return '';
  const cand = (dm[2] !== undefined ? dm[2] : dm[3] || '').trim();
  if (!isValidMdPath(cand) || isPlaceholderMdPath(cand)) return '';
  const base = cand.split('/').pop() || cand;
  if (/协作规矩\.md$/i.test(base)) return '';
  return cand;
}

function parseOccurredArchiveOrFullLine(rawLine) {
  const t = String(rawLine || '').trim();
  if (!t || /^\|.*\|$/.test(t)) return null;
  const paths = extractAllValidMdPaths(t);
  if (paths.length === 0) return null;

  const clauses = t.split(/[。；;]/);
  const lineHasDecisionOccurred = clauses.some(
    c =>
      !ARCHIVE_NEG_OR_COND_RE.test(c) &&
      OCCURRED_ARCHIVE_VERB_RE.test(c) &&
      /(?:决策|本表|全文|已取代|SUPERSEDED)/i.test(c)
  );
  if (!lineHasDecisionOccurred) return null;

  let supersededPath = '';
  let fullPath = '';
  for (let i = 0; i < paths.length; i++) {
    const item = paths[i];
    const p = item.path;
    if (isPlaceholderMdPath(p)) continue;
    const clause = extractClauseForIndex(t, item.index);
    if (ARCHIVE_NEG_OR_COND_RE.test(clause)) continue;

    const base = p.split('/').pop() || p;
    if (/活跃索引|协作规矩/i.test(base)) continue;

    const clauseHasOccurred = OCCURRED_ARCHIVE_VERB_RE.test(clause);
    const isSupersededFile = /决策登记表_已取代归档_/.test(base);
    const isSupersededProse =
      clauseHasOccurred &&
      /(?:已取代|SUPERSEDED)/i.test(clause) &&
      /决策/.test(clause) &&
      !/全文/.test(base);
    if ((isSupersededFile || isSupersededProse) && !supersededPath) {
      supersededPath = p;
      continue;
    }

    const isFullFile = /决策登记表_全文/.test(base);
    const isFullProse =
      clauseHasOccurred &&
      /(?:完整决策(?:登记表)?|决策(?:登记表)?全文|决策表全文)/.test(clause) &&
      !/已取代归档/.test(base);
    if ((isFullFile || isFullProse) && !fullPath) {
      fullPath = p;
    }
  }

  if (!supersededPath && !fullPath) return null;
  return { supersededPath, fullPath };
}

function extractFoldedCount(text) {
  const m = String(text || '').match(/(?:共\s*)?(\d+)\s*张/);
  return m ? parseInt(m[1], 10) : 0;
}

function extractDecisionIds(raw) {
  const matches = String(raw || '').match(/\bD-\d+\b/gi) || [];
  const out = [];
  for (let i = 0; i < matches.length; i++) {
    const norm = matches[i].toUpperCase();
    if (!out.includes(norm)) out.push(norm);
  }
  return out;
}

function isEmptyCell(raw) {
  const cleaned = String(raw || '').replace(/[*`\s]/g, '').toLowerCase();
  return EMPTY_CELL_VALUES.has(cleaned);
}

function parseBoardSection(cleanText) {
  const sec4 = extractSection(cleanText, /^4\.\s*下一步任务看板|^4\./);
  const scope = sec4 || '';
  const lines = scope.match(/^- \[[ xX]\]\s+.+$/gm) || [];
  const items = [];
  let foldedSummary = null;

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const checked = /^- \[[xX]\]/.test(ln);
    const body = ln.replace(/^- \[[ xX]\]\s+/, '').trim();
    const heading = body.match(/^\*\*.*?\*\*\s*(?=——)/);
    const sep = heading ? heading[0].length : body.lastIndexOf('——');
    const titlePart = (sep < 0 ? body : body.slice(0, sep)).replace(/\*\*/g, '').trim();
    const afterSep = sep < 0 ? '' : body.slice(sep + 2).replace(/\*\*/g, '').trim();
    const idMatch = titlePart.match(/\b(T\d+[a-z]?)\b/i);

    const isFolded =
      !idMatch &&
      !isPlaceholderText(ln) &&
      (/历史已收口卡折叠汇总/.test(titlePart) ||
        (/(?:折叠汇总|归档汇总)/.test(titlePart) && (/(?:共\s*\d+\s*张)/.test(body) || /归档索引/.test(body))));

    if (isFolded) {
      const count = extractFoldedCount(body);
      const path = extractValidMdPath(afterSep || body);
      if (!foldedSummary) {
        foldedSummary = { count, path, label: titlePart };
      } else {
        foldedSummary.count += count;
        if (!foldedSummary.path && path) foldedSummary.path = path;
      }
      continue;
    }

    const statusText = afterSep || (checked ? '✅已收口' : '⬜可派');
    const bucket = classifyStatus(statusText, checked);
    items.push({
      id: idMatch ? idMatch[1] : '',
      title: titlePart,
      status: statusText,
      bucket,
      checked,
      isPlaceholder: isPlaceholderText(ln) || /\bT[xyz]\b/i.test(titlePart),
    });
  }

  return { items, foldedSummary };
}

function parseDecisions(cleanText) {
  const sec35 = extractSection(cleanText, /^3\.5\s*决策登记表|^3\.5\b/);
  const table = parseMarkdownTable(sec35);
  const headers = table.headers.map(h => h.replace(/[*`\s]/g, ''));

  const findCol = (re, fallback) => {
    const idx = headers.findIndex(h => re.test(h));
    return idx !== -1 ? idx : fallback;
  };

  const hasStdDecisionHeaders =
    headers.some(h => /^ID$/i.test(h)) &&
    headers.some(h => /状态/.test(h)) &&
    headers.some(h => /^决策/.test(h));

  const isVolumeTable =
    headers.length > 0 &&
    !hasStdDecisionHeaders &&
    headers.some(h => /卷号/.test(h)) &&
    headers.some(h => /文件|路径/.test(h)) &&
    headers.some(h => /决策范围|范围|有效|ACTIVE|总条数|条数/i.test(h));

  // Detect v0.6.0 --split-decisions / --archive-decisions / full-file migration quotes
  const formalSplitCandidates = [];
  let standaloneActiveIndexPath = '';
  let supersededArchivePath = '';
  let fullArchivePath = '';

  const sec35Lines = sec35 ? sec35.split('\n') : [];
  for (let i = 0; i < sec35Lines.length; i++) {
    const rawLine = sec35Lines[i].trim();
    if (!rawLine || /^\|.*\|$/.test(rawLine)) continue;

    const formalSplit = parseFormalSplitLine(rawLine);
    if (formalSplit) {
      formalSplitCandidates.push(formalSplit);
      continue;
    }

    if (!standaloneActiveIndexPath) {
      const standIdx = parseStandaloneActiveIndexLine(rawLine);
      if (standIdx) standaloneActiveIndexPath = standIdx;
    }

    const archHit = parseOccurredArchiveOrFullLine(rawLine);
    if (archHit) {
      if (archHit.supersededPath && !supersededArchivePath) {
        supersededArchivePath = archHit.supersededPath;
      }
      if (archHit.fullPath && !fullArchivePath) {
        fullArchivePath = archHit.fullPath;
      }
    }
  }

  const archivedQuotePath = fullArchivePath || supersededArchivePath;
  const archivedQuoteKind = fullArchivePath ? 'full' : (supersededArchivePath ? 'superseded' : '');

  const volumes = [];

  if (isVolumeTable) {
    const volCol = findCol(/卷号/, 0);
    const rangeCol = findCol(/决策范围|范围/, 1);
    const countCol = findCol(/有效|ACTIVE|总条数|条数/, 2);
    const fileCol = findCol(/文件|路径/, 3);

    for (let i = 0; i < table.rows.length; i++) {
      const r = table.rows[i];
      const volume = (r[volCol] || '').replace(/[`*]/g, '').trim();
      const range = (r[rangeCol] || '').replace(/[`*]/g, '').trim();
      if (!volume || volume.startsWith('【') || isPlaceholderText(volume) || isPlaceholderText(range)) {
        continue;
      }
      const countText = (r[countCol] || '').replace(/[`*]/g, '').trim();
      const cm = countText.match(/(\d+)\s*\/\s*(\d+)/);
      const hasValidCount = Boolean(cm);
      const vActive = cm ? parseInt(cm[1], 10) : 0;
      const vTotal = cm ? parseInt(cm[2], 10) : 0;
      const fileInfo = extractLinkOrPath(r[fileCol] || '');
      volumes.push({
        volume,
        range,
        active: vActive,
        total: vTotal,
        hasValidCount,
        countText,
        fileLabel: fileInfo.label,
        filePath: fileInfo.path,
      });
    }
  }

  const seen = new Set();
  const duplicateIds = [];
  const brokenSuperseded = [];
  const chainIssues = [];
  const byId = new Map();
  let active = 0;
  let superseded = 0;
  let templateCount = 0;
  const rows = [];

  if (!isVolumeTable) {
    const idIdx = findCol(/^ID$/i, 0);
    const statusIdx = findCol(/状态/, 1);
    const titleIdx = findCol(/^决策/, 2);
    const valIdx = findCol(/取值|口径/, 3);
    const reasonIdx = findCol(/理由/, 4);
    const dateIdx = findCol(/日期/, 5);
    const replacesIdx = headers.findIndex(h => /取代了谁/.test(h));
    const replacedByIdx = headers.findIndex(h => /被谁取代/.test(h));

    for (let i = 0; i < table.rows.length; i++) {
      const r = table.rows[i];
      const id = (r[idIdx] || '').replace(/[`*]/g, '').trim();
      const title = (r[titleIdx] || '').replace(/`/g, '').trim();
      // Exclude template example rows aligned with scripts/handoff_lib.py (empty ID, leading "【", or placeholder)
      if (!id || id.startsWith('【') || isPlaceholderText(id) || isPlaceholderText(title)) {
        templateCount += 1;
        continue;
      }
      const normId = id.toUpperCase();
      const status = (r[statusIdx] || '').replace(/[`*]/g, '').trim().toUpperCase();
      const value = (r[valIdx] || '').replace(/`/g, '').trim();
      const reason = (r[reasonIdx] || '').replace(/`/g, '').trim();
      const date = (r[dateIdx] || '').replace(/`/g, '').trim();
      const rawReplaces = replacesIdx !== -1 ? (r[replacesIdx] || '').replace(/`/g, '').trim() : '';
      const rawReplacedBy = replacedByIdx !== -1 ? (r[replacedByIdx] || '').replace(/`/g, '').trim() : '';
      const replacesIds = extractDecisionIds(rawReplaces);
      const replacedByIds = extractDecisionIds(rawReplacedBy);

      if (/^D-\d+$/i.test(normId)) {
        if (seen.has(normId) && !duplicateIds.includes(normId)) {
          duplicateIds.push(normId);
        }
        seen.add(normId);
      } else {
        chainIssues.push(`决策 ID 格式不规范（${id}，应为 D-xx）`);
      }
      if (status === 'ACTIVE') active += 1;
      if (status === 'SUPERSEDED') superseded += 1;

      const rowObj = {
        id,
        normId,
        status,
        title,
        value,
        reason,
        date,
        replaces: rawReplaces,
        replacedBy: rawReplacedBy,
        replacesIds,
        replacedByIds,
      };
      rows.push(rowObj);
      if (/^D-\d+$/i.test(normId) && !byId.has(normId)) {
        byId.set(normId, rowObj);
      }
    }

    // Bidirectional chain validation aligned with scripts/check_handoff.py check_decision_chain_a013
    if (statusIdx !== -1 && replacedByIdx !== -1) {
      const reportedPairs = new Set();
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (!r.normId) continue;
        if (r.status === 'SUPERSEDED' && r.replacedByIds.length === 0) {
          brokenSuperseded.push(r.id);
          chainIssues.push(`${r.id} 为 SUPERSEDED 但未填「被谁取代」`);
        } else if (r.status === 'ACTIVE' && !isEmptyCell(r.replacedBy)) {
          chainIssues.push(`${r.id} 为 ACTIVE 但填了「被谁取代」（${r.replacedBy}）`);
        }

        if (replacesIdx !== -1) {
          for (let j = 0; j < r.replacesIds.length; j++) {
            const target = r.replacesIds[j];
            if (!byId.has(target)) continue; // target migrated out of table: do not flag
            const tr = byId.get(target);
            if (tr.status !== 'SUPERSEDED' || !tr.replacedByIds.includes(r.normId)) {
              reportedPairs.add(`${r.normId}->${target}`);
              chainIssues.push(
                `${r.id}／${tr.id}（${r.id} 写取代 ${tr.id}，但 ${tr.id} 状态=${tr.status || '空'}、被谁取代=${tr.replacedBy || '空'}）`
              );
            }
          }
          if (r.status === 'SUPERSEDED') {
            for (let k = 0; k < r.replacedByIds.length; k++) {
              const newer = r.replacedByIds[k];
              if (!byId.has(newer) || reportedPairs.has(`${newer}->${r.normId}`)) continue;
              const nr = byId.get(newer);
              if (!nr.replacesIds.includes(r.normId)) {
                reportedPairs.add(`${newer}->${r.normId}`);
                chainIssues.push(
                  `${nr.id}／${r.id}（${r.id} 写被 ${nr.id} 取代，但 ${nr.id} 取代了谁=${nr.replaces || '空'}）`
                );
              }
            }
          }
        }
      }
    }
  }

  const sumVolTotal = volumes.reduce((acc, v) => acc + v.total, 0);
  const sumVolActive = volumes.reduce((acc, v) => acc + v.active, 0);
  const sumVolSuperseded = Math.max(0, sumVolTotal - sumVolActive);

  let chosenSplitQuote = null;
  if (formalSplitCandidates.length > 0) {
    if (isVolumeTable && volumes.length > 0) {
      chosenSplitQuote =
        formalSplitCandidates.find(
          c =>
            (c.total === null || c.total === sumVolTotal) &&
            (c.active === null || c.active === sumVolActive) &&
            (c.volumeCount === null || c.volumeCount === volumes.length)
        ) || formalSplitCandidates[0];
    } else {
      chosenSplitQuote = formalSplitCandidates.find(c => Boolean(c.activeIndexPath)) || formalSplitCandidates[0];
    }
  }

  const splitQuoteMatched = Boolean(chosenSplitQuote && chosenSplitQuote.activeIndexPath);
  const isSplit = isVolumeTable || (rows.length === 0 && splitQuoteMatched);
  const splitMismatchIssues = [];

  let splitMeta;
  let finalTotal = rows.length;
  let finalActive = active;
  let finalSuperseded = superseded;

  if (isSplit) {
    let allVolCountsValid = volumes.length > 0;
    for (let i = 0; i < volumes.length; i++) {
      const v = volumes[i];
      if (!v.hasValidCount) {
        allVolCountsValid = false;
        splitMismatchIssues.push(`分卷表 ${v.volume} 缺少有效的「有效/总条数」计数`);
      } else if (v.active > v.total) {
        allVolCountsValid = false;
        splitMismatchIssues.push(`分卷表 ${v.volume} 有效数（${v.active}）大于总数（${v.total}）`);
      }
    }

    if (formalSplitCandidates.length > 1) {
      const first = formalSplitCandidates[0];
      const hasConflictingQuote = formalSplitCandidates.some(
        c =>
          (c.total !== null && first.total !== null && c.total !== first.total) ||
          (c.active !== null && first.active !== null && c.active !== first.active) ||
          (c.superseded !== null && first.superseded !== null && c.superseded !== first.superseded) ||
          (c.volumeCount !== null && first.volumeCount !== null && c.volumeCount !== first.volumeCount) ||
          (c.activeIndexPath && first.activeIndexPath && c.activeIndexPath !== first.activeIndexPath)
      );
      if (hasConflictingQuote) {
        splitMismatchIssues.push('检测到多条不一致的分卷声明，请核对');
      }
    }

    if (chosenSplitQuote && volumes.length > 0 && allVolCountsValid) {
      if (chosenSplitQuote.total !== null && chosenSplitQuote.total !== sumVolTotal) {
        splitMismatchIssues.push(`分卷声明总计 ${chosenSplitQuote.total} 条与卷表汇总 ${sumVolTotal} 条不一致`);
      }
      if (chosenSplitQuote.active !== null && chosenSplitQuote.active !== sumVolActive) {
        splitMismatchIssues.push(`分卷声明 ACTIVE ${chosenSplitQuote.active} 条与卷表汇总 ${sumVolActive} 条不一致`);
      }
      if (chosenSplitQuote.superseded !== null && chosenSplitQuote.superseded !== sumVolSuperseded) {
        splitMismatchIssues.push(`分卷声明 SUPERSEDED ${chosenSplitQuote.superseded} 条与卷表汇总 ${sumVolSuperseded} 条不一致`);
      }
      if (chosenSplitQuote.volumeCount !== null && chosenSplitQuote.volumeCount !== volumes.length) {
        splitMismatchIssues.push(`分卷声明分 ${chosenSplitQuote.volumeCount} 卷与卷表 ${volumes.length} 卷不一致`);
      }
    } else if (
      chosenSplitQuote &&
      chosenSplitQuote.total !== null &&
      chosenSplitQuote.active !== null &&
      chosenSplitQuote.superseded !== null &&
      chosenSplitQuote.active + chosenSplitQuote.superseded !== chosenSplitQuote.total
    ) {
      splitMismatchIssues.push(
        `分卷声明条数不自洽（ACTIVE ${chosenSplitQuote.active} + SUPERSEDED ${chosenSplitQuote.superseded} ≠ 总计 ${chosenSplitQuote.total}）`
      );
    }

    const useVolumeTotals = volumes.length > 0 && allVolCountsValid;
    const splitTotal = useVolumeTotals
      ? sumVolTotal
      : (chosenSplitQuote && chosenSplitQuote.total !== null ? chosenSplitQuote.total : sumVolTotal);
    const splitActive = useVolumeTotals
      ? sumVolActive
      : (chosenSplitQuote && chosenSplitQuote.active !== null ? chosenSplitQuote.active : sumVolActive);
    const splitSuperseded = useVolumeTotals
      ? sumVolSuperseded
      : (chosenSplitQuote && chosenSplitQuote.superseded !== null
        ? chosenSplitQuote.superseded
        : Math.max(0, splitTotal - splitActive));
    const splitVolumeCount = volumes.length > 0
      ? volumes.length
      : (chosenSplitQuote && chosenSplitQuote.volumeCount !== null ? chosenSplitQuote.volumeCount : 0);
    const boundActiveIndexPath =
      (chosenSplitQuote && chosenSplitQuote.activeIndexPath) ||
      (isVolumeTable ? standaloneActiveIndexPath : '');

    splitMeta = {
      isSplit: true,
      total: splitTotal,
      active: splitActive,
      superseded: splitSuperseded,
      volumeCount: splitVolumeCount,
      activeIndexPath: boundActiveIndexPath,
      archivedQuotePath,
      archivedQuoteKind,
      supersededArchivePath,
      fullArchivePath,
      hasMismatch: splitMismatchIssues.length > 0,
      mismatchIssues: splitMismatchIssues,
      volumes,
    };
    finalTotal = splitTotal;
    finalActive = splitActive;
    finalSuperseded = splitSuperseded;
  } else {
    splitMeta = {
      isSplit: false,
      total: 0,
      active: 0,
      superseded: 0,
      volumeCount: 0,
      activeIndexPath: '',
      archivedQuotePath,
      archivedQuoteKind,
      supersededArchivePath,
      fullArchivePath,
      hasMismatch: false,
      mismatchIssues: [],
      volumes: [],
    };
  }

  return {
    exists:
      /##\s*3\.5\s*决策登记表/.test(cleanText) ||
      (sec35.length > 0 && (table.headers.length > 0 || isSplit || Boolean(archivedQuotePath))),
    total: finalTotal,
    active: finalActive,
    superseded: finalSuperseded,
    templateCount,
    duplicateIds,
    brokenSuperseded,
    chainIssues,
    hasSplitTable: table.hasSplitTable,
    splitRows: table.splitRows,
    split: splitMeta,
    rows,
  };
}

function parseTldrAndBlockers(cleanText) {
  const topBlock = cleanText.split(/\n##\s+1\./)[0] || '';
  const tldrLines = topBlock
    .split('\n')
    .filter(l => /^>\s*-\s*/.test(l.trim()))
    .map(l => l.trim().replace(/^>\s*-\s*/, '').replace(/\*\*/g, '').trim());

  let hasBlocker = false;
  let blockerText = '';

  for (let i = 0; i < tldrLines.length; i++) {
    const bm = tldrLines[i].match(/^(?:当前)?阻塞\s*[:：]\s*(.*)$/);
    if (bm) {
      if (isSubstantiveBlocker(bm[1])) {
        hasBlocker = true;
        blockerText = bm[1].trim();
      }
    }
  }

  if (!hasBlocker) {
    const sec3 = extractSection(cleanText, /^3\.\s*现在在哪|^3\./);
    const sec3Lines = sec3.split('\n');
    let inBlockerBlock = false;
    for (let j = 0; j < sec3Lines.length; j++) {
      const ln = sec3Lines[j];
      if (/^-\s*\*{0,2}阻塞\*{0,2}/.test(ln.trim())) {
        inBlockerBlock = true;
        const inlineM = ln.match(/阻塞[^:：]*[:：]\s*(.+)$/);
        if (inlineM && isSubstantiveBlocker(inlineM[1])) {
          hasBlocker = true;
          blockerText = inlineM[1].replace(/\*\*/g, '').trim();
          break;
        }
        continue;
      }
      if (inBlockerBlock) {
        if (/^-\s+/.test(ln)) {
          inBlockerBlock = false;
          continue;
        }
        const subM = ln.match(/^\s+-\s+(.+)$/);
        if (subM && isSubstantiveBlocker(subM[1])) {
          hasBlocker = true;
          blockerText = subM[1].replace(/\*\*/g, '').trim();
          break;
        }
      }
    }
  }

  const hasTldrHeader = /TL;DR/i.test(topBlock);
  const tldrHasTodo = /【待填|\[TODO\]|<TODO>/i.test(topBlock);

  return {
    lines: tldrLines,
    hasTldrHeader,
    tldrHasTodo,
    hasBlocker,
    blockerText,
  };
}

function parseRootAgents(cleanText) {
  const secProject = extractSection(cleanText, /^当前课题/);
  const project = { name: '', stage: '', nextDep: '', blocker: '', hasBlocker: false };
  const pLines = secProject.split('\n');
  for (let i = 0; i < pLines.length; i++) {
    const ln = pLines[i].replace(/\*\*/g, '').trim();
    const nm = ln.match(/^-\s*课题名称\s*[:：]\s*(.*)$/);
    if (nm) project.name = nm[1].trim();
    const sm = ln.match(/^-\s*当前阶段\s*[:：]\s*(.*)$/);
    if (sm) project.stage = sm[1].trim();
    const dm = ln.match(/^-\s*下一步依赖\s*[:：]\s*(.*)$/);
    if (dm) project.nextDep = dm[1].trim();
    const bm = ln.match(/^-\s*(?:跨线)?阻塞\s*[:：]\s*(.*)$/);
    if (bm) {
      project.blocker = bm[1].trim();
      project.hasBlocker = isSubstantiveBlocker(bm[1]);
    }
  }

  const secLines = extractSection(cleanText, /^线目录索引/);
  const tbl = parseMarkdownTable(secLines);
  const allLines = tbl.rows.map(r => {
    const name = (r[0] || '').replace(/\*\*/g, '').trim();
    const dir = extractLinkOrPath(r[1] || '').path;
    const agents = extractLinkOrPath(r[2] || '');
    const status = extractLinkOrPath(r[3] || '');
    const cards = extractLinkOrPath(r[4] || '');
    const note = (r[5] || '').trim();
    const isPlaceholder =
      isPlaceholderText(name) ||
      isPlaceholderText(dir) ||
      isPlaceholderText(agents.path) ||
      isPlaceholderText(note);
    return {
      name,
      dir,
      agentsPath: agents.path,
      statusPath: status.path,
      cardsPath: cards.path,
      note,
      isPlaceholder,
    };
  });
  const realLines = allLines.filter(l => !l.isPlaceholder && Boolean(l.agentsPath));

  return {
    project,
    secProject,
    allLines,
    lines: realLines,
    templateCount: allLines.length - realLines.length,
    hasSplitTable: tbl.hasSplitTable,
    splitRows: tbl.splitRows,
  };
}

function parseCardIndex(cleanText) {
  const secList = extractSection(cleanText, /^任务卡清单/);
  const tbl = parseMarkdownTable(secList || cleanText);
  const normHeaders = tbl.headers.map(h => h.replace(/[*`\s]/g, ''));
  const findCol = (re, fallback) => {
    const idx = normHeaders.findIndex(h => re.test(h));
    return idx !== -1 ? idx : fallback;
  };
  const idIdx = findCol(/^编号$|^ID$/i, 0);
  const titleIdx = findCol(/任务名|标题|名称/, 1);
  const statusIdx = findCol(/状态/, 2);
  const depIdx = findCol(/依赖/, 3);
  const carrierIdx = normHeaders.findIndex(h => /运行载体|载体/.test(h));
  const fileIdx = findCol(/文件|路径|链接|原生任务卡/, carrierIdx !== -1 ? Math.max(4, tbl.headers.length - 1) : 4);

  const allCards = [];
  let foldedSummary = null;

  for (let i = 0; i < tbl.rows.length; i++) {
    const r = tbl.rows[i];
    const id = (r[idIdx] || '').replace(/[`*]/g, '').trim();
    const title = (r[titleIdx] || '').replace(/\*\*/g, '').trim();
    const status = (r[statusIdx] || '').trim();
    const dep = (r[depIdx] || '').trim();
    const fileCell = r[fileIdx] || '';
    const fileInfo = extractLinkOrPath(fileCell);

    const isCardId = /^T\d+[a-z]?$/i.test(id);
    const isFoldedRow =
      !isPlaceholderText(title) &&
      (id === '归档汇总' ||
        (!isCardId && /已归档/.test(status)) ||
        (!isCardId && /(?:归档汇总|折叠汇总)/.test(id + ' ' + title)));

    if (isFoldedRow) {
      const count = extractFoldedCount(title + ' ' + id + ' ' + status);
      const path = extractValidMdPath(fileCell) || (isValidMdPath(fileInfo.path) ? fileInfo.path : '');
      const label = title || id;
      if (!foldedSummary) {
        foldedSummary = { count, path, label };
      } else {
        foldedSummary.count += count;
        if (!foldedSummary.path && path) foldedSummary.path = path;
      }
      continue;
    }

    const bucket = classifyStatus(status, false);
    const isPlaceholder =
      isPlaceholderText(title) ||
      /^T[xyz]$/i.test(id);
    const rawCarrier = carrierIdx !== -1 ? stripOuterMarkdown(r[carrierIdx] || '') : '';
    const hasCarrierVal = Boolean(rawCarrier) && !EMPTY_CELL_VALUES.has(rawCarrier.toLowerCase()) && !isPlaceholderText(rawCarrier);
    const carrier = hasCarrierVal ? rawCarrier : '';
    const carrierValid = !hasCarrierVal || VALID_CARRIERS.has(carrier);

    allCards.push({
      id,
      title,
      status,
      bucket,
      dep,
      carrier,
      carrierValid,
      fileLabel: fileInfo.label,
      filePath: fileInfo.path,
      isPlaceholder,
    });
  }

  const realCards = allCards.filter(c => !c.isPlaceholder);
  const hasCarrier = realCards.some(c => Boolean(c.carrier));
  const invalidCarriers = realCards
    .filter(c => c.carrier && !c.carrierValid)
    .map(c => ({ id: c.id, value: c.carrier }));
  const carrierCounts = { 本地: 0, 云端沙箱: 0, 双端: 0, invalid: 0 };
  for (let i = 0; i < realCards.length; i++) {
    const c = realCards[i];
    if (!c.carrier) continue;
    if (c.carrierValid && Object.prototype.hasOwnProperty.call(carrierCounts, c.carrier)) carrierCounts[c.carrier] += 1;
    else carrierCounts.invalid += 1;
  }

  return {
    headers: tbl.headers,
    hasCarrierColumn: carrierIdx !== -1,
    hasCarrier,
    carrierCounts,
    invalidCarriers,
    allCards,
    cards: realCards,
    foldedSummary,
    templateCount: allCards.length - realCards.length,
    hasSplitTable: tbl.hasSplitTable,
    splitRows: tbl.splitRows,
  };
}

export function analyzeOverview(name, text, sizeBytes) {
  const raw = String(text || '');
  const noFences = stripFencesOnly(raw);
  const clean = stripFencesAndComments(raw);
  const docType = classifyDocType(name, clean);
  const bytes = typeof sizeBytes === 'number' && Number.isFinite(sizeBytes)
    ? sizeBytes
    : new TextEncoder().encode(raw).length;

  const todoMatches = clean.match(/【待填[^】]*】/g) || [];
  const todos = todoMatches.length;
  const checks = [];
  const addCheck = (code, title, status, detail) => {
    checks.push({ code, title, status, detail });
  };

  let stats = null;
  let foldedSummary = null;
  let decisions = null;
  let tldr = null;
  let lines = [];
  let project = null;
  let cards = [];
  let scopeAnchor = '';
  let scopeAnchorIssues = [];
  let hasCarrier = false;
  let carrierCounts = null;
  let invalidCarriers = [];

  if (docType === 'agents') {
    const anchorInfo = extractScopeAnchorDetailed(clean);
    scopeAnchor = anchorInfo.anchor;
    scopeAnchorIssues = anchorInfo.issues;
    tldr = parseTldrAndBlockers(clean);
    const boardParsed = parseBoardSection(clean);
    foldedSummary = boardParsed.foldedSummary;
    const realBoardItems = boardParsed.items.filter(it => !it.isPlaceholder);
    stats = computeCardStats(realBoardItems, foldedSummary ? foldedSummary.count : 0);
    decisions = parseDecisions(clean);

    const h004Ok = tldr.hasTldrHeader && !tldr.tldrHasTodo && tldr.lines.length > 0;
    addCheck(
      'H004',
      'TL;DR 速读区已填写',
      h004Ok ? 'pass' : 'fail',
      h004Ok ? `已填写 ${tldr.lines.length} 条速读要点` : '缺少 TL;DR 或仍含【待填】占位符'
    );

    const hasFoldedSummary = Boolean(foldedSummary);
    const h008Ok = realBoardItems.length > 0 || stats.folded > 0 || hasFoldedSummary;
    const h008Detail = h008Ok
      ? (stats.folded > 0
        ? `共 ${stats.total} 张卡（展开 ${stats.visibleTotal} 张：明确已收口 ${stats.done} / 未收口 ${stats.open}；历史折叠 ${stats.folded} 张，含已收口/作废未细分）`
        : `共 ${stats.total} 张卡，已收口 ${stats.done} 张（${stats.completionPct}%）`)
      : '§4 任务看板为空或仅含示例占位行';
    addCheck(
      'H008',
      '§4 任务看板存在真实条目',
      h008Ok ? 'pass' : 'fail',
      h008Detail
    );

    const splitMismatchIssues = (decisions.split && decisions.split.mismatchIssues) || [];
    const a001Detail = decisions.exists
      ? (decisions.split && decisions.split.isSplit
        ? (splitMismatchIssues.length > 0
          ? `已按卷迁出：按卷表复算共 ${decisions.total} 条（ACTIVE ${decisions.active} / SUPERSEDED ${decisions.superseded}，分 ${decisions.split.volumeCount} 卷；与分卷声明不一致，请核对）`
          : `已按卷迁出：共 ${decisions.total} 条（ACTIVE ${decisions.active} / SUPERSEDED ${decisions.superseded}，分 ${decisions.split.volumeCount} 卷）`)
        : (decisions.total > 0
          ? `共 ${decisions.total} 条（ACTIVE ${decisions.active} / SUPERSEDED ${decisions.superseded}）`
          : (decisions.split && decisions.split.archivedQuotePath ? `已登记归档指针（${decisions.split.archivedQuotePath}）` : '0 条已登记决策')))
      : '未检测到 §3.5 决策登记表';
    addCheck(
      'A001',
      '§3.5 决策登记表存在',
      decisions.exists ? 'pass' : 'warn',
      a001Detail
    );

    const a003 = buildA003Check('agents', bytes);
    addCheck(a003.code, a003.title, a003.status, a003.detail);

    const a013Ok =
      decisions.duplicateIds.length === 0 &&
      decisions.chainIssues.length === 0 &&
      !decisions.hasSplitTable &&
      splitMismatchIssues.length === 0;
    const a013Parts = [];
    if (decisions.duplicateIds.length > 0) a013Parts.push(`重复 ID：${decisions.duplicateIds.join(', ')}`);
    if (decisions.chainIssues.length > 0) a013Parts.push(...decisions.chainIssues.slice(0, 4));
    if (decisions.hasSplitTable) a013Parts.push(`决策表存在空行分断（另有 ${decisions.splitRows} 行未并入）`);
    if (splitMismatchIssues.length > 0) a013Parts.push(...splitMismatchIssues.slice(0, 4));
    const a013OkDetail = decisions.split && decisions.split.isSplit
      ? `已按卷迁出（共 ${decisions.total} 条，分 ${decisions.split.volumeCount} 卷，详见活跃索引）`
      : (decisions.total > 0 ? `已核验 ${decisions.total} 条决策` : '0 条已登记决策');
    addCheck(
      'A013',
      '§3.5 决策 ID 无重复且取代链自洽',
      a013Ok ? 'pass' : 'warn',
      a013Ok ? a013OkDetail : a013Parts.join('；')
    );

    addCheck(
      'A014',
      '剩余【待填】占位符巡检',
      todos === 0 ? 'pass' : 'warn',
      todos === 0 ? '0 处未填占位符' : `发现 ${todos} 处【待填】占位符`
    );

    if (scopeAnchorIssues.length > 0) {
      addCheck('ANCHOR', '路径锚点唯一性', 'warn', scopeAnchorIssues[0]);
    }
  } else if (docType === 'root_agents') {
    const anchorInfo = extractScopeAnchorDetailed(clean);
    scopeAnchor = anchorInfo.anchor;
    scopeAnchorIssues = anchorInfo.issues;
    const rootParsed = parseRootAgents(clean);
    project = rootParsed.project;
    lines = rootParsed.lines;

    const h004Ok = rootParsed.secProject.length > 0 && !isPlaceholderText(rootParsed.secProject) && Boolean(project.name);
    addCheck(
      'H004',
      '当前课题概况已填写',
      h004Ok ? 'pass' : 'fail',
      h004Ok ? `课题：${project.name}` : '缺少「## 当前课题」或仍含【待填】占位符'
    );

    const h008Ok = lines.length > 0;
    addCheck(
      'H008',
      '线目录索引非空',
      h008Ok ? 'pass' : 'fail',
      h008Ok ? `已登记 ${lines.length} 条研究/工程线` : '线目录索引为空或仅含占位示例行'
    );

    const a003 = buildA003Check('root_agents', bytes);
    addCheck(a003.code, a003.title, a003.status, a003.detail);

    addCheck(
      'A014',
      '剩余【待填】占位符巡检',
      todos === 0 ? 'pass' : 'warn',
      todos === 0 ? '0 处未填占位符' : `发现 ${todos} 处【待填】占位符`
    );
    if (scopeAnchorIssues.length > 0) {
      addCheck('ANCHOR', '路径锚点唯一性', 'warn', scopeAnchorIssues[0]);
    }
    if (rootParsed.hasSplitTable) {
      addCheck('TABLE', '线目录索引表完整性', 'warn', `检测到表后存在 ${rootParsed.splitRows} 行未合并表格行，请核对是否被空行截断`);
    }
  } else if (docType === 'card_index') {
    const idxParsed = parseCardIndex(clean);
    cards = idxParsed.cards;
    foldedSummary = idxParsed.foldedSummary;
    hasCarrier = idxParsed.hasCarrier;
    carrierCounts = idxParsed.carrierCounts;
    invalidCarriers = idxParsed.invalidCarriers;
    stats = computeCardStats(cards, foldedSummary ? foldedSummary.count : 0);

    const hasFoldedSummary = Boolean(foldedSummary);
    const h008Ok = cards.length > 0 || stats.folded > 0 || hasFoldedSummary;
    const h008Detail = h008Ok
      ? (stats.folded > 0
        ? `共 ${stats.total} 张卡（展开 ${stats.visibleTotal} 张：明确已收口 ${stats.done} / 未收口 ${stats.open}；历史折叠 ${stats.folded} 张，含已收口/作废未细分）`
        : `共 ${stats.total} 张卡，已收口 ${stats.done} 张，未收口 ${stats.open} 张`)
      : '任务卡清单为空或仅含示例占位行';
    addCheck(
      'H008',
      '任务卡清单存在真实条目',
      h008Ok ? 'pass' : 'fail',
      h008Detail
    );

    const a003 = buildA003Check('card_index', bytes);
    addCheck(a003.code, a003.title, a003.status, a003.detail);

    const hasSyncMarkers = /<!--\s*cards:start\s*-->/.test(noFences) && /<!--\s*cards:end\s*-->/.test(noFences);
    addCheck(
      'SYNC',
      '包含 sync_board cards 同步标记',
      hasSyncMarkers ? 'pass' : 'warn',
      hasSyncMarkers ? '支持 sync_board.py 自动刷新' : '未发现 cards:start/end 同步标记'
    );

    addCheck(
      'A014',
      '剩余【待填】占位符巡检',
      todos === 0 ? 'pass' : 'warn',
      todos === 0 ? '0 处未填占位符' : `发现 ${todos} 处【待填】占位符`
    );
    if (invalidCarriers.length > 0) {
      addCheck(
        'CARRIER',
        '运行载体枚举合法性',
        'warn',
        `发现 ${invalidCarriers.length} 条非法运行载体标注（${invalidCarriers.slice(0, 4).map(x => (x.id ? x.id + '=' : '') + x.value).join('、')}；允许值：本地 / 云端沙箱 / 双端）`
      );
    }
    if (idxParsed.hasSplitTable) {
      addCheck('TABLE', '任务卡清单表完整性', 'warn', `检测到表后存在 ${idxParsed.splitRows} 行未合并表格行，请核对是否被空行截断以免漏计`);
    }
  } else {
    addCheck('DOC', '文档入口识别', 'warn', '当前文件不属于 AGENTS.md / ROOT_AGENTS.md / 任务卡_README.md');
  }

  const summary = {
    pass: checks.filter(c => c.status === 'pass').length,
    warn: checks.filter(c => c.status === 'warn').length,
    fail: checks.filter(c => c.status === 'fail').length,
    total: checks.length,
  };

  const healthLabel = summary.fail > 0
    ? `❌ ${summary.fail} 阻断`
    : (summary.warn > 0 ? `⚠️ ${summary.warn} 提醒` : `✅ ${summary.pass}/${summary.total} 通过`);

  let message = '';
  if (docType === 'agents') {
    const blockNote = tldr && tldr.hasBlocker ? ` · 🚧 有阻塞` : '';
    if (stats.folded > 0) {
      message = `[AGENTS.md] 共 ${stats.total} 张卡（展开 ${stats.visibleTotal} 张：明确已收口 ${stats.done} / 未收口 ${stats.open}；历史折叠 ${stats.folded} 张，含已收口/作废未细分）· 待复核 ${stats.waitingReview}${blockNote} · 体检 ${healthLabel}`;
    } else {
      message = `[AGENTS.md] 任务 ${stats.done}/${stats.total} 已收口 (${stats.completionPct}%) · 未收口 ${stats.open} · 待复核 ${stats.waitingReview}${blockNote} · 体检 ${healthLabel}`;
    }
  } else if (docType === 'root_agents') {
    const blockNote = project && project.hasBlocker ? ` · 🚧 跨线阻塞` : '';
    message = `[ROOT_AGENTS.md] 共 ${lines.length} 条线${blockNote} · 体检 ${healthLabel}`;
  } else if (docType === 'card_index') {
    if (stats.folded > 0) {
      message = `[任务卡_README.md] 共 ${stats.total} 张卡（展开 ${stats.visibleTotal} 张：明确已收口 ${stats.done} / 未收口 ${stats.open}；历史折叠 ${stats.folded} 张，含已收口/作废未细分）· 待复核 ${stats.waitingReview} · 体检 ${healthLabel}`;
    } else {
      message = `[任务卡_README.md] 任务 ${stats.done}/${stats.total} 已收口 (${stats.completionPct}%) · 未收口 ${stats.open} · 待复核 ${stats.waitingReview} · 体检 ${healthLabel}`;
    }
  } else {
    message = `[${docType}] 体检 ${healthLabel}`;
  }

  return {
    docType,
    bytes,
    todos,
    scopeAnchor,
    scopeAnchorIssues,
    hasCarrier,
    carrierCounts,
    invalidCarriers,
    stats,
    foldedSummary,
    decisions,
    tldr,
    project,
    lines,
    cards,
    checks,
    summary,
    message,
  };
}

export async function summarizeOverview(args, ctx) {
  if (!args || !args.handle || !ctx || !ctx.artifact) {
    return { message: '未收到有效文件句柄' };
  }
  const [file, info] = await Promise.all([
    ctx.artifact.text(args.handle),
    ctx.artifact.info ? ctx.artifact.info(args.handle) : Promise.resolve({}),
  ]);
  const name = (info && (info.path || info.name)) || '';
  const text = (file && file.text) || '';
  return analyzeOverview(name, text, info && info.size);
}

export async function pingToggleRaw() {
  return { message: '已在多 Agent 总览视图中切换渲染 / 源码模式' };
}
