const CHAT_URL = 'https://shieldbattery.net/api/1/chat/75/users3';
const LADDER_URL = 'https://shieldbattery.net/api/1/ladder/1v1';
const MAPS_URL = 'https://shieldbattery.net/api/1/maps';
const CACHE_MS = 60 * 1000;
let cache = null;

const fetchJson = async (url, headers = {}) => {
  const res = await fetch(url, { headers: { Accept: 'application/json', ...headers } });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return res.json();
};

exports.handler = async () => {
  const auth = process.env.SB_AUTH_HEADER;
  if (!auth) {
    return {
      statusCode: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ error: 'Falta SB_AUTH_HEADER en las variables de entorno de Netlify.' })
    };
  }
  if (cache && Date.now() - cache.at < CACHE_MS) {
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' },
      body: JSON.stringify(cache.data)
    };
  }
  try {
    const authHeader = /^Bearer\s+/i.test(auth) ? auth : `Bearer ${auth}`;
    const chatRes = await fetch(CHAT_URL, { headers: { Authorization: authHeader, Accept: 'application/json' } });
    if (chatRes.status === 401 || chatRes.status === 403) {
      return {
        statusCode: 502,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ error: 'El token de ShieldBattery caducó. Renueva SB_AUTH_HEADER en Netlify.' })
      };
    }
    if (!chatRes.ok) {
      return {
        statusCode: 502,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ error: `ShieldBattery #Spain respondió HTTP ${chatRes.status}` })
      };
    }
    const chat = await chatRes.json();
    const rawUsers = Array.isArray(chat) ? chat : (chat.users || chat.memberIds || []);
    const users = rawUsers.map((u) => {
      if (typeof u === 'number' || typeof u === 'string') return { id: String(u), name: '', avatarUrl: '' };
      return {
        id: String(u.id ?? u.userId ?? ''),
        name: String(u.name || u.nick || ''),
        avatarUrl: String(u.avatarUrl || u.avatar || '')
      };
    }).filter((u) => u.id || u.name);
    const memberIds = new Set(users.map((u) => u.id).filter(Boolean));

    let players = [];
    let season = null;
    let lastUpdated = null;
    try {
      const ladderRes = await fetch(LADDER_URL, { headers: { Accept: 'application/json' } });
      if (ladderRes.ok) {
        const ladder = await ladderRes.json();
        season = ladder.season || null;
        lastUpdated = ladder.lastUpdated || null;
        const infoById = new Map((ladder.users || []).map((u) => [String(u.id), u]));
        users.forEach((u) => {
          const info = infoById.get(u.id);
          if (info) {
            if (!u.name && (info.name || info.nick)) u.name = String(info.name || info.nick);
            if (!u.avatarUrl && info.avatarUrl) u.avatarUrl = String(info.avatarUrl);
          }
        });
        players = (ladder.players || []).filter((p) => memberIds.has(String(p.userId)));
      }
    } catch (_) {}

    let recentMaps = [];
    let mapStats = [];
    try {
      const mapsData = await fetchJson(MAPS_URL);
      const allMaps = Array.isArray(mapsData.maps) ? mapsData.maps : [];
      const mapNameById = new Map(allMaps.map((m) => [String(m.id), String(m.name || '')]));
      const currentSeasonId = season?.id != null ? String(season.id) : null;
      const seasonStart = season?.startDate ? Number(season.startDate) : null;

      const histories = await Promise.all(users.filter((u) => u.id).map(async (u) => {
        try {
          const h = await fetchJson(`https://shieldbattery.net/api/1/users/${encodeURIComponent(u.id)}/match-history`);
          const games = Array.isArray(h.games) ? h.games : [];
          return games
            .filter((g) => g && g.config?.gameSource === 'MATCHMAKING' && g.config?.gameSourceExtra?.type === '1v1' && !g.resultsExempt)
            .map((g) => {
              const mapName = mapNameById.get(String(g.mapId)) || null;
              const me = Array.isArray(g.results) ? g.results.find((r) => Array.isArray(r) && String(r[0]) === String(u.id)) : null;
              const result = me?.[1]?.result || null;
              return {
                userId: String(u.id),
                userName: String(u.name || ''),
                mapId: g.mapId ? String(g.mapId) : null,
                mapName,
                startTime: g.startTime || null,
                result
              };
            })
            .filter((g) => g.mapName && (!seasonStart || !g.startTime || Number(g.startTime) >= seasonStart));
        } catch (_) { return []; }
      }));

      recentMaps = histories.flat();
      const counts = new Map();
      recentMaps.forEach((g) => { counts.set(g.mapName, (counts.get(g.mapName) || 0) + 1); });
      mapStats = [...counts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([name, count]) => ({ name, count }));
      void currentSeasonId;
    } catch (_) {}

    const data = {
      updatedAt: Date.now(),
      onlineOnly: false,
      users,
      players,
      season,
      lastUpdated,
      recentMaps,
      mapStats
    };
    cache = { at: Date.now(), data };
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' },
      body: JSON.stringify(data)
    };
  } catch (err) {
    return {
      statusCode: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ error: err?.message || 'Error al consultar ShieldBattery.' })
    };
  }
};
