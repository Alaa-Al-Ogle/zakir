// Courses catalogue and sales. Everyone sees the list. Buyers see their own orders.
// The owner sees the admin tools: add, edit, delete, payment instructions and order approval.
// The server checks the owner on every write; this page only decides what to show.
(function () {
  var KINDS = { course: 'كورس', file: 'ملف محاضرات', book: 'كتاب', tool: 'أداة' };
  var STATUS = { pending: 'بانتظار كود التفعيل', code_issued: 'تم توليد الكود، بانتظار التفعيل', approved: 'مفعّل', rejected: 'مرفوض' };

  var filterState = { q: '', kind: '', max: '' };
  var keepFocus = null;
  var SEEN_KEY = 'zakir.seenApproved';

  function appEl() { return document.getElementById('app'); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function price(n) { return Number(n).toLocaleString('en-US') + ' ل.س'; }
  function api(path, method, body) {
    var opts = { method: method, credentials: 'same-origin', cache: 'no-store', headers: {} };
    if (body !== undefined) {
      opts.headers['content-type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    return fetch('/api' + path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, body: j }; });
    });
  }

  function productFormHtml(p) {
    var opts = Object.keys(KINDS).map(function (k) {
      return '<option value="' + k + '"' + (p && p.kind === k ? ' selected' : '') + '>' + KINDS[k] + '</option>';
    }).join('');
    return '<form class="form-grid" data-prod-form="' + (p ? esc(p.id) : '') + '">' +
      '<label>العنوان<input class="settings-input" name="title" maxlength="200" required value="' + esc(p ? p.title : '') + '"></label>' +
      '<label>النوع<select class="settings-input" name="kind">' + opts + '</select></label>' +
      '<label>السعر (ل.س)<input class="settings-input" name="priceSyp" type="number" min="0" step="1" required value="' + esc(p ? p.priceSyp : '') + '"></label>' +
      '<label>الوصف<textarea class="settings-input" name="description" rows="3" maxlength="2000">' + esc(p ? p.description : '') + '</textarea></label>' +
      '<label>رابط صورة الغلاف (اختياري، يبدأ بـ https)<input class="settings-input" name="imageUrl" dir="ltr" maxlength="500" value="' + esc(p && p.imageUrl ? p.imageUrl : '') + '"></label>' +
      '<label>رقم واتساب للتواصل (اختياري، مع رمز الدولة)<input class="settings-input" name="contactWhatsapp" dir="ltr" maxlength="21" placeholder="9639xxxxxxxx" value="' + esc(p && p.contactWhatsapp ? p.contactWhatsapp : '') + '"></label>' +
      '<div class="row-actions"><button class="btn-primary" type="submit">' + (p ? 'حفظ التعديل' : 'إضافة المنتج') + '</button>' +
      (p ? '<button class="btn-ghost" type="button" data-prod-cancel="1">إلغاء</button>' : '') + '</div>' +
      '<p class="muted" data-prod-msg></p></form>';
  }

  function paymentFormHtml(text) {
    return '<div class="card"><h3>تعليمات الدفع (شام كاش)</h3>' +
      '<form id="payForm" class="form-grid">' +
      '<label>النص الذي يراه الزبون<textarea class="settings-input" name="text" rows="4" maxlength="1000">' + esc(text) + '</textarea></label>' +
      '<button class="btn-primary" type="submit">حفظ التعليمات</button>' +
      '<p class="muted" id="payMsg"></p></form></div>';
  }

  function ordersAdminHtml(orders) {
    if (!orders.length) return '<p class="muted">لا توجد طلبات بعد.</p>';
    return orders.map(function (o) {
      var actions = '';
      var codeLine = '';
      if (o.status === 'pending') {
        actions = '<div class="row-actions"><button class="btn-primary" data-code-issue="' + esc(o.id) + '">توليد كود التفعيل</button>' +
          '<button class="btn-ghost" data-order-act="rejected" data-order-id="' + esc(o.id) + '">رفض</button></div>';
      } else if (o.status === 'code_issued') {
        codeLine = '<span>كود التفعيل: <strong dir="ltr">' + esc(o.code) + '</strong></span>';
        actions = '<div class="row-actions"><button class="btn-ghost" data-order-act="rejected" data-order-id="' + esc(o.id) + '">إلغاء الطلب</button></div>';
      }
      return '<div class="card order-card">' +
        '<strong>' + esc(o.productTitle) + '</strong>' +
        '<span class="muted">' + esc(o.buyerName) + ' · ' + esc(o.buyerEmail) + '</span>' +
        '<span>رقم الدفع: <bdi>' + esc(o.proof) + '</bdi></span>' +
        '<span class="muted">الحالة: ' + esc(STATUS[o.status] || o.status) + '</span>' + codeLine + actions + '</div>';
    }).join('');
  }

  function purchasesHtml(orders) {
    var done = orders.filter(function (o) { return o.status === 'approved'; });
    if (!done.length) return '<p class="muted">لم تشترِ أي منتج بعد.</p>';
    return done.map(function (o) {
      return '<div class="card product-card"><strong>' + esc(o.productTitle) + '</strong>' +
        '<span class="muted">تمت الموافقة على الشراء</span></div>';
    }).join('');
  }

  function contactHtml(p) {
    if (!p.contactWhatsapp) return '';
    var msg = encodeURIComponent('مرحباً، أريد شراء: ' + p.title);
    return '<a class="btn-ghost" target="_blank" rel="noopener" href="https://wa.me/' + esc(p.contactWhatsapp.replace(/^\+/, '')) + '?text=' + msg + '">تواصل على واتساب</a>';
  }

  function buttonFor(p, me, mine, manage) {
    if (manage) return '<div class="row-actions"><button class="btn-ghost" data-lessons="' + esc(p.id) + '">الدروس</button>' +
      '<button class="btn-ghost" data-prod-edit="' + esc(p.id) + '">تعديل</button>' +
      '<button class="btn-ghost" data-prod-del="' + esc(p.id) + '">حذف</button></div>';
    if (!me) return '<span class="muted">سجّل الدخول من الإعدادات للشراء</span>';
    var state = mine[p.id];
    if (state === 'approved') return '<div class="row-actions"><span class="muted">✓ مفعّل عندك</span>' +
      '<button class="btn-primary" data-lessons="' + esc(p.id) + '">فتح الدروس</button></div>';
    if (state === 'pending') return '<span class="muted">طلبك بانتظار كود التفعيل من صاحب المنتج</span>' + contactHtml(p);
    if (state === 'code_issued') {
      return '<form class="row-actions" data-redeem="1"><input class="settings-input" name="code" dir="ltr" maxlength="10" placeholder="كود التفعيل" required>' +
        '<button class="btn-primary" type="submit">تفعيل</button><p class="muted" data-redeem-msg></p></form>';
    }
    return '<div class="row-actions"><button class="btn-primary" data-buy="' + esc(p.id) + '">شراء</button>' + contactHtml(p) + '</div>';
  }

  function listHtml(items, ctx) {
    if (!items.length) return '<p class="muted">لا توجد منتجات بعد.</p>';
    return items.map(function (p) {
      return '<div class="card product-card" data-card="' + esc(p.id) + '">' +
        (p.imageUrl ? '<img class="product-cover" src="' + esc(p.imageUrl) + '" alt="" loading="lazy">' : '') +
        '<div class="product-head"><strong>' + esc(p.title) + '</strong>' +
        '<span class="product-kind">' + esc(KINDS[p.kind] || p.kind) + '</span></div>' +
        (p.description ? '<p class="product-desc">' + esc(p.description) + '</p>' : '') +
        '<div class="product-foot"><span class="product-price">' + price(p.priceSyp) + '</span>' +
        buttonFor(p, ctx.me, ctx.mine, ctx.manage) + '</div></div>';
    }).join('');
  }

  function render() {
    var app = appEl(); if (!app) return;
    app.innerHTML = '<div class="page-head"><h1>المنتجات</h1></div><div id="prodBody"><p class="muted">جاري التحميل...</p></div>';
    Promise.all([api('/products', 'GET'), api('/auth/me', 'GET'), api('/payment-info', 'GET')]).then(function (res) {
      var body = document.getElementById('prodBody'); if (!body) return;
      var list = res[0];
      if (!list.ok) { body.innerHTML = '<p class="muted">تعذّر تحميل المنتجات.</p>'; return; }
      var manage = !!list.body.canManage;
      var me = res[1].ok ? res[1].body.user : null;
      var payText = res[2].ok ? res[2].body.text : '';
      var items = list.body.products || [];

      var ordersP = me ? api('/orders', 'GET') : Promise.resolve(null);
      ordersP.then(function (ordersRes) {
        var orders = ordersRes && ordersRes.ok ? (ordersRes.body.orders || []) : [];
        var mine = {};
        if (!manage) orders.forEach(function (o) {
          if (o.status === 'rejected') return;
          if (mine[o.productId] !== 'approved') mine[o.productId] = o.status;
        });

        var html = '';
        if (!manage && me) {
          var seen = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
          var fresh = orders.filter(function (o) { return o.status === 'approved' && seen.indexOf(o.id) === -1; });
          fresh.forEach(function (o) {
            html += '<div class="card approved-banner">🎉 تم تفعيل: <strong>' + esc(o.productTitle) + '</strong></div>';
          });
          localStorage.setItem(SEEN_KEY, JSON.stringify(seen.concat(fresh.map(function (o) { return o.id; }))));
        }
        if (manage) {
          html += formHtml(null) + paymentFormHtml(payText) +
            '<h3>طلبات الشراء</h3><div class="product-list" id="ordersAdmin">' + ordersAdminHtml(orders) + '</div>' +
            '<div class="card"><h3>إعادة تعيين كلمة مرور زبون</h3><p class="muted">أدخل إيميل الزبون، وترسل له كلمة المرور المؤقتة على واتساب. وتنتهي جلساته على كل الأجهزة.</p>' +
            '<form id="resetForm" class="form-grid"><input class="settings-input" name="email" type="email" dir="ltr" required placeholder="email@example.com">' +
            '<button class="btn-primary" type="submit">توليد كلمة مرور مؤقتة</button><p class="muted" id="resetMsg"></p></form></div>' +
                        '<div class="card"><h3>نسخة احتياطية</h3><p class="muted">ملف JSON فيه الحسابات والمنتجات والطلبات والدروس، بدون كلمات المرور.</p>' +
            '<a class="btn-primary" href="/api/admin/backup" download>تنزيل نسخة احتياطية</a></div>';
        }
        if (me && !manage) {
          html += '<h3>مشترياتي</h3><div class="product-list">' + purchasesHtml(orders) + '</div>';
          html += '<div id="buyPanel"></div>';
        }
        var shown = items.filter(function (p) {
          var f = filterState;
          return (!f.q || (p.title + ' ' + (p.description || '')).toLowerCase().indexOf(f.q.toLowerCase()) !== -1) &&
            (!f.kind || p.kind === f.kind) && (!f.max || p.priceSyp <= Number(f.max));
        });
        var kindOpts = '<option value="">كل الأنواع</option>' + Object.keys(KINDS).map(function (k) {
          return '<option value="' + k + '"' + (filterState.kind === k ? ' selected' : '') + '>' + KINDS[k] + '</option>';
        }).join('');
        html += '<div class="card filter-bar">' +
          '<input class="settings-input" id="fQ" placeholder="ابحث في المنتجات" value="' + esc(filterState.q) + '">' +
          '<select class="settings-input" id="fK">' + kindOpts + '</select>' +
          '<input class="settings-input" id="fP" type="number" min="0" placeholder="أقصى سعر" value="' + esc(filterState.max) + '">' +
          '</div>';
        html += '<h3>' + (manage ? 'كل المنتجات' : 'المنتجات') + '</h3><div class="product-list" id="prodList">' +
          listHtml(shown, { me: me, mine: mine, manage: manage }) + '</div>';
        body.innerHTML = html;
        bind(body, { manage: manage, items: items, payText: payText, me: me });
        bindFilters(body);
        if (keepFocus) {
          var el = document.getElementById(keepFocus);
          if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
          keepFocus = null;
        }
      });
    });
  }

  function bindFilters(body) {
    var q = body.querySelector('#fQ'), k = body.querySelector('#fK'), p = body.querySelector('#fP');
    if (q) q.addEventListener('input', function () { filterState.q = q.value; keepFocus = 'fQ'; render(); });
    if (k) k.addEventListener('change', function () { filterState.kind = k.value; render(); });
    if (p) p.addEventListener('input', function () { filterState.max = p.value; keepFocus = 'fP'; render(); });
  }

  function formHtml(p) { return '<div class="card"><h3>' + (p ? 'تعديل المنتج' : 'إضافة منتج') + '</h3>' + productFormHtml(p) + '</div>'; }

  function bind(body, ctx) {
    var addForm = body.querySelector('form[data-prod-form=""]');
    if (addForm) submitProduct(addForm, null);

    var resetForm = document.getElementById('resetForm');
    if (resetForm) resetForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = document.getElementById('resetMsg');
      msg.textContent = 'جاري...';
      api('/admin/reset-password', 'POST', { email: e.target.email.value.trim().toLowerCase() }).then(function (r) {
        if (r.ok) { msg.textContent = 'كلمة المرور المؤقتة: ' + r.body.tempPassword; e.target.reset(); return; }
        msg.textContent = r.status === 404 ? 'ما في حساب بهذا الإيميل.' : 'تعذّر التنفيذ.';
      });
    });

    var payForm = document.getElementById('payForm');
    if (payForm) payForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = document.getElementById('payMsg');
      msg.textContent = 'جاري الحفظ...';
      api('/payment-info', 'PUT', { text: e.target.text.value.trim() }).then(function (r) {
        msg.textContent = r.ok ? 'تم الحفظ.' : 'تعذّر الحفظ.';
      });
    });

    body.querySelectorAll('[data-code-issue]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        api('/orders/' + encodeURIComponent(btn.getAttribute('data-code-issue')) + '/code', 'POST')
          .then(function (r) { if (r.ok) render(); else alert('تعذّر توليد الكود.'); });
      });
    });

    body.querySelectorAll('form[data-redeem]').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = form.querySelector('[data-redeem-msg]');
        msg.textContent = 'جاري التحقق...';
        api('/redeem', 'POST', { code: form.code.value.trim().toUpperCase() }).then(function (r) {
          if (r.ok) { render(); return; }
          var code = r.body && r.body.error;
          msg.textContent = code === 'too_many_attempts' ? 'محاولات كثيرة. انتظر 15 دقيقة.' : 'الكود غير صحيح لحسابك.';
        });
      });
    });

    body.querySelectorAll('[data-order-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        api('/orders/' + encodeURIComponent(btn.getAttribute('data-order-id')), 'PUT', { status: btn.getAttribute('data-order-act') })
          .then(function (r) { if (r.ok) render(); else alert('تعذّر تنفيذ الإجراء.'); });
      });
    });

    body.querySelectorAll('[data-lessons]').forEach(function (btn) {
      btn.addEventListener('click', function () { openLessons(btn.getAttribute('data-lessons'), ctx.manage); });
    });

    body.querySelectorAll('[data-prod-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!confirm('حذف هذا المنتج؟ تنحذف معه الطلبات المرتبطة به.')) return;
        api('/products/' + encodeURIComponent(btn.getAttribute('data-prod-del')), 'DELETE').then(function (r) {
          if (r.ok) render(); else alert('تعذّر الحذف.');
        });
      });
    });

    body.querySelectorAll('[data-prod-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-prod-edit');
        var p = ctx.items.find(function (x) { return x.id === id; });
        var card = body.querySelector('[data-card="' + id + '"]');
        if (!p || !card) return;
        card.outerHTML = '<div class="card" data-card="' + esc(id) + '">' + productFormHtml(p) + '</div>';
        var form = body.querySelector('form[data-prod-form="' + id + '"]');
        submitProduct(form, id);
        form.querySelector('[data-prod-cancel]').addEventListener('click', render);
      });
    });

    body.querySelectorAll('[data-buy]').forEach(function (btn) {
      btn.addEventListener('click', function () { openBuy(btn.getAttribute('data-buy'), ctx); });
    });
  }

  function submitProduct(form, id) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = form.querySelector('[data-prod-msg]');
      var payload = {
        title: form.title.value.trim(), kind: form.kind.value,
        priceSyp: Number(form.priceSyp.value), description: form.description.value.trim(),
        contactWhatsapp: form.contactWhatsapp.value.replace(/[\s-]/g, ''),
        imageUrl: form.imageUrl.value.trim()
      };
      msg.textContent = 'جاري الحفظ...';
      var req = id ? api('/products/' + encodeURIComponent(id), 'PUT', payload) : api('/products', 'POST', payload);
      req.then(function (r) {
        if (r.ok) render(); else msg.textContent = 'تعذّر الحفظ، تأكد من البيانات.';
      });
    });
  }

  // YouTube ID from a full link or a bare ID
  function youtubeIdFrom(text) {
    var t = String(text || '').trim();
    var m = t.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
    return /^[A-Za-z0-9_-]{11}$/.test(t) ? t : '';
  }

  function playerHtml(id) {
    return '<div class="lesson-player"><iframe src="https://www.youtube-nocookie.com/embed/' + esc(id) +
      '?rel=0&modestbranding=1" title="درس" allow="encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>';
  }

  function openLessons(productId, manage) {
    var panel = document.getElementById('buyPanel');
    var card = document.querySelector('[data-card="' + productId + '"]');
    var target = panel && !manage ? panel : document.getElementById('lessonsPanel');
    if (!target) {
      target = document.createElement('div');
      target.id = 'lessonsPanel';
      if (card) card.insertAdjacentElement('afterend', target);
      else document.getElementById('prodBody').appendChild(target);
    }
    target.innerHTML = '<div class="card"><p class="muted">جاري التحميل...</p></div>';
    api('/products/' + encodeURIComponent(productId) + '/lessons', 'GET').then(function (r) {
      if (!r.ok) { target.innerHTML = '<div class="card"><p class="muted">ما عندك صلاحية لعرض هذه الدروس.</p></div>'; return; }
      var list = r.body.lessons || [];
      var html = '<div class="card"><h3>الدروس</h3>';
      if (!list.length) html += '<p class="muted">لا توجد دروس بعد.</p>';
      list.forEach(function (l) {
        html += '<div class="lesson-row"><strong>' + esc(l.title) + '</strong>' +
          '<div class="row-actions"><button class="btn-ghost" data-play="' + esc(l.youtubeId) + '">تشغيل</button>' +
          (manage ? '<button class="btn-ghost" data-lesson-del="' + esc(l.id) + '">حذف</button>' : '') + '</div></div>';
      });
      html += '<div class="lesson-stage"></div>';
      if (manage) {
        html += '<form class="form-grid" id="lessonForm"><label>عنوان الدرس<input class="settings-input" name="title" maxlength="200" required></label>' +
          '<label>رابط الفيديو على يوتيوب (غير مدرج)<input class="settings-input" name="link" dir="ltr" required></label>' +
          '<button class="btn-primary" type="submit">إضافة الدرس</button><p class="muted" id="lessonMsg"></p></form>';
      }
      html += '</div>';
      target.innerHTML = html;
      target.querySelectorAll('[data-play]').forEach(function (b) {
        b.addEventListener('click', function () {
          target.querySelector('.lesson-stage').innerHTML = playerHtml(b.getAttribute('data-play'));
        });
      });
      target.querySelectorAll('[data-lesson-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (!confirm('حذف هذا الدرس؟')) return;
          api('/lessons/' + encodeURIComponent(b.getAttribute('data-lesson-del')), 'DELETE').then(function (x) {
            if (x.ok) openLessons(productId, manage); else alert('تعذّر الحذف.');
          });
        });
      });
      var form = target.querySelector('#lessonForm');
      if (form) form.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = document.getElementById('lessonMsg');
        var yt = youtubeIdFrom(form.link.value);
        if (!yt) { msg.textContent = 'الرابط غير صحيح.'; return; }
        api('/products/' + encodeURIComponent(productId) + '/lessons', 'POST', { title: form.title.value.trim(), youtubeId: yt })
          .then(function (x) { if (x.ok) openLessons(productId, manage); else msg.textContent = 'تعذّر الحفظ.'; });
      });
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function openBuy(productId, ctx) {
    var panel = document.getElementById('buyPanel');
    if (!panel) return;
    panel.innerHTML = '<div class="card"><h3>طريقة الدفع</h3>' +
      '<p style="white-space:pre-wrap">' + esc(ctx.payText || 'لم تُضف تعليمات الدفع بعد.') + '</p>' +
      '<form id="buyForm" class="form-grid">' +
      '<label>رقم العملية أو اسم المرسل من شام كاش<input class="settings-input" name="proof" maxlength="200" required></label>' +
      '<button class="btn-primary" type="submit">إرسال طلب الشراء</button>' +
      '<p class="muted" id="buyMsg"></p></form></div>';
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('buyForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = document.getElementById('buyMsg');
      msg.textContent = 'جاري الإرسال...';
      api('/orders', 'POST', { productId: productId, proof: e.target.proof.value.trim() }).then(function (r) {
        if (r.ok) { render(); return; }
        var code = r.body && r.body.error;
        msg.textContent = code === 'already_pending' ? 'عندك طلب قيد المراجعة لهذا المنتج.'
          : code === 'already_owned' ? 'هذا المنتج مشترى عندك.' : 'تعذّر الإرسال، حاول مرة ثانية.';
      });
    });
  }

  // Owner bell in the header: shows how many orders wait for a code, and opens the products page
  function setupBell() {
    var actions = document.querySelector('.header-actions');
    if (!actions) return;
    api('/auth/me', 'GET').then(function (me) {
      if (!me.ok || !me.body.user || !me.body.user.isOwner) return;
      api('/orders', 'GET').then(function (r) {
        var pending = r.ok ? (r.body.orders || []).filter(function (o) { return o.status === 'pending'; }).length : 0;
        var bell = document.createElement('button');
        bell.className = 'icon-btn bell-btn';
        bell.id = 'ownerBell';
        bell.setAttribute('aria-label', 'الإشعارات');
        bell.textContent = '🔔';
        if (pending) bell.innerHTML += '<span class="bell-count">' + pending + '</span>';
        bell.addEventListener('click', function () { location.hash = '#/products'; });
        actions.insertBefore(bell, actions.firstChild);
      });
    });
  }

  window.Products = { render: render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupBell); else setupBell();
})();
