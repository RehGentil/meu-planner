/* ==========================================================================
   MEU PLANNER - Lógica Completa com Persistência em localStorage
   ========================================================================== */

const STORAGE_KEY = 'meu_planner_hk_v1';

const MOOD_OPTIONS = [
  '😊 Feliz', '🥰 Grata', '💪 Focada', '✨ Produtiva',
  '😌 Calma', '😴 Cansada', '😰 Ansiosa', '🥺 Sensível'
];

// Utilitários de Data (YYYY-MM-DD no fuso local)
function getTodayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().split('T')[0];
}

function addDaysISO(isoDate, delta) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d + delta);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().split('T')[0];
}

function formatDateBR(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

function getWeekdayName(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('pt-BR', { weekday: 'long' });
}

// Estado Inicial Padrão (com exemplos discretos no dia atual)
function createDefaultState() {
  const today = getTodayISO();
  const currentMonth = today.slice(0, 7);

  return {
    goals: {
      initialWeight: 62.0,
      targetWeight: 58.0,
      dailyKcalGoal: 1800
    },
    events: [
      {
        id: 'ev-1',
        title: 'Revisão de Conteúdo da Semana',
        category: 'Faculdade',
        type: 'Revisão',
        date: today,
        completed: false
      },
      {
        id: 'ev-2',
        title: 'Entrega de Trabalho Prático',
        category: 'Projeto',
        type: 'Trabalho',
        date: addDaysISO(today, 3),
        completed: false
      }
    ],
    dailyLogs: {
      [today]: {
        priorities: ['Organizar cronograma da semana', 'Beber 2L de água', 'Estudar 1h com foco'],
        tasks: [
          { id: 't-1', text: 'Revisar anotações da aula', done: true },
          { id: 't-2', text: 'Separar material de estudo', done: false }
        ],
        schedule: [
          { id: 's-1', time: '09:00', text: 'Bloco de estudo matinal' },
          { id: 's-2', time: '14:00', text: 'Aula / Atividades acadêmicas' }
        ],
        waterCups: 4,
        exercises: [
          { id: 'ex-1', text: 'Caminhada leve - 30 min', done: true }
        ],
        shopping: [
          { id: 'sh-1', text: 'Morangos e frutas', done: false },
          { id: 'sh-2', text: 'Garrafa de água', done: true }
        ],
        kcal: 1550,
        moods: ['😊 Feliz', '✨ Produtiva'],
        journal: 'Começando meu planner novo com metas leves e organizadas!'
      }
    },
    weights: [
      { id: 'w-1', date: addDaysISO(today, -7), label: 'Semana 1', weight: 62.0 },
      { id: 'w-2', date: today, label: 'Semana 2', weight: 61.4 }
    ],
    monthlyReportsMeta: {
      [currentMonth]: {
        goalsChecklist: [
          { id: 'mg-1', text: 'Manter constância nos estudos diários', done: true },
          { id: 'mg-2', text: 'Registrar alimentação e hidratação', done: false }
        ],
        reflection: ''
      }
    }
  };
}

// Carregar e Salvar no localStorage
let appState = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error('Erro ao ler localStorage:', e);
    return createDefaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
}

// Garante estrutura válida para qualquer data no Planejador Diário
function ensureDailyLog(dateISO) {
  if (!appState.dailyLogs[dateISO]) {
    appState.dailyLogs[dateISO] = {
      priorities: ['', '', ''],
      tasks: [],
      schedule: [],
      waterCups: 0,
      exercises: [],
      shopping: [],
      kcal: '',
      moods: [],
      journal: ''
    };
  }
  return appState.dailyLogs[dateISO];
}

// Variáveis de Controle de Interface
let currentCalendarDate = new Date();
let selectedMonthDateISO = getTodayISO();
let currentEventFilter = 'all';
let activeDailyDateISO = getTodayISO();
let kcalChartInstance = null;
let weightChartInstance = null;

/* ==========================================================================
   NAVEGAÇÃO ENTRE ABAS
   ========================================================================== */
function switchTab(tabName) {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-content').forEach(sec => {
    sec.classList.toggle('active', sec.id === `tab-${tabName}`);
  });

  if (tabName === 'mensal') renderMonthlyTab();
  if (tabName === 'diario') renderDailyTab();
  if (tabName === 'saude') renderHealthTab();
  if (tabName === 'relatorios') renderReportsTab();
}

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

/* ==========================================================================
   ABA 1: PLANNER MENSAL
   ========================================================================== */
function renderMonthlyTab() {
  renderCalendar();
  renderSelectedDayPanel();
  renderEventsList();
}

function renderCalendar() {
  const year = currentCalendarDate.getFullYear();
  const month = currentCalendarDate.getMonth();

  const monthName = currentCalendarDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  document.getElementById('calendar-month-title').textContent =
    monthName.charAt(0).toUpperCase() + monthName.slice(1);

  const firstDayWeekday = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const todayISO = getTodayISO();

  const container = document.getElementById('calendar-days');
  container.innerHTML = '';

  for (let i = 0; i < firstDayWeekday; i++) {
    const emptyDiv = document.createElement('div');
    emptyDiv.className = 'cal-day empty';
    container.appendChild(emptyDiv);
  }

  for (let day = 1; day <= totalDays; day++) {
    const dateISO = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayEl = document.createElement('div');
    dayEl.className = 'cal-day';

    if (dateISO === todayISO) dayEl.classList.add('today');
    if (dateISO === selectedMonthDateISO) dayEl.classList.add('selected');

    const hasEvent = appState.events.some(ev => ev.date === dateISO);
    const log = appState.dailyLogs[dateISO];
    const hasDailyData = log && (
      log.tasks.length > 0 ||
      log.kcal !== '' ||
      log.journal.trim() !== '' ||
      log.waterCups > 0 ||
      log.priorities.some(p => p.trim() !== '')
    );

    dayEl.innerHTML = `
      <span>${day}</span>
      <div class="day-markers">
        ${hasEvent ? '<i class="dot dot-event" title="Compromisso"></i>' : ''}
        ${hasDailyData ? '<i class="dot dot-daily" title="Registro Diário"></i>' : ''}
      </div>
    `;

    dayEl.addEventListener('click', () => {
      selectedMonthDateISO = dateISO;
      document.getElementById('event-date').value = dateISO;
      renderCalendar();
      renderSelectedDayPanel();
    });

    container.appendChild(dayEl);
  }
}

function renderSelectedDayPanel() {
  document.getElementById('selected-date-label').textContent =
    `${formatDateBR(selectedMonthDateISO)} (${getWeekdayName(selectedMonthDateISO)})`;

  const dayEvents = appState.events.filter(ev => ev.date === selectedMonthDateISO);
  const container = document.getElementById('selected-day-events');

  if (dayEvents.length === 0) {
    container.innerHTML = `<div class="empty-state">Nenhum compromisso agendado para este dia 🌸</div>`;
    return;
  }

  container.innerHTML = dayEvents.map(ev => `
    <div class="event-item ${ev.completed ? 'completed' : ''}">
      <div>
        <span class="type-badge">${ev.type}</span>
        <strong>${ev.title}</strong>
        <div class="helper-text">${ev.category}</div>
      </div>
      <span class="badge-pill">${ev.completed ? 'Concluído' : 'Pendente'}</span>
    </div>
  `).join('');
}

function renderEventsList() {
  const container = document.getElementById('events-list');
  const sorted = [...appState.events].sort((a, b) => a.date.localeCompare(b.date));

  const filtered = sorted.filter(ev => {
    if (currentEventFilter === 'pending') return !ev.completed;
    if (currentEventFilter === 'completed') return ev.completed;
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="empty-state">Nenhum evento encontrado neste filtro 🎀</div>`;
    return;
  }

  container.innerHTML = filtered.map(ev => `
    <div class="event-item ${ev.completed ? 'completed' : ''}">
      <div class="event-meta">
        <input type="checkbox" ${ev.completed ? 'checked' : ''} onchange="toggleEventComplete('${ev.id}')" />
        <span class="type-badge">${ev.type}</span>
        <strong>${ev.title}</strong>
        <span class="helper-text">• ${ev.category} • 📅 ${formatDateBR(ev.date)}</span>
      </div>
      <button class="delete-mini-btn" onclick="deleteEvent('${ev.id}')" title="Excluir">✕</button>
    </div>
  `).join('');
}

window.toggleEventComplete = function(id) {
  const ev = appState.events.find(item => item.id === id);
  if (ev) {
    ev.completed = !ev.completed;
    saveState();
    renderMonthlyTab();
  }
};

window.deleteEvent = function(id) {
  appState.events = appState.events.filter(item => item.id !== id);
  saveState();
  renderMonthlyTab();
};

// Controles do Calendário e Formulário de Eventos
document.getElementById('prev-month-btn').addEventListener('click', () => {
  currentCalendarDate.setMonth(currentCalendarDate.getMonth() - 1);
  renderCalendar();
});

document.getElementById('next-month-btn').addEventListener('click', () => {
  currentCalendarDate.setMonth(currentCalendarDate.getMonth() + 1);
  renderCalendar();
});

document.getElementById('today-month-btn').addEventListener('click', () => {
  currentCalendarDate = new Date();
  selectedMonthDateISO = getTodayISO();
  document.getElementById('event-date').value = selectedMonthDateISO;
  renderMonthlyTab();
});

document.getElementById('open-daily-from-month-btn').addEventListener('click', () => {
  activeDailyDateISO = selectedMonthDateISO;
  switchTab('diario');
});

document.getElementById('event-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = document.getElementById('event-title').value.trim();
  const category = document.getElementById('event-category').value.trim();
  const type = document.getElementById('event-type').value;
  const date = document.getElementById('event-date').value;

  if (!title || !category || !date) return;

  appState.events.push({
    id: 'ev-' + Date.now(),
    title,
    category,
    type,
    date,
    completed: false
  });

  saveState();
  e.target.reset();
  document.getElementById('event-date').value = selectedMonthDateISO;
  renderMonthlyTab();
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentEventFilter = btn.dataset.filter;
    renderEventsList();
  });
});

/* ==========================================================================
   ABA 2: PLANEJADOR DIÁRIO
   ========================================================================== */
function renderDailyTab() {
  const dateInput = document.getElementById('daily-date-input');
  dateInput.value = activeDailyDateISO;
  document.getElementById('daily-weekday-label').textContent = getWeekdayName(activeDailyDateISO);

  const log = ensureDailyLog(activeDailyDateISO);

  // 1. Prioridades
  document.querySelectorAll('.priority-input').forEach((input, idx) => {
    input.value = log.priorities[idx] || '';
  });

  // 2. Tarefas
  renderChecklist('daily-tasks-list', log.tasks, 'tasks');

  // 3. Agenda do Dia
  const scheduleList = document.getElementById('daily-schedule-list');
  const sortedSchedule = [...log.schedule].sort((a, b) => a.time.localeCompare(b.time));
  if (sortedSchedule.length === 0) {
    scheduleList.innerHTML = `<li class="helper-text">Nenhum horário registrado hoje.</li>`;
  } else {
    scheduleList.innerHTML = sortedSchedule.map(item => `
      <li>
        <span><strong>${item.time}</strong> — ${item.text}</span>
        <button class="delete-mini-btn" onclick="removeDailySchedule('${item.id}')">✕</button>
      </li>
    `).join('');
  }

  // 4. Água
  renderWaterBlock(log.waterCups);

  // 5. Exercícios
  renderChecklist('daily-exercise-list', log.exercises, 'exercises');

  // 6. Lista de Compras
  renderChecklist('daily-shopping-list', log.shopping, 'shopping');

  // 7. Calorias, Emoções e Pequeno Diário
  const kcalInput = document.getElementById('daily-kcal-input');
  kcalInput.value = log.kcal !== '' ? log.kcal : '';
  updateKcalVisual(log.kcal);

  renderMoodChips(log.moods);

  const journalInput = document.getElementById('daily-journal-input');
  journalInput.value = log.journal || '';
  document.getElementById('journal-char-count').textContent = `${journalInput.value.length} / 280`;
}

function renderChecklist(elementId, items, listKey) {
  const ul = document.getElementById(elementId);
  if (!items || items.length === 0) {
    ul.innerHTML = `<li class="helper-text">Lista vazia por enquanto ✨</li>`;
    return;
  }
  ul.innerHTML = items.map(item => `
    <li>
      <label class="check-label">
        <input type="checkbox" ${item.done ? 'checked' : ''} onchange="toggleDailyListItem('${listKey}', '${item.id}')" />
        <span class="${item.done ? 'done-text' : ''}">${item.text}</span>
      </label>
      <button class="delete-mini-btn" onclick="deleteDailyListItem('${listKey}', '${item.id}')">✕</button>
    </li>
  `).join('');
}

window.toggleDailyListItem = function(listKey, itemId) {
  const log = ensureDailyLog(activeDailyDateISO);
  const item = log[listKey].find(i => i.id === itemId);
  if (item) {
    item.done = !item.done;
    saveState();
    renderDailyTab();
  }
};

window.deleteDailyListItem = function(listKey, itemId) {
  const log = ensureDailyLog(activeDailyDateISO);
  log[listKey] = log[listKey].filter(i => i.id !== itemId);
  saveState();
  renderDailyTab();
};

window.removeDailySchedule = function(id) {
  const log = ensureDailyLog(activeDailyDateISO);
  log.schedule = log.schedule.filter(s => s.id !== id);
  saveState();
  renderDailyTab();
};

function renderWaterBlock(cups) {
  const ml = cups * 250;
  document.getElementById('water-summary').textContent = `${cups} copo${cups === 1 ? '' : 's'} (${ml} ml)`;
  const visual = document.getElementById('water-cups-visual');
  if (cups === 0) {
    visual.innerHTML = `<span class="helper-text">Clique em "+ 1 Copo" para registrar sua hidratação 💧</span>`;
  } else {
    visual.innerHTML = Array.from({ length: Math.min(cups, 20) })
      .map(() => `<span class="cup-icon">🥤</span>`)
      .join('');
  }
}

function updateKcalVisual(kcalValue) {
  const goal = Number(appState.goals.dailyKcalGoal) || 1800;
  document.getElementById('daily-kcal-goal-label').textContent = `Meta: ${goal} kcal`;

  const bar = document.getElementById('kcal-progress-bar');
  const status = document.getElementById('kcal-status-text');

  if (kcalValue === '' || kcalValue === null || isNaN(Number(kcalValue))) {
    bar.style.width = '0%';
    bar.classList.remove('over-goal');
    status.textContent = 'Informe suas calorias para acompanhar a meta.';
    return;
  }

  const val = Number(kcalValue);
  const pct = Math.min((val / goal) * 100, 100);
  bar.style.width = `${pct}%`;

  if (val <= goal) {
    bar.classList.remove('over-goal');
    status.textContent = `Dentro da meta! Restam ${goal - val} kcal.`;
  } else {
    bar.classList.add('over-goal');
    status.textContent = `Acima da meta em +${val - goal} kcal.`;
  }
}

function renderMoodChips(selectedMoods) {
  const container = document.getElementById('mood-chips-container');
  container.innerHTML = MOOD_OPTIONS.map(mood => {
    const active = selectedMoods.includes(mood);
    return `<button type="button" class="mood-chip ${active ? 'selected' : ''}" onclick="toggleMood('${mood}')">${mood}</button>`;
  }).join('');
}

window.toggleMood = function(mood) {
  const log = ensureDailyLog(activeDailyDateISO);
  if (log.moods.includes(mood)) {
    log.moods = log.moods.filter(m => m !== mood);
  } else {
    log.moods.push(mood);
  }
  saveState();
  renderMoodChips(log.moods);
};

// Eventos do Planejador Diário
document.getElementById('daily-date-input').addEventListener('change', (e) => {
  if (e.target.value) {
    activeDailyDateISO = e.target.value;
    renderDailyTab();
  }
});

document.getElementById('prev-day-btn').addEventListener('click', () => {
  activeDailyDateISO = addDaysISO(activeDailyDateISO, -1);
  renderDailyTab();
});

document.getElementById('next-day-btn').addEventListener('click', () => {
  activeDailyDateISO = addDaysISO(activeDailyDateISO, 1);
  renderDailyTab();
});

document.querySelectorAll('.priority-input').forEach(input => {
  input.addEventListener('input', (e) => {
    const idx = Number(e.target.dataset.index);
    const log = ensureDailyLog(activeDailyDateISO);
    log.priorities[idx] = e.target.value;
    saveState();
  });
});

document.getElementById('daily-task-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('daily-task-input');
  if (!input.value.trim()) return;
  const log = ensureDailyLog(activeDailyDateISO);
  log.tasks.push({ id: 't-' + Date.now(), text: input.value.trim(), done: false });
  saveState();
  input.value = '';
  renderDailyTab();
});

document.getElementById('daily-schedule-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const timeInput = document.getElementById('schedule-time');
  const descInput = document.getElementById('schedule-desc');
  if (!timeInput.value || !descInput.value.trim()) return;
  const log = ensureDailyLog(activeDailyDateISO);
  log.schedule.push({ id: 's-' + Date.now(), time: timeInput.value, text: descInput.value.trim() });
  saveState();
  descInput.value = '';
  renderDailyTab();
});

document.getElementById('add-water-btn').addEventListener('click', () => {
  const log = ensureDailyLog(activeDailyDateISO);
  log.waterCups += 1;
  saveState();
  renderWaterBlock(log.waterCups);
});

document.getElementById('remove-water-btn').addEventListener('click', () => {
  const log = ensureDailyLog(activeDailyDateISO);
  if (log.waterCups > 0) {
    log.waterCups -= 1;
    saveState();
    renderWaterBlock(log.waterCups);
  }
});

document.getElementById('daily-exercise-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('exercise-input');
  if (!input.value.trim()) return;
  const log = ensureDailyLog(activeDailyDateISO);
  log.exercises.push({ id: 'ex-' + Date.now(), text: input.value.trim(), done: false });
  saveState();
  input.value = '';
  renderDailyTab();
});

document.getElementById('daily-shopping-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('shopping-input');
  if (!input.value.trim()) return;
  const log = ensureDailyLog(activeDailyDateISO);
  log.shopping.push({ id: 'sh-' + Date.now(), text: input.value.trim(), done: false });
  saveState();
  input.value = '';
  renderDailyTab();
});

document.getElementById('daily-kcal-input').addEventListener('input', (e) => {
  const log = ensureDailyLog(activeDailyDateISO);
  log.kcal = e.target.value === '' ? '' : Number(e.target.value);
  saveState();
  updateKcalVisual(log.kcal);
});

document.getElementById('daily-journal-input').addEventListener('input', (e) => {
  const log = ensureDailyLog(activeDailyDateISO);
  log.journal = e.target.value;
  document.getElementById('journal-char-count').textContent = `${log.journal.length} / 280`;
  saveState();
});

/* ==========================================================================
   ABA 3: SAÚDE & PESO
   ========================================================================== */
function renderHealthTab() {
  // Preencher metas
  document.getElementById('goal-initial-weight').value = appState.goals.initialWeight;
  document.getElementById('goal-target-weight').value = appState.goals.targetWeight;
  document.getElementById('goal-daily-kcal').value = appState.goals.dailyKcalGoal;

  // Ordenar pesagens por data
  const sortedWeights = [...appState.weights].sort((a, b) => a.date.localeCompare(b.date));
  const latestWeight = sortedWeights.length > 0
    ? sortedWeights[sortedWeights.length - 1].weight
    : appState.goals.initialWeight;

  document.getElementById('current-weight-display').textContent = `${Number(latestWeight).toFixed(1)} kg`;

  // Tabela de Pesagem Semanal
  const weightTbody = document.getElementById('weight-table-body');
  if (sortedWeights.length === 0) {
    weightTbody.innerHTML = `<tr><td colspan="4" class="helper-text">Nenhuma pesagem registrada.</td></tr>`;
  } else {
    weightTbody.innerHTML = sortedWeights.map(w => `
      <tr>
        <td>${formatDateBR(w.date)}</td>
        <td>${w.label}</td>
        <td><strong>${Number(w.weight).toFixed(1)} kg</strong></td>
        <td><button class="delete-mini-btn" onclick="deleteWeightEntry('${w.id}')">✕</button></td>
      </tr>
    `).join('');
  }

  // Histórico Diário (Calorias, Emoções e Pequeno Diário)
  const dailyDates = Object.keys(appState.dailyLogs)
    .filter(d => {
      const l = appState.dailyLogs[d];
      return l.kcal !== '' || (l.moods && l.moods.length > 0) || (l.journal && l.journal.trim() !== '');
    })
    .sort((a, b) => b.localeCompare(a));

  const historyTbody = document.getElementById('daily-history-table-body');
  if (dailyDates.length === 0) {
    historyTbody.innerHTML = `<tr><td colspan="4" class="helper-text">Nenhum registro diário salvo ainda.</td></tr>`;
  } else {
    historyTbody.innerHTML = dailyDates.map(date => {
      const l = appState.dailyLogs[date];
      const moodsHtml = (l.moods || []).map(m => `<span class="badge-pill" style="margin:2px;">${m}</span>`).join('') || '-';
      return `
        <tr>
          <td>${formatDateBR(date)}</td>
          <td><strong>${l.kcal !== '' ? l.kcal + ' kcal' : '-'}</strong></td>
          <td>${moodsHtml}</td>
          <td>${l.journal || '-'}</td>
        </tr>
      `;
    }).join('');
  }

  renderHealthCharts(sortedWeights);
}

function renderHealthCharts(sortedWeights) {
  // Dados de Calorias (últimos 10 dias com registro)
  const kcalDates = Object.keys(appState.dailyLogs)
    .filter(d => appState.dailyLogs[d].kcal !== '' && !isNaN(Number(appState.dailyLogs[d].kcal)))
    .sort((a, b) => a.localeCompare(b))
    .slice(-10);

  const kcalLabels = kcalDates.map(d => formatDateBR(d).slice(0, 5));
  const kcalValues = kcalDates.map(d => Number(appState.dailyLogs[d].kcal));

  const ctxKcal = document.getElementById('kcalChart').getContext('2d');
  if (kcalChartInstance) kcalChartInstance.destroy();

  kcalChartInstance = new Chart(ctxKcal, {
    type: 'bar',
    data: {
      labels: kcalLabels.length ? kcalLabels : ['Sem dados'],
      datasets: [{
        label: 'Consumo (kcal)',
        data: kcalValues.length ? kcalValues : [0],
        backgroundColor: '#FF8FB8',
        borderColor: '#E63950',
        borderWidth: 2,
        borderRadius: 10
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: { beginAtZero: true }
      }
    }
  });

  // Dados de Peso
  const weightLabels = sortedWeights.map(w => `${w.label} (${formatDateBR(w.date).slice(0, 5)})`);
  const weightValues = sortedWeights.map(w => Number(w.weight));

  const ctxWeight = document.getElementById('weightChart').getContext('2d');
  if (weightChartInstance) weightChartInstance.destroy();

  weightChartInstance = new Chart(ctxWeight, {
    type: 'line',
    data: {
      labels: weightLabels.length ? weightLabels : ['Sem dados'],
      datasets: [{
        label: 'Peso (kg)',
        data: weightValues.length ? weightValues : [appState.goals.initialWeight],
        borderColor: '#E63950',
        backgroundColor: 'rgba(255, 209, 227, 0.55)',
        pointBackgroundColor: '#FF4D6D',
        pointRadius: 5,
        tension: 0.35,
        fill: true
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      }
    }
  });
}

window.deleteWeightEntry = function(id) {
  appState.weights = appState.weights.filter(w => w.id !== id);
  saveState();
  renderHealthTab();
};

// Eventos de Metas e Pesagem
['goal-initial-weight', 'goal-target-weight', 'goal-daily-kcal'].forEach(id => {
  document.getElementById(id).addEventListener('input', (e) => {
    const val = Number(e.target.value);
    if (id === 'goal-initial-weight') appState.goals.initialWeight = val;
    if (id === 'goal-target-weight') appState.goals.targetWeight = val;
    if (id === 'goal-daily-kcal') appState.goals.dailyKcalGoal = val;
    saveState();
    if (id === 'goal-initial-weight') renderHealthTab();
  });
});

document.getElementById('weight-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const date = document.getElementById('weight-date').value;
  const label = document.getElementById('weight-label').value.trim();
  const weight = Number(document.getElementById('weight-value').value);

  if (!date || !label || !weight) return;

  appState.weights.push({
    id: 'w-' + Date.now(),
    date,
    label,
    weight
  });

  saveState();
  e.target.reset();
  document.getElementById('weight-date').value = getTodayISO();
  renderHealthTab();
});

/* ==========================================================================
   ABA 4: RELATÓRIOS MENSAIS
   ========================================================================== */
function ensureMonthlyMeta(monthStr) {
  if (!appState.monthlyReportsMeta[monthStr]) {
    appState.monthlyReportsMeta[monthStr] = {
      goalsChecklist: [],
      reflection: ''
    };
  }
  return appState.monthlyReportsMeta[monthStr];
}

function renderReportsTab() {
  const monthInput = document.getElementById('report-month-input');
  if (!monthInput.value) {
    monthInput.value = getTodayISO().slice(0, 7);
  }
  const selectedMonth = monthInput.value; // YYYY-MM
  const kcalGoal = Number(appState.goals.dailyKcalGoal) || 1800;

  // Filtrar registros diários do mês selecionado
  const monthDates = Object.keys(appState.dailyLogs).filter(d => d.startsWith(selectedMonth));

  let kcalSum = 0;
  let kcalDaysCount = 0;
  let withinGoalDays = 0;
  let overGoalDays = 0;
  let waterTotalCups = 0;
  let exerciseDaysCount = 0;
  let totalDailyTasks = 0;
  let doneDailyTasks = 0;
  const moodFrequency = {};

  monthDates.forEach(date => {
    const log = appState.dailyLogs[date];

    if (log.kcal !== '' && !isNaN(Number(log.kcal))) {
      const val = Number(log.kcal);
      kcalSum += val;
      kcalDaysCount++;
      if (val <= kcalGoal) withinGoalDays++;
      else overGoalDays++;
    }

    waterTotalCups += Number(log.waterCups || 0);

    const didExercise = (log.exercises || []).some(ex => ex.done) || (log.exercises || []).length > 0;
    if (didExercise) exerciseDaysCount++;

    (log.tasks || []).forEach(t => {
      totalDailyTasks++;
      if (t.done) doneDailyTasks++;
    });

    (log.moods || []).forEach(m => {
      moodFrequency[m] = (moodFrequency[m] || 0) + 1;
    });
  });

  // Variação de peso no mês
  const monthWeights = appState.weights
    .filter(w => w.date.startsWith(selectedMonth))
    .sort((a, b) => a.date.localeCompare(b.date));

  let weightVariationText = 'Sem pesagens no mês';
  if (monthWeights.length >= 2) {
    const diff = monthWeights[monthWeights.length - 1].weight - monthWeights[0].weight;
    const sign = diff > 0 ? '+' : '';
    weightVariationText = `${sign}${diff.toFixed(1)} kg`;
  } else if (monthWeights.length === 1) {
    weightVariationText = `${monthWeights[0].weight.toFixed(1)} kg (1 registro)`;
  }

  const avgKcal = kcalDaysCount > 0 ? Math.round(kcalSum / kcalDaysCount) : 0;
  const avgWaterCups = monthDates.length > 0 ? (waterTotalCups / monthDates.length).toFixed(1) : 0;

  // Render Relatório de Saúde do Mês
  document.getElementById('health-report-content').innerHTML = `
    <div class="metric-box">
      <span>Média Diária de Calorias</span>
      <strong>${avgKcal} kcal</strong>
    </div>
    <div class="metric-box">
      <span>Dias com Kcal Registrada</span>
      <strong>${kcalDaysCount} dia(s)</strong>
    </div>
    <div class="metric-box">
      <span>Dentro vs. Acima da Meta</span>
      <strong>${withinGoalDays} dentro / ${overGoalDays} acima</strong>
    </div>
    <div class="metric-box">
      <span>Variação de Peso no Período</span>
      <strong>${weightVariationText}</strong>
    </div>
    <div class="metric-box">
      <span>Água Total / Média Diária</span>
      <strong>${waterTotalCups * 250} ml (${avgWaterCups} copos/dia)</strong>
    </div>
    <div class="metric-box">
      <span>Dias com Exercício</span>
      <strong>${exerciseDaysCount} dia(s)</strong>
    </div>
  `;

  // Eventos / Provas concluídos no mês
  const monthEvents = appState.events.filter(ev => ev.date.startsWith(selectedMonth));
  const doneEvents = monthEvents.filter(ev => ev.completed).length;
  const eventsPct = monthEvents.length > 0 ? Math.round((doneEvents / monthEvents.length) * 100) : 0;
  const tasksPct = totalDailyTasks > 0 ? Math.round((doneDailyTasks / totalDailyTasks) * 100) : 0;

  // Emoções mais frequentes
  const topMoods = Object.entries(moodFrequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([mood, count]) => `${mood} (${count}x)`)
    .join(', ') || 'Sem registros de humor';

  document.getElementById('goals-report-content').innerHTML = `
    <div class="metric-box">
      <span>Tarefas Diárias Concluídas</span>
      <strong>${tasksPct}% (${doneDailyTasks}/${totalDailyTasks})</strong>
    </div>
    <div class="metric-box">
      <span>Eventos &amp; Provas Concluídos</span>
      <strong>${eventsPct}% (${doneEvents}/${monthEvents.length})</strong>
    </div>
    <div class="metric-box" style="grid-column: 1 / -1;">
      <span>Emoções Mais Frequentes no Diário</span>
      <strong style="font-size: 1rem;">${topMoods}</strong>
    </div>
  `;

  // Checklist Editável e Reflexão do Mês
  const meta = ensureMonthlyMeta(selectedMonth);
  const goalsUl = document.getElementById('monthly-goals-list');
  if (meta.goalsChecklist.length === 0) {
    goalsUl.innerHTML = `<li class="helper-text">Adicione metas mensais acima para acompanhar seu progresso 🎀</li>`;
  } else {
    goalsUl.innerHTML = meta.goalsChecklist.map(g => `
      <li>
        <label class="check-label">
          <input type="checkbox" ${g.done ? 'checked' : ''} onchange="toggleMonthlyGoal('${g.id}')" />
          <span class="${g.done ? 'done-text' : ''}">${g.text}</span>
        </label>
        <button class="delete-mini-btn" onclick="deleteMonthlyGoal('${g.id}')">✕</button>
      </li>
    `).join('');
  }

  document.getElementById('monthly-reflection-input').value = meta.reflection || '';
}

window.toggleMonthlyGoal = function(goalId) {
  const monthStr = document.getElementById('report-month-input').value;
  const meta = ensureMonthlyMeta(monthStr);
  const item = meta.goalsChecklist.find(g => g.id === goalId);
  if (item) {
    item.done = !item.done;
    saveState();
    renderReportsTab();
  }
};

window.deleteMonthlyGoal = function(goalId) {
  const monthStr = document.getElementById('report-month-input').value;
  const meta = ensureMonthlyMeta(monthStr);
  meta.goalsChecklist = meta.goalsChecklist.filter(g => g.id !== goalId);
  saveState();
  renderReportsTab();
};

document.getElementById('report-month-input').addEventListener('change', renderReportsTab);

document.getElementById('monthly-goal-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('monthly-goal-input');
  if (!input.value.trim()) return;
  const monthStr = document.getElementById('report-month-input').value;
  const meta = ensureMonthlyMeta(monthStr);
  meta.goalsChecklist.push({ id: 'mg-' + Date.now(), text: input.value.trim(), done: false });
  saveState();
  input.value = '';
  renderReportsTab();
});

document.getElementById('monthly-reflection-input').addEventListener('input', (e) => {
  const monthStr = document.getElementById('report-month-input').value;
  const meta = ensureMonthlyMeta(monthStr);
  meta.reflection = e.target.value;
  saveState();
});

/* ==========================================================================
   INICIALIZAÇÃO
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  const today = getTodayISO();
  document.getElementById('event-date').value = today;
  document.getElementById('weight-date').value = today;
  document.getElementById('report-month-input').value = today.slice(0, 7);

  renderMonthlyTab();
});