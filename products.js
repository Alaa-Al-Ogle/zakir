// Courses catalogue. Everyone can see the list; only the owner sees the add/delete controls
// (the server decides via canManage, and it checks again on every write).
(function () {
  var KINDS = { course: 'كورس', file: 'ملف محاضرات', book: 'كتاب', tool: 'أداة' };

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

  function listHtml(items, manage) {
    if (!items.length) return '<p class="muted">لا توجد منتجات بعد.</p>';
    return items.map(function (p) {
      return '<div class="card product-card">' +
        '<div class="product-head"><strong>' + esc(p.title) + '</strong>' +
        '<span class="product-kind">' + esc(KINDS[p.kind] || p.kind) + '</span></div>' +
        (p.description ? '<p class="product-desc">' + esc(p.description) + '</p>' : '') +
        '<div class="product-foot"><span class="product-price">' + price(p.priceSyp) + '</span>' +
        (manage ? '<button class="btn-ghost" type="button" data-prod-del="' + esc(p.id) + '">حذف</button>' : '') +
        '</div></div>';
    }).join('');
  }

  function formHtml() {
    var opts = Object.keys(KINDS).map(function (k) { return '<option value="' + k + '">' + KINDS[k] + '</option>'; }).join('');
    return '<div class="card">' +
      '<h3>إضافة منتج</h3>' +
      '<form id="prodForm" class="form-grid">' +
      '<label>العنوان<input class="settings-input" name="title" maxlength="200" required></label>' +
      '<label>النوع<select class="settings-input" name="kind">' + opts + '</select></label>' +
      '<label>السعر (ل.س)<input class="settings-input" name="priceSyp" type="number" min="0" step="1" required></label>' +
      '<label>الوصف<textarea class="settings-input" name="description" rows="3" maxlength="2000"></textarea></label>' +
      '<button class="btn-primary" type="submit">إضافة المنتج</button>' +
      '<p class="muted" id="prodMsg"></p>' +
      '</form></div>';
  }

  function render() {
    var app = appEl(); if (!app) return;
    app.innerHTML = '<div class="page-head"><h1>المنتجات</h1></div><div id="prodBody"><p class="muted">جاري التحميل...</p></div>';
    api('/products', 'GET').then(function (res) {
      var body = document.getElementById('prodBody'); if (!body) return;
      if (!res.ok) { body.innerHTML = '<p class="muted">تعذّر تحميل المنتجات.</p>'; return; }
      var manage = !!res.body.canManage;
      var items = res.body.products || [];
      body.innerHTML = (manage ? formHtml() : '') + '<div class="product-list">' + listHtml(items, manage) + '</div>';
      if (!manage) return;

      document.getElementById('prodForm').addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target, msg = document.getElementById('prodMsg');
        var payload = {
          title: f.title.value.trim(), kind: f.kind.value,
          priceSyp: Number(f.priceSyp.value), description: f.description.value.trim()
        };
        msg.textContent = 'جاري الحفظ...';
        api('/products', 'POST', payload).then(function (r) {
          if (r.ok) { render(); return; }
          msg.textContent = 'تعذّر الحفظ، تأكد من البيانات.';
        });
      });
      body.querySelectorAll('[data-prod-del]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (!confirm('حذف هذا المنتج؟')) return;
          api('/products/' + encodeURIComponent(btn.getAttribute('data-prod-del')), 'DELETE').then(function (r) {
            if (r.ok) render(); else alert('تعذّر الحذف.');
          });
        });
      });
    });
  }

  window.Products = { render: render };
})();
