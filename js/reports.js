import { CATEGORIES, QUESTION_TEXT, SUGGESTIONS, DIMENSION_ORDER, DIM_TO_CAT, PIECE_PROFILES, CHEAT_NAMES, ROLES } from './data.js';
import { state } from './state.js';
import { getCandidateName, today, getVal, getLabel, readScores } from './utils.js';
import { calculateMetrics, statusLabel } from './scoring.js';
import { readEvidence } from './session.js';

const PROBES = {
  tech: [['tech-p1', 'Hands-on exposure'], ['tech-p2', 'Implementation detail']],
  own: [['own-p1', 'Direct experience']],
  solve: [
    ['solve-p1', 'Design trade-offs'], ['solve-p2', 'Constraint changes'],
    ['solve-p3', 'Pattern limitations'], ['solve-p4', 'Simplification'],
    ['solve-p5', 'Unfamiliar debugging']
  ]
};

const outOf = (value, max) => value === null ? 'not rated' : `${value}/${max}`;
const quote = text => text.trim().split('\n').map(line => '> ' + line).join('\n');
const rule = '---\n\n';

export function generateInternalReport() {
  const m = calculateMetrics(readScores(), state.selectedPiece);
  const evidence = readEvidence();
  const field = id => document.getElementById(id).value.trim();
  const role = ROLES[field('role-select')] || ROLES['individual-contributor'];
  const secs = window.__timerElapsed || 0;
  const duration = secs > 0 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : 'not timed';
  const keys = Object.keys(CATEGORIES);

  let md = '# Interview Assessment: Internal Review\n\n';
  md += `**Candidate:** ${getCandidateName()}  \n**Role:** ${role.label}  \n**Date:** ${today()}  \n**Interview duration:** ${duration}  \n\n`;
  md += rule + '## Rating Summary\n\n| Item | Value |\n|------|-------|\n';
  md += `| **Questions rated** | ${m.ratedCount} of ${m.questionCount} |\n`;
  md += `| **Total** | ${m.complete ? m.total + '/36' : 'not calculated until every question is rated'} |\n`;
  md += `| **Ratings overall** | ${statusLabel(m)} |\n\n`;
  md += '*The total adds up one interviewer\'s ratings. It is not a probability of passing and it has not been validated against job performance.*\n\n';
  if (state.legacyDefaults) {
    md += '*This session was saved before unrated questions were tracked. Some middle ratings may be defaults nobody chose.*\n\n';
  }

  md += rule + '## Ratings and Evidence\n\n';
  keys.forEach(key => {
    const cat = CATEGORIES[key];
    md += `### ${cat.name}, ${outOf(m.catScores[key], 6)}\n\n| Question | Rating | Score |\n|----------|--------|-------|\n`;
    cat.questions.forEach(q => { md += `| ${QUESTION_TEXT[q]} | ${getLabel(q)} | ${outOf(getVal(q), 2)} |\n`; });
    md += '\n**Evidence:** ' + (evidence[key].trim() ? '\n\n' + quote(evidence[key]) : 'none written down') + '\n\n';
    if (PROBES[key] && document.getElementById(key + '-probes').open) {
      md += '> **Probe Findings:**  \n';
      PROBES[key].forEach(([q, label]) => { md += `> - ${label}: **${getLabel(q)}** (${outOf(getVal(q), 2)})  \n`; });
      md += '\n';
    }
  });

  md += rule + '## Piece Profile\n\n';
  if (m.active) {
    const p = PIECE_PROFILES[m.active];
    const match = piece => m.matches ? ` (${m.matches[piece]}% match)` : '';
    md += `**${state.selectedPiece ? 'Chosen' : 'Closest'} Piece:** ${p.icon} ${p.name}${match(m.active)}  \n`;
    if (m.best && m.best !== m.active) md += `**Closest to the ratings:** ${PIECE_PROFILES[m.best].name}${match(m.best)}  \n`;
    md += `\n${p.desc}\n\n| Dimension | Category | Score | Expected |\n|-----------|----------|-------|----------|\n`;
    DIMENSION_ORDER.forEach(dim => {
      const cat = DIM_TO_CAT[dim];
      md += `| ${dim} | ${CATEGORIES[cat].short} | ${outOf(m.catScores[cat], 6)} | ${p.dims[dim].charAt(0).toUpperCase() + p.dims[dim].slice(1)} |\n`;
    });
    md += '\n';
  } else md += 'Not available until every question is rated.\n\n';

  // Only rated categories say anything; the rest are listed as open.
  const known = keys.filter(k => m.catScores[k] !== null);
  const open = keys.filter(k => m.catScores[k] === null);
  const list = (items, none) => (items.length ? items.map(t => `- ${t}\n`).join('') : `- ${none}\n`) + '\n';
  md += rule + '## Strengths\n\n' + list(known.filter(k => m.catScores[k] >= 5).map(k => SUGGESTIONS[k].strengthInternal), 'No category rated 5 or higher');
  md += '## Concerns\n\n' + list(known.filter(k => m.catScores[k] <= 2).map(k => SUGGESTIONS[k].concernInternal), 'No category rated 2 or lower');
  const weak = known.filter(k => m.catScores[k] <= 3);
  if (weak.length) {
    md += '## To Follow Up\n\n';
    weak.forEach(k => { md += `**${CATEGORIES[k].short}:**\n${SUGGESTIONS[k].tipsInternal.map(t => `- ${t}\n`).join('')}\n`; });
  }

  md += rule + '## Before Deciding\n\n';
  if (open.length) md += `- Not fully rated: ${open.map(k => CATEGORIES[k].short).join(', ')}\n`;
  const bare = known.filter(k => !evidence[k].trim());
  if (bare.length) md += `- Rated without written evidence: ${bare.map(k => CATEGORIES[k].short).join(', ')}\n`;
  md += '- Compare notes with at least one other interviewer before anyone decides\n';
  md += `\n*For the **${role.label}** role, pay special attention to ${role.emphasis}.*\n\n**Decision and reasons (written by a person):**\n\n`;

  const noted = CHEAT_NAMES.filter(n => getVal(n) !== null);
  if (noted.length || field('cheat-notes')) {
    md += rule + '## Follow-up Observations\n\n';
    if (noted.length) {
      md += '| Observation | Noted |\n|-------------|-------|\n';
      noted.forEach(n => { md += `| ${QUESTION_TEXT[n]} | ${getLabel(n)} |\n`; });
      md += '\n';
    }
    if (field('cheat-notes')) md += field('cheat-notes') + '\n\n';
    md += '*These cannot show that someone used AI or was coached. Nerves, a second language, disability, or a bad connection look the same. Ask the person.*\n\n';
  }
  if (field('notes')) md += rule + '## Interviewer Notes\n\n' + field('notes') + '\n\n';
  return md + rule + `*Written with Vibe Check, ${today()}*\n`;
}

/** A draft for a person to edit. Empty until all 18 questions are rated,
 *  so nobody receives feedback on answers no one assessed. */
export function generateCandidateReport() {
  const name = getCandidateName();
  const m = calculateMetrics(readScores(), state.selectedPiece);
  if (!m.complete) return '';
  const pct = m.pct;

  let md = '# Interview Feedback\n\n';
  md += '**Candidate:** ' + name + '  \n';
  md += '**Date:** ' + today() + '  \n\n---\n\n## Overall Impression\n\n';
  if (pct >= 83) md += 'Your interview went well across the areas we discussed. The notes below say what stood out.\n\n';
  else if (pct >= 67) md += 'You showed solid performance in your interview with clear strengths in several areas. There are a few areas where additional preparation could make your profile even stronger.\n\n';
  else if (pct >= 50) md += 'Thank you for your time in the interview. You showed potential in some areas, while other areas would benefit from further development. Below are specific insights to help you prepare.\n\n';
  else if (pct >= 33) md += 'We appreciate the time you invested in the interview process. We identified several areas where focused preparation would significantly strengthen your profile for roles like this.\n\n';
  else md += 'Thank you for taking the time to interview with us. Based on our conversation, we believe there are foundational areas where additional experience and preparation would be beneficial.\n\n';

  const strengths = [], growth = [];
  for (const k2 in CATEGORIES) {
    const sc = m.catScores[k2];
    if (sc >= 5) strengths.push(SUGGESTIONS[k2].strengthCandidate);
    if (sc <= 3) growth.push({ key: k2, text: SUGGESTIONS[k2].growthCandidate, tips: SUGGESTIONS[k2].tipsCandidate });
  }

  md += '## What Went Well\n\n';
  if (strengths.length) strengths.forEach(s => { md += '- ' + s + '\n'; });
  else md += '- You participated actively and showed willingness to engage with the interview process\n';
  md += '\n## Areas for Growth\n\n';
  if (growth.length) {
    growth.forEach(g => {
      md += '**' + CATEGORIES[g.key].short + ':** ' + g.text + '\n';
      g.tips.forEach(t => { md += '- ' + t + '\n'; });
      md += '\n';
    });
  } else md += '- Minor refinements could further strengthen an already strong showing\n\n';

  md += '## Suggested Next Steps\n\n';
  if (pct >= 83) md += 'We\'ll be in touch with next steps soon.\n';
  else if (pct >= 67) md += 'We recommend reviewing the areas noted above before the next stage. A focused preparation session on the highlighted points would be beneficial.\n';
  else if (pct >= 50) md += 'We recommend dedicated preparation in the areas listed above. Consider practicing with mock interviews and preparing concrete examples from your experience.\n';
  else md += 'We recommend building additional hands-on experience and practicing interview scenarios. Focus on the specific areas identified above, and consider seeking mentorship or structured practice opportunities.\n';

  md += '\n---\n\n*This feedback is meant to support your professional development. We wish you the best in your career journey.*\n';
  return md;
}
