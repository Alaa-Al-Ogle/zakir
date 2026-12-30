(function () {
    var Store = window.Store;
    var I18n = window.I18n;
    var t = I18n.t;

    // ترجمة إضافية خاصة بالـ PDF
    var pdfDict = {
        ar: {
            add_file: 'إضافة ملف PDF',
            open_file: 'فتح',
            no_files: 'لا توجد ملفات بعد.',
            page: 'صفحة',
            of: 'من',
            prev_page: 'السابق',
            next_page: 'التالي',
            pdf_hint: 'اختر ملف PDF من جهازك (يتم حفظه في المتصفح).',
            pdf_load_error: 'تعذر فتح الملف. تأكد من أنه PDF صالح.',
            pdf_loading: 'جاري التحميل...',
            pdf_back: 'رجوع للمواد',
            pdf_save_error: 'تعذر حفظ الملف. قد تكون مساحة التخزين ممتلئة.',
            tab_pdf: 'ملفات PDF', tab_videos: 'فيديوهات', add_video: 'إضافة فيديو', add_link: 'إضافة رابط',
            no_videos: 'لا توجد فيديوهات بعد.', play: 'تشغيل', open_link: 'فتح الرابط',
            link_title: 'عنوان الفيديو', link_url: 'رابط الفيديو', invalid_url: 'الرابط غير صالح. استخدم http أو https.',
            video_save_error: 'تعذر حفظ الفيديو. قد تكون مساحة التخزين ممتلئة.', attachments: 'المرفقات',
            att_from_device: 'إرفاق من الجهاز', att_camera: 'تصوير', close: 'إغلاق', file_missing: 'تعذر فتح الملف.'
        },
        en: {
            add_file: 'Add PDF file',
            open_file: 'Open',
            no_files: 'No files yet.',
            page: 'Page',
            of: 'of',
            prev_page: 'Previous',
            next_page: 'Next',
            pdf_hint: 'Choose a PDF file from your device (it will be saved in the browser).',
            pdf_load_error: 'Could not open the file. Make sure it is a valid PDF.',
            pdf_loading: 'Loading...',
            pdf_back: 'Back to subjects',
            pdf_save_error: 'Could not save the file. Storage may be full.',
            tab_pdf: 'PDF files', tab_videos: 'Videos', add_video: 'Add video', add_link: 'Add link',
            no_videos: 'No videos yet.', play: 'Play', open_link: 'Open link',
            link_title: 'Video title', link_url: 'Video URL', invalid_url: 'Invalid link. Use http or https.',
            video_save_error: 'Could not save the video. Storage may be full.', attachments: 'Attachments',
            att_from_device: 'Attach from device', att_camera: 'Camera', close: 'Close', file_missing: 'Could not open the file.'
        }
    };
    function tp(key) {
        var lang = I18n.getLang();
        return (pdfDict[lang] && pdfDict[lang][key]) || key;
    }

    // عرض مدخلات المستخدم كنص عادي وليس HTML
    function esc(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    Store.ensureSeed();
    var settings = Store.getSettings();
    I18n.setLang(settings.lang);
    applyTheme(settings.theme);

    function applyTheme(mode) {
        var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        var actual = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;
        document.documentElement.setAttribute('data-theme', actual);
    }

    var sideNav = document.getElementById('sideNav');
    var navOverlay = document.getElementById('navOverlay');
    var menuBtn = document.getElementById('menuBtn');

    function toggleNav(open) {
        var isOpen = open === undefined ? !sideNav.classList.contains('open') : open;
        sideNav.classList.toggle('open', isOpen);
        navOverlay.classList.toggle('show', isOpen);
    }

    if (menuBtn) menuBtn.addEventListener('click', function () { toggleNav(); });
    if (navOverlay) navOverlay.addEventListener('click', function () { toggleNav(false); });
    if (sideNav) {
        sideNav.addEventListener('click', function (e) {
            if (e.target.tagName === 'A') toggleNav(false);
        });
    }

    var routes = {
        '': renderHome,
        'subjects': renderSubjects,
        'tasks': renderTasks,
        'exams': renderExams,
        'notes': renderNotes,
        'planner': renderPlanner,
        'timer': renderTimer,
        'stats': renderStats,
        'settings': renderSettings,
        'pdf': renderPdfViewer,
        'privacy': renderPrivacy,
        'week': function () { if (window.Features) Features.renderWeek(); },
        'search': function () { if (window.Features) Features.renderSearch(); },
        'cards': function () { if (window.Features) Features.renderCards(); },
        'shared': function () { if (window.Features) Features.renderShared(); },
        'products': function () { if (window.Products) Products.render(); },
        'library': function () { if (window.Library) Library.render(); }
    };

    function route() {
        var hash = location.hash.replace(/^#\/?/, '');
        hash = hash.split('?')[0];
        var fn = routes[hash] || renderHome;
        fn();
        updateActiveNav(hash);
    }

    function updateActiveNav(hash) {
        document.querySelectorAll('.side-nav a').forEach(function (a) {
            var target = a.getAttribute('href').replace(/^#\/?/, '');
            a.classList.toggle('active', target === hash);
        });
    }

    window.addEventListener('hashchange', route);

    // ===== HOME =====
    function renderHome() {
        var app = document.getElementById('app');
        if (!app) return;

        var s = Store.getSettings();
        var today = Store.toISODate(Store.getToday());
        var sessions = Store.get('sessions', []).filter(function (x) { return !x.planned; });
        var todaySessions = sessions.filter(function (x) { return x.date === today; });
        var minutesToday = todaySessions.reduce(function (sum, x) { return sum + (x.minutes || 0); }, 0);
        var tasks = Store.get('tasks', []);
        var doneToday = tasks.filter(function (x) { return x.done && x.doneAt === today; }).length;
        var exams = Store.get('exams', []);
        var upcoming = exams.filter(function (e) { return e.date >= today; }).sort(function (a, b) { return a.date.localeCompare(b.date); });
        var nextExam = upcoming[0];

        var hour = new Date().getHours();
        var greetKey = hour < 12 ? 'good_morning' : hour < 18 ? 'good_afternoon' : 'good_evening';

        var examLine = nextExam
            ? '<strong>' + esc(nextExam.title) + '</strong> — ' + Store.formatDate(nextExam.date, s.lang)
            : t('no_upcoming_exams'); app.innerHTML =
                '<h1 class="page-title">' + t(greetKey) + ', ' + esc(s.name) + '</h1>' +
                summaryHtml(s, minutesToday, calcStreak(sessions)) +
                (window.Features ? Features.homeBanner() : '') +
                '<div class="card">' +
                '<h2>' + t('daily_moment') + '</h2>' +
                '<p>' + getQuote() + '</p>' +
                '<a href="#/timer" class="btn btn-primary btn-block">' + t('start_focus') + '</a>' +
                '<hr />' +
                '</div>' +
                '<div class="card">' +
                '<h3>' + t('tasks_completed') + '</h3>' +
                '<p>' + (doneToday > 0 ? '<strong>' + Store.formatNumber(doneToday, s.numberStyle) + '</strong>' : t('no_tasks_yet')) + '</p>' +
                '</div>' +
                '<div class="card">' +
                '<h3>' + t('upcoming_exams') + '</h3>' +
                '<p>' + examLine + '</p>' +
                '</div>';
    }

    // الأيام المتتالية: لا تنقطع السلسلة قبل انتهاء اليوم
    function calcStreak(sessions) {
        var dates = {};
        sessions.forEach(function (x) { if (x.date) dates[x.date] = true; });
        var d = Store.getToday();
        if (!dates[Store.toISODate(d)]) d.setDate(d.getDate() - 1);
        var streak = 0;
        while (dates[Store.toISODate(d)]) { streak++; d.setDate(d.getDate() - 1); }
        return streak;
    }

    function summaryHtml(s, minutes, streak) {
        var n = function (v) { return Store.formatNumber(v, s.numberStyle); };
        var goal = s.dailyGoal || 0;
        var html = '<div class="home-summary-grid">' +
            '<div class="home-summary-box"><div class="lbl">' + t('day_streak') + '</div><div class="val">' + n(streak) + '</div></div>' +
            '<div class="home-summary-box"><div class="lbl">' + t('study_time_today') + '</div><div class="val">' + n(minutes) + ' ' + t('minutes') + '</div></div>' +
            '</div>';
        if (goal > 0) {
            html += '<div class="card goal-progress"><div class="goal-progress-label"><span>' + t('daily_goal') + '</span><span>' +
                n(minutes) + ' / ' + n(goal) + ' ' + t('minutes') + '</span></div><div class="goal-progress-bar"><div class="goal-progress-fill" style="width:' +
                Math.min(100, Math.round(minutes / goal * 100)) + '%"></div></div></div>';
        }
        return html;
    }

    function getQuote() {
        var ar = [
            'ذاكر بهدوء، واثق الخطى.',
            'خطوة صغيرة كل يوم تصنع فرقاً كبيراً.',
            'نجاحك يبدأ بجلسة تركيز واحدة.'
        ];
        var en = [
            'Study with care; grow with confidence.',
            'Small steps every day build big results.',
            'Your success starts with one focus session.'
        ];
        var arr = I18n.getLang() === 'ar' ? ar : en;
        return arr[new Date().getDate() % arr.length];
    }

    // ===== SUBJECTS + FILES + VIDEOS =====
    var subjectTab = {};
    function noop() {}

    function isSafeUrl(value) {
        try { var u = new URL(value); return u.protocol === 'https:' || u.protocol === 'http:'; }
        catch (e) { return false; }
    }

    function pdfListHtml(sub, files) {
        var s = Store.getSettings();
        var subFiles = files.filter(function (f) { return f.subjectId === sub.id; });
        if (subFiles.length === 0) return '<div class="file-meta">' + tp('no_files') + '</div>';
        return subFiles.map(function (f) {
            return '<div class="file-row">' +
                '<span class="file-name" data-open-pdf="' + f.id + '">' + esc(f.name) + '</span>' +
                '<span class="file-meta">' + tp('page') + ' ' + Store.formatNumber(f.lastPage || 1, s.numberStyle) + ' / ' + Store.formatNumber(f.totalPages || '—', s.numberStyle) + '</span>' +
                '</div>';
        }).join('');
    }

    function videoListHtml(sub, videos) {
        var list = videos.filter(function (v) { return v.subjectId === sub.id; });
        if (list.length === 0) return '<div class="file-meta">' + tp('no_videos') + '</div>';
        return list.map(function (v) {
            var action = v.kind === 'link'
                ? '<button class="btn btn-outline btn-sm" data-open-link="' + v.id + '">' + tp('open_link') + '</button>'
                : '<button class="btn btn-outline btn-sm" data-play-video="' + v.id + '">' + tp('play') + '</button>';
            return '<div class="file-row"><span class="file-name">' + esc(v.name) + '</span>' + action +
                '<button class="btn btn-outline btn-sm" data-del-video="' + v.id + '">' + t('delete') + '</button></div>';
        }).join('');
    }

    // Subject tabs. Related tabs go in a group: the group button opens its own row of tabs.
    // To add a tab, add an entry here; to group tabs, put them under a {group, children} entry.
    var groupOpen = {};
    function subjectTabsConfig() {
        return [
            { key: 'pdf', label: tp('tab_pdf') },
            { key: 'videos', label: tp('tab_videos') }
            // مثال لمجموعة: { group: 'المراجعة', children: [ { key: 'cards', label: '...' }, ... ] }
        ];
    }
    function tabBarHtml(subId, active) {
        var cfg = subjectTabsConfig();
        var top = '';
        var sub = '';
        cfg.forEach(function (item) {
            if (item.group) {
                var gk = subId + ':' + item.group;
                var inside = item.children.some(function (c) { return c.key === active; });
                var open = groupOpen[gk] || inside;
                top += '<button class="tab-btn' + (inside ? ' active' : '') + '" data-tgroup="' + esc(gk) + '">' +
                    esc(item.group) + ' ' + (open ? '▴' : '▾') + '</button>';
                if (open) {
                    sub += '<div class="tabs-bar tabs-sub">' + item.children.map(function (c) {
                        return '<button class="tab-btn' + (c.key === active ? ' active' : '') + '" data-stab-sub="' + subId + '" data-tab="' + c.key + '">' + esc(c.label) + '</button>';
                    }).join('') + '</div>';
                }
            } else {
                top += '<button class="tab-btn' + (item.key === active ? ' active' : '') + '" data-stab-sub="' + subId + '" data-tab="' + item.key + '">' + esc(item.label) + '</button>';
            }
        });
        return '<div class="tabs-bar">' + top + '</div>' + sub;
    }

    function renderSubjects() {
        var app = document.getElementById('app');
        var subjects = Store.get('subjects', []);
        var files = Store.get('files', []);
        var videos = Store.get('videos', []);

        var listHtml = subjects.length === 0
            ? '<div class="card empty"><h3>' + t('no_subjects') + '</h3><p>' + t('no_subjects_hint') + '</p></div>'
            : subjects.map(function (sub) {
                var tab = subjectTab[sub.id] || 'pdf';
                var body = tab === 'videos' ? videoListHtml(sub, videos) : pdfListHtml(sub, files);
                var actions = tab === 'pdf'
                    ? '<button class="btn btn-outline btn-sm" data-add-file="' + sub.id + '">+ ' + tp('add_file') + '</button>'
                    : '<button class="btn btn-outline btn-sm" data-add-video="' + sub.id + '">+ ' + tp('add_video') + '</button>' +
                      '<button class="btn btn-outline btn-sm" data-add-link="' + sub.id + '">+ ' + tp('add_link') + '</button>';
                return '<div class="card subject-item" style="border-inline-start: 6px solid ' + esc(sub.color) + '">' +
                    '<div class="row-between">' +
                    '<h3>' + esc(sub.name) + '</h3>' +
                    '<button class="btn btn-outline btn-sm" data-del-subject="' + sub.id + '">' + t('delete') + '</button>' +
                    '</div>' +
                    tabBarHtml(sub.id, tab) +
                    '<div class="subject-actions">' + actions + '</div>' +
                    '<div class="subject-files">' + body + '</div>' +
                    '</div>';
            }).join('');

        app.innerHTML =
            '<div class="page-head">' +
            '<h1 class="page-title">' + t('nav_subjects') + '</h1>' +
            '<button class="btn btn-primary" id="addSubjectBtn">+ ' + t('add_subject') + '</button>' +
            '</div>' + listHtml;

        document.getElementById('addSubjectBtn').addEventListener('click', openSubjectModal);

        app.querySelectorAll('[data-stab-sub]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                subjectTab[btn.getAttribute('data-stab-sub')] = btn.getAttribute('data-tab');
                renderSubjects();
            });
        });
        app.querySelectorAll('[data-tgroup]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var k = btn.getAttribute('data-tgroup');
                groupOpen[k] = !groupOpen[k];
                renderSubjects();
            });
        });

        app.querySelectorAll('[data-del-subject]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-del-subject');
                Store.set('subjects', Store.get('subjects', []).filter(function (x) { return x.id !== id; }));
                Store.get('files', []).forEach(function (f) { if (f.subjectId === id) deleteFileData(f.id).catch(noop); });
                Store.get('videos', []).forEach(function (v) { if (v.subjectId === id && v.kind === 'file') deleteFileData(v.id).catch(noop); });
                Store.set('files', Store.get('files', []).filter(function (f) { return f.subjectId !== id; }));
                Store.set('videos', Store.get('videos', []).filter(function (v) { return v.subjectId !== id; }));
                renderSubjects();
            });
        });
        app.querySelectorAll('[data-add-file]').forEach(function (btn) {
            btn.addEventListener('click', function () { openFilePicker(btn.getAttribute('data-add-file')); });
        });
        app.querySelectorAll('[data-open-pdf]').forEach(function (el) {
            el.addEventListener('click', function () { location.hash = '#/pdf?id=' + el.getAttribute('data-open-pdf'); });
        });
        app.querySelectorAll('[data-add-video]').forEach(function (btn) {
            btn.addEventListener('click', function () { openVideoPicker(btn.getAttribute('data-add-video')); });
        });
        app.querySelectorAll('[data-add-link]').forEach(function (btn) {
            btn.addEventListener('click', function () { openLinkModal(btn.getAttribute('data-add-link')); });
        });
        app.querySelectorAll('[data-play-video]').forEach(function (btn) {
            btn.addEventListener('click', function () { playVideo(btn.getAttribute('data-play-video')); });
        });
        app.querySelectorAll('[data-open-link]').forEach(function (btn) {
            btn.addEventListener('click', function () { openExternal(btn.getAttribute('data-open-link')); });
        });
        app.querySelectorAll('[data-del-video]').forEach(function (btn) {
            btn.addEventListener('click', function () { deleteVideo(btn.getAttribute('data-del-video')); });
        });
    }

    function findVideo(id) {
        return Store.get('videos', []).filter(function (v) { return v.id === id; })[0];
    }

    function openVideoPicker(subjectId) {
        var input = document.createElement('input');
        input.type = 'file';
        input.accept = 'video/*';
        input.onchange = function () {
            var file = input.files[0];
            if (!file) return;
            var id = 'v_' + Date.now() + Math.random().toString(36).slice(2, 7);
            putFileData(id, file).then(function () {
                var list = Store.get('videos', []);
                list.push({ id: id, subjectId: subjectId, name: file.name, kind: 'file' });
                Store.set('videos', list);
                subjectTab[subjectId] = 'videos';
                renderSubjects();
            }).catch(function () { alert(tp('video_save_error')); });
        };
        input.click();
    }

    function openLinkModal(subjectId) {
        var overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML =
            '<div class="modal">' +
            '<h3>' + tp('add_link') + '</h3>' +
            '<label>' + tp('link_title') + '</label>' +
            '<input id="linkTitle" type="text">' +
            '<label>' + tp('link_url') + '</label>' +
            '<input id="linkUrl" type="url" dir="ltr" placeholder="https://">' +
            '<div class="modal-actions">' +
            '<button class="btn btn-outline" id="cancelBtn">' + t('cancel') + '</button>' +
            '<button class="btn btn-primary" id="saveBtn">' + t('save') + '</button>' +
            '</div></div>';
        document.body.appendChild(overlay);
        overlay.querySelector('#cancelBtn').addEventListener('click', function () { overlay.remove(); });
        overlay.querySelector('#saveBtn').addEventListener('click', function () {
            var raw = overlay.querySelector('#linkUrl').value.trim();
            if (!isSafeUrl(raw)) { alert(tp('invalid_url')); return; }
            var url = new URL(raw).href;
            var title = overlay.querySelector('#linkTitle').value.trim() || new URL(url).hostname;
            var list = Store.get('videos', []);
            list.push({ id: 'v_' + Date.now() + Math.random().toString(36).slice(2, 7), subjectId: subjectId, name: title, kind: 'link', url: url });
            Store.set('videos', list);
            overlay.remove();
            subjectTab[subjectId] = 'videos';
            renderSubjects();
        });
    }

    function openExternal(id) {
        var v = findVideo(id);
        if (v && isSafeUrl(v.url)) window.open(v.url, '_blank', 'noopener,noreferrer');
    }

    function playVideo(id) {
        var v = findVideo(id);
        if (!v) return;
        getFileData(v.id).then(function (blob) {
            if (!blob) { alert(tp('file_missing')); return; }
            showMedia('video', blob, v.name);
        }).catch(function () { alert(tp('file_missing')); });
    }

    function deleteVideo(id) {
        var v = findVideo(id);
        if (!v) return;
        if (v.kind === 'file') deleteFileData(v.id).catch(noop);
        Store.set('videos', Store.get('videos', []).filter(function (x) { return x.id !== id; }));
        renderSubjects();
    }

    function openSubjectModal() {
        var overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML =
            '<div class="modal">' +
            '<h3>' + t('add_subject') + '</h3>' +
            '<label>' + t('subject_name') + '</label>' +
            '<input id="subName" type="text">' +
            '<label>' + t('subject_color') + '</label>' +
            '<input id="subColor" type="color" value="#1b6b3a">' +
            '<div class="modal-actions">' +
            '<button class="btn btn-outline" id="cancelBtn">' + t('cancel') + '</button>' +
            '<button class="btn btn-primary" id="saveBtn">' + t('save') + '</button>' +
            '</div>' +
            '</div>';
        document.body.appendChild(overlay);
        overlay.querySelector('#cancelBtn').addEventListener('click', function () { overlay.remove(); });
        overlay.querySelector('#saveBtn').addEventListener('click', function () {
            var name = overlay.querySelector('#subName').value.trim();
            if (!name) return;
            var list = Store.get('subjects', []);
            list.push({ id: 's_' + Date.now(), name: name, color: overlay.querySelector('#subColor').value });
            Store.set('subjects', list);
            overlay.remove();
            renderSubjects();
        });
    }

    // ملفات PDF تُحفظ في IndexedDB لأن مساحة localStorage صغيرة
    function fileDb(mode, action) {
        return new Promise(function (resolve, reject) {
            var open = indexedDB.open('zakir-files', 1);
            open.onupgradeneeded = function () { open.result.createObjectStore('files'); };
            open.onerror = function () { reject(open.error); };
            open.onsuccess = function () {
                var db = open.result;
                var tx = db.transaction('files', mode);
                var req = action(tx.objectStore('files'));
                tx.oncomplete = function () { db.close(); resolve(req.result); };
                tx.onerror = tx.onabort = function () { db.close(); reject(tx.error); };
            };
        });
    }

    function putFileData(id, blob) { return fileDb('readwrite', function (st) { return st.put(blob, id); }); }
    function getFileData(id) { return fileDb('readonly', function (st) { return st.get(id); }); }
    function deleteFileData(id) { return fileDb('readwrite', function (st) { return st.delete(id); }); }

    // نقل الملفات القديمة؛ لا تُحذف النسخة القديمة إلا بعد نجاح الحفظ
    function migrateFiles() {
        Store.get('files', []).filter(function (f) { return f.dataUrl; }).forEach(function (f) {
            fetch(f.dataUrl).then(function (r) { return r.blob(); })
                .then(function (blob) { return putFileData(f.id, blob); })
                .then(function () {
                    var files = Store.get('files', []);
                    files.forEach(function (x) { if (x.id === f.id) delete x.dataUrl; });
                    Store.set('files', files);
                })
                .catch(console.error);
        });
    }

    function openFilePicker(subjectId) {
        var input = document.createElement('input');
        input.type = 'file';
        input.accept = 'application/pdf';
        input.onchange = function () {
            var file = input.files[0];
            if (!file) return;
            var id = 'f_' + Date.now();
            putFileData(id, file).then(function () {
                var files = Store.get('files', []);
                files.push({ id: id, subjectId: subjectId, name: file.name, lastPage: 1, totalPages: null });
                Store.set('files', files);
                if (location.hash === '#/subjects') renderSubjects();
            }).catch(function () {
                alert(tp('pdf_save_error'));
            });
        };
        input.click();
    }

    // ===== PDF VIEWER =====
    var pdfState = { doc: null, page: 1, total: 0, fileId: null };

    function renderPdfViewer() {
        var app = document.getElementById('app');
        var query = location.hash.split('?')[1] || '';
        var params = {};
        query.split('&').forEach(function (pair) {
            var kv = pair.split('=');
            if (kv[0]) params[kv[0]] = decodeURIComponent(kv[1] || '');
        });
        var fileId = params.id;
        var files = Store.get('files', []);
        var file = files.filter(function (f) { return f.id === fileId; })[0];
        if (!file) {
            app.innerHTML = '<div class="card empty"><h3>' + tp('pdf_load_error') + '</h3></div>';
            return;
        }

        app.innerHTML =
            '<button class="btn btn-outline pdf-back-btn" id="pdfBackBtn">← ' + tp('pdf_back') + '</button>' +
            '<div class="pdf-viewer">' +
            '<div class="pdf-toolbar">' +
            '<div class="pdf-title">' + esc(file.name) + '</div>' +
            (window.Features ? Features.bookmarkButton() : '') +
            '<div class="pdf-controls">' +
            '<button class="btn btn-outline btn-sm" id="prevPageBtn">' + tp('prev_page') + '</button>' +
            '<span class="pdf-page-indicator" id="pageIndicator">' + tp('pdf_loading') + '</span>' +
            '<button class="btn btn-outline btn-sm" id="nextPageBtn">' + tp('next_page') + '</button>' +
            '</div>' +
            '</div>' +
            '<div class="pdf-canvas-wrap"><canvas id="pdfCanvas"></canvas></div>' +
            '</div>'; if (window.Features) Features.bindBookmark(fileId,
            function () { return pdfState.fileId === fileId ? pdfState.page : 1; },
            function (p) { pdfState.page = p; renderPdfPage(); });
        document.getElementById('pdfBackBtn').addEventListener('click', function () {
                location.hash = '#/subjects';
            });

        if (!window.pdfjsLib) {
            document.getElementById('pageIndicator').textContent = tp('pdf_load_error');
            return;
        }
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
            'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

        pdfState.doc = null;
        var source = file.dataUrl
            ? Promise.resolve({ url: file.dataUrl })
            : getFileData(file.id).then(function (blob) {
                if (!blob) throw new Error('missing file');
                return blob.arrayBuffer().then(function (buf) { return { data: buf }; });
            });
        source.then(function (src) {
            return window.pdfjsLib.getDocument(src).promise;
        }).then(function (pdf) {
            pdfState.doc = pdf;
            pdfState.total = pdf.numPages;
            pdfState.page = Math.min(Math.max(file.lastPage || 1, 1), pdf.numPages);
            pdfState.fileId = file.id;
            renderPdfPage();
            updatePageIndicator();
        }).catch(function () {
            document.getElementById('pageIndicator').textContent = tp('pdf_load_error');
        });

        document.getElementById('prevPageBtn').addEventListener('click', function () {
            if (!pdfState.doc) return;
            if (pdfState.page > 1) {
                pdfState.page--;
                renderPdfPage();
                updatePageIndicator();
                saveLastPage();
            }
        });
        document.getElementById('nextPageBtn').addEventListener('click', function () {
            if (!pdfState.doc) return;
            if (pdfState.page < pdfState.total) {
                pdfState.page++;
                renderPdfPage();
                updatePageIndicator();
                saveLastPage();
            }
        });
    }

    function renderPdfPage() {
        if (!pdfState.doc) return;
        var canvas = document.getElementById('pdfCanvas');
        if (!canvas) return;
        pdfState.doc.getPage(pdfState.page).then(function (page) {
            var viewport = page.getViewport({ scale: 1.4 });
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            var ctx = canvas.getContext('2d');
            page.render({ canvasContext: ctx, viewport: viewport });
        });
    }

    function updatePageIndicator() {
        var el = document.getElementById('pageIndicator');
        if (!el) return;
        var s = Store.getSettings();
        el.textContent = tp('page') + ' ' + Store.formatNumber(pdfState.page, s.numberStyle) +
            ' ' + tp('of') + ' ' + Store.formatNumber(pdfState.total, s.numberStyle);
    }

    function saveLastPage() {
        if (!pdfState.fileId) return;
        var files = Store.get('files', []);
        files.forEach(function (f) {
            if (f.id === pdfState.fileId) {
                f.lastPage = pdfState.page;
                f.totalPages = pdfState.total;
            }
        });
        Store.set('files', files);
    }

    // ===== TASKS =====
    function renderTasks() {
        var app = document.getElementById('app');
        var tasks = Store.get('tasks', []);
        var listHtml = tasks.length === 0
            ? '<div class="card empty"><h3>' + t('no_tasks') + '</h3></div>'
            : tasks.map(function (task) {
                return '<div class="card task-item ' + (task.done ? 'done' : '') + '">' +
                    '<div class="row-between">' +
                    '<label class="task-check">' +
                    '<input type="checkbox" data-task-toggle="' + task.id + '" ' + (task.done ? 'checked' : '') + '>' +
                    '<span>' + esc(task.title) + '</span>' +
                    '</label>' +
                    '<button class="btn btn-outline btn-sm" data-del-task="' + task.id + '">' + t('delete') + '</button>' +
                    '</div>' +
                    '<div class="task-meta">' + (task.due ? t('task_due') + ': ' + esc(task.due) : '') + '</div>' +
                    '</div>';
            }).join('');

        app.innerHTML =
            '<div class="page-head">' +
            '<h1 class="page-title">' + t('nav_tasks') + '</h1>' +
            '<button class="btn btn-primary" id="addTaskBtn">+ ' + t('add_task') + '</button>' +
            '</div>' + listHtml;

        document.getElementById('addTaskBtn').addEventListener('click', openTaskModal);
        app.querySelectorAll('[data-task-toggle]').forEach(function (cb) {
            cb.addEventListener('change', function () {
                var id = cb.getAttribute('data-task-toggle');
                var list = Store.get('tasks', []);
                list.forEach(function (x) { if (x.id === id) { x.done = cb.checked; x.doneAt = cb.checked ? Store.toISODate(Store.getToday()) : null; } });
                Store.set('tasks', list);
                renderTasks();
            });
        });
        app.querySelectorAll('[data-del-task]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-del-task');
                Store.set('tasks', Store.get('tasks', []).filter(function (x) { return x.id !== id; }));
                renderTasks();
            });
        });
    }

    function openTaskModal() {
        var subjects = Store.get('subjects', []);
        var subjectOptions = '<option value="">' + t('no_subject') + '</option>' +
            subjects.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('');

        var overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML =
            '<div class="modal">' +
            '<h3>' + t('add_task') + '</h3>' +
            '<label>' + t('task_title') + '</label>' +
            '<input id="taskTitle" type="text">' +
            '<label>' + t('task_subject') + '</label>' +
            '<select id="taskSubject">' + subjectOptions + '</select>' +
            '<label>' + t('task_due') + '</label>' +
            '<input id="taskDue" type="date">' +
            '<div class="modal-actions">' +
            '<button class="btn btn-outline" id="cancelBtn">' + t('cancel') + '</button>' +
            '<button class="btn btn-primary" id="saveBtn">' + t('save') + '</button>' +
            '</div>' +
            '</div>';
        document.body.appendChild(overlay);
        overlay.querySelector('#cancelBtn').addEventListener('click', function () { overlay.remove(); });
        overlay.querySelector('#saveBtn').addEventListener('click', function () {
            var title = overlay.querySelector('#taskTitle').value.trim();
            if (!title) return;
            var list = Store.get('tasks', []);
            list.push({
                id: 't_' + Date.now(),
                title: title,
                subjectId: overlay.querySelector('#taskSubject').value,
                due: overlay.querySelector('#taskDue').value,
                done: false
            });
            Store.set('tasks', list);
            overlay.remove();
            renderTasks();
        });
    }

    // ===== EXAMS =====
    function renderExams() {
        var app = document.getElementById('app');
        var s = Store.getSettings();
        var exams = Store.get('exams', []);
        var today = Store.toISODate(Store.getToday());
        var upcoming = exams.filter(function (e) { return e.date >= today; }).sort(function (a, b) { return a.date.localeCompare(b.date); });
        var nextExam = upcoming[0];

        var nextExamHtml = nextExam
            ? '<div class="card"><h3>' + t('upcoming_exam') + '</h3><p><strong>' + nextExam.title + '</strong> — ' + Store.formatDate(nextExam.date, s.lang) + '</p></div>'
            : '<div class="card"><h3>' + t('upcoming_exam') + '</h3><p>' + t('no_exams') + '</p></div>';

        app.innerHTML =
            '<div class="page-head">' +
            '<h1 class="page-title">' + t('nav_exams') + '</h1>' +
            '<button class="btn btn-primary" id="addExamBtn">+ ' + t('add_exam') + '</button>' +
            '</div>' +
            nextExamHtml +
            scheduleHtml(exams, today, s) +
            buildCalendarHtml(Store.getToday(), s, exams);

        document.getElementById('addExamBtn').addEventListener('click', openExamModal);
        app.querySelectorAll('[data-del-exam]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-del-exam');
                Store.set('exams', Store.get('exams', []).filter(function (x) { return x.id !== id; }));
                renderExams();
            });
        });
    }

    // كل الاختبارات مرتبة: القادمة أولاً ثم السابقة، مع زر حذف
    function scheduleHtml(exams, today, s) {
        var sorted = exams.slice().sort(function (a, b) {
            var pastA = a.date < today, pastB = b.date < today;
            if (pastA !== pastB) return pastA ? 1 : -1;
            return a.date.localeCompare(b.date);
        });
        var rows = sorted.map(function (e) {
            return '<div class="report-row' + (e.date < today ? ' past' : '') + '">' +
                '<span><strong>' + esc(e.title) + '</strong><br>' + Store.formatDate(e.date, s.lang) + '</span>' +
                '<button class="btn btn-outline btn-sm" data-del-exam="' + e.id + '">' + t('delete') + '</button>' +
                '</div>';
        }).join('');
        return '<div class="card"><h3>' + t('upcoming_schedule') + '</h3>' +
            (rows || '<p>' + t('no_upcoming_schedule') + '</p>') + '</div>';
    }

    function openExamModal() {
        var overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML =
            '<div class="modal">' +
            '<h3>' + t('add_exam') + '</h3>' +
            '<label>' + t('exam_title') + '</label>' +
            '<input id="examTitle" type="text">' +
            '<label>' + t('exam_date') + '</label>' + '<input id="examDate" type="date">' +
            '<div class="modal-actions">' +
            '<button class="btn btn-outline" id="cancelBtn">' + t('cancel') + '</button>' +
            '<button class="btn btn-primary" id="saveBtn">' + t('save') + '</button>' +
            '</div>' +
            '</div>';
        document.body.appendChild(overlay);
        overlay.querySelector('#cancelBtn').addEventListener('click', function () { overlay.remove(); });
        overlay.querySelector('#saveBtn').addEventListener('click', function () {
            var title = overlay.querySelector('#examTitle').value.trim();
            var date = overlay.querySelector('#examDate').value;
            if (!title || !date) return;
            var list = Store.get('exams', []);
            list.push({ id: 'e_' + Date.now(), title: title, date: date });
            Store.set('exams', list);
            overlay.remove();
            renderExams();
        });
    }

    function buildCalendarHtml(date, s, exams) {
        var d = new Date(date);
        var year = d.getFullYear();
        var month = d.getMonth();
        var lang = s.lang || 'ar';

        var monthName = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' }).format(d);
        var firstDay = new Date(year, month, 1).getDay();
        var daysInMonth = new Date(year, month + 1, 0).getDate();
        var startDay = s.weekStart != null ? s.weekStart : 6;
        var offset = (firstDay - startDay + 7) % 7;

        var headerDays = '';
        for (var i = 0; i < 7; i++) {
            var idx = (startDay + i) % 7;
            headerDays += '<div class="cal-day-head">' + Store.getWeekdayShort(idx, lang) + '</div>';
        }

        var cells = '';
        for (var k = 0; k < offset; k++) cells += '<div class="cal-cell empty"></div>';

        var todayIso = Store.toISODate(new Date());
        for (var day = 1; day <= daysInMonth; day++) {
            var iso = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
            var isToday = iso === todayIso;
            var hasExam = exams.some(function (e) { return e.date === iso; });
            cells += '<div class="cal-cell' + (isToday ? ' today' : '') + (hasExam ? ' exam' : '') + '">' + Store.formatNumber(day, s.numberStyle) + '</div>';
        }

        return '<div class="card"><h3>' + monthName + '</h3><div class="cal-grid">' + headerDays + cells + '</div></div>';
    }

    // ===== NOTES =====
    function attachmentIcon(att) { return att.type === 'image' ? '🖼️' : '📄'; }

    function findAttachment(id) {
        var found = null;
        Store.get('notes', []).forEach(function (n) {
            (n.attachments || []).forEach(function (a) { if (a.id === id) found = a; });
        });
        return found;
    }

    // عرض الملف في نافذة؛ الرابط المؤقت يُلغى عند الإغلاق
    function showMedia(kind, blob, name) {
        var url = URL.createObjectURL(blob);
        var overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        var inner = kind === 'image'
            ? '<img src="' + url + '" alt="">'
            : kind === 'video'
                ? '<video src="' + url + '" controls playsinline></video>'
                : '<iframe src="' + url + '"></iframe>';
        overlay.innerHTML =
            '<div class="modal media-modal">' +
            '<h3>' + esc(name) + '</h3>' +
            '<div class="media-body">' + inner + '</div>' +
            '<div class="modal-actions"><button class="btn btn-primary" id="closeMediaBtn">' + tp('close') + '</button></div>' +
            '</div>';
        document.body.appendChild(overlay);
        function close() {
            var v = overlay.querySelector('video');
            if (v) v.pause();
            URL.revokeObjectURL(url);
            overlay.remove();
        }
        overlay.querySelector('#closeMediaBtn').addEventListener('click', close);
        overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    }

    function openAttachment(att) {
        if (!att) return;
        getFileData(att.id).then(function (blob) {
            if (!blob) { alert(tp('file_missing')); return; }
            showMedia(att.type, blob, att.name);
        }).catch(function () { alert(tp('file_missing')); });
    }

    // تصغير الصور الكبيرة قبل الحفظ لتوفير المساحة
    function shrinkImage(file) {
        if (!/^image\//.test(file.type) || file.type === 'image/gif') return Promise.resolve(file);
        return createImageBitmap(file).then(function (bmp) {
            var scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
            if (scale === 1) { bmp.close(); return file; }
            var c = document.createElement('canvas');
            c.width = Math.round(bmp.width * scale);
            c.height = Math.round(bmp.height * scale);
            c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
            bmp.close();
            return new Promise(function (resolve) {
                c.toBlob(function (b) { resolve(b || file); }, 'image/jpeg', 0.85);
            });
        }).catch(function () { return file; });
    }

    function renderNotes() {
        var app = document.getElementById('app');
        var notes = Store.get('notes', []);
        var subjects = Store.get('subjects', []);

        var listHtml = notes.length === 0
            ? '<div class="card empty"><h3>' + t('no_notes') + '</h3></div>'
            : notes.map(function (note) {
                var sub = subjects.filter(function (s) { return s.id === note.subjectId; })[0];
                var atts = (note.attachments || []).map(function (att) {
                    return '<button class="btn btn-outline btn-sm att-chip" data-open-att="' + att.id + '">' +
                        attachmentIcon(att) + ' ' + esc(att.name) + '</button>';
                }).join('');
                return '<div class="card">' +
                    '<div class="row-between">' +
                    '<h3>' + esc(note.title) + '</h3>' +
                    (window.Features ? Features.noteButtons(note) : '') +
                    '<button class="btn btn-outline btn-sm" data-del-note="' + note.id + '">' + t('delete') + '</button>' +
                    '</div>' +
                    (sub ? '<div class="note-meta">' + esc(sub.name) + '</div>' : '') +
                    (note.content ? '<div class="note-content">' + esc(note.content) + '</div>' : '') +
                    (atts ? '<div class="att-list">' + atts + '</div>' : '') +
                    '</div>';
            }).join('');

        app.innerHTML =
            '<div class="page-head">' +
            '<h1 class="page-title">' + t('nav_notes') + '</h1>' +
            '<button class="btn btn-primary" id="addNoteBtn">+ ' + t('add_note') + '</button>' +
            '</div>' + listHtml;

        document.getElementById('addNoteBtn').addEventListener('click', openNoteModal);
        app.querySelectorAll('[data-open-att]').forEach(function (btn) {
            btn.addEventListener('click', function () { openAttachment(findAttachment(btn.getAttribute('data-open-att'))); });
        });
        if (window.Features) Features.bindNotes(app);
        app.querySelectorAll('[data-del-note]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-del-note');
                Store.get('notes', []).forEach(function (n) {
                    if (n.id === id) (n.attachments || []).forEach(function (att) { deleteFileData(att.id).catch(noop); });
                });
                Store.set('notes', Store.get('notes', []).filter(function (x) { return x.id !== id; }));
                renderNotes();
            });
        });
    }

    function openNoteModal() {
        var subjects = Store.get('subjects', []);
        var subjectOptions = '<option value="">' + t('no_subject') + '</option>' +
            subjects.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('');
        var pending = [];

        var overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML =
            '<div class="modal">' +
            '<h3>' + t('add_note') + '</h3>' +
            '<label>' + t('note_title') + '</label>' +
            '<input id="noteTitle" type="text">' +
            '<label>' + t('note_subject') + '</label>' +
            '<select id="noteSubject">' + subjectOptions + '</select>' +
            '<label>' + t('note_content') + '</label>' +
            '<textarea id="noteContent"></textarea>' +
            '<label>' + tp('attachments') + '</label>' +
            '<div class="pill-group">' +
            '<button class="btn btn-outline btn-sm" id="attFileBtn" type="button">' + tp('att_from_device') + '</button>' +
            '<button class="btn btn-outline btn-sm" id="attCamBtn" type="button">' + tp('att_camera') + '</button>' +
            '</div>' +
            '<input id="attFileInput" type="file" accept="application/pdf,image/*" multiple hidden>' +
            '<input id="attCamInput" type="file" accept="image/*" capture="environment" hidden>' +
            '<div id="pendingList" class="att-list"></div>' +
            '<div class="modal-actions">' +
            '<button class="btn btn-outline" id="cancelBtn">' + t('cancel') + '</button>' +
            '<button class="btn btn-primary" id="saveBtn">' + t('save') + '</button>' +
            '</div>' +
            '</div>';
        document.body.appendChild(overlay);

        var pendingBox = overlay.querySelector('#pendingList');
        function renderPending() {
            pendingBox.innerHTML = pending.map(function (p, i) {
                return '<span class="att-chip">' + attachmentIcon(p) + ' ' + esc(p.name) +
                    ' <button class="att-remove" type="button" data-rm="' + i + '">✕</button></span>';
            }).join('');
        }
        pendingBox.addEventListener('click', function (e) {
            var i = e.target.getAttribute('data-rm');
            if (i !== null) { pending.splice(Number(i), 1); renderPending(); }
        });

        function addPicked(fileList) {
            Array.prototype.forEach.call(fileList, function (file) {
                var isPdf = file.type === 'application/pdf';
                var isImg = /^image\//.test(file.type);
                if (!isPdf && !isImg) return;
                shrinkImage(file).then(function (blob) {
                    pending.push({
                        id: 'a_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
                        name: file.name,
                        type: isPdf ? 'pdf' : 'image',
                        blob: blob
                    });
                    renderPending();
                });
            });
        }

        overlay.querySelector('#attFileBtn').addEventListener('click', function () { overlay.querySelector('#attFileInput').click(); });
        overlay.querySelector('#attCamBtn').addEventListener('click', function () { overlay.querySelector('#attCamInput').click(); });
        overlay.querySelector('#attFileInput').addEventListener('change', function (e) { addPicked(e.target.files); e.target.value = ''; });
        overlay.querySelector('#attCamInput').addEventListener('change', function (e) { addPicked(e.target.files); e.target.value = ''; });

        overlay.querySelector('#cancelBtn').addEventListener('click', function () { overlay.remove(); });
        overlay.querySelector('#saveBtn').addEventListener('click', function () {
            var title = overlay.querySelector('#noteTitle').value.trim();
            if (!title) return;
            var saveBtn = overlay.querySelector('#saveBtn');
            saveBtn.disabled = true;
            Promise.all(pending.map(function (p) { return putFileData(p.id, p.blob); })).then(function () {
                var list = Store.get('notes', []);
                list.push({
                    id: 'n_' + Date.now(),
                    title: title,
                    subjectId: overlay.querySelector('#noteSubject').value,
                    content: overlay.querySelector('#noteContent').value,
                    attachments: pending.map(function (p) { return { id: p.id, name: p.name, type: p.type }; })
                });
                Store.set('notes', list);
                overlay.remove();
                renderNotes();
            }).catch(function () {
                pending.forEach(function (p) { deleteFileData(p.id).catch(noop); });
                saveBtn.disabled = false;
                alert(tp('pdf_save_error'));
            });
        });
    }

    // ===== TIMER =====
    var timerState = { mode: 'focus', duration: 25 * 60, remaining: 25 * 60, running: false, intervalId: null, subjectId: '' };

    function renderTimer() {
        var app = document.getElementById('app');
        var subjects = Store.get('subjects', []);
        var options = '<option value="">' + t('select_subject') + '</option>' +
            subjects.map(function (sub) {
                return '<option value="' + sub.id + '"' + (timerState.subjectId === sub.id ? ' selected' : '') + '>' + esc(sub.name) + '</option>';
            }).join('');

        app.innerHTML =
            '<h1 class="page-title">' + t('nav_timer') + '</h1>' +
            '<div class="card timer-card">' +
            '<div class="timer-modes">' +
            '<button class="mode-btn' + (timerState.mode === 'focus' ? ' active' : '') + '" data-mode="focus">' + t('focus') + '</button>' +
            '<button class="mode-btn' + (timerState.mode === 'short' ? ' active' : '') + '" data-mode="short">' + t('short_break') + '</button>' +
            '<button class="mode-btn' + (timerState.mode === 'long' ? ' active' : '') + '" data-mode="long">' + t('long_break') + '</button>' +
            '</div>' +
            '<div class="timer-circle" id="timerDisplay">' + formatTime(timerState.remaining) + '</div>' +
            '<div class="timer-controls">' +
            '<button class="btn btn-primary" id="timerToggleBtn">' + (timerState.running ? t('pause') : t('start')) + '</button>' +
            '<button class="btn btn-outline" id="timerResetBtn">' + t('reset') + '</button>' +
            '</div>' +
            '<label>' + t('select_subject') + '</label>' +
            '<select id="timerSubject">' + options + '</select>' +
            '<div class="timer-durations">' +
            '<button class="btn btn-outline btn-sm" data-dur="25">25</button>' +
            '<button class="btn btn-outline btn-sm" data-dur="45">45</button>' +
            '<button class="btn btn-outline btn-sm" data-dur="60">60</button>' +
            '</div>' +
            '</div>';

        app.querySelectorAll('.mode-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var mode = btn.getAttribute('data-mode');
                timerState.mode = mode;
                timerState.duration = mode === 'focus' ? 25 * 60 : mode === 'short' ? 5 * 60 : 15 * 60;
                stopTimer();
                timerState.remaining = timerState.duration;
                renderTimer();
            });
        });
        app.querySelectorAll('[data-dur]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var mins = parseInt(btn.getAttribute('data-dur'), 10);
                timerState.mode = 'focus';
                timerState.duration = mins * 60;
                stopTimer();
                timerState.remaining = mins * 60;
                renderTimer();
            });
        });
        document.getElementById('timerSubject').addEventListener('change', function (e) { timerState.subjectId = e.target.value; });
        document.getElementById('timerToggleBtn').addEventListener('click', function () {
            if (timerState.running) stopTimer(); else startTimer();
            renderTimer();
        });
        document.getElementById('timerResetBtn').addEventListener('click', function () {
            stopTimer();
            timerState.remaining = timerState.duration;
            renderTimer();
        });
    }

    function formatTime(sec) {
        var m = Math.floor(sec / 60);
        var s = sec % 60;
        return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }

    // نحسب من وقت الانتهاء الفعلي، فلا يتأخر المؤقت عند قفل الشاشة
    function startTimer() {
        if (timerState.running) return;
        timerState.running = true;
        timerState.endAt = Date.now() + timerState.remaining * 1000;
        unlockAudio();
        timerState.intervalId = setInterval(tickTimer, 500);
    }

    function tickTimer() {
        if (!timerState.running) return;
        timerState.remaining = Math.max(0, Math.ceil((timerState.endAt - Date.now()) / 1000));
        var disp = document.getElementById('timerDisplay');
        if (disp) disp.textContent = formatTime(timerState.remaining);
        if (timerState.remaining > 0) return;
        stopTimer();
        playTone();
        if (timerState.mode === 'focus') saveSession();
        alert(t('session_done'));
        timerState.remaining = timerState.duration;
        if (location.hash === '#/timer') renderTimer(); else route();
    }

    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) tickTimer();
    });

    function stopTimer() {
        if (timerState.running) {
            timerState.remaining = Math.max(0, Math.ceil((timerState.endAt - Date.now()) / 1000));
        }
        timerState.running = false;
        if (timerState.intervalId) { clearInterval(timerState.intervalId); timerState.intervalId = null; }
    }

    function saveSession() {
        var today = Store.toISODate(Store.getToday());
        var sessions = Store.get('sessions', []);
        sessions.push({ id: 'ses_' + Date.now(), date: today, minutes: Math.round(timerState.duration / 60), subjectId: timerState.subjectId || null });
        Store.set('sessions', sessions);
    }

    var audioCtx = null;
    // المتصفح يسمح بالصوت فقط بعد ضغطة من المستخدم
    function unlockAudio() {
        try {
            audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
            audioCtx.resume();
        } catch (e) { }
    }

    var TONES = {
        calm: { type: 'sine', notes: [660] },
        bell: { type: 'triangle', notes: [880, 880] },
        energetic: { type: 'square', notes: [523, 659, 784] },
        harp: { type: 'sine', notes: [392, 494, 587, 784] }
    };

    function playTone() {
        var s = Store.getSettings();
        if (!s.soundEnabled || !audioCtx) return;
        var tone = TONES[s.soundTone] || TONES.calm;
        tone.notes.forEach(function (freq, i) {
            var start = audioCtx.currentTime + i * 0.25;
            var osc = audioCtx.createOscillator();
            var gain = audioCtx.createGain();
            osc.type = tone.type;
            osc.frequency.value = freq;
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            gain.gain.setValueAtTime(0.001, start);
            gain.gain.exponentialRampToValueAtTime(0.3, start + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 1.2);
            osc.start(start);
            osc.stop(start + 1.2);
        });
    }

    // ===== PLANNER =====
    function renderPlanner() {
        var app = document.getElementById('app');
        var sessions = Store.get('sessions', []).filter(function (s) { return s.planned; });
        var today = Store.toISODate(Store.getToday());
        var upcoming = sessions.filter(function (x) { return x.date >= today; }).sort(function (a, b) { return a.date.localeCompare(b.date); });

        var listHtml = upcoming.length === 0
            ? '<div class="card empty"><h3>' + t('no_sessions') + '</h3></div>'
            : upcoming.map(function (x) {
                return '<div class="card"><div class="row-between">' +
                    '<strong>' + (x.subjectId ? esc(getSubjectName(x.subjectId)) : t('no_subject')) + '</strong>' +
                    '<span>' + x.date + ' ' + esc(x.time) + '</span>' +
                    '<button class="btn btn-outline btn-sm" data-del-plan="' + x.id + '">' + t('delete') + '</button>' +
                    '</div></div>';
            }).join('');

        app.innerHTML =
            '<div class="page-head">' +
            '<h1 class="page-title">' + t('nav_planner') + '</h1>' +
            '<button class="btn btn-primary" id="addPlanBtn">+ ' + t('add_session') + '</button>' +
            '</div>' +
            '<div class="card"><h3>' + t('upcoming_sessions') + '</h3>' + listHtml + '</div>';

        document.getElementById('addPlanBtn').addEventListener('click', openPlanModal);
        app.querySelectorAll('[data-del-plan]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-del-plan');
                Store.set('sessions', Store.get('sessions', []).filter(function (x) { return x.id !== id; }));
                renderPlanner();
            });
        });
    }

    function getSubjectName(id) {
        var subjects = Store.get('subjects', []);
        var found = subjects.filter(function (s) { return s.id === id; })[0];
        return found ? found.name : t('no_subject');
    } function openPlanModal() {
        var subjects = Store.get('subjects', []);
        var options = '<option value="">' + t('no_subject') + '</option>' +
            subjects.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('');

        var overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML =
            '<div class="modal">' +
            '<h3>' + t('add_session') + '</h3>' +
            '<label>' + t('session_date') + '</label>' +
            '<input id="planDate" type="date">' +
            '<label>' + t('session_time') + '</label>' +
            '<input id="planTime" type="time">' +
            '<label>' + t('session_subject') + '</label>' +
            '<select id="planSubject">' + options + '</select>' +
            '<div class="modal-actions">' +
            '<button class="btn btn-outline" id="cancelBtn">' + t('cancel') + '</button>' +
            '<button class="btn btn-primary" id="saveBtn">' + t('save') + '</button>' +
            '</div>' +
            '</div>';
        document.body.appendChild(overlay);
        overlay.querySelector('#cancelBtn').addEventListener('click', function () { overlay.remove(); });
        overlay.querySelector('#saveBtn').addEventListener('click', function () {
            var date = overlay.querySelector('#planDate').value;
            if (!date) return;
            var list = Store.get('sessions', []);
            list.push({
                id: 'ses_' + Date.now(),
                planned: true,
                date: date,
                time: overlay.querySelector('#planTime').value,
                subjectId: overlay.querySelector('#planSubject').value || null,
                minutes: 0
            });
            Store.set('sessions', list);
            overlay.remove();
            renderPlanner();
        });
    }

    // ===== STATS =====
    var statsPeriod = 'day';

    function renderStats() {
        var app = document.getElementById('app');
        var s = Store.getSettings();
        var allSessions = Store.get('sessions', []).filter(function (x) { return !x.planned; });
        var now = Store.getToday();
        var filtered = filterByPeriod(allSessions, now, statsPeriod);
        var totalMinutes = filtered.reduce(function (sum, x) { return sum + (x.minutes || 0); }, 0);
        var totalCount = filtered.length;

        var subjects = Store.get('subjects', []);
        var perSubject = {};
        subjects.forEach(function (sub) { perSubject[sub.id] = 0; });
        filtered.forEach(function (x) {
            if (x.subjectId && perSubject.hasOwnProperty(x.subjectId)) perSubject[x.subjectId] += (x.minutes || 0);
        });

        var most = null, least = null;
        subjects.forEach(function (sub) {
            if (most === null || perSubject[sub.id] > perSubject[most.id]) most = sub;
            if (least === null || perSubject[sub.id] < perSubject[least.id]) least = sub;
        });

        var perSubjectHtml = subjects.length === 0
            ? '<p>' + t('none_yet') + '</p>'
            : subjects.map(function (sub) {
                return '<div class="report-row"><span>' + esc(sub.name) + '</span><span>' + Store.formatNumber(perSubject[sub.id], s.numberStyle) + ' ' + t('minutes') + '</span></div>';
            }).join('');

        app.innerHTML =
            '<h1 class="page-title">' + t('nav_stats') + '</h1>' +
            '<div class="tabs-bar">' +
            '<button class="tab-btn' + (statsPeriod === 'day' ? ' active' : '') + '" data-period="day">' + t('stats_day') + '</button>' +
            '<button class="tab-btn' + (statsPeriod === 'week' ? ' active' : '') + '" data-period="week">' + t('stats_week') + '</button>' +
            '<button class="tab-btn' + (statsPeriod === 'month' ? ' active' : '') + '" data-period="month">' + t('stats_month') + '</button>' +
            '</div>' +
            '<div class="stat-grid">' +
            '<div class="stat-box"><div class="stat-num">' + Store.formatNumber(totalMinutes, s.numberStyle) + '</div><div class="stat-lbl">' + t('study_time') + ' (' + t('minutes') + ')</div></div>' + '<div class="stat-box"><div class="stat-num">' + Store.formatNumber(totalCount, s.numberStyle) + '</div><div class="stat-lbl">' + t('focus_sessions') + '</div></div>' +
            '</div>' +
            '<div class="card">' +
            '<h3>' + t('study_report') + '</h3>' +
            '<div class="report-row"><span>' + t('total_time') + '</span><span>' + Store.formatNumber(totalMinutes, s.numberStyle) + ' ' + t('minutes') + '</span></div>' +
            '<div class="report-row"><span>' + t('completed_sessions') + '</span><span>' + Store.formatNumber(totalCount, s.numberStyle) + '</span></div>' +
            '<div class="report-row"><span>' + t('most_studied') + '</span><span>' + (most && perSubject[most.id] > 0 ? esc(most.name) : '—') + '</span></div>' +
            '<div class="report-row"><span>' + t('least_studied') + '</span><span>' + (least && subjects.length > 0 ? esc(least.name) : '—') + '</span></div>' +
            '</div>' +
            '<div class="card">' +
            '<h3>' + t('time_per_subject') + '</h3>' +
            perSubjectHtml +
            '</div>';

        app.querySelectorAll('.tab-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                statsPeriod = btn.getAttribute('data-period');
                renderStats();
            });
        });
    }

    function filterByPeriod(sessions, today, period) {
        var start, end;
        if (period === 'day') {
            var iso = Store.toISODate(today);
            return sessions.filter(function (x) { return x.date === iso; });
        } else if (period === 'week') {
            start = new Date(today);
            start.setDate(start.getDate() - 6);
            end = today;
        } else {
            start = new Date(today.getFullYear(), today.getMonth(), 1);
            end = today;
        }
        var startIso = Store.toISODate(start);
        var endIso = Store.toISODate(end);
        return sessions.filter(function (x) { return x.date >= startIso && x.date <= endIso; });
    }

    // ===== SETTINGS =====
    var settingsTab = 'profile';

    function renderSettings() {
        var app = document.getElementById('app');
        var s = Store.getSettings();

        var tabsHtml =
            '<div class="settings-tabs">' +
            '<button class="settings-tab' + (settingsTab === 'profile' ? ' active' : '') + '" data-stab="profile">' + t('settings_profile') + '</button>' +
            '<button class="settings-tab' + (settingsTab === 'preferences' ? ' active' : '') + '" data-stab="preferences">' + t('settings_preferences') + '</button>' +
            '<button class="settings-tab' + (settingsTab === 'study' ? ' active' : '') + '" data-stab="study">' + t('settings_study') + '</button>' +
            '<button class="settings-tab' + (settingsTab === 'data' ? ' active' : '') + '" data-stab="data">' + t('settings_data') + '</button>' +
            '</div>';

        var contentHtml = '';
        if (settingsTab === 'profile') {
            contentHtml =
                '<div class="card">' +
                '<div class="row-between" style="margin-bottom:12px"><div><h3 style="margin:0">' + t('settings_profile') + '</h3><div class="hint">' + t('profile_saved_local') + '</div></div><div class="avatar" style="width:48px;height:48px;border-radius:50%">' + (s.name ? esc(s.name.charAt(0).toUpperCase()) : 'E') + '</div></div>' +
                '<label>' + t('name_label') + '</label>' +
                '<input class="settings-input" id="setName" type="text" value="' + esc(s.name) + '">' +
                '</div>' +
                '<div class="card" id="accountMount"></div>';
        } else if (settingsTab === 'preferences') {
            contentHtml =
                '<div class="card">' + '<h3>' + t('appearance') + '</h3>' +
                '<p class="hint">' + t('appearance_hint') + '</p>' +
                '<div class="pill-group">' +
                '<button class="pill' + (s.theme === 'light' ? ' active' : '') + '" data-theme-set="light">' + t('light') + '</button>' +
                '<button class="pill' + (s.theme === 'dark' ? ' active' : '') + '" data-theme-set="dark">' + t('dark') + '</button>' +
                '<button class="pill' + (s.theme === 'system' ? ' active' : '') + '" data-theme-set="system">' + t('system') + '</button>' +
                '</div>' +
                '</div>' +
                '<div class="card">' +
                '<h3>' + t('language') + '</h3>' +
                '<p class="hint">' + t('language_hint') + '</p>' +
                '<div class="pill-group">' +
                '<button class="pill' + (s.lang === 'ar' ? ' active' : '') + '" data-lang-set="ar">' + t('arabic') + '</button>' +
                '<button class="pill' + (s.lang === 'en' ? ' active' : '') + '" data-lang-set="en">' + t('english') + '</button>' +
                '</div>' +
                '</div>' +
                '<div class="card">' +
                '<h3>' + t('numbers') + '</h3>' +
                '<p class="hint">' + t('numbers_hint') + '</p>' +
                '<div class="pill-group">' +
                '<button class="pill' + (s.numberStyle === 'latin' ? ' active' : '') + '" data-num-set="latin">123</button>' +
                '<button class="pill' + (s.numberStyle === 'arabic' ? ' active' : '') + '" data-num-set="arabic">١٢٣</button>' +
                '</div>' +
                '</div>' +
                '<div class="card">' +
                '<h3>' + t('week_start') + '</h3>' +
                '<p class="hint">' + t('week_start_hint') + '</p>' +
                '<div class="pill-group">' +
                '<button class="pill' + (s.weekStart === 6 ? ' active' : '') + '" data-week-set="6">' + t('saturday') + '</button>' +
                '<button class="pill' + (s.weekStart === 0 ? ' active' : '') + '" data-week-set="0">' + t('sunday') + '</button>' +
                '<button class="pill' + (s.weekStart === 1 ? ' active' : '') + '" data-week-set="1">' + t('monday') + '</button>' +
                '</div>' +
                '</div>';
        } else if (settingsTab === 'study') {
            contentHtml =
                '<div class="card">' +
                '<div class="switch-row"><div><h4 style="margin:0">' + t('break_hours') + '</h4><p class="hint" style="margin:4px 0 0">' + t('break_hours_hint') + '</p></div>' +
                '<label class="switch"><input type="checkbox" id="setBreakHours" ' + (s.showBreakHours ? 'checked' : '') + '><span class="slider"></span></label>' +
                '</div>' +
                '</div>' +
                '<div class="card">' +
                '<h4 style="margin:0 0 4px">' + t('daily_goal') + '</h4>' +
                '<p class="hint">' + t('daily_goal_hint') + '</p>' +
                '<input class="settings-input" id="setDailyGoal" type="number" min="0" value="' + (s.dailyGoal || 0) + '">' +
                '</div>' +
                '<div class="card">' +
                '<div class="switch-row"><div><h4 style="margin:0">' + t('sound_alerts') + '</h4></div>' +
                '<label class="switch"><input type="checkbox" id="setSoundEnabled" ' + (s.soundEnabled ? 'checked' : '') + '><span class="slider"></span></label>' +
                '</div>' +
                '</div>' +
                '<div class="card">' +
                '<h4 style="margin:0 0 8px">' + t('alert_tone') + '</h4>' +
                '<div class="pill-group">' +
                '<button class="pill' + (s.soundTone === 'calm' ? ' active' : '') + '" data-tone-set="calm">' + t('tone_calm') + '</button>' +
                '<button class="pill' + (s.soundTone === 'bell' ? ' active' : '') + '" data-tone-set="bell">' + t('tone_bell') + '</button>' +
                '<button class="pill' + (s.soundTone === 'energetic' ? ' active' : '') + '" data-tone-set="energetic">' + t('tone_energetic') + '</button>' + '<button class="pill' + (s.soundTone === 'harp' ? ' active' : '') + '" data-tone-set="harp">' + t('tone_harp') + '</button>' +
                '</div>' +
                '</div>' +
                '<div class="card">' +
                '<div class="switch-row"><div><h4 style="margin:0">' + t('ring_locked') + '</h4><p class="hint" style="margin:4px 0 0">' + t('ring_locked_hint') + '</p></div>' +
                '<label class="switch"><input type="checkbox" id="setRingLocked" ' + (s.ringLocked ? 'checked' : '') + '><span class="slider"></span></label>' +
                '</div>' +
                '</div>';
        } else {
            contentHtml =
                '<div class="card">' +
                '<h3>' + t('data_location') + '</h3>' +
                '<p class="hint">' + t('data_location_hint') + '</p>' +
                '</div>' +
                '<div id="backupMount"></div>' +
            '<div class="danger-box">' +
                '<h4>' + t('danger_zone') + '</h4>' +
                '<p class="hint">' + t('clear_data_hint') + '</p>' +
                '<button class="btn-danger" id="clearDataBtn">' + t('clear_data_btn') + '</button>' +
                '</div>';
        }

        app.innerHTML =
            '<h1 class="page-title">' + t('nav_settings') + '</h1>' +
            tabsHtml + contentHtml;

        if (settingsTab === 'profile' && window.Account) Account.mount(document.getElementById('accountMount'));
        app.querySelectorAll('.settings-tab').forEach(function (btn) {
            btn.addEventListener('click', function () {
                settingsTab = btn.getAttribute('data-stab');
                renderSettings();
            });
        });

        var nameInput = document.getElementById('setName');
        if (nameInput) {
            nameInput.addEventListener('change', function () {
                Store.saveSettings({ name: nameInput.value.trim() || 'E' });
            });
        }

        app.querySelectorAll('[data-theme-set]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var val = btn.getAttribute('data-theme-set');
                Store.saveSettings({ theme: val });
                applyTheme(val);
                renderSettings();
            });
        });
        app.querySelectorAll('[data-lang-set]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var val = btn.getAttribute('data-lang-set');
                Store.saveSettings({ lang: val });
                I18n.setLang(val);
                renderSettings();
            });
        });
        app.querySelectorAll('[data-num-set]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                Store.saveSettings({ numberStyle: btn.getAttribute('data-num-set') });
                renderSettings();
            });
        });
        app.querySelectorAll('[data-week-set]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                Store.saveSettings({ weekStart: parseInt(btn.getAttribute('data-week-set'), 10) });
                renderSettings();
            });
        });

        var breakToggle = document.getElementById('setBreakHours');
        if (breakToggle) breakToggle.addEventListener('change', function () { Store.saveSettings({ showBreakHours: breakToggle.checked }); });
        var goalInput = document.getElementById('setDailyGoal');
        if (goalInput) goalInput.addEventListener('change', function () { Store.saveSettings({ dailyGoal: parseInt(goalInput.value || 0, 10) }); });
        var soundToggle = document.getElementById('setSoundEnabled');
        if (soundToggle) soundToggle.addEventListener('change', function () { Store.saveSettings({ soundEnabled: soundToggle.checked }); });
        var ringToggle = document.getElementById('setRingLocked');
        if (ringToggle) ringToggle.addEventListener('change', function () { Store.saveSettings({ ringLocked: ringToggle.checked }); });
        app.querySelectorAll('[data-tone-set]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                Store.saveSettings({ soundTone: btn.getAttribute('data-tone-set') });
                renderSettings();
            });
        });

        if (window.Features) Features.mountBackup(document.getElementById('backupMount'));
        var clearBtn = document.getElementById('clearDataBtn');
        if (clearBtn) {
            clearBtn.addEventListener('click', function () {
                if (confirm(t('confirm_clear'))) {
                    var wipe = function () {
                        Store.clearAll();
                        Store.ensureSeed();
                        location.hash = '#/';
                        location.reload();
                    };
                    fileDb('readwrite', function (st) { return st.clear(); }).then(wipe, wipe);
                }
            });
        }
    } function renderPrivacy() {
        var app = document.getElementById('app');
        if (!app) return;
        app.innerHTML =
            '<h1 class="page-title">' + t('privacy') + '</h1>' +
            '<div class="card"><h3>' + t('privacy') + '</h3><p>' + t('privacy_text') + '</p></div>' +
            '<div class="card"><h3>' + t('terms') + '</h3><p>' + t('terms_text') + '</p></div>';
    }

    Store.subscribe(function (key) {
        if (key === 'settings' || key === '*') {
            var s = Store.getSettings();
            I18n.setLang(s.lang);
            applyTheme(s.theme);
            route();
        }
    });

    migrateFiles();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', route);
    } else {
        route();
    }
})();