(function () {
  'use strict';

  /* ================= 常量 ================= */
  var DB_KEY = 'xiaoxu.db.v1';
  var THEME_KEY = 'xiaoxu.theme.v1';

  var ITEM_TYPES = [
    { k: '手机', e: '📱' }, { k: '电脑', e: '💻' }, { k: '耳机', e: '🎧' },
    { k: '相机', e: '📷' }, { k: '游戏', e: '🎮' }, { k: '配件', e: '🔌' },
    { k: '其他', e: '📦' }
  ];

  var EXPENSE_CATS = [
    { k: '餐饮', e: '🍜', c: '#F2C063' }, { k: '交通', e: '🚇', c: '#7FB3E8' },
    { k: '购物', e: '🛍️', c: '#F09BB4' }, { k: '娱乐', e: '🎮', c: '#B3A6F2' },
    { k: '居住', e: '🏠', c: '#6FD3A7' }, { k: '医疗', e: '💊', c: '#F29B9B' },
    { k: '其他', e: '✨', c: '#B9C4BC' }
  ];

  var WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  var EMOJI_SET = ['📱','💻','🎧','📷','🎮','⌨️','🖱️','🔋','📺','⌚','🚲','🏠','👓','🪥','📞','💳','🍱','☕','🚇','🛒','🎬','🎫','💊','🐱','📚','✈️','🎁','✨'];
  var COLOR_SET = ['#8FB8F5','#F2C063','#6FD3A7','#F09BB4','#B3A6F2','#F29B9B','#A9D18E','#E3B48C','#8FD3E8','#B9C4BC'];

  /* ================= 状态 ================= */
  var db = load();
  var ui = {
    tab: 'assets',
    filter: 'active',
    editItem: null,
    editRecord: null,
    itemCat: '手机',
    recordCat: '餐饮',
    armedDelete: null,
    pendingRetired: false,
    pendingImages: [],
    statsMode: 'day',
    statDay: null,
    ledgerDay: null,
    ledgerWeek: null,
    statWeek: null,
    sortMode: (function () { try { return localStorage.getItem('xiaoxu.sort') || 'time'; } catch (e) { return 'time'; } })(),
    ledgerMonth: (function () { return dateStr(new Date()).slice(0, 7); })(),
    memoTapGuard: 0,
    ledgerScope: (function () {
      try { return localStorage.getItem('xiaoxu.scope') || 'month'; } catch (e) { return 'month'; }
    })(),
    catKey: null,
    catRange: null,
    catKind: 'item',
    newEmoji: '✨',
    newColor: '#8FB8F5',
    editEvent: null,
    editMemo: null,
    catFrom: null,
    eventKind: 'up',
    viewerIndex: -1,
    overlay: null,
    overlays: [],
    armedSession: null
  };

  /* ================= 存储 ================= */
  function normalize(d) {
    d = d || {};
    d.items = (d.items || []).map(function (i) {
      i.note = i.note || '';
      i.images = i.images || [];
      return i;
    });
    d.customItemCats = d.customItemCats || [];
    d.customExpCats = d.customExpCats || [];
    d.events = d.events || [];
    d.memos = d.memos || [];
    d.records = d.records || [];
    d.sessions = d.sessions || [];
    var t = d.timer || {};
    d.timer = {
      running: !!t.running,
      startedAt: Number(t.startedAt) || 0,
      accumulated: Number(t.accumulated) || 0,
      reported: Number(t.reported) || 0,
      sessionStart: Number(t.sessionStart) || 0
    };
    return d;
  }

  function load() {
    try {
      var raw = localStorage.getItem(DB_KEY);
      if (raw) return normalize(JSON.parse(raw));
    } catch (e) { }
    return normalize({});
  }

  function save() {
    try {
      var s = JSON.stringify(db);
      if (s.length > 4600000) {
        toast('存储快满了，建议删掉一些凭证图片');
      }
      localStorage.setItem(DB_KEY, s);
      return true;
    } catch (e) {
      toast('保存失败：本地存储空间不足');
      return false;
    }
  }

  /* ================= 工具 ================= */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }

  function parseDate(s) {
    if (!s) return today();
    var p = String(s).split('-');
    var d = new Date(+p[0], (+p[1]) - 1, +p[2] || 1);
    d.setHours(0, 0, 0, 0);
    return isNaN(d.getTime()) ? today() : d;
  }

  function dayDiff(a, b) { return Math.round((b - a) / 86400000); }

  function money(n) {
    n = Number(n) || 0;
    var neg = n < 0; n = Math.abs(n);
    var s = n.toFixed(2).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s.join('.');
  }
  function yuan(n) { return '¥' + money(n); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 1900);
  }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#1E6B4C';
  }

  function itemTypes() {
    var out = ITEM_TYPES.slice();
    (db.customItemCats || []).forEach(function (c) { out.push({ k: c.k, e: c.e, custom: true }); });
    return out;
  }

  function expCats() {
    var out = EXPENSE_CATS.slice();
    (db.customExpCats || []).forEach(function (c) { out.push({ k: c.k, e: c.e, c: c.c, custom: true }); });
    return out;
  }

  function itemIcon(k) {
    var list = itemTypes();
    for (var i = 0; i < list.length; i++) if (list[i].k === k) return list[i].e;
    return '📦';
  }

  function usedColors() {
    var used = {};
    EXPENSE_CATS.forEach(function (c) { used[String(c.c).toLowerCase()] = c.k; });
    (db.customExpCats || []).forEach(function (c) {
      if (c.c) used[String(c.c).toLowerCase()] = c.k;
    });
    return used;
  }

  function nextFreeColor(skipKey) {
    var used = usedColors();
    for (var i = 0; i < COLOR_SET.length; i++) {
      var key = COLOR_SET[i].toLowerCase();
      if (!used[key] || used[key] === skipKey) return COLOR_SET[i];
    }
    return COLOR_SET[0];
  }

  function dedupeCategoryColors() {
    var used = {};
    EXPENSE_CATS.forEach(function (c) { used[String(c.c).toLowerCase()] = c.k; });
    var changed = false;
    (db.customExpCats || []).forEach(function (c) {
      var key = c.c ? String(c.c).toLowerCase() : '';
      if (!key || used[key]) {
        c.c = nextFreeColor(c.k);
        changed = true;
        key = c.c.toLowerCase();
      }
      used[key] = c.k;
    });
    if (changed) save();
  }

  function catInfo(k) {
    var list = expCats();
    for (var i = 0; i < list.length; i++) if (list[i].k === k) return list[i];
    return EXPENSE_CATS[EXPENSE_CATS.length - 1];
  }

  function daysUsed(item) {
    var start = parseDate(item.date);
    var end = item.retired && item.retiredDate ? parseDate(item.retiredDate) : today();
    var d = dayDiff(start, end) + 1;
    return d < 1 ? 1 : d;
  }

  function perDay(item) { return (Number(item.price) || 0) / daysUsed(item); }
  function monthKey(s) { return (s || '').slice(0, 7); }
  function curMonth() { return dateStr(new Date()).slice(0, 7); }
  function shiftMonth(key, delta) {
    var y = +key.slice(0, 4), m = +key.slice(5, 7) - 1;
    var d = new Date(y, m + delta, 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1);
  }
  function monthTitle(key) {
    var y = +key.slice(0, 4), m = +key.slice(5, 7);
    return (y === new Date().getFullYear() ? '' : (y + ' 年 ')) + m + ' 月';
  }
  function setLedgerMonth(mk) {
    ui.ledgerMonth = mk;
    var y = +mk.slice(0, 4), m = +mk.slice(5, 7) - 1;
    var last = new Date(y, m + 1, 0);
    var d = (mk === curMonth()) ? today() : last;
    ui.statDay = dateStr(d);
    ui.statWeek = dateStr(mondayOf(d));
    renderLedger();
    renderStats();
  }

  function shiftDayStr(str, delta) {
    var d = parseDate(str);
    d.setDate(d.getDate() + delta);
    return dateStr(d);
  }

  function bucketBounds() {
    var mk = ui.ledgerMonth;
    var y = +mk.slice(0, 4), m = +mk.slice(5, 7) - 1;
    var lo = new Date(y, m, 1);
    var hi = (mk === curMonth()) ? today() : new Date(y, m + 1, 0);
    return { lo: lo, hi: hi };
  }

  function mondayOf(d) {
    var t = new Date(d);
    t.setHours(0, 0, 0, 0);
    var wd = (t.getDay() + 6) % 7;
    t.setDate(t.getDate() - wd);
    return t;
  }

  function weekSum(offset) {
    var t = today();
    var wd = (t.getDay() + 6) % 7;
    var s0 = new Date(t); s0.setDate(s0.getDate() - wd - offset * 7);
    var e0 = new Date(s0); e0.setDate(e0.getDate() + 7);
    return sumInRange(s0, e0);
  }
  function thisMonth() { return dateStr(new Date()).slice(0, 7); }
  function fmtDayWeek(s) {
    var d = parseDate(s);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 · ' + WEEK[d.getDay()];
  }
  function hhmmss(ms) {
    var t = Math.floor(ms / 1000);
    return pad(Math.floor(t / 3600)) + ':' + pad(Math.floor(t % 3600 / 60)) + ':' + pad(t % 60);
  }
  function durText(ms) {
    var m = Math.round(ms / 60000);
    if (m < 1) return '不足 1 分钟';
    if (m < 60) return m + ' 分钟';
    var h = Math.floor(m / 60), r = m % 60;
    return r ? h + ' 小时 ' + r + ' 分' : h + ' 小时';
  }

  /* ================= 主题 ================= */
  function currentTheme() { return localStorage.getItem(THEME_KEY) || 'auto'; }

  /* 系统夜间状态：优先由原生侧推送（WebView 的 prefers-color-scheme 跟随宿主主题，不可靠） */
  var sysDark = false;
  try {
    sysDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  } catch (e) { }

  window.__setSystemDark = function (v) {
    sysDark = !!v;
    if (currentTheme() === 'auto') {
      applyTheme();
      renderStats();
      renderFocusChart();
    }
  };

  function applyTheme() {
    var t = currentTheme();
    var dark = true; /* 仅深色主题 */
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#11150F' : '#F5F6F3');

    if (window.XiaoXuNative && XiaoXuNative.setBars) {
      try { XiaoXuNative.setBars(dark ? '#11150F' : '#F5F6F3', !dark); } catch (e) { }
    }

    var chips = document.querySelectorAll('#themeChips .chip');
    for (var i = 0; i < chips.length; i++) {
      chips[i].classList.toggle('is-on', chips[i].getAttribute('data-theme') === t);
    }
  }

  function setTheme(t) {
    localStorage.setItem(THEME_KEY, t);
    applyTheme();
    renderStats();
  }

  /* ================= 渲染：顶部 ================= */
  function renderTop() {
    var d = new Date();
    document.getElementById('topDate').textContent =
      (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WEEK[d.getDay()];
  }

  /* ================= 渲染：资产 ================= */
  function renderAssets() {
    var all = db.items.slice();
    var active = all.filter(function (i) { return !i.retired; });
    var retired = all.filter(function (i) { return i.retired; });

    var total = 0, daily = 0;
    active.forEach(function (i) { total += Number(i.price) || 0; daily += perDay(i); });

    document.getElementById('assetTotal').textContent = yuan(total);
    document.getElementById('assetDaily').textContent = yuan(daily) + ' / 天';
    document.getElementById('assetBadge').textContent = active.length + ' 在用 / ' + retired.length + ' 退役';

    var manual = ui.sortMode === 'manual';
    var list = ui.filter === 'active' ? active.slice() : (ui.filter === 'retired' ? retired.slice() : all.slice());

    if (manual) {
      list.sort(function (a, b) { return db.items.indexOf(a) - db.items.indexOf(b); });
    } else if (ui.sortMode === 'price') {
      list.sort(function (a, b) { return (Number(b.price) || 0) - (Number(a.price) || 0); });
    } else {
      list.sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    }

    var filterEl = document.getElementById('assetFilter');
    if (filterEl) filterEl.hidden = false;
    var hintEl = document.getElementById('filterHint');
    if (hintEl) hintEl.hidden = true;

    var label = document.getElementById('sortLabel');
    if (label) label.textContent = (ui.sortMode === 'price' ? '价格' : '时间');

    var opts = document.querySelectorAll('#sortPop [data-sort]');
    for (var oi = 0; oi < opts.length; oi++) {
      opts[oi].classList.toggle('is-on', opts[oi].getAttribute('data-sort') === ui.sortMode);
    }

    var host = document.getElementById('assetList');
    if (!list.length) {
      host.innerHTML = '';
      document.getElementById('assetEmpty').hidden = false;
      return;
    }
    document.getElementById('assetEmpty').hidden = true;

    host.innerHTML = list.map(function (i) {
      var d = daysUsed(i);
      var clip = (i.images && i.images.length) ? '<span class="item-clip">📎' + i.images.length + '</span>' : '';
      return '<div class="item' + (i.retired ? ' is-retired' : '') + '" data-item="' + i.id + '">' +
        '<div class="item-icon">' + itemIcon(i.cat) + '</div>' +
        '<div class="item-name">' + esc(i.name) + (i.retired ? '<span class="item-tag">退役</span>' : '') + '</div>' +
        '<div class="item-price">' + yuan(i.price) + '</div>' +
        '<div class="item-meta">' +
        '<span>' + d + ' 天 ' + clip + '</span>' +
        (i.retired ? '<span>已退役</span>' : '<span class="per">' + money(perDay(i)) + '/天</span>') +
        '</div></div>';
    }).join('');
  }

  /* ================= 渲染：记账 ================= */
  function ledgerRange() {
    if (ui.ledgerScope === 'today') {
      var d = parseDate(ui.ledgerDay || dateStr(today()));
      return {
        start: d,
        end: new Date(d.getTime() + 86400000),
        label: (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日',
        step: 'day'
      };
    }
    if (ui.ledgerScope === 'week') {
      var ws = parseDate(ui.ledgerWeek || dateStr(mondayOf(today())));
      var we = new Date(ws.getTime() + 7 * 86400000);
      var last = new Date(we.getTime() - 86400000);
      return {
        start: ws,
        end: we,
        label: (ws.getMonth() + 1) + '/' + ws.getDate() + ' – ' + (last.getMonth() + 1) + '/' + last.getDate(),
        step: 'week'
      };
    }
    var y = +ui.ledgerMonth.slice(0, 4), m = +ui.ledgerMonth.slice(5, 7) - 1;
    return {
      start: new Date(y, m, 1),
      end: new Date(y, m + 1, 1),
      label: monthTitle(ui.ledgerMonth),
      step: 'month'
    };
  }

  function renderLedger() {
    var r = ledgerRange();
    var scope = ui.ledgerScope;

    var list = db.records.filter(function (rec) {
      var d = parseDate(rec.date);
      return d >= r.start && d < r.end;
    });

    var sum = 0;
    list.forEach(function (rec) { sum += Number(rec.amount) || 0; });

    var monthSum = 0;
    var mkOfRange = monthKey(dateStr(r.start));
    db.records.forEach(function (rec) {
      if (monthKey(rec.date) === monthKey(scope === 'month' ? ui.ledgerMonth : dateStr(r.start))) {
        monthSum += Number(rec.amount) || 0;
      }
    });

    var todaySum = 0;
    var tstr = dateStr(new Date());
    db.records.forEach(function (rec) { if (rec.date === tstr) todaySum += Number(rec.amount) || 0; });

    var labelEl = document.getElementById('monthLabel');
    if (scope === 'today') {
      labelEl.textContent = (dateStr(r.start) === tstr) ? '今日支出' : (r.label + '支出');
    } else if (scope === 'week') {
      var thisMonday = dateStr(mondayOf(today()));
      labelEl.textContent = (dateStr(r.start) === thisMonday) ? '本周支出' : r.label;
    } else {
      labelEl.textContent = r.label + '支出';
    }

    document.getElementById('monthTotal').textContent = yuan(sum);
    document.getElementById('monthCount').textContent = list.length + ' 笔';
    document.getElementById('todayTotal').textContent = scope === 'today'
      ? ('本月 ' + yuan(monthSum))
      : ('今日 ' + yuan(todaySum));

    var prev = document.getElementById('prevMonth');
    var next = document.getElementById('nextMonth');
    prev.disabled = false;
    if (scope === 'today') next.disabled = dateStr(r.start) >= tstr;
    else if (scope === 'week') next.disabled = dateStr(r.start) >= dateStr(mondayOf(today()));
    else next.disabled = ui.ledgerMonth >= curMonth();

    var scopeBtns = document.querySelectorAll('#scopeSwitch [data-scope]');
    for (var si = 0; si < scopeBtns.length; si++) {
      scopeBtns[si].classList.toggle('is-on', scopeBtns[si].getAttribute('data-scope') === scope);
    }

    var wNow = weekSum(0), wPrev = weekSum(1);
    document.getElementById('weekNow').textContent = yuan(wNow);
    document.getElementById('weekPrev').textContent = yuan(wPrev);
    var deltaEl = document.getElementById('weekDelta');
    if (wPrev > 0) {
      var diff = Math.round((wNow - wPrev) / wPrev * 100);
      deltaEl.textContent = (diff >= 0 ? '↑ ' : '↓ ') + Math.abs(diff) + '%';
      deltaEl.className = 'week-delta ' + (diff >= 0 ? 'up' : 'down');
    } else {
      deltaEl.textContent = wNow > 0 ? '新增' : '';
      deltaEl.className = 'week-delta';
    }

    var map = {};
    list.forEach(function (rec) {
      var k = rec.cat || '其他';
      map[k] = (map[k] || 0) + (Number(rec.amount) || 0);
    });
    var rows = Object.keys(map).map(function (k) { return { k: k, v: map[k] }; })
      .sort(function (a, b) { return b.v - a.v; });
    var max = rows.length ? rows[0].v : 1;

    var catNote = document.getElementById('catNote');
    if (catNote) {
      catNote.textContent = scope === 'today' ? '按日 · 点记录可编辑'
        : (scope === 'week' ? '按周 · 点记录可编辑' : '按月 · 点记录可编辑');
    }

    document.getElementById('catEmpty').hidden = rows.length > 0;
    document.getElementById('catEmpty').textContent =
      scope === 'today' ? '这一天没有支出' : (scope === 'week' ? '这一周没有支出' : '本月还没有支出');

    document.getElementById('catSummary').innerHTML = rows.map(function (row) {
      var c = catInfo(row.k);
      var pct = Math.max(6, Math.round(row.v / max * 100));
      return '<div class="cat" data-cat="' + esc(row.k) + '">' +
        '<div class="cat-top"><span class="cat-name"><span>' + c.e + '</span>' + esc(row.k) + '</span>' +
        '<span class="cat-amt">' + yuan(row.v) + '</span></div>' +
        '<div class="cat-bar"><i style="width:' + pct + '%;background:' + c.c + '"></i></div></div>';
    }).join('');

    var sorted = list.slice().sort(function (a, b) {
      if (a.date === b.date) return (b.ts || 0) - (a.ts || 0);
      return (b.date || '').localeCompare(a.date || '');
    });
    document.getElementById('recordNote').textContent = sorted.length ? '共 ' + sorted.length + ' 笔' : '';

    var groups = {}, order = [];
    sorted.forEach(function (rec) {
      if (!groups[rec.date]) { groups[rec.date] = []; order.push(rec.date); }
      groups[rec.date].push(rec);
    });

    var host = document.getElementById('recordList');
    if (!sorted.length) {
      host.innerHTML = '';
      document.getElementById('recordEmpty').hidden = false;
      return;
    }
    document.getElementById('recordEmpty').hidden = true;

    host.innerHTML = order.map(function (day) {
      var dayRows = groups[day];
      var daySum = dayRows.reduce(function (s2, rec) { return s2 + (Number(rec.amount) || 0); }, 0);
      var head = '<div class="rec-day-head"><span>' + fmtDayWeek(day) + '</span>' +
        '<span class="rec-day-sum">' + yuan(daySum) + '</span></div>';
      var body = dayRows.map(function (rec) {
        var c = catInfo(rec.cat);
        return '<div class="rec" data-rec="' + rec.id + '">' +
          '<div class="rec-icon" style="background:' + c.c + '1F">' + c.e + '</div>' +
          '<div class="rec-main"><div class="rec-name">' + esc(rec.name) + '</div>' +
          '<div class="rec-meta">' + esc(rec.cat || '其他') + '</div></div>' +
          '<div class="rec-amt">-' + money(rec.amount) + '</div>' +
          '<span class="rec-go">›</span></div>';
      }).join('');
      return '<div class="rec-day">' + head + body + '</div>';
    }).join('');
  }

  /* ================= 渲染：计时 ================= */
  var C = 2 * Math.PI * 104;
  var timerHandle = null;

  function elapsedMs() {
    var t = db.timer;
    var base = Number(t.accumulated) || 0;
    if (t.running) base += Date.now() - Number(t.startedAt || 0);
    return base;
  }

  function todaySessions() {
    var t = dateStr(new Date());
    return db.sessions.filter(function (s) { return dateStr(new Date(s.start)) === t; });
  }

  function renderTimer() {
    if (!document.getElementById('timerTime')) return;
    var ms = elapsedMs();
    document.getElementById('timerTime').textContent = hhmmss(ms);
    document.getElementById('timerState').textContent =
      db.timer.running ? '专注中' : (ms > 0 ? '已暂停' : '准备开始');

    var p = (ms % 3600000) / 3600000;
    var ring = document.getElementById('ringFg');
    ring.style.strokeDasharray = C;
    ring.style.strokeDashoffset = C * (1 - p);

    document.getElementById('btnTimer').textContent =
      db.timer.running ? '暂停' : (ms > 0 ? '继续' : '开始');

    var list = todaySessions();
    var sum = list.reduce(function (s, x) { return s + x.dur; }, 0);
    if (db.timer.running && db.timer.sessionStart &&
      dateStr(new Date(db.timer.sessionStart)) === dateStr(new Date())) {
      sum += Math.max(0, Date.now() - Number(db.timer.startedAt || 0));
    }
    document.getElementById('todayFocus').textContent = sum >= 3600000
      ? (sum / 3600000).toFixed(1) + 'h' : Math.round(sum / 60000) + 'm';
    document.getElementById('todayCount').textContent = list.length;

    var all = db.sessions.slice().sort(function (a, b) { return b.start - a.start; }).slice(0, 40);
    document.getElementById('sessionNote').textContent = all.length ? '点记录可删除' : '';
    var host = document.getElementById('sessionList');
    if (!all.length) {
      host.innerHTML = '';
      document.getElementById('sessionEmpty').hidden = false;
      return;
    }
    document.getElementById('sessionEmpty').hidden = true;
    host.innerHTML = all.map(function (s) {
      var d = new Date(s.start);
      var armed = ui.armedSession === s.id;
      return '<div class="session' + (armed ? ' is-armed' : '') + '" data-sid="' + s.id + '">' +
        '<span class="session-time">' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' +
        pad(d.getHours()) + ':' + pad(d.getMinutes()) + '</span>' +
        '<span class="session-dur">' + (armed ? '再点一次删除' : durText(s.dur)) + '</span></div>';
    }).join('');
  }

  function startTicker() {
    if (timerHandle) clearInterval(timerHandle);
    timerHandle = setInterval(function () {
      if (ui.tab === 'timer') renderTimer();
    }, 1000);
  }

  /* ================= 统计 ================= */
  function sumInRange(a, b) {
    var s = 0;
    db.records.forEach(function (r) {
      var d = parseDate(r.date);
      if (d >= a && d < b) s += Number(r.amount) || 0;
    });
    return s;
  }

  function seriesFor(mode) {
    var mk = ui.ledgerMonth;
    var y = +mk.slice(0, 4), m = +mk.slice(5, 7) - 1;
    var mStart = new Date(y, m, 1);
    var mEnd = new Date(y, m + 1, 1);
    var labels = [], values = [], start, end;

    if (mode === 'day') {
      var days = Math.round((mEnd - mStart) / 86400000);
      for (var i = 0; i < days; i++) {
        var d = new Date(y, m, i + 1);
        var dn = new Date(y, m, i + 2);
        labels.push((d.getMonth() + 1) + '/' + d.getDate());
        values.push(sumInRange(d, dn));
      }
      start = mStart; end = mEnd;
    } else if (mode === 'week') {
      var first = new Date(y, m, 1);
      var wd = (first.getDay() + 6) % 7;
      var w = new Date(first);
      w.setDate(w.getDate() - wd);
      start = new Date(w);
      while (w < mEnd) {
        var we = new Date(w);
        we.setDate(we.getDate() + 7);
        labels.push((w.getMonth() + 1) + '/' + w.getDate());
        values.push(sumInRange(w, we));
        w = we;
      }
      end = mEnd;
    } else {
      for (var k = 5; k >= 0; k--) {
        var mm = new Date(y, m - k, 1);
        labels.push((mm.getMonth() + 1) + '月');
        values.push(sumInRange(mm, new Date(mm.getFullYear(), mm.getMonth() + 1, 1)));
      }
      start = new Date(y, m - 5, 1);
      end = mEnd;
    }
    return { labels: labels, values: values, start: start, end: end };
  }

  function lineSvg(values) {
    var W = 320, H = 138, padL = 6, padR = 6, padT = 14, padB = 18;
    var max = Math.max.apply(null, values.concat([1]));
    var n = values.length;
    var green = cssVar('--green');

    function x(i) { return padL + (W - padL - padR) * (n > 1 ? i / (n - 1) : 0.5); }
    function y(v) { return H - padB - (H - padT - padB) * (v / max); }

    var pts = values.map(function (v, i) { return [x(i), y(v)]; });
    var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (var i = 1; i < n - 1; i++) {
      var xc = (pts[i][0] + pts[i + 1][0]) / 2;
      var yc = (pts[i][1] + pts[i + 1][1]) / 2;
      d += ' Q' + pts[i][0].toFixed(1) + ' ' + pts[i][1].toFixed(1) + ' ' + xc.toFixed(1) + ' ' + yc.toFixed(1);
    }
    if (n > 1) d += ' L' + pts[n - 1][0].toFixed(1) + ' ' + pts[n - 1][1].toFixed(1);
    var area = d + ' L' + pts[n - 1][0].toFixed(1) + ' ' + (H - padB) + ' L' + pts[0][0].toFixed(1) + ' ' + (H - padB) + ' Z';

    var grid = '';
    for (var g = 0; g < 3; g++) {
      var gy = padT + (H - padT - padB) * g / 2;
      grid += '<line x1="0" y1="' + gy + '" x2="' + W + '" y2="' + gy +
        '" stroke="currentColor" stroke-opacity=".08" stroke-width="1"/>';
    }

    var last = pts[n - 1];
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" style="color:var(--muted)">' +
      '<defs><linearGradient id="xlg" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' + green + '" stop-opacity=".22"/>' +
      '<stop offset="100%" stop-color="' + green + '" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      grid +
      '<path d="' + area + '" fill="url(#xlg)"/>' +
      '<path d="' + d + '" fill="none" stroke="' + green + '" stroke-width="2.2" ' +
      'stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="3.2" fill="' + green + '"/>' +
      '</svg>';
  }

  function barValuesSvg(values, highlightIndex) {
    var W = 320, H = 118, gap = 3, padB = 2;
    var max = Math.max.apply(null, values.concat([1]));
    var n = values.length;
    var bw = (W - gap * (n - 1)) / n;
    var green = cssVar('--green');
    var soft = cssVar('--bg-2');

    var bars = values.map(function (v, i) {
      var h = v > 0 ? Math.max(3, (H - 6) * (v / max)) : 1.5;
      var x = i * (bw + gap);
      var y = H - padB - h;
      var isHi = i === highlightIndex;
      var fill = v > 0 ? green : soft;
      var op = v > 0 ? (isHi ? 1 : 0.42) : 1;
      return '<rect class="bar" data-idx="' + i + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) +
        '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) +
        '" rx="' + Math.min(2.5, bw / 2).toFixed(1) +
        '" fill="' + fill + '" opacity="' + op + '" style="cursor:pointer"/>';
    }).join('');

    return '<svg viewBox="0 0 ' + W + ' ' + (H + padB) + '" preserveAspectRatio="none">' + bars + '</svg>';
  }

  function donutSvg(rows, total) {
    var R = 52, CIRC = 2 * Math.PI * R;
    var acc = 0;
    var card = cssVar('--card') || '#ffffff';
    var out = '';

    rows.forEach(function (r) {
      var c = catInfo(r.k);
      var frac = total ? r.v / total : 0;
      var len = CIRC * frac;
      var dash = Math.max(len - 2.2, 0).toFixed(2) + ' ' + (CIRC - Math.max(len - 2.2, 0)).toFixed(2);
      var off = (-acc).toFixed(2);

      /* 先用卡片底色画一圈略粗的，形成 1px 描边 */
      out += '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="' + card + '" stroke-width="19.5" ' +
        'stroke-dasharray="' + dash + '" stroke-dashoffset="' + off + '"/>';

      out += '<circle class="pie-seg" data-cat="' + esc(r.k) + '" cx="60" cy="60" r="' + R + '" ' +
        'fill="none" stroke="' + c.c + '" stroke-width="17" ' +
        'stroke-dasharray="' + dash + '" stroke-dashoffset="' + off + '" style="cursor:pointer"/>';

      acc += len;
    });

    if (!rows.length) {
      out = '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="currentColor" ' +
        'stroke-opacity=".12" stroke-width="17"/>';
    }

    return '<svg viewBox="0 0 120 120">' + out + '</svg>';
  }

  function renderStats() {
    if (document.getElementById('statsPage').hidden) return;

    var mk = ui.ledgerMonth;
    var mode = ui.statsMode;
    var s = seriesFor(mode);

    var y = +mk.slice(0, 4), m = +mk.slice(5, 7) - 1;
    var dim = new Date(y, m + 1, 0).getDate();
    var now = new Date();
    var elapsed = (mk === curMonth()) ? now.getDate() : dim;

    var mStart = new Date(y, m, 1), mEnd = new Date(y, m + 1, 1);
    var monthTotal = sumInRange(mStart, mEnd);

    var big, bigNote;
    if (mode === 'day') {
      big = monthTotal / Math.max(1, elapsed);
      bigNote = '日均';
    } else if (mode === 'week') {
      big = monthTotal / Math.max(1, s.values.length);
      bigNote = '周均';
    } else {
      big = monthTotal;
      bigNote = monthTitle(mk);
    }

    /* 饼图范围：日=选定某天，周=选定某周，月=所选月 */
    var pStart, pEnd, pNote;
    if (mode === 'day') {
      if (!ui.statDay) ui.statDay = dateStr(today());
      var dn = parseDate(ui.statDay);
      pStart = dn;
      pEnd = new Date(dn.getTime() + 86400000);
      pNote = (dn.getMonth() + 1) + '月' + dn.getDate() + '日';
    } else if (mode === 'week') {
      if (!ui.statWeek) ui.statWeek = dateStr(mondayOf(today()));
      var ws = parseDate(ui.statWeek);
      pStart = ws;
      pEnd = new Date(ws.getTime() + 7 * 86400000);
      var we2 = new Date(pEnd.getTime() - 86400000);
      pNote = (ws.getMonth() + 1) + '/' + ws.getDate() + ' – ' + (we2.getMonth() + 1) + '/' + we2.getDate();
    } else {
      pStart = mStart; pEnd = mEnd;
      pNote = monthTitle(mk).replace(/\s/g, '');
    }

    /* 查看对象导航 */
    var nav = document.getElementById('bucketNav');
    nav.hidden = (mode === 'month');
    var bLo = mStart;
    var bHi = (mk === curMonth()) ? today() : new Date(y, m + 1, 0);

    if (mode === 'day') {
      document.getElementById('bucketLabel').textContent =
        (pStart.getMonth() + 1) + ' 月 ' + pStart.getDate() + ' 日 · ' + WEEK[pStart.getDay()];
      document.getElementById('bucketPrev').disabled = pStart <= bLo;
      document.getElementById('bucketNext').disabled = pStart >= bHi;
    } else if (mode === 'week') {
      document.getElementById('bucketLabel').textContent = pNote;
      document.getElementById('bucketPrev').disabled = pStart <= mondayOf(bLo);
      document.getElementById('bucketNext').disabled = pStart >= mondayOf(bHi);
    }

    document.getElementById('statsMonth').textContent =
      (+mk.slice(0, 4)) + ' 年 ' + (+mk.slice(5, 7)) + ' 月';
    document.getElementById('statsPrev').disabled = false;
    document.getElementById('statsNext').disabled = mk >= curMonth();

    document.getElementById('chartLabel').textContent =
      mode === 'day' ? (monthTitle(mk) + ' · 每日') :
      (mode === 'week' ? (monthTitle(mk) + ' · 每周') : '近 6 个月');
    document.getElementById('chartTotal').textContent = yuan(big);
    document.getElementById('chartAvg').textContent = bigNote;

    ui.statRange = { start: pStart, end: pEnd, label: pNote };
    if (mode === 'day') {
      var hi = parseDate(ui.statDay || dateStr(today())).getDate() - 1;
      document.getElementById('lineChart').innerHTML = barValuesSvg(s.values, hi);
    } else {
      document.getElementById('lineChart').innerHTML = lineSvg(s.values);
    }

    var axis = s.labels.filter(function (_, i) {
      return i === 0 || i === s.labels.length - 1 || i === Math.floor((s.labels.length - 1) / 2);
    });
    document.getElementById('lineAxis').innerHTML =
      '<span>' + axis[0] + '</span><span>' + (axis[1] || '') + '</span><span>' + axis[2] + '</span>';

    var map = {}, count = 0;
    db.records.forEach(function (r) {
      var d = parseDate(r.date);
      if (d >= pStart && d < pEnd) {
        var k = r.cat || '其他';
        map[k] = (map[k] || 0) + (Number(r.amount) || 0);
        count++;
      }
    });
    var rows = Object.keys(map).map(function (k) { return { k: k, v: map[k] }; })
      .sort(function (a, b) { return b.v - a.v; });

    var sum = rows.reduce(function (a, r) { return a + r.v; }, 0);
    document.getElementById('pieTotal').textContent = yuan(sum);
    document.getElementById('pieChart').innerHTML = donutSvg(rows, sum);
    document.getElementById('pieEmpty').hidden = rows.length > 0;
    document.getElementById('chartAvg').textContent = pNote + ' · ' + count + ' 笔';

    /* 与上月对比 */
    var py2 = (m === 0) ? y - 1 : y;
    var pm2 = (m === 0) ? 11 : m - 1;
    var prevStart = new Date(py2, pm2, 1);
    var prevEnd = new Date(y, m, 1);
    var prevTotal = sumInRange(prevStart, prevEnd);
    var prevDays = Math.round((prevEnd - prevStart) / 86400000);

    var curBase, prevBase, cmpText;
    if (mode === 'month') {
      curBase = monthTotal; prevBase = prevTotal; cmpText = '较上月';
    } else if (mode === 'week') {
      curBase = monthTotal / Math.max(1, s.values.length);
      prevBase = prevTotal / Math.max(1, Math.round(prevDays / 7));
      cmpText = '较上月同周数';
    } else {
      curBase = monthTotal / Math.max(1, elapsed);
      prevBase = prevTotal / Math.max(1, prevDays);
      cmpText = '较上月同期';
    }

    var dEl = document.getElementById('chartDelta');
    var pill = document.getElementById('deltaPill');
    var dTxt = document.getElementById('deltaText');
    if (prevBase > 0) {
      var pct = Math.round((curBase - prevBase) / prevBase * 100);
      dEl.hidden = false;
      pill.textContent = (pct >= 0 ? '↑ ' : '↓ ') + Math.abs(pct) + '%';
      pill.className = 'delta-pill ' + (pct >= 0 ? 'up' : 'down');
      dTxt.textContent = cmpText;
    } else if (curBase > 0) {
      dEl.hidden = false;
      pill.textContent = '新增';
      pill.className = 'delta-pill';
      dTxt.textContent = '上月无支出';
    } else {
      dEl.hidden = true;
    }

    document.getElementById('pieLegend').innerHTML = rows.slice(0, 5).map(function (r) {
      var c = catInfo(r.k);
      var pct = sum ? Math.round(r.v / sum * 100) : 0;
      return '<div class="legend-row" data-cat="' + esc(r.k) + '" style="cursor:pointer">' +
        '<span class="legend-dot" style="background:' + c.c + '"></span>' +
        '<span class="legend-name">' + esc(r.k) + '</span>' +
        '<span class="legend-val">' + pct + '%</span></div>';
    }).join('');
  }

  function pushOverlay(name) {
    if (!ui.overlays) ui.overlays = [];
    ui.overlays.push(name);
    ui.overlay = name;
  }

  function popOverlay() {
    if (!ui.overlays) ui.overlays = [];
    ui.overlays.pop();
    ui.overlay = ui.overlays.length ? ui.overlays[ui.overlays.length - 1] : null;
    return ui.overlay;
  }

  function openStats() {
    pushOverlay('stats');
    var p = document.getElementById('statsPage');
    p.hidden = false;
    p.classList.remove('is-closing');
    renderStats();
  }

  function closeStats() {
    var p = document.getElementById('statsPage');
    p.classList.add('is-closing');
    setTimeout(function () {
      p.hidden = true;
      p.classList.remove('is-closing');
      popOverlay();
    }, 190);
  }

  /* ================= 图片查看 ================= */
  var zoom = { scale: 1, x: 0, y: 0, dist0: 0, scale0: 1, sx: 0, sy: 0, ox: 0, oy: 0, lastTap: 0 };

  function applyZoom() {
    var img = document.querySelector('#viewerBody img');
    if (!img) return;
    img.style.transform = 'translate(' + zoom.x + 'px,' + zoom.y + 'px) scale(' + zoom.scale + ')';
  }

  function resetZoom() {
    zoom.scale = 1; zoom.x = 0; zoom.y = 0;
    var img = document.querySelector('#viewerBody img');
    if (img) {
      img.classList.remove('zoomed');
      img.style.transform = '';
    }
  }

  function openViewer(idx) {
    ui.viewerIndex = idx;
    pushOverlay('viewer');
    var img = ui.pendingImages[idx];
    if (!img) return;
    document.getElementById('viewerBody').innerHTML =
      '<img src="' + img + '" alt="" draggable="false">';
    document.getElementById('viewer').hidden = false;
    resetZoom();
  }

  function closeViewer() {
    document.getElementById('viewer').hidden = true;
    document.getElementById('viewerBody').innerHTML = '';
    ui.viewerIndex = -1;
    popOverlay();
    resetZoom();
  }

  function saveViewerImage() {
    var src = ui.pendingImages[ui.viewerIndex];
    if (!src) return;
    if (window.XiaoXuNative && XiaoXuNative.saveImage) {
      XiaoXuNative.saveImage(src, 'numera-' + Date.now() + '.jpg');
    } else {
      toast('当前环境不支持保存');
    }
  }

  window.__onExport = window.__onExport || function () { };

  function viewerTouchStart(e) {
    var img = document.querySelector('#viewerBody img');
    if (!img) return;

    if (e.touches.length === 2) {
      var dx = e.touches[0].clientX - e.touches[1].clientX;
      var dy = e.touches[0].clientY - e.touches[1].clientY;
      zoom.dist0 = Math.sqrt(dx * dx + dy * dy) || 1;
      zoom.scale0 = zoom.scale;
      return;
    }

    if (e.touches.length === 1) {
      var now = Date.now();
      var t = e.touches[0];

      if (now - zoom.lastTap < 300) {
        // 双击放大/还原
        if (zoom.scale > 1) {
          zoom.scale = 1; zoom.x = 0; zoom.y = 0;
        } else {
          zoom.scale = 2.5;
          var r = img.getBoundingClientRect();
          zoom.x = (r.left + r.width / 2 - t.clientX) * 1.2;
          zoom.y = (r.top + r.height / 2 - t.clientY) * 1.2;
        }
        img.classList.add('zoomed');
        applyZoom();
        zoom.lastTap = 0;
        return;
      }
      zoom.lastTap = now;
      zoom.sx = t.clientX; zoom.sy = t.clientY;
      zoom.ox = zoom.x; zoom.oy = zoom.y;
    }
  }

  function viewerTouchMove(e) {
    var img = document.querySelector('#viewerBody img');
    if (!img) return;

    if (e.touches.length === 2) {
      e.preventDefault();
      var dx = e.touches[0].clientX - e.touches[1].clientX;
      var dy = e.touches[0].clientY - e.touches[1].clientY;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var next = zoom.scale0 * (dist / zoom.dist0);
      zoom.scale = Math.max(1, Math.min(4, next));
      if (zoom.scale === 1) { zoom.x = 0; zoom.y = 0; }
      img.classList.add('zoomed');
      applyZoom();
      return;
    }

    if (e.touches.length === 1 && zoom.scale > 1) {
      e.preventDefault();
      var t = e.touches[0];
      zoom.x = zoom.ox + (t.clientX - zoom.sx);
      zoom.y = zoom.oy + (t.clientY - zoom.sy);
      applyZoom();
    }
  }

  function viewerTouchEnd() {
    if (zoom.scale <= 1.02) {
      zoom.scale = 1; zoom.x = 0; zoom.y = 0;
      var img = document.querySelector('#viewerBody img');
      if (img) { img.classList.remove('zoomed'); img.style.transform = ''; }
    }
  }

  /* ================= 底部表单 ================= */
  function showSheet(kind) {
    var itemForm = document.getElementById('itemForm');
    var recordForm = document.getElementById('recordForm');
    var settings = document.getElementById('settingsPanel');
    var catPanel = document.getElementById('catPanel');
    var eventForm = document.getElementById('eventForm');
    var memoForm = document.getElementById('memoForm');
    itemForm.hidden = kind !== 'item';
    recordForm.hidden = kind !== 'record';
    settings.hidden = kind !== 'settings';
    catPanel.hidden = kind !== 'cat';
    eventForm.hidden = kind !== 'event';
    memoForm.hidden = kind !== 'memo';

    ui.armedDelete = null;
    ['itemDelete', 'recordDelete'].forEach(function (id) {
      var b = document.getElementById(id);
      b.classList.remove('is-armed');
      b.textContent = '删除';
    });

    document.body.style.overflow = 'hidden';
    document.getElementById('sheetMask').hidden = false;
    var sheet = document.getElementById('sheet');

    function openNow() {
      document.getElementById('sheetMask').classList.add('is-open');
      sheet.classList.add('is-open');
    }
    if (!sheet.classList.contains('is-open')) {
      requestAnimationFrame(openNow);
      setTimeout(openNow, 20);
    }
  }

  function closeSheet() {
    document.body.style.overflow = '';
    document.getElementById('sheetMask').classList.remove('is-open');
    document.getElementById('sheet').classList.remove('is-open');
    setTimeout(function () {
      document.getElementById('sheetMask').hidden = true;
    }, 240);
  }

  function openItemSheet(data) {
    ui.editItem = data || null;
    ui.pendingImages = data ? (data.images || []).slice() : [];
    ui.pendingRetired = !!(data && data.retired);

    document.getElementById('itemTitle').textContent = data ? '编辑物品' : '添加物品';
    document.getElementById('itemName').value = data ? data.name : '';
    document.getElementById('itemPrice').value = data ? data.price : '';
    document.getElementById('itemDate').value = data ? data.date : dateStr(new Date());
    document.getElementById('itemNote').value = data ? (data.note || '') : '';
    ui.itemCat = data ? (data.cat || '其他') : '手机';

    buildItemChips();
    renderThumbs();

    var rt = document.getElementById('itemRetire');
    rt.hidden = !data;
    rt.textContent = ui.pendingRetired ? '已退役 · 点击恢复在用' : '标记为已退役';
    rt.classList.toggle('is-on', ui.pendingRetired);
    document.getElementById('itemDelete').hidden = !data;

    showSheet('item');
  }

  function openRecordSheet(data) {
    ui.editRecord = data || null;
    document.getElementById('recordTitle').textContent = data ? '编辑这笔' : '记一笔';
    document.getElementById('recordName').value = data ? data.name : '';
    document.getElementById('recordAmount').value = data ? data.amount : '';
    document.getElementById('recordDate').value = data ? data.date : dateStr(new Date());
    ui.recordCat = data ? (data.cat || '其他') : '餐饮';
    buildRecordChips();
    document.getElementById('recordDelete').hidden = !data;
    showSheet('record');
  }

  function buildItemChips() {
    var html = itemTypes().map(function (t) {
      return '<button type="button" class="chip' + (t.k === ui.itemCat ? ' is-on' : '') +
        '" data-icat="' + esc(t.k) + '">' + t.e + ' ' + esc(t.k) + '</button>';
    }).join('');
    html += '<button type="button" class="chip chip-add" id="addItemCat" aria-label="自定义分类">＋</button>';
    document.getElementById('itemCats').innerHTML = html;
  }

  function buildRecordChips() {
    var html = expCats().map(function (t) {
      return '<button type="button" class="chip' + (t.k === ui.recordCat ? ' is-on' : '') +
        '" data-rcat="' + esc(t.k) + '">' + t.e + ' ' + esc(t.k) + '</button>';
    }).join('');
    html += '<button type="button" class="chip chip-add" id="addExpCat" aria-label="自定义分类">＋</button>';
    document.getElementById('recordCats').innerHTML = html;
  }

  function renderThumbs() {
    var host = document.getElementById('itemImages');
    var html = ui.pendingImages.map(function (src, i) {
      return '<div class="thumb" data-thumb="' + i + '"><img src="' + src + '" alt=""></div>';
    }).join('');
    if (ui.pendingImages.length < 6) {
      html += '<button type="button" class="thumb-add" id="addImage">+</button>';
    }
    host.innerHTML = html;
  }

  /* ================= 图片选择 ================= */
  function pickImage() {
    if (window.XiaoXuNative && XiaoXuNative.pickImage) {
      XiaoXuNative.pickImage();
    } else {
      toast('当前环境不支持选图');
    }
  }

  function compress(dataUrl, cb) {
    var img = new Image();
    img.onload = function () {
      var max = 900;
      var w = img.width, h = img.height;
      if (w > max || h > max) {
        var s = max / Math.max(w, h);
        w = Math.round(w * s); h = Math.round(h * s);
      }
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);

      var q = 0.62, out = c.toDataURL('image/jpeg', q);
      while (out.length > 130000 && q > 0.3) {
        q -= 0.08;
        out = c.toDataURL('image/jpeg', q);
      }
      cb(out);
    };
    img.onerror = function () { toast('图片读取失败'); };
    img.src = dataUrl;
  }

  window.__onImagePicked = function (dataUrl) {
    if (!dataUrl) return;
    compress(dataUrl, function (out) {
      if (ui.pendingImages.length >= 6) { toast('最多 6 张凭证'); return; }
      ui.pendingImages.push(out);
      renderThumbs();
    });
  };

  /* ================= 导出 / 导入 ================= */
  function doExport() {
    var payload = { app: 'xiaoxu', version: 2, exportedAt: new Date().toISOString(), data: db };
    var json = JSON.stringify(payload);
    if (window.XiaoXuNative && XiaoXuNative.exportJson) {
      XiaoXuNative.exportJson(json, 'xiaoxu-' + dateStr(new Date()) + '.json');
    } else {
      toast('当前环境不支持导出');
    }
  }

  window.__onExport = function (msg) { toast(msg || '导出完成'); };

  function b64ToUtf8(b64) {
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }

  window.__onImportData = function (b64) {
    try {
      var obj = JSON.parse(b64ToUtf8(b64));
      if (!obj || !obj.data) throw new Error('bad');
      db = normalize(obj.data);
      save();
      renderAll();
      toast('已恢复备份');
    } catch (e) {
      toast('备份文件无法读取');
    }
  };

  function doImport() {
    if (window.XiaoXuNative && XiaoXuNative.pickBackup) XiaoXuNative.pickBackup();
    else toast('当前环境不支持导入');
  }


  /* ================= 自定义分类 ================= */
  function renderCatPanel() {
    var isItem = ui.catKind === 'item';
    var segs = document.querySelectorAll('#catKindSeg .seg');
    for (var i = 0; i < segs.length; i++) {
      segs[i].classList.toggle('is-on', segs[i].getAttribute('data-kind') === ui.catKind);
    }

    var list = isItem ? (db.customItemCats || []) : (db.customExpCats || []);
    var host = document.getElementById('catManageList');
    host.innerHTML = list.length ? list.map(function (c, idx) {
      return '<div class="cat-manage-item"><span class="ic">' + c.e + '</span>' +
        '<span class="nm">' + esc(c.k) + '</span>' +
        '<button type="button" class="del" data-delcat="' + idx + '">删除</button></div>';
    }).join('') : '<div class="cat-manage-empty">还没有自定义分类</div>';

    document.getElementById('newCatColorField').hidden = isItem;

    document.getElementById('newCatEmoji').innerHTML = EMOJI_SET.map(function (e) {
      return '<button type="button" class="chip' + (e === ui.newEmoji ? ' is-on' : '') +
        '" data-emoji="' + e + '">' + e + '</button>';
    }).join('');

    var usedMap = usedColors();
    document.getElementById('newCatColor').innerHTML = COLOR_SET.map(function (c) {
      var taken = !!usedMap[c.toLowerCase()] && c !== ui.newColor;
      return '<button type="button" class="chip' + (c === ui.newColor ? ' is-on' : '') +
        (taken ? ' is-taken' : '') + '" data-color="' + c + '"' +
        (taken ? ' disabled' : '') + '>' +
        '<span style="width:14px;height:14px;border-radius:50%;background:' + c +
        ';display:inline-block;' + (taken ? 'opacity:.35' : '') + '"></span></button>';
    }).join('');
  }

  function openCatPanel(kind, from) {
    ui.catKind = kind || 'item';
    ui.catFrom = from || null;
    ui.newEmoji = '✨';
    ui.newColor = nextFreeColor();
    renderCatPanel();
    showSheet('cat');
  }

  function addCategory() {
    var name = document.getElementById('newCatName').value.trim();
    if (!name) { toast('请填写分类名称'); return; }

    var exist = itemTypes().concat(expCats()).some(function (c) { return c.k === name; });
    if (exist) { toast('这个分类已经有了'); return; }

    if (ui.catKind !== 'item') {
      var used = usedColors();
      if (used[String(ui.newColor).toLowerCase()]) {
        ui.newColor = nextFreeColor(name);
      }
    }

    if (ui.catKind === 'item') {
      db.customItemCats.push({ k: name, e: ui.newEmoji });
      ui.itemCat = name;
    } else {
      db.customExpCats.push({ k: name, e: ui.newEmoji, c: ui.newColor });
      ui.recordCat = name;
    }
    save();
    document.getElementById('newCatName').value = '';
    renderCatPanel();
    buildItemChips();
    buildRecordChips();
    toast('已添加「' + name + '」');
    if (ui.catFrom) showSheet(ui.catFrom);
  }

  function deleteCategory(idx) {
    var list = ui.catKind === 'item' ? db.customItemCats : db.customExpCats;
    if (!list[idx]) return;
    var name = list[idx].k;
    list.splice(idx, 1);
    if (ui.catKind === 'item' && ui.itemCat === name) ui.itemCat = '其他';
    if (ui.catKind === 'exp' && ui.recordCat === name) ui.recordCat = '其他';
    save();
    renderCatPanel();
    buildItemChips();
    buildRecordChips();
    renderAll();
    toast('已删除「' + name + '」');
  }

  /* ================= 计时：每日柱形图 ================= */
  function focusData(days) {
    var t = today();
    var keys = [], map = {};
    for (var i = days - 1; i >= 0; i--) {
      var d = new Date(t); d.setDate(d.getDate() - i);
      var k = dateStr(d);
      keys.push(k); map[k] = 0;
    }
    (db.sessions || []).forEach(function (s) {
      var k = dateStr(new Date(s.start));
      if (k in map) map[k] += s.dur;
    });
    if (db.timer.running && db.timer.sessionStart) {
      var k2 = dateStr(new Date(db.timer.sessionStart));
      if (k2 in map) map[k2] += Math.max(0, Date.now() - Number(db.timer.startedAt || 0));
    }
    var out = [];
    for (var j = 0; j < keys.length; j++) {
      var dd = parseDate(keys[j]);
      out.push({
        key: keys[j], ms: map[keys[j]],
        label: (dd.getMonth() + 1) + '/' + dd.getDate()
      });
    }
    return out;
  }

  function barSvg(items) {
    var W = 320, H = 84, top = 6, gap = 6;
    var max = Math.max.apply(null, items.map(function (i) { return i.ms; }).concat([1]));
    var n = items.length;
    var bw = (W - gap * (n - 1)) / n;
    var green = cssVar('--green');
    var soft = cssVar('--bg-2');

    var bars = items.map(function (it, i) {
      var h = it.ms > 0 ? Math.max(3, (H - top) * (it.ms / max)) : 2;
      var x = i * (bw + gap);
      var y = H - h;
      var isToday = i === n - 1;
      var fill = it.ms > 0 ? green : soft;
      var op = it.ms > 0 ? (isToday ? 1 : 0.45) : 1;
      return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + h.toFixed(1) + '" rx="' + Math.min(4, bw / 2).toFixed(1) +
        '" fill="' + fill + '" opacity="' + op + '"/>';
    }).join('');

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' + bars + '</svg>';
  }

  function renderFocusChart() {
    if (!document.getElementById('focusChart')) return;
    var items = focusData(14);
    document.getElementById('focusChart').innerHTML = barSvg(items);

    var total = items.reduce(function (a, b) { return a + b.ms; }, 0);
    var todayMs = items[items.length - 1].ms;
    var head = (total / 3600000) >= 1 ? (total / 3600000).toFixed(1) + ' 小时' : Math.round(total / 60000) + ' 分钟';
    var todayTxt = todayMs >= 3600000 ? (todayMs / 3600000).toFixed(1) + 'h'
      : Math.round(todayMs / 60000) + 'm';

    document.getElementById('focusChart').insertAdjacentHTML('afterend', '');
    var axis = document.getElementById('focusAxis');
    if (!axis) {
      document.getElementById('focusChart').insertAdjacentHTML('afterend',
        '<div class="bar-axis" id="focusAxis"><span>' + items[0].label + '</span>' +
        '<span id="focusAxisMid">近 14 天 ' + head + '</span>' +
        '<span>今天 ' + todayTxt + '</span></div>');
    } else {
      axis.innerHTML = '<span>' + items[0].label + '</span>' +
        '<span>近 14 天 ' + head + '</span>' +
        '<span>今天 ' + todayTxt + '</span>';
    }
  }

  /* ================= 日子 ================= */
  function eventInfo(e) {
    var d = parseDate(e.date);
    var diff = dayDiff(d, today());
    if (e.kind === 'down') {
      var left = -diff;
      if (left >= 0) return { pre: '还有', n: left, suf: '天' };
      return { pre: '已过', n: -left, suf: '天' };
    }
    var n = diff + 1;
    if (n >= 1) return { pre: '第', n: n, suf: '天' };
    return { pre: '还有', n: 1 - n, suf: '天' };
  }

  function renderEvents() {
    if (!document.getElementById('eventStrip')) return;
    var host = document.getElementById('eventStrip');
    var list = db.events || [];

    var html = list.map(function (e) {
      var i = eventInfo(e);
      return '<button type="button" class="event-card' + (e.kind === 'down' ? ' is-down' : '') +
        '" data-ev="' + e.id + '">' +
        '<span class="t">' + esc(e.title) + '</span>' +
        '<span class="n"><i>' + i.pre + '</i>' + i.n + '<i>' + i.suf + '</i></span></button>';
    }).join('');

    if (!list.length) {
      html += '<div class="event-card is-empty">' +
        '<span class="t">还没有日子</span>' +
        '<span class="empty-tip">点 + 添加</span></div>';
    }
    html += '<button type="button" class="event-add" id="addEvent" aria-label="添加日子">+</button>';
    host.innerHTML = html;
  }

  function openEventSheet(e) {
    ui.editEvent = e || null;
    ui.eventKind = e ? e.kind : 'up';
    document.getElementById('eventSheetTitle').textContent = e ? '编辑日子' : '添加日子';
    document.getElementById('eventTitle').value = e ? e.title : '';
    document.getElementById('eventDate').value = e ? e.date : dateStr(new Date());
    syncEventKind();
    document.getElementById('eventDelete').hidden = !e;
    showSheet('event');
  }

  function syncEventKind() {
    var chips = document.querySelectorAll('#eventKind .chip');
    for (var i = 0; i < chips.length; i++) {
      chips[i].classList.toggle('is-on', chips[i].getAttribute('data-kind') === ui.eventKind);
    }
  }



  /* ================= 排序弹层 ================= */
  function openSortPop() {
    var t = document.getElementById('sortTrigger');
    var pop = document.getElementById('sortPop');
    var r = t.getBoundingClientRect();

    pop.hidden = false;
    pop.style.top = (r.bottom + 8) + 'px';
    pop.style.right = Math.max(12, window.innerWidth - r.right) + 'px';

    document.getElementById('popMask').hidden = false;
    requestAnimationFrame(function () {
      pop.classList.add('is-open');
      t.classList.add('is-open');
    });
  }

  function closeSortPop() {
    var t = document.getElementById('sortTrigger');
    var pop = document.getElementById('sortPop');
    pop.classList.remove('is-open');
    t.classList.remove('is-open');
    document.getElementById('popMask').hidden = true;
    setTimeout(function () {
      if (!pop.classList.contains('is-open')) pop.hidden = true;
    }, 230);
  }



  /* ================= 资产分析 ================= */
  function openAssetStats() {
    pushOverlay('asset');
    var p = document.getElementById('assetPage');
    p.hidden = false;
    p.classList.remove('is-closing');
    renderAssetStats();
  }

  function closeAssetStats() {
    var p = document.getElementById('assetPage');
    p.classList.add('is-closing');
    setTimeout(function () {
      p.hidden = true;
      p.classList.remove('is-closing');
      popOverlay();
    }, 190);
  }

  function renderAssetStats() {
    if (document.getElementById('assetPage').hidden) return;

    var now = new Date();
    var y = now.getFullYear(), m = now.getMonth();
    var months = [];
    for (var k = 11; k >= 0; k--) months.push(new Date(y, m - k, 1));

    var base = 0;
    db.items.forEach(function (it) {
      if (parseDate(it.date) < months[0]) base += Number(it.price) || 0;
    });

    var cum = [], run = base;
    months.forEach(function (mm) {
      var e = new Date(mm.getFullYear(), mm.getMonth() + 1, 1);
      db.items.forEach(function (it) {
        var d = parseDate(it.date);
        if (d >= mm && d < e) run += Number(it.price) || 0;
      });
      cum.push(run);
    });

    document.getElementById('cumChart').innerHTML = lineSvg(cum);
    document.getElementById('cumTotal').textContent = yuan(cum[cum.length - 1]);
    document.getElementById('cumNote').textContent =
      months[0].getFullYear() + '/' + (months[0].getMonth() + 1) + ' 起累计';
    document.getElementById('cumAxis').innerHTML =
      '<span>' + (months[0].getMonth() + 1) + '月</span>' +
      '<span>' + (months[6].getMonth() + 1) + '月</span>' +
      '<span>' + (months[11].getMonth() + 1) + '月</span>';

    var act = db.items.filter(function (i) { return !i.retired; })
      .map(function (i) { return { i: i, d: perDay(i) }; })
      .sort(function (a, b) { return b.d - a.d; })
      .slice(0, 5);

    var max = act.length ? act[0].d : 1;
    var host = document.getElementById('dailyRank');
    document.getElementById('rankEmpty').hidden = act.length > 0;
    host.innerHTML = act.map(function (r) {
      var pct = Math.max(8, Math.round(r.d / max * 100));
      return '<div class="rank-row">' +
        '<span class="rank-name">' + esc(r.i.name) + '</span>' +
        '<span class="rank-bar"><i style="width:' + pct + '%"></i></span>' +
        '<span class="rank-val">' + money(r.d) + '</span></div>';
    }).join('');

    var total = act.reduce(function (a, r) { return a + r.d; }, 0);
    document.getElementById('dailyTotal').textContent = yuan(total);
  }

  /* ================= 备忘录 ================= */
  function renderMemos() {
    if (!document.getElementById('memoStrip')) return;
    var host = document.getElementById('memoStrip');
    if (!host) return;
    var list = (db.memos || []).slice();

    list.sort(function (a, b) {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      if (!!a.done !== !!b.done) return a.done ? 1 : -1;
      return (b.ts || 0) - (a.ts || 0);
    });

    var html = list.map(function (m) {
      return '<div class="event-card is-memo' + (m.done ? ' is-done' : '') +
        (m.pinned ? ' is-pinned' : '') + '" data-memo="' + m.id + '">' +
        '<span class="t">' + esc(m.text) + '</span>' +
        '<span class="memo-check' + (m.done ? ' on' : '') + '" data-check="' + m.id + '">✓</span>' +
        '</div>';
    }).join('');

    if (!list.length) {
      html += '<div class="event-card is-memo is-empty">' +
        '<span class="t">还没有备忘</span>' +
        '<span class="empty-tip">点 + 记一条</span></div>';
    }
    html += '<button type="button" class="event-add" id="addMemo" aria-label="添加备忘">+</button>';
    host.innerHTML = html;
  }

  function openMemoSheet(m) {
    ui.editMemo = m || null;
    document.getElementById('memoSheetTitle').textContent = m ? '编辑备忘' : '添加备忘';
    document.getElementById('memoText').value = m ? m.text : '';
    document.getElementById('memoDelete').hidden = !m;
    document.getElementById('memoDelete').classList.remove('is-armed');
    document.getElementById('memoDelete').textContent = '删除';
    var pin = document.getElementById('memoPin');
    pin.hidden = !m;
    pin.classList.toggle('is-on', !!(m && m.pinned));
    pin.textContent = (m && m.pinned) ? '已置顶 · 点击取消' : '置顶显示';
    showSheet('memo');
  }

  /* ================= 分类详情 ================= */
  function openCatDetail(key, range) {
    ui.catKey = key;
    ui.catRange = range || null;
    pushOverlay('cat');
    var p = document.getElementById('catPage');
    p.hidden = false;
    p.classList.remove('is-closing');
    renderCatDetail();
  }

  function closeCatDetail() {
    var p = document.getElementById('catPage');
    p.classList.add('is-closing');
    setTimeout(function () {
      p.hidden = true;
      p.classList.remove('is-closing');
      popOverlay();
    }, 190);
  }

  function renderCatDetail() {
    if (!ui.catKey) return;
    var c = catInfo(ui.catKey);
    var range = ui.catRange;
    var start, end, metaLabel;

    if (range) {
      start = range.start; end = range.end;
      metaLabel = range.label;
    } else {
      var y = +ui.ledgerMonth.slice(0, 4), m = +ui.ledgerMonth.slice(5, 7) - 1;
      start = new Date(y, m, 1); end = new Date(y, m + 1, 1);
      metaLabel = monthTitle(ui.ledgerMonth).replace(/\s/g, '');
    }

    var list = db.records.filter(function (r) {
      var d = parseDate(r.date);
      return d >= start && d < end && (r.cat || '其他') === ui.catKey;
    });

    var total = list.reduce(function (s, r) { return s + (Number(r.amount) || 0); }, 0);
    var spanDays = Math.max(1, Math.round((end - start) / 86400000));

    document.getElementById('catTitle').textContent = ui.catKey;
    document.getElementById('catEmoji').textContent = c.e;
    document.getElementById('catMeta').textContent = metaLabel + ' · ' + list.length + ' 笔';
    document.getElementById('catAmount').textContent = yuan(total);
    document.getElementById('catAvg').textContent = '日均 ' + yuan(total / spanDays);

    var groups = {}, order = [];
    list.slice().sort(function (a, b) {
      if (a.date === b.date) return (b.ts || 0) - (a.ts || 0);
      return (b.date || '').localeCompare(a.date || '');
    }).forEach(function (r) {
      if (!groups[r.date]) { groups[r.date] = []; order.push(r.date); }
      groups[r.date].push(r);
    });

    var host = document.getElementById('catRecords');
    if (!list.length) {
      host.innerHTML = '';
      document.getElementById('catRecordsEmpty').hidden = false;
      return;
    }
    document.getElementById('catRecordsEmpty').hidden = true;

    host.innerHTML = order.map(function (dayKey) {
      var rows = groups[dayKey];
      var sum = rows.reduce(function (s, r) { return s + (Number(r.amount) || 0); }, 0);
      var head = '<div class="rec-day-head"><span>' + fmtDayWeek(dayKey) + '</span>' +
        '<span class="rec-day-sum">' + yuan(sum) + '</span></div>';
      var body = rows.map(function (r) {
        return '<div class="rec" data-catrec="' + r.id + '">' +
          '<div class="rec-icon" style="background:' + c.c + '1F">' + c.e + '</div>' +
          '<div class="rec-main"><div class="rec-name">' + esc(r.name) + '</div>' +
          '<div class="rec-meta">' + esc(r.cat || '其他') + '</div></div>' +
          '<div class="rec-amt">-' + money(r.amount) + '</div>' +
          '<span class="rec-go">›</span></div>';
      }).join('');
      return '<div class="rec-day">' + head + body + '</div>';
    }).join('');
  }

  /* ================= 资产拖拽排序 ================= */
  var drag = { id: null, el: null, ghost: null, timer: null, on: false, sx: 0, sy: 0, ox: 0, oy: 0, scale: 1, suppress: false };

  function dragDown(e) {
    if (ui.sortMode !== 'manual' || ui.filter !== 'all' || e.touches.length !== 1) return;
    var el = e.target.closest('.item');
    if (!el) return;

    drag.el = el;
    drag.id = el.getAttribute('data-item');
    drag.lastSwap = 0;
    drag.lastX = null;
    drag.lastY = null;
    drag.sx = e.touches[0].clientX;
    drag.sy = e.touches[0].clientY;

    var r = el.getBoundingClientRect();
    drag.ox = drag.sx - r.left;
    drag.oy = drag.sy - r.top;

    if (drag.timer) clearTimeout(drag.timer);
    drag.timer = setTimeout(beginDrag, 220);
  }

  function beginDrag() {
    if (!drag.el) return;
    var el = drag.el;
    var r = el.getBoundingClientRect();
    drag.on = true;
    drag.scale = 1;

    var g = el.cloneNode(true);
    g.classList.add('drag-ghost');
    g.classList.remove('is-dragging');
    g.style.width = r.width + 'px';
    g.style.height = r.height + 'px';
    g.style.transform = 'translate(' + r.left + 'px,' + r.top + 'px) scale(1)';
    document.body.appendChild(g);
    drag.ghost = g;

    el.classList.add('is-dragging');

    requestAnimationFrame(function () {
      if (!drag.ghost) return;
      drag.scale = 1.035;
      drag.ghost.style.transform = 'translate(' + r.left + 'px,' + r.top + 'px) scale(1.035)';
      drag.ghost.style.boxShadow = '0 22px 46px rgba(0,0,0,.34)';
    });

    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) { } }
  }

  function flipReorder(fromEl, target) {
    if (target.classList.contains('is-flipping')) return;

    var now = Date.now();
    if (now - (drag.lastSwap || 0) < 140) return;
    if (drag.lastX != null &&
      Math.abs(drag.cx - drag.lastX) < 12 &&
      Math.abs(drag.cy - drag.lastY) < 12) return;

    var items = Array.prototype.slice.call(document.querySelectorAll('#assetList .item'));
    var rects = items.map(function (it) { return it.getBoundingClientRect(); });
    var from = items.indexOf(fromEl);
    var to = items.indexOf(target);
    if (from < 0 || to < 0 || from === to) return;

    drag.lastSwap = now;
    drag.lastX = drag.cx;
    drag.lastY = drag.cy;

    if (to > from) target.parentNode.insertBefore(fromEl, target.nextSibling);
    else target.parentNode.insertBefore(fromEl, target);

    items.forEach(function (it, i) {
      if (it === fromEl) return;
      var nr = it.getBoundingClientRect();
      var dx = rects[i].left - nr.left;
      var dy = rects[i].top - nr.top;
      if (!dx && !dy) return;

      it.classList.add('is-flipping');
      it.style.transition = 'none';
      it.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      requestAnimationFrame(function () {
        it.style.transition = 'transform .22s cubic-bezier(.22,.9,.28,1)';
        it.style.transform = '';
      });
      setTimeout(function () {
        it.style.transition = '';
        it.classList.remove('is-flipping');
      }, 260);
    });
  }

  function dragMove(e) {
    if (!drag.id) return;
    var t = e.touches[0];

    if (!drag.on) {
      if (Math.abs(t.clientX - drag.sx) > 10 || Math.abs(t.clientY - drag.sy) > 10) {
        if (drag.timer) clearTimeout(drag.timer);
        drag.timer = null; drag.id = null; drag.el = null;
      }
      return;
    }

    e.preventDefault();
    drag.cx = t.clientX;
    drag.cy = t.clientY;
    var x = t.clientX - drag.ox;
    var y = t.clientY - drag.oy;
    drag.ghost.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + drag.scale + ')';

    drag.ghost.style.display = 'none';
    var under = document.elementFromPoint(t.clientX, t.clientY);
    drag.ghost.style.display = '';

    var target = under && under.closest ? under.closest('.item') : null;
    if (!target || target === drag.el || target.classList.contains('drag-ghost')) return;

    flipReorder(drag.el, target);
  }

  function dragUp() {
    if (drag.timer) { clearTimeout(drag.timer); drag.timer = null; }
    if (!drag.on) { drag.id = null; drag.el = null; return; }

    drag.on = false;
    drag.suppress = true;
    setTimeout(function () { drag.suppress = false; }, 90);

    var el = drag.el;
    var g = drag.ghost;

    var ids = Array.prototype.slice.call(document.querySelectorAll('#assetList .item'))
      .map(function (x) { return x.getAttribute('data-item'); });

    var ordered = [];
    ids.forEach(function (id) {
      var it = db.items.filter(function (i) { return i.id === id; })[0];
      if (it && ordered.indexOf(it) < 0) ordered.push(it);
    });
    db.items.forEach(function (it) { if (ordered.indexOf(it) < 0) ordered.push(it); });
    db.items = ordered;
    save();

    if (g && el) {
      var r = el.getBoundingClientRect();
      g.style.transition = 'transform .2s cubic-bezier(.22,.9,.28,1), opacity .2s ease';
      g.style.transform = 'translate(' + r.left + 'px,' + r.top + 'px) scale(1)';
      g.style.opacity = '0';
      setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); }, 210);
    }
    if (el) el.classList.remove('is-dragging');

    drag.ghost = null;
    drag.id = null;
    drag.el = null;

    var filterEl = document.getElementById('assetFilter');
    if (filterEl) filterEl.hidden = false;
  }


  /* ================= CSV 导出 ================= */
  function csvCell(v) {
    v = (v == null ? '' : String(v));
    return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }

  function exportCsv(filename, rows) {
    var text = '\ufeff' + rows.map(function (r) {
      return r.map(csvCell).join(',');
    }).join('\r\n');

    if (window.XiaoXuNative && XiaoXuNative.saveFile) {
      XiaoXuNative.saveFile(text, filename, 'text/csv');
    } else {
      toast('当前环境不支持导出');
    }
  }

  function exportRecordsCsv() {
    var rows = [['日期', '名称', '分类', '金额']];
    db.records.slice().sort(function (a, b) {
      return (a.date || '').localeCompare(b.date || '');
    }).forEach(function (r) {
      rows.push([r.date, r.name, r.cat || '其他', (Number(r.amount) || 0).toFixed(2)]);
    });
    exportCsv('numera-records-' + dateStr(new Date()) + '.csv', rows);
    toast('已导出流水到下载目录');
  }

  function exportAssetsCsv() {
    var rows = [['名称', '分类', '购买日期', '价格', '使用天数', '日均成本', '状态']];
    db.items.slice().forEach(function (i) {
      rows.push([
        i.name, i.cat || '其他', i.date,
        (Number(i.price) || 0).toFixed(2),
        daysUsed(i),
        perDay(i).toFixed(2),
        i.retired ? '已退役' : '在用'
      ]);
    });
    exportCsv('numera-assets-' + dateStr(new Date()) + '.csv', rows);
    toast('已导出资产到下载目录');
  }

  /* ================= 页面切换 ================= */
  function switchTab(name) {
    ui.tab = name;
    var pages = document.querySelectorAll('.page');
    for (var i = 0; i < pages.length; i++) pages[i].classList.remove('is-active');
    document.getElementById('page-' + name).classList.add('is-active');

    var tabs = document.querySelectorAll('.tab');
    for (var j = 0; j < tabs.length; j++) {
      tabs[j].classList.toggle('is-on', tabs[j].getAttribute('data-tab') === name);
    }

    var fab = document.getElementById('fab');
    if (name === 'timer') {
      fab.classList.add('is-hidden');
      renderTimer();
    } else {
      fab.classList.remove('is-hidden');
    }
    window.scrollTo(0, 0);
  }

  function renderAll() {
    renderTop();
    renderAssets();
    renderLedger();
    renderTimer();
    renderFocusChart();
    renderEvents();
    renderMemos();
    renderStats();
  }

  /* ================= 事件 ================= */
  function on(id, ev, fn) {
    var el = document.getElementById(id);
    if (el) el.addEventListener(ev, fn);
  }

  function bind() {
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () {
        switchTab(this.getAttribute('data-tab'));
      });
    }

    on('assetFilter', 'click', function (e) {
      var b = e.target.closest('.seg');
      if (!b) return;
      ui.filter = b.getAttribute('data-filter');
      var kids = this.querySelectorAll('.seg');
      for (var k = 0; k < kids.length; k++) kids[k].classList.toggle('is-on', kids[k] === b);
      renderAssets();
    });

    on('fab', 'click', function () {
      if (ui.tab === 'assets') openItemSheet(null);
      else if (ui.tab === 'ledger') openRecordSheet(null);
    });

    on('assetList', 'click', function (e) {
      if (drag.suppress) return;
      var el = e.target.closest('[data-item]');
      if (!el) return;
      var it = db.items.filter(function (x) { return x.id === el.getAttribute('data-item'); })[0];
      if (it) openItemSheet(it);
    });

    on('recordList', 'click', function (e) {
      var el = e.target.closest('[data-rec]');
      if (!el) return;
      var r = db.records.filter(function (x) { return x.id === el.getAttribute('data-rec'); })[0];
      if (r) openRecordSheet(r);
    });

    on('sessionList', 'click', function (e) {
      var el = e.target.closest('[data-sid]');
      if (!el) return;
      var id = el.getAttribute('data-sid');
      if (ui.armedSession === id) {
        db.sessions = db.sessions.filter(function (s) { return s.id !== id; });
        ui.armedSession = null;
        save();
        renderTimer();
      } else {
        ui.armedSession = id;
        renderTimer();
        setTimeout(function () {
          if (ui.armedSession === id) { ui.armedSession = null; renderTimer(); }
        }, 3200);
      }
    });

    on('itemCats', 'click', function (e) {
      if (e.target.closest('#addItemCat')) { openCatPanel('item', 'item'); return; }
      var b = e.target.closest('[data-icat]');
      if (!b) return;
      ui.itemCat = b.getAttribute('data-icat');
      buildItemChips();
    });

    on('recordCats', 'click', function (e) {
      if (e.target.closest('#addExpCat')) { openCatPanel('exp', 'record'); return; }
      var b = e.target.closest('[data-rcat]');
      if (!b) return;
      ui.recordCat = b.getAttribute('data-rcat');
      buildRecordChips();
    });

    /* 分类管理 */
    on('btnCats', 'click', function () { openCatPanel('item'); });

    on('catKindSeg', 'click', function (e) {
      var b = e.target.closest('.seg');
      if (!b) return;
      ui.catKind = b.getAttribute('data-kind');
      renderCatPanel();
    });

    on('newCatEmoji', 'click', function (e) {
      var b = e.target.closest('[data-emoji]');
      if (!b) return;
      ui.newEmoji = b.getAttribute('data-emoji');
      renderCatPanel();
    });

    on('newCatColor', 'click', function (e) {
      var b = e.target.closest('[data-color]');
      if (!b) return;
      ui.newColor = b.getAttribute('data-color');
      renderCatPanel();
    });

    on('addCatBtn', 'click', addCategory);

    on('catManageList', 'click', function (e) {
      var b = e.target.closest('[data-delcat]');
      if (b) deleteCategory(+b.getAttribute('data-delcat'));
    });

    /* 日子 */
    on('eventStrip', 'click', function (e) {
      if (e.target.closest('#addEvent')) { openEventSheet(null); return; }
      var b = e.target.closest('[data-ev]');
      if (!b) return;
      var ev = (db.events || []).filter(function (x) { return x.id === b.getAttribute('data-ev'); })[0];
      if (ev) openEventSheet(ev);
    });

    on('eventKind', 'click', function (e) {
      var b = e.target.closest('[data-kind]');
      if (!b) return;
      ui.eventKind = b.getAttribute('data-kind');
      syncEventKind();
    });

    on('memoStrip', 'click', function (e) {
      if (e.target.closest('#addMemo')) { openMemoSheet(null); return; }

      var chk = e.target.closest('[data-check]');
      if (chk) {
        var cid = chk.getAttribute('data-check');
        var mm = (db.memos || []).filter(function (x) { return x.id === cid; })[0];
        if (mm) { mm.done = !mm.done; save(); renderMemos(); }
        return;
      }

      var b = e.target.closest('[data-memo]');
      if (!b) return;
      var m = (db.memos || []).filter(function (x) { return x.id === b.getAttribute('data-memo'); })[0];
      if (m) openMemoSheet(m);
    });

    on('memoPin', 'click', function () {
      if (!ui.editMemo) return;
      ui.editMemo.pinned = !ui.editMemo.pinned;
      this.classList.toggle('is-on', ui.editMemo.pinned);
      this.textContent = ui.editMemo.pinned ? '已置顶 · 点击取消' : '置顶显示';
    });

    on('memoForm', 'submit', function (e) {
      e.preventDefault();
      var text = document.getElementById('memoText').value.trim();
      if (!text) { toast('请填写内容'); return; }
      if (ui.editMemo) {
        ui.editMemo.text = text;
      } else {
        if (!db.memos) db.memos = [];
        db.memos.push({ id: uid(), text: text, ts: Date.now(), done: false, pinned: false });
      }
      closeSheet();
      save();
      renderMemos();
    });

    on('memoDelete', 'click', function () {
      if (!ui.editMemo) return;
      if (ui.armedDelete !== 'memo') {
        ui.armedDelete = 'memo';
        this.classList.add('is-armed');
        this.textContent = '再点一次删除';
        return;
      }
      db.memos = (db.memos || []).filter(function (x) { return x.id !== ui.editMemo.id; });
      closeSheet();
      save();
      renderMemos();
    });

    on('eventForm', 'submit', function (e) {
      e.preventDefault();
      var title = document.getElementById('eventTitle').value.trim();
      var date = document.getElementById('eventDate').value || dateStr(new Date());
      if (!title) { toast('请填写名称'); return; }

      if (ui.editEvent) {
        ui.editEvent.title = title;
        ui.editEvent.date = date;
        ui.editEvent.kind = ui.eventKind;
      } else {
        if (!db.events) db.events = [];
        db.events.push({ id: uid(), title: title, date: date, kind: ui.eventKind });
      }
      closeSheet();
      save();
      renderEvents();
    });

    on('eventDelete', 'click', function () {
      if (!ui.editEvent) return;
      if (ui.armedDelete !== 'event') {
        ui.armedDelete = 'event';
        this.classList.add('is-armed');
        this.textContent = '再点一次删除';
        return;
      }
      db.events = (db.events || []).filter(function (x) { return x.id !== ui.editEvent.id; });
      closeSheet();
      save();
      renderEvents();
    });

    on('itemImages', 'click', function (e) {
      var add = e.target.closest('#addImage');
      if (add) { pickImage(); return; }
      var th = e.target.closest('[data-thumb]');
      if (th) openViewer(+th.getAttribute('data-thumb'));
    });

    on('viewerDelete', 'click', function () {
      if (ui.viewerIndex < 0) return;
      ui.pendingImages.splice(ui.viewerIndex, 1);
      closeViewer();
      renderThumbs();
    });

    on('viewerBack', 'click', closeViewer);
    on('viewerSave', 'click', saveViewerImage);

    var vBody = document.getElementById('viewerBody');
    if (vBody) {
      vBody.addEventListener('touchstart', viewerTouchStart, { passive: true });
      vBody.addEventListener('touchmove', viewerTouchMove, { passive: false });
      vBody.addEventListener('touchend', viewerTouchEnd);
    }
    on('sheetMask', 'click', closeSheet);
    on('statsBack', 'click', closeStats);
    on('openStats', 'click', function (e) { e.stopPropagation(); openStats(); });

    on('prevMonth', 'click', function (e) {
      e.stopPropagation();
      if (ui.ledgerScope === 'today') {
        var d = parseDate(ui.ledgerDay || dateStr(today()));
        d.setDate(d.getDate() - 1);
        ui.ledgerDay = dateStr(d);
        renderLedger();
      } else if (ui.ledgerScope === 'week') {
        var w = parseDate(ui.ledgerWeek || dateStr(mondayOf(today())));
        w.setDate(w.getDate() - 7);
        ui.ledgerWeek = dateStr(w);
        renderLedger();
      } else {
        setLedgerMonth(shiftMonth(ui.ledgerMonth, -1));
      }
    });

    on('nextMonth', 'click', function (e) {
      e.stopPropagation();
      if (ui.ledgerScope === 'today') {
        var d = parseDate(ui.ledgerDay || dateStr(today()));
        var nd = new Date(d.getTime() + 86400000);
        if (nd > today()) return;
        ui.ledgerDay = dateStr(nd);
        renderLedger();
      } else if (ui.ledgerScope === 'week') {
        var w = parseDate(ui.ledgerWeek || dateStr(mondayOf(today())));
        var nw = new Date(w.getTime() + 7 * 86400000);
        if (nw > mondayOf(today())) return;
        ui.ledgerWeek = dateStr(nw);
        renderLedger();
      } else {
        if (ui.ledgerMonth >= curMonth()) return;
        setLedgerMonth(shiftMonth(ui.ledgerMonth, 1));
      }
    });

    on('statsPrev', 'click', function () {
      setLedgerMonth(shiftMonth(ui.ledgerMonth, -1));
    });

    on('statsNext', 'click', function () {
      if (ui.ledgerMonth >= curMonth()) return;
      setLedgerMonth(shiftMonth(ui.ledgerMonth, 1));
    });

    on('bucketPrev', 'click', function () {
      if (ui.statsMode === 'day') {
        ui.statDay = shiftDayStr(ui.statDay || dateStr(today()), -1);
      } else if (ui.statsMode === 'week') {
        ui.statWeek = shiftDayStr(ui.statWeek || dateStr(mondayOf(today())), -7);
      } else return;
      renderStats();
    });

    on('bucketNext', 'click', function () {
      var b = bucketBounds();
      if (ui.statsMode === 'day') {
        var cur = parseDate(ui.statDay || dateStr(today()));
        var nxt = new Date(cur.getTime() + 86400000);
        if (nxt > b.hi) return;
        ui.statDay = dateStr(nxt);
      } else if (ui.statsMode === 'week') {
        var ws = parseDate(ui.statWeek || dateStr(mondayOf(today())));
        var nw = new Date(ws.getTime() + 7 * 86400000);
        if (nw > mondayOf(b.hi)) return;
        ui.statWeek = dateStr(nw);
      } else return;
      renderStats();
    });

    on('openAssetStats', 'click', openAssetStats);
    on('assetBack', 'click', closeAssetStats);

    on('btnCsvRecords', 'click', exportRecordsCsv);
    on('btnCsvAssets', 'click', exportAssetsCsv);

    on('scopeSwitch', 'click', function (e) {
      var b = e.target.closest('[data-scope]');
      if (!b) return;
      ui.ledgerScope = b.getAttribute('data-scope');
      if (ui.ledgerScope === 'today') ui.ledgerDay = dateStr(today());
      if (ui.ledgerScope === 'week') ui.ledgerWeek = dateStr(mondayOf(today()));
      try { localStorage.setItem('xiaoxu.scope', ui.ledgerScope); } catch (err) { }
      renderLedger();
    });

    on('sortTrigger', 'click', function (e) {
      e.stopPropagation();
      var pop = document.getElementById('sortPop');
      if (pop.classList.contains('is-open')) closeSortPop();
      else openSortPop();
    });

    on('popMask', 'click', closeSortPop);

    on('sortPop', 'click', function (e) {
      var b = e.target.closest('[data-sort]');
      if (!b) return;
      ui.sortMode = b.getAttribute('data-sort');
      try { localStorage.setItem('xiaoxu.sort', ui.sortMode); } catch (err) { }
      closeSortPop();
      renderAssets();
    });

    on('lineChart', 'click', function (e) {
      if (ui.statsMode !== 'day') return;
      var r = e.target.closest('rect[data-idx]');
      if (!r) return;
      var idx = +r.getAttribute('data-idx');
      var y = +ui.ledgerMonth.slice(0, 4), m = +ui.ledgerMonth.slice(5, 7) - 1;
      ui.statDay = dateStr(new Date(y, m, idx + 1));
      renderStats();
    });

    on('pieChart', 'click', function (e) {
      var seg = e.target.closest('[data-cat]');
      if (!seg) return;
      openCatDetail(seg.getAttribute('data-cat'), ui.statRange);
    });

    on('pieLegend', 'click', function (e) {
      var row = e.target.closest('[data-cat]');
      if (!row) return;
      openCatDetail(row.getAttribute('data-cat'), ui.statRange);
    });

    on('catSummary', 'click', function (e) {
      var b = e.target.closest('[data-cat]');
      if (!b) return;

      var r = ledgerRange();
      openCatDetail(b.getAttribute('data-cat'), {
        start: r.start,
        end: r.end,
        label: r.label.replace(/\s/g, '')
      });
    });

    on('catBack', 'click', closeCatDetail);

    on('catRecords', 'click', function (e) {
      var b = e.target.closest('[data-catrec]');
      if (!b) return;
      var r = db.records.filter(function (x) { return x.id === b.getAttribute('data-catrec'); })[0];
      if (r) openRecordSheet(r);
    });

    on('rangeSeg', 'click', function (e) {
      var b = e.target.closest('.seg');
      if (!b) return;
      ui.statsMode = b.getAttribute('data-mode');
      var kids = this.querySelectorAll('.seg');
      for (var k = 0; k < kids.length; k++) kids[k].classList.toggle('is-on', kids[k] === b);
      renderStats();
    });

    on('btnSettings', 'click', function () {
      applyTheme();
      showSheet('settings');
    });

    on('themeChips', 'click', function (e) {
      var b = e.target.closest('[data-theme]');
      if (b) setTheme(b.getAttribute('data-theme'));
    });

    on('btnExport', 'click', doExport);
    on('btnImport', 'click', doImport);

    on('itemRetire', 'click', function () {
      if (!ui.editItem) return;
      ui.pendingRetired = !ui.pendingRetired;
      this.textContent = ui.pendingRetired ? '已退役 · 点击恢复在用' : '标记为已退役';
      this.classList.toggle('is-on', ui.pendingRetired);
    });

    on('itemForm', 'submit', function (e) {
      e.preventDefault();
      var name = document.getElementById('itemName').value.trim();
      var price = parseFloat(document.getElementById('itemPrice').value);
      var date = document.getElementById('itemDate').value || dateStr(new Date());
      var note = document.getElementById('itemNote').value.trim();

      if (!name) { toast('请填写名称'); return; }
      if (!isFinite(price) || price < 0) { toast('请填写正确的价格'); return; }

      if (ui.editItem) {
        var it = ui.editItem;
        it.name = name; it.price = price; it.date = date; it.cat = ui.itemCat;
        it.note = note; it.images = ui.pendingImages.slice();
        if (it.retired !== ui.pendingRetired) {
          it.retired = ui.pendingRetired;
          it.retiredDate = ui.pendingRetired ? dateStr(new Date()) : '';
        }
      } else {
        db.items.push({
          id: uid(), name: name, price: price, date: date, cat: ui.itemCat,
          retired: false, retiredDate: '', note: note, images: ui.pendingImages.slice()
        });
      }
      closeSheet();
      save();
      renderAll();
    });

    on('recordForm', 'submit', function (e) {
      e.preventDefault();
      var name = document.getElementById('recordName').value.trim();
      var amount = parseFloat(document.getElementById('recordAmount').value);
      var date = document.getElementById('recordDate').value || dateStr(new Date());

      if (!name) { toast('请填写花在哪'); return; }
      if (!isFinite(amount) || amount <= 0) { toast('请填写正确的金额'); return; }

      if (ui.editRecord) {
        var r = ui.editRecord;
        r.name = name; r.amount = amount; r.date = date; r.cat = ui.recordCat;
      } else {
        db.records.push({ id: uid(), name: name, amount: amount, date: date, cat: ui.recordCat, ts: Date.now() });
      }
      closeSheet();
      save();
      renderAll();
    });

    on('itemDelete', 'click', function () {
      if (!ui.editItem) return;
      if (ui.armedDelete !== 'item') {
        ui.armedDelete = 'item';
        this.classList.add('is-armed');
        this.textContent = '再点一次删除';
        return;
      }
      db.items = db.items.filter(function (x) { return x.id !== ui.editItem.id; });
      closeSheet();
      save();
      renderAll();
    });

    on('recordDelete', 'click', function () {
      if (!ui.editRecord) return;
      if (ui.armedDelete !== 'record') {
        ui.armedDelete = 'record';
        this.classList.add('is-armed');
        this.textContent = '再点一次删除';
        return;
      }
      db.records = db.records.filter(function (x) { return x.id !== ui.editRecord.id; });
      closeSheet();
      save();
      renderAll();
    });

    on('btnTimer', 'click', function () {
      var t = db.timer;
      if (t.running) {
        var total = elapsedMs();
        var seg = total - (Number(t.reported) || 0);
        t.accumulated = total;
        t.running = false;
        t.startedAt = 0;
        if (seg > 1500) {
          db.sessions.push({ id: uid(), start: t.sessionStart || (Date.now() - seg), dur: seg });
        }
        t.reported = total;
        t.sessionStart = 0;
        renderTimer();
        renderFocusChart();
        save();
      } else {
        t.running = true;
        t.startedAt = Date.now();
        t.sessionStart = Date.now();
        t.accumulated = Number(t.accumulated) || 0;
        t.reported = Number(t.reported) || 0;
        renderTimer();
        renderFocusChart();
        save();
      }
    });

    on('btnReset', 'click', function () {
      var t = db.timer;
      t.running = false; t.startedAt = 0; t.accumulated = 0; t.reported = 0; t.sessionStart = 0;
      renderTimer();
      renderFocusChart();
      save();
    });

    var grid = document.getElementById('assetList');
    if (grid) {
      grid.addEventListener('touchstart', dragDown, { passive: true });
      grid.addEventListener('touchmove', dragMove, { passive: false });
      grid.addEventListener('touchend', dragUp);
      grid.addEventListener('touchcancel', dragUp);
    }

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) renderAll();
    });

    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', function (ev) {
        sysDark = !!ev.matches;
        if (currentTheme() === 'auto') { applyTheme(); renderStats(); }
      });
    }
  }

  /* ================= 返回键 ================= */
  window.xiaoxuBack = function () {
    var sheet = document.getElementById('sheet');
    if (sheet.classList.contains('is-open')) { closeSheet(); return true; }
    if (ui.overlay === 'viewer') { closeViewer(); return true; }
    if (ui.overlay === 'asset') { closeAssetStats(); return true; }
    if (ui.overlay === 'cat') { closeCatDetail(); return true; }
    if (ui.overlay === 'stats') { closeStats(); return true; }
    if (ui.tab !== 'assets') { switchTab('assets'); return true; }
    return false;
  };

  /* ================= 启动 ================= */
  function boot() {
    if (ui.sortMode === 'manual') {
      ui.sortMode = 'time';
      try { localStorage.setItem('xiaoxu.sort', 'time'); } catch (e) { }
    }
    dedupeCategoryColors();
    applyTheme();
    renderAll();
    bind();
    startTicker();

    var lastDay = dateStr(new Date());
    setInterval(function () {
      var d = dateStr(new Date());
      if (d !== lastDay) { lastDay = d; renderTop(); renderAssets(); renderLedger(); }
    }, 30000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

/* ===== 液态玻璃交互层 ===== */
(function () {
  function buzz(ms) {
    try { if (window.XiaoXuNative && XiaoXuNative.vibrate) XiaoXuNative.vibrate(ms || 10); } catch (e) {}
    try { if (navigator.vibrate) navigator.vibrate(ms || 10); } catch (e) {}
  }
  var bar = document.getElementById('tabbar');
  if (!bar) return;
  var bubble = document.createElement('div');
  bubble.className = 'glass-bubble';
  bar.insertBefore(bubble, bar.firstChild);
  var tabs = Array.prototype.slice.call(bar.querySelectorAll('.tab'));
  var cur = 0, x = 0, targetX = 0, vel = 0, dragging = false, dragX = 0, raf = null;

  function tabGeom(i) {
    var t = tabs[i], br = bar.getBoundingClientRect(), tr = t.getBoundingClientRect();
    var w = Math.min(tr.width - 34, 132); return { left: tr.left - br.left + (tr.width - w) / 2, width: w };
  }
  function place(px, stretch) {
    var g = tabGeom(cur);
    bubble.style.width = (g.width + (stretch || 0)) + 'px';
    bubble.style.transform = 'translateX(' + px + 'px) scaleY(' + (1 - Math.min(.12, Math.abs(stretch || 0) / 420)) + ')';
  }
  function spring() {
    if (dragging) { raf = null; return; }
    var k = 0.065, damp = 0.80;
    vel = (vel + (targetX - x) * k) * damp;
    x += vel;
    place(x, Math.min(46, Math.abs(vel) * 2.4));
    if (Math.abs(targetX - x) > 0.4 || Math.abs(vel) > 0.4) raf = requestAnimationFrame(spring);
    else { x = targetX; place(x, 0); raf = null; }
  }
  function go(i, animate) {
    cur = Math.max(0, Math.min(tabs.length - 1, i));
    targetX = tabGeom(cur).left;
    if (!animate) { x = targetX; place(x, 0); return; }
    if (!raf) raf = requestAnimationFrame(spring);
  }
  function syncFromDom() {
    for (var i = 0; i < tabs.length; i++)
      if (tabs[i].classList.contains('is-on')) { go(i, true); return; }
  }
  new MutationObserver(syncFromDom).observe(bar, { attributes: true, subtree: true, attributeFilter: ['class'] });

  var startX = 0, moved = false;
  bar.addEventListener('touchstart', function (e) {
    dragging = true; moved = false;
    startX = e.touches[0].clientX; dragX = x;
    if (raf) cancelAnimationFrame(raf), raf = null;
  }, { passive: true });
  bar.addEventListener('touchmove', function (e) {
    if (!dragging) return;
    var dx = e.touches[0].clientX - startX;
    if (Math.abs(dx) > 8) moved = true;
    if (!moved) return;
    var min = tabGeom(0).left, max = tabGeom(tabs.length - 1).left;
    x = Math.max(min - 14, Math.min(max + 14, dragX + dx));
    place(x, 30);
    var near = 0, best = 1e9;
    tabs.forEach(function (t, i) {
      var d = Math.abs(tabGeom(i).left - x);
      if (d < best) { best = d; near = i; }
      t.style.transform = 'scale(' + (1 + Math.max(0, .16 - d / 700)) + ')';
    });
    if (near !== cur) { cur = near; buzz(8); }
  }, { passive: true });
  bar.addEventListener('touchend', function () {
    dragging = false;
    tabs.forEach(function (t) { t.style.transform = ''; });
    if (moved) { tabs[cur].click(); buzz(12); }
    go(cur, true);
  });

  /* 页面方向感 + 列表交错入场 */
  var order = { assets: 0, ledger: 1 };
  var lastTab = 'assets';
  new MutationObserver(function () {
    tabs.forEach(function (t) {
      if (t.classList.contains('is-on')) {
        var name = t.getAttribute('data-tab');
        if (name !== lastTab) {
          var page = document.getElementById('page-' + name);
          if (page) {
            page.classList.remove('from-left', 'from-right');
            page.classList.add(order[name] > order[lastTab] ? 'from-right' : 'from-left');
            var cards = page.querySelectorAll('.hero,.stat,.chart-card,.rec,.item,.cat,.section-head');
            cards.forEach(function (c, i) {
              c.classList.remove('stagger-in'); void c.offsetWidth;
              c.style.animationDelay = Math.min(i * 45, 360) + 'ms';
              c.classList.add('stagger-in');
            });
          }
          buzz(10);
          lastTab = name;
        }
      }
    });
  }).observe(bar, { attributes: true, subtree: true, attributeFilter: ['class'] });

  document.addEventListener('click', function (e) {
    if (e.target.closest('.rec,.item,.cat,.chip,.btn-main,.fab,.tab')) buzz(6);
  }, true);

  window.addEventListener('resize', function () { go(cur, false); });
  setTimeout(function () { syncFromDom(); go(cur, false); }, 60);
})();


/* 开源地址 */
(function () {
  var b = document.getElementById('btnGithub');
  if (!b) return;
  b.addEventListener('click', function () {
    var url = 'https://github.com/Mellowkai/numera';
    try {
      if (window.XiaoXuNative && XiaoXuNative.openUrl) { XiaoXuNative.openUrl(url); return; }
    } catch (e) {}
    window.open(url, '_blank');
  });
})();


