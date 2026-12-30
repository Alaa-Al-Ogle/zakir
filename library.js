// Lecture library: year → term → subject → type → file.
// Everyone can read. The server lets only the owner add or delete.
(function () {
  var CHUNK = 512 * 1024;
  var MAX = 8 * 1024 * 1024;
  var YEARS = ['السنة الأولى', 'السنة الثانية', 'السنة الثالثة', 'السنة الرابعة', 'السنة الخامسة'];
  var TERMS = ['الفصل الأول', 'الفصل الثاني'];
  var TYPES = { theory: 'نظري', practical: 'عملي', ta: 'ملفات المعيد', exams: 'أسئلة الدورات' };
  var ERRORS = {
    too_large: 'الملف أكبر من 8 ميغا. ضيفه كرابط.', not_pdf: 'الملف ليس PDF.', storage_full: 'مساحة المكتبة امتلأت. ضيف الملف كرابط.',
    unauthorized: 'سجّل الدخول من حساب المالك.', forbidden: 'هذا الإجراء للمالك فقط.'
  };
  var data = null;
  var last = { year: 1, term: 1, type: 'theory', subject: '' };

  function appEl() { return document.getElementById('app'); }
  function onPage() { return /^#\/library(\?|$)/.test(location.hash); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function params() {
    var out = {};
    (location.hash.split('?')[1] || '').split('&').forEach(function (p) {
      var kv = p.split('=');
      if (!kv[0]) return;
      try { out[kv[0]] = decodeURIComponent(kv[1] || ''); } catch (e) { /* bad link */ }
    });
    return out;
  }
  function link(p) {
    var q = ['y', 't', 's', 'k', 'f'].filter(function (k) { return p[k] !== undefined; })
      .map(function (k) { return k + '=' + encodeURIComponent(p[k]); }).join('&');
    return '#/library' + (q ? '?' + q : '');
  }
  function sizeText(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB'; }
  function pathText(f) { return YEARS[f.year - 1] + ' · ' + TERMS[f.term - 1] + ' · ' + f.subject + ' (' + TYPES[f.type] + ')'; }

  function choices(items) {
    return '<div class="lib-grid">' + items.map(function (i) {
      return '<a class="lib-btn" href="' + esc(i.href) + '">' + esc(i.label) +
        (i.count ? '<small>' + i.count + ' ملف</small>' : '') + '</a>';
    }).join('') + '</div>';
  }
  function fileRow(f, manage, withPath) {
    var open = f.url
      ? '<a class="btn btn-outline btn-sm" target="_blank" rel="noopener" href="' + esc(f.url) + '">فتح الرابط</a>'
      : '<a class="btn btn-outline btn-sm" href="' + esc(link({ y: f.year, t: f.term, s: f.subject, k: f.type, f: f.id })) + '">فتح</a>';
    return '<div class="card lib-file"><div><strong>' + esc(f.title) + '</strong>' +
      '<span class="file-meta">' + esc(withPath ? pathText(f) : (f.url ? 'رابط خارجي' : sizeText(f.size))) + '</span></div>' +
      '<div class="row-actions">' + open +
      (manage ? '<button class="btn btn-outline btn-sm" type="button" data-lib-del="' + esc(f.id) + '">حذف</button>' : '') +
      '</div></div>';
  }

  function formHtml() {
    var opt = function (value, label, current) {
      return '<option value="' + value + '"' + (String(value) === String(current) ? ' selected' : '') + '>' + label + '</option>';
    };
    var subjects = data.files.map(function (f) { return f.subject; })
      .filter(function (s, i, all) { return all.indexOf(s) === i; });
    return '<details class="card lib-admin"' + (last.open ? ' open' : '') + '><summary>➕ إضافة محاضرة (المالك)</summary>' +
      '<form id="libForm" class="form-grid">' +
      '<label>السنة<select class="settings-input" name="year">' + YEARS.map(function (y, i) { return opt(i + 1, y, last.year); }).join('') + '</select></label>' +
      '<label>الفصل<select class="settings-input" name="term">' + TERMS.map(function (t, i) { return opt(i + 1, t, last.term); }).join('') + '</select></label>' +
      '<label>المادة<input class="settings-input" name="subject" maxlength="80" required list="libSubjects" value="' + esc(last.subject) + '"></label>' +
      '<datalist id="libSubjects">' + subjects.map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist>' +
      '<label>النوع<select class="settings-input" name="type">' + Object.keys(TYPES).map(function (k) { return opt(k, TYPES[k], last.type); }).join('') + '</select></label>' +
      '<label>اسم الملف<input class="settings-input" name="title" maxlength="150" required placeholder="مثال: داعم 2"></label>' +
      '<label>ملف PDF (حتى 8 ميغا)<input class="settings-input" name="file" type="file" accept="application/pdf"></label>' +
      '<label>أو رابط (Drive أو تيليجرام)<input class="settings-input" name="url" dir="ltr" maxlength="500" placeholder="https://"></label>' +
      '<button class="btn btn-primary" type="submit">إضافة</button><p class="file-meta" id="libMsg"></p></form></details>';
  }

  function listHtml() {
    var p = params();
    var y = Number(p.y) || 0, t = Number(p.t) || 0, s = p.s || '', k = TYPES[p.k] ? p.k : '';
    var inside = data.files.filter(function (f) {
      return (!y || f.year === y) && (!t || f.term === t) && (!s || f.subject === s) && (!k || f.type === k);
    });
    var count = function (test) { return inside.filter(test).length; };
    var crumbs = ['<a href="#/library">المكتبة</a>'];
    if (y) crumbs.push('<a href="' + link({ y: y }) + '">' + esc(YEARS[y - 1] || '') + '</a>');
    if (y && t) crumbs.push('<a href="' + link({ y: y, t: t }) + '">' + esc(TERMS[t - 1] || '') + '</a>');
    if (s) crumbs.push('<a href="' + esc(link({ y: y, t: t, s: s })) + '">' + esc(s) + '</a>');
    if (k) crumbs.push('<span>' + TYPES[k] + '</span>');

    var body;
    if (!y) {
      body = choices(YEARS.map(function (label, i) {
        return { label: label, href: link({ y: i + 1 }), count: count(function (f) { return f.year === i + 1; }) };
      }));
      var newest = data.files.slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).slice(0, 5);
      if (newest.length) body += '<h3>📢 جديد</h3>' + newest.map(function (f) { return fileRow(f, false, true); }).join('');
    } else if (!t) {
      body = choices(TERMS.map(function (label, i) {
        return { label: label, href: link({ y: y, t: i + 1 }), count: count(function (f) { return f.term === i + 1; }) };
      }));
    } else if (!s) {
      var subjects = inside.map(function (f) { return f.subject; }).filter(function (v, i, all) { return all.indexOf(v) === i; });
      body = subjects.length ? choices(subjects.map(function (name) {
        return { label: name, href: link({ y: y, t: t, s: name }), count: count(function (f) { return f.subject === name; }) };
      })) : '<p class="file-meta">لا توجد ملفات في هذا الفصل بعد.</p>';
    } else if (!k) {
      body = choices(Object.keys(TYPES).map(function (key) {
        return { label: TYPES[key], href: link({ y: y, t: t, s: s, k: key }), count: count(function (f) { return f.type === key; }) };
      }));
    } else {
      body = inside.length ? inside.map(function (f) { return fileRow(f, data.canManage, false); }).join('')
        : '<p class="file-meta">لا توجد ملفات هنا بعد.</p>';
    }
    return '<h1 class="page-title">المكتبة</h1><nav class="lib-crumbs">' + crumbs.join(' ‹ ') + '</nav>' +
      (data.canManage ? formHtml() : '') + body;
  }

  function send(url, options) {
    options.credentials = 'same-origin';
    return fetch(url, options).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || 'server');
        return j;
      });
    });
  }

  function submit(form) {
    var msg = document.getElementById('libMsg');
    var button = form.querySelector('button[type="submit"]');
    var v = function (n) { return form.elements[n].value.trim(); };
    var meta = { year: v('year'), term: v('term'), type: v('type'), subject: v('subject'), title: v('title') };
    var file = form.elements.file.files[0];
    var url = v('url');
    if (!file && !url) { msg.textContent = 'اختر ملف PDF أو الصق رابطاً.'; return; }
    if (file && file.size > MAX) { msg.textContent = ERRORS.too_large; return; }
    button.disabled = true;
    msg.textContent = 'جارِ الرفع...';
    var request = file
      ? send('/api/library/upload?' + new URLSearchParams(meta), { method: 'POST', headers: { 'content-type': 'application/pdf' }, body: file })
      : send('/api/library', { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify(Object.assign({ url: url }, meta)) });
    request.then(function () {
      // keep the choices so the next file in the same subject is quick to add
      last = { year: meta.year, term: meta.term, type: meta.type, subject: meta.subject, open: true };
      data = null;
      render();
    }).catch(function (e) {
      button.disabled = false;
      msg.textContent = ERRORS[e.message] || 'تعذر الحفظ. حاول مرة أخرى.';
    });
  }

  function bind() {
    var form = document.getElementById('libForm');
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); submit(form); });
    appEl().querySelectorAll('[data-lib-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!confirm('حذف هذا الملف؟')) return;
        send('/api/library/' + b.getAttribute('data-lib-del'), { method: 'DELETE' })
          .then(function () { data = null; render(); })
          .catch(function () { alert('تعذر الحذف.'); });
      });
    });
  }

  function download(file) {
    var parts = [];
    for (var i = 0; i < Math.ceil(file.size / CHUNK); i++) parts.push(i);
    var buffers = [];
    return parts.reduce(function (chain, i) {
      return chain.then(function () {
        return fetch('/api/library/' + file.id + '?part=' + i).then(function (r) {
          if (!r.ok) throw new Error('missing');
          return r.arrayBuffer();
        }).then(function (b) { buffers.push(b); });
      });
    }, Promise.resolve()).then(function () { return new Blob(buffers, { type: 'application/pdf' }); });
  }

  // Draws the pages inside the app, which also works in the Android app (it cannot open blob links)
  function view(file) {
    var back = link({ y: file.year, t: file.term, s: file.subject, k: file.type });
    appEl().innerHTML = '<a class="btn btn-outline btn-sm" href="' + esc(back) + '">← رجوع</a><h3>' + esc(file.title) + '</h3>' +
      '<p class="file-meta" id="libStatus">جارِ التحميل...</p><div id="libPages" class="lib-pages"></div>';
    var status = document.getElementById('libStatus');
    var pages = document.getElementById('libPages');
    var here = location.hash;
    download(file).then(function (blob) {
      if (location.hash !== here) return;
      var native = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
      if (!native) {
        var save = document.createElement('a');
        save.className = 'btn btn-primary';
        save.href = URL.createObjectURL(blob);
        save.download = file.title + '.pdf';
        save.textContent = '⬇️ حفظ على الجهاز';
        pages.before(save);
      }
      if (!window.pdfjsLib) throw new Error('viewer');
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      return blob.arrayBuffer().then(function (buf) { return window.pdfjsLib.getDocument({ data: buf }).promise; }).then(function (pdf) {
        status.textContent = pdf.numPages + ' صفحة';
        var draw = function (n) {
          if (n > pdf.numPages || location.hash !== here) return null;
          return pdf.getPage(n).then(function (page) {
            var viewport = page.getViewport({ scale: 1.4 });
            var canvas = document.createElement('canvas');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            pages.appendChild(canvas);
            return page.render({ canvasContext: canvas.getContext('2d'), viewport: viewport }).promise;
          }).then(function () { return draw(n + 1); });
        };
        return draw(1);
      });
    }).catch(function () { status.textContent = 'تعذر فتح الملف. تأكد من الاتصال وحاول مرة أخرى.'; });
  }

  function show() {
    var id = params().f;
    if (id) {
      var file = data.files.filter(function (f) { return f.id === id && !f.url; })[0];
      if (file) return view(file);
    }
    appEl().innerHTML = listHtml();
    bind();
  }

  function render() {
    // Moving between folders reuses the list; entering the library again reloads it
    if (data && location.hash.indexOf('?') !== -1) return show();
    appEl().innerHTML = '<p class="file-meta">جارِ التحميل...</p>';
    send('/api/library', { method: 'GET', cache: 'no-store' }).then(function (j) {
      data = j;
      if (onPage()) show();
    }).catch(function () {
      if (onPage()) appEl().innerHTML = '<div class="card empty"><h3>تعذر تحميل المكتبة. تأكد من الاتصال.</h3></div>';
    });
  }

  window.Library = { render: render };
})();
