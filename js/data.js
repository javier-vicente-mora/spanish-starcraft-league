/* ==========================================================================
   js/data.js · Datos de la Spanish StarCraft League
   --------------------------------------------------------------------------
   FUENTE: https://shieldbattery.net/ladder/1v1
   API:    https://shieldbattery.net/api/1/ladder/1v1

   ★ JUGADORES DE LA LIGA = MIEMBROS DE #Spain EN SHIELDBATTERY ★
   URL del canal:  https://shieldbattery.net/chat/75/Spain
   API de miembros: https://shieldbattery.net/api/1/chat/75/users3 (requiere sesión)

   La lista de jugadores se sincroniza desde ese canal. Mientras no haya sesión
   autenticada, se usa `config.selectedPlayers` como lista inicial y puedes
   pegar el JSON de miembros desde «Gestionar jugadores».
   ========================================================================== */

const SSL_DATA = {
  config: {
    /* ---- LISTA INICIAL (se sustituye por los miembros de #Spain al sincronizar) ---- */
    selectedPlayers: ['MaSoKa'],

    /* ---- Canal #Spain · fuente de miembros/jugadores ---- */
    chatUrl: 'https://shieldbattery.net/chat/75/Spain',
    chatApiUrl: 'https://shieldbattery.net/api/1/chat/75/users3',
    usersBatchApiUrl: 'https://shieldbattery.net/api/1/users/batch-info',
    // Token opcional si sincronizas desde un dominio propio (NUNCA lo pongas en un repo público):
    authToken: '',

    /* ---- Endpoints de ShieldBattery ---- */
    ladderPageUrl: 'https://shieldbattery.net/ladder/1v1',
    ladderApiUrl: 'https://shieldbattery.net/api/1/ladder/1v1',
    // Si el navegador bloquea CORS, configura aquí tu propio proxy, p. ej.:
    // corsProxy: 'https://mi-proxy.example/?url=',
    corsProxy: '',

    /* ---- Puntos y clasificación ---- */
    useShieldBatteryPoints: true, // usa los "points" reales de ShieldBattery
    pointsPerWin: 3,              // regla SSL alternativa si se desactiva la anterior
    pointsPerLoss: 0,
    streakThreshold: 3,
    streakBonus: 1,
    qualificationSlots: 8,
    tieBreakers: ['points', 'winrate', 'h2h', 'mapDiff'],
    storagePrefix: 'ssl_sb_v1_',

    /* ---- Mapas del circuito ---- */
    maps: ['Fighting Spirit 1.4', 'KnockOut 1.4', 'Backrooms 1.1', 'Attitude 2.1', 'Polypoid 1.75', 'Circuit Breakers 1.6'],
    mapImages: {
      'Fighting Spirit 1.4': 'img/maps/fighting-spirit.jpg',
      'KnockOut 1.4': 'img/maps/knockout.jpg',
      'Backrooms 1.1': 'img/maps/backrooms.jpg',
      'Attitude 2.1': 'img/maps/attitude.jpg',
      'Polypoid 1.75': 'img/maps/polypoid.jpg',
      'Circuit Breakers 1.6': 'img/maps/circuit-breakers.jpg'
    }
  },

  /* Metadatos de razas de Brood War */
  races: {
    T: { label: 'Terran', icon: 'img/terran.png', color: '#E5A93C' },
    Z: { label: 'Zerg', icon: 'img/zerg.png', color: '#C8102E' },
    P: { label: 'Protoss', icon: 'img/protoss.png', color: '#FFE08A' },
    R: { label: 'Random', icon: 'img/race-random.svg', color: '#FFE08A' }
  },

  /* ==========================================================================
     TEMPORADAS · cada una guarda un snapshot real (formato API ShieldBattery)
     Users: { id, name, avatarUrl } · Players: fila de ranking 1v1
     ========================================================================== */
  seasons: [
    {
      id: 'sb-12',
      name: '2027 - Season 1 (Actual)',
      shortName: 'S1',
      status: 'En curso',
      sourceUrl: 'https://shieldbattery.net/ladder/1v1',
      apiUrl: 'https://shieldbattery.net/api/1/ladder/1v1',
      snapshot: {
        lastUpdated: 1798795593409,
        season: {
          id: 12,
          name: '2027 - Season 1',
          startDate: 1798761600000,
          endDate: null,
          divisionTableVersion: 2
        },
        users: [
          {
            id: 1874,
            name: 'MaSoKa',
            avatarUrl: 'https://cdn.shieldbattery.net/user-avatars/74/JY/74JYObw2DVHYGp22ciesU.jpeg'
          }
        ],
        players: []
      }
    }
  ]
};
