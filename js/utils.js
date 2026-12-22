import { PLACEHOLDER_NAMES, CATEGORIES, PROBE_NAMES } from './data.js';

export function getPlaceholderName() {
  return PLACEHOLDER_NAMES[Math.floor(Math.random() * PLACEHOLDER_NAMES.length)];
}

export function getCandidateName() {
  return document.getElementById('candidate-name').value.trim() || document.getElementById('candidate-name').placeholder;
}

export function sanitizeName(name) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'candidate';
}

export function today() {
  return new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

/** The rating for one question, or null when nobody has rated it. */
export function getVal(name) {
  const el = document.querySelector(`input[name="${name}"]:checked`);
  return el ? parseInt(el.value, 10) : null;
}

export function getLabel(name) {
  const el = document.querySelector(`input[name="${name}"]:checked`);
  if (!el) return 'Not rated';
  return el.parentElement.querySelector('label').textContent.trim();
}

export function getAllQuestionNames() {
  return Object.values(CATEGORIES).flatMap(c => c.questions).concat(PROBE_NAMES);
}

export function readScores() {
  return Object.fromEntries(getAllQuestionNames().map(name => [name, getVal(name)]));
}

/** Set one question from data; null clears it. */
export function setVal(name, value) {
  document.querySelectorAll(`input[name="${name}"]`).forEach(radio => {
    radio.checked = typeof value === 'number' && Number(radio.value) === value;
  });
}

export function downloadMarkdown(content, filename) {
  const blob = new Blob([content], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}
