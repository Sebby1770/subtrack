(function () {
  'use strict';

  var STORAGE_KEY = 'subtrack-demo-v22';
  var LEGACY_STORAGE_KEY = 'subtrack-demo-v21';
  var CYCLES = ['weekly', 'monthly', 'yearly'];
  var STATUSES = ['active', 'paused', 'canceled'];
  var MAX_WALK = 600;
  var ISO_DATE = /^\d{4}-\d{2}-\d{2}/;
  var CATEGORY_COLORS = {
    Entertainment: '#0f172a',
    Music: '#475569',
    Productivity: '#64748b',
    AI: '#1e293b',
    News: '#94a3b8',
    Storage: '#334155',
    Fitness: '#0ea5e9',
    Gaming: '#7c3aed',
    Other: '#cbd5e1',
  };

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toISODate(year, month, day) {
    return year + '-' + pad2(month) + '-' + pad2(day);
  }

  function parseISODate(iso) {
    var parts = iso.slice(0, 10).split('-').map(Number);
    return { year: parts[0], month: parts[1], day: parts[2] };
  }

  function daysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function addUtcDays(iso, days) {
    var p = parseISODate(iso);
    var dt = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
    return dt.toISOString().slice(0, 10);
  }

  function utcTodayISO(now) {
    return (now || new Date()).toISOString().slice(0, 10);
  }

  function isActiveSub(s) {
    return (s.status || 'active') === 'active';
  }

  function toMonthly(s) {
    if (!isActiveSub(s)) return 0;
    if (s.cycle === 'yearly') return s.price / 12;
    if (s.cycle === 'weekly') return s.price * 4.33;
    return s.price;
  }

  function mrr(subs) {
    return subs.reduce(function (sum, s) { return sum + toMonthly(s); }, 0);
  }

  function daysSince(dateStr) {
    if (!dateStr) return 0;
    var diff = Date.now() - new Date(dateStr).getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  }

  function cancelUnusedSavings(subs, unusedDays) {
    if (unusedDays == null) unusedDays = 30;
    return mrr(subs.filter(function (s) {
      return isActiveSub(s) && daysSince(s.last_used_date) > unusedDays;
    }));
  }

  function duplicateNames(subs) {
    var byName = {};
    var order = [];
    for (var i = 0; i < subs.length; i++) {
      var key = String(subs[i].name).toLowerCase();
      if (!byName[key]) {
        byName[key] = [];
        order.push(key);
      }
      byName[key].push(subs[i]);
    }
    return order.map(function (k) { return byName[k]; }).filter(function (g) { return g.length > 1; });
  }

  function categoryMrrMap(subs) {
    var byCat = {};
    for (var i = 0; i < subs.length; i++) {
      var v = toMonthly(subs[i]);
      if (v === 0) continue;
      var name = subs[i].category || 'Other';
      byCat[name] = (byCat[name] || 0) + v;
    }
    return byCat;
  }

  function herfindahl(subs) {
    var total = mrr(subs);
    if (total === 0) return 0;
    var byCat = categoryMrrMap(subs);
    var hhi = 0;
    for (var k in byCat) {
      if (!Object.prototype.hasOwnProperty.call(byCat, k)) continue;
      var share = byCat[k] / total;
      hhi += share * share;
    }
    return hhi;
  }

  function largestCategory(subs) {
    var total = mrr(subs);
    if (total === 0) return null;
    var byCat = categoryMrrMap(subs);
    var name = '';
    var catMrr = 0;
    for (var k in byCat) {
      if (!Object.prototype.hasOwnProperty.call(byCat, k)) continue;
      if (byCat[k] > catMrr) {
        name = k;
        catMrr = byCat[k];
      }
    }
    if (catMrr <= 0) return null;
    return { name: name, mrr: catMrr, share: catMrr / total };
  }

  function budgetGap(subs, monthlyBudget) {
    var current = mrr(subs);
    return { budget: monthlyBudget, mrr: current, gap: current - monthlyBudget };
  }

  function nextOccurrence(fromISO, cycle) {
    var p = parseISODate(fromISO);
    if (cycle === 'weekly') return addUtcDays(fromISO, 7);
    if (cycle === 'yearly') {
      var dimY = daysInMonth(p.year + 1, p.month);
      return toISODate(p.year + 1, p.month, Math.min(p.day, dimY));
    }
    var y = p.year;
    var m = p.month + 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    var dim = daysInMonth(y, m);
    return toISODate(y, m, Math.min(p.day, dim));
  }

  function chargesInRange(subs, startISO, endISO) {
    var start = startISO.slice(0, 10);
    var end = endISO.slice(0, 10);
    if (start > end) return [];
    var events = [];
    for (var i = 0; i < subs.length; i++) {
      var sub = subs[i];
      if (!isActiveSub(sub)) continue;
      var seed = sub.next_charge_date;
      if (!seed || !ISO_DATE.test(seed)) continue;
      var date = seed.slice(0, 10);
      var steps = 0;
      while (date < start && steps < MAX_WALK) {
        date = nextOccurrence(date, sub.cycle);
        steps += 1;
      }
      while (date <= end && steps < MAX_WALK) {
        events.push({ sub: sub, date: date, amount: sub.price });
        date = nextOccurrence(date, sub.cycle);
        steps += 1;
      }
    }
    events.sort(function (a, b) {
      return a.date.localeCompare(b.date) || a.sub.name.localeCompare(b.sub.name);
    });
    return events;
  }

  function monthGrid(year, month) {
    var firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    var lastDay = daysInMonth(year, month);
    var cells = [];
    var i;
    for (i = 0; i < firstWeekday; i++) cells.push(null);
    for (var d = 1; d <= lastDay; d++) cells.push(new Date(Date.UTC(year, month - 1, d)));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }

  function csvEscape(value) {
    var s = value == null ? '' : String(value);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function subscriptionsToCsv(subs) {
    var header = 'name,price,cycle,category,next_charge_date,last_used_date,status,notes';
    var lines = subs.map(function (s) {
      return [
        csvEscape(s.name),
        csvEscape(s.price),
        csvEscape(s.cycle),
        csvEscape(s.category || 'Other'),
        csvEscape(s.next_charge_date || ''),
        csvEscape(s.last_used_date || ''),
        csvEscape(s.status || 'active'),
        csvEscape(s.notes || ''),
      ].join(',');
    });
    return [header].concat(lines).join('\n') + (lines.length ? '\n' : '');
  }

  function parseCsv(text) {
    var rows = [];
    var row = [];
    var cur = '';
    var inQuotes = false;
    var src = String(text).replace(/^\uFEFF/, '');
    for (var i = 0; i < src.length; i++) {
      var ch = src[i];
      if (inQuotes) {
        if (ch === '"') {
          if (src[i + 1] === '"') {
            cur += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cur);
        cur = '';
      } else if (ch === '\n') {
        row.push(cur);
        rows.push(row);
        row = [];
        cur = '';
      } else if (ch !== '\r') {
        cur += ch;
      }
    }
    if (cur.length || row.length) {
      row.push(cur);
      rows.push(row);
    }
    return rows.filter(function (r) {
      return r.some(function (cell) { return String(cell).trim() !== ''; });
    });
  }

  function parsePrice(raw) {
    var cleaned = String(raw).trim().replace(/^\$/, '').replace(/,/g, '');
    if (!cleaned) return NaN;
    return Number(cleaned);
  }

  /** Simple CSV import: requires name, price, cycle. Extra export columns are optional. */
  function parseSimpleCsv(text) {
    var table = parseCsv(text);
    var ok = [];
    var skipped = 0;
    if (!table.length) return { ok: ok, skipped: 0 };

    var first = table[0].map(function (c) { return String(c).trim().toLowerCase(); });
    var hasHeader = first.indexOf('name') !== -1 && first.indexOf('price') !== -1;
    var index = {};
    var dataStart = 0;
    var COLS = ['name', 'price', 'cycle', 'category', 'next_charge_date', 'last_used_date', 'status', 'notes'];
    var c;
    if (hasHeader) {
      for (c = 0; c < first.length; c++) {
        if (COLS.indexOf(first[c]) !== -1) index[first[c]] = c;
      }
      dataStart = 1;
    } else {
      for (c = 0; c < COLS.length; c++) index[COLS[c]] = c;
    }

    function cell(row, col) {
      var i = index[col];
      if (i == null || i >= row.length) return '';
      return row[i] == null ? '' : String(row[i]);
    }

    for (var r = dataStart; r < table.length; r++) {
      var row = table[r];
      var name = cell(row, 'name').trim();
      var price = parsePrice(cell(row, 'price'));
      var cycle = cell(row, 'cycle').trim().toLowerCase();
      if (!name || !isFinite(price) || price < 0 || CYCLES.indexOf(cycle) === -1) {
        skipped += 1;
        continue;
      }
      var statusRaw = (cell(row, 'status').trim().toLowerCase() || 'active');
      var status = STATUSES.indexOf(statusRaw) === -1 ? 'active' : statusRaw;
      ok.push({
        name: name,
        price: price,
        cycle: cycle,
        category: cell(row, 'category').trim() || 'Other',
        next_charge_date: cell(row, 'next_charge_date').trim(),
        last_used_date: cell(row, 'last_used_date').trim(),
        status: status,
        notes: cell(row, 'notes').trim(),
      });
    }
    return { ok: ok, skipped: skipped };
  }

  function fmt(n) {
    return '$' + Number(n).toFixed(2);
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function shiftISO(days) {
    return addUtcDays(utcTodayISO(), days);
  }

  function sampleSubs() {
    return [
      { id: 's1', name: 'Netflix', price: 15.49, cycle: 'monthly', category: 'Entertainment', next_charge_date: shiftISO(4), last_used_date: shiftISO(-2), status: 'active', notes: '' },
      { id: 's2', name: 'netflix', price: 6.99, cycle: 'monthly', category: 'Entertainment', next_charge_date: shiftISO(11), last_used_date: shiftISO(-90), status: 'active', notes: 'old profile' },
      { id: 's3', name: 'Spotify', price: 11.99, cycle: 'monthly', category: 'Music', next_charge_date: shiftISO(1), last_used_date: shiftISO(-1), status: 'active', notes: '' },
      { id: 's4', name: 'Adobe CC', price: 54.99, cycle: 'monthly', category: 'Productivity', next_charge_date: shiftISO(8), last_used_date: shiftISO(-120), status: 'active', notes: '' },
      { id: 's5', name: 'ChatGPT', price: 20, cycle: 'monthly', category: 'AI', next_charge_date: shiftISO(3), last_used_date: shiftISO(0), status: 'active', notes: '' },
      { id: 's6', name: 'iCloud+', price: 35.88, cycle: 'yearly', category: 'Storage', next_charge_date: shiftISO(40), last_used_date: shiftISO(-14), status: 'paused', notes: '' },
      { id: 's7', name: 'The Athletic', price: 2.99, cycle: 'weekly', category: 'News', next_charge_date: shiftISO(2), last_used_date: shiftISO(-3), status: 'active', notes: '' },
      { id: 's8', name: 'Xbox Game Pass', price: 14.99, cycle: 'monthly', category: 'Gaming', next_charge_date: shiftISO(6), last_used_date: shiftISO(-45), status: 'active', notes: '' },
    ];
  }

  function parseStoredSubs(raw) {
    var parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length) return parsed;
    return null;
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var current = parseStoredSubs(raw);
        if (current) return current;
      }
      var legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        var migrated = parseStoredSubs(legacy);
        if (migrated) {
          save(migrated);
          return migrated;
        }
      }
    } catch (e) { /* seed */ }
    var seed = sampleSubs();
    save(seed);
    return seed;
  }

  function save(subs) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(subs));
  }

  var state = {
    subs: load(),
    year: Number(utcTodayISO().slice(0, 4)),
    month: Number(utcTodayISO().slice(5, 7)),
    budget: 0,
    importNotice: '',
  };

  function render() {
    var subs = state.subs;
    var unusedSave = cancelUnusedSavings(subs);
    var unusedCount = subs.filter(function (s) {
      return isActiveSub(s) && daysSince(s.last_used_date) > 30;
    }).length;
    var groups = duplicateNames(subs);
    var dupeCount = groups.length;
    var dupeSubs = groups.reduce(function (n, g) { return n + g.length; }, 0);
    var monthly = mrr(subs);

    document.getElementById('unused-line').innerHTML =
      'Cancel unused (idle 30+ days) to save <strong>' + escapeHtml(fmt(unusedSave)) +
      '/mo</strong> across ' + unusedCount + ' active subscription' + (unusedCount === 1 ? '' : 's') + '.';

    var hhi = herfindahl(subs);
    var largest = largestCategory(subs);
    var hhiHtml = 'HHI <strong>' + escapeHtml(hhi.toFixed(2)) + '</strong>';
    if (largest) {
      hhiHtml +=
        ' · largest category <strong>' + escapeHtml(largest.name) + '</strong> ' +
        escapeHtml(fmt(largest.mrr)) + ' (' + Math.round(largest.share * 100) + '% of MRR)';
    }
    document.getElementById('hhi-line').innerHTML = hhiHtml;

    var gapEl = document.getElementById('budget-gap');
    if (state.budget > 0) {
      var gap = budgetGap(subs, state.budget);
      if (gap.gap > 0) {
        gapEl.className = 'gap-over';
        gapEl.textContent = 'Over budget by ' + fmt(gap.gap) + ' (MRR ' + fmt(gap.mrr) + ')';
      } else if (gap.gap < 0) {
        gapEl.className = 'gap-under';
        gapEl.textContent = 'Under budget by ' + fmt(-gap.gap) + ' (MRR ' + fmt(gap.mrr) + ')';
      } else {
        gapEl.className = '';
        gapEl.textContent = 'On budget · MRR ' + fmt(gap.mrr);
      }
    } else {
      gapEl.className = '';
      gapEl.textContent = '0 means unset';
    }

    var importBanner = document.getElementById('import-banner');
    if (state.importNotice) {
      importBanner.hidden = false;
      importBanner.textContent = state.importNotice;
    } else {
      importBanner.hidden = true;
      importBanner.textContent = '';
    }

    document.getElementById('stats').innerHTML =
      '<div class="stat accent"><div class="label">Monthly spend</div><div class="value">' +
      escapeHtml(fmt(monthly)) + '</div><div class="sub">MRR · active only</div></div>' +
      '<div class="stat' + (unusedSave > 0 ? ' warn' : '') + '"><div class="label">Cancel unused</div><div class="value">' +
      escapeHtml(fmt(unusedSave)) + '</div><div class="sub">' + unusedCount + ' idle 30+ days</div></div>' +
      '<div class="stat' + (dupeCount > 0 ? ' warn' : '') + '"><div class="label">Duplicate names</div><div class="value">' +
      dupeCount + '</div><div class="sub">' +
      (dupeCount ? dupeSubs + ' matching' : 'no name collisions') + '</div></div>';

    var banner = document.getElementById('dup-banner');
    if (dupeCount) {
      banner.hidden = false;
      banner.textContent = groups.map(function (g) {
        return g[0].name.toLowerCase() + ' × ' + g.length;
      }).join(' · ');
    } else {
      banner.hidden = true;
      banner.textContent = '';
    }

    document.getElementById('list').innerHTML = subs.map(function (s) {
      var color = CATEGORY_COLORS[s.category] || '#cbd5e1';
      var paused = !isActiveSub(s);
      return (
        '<div class="row' + (paused ? ' paused' : '') + '">' +
          '<div class="avatar" style="background:' + color + '">' + escapeHtml((s.name[0] || '?').toUpperCase()) + '</div>' +
          '<div><div class="name">' + escapeHtml(s.name) + '</div>' +
          '<div class="meta">' + escapeHtml(s.category) + ' · ' + escapeHtml(s.cycle) +
          (paused ? ' · paused' : '') +
          (s.last_used_date ? ' · last used ' + daysSince(s.last_used_date) + 'd ago' : '') +
          '</div></div>' +
          '<div class="price">' + escapeHtml(fmt(s.price)) + '</div>' +
          '<button type="button" class="btn-ghost" data-pause="' + escapeHtml(s.id) + '">' +
          (paused ? 'Resume' : 'Pause') + '</button>' +
        '</div>'
      );
    }).join('');

    var startISO = toISODate(state.year, state.month, 1);
    var endISO = toISODate(state.year, state.month, daysInMonth(state.year, state.month));
    var charges = chargesInRange(subs, startISO, endISO);
    var byDate = {};
    var total = 0;
    for (var c = 0; c < charges.length; c++) {
      var ev = charges[c];
      (byDate[ev.date] || (byDate[ev.date] = [])).push(ev);
      total += ev.amount;
    }

    var titleDate = new Date(Date.UTC(state.year, state.month - 1, 1));
    document.getElementById('cal-title').textContent = titleDate.toLocaleString('en-US', {
      month: 'long', year: 'numeric', timeZone: 'UTC',
    });
    document.getElementById('cal-sub').textContent =
      charges.length + ' charge' + (charges.length === 1 ? '' : 's') + ' · ' + fmt(total) + ' this month';

    var today = utcTodayISO();
    var cells = monthGrid(state.year, state.month);
    document.getElementById('cal-grid').innerHTML = cells.map(function (day) {
      if (!day) return '<div class="cell empty"></div>';
      var iso = day.toISOString().slice(0, 10);
      var dayCharges = byDate[iso] || [];
      var chips = dayCharges.slice(0, 3).map(function (ev) {
        var bg = CATEGORY_COLORS[ev.sub.category] || '#cbd5e1';
        return '<div class="chip" style="background:' + bg + '">' + escapeHtml(ev.sub.name) + '</div>';
      }).join('');
      if (dayCharges.length > 3) {
        chips += '<div class="more">+' + (dayCharges.length - 3) + ' more</div>';
      }
      return (
        '<div class="cell' + (iso === today ? ' today' : '') + '">' +
          '<div class="day">' + day.getUTCDate() + '</div>' + chips +
        '</div>'
      );
    }).join('');
  }

  document.getElementById('list').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-pause]');
    if (!btn) return;
    var id = btn.getAttribute('data-pause');
    state.subs = state.subs.map(function (s) {
      if (s.id !== id) return s;
      var next = Object.assign({}, s);
      next.status = (s.status || 'active') === 'paused' ? 'active' : 'paused';
      return next;
    });
    save(state.subs);
    render();
  });

  document.getElementById('add-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var fd = new FormData(e.target);
    var name = String(fd.get('name') || '').trim();
    var price = Number(fd.get('price'));
    if (!name || !isFinite(price) || price < 0) return;
    var nextCharge = String(fd.get('next_charge_date') || '').trim() || shiftISO(7);
    var lastUsed = String(fd.get('last_used_date') || '').trim() || utcTodayISO();
    state.subs = [{
      id: 'n' + Date.now(),
      name: name,
      price: price,
      cycle: String(fd.get('cycle') || 'monthly'),
      category: String(fd.get('category') || 'Other'),
      next_charge_date: nextCharge,
      last_used_date: lastUsed,
      status: 'active',
      notes: '',
    }].concat(state.subs);
    save(state.subs);
    e.target.reset();
    render();
  });

  document.getElementById('btn-reset').addEventListener('click', function () {
    state.subs = sampleSubs();
    state.importNotice = '';
    save(state.subs);
    render();
  });

  document.getElementById('btn-export').addEventListener('click', function () {
    var csv = subscriptionsToCsv(state.subs);
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'subtrack-demo-' + utcTodayISO() + '.csv';
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('budget-input').addEventListener('input', function (e) {
    var n = Number(e.target.value);
    state.budget = isFinite(n) && n > 0 ? n : 0;
    render();
  });

  document.getElementById('btn-import').addEventListener('click', function () {
    document.getElementById('csv-file').click();
  });

  document.getElementById('csv-file').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var result = parseSimpleCsv(String(reader.result || ''));
      var imported = result.ok.map(function (row, i) {
        return {
          id: 'i' + Date.now() + '-' + i,
          name: row.name,
          price: row.price,
          cycle: row.cycle,
          category: row.category || 'Other',
          next_charge_date: row.next_charge_date || shiftISO(7),
          last_used_date: row.last_used_date || utcTodayISO(),
          status: row.status || 'active',
          notes: row.notes || '',
        };
      });
      if (imported.length) {
        state.subs = imported.concat(state.subs);
        save(state.subs);
      }
      var msg = imported.length
        ? 'Imported ' + imported.length + ' subscription' + (imported.length === 1 ? '' : 's')
        : 'No valid rows (need name, price, cycle)';
      if (result.skipped) msg += '. Skipped ' + result.skipped;
      state.importNotice = msg + '.';
      render();
    };
    reader.readAsText(file);
  });

  document.getElementById('btn-prev').addEventListener('click', function () {
    var d = new Date(Date.UTC(state.year, state.month - 2, 1));
    state.year = d.getUTCFullYear();
    state.month = d.getUTCMonth() + 1;
    render();
  });

  document.getElementById('btn-next').addEventListener('click', function () {
    var d = new Date(Date.UTC(state.year, state.month, 1));
    state.year = d.getUTCFullYear();
    state.month = d.getUTCMonth() + 1;
    render();
  });

  render();
})();
