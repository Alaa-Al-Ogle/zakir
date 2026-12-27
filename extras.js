(function () {
  var Store = window.Store;
  var I18n = window.I18n;
  var t = I18n.t;

  function calcStreak() {
    var sessions = Store.get('sessions', []).filter(function (x) { return !x.planned; });
    var dates = {};
    sessions.forEach(function (x) { if (x.date) dates[x.date] = true; });
    var streak = 0;
    var d = Store.getToday();
    while (true) {
      var iso = Store.toISODate(d);
      if (dates[iso]) { streak++; d.setDate(d.getDate() - 1); }
      else break;
    }
    return streak;
  }

  function minutesToday() {
    var today = Store.toISODate(Store.getToday());
    var sessions = Store.get('sessions', []).filter(function (x) { return !x.planned && x.date === today; });
    return sessions.reduce(function (sum, x) { return sum + (x.minutes || 0); }, 0);
  }

  function enhanceHome() {
    var app = document.getElementById('app');
    if (!app) return;
    var title = app.querySelector('.page-title');
    if (!title) return;
    if (app.querySelector('.home-summary-grid')) return;

    var s = Store.getSettings();
    var minutes = minutesToday();
    var streak = calcStreak();
    var goal = s.dailyGoal || 0;
    var percent = goal > 0 ? Math.min(100, Math.round((minutes / goal) * 100)) : 0;

    var html =
      '<div class="home-summary-grid">' +
      '<div class="home-summary-box"><div class="lbl">' + t('day_streak') + '</div><div class="val">' + Store.formatNumber(streak, s.numberStyle) + '</div></div>' +
      '<div class="home-summary-box"><div class="lbl">' + t('study_time_today') + '</div><div class="val">' + Store.formatNumber(minutes, s.numberStyle) + ' ' + t('minutes') + '</div></div>' +
      '</div>' +
      (goal > 0
        ? '<div class="card goal-progress"><div class="goal-progress-label"><span>' + t('daily_goal') + '</span><span>' +
        Store.formatNumber(minutes, s.numberStyle) + ' / ' + Store.formatNumber(goal, s.numberStyle) + ' ' + t('minutes') +
        '</span></div><div class="goal-progress-bar"><div class="goal-progress-fill" style="width:' + percent + '%"></div></div></div>'
        : '');

    title.insertAdjacentHTML('afterend', html);
  }

  function check() {
    var hash = location.hash.replace(/^#\/?/, '').split('?')[0];
    if (hash === '') enhanceHome();
  }

  window.addEventListener('hashchange', check);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', check);
  } else {
    check();
  }

  // إعادة الفحص كل ثانية (حل بسيط ومضمون)
  setInterval(check, 1000);
})();