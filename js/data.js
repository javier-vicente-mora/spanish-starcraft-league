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
      id: 'sb-11',
      name: '2026 - Season 2 (Actual)',
      shortName: 'S2',
      status: 'En curso',
      sourceUrl: 'https://shieldbattery.net/ladder/1v1',
      apiUrl: 'https://shieldbattery.net/api/1/ladder/1v1',
      snapshot: {
        lastUpdated: 1798643914113,
        season: {
          id: 11,
          name: '2026 - Season 2',
          startDate: 1787554800000,
          endDate: 1798761600000,
          divisionTableVersion: 1
        },
        users: [
          {
            id: 1874,
            name: 'MaSoKa',
            created: 1615581305606,
            avatarUrl: 'https://cdn.shieldbattery.net/user-avatars/74/JY/74JYObw2DVHYGp22ciesU.jpeg'
          }
        ],
        players: [
          {
            rank: 7629,
            userId: 1874,
            matchmakingType: '1v1',
            seasonId: 11,
            rating: 1048.6825,
            points: 1213.58,
            bonusUsed: 592.8259,
            lifetimeGames: 25,
            wins: 2,
            losses: 8,
            pWins: 2,
            pLosses: 8,
            tWins: 0,
            tLosses: 0,
            zWins: 0,
            zLosses: 0,
            rWins: 0,
            rLosses: 0,
            rPWins: 0,
            rPLosses: 0,
            rTWins: 0,
            rTLosses: 0,
            rZWins: 0,
            rZLosses: 0,
            lastPlayedDate: 1793209748140
          }
        ]
      }
    },
    {
      id: 'sb-10',
      name: '2026 - Season 1',
      shortName: 'S1',
      status: 'Finalizada',
      sourceUrl: 'https://shieldbattery.net/ladder/1v1/10',
      apiUrl: 'https://shieldbattery.net/api/1/ladder/1v1/10',
      snapshot: {
        lastUpdated: 1798643899306,
        season: {
          id: 10,
          name: '2026 - Season 1',
          startDate: 1773522000000,
          endDate: 1787554800000,
          divisionTableVersion: 1
        },
        users: [],
        players: []
      }
    }
  ]
};
