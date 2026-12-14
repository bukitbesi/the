/* PLUS expressway toll (NSE, NKVE, ELITE) between popular plaza pairs in Peninsular Malaysia. Every rate was read
   one pair at a time from the official PLUS toll calculator (plus.com.my) on 14 December 2026, for all five classes:
   1 car, SUV, MPV, pickup, van, minibus; 2 two-axle lorry; 3 lorry with three or more axles, car with trailer or
   caravan; 4 taxi; 5 bus. The closed toll system charges the same both ways: Jalan Duta and Skudai, and Juru and
   Skudai, were read in both directions and matched to the sen, so each pair is stored once and found either way.
   Pairs where PLUS shows N/A are kept in NA and never estimated. Penang Bridge, Second Link and the flat-rate city
   highways are outside this data. */
(function (root) {
  'use strict';
  var FACTS = {
    verified: '2026-12-14', source: 'https://www.plus.com.my/', classes: 5,
    reverseChecked: [['jalan-duta', 'skudai'], ['juru', 'skudai']]
  };
  var PLAZAS = [
    ["jitra", "Jitra", 'kdh'],
    ["alor-setar-utara", "Alor Setar Utara", 'kdh'],
    ["sungai-petani-utara", "Sungai Petani Utara", 'kdh'],
    ["sungai-dua", "Sungai Dua", 'png'],
    ["juru", "Juru", 'png'],
    ["bandar-cassia", "Bandar Cassia (Plaza B/Batu Kawan)", 'png'],
    ["taiping-utara", "Taiping Utara", 'prk'],
    ["kuala-kangsar", "Kuala Kangsar", 'prk'],
    ["ipoh-utara", "Ipoh Utara", 'prk'],
    ["ipoh-selatan", "Ipoh Selatan", 'prk'],
    ["simpang-pulai", "Simpang Pulai", 'prk'],
    ["gopeng", "Gopeng", 'prk'],
    ["tapah", "Tapah", 'prk'],
    ["tanjung-malim", "Tanjung Malim", 'prk'],
    ["rawang", "Rawang", 'sel'],
    ["jalan-duta", "Jalan Duta", 'kl'],
    ["shah-alam", "Shah Alam", 'sel'],
    ["sungai-besi", "Sungai Besi", 'sel'],
    ["klia", "KLIA", 'sel'],
    ["bandar-baru-nilai", "Bandar Baru Nilai", 'ns'],
    ["seremban", "Seremban", 'ns'],
    ["senawang", "Senawang", 'ns'],
    ["port-dickson-utara", "Port Dickson Utara", 'ns'],
    ["simpang-ampat", "Simpang Ampat", 'mlk'],
    ["ayer-keroh", "Ayer Keroh", 'mlk'],
    ["jasin", "Jasin", 'mlk'],
    ["tangkak", "Tangkak", 'jhr'],
    ["pagoh", "Pagoh", 'jhr'],
    ["yong-peng-utara", "Yong Peng Utara", 'jhr'],
    ["ayer-hitam", "Ayer Hitam", 'jhr'],
    ["kulai", "Kulai", 'jhr'],
    ["senai-utara", "Senai Utara", 'jhr'],
    ["skudai", "Skudai", 'jhr'],
    ["bangunan-sultan-iskandar", "Bangunan Sultan Iskandar", 'jhr']
  ];
  var ROUTES = {
    'jalan-duta|tapah': [15.91, 29.2, 38.9, 7.95, 11.97],
    'jalan-duta|ipoh-selatan': [21.73, 39.7, 52.9, 10.82, 16.24],
    'jalan-duta|simpang-pulai': [20.34, 37.2, 49.6, 10.17, 15.25],
    'jalan-duta|gopeng': [19.27, 35.3, 47, 9.68, 14.43],
    'jalan-duta|kuala-kangsar': [24.6, 45, 59.9, 12.3, 18.37],
    'jalan-duta|taiping-utara': [28.78, 52.5, 70, 14.35, 21.48],
    'jalan-duta|tanjung-malim': [7.79, 14.2, 18.9, 3.85, 5.82],
    'jalan-duta|juru': [35.51, 64.9, 86.5, 17.71, 26.57],
    'jalan-duta|bandar-cassia': [34.96, 63.6, 84.8, 17.44, 26.17],
    'jalan-duta|alor-setar-utara': [45.51, 83, 110.6, 22.79, 34.11],
    'jalan-duta|sungai-petani-utara': [39.2, 71.5, 95.3, 19.59, 29.35],
    'jalan-duta|jitra': [47.48, 86.6, 115.4, 23.77, 35.85],
    'jalan-duta|skudai': [38.54, 70.5, 94, 19.35, 28.86],
    'jalan-duta|ayer-hitam': [31.24, 57.2, 76.2, 15.66, 23.45],
    'jalan-duta|pagoh': [24.35, 44.5, 59.3, 12.22, 18.2],
    'jalan-duta|bangunan-sultan-iskandar': [42.63, 78.2, 104.2, 21.39, 31.88],
    'jalan-duta|tangkak': [21.24, 38.8, 51.7, 10.66, 15.91],
    'jalan-duta|ayer-keroh': [18.29, 33.4, 44.5, 9.18, 13.69],
    'jalan-duta|simpang-ampat': [15.83, 29.1, 38.7, 7.95, 11.89],
    'jalan-duta|seremban': [10.58, 19.5, 25.9, 5.33, 7.95],
    'jalan-duta|senawang': [11.48, 21.1, 28.1, 5.82, 8.61],
    'skudai|senawang': [27.31, 49.9, 66.5, 13.61, 20.42],
    'sungai-besi|seremban': [5.25, 9.6, 12.8, 2.62, 3.94],
    'sungai-besi|senawang': [6.07, 11.2, 14.9, 3.03, 4.59],
    'sungai-besi|bandar-baru-nilai': [3.2, 5.8, 7.7, 1.56, 2.38],
    'sungai-besi|ayer-keroh': [12.87, 23.5, 31.4, 6.4, 9.68],
    'sungai-besi|simpang-ampat': [10.5, 19.1, 25.5, 5.25, 7.87],
    'sungai-besi|jasin': [14.68, 26.8, 35.8, 7.3, 10.99],
    'sungai-besi|skudai': [33.21, 60.7, 80.9, 16.56, 24.85],
    'sungai-besi|bangunan-sultan-iskandar': [37.3, 68.4, 91.1, 18.6, 27.87],
    'sungai-besi|kulai': [31.82, 58.2, 77.6, 15.91, 23.86],
    'sungai-besi|ayer-hitam': [25.91, 47.3, 63.1, 12.96, 19.43],
    'sungai-besi|pagoh': [18.94, 34.6, 46.1, 9.43, 14.19],
    'sungai-besi|tangkak': [15.83, 28.9, 38.6, 7.87, 11.89],
    'sungai-besi|yong-peng-utara': [23.7, 43.3, 57.8, 11.89, 17.79],
    'sungai-besi|senai-utara': [32.88, 60, 80.1, 16.4, 24.6],
    'ipoh-selatan|senai-utara': [57.81, 105.7, 140.9, 28.95, 43.3],
    'gopeng|bandar-cassia': [15.77, 28.6, 38.2, 7.93, 11.82],
    'gopeng|juru': [16.32, 29.9, 39.9, 8.2, 12.22],
    'gopeng|alor-setar-utara': [26.32, 48, 64, 13.28, 19.76],
    'gopeng|sungai-petani-utara': [20.01, 36.5, 48.7, 10.08, 15],
    'gopeng|skudai': [55.76, 101.9, 135.9, 27.88, 41.74],
    'gopeng|ayer-keroh': [35.42, 64.8, 86.4, 17.79, 26.57],
    'juru|ayer-keroh': [51.58, 94.4, 125.8, 25.83, 38.7],
    'juru|skudai': [71.91, 131.5, 175.3, 36, 53.87],
    'juru|alor-setar-utara': [10, 18.1, 24.1, 5.08, 7.54],
    'skudai|alor-setar-utara': [81.91, 149.6, 199.4, 41.08, 61.41],
    'skudai|ayer-keroh': [20.34, 37.2, 49.6, 10.17, 15.25],
    'klia|juru': [40.75, 74.3, 98.8, 20.58, 30.59],
    'shah-alam|juru': [36, 65.9, 87.8, 18.04, 27.06],
    'shah-alam|skudai': [36.33, 66.4, 88.5, 18.12, 27.22],
    'klia|skudai': [33.37, 60.8, 80.9, 16.89, 25.09],
    'rawang|skudai': [39.44, 72.2, 96.2, 19.76, 29.6],
    'rawang|gopeng': [16.65, 30.4, 40.5, 8.28, 12.46],
    'shah-alam|gopeng': [19.84, 36.3, 48.4, 9.92, 14.92],
    'klia|gopeng': [24.6, 44.7, 59.4, 12.46, 18.53],
    'klia|ayer-keroh': [13.04, 23.5, 31.2, 6.72, 9.84],
    'shah-alam|ayer-keroh': [15.99, 29.1, 38.8, 7.95, 11.97],
    'rawang|ayer-keroh': [19.19, 35.1, 46.7, 9.59, 14.35],
    'rawang|juru': [32.8, 60, 80, 16.4, 24.6]
  };
  var NA = ['jalan-duta|ipoh-utara', 'jalan-duta|sungai-dua', 'jalan-duta|port-dickson-utara', 'sungai-besi|port-dickson-utara', 'ipoh-selatan|juru', 'ipoh-selatan|bandar-cassia'];
  var STATES = {
    kdh: ['Kedah', 'Kedah'], png: ['Penang', 'Pulau Pinang'], prk: ['Perak', 'Perak'], sel: ['Selangor', 'Selangor'],
    kl: ['Kuala Lumpur', 'Kuala Lumpur'], ns: ['Negeri Sembilan', 'Negeri Sembilan'], mlk: ['Melaka', 'Melaka'], jhr: ['Johor', 'Johor']
  };
  var BY = {};
  PLAZAS.forEach(function (p, i) { BY[p[0]] = { id: p[0], name: p[1], state: p[2], order: i }; });
  var NA_SET = {};
  NA.forEach(function (k) { NA_SET[k] = 1; });

  function plaza(id) { return BY[id] || null; }
  function key(a, b) { return a + '|' + b; }

  // Rates for one pair, read direction first, then the reverse (same price both ways on PLUS).
  function lookup(from, to) {
    if (!BY[from] || !BY[to]) return { status: 'unknown' };
    if (from === to) return { status: 'same' };
    if (ROUTES[key(from, to)]) return { status: 'ok', rates: ROUTES[key(from, to)].slice(), reverse: false };
    if (ROUTES[key(to, from)]) return { status: 'ok', rates: ROUTES[key(to, from)].slice(), reverse: true };
    if (NA_SET[key(from, to)] || NA_SET[key(to, from)]) return { status: 'na' };
    return { status: 'none' };
  }

  // Exits that have a checked rate (or a known N/A) from this plaza, in road order north to south.
  function exitsFor(from) {
    var out = [];
    PLAZAS.forEach(function (p) {
      var s = lookup(from, p[0]).status;
      if (s === 'ok' || s === 'na') out.push(p[0]);
    });
    return out;
  }

  var r2 = function (n) { return Math.round(n * 100) / 100; };
  function calculate(input) {
    var from = BY[input.from] ? input.from : 'jalan-duta';
    var to = BY[input.to] ? input.to : exitsFor(from)[0];
    var cls = Math.min(5, Math.max(1, parseInt(input.cls, 10) || 1));
    var ways = input.ret === 'yes' ? 2 : 1;
    var trips = Math.min(400, Math.max(1, parseInt(input.trips, 10) || 1));
    var l = lookup(from, to);
    var one = l.status === 'ok' ? l.rates[cls - 1] : null;
    return {
      from: from, to: to, cls: cls, ways: ways, trips: trips, status: l.status, reverse: !!l.reverse,
      rates: l.rates || null, oneWay: one, total: one === null ? null : r2(one * ways * trips)
    };
  }

  // Every checked pair once, as stored (entry, exit, rates), for build-time tables.
  function routes() {
    return Object.keys(ROUTES).map(function (k) { var p = k.split('|'); return { from: p[0], to: p[1], rates: ROUTES[k].slice() }; });
  }

  var api = { FACTS: FACTS, PLAZAS: PLAZAS, STATES: STATES, NA: NA, plaza: plaza, lookup: lookup, exitsFor: exitsFor, calculate: calculate, routes: routes };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TBBToll = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
