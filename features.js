// Extra pages and tools: weekly plan, search, flashcards, sharing, backup,
// PDF bookmarks, exam reminders on the home page.
(function () {
  var DICT = {
    ar: {
      nav_week: 'الجدول الأسبوعي', nav_search: 'بحث', nav_cards: 'البطاقات',
      week_title: 'الجدول الأسبوعي', prev: '→ السابق', next: 'التالي ←', this_week: 'هذا الأسبوع',
      pick_subject: 'اختر مادة', or_type: 'أو اكتب اسماً', add_row: 'إضافة سطر',
      week_study: 'وقت الدراسة هذا الأسبوع', minutes: 'دقيقة', no_rows: 'أضف مادة ليبدأ الجدول.',
      search_title: 'بحث', search_ph: 'ابحث في المواد والملخصات والمهام والاختبارات...', no_results: 'لا توجد نتائج.',
      cards_title: 'بطاقات المراجعة', cards_due: 'بطاقات مستحقة اليوم', cards_none: 'لا توجد بطاقات مستحقة الآن.',
      show_answer: 'أظهر الجواب', knew: 'عرفتها', didnt: 'ما عرفتها', cards_empty: 'أضف بطاقة من الملخصات أو من هنا.',
      front: 'السؤال (الوجه)', back: 'الجواب (الظهر)', add_card: 'إضافة بطاقة', card_added: 'تمت إضافة البطاقة.',
      card_all: 'إجمالي البطاقات', card_from_note: 'بطاقة مراجعة', share: 'مشاركة',
      share_done: 'تم إنشاء الرابط ونسخه:', share_login: 'سجّل الدخول من الإعدادات أولاً لمشاركة الملخصات.',
      share_fail: 'تعذّر إنشاء الرابط.', shared_title: 'ملخص مشترك', shared_missing: 'الرابط غير موجود أو تم إلغاء مشاركته.',
      backup_title: 'نسخ احتياطي', backup_export: 'تصدير نسخة', backup_import: 'استعادة من ملف',
      backup_hint: 'النسخة تحتوي على المواد والملخصات والمهام والاختبارات والجلسات والجدول. الملفات والفيديوهات المرفقة لا تدخل في النسخة.',
      backup_confirm: 'الاستعادة ستستبدل بيانات هذا الجهاز. متابعة؟', backup_bad: 'الملف غير صالح.', backup_done: 'تمت الاستعادة.',
      exam_soon: 'اختبار قريب', today: 'اليوم', tomorrow: 'غداً', days_left: 'بعد {n} أيام',
      goal_left: 'باقي للهدف اليوم', goal_done: 'وصلت لهدف اليوم، أحسنت!',
      bookmark: '🔖 حفظ/إلغاء الصفحة الحالية', bookmarks: 'الصفحات المحفوظة', page: 'صفحة',
      delete: 'حذف', save: 'حفظ', cancel: 'إلغاء', close: 'إغلاق', loading: 'جاري التحميل...'
    },
    en: {
      nav_week: 'Weekly plan', nav_search: 'Search', nav_cards: 'Flashcards',
      week_title: 'Weekly plan', prev: '→ Previous', next: 'Next ←', this_week: 'This week',
      pick_subject: 'Pick a subject', or_type: 'or type a name', add_row: 'Add row',
      week_study: 'Study time this week', minutes: 'min', no_rows: 'Add a subject to start the table.',
      search_title: 'Search', search_ph: 'Search subjects, summaries, tasks and exams...', no_results: 'No results.',
      cards_title: 'Flashcards', cards_due: 'Cards due today', cards_none: 'No cards due right now.',
      show_answer: 'Show answer', knew: 'Knew it', didnt: 'Missed it', cards_empty: 'Add a card from a summary or here.',
      front: 'Question (front)', back: 'Answer (back)', add_card: 'Add card', card_added: 'Card added.',
      card_all: 'Total cards', card_from_note: 'Flashcard', share: 'Share',
      share_done: 'Link created and copied:', share_login: 'Sign in from Settings first to share summaries.',
      share_fail: 'Could not create the link.', shared_title: 'Shared summary', shared_missing: 'This link does not exist or was revoked.',
      backup_title: 'Backup', backup_export: 'Export a copy', backup_import: 'Restore from file',
      backup_hint: 'The copy includes subjects, summaries, tasks, exams, sessions and the weekly table. Attached files and videos are not included.',
      backup_confirm: 'Restoring replaces this device\'s data. Continue?', backup_bad: 'Invalid file.', backup_done: 'Restored.',
      exam_soon: 'Upcoming exam', today: 'today', tomorrow: 'tomorrow', days_left: 'in {n} days',
      goal_left: 'left for today\'s goal', goal_done: 'You reached today\'s goal!',
      bookmark: '🔖 Save/remove this page', bookmarks: 'Saved pages', page: 'Page',
      delete: 'Delete', save: 'Save', cancel: 'Cancel', close: 'Close', loading: 'Loading...'
    }
  };
  var DAYS = { ar: ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'], en: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'] };
  var BOX_DAYS = [0, 1, 2, 4, 8, 16, 32];
  var DAY_MS = 86400000;

  function lang() { return I18n.getLang() === 'en' ? 'en' : 'ar'; }
  function tr(k) { return (DICT[lang()][k] || DICT.ar[k] || k); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function noop() {}
  function iso(d) { return Store.toISODate(d); }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function weekStartOf(d) { return addDays(d, -((d.getDay() - 6 + 7) % 7)); } // weeks start on Saturday
  function num(n) { return Store.formatNumber(n, Store.getSettings().numberStyle); }
  function appEl() { return document.getElementById('app'); }
  function hashQuery(name) {
    var q = (location.hash.split('?')[1] || '');
    var found = '';
    q.split('&').forEach(function (pair) {
      var kv = pair.split('=');
      if (kv[0] === name) found = decodeURIComponent(kv[1] || '');
    });
    return found;
  }

  // ===== WEEKLY PLAN =====
  var weekAnchor = null;

  function renderWeek() {
    var app = appEl(); if (!app) return;
    if (!weekAnchor) weekAnchor = weekStartOf(Store.getToday());
    var key = 'week_' + iso(weekAnchor);
    var plan = Store.get(key, { rows: [] });
    var subjects = Store.get('subjects', []);
    var days = DAYS[lang()];

    var head = '<tr><th class="wk-corner"></th>' + days.map(function (d, i) {
      return '<th>' + d + '<span class="wk-date">' + num(addDays(weekAnchor, i).getDate()) + '</span></th>';
    }).join('') + '</tr>';

    var body = plan.rows.map(function (row, ri) {
      return '<tr><th class="wk-subject"><span>' + esc(row.label) + '</span>' +
        '<button class="wk-x" type="button" data-wk-del="' + ri + '" aria-label="' + tr('delete') + '">✕</button></th>' +
        row.cells.map(function (c, ci) {
          return '<td><input class="wk-cell" data-wk-cell="' + ri + '-' + ci + '" value="' + esc(c) + '"></td>';
        }).join('') + '</tr>';
    }).join('');

    var minutes = Store.get('sessions', []).filter(function (x) { return !x.planned; });
    var perDay = [];
    for (var i = 0; i < 7; i++) {
      var day = iso(addDays(weekAnchor, i));
      perDay.push(minutes.filter(function (x) { return x.date === day; }).reduce(function (a, x) { return a + (x.minutes || 0); }, 0));
    }
    var max = Math.max(1, Math.max.apply(null, perDay));
    var bars = perDay.map(function (v, i) {
      return '<div class="wk-bar-col"><div class="wk-bar-val">' + num(v) + '</div>' +
        '<div class="wk-bar" style="height:' + Math.round(v / max * 100) + '%"></div><div class="wk-bar-lbl">' + days[i] + '</div></div>';
    }).join('');

    var options = '<option value="">' + tr('pick_subject') + '</option>' +
      subjects.map(function (s) { return '<option value="' + esc(s.name) + '">' + esc(s.name) + '</option>'; }).join('');

    app.innerHTML =
      '<h1 class="page-title">' + tr('week_title') + '</h1>' +
      '<div class="week-nav"><button class="btn btn-outline btn-sm" id="wkPrev" type="button">' + tr('prev') + '</button>' +
      '<span>' + esc(Store.formatDate(iso(weekAnchor), I18n.getLang())) + '</span>' +
      '<button class="btn btn-outline btn-sm" id="wkNext" type="button">' + tr('next') + '</button></div>' +
      '<div class="card wk-card"><div class="wk-scroll"><table class="wk-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      (plan.rows.length ? '' : '<p class="hint">' + tr('no_rows') + '</p>') +
      '<div class="wk-add"><select id="wkPick">' + options + '</select>' +
      '<input id="wkLabel" type="text" placeholder="' + tr('or_type') + '">' +
      '<button class="btn btn-primary btn-sm" id="wkAdd" type="button">' + tr('add_row') + '</button></div></div>' +
      '<div class="card"><h3>' + tr('week_study') + '</h3><div class="wk-chart">' + bars + '</div></div>';

    document.getElementById('wkPrev').addEventListener('click', function () { weekAnchor = addDays(weekAnchor, -7); renderWeek(); });
    document.getElementById('wkNext').addEventListener('click', function () { weekAnchor = addDays(weekAnchor, 7); renderWeek(); });
    document.getElementById('wkAdd').addEventListener('click', function () {
      var label = document.getElementById('wkLabel').value.trim() || document.getElementById('wkPick').value.trim();
      if (!label) return;
      plan.rows.push({ id: 'r' + Date.now(), label: label.slice(0, 80), cells: ['', '', '', '', '', '', ''] });
      Store.set(key, plan);
      renderWeek();
    });
    app.querySelectorAll('[data-wk-cell]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var parts = inp.getAttribute('data-wk-cell').split('-');
        plan.rows[Number(parts[0])].cells[Number(parts[1])] = inp.value.slice(0, 200);
        Store.set(key, plan);
      });
    });
    app.querySelectorAll('[data-wk-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        plan.rows.splice(Number(btn.getAttribute('data-wk-del')), 1);
        Store.set(key, plan);
        renderWeek();
      });
    });
  }

  // ===== SEARCH =====
  function renderSearch() {
    var app = appEl(); if (!app) return;
    app.innerHTML =
      '<h1 class="page-title">' + tr('search_title') + '</h1>' +
      '<input class="settings-input" id="searchBox" type="search" placeholder="' + tr('search_ph') + '">' +
      '<div id="searchResults" class="search-results"></div>';
    var box = document.getElementById('searchBox');
    box.addEventListener('input', function () { runSearch(box.value); });
    box.focus();
  }

  function runSearch(raw) {
    var q = String(raw || '').trim().toLowerCase();
    var out = document.getElementById('searchResults'); if (!out) return;
    if (!q) { out.innerHTML = ''; return; }
    var hits = [];
    function match(text) { return String(text || '').toLowerCase().indexOf(q) >= 0; }
    Store.get('subjects', []).forEach(function (s) { if (match(s.name)) hits.push({ t: s.name, k: 'subjects', h: '#/subjects' }); });
    Store.get('notes', []).forEach(function (n) { if (match(n.title) || match(n.content)) hits.push({ t: n.title, k: 'notes', h: '#/notes' }); });
    Store.get('tasks', []).forEach(function (x) { if (match(x.title)) hits.push({ t: x.title, k: 'tasks', h: '#/tasks' }); });
    Store.get('exams', []).forEach(function (x) { if (match(x.title)) hits.push({ t: x.title, k: 'exams', h: '#/exams' }); });
    Store.get('files', []).forEach(function (f) { if (match(f.name)) hits.push({ t: f.name, k: 'subjects', h: '#/pdf?id=' + encodeURIComponent(f.id) }); });
    Store.get('videos', []).forEach(function (v) { if (match(v.name)) hits.push({ t: v.name, k: 'subjects', h: '#/subjects' }); });
    out.innerHTML = hits.length
      ? hits.slice(0, 60).map(function (h) { return '<a class="search-hit" href="' + h.h + '"><span>' + esc(h.t) + '</span><small>' + esc(I18n.t('nav_' + h.k)) + '</small></a>'; }).join('')
      : '<p class="hint">' + tr('no_results') + '</p>';
  }

  // ===== FLASHCARDS (Leitner boxes) =====
  var showingBack = false;

  function renderCards() {
    var app = appEl(); if (!app) return;
    var cards = Store.get('cards', []);
    var today = iso(Store.getToday());
    var due = cards.filter(function (c) { return c.due <= today; });
    var top = due[0];
    var review = top
      ? '<div class="flash"><div class="flash-face">' + esc(top.front) + '</div>' +
        (showingBack ? '<div class="flash-back note-content">' + esc(top.back) + '</div>' : '') +
        (showingBack
          ? '<div class="flash-actions"><button class="btn btn-primary" id="cardKnew" type="button">' + tr('knew') + '</button>' +
            '<button class="btn btn-outline" id="cardMiss" type="button">' + tr('didnt') + '</button></div>'
          : '<button class="btn btn-primary btn-block" id="cardShow" type="button">' + tr('show_answer') + '</button>') +
        '</div>'
      : '<p class="hint">' + (cards.length ? tr('cards_none') : tr('cards_empty')) + '</p>';

    app.innerHTML =
      '<h1 class="page-title">' + tr('cards_title') + '</h1>' +
      '<div class="card"><h3>' + tr('cards_due') + ': ' + num(due.length) + '</h3>' + review + '</div>' +
      '<div class="card"><h3>' + tr('add_card') + '</h3>' +
      '<label for="cardFront">' + tr('front') + '</label><textarea id="cardFront"></textarea>' +
      '<label for="cardBack">' + tr('back') + '</label><textarea id="cardBack"></textarea>' +
      '<button class="btn btn-primary btn-block" id="cardAdd" type="button">' + tr('add_card') + '</button></div>' +
      '<p class="hint">' + tr('card_all') + ': ' + num(cards.length) + '</p>';

    var show = document.getElementById('cardShow');
    if (show) show.addEventListener('click', function () { showingBack = true; renderCards(); });
    var knew = document.getElementById('cardKnew');
    if (knew) knew.addEventListener('click', function () { grade(top.id, true); });
    var miss = document.getElementById('cardMiss');
    if (miss) miss.addEventListener('click', function () { grade(top.id, false); });
    document.getElementById('cardAdd').addEventListener('click', function () {
      var f = document.getElementById('cardFront').value.trim();
      var b = document.getElementById('cardBack').value.trim();
      if (!f || !b) return;
      addCard(f, b);
      renderCards();
    });
  }

  function addCard(front, back) {
    var list = Store.get('cards', []);
    list.push({ id: 'c' + Date.now() + Math.random().toString(36).slice(2, 6), front: front.slice(0, 500), back: back.slice(0, 2000), box: 1, due: iso(Store.getToday()) });
    Store.set('cards', list);
  }

  function grade(id, knew) {
    var list = Store.get('cards', []);
    list.forEach(function (c) {
      if (c.id !== id) return;
      c.box = knew ? Math.min((c.box || 1) + 1, BOX_DAYS.length - 1) : 1;
      c.due = iso(addDays(Store.getToday(), BOX_DAYS[c.box]));
    });
    Store.set('cards', list);
    showingBack = false;
    renderCards();
  }

  // ===== NOTE ACTIONS (on the summaries page) =====
  function noteButtons(note) {
    return '<button class="btn btn-outline btn-sm" type="button" data-note-act="card" data-id="' + esc(note.id) + '">' + tr('card_from_note') + '</button>' +
      '<button class="btn btn-outline btn-sm" type="button" data-note-act="share" data-id="' + esc(note.id) + '">' + tr('share') + '</button>';
  }

  function bindNotes(app) {
    app.querySelectorAll('[data-note-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var note = Store.get('notes', []).filter(function (n) { return n.id === btn.getAttribute('data-id'); })[0];
        if (!note) return;
        if (btn.getAttribute('data-note-act') === 'card') {
          addCard(note.title, note.content || note.title);
          alert(tr('card_added'));
        } else {
          shareNote(note);
        }
      });
    });
  }

  function shareNote(note) {
    fetch('/api/share', {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: note.title, content: note.content || '' })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, body: j }; });
    }).then(function (r) {
      if (r.status === 401) return alert(tr('share_login'));
      if (!r.ok) return alert(tr('share_fail'));
      var url = location.origin + '/#/shared?id=' + r.body.id;
      if (navigator.clipboard) navigator.clipboard.writeText(url).catch(noop);
      alert(tr('share_done') + '\n' + url);
    }).catch(function () { alert(tr('share_fail')); });
  }

  function renderShared() {
    var app = appEl(); if (!app) return;
    var id = hashQuery('id');
    app.innerHTML = '<h1 class="page-title">' + tr('shared_title') + '</h1><div class="card" id="sharedBody"><p class="hint">' + tr('loading') + '</p></div>';
    if (!/^[0-9a-f]{32}$/.test(id)) { document.getElementById('sharedBody').innerHTML = '<p>' + tr('shared_missing') + '</p>'; return; }
    fetch('/api/share/' + id, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (note) {
      var box = document.getElementById('sharedBody'); if (!box) return;
      if (!note) { box.innerHTML = '<p>' + tr('shared_missing') + '</p>'; return; }
      box.innerHTML = '<h3>' + esc(note.title) + '</h3><div class="note-content">' + esc(note.content) + '</div>';
    }).catch(function () {
      var box = document.getElementById('sharedBody');
      if (box) box.innerHTML = '<p>' + tr('shared_missing') + '</p>';
    });
  }

  // ===== HOME: exam and goal reminders =====
  function homeBanner() {
    var s = Store.getSettings();
    var today = iso(Store.getToday());
    var parts = [];
    var upcoming = Store.get('exams', []).filter(function (e) { return e.date >= today; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); })[0];
    if (upcoming) {
      var days = Math.round((Date.parse(upcoming.date) - Date.parse(today)) / DAY_MS);
      if (days <= 3) {
        var when = days === 0 ? tr('today') : days === 1 ? tr('tomorrow') : tr('days_left').replace('{n}', num(days));
        parts.push('<strong>' + esc(tr('exam_soon')) + ':</strong> ' + esc(upcoming.title) + ' (' + esc(when) + ')');
      }
    }
    if (s.dailyGoal > 0) {
      var minutes = Store.get('sessions', []).filter(function (x) { return !x.planned && x.date === today; })
        .reduce(function (a, x) { return a + (x.minutes || 0); }, 0);
      if (minutes >= s.dailyGoal) parts.push(esc(tr('goal_done')));
      else parts.push(num(s.dailyGoal - minutes) + ' ' + esc(tr('minutes')) + ' ' + esc(tr('goal_left')));
    }
    if (!parts.length) return '';
    return '<div class="card feature-banner">' + parts.join(' · ') + '</div>';
  }

  // ===== BACKUP (settings > data) =====
  function mountBackup(el) {
    if (!el) return;
    el.innerHTML =
      '<div class="card"><h3>' + tr('backup_title') + '</h3><p class="hint">' + tr('backup_hint') + '</p>' +
      '<div class="pill-group"><button class="btn btn-outline" id="bkExport" type="button">' + tr('backup_export') + '</button>' +
      '<label class="btn btn-outline bk-file">' + tr('backup_import') + '<input id="bkImport" type="file" accept="application/json,.json" hidden></label></div></div>';

    document.getElementById('bkExport').addEventListener('click', function () {
      var snap = {};
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k.indexOf('zakir.') === 0 && k !== 'zakir.account') snap[k] = localStorage.getItem(k);
      }
      var blob = new Blob([JSON.stringify({ app: 'zakir', version: 1, data: snap }, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'zakir-backup-' + iso(Store.getToday()) + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });

    document.getElementById('bkImport').addEventListener('change', function (e) {
      var file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      file.text().then(function (text) {
        var parsed = JSON.parse(text);
        var data = parsed && parsed.app === 'zakir' && parsed.data;
        if (!data || typeof data !== 'object') throw new Error('bad');
        var keys = Object.keys(data);
        if (!keys.length || keys.some(function (k) { return k.indexOf('zakir.') !== 0 || k === 'zakir.account' || typeof data[k] !== 'string'; })) throw new Error('bad');
        if (!confirm(tr('backup_confirm'))) return;
        Object.keys(localStorage).forEach(function (k) { if (k.indexOf('zakir.') === 0 && k !== 'zakir.account') localStorage.removeItem(k); });
        keys.forEach(function (k) { localStorage.setItem(k, data[k]); });
        alert(tr('backup_done'));
        location.reload();
      }).catch(function () { alert(tr('backup_bad')); });
    });
  }

  // ===== PDF BOOKMARKS =====
  function bookmarkButton() {
    return '<button class="btn btn-outline btn-sm" id="bookmarkBtn" type="button">' + tr('bookmark') + '</button>';
  }

  function bindBookmark(fileId, getPage, goTo) {
    var btn = document.getElementById('bookmarkBtn');
    if (!btn) return;
    function listBox() {
      var box = document.getElementById('bmList');
      if (!box) {
        box = document.createElement('div');
        box.id = 'bmList';
        box.className = 'att-list';
        var viewer = document.querySelector('.pdf-viewer');
        if (viewer) viewer.appendChild(box);
      }
      return box;
    }
    function refresh() {
      var f = Store.get('files', []).filter(function (x) { return x.id === fileId; })[0];
      var list = (f && f.bookmarks) || [];
      var box = listBox();
      box.innerHTML = list.length
        ? '<span class="file-meta">' + tr('bookmarks') + ':</span>' + list.slice().sort(function (a, b) { return a - b; })
          .map(function (p) { return '<button class="btn btn-outline btn-sm" type="button" data-bm-go="' + p + '">' + tr('page') + ' ' + num(p) + '</button>'; }).join('')
        : '';
      box.querySelectorAll('[data-bm-go]').forEach(function (b) {
        b.addEventListener('click', function () { goTo(Number(b.getAttribute('data-bm-go'))); });
      });
    }
    btn.addEventListener('click', function () {
      var files = Store.get('files', []);
      var f = files.filter(function (x) { return x.id === fileId; })[0];
      if (!f) return;
      f.bookmarks = f.bookmarks || [];
      var page = getPage();
      var i = f.bookmarks.indexOf(page);
      if (i >= 0) f.bookmarks.splice(i, 1); else f.bookmarks.push(page);
      Store.set('files', files);
      refresh();
    });
    refresh();
  }

  window.Features = {
    renderWeek: renderWeek,
    renderSearch: renderSearch,
    renderCards: renderCards,
    renderShared: renderShared,
    noteButtons: noteButtons,
    bindNotes: bindNotes,
    homeBanner: homeBanner,
    mountBackup: mountBackup,
    bookmarkButton: bookmarkButton,
    bindBookmark: bindBookmark
  };
})();
