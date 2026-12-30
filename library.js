// Lecture library: college → lectures or past exams → year → term → subject.
// Lectures side: subject → its lectures or its full course → lecture → file, summary, questions, video.
// Everyone can read. The server lets only the owner add or delete.
(function () {
  var CHUNK = 512 * 1024;
  var MAX = 8 * 1024 * 1024;
  // Built-in colleges, shown in groups. Colleges the owner types in appear under "أخرى".
  var COLLEGES = {
    'الكليات الهندسية': ['كلية الهندسة المعلوماتية', 'كلية الهندسة الكهربائية'],
    'الكليات الطبية': ['كلية التمريض']
  };
  var SECTIONS = { lec: '📝 المحاضرات', exam: '📅 أسئلة الدورات' };
  var ROLES = { summary: '📝 الملخص', questions: '❓ الأسئلة', video: '🎬 فيديو الشرح' };
  var LECTURE_TYPES = ['theory', 'practical', 'ta'];
  var YEARS = ['السنة الأولى', 'السنة الثانية', 'السنة الثالثة', 'السنة الرابعة', 'السنة الخامسة'];
  var TERMS = ['الفصل الأول', 'الفصل الثاني'];
  var TYPES = { theory: 'نظري', practical: 'عملي', ta: 'ملفات المعيد', exams: 'أسئلة الدورات' };
  var ERRORS = {
    not_empty: 'المادة فيها ملفات. احذف ملفاتها أولاً.',
    too_large: 'الملف أكبر من 8 ميغا. ضيفه كرابط.', not_pdf: 'الملف ليس PDF.', storage_full: 'مساحة المكتبة امتلأت. ضيف الملف كرابط.',
    unauthorized: 'سجّل الدخول من حساب المالك.', forbidden: 'هذا الإجراء للمالك فقط.'
  };
  var data = null;
  var last = { college: COLLEGES['الكليات الهندسية'][0], year: 1, term: 1, type: 'theory', subject: '' };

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
    var q = ['c', 'm', 'y', 't', 's', 'v', 'l', 'f'].filter(function (k) { return p[k] !== undefined; })
      .map(function (k) { return k + '=' + encodeURIComponent(p[k]); }).join('&');
    return '#/library' + (q ? '?' + q : '');
  }
  function sizeText(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB'; }
  function pathText(f) { return f.college + ' · ' + YEARS[f.year - 1] + ' · ' + TERMS[f.term - 1] + ' · ' + f.subject + ' (' + TYPES[f.type] + ')'; }

  function choices(items) {
    return '<div class="lib-grid">' + items.map(function (i) {
      return '<a class="lib-btn" href="' + esc(i.href) + '">' + esc(i.label) +
        (i.count ? '<small>' + i.count + ' ملف</small>' : '') + '</a>';
    }).join('') + '</div>';
  }
  // the page a file lives on: its lecture's page, or the exam folder
  function folderOf(f) {
    var exam = f.type === 'exams';
    var p = { c: f.college, m: exam ? 'exam' : 'lec', y: f.year, t: f.term, s: f.subject };
    if (!exam) { p.v = 'lec'; p.l = f.parentId || f.id; }
    return p;
  }
  function collegeGroups(extra) {
    var builtIn = [].concat.apply([], Object.keys(COLLEGES).map(function (g) { return COLLEGES[g]; }));
    var others = data.files.concat(data.subjects).map(function (f) { return f.college; }).concat(extra ? [extra] : [])
      .filter(function (c, i, all) { return builtIn.indexOf(c) === -1 && all.indexOf(c) === i; });
    var groups = Object.keys(COLLEGES).map(function (g) { return { name: g, list: COLLEGES[g] }; });
    if (others.length) groups.push({ name: 'أخرى', list: others });
    return groups;
  }
  // lectures and exam papers, without the files attached to lectures
  function mainFiles() { return data.files.filter(function (f) { return !f.parentId; }); }
  function attached(id, role) { return data.files.filter(function (f) { return f.parentId === id && f.role === role; })[0]; }
  function openBtn(f, label) {
    var href = f.url ? f.url : link(Object.assign(folderOf(f), { f: f.id }));
    return '<a class="btn btn-outline btn-sm"' + (f.url ? ' target="_blank" rel="noopener"' : '') + ' href="' + esc(href) + '">' + label + '</a>';
  }
  function attachFormHtml(id, role) {
    var video = role === 'video';
    return '<form class="form-grid lib-attach" data-parent="' + esc(id) + '" data-role="' + role + '" hidden>' +
      '<strong>' + ROLES[role] + '</strong>' +
      (video ? '' : '<label>ملف PDF (حتى 8 ميغا)<input class="settings-input" name="file" type="file" accept="application/pdf"></label>') +
      '<label>' + (video ? 'رابط الفيديو (يوتيوب)' : 'أو رابط') + '<input class="settings-input" name="url" dir="ltr" maxlength="500" placeholder="https://"></label>' +
      '<button class="btn btn-primary" type="submit">' + (video ? 'حفظ' : 'رفع') + '</button><p class="file-meta" data-msg></p></form>';
  }
  function delBtn(id, label) {
    return '<button class="btn btn-outline btn-sm" type="button" data-lib-del="' + esc(id) + '">' + label + '</button>';
  }
  function fileRow(f, manage, withPath) {
    return '<div class="card lib-file"><div><strong>' + esc(f.title) + '</strong>' +
      '<span class="file-meta">' + esc(withPath ? pathText(f) : (f.url ? 'رابط خارجي' : sizeText(f.size))) + '</span></div>' +
      '<div class="row-actions">' + (withPath && f.type !== 'exams'
        ? '<a class="btn btn-outline btn-sm" href="' + esc(link(folderOf(f))) + '">فتح</a>' : openBtn(f, 'فتح')) +
      (manage ? delBtn(f.id, 'حذف') : '') + '</div></div>';
  }
  function youtubeId(url) {
    var m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }
  // one lecture: its file, summary, questions and explanation video
  function lectureHtml(f) {
    var video = attached(f.id, 'video');
    var yt = video && youtubeId(video.url);
    var row = function (label, button) {
      return '<div class="card lib-part"><strong>' + label + '</strong>' + (button || '<span class="file-meta">لم يُضف بعد</span>') + '</div>';
    };
    var html = '<h3>' + esc(f.title) + '</h3>' + row('📄 ملف المحاضرة', openBtn(f, 'فتح'));
    ['summary', 'questions'].forEach(function (role) {
      var extra = attached(f.id, role);
      html += row(ROLES[role], extra ? openBtn(extra, 'فتح') : '');
    });
    html += yt
      ? '<div class="card"><strong>' + ROLES.video + '</strong><iframe class="lib-video" src="https://www.youtube-nocookie.com/embed/' + yt +
        '" title="' + ROLES.video + '" allow="encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>'
      : row(ROLES.video, video ? openBtn(video, 'مشاهدة') : '');
    if (!data.canManage) return html;
    var admin = '', forms = '';
    Object.keys(ROLES).forEach(function (role) {
      var extra = attached(f.id, role);
      var name = ROLES[role].slice(ROLES[role].indexOf(' ') + 1);
      admin += '<button class="btn btn-outline btn-sm" type="button" data-lib-add="' + role + '">' + (extra ? 'تغيير ' : '➕ ') + name + '</button>' +
        (extra ? delBtn(extra.id, 'حذف ' + name) : '');
      forms += attachFormHtml(f.id, role);
    });
    return html + '<div class="card lib-owner"><strong>أدوات المالك</strong><div class="row-actions">' + admin + delBtn(f.id, 'حذف المحاضرة') + '</div>' + forms + '</div>';
  }

  function subjectFormHtml(c, y, t) {
    return '<details class="card lib-admin"><summary>➕ إضافة مادة (المالك)</summary>' +
      '<form class="form-grid" data-subject-form data-college="' + esc(c) + '" data-year="' + y + '" data-term="' + t + '">' +
      '<label>اسم المادة<input class="settings-input" name="name" maxlength="80" required placeholder="مثال: البرمجة 1"></label>' +
      '<button class="btn btn-primary" type="submit">إضافة المادة</button><p class="file-meta" data-msg></p></form></details>';
  }
  function courseHtml(c, y, t, name, subject) {
    var body = subject && subject.courseId
      ? '<div class="card lib-part"><div><strong>' + esc(subject.courseTitle) + '</strong><span class="file-meta">' +
        Number(subject.coursePrice).toLocaleString('en-US') + ' ل.س</span></div><a class="btn btn-primary" href="#/products">فتح الكورس أو شراؤه</a></div>'
      : '<p class="file-meta">كورس هذه المادة لم يُضف بعد.</p>';
    if (!data.canManage) return body;
    var options = '<option value="">بدون كورس</option>' + data.courses.map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (subject && subject.courseId === p.id ? ' selected' : '') + '>' + esc(p.title) + '</option>';
    }).join('');
    return body + '<form class="card form-grid" data-subject-form data-college="' + esc(c) + '" data-year="' + y + '" data-term="' + t +
      '" data-name="' + esc(name) + '"><label>كورس المادة (من المنتجات، نوعه "كورس")<select class="settings-input" name="courseId">' + options +
      '</select></label><button class="btn btn-primary" type="submit">حفظ</button><p class="file-meta" data-msg></p></form>';
  }

  function formHtml(at) {
    var pre = Object.assign({ open: last.open }, at);
    var opt = function (value, label, current) {
      return '<option value="' + value + '"' + (String(value) === String(current) ? ' selected' : '') + '>' + label + '</option>';
    };
    var subjects = data.subjects.map(function (x) { return x.name; }).concat(data.files.map(function (f) { return f.subject; }))
      .filter(function (s, i, all) { return all.indexOf(s) === i; });
    return '<details class="card lib-admin"' + (pre.open ? ' open' : '') + '><summary>➕ إضافة محاضرة (المالك)</summary>' +
      '<form id="libForm" class="form-grid">' +
      '<label>الكلية<select class="settings-input" name="college">' +
      collegeGroups(pre.college).map(function (g) {
        return '<optgroup label="' + esc(g.name) + '">' + g.list.map(function (c) { return opt(esc(c), esc(c), esc(pre.college)); }).join('') + '</optgroup>';
      }).join('') + '<option value="__new">➕ كلية جديدة</option></select></label>' +
      '<label id="libNewCollege" hidden>اسم الكلية الجديدة<input class="settings-input" name="newCollege" maxlength="80"></label>' +
      '<label>السنة<select class="settings-input" name="year">' + YEARS.map(function (y, i) { return opt(i + 1, y, pre.year); }).join('') + '</select></label>' +
      '<label>الفصل<select class="settings-input" name="term">' + TERMS.map(function (t, i) { return opt(i + 1, t, pre.term); }).join('') + '</select></label>' +
      '<label>المادة<input class="settings-input" name="subject" maxlength="80" required list="libSubjects" value="' + esc(pre.subject) + '"></label>' +
      '<datalist id="libSubjects">' + subjects.map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist>' +
      '<label>النوع<select class="settings-input" name="type">' + Object.keys(TYPES).map(function (k) { return opt(k, TYPES[k], pre.type); }).join('') + '</select></label>' +
      '<label>اسم الملف<input class="settings-input" name="title" maxlength="150" required placeholder="مثال: داعم 2"></label>' +
      '<label>ملف PDF (حتى 8 ميغا)<input class="settings-input" name="file" type="file" accept="application/pdf"></label>' +
      '<label>أو رابط (Drive أو تيليجرام)<input class="settings-input" name="url" dir="ltr" maxlength="500" placeholder="https://"></label>' +
      '<button class="btn btn-primary" type="submit">إضافة</button><p class="file-meta" id="libMsg"></p></form></details>';
  }

  function listHtml() {
    var p = params();
    var c = p.c || '', m = SECTIONS[p.m] ? p.m : '';
    var y = Number(p.y) || 0, t = Number(p.t) || 0, sub = p.s || '';
    var view = m === 'lec' && (p.v === 'lec' || p.v === 'course') ? p.v : '';
    var lecture = view === 'lec' && p.l ? mainFiles().filter(function (f) { return f.id === p.l; })[0] : null;
    var inside = mainFiles().filter(function (f) {
      return (!c || f.college === c) && (!m || (f.type === 'exams') === (m === 'exam')) &&
        (!y || f.year === y) && (!t || f.term === t) && (!sub || f.subject === sub);
    });
    var count = function (test) { return inside.filter(test).length; };
    var VIEWS = { lec: '📚 محاضرات المادة', course: '🎓 كورس المادة' };
    // the chosen steps so far, used for the breadcrumbs and the back button
    var steps = [{ label: 'الكليات', at: {} }];
    var at = {};
    [['c', c, c], ['m', m, SECTIONS[m]], ['y', y, YEARS[y - 1]], ['t', t, TERMS[t - 1]], ['s', sub, sub],
      ['v', view, VIEWS[view]], ['l', lecture && lecture.id, lecture && lecture.title]]
      .forEach(function (step) {
        if (!step[1]) return;
        at = Object.assign({}, at);
        at[step[0]] = step[1];
        steps.push({ label: step[2] || '', at: at });
      });
    var crumbs = steps.map(function (step) { return '<a href="' + esc(link(step.at)) + '">' + esc(step.label) + '</a>'; });
    var backBtn = '<a class="btn btn-outline lib-back" href="' + esc(steps.length > 1 ? link(steps[steps.length - 2].at) : '#/') + '">→ رجوع</a>';
    var go = function (extra) { return link(Object.assign({}, at, extra)); };
    var subjectRow = data.subjects.filter(function (x) { return x.college === c && x.year === y && x.term === t && x.name === sub; })[0];
    var owner = '';

    var body;
    if (!c) {
      body = '<input class="settings-input lib-search" id="libSearch" type="search" placeholder="🔍 ابحث عن كليتك">' +
        collegeGroups().map(function (g) {
          return '<div class="lib-group"><h3>' + esc(g.name) + '</h3>' + g.list.map(function (name) {
            var n = count(function (f) { return f.college === name; });
            return '<a class="lib-option" data-name="' + esc(name) + '" href="' + esc(link({ c: name })) + '"><span>' + esc(name) + '</span>' +
              (n ? '<small>' + n + ' ملف</small>' : '') + '</a>';
          }).join('') + '</div>';
        }).join('') + '<p class="file-meta" id="libNone" hidden>لا توجد كلية بهذا الاسم.</p>';
    } else if (!m) {
      body = choices(Object.keys(SECTIONS).map(function (key) {
        return { label: SECTIONS[key], href: go({ m: key }), count: count(function (f) { return (f.type === 'exams') === (key === 'exam'); }) };
      }));
      var newest = inside.slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).slice(0, 5);
      if (newest.length) body += '<h3>📢 جديد</h3>' + newest.map(function (f) { return fileRow(f, false, true); }).join('');
    } else if (!y) {
      body = choices(YEARS.map(function (label, i) {
        return { label: label, href: go({ y: i + 1 }), count: count(function (f) { return f.year === i + 1; }) };
      }));
    } else if (!t) {
      body = choices(TERMS.map(function (label, i) {
        return { label: label, href: go({ t: i + 1 }), count: count(function (f) { return f.term === i + 1; }) };
      }));
    } else if (!sub) {
      // subjects the owner added, plus any that already have files
      var names = data.subjects.filter(function (x) { return x.college === c && x.year === y && x.term === t; })
        .map(function (x) { return x.name; })
        .concat(inside.map(function (f) { return f.subject; }))
        .filter(function (v, i, all) { return all.indexOf(v) === i; });
      body = names.length ? choices(names.map(function (name) {
        return { label: name, href: go({ s: name }), count: count(function (f) { return f.subject === name; }) };
      })) : '<p class="file-meta">لا توجد مواد في هذا الفصل بعد.</p>';
      if (data.canManage) owner = subjectFormHtml(c, y, t);
    } else if (m === 'exam') {
      body = inside.length ? inside.map(function (f) { return fileRow(f, data.canManage, false); }).join('')
        : '<p class="file-meta">لا توجد ملفات هنا بعد.</p>';
      if (data.canManage) owner = formHtml({ college: c, year: y, term: t, subject: sub, type: 'exams' });
    } else if (!view) {
      body = choices(Object.keys(VIEWS).map(function (key) {
        return { label: VIEWS[key], href: go({ v: key }), count: key === 'lec' ? inside.length : 0 };
      }));
      if (data.canManage && !inside.length && subjectRow) {
        body += '<button class="btn btn-outline btn-sm" type="button" data-subject-del="' + esc(subjectRow.id) + '">حذف المادة</button>';
      }
    } else if (view === 'course') {
      body = courseHtml(c, y, t, sub, subjectRow);
    } else if (lecture) {
      body = lectureHtml(lecture);
    } else {
      body = '';
      LECTURE_TYPES.forEach(function (type) {
        var list = inside.filter(function (f) { return f.type === type; });
        if (!list.length) return;
        body += '<h3>' + TYPES[type] + '</h3>' + choices(list.map(function (f) { return { label: f.title, href: go({ l: f.id }) }; }));
      });
      if (!body) body = '<p class="file-meta">لا توجد محاضرات بعد.</p>';
      if (data.canManage) owner = formHtml({ college: c, year: y, term: t, subject: sub, type: last.type === 'exams' ? 'theory' : last.type });
    }
    return '<h1 class="page-title">المحاضرات</h1>' + backBtn +
      '<nav class="lib-crumbs">' + crumbs.join(' ‹ ') + '</nav>' + owner + body;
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

  // sends a PDF, or a link when there is no file
  function save(meta, form, msg, done) {
    var button = form.querySelector('button[type="submit"]');
    var file = form.elements.file && form.elements.file.files[0];
    var url = form.elements.url.value.trim();
    if (!file && !url) { msg.textContent = form.elements.file ? 'اختر ملف PDF أو الصق رابطاً.' : 'الصق رابط الفيديو.'; return; }
    if (file && file.size > MAX) { msg.textContent = ERRORS.too_large; return; }
    button.disabled = true;
    msg.textContent = 'جارِ الرفع...';
    var request = file
      ? send('/api/library/upload?' + new URLSearchParams(meta), { method: 'POST', headers: { 'content-type': 'application/pdf' }, body: file })
      : send('/api/library', { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify(Object.assign({ url: url }, meta)) });
    request.then(function () {
      done();
      data = null;
      render();
    }).catch(function (e) {
      button.disabled = false;
      msg.textContent = ERRORS[e.message] || 'تعذر الحفظ. حاول مرة أخرى.';
    });
  }

  function submit(form) {
    var msg = document.getElementById('libMsg');
    var v = function (n) { return form.elements[n].value.trim(); };
    var meta = { college: v('college') === '__new' ? v('newCollege') : v('college'), year: v('year'), term: v('term'), type: v('type'), subject: v('subject'), title: v('title') };
    if (!meta.college) { msg.textContent = 'اكتب اسم الكلية.'; return; }
    save(meta, form, msg, function () {
      // keep the choices so the next file in the same subject is quick to add
      last = { college: meta.college, year: meta.year, term: meta.term, type: meta.type, subject: meta.subject, open: true };
    });
  }

  function bind() {
    var search = document.getElementById('libSearch');
    if (search) search.addEventListener('input', function () {
      // ignore hamza forms and the taa marbuta when matching
      var plain = function (x) { return x.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').trim(); };
      var q = plain(search.value), found = 0;
      appEl().querySelectorAll('.lib-group').forEach(function (group) {
        var shown = 0;
        group.querySelectorAll('.lib-option').forEach(function (a) {
          a.hidden = plain(a.getAttribute('data-name')).indexOf(q) === -1;
          if (!a.hidden) shown++;
        });
        group.hidden = !shown;
        found += shown;
      });
      document.getElementById('libNone').hidden = !!found;
    });
    var form = document.getElementById('libForm');
    if (form) form.elements.college.addEventListener('change', function () {
      document.getElementById('libNewCollege').hidden = form.elements.college.value !== '__new';
    });
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); submit(form); });
    appEl().querySelectorAll('[data-lib-add]').forEach(function (b) {
      b.addEventListener('click', function () {
        var target = b.closest('.lib-owner').querySelector('.lib-attach[data-role="' + b.getAttribute('data-lib-add') + '"]');
        target.hidden = !target.hidden;
      });
    });
    appEl().querySelectorAll('.lib-attach').forEach(function (f) {
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        save({ parent: f.getAttribute('data-parent'), role: f.getAttribute('data-role') }, f, f.querySelector('[data-msg]'), function () {});
      });
    });
    appEl().querySelectorAll('[data-subject-form]').forEach(function (f) {
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var course = f.elements.courseId;
        var existing = data.subjects.filter(function (x) {
          return x.college === f.dataset.college && String(x.year) === f.dataset.year && String(x.term) === f.dataset.term &&
            x.name === (f.dataset.name || f.elements.name.value.trim());
        })[0];
        send('/api/library/subjects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
          college: f.dataset.college, year: f.dataset.year, term: f.dataset.term,
          name: f.dataset.name || f.elements.name.value,
          courseId: course ? course.value : ((existing && existing.courseId) || '') }) })
          .then(function () { data = null; render(); })
          .catch(function (err) { f.querySelector('[data-msg]').textContent = ERRORS[err.message] || 'تعذر الحفظ. حاول مرة أخرى.'; });
      });
    });
    appEl().querySelectorAll('[data-subject-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!confirm('حذف هذه المادة؟')) return;
        var back = appEl().querySelector('.lib-back').getAttribute('href');
        send('/api/library/subjects?id=' + b.getAttribute('data-subject-del'), { method: 'DELETE' })
          .then(function () { data = null; location.hash = back; })
          .catch(function (err) { alert(ERRORS[err.message] || 'تعذر الحذف.'); });
      });
    });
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
    var back = link(folderOf(file));
    appEl().innerHTML = '<a class="btn btn-outline btn-sm" href="' + esc(back) + '">→ رجوع</a><h3>' + esc((file.role ? ROLES[file.role] + ' — ' : '') + file.title) + '</h3>' +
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
