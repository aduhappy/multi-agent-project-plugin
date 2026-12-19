// Sandboxed read-only overview & health analysis for Multi-Agent Workbench.
// Self-contained ES module: zero external dependencies, zero network access, read-only parsing.

const EMPTY_CELL_VALUES = new Set(['', '-', '--', '—', '–', '无', 'none', 'nil', 'n/a', 'na']);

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

function computeCardStats(items) {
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
  const total = items.length;
  const done = byStatus.done;
  const archived = byStatus.archived;
  const open = total - done - archived;
  const completionPct = total > 0 ? Math.round((done / total) * 100) : 0;
  return {
    total,
    done,
    open,
    archived,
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

function parseBoardItems(cleanText) {
  const sec4 = extractSection(cleanText, /^4\.\s*下一步任务看板|^4\./);
  const scope = sec4 || '';
  const lines = scope.match(/^- \[[ xX]\]\s+.+$/gm) || [];
  return lines.map(ln => {
    const checked = /^- \[[xX]\]/.test(ln);
    const body = ln.replace(/^- \[[ xX]\]\s+/, '').trim();
    const heading = body.match(/^\*\*.*?\*\*\s*(?=——)/);
    const sep = heading ? heading[0].length : body.lastIndexOf('——');
    const titlePart = (sep < 0 ? body : body.slice(0, sep)).replace(/\*\*/g, '').trim();
    const status = sep < 0 ? '' : body.slice(sep + 2).replace(/\*\*/g, '').trim();
    const statusText = status || (checked ? '✅已收口' : '⬜可派');
    const idMatch = titlePart.match(/\b(T\d+[a-z]?)\b/i);
    const bucket = classifyStatus(statusText, checked);
    return {
      id: idMatch ? idMatch[1] : '',
      title: titlePart,
      status: statusText,
      bucket,
      checked,
      isPlaceholder: isPlaceholderText(ln) || /\bT[xyz]\b/i.test(titlePart),
    };
  });
}

function parseDecisions(cleanText) {
  const sec35 = extractSection(cleanText, /^3\.5\s*决策登记表|^3\.5\b/);
  const table = parseMarkdownTable(sec35);
  const headers = table.headers.map(h => h.replace(/[*`\s]/g, ''));

  const findCol = (re, fallback) => {
    const idx = headers.findIndex(h => re.test(h));
    return idx !== -1 ? idx : fallback;
  };
  const idIdx = findCol(/^ID$/i, 0);
  const statusIdx = findCol(/状态/, 1);
  const titleIdx = findCol(/^决策/, 2);
  const valIdx = findCol(/取值|口径/, 3);
  const reasonIdx = findCol(/理由/, 4);
  const dateIdx = findCol(/日期/, 5);
  const replacesIdx = headers.findIndex(h => /取代了谁/.test(h));
  const replacedByIdx = headers.findIndex(h => /被谁取代/.test(h));

  const seen = new Set();
  const duplicateIds = [];
  const brokenSuperseded = [];
  const chainIssues = [];
  const byId = new Map();
  let active = 0;
  let superseded = 0;
  let templateCount = 0;
  const rows = [];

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

  return {
    exists: /##\s*3\.5\s*决策登记表/.test(cleanText) || (sec35.length > 0 && table.headers.length > 0),
    total: rows.length,
    active,
    superseded,
    templateCount,
    duplicateIds,
    brokenSuperseded,
    chainIssues,
    hasSplitTable: table.hasSplitTable,
    splitRows: table.splitRows,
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
  const allCards = tbl.rows.map(r => {
    const id = (r[0] || '').replace(/[`*]/g, '').trim();
    const title = (r[1] || '').replace(/\*\*/g, '').trim();
    const status = (r[2] || '').trim();
    const dep = (r[3] || '').trim();
    const fileInfo = extractLinkOrPath(r[4] || '');
    const bucket = classifyStatus(status, false);
    const isPlaceholder =
      isPlaceholderText(title) ||
      /^T[xyz]$/i.test(id);
    return {
      id,
      title,
      status,
      bucket,
      dep,
      fileLabel: fileInfo.label,
      filePath: fileInfo.path,
      isPlaceholder,
    };
  });
  const realCards = allCards.filter(c => !c.isPlaceholder);
  return {
    headers: tbl.headers,
    allCards,
    cards: realCards,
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
  let decisions = null;
  let tldr = null;
  let lines = [];
  let project = null;
  let cards = [];

  if (docType === 'agents') {
    tldr = parseTldrAndBlockers(clean);
    const allBoardItems = parseBoardItems(clean);
    const realBoardItems = allBoardItems.filter(it => !it.isPlaceholder);
    stats = computeCardStats(realBoardItems);
    decisions = parseDecisions(clean);

    const h004Ok = tldr.hasTldrHeader && !tldr.tldrHasTodo && tldr.lines.length > 0;
    addCheck(
      'H004',
      'TL;DR 速读区已填写',
      h004Ok ? 'pass' : 'fail',
      h004Ok ? `已填写 ${tldr.lines.length} 条速读要点` : '缺少 TL;DR 或仍含【待填】占位符'
    );

    const h008Ok = realBoardItems.length > 0;
    addCheck(
      'H008',
      '§4 任务看板存在真实条目',
      h008Ok ? 'pass' : 'fail',
      h008Ok
        ? `共 ${stats.total} 张卡，已收口 ${stats.done} 张（${stats.completionPct}%）`
        : '§4 任务看板为空或仅含示例占位行'
    );

    addCheck(
      'A001',
      '§3.5 决策登记表存在',
      decisions.exists ? 'pass' : 'warn',
      decisions.exists
        ? (decisions.total > 0
          ? `共 ${decisions.total} 条（ACTIVE ${decisions.active} / SUPERSEDED ${decisions.superseded}）`
          : '0 条已登记决策')
        : '未检测到 §3.5 决策登记表'
    );

    const kb = (bytes / 1024).toFixed(1);
    addCheck(
      'A003',
      '入口体积 ≤ 25 KB',
      bytes <= 25 * 1024 ? 'pass' : 'warn',
      `当前 ${kb} KB（上限 25 KB）`
    );

    const a013Ok = decisions.duplicateIds.length === 0 && decisions.chainIssues.length === 0 && !decisions.hasSplitTable;
    const a013Parts = [];
    if (decisions.duplicateIds.length > 0) a013Parts.push(`重复 ID：${decisions.duplicateIds.join(', ')}`);
    if (decisions.chainIssues.length > 0) a013Parts.push(...decisions.chainIssues.slice(0, 4));
    if (decisions.hasSplitTable) a013Parts.push(`决策表存在空行分断（另有 ${decisions.splitRows} 行未并入）`);
    addCheck(
      'A013',
      '§3.5 决策 ID 无重复且取代链自洽',
      a013Ok ? 'pass' : 'warn',
      a013Ok
        ? (decisions.total > 0 ? `已核验 ${decisions.total} 条决策` : '0 条已登记决策')
        : a013Parts.join('；')
    );

    addCheck(
      'A014',
      '剩余【待填】占位符巡检',
      todos === 0 ? 'pass' : 'warn',
      todos === 0 ? '0 处未填占位符' : `发现 ${todos} 处【待填】占位符`
    );
  } else if (docType === 'root_agents') {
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

    const kb = (bytes / 1024).toFixed(1);
    addCheck(
      'A003',
      '根索引体积 ≤ 25 KB',
      bytes <= 25 * 1024 ? 'pass' : 'warn',
      `当前 ${kb} KB（上限 25 KB）`
    );

    addCheck(
      'A014',
      '剩余【待填】占位符巡检',
      todos === 0 ? 'pass' : 'warn',
      todos === 0 ? '0 处未填占位符' : `发现 ${todos} 处【待填】占位符`
    );
    if (rootParsed.hasSplitTable) {
      addCheck('TABLE', '线目录索引表完整性', 'warn', `检测到表后存在 ${rootParsed.splitRows} 行未合并表格行，请核对是否被空行截断`);
    }
  } else if (docType === 'card_index') {
    const idxParsed = parseCardIndex(clean);
    cards = idxParsed.cards;
    stats = computeCardStats(cards);

    const h008Ok = cards.length > 0;
    addCheck(
      'H008',
      '任务卡清单存在真实条目',
      h008Ok ? 'pass' : 'fail',
      h008Ok
        ? `共 ${stats.total} 张卡，已收口 ${stats.done} 张，未收口 ${stats.open} 张`
        : '任务卡清单为空或仅含示例占位行'
    );

    const kb = (bytes / 1024).toFixed(1);
    addCheck(
      'A003',
      '任务卡索引体积 ≤ 15 KB',
      bytes <= 15 * 1024 ? 'pass' : 'warn',
      `当前 ${kb} KB（上限 15 KB）`
    );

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
    message = `[AGENTS.md] 任务 ${stats.done}/${stats.total} 已收口 (${stats.completionPct}%) · 未收口 ${stats.open} · 待复核 ${stats.waitingReview}${blockNote} · 体检 ${healthLabel}`;
  } else if (docType === 'root_agents') {
    const blockNote = project && project.hasBlocker ? ` · 🚧 跨线阻塞` : '';
    message = `[ROOT_AGENTS.md] 共 ${lines.length} 条线${blockNote} · 体检 ${healthLabel}`;
  } else if (docType === 'card_index') {
    message = `[任务卡_README.md] 任务 ${stats.done}/${stats.total} 已收口 (${stats.completionPct}%) · 未收口 ${stats.open} · 待复核 ${stats.waitingReview} · 体检 ${healthLabel}`;
  } else {
    message = `[${docType}] 体检 ${healthLabel}`;
  }

  return {
    docType,
    bytes,
    todos,
    stats,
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
