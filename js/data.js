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
    },
    {
      id: 'sb-11',
      name: '2026 - Season 2',
      shortName: 'S2',
      status: 'Finalizada',
      sourceUrl: 'https://shieldbattery.net/ladder/1v1/11',
      apiUrl: 'https://shieldbattery.net/api/1/ladder/1v1/11',
      snapshot: {
        lastUpdated: 1798795623924,
        season: {
          id: 11,
          name: '2026 - Season 2',
          startDate: 1787554800000,
          endDate: 1798761600000,
          divisionTableVersion: 1
        },
        users: [
                    {
                              "id": 1874,
                              "name": "MaSoKa",
                              "avatarUrl": "https://cdn.shieldbattery.net/user-avatars/rl/7q/rl7qAclJCzddAFren7leZ.png"
                    },
                    {
                              "id": 6141,
                              "name": "GonzaLoVe",
                              "avatarUrl": null
                    },
                    {
                              "id": 16092,
                              "name": "dyva_D",
                              "avatarUrl": null
                    },
                    {
                              "id": 16320,
                              "name": "b0nesapart",
                              "avatarUrl": null
                    },
                    {
                              "id": 16556,
                              "name": "MrDurbuz",
                              "avatarUrl": "https://cdn.shieldbattery.net/user-avatars/qN/NL/qNNLTIdbYVF_mllS0V7tO.png"
                    },
                    {
                              "id": 19287,
                              "name": "ksks564",
                              "avatarUrl": null
                    },
                    {
                              "id": 26455,
                              "name": "Nitx",
                              "avatarUrl": null
                    },
                    {
                              "id": 27805,
                              "name": "AR7ANIS",
                              "avatarUrl": "https://cdn.shieldbattery.net/user-avatars/BO/FD/BOFDQB_vBQiUytEDGN6bO.jpeg"
                    }
          ],
        players: [
                    {
                              "userId": 16556,
                              "matchmakingType": "1v1",
                              "seasonId": 11,
                              "rank": 4137,
                              "rating": 1187.4032,
                              "points": 8131.755,
                              "bonusUsed": 3427.697,
                              "wins": 43,
                              "losses": 54,
                              "lifetimeGames": 97,
                              "pWins": 43,
                              "pLosses": 53,
                              "tWins": 0,
                              "tLosses": 0,
                              "zWins": 0,
                              "zLosses": 0,
                              "rWins": 0,
                              "rLosses": 1,
                              "rPWins": 0,
                              "rPLosses": 0,
                              "rTWins": 0,
                              "rTLosses": 1,
                              "rZWins": 0,
                              "rZLosses": 0,
                              "lastPlayedDate": 1797973928753
                    },
                    {
                              "userId": 26455,
                              "matchmakingType": "1v1",
                              "seasonId": 11,
                              "rank": 4219,
                              "rating": 1184.255,
                              "points": 8068.848,
                              "bonusUsed": 3504.267,
                              "wins": 26,
                              "losses": 19,
                              "lifetimeGames": 45,
                              "pWins": 12,
                              "pLosses": 7,
                              "tWins": 14,
                              "tLosses": 12,
                              "zWins": 0,
                              "zLosses": 0,
                              "rWins": 0,
                              "rLosses": 0,
                              "rPWins": 0,
                              "rPLosses": 0,
                              "rTWins": 0,
                              "rTLosses": 0,
                              "rZWins": 0,
                              "rZLosses": 0,
                              "lastPlayedDate": 1798407704602
                    },
                    {
                              "userId": 16320,
                              "matchmakingType": "1v1",
                              "seasonId": 11,
                              "rank": 5313,
                              "rating": 1190.0629,
                              "points": 7047.678,
                              "bonusUsed": 2371.9866,
                              "wins": 35,
                              "losses": 43,
                              "lifetimeGames": 78,
                              "pWins": 35,
                              "pLosses": 43,
                              "tWins": 0,
                              "tLosses": 0,
                              "zWins": 0,
                              "zLosses": 0,
                              "rWins": 0,
                              "rLosses": 0,
                              "rPWins": 0,
                              "rPLosses": 0,
                              "rTWins": 0,
                              "rTLosses": 0,
                              "rZWins": 0,
                              "rZLosses": 0,
                              "lastPlayedDate": 1794820689983
                    },
                    {
                              "userId": 27805,
                              "matchmakingType": "1v1",
                              "seasonId": 11,
                              "rank": 6753,
                              "rating": 1278.8105,
                              "points": 3966.009,
                              "bonusUsed": 1984.9202,
                              "wins": 4,
                              "losses": 5,
                              "lifetimeGames": 9,
                              "pWins": 4,
                              "pLosses": 5,
                              "tWins": 0,
                              "tLosses": 0,
                              "zWins": 0,
                              "zLosses": 0,
                              "rWins": 0,
                              "rLosses": 0,
                              "rPWins": 0,
                              "rPLosses": 0,
                              "rTWins": 0,
                              "rTLosses": 0,
                              "rZWins": 0,
                              "rZLosses": 0,
                              "lastPlayedDate": 1798376002993
                    },
                    {
                              "userId": 19287,
                              "matchmakingType": "1v1",
                              "seasonId": 11,
                              "rank": 7635,
                              "rating": 1219.5024,
                              "points": 1983.409,
                              "bonusUsed": 992.4534,
                              "wins": 2,
                              "losses": 4,
                              "lifetimeGames": 6,
                              "pWins": 2,
                              "pLosses": 2,
                              "tWins": 0,
                              "tLosses": 2,
                              "zWins": 0,
                              "zLosses": 0,
                              "rWins": 0,
                              "rLosses": 0,
                              "rPWins": 0,
                              "rPLosses": 0,
                              "rTWins": 0,
                              "rTLosses": 0,
                              "rZWins": 0,
                              "rZLosses": 0,
                              "lastPlayedDate": 1797623029389
                    },
                    {
                              "userId": 1874,
                              "matchmakingType": "1v1",
                              "seasonId": 11,
                              "rank": 7953,
                              "rating": 955.8139,
                              "points": 1213.58,
                              "bonusUsed": 595.8522,
                              "wins": 2,
                              "losses": 11,
                              "lifetimeGames": 28,
                              "pWins": 2,
                              "pLosses": 11,
                              "tWins": 0,
                              "tLosses": 0,
                              "zWins": 0,
                              "zLosses": 0,
                              "rWins": 0,
                              "rLosses": 0,
                              "rPWins": 0,
                              "rPLosses": 0,
                              "rTWins": 0,
                              "rTLosses": 0,
                              "rZWins": 0,
                              "rZLosses": 0,
                              "lastPlayedDate": 1798736574919
                    },
                    {
                              "userId": 6141,
                              "matchmakingType": "1v1",
                              "seasonId": 11,
                              "rank": 8116,
                              "rating": 1578.3877,
                              "points": 991.978,
                              "bonusUsed": 496.0072,
                              "wins": 1,
                              "losses": 1,
                              "lifetimeGames": 40,
                              "pWins": 1,
                              "pLosses": 1,
                              "tWins": 0,
                              "tLosses": 0,
                              "zWins": 0,
                              "zLosses": 0,
                              "rWins": 0,
                              "rLosses": 0,
                              "rPWins": 0,
                              "rPLosses": 0,
                              "rTWins": 0,
                              "rTLosses": 0,
                              "rZWins": 0,
                              "rZLosses": 0,
                              "lastPlayedDate": 1796086818365
                    },
                    {
                              "userId": 16092,
                              "matchmakingType": "1v1",
                              "seasonId": 11,
                              "rank": 8928,
                              "rating": 1017.80273,
                              "points": 665.1868,
                              "bonusUsed": 289.41895,
                              "wins": 3,
                              "losses": 15,
                              "lifetimeGames": 18,
                              "pWins": 3,
                              "pLosses": 14,
                              "tWins": 0,
                              "tLosses": 0,
                              "zWins": 0,
                              "zLosses": 0,
                              "rWins": 0,
                              "rLosses": 1,
                              "rPWins": 0,
                              "rPLosses": 0,
                              "rTWins": 0,
                              "rTLosses": 0,
                              "rZWins": 0,
                              "rZLosses": 1,
                              "lastPlayedDate": 1792606139611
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
