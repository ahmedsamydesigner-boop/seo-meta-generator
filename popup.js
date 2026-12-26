/* SEO title & meta description — reads a page, shows what is wrong, suggests AR/EN copy. */

const DEFAULTS = { key: '', model: 'gemini-3.8-flash', uiLang: 'ar' };
const LIMITS = { title: 60, description: 155 };

const I18N = {
  ar: {
    title: 'عنوان ووصف الصفحة', sub: 'عنوان ووصف جاهزين لجوجل',
    key: 'مفتاح Gemini', model: 'الموديل', save: 'حفظ', saved: 'تم',
    keyHint: 'مفتاح مجاني من',
    url: 'رابط الصفحة', read: 'اقرأ', reading: 'بيقرأ…', suggest: 'اقترح عنوان ووصف', thinking: 'بيكتب…',
    current: 'الحالة الحالية', kTitle: 'العنوان', kDesc: 'الوصف', kH1: 'H1', kWords: 'عدد الكلمات',
    none: '(لا يوجد)',
    foot: 'الصفحة تُقرأ في متصفحك؛ ما يخرج فقط هو عنوانها ونصها المختصر إلى Gemini.',
    needKey: 'محتاج مفتاح Gemini من الإعدادات.',
    needUrl: 'اكتب رابط صفحة صحيح (http أو https).',
    readFailed: 'مش قادر أقرأ الصفحة دي. جرّب رابط تاني أو افتحها في التاب واقرأها من هناك.',
    issues: {
      noTitle: 'مفيش عنوان للصفحة.',
      longTitle: 'العنوان أطول من 60 حرف.',
      shortTitle: 'العنوان قصير جدًا (أقل من 30 حرف).',
      noDesc: 'مفيش وصف (meta description).',
      longDesc: 'الوصف أطول من 155 حرف.',
      shortDesc: 'الوصف قصير جدًا (أقل من 70 حرف).',
      noH1: 'مفيش H1 في الصفحة.',
      manyH1: 'أكتر من H1 واحد.',
      thin: 'محتوى الصفحة قليل (أقل من 300 كلمة).',
      good: 'الصفحة سليمة من ناحية العنوان والوصف.'
    },
    errors: {
      'no-key': 'لا يوجد مفتاح. افتح الإعدادات.', 'bad-key': 'المفتاح مرفوض. راجعه من aistudio.google.com/apikey.',
      forbidden: 'المفتاح مش مسموح له بالموديل ده.', 'no-model': 'الموديل غير متاح للمفتاح.',
      rate: 'وصلت لحد الاستخدام المجاني. انتظر دقيقة.', server: 'خدمة Gemini متعثرة. جرّب بعد شوية.',
      network: 'لا يوجد اتصال بـ Gemini.', empty: 'الرد جه فاضي.', parse: 'الرد مش مفهوم. جرّب تاني.', api: 'فشل الطلب.'
    }
  },
  en: {
    title: 'SEO Title & Meta', sub: 'Title and description, ready for Google',
    key: 'Gemini API key', model: 'Model', save: 'Save', saved: 'Saved',
    keyHint: 'Free key from',
    url: 'Page URL', read: 'Read', reading: 'Reading…', suggest: 'Suggest title and description', thinking: 'Writing…',
    current: 'What the page has now', kTitle: 'Title', kDesc: 'Description', kH1: 'H1', kWords: 'Words',
    none: '(none)',
    foot: 'The page is read in your browser; only its title and a short extract go to Gemini.',
    needKey: 'The suggestion needs a Gemini key in Settings.',
    needUrl: 'Enter a valid page URL (http or https).',
    readFailed: 'Could not read that page. Try another URL, or open it in the tab and read it there.',
    issues: {
      noTitle: 'The page has no title.',
      longTitle: 'Title is longer than 60 characters.',
      shortTitle: 'Title is very short (under 30 characters).',
      noDesc: 'No meta description.',
      longDesc: 'Description is longer than 155 characters.',
      shortDesc: 'Description is very short (under 70 characters).',
      noH1: 'No H1 on the page.',
      manyH1: 'More than one H1.',
      thin: 'Thin content (under 300 words).',
      good: 'Title and description look healthy.'
    },
    errors: {
      'no-key': 'No key yet. Open Settings.', 'bad-key': 'That key was rejected. Check it at aistudio.google.com/apikey.',
      forbidden: 'This key cannot use that model.', 'no-model': 'That model is not available for this key.',
      rate: 'Free-tier limit reached. Wait a minute.', server: 'Gemini is having a moment. Try again.',
      network: 'No connection to Gemini.', empty: 'The model returned nothing.', parse: 'The reply was not readable. Try again.', api: 'The request failed.'
    }
  }
};

const $ = (id) => document.getElementById(id);
const el = {
  settings: $('settings'), settingsBtn: $('settingsBtn'), langBtn: $('langBtn'),
  apiKey: $('apiKey'), model: $('model'), save: $('saveSettings'), saveNote: $('saveNote'),
  url: $('url'), read: $('read'), suggest: $('suggest'), status: $('status'), error: $('error'),
  current: $('current'), curTitle: $('curTitle'), curDesc: $('curDesc'), curH1: $('curH1'), curWords: $('curWords'),
  issues: $('issues'), results: $('results'),
  arTitle: $('arTitle'), arDesc: $('arDesc'), arTitleCount: $('arTitleCount'), arDescCount: $('arDescCount'),
  enTitle: $('enTitle'), enDesc: $('enDesc'), enTitleCount: $('enTitleCount'), enDescCount: $('enDescCount'),
  keywords: $('keywords')
};

let settings = Object.assign({}, DEFAULTS);
let uiLang = 'ar';
let pageData = null;
let suggestion = null;

const t = () => I18N[uiLang];

function storageGet() {
  return new Promise((resolve) => chrome.storage.local.get(DEFAULTS, (value) => resolve(Object.assign({}, DEFAULTS, value))));
}

function storageSet(value) {
  return new Promise((resolve) => chrome.storage.local.set(value, resolve));
}

function applyLanguage() {
  const dict = t();
  document.documentElement.lang = uiLang;
  document.documentElement.dir = uiLang === 'ar' ? 'rtl' : 'ltr';
  document.body.dir = uiLang === 'ar' ? 'rtl' : 'ltr';
  $('appTitle').textContent = dict.title;
  $('appSub').textContent = dict.sub;
  $('lblKey').textContent = dict.key;
  $('lblModel').textContent = dict.model;
  $('lblUrl').textContent = dict.url;
  $('lblCurrent').textContent = dict.current;
  $('kTitle').textContent = dict.kTitle;
  $('kDesc').textContent = dict.kDesc;
  $('kH1').textContent = dict.kH1;
  $('kWords').textContent = dict.kWords;
  $('keyHint').textContent = dict.keyHint;
  $('foot').textContent = dict.foot;
  el.read.textContent = dict.read;
  el.suggest.textContent = dict.suggest;
  el.langBtn.textContent = uiLang === 'ar' ? 'EN' : 'ع';
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.getAttribute('data-i18n');
    if (dict[key]) node.textContent = dict[key];
  });
  document.querySelectorAll('.copyAll').forEach((button) => {
    button.textContent = uiLang === 'ar' ? 'نسخ' : 'Copy';
  });
  document.title = dict.title;
  if (pageData) renderCurrent(pageData);
  if (suggestion) renderSuggestion(suggestion);
}

function fillModels() {
  el.model.innerHTML = '';
  Gemini.MODELS.forEach((id) => {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = id;
    el.model.appendChild(option);
  });
}

function showError(message) {
  el.error.hidden = !message;
  el.error.textContent = message || '';
}

function copyText(text, button) {
  const done = () => {
    if (!button) return;
    const original = button.textContent;
    button.textContent = uiLang === 'ar' ? 'تم النسخ' : 'Copied';
    setTimeout(() => { button.textContent = original; }, 1100);
  };
  const fallback = () => {
    const helper = document.createElement('textarea');
    helper.value = text;
    document.body.appendChild(helper);
    helper.select();
    try { document.execCommand('copy'); } catch (_) { /* nothing else to try */ }
    helper.remove();
    done();
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(fallback);
  } else {
    fallback();
  }
}

/* ---------- reading the page ---------- */

function normalizeUrl(raw) {
  let value = String(raw || '').trim();
  if (!value) return '';
  if (!/^https?:\/\//i.test(value)) value = 'https://' + value;
  try {
    const parsed = new URL(value);
    return /^https?:$/.test(parsed.protocol) ? parsed.toString() : '';
  } catch (_) {
    return '';
  }
}

function parseHtml(html, url) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const title = (doc.querySelector('title') && doc.querySelector('title').textContent || '').trim();
  const metaDesc = doc.querySelector('meta[name="description"]');
  const ogDesc = doc.querySelector('meta[property="og:description"]');
  const description = ((metaDesc && metaDesc.getAttribute('content')) || (ogDesc && ogDesc.getAttribute('content')) || '').trim();
  const h1s = Array.from(doc.querySelectorAll('h1')).map((node) => (node.textContent || '').trim()).filter(Boolean);
  doc.querySelectorAll('script, style, noscript').forEach((node) => node.remove());
  const text = (doc.body ? doc.body.textContent : '').replace(/\s+/g, ' ').trim();
  return { url, title, description, h1s, text: text.slice(0, 8000), words: text ? text.split(' ').length : 0 };
}

function grabPageFacts() {
  const meta = document.querySelector('meta[name="description"]');
  const h1s = Array.prototype.slice.call(document.querySelectorAll('h1')).map((node) => (node.textContent || '').trim()).filter(Boolean);
  const body = document.body ? document.body.innerText : '';
  return {
    url: location.href,
    title: document.title || '',
    description: meta ? meta.getAttribute('content') || '' : '',
    h1s: h1s,
    text: body.replace(/\s+/g, ' ').trim().slice(0, 8000),
    words: body.trim() ? body.trim().split(/\s+/).length : 0
  };
}

async function readUrl(url) {
  try {
    const response = await fetch(url, { credentials: 'omit', redirect: 'follow' });
    if (response.ok) {
      const html = await response.text();
      return parseHtml(html, url);
    }
  } catch (_) { /* fall through to the tab */ }

  const tab = await new Promise((resolve) => chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => resolve(tabs && tabs[0])));
  if (tab && tab.id && tab.url === url) {
    const results = await new Promise((resolve) => {
      chrome.scripting.executeScript({ target: { tabId: tab.id }, func: grabPageFacts }, (out) => resolve(out));
    });
    if (results && results[0] && results[0].result) return results[0].result;
  }
  throw new Error('read');
}

function renderCurrent(data) {
  pageData = data;
  el.current.hidden = false;
  el.curTitle.textContent = data.title || t().none;
  el.curDesc.textContent = data.description || t().none;
  el.curH1.textContent = data.h1s.length ? data.h1s.join(' | ') : t().none;
  el.curWords.textContent = String(data.words || 0);

  const dict = t().issues;
  const issues = [];
  if (!data.title) issues.push(dict.noTitle);
  else if (data.title.length > LIMITS.title) issues.push(dict.longTitle);
  else if (data.title.length < 30) issues.push(dict.shortTitle);
  if (!data.description) issues.push(dict.noDesc);
  else if (data.description.length > LIMITS.description) issues.push(dict.longDesc);
  else if (data.description.length < 70) issues.push(dict.shortDesc);
  if (!data.h1s.length) issues.push(dict.noH1);
  else if (data.h1s.length > 1) issues.push(dict.manyH1);
  if (data.words < 300) issues.push(dict.thin);

  el.issues.innerHTML = '';
  if (!issues.length) {
    const li = document.createElement('li');
    li.className = 'ok';
    li.textContent = dict.good;
    el.issues.appendChild(li);
  } else {
    issues.forEach((text) => {
      const li = document.createElement('li');
      li.textContent = text;
      el.issues.appendChild(li);
    });
  }
  el.suggest.disabled = !settings.key;
}

function renderSuggestion(data) {
  suggestion = data;
  const setCount = (node, value, limit) => {
    node.textContent = value.length + ' / ' + limit;
    node.classList.toggle('over', value.length > limit);
  };
  el.arTitle.textContent = data.ar.title;
  el.arDesc.textContent = data.ar.description;
  el.enTitle.textContent = data.en.title;
  el.enDesc.textContent = data.en.description;
  setCount(el.arTitleCount, data.ar.title, LIMITS.title);
  setCount(el.arDescCount, data.ar.description, LIMITS.description);
  setCount(el.enTitleCount, data.en.title, LIMITS.title);
  setCount(el.enDescCount, data.en.description, LIMITS.description);
  el.keywords.innerHTML = '';
  (data.keywords || []).forEach((word) => {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = word;
    el.keywords.appendChild(chip);
  });
  el.results.hidden = false;
}

function buildPrompt(data) {
  return [
    'أنت خبير SEO عربي وإنجليزي، بتكتب عناوين وأوصاف صفحات بتظهر كاملة في نتائج جوجل بدون قص.',
    '',
    'معلومات الصفحة:',
    `- الرابط: ${data.url}`,
    `- العنوان الحالي: ${data.title || '(لا يوجد)'}`,
    `- الوصف الحالي: ${data.description || '(لا يوجد)'}`,
    `- عناوين H1: ${data.h1s.length ? data.h1s.join(' | ') : '(لا يوجد)'}`,
    `- مقتطف من النص: ${String(data.text || '').slice(0, 3500)}`,
    '',
    'القواعد:',
    `- العنوان: بين 45 و${LIMITS.title} حرفًا، الكلمة المفتاحية الأساسية في أول العنوان، بدون حشو اسم الموقع، وبدون تكرار كلمات.`,
    `- الوصف: بين 120 و${LIMITS.description} حرفًا، جملة أو جملتين، يوضح الفائدة لمن يبحث، وينتهي بدعوة لطيفة.`,
    '- نسختان: عربية وإنجليزية. كل واحدة مكتوبة لأهلها، مش ترجمة حرفية.',
    '- بدون مبالغة، بدون كل الحروف كابيتال، وبدون إيموجي.',
    '- 6 إلى 8 كلمات مفتاحية يقصدها الباحث فعلًا.',
    '',
    'أعد JSON فقط بدون أي نص قبله أو بعده:',
    '{"ar":{"title":"","description":""},"en":{"title":"","description":""},"keywords":[""]}'
  ].join('\n');
}

async function readPage() {
  showError('');
  el.suggest.disabled = true;
  const url = normalizeUrl(el.url.value);
  if (!url) {
    showError(t().needUrl);
    return;
  }
  el.read.disabled = true;
  el.status.textContent = t().reading;
  try {
    const data = await readUrl(url);
    renderCurrent(data);
    el.status.textContent = '';
    el.suggest.disabled = !settings.key;
  } catch (_) {
    showError(t().readFailed);
    el.status.textContent = '';
  } finally {
    el.read.disabled = false;
  }
}

async function suggest() {
  showError('');
  if (!settings.key) {
    showError(t().needKey);
    el.settings.hidden = false;
    return;
  }
  if (!pageData) {
    await readPage();
    if (!pageData) return;
  }
  el.suggest.disabled = true;
  el.suggest.textContent = t().thinking;
  const started = Date.now();
  try {
    const text = await Gemini.generate({
      key: settings.key,
      model: settings.model,
      prompt: buildPrompt(pageData),
      temperature: 0.6,
      maxTokens: 1200
    });
    const parsed = Gemini.parseJson(text);
    if (!parsed || !parsed.ar || !parsed.en) throw Object.assign(new Error('parse'), { code: 'parse' });
    const clean = {
      ar: { title: String(parsed.ar.title || '').trim(), description: String(parsed.ar.description || '').trim() },
      en: { title: String(parsed.en.title || '').trim(), description: String(parsed.en.description || '').trim() },
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map(String).slice(0, 10) : []
    };
    if (!clean.ar.title || !clean.en.title) throw Object.assign(new Error('parse'), { code: 'parse' });
    renderSuggestion(clean);
    el.status.textContent = ((Date.now() - started) / 1000).toFixed(1) + 's';
  } catch (error) {
    const code = error && error.code ? error.code : 'api';
    showError(t().errors[code] || t().errors.api);
  } finally {
    el.suggest.disabled = false;
    el.suggest.textContent = t().suggest;
  }
}

/* ---------- wiring ---------- */

el.settingsBtn.addEventListener('click', () => { el.settings.hidden = !el.settings.hidden; });
el.save.addEventListener('click', async () => {
  settings.key = el.apiKey.value.trim();
  settings.model = el.model.value;
  settings.uiLang = uiLang;
  await storageSet(settings);
  el.saveNote.textContent = t().saved;
  setTimeout(() => { el.saveNote.textContent = ''; }, 1400);
  if (pageData) el.suggest.disabled = !settings.key;
});
el.langBtn.addEventListener('click', async () => {
  uiLang = uiLang === 'ar' ? 'en' : 'ar';
  await storageSet({ uiLang: uiLang });
  applyLanguage();
});
el.read.addEventListener('click', readPage);
el.url.addEventListener('keydown', (event) => { if (event.key === 'Enter') readPage(); });
el.suggest.addEventListener('click', suggest);
document.querySelectorAll('.copyAll').forEach((button) => {
  button.addEventListener('click', () => {
    if (!suggestion) return;
    const side = suggestion[button.getAttribute('data-lang')];
    if (side) copyText(side.title + '\n' + side.description, button);
  });
});

(async function init() {
  settings = await storageGet();
  uiLang = settings.uiLang === 'en' ? 'en' : 'ar';
  fillModels();
  el.model.value = settings.model;
  el.apiKey.value = settings.key;
  applyLanguage();
  if (!settings.key) el.settings.hidden = false;

  const tab = await new Promise((resolve) => chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => resolve(tabs && tabs[0])));
  if (tab && /^https?:/i.test(tab.url || '')) el.url.value = tab.url;
})();
