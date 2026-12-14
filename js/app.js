/**
 * StudyMate AI — Main Vanilla JavaScript Application Controller
 * Manages navigation, Dashboard Overview, AI Study Assistant, Smart Notes,
 * Quiz Generator, Study Planner, Pomodoro Timer, CGPA Calculator,
 * Global Search, Notifications, Dark/Light Theme, and Settings.
 */

import {
  GRADE_SCALES,
  getDefaultState,
  getRelativeDate,
  loadState,
  saveState,
} from './data.js';
import {
  askStudyAssistant,
  checkServerAiStatus,
  generateQuizQuestions,
  generateStudyNotes,
  getAiConnectionState,
} from './ai-service.js';

// =========================================================================
// Global Application State
// =========================================================================
let state = loadState();
let currentSection = 'overview';
let activeChatStyle = 'general';
let currentGeneratedNotes = null;
let currentQuizData = null;
let currentQuizSource = 'demo';
let currentTaskFilter = 'all';
let currentTaskSubjectFilter = 'all';

// Pomodoro Runtime State
const TIMER_DURATIONS = {
  study: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
};
const TIMER_LABELS = {
  study: 'Study Session',
  shortBreak: 'Short Break',
  longBreak: 'Long Break',
};
const RING_CIRCUMFERENCE = 2 * Math.PI * 96; // Matches SVG r="96"

let timerMode = 'study';
let timerRemaining = TIMER_DURATIONS.study;
let timerIntervalId = null;

// Confirmation Modal Callback Holder
let pendingConfirmAction = null;

// =========================================================================
// Reusable Utility Functions
// =========================================================================

/**
 * Escapes HTML special characters to keep DOM insertion safe from XSS.
 * @param {string} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Formats a simple academic response string (paragraphs, bold, code, lists)
 * safely after escaping raw HTML.
 * @param {string} rawText
 * @returns {string}
 */
function formatAssistantText(rawText) {
  const safe = escapeHtml(rawText);
  const lines = safe.split('\n');
  let html = '';
  let inList = false;

  const formatInline = (line) =>
    line
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('• ')) {
      if (!inList) {
        html += '<ul>';
        inList = true;
      }
      html += `<li>${formatInline(line.slice(2))}</li>`;
    } else {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      html += `<p>${formatInline(line)}</p>`;
    }
  }

  if (inList) {
    html += '</ul>';
  }
  return html;
}

/**
 * Displays a brief, clean non-blocking toast notification.
 * @param {string} message
 */
function showToast(message) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(6px)';
    setTimeout(() => toast.remove(), 220);
  }, 3200);
}

/**
 * Adds a notification item to the user's notification inbox.
 */
function pushNotification(title, meta) {
  state.notifications.unshift({
    id: `notif-${Date.now()}`,
    title,
    meta,
    read: false,
  });
  state.notifications = state.notifications.slice(0, 12);
  saveState(state);
  renderNotifications();
}

/**
 * Opens our in-app confirmation dialog (avoiding browser window.confirm).
 */
function openConfirmModal(title, message, onConfirm) {
  document.getElementById('confirm-modal-title').textContent = title;
  document.getElementById('confirm-modal-message').textContent = message;
  pendingConfirmAction = onConfirm;
  document.getElementById('confirm-modal').hidden = false;
}

function closeConfirmModal() {
  document.getElementById('confirm-modal').hidden = true;
  pendingConfirmAction = null;
}

/**
 * Computes human-readable due text and semantic CSS class from YYYY-MM-DD.
 */
function getDeadlineInfo(dateStr) {
  if (!dateStr) return { text: 'No date', cls: 'due-normal' };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = dateStr.split('-').map(Number);
  const due = new Date(y, m - 1, d);
  const diffDays = Math.round((due - today) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return { text: `Overdue (${Math.abs(diffDays)}d)`, cls: 'due-urgent' };
  if (diffDays === 0) return { text: 'Due Today', cls: 'due-urgent' };
  if (diffDays === 1) return { text: 'Due Tomorrow', cls: 'due-soon' };
  if (diffDays <= 4) return { text: `Due in ${diffDays} days`, cls: 'due-soon' };
  return {
    text: due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    cls: 'due-normal',
  };
}

/**
 * Plays a gentle synthesized bell tone via Web Audio API when Pomodoro ends.
 */
function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18); // A5
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.85);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.9);
  } catch {
    // Ignore if audio autoplay is restricted
  }
}

// =========================================================================
// Theme & View Navigation
// =========================================================================

function applyTheme(theme) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  state.theme = normalized;
  document.documentElement.setAttribute('data-theme', normalized);
  saveState(state);

  const moonIcon = document.getElementById('theme-icon-moon');
  const sunIcon = document.getElementById('theme-icon-sun');
  if (moonIcon && sunIcon) {
    moonIcon.hidden = normalized === 'dark';
    sunIcon.hidden = normalized !== 'dark';
  }

  document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.themeChoice === normalized);
  });
}

function showDashboard(sectionId = 'overview') {
  document.getElementById('landing-view').hidden = true;
  document.getElementById('dashboard-view').hidden = false;
  switchDashboardSection(sectionId);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function showLandingPage() {
  document.getElementById('dashboard-view').hidden = true;
  document.getElementById('landing-view').hidden = false;
  closeMobileSidebar();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

const SECTION_TITLES = {
  overview: 'Overview',
  assistant: 'AI Study Assistant',
  notes: 'Smart Notes Generator',
  quiz: 'Quiz Generator',
  planner: 'Study Planner',
  pomodoro: 'Pomodoro Timer',
  cgpa: 'CGPA Calculator',
  settings: 'Settings',
};

function switchDashboardSection(sectionId) {
  if (!SECTION_TITLES[sectionId]) return;
  currentSection = sectionId;

  document.querySelectorAll('.dashboard-section').forEach((sec) => {
    const isMatch = sec.id === `section-${sectionId}`;
    sec.hidden = !isMatch;
    sec.classList.toggle('active', isMatch);
  });

  document.querySelectorAll('.sidebar-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.section === sectionId);
  });

  const titleEl = document.getElementById('workspace-page-title');
  if (titleEl) {
    titleEl.textContent = SECTION_TITLES[sectionId];
  }

  closeMobileSidebar();

  // Refresh dynamic views when navigated to
  if (sectionId === 'overview') renderOverview();
  if (sectionId === 'planner') renderPlannerTasks();
  if (sectionId === 'pomodoro') renderPomodoroTaskOptions();
  if (sectionId === 'cgpa') renderCgpaCalculator();
  if (sectionId === 'settings') renderSettings();
}

function openMobileSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebar-backdrop').hidden = false;
}

function closeMobileSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-backdrop').hidden = true;
}

// =========================================================================
// AI Mode Status Labels
// =========================================================================

function updateAiModeIndicators() {
  const info = getAiConnectionState(state.aiModePreference);
  const ids = ['ai-mode-status-chat', 'ai-mode-status-notes', 'ai-mode-status-quiz'];
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = info.label;
  });

  const settingsDesc = document.getElementById('settings-ai-description');
  if (settingsDesc) {
    settingsDesc.textContent = info.serverLiveAiAvailable
      ? 'Live Gemini AI is available on the server. You can switch to Demo Mode anytime for offline demonstrations.'
      : 'No live AI key detected on the server. StudyMate AI is running transparently in Demo Mode with predefined study responses.';
  }

  document.querySelectorAll('[data-ai-mode-choice]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.aiModeChoice === state.aiModePreference);
  });
}

// =========================================================================
// Profile Rendering
// =========================================================================

function getInitials(fullName) {
  return (fullName || 'ST')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function renderProfileUi() {
  const { name, program, semester } = state.profile;
  const firstName = name.trim().split(/\s+/)[0] || 'Student';
  const initials = getInitials(name);

  document.getElementById('sidebar-user-name').textContent = name;
  document.getElementById('sidebar-user-meta').textContent = `${program} · ${semester}`;
  document.getElementById('sidebar-avatar-initials').textContent = initials;
  document.getElementById('header-avatar-initials').textContent = initials;

  const hour = new Date().getHours();
  const greetingPrefix = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  document.getElementById('overview-greeting').textContent = `${greetingPrefix}, ${firstName}`;
  document.getElementById('overview-subtitle').textContent =
    `${program} · ${semester} · Stay steady on this week's revision targets.`;
}

// =========================================================================
// 2. STUDENT DASHBOARD OVERVIEW
// =========================================================================

function calculateCurrentSgpaSummary() {
  const courses = state.cgpa.courses || [];
  let totalCredits = 0;
  let weightedPoints = 0;
  for (const c of courses) {
    const credits = Number(c.credits) || 0;
    const gp = Number(c.gradePoint);
    if (credits > 0 && !Number.isNaN(gp)) {
      totalCredits += credits;
      weightedPoints += credits * gp;
    }
  }
  const sgpa = totalCredits > 0 ? weightedPoints / totalCredits : 0;
  return { sgpa, totalCredits, weightedPoints };
}

function renderOverview() {
  renderProfileUi();

  // KPIs
  const totalHours = state.weeklyHours.reduce((sum, item) => sum + Number(item.hours || 0), 0);
  const goal = Number(state.profile.weeklyGoalHours) || 22;
  const completedCount = state.tasks.filter((t) => t.completed).length;
  const pendingCount = state.tasks.filter((t) => !t.completed).length;
  const { sgpa } = calculateCurrentSgpaSummary();

  document.getElementById('kpi-study-hours').textContent = `${totalHours.toFixed(1)} hrs`;
  document.getElementById('kpi-study-sub').textContent = `Target: ${goal} hrs this week`;
  document.getElementById('kpi-completed-tasks').textContent = String(completedCount);
  document.getElementById('kpi-pending-tasks').textContent = String(pendingCount);
  document.getElementById('kpi-pending-sub').textContent =
    pendingCount === 0 ? 'All tasks caught up' : `${pendingCount} active deadline${pendingCount === 1 ? '' : 's'} ahead`;
  document.getElementById('kpi-semester-gpa').textContent = sgpa.toFixed(2);
  document.getElementById('kpi-gpa-scale').textContent = `${state.cgpa.scale}.0 scale · Calculated live`;

  // Weekly Study Bar Chart
  const pct = Math.min(100, Math.round((totalHours / goal) * 100));
  document.getElementById('weekly-progress-pct').textContent = `${pct}% of ${goal}h goal`;

  const chartEl = document.getElementById('weekly-chart');
  const maxHours = Math.max(4, ...state.weeklyHours.map((d) => d.hours));
  const todayIdx = (new Date().getDay() + 6) % 7; // Convert Sun=0 to Mon=0..Sun=6

  chartEl.innerHTML = state.weeklyHours
    .map((item, idx) => {
      const heightPct = Math.max(6, Math.round((item.hours / maxHours) * 100));
      const isToday = idx === todayIdx;
      return `
        <div class="chart-col ${isToday ? 'today' : ''}" title="${escapeHtml(item.day)}: ${item.hours.toFixed(1)} hours">
          <span class="chart-val mono">${item.hours.toFixed(1)}h</span>
          <div class="chart-bar-track">
            <div class="chart-bar-fill" style="height: ${heightPct}%"></div>
          </div>
          <span class="chart-day">${escapeHtml(item.day)}</span>
        </div>
      `;
    })
    .join('');

  // Upcoming Deadlines (Pending tasks sorted by nearest date)
  const deadlinesList = document.getElementById('overview-deadlines-list');
  const upcoming = state.tasks
    .filter((t) => !t.completed)
    .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'))
    .slice(0, 4);

  if (upcoming.length === 0) {
    deadlinesList.innerHTML = `<li class="empty-state" style="padding: 20px 0;">No pending deadlines. Add new tasks in the Study Planner.</li>`;
  } else {
    deadlinesList.innerHTML = upcoming
      .map((task) => {
        const due = getDeadlineInfo(task.deadline);
        return `
          <li class="deadline-item">
            <div class="deadline-left">
              <input
                type="checkbox"
                class="task-checkbox overview-task-check"
                data-task-id="${escapeHtml(task.id)}"
                aria-label="Mark ${escapeHtml(task.title)} as completed"
              />
              <div>
                <div class="deadline-title">${escapeHtml(task.title)}</div>
                <div class="deadline-meta">${escapeHtml(task.subject)} · ${escapeHtml(task.priority)} priority</div>
              </div>
            </div>
            <span class="deadline-due ${due.cls}">${escapeHtml(due.text)}</span>
          </li>
        `;
      })
      .join('');
  }

  // Recently Studied Subjects Table
  const tbody = document.getElementById('recent-subjects-tbody');
  tbody.innerHTML = state.recentSubjects
    .map(
      (item) => `
      <tr>
        <td><strong>${escapeHtml(item.subject)}</strong></td>
        <td>${escapeHtml(item.topic)}</td>
        <td>${escapeHtml(item.lastStudied)}</td>
        <td>
          <div class="subject-progress-wrap">
            <div class="progress-track">
              <div class="progress-fill" style="width: ${Number(item.progress) || 0}%"></div>
            </div>
            <span class="mono" style="font-size: 0.8rem;">${Number(item.progress) || 0}%</span>
          </div>
        </td>
        <td class="text-right">
          <div class="table-actions">
            <button type="button" class="text-btn subject-jump-notes" data-subject="${escapeHtml(item.subject)}" data-topic="${escapeHtml(item.topic)}">Notes</button>
            <button type="button" class="text-btn subject-jump-quiz" data-subject="${escapeHtml(item.subject)}">Quiz</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

// =========================================================================
// 3. AI STUDY ASSISTANT
// =========================================================================

function renderChatMessages() {
  const feed = document.getElementById('chat-messages');
  feed.innerHTML = state.chatHistory
    .map((msg) => {
      const isUser = msg.role === 'user';
      const sourceLabel = isUser
        ? state.profile.name.split(' ')[0] || 'You'
        : msg.source === 'live'
          ? 'StudyMate AI · Live Gemini'
          : msg.source === 'demo'
            ? 'StudyMate AI · Demo Mode'
            : 'StudyMate AI';

      const bodyHtml = isUser
        ? `<p>${escapeHtml(msg.text)}</p>`
        : formatAssistantText(msg.text);

      return `
        <div class="chat-bubble-row ${isUser ? 'user' : 'assistant'}">
          <span class="chat-bubble-meta">${escapeHtml(sourceLabel)}${msg.timestamp ? ` · ${escapeHtml(msg.timestamp)}` : ''}</span>
          <div class="chat-bubble">${bodyHtml}</div>
        </div>
      `;
    })
    .join('');

  feed.scrollTop = feed.scrollHeight;
}

async function handleChatSubmit(questionText) {
  const trimmed = questionText.trim();
  if (!trimmed) return;

  const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  state.chatHistory.push({
    role: 'user',
    text: trimmed,
    timestamp: nowTime,
  });
  saveState(state);
  renderChatMessages();

  const sendBtn = document.getElementById('chat-send-btn');
  const input = document.getElementById('chat-input');
  sendBtn.disabled = true;
  sendBtn.textContent = 'Thinking...';
  input.value = '';

  // Append temporary typing bubble
  const feed = document.getElementById('chat-messages');
  const loadingRow = document.createElement('div');
  loadingRow.className = 'chat-bubble-row assistant';
  loadingRow.innerHTML = `<span class="chat-bubble-meta">StudyMate AI</span><div class="chat-bubble loading-text">Preparing your study response...</div>`;
  feed.appendChild(loadingRow);
  feed.scrollTop = feed.scrollHeight;

  const historyForApi = state.chatHistory
    .filter((m) => m.source !== 'welcome')
    .slice(-8)
    .map((m) => ({ role: m.role, text: m.text }));

  const result = await askStudyAssistant({
    message: trimmed,
    style: activeChatStyle,
    history: historyForApi,
    userPreference: state.aiModePreference,
  });

  loadingRow.remove();

  state.chatHistory.push({
    role: 'assistant',
    text: result.reply,
    source: result.source,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });
  saveState(state);
  renderChatMessages();

  sendBtn.disabled = false;
  sendBtn.textContent = 'Send';
  input.focus();
}

// =========================================================================
// 4. SMART NOTES GENERATOR
// =========================================================================

function renderGeneratedNotes(noteObj, source) {
  currentGeneratedNotes = { ...noteObj, source };

  document.getElementById('notes-output-title').textContent = noteObj.title || 'Study Notes';
  const modeLabel = source === 'live' ? 'Generated with Live Gemini AI' : 'Demo Mode (Predefined Study Notes)';
  document.getElementById('notes-output-meta').textContent = `${noteObj.subject} · ${modeLabel}`;

  const body = document.getElementById('notes-output-body');
  const pointsHtml = (noteObj.importantPoints || [])
    .map((pt) => `<li>${escapeHtml(pt)}</li>`)
    .join('');

  const defsHtml = (noteObj.definitions || [])
    .map(
      (def) => `
      <div class="definition-item">
        <strong>${escapeHtml(def.term)}</strong>
        <span>${escapeHtml(def.meaning)}</span>
      </div>
    `
    )
    .join('');

  const examplesHtml = (noteObj.examples || [])
    .map(
      (ex) => `
      <div class="example-item">
        <strong>${escapeHtml(ex.label)}</strong>
        <p>${escapeHtml(ex.detail)}</p>
      </div>
    `
    )
    .join('');

  body.innerHTML = `
    <div class="notes-block">
      <h4>Short Notes Overview</h4>
      <p>${escapeHtml(noteObj.overview || '')}</p>
    </div>
    <div class="notes-block">
      <h4>Important Points</h4>
      <ul class="notes-points-list">${pointsHtml}</ul>
    </div>
    <div class="notes-block">
      <h4>Key Definitions</h4>
      <div class="definition-list">${defsHtml}</div>
    </div>
    <div class="notes-block">
      <h4>Worked Examples</h4>
      <div class="examples-list">${examplesHtml}</div>
    </div>
  `;

  document.getElementById('copy-notes-btn').disabled = false;
  document.getElementById('save-notes-btn').disabled = false;
}

function renderSavedNotesList() {
  const list = document.getElementById('saved-notes-list');
  const countEl = document.getElementById('saved-notes-count');
  countEl.textContent = `${state.savedNotes.length} saved`;

  if (state.savedNotes.length === 0) {
    list.innerHTML = `<li class="empty-state" style="padding: 18px 0;">No saved notes yet. Generate a sheet and click Save Note.</li>`;
    return;
  }

  list.innerHTML = state.savedNotes
    .map(
      (note) => `
      <li class="saved-note-item">
        <button type="button" class="saved-note-open" data-open-note-id="${escapeHtml(note.id)}">
          <strong>${escapeHtml(note.title)}</strong>
          <span>${escapeHtml(note.subject)} · ${escapeHtml(note.createdAt)}</span>
        </button>
        <button type="button" class="btn btn-danger-ghost btn-sm delete-note-btn" data-delete-note-id="${escapeHtml(note.id)}" aria-label="Delete ${escapeHtml(note.title)}">Delete</button>
      </li>
    `
    )
    .join('');
}

function buildPlainTextFromNotes(noteObj) {
  const lines = [
    `${noteObj.title} (${noteObj.subject})`,
    '='.repeat(48),
    '',
    'OVERVIEW',
    noteObj.overview,
    '',
    'IMPORTANT POINTS',
    ...(noteObj.importantPoints || []).map((p) => `- ${p}`),
    '',
    'KEY DEFINITIONS',
    ...(noteObj.definitions || []).map((d) => `- ${d.term}: ${d.meaning}`),
    '',
    'EXAMPLES',
    ...(noteObj.examples || []).map((e) => `- ${e.label}: ${e.detail}`),
  ];
  return lines.join('\n');
}

async function copyCurrentNotes() {
  if (!currentGeneratedNotes) return;
  const text = buildPlainTextFromNotes(currentGeneratedNotes);
  try {
    await navigator.clipboard.writeText(text);
    showToast('Study notes copied to clipboard.');
  } catch {
    // Fallback for restricted clipboard contexts
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast('Study notes copied to clipboard.');
  }
}

// =========================================================================
// 5. QUIZ GENERATOR
// =========================================================================

function renderActiveQuiz() {
  const stage = document.getElementById('quiz-stage');
  if (!currentQuizData || !currentQuizData.questions?.length) {
    stage.innerHTML = `<div class="empty-state"><p>Select a subject and difficulty above to generate a practice quiz.</p></div>`;
    return;
  }

  const modeNote =
    currentQuizSource === 'live' ? 'Live Gemini Quiz' : 'Demo Mode Question Bank';

  const questionsHtml = currentQuizData.questions
    .map((q, qIdx) => {
      const optionsHtml = q.options
        .map(
          (opt, oIdx) => `
          <label class="quiz-option-label" data-q="${qIdx}" data-o="${oIdx}">
            <input type="radio" name="quiz-q-${qIdx}" value="${oIdx}" />
            <span><strong>${String.fromCharCode(65 + oIdx)}.</strong> ${escapeHtml(opt)}</span>
          </label>
        `
        )
        .join('');

      return `
        <div class="quiz-question-block">
          <div class="quiz-question-text">${qIdx + 1}. ${escapeHtml(q.question)}</div>
          <div class="quiz-options-grid">${optionsHtml}</div>
        </div>
      `;
    })
    .join('');

  stage.innerHTML = `
    <div class="quiz-header-meta">
      <div>
        <h3 class="panel-title">${escapeHtml(currentQuizData.subject)} Practice Quiz</h3>
        <p class="panel-subtitle">${escapeHtml(currentQuizData.difficulty)} difficulty · ${currentQuizData.questions.length} questions · ${escapeHtml(modeNote)}</p>
      </div>
      <span id="quiz-answered-counter" class="mono panel-stat-text">0 / ${currentQuizData.questions.length} answered</span>
    </div>

    <form id="active-quiz-form">
      <div class="quiz-question-list">${questionsHtml}</div>
      <div class="form-actions" style="margin-top: 24px;">
        <button type="submit" class="btn btn-primary">Submit Answers</button>
      </div>
    </form>
  `;

  // Wire option highlight and live answered counter
  const quizForm = document.getElementById('active-quiz-form');
  quizForm.addEventListener('change', (e) => {
    if (e.target.type === 'radio') {
      const name = e.target.name;
      quizForm.querySelectorAll(`input[name="${name}"]`).forEach((radio) => {
        radio.closest('.quiz-option-label').classList.toggle('selected', radio.checked);
      });

      const answeredCount = currentQuizData.questions.filter(
        (_, i) => quizForm.querySelector(`input[name="quiz-q-${i}"]:checked`)
      ).length;
      document.getElementById('quiz-answered-counter').textContent =
        `${answeredCount} / ${currentQuizData.questions.length} answered`;
    }
  });

  quizForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const answers = currentQuizData.questions.map((_, i) => {
      const selected = quizForm.querySelector(`input[name="quiz-q-${i}"]:checked`);
      return selected ? Number(selected.value) : -1;
    });

    if (answers.includes(-1)) {
      showToast('Please select an answer for every question before submitting.');
      return;
    }

    renderQuizResults(answers);
  });
}

function renderQuizResults(userAnswers) {
  const stage = document.getElementById('quiz-stage');
  const total = currentQuizData.questions.length;
  let score = 0;

  const reviewHtml = currentQuizData.questions
    .map((q, idx) => {
      const chosen = userAnswers[idx];
      const isCorrect = chosen === q.correctIndex;
      if (isCorrect) score += 1;

      const userChoiceText = q.options[chosen] ?? 'Not answered';
      const correctChoiceText = q.options[q.correctIndex] ?? '';

      return `
        <div class="quiz-review-item">
          <div class="quiz-question-text">${idx + 1}. ${escapeHtml(q.question)}</div>
          <div class="review-verdict ${isCorrect ? 'verdict-correct' : 'verdict-wrong'}">
            ${isCorrect ? 'Correct' : 'Incorrect'} · Your answer: ${escapeHtml(userChoiceText)}
            ${!isCorrect ? ` · Correct answer: ${escapeHtml(correctChoiceText)}` : ''}
          </div>
          <p class="review-explanation">${escapeHtml(q.explanation)}</p>
        </div>
      `;
    })
    .join('');

  const pct = Math.round((score / total) * 100);
  const feedback =
    pct >= 80
      ? 'Strong mastery of this topic.'
      : pct >= 60
        ? 'Solid progress — review the missed explanations below.'
        : 'Good diagnostic run — try generating Smart Notes for the concepts missed.';

  pushNotification(
    `Quiz completed: ${score}/${total} (${pct}%)`,
    `${currentQuizData.subject} · ${currentQuizData.difficulty} difficulty`
  );

  stage.innerHTML = `
    <div class="quiz-result-banner">
      <div>
        <span class="kpi-label">Quiz Score</span>
        <div class="quiz-score-big mono">${score} / ${total} (${pct}%)</div>
        <p class="panel-subtitle">${escapeHtml(feedback)}</p>
      </div>
      <div class="panel-header-actions">
        <button type="button" id="retake-quiz-btn" class="btn btn-secondary">Retake Quiz</button>
        <button type="button" id="quiz-to-notes-btn" class="btn btn-primary">Review Notes</button>
      </div>
    </div>
    <div>${reviewHtml}</div>
  `;

  document.getElementById('retake-quiz-btn').addEventListener('click', () => {
    renderActiveQuiz();
  });

  document.getElementById('quiz-to-notes-btn').addEventListener('click', () => {
    document.getElementById('notes-subject').value = currentQuizData.subject;
    switchDashboardSection('notes');
  });
}

// =========================================================================
// 6. STUDY PLANNER
// =========================================================================

function renderPlannerTasks() {
  const pendingCount = state.tasks.filter((t) => !t.completed).length;
  const completedCount = state.tasks.filter((t) => t.completed).length;
  document.getElementById('planner-summary-text').textContent =
    `${pendingCount} pending · ${completedCount} completed`;

  const filtered = state.tasks
    .filter((t) => {
      if (currentTaskFilter === 'pending') return !t.completed;
      if (currentTaskFilter === 'completed') return t.completed;
      return true;
    })
    .filter((t) => {
      if (currentTaskSubjectFilter === 'all') return true;
      return t.subject === currentTaskSubjectFilter;
    })
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return (a.deadline || '9999').localeCompare(b.deadline || '9999');
    });

  const list = document.getElementById('planner-task-list');
  if (filtered.length === 0) {
    list.innerHTML = `<li class="empty-state">No study tasks match the current filter.</li>`;
    return;
  }

  list.innerHTML = filtered
    .map((task) => {
      const due = getDeadlineInfo(task.deadline);
      const priorityCls =
        task.priority === 'High'
          ? 'priority-high'
          : task.priority === 'Medium'
            ? 'priority-medium'
            : 'priority-low';

      return `
        <li class="task-row ${task.completed ? 'completed' : ''}">
          <div class="task-row-left">
            <input
              type="checkbox"
              class="task-checkbox planner-task-toggle"
              data-task-id="${escapeHtml(task.id)}"
              ${task.completed ? 'checked' : ''}
              aria-label="Toggle ${escapeHtml(task.title)}"
            />
            <div>
              <div class="task-title-text">${escapeHtml(task.title)}</div>
              <div class="task-meta-line">
                <span>${escapeHtml(task.subject)}</span>
                <span aria-hidden="true">·</span>
                <span class="${due.cls}">${task.completed ? 'Completed' : escapeHtml(due.text)}</span>
                <span aria-hidden="true">·</span>
                <span class="${priorityCls}">${escapeHtml(task.priority)} priority</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            class="btn btn-danger-ghost btn-sm planner-task-delete"
            data-task-id="${escapeHtml(task.id)}"
          >Delete</button>
        </li>
      `;
    })
    .join('');
}

function toggleTaskCompletion(taskId) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;
  task.completed = !task.completed;
  saveState(state);
  renderPlannerTasks();
  renderOverview();
  renderPomodoroTaskOptions();
  showToast(task.completed ? `Completed: ${task.title}` : `Reopened: ${task.title}`);
}

function deleteTask(taskId) {
  state.tasks = state.tasks.filter((t) => t.id !== taskId);
  saveState(state);
  renderPlannerTasks();
  renderOverview();
  renderPomodoroTaskOptions();
  showToast('Task deleted.');
}

// =========================================================================
// 7. POMODORO FOCUS TIMER
// =========================================================================

function updateTimerDisplay() {
  const minutes = Math.floor(timerRemaining / 60);
  const seconds = timerRemaining % 60;
  document.getElementById('timer-display').textContent =
    `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const total = TIMER_DURATIONS[timerMode];
  const progress = (total - timerRemaining) / total;
  const ring = document.getElementById('timer-ring-progress');
  ring.style.strokeDasharray = String(RING_CIRCUMFERENCE);
  ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - progress));

  document.getElementById('timer-mode-label').textContent = TIMER_LABELS[timerMode];
  document.getElementById('pomodoro-today-count').textContent =
    `${state.pomodoro.completedSessionsToday} session${state.pomodoro.completedSessionsToday === 1 ? '' : 's'} today`;
  document.getElementById('pomodoro-stat-sessions').textContent = String(state.pomodoro.completedSessionsToday);
  document.getElementById('pomodoro-stat-minutes').textContent = `${state.pomodoro.minutesLoggedToday} min`;
  document.getElementById('pomodoro-stat-next').textContent =
    timerMode === 'study' ? '5 min short break' : '25 min study block';
}

function setTimerMode(mode) {
  pauseTimer();
  timerMode = mode;
  timerRemaining = TIMER_DURATIONS[mode];
  document.getElementById('timer-complete-banner').hidden = true;
  document.getElementById('timer-state-text').textContent = 'Ready to begin';

  document.querySelectorAll('[data-timer-mode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.timerMode === mode);
  });

  updateTimerDisplay();
}

function startTimer() {
  if (timerIntervalId) return;
  document.getElementById('timer-complete-banner').hidden = true;
  document.getElementById('timer-start-btn').disabled = true;
  document.getElementById('timer-pause-btn').disabled = false;
  document.getElementById('timer-state-text').textContent =
    timerMode === 'study' ? 'Focus in progress' : 'Break in progress';

  timerIntervalId = window.setInterval(() => {
    timerRemaining -= 1;
    updateTimerDisplay();
    if (timerRemaining <= 0) {
      completeTimerSession();
    }
  }, 1000);
}

function pauseTimer() {
  if (timerIntervalId) {
    clearInterval(timerIntervalId);
    timerIntervalId = null;
  }
  document.getElementById('timer-start-btn').disabled = false;
  document.getElementById('timer-pause-btn').disabled = true;
  if (timerRemaining > 0 && timerRemaining < TIMER_DURATIONS[timerMode]) {
    document.getElementById('timer-state-text').textContent = 'Paused';
  }
}

function resetTimer() {
  pauseTimer();
  timerRemaining = TIMER_DURATIONS[timerMode];
  document.getElementById('timer-complete-banner').hidden = true;
  document.getElementById('timer-state-text').textContent = 'Ready to begin';
  updateTimerDisplay();
}

function completeTimerSession() {
  pauseTimer();
  timerRemaining = 0;
  updateTimerDisplay();
  playGentleChime();

  const banner = document.getElementById('timer-complete-banner');
  const titleEl = document.getElementById('timer-complete-title');
  const descEl = document.getElementById('timer-complete-desc');

  if (timerMode === 'study') {
    state.pomodoro.completedSessionsToday += 1;
    state.pomodoro.minutesLoggedToday += 25;

    // Also add 0.42 hrs (~25 min) to today's bar in weekly progress
    const todayIdx = (new Date().getDay() + 6) % 7;
    if (state.weeklyHours[todayIdx]) {
      state.weeklyHours[todayIdx].hours = Number((state.weeklyHours[todayIdx].hours + 0.42).toFixed(2));
    }
    saveState(state);
    renderOverview();

    const activeTask = document.getElementById('pomodoro-task-select').value || 'Focused Study';
    titleEl.textContent = '25-minute study session complete';
    descEl.textContent = `Logged 25 minutes toward "${activeTask}". Take a 5-minute break before your next block.`;
    pushNotification('Pomodoro study session finished', `Logged +25 min · ${activeTask}`);
    showToast('Study session complete! Take a 5-minute break.');
  } else {
    titleEl.textContent = 'Break interval finished';
    descEl.textContent = 'Refreshed and ready? Switch back to Study Session to begin your next 25-minute block.';
    pushNotification('Break finished', 'Ready to start your next 25-minute focus block.');
    showToast('Break finished — ready for your next study block.');
  }

  banner.hidden = false;
  document.getElementById('timer-state-text').textContent = 'Session completed';
  updateTimerDisplay();
}

function renderPomodoroTaskOptions() {
  const select = document.getElementById('pomodoro-task-select');
  const pending = state.tasks.filter((t) => !t.completed);
  const options = ['<option value="General Revision">General Revision</option>'];
  pending.forEach((task) => {
    options.push(`<option value="${escapeHtml(task.title)}">${escapeHtml(task.title)} (${escapeHtml(task.subject)})</option>`);
  });
  select.innerHTML = options.join('');
}

// =========================================================================
// 8. CGPA CALCULATOR
// =========================================================================

function getStandingLabel(gpa, scale) {
  const ratio = scale > 0 ? gpa / scale : 0;
  if (ratio >= 0.85) return 'First Class with Distinction';
  if (ratio >= 0.75) return 'First Class Honors';
  if (ratio >= 0.6) return 'Good Academic Standing';
  if (ratio > 0) return 'Satisfactory Standing';
  return 'Add courses to calculate';
}

function renderCgpaCalculator() {
  const scale = Number(state.cgpa.scale) === 4 ? 4 : 10;
  const gradeOptions = GRADE_SCALES[scale];

  document.querySelectorAll('[data-gpa-scale]').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.gpaScale) === scale);
  });

  const tbody = document.getElementById('cgpa-rows-tbody');
  tbody.innerHTML = state.cgpa.courses
    .map((course, idx) => {
      const gradeOptsHtml = gradeOptions
        .map(
          (g) =>
            `<option value="${g.points}" ${Math.abs(Number(course.gradePoint) - g.points) < 0.05 ? 'selected' : ''}>${escapeHtml(g.label)}</option>`
        )
        .join('');

      return `
        <tr data-course-index="${idx}">
          <td>
            <input
              type="text"
              class="input input-sm cgpa-name-input"
              value="${escapeHtml(course.name)}"
              placeholder="Subject name"
              aria-label="Subject name"
            />
          </td>
          <td>
            <input
              type="number"
              class="input input-sm mono cgpa-credits-input"
              value="${escapeHtml(course.credits)}"
              min="0.5"
              max="10"
              step="0.5"
              aria-label="Course credits"
            />
          </td>
          <td>
            <select class="input input-sm cgpa-grade-select" aria-label="Letter grade">
              ${gradeOptsHtml}
            </select>
          </td>
          <td>
            <input
              type="number"
              class="input input-sm mono cgpa-points-input"
              value="${escapeHtml(course.gradePoint)}"
              min="0"
              max="${scale}"
              step="0.1"
              aria-label="Grade points"
            />
          </td>
          <td class="text-right">
            <button
              type="button"
              class="btn btn-danger-ghost btn-sm cgpa-remove-row"
              data-remove-index="${idx}"
              aria-label="Remove course row"
            >×</button>
          </td>
        </tr>
      `;
    })
    .join('');

  document.getElementById('prev-cgpa').value = state.cgpa.prevCgpa || '';
  document.getElementById('prev-cgpa').max = String(scale);
  document.getElementById('prev-credits').value = state.cgpa.prevCredits || '';

  updateGpaResultsDisplay();
}

function updateGpaResultsDisplay() {
  const scale = Number(state.cgpa.scale) === 4 ? 4 : 10;
  const { sgpa, totalCredits, weightedPoints } = calculateCurrentSgpaSummary();

  document.getElementById('sgpa-value').textContent = sgpa.toFixed(2);
  document.getElementById('sgpa-standing').textContent = getStandingLabel(sgpa, scale);
  document.getElementById('sgpa-total-credits').textContent = String(totalCredits);
  document.getElementById('sgpa-weighted-points').textContent = weightedPoints.toFixed(1);
  document.getElementById('sgpa-scale-label').textContent = `${scale}.0 max`;

  // Cumulative CGPA
  const prevCgpa = parseFloat(state.cgpa.prevCgpa);
  const prevCredits = parseFloat(state.cgpa.prevCredits);
  const cumEl = document.getElementById('cumulative-cgpa-value');

  if (!Number.isNaN(prevCgpa) && !Number.isNaN(prevCredits) && prevCredits > 0 && totalCredits > 0) {
    const updated = (prevCgpa * prevCredits + weightedPoints) / (prevCredits + totalCredits);
    cumEl.textContent = `${updated.toFixed(2)} / ${scale}.0`;
  } else {
    cumEl.textContent = '—';
  }
}

// =========================================================================
// 9. NOTIFICATIONS, GLOBAL SEARCH & SETTINGS
// =========================================================================

function renderNotifications() {
  const unreadCount = state.notifications.filter((n) => !n.read).length;
  const badge = document.getElementById('notifications-count');
  badge.textContent = String(unreadCount);
  badge.hidden = unreadCount === 0;

  const list = document.getElementById('notifications-list');
  if (state.notifications.length === 0) {
    list.innerHTML = `<li class="empty-state" style="padding: 18px;">You are all caught up.</li>`;
    return;
  }

  list.innerHTML = state.notifications
    .map(
      (n) => `
      <li class="notification-item ${n.read ? '' : 'unread'}">
        <span class="notification-title">${escapeHtml(n.title)}</span>
        <span class="notification-meta">${escapeHtml(n.meta)}</span>
      </li>
    `
    )
    .join('');
}

function handleGlobalSearch(query) {
  const dropdown = document.getElementById('search-results-dropdown');
  const q = query.trim().toLowerCase();
  if (!q) {
    dropdown.hidden = true;
    return;
  }

  const results = [];

  // Search Navigation Sections
  Object.entries(SECTION_TITLES).forEach(([id, title]) => {
    if (title.toLowerCase().includes(q)) {
      results.push({ title, meta: 'Dashboard Section', action: () => switchDashboardSection(id) });
    }
  });

  // Search Study Planner Tasks
  state.tasks.forEach((task) => {
    if (task.title.toLowerCase().includes(q) || task.subject.toLowerCase().includes(q)) {
      results.push({
        title: task.title,
        meta: `Study Planner · ${task.subject}`,
        action: () => switchDashboardSection('planner'),
      });
    }
  });

  // Search Saved Notes
  state.savedNotes.forEach((note) => {
    if (note.title.toLowerCase().includes(q) || note.subject.toLowerCase().includes(q)) {
      results.push({
        title: note.title,
        meta: `Saved Note · ${note.subject}`,
        action: () => {
          renderGeneratedNotes(note, note.source || 'demo');
          switchDashboardSection('notes');
        },
      });
    }
  });

  // Search Subjects
  state.recentSubjects.forEach((sub) => {
    if (sub.subject.toLowerCase().includes(q) || sub.topic.toLowerCase().includes(q)) {
      results.push({
        title: sub.subject,
        meta: `Subject · ${sub.topic}`,
        action: () => {
          document.getElementById('notes-subject').value = sub.subject;
          document.getElementById('notes-topic').value = sub.topic;
          switchDashboardSection('notes');
        },
      });
    }
  });

  if (results.length === 0) {
    dropdown.innerHTML = `<div class="empty-state" style="padding: 16px;">No matches for "${escapeHtml(query)}"</div>`;
    dropdown.hidden = false;
    return;
  }

  dropdown.innerHTML = '';
  results.slice(0, 7).forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'search-result-item';
    btn.innerHTML = `
      <span class="search-result-title">${escapeHtml(item.title)}</span>
      <span class="search-result-meta">${escapeHtml(item.meta)}</span>
    `;
    btn.addEventListener('click', () => {
      item.action();
      dropdown.hidden = true;
      document.getElementById('global-search-input').value = '';
    });
    dropdown.appendChild(btn);
  });
  dropdown.hidden = false;
}

function renderSettings() {
  document.getElementById('setting-name').value = state.profile.name;
  document.getElementById('setting-program').value = state.profile.program;
  document.getElementById('setting-semester').value = state.profile.semester;
  document.getElementById('setting-weekly-goal').value = String(state.profile.weeklyGoalHours);
  updateAiModeIndicators();
  applyTheme(state.theme);
}

// =========================================================================
// Event Listeners Wiring
// =========================================================================

function bindEvents() {
  // --- Landing Page Navigation & CTAs ---
  [
    'landing-get-started-nav',
    'hero-get-started-btn',
    'preview-launch-btn',
    'about-get-started-btn',
    'footer-launch-btn',
  ].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => showDashboard('overview'));
  });

  const mobileNav = document.getElementById('landing-mobile-nav');
  const mobileMenuBtn = document.getElementById('landing-mobile-menu-btn');
  mobileMenuBtn?.addEventListener('click', () => {
    const nextOpen = mobileNav.hidden;
    mobileNav.hidden = !nextOpen;
    mobileMenuBtn.setAttribute('aria-expanded', String(nextOpen));
  });
  mobileNav?.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      mobileNav.hidden = true;
      mobileMenuBtn.setAttribute('aria-expanded', 'false');
    });
  });

  // --- Login Modal ---
  const loginModal = document.getElementById('login-modal');
  const openLogin = () => {
    document.getElementById('login-name').value = state.profile.name;
    document.getElementById('login-email').value = state.profile.email;
    document.getElementById('login-program').value = state.profile.program;
    loginModal.hidden = false;
    mobileNav.hidden = true;
  };
  document.getElementById('open-login-btn')?.addEventListener('click', openLogin);
  document.getElementById('mobile-open-login-btn')?.addEventListener('click', openLogin);
  document.getElementById('close-login-modal-btn')?.addEventListener('click', () => {
    loginModal.hidden = true;
  });
  loginModal?.addEventListener('click', (e) => {
    if (e.target === loginModal) loginModal.hidden = true;
  });

  document.getElementById('login-demo-btn')?.addEventListener('click', () => {
    loginModal.hidden = true;
    showDashboard('overview');
    showToast(`Signed in as ${state.profile.name}.`);
  });

  document.getElementById('login-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('login-name').value.trim();
    const email = document.getElementById('login-email').value.trim();
    const program = document.getElementById('login-program').value.trim();
    if (name) state.profile.name = name;
    if (email) state.profile.email = email;
    if (program) state.profile.program = program;
    saveState(state);
    loginModal.hidden = true;
    showDashboard('overview');
    showToast(`Welcome, ${state.profile.name}!`);
  });

  // --- Dashboard Sidebar & Top Bar ---
  document.getElementById('back-to-landing-btn')?.addEventListener('click', showLandingPage);
  document.getElementById('open-sidebar-btn')?.addEventListener('click', openMobileSidebar);
  document.getElementById('close-sidebar-btn')?.addEventListener('click', closeMobileSidebar);
  document.getElementById('sidebar-backdrop')?.addEventListener('click', closeMobileSidebar);

  document.querySelectorAll('.sidebar-item').forEach((btn) => {
    btn.addEventListener('click', () => switchDashboardSection(btn.dataset.section));
  });

  document.querySelectorAll('[data-jump]').forEach((btn) => {
    btn.addEventListener('click', () => switchDashboardSection(btn.dataset.jump));
  });

  document.getElementById('sidebar-profile-btn')?.addEventListener('click', () => switchDashboardSection('settings'));
  document.getElementById('header-profile-btn')?.addEventListener('click', () => switchDashboardSection('settings'));

  // Theme Toggle
  document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  // Notifications Popover
  const notifBtn = document.getElementById('notifications-btn');
  const notifPanel = document.getElementById('notifications-panel');
  notifBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = notifPanel.hidden;
    notifPanel.hidden = !open;
    notifBtn.setAttribute('aria-expanded', String(open));
  });
  document.getElementById('mark-all-read-btn')?.addEventListener('click', () => {
    state.notifications.forEach((n) => (n.read = true));
    saveState(state);
    renderNotifications();
  });

  // Global Search
  const searchInput = document.getElementById('global-search-input');
  searchInput?.addEventListener('input', (e) => handleGlobalSearch(e.target.value));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.popover-anchor')) {
      notifPanel.hidden = true;
      notifBtn.setAttribute('aria-expanded', 'false');
    }
    if (!e.target.closest('.search-wrapper')) {
      document.getElementById('search-results-dropdown').hidden = true;
    }
  });

  // --- Overview Delegation (Complete Task + Jump to Subject Notes/Quiz) ---
  document.getElementById('overview-deadlines-list')?.addEventListener('change', (e) => {
    if (e.target.classList.contains('overview-task-check')) {
      toggleTaskCompletion(e.target.dataset.taskId);
    }
  });

  document.getElementById('recent-subjects-tbody')?.addEventListener('click', (e) => {
    const notesBtn = e.target.closest('.subject-jump-notes');
    if (notesBtn) {
      document.getElementById('notes-subject').value = notesBtn.dataset.subject;
      document.getElementById('notes-topic').value = notesBtn.dataset.topic;
      switchDashboardSection('notes');
      return;
    }
    const quizBtn = e.target.closest('.subject-jump-quiz');
    if (quizBtn) {
      const subjectSelect = document.getElementById('quiz-subject');
      const hasOption = Array.from(subjectSelect.options).some((o) => o.value === quizBtn.dataset.subject);
      if (hasOption) subjectSelect.value = quizBtn.dataset.subject;
      switchDashboardSection('quiz');
    }
  });

  // --- AI Study Assistant ---
  document.querySelectorAll('[data-chat-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeChatStyle = btn.dataset.chatStyle;
      document.querySelectorAll('[data-chat-style]').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
    });
  });

  document.querySelectorAll('.suggestion-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      handleChatSubmit(btn.dataset.prompt);
    });
  });

  document.getElementById('chat-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('chat-input');
    handleChatSubmit(input.value);
  });

  document.getElementById('clear-chat-btn')?.addEventListener('click', () => {
    state.chatHistory = [
      {
        role: 'assistant',
        source: 'welcome',
        timestamp: 'Ready',
        text: 'Chat cleared. Ask your next question whenever you are ready.',
      },
    ];
    saveState(state);
    renderChatMessages();
    showToast('Conversation cleared.');
  });

  // --- Smart Notes Generator ---
  document.querySelectorAll('.quick-topic-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('notes-subject').value = btn.dataset.subject;
      document.getElementById('notes-topic').value = btn.dataset.topic;
      document.getElementById('notes-form').requestSubmit();
    });
  });

  document.getElementById('notes-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const subject = document.getElementById('notes-subject').value;
    const topic = document.getElementById('notes-topic').value.trim();
    const depth = document.getElementById('notes-depth').value;
    if (!topic) return;

    const btn = document.getElementById('generate-notes-btn');
    btn.disabled = true;
    btn.textContent = 'Generating Notes...';
    document.getElementById('notes-output-body').innerHTML =
      `<div class="empty-state"><p>Structuring notes, definitions, and examples for "${escapeHtml(topic)}"...</p></div>`;

    const result = await generateStudyNotes({
      subject,
      topic,
      depth,
      userPreference: state.aiModePreference,
    });

    renderGeneratedNotes(result.notes, result.source);
    btn.disabled = false;
    btn.textContent = 'Generate Notes';
  });

  document.getElementById('copy-notes-btn')?.addEventListener('click', copyCurrentNotes);

  document.getElementById('save-notes-btn')?.addEventListener('click', () => {
    if (!currentGeneratedNotes) return;
    const newNote = {
      ...currentGeneratedNotes,
      id: `note-${Date.now()}`,
      createdAt: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    };
    state.savedNotes.unshift(newNote);
    saveState(state);
    renderSavedNotesList();
    showToast(`Saved "${newNote.title}" to your notes library.`);
  });

  document.getElementById('saved-notes-list')?.addEventListener('click', (e) => {
    const openBtn = e.target.closest('[data-open-note-id]');
    if (openBtn) {
      const note = state.savedNotes.find((n) => n.id === openBtn.dataset.openNoteId);
      if (note) renderGeneratedNotes(note, note.source || 'demo');
      return;
    }
    const delBtn = e.target.closest('[data-delete-note-id]');
    if (delBtn) {
      state.savedNotes = state.savedNotes.filter((n) => n.id !== delBtn.dataset.deleteNoteId);
      saveState(state);
      renderSavedNotesList();
      showToast('Saved note removed.');
    }
  });

  // --- Quiz Generator ---
  document.getElementById('quiz-setup-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const subject = document.getElementById('quiz-subject').value;
    const difficulty = document.getElementById('quiz-difficulty').value;
    const topic = document.getElementById('quiz-topic').value.trim();

    const btn = document.getElementById('generate-quiz-btn');
    btn.disabled = true;
    btn.textContent = 'Preparing Quiz...';
    document.getElementById('quiz-stage').innerHTML =
      `<div class="empty-state"><p>Preparing 5 ${escapeHtml(difficulty.toLowerCase())} questions for ${escapeHtml(subject)}...</p></div>`;

    const result = await generateQuizQuestions({
      subject,
      difficulty,
      topic,
      userPreference: state.aiModePreference,
    });

    currentQuizData = result.quiz;
    currentQuizSource = result.source;
    renderActiveQuiz();

    btn.disabled = false;
    btn.textContent = 'Start 5-Question Quiz';
  });

  // --- Study Planner ---
  const deadlineInput = document.getElementById('task-deadline');
  if (deadlineInput && !deadlineInput.value) {
    deadlineInput.value = getRelativeDate(2);
  }

  document.getElementById('planner-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('task-title').value.trim();
    const subject = document.getElementById('task-subject').value;
    const deadline = document.getElementById('task-deadline').value;
    const priority = document.getElementById('task-priority').value;
    if (!title) return;

    state.tasks.unshift({
      id: `task-${Date.now()}`,
      title,
      subject,
      deadline,
      priority,
      completed: false,
    });
    saveState(state);
    document.getElementById('task-title').value = '';
    renderPlannerTasks();
    renderOverview();
    renderPomodoroTaskOptions();
    showToast('Task added to Study Planner.');
  });

  document.querySelectorAll('[data-task-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentTaskFilter = btn.dataset.taskFilter;
      document.querySelectorAll('[data-task-filter]').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
      renderPlannerTasks();
    });
  });

  document.getElementById('planner-subject-select')?.addEventListener('change', (e) => {
    currentTaskSubjectFilter = e.target.value;
    renderPlannerTasks();
  });

  document.getElementById('planner-task-list')?.addEventListener('change', (e) => {
    if (e.target.classList.contains('planner-task-toggle')) {
      toggleTaskCompletion(e.target.dataset.taskId);
    }
  });

  document.getElementById('planner-task-list')?.addEventListener('click', (e) => {
    const delBtn = e.target.closest('.planner-task-delete');
    if (delBtn) {
      deleteTask(delBtn.dataset.taskId);
    }
  });

  // --- Pomodoro Timer ---
  document.querySelectorAll('[data-timer-mode]').forEach((btn) => {
    btn.addEventListener('click', () => setTimerMode(btn.dataset.timerMode));
  });
  document.getElementById('timer-start-btn')?.addEventListener('click', startTimer);
  document.getElementById('timer-pause-btn')?.addEventListener('click', pauseTimer);
  document.getElementById('timer-reset-btn')?.addEventListener('click', resetTimer);
  document.getElementById('timer-skip-btn')?.addEventListener('click', completeTimerSession);

  // --- CGPA Calculator ---
  document.querySelectorAll('[data-gpa-scale]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextScale = Number(btn.dataset.gpaScale);
      if (nextScale === state.cgpa.scale) return;

      // Proportionally map existing grade points when toggling 10.0 <-> 4.0
      const oldScale = state.cgpa.scale;
      state.cgpa.courses = state.cgpa.courses.map((c) => ({
        ...c,
        gradePoint: Number(((Number(c.gradePoint) / oldScale) * nextScale).toFixed(1)),
      }));
      state.cgpa.scale = nextScale;
      state.cgpa.prevCgpa = '';
      saveState(state);
      renderCgpaCalculator();
      renderOverview();
    });
  });

  document.getElementById('add-course-btn')?.addEventListener('click', () => {
    const defaultGp = state.cgpa.scale === 4 ? 3.7 : 9;
    state.cgpa.courses.push({
      id: `c-${Date.now()}`,
      name: '',
      credits: 3,
      gradePoint: defaultGp,
    });
    saveState(state);
    renderCgpaCalculator();
  });

  document.getElementById('load-sample-courses-btn')?.addEventListener('click', () => {
    const fresh = getDefaultState();
    state.cgpa = fresh.cgpa;
    saveState(state);
    renderCgpaCalculator();
    renderOverview();
    showToast('Sample semester courses restored.');
  });

  const cgpaTbody = document.getElementById('cgpa-rows-tbody');
  cgpaTbody?.addEventListener('input', (e) => {
    const row = e.target.closest('tr');
    if (!row) return;
    const idx = Number(row.dataset.courseIndex);
    const course = state.cgpa.courses[idx];
    if (!course) return;

    if (e.target.classList.contains('cgpa-name-input')) {
      course.name = e.target.value;
    } else if (e.target.classList.contains('cgpa-credits-input')) {
      course.credits = Math.max(0, parseFloat(e.target.value) || 0);
    } else if (e.target.classList.contains('cgpa-points-input')) {
      const maxScale = state.cgpa.scale;
      course.gradePoint = Math.min(maxScale, Math.max(0, parseFloat(e.target.value) || 0));
    }

    saveState(state);
    updateGpaResultsDisplay();
    renderOverview();
  });

  cgpaTbody?.addEventListener('change', (e) => {
    if (!e.target.classList.contains('cgpa-grade-select')) return;
    const row = e.target.closest('tr');
    const idx = Number(row.dataset.courseIndex);
    const course = state.cgpa.courses[idx];
    if (!course) return;

    const pts = parseFloat(e.target.value);
    course.gradePoint = pts;
    row.querySelector('.cgpa-points-input').value = String(pts);
    saveState(state);
    updateGpaResultsDisplay();
    renderOverview();
  });

  cgpaTbody?.addEventListener('click', (e) => {
    const rmBtn = e.target.closest('.cgpa-remove-row');
    if (!rmBtn) return;
    const idx = Number(rmBtn.dataset.removeIndex);
    if (state.cgpa.courses.length <= 1) {
      showToast('Keep at least one course row to calculate GPA.');
      return;
    }
    state.cgpa.courses.splice(idx, 1);
    saveState(state);
    renderCgpaCalculator();
    renderOverview();
  });

  document.getElementById('calculate-gpa-btn')?.addEventListener('click', () => {
    updateGpaResultsDisplay();
    renderOverview();
    const { sgpa } = calculateCurrentSgpaSummary();
    showToast(`Semester GPA calculated: ${sgpa.toFixed(2)} / ${state.cgpa.scale}.0`);
  });

  document.getElementById('prev-cgpa')?.addEventListener('input', (e) => {
    state.cgpa.prevCgpa = e.target.value;
    saveState(state);
    updateGpaResultsDisplay();
  });

  document.getElementById('prev-credits')?.addEventListener('input', (e) => {
    state.cgpa.prevCredits = e.target.value;
    saveState(state);
    updateGpaResultsDisplay();
  });

  // --- Settings ---
  document.getElementById('profile-settings-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    state.profile.name = document.getElementById('setting-name').value.trim() || 'Maya Brooks';
    state.profile.program = document.getElementById('setting-program').value.trim() || 'B.S. Computer Science';
    state.profile.semester = document.getElementById('setting-semester').value.trim() || 'Semester 5';
    state.profile.weeklyGoalHours = Math.max(1, Number(document.getElementById('setting-weekly-goal').value) || 22);
    saveState(state);
    renderProfileUi();
    renderOverview();
    showToast('Profile settings saved.');
  });

  document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.themeChoice));
  });

  document.querySelectorAll('[data-ai-mode-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.aiModePreference = btn.dataset.aiModeChoice;
      saveState(state);
      updateAiModeIndicators();
      showToast(
        state.aiModePreference === 'demo'
          ? 'Switched to Demo Mode (Offline Predefined Responses).'
          : 'AI Mode set to Live AI when available.'
      );
    });
  });

  document.getElementById('reset-sample-data-btn')?.addEventListener('click', () => {
    openConfirmModal(
      'Restore Sample Data?',
      'This will reset your tasks, saved notes, courses, and weekly hours back to the default student sample workspace.',
      () => {
        const currentTheme = state.theme;
        state = getDefaultState();
        state.theme = currentTheme;
        saveState(state);
        renderAll();
        showToast('Sample workspace restored.');
      }
    );
  });

  document.getElementById('clear-all-data-btn')?.addEventListener('click', () => {
    openConfirmModal(
      'Clear All Study Tasks?',
      'This will permanently remove all tasks from your Study Planner so you can start with a blank list.',
      () => {
        state.tasks = [];
        saveState(state);
        renderPlannerTasks();
        renderOverview();
        renderPomodoroTaskOptions();
        showToast('Study Planner tasks cleared.');
      }
    );
  });

  // Confirmation Modal Controls
  document.getElementById('confirm-cancel-btn')?.addEventListener('click', closeConfirmModal);
  document.getElementById('confirm-ok-btn')?.addEventListener('click', () => {
    if (typeof pendingConfirmAction === 'function') {
      pendingConfirmAction();
    }
    closeConfirmModal();
  });
  document.getElementById('confirm-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'confirm-modal') closeConfirmModal();
  });

  // Escape key closes modals/popovers cleanly
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      loginModal.hidden = true;
      closeConfirmModal();
      notifPanel.hidden = true;
      document.getElementById('search-results-dropdown').hidden = true;
      closeMobileSidebar();
    }
  });
}

// =========================================================================
// Initial Application Boot
// =========================================================================

function renderAll() {
  applyTheme(state.theme);
  renderProfileUi();
  renderOverview();
  renderChatMessages();
  renderSavedNotesList();
  renderPlannerTasks();
  renderPomodoroTaskOptions();
  updateTimerDisplay();
  renderCgpaCalculator();
  renderNotifications();
  renderSettings();
}

async function init() {
  bindEvents();
  renderAll();
  await checkServerAiStatus();
  updateAiModeIndicators();
}

init();
