import { CATEGORIES } from './data.js';
import { getAllQuestionNames, readScores, setVal } from './utils.js';
import { state } from './state.js';

export const SESSION_SCHEMA_VERSION = 2;

const STORAGE_KEY = 'vibe-check-sessions';
const CURRENT_KEY = 'vibe-check-current-id';

export function generateId() {
  return 'vc-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

/** Version 1 stored every untouched question as a middle rating, so its
 *  1s may be defaults nobody chose. A session that is all 1s with no notes
 *  was never filled in and opens blank; any other keeps its ratings and
 *  carries `legacyDefaults` so the page and reports can say so. */
export function migrateSession(session) {
  if ((session.schemaVersion || 1) >= 2) return session;
  const scores = session.scores || {};
  const untouched = Object.values(scores).every(v => v === 1)
    && !(session.notes || '').trim() && !(session.cheatNotes || '').trim();
  return {
    ...session,
    schemaVersion: SESSION_SCHEMA_VERSION,
    scores: untouched ? blankScores() : scores,
    legacyDefaults: !untouched
  };
}

function blankScores() {
  return Object.fromEntries(getAllQuestionNames().map(name => [name, null]));
}

export function createDefaultSession() {
  return {
    id: generateId(),
    schemaVersion: SESSION_SCHEMA_VERSION,
    name: '',
    role: 'individual-contributor',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    scores: blankScores(),
    evidence: {},
    legacyDefaults: false,
    notes: '',
    cheatNotes: '',
    selectedPiece: null,
    timerDuration: 0
  };
}

/** What the interviewer wrote down per category, keyed like CATEGORIES. */
export function readEvidence() {
  return Object.fromEntries(Object.keys(CATEGORIES)
    .map(key => [key, document.getElementById('evidence-' + key).value]));
}

export function writeEvidence(evidence) {
  Object.keys(CATEGORIES).forEach(key => {
    document.getElementById('evidence-' + key).value = evidence?.[key] || '';
  });
}

export function setLegacyDefaults(on) {
  state.legacyDefaults = on;
  document.getElementById('legacy-note').hidden = !on;
}

export function gatherFormState() {
  return {
    name: document.getElementById('candidate-name').value.trim(),
    role: document.getElementById('role-select') ? document.getElementById('role-select').value : 'individual-contributor',
    scores: readScores(),
    evidence: readEvidence(),
    legacyDefaults: state.legacyDefaults,
    notes: document.getElementById('notes').value,
    cheatNotes: document.getElementById('cheat-notes').value,
    selectedPiece: state.selectedPiece,
    timerDuration: window.__timerElapsed || 0
  };
}

export function applyFormState(session) {
  if (!session) return;
  document.getElementById('candidate-name').value = session.name || '';
  const roleEl = document.getElementById('role-select');
  if (roleEl && session.role) roleEl.value = session.role;

  getAllQuestionNames().forEach(name => setVal(name, session.scores?.[name]));
  writeEvidence(session.evidence);
  setLegacyDefaults(Boolean(session.legacyDefaults));

  document.getElementById('notes').value = session.notes || '';
  document.getElementById('cheat-notes').value = session.cheatNotes || '';

  state.selectedPiece = session.selectedPiece || null;
  if (typeof window.__setTimerElapsed === 'function') {
    window.__setTimerElapsed(session.timerDuration || 0);
  }
}

export function loadSessions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(migrateSession) : [];
  } catch (e) {
    console.error('Failed to load sessions', e);
    return [];
  }
}

export function saveSessions(sessions) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  } catch (e) {
    console.error('Failed to save sessions', e);
  }
}

export function getCurrentId() {
  try {
    return localStorage.getItem(CURRENT_KEY);
  } catch (e) {
    return null;
  }
}

export function setCurrentId(id) {
  try {
    if (id) localStorage.setItem(CURRENT_KEY, id);
    else localStorage.removeItem(CURRENT_KEY);
  } catch (e) {
    console.error('Failed to set current id', e);
  }
}
