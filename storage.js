// ===== Storage Layer =====
const PREFIX = 'zakir.';
const listeners = new Set();

const defaultSettings = {
  name: 'E',
  theme: 'light',
  color: 'green-white',
  lang: 'ar',
  numberStyle: 'latin',
  weekStart: 6,
  dailyGoal: 0,
  showBreakHours: false,
  soundEnabled: true,
  soundTone: 'calm',
  ringLocked: true
};

function storeGet(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch (e) { return fallback; }
}

function storeSet(key, value) {
  localStorage.setItem(PREFIX + key, JSON.stringify(value));
  listeners.forEach(fn => fn(key, value));
}

function storeRemove(key) {
  localStorage.removeItem(PREFIX + key);
  listeners.forEach(fn => fn(key, null));
}

function storeSubscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function storeClearAll() {
  Object.keys(localStorage)
    .filter(k => k.startsWith(PREFIX))
    .forEach(k => localStorage.removeItem(k));
  listeners.forEach(fn => fn('*', null));
}

function getSettings() {
  return Object.assign({}, defaultSettings, storeGet('settings', {}));
}

function saveSettings(patch) {
  const next = Object.assign({}, getSettings(), patch);
  storeSet('settings', next);
  return next;
}

function getToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function toISODate(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function formatDate(date, lang) {
  const d = new Date(date);
  const locale = (lang || 'ar') === 'ar' ? 'ar-EG' : 'en-US';
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  }).format(d);
}

function formatShortDate(date, lang) {
  const d = new Date(date);
  const locale = (lang || 'ar') === 'ar' ? 'ar-EG' : 'en-US';
  return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(d);
}

function getWeekdayShort(dayIndex, lang) {
  const ar = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  const en = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return ((lang || 'ar') === 'ar' ? ar : en)[dayIndex];
}

function getWeekdayInitial(dayIndex, lang) {
  const ar = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
  const en = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  return ((lang || 'ar') === 'ar' ? ar : en)[dayIndex];
}

function formatNumber(num, style) {
  if (style === 'arabic') {
    return String(num).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  }
  return String(num);
}

function ensureSeed() {
  if (!storeGet('settings', null)) storeSet('settings', defaultSettings);
  if (!storeGet('subjects', null)) storeSet('subjects', []);
  if (!storeGet('sessions', null)) storeSet('sessions', []);
  if (!storeGet('tasks', null)) storeSet('tasks', []);
  if (!storeGet('exams', null)) storeSet('exams', []);
  if (!storeGet('notes', null)) storeSet('notes', []);
}

window.Store = {
  get: storeGet,
  set: storeSet,
  remove: storeRemove,
  subscribe: storeSubscribe,
  clearAll: storeClearAll,
  getSettings: getSettings,
  saveSettings: saveSettings,
  getToday: getToday,
  toISODate: toISODate,
  formatDate: formatDate,
  formatShortDate: formatShortDate,
  getWeekdayShort: getWeekdayShort,
  getWeekdayInitial: getWeekdayInitial,
  formatNumber: formatNumber,
  ensureSeed: ensureSeed
};