// Sandboxed functions for Multi-Agent Workbench (pro.mira/functions.js).
// Zero external dependencies, zero network access, read-only document analysis.

const FAMILY_RULES = [
  ['Cognition', ['cognition', 'swe-2', 'swe2', 'devin']],
  ['DeepSeek', ['deepseek']],
  ['Google', ['google', 'gemini', 'antigravity']],
  ['OpenAI', ['openai', 'codex', 'gpt-', 'gpt4', 'gpt5', 'gpt6', 'o1-', 'o3-', 'o4-']],
  ['Anthropic', ['anthropic', 'claude']],
  ['GLM', ['glm', 'zhipu', '智谱', 'zcode']],
  ['Moonshot', ['kimi', 'moonshot']],
  ['Alibaba', ['qwen', '通义', 'alibaba']],
  ['xAI', ['grok', 'xai']],
  ['MiniMax', ['minimax']],
  ['Xiaomi', ['mimo', 'xiaomi']],
  ['Mistral', ['mistral', 'mixtral']],
  ['Meta', ['llama', 'meta-llama']],
  ['Cohere', ['cohere', 'command-r']],
];

const UNKNOWN_TOKENS = new Set([
  'unknown', 'unk', '未知', 'tbd', 'none', 'null', 'n/a', 'na', '?'
]);

const PLACEHOLDER_TOKENS = new Set([
  '待填', '空', '-', '--', ''
]);

const NON_REVIEW_MARKERS = [
  '⬜', '⏳', '🔵', '✅', '⛔', '🗄️', '🟠',
  '可派', '执行中', '待收口', '已收口', '退回', '作废', '待裁定'
];

function stripFencesAndComments(text) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;
  let inComment = false;
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (!inComment) {
      const m = line.match(/^\s*(`{3,}|~{3,})/);
      if (m) {
        if (!inFence) {
          inFence = true;
          fenceChar = m[1][0];
          fenceLen = m[1].length;
          out.push('');
          continue;
        } else if (m[1][0] === fenceChar && m[1].length >= fenceLen && /^\s*(`+|~+)\s*$/.test(line)) {
          inFence = false;
          out.push('');
          continue;
        }
      }
      if (inFence) {
        out.push('');
        continue;
      }
    }
    let clean = '';
    let pos = 0;
    while (pos < line.length) {
      if (inComment) {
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
          clean += line.slice(pos, start);
          inComment = true;
          pos = start + 4;
        }
      }
    }
    out.push(clean);
  }
  return out.join('\n');
}

function detectFamilies(rawText) {
  const text = String(rawText || '').trim();
  const families = new Set();
  let hasUnknown = false;
  if (!text) return { families: [], hasUnknown: false };

  const famMatch = text.match(/家族\s*[:：]?\s*(?:【([^】]+)】|\[([^\]]+)\]|([^\s｜|；;，,）)]+))/);
  const target = famMatch ? (famMatch[1] || famMatch[2] || famMatch[3] || '') : text;
  const tokens = target.split(/[+/／、,，|｜&\s]+/).map(s => s.trim()).filter(Boolean);

  for (const tok of tokens) {
    const low = tok.toLowerCase();
    if (PLACEHOLDER_TOKENS.has(low)) {
      continue;
    }
    if (UNKNOWN_TOKENS.has(low)) {
      hasUnknown = true;
      continue;
    }
    for (const [fam, keys] of FAMILY_RULES) {
      if (keys.some(k => low.includes(k))) {
        families.add(fam);
      }
    }
  }
  if (families.size === 0) {
    const lowFull = text.toLowerCase();
    for (const [fam, keys] of FAMILY_RULES) {
      if (keys.some(k => lowFull.includes(k))) families.add(fam);
    }
    if (/\bunknown\b/i.test(text) || /家族[：:\s【\[]*未知/i.test(text)) {
      hasUnknown = true;
    }
  }
  return { families: Array.from(families), hasUnknown };
}

function classifyDocType(name, text) {
  const base = String(name || '').split(/[\\/]/).pop() || '';
  if (/^ROOT_AGENTS\.md$/i.test(base) || /Scope\s*[:：]\s*index/i.test(text)) return 'root_agents';
  if (/^AGENTS\.md$/i.test(base)) return 'agents';
  if (/^STATUS\.md$/i.test(base)) return 'status';
  if (/^任务卡_README\.md$/i.test(base)) return 'card_index';
  if (/^T\d+.*\.md$/i.test(base) || /^#{1,2}\s*T\d+/m.test(text)) return 'task_card';
  if (/##\s*进度回写/.test(text)) return 'task_card';
  if (/##\s*3\.5\s*决策登记表/.test(text)) return 'agents';
  return 'unknown';
}

function parseCardGate(rawText) {
  const clean = stripFencesAndComments(rawText);
  const lines = clean.split('\n');
  const progressHeaders = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(#{2,6})\s+进度回写/);
    if (m) progressHeaders.push({ idx: i, level: m[1].length });
  }

  let statusLine = '';
  let execLine = '';
  let revLine = '';
  let sectionError = '';

  if (progressHeaders.length === 0) {
    sectionError = '缺少「## 进度回写」章节';
  } else if (progressHeaders.length > 1) {
    sectionError = `存在 ${progressHeaders.length} 个重复「进度回写」标题（二义阻断）`;
  } else {
    const start = progressHeaders[0].idx + 1;
    const lvl = progressHeaders[0].level;
    for (let i = start; i < lines.length; i++) {
      const hm = lines[i].match(/^(#{1,6})\s+/);
      if (hm && hm[1].length <= lvl) break;
      const sm = lines[i].match(/^-\s*状态\s*[:：][ \t]*(.*)$/);
      if (sm) statusLine = sm[1].trim();
      const em = lines[i].match(/^-\s*执行方\s*[:：][ \t]*(.*)$/);
      if (em) execLine = em[1].trim();
      const rm = lines[i].match(/^-\s*复核方\s*[:：][ \t]*(.*)$/);
      if (rm) revLine = rm[1].trim();
    }
  }

  const execInfo = detectFamilies(execLine);
  const revInfo = detectFamilies(revLine);
  const overlap = execInfo.families.filter(f => revInfo.families.includes(f));
  const hasExecPrompt = /^##\s*📋\s*执行方/m.test(clean);
  const hasRevPrompt = /^##\s*📋\s*独立复核/m.test(clean);
  const isWaitingReview = statusLine.includes('🟡') && statusLine.includes('待复核') &&
    !NON_REVIEW_MARKERS.some(mk => statusLine.includes(mk));

  const issues = [];
  if (sectionError) issues.push(sectionError);
  if (!statusLine) issues.push('未找到顶格「- 状态：」行');
  if (execInfo.hasUnknown) issues.push('执行方家族包含 UNKNOWN/未知（硬阻断）');
  if (revInfo.hasUnknown) issues.push('复核方家族包含 UNKNOWN/未知（硬阻断）');
  if (overlap.length > 0) issues.push(`跨家族互斥失败：执行方与复核方家族重叠（${overlap.join(' / ')}）`);
  if (isWaitingReview && execInfo.families.length === 0) issues.push('待复核状态但未识别到执行方模型家族');
  if (isWaitingReview && !hasRevPrompt) issues.push('缺少「## 📋 独立复核…」提示词段落');

  const readyForReview = !sectionError && isWaitingReview && execInfo.families.length > 0 && !execInfo.hasUnknown && hasRevPrompt && overlap.length === 0;
  return {
    status: statusLine || '未识别',
    isWaitingReview,
    execFamilies: execInfo.families,
    revFamilies: revInfo.families,
    overlap,
    hasExecPrompt,
    hasRevPrompt,
    readyForReview,
    issues,
  };
}

function runAudit(name, text, sizeBytes) {
  const docType = classifyDocType(name, text);
  const clean = stripFencesAndComments(text);
  const bytes = typeof sizeBytes === 'number' ? sizeBytes : new TextEncoder().encode(text).length;
  const checks = [];
  const addCheck = (code, title, status, detail) => checks.push({ code, title, status, detail });

  const todoMatches = clean.match(/【待填[^】]*】/g) || [];

  if (docType === 'agents' || docType === 'root_agents') {
    const hasTldr = /TL;DR/i.test(clean) && !/【待填/.test((clean.split(/##\s+1\./)[0] || ''));
    addCheck('H004', 'TL;DR 速读区已填写', hasTldr ? 'pass' : 'fail', hasTldr ? '顶部 TL;DR 已填写有效内容' : '缺少 TL;DR 或仍含【待填】占位符');

    const hasDecisionTable = /##\s*3\.5\s*决策登记表/.test(clean);
    addCheck('A001', '§3.5 决策登记表存在', hasDecisionTable ? 'pass' : 'warn', hasDecisionTable ? '已配置唯一决策登记表' : '未检测到 §3.5 决策登记表');

    const kb = (bytes / 1024).toFixed(1);
    addCheck('A003', '入口体积 ≤ 25 KB', bytes <= 25 * 1024 ? 'pass' : 'warn', `当前 ${kb} KB（上限 25 KB）`);

    const boardRows = clean.match(/^- \[[ xX]\]\s+.+$/gm) || [];
    const doneRows = boardRows.filter(r => /^- \[[xX]\]/.test(r));
    addCheck('H008', '§4 任务看板存在真实条目', boardRows.length > 0 ? 'pass' : 'fail', `共 ${boardRows.length} 张卡，已收口 ${doneRows.length} 张`);

    const sec3Match = clean.match(/##\s*3\.\s*现在在哪[\s\S]*?(?=\n##\s+|$)/);
    if (sec3Match) {
      const bullets = sec3Match[0].match(/^- .+/gm) || [];
      addCheck('A008', '§3 累计快照 ≤ 5 条', bullets.length <= 5 ? 'pass' : 'warn', `当前 ${bullets.length} 条`);
    }

    const dIds = [];
    const dDup = new Set();
    const dMatches = clean.matchAll(/^\|\s*(D-\d+)\s*\|/gm);
    for (const m of dMatches) {
      if (dIds.includes(m[1])) dDup.add(m[1]);
      dIds.push(m[1]);
    }
    addCheck('A013', '§3.5 决策 ID 无重复', dDup.size === 0 ? 'pass' : 'warn', dDup.size === 0 ? `已登记 ${dIds.length} 条决策` : `发现重复决策 ID：${Array.from(dDup).join(', ')}`);
    addCheck('A014', '剩余【待填】占位符巡检', todoMatches.length === 0 ? 'pass' : 'warn', todoMatches.length === 0 ? '0 处未填占位符' : `发现 ${todoMatches.length} 处【待填】`);
  } else if (docType === 'status') {
    const hasRealDate = /\b20\d{2}[-/.年]\d{1,2}[-/.月]\d{1,2}/.test(clean);
    const hasDatePlaceholder = /YYYY[-/.]MM[-/.]DD/.test(clean);
    addCheck('H005', 'STATUS 非模板且含真实日期', hasRealDate && !hasDatePlaceholder && clean.trim().length > 50 ? 'pass' : 'fail',
      hasRealDate && !hasDatePlaceholder ? '已填写有效交接日期' : '仍含 YYYY-MM-DD 占位符或缺少真实日期');

    const kb = (bytes / 1024).toFixed(1);
    addCheck('A003', 'STATUS 体积 ≤ 40 KB', bytes <= 40 * 1024 ? 'pass' : 'warn', `当前 ${kb} KB（上限 40 KB）`);

    const blocks = clean.split(/\n(?=##{1,2}\s+)/).filter(b => /^#{2,3}\s+(?:.*(?:Handoff|交接)|20\d{2}|T\d+)/i.test(b.trim()));
    const over800 = blocks.slice(0, 5).filter(b => b.length > 800);
    addCheck('A011', '最近 5 段交接 ≤ 800 字且四节齐', blocks.length > 0 && over800.length === 0 ? 'pass' : 'warn',
      `识别到 ${blocks.length} 段交接，最近 5 段超 800 字：${over800.length} 段`);
    addCheck('A014', '剩余【待填】占位符巡检', todoMatches.length === 0 ? 'pass' : 'warn', todoMatches.length === 0 ? '0 处未填占位符' : `发现 ${todoMatches.length} 处【待填】`);
  } else if (docType === 'task_card') {
    const gate = parseCardGate(text);
    const kb = (bytes / 1024).toFixed(1);
    addCheck('A006', '任务卡体积 ≤ 15 KB', bytes <= 15 * 1024 ? 'pass' : 'warn', `当前 ${kb} KB（上限 15 KB）`);
    addCheck('A005', '派发与复核提示词完备', gate.hasExecPrompt ? 'pass' : 'warn',
      `执行方提示词：${gate.hasExecPrompt ? '有' : '缺'}｜独立复核提示词：${gate.hasRevPrompt ? '有' : '缺'}`);
    addCheck('A017', '跨家族独立复核门控', gate.overlap.length === 0 && !gate.issues.some(x => x.includes('UNKNOWN')) ? 'pass' : 'fail',
      gate.issues.length ? gate.issues.join('；') : `执行方 [${gate.execFamilies.join('+') || '待填'}] vs 复核方 [${gate.revFamilies.join('+') || '待填'}]`);
    addCheck('A014', '剩余【待填】占位符巡检', todoMatches.length === 0 ? 'pass' : 'warn', todoMatches.length === 0 ? '0 处未填占位符' : `发现 ${todoMatches.length} 处【待填】`);
    return { docType, bytes, checks, gate };
  } else if (docType === 'card_index') {
    const kb = (bytes / 1024).toFixed(1);
    addCheck('A003', '任务卡索引体积 ≤ 15 KB', bytes <= 15 * 1024 ? 'pass' : 'warn', `当前 ${kb} KB（上限 15 KB）`);
    const hasMarkers = /<!--\s*cards:start\s*-->/.test(text) && /<!--\s*cards:end\s*-->/.test(text);
    addCheck('SYNC', '包含 sync_board cards 同步标记', hasMarkers ? 'pass' : 'warn', hasMarkers ? '支持 sync_board.py 自动刷新' : '未发现 cards:start/end 标记');
  } else {
    addCheck('DOC', '文档类型识别', 'warn', '未识别为 AGENTS.md / STATUS.md / 任务卡 / 任务卡索引');
  }

  return { docType, bytes, checks, gate: null };
}

export async function auditDocument(args, ctx) {
  if (!args || !args.handle) return { message: '未收到文件句柄' };
  const [file, info] = await Promise.all([
    ctx.artifact.text(args.handle),
    ctx.artifact.info ? ctx.artifact.info(args.handle) : Promise.resolve({}),
  ]);
  const name = (info && (info.name || info.path)) || '';
  const res = runAudit(name, (file && file.text) || '', info && info.size);
  const fails = res.checks.filter(c => c.status === 'fail').length;
  const warns = res.checks.filter(c => c.status === 'warn').length;
  const passes = res.checks.filter(c => c.status === 'pass').length;
  const badge = fails > 0 ? `❌ ${fails} 项阻断` : warns > 0 ? `⚠️ ${warns} 项提醒` : '✅ 全部通过';
  return {
    ...res,
    message: `[${res.docType}] ${badge}（通过 ${passes} · 提醒 ${warns} · 阻断 ${fails}）`,
  };
}

export async function checkReviewGate(args, ctx) {
  if (!args || !args.handle) return { message: '未收到任务卡文件句柄' };
  const file = await ctx.artifact.text(args.handle);
  const gate = parseCardGate((file && file.text) || '');
  let msg = '';
  if (gate.readyForReview) {
    msg = `✅ 放行独立复核｜执行方家族：[${gate.execFamilies.join('+')}]，可安全开新会话做跨家族冷读复核`;
  } else if (gate.overlap.length > 0) {
    msg = `❌ 跨家族互斥阻断：执行方与复核方家族重叠（${gate.overlap.join(' / ')}）`;
  } else if (gate.issues.length > 0) {
    msg = `⚠️ 门控未满足：${gate.issues.slice(0, 2).join('；')}`;
  } else {
    msg = `ℹ️ 当前状态「${gate.status}」（需切换为 🟡待复核 才触发复核派发）`;
  }
  return { gate, message: msg };
}

export async function pingToggleRaw() {
  return { message: '已在多 Agent 视图中切换渲染 / 源码模式' };
}
