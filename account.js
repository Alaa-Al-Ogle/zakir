// Accounts: sign up, sign in, sign out, and a snapshot sync of app data.
(function () {
  var PREFIX = 'zakir.';
  var ACCOUNT_KEY = 'zakir.account';
  var DATA_KEYS = ['subjects', 'sessions', 'tasks', 'exams', 'notes', 'files', 'videos'];

  var dict = {
    ar: {
      title: 'الحساب', login: 'تسجيل الدخول', register: 'إنشاء حساب', name: 'الاسم',
      email: 'البريد الإلكتروني', password: 'كلمة المرور (8 أحرف على الأقل)',
      submit_login: 'دخول', submit_register: 'إنشاء الحساب', logout: 'تسجيل الخروج',
      signed_in_as: 'مسجّل الدخول باسم', sync_on: 'بياناتك تُحفظ في حسابك تلقائياً.',
      sync_pending: 'بعض التغييرات لم تُحفظ بعد، وسنحاول مرة أخرى.',
      sync_note: 'الملفات والفيديوهات المرفقة تبقى على الجهاز الذي رفعتها منه.',
      replace_confirm: 'في هذا الجهاز بيانات، وفي حسابك نسخة أيضاً. اضغط "موافق" لاستبدال بيانات الجهاز بنسخة الحساب، أو "إلغاء" لرفع بيانات هذا الجهاز وتعويض النسخة في الحساب.',
      e_network: 'تعذّر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.',
      e_invalid_email: 'البريد الإلكتروني غير صالح.',
      e_short_password: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.',
      e_name_required: 'اكتب اسماً (حتى 60 حرفاً).',
      e_email_taken: 'هذا البريد مسجّل بالفعل. سجّل الدخول بدلاً من ذلك.',
      e_invalid_credentials: 'البريد أو كلمة المرور غير صحيحة.',
      e_too_many_attempts: 'محاولات كثيرة فاشلة. انتظر 15 دقيقة ثم حاول مرة ثانية.',
      e_server: 'حدث خطأ في الخادم. حاول لاحقاً.',
      switch_to_register: 'ليس لديك حساب؟ أنشئ واحداً.', busy: 'جاري التنفيذ...',
      devices: 'الأجهزة المسجّلة الدخول', this_device: 'هذا الجهاز', last_seen: 'آخر نشاط', sign_out_device: 'تسجيل الخروج من هذا الجهاز'
    },
    en: {
      title: 'Account', login: 'Sign in', register: 'Create account', name: 'Name',
      email: 'Email', password: 'Password (at least 8 characters)',
      submit_login: 'Sign in', submit_register: 'Create account', logout: 'Sign out',
      signed_in_as: 'Signed in as', sync_on: 'Your data is saved to your account automatically.',
      sync_pending: 'Some changes are not saved yet. We will retry.',
      sync_note: 'Attached files and videos stay on the device where they were added.',
      replace_confirm: 'This device has data, and your account has a copy too. OK replaces this device\'s data with the account copy. Cancel uploads this device\'s data and overwrites the account copy.',
      e_network: 'Could not connect. Check your internet and try again.',
      e_invalid_email: 'Invalid email address.',
      e_short_password: 'Password must be at least 8 characters.',
      e_name_required: 'Enter a name (up to 60 characters).',
      e_email_taken: 'This email is already registered. Sign in instead.',
      e_invalid_credentials: 'Wrong email or password.',
      e_too_many_attempts: 'Too many failed attempts. Wait 15 minutes and try again.',
      e_server: 'Server error. Try again later.',
      switch_to_register: 'No account? Create one.', busy: 'Please wait...',
      devices: 'Signed-in devices', this_device: 'This device', last_seen: 'Last active', sign_out_device: 'Sign out this device'
    }
  };

  var account = null;
  var applying = false;
  var pushTimer = null;
  var syncState = 'ok';
  var mode = 'login';
  var busy = false;
  var error = '';
  var mountEl = null;

  function noop() {}
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function tr(key) {
    var d = dict[I18n.getLang()] || dict.ar;
    return d[key] || dict.ar[key] || key;
  }
  function errText(code) { return tr('e_' + code) === 'e_' + code ? tr('e_server') : tr('e_' + code); }

  function api(path, method, body) {
    var opts = { method: method, credentials: 'same-origin', cache: 'no-store', headers: {} };
    if (body !== undefined) {
      opts.headers['content-type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    return fetch('/api' + path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        return { ok: r.ok, status: r.status, body: j };
      });
    });
  }

  // ----- local data snapshot -----
  function localSnapshot() {
    var out = {};
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k.indexOf(PREFIX) === 0 && k !== ACCOUNT_KEY) out[k] = localStorage.getItem(k);
    }
    return out;
  }

  function hasData(snap) {
    return DATA_KEYS.some(function (name) {
      try { return JSON.parse(snap[PREFIX + name] || '[]').length > 0; } catch (e) { return false; }
    });
  }

  function replaceLocal(snap) {
    applying = true;
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf(PREFIX) === 0 && k !== ACCOUNT_KEY) localStorage.removeItem(k);
      });
      Object.keys(snap).forEach(function (k) {
        if (k.indexOf(PREFIX) === 0 && k !== ACCOUNT_KEY && typeof snap[k] === 'string') {
          localStorage.setItem(k, snap[k]);
        }
      });
    } finally {
      applying = false;
    }
  }

  // ----- account state -----
  function setAccount(user) {
    account = user;
    if (user) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(user));
    else localStorage.removeItem(ACCOUNT_KEY);
    render();
  }

  function cachedAccount() {
    try { return JSON.parse(localStorage.getItem(ACCOUNT_KEY)); } catch (e) { return null; }
  }

  // ----- sync -----
  function pushNow() {
    if (!account) return Promise.resolve();
    return api('/data', 'PUT', { data: localSnapshot() }).then(function (r) {
      if (r.status === 401) { setAccount(null); return; }
      syncState = r.ok ? 'ok' : 'pending';
      render();
    }).catch(function () {
      syncState = 'pending';
      render();
    });
  }

  function schedulePush() {
    if (!account || applying) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(pushNow, 1500);
  }

  // After sign-in: choose which copy wins when both sides have data
  function reconcile() {
    return api('/data', 'GET').then(function (r) {
      if (r.status === 401) { setAccount(null); return; }
      if (!r.ok) return;
      var server = r.body.data;
      var local = localSnapshot();
      if (!server) return pushNow();
      // Reload at most once per tab: a reload that starts the same check again would loop forever
      var reloadOnce = function () { sessionStorage.setItem('zakir.reconciled', '1'); location.reload(); };
      if (!hasData(local)) { replaceLocal(server); return reloadOnce(); }
      if (window.confirm(tr('replace_confirm'))) { replaceLocal(server); return reloadOnce(); }
      return pushNow();
    }).catch(noop);
  }

  function logout() {
    clearTimeout(pushTimer);
    sessionStorage.removeItem('zakir.reconciled');
    api('/auth/logout', 'POST', {}).catch(noop).then(function () {
      syncState = 'ok';
      error = '';
      setAccount(null);
    });
  }

  // ----- UI -----
  function mount(el) {
    mountEl = el;
    render();
  }

  function render() {
    if (!mountEl || !mountEl.isConnected) return;
    if (account) return renderSignedIn();
    renderForm();
  }

  function renderSignedIn() {
    mountEl.innerHTML =
      '<h3>' + tr('title') + '</h3>' +
      '<p>' + tr('signed_in_as') + ': <strong>' + esc(account.name) + '</strong></p>' +
      '<p class="hint" dir="ltr">' + esc(account.email) + '</p>' +
      '<p class="hint">' + (syncState === 'pending' ? tr('sync_pending') : tr('sync_on')) + '</p>' +
      '<p class="hint">' + tr('sync_note') + '</p>' +
      '<button class="btn btn-outline" id="acctLogout" type="button">' + tr('logout') + '</button>' +
      '<h4 class="devices-title">تغيير كلمة المرور</h4>' +
      '<form id="pwForm" class="form-grid">' +
      '<input class="settings-input" type="password" name="current" placeholder="كلمة المرور الحالية" required autocomplete="current-password">' +
      '<input class="settings-input" type="password" name="next" placeholder="كلمة المرور الجديدة (8 أحرف على الأقل)" minlength="8" required autocomplete="new-password">' +
      '<button class="btn btn-outline" type="submit">تغيير</button><p class="hint" id="pwMsg"></p></form>' +
      '<h4 class="devices-title">' + tr('devices') + '</h4>' +
      '<div id="acctDevices" class="devices"></div>';
    mountEl.querySelector('#acctLogout').addEventListener('click', logout);
    mountEl.querySelector('#pwForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, msg = mountEl.querySelector('#pwMsg');
      msg.textContent = '...';
      api('/auth/change-password', 'POST', { current: f.current.value, next: f.next.value }).then(function (r) {
        if (r.ok) { f.reset(); msg.textContent = 'تم تغيير كلمة المرور.'; return; }
        msg.textContent = r.body && r.body.error === 'invalid_credentials' ? 'كلمة المرور الحالية غير صحيحة.' : 'تعذّر التغيير، تأكد من كلمة المرور الجديدة.';
      });
    });
    loadDevices();
  }

  // Sign-in sessions of this account only (each device that is signed in)
  function loadDevices() {
    api('/auth/sessions', 'GET').then(function (r) {
      var box = mountEl && mountEl.querySelector('#acctDevices');
      if (!box) return;
      if (r.status === 401) return setAccount(null);
      if (!r.ok) { box.innerHTML = '<p class="hint">' + esc(tr('e_server')) + '</p>'; return; }
      box.innerHTML = r.body.sessions.map(function (x) {
        return '<div class="device-row"><div><strong>' + esc(x.device) + '</strong>' +
          (x.current ? ' <span class="device-now">' + esc(tr('this_device')) + '</span>' : '') +
          '<div class="hint">' + esc(tr('last_seen')) + ': ' + esc(new Date(x.lastSeen).toLocaleString(I18n.getLang() === 'en' ? 'en-US' : 'ar')) + '</div></div>' +
          (x.current ? '' : '<button class="btn btn-outline btn-sm" type="button" data-revoke="' + esc(x.id) + '">' + esc(tr('sign_out_device')) + '</button>') +
          '</div>';
      }).join('');
      box.querySelectorAll('[data-revoke]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          api('/auth/sessions/' + btn.getAttribute('data-revoke'), 'DELETE').then(loadDevices).catch(noop);
        });
      });
    }).catch(noop);
  }

  function renderForm() {
    var isReg = mode === 'register';
    mountEl.innerHTML =
      '<h3>' + tr('title') + '</h3>' +
      '<div class="tabs-bar">' +
      '<button class="tab-btn' + (!isReg ? ' active' : '') + '" type="button" data-m="login">' + tr('login') + '</button>' +
      '<button class="tab-btn' + (isReg ? ' active' : '') + '" type="button" data-m="register">' + tr('register') + '</button>' +
      '</div>' +
      '<form id="acctForm" novalidate>' +
      (isReg ? '<label class=\"acct-label\" for=\"acctName\">' + tr('name') + '</label><input class="settings-input" id="acctName" type="text" autocomplete="name" maxlength="60">' : '') +
      '<label class=\"acct-label\" for=\"acctEmail\">' + tr('email') + '</label>' +
      '<input class="settings-input" id="acctEmail" type="email" dir="ltr" autocomplete="email" inputmode="email">' +
      '<label class=\"acct-label\" for=\"acctPass\">' + tr('password') + '</label>' +
      '<input class="settings-input" id="acctPass" type="password" dir="ltr" autocomplete="' + (isReg ? 'new-password' : 'current-password') + '" maxlength="200">' +
      '<p class="acct-error" id="acctError" role="alert">' + esc(error) + '</p>' +
      '<button class="btn btn-primary btn-block" id="acctSubmit" type="submit"' + (busy ? ' disabled' : '') + '>' +
      (busy ? tr('busy') : isReg ? tr('submit_register') : tr('submit_login')) + '</button>' +
      '</form>';

    mountEl.querySelectorAll('[data-m]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        mode = btn.getAttribute('data-m');
        error = '';
        render();
      });
    });
    mountEl.querySelector('#acctForm').addEventListener('submit', submitForm);
  }

  function showError(msg) {
    error = msg;
    var box = mountEl && mountEl.querySelector('#acctError');
    if (box) box.textContent = msg;
  }

  function validate(name, email, pass, isReg) {
    if (isReg && (!name || name.length > 60)) return 'e_name_required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return 'e_invalid_email';
    if (pass.length < 8 || pass.length > 200) return 'e_short_password';
    return null;
  }

  function submitForm(e) {
    e.preventDefault();
    if (busy) return;
    var isReg = mode === 'register';
    var name = isReg ? mountEl.querySelector('#acctName').value.trim() : '';
    var email = mountEl.querySelector('#acctEmail').value.trim().toLowerCase();
    var pass = mountEl.querySelector('#acctPass').value;

    var problem = validate(name, email, pass, isReg);
    if (problem) return showError(tr(problem));

    busy = true;
    error = '';
    render();
    var req = isReg
      ? api('/auth/register', 'POST', { name: name, email: email, password: pass })
      : api('/auth/login', 'POST', { email: email, password: pass });

    req.then(function (r) {
      busy = false;
      if (!r.ok) {
        render();
        return showError(errText(r.body.error || 'server'));
      }
      error = '';
      setAccount(r.body.user);
      return reconcile();
    }).catch(function () {
      busy = false;
      render();
      showError(tr('e_network'));
    });
  }

  // ----- startup -----
  function start() {
    account = cachedAccount();
    render();
    api('/auth/me', 'GET').then(function (r) {
      if (r.status === 401) return setAccount(null);
      if (r.ok) {
        setAccount(r.body.user);
        if (!hasData(localSnapshot()) && !sessionStorage.getItem('zakir.reconciled')) reconcile();
      }
    }).catch(noop); // offline: keep the cached account
  }

  Store.subscribe(function (key) { if (key !== 'account') schedulePush(); });
  window.addEventListener('online', function () { if (account) pushNow(); });

  window.Account = { mount: mount };
  start();
})();
