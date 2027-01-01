/* ==========================================================================
   js/app.js · Lógica de la Spanish StarCraft League (Vanilla ES6+)
   --------------------------------------------------------------------------
   Solo muestra los jugadores de `config.selectedPlayers` (editables también
   desde el botón "Gestionar jugadores"). Los datos proceden del ladder 1v1
   de ShieldBattery: https://shieldbattery.net/ladder/1v1
   ========================================================================== */

(() => {
  'use strict';

  const { config, races, seasons } = SSL_DATA;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ------------------------ UTILIDADES ------------------------ */
  const loadJson = (key, fallback = null) => {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch { return fallback; }
  };
  const saveJson = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sin almacenamiento */ }
  };

  /* ---------------------------- ESTADO ---------------------------- */
  const state = {
    seasonId: seasons[0].id,
    view: 'inicio',
    roster: loadJson(config.storagePrefix + 'roster', [...config.selectedPlayers]),
    rosterSource: loadJson(config.storagePrefix + 'rosterSource', 'manual'),
    chatMembers: loadJson(config.storagePrefix + 'chat_members', null),
    chatMembersUpdated: loadJson(config.storagePrefix + 'chat_members_updated', null),
    chatUserInfos: {},
    search: '',
    race: 'ALL',
    sort: { key: 'position', asc: true },
    directorySearch: ''
  };

  const storageKey = (suffix, seasonId = state.seasonId) => `${config.storagePrefix}${seasonId}_${suffix}`;

  const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const getSeason = (id = state.seasonId) => seasons.find((s) => s.id === id) || seasons[0];

  const raceIcon = (race, small = false) => {
    const info = races[race] || races.R;
    return `<img src="${info.icon}" alt="${info.label}" title="${info.label}" class="race-icon${small ? ' race-icon--sm' : ''}">`;
  };

  /** Avatar con fallback SVG automático si la foto externa no carga. */
  const avatar = (player, size = '', extraClass = '') => {
    const src = player?.avatar || 'img/avatar-default.svg';
    const cls = ['avatar', size, extraClass].filter(Boolean).join(' ');
    return `<img src="${escapeHtml(src)}" alt="Avatar de ${escapeHtml(player?.nick || 'jugador')}" class="${cls}" loading="lazy"
             onerror="this.onerror=null;this.src='img/avatar-default.svg'">`;
  };

  const formatDate = (value) => {
    if (!value) return 'Por confirmar';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return escapeHtml(value);
    return d.toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  };
  const roundLabel = (round) => ({ qf: 'Cuartos de Final', sf: 'Semifinal', final: 'Gran Final' }[round] || round);
  const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

  /** Raza dominante según las partidas de la fila de ShieldBattery. */
  const deriveRace = (row) => {
    const counts = {
      P: (Number(row?.pWins) || 0) + (Number(row?.pLosses) || 0),
      T: (Number(row?.tWins) || 0) + (Number(row?.tLosses) || 0),
      Z: (Number(row?.zWins) || 0) + (Number(row?.zLosses) || 0),
      R: (Number(row?.rWins) || 0) + (Number(row?.rLosses) || 0)
    };
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][1] > 0
      ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]
      : 'R';
  };

  /** Regla SSL alternativa (se usa si useShieldBatteryPoints = false). */
  const calculatePoints = (row) => {
    if (Number.isFinite(Number(row.points)) && config.useShieldBatteryPoints) return round1(row.points);
    const wins = Number(row.wins) || 0;
    const losses = Number(row.losses) || 0;
    const streak = Number(row.streak) || 0;
    const bonus = streak >= config.streakThreshold
      ? Math.floor(streak / config.streakThreshold) * config.streakBonus : 0;
    return wins * config.pointsPerWin + losses * config.pointsPerLoss + bonus;
  };

  const calculateWinrate = (wins, losses) => {
    const total = (Number(wins) || 0) + (Number(losses) || 0);
    return total ? ((Number(wins) || 0) / total) * 100 : 0;
  };

  const getSnapshot = (seasonId = state.seasonId) =>
    loadJson(storageKey('snapshot', seasonId)) || getSeason(seasonId).snapshot || { users: [], players: [] };

  const compareRanking = (a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.winrate !== a.winrate) return b.winrate - a.winrate;
    const h2hA = a.h2h?.[b.playerId] || 0;
    const h2hB = b.h2h?.[a.playerId] || 0;
    if (h2hA !== h2hB) return h2hB - h2hA;
    if ((b.mapDiff || 0) !== (a.mapDiff || 0)) return (b.mapDiff || 0) - (a.mapDiff || 0);
    return a.player.nick.localeCompare(b.player.nick);
  };

  /**
   * Construye el ladder exclusivamente con los jugadores de la lista blanca
   * cruzando `snapshot.users` (nicks/avatares) con `snapshot.players` (ranking).
   */
  const buildLadder = (season = getSeason()) => {
    const snapshot = getSnapshot(season.id);
    const users = snapshot.users || [];
    const chatUsers = Array.isArray(state.chatMembers) ? state.chatMembers : [];
    const rankings = snapshot.players || [];
    const byId = new Map();
    const byName = new Map();
    [...chatUsers, ...users].forEach((u) => {
      if (!u) return;
      if (u.id != null) byId.set(String(u.id), u);
      if (u.name) byName.set(String(u.name).toLowerCase(), u);
    });
    const rankingByUser = new Map(rankings.map((r) => [String(r.userId), r]));

    const rows = state.roster.map((entry) => {
      const key = String(entry).trim();
      const user = (/^\d+$/.test(key) && byId.get(key)) || byName.get(key.toLowerCase());
      const r = user ? rankingByUser.get(String(user.id)) : null;
      const wins = Number(r?.wins) || 0;
      const losses = Number(r?.losses) || 0;
      const player = user ? {
        id: `sb-${user.id}`,
        userId: user.id,
        nick: user.name,
        name: user.name,
        race: deriveRace(r),
        avatar: user.avatarUrl || 'img/avatar-default.svg',
        team: 'ShieldBattery 1v1',
        sbRank: r?.rank ?? null,
        title: r ? `Ranking #${r.rank} · SB` : 'Sin clasificación',
        palmares: r ? `${wins} victorias · ${losses} derrotas en ${season.name}` : 'Sin partidos en esta temporada'
      } : {
        id: `sb-${key}`,
        userId: null,
        nick: key,
        name: key,
        race: 'R',
        avatar: 'img/avatar-default.svg',
        team: 'Pendiente de ShieldBattery',
        sbRank: null,
        title: 'No encontrado en el snapshot',
        palmares: 'Pulsa «Actualizar desde ShieldBattery» o importa el JSON de la API'
      };

      return {
        ...(r || {}),
        playerId: player.id,
        player,
        wins,
        losses,
        winrate: calculateWinrate(wins, losses),
        points: r ? calculatePoints(r) : 0,
        streak: 0,
        mapDiff: 0,
        h2h: {},
        imported: config.useShieldBatteryPoints
      };
    });

    rows.sort(compareRanking);
    rows.forEach((row, i) => {
      row.position = i + 1;
      row.qualified = i < config.qualificationSlots;
    });
    return rows;
  };

  /* ------------------- SHIELDBATTERY (CORS HÍBRIDO) ------------------- */
  /**
   * Obtiene los datos reales del ladder 1v1 de ShieldBattery.
   * Si el navegador bloquea CORS, configura `config.corsProxy` en js/data.js
   * o pega el JSON de la API desde el modal «Importar / Actualizar JSON».
   */
  async function fetchShieldBatteryData(leagueUrl) {
    const apiUrl = leagueUrl.includes('/api/1/') ? leagueUrl : config.ladderApiUrl;
    const targetUrl = config.corsProxy ? config.corsProxy + encodeURIComponent(apiUrl) : apiUrl;
    const response = await fetch(targetUrl, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`ShieldBattery respondió con HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.players) || !Array.isArray(data.users)) {
      throw new Error('La respuesta no contiene "players" y "users" (formato API de ShieldBattery).');
    }
    return data;
  }

  const applyShieldBatteryData = (data, seasonId = state.seasonId) => {
    const snapshot = {
      lastUpdated: data.lastUpdated || Date.now(),
      season: data.season || getSeason(seasonId).snapshot?.season,
      users: data.users || [],
      players: data.players || []
    };
    saveJson(storageKey('snapshot', seasonId), snapshot);
    updateAll();
    return buildLadder(getSeason(seasonId)).filter((r) => r.player.sbRank != null).length;
  };

  /* ------------------- MIEMBROS DEL CANAL #Spain ------------------- */
  /** Acepta JSON de users3, `{memberIds:[...]}`, un array o nicks/IDs línea a línea. */
  const parseChatMembersPayload = (data) => {
    if (typeof data === 'string') {
      const lines = data.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
      if (!lines.length) throw new Error('Pega el JSON de miembros o una lista de nicks.');
      return [...new Set(lines)];
    }
    const list = Array.isArray(data) ? data
      : Array.isArray(data?.users) ? data.users
        : Array.isArray(data?.memberIds) ? data.memberIds
          : null;
    if (!list) throw new Error('Formato no reconocido. Pega la respuesta de /api/1/chat/75/users3 o una lista de nicks.');
    return [...new Set(list.map((item) => {
      if (typeof item === 'number' || typeof item === 'string') return String(item).trim();
      if (item && (item.id != null || item.userId != null)) return String(item.id ?? item.userId);
      if (item && (item.name || item.nick)) return String(item.name || item.nick).trim();
      return '';
    }).filter(Boolean))];
  };

  /** Enriquece los IDs del chat con nicks/avatares públicos (users/batch-info). */
  const enrichChatUserInfos = async (members) => {
    const ids = members.filter((m) => /^\d+$/.test(m));
    if (!ids.length || (!config.corsProxy && location.protocol === 'file:')) return {};
    const query = ids.map((id) => `u=${encodeURIComponent(id)}`).join('&');
    const apiUrl = `${config.usersBatchApiUrl}?${query}`;
    const targetUrl = config.corsProxy ? config.corsProxy + encodeURIComponent(apiUrl) : apiUrl;
    try {
      const res = await fetch(targetUrl, { headers: { Accept: 'application/json' } });
      if (!res.ok) return {};
      const data = await res.json();
      const infos = {};
      (data.userInfos || []).forEach((u) => { infos[String(u.id)] = u; });
      state.chatUserInfos = { ...state.chatUserInfos, ...infos };
      seasons.forEach((s) => {
        const snap = getSnapshot(s.id);
        const existing = new Map((snap.users || []).map((u) => [String(u.id), u]));
        Object.values(infos).forEach((u) => existing.set(String(u.id), u));
        saveJson(storageKey('snapshot', s.id), { ...snap, users: [...existing.values()] });
      });
      return infos;
    } catch { return {}; }
  };

  /** Aplica la lista de miembros de #Spain (online + offline) como lista blanca activa. */
  const applyChatMembers = async (data, { merge = false } = {}) => {
    const incoming = parseChatMembersPayload(data);
    if (!incoming.length) throw new Error('El canal #Spain no devolvió ningún miembro.');
    const base = merge ? (state.chatMembers || state.roster || []) : [];

    const idToName = new Map();
    const nameToId = new Map();
    const indexUser = (u) => {
      if (!u || u.id == null) return;
      idToName.set(String(u.id), String(u.name || u.nick || ''));
      if (u.name || u.nick) nameToId.set(String(u.name || u.nick).toLowerCase(), String(u.id));
    };
    Object.values(state.chatUserInfos).forEach(indexUser);
    seasons.forEach((s) => (getSnapshot(s.id).users || []).forEach(indexUser));
    (data?.users || []).forEach(indexUser);

    const canonical = (entry) => {
      const key = String(entry).trim();
      return /^\d+$/.test(key) ? (idToName.get(key) || key) : key;
    };
    const identityOf = (entry) => {
      const key = canonical(entry);
      if (/^\d+$/.test(key)) return 'id:' + key;
      const id = nameToId.get(key.toLowerCase());
      return id ? 'id:' + id : 'nick:' + key.toLowerCase();
    };
    const seen = new Set();
    const members = [...base, ...incoming].map(canonical).filter((entry) => {
      const id = identityOf(entry);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    const updatedAt = Date.now();
    state.roster = members;
    state.chatMembers = members;
    state.chatMembersUpdated = updatedAt;
    state.rosterSource = 'chat';
    saveJson(config.storagePrefix + 'roster', members);
    saveJson(config.storagePrefix + 'chat_members', members);
    saveJson(config.storagePrefix + 'chat_members_updated', updatedAt);
    saveJson(config.storagePrefix + 'rosterSource', 'chat');
    const providedUsers = (data?.users || []).filter((u) => u && u.id != null && (u.name || u.avatarUrl));
    if (providedUsers.length) {
      state.chatUserInfos = { ...state.chatUserInfos, ...Object.fromEntries(providedUsers.map((u) => [String(u.id), u])) };
      seasons.forEach((s) => {
        const snap = getSnapshot(s.id);
        const existing = new Map((snap.users || []).map((u) => [String(u.id), u]));
        providedUsers.forEach((u) => existing.set(String(u.id), u));
        saveJson(storageKey('snapshot', s.id), { ...snap, users: [...existing.values()] });
      });
    }
    updateAll();
    await enrichChatUserInfos(members);
    updateAll();
    return members.length;
  };

  /** Intenta sincronizar en vivo desde la API del canal (requiere sesión/proxy). */
  async function fetchSpainChatMembers() {
    const targetUrl = config.corsProxy
      ? config.corsProxy + encodeURIComponent(config.chatApiUrl)
      : config.chatApiUrl;
    const headers = { Accept: 'application/json' };
    if (config.authToken) headers.Authorization = `Bearer ${config.authToken}`;
    const response = await fetch(targetUrl, { headers, credentials: 'include' });
    if (response.status === 401 || response.status === 403) {
      throw new Error('HTTP 401: los miembros de #Spain requieren sesión iniciada en ShieldBattery. Exporta el JSON de /api/1/chat/75/users3 con tu sesión y pégalo en «Gestionar jugadores», o configura un proxy autenticado en js/data.js.');
    }
    if (!response.ok) throw new Error(`ShieldBattery #Spain respondió con HTTP ${response.status}`);
    return response.json();
  }

  const syncSpainChatMembers = async (feedbackEl) => {
    if (feedbackEl) feedbackEl.innerHTML = '<span class="recent-meta">Sincronizando miembros de #Spain…</span>';
    try {
      const data = await fetchSpainChatMembers();
      const count = await applyChatMembers(data, { merge: true });
      if (feedbackEl) feedbackEl.innerHTML = `<div class="modal-success">✓ ${count} miembro(s) de <a href="${escapeHtml(config.chatUrl)}" target="_blank" rel="noopener noreferrer">#Spain</a> (online + desconectados) cargados como jugadores de la liga.</div>`;
      return true;
    } catch (err) {
      const msg = /Failed to fetch|NetworkError|Load failed/i.test(err.message)
        ? 'CORS bloqueó la petición. Pega el JSON de /api/1/chat/75/users3 o configura `corsProxy` en js/data.js.'
        : err.message;
      if (feedbackEl) feedbackEl.innerHTML = `<div class="modal-error">✕ ${escapeHtml(msg)}</div>`;
      return false;
    }
  };

  const refreshFromShieldBattery = async () => {
    const season = getSeason();
    const feedback = $('#refreshFeedback');
    if (feedback) feedback.innerHTML = '<span class="recent-meta">Consultando ShieldBattery…</span>';
    try {
      const data = await fetchShieldBatteryData(season.apiUrl || config.ladderApiUrl);
      const found = applyShieldBatteryData(data);
      if (feedback) feedback.innerHTML = `<div class="modal-success">✓ Snapshot actualizado: ${found} de ${state.roster.length} jugadores de tu lista encontrados en ${escapeHtml(season.name)}.</div>`;
      return true;
    } catch (err) {
      const msg = /Failed to fetch|NetworkError|Load failed/i.test(err.message)
        ? 'CORS bloqueó la petición directa desde el navegador. Configura `corsProxy` en js/data.js o pega el JSON de la API en «Importar / Actualizar JSON».'
        : err.message;
      if (feedback) feedback.innerHTML = `<div class="modal-error">✕ ${escapeHtml(msg)}</div>`;
      return false;
    }
  };

  /* ------------------- BRACKET DINÁMICO (TOP 8) ------------------- */
  const getBracketOverride = (seasonId = state.seasonId) => loadJson(storageKey('bracket', seasonId), {});
  const saveBracketOverride = (seasonId, override) => saveJson(storageKey('bracket', seasonId), override);
  const winnerOf = (match) => {
    if (!match?.score || match.score[0] === match.score[1]) return null;
    return match.score[0] > match.score[1] ? match.p1 : match.p2;
  };

  /** Genera el cuadro adaptado al número de jugadores seleccionados (2, 4 u 8). */
  const buildBracket = (ladder, seasonId) => {
    const slots = Math.min(config.qualificationSlots, Math.max(2, 2 ** Math.ceil(Math.log2(Math.max(2, ladder.length)))));
    const ordered = Array.from({ length: slots }, (_, i) => ladder[i]?.playerId || null);
    const seedPairs = slots === 2 ? [[0, 1]]
      : slots === 4 ? [[0, 3], [1, 2]]
        : [[0, 7], [3, 4], [1, 6], [2, 5]];

    const override = getBracketOverride(seasonId);
    const rounds = [];
    let current = seedPairs.map(([a, b], i) => ({
      id: `${seasonId}-r0-m${i}`, round: slots === 2 ? 'final' : slots === 4 ? 'sf' : 'qf',
      bestOf: 5, p1: ordered[a], p2: ordered[b]
    }));
    let roundIdx = 0;
    while (current.length > 1) {
      rounds.push(current);
      roundIdx++;
      const nextRound = current.length === 2 ? 'final' : 'sf';
      current = Array.from({ length: Math.ceil(current.length / 2) }, (_, i) => ({
        id: `${seasonId}-r${roundIdx}-m${i}`,
        round: current.length === 2 ? 'final' : nextRound,
        bestOf: 5,
        p1: null, p2: null
      }));
    }
    rounds.push(current);

    return rounds.flat().map((m) => {
      const saved = override[m.id] || {};
      return { ...m, score: saved.score ?? null, maps: saved.maps || [], date: saved.date || null };
    });
  };

  /** Resuelve participantes: en rondas posteriores usa a los ganadores previos. */
  const resolveParticipants = (bracket, match) => {
    const roundMatches = bracket.filter((m) => m.round === match.round);
    const idx = roundMatches.findIndex((m) => m.id === match.id);
    if (match.p1 || match.p2) return { p1: match.p1, p2: match.p2 };
    if (match.round === 'final') {
      const sf = bracket.filter((m) => m.round === 'sf');
      return { p1: winnerOf(sf[0]), p2: winnerOf(sf[1]) };
    }
    const prev = bracket.filter((m) => m.round === 'sf').length
      ? bracket.filter((m) => m.round === 'qf')
      : [];
    return { p1: winnerOf(prev[idx * 2]), p2: winnerOf(prev[idx * 2 + 1]) };
  };

  const simulateMatch = (match, p1, p2, seasonId) => {
    if (!p1 || !p2 || p1 === p2) return false;
    const needed = Math.floor(match.bestOf / 2) + 1;
    let w1 = 0, w2 = 0;
    const played = [];
    const pool = [...config.maps].sort(() => Math.random() - 0.5);
    let i = 0;
    while (w1 < needed && w2 < needed) {
      const w = Math.random() < 0.5 ? p1 : p2;
      if (w === p1) w1++; else w2++;
      played.push({
        map: pool[i % pool.length], winner: w,
        duration: `${20 + Math.floor(Math.random() * 16)}:${String(10 + Math.floor(Math.random() * 49)).padStart(2, '0')}`
      });
      i++;
    }
    match.p1 = p1; match.p2 = p2;
    match.score = [w1, w2];
    match.maps = played;
    const override = getBracketOverride(seasonId);
    override[match.id] = { p1, p2, score: match.score, maps: played, date: new Date().toISOString() };
    saveBracketOverride(seasonId, override);
    return true;
  };

  /* ------------------- RENDER: HEADER Y HERO ------------------- */
  const renderSeasonSelect = () => {
    $('#seasonSelect').innerHTML = seasons.map((s) =>
      `<option value="${s.id}"${s.id === state.seasonId ? ' selected' : ''}>${escapeHtml(s.name)}</option>`
    ).join('');
  };

  const renderHero = () => {
    const season = getSeason();
    const ladder = buildLadder(season);
    const bracket = buildBracket(ladder, season.id);
    const games = Math.round(ladder.reduce((a, r) => a + r.wins + r.losses, 0) / 2);
    const year = String(season.name || '').match(/\b(20\d{2})\b/)?.[1]
      || String(getSnapshot(season.id).season?.name || '').match(/\b(20\d{2})\b/)?.[1]
      || '';
    $('#heroSeasonTag').textContent = year ? `${season.shortName} · ${year}` : season.shortName;
    $('#heroKpis').innerHTML = `
      <div class="hero-kpi"><strong>${ladder.length}</strong><span>Jugadores</span></div>
      <div class="hero-kpi"><strong>${games}</strong><span>Partidos 1v1 (SB)</span></div>
      <div class="hero-kpi"><strong>${bracket.filter((m) => m.score).length}</strong><span>Playoffs Jugados</span></div>
    `;
  };

  /* ------------------- RENDER: CLASIFICACIÓN ------------------- */
  const renderLadder = () => {
    const season = getSeason();
    const ladder = buildLadder(season);
    const query = state.search.trim().toLowerCase();
    let rows = ladder.filter((r) =>
      (state.race === 'ALL' || r.player.race === state.race) &&
      (!query || `${r.player.nick} ${r.player.name}`.toLowerCase().includes(query))
    );

    const dir = state.sort.asc ? 1 : -1;
    const key = state.sort.key;
    rows.sort((a, b) => {
      let diff = 0;
      switch (key) {
        case 'position': diff = a.position - b.position; break;
        case 'nick': diff = a.player.nick.localeCompare(b.player.nick); break;
        case 'points': diff = a.points - b.points; break;
        case 'wins': diff = a.wins - b.wins; break;
        case 'losses': diff = a.losses - b.losses; break;
        case 'winrate': diff = a.winrate - b.winrate; break;
        case 'status': diff = Number(a.qualified) - Number(b.qualified); break;
      }
      return diff * dir || compareRanking(a, b);
    });

    $('#ladderSubtitle').textContent = season.name;

    $('#ladderBody').innerHTML = rows.map((r) => `
      <tr class="${r.qualified ? 'is-qualified' : ''}">
        <td class="pos-cell">${String(r.position).padStart(2, '0')}</td>
        <td>
          <div class="player-cell">
            ${avatar(r.player)}
            <div class="player-info">
              <span class="player-nick">${escapeHtml(r.player.nick)} ${raceIcon(r.player.race, true)}</span>
              <span class="player-team">${escapeHtml(r.player.team)}${r.player.sbRank ? ` · SB #${r.player.sbRank}` : ''}</span>
            </div>
          </div>
        </td>
        <td class="num-cell">${round1(r.points).toLocaleString('es-ES')}</td>
        <td class="num-cell wins-cell">${r.wins}</td>
        <td class="num-cell losses-cell">${r.losses}</td>
        <td>
          <div class="wr-cell">
            <div class="wr-track"><div class="wr-fill" style="width:${r.winrate.toFixed(1)}%"></div></div>
            <span class="num-cell">${r.winrate.toFixed(1)}%</span>
          </div>
        </td>
        <td class="td-status">${r.qualified ? '<span class="badge badge--qualified">✦ Clasificado a Playoffs</span>' : '<span class="badge badge--muted">Ladder</span>'}</td>
      </tr>
    `).join('');

    $('#ladderEmpty').hidden = rows.length > 0;
    $$('#ladderTable th').forEach((th) => {
      th.classList.toggle('is-sorted', th.dataset.sort === state.sort.key);
      th.classList.toggle('is-asc', th.dataset.sort === state.sort.key && state.sort.asc);
    });
  };

  const renderLegend = () => {
    const pointsSource = config.useShieldBatteryPoints
      ? `<li><strong>Puntos de Liga = puntos reales del ladder 1v1 de ShieldBattery</strong> (incluyen bonus de racha de la plataforma).</li>`
      : `<li><strong>+${config.pointsPerWin} puntos</strong> por victoria, <strong>+${config.pointsPerLoss}</strong> por derrota y <strong>+${config.streakBonus}</strong> por bloque de ${config.streakThreshold} victorias seguidas.</li>`;
    $('#pointsLegend').innerHTML = pointsSource +
      `<li>Jugadores = <strong>todos los miembros de <a href="${escapeHtml(config.chatUrl)}" target="_blank" rel="noopener noreferrer">#Spain</a></strong> (online y desconectados): <strong>${state.roster.length}</strong> jugador(es)${state.rosterSource === 'chat' && state.chatMembersUpdated ? ` · guardados el ${formatDate(state.chatMembersUpdated)}` : ' · lista inicial'}.</li>
       <li><strong>Top ${config.qualificationSlots}</strong>: los 8 primeros se clasifican al cuadro de Playoffs.</li>`;
  };

  /* ------------------- RENDER: PLAYOFFS ------------------- */
  const renderMatchCard = (match, bracket, playerMap) => {
    const { p1, p2 } = resolveParticipants(bracket, match);
    const finished = Boolean(match.score);
    const seedOf = (id) => {
      const entry = playerMap.get(id);
      return entry ? `#${entry.position}` : '';
    };
    const rowHtml = (id, score) => {
      const p = playerMap.get(id)?.player;
      const isWinner = finished && winnerOf(match) === id;
      return `<div class="match-row${isWinner ? ' is-winner' : ''}">
        <span class="match-seed">${id ? seedOf(id) : ''}</span>
        ${avatar(p, 'avatar--sm')}
        <span class="match-name">${p ? escapeHtml(p.nick) : 'Por definir'}</span>
        <span class="match-score">${finished ? score : '–'}</span>
      </div>`;
    };
    return `<button type="button" class="match-card ${finished ? 'is-finished' : 'is-pending'}" data-match="${match.id}">
      <div class="match-head">
        <span>${escapeHtml(roundLabel(match.round))}</span>
        <span class="match-bo">Bo${match.bestOf} · ${formatDate(match.date)}</span>
      </div>
      ${rowHtml(p1, match.score?.[0])}
      ${rowHtml(p2, match.score?.[1])}
    </button>`;
  };

  const renderPlayoffMaps = () => {
    const el = $('#playoffMaps');
    if (!el) return;
    el.innerHTML = (config.maps || []).map((name, i) => {
      const src = config.mapImages?.[name];
      return `<button type="button" class="playoff-map-card" data-map="${escapeHtml(name)}">
        ${src ? `<img src="${escapeHtml(src)}" alt="Mapa ${escapeHtml(name)}" class="playoff-map-thumb" loading="lazy" onerror="this.style.display='none'">` : ''}
        <span class="playoff-map-name">${i + 1}. ${escapeHtml(name)}</span>
      </button>`;
    }).join('');
  };

  const renderBracket = () => {
    renderPlayoffMaps();
    const season = getSeason();
    const ladder = buildLadder(season);
    const bracket = buildBracket(ladder, season.id);
    const playerMap = new Map(ladder.map((r) => [r.playerId, r]));
    const final = bracket.find((m) => m.round === 'final');
    const champ = playerMap.get(winnerOf(final))?.player;

    if (ladder.length < 2) {
      $('#bracket').innerHTML = `<div class="bracket-empty panel">
        <h3>Se necesitan al menos 2 jugadores</h3>
        <p>Ahora mismo tu lista blanca tiene ${ladder.length} jugador(es). Añade más en «Gestionar jugadores» para generar el cuadro de Playoffs a partir del ladder 1v1 de ShieldBattery.</p>
        <button type="button" class="btn btn--primary btn--sm" id="btnEmptyRoster">Gestionar jugadores</button>
      </div>`;
      $('#championBanner').classList.add('is-pending');
      $('#championBanner').innerHTML = `<div class="champion-info"><span class="champion-label">CAMPEÓN · ${escapeHtml(season.name.toUpperCase())}</span><span class="champion-name">Por definir</span><span class="champion-sub">Añade jugadores a tu liga para disputar el título.</span></div>`;
      return;
    }

    const rounds = [];
    let cursor = 0;
    const order = ladder.length <= 2 ? ['final']
      : ladder.length <= 4 ? ['sf', 'final']
        : ['qf', 'sf', 'final'];
    order.forEach((r) => {
      const list = bracket.filter((m) => m.round === r);
      rounds.push({ key: r, title: roundLabel(r), matches: list });
      cursor += list.length;
    });

    $('#bracket').innerHTML = rounds.map(({ key, title, matches }) => `
      <div class="bracket-round">
        <div class="bracket-round-title">${escapeHtml(title)}</div>
        <div class="bracket-round-body">
          ${matches.map((m) => renderMatchCard(m, bracket, playerMap)).join('')}
        </div>
      </div>
    `).join('') + `<div class="bracket-round">
      <div class="bracket-round-title">Campeón SSL</div>
      <div class="bracket-round-body">
        <div class="bracket-champion-box${champ ? '' : ' is-pending'}">
          ${champ ? `${avatar(champ, 'avatar--lg')}<span class="badge badge--champion">★ Campeón</span>
            <span class="bracket-champion-name">${escapeHtml(champ.nick)}</span><span class="recent-meta">${escapeHtml(champ.team)}</span>`
            : '<span class="badge badge--pending">Pendiente</span><span class="bracket-champion-name">Por definir</span>'}
        </div>
      </div>
    </div>`;

    const banner = $('#championBanner');
    banner.classList.toggle('is-pending', !champ);
    banner.innerHTML = champ
      ? `<span class="champion-trophy" aria-hidden="true">★</span>${avatar(champ, 'avatar--lg')}
         <div class="champion-info"><span class="champion-label">CAMPEÓN · ${escapeHtml(season.name.toUpperCase())}</span>
           <span class="champion-name">${escapeHtml(champ.nick)} ${raceIcon(champ.race)}</span>
           <span class="champion-sub">${escapeHtml(champ.palmares)}</span></div>
         <span class="badge badge--champion" style="margin-left:auto">TÍTULO SSL</span>`
      : `<span class="champion-trophy" aria-hidden="true">◇</span>
         <div class="champion-info"><span class="champion-label">CAMPEÓN · ${escapeHtml(season.name.toUpperCase())}</span>
            <span class="champion-name">Por definir</span></div>`;
  };

  const openMatchModal = (matchId) => {
    const season = getSeason();
    const ladder = buildLadder(season);
    const bracket = buildBracket(ladder, season.id);
    const match = bracket.find((m) => m.id === matchId);
    if (!match) return;
    const { p1, p2 } = resolveParticipants(bracket, match);
    const pMap = new Map(ladder.map((r) => [r.playerId, r.player]));
    const finished = Boolean(match.score);
    const baseMaps = (config.maps || []).map((name, i) => {
      const prev = (match.maps || [])[i] || {};
      return { map: name, winner: prev.winner || null, duration: prev.duration || null };
    });
    const p1Name = pMap.get(p1)?.nick || 'Jugador 1';
    const p2Name = pMap.get(p2)?.nick || 'Jugador 2';
    const mapsHtml = `<div class="match-maps-grid">${baseMaps.map((m, i) => {
      const src = config.mapImages?.[m.map];
      return `<div class="match-map-card">
        <select class="map-result-select" data-map-result="${escapeHtml(match.id)}" data-map-index="${i}" ${(!p1 || !p2) ? 'disabled' : ''}>
          <option value="">Resultado</option>
          <option value="${escapeHtml(p1 || '')}" ${m.winner === p1 ? 'selected' : ''}>${escapeHtml(p1Name)}</option>
          <option value="${escapeHtml(p2 || '')}" ${m.winner === p2 ? 'selected' : ''}>${escapeHtml(p2Name)}</option>
        </select>
        ${src ? `<img src="${escapeHtml(src)}" alt="Mapa ${escapeHtml(m.map)}" class="match-map-thumb" loading="lazy" onerror="this.style.display='none'">` : ''}
        <div class="match-map-meta"><strong>${i + 1}. ${escapeHtml(m.map)}</strong></div>
      </div>`;
    }).join('')}</div>
    <p class="modal-note">Elige el ganador de cada mapa (Bo5: gana el primero a 3).</p>`;

    openModal(`${roundLabel(match.round)} · Bo${match.bestOf}`,
      `<div class="match-detail-header">
        <div class="match-detail-player">${avatar(pMap.get(p1), 'avatar--sm')} <span>${escapeHtml(pMap.get(p1)?.nick || 'Por definir')}</span></div>
        <div class="match-detail-score" id="matchDetailScore">${finished ? `${match.score[0]} - ${match.score[1]}` : '0 - 0'}</div>
        <div class="match-detail-player">${avatar(pMap.get(p2), 'avatar--sm')} <span>${escapeHtml(pMap.get(p2)?.nick || 'Por definir')}</span></div>
      </div>
      <h3 class="panel-title" style="margin-bottom:12px">Mapas (Bo5)</h3>${mapsHtml}`);
  };

  /* ------------------- RENDER: ESTADÍSTICAS ------------------- */
  const renderStats = () => {
    const season = getSeason();
    const ladder = buildLadder(season);
    const bracket = buildBracket(ladder, season.id);
    const games = Math.round(ladder.reduce((a, r) => a + r.wins + r.losses, 0) / 2);
    const topPlayer = [...ladder].sort((a, b) => b.wins - a.wins)[0];

    $('#statsKpis').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Total de Partidos Jugados</div><div class="kpi-value">${games}</div><div class="kpi-detail">${games} partidas de Ladder 1v1</div></div>
      <div class="kpi-card"><div class="kpi-label">Winrate de tu Liga</div><div class="kpi-value">${ladder.length ? (ladder.reduce((a, r) => a + r.winrate, 0) / ladder.length).toFixed(1) : '0.0'}%</div><div class="kpi-detail">Media de ${ladder.length} jugador(es)</div></div>
      <div class="kpi-card"><div class="kpi-label">Jugador con Más Victorias</div><div class="kpi-value">${escapeHtml(topPlayer?.player.nick || '—')}</div><div class="kpi-detail">${topPlayer ? `${topPlayer.wins} victorias · SB #${topPlayer.player.sbRank ?? '—'}` : 'Sin datos'}</div></div>
    `;

    /* Winrate real por raza jugada a partir de los campos de ShieldBattery */
    const raceStats = ['T', 'Z', 'P', 'R'].map((key) => {
      const w = ladder.reduce((a, r) => a + (Number(r[`${key.toLowerCase()}Wins`]) || 0), 0);
      const l = ladder.reduce((a, r) => a + (Number(r[`${key.toLowerCase()}Losses`]) || 0), 0);
      return { key, wins: w, losses: l, pct: calculateWinrate(w, l), total: w + l };
    });
    $('#matchupBars').innerHTML = raceStats.map((s) => `
      <div class="bar-row">
        <div class="bar-row-head"><span class="bar-row-label">${raceIcon(s.key)} ${races[s.key].label}</span><span class="bar-row-value">${s.total ? s.pct.toFixed(1) + '%' : '—'}</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${s.pct.toFixed(1)}%"></div></div>
        <div class="recent-meta">${s.wins} victorias / ${s.losses} derrotas como ${races[s.key].label}</div>
      </div>`).join('');


  };

  /* ------------------- RENDER: JUGADORES ------------------- */
  const renderPlayers = () => {
    const ladder = buildLadder();
    const query = state.directorySearch.trim().toLowerCase();
    const rows = ladder.filter((r) => !query || `${r.player.nick}`.toLowerCase().includes(query));
    $('#playersGrid').innerHTML = rows.map((r) => {
      const p = r.player;
      return `<article class="player-card">
        <div class="player-card-top">
          ${avatar(p, 'avatar--lg')}
          <div>
            <div class="player-card-nick">${escapeHtml(p.nick)} ${raceIcon(p.race)}</div>
            <span class="badge badge--qualified" style="margin-top:6px">#${r.position} · ${escapeHtml(races[p.race].label)}${p.sbRank ? ` · SB #${p.sbRank}` : ''}</span>
          </div>
        </div>
        <div class="player-card-stats">
          <div><strong>${round1(r.points).toLocaleString('es-ES')}</strong><span>Puntos SB</span></div>
          <div><strong>${r.wins}-${r.losses}</strong><span>W-L</span></div>
          <div><strong>${r.winrate.toFixed(1)}%</strong><span>Winrate</span></div>
        </div>
      </article>`;
    }).join('') || '<p class="table-empty">No hay jugadores en tu lista que coincidan con la búsqueda.</p>';
  };

  /* ------------------- RENDER: INICIO ------------------- */
  const renderHome = () => {
    const season = getSeason();
    const ladder = buildLadder(season);
    const bracket = buildBracket(ladder, season.id);
    const playerMap = new Map(ladder.map((r) => [r.playerId, r.player]));

    $('#homeRecent').innerHTML = bracket.filter((m) => m.score)
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
      .slice(0, 5)
      .map((m) => {
        const { p1, p2 } = resolveParticipants(bracket, m);
        return `<button type="button" class="recent-row" style="background:none;border:0;border-bottom:1px solid var(--border);width:100%;text-align:left;color:inherit" data-match="${m.id}">
          <span class="recent-meta">${escapeHtml(roundLabel(m.round))}<br>${formatDate(m.date)}</span>
          <span class="recent-players">${escapeHtml(playerMap.get(p1)?.nick || 'Por definir')} <span style="color:var(--text-muted)">vs</span> ${escapeHtml(playerMap.get(p2)?.nick || 'Por definir')}</span>
          <span class="recent-score">${m.score[0]} - ${m.score[1]}</span>
        </button>`;
      }).join('') || '<p class="recent-meta" style="padding:16px">Sin resultados de Playoffs todavía.</p>';

    $('#homeTop4').innerHTML = ladder.slice(0, 4).map((r) => `
      <div class="top4-row">
        <span class="rank-pill rank-pill--${r.position}">${r.position}</span>
        ${avatar(r.player, 'avatar--sm')}
        <div class="player-info" style="flex:1">
          <span class="player-nick">${escapeHtml(r.player.nick)} ${raceIcon(r.player.race, true)}</span>
          <span class="player-team">${r.player.sbRank ? `ShieldBattery #${r.player.sbRank}` : 'Pendiente de SB'}</span>
        </div>
        <span class="num-cell" style="color:var(--primary)">${round1(r.points).toLocaleString('es-ES')} pts</span>
      </div>`).join('') || '<p class="recent-meta" style="padding:16px">Tu lista blanca está vacía.</p>';
  };

  /* ------------------- MODALES ------------------- */
  const openModal = (title, html) => {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = html;
    $('#modalBackdrop').hidden = false;
    document.body.style.overflow = 'hidden';
  };
  const closeModal = () => {
    $('#modalBackdrop').hidden = true;
    document.body.style.overflow = '';
  };

  /** Gestor de jugadores: sincronización de #Spain o lista manual. */
  const openRosterModal = () => {
    openModal('Jugadores · Miembros de #Spain',
      `<div class="modal-note">
        <strong>Automático (recomendado, sin compartir tu token):</strong> en
        <a href="${escapeHtml(config.chatUrl)}" target="_blank" rel="noopener noreferrer">#Spain</a> abre <code>F12</code> → <strong>Red</strong> → <code>users3</code> → pestaña <strong>Respuesta</strong>, copia el JSON y ejecuta <code>.\scripts\sync-spain.ps1 -FromJsonClipboard -IncludeLadder</code>. Eso genera <code>js/chat-members.js</code> con <strong>online + desconectados</strong> y sus <strong>puntos reales del ladder 1v1</strong> (API pública, sin token), que la web carga sola en cada recarga.<br>
        <span class="recent-meta">También puedes usar <code>-JsonFile ruta</code>, <code>-LadderFile ruta</code> (100% offline) o pegar el JSON abajo. El canal exige <code>Authorization: Bearer</code> y responde 401 sin sesión.</span>
      </div>
      <textarea id="chatJsonTextarea" class="import-textarea" style="min-height:150px" spellcheck="false" placeholder='{"users":[{"id":1874,"name":"MaSoKa"}]}'></textarea>
      <label class="roster-check" style="display:flex;align-items:center;gap:8px;margin-top:10px;font-size:0.82rem;color:var(--text-muted)">
        <input type="checkbox" id="chatMergeOffline" checked> Conservar también los miembros desconectados ya guardados
      </label>
      <div class="modal-actions" style="margin-top:10px">
        <button type="button" class="btn btn--primary btn--sm" id="btnApplyChatJson">Aplicar miembros de #Spain</button>
        <button type="button" class="btn btn--ghost btn--sm" id="btnSyncChat">Sincronizar vía proxy</button>
      </div>
      <h3 class="panel-title" style="margin:22px 0 10px">Lista activa (editable)</h3>
      <textarea id="rosterTextarea" class="import-textarea" style="min-height:100px" spellcheck="false">${escapeHtml(state.roster.join('\n'))}</textarea>
      <div class="modal-actions" style="margin-top:10px">
        <button type="button" class="btn btn--ghost btn--sm" id="btnSaveRoster">Guardar lista</button>
        <button type="button" class="btn btn--ghost btn--sm" id="btnRefreshSb">Actualizar ladder SB</button>
      </div>
      <div id="refreshFeedback"></div>`);
  };

  const saveRosterFromModal = () => {
    const parsed = [...new Set($('#rosterTextarea').value.split(/[\n,;]+/)
      .map((s) => s.trim()).filter(Boolean))];
    state.roster = parsed;
    state.rosterSource = 'manual';
    saveJson(config.storagePrefix + 'roster', parsed);
    saveJson(config.storagePrefix + 'rosterSource', 'manual');
    updateAll();
    const feedback = $('#refreshFeedback');
    if (feedback) feedback.innerHTML = `<div class="modal-success">✓ Lista guardada (${parsed.length} jugador(es)).</div>`;
  };

  /** Importación / exportación del snapshot de ShieldBattery o filas simples. */
  const openImportModal = () => {
    const snapshot = getSnapshot();
    const selectedIds = new Set(buildLadder().map((r) => r.player.userId).filter(Boolean).map(String));
    const filteredUsers = (snapshot.users || []).filter((u) => selectedIds.has(String(u.id)));
    const filteredPlayers = (snapshot.players || []).filter((r) => selectedIds.has(String(r.userId)));
    const example = { season: snapshot.season, lastUpdated: snapshot.lastUpdated, users: filteredUsers, players: filteredPlayers };
    openModal('Importar / Actualizar JSON de ShieldBattery',
      `<div class="modal-note">
        <strong>Fuente:</strong> <code>${escapeHtml(getSeason().apiUrl || config.ladderApiUrl)}</code><br>
        El navegador bloquea <code>fetch</code> directo por CORS. Pega aquí la respuesta JSON completa de la API
        (<code>{ "users": [...], "players": [...], "season": {...} }</code>) o un array de filas
        <code>{ "nick": "MaSoKa", "wins": 2, "losses": 8, "points": 1213.58 }</code>.
        <strong>Solo se aplicarán los jugadores de tu lista blanca.</strong>
      </div>
      <textarea id="importTextarea" class="import-textarea" spellcheck="false">${escapeHtml(JSON.stringify(example, null, 2))}</textarea>
      <div id="importFeedback"></div>
      <div class="modal-actions">
        <button type="button" class="btn btn--primary btn--sm" id="btnApplyImport">Aplicar JSON</button>
        <button type="button" class="btn btn--ghost btn--sm" id="btnDownloadJson">Descargar snapshot</button>
        <button type="button" class="btn btn--danger-ghost btn--sm" id="btnRestoreData">Restablecer js/data.js</button>
      </div>`);
  };

  const applyImport = () => {
    const feedback = $('#importFeedback');
    try {
      const parsed = JSON.parse($('#importTextarea').value);
      if (Array.isArray(parsed?.users) && Array.isArray(parsed?.players)) {
        const found = applyShieldBatteryData(parsed);
        feedback.innerHTML = `<div class="modal-success">✓ Snapshot aplicado: ${found} jugador(es) de tu lista coinciden.</div>`;
        return;
      }
      const raw = Array.isArray(parsed) ? parsed : (parsed?.leaderboard || parsed?.standings);
      if (!Array.isArray(raw)) throw new Error('Formato no reconocido. Pega la respuesta de la API o un array de filas.');
      const snapshot = getSnapshot();
      const users = [...(snapshot.users || [])];
      const players = [...(snapshot.players || [])];
      let count = 0;
      raw.forEach((r, i) => {
        const nick = String(r.nick || r.name || r.player || '').toLowerCase();
        if (!state.roster.some((sel) => String(sel).toLowerCase() === nick || String(sel) === String(r.userId || r.playerId))) return;
        let user = users.find((u) => String(u.name).toLowerCase() === nick || String(u.id) === String(r.userId));
        if (!user) {
          user = { id: r.userId || 900000 + i, name: r.nick || r.name || r.player || 'Jugador', avatarUrl: r.avatarUrl || '' };
          users.push(user);
        }
        const row = {
          ...(r.rank != null ? { rank: r.rank } : {}),
          userId: user.id, wins: Number(r.wins) || 0, losses: Number(r.losses) || 0,
          points: Number(r.points ?? calculatePoints(r)), rating: Number(r.rating) || 0,
          pWins: Number(r.pWins) || 0, pLosses: Number(r.pLosses) || 0,
          tWins: Number(r.tWins) || 0, tLosses: Number(r.tLosses) || 0,
          zWins: Number(r.zWins) || 0, zLosses: Number(r.zLosses) || 0,
          rWins: Number(r.rWins) || 0, rLosses: Number(r.rLosses) || 0
        };
        const idx = players.findIndex((p) => String(p.userId) === String(user.id));
        if (idx >= 0) players[idx] = { ...players[idx], ...row }; else players.push(row);
        count++;
      });
      applyShieldBatteryData({ ...snapshot, users, players });
      feedback.innerHTML = `<div class="modal-success">✓ ${count} fila(s) aplicada(s) a tu lista blanca.</div>`;
    } catch (err) {
      feedback.innerHTML = `<div class="modal-error">✕ ${escapeHtml(err.message)}</div>`;
    }
  };

  const downloadCurrentJson = () => {
    const snapshot = getSnapshot();
    const ids = new Set(buildLadder().map((r) => r.player.userId).filter(Boolean).map(String));
    const data = {
      season: snapshot.season, lastUpdated: snapshot.lastUpdated,
      users: (snapshot.users || []).filter((u) => ids.has(String(u.id))),
      players: (snapshot.players || []).filter((p) => ids.has(String(p.userId)))
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ssl-${state.seasonId}-shieldbattery.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  /* ------------------- ACCIONES DE BRACKET ------------------- */
  const simulatePendingMatches = () => {
    const season = getSeason();
    const ladder = buildLadder(season);
    const bracket = buildBracket(ladder, season.id);
    let changed = false;
    for (const match of bracket) {
      if (match.score) continue;
      const { p1, p2 } = resolveParticipants(bracket, match);
      if (simulateMatch(match, p1, p2, season.id)) changed = true;
    }
    updateAll();
    return changed;
  };

  /* ------------------- NAVEGACIÓN ------------------- */
  const setView = (viewId) => {
    if (!$(`#view-${viewId}`)) return;
    state.view = viewId;
    $$('.view').forEach((v) => v.classList.toggle('is-active', v.id === `view-${viewId}`));
    $$('.nav-link').forEach((b) => b.classList.toggle('is-active', b.dataset.nav === viewId));
    $('#mainNav').classList.remove('is-open');
    $('#menuToggle').setAttribute('aria-expanded', 'false');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderCountdown = () => {
    const el = $('#seasonCountdown');
    if (!el) return;
    const season = getSeason();
    const endDate = getSnapshot(season.id).season?.endDate || season.snapshot?.season?.endDate;
    if (!endDate) { el.innerHTML = '<span class="countdown-tag">Sin fecha de fin</span>'; return; }
    const end = new Date(endDate).getTime();
    const diff = end - Date.now();
    if (!Number.isFinite(end) || diff <= 0) {
      el.innerHTML = `<span class="countdown-tag">Temporada finalizada</span><span>Top ${config.qualificationSlots} clasificados a Playoffs</span>`;
      return;
    }
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    el.innerHTML = `<span class="countdown-tag">Fin de temporada en</span>
      <strong>${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s</strong>
      <span>· Top ${config.qualificationSlots} clasificados a Playoffs</span>`;
  };

  const updateAll = () => {
    renderSeasonSelect();
    renderHero();
    renderCountdown();
    renderLadder();
    renderLegend();
    renderBracket();
    renderStats();
    renderPlayers();
    renderHome();
  };

  const applyMapResult = (matchId, mapIndex, winnerId) => {
    const season = getSeason();
    const ladder = buildLadder(season);
    const bracket = buildBracket(ladder, season.id);
    const match = bracket.find((m) => m.id === matchId);
    if (!match) return;
    const { p1, p2 } = resolveParticipants(bracket, match);
    const needed = Math.floor((match.bestOf || 5) / 2) + 1;
    const maps = (config.maps || []).map((name, i) => {
      const prev = (match.maps || [])[i] || {};
      return { map: name, winner: prev.winner || null, duration: prev.duration || null };
    });
    if (mapIndex >= 0 && mapIndex < maps.length) maps[mapIndex].winner = winnerId || null;
    let w1 = 0, w2 = 0;
    maps.forEach((m) => { if (m.winner === p1) w1++; else if (m.winner === p2) w2++; });
    const decided = w1 >= needed || w2 >= needed;
    const override = getBracketOverride(season.id);
    override[matchId] = { score: decided ? [w1, w2] : null, maps, date: decided ? (match.date || new Date().toISOString().slice(0, 10)) : null, p1, p2 };
    saveBracketOverride(season.id, override);
    const scoreEl = document.querySelector('#matchDetailScore');
    if (scoreEl) scoreEl.textContent = `${w1} - ${w2}`;
    renderBracket();
  };

  /* ------------------- EVENTOS ------------------- */
  const bindEvents = () => {
    const music = $('#bgMusic');
    const musicBtn = $('#btnMusicToggle');
    const musicKey = config.storagePrefix + 'music_muted';
    let muted = loadJson(musicKey, false);
    if (music) music.volume = 0.45;
    const syncMusicButton = () => {
      if (!music || !musicBtn) return;
      music.muted = muted;
      musicBtn.setAttribute('aria-pressed', String(!muted));
      musicBtn.textContent = muted ? 'Música: OFF' : 'Música: ON';
    };
    const startOnGesture = (e) => {
      if (e.target?.closest?.('#btnMusicToggle')) return;
      startMusic();
    };
    const startMusic = () => {
      if (muted || !music || !music.paused) return;
      const p = music.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          document.removeEventListener('pointerdown', startOnGesture);
          document.removeEventListener('keydown', startOnGesture);
        }).catch(() => {});
      }
    };
    syncMusicButton();
    startMusic();
    document.addEventListener('pointerdown', startOnGesture);
    document.addEventListener('keydown', startOnGesture);
    musicBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!muted && music && music.paused) { startMusic(); return; }
      muted = !muted;
      saveJson(musicKey, muted);
      syncMusicButton();
      if (muted) music?.pause();
      else startMusic();
    });

    $$('[data-nav]').forEach((el) => el.addEventListener('click', (e) => {
      e.preventDefault();
      setView(el.dataset.nav);
    }));

    $('#menuToggle').addEventListener('click', () => {
      const open = $('#mainNav').classList.toggle('is-open');
      $('#menuToggle').setAttribute('aria-expanded', String(open));
    });

    $('#seasonSelect').addEventListener('change', (e) => {
      state.seasonId = e.target.value;
      updateAll();
    });

    $('#playerSearch').addEventListener('input', (e) => { state.search = e.target.value; renderLadder(); });
    $('#playerDirectorySearch').addEventListener('input', (e) => { state.directorySearch = e.target.value; renderPlayers(); });

    $$('.filter-chip').forEach((chip) => chip.addEventListener('click', () => {
      state.race = chip.dataset.race;
      $$('.filter-chip').forEach((c) => c.classList.toggle('is-active', c === chip));
      renderLadder();
    }));

    $$('#ladderTable th[data-sort]').forEach((th) => th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (state.sort.key === key) state.sort.asc = !state.sort.asc;
      else state.sort = { key, asc: key === 'position' || key === 'nick' };
      renderLadder();
    }));

    $('#btnRoster')?.addEventListener('click', openRosterModal);
    $('#btnImportJson')?.addEventListener('click', openImportModal);
    $('#btnExportJson')?.addEventListener('click', downloadCurrentJson);
    $('#modalClose').addEventListener('click', closeModal);
    $('#modalBackdrop').addEventListener('click', (e) => { if (e.target === $('#modalBackdrop')) closeModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modalBackdrop').hidden) closeModal(); });

    document.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-map-result]');
      if (!sel) return;
      applyMapResult(sel.dataset.mapResult, Number(sel.dataset.mapIndex), sel.value);
    });
    document.addEventListener('click', async (e) => {
      const matchBtn = e.target.closest('[data-match]');
      if (matchBtn) { openMatchModal(matchBtn.dataset.match); return; }
      const mapBtn = e.target.closest('[data-map]');
      if (mapBtn) {
        const name = mapBtn.dataset.map;
        const src = config.mapImages?.[name];
        openModal(name, src
          ? `<img src="${escapeHtml(src)}" alt="Mapa ${escapeHtml(name)}" class="map-preview" onerror="this.style.display='none'">`
          : '<p class="modal-note">Imagen no disponible para este mapa.</p>');
        return;
      }

      if (e.target.closest('#btnEmptyRoster')) { openRosterModal(); return; }
      const id = e.target.id;
      if (id === 'btnApplyImport') applyImport();
      if (id === 'btnDownloadJson') downloadCurrentJson();
      if (id === 'btnRestoreData') {
        localStorage.removeItem(storageKey('snapshot'));
        localStorage.removeItem(storageKey('bracket'));
        localStorage.removeItem(config.storagePrefix + 'chat_members');
        localStorage.removeItem(config.storagePrefix + 'chat_members_updated');
        localStorage.removeItem(config.storagePrefix + 'rosterSource');
        state.chatMembers = null;
        state.chatMembersUpdated = null;
        state.rosterSource = 'manual';
        updateAll(); closeModal();
      }
      if (id === 'btnSaveRoster') saveRosterFromModal();
      if (id === 'btnSyncChat') {
        if (!$('#refreshFeedback')) openRosterModal();
        else syncSpainChatMembers($('#refreshFeedback'));
      }
      if (id === 'btnApplyChatJson') {
        const raw = $('#chatJsonTextarea').value.trim();
        let parsed;
        try { parsed = JSON.parse(raw); } catch { parsed = raw; }
        try {
          const merge = $('#chatMergeOffline')?.checked ?? false;
          const count = await applyChatMembers(parsed, { merge });
          $('#refreshFeedback').innerHTML = `<div class="modal-success">✓ ${count} miembro(s) de #Spain (online + desconectados) guardados. Se cargarán en cada recarga.</div>`;
        } catch (err) {
          $('#refreshFeedback').innerHTML = `<div class="modal-error">✕ ${escapeHtml(err.message)}</div>`;
        }
      }
      if (id === 'btnRefreshSb') refreshFromShieldBattery();
      if (id === 'btnCloseSim') closeModal();
    });

    $('#btnSimulate')?.addEventListener('click', () => {
      const ok = simulatePendingMatches();
      openModal('Simulación de Playoffs',
        `<p>${ok ? 'Se han simulado los partidos pendientes con los jugadores de tu lista.' : 'Todos los partidos ya tienen resultado.'}</p>
         <div class="modal-actions"><button type="button" class="btn btn--primary btn--sm" id="btnCloseSim">Ver cuadro actualizado</button></div>`);
    });

    $('#btnResetBracket')?.addEventListener('click', () => {
      localStorage.removeItem(storageKey('bracket'));
      updateAll();
    });
  };

  /* ------------------- INICIO ------------------- */
  bindEvents();
  updateAll();
  setInterval(renderCountdown, 1000);

  const ensureSeason = (seasonInfo) => {
    if (!seasonInfo || seasonInfo.id == null) return null;
    const id = `sb-${seasonInfo.id}`;
    let season = seasons.find((s) => s.id === id);
    if (!season) {
      season = {
        id,
        name: seasonInfo.name || `Season ${seasonInfo.id}`,
        shortName: `S${seasonInfo.id}`,
        status: 'En curso',
        sourceUrl: 'https://shieldbattery.net/ladder/1v1',
        apiUrl: 'https://shieldbattery.net/api/1/ladder/1v1',
        snapshot: { lastUpdated: Date.now(), season: { ...seasonInfo }, users: [], players: [] }
      };
      seasons.unshift(season);
    }
    season.snapshot = season.snapshot || { users: [], players: [] };
    season.snapshot.season = { ...(season.snapshot.season || {}), ...seasonInfo };
    if (seasonInfo.name) season.name = season.name.includes('(Actual)') ? `${seasonInfo.name} (Actual)` : seasonInfo.name;
    return season;
  };

  const syncSeasonStatuses = (currentSeasonId) => {
    const now = Date.now();
    seasons.forEach((s) => {
      const endDate = s.snapshot?.season?.endDate;
      const isCurrent = currentSeasonId && s.id === currentSeasonId;
      const ended = !isCurrent && Number.isFinite(endDate) && endDate <= now;
      s.status = ended ? 'Finalizada' : (isCurrent ? 'En curso' : (s.status || 'Finalizada'));
      s.name = s.name.replace(' (Actual)', '');
      if (isCurrent) s.name = `${s.snapshot?.season?.name || s.name} (Actual)`;
    });
  };

  /** Aplica un payload completo (#Spain + puntos de ladder) sin dejar jugadores fuera del canal. */
  const applyChatPayload = async (data, { merge = false } = {}) => {
    if (!data || !Array.isArray(data.users) || !data.users.length) return false;
    await applyChatMembers(data, { merge });

    const inferredSeason = data.season || (() => {
      const sid = (data.players || []).find((p) => p && p.seasonId != null)?.seasonId;
      return sid != null ? { id: sid } : null;
    })();
    const payloadSeason = ensureSeason(inferredSeason);
    const currentSeasonId = payloadSeason?.id || seasons.find((s) => s.status === 'En curso')?.id || null;
    syncSeasonStatuses(currentSeasonId);

    if (Array.isArray(data.players)) {
      const bySeason = new Map();
      data.players.forEach((p) => {
        if (!p || p.userId == null) return;
        const sid = p.seasonId != null ? `sb-${p.seasonId}` : (payloadSeason?.id || null);
        if (!sid) return;
        if (!bySeason.has(sid)) bySeason.set(sid, []);
        bySeason.get(sid).push(p);
      });
      if (!bySeason.size && payloadSeason) bySeason.set(payloadSeason.id, data.players.filter((p) => p && p.userId != null));

      bySeason.forEach((players, seasonId) => {
        const season = seasons.find((s) => s.id === seasonId);
        if (!season) return;
        const isFinalized = season.status === 'Finalizada' && seasonId !== currentSeasonId;
        if (isFinalized && getSnapshot(seasonId).players?.length) return; // congelado
        const snap = getSnapshot(seasonId);
        const byUser = new Map((snap.players || []).map((p) => [String(p.userId), p]));
        players.forEach((p) => byUser.set(String(p.userId), p));
        const next = { ...snap, players: [...byUser.values()] };
        if (data.lastUpdated) next.lastUpdated = data.lastUpdated;
        if (payloadSeason && seasonId === payloadSeason.id && data.season) next.season = { ...(snap.season || {}), ...data.season };
        saveJson(storageKey('snapshot', seasonId), next);
      });
    }



    if (currentSeasonId && state.seasonId && getSeason(state.seasonId).status === 'Finalizada') {
      // mantener la temporada seleccionada por el usuario
    } else if (currentSeasonId && (!state.seasonId || getSeason(state.seasonId).status === 'Finalizada')) {
      state.seasonId = currentSeasonId;
    }
    updateAll();
    return true;
  };

  /** En Netlify: consulta la Function en cada recarga (token en el servidor, nunca en el navegador). */
  const syncFromNetlify = async () => {
    try {
      const res = await fetch('/.netlify/functions/spain-members', { cache: 'no-store' });
      if (!res.ok) return false;
      return await applyChatPayload(await res.json(), { merge: false });
    } catch { return false; }
  };

  /* En cada recarga: Netlify Function en vivo; si no, js/chat-members.js generado localmente. */
  if (location.protocol === 'https:' || location.hostname === 'localhost') {
    syncFromNetlify().then((ok) => {
      if (ok) return;
      const generated = window.SSL_CHAT_MEMBERS;
      if (generated && Array.isArray(generated.users) && generated.users.length) {
        applyChatPayload(generated, { merge: true }).catch(() => {});
      } else if (state.rosterSource === 'chat' && (config.corsProxy || config.authToken)) {
        syncSpainChatMembers();
      }
    });
  } else {
    const generated = window.SSL_CHAT_MEMBERS;
    if (generated && Array.isArray(generated.users) && generated.users.length) {
      applyChatPayload(generated, { merge: true }).catch(() => {});
    }
  }
})();
