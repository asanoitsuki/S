(() => {
  'use strict';

  // ===== State =====
  const LS_KEY = 'scoreshare_v1';
  const defaultState = {
    players: ['プレイヤー1', 'プレイヤー2', 'プレイヤー3', 'プレイヤー4'],
    points: { 'プレイヤー1': 0, 'プレイヤー2': 0, 'プレイヤー3': 0, 'プレイヤー4': 0 },
    currentTeams: { a: [], b: [] },
    history: [],
    sessions: [],
    sessionMatchCount: 0,
    sessionActive: false,
    multiplier: 10,
    currentSport: null
  };

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return structuredClone(defaultState);
      return Object.assign(structuredClone(defaultState), JSON.parse(raw));
    } catch { return structuredClone(defaultState); }
  }
  function saveState() { localStorage.setItem(LS_KEY, JSON.stringify(state)); }

  // ===== Navigation =====
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
  }

  // ===== Tabs =====
  function switchTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tabId));
  }
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.tab);
      if (btn.dataset.tab === 'history') renderHomeHistory();
      if (btn.dataset.tab === 'members') renderHomeMembers();
    });
  });

  // ===== Home: Member Management =====
  function renderHomeMembers() {
    const list = document.getElementById('members-list');
    if (state.players.length === 0) {
      list.innerHTML = '<li class="empty-state">まだメンバーがいません</li>';
      return;
    }
    list.innerHTML = state.players.map(p => `
      <li>
        <span class="member-name">${escapeHtml(p)}</span>
        <div class="member-actions">
          <button class="edit-btn" data-name="${escapeAttr(p)}" aria-label="名前を変更">
            <svg class="i-16"><use href="#i-edit"/></svg>
          </button>
          <button class="del-btn" data-name="${escapeAttr(p)}" aria-label="削除">
            <svg class="i-18"><use href="#i-trash"/></svg>
          </button>
        </div>
      </li>
    `).join('');
    bindMemberEvents(list, renderHomeMembers);
  }

  function bindMemberEvents(list, refreshFn) {
    list.querySelectorAll('.edit-btn').forEach(b => {
      b.addEventListener('click', () => {
        const oldName = b.dataset.name;
        const newName = prompt(`"${oldName}" の新しい名前:`, oldName);
        if (!newName || !newName.trim() || newName.trim() === oldName) return;
        const trimmed = newName.trim();
        if (state.players.includes(trimmed)) { alert('その名前はすでに使われています'); return; }
        renameMember(oldName, trimmed);
        refreshFn();
      });
    });
    list.querySelectorAll('.del-btn').forEach(b => {
      b.addEventListener('click', () => {
        const name = b.dataset.name;
        if (!confirm(`${name} を削除しますか？`)) return;
        deleteMember(name);
        refreshFn();
      });
    });
  }

  function renameMember(oldName, newName) {
    const idx = state.players.indexOf(oldName);
    if (idx === -1) return;
    state.players[idx] = newName;
    state.points[newName] = state.points[oldName] || 0;
    delete state.points[oldName];
    ['a', 'b'].forEach(side => {
      const ti = state.currentTeams[side].indexOf(oldName);
      if (ti !== -1) state.currentTeams[side][ti] = newName;
    });
    saveState();
  }

  function deleteMember(name) {
    state.players = state.players.filter(p => p !== name);
    delete state.points[name];
    ['a', 'b'].forEach(side => {
      state.currentTeams[side] = state.currentTeams[side].filter(p => p !== name);
    });
    saveState();
  }

  function addMember(input, refreshFn) {
    const name = input.value.trim();
    if (!name) return;
    if (state.players.includes(name)) { alert('同じ名前のメンバーがいます'); return; }
    state.players.push(name);
    state.points[name] = 0;
    input.value = '';
    saveState();
    refreshFn();
  }

  document.getElementById('add-member').addEventListener('click', () =>
    addMember(document.getElementById('new-member'), renderHomeMembers));
  document.getElementById('new-member').addEventListener('keydown', e => {
    if (e.key === 'Enter') addMember(document.getElementById('new-member'), renderHomeMembers);
  });

  // ===== Home: History =====
  const sportLabels  = { bowling: 'ボウリング', darts: 'ダーツ', karaoke: 'カラオケ' };
  const sportIconIds = { bowling: 'i-bowling', darts: 'i-darts', karaoke: 'i-karaoke' };

  function renderHomeHistory() {
    const container = document.getElementById('history-list');
    if (!state.sessions || state.sessions.length === 0) {
      container.innerHTML = '<div class="empty-state">まだ履歴がありません<br>ゲームを終えると記録されます</div>';
      return;
    }
    container.innerHTML = state.sessions.map(s => `
      <div class="history-item">
        <div class="history-top">
          <div class="history-sport">
            <span class="history-sport-icon">
              <svg viewBox="0 0 64 64"><use href="#${sportIconIds[s.sport] || 'i-trophy'}"/></svg>
            </span>
            <span class="history-sport-name">${sportLabels[s.sport] || s.sport}</span>
          </div>
          <div class="history-meta">${s.date}<br>${s.matchCount}試合</div>
        </div>
        <div class="history-ranking">
          ${s.ranking.slice(0, 4).map((r, i) => `
            <div class="h-rank ${i === 0 ? 'h-rank-1st' : ''}">
              <span class="h-rank-num">${i + 1}</span>
              <span class="h-rank-name">${escapeHtml(r.name)}</span>
              <span class="h-rank-change ${r.pts >= 0 ? 'pos' : 'neg'}">${r.pts >= 0 ? '+' : ''}${r.pts}pt</span>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('');
  }

  // ===== Sport Selection =====
  document.querySelectorAll('.sport-item').forEach(btn => {
    btn.addEventListener('click', () => {
      state.currentSport = btn.dataset.sport;
      // ゲーム開始時にポイントをリセット
      state.players.forEach(p => { state.points[p] = 0; });
      state.sessionMatchCount = 0;
      state.sessionActive = true;
      saveState();
      startMatch();
    });
  });

  document.getElementById('back-to-sport').addEventListener('click', () => {
    state.sessionActive = false;
    saveState();
    renderHomeMembers();
    showScreen('screen-sport-select');
  });

  // ===== Team Shuffle =====
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function generateTeams() {
    if (state.players.length < 2) { alert('プレイヤーを2人以上追加してください'); return false; }
    const sh = shuffle(state.players);
    const half = Math.ceil(sh.length / 2);
    state.currentTeams = { a: sh.slice(0, half), b: sh.slice(half) };
    if (state.currentTeams.b.length === 0) state.currentTeams.b = [state.currentTeams.a.pop()];
    saveState();
    return true;
  }

  function startMatch() {
    if (!generateTeams()) return;
    document.getElementById('match-sport-title').textContent = sportLabels[state.currentSport] || '試合';
    document.getElementById('multiplier').value = state.multiplier;
    renderTeams();
    showScreen('screen-match');
  }

  function renderTeams() {
    renderTeamInputs('a', document.getElementById('team-a-inputs'));
    renderTeamInputs('b', document.getElementById('team-b-inputs'));
    updateAverages();
  }

  function renderTeamInputs(side, container) {
    container.innerHTML = state.currentTeams[side].map((name, i) => `
      <div class="player-row">
        <span class="pname">${escapeHtml(name)}</span>
        <input type="number" inputmode="decimal" class="pscore" data-side="${side}" data-idx="${i}" placeholder="スコア" />
      </div>
    `).join('');
    container.querySelectorAll('.pscore').forEach(inp => inp.addEventListener('input', updateAverages));
  }

  function teamAverage(side) {
    const vals = [];
    document.querySelectorAll(`.pscore[data-side="${side}"]`).forEach(i => {
      const v = parseFloat(i.value);
      if (!Number.isNaN(v)) vals.push(v);
    });
    return vals.length === 0 ? null : vals.reduce((a, b) => a + b, 0) / vals.length;
  }

  function updateAverages() {
    const a = teamAverage('a'), b = teamAverage('b');
    document.getElementById('avg-a').textContent = a === null ? '—' : roundDisp(a);
    document.getElementById('avg-b').textContent = b === null ? '—' : roundDisp(b);
  }
  function roundDisp(n) { return Math.round(n * 10) / 10; }

  document.getElementById('shuffle-teams').addEventListener('click', () => {
    if (generateTeams()) renderTeams();
  });

  // ===== Member Panel =====
  const memberPanel = document.getElementById('member-panel');

  function openMemberPanel()  { renderPanelMembers(); memberPanel.classList.add('open'); memberPanel.removeAttribute('aria-hidden'); }
  function closeMemberPanel() { memberPanel.classList.remove('open'); memberPanel.setAttribute('aria-hidden', 'true'); }

  function renderPanelMembers() {
    const list = document.getElementById('panel-members-list');
    list.innerHTML = state.players.length === 0
      ? '<li class="empty-state">まだメンバーがいません</li>'
      : state.players.map(p => `
          <li>
            <span class="member-name">${escapeHtml(p)}</span>
            <div class="member-actions">
              <button class="edit-btn" data-name="${escapeAttr(p)}" aria-label="名前を変更">
                <svg class="i-16"><use href="#i-edit"/></svg>
              </button>
              <button class="del-btn" data-name="${escapeAttr(p)}" aria-label="削除">
                <svg class="i-18"><use href="#i-trash"/></svg>
              </button>
            </div>
          </li>
        `).join('');
    bindMemberEvents(list, renderPanelMembers);
  }

  document.getElementById('open-member-panel').addEventListener('click', openMemberPanel);
  document.getElementById('close-member-panel').addEventListener('click', closeMemberPanel);
  document.getElementById('panel-backdrop').addEventListener('click', closeMemberPanel);
  document.getElementById('panel-apply').addEventListener('click', () => {
    closeMemberPanel();
    if (state.players.length >= 2) { generateTeams(); renderTeams(); }
  });
  document.getElementById('panel-add-member').addEventListener('click', () =>
    addMember(document.getElementById('panel-new-member'), renderPanelMembers));
  document.getElementById('panel-new-member').addEventListener('keydown', e => {
    if (e.key === 'Enter') addMember(document.getElementById('panel-new-member'), renderPanelMembers);
  });

  // ===== Finish Match =====
  // 計算ロジック：
  //   diffPoint = |スコア差| × 倍率
  //   勝ちチーム全体が +diffPoint を均等分配
  //   負けチーム全体が -diffPoint を均等分配
  //   → 例：3人戦 差10 倍率10 → diffPoint=100
  //         1人勝ち: +100  2人負け: -50ずつ  合計=0
  document.getElementById('finish-match').addEventListener('click', () => {
    const scoresA = collectScores('a');
    const scoresB = collectScores('b');
    if (scoresA.length === 0 || scoresB.length === 0) {
      alert('各チーム最低1人のスコアを入力してください');
      return;
    }
    const sa = scoresA.reduce((a, b) => a + b, 0) / scoresA.length;
    const sb = scoresB.reduce((a, b) => a + b, 0) / scoresB.length;
    const mult = parseFloat(document.getElementById('multiplier').value) || 10;
    state.multiplier = mult;

    const teamA = state.currentTeams.a;
    const teamB = state.currentTeams.b;
    const diffScore = sa - sb;

    const gains = {};
    state.players.forEach(p => gains[p] = 0);

    if (diffScore !== 0 && teamA.length > 0 && teamB.length > 0) {
      const winners = diffScore > 0 ? teamA : teamB;
      const losers  = diffScore > 0 ? teamB : teamA;
      const absDiff = Math.abs(diffScore);

      // 勝ち総額 = 負け総額 = diffPoint（人数補正なし）
      const diffPoint = absDiff * mult;
      const winShare  = diffPoint / winners.length;
      const loseShare = diffPoint / losers.length;

      const winGains  = winners.map(() => Math.round(winShare));
      const loseGains = losers.map(() => -Math.round(loseShare));

      // ゼロサム調整：丸め誤差を最後の勝者で吸収
      const total = winGains.reduce((a, b) => a + b, 0) + loseGains.reduce((a, b) => a + b, 0);
      if (total !== 0 && winGains.length > 0) winGains[winGains.length - 1] -= total;

      winners.forEach((p, i) => { gains[p] = (gains[p] || 0) + winGains[i]; });
      losers.forEach((p, i)  => { gains[p] = (gains[p] || 0) + loseGains[i]; });
    }

    state.players.forEach(p => {
      if (!(p in state.points)) state.points[p] = 0;
      state.points[p] += gains[p] || 0;
    });
    state.sessionMatchCount = (state.sessionMatchCount || 0) + 1;
    state.history.push({ sport: state.currentSport, teamA: teamA.slice(), teamB: teamB.slice(), avgA: sa, avgB: sb, gains: { ...gains }, ts: Date.now() });
    saveState();
    showResult(gains, sa, sb);
  });

  // ===== Result Screen =====
  function showResult(gains, avgA, avgB) {
    const winnerEl  = document.getElementById('result-winner');
    const summaryEl = document.getElementById('result-summary');
    if (avgA > avgB) {
      winnerEl.textContent  = 'チーム A の勝利';
      summaryEl.textContent = `平均 ${roundDisp(avgA)} vs ${roundDisp(avgB)} · 差 ${roundDisp(avgA - avgB)}`;
    } else if (avgB > avgA) {
      winnerEl.textContent  = 'チーム B の勝利';
      summaryEl.textContent = `平均 ${roundDisp(avgB)} vs ${roundDisp(avgA)} · 差 ${roundDisp(avgB - avgA)}`;
    } else {
      winnerEl.textContent  = '引き分け';
      summaryEl.textContent = `平均 ${roundDisp(avgA)} vs ${roundDisp(avgB)}`;
    }

    document.getElementById('result-gains').innerHTML = state.players.map(p => {
      const g = gains[p] || 0;
      let cls = 'gain-zero', sign = '±';
      if (g > 0) { cls = 'gain-positive'; sign = '+'; }
      else if (g < 0) { cls = 'gain-negative'; sign = '−'; }
      return `<li><span>${escapeHtml(p)}</span><span class="gain-pts ${cls}">${sign}${Math.abs(g)}<small>pt</small></span></li>`;
    }).join('');

    // 現在の合計 = このゲーム内での累積（ゲーム開始時に0リセット済み）
    const sorted = state.players.slice().sort((a, b) => (state.points[b] || 0) - (state.points[a] || 0));
    document.getElementById('result-totals').innerHTML = sorted.map(p =>
      `<li><span>${escapeHtml(p)}</span><span class="total-pts">${state.points[p] || 0}<small>pt</small></span></li>`
    ).join('');

    showScreen('screen-result');
  }

  document.getElementById('next-match').addEventListener('click', startMatch);

  document.getElementById('end-game').addEventListener('click', () => {
    // ゲーム終了時にセッションを保存
    // ポイントはゲーム開始時に0リセット済みなので最終値 = このゲームの獲得ポイント
    const session = {
      id: Date.now(),
      sport: state.currentSport,
      date: new Date().toLocaleDateString('ja-JP', { month: 'long', day: 'numeric' }),
      matchCount: state.sessionMatchCount || 0,
      ranking: state.players
        .map(p => ({ name: p, pts: state.points[p] || 0 }))
        .sort((a, b) => b.pts - a.pts)
    };
    if (!state.sessions) state.sessions = [];
    state.sessions.unshift(session);
    state.sessionActive = false;
    saveState();
    renderHomeMembers();
    renderHomeHistory();
    switchTab('history');
    showScreen('screen-sport-select');
  });

  // ===== Utilities =====
  function collectScores(side) {
    const vals = [];
    document.querySelectorAll(`.pscore[data-side="${side}"]`).forEach(i => {
      const v = parseFloat(i.value);
      if (!Number.isNaN(v)) vals.push(v);
    });
    return vals;
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function escapeAttr(s) { return escapeHtml(s); }

  // ===== Init =====
  state.players.forEach(p => { if (!(p in state.points)) state.points[p] = 0; });
  if (!state.sessions) state.sessions = [];
  saveState();
  renderHomeMembers();
  showScreen('screen-sport-select');
})();
