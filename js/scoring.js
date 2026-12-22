import { CATEGORIES, DIMENSION_ORDER, DIM_TO_CAT, PIECE_PROFILES, CHEAT_NAMES, VERDICTS } from './data.js';
import { state } from './state.js';
import { readScores } from './utils.js';

// An unrated question is null, never a middle score. Nothing below may
// turn null into a number: no total out of 36, no band, no archetype
// until a person has rated all 18 questions.

const rated = v => typeof v === 'number';

export const BASE_QUESTIONS = Object.values(CATEGORIES).flatMap(c => c.questions);

export function getVerdict(pct) {
  return VERDICTS.find(v => pct >= v.min) || VERDICTS[VERDICTS.length - 1];
}

export function dimMatchScore(actual, expected) {
  if (expected === 'high') return actual >= 5 ? 2 : actual >= 4 ? 1 : 0;
  if (expected === 'medium') return (actual >= 3 && actual <= 4) ? 2 : (actual === 2 || actual === 5) ? 1 : 0;
  return actual <= 2 ? 2 : actual === 3 ? 1 : 0;
}

export function pieceMatches(catScores) {
  const matches = {};
  for (const p in PIECE_PROFILES) {
    const total = DIMENSION_ORDER.reduce((sum, dim) =>
      sum + dimMatchScore(catScores[DIM_TO_CAT[dim]], PIECE_PROFILES[p].dims[dim]), 0);
    matches[p] = Math.round((total / 12) * 100);
  }
  return matches;
}

export function getBestPiece(matches) {
  let best = null, bestScore = -1;
  for (const p in matches) {
    if (matches[p] > bestScore) { bestScore = matches[p]; best = p; }
  }
  return best;
}

/** Everything the page, the reports and Compare say about one session. */
export function calculateMetrics(scores, selectedPiece) {
  const catScores = {};
  for (const key in CATEGORIES) {
    const values = CATEGORIES[key].questions.map(q => scores[q]);
    catScores[key] = values.every(rated) ? values.reduce((a, b) => a + b, 0) : null;
  }
  const answers = BASE_QUESTIONS.map(q => scores[q]).filter(rated);
  const complete = answers.length === BASE_QUESTIONS.length;
  const total = answers.reduce((a, b) => a + b, 0);
  const pct = complete ? Math.round((total / 36) * 100) : null;
  const matches = complete ? pieceMatches(catScores) : null;
  const best = matches ? getBestPiece(matches) : null;
  const noted = CHEAT_NAMES.filter(n => rated(scores[n]));
  return {
    catScores, total, pct, complete, matches, best,
    ratedCount: answers.length,
    questionCount: BASE_QUESTIONS.length,
    verdict: complete ? getVerdict(pct) : null,
    active: selectedPiece || best,
    observations: { rated: noted.length, flagged: noted.filter(n => scores[n] === 0).length }
  };
}

export function statusLabel(m) {
  if (m.complete) return m.verdict.label;
  return m.ratedCount ? 'In progress' : 'Not assessed';
}

/** A count of what the interviewer marked. It is not a likelihood. */
export function observationLabel({ rated: n, flagged }) {
  if (!n) return 'none recorded';
  return flagged ? `${flagged} to follow up` : 'nothing to follow up';
}

const $ = id => document.getElementById(id);

export function updatePieceMatrix(m = calculateMetrics(readScores(), state.selectedPiece)) {
  for (const p in PIECE_PROFILES) {
    const tile = $('piece-' + p);
    $('pct-' + p).textContent = m.matches ? m.matches[p] + '%' : '-';
    let cls = 'piece-tile';
    if (p === m.active) cls += ' selected';
    else if (p === m.best && state.selectedPiece) cls += ' best-match';
    tile.className = cls;
    tile.setAttribute('aria-pressed', String(p === state.selectedPiece));
  }

  const profile = m.active ? PIECE_PROFILES[m.active] : null;
  const match = m.matches && m.active ? m.matches[m.active] + '%' : '';
  $('piece-detail').hidden = !profile;
  $('sidebar-piece-icon').textContent = profile ? profile.icon : '';
  $('sidebar-piece-name').textContent = profile ? profile.name + (match ? ` (${match})` : '') : 'No archetype yet';
  $('piece-auto-label').innerHTML = state.selectedPiece
    ? '<a onclick="window.resetPieceSelection()">Reset to auto-detect</a>'
    : m.complete ? 'Closest match to your ratings' : 'Appears once all 18 questions are rated, or pick one yourself';
  if (!profile) return;

  $('piece-detail-icon').textContent = profile.icon;
  $('piece-detail-name').textContent = profile.name;
  $('piece-detail-tag').textContent = (state.selectedPiece ? 'Manual' : 'Best Match') + (match ? ' \u00b7 ' + match : '');
  $('piece-detail-desc').textContent = profile.desc;
  $('piece-dims').innerHTML = DIMENSION_ORDER.map(dim => {
    const score = m.catScores[DIM_TO_CAT[dim]];
    const expected = profile.dims[dim];
    const known = score !== null;
    const fit = known ? dimMatchScore(score, expected) : 0;
    const fillCls = fit === 2 ? 'dim-high' : fit === 1 ? 'dim-mid' : 'dim-low';
    return `<div class="piece-dim-row"><span class="piece-dim-label">${dim}</span>`
      + `<div class="piece-dim-bar"><div class="piece-dim-fill ${fillCls}" style="width:${known ? Math.round((score / 6) * 100) : 0}%"></div></div>`
      + `<span class="piece-dim-val">${known ? score + '/6' : '-'}</span>`
      + `<span class="piece-dim-expected">${expected.charAt(0).toUpperCase() + expected.slice(1)}</span></div>`;
  }).join('');
}

function updateProbeIndicators(scores) {
  for (const key of ['tech', 'own', 'solve']) {
    const weak = CATEGORIES[key].questions.some(q => scores[q] === 0);
    $(key + '-probes').classList.toggle('recommended', weak);
    $(key + '-probe-tag').textContent = weak ? '(Recommended)' : '(Optional)';
  }
}

export function calculate() {
  const scores = readScores();
  const m = calculateMetrics(scores, state.selectedPiece);
  for (const key in CATEGORIES) {
    const s = m.catScores[key];
    const known = s !== null;
    const badge = $('badge-' + key);
    badge.textContent = known ? s + '/6' : 'Not rated';
    badge.className = 'category-badge ' + (!known ? 'score-none' : s >= 5 ? 'score-high' : s >= 3 ? 'score-mid' : 'score-low');
    $('bar-' + key).style.width = known ? ((s / 6) * 100) + '%' : '0';
    $('val-' + key).textContent = known ? s + '/6' : '-';
  }
  $('score-value').innerHTML = m.complete ? `${m.total}<span>/36</span>` : `${m.ratedCount}<span>/${m.questionCount} rated</span>`;
  $('verdict-label').textContent = statusLabel(m);
  $('score-hint').textContent = m.complete
    ? 'A sum of your ratings. It does not predict whether this person will pass or do well.'
    : 'A result appears once you have rated all 18 questions.';
  $('score-card').className = 'score-card ' + (m.complete ? m.verdict.cls : 'verdict-pending');
  $('feedback-btn').disabled = !m.complete;
  $('observation-label').textContent = observationLabel(m.observations);
  updateProbeIndicators(scores);
  updatePieceMatrix(m);
}
