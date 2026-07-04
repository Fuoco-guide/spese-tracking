const STORAGE_KEY = 'spese-tracking-v1';

const COLORS = { sage: '#8FA888', clay: '#C97B63', maroon: '#8B3A3A' };

const DEFAULT_CATEGORIES = [
  { id: 'casa', name: 'Casa', emoji: '🏠', budget: 0, keywords: ['affitto','bolletta','bollette','luce','gas','acqua','assicurazione','internet','wifi','condominio','rent','bill','bills','electricity','water','insurance'] },
  { id: 'trasporti', name: 'Trasporti', emoji: '🚗', budget: 0, keywords: ['benzina','treno','taxi','bus','autobus','uber','grab','parcheggio','petrol','gasoline','fuel','train','parking','flight'] },
  { id: 'spesa', name: 'Spesa', emoji: '🛒', budget: 0, keywords: ['supermercato','spesa','grocery','detergente','market','alimentari','farmacia','supermarket','groceries','pharmacy'] },
  { id: 'ristoranti', name: 'Ristoranti e svago', emoji: '🍴', budget: 0, keywords: ['ristorante','pizzeria','bar','caffe','cinema','teatro','aperitivo','gelato','pranzo','cena','restaurant','pizza','coffee','dinner','lunch','breakfast','brunch','drinks','ice cream'] },
  { id: 'extra', name: 'Extra', emoji: '✨', budget: 0, keywords: ['regalo','imprevisto','viaggio','abbonamento','gift','trip','travel','subscription','massage'] },
];

const PAY_ICONS = {
  carta: 'M3 7h18v10H3zM3 11h18M6 15h4',
  contanti: 'M3 8h18v8H3zM12 10a2 2 0 100 4 2 2 0 000-4z',
};

let DATA = loadData();
let CATEGORIES = DATA.categories && DATA.categories.length ? DATA.categories : [...DEFAULT_CATEGORIES];
if (!DATA.categories || !DATA.categories.length) { DATA.categories = CATEGORIES; saveData(); }

// merge new default keywords into categories already saved on this device
DEFAULT_CATEGORIES.forEach(def => {
  const cat = CATEGORIES.find(c => c.id === def.id);
  if (cat) cat.keywords = Array.from(new Set([...(cat.keywords || []), ...def.keywords]));
});
saveData();

const state = { view: 'dashboard', month: currentMonthKey(), category: null, editingId: null };

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { expenses: [], categories: [], exchangeRate: null, voiceLang: null };
    const parsed = JSON.parse(raw);
    return { expenses: parsed.expenses || [], categories: parsed.categories || [], exchangeRate: parsed.exchangeRate || null, voiceLang: parsed.voiceLang || null };
  } catch (e) {
    return { expenses: [], categories: [], exchangeRate: null, voiceLang: null };
  }
}
function saveData() {
  DATA.categories = CATEGORIES;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(DATA));
}

function currentMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
}
function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function formatDateShort(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
}
function euro(n) {
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(n || 0);
}
function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function expensesForMonth(monthKey) {
  return DATA.expenses.filter(e => e.date.slice(0, 7) === monthKey);
}
function expensesForCategoryMonth(catId, monthKey) {
  return expensesForMonth(monthKey).filter(e => e.category === catId);
}
function totalFor(list) {
  return list.reduce((sum, e) => sum + (e.amount || 0), 0);
}
function budgetFor(catId) {
  return (CATEGORIES.find(c => c.id === catId) || {}).budget || 0;
}
function overallBudget() {
  return CATEGORIES.reduce((sum, c) => sum + (c.budget || 0), 0);
}
function allMonthsWithData() {
  return Array.from(new Set(DATA.expenses.map(e => e.date.slice(0, 7)))).sort();
}
function generateId() {
  return 'e' + Date.now() + Math.random().toString(36).slice(2, 7);
}

function addExpense({ note, amount, date, category, payment }) {
  DATA.expenses.push({ id: generateId(), note, amount, date, category, payment });
  saveData();
}
function updateExpense(id, fields) {
  const e = DATA.expenses.find(x => x.id === id);
  if (e) Object.assign(e, fields);
  saveData();
}
function deleteExpense(id) {
  DATA.expenses = DATA.expenses.filter(x => x.id !== id);
  saveData();
}

function ringSVG(size, stroke, spent, budget) {
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const pct = budget > 0 ? Math.min(spent / budget, 1) : (spent > 0 ? 1 : 0);
  const overFraction = budget > 0 ? Math.max(0, (spent - budget) / budget) : 0;
  const isOver = budget > 0 && spent > budget;
  const spentLen = circumference * pct;
  const spentColor = isOver ? COLORS.maroon : COLORS.clay;
  const cx = size / 2, cy = size / 2;
  const spentArc = spentLen > 0
    ? `<circle cx="${cx}" cy="${cy}" r="${r}" stroke="${spentColor}" stroke-width="${stroke}" fill="none" stroke-linecap="round" stroke-dasharray="${spentLen.toFixed(1)} ${circumference.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>`
    : '';
  let overflowRing = '';
  if (isOver) {
    const r2 = r + stroke * 0.85;
    const c2 = 2 * Math.PI * r2;
    const overLen = c2 * Math.min(overFraction, 1);
    overflowRing = `<circle cx="${cx}" cy="${cy}" r="${r2}" stroke="${COLORS.maroon}" stroke-width="${(stroke * 0.4).toFixed(1)}" fill="none" stroke-linecap="round" stroke-dasharray="${overLen.toFixed(1)} ${c2.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})" opacity="0.5"/>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${cx}" cy="${cy}" r="${r}" stroke="${COLORS.sage}" stroke-width="${stroke}" fill="none"/>
    ${spentArc}${overflowRing}
  </svg>`;
}
function ringHTML(size, stroke, spent, budget, centerHTML) {
  return `<div class="ring" style="width:${size}px;height:${size}px;">
    ${ringSVG(size, stroke, spent, budget)}
    <div class="ring-center" style="width:${size}px;height:${size}px;">${centerHTML}</div>
  </div>`;
}
function ringCenterHTML(spent, budget, size) {
  const isOver = budget > 0 && spent > budget;
  const diff = Math.abs(budget - spent);
  const amountSize = Math.round(size * 0.145);
  const subSize = Math.round(size * 0.065);
  return `<div class="ring-amount" style="font-size:${amountSize}px;">${euro(diff)}</div>
    <div class="ring-sub" style="font-size:${subSize}px;">${isOver ? 'oltre il budget' : 'rimanenti di ' + euro(budget)}</div>`;
}
function categoryCenterHTML(cat) {
  return `<div class="cat-emoji-display">${cat.emoji}</div>`;
}

const MONTH_WORDS = {
  gennaio: 1, febbraio: 2, marzo: 3, aprile: 4, maggio: 5, giugno: 6, luglio: 7, agosto: 8, settembre: 9, ottobre: 10, novembre: 11, dicembre: 12,
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};
const MONTH_NAMES_RE = Object.keys(MONTH_WORDS).join('|');

function isoFromParts(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseQuickInput(text) {
  let working = ' ' + text.trim() + ' ';
  let date = todayISO();
  let amount = null;

  const relMatch = working.match(/\b(ieri|oggi|l'altro ieri|altroieri|yesterday|today)\b/i);
  if (relMatch) {
    const word = relMatch[1].toLowerCase();
    const d = new Date();
    if (word === 'ieri' || word === 'yesterday') d.setDate(d.getDate() - 1);
    else if (word !== 'oggi' && word !== 'today') d.setDate(d.getDate() - 2);
    date = isoFromParts(d.getFullYear(), d.getMonth() + 1, d.getDate());
    working = working.replace(relMatch[0], ' ');
  }

  // "il 22 settembre" / "22 september" (day first) or "september 22" (month first)
  let wordDateMatch = working.match(new RegExp(`\\b(?:il\\s+|on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_NAMES_RE})\\b`, 'i'));
  let day = null, month = null;
  if (wordDateMatch) {
    day = parseInt(wordDateMatch[1], 10);
    month = MONTH_WORDS[wordDateMatch[2].toLowerCase()];
  } else {
    wordDateMatch = working.match(new RegExp(`\\b(?:on\\s+)?(${MONTH_NAMES_RE})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i'));
    if (wordDateMatch) {
      day = parseInt(wordDateMatch[2], 10);
      month = MONTH_WORDS[wordDateMatch[1].toLowerCase()];
    }
  }
  if (wordDateMatch && day >= 1 && day <= 31) {
    date = isoFromParts(new Date().getFullYear(), month, day);
    working = working.replace(wordDateMatch[0], ' ');
  }

  const dateMatch = working.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/);
  if (dateMatch) {
    const [full, dd, mm, yy] = dateMatch;
    const year = yy ? (yy.length === 2 ? 2000 + parseInt(yy, 10) : parseInt(yy, 10)) : new Date().getFullYear();
    const day = parseInt(dd, 10), month = parseInt(mm, 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      working = working.replace(full, ' ');
    }
  }

  const amountMatch = working.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros|euro|eur)?/i);
  if (amountMatch) {
    amount = parseFloat(amountMatch[1].replace(',', '.'));
    working = working.replace(amountMatch[0], ' ');
  }

  const note = working.replace(/€/g, ' ').replace(/\b(euros|euro|eur)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  const lower = note.toLowerCase();
  let category = null;
  for (const cat of CATEGORIES) {
    if ((cat.keywords || []).some(k => new RegExp(`\\b${k}\\b`, 'i').test(lower))) { category = cat.id; break; }
  }

  return { date, amount, note, category };
}

function showView(name) {
  state.view = name;
  ['dashboard', 'category', 'analysis'].forEach(v => {
    document.getElementById(`view-${v}`).classList.toggle('hidden', name !== v);
  });
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.view === name));
  document.getElementById('fab-add').style.display = name === 'category' ? 'none' : 'flex';
  window.scrollTo(0, 0);
}
function renderCurrentView() {
  if (state.view === 'dashboard') renderDashboard();
  else if (state.view === 'category') renderCategoryView();
  else if (state.view === 'analysis') renderAnalysis();
}
function openCategory(catId) {
  state.category = catId;
  showView('category');
  renderCategoryView();
}

function renderDashboard() {
  document.getElementById('month-label').textContent = monthLabel(state.month);
  const totalSpent = totalFor(expensesForMonth(state.month));
  const totalBudget = overallBudget();
  document.getElementById('overall-wheel').innerHTML =
    ringHTML(208, 18, totalSpent, totalBudget, ringCenterHTML(totalSpent, totalBudget, 208));

  const grid = document.getElementById('category-grid');
  grid.innerHTML = '';
  CATEGORIES.forEach(cat => {
    const spent = totalFor(expensesForCategoryMonth(cat.id, state.month));
    const budget = budgetFor(cat.id);
    const over = budget > 0 && spent > budget;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'category-card';
    card.innerHTML = `
      ${ringHTML(76, 8, spent, budget, categoryCenterHTML(cat))}
      <div class="cat-name">${escapeHTML(cat.name)}</div>
      <div class="cat-figure ${over ? 'over' : ''}">${euro(spent)} / ${euro(budget)}</div>
    `;
    card.addEventListener('click', () => openCategory(cat.id));
    grid.appendChild(card);
  });
}

function renderCategoryView() {
  const cat = CATEGORIES.find(c => c.id === state.category);
  if (!cat) { showView('dashboard'); return; }
  document.getElementById('category-title').textContent = `${cat.emoji} ${cat.name}`;
  const list = expensesForCategoryMonth(cat.id, state.month).sort((a, b) => b.date.localeCompare(a.date));
  const spent = totalFor(list);
  const budget = budgetFor(cat.id);
  document.getElementById('category-wheel').innerHTML =
    ringHTML(140, 14, spent, budget, ringCenterHTML(spent, budget, 140));

  const cartaTotal = totalFor(list.filter(e => e.payment === 'carta'));
  const contantiTotal = totalFor(list.filter(e => e.payment === 'contanti'));
  document.getElementById('payment-summary').innerHTML = `
    <div class="pay-stat"><strong>${euro(cartaTotal)}</strong><span>Carta</span></div>
    <div class="pay-stat"><strong>${euro(contantiTotal)}</strong><span>Contanti</span></div>
  `;
  document.getElementById('cat-add-date').value = todayISO();

  const listEl = document.getElementById('category-expense-list');
  listEl.innerHTML = '';
  if (list.length === 0) {
    listEl.innerHTML = '<li class="empty-state">Nessuna spesa questo mese.</li>';
  } else {
    list.forEach(e => listEl.appendChild(expenseRowEl(e)));
  }
}

function expenseRowEl(e) {
  const li = document.createElement('li');
  li.className = 'expense-row';
  const payIcon = PAY_ICONS[e.payment] || PAY_ICONS.carta;
  li.innerHTML = `
    <div class="ex-pay"><svg viewBox="0 0 24 24" class="icon"><path d="${payIcon}"/></svg></div>
    <div class="ex-main">
      <div class="ex-note">${escapeHTML(e.note)}</div>
      <div class="ex-date">${formatDateShort(e.date)}</div>
    </div>
    <div class="ex-amount-wrap"><div class="ex-amount">${euro(e.amount)}</div></div>
  `;
  li.addEventListener('click', () => openEditModal(e.id));
  return li;
}

function renderAnalysis() {
  const months = allMonthsWithData().slice(-6);
  const container = document.getElementById('analysis-content');

  if (months.length < 2) {
    container.innerHTML = `<div class="empty-state">Aggiungi un altro mese di spese e questa pagina inizierà a confrontare i tuoi dati.</div>`;
    return;
  }

  const thisMonth = months[months.length - 1];
  const lastMonth = months[months.length - 2];

  const thisTotals = CATEGORIES.map(cat => ({ cat, spent: totalFor(expensesForCategoryMonth(cat.id, thisMonth)), budget: budgetFor(cat.id) }));
  const lastTotals = CATEGORIES.map(cat => ({ cat, spent: totalFor(expensesForCategoryMonth(cat.id, lastMonth)) }));

  const overList = thisTotals.filter(t => t.budget > 0 && t.spent > t.budget).sort((a, b) => (b.spent - b.budget) - (a.spent - a.budget));
  const underList = thisTotals.filter(t => t.budget > 0 && t.spent <= t.budget).sort((a, b) => (a.spent - a.budget) - (b.spent - b.budget));
  const deltas = thisTotals.map(t => ({ cat: t.cat, delta: t.spent - lastTotals.find(l => l.cat.id === t.cat.id).spent }));
  const biggestIncrease = deltas.slice().sort((a, b) => b.delta - a.delta)[0];
  const biggestDecrease = deltas.slice().sort((a, b) => a.delta - b.delta)[0];

  const insights = [];
  if (overList[0]) insights.push({ up: true, text: `${overList[0].cat.emoji} ${overList[0].cat.name} ha superato il budget di ${euro(overList[0].spent - overList[0].budget)} questo mese.` });
  if (underList[0]) insights.push({ up: false, text: `${underList[0].cat.emoji} ${underList[0].cat.name} è rimasto ${euro(underList[0].budget - underList[0].spent)} sotto il budget.` });
  if (biggestIncrease && biggestIncrease.delta > 0) insights.push({ up: true, text: `${biggestIncrease.cat.emoji} ${biggestIncrease.cat.name} è aumentato di ${euro(biggestIncrease.delta)} rispetto a ${monthLabel(lastMonth)}.` });
  if (biggestDecrease && biggestDecrease.delta < 0) insights.push({ up: false, text: `${biggestDecrease.cat.emoji} ${biggestDecrease.cat.name} è diminuito di ${euro(Math.abs(biggestDecrease.delta))} rispetto a ${monthLabel(lastMonth)}, ottimo risparmio.` });

  const insightsHTML = insights.map(i => `
    <li class="insight-row ${i.up ? 'up' : 'down'}">
      <svg viewBox="0 0 24 24" class="icon"><path d="${i.up ? 'M12 19V5M5 12l7-7 7 7' : 'M12 5v14M19 12l-7 7-7-7'}"/></svg>
      <span>${i.text}</span>
    </li>`).join('');

  const head = '<tr><th></th>' + months.map(m => `<th>${monthLabel(m).slice(0, 3)}</th>`).join('') + '</tr>';
  const rows = CATEGORIES.map(cat => {
    const budget = budgetFor(cat.id);
    const cells = months.map(m => {
      const spent = totalFor(expensesForCategoryMonth(cat.id, m));
      if (budget <= 0) return '<td class="cell cell-empty">&middot;</td>';
      const diff = spent - budget;
      let cls = diff > budget * 0.5 ? 'cell-over' : diff > 0 ? 'cell-over-light' : 'cell-under';
      return `<td class="cell ${cls}">${diff > 0 ? '+' + Math.round(diff) : Math.round(diff)}</td>`;
    }).join('');
    return `<tr><td class="row-label">${cat.emoji} ${escapeHTML(cat.name)}</td>${cells}</tr>`;
  }).join('');

  container.innerHTML = `
    <ul class="insight-list">${insightsHTML}</ul>
    <div class="analysis-grid-wrap"><table class="analysis-grid">${head}${rows}</table></div>
  `;
}

function wireToggleGroup(id) {
  document.querySelectorAll(`#${id} .toggle-btn`).forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll(`#${id} .toggle-btn`).forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
}
function setActiveToggle(id, value) {
  document.querySelectorAll(`#${id} .toggle-btn`).forEach(b => b.classList.toggle('active', b.dataset.value === value));
}
function getActiveToggle(id) {
  const el = document.querySelector(`#${id} .toggle-btn.active`) || document.querySelector(`#${id} .toggle-btn`);
  return el ? el.dataset.value : null;
}

function renderCategoryChips(containerId, selectedId) {
  const wrap = document.getElementById(containerId);
  wrap.innerHTML = '';
  CATEGORIES.forEach(cat => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip' + (cat.id === selectedId ? ' active' : '');
    chip.dataset.value = cat.id;
    chip.innerHTML = `${cat.emoji} ${escapeHTML(cat.name)}`;
    chip.addEventListener('click', () => {
      wrap.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
    });
    wrap.appendChild(chip);
  });
}
function getSelectedChip(containerId) {
  const active = document.querySelector(`#${containerId} .chip.active`);
  return active ? active.dataset.value : null;
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2500);
}

function applyParsedToQuickForm(text) {
  const parsed = parseQuickInput(text);
  document.getElementById('quick-note').value = parsed.note;
  if (parsed.amount != null) document.getElementById('quick-amount').value = parsed.amount;
  if (parsed.date) document.getElementById('quick-date').value = parsed.date;
  if (parsed.category) renderCategoryChips('quick-category-chips', parsed.category);
  const cat = CATEGORIES.find(c => c.id === parsed.category);
  document.getElementById('quick-preview').textContent = parsed.amount != null
    ? `${euro(parsed.amount)} · ${cat ? cat.emoji + ' ' + cat.name : 'scegli categoria'} · ${formatDateShort(parsed.date)}`
    : '';
}

let recognition = null;
let listening = false;

function voiceLang() {
  return DATA.voiceLang || 'it-IT';
}

function setListening(on) {
  listening = on;
  const btn = document.getElementById('btn-voice');
  const input = document.getElementById('quick-add-input');
  btn.classList.toggle('listening', on);
  const isIT = voiceLang() === 'it-IT';
  input.placeholder = on ? (isIT ? 'Ti ascolto…' : 'Listening…') : 'es. benzina 15 22/09';
}

function updateLangPill() {
  document.getElementById('btn-voice-lang').textContent = voiceLang() === 'it-IT' ? 'IT' : 'EN';
}

function setupVoice() {
  const btn = document.getElementById('btn-voice');
  const langBtn = document.getElementById('btn-voice-lang');
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { btn.style.display = 'none'; langBtn.style.display = 'none'; return; }

  updateLangPill();
  langBtn.addEventListener('click', () => {
    DATA.voiceLang = voiceLang() === 'it-IT' ? 'en-US' : 'it-IT';
    saveData();
    updateLangPill();
    if (listening) recognition.stop();
  });

  recognition = new SR();
  recognition.lang = voiceLang();
  recognition.interimResults = true;
  recognition.continuous = false;

  recognition.addEventListener('result', (ev) => {
    let transcript = '';
    for (const res of ev.results) transcript += res[0].transcript;
    transcript = transcript.trim();
    document.getElementById('quick-add-input').value = transcript;
    applyParsedToQuickForm(transcript);
  });
  recognition.addEventListener('end', () => setListening(false));
  recognition.addEventListener('error', (ev) => {
    setListening(false);
    if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
      showToast('Consenti l\'accesso al microfono per dettare le spese');
    } else if (ev.error === 'no-speech') {
      showToast('Non ho sentito nulla, riprova');
    }
  });

  btn.addEventListener('click', () => {
    if (listening) { recognition.stop(); return; }
    document.getElementById('quick-add-input').blur();
    recognition.lang = voiceLang();
    try { recognition.start(); setListening(true); } catch (e) {}
  });
}

function openQuickAdd() {
  document.getElementById('form-quick-add').reset();
  document.getElementById('quick-add-input').value = '';
  document.getElementById('quick-preview').textContent = '';
  document.getElementById('quick-date').value = todayISO();
  renderCategoryChips('quick-category-chips', null);
  setActiveToggle('quick-payment', 'carta');
  document.getElementById('modal-add').classList.remove('hidden');
  document.getElementById('quick-add-input').focus();
}
function closeQuickAdd() {
  if (listening && recognition) recognition.stop();
  document.getElementById('modal-add').classList.add('hidden');
}

function openEditModal(id) {
  const e = DATA.expenses.find(x => x.id === id);
  if (!e) return;
  state.editingId = id;
  document.getElementById('edit-note').value = e.note;
  document.getElementById('edit-amount').value = e.amount;
  document.getElementById('edit-date').value = e.date;
  renderCategoryChips('edit-category-chips', e.category);
  setActiveToggle('edit-payment', e.payment || 'carta');
  document.getElementById('modal-edit').classList.remove('hidden');
}
function closeEditModal() {
  document.getElementById('modal-edit').classList.add('hidden');
  state.editingId = null;
}

function renderCategoryEditor() {
  const wrap = document.getElementById('category-editor');
  wrap.innerHTML = '';
  CATEGORIES.forEach((cat, i) => {
    const card = document.createElement('div');
    card.className = 'cat-edit-card';
    card.dataset.index = i;
    card.innerHTML = `
      <div class="cat-edit-header">
        <input class="cat-edit-emoji" type="text" value="${escapeHTML(cat.emoji)}" maxlength="2" placeholder="🏠" title="Digita un emoji">
        <input class="cat-edit-name" type="text" value="${escapeHTML(cat.name)}" placeholder="Nome categoria">
        <button type="button" class="icon-btn cat-edit-delete" aria-label="Elimina">
          <svg viewBox="0 0 24 24" class="icon"><path d="M3 6h18M19 6l-1 14H6L5 6M8 6V4h8v2"/></svg>
        </button>
      </div>
      <div class="cat-edit-footer">
        <span class="cat-edit-budget-label">Budget mensile (€)</span>
        <input class="cat-edit-budget" type="number" min="0" step="1" value="${cat.budget || ''}" placeholder="0">
      </div>
    `;
    card.querySelector('.cat-edit-delete').addEventListener('click', () => {
      if (CATEGORIES.length <= 1) { showToast('Deve restare almeno una categoria'); return; }
      CATEGORIES.splice(i, 1);
      renderCategoryEditor();
    });
    wrap.appendChild(card);
  });
}

function saveSettingsFromEditor() {
  const cards = document.querySelectorAll('.cat-edit-card');
  cards.forEach((card, i) => {
    const emoji = card.querySelector('.cat-edit-emoji').value.trim() || '📌';
    const name = card.querySelector('.cat-edit-name').value.trim() || `Categoria ${i + 1}`;
    const budget = parseFloat(card.querySelector('.cat-edit-budget').value) || 0;
    CATEGORIES[i] = { ...CATEGORIES[i], emoji, name, budget };
  });
  saveData();
  renderCurrentView();
}

function openSettingsModal() {
  renderCategoryEditor();
  document.getElementById('modal-settings').classList.remove('hidden');
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

function init() {
  wireToggleGroup('cat-add-payment');
  wireToggleGroup('quick-payment');
  wireToggleGroup('edit-payment');
  document.getElementById('cat-add-date').value = todayISO();

  document.getElementById('btn-back').addEventListener('click', () => { showView('dashboard'); renderDashboard(); });
  document.querySelectorAll('.tab-btn').forEach(btn => btn.addEventListener('click', () => { showView(btn.dataset.view); renderCurrentView(); }));
  document.getElementById('month-prev').addEventListener('click', () => { state.month = shiftMonth(state.month, -1); renderCurrentView(); });
  document.getElementById('month-next').addEventListener('click', () => { state.month = shiftMonth(state.month, 1); renderCurrentView(); });

  document.getElementById('fab-add').addEventListener('click', openQuickAdd);
  document.getElementById('btn-cancel-add').addEventListener('click', closeQuickAdd);
  document.getElementById('quick-add-input').addEventListener('input', (ev) => {
    applyParsedToQuickForm(ev.target.value);
  });
  setupVoice();
  document.getElementById('form-quick-add').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const note = document.getElementById('quick-note').value.trim();
    const amount = parseFloat(document.getElementById('quick-amount').value);
    const date = document.getElementById('quick-date').value || todayISO();
    const category = getSelectedChip('quick-category-chips');
    const payment = getActiveToggle('quick-payment');
    if (!note || isNaN(amount) || !category) { showToast('Inserisci descrizione, importo e categoria'); return; }
    addExpense({ note, amount, date, category, payment });
    closeQuickAdd();
    renderCurrentView();
    showToast(`Salvato in ${CATEGORIES.find(c => c.id === category)?.name || ''}`);
  });

  document.getElementById('form-category-add').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const note = document.getElementById('cat-add-note').value.trim();
    const amount = parseFloat(document.getElementById('cat-add-amount').value);
    const date = document.getElementById('cat-add-date').value || todayISO();
    const payment = getActiveToggle('cat-add-payment');
    if (!note || isNaN(amount)) return;
    addExpense({ note, amount, date, category: state.category, payment });
    ev.target.reset();
    document.getElementById('cat-add-date').value = todayISO();
    setActiveToggle('cat-add-payment', 'carta');
    renderCategoryView();
    showToast(`Salvato`);
  });

  document.getElementById('form-edit').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const note = document.getElementById('edit-note').value.trim();
    const amount = parseFloat(document.getElementById('edit-amount').value);
    const date = document.getElementById('edit-date').value;
    const category = getSelectedChip('edit-category-chips');
    const payment = getActiveToggle('edit-payment');
    if (!note || isNaN(amount) || !category) return;
    updateExpense(state.editingId, { note, amount, date, category, payment });
    closeEditModal();
    renderCurrentView();
    showToast('Aggiornato');
  });
  document.getElementById('btn-delete-expense').addEventListener('click', () => {
    if (confirm('Eliminare questa spesa?')) {
      deleteExpense(state.editingId);
      closeEditModal();
      renderCurrentView();
      showToast('Eliminata');
    }
  });

  document.getElementById('btn-settings').addEventListener('click', openSettingsModal);
  document.getElementById('btn-close-settings').addEventListener('click', () => {
    document.getElementById('modal-settings').classList.add('hidden');
  });
  document.getElementById('btn-save-settings').addEventListener('click', () => {
    saveSettingsFromEditor();
    document.getElementById('modal-settings').classList.add('hidden');
    showToast('Impostazioni salvate');
  });
  document.getElementById('btn-add-category').addEventListener('click', () => {
    CATEGORIES.push({ id: 'cat' + Date.now(), name: 'Nuova', emoji: '📌', budget: 0, keywords: [] });
    renderCategoryEditor();
  });

  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (ev) => { if (ev.target === overlay) overlay.classList.add('hidden'); });
  });

  showView('dashboard');
  renderDashboard();

  const hasBudget = CATEGORIES.some(c => (c.budget || 0) > 0);
  if (!hasBudget) openSettingsModal();

  registerServiceWorker();
}

document.addEventListener('DOMContentLoaded', init);
