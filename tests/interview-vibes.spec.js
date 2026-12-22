const { test, expect } = require('@playwright/test');

const PAGE = '/index.html';

/** Click a radio by its id (clicks the visible label[for=id]) */
async function pickRadio(page, id) {
  await page.locator(`label[for="${id}"]`).click();
}

/** Set a question to a specific value (0, 1, or 2) by clicking the label.
 *  Radio ids follow the pattern: {name}-a (2), {name}-b (1), {name}-c (0) */
async function setQuestion(page, name, value) {
  const suffix = value === 2 ? 'a' : value === 1 ? 'b' : 'c';
  await pickRadio(page, `${name}-${suffix}`);
}



/** Set all 18 base questions to a value via JS (faster and avoids auto-advance) */
async function setAllBase(page, value) {
  const suffix = value === 2 ? 'a' : value === 1 ? 'b' : 'c';
  const names = [
    'comm-1','comm-2','comm-3','story-1','story-2','story-3',
    'tech-1','tech-2','tech-3','own-1','own-2','own-3',
    'solve-1','solve-2','solve-3','vibe-1','vibe-2','vibe-3',
  ];
  await page.evaluate(({ names, suffix }) => {
    names.forEach(name => {
      const radio = document.querySelector(`input[name="${name}"][id$="-${suffix}"]`);
      if (radio && !radio.checked) {
        radio.checked = true;
        radio.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
  }, { names, suffix });
}

test.beforeEach(async ({ page }) => {
  await page.goto(PAGE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

// ── Page Load & Structure ──

test.describe('Page Load', () => {
  test('loads with correct title', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page).toHaveTitle(/Behavioral Interview Aid/);
  });

  test('has SEO meta tags', async ({ page }) => {
    await page.goto(PAGE);
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description).toBeTruthy();
    expect(description.length).toBeGreaterThan(50);

    const ogTitle = await page.locator('meta[property="og:title"]').getAttribute('content');
    expect(ogTitle).toBeTruthy();

    const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(ogImage).toBeTruthy();

    const twitterCard = await page.locator('meta[name="twitter:card"]').getAttribute('content');
    expect(twitterCard).toBe('summary_large_image');

    const twitterImage = await page.locator('meta[name="twitter:image"]').getAttribute('content');
    expect(twitterImage).toBeTruthy();

    const jsonLdElements = await page.locator('script[type="application/ld+json"]').all();
    expect(jsonLdElements.length).toBeGreaterThanOrEqual(1);

    const appSchema = JSON.parse(await jsonLdElements[0].textContent());
    expect(appSchema['@type']).toBe('WebApplication');
    expect(appSchema.featureList).toBeTruthy();
  });

  test('has semantic HTML landmarks', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('header.header-bar')).toBeVisible();
    await expect(page.locator('nav[aria-label="Main navigation"]')).toBeVisible();
    await expect(page.locator('main.content-area')).toBeVisible();
    await expect(page.locator('aside.score-sidebar')).toBeVisible();
  });

  test('has favicon links', async ({ page }) => {
    await page.goto(PAGE);
    const ico = await page.locator('link[rel="icon"][type="image/x-icon"]').getAttribute('href');
    expect(ico).toBe('/favicon.ico');
  });
});

// ── Header Navigation ──

test.describe('Header', () => {
  test('shows Reset and Medium nav links', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('nav a').filter({ hasText: 'Reset' })).toBeVisible();
    await expect(page.locator('nav a').filter({ hasText: 'Medium' })).toBeVisible();
  });

  test('Medium link points to correct URL', async ({ page }) => {
    await page.goto(PAGE);
    const href = await page.locator('nav a').filter({ hasText: 'Medium' }).getAttribute('href');
    expect(href).toBe('https://lucianoadonis.medium.com/list/tips-entrevistas-32c6eb8c1547');
  });

  test('Medium link opens in new tab', async ({ page }) => {
    await page.goto(PAGE);
    const target = await page.locator('nav a').filter({ hasText: 'Medium' }).getAttribute('target');
    expect(target).toBe('_blank');
  });
});

// ── Category Sections ──

test.describe('Categories', () => {
  const categories = [
    'Communication & Clarity',
    'Story Consistency',
    'Technical Credibility',
    'Ownership & Accountability',
    'Problem-Solving & Pressure',
    'The Vibe',
  ];

  for (const cat of categories) {
    test(`renders "${cat}" section`, async ({ page }) => {
      await page.goto(PAGE);
      await expect(page.locator('h2').filter({ hasText: cat })).toBeVisible();
    });
  }

  test('each category has 3 base questions', async ({ page }) => {
    await page.goto(PAGE);
    const cards = page.locator('.content-area > .card');
    const count = await cards.count();
    expect(count).toBe(10); // 6 categories + candidate + anti-cheat + piece profile + notes

    for (let i = 1; i <= 6; i++) {
      const questions = cards.nth(i).locator(':scope > .control-group');
      const qCount = await questions.count();
      expect(qCount).toBe(3);
    }
  });

  test('all 18 base questions have help buttons', async ({ page }) => {
    await page.goto(PAGE);
    const helpButtons = page.locator('.content-area > .card > .control-group .help-trigger');
    await expect(helpButtons).toHaveCount(18);
  });
});

// ── Scoring ──

test.describe('Scoring', () => {
  test('nothing is rated or concluded on a first visit', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('input[type="radio"]:checked')).toHaveCount(0);
    await expect(page.locator('#verdict-label')).toHaveText('Not assessed');
    await expect(page.locator('#score-value')).toHaveText('0/18 rated');
    await expect(page.locator('#badge-comm')).toHaveText('Not rated');
    await expect(page.locator('#observation-label')).toHaveText('none recorded');
    await expect(page.locator('#feedback-btn')).toBeDisabled();
    const text = await page.locator('body').innerText();
    expect(text).not.toMatch(/probability|risk:|borderline|%/i);
  });

  test('a category scores only when its three questions are rated', async ({ page }) => {
    await page.goto(PAGE);
    await setQuestion(page, 'comm-1', 2);
    await setQuestion(page, 'comm-2', 1);
    await expect(page.locator('#badge-comm')).toHaveText('Not rated');
    await setQuestion(page, 'comm-3', 1);
    await expect(page.locator('#badge-comm')).toHaveText('4/6');
    await expect(page.locator('#verdict-label')).toHaveText('In progress');
  });

  test('17 of 18 ratings still give no result', async ({ page }) => {
    await page.goto(PAGE);
    await setAllBase(page, 2);
    await expect(page.locator('#verdict-label')).toHaveText('Mostly strong ratings');
    await page.evaluate(() => {
      const radio = document.querySelector('input[name="vibe-3"]:checked');
      radio.checked = false;
      radio.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await expect(page.locator('#score-value')).toHaveText('17/18 rated');
    await expect(page.locator('#verdict-label')).toHaveText('In progress');
  });

  test('all high ratings', async ({ page }) => {
    await page.goto(PAGE);
    await setAllBase(page, 2);
    await expect(page.locator('#score-value')).toHaveText('36/36');
    await expect(page.locator('#verdict-label')).toHaveText('Mostly strong ratings');
    await expect(page.locator('#feedback-btn')).toBeEnabled();
  });

  test('all low ratings', async ({ page }) => {
    await page.goto(PAGE);
    await setAllBase(page, 0);
    await expect(page.locator('#score-value')).toHaveText('0/36');
    await expect(page.locator('#verdict-label')).toHaveText('Mostly weak ratings');
  });

  test('sidebar breakdown bars update', async ({ page }) => {
    await page.goto(PAGE);
    await setQuestion(page, 'comm-1', 2);
    await setQuestion(page, 'comm-2', 2);
    await setQuestion(page, 'comm-3', 2);
    await expect(page.locator('#val-comm')).toHaveText('6/6');
  });

  test('category badge gets color classes', async ({ page }) => {
    await page.goto(PAGE);
    await setQuestion(page, 'comm-1', 2);
    await setQuestion(page, 'comm-2', 2);
    await setQuestion(page, 'comm-3', 2);
    await expect(page.locator('#badge-comm')).toHaveClass(/score-high/);

    await setQuestion(page, 'tech-1', 0);
    await setQuestion(page, 'tech-2', 0);
    await setQuestion(page, 'tech-3', 0);
    await expect(page.locator('#badge-tech')).toHaveClass(/score-low/);
  });

  test('verdict card changes gradient class', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('#score-card')).toHaveClass(/verdict-pending/);
    await setAllBase(page, 2);
    await expect(page.locator('#score-card')).toHaveClass(/verdict-strong-pass/);
  });
});

// ── Probe Sections ──

test.describe('Probe Dropdowns', () => {
  test('all probes start closed', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('#tech-probes')).not.toHaveAttribute('open', '');
    await expect(page.locator('#own-probes')).not.toHaveAttribute('open', '');
    await expect(page.locator('#solve-probes')).not.toHaveAttribute('open', '');
  });

  test('Technical probes open and show 2 questions', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#tech-probes summary').click();
    await expect(page.locator('#tech-probes')).toHaveAttribute('open', '');
    await expect(page.locator('#tech-probes .probe-content .control-group')).toHaveCount(2);
  });

  test('Ownership probes open and show 1 question', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#own-probes summary').click();
    await expect(page.locator('#own-probes')).toHaveAttribute('open', '');
    await expect(page.locator('#own-probes .probe-content .control-group')).toHaveCount(1);
  });

  test('Problem-Solving probes open and show 5 questions', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#solve-probes summary').click();
    await expect(page.locator('#solve-probes')).toHaveAttribute('open', '');
    await expect(page.locator('#solve-probes .probe-content .control-group')).toHaveCount(5);
  });

  test('tech probe tag shows Recommended when category has a 0', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('#tech-probe-tag')).toHaveText('(Optional)');
    await setQuestion(page, 'tech-1', 0);
    await expect(page.locator('#tech-probe-tag')).toHaveText('(Recommended)');
  });

  test('solve probe tag shows Recommended on 0', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('#solve-probe-tag')).toHaveText('(Optional)');
    await setQuestion(page, 'solve-2', 0);
    await expect(page.locator('#solve-probe-tag')).toHaveText('(Recommended)');
  });

  test('probe scores do not affect main total', async ({ page }) => {
    await page.goto(PAGE);
    await setAllBase(page, 1);
    const before = await page.locator('#score-value').textContent();

    await page.locator('#tech-probes summary').click();
    await pickRadio(page, 'tp1-a'); // tech-p1 = 2
    await pickRadio(page, 'tp2-a'); // tech-p2 = 2

    const after = await page.locator('#score-value').textContent();
    expect(before).toBe(after);
  });
});

// ── Anti-Cheat Observations ──

test.describe('Anti-Cheat Observations', () => {
  test('anti-cheat section starts collapsed', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('#cheat-probes')).not.toHaveAttribute('open', '');
  });

  test('anti-cheat dropdown opens and shows 6 observations', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#cheat-probes summary').click();
    await expect(page.locator('#cheat-probes')).toHaveAttribute('open', '');
    await expect(page.locator('#cheat-probes .probe-content .radio-group')).toHaveCount(6);
    await expect(page.locator('#cheat-notes')).toBeVisible();
  });

  test('anti-cheat observations do not affect main score', async ({ page }) => {
    await page.goto(PAGE);
    await setAllBase(page, 1);
    const before = await page.locator('#score-value').textContent();

    await page.locator('#cheat-probes summary').click();
    await pickRadio(page, 'cheat-pace-c'); // cheat-pace = 0
    await pickRadio(page, 'cheat-template-c'); // cheat-template = 0

    const after = await page.locator('#score-value').textContent();
    expect(before).toBe(after);
  });

  test('observations are counted, never turned into a risk level', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#cheat-probes summary').click();
    await pickRadio(page, 'cheat-pace-c');
    await pickRadio(page, 'cheat-template-c');
    await pickRadio(page, 'cheat-tone-a');
    await expect(page.locator('#observation-label')).toHaveText('2 to follow up');
  });

  test('internal report lists observations with their limits', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#cheat-probes summary').click();
    await pickRadio(page, 'cheat-pace-c');
    await page.locator('#cheat-notes').fill('Long pause before fluent answer');
    const md = await page.evaluate(() => generateInternalReport());
    expect(md).toContain('## Follow-up Observations');
    expect(md).toContain('Long pause before fluent answer');
    expect(md).toContain('cannot show that someone used AI');
    expect(md).not.toMatch(/risk|anti-cheat/i);
  });

  test('candidate feedback does not mention observations', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#cheat-probes summary').click();
    await pickRadio(page, 'cheat-pace-c');
    await setAllBase(page, 1);
    const md = await page.evaluate(() => generateCandidateReport());
    expect(md).toContain('Interview Feedback');
    expect(md).not.toMatch(/observation|AI|cheat/);
  });
});

// ── Help Modal ──

test.describe('Help Modal', () => {
  test('opens when ? button is clicked', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('#help-overlay')).not.toHaveClass(/visible/);
    await page.locator('.help-trigger').first().click();
    await expect(page.locator('#help-overlay')).toHaveClass(/visible/);
    await expect(page.locator('#help-title')).not.toBeEmpty();
  });

  test('shows objective, suggested questions, and look-for sections', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('.help-trigger').first().click();
    const texts = await page.locator('.help-section-label').allTextContents();
    expect(texts).toContain('Objective');
    expect(texts).toContain('Try Asking');
    expect(texts).toContain('Look For');
  });

  test('closes with X button', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('.help-trigger').first().click();
    await expect(page.locator('#help-overlay')).toHaveClass(/visible/);
    await page.locator('.help-modal-close').click();
    await expect(page.locator('#help-overlay')).not.toHaveClass(/visible/);
  });

  test('closes with Escape key', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('.help-trigger').first().click();
    await expect(page.locator('#help-overlay')).toHaveClass(/visible/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#help-overlay')).not.toHaveClass(/visible/);
  });

  test('closes when clicking overlay background', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('.help-trigger').first().click();
    await expect(page.locator('#help-overlay')).toHaveClass(/visible/);
    await page.locator('#help-overlay').click({ position: { x: 10, y: 10 } });
    await expect(page.locator('#help-overlay')).not.toHaveClass(/visible/);
  });
});

// ── Keyboard Shortcuts ──

test.describe('Keyboard Shortcuts', () => {
  test('focuses candidate name with /', async ({ page }) => {
    await page.goto(PAGE);
    await page.keyboard.press('/');
    await expect(page.locator('#candidate-name')).toBeFocused();
  });

  test('rates a focused question with 1/2/3', async ({ page }) => {
    await page.goto(PAGE);
    const group = page.locator('.control-group').filter({ has: page.locator('input[name="comm-1"]') });
    await group.focus();
    await expect(group).toBeFocused();

    await page.keyboard.press('1');
    await expect(page.locator('input[name="comm-1"][value="2"]')).toBeChecked();
    await page.keyboard.press('2');
    await expect(page.locator('input[name="comm-1"][value="1"]')).toBeChecked();
    await page.keyboard.press('3');
    await expect(page.locator('input[name="comm-1"][value="0"]')).toBeChecked();
  });

  test('opens help for the focused question with ?', async ({ page }) => {
    await page.goto(PAGE);
    const group = page.locator('.control-group').filter({ has: page.locator('input[name="story-1"]') });
    await group.focus();
    await page.keyboard.press('?');
    await expect(page.locator('#help-overlay')).toHaveClass(/visible/);
    await expect(page.locator('#help-title')).toContainText('Narrative Consistency');
  });
});

// ── Reset ──

test.describe('Reset', () => {
  test('Reset nav button clears everything', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#candidate-name').fill('Test Person');
    await setQuestion(page, 'comm-1', 2);
    await setQuestion(page, 'comm-2', 2);
    await page.locator('#notes').fill('Some notes');
    await page.locator('#cheat-probes summary').click();
    await page.locator('#cheat-notes').fill('Typing heard before answers');
    await page.locator('#tech-probes summary').click();

    await page.locator('#evidence-comm').fill('Explained the outage in order');
    await expect(page.locator('#score-value')).toHaveText('2/18 rated');
    await expect(page.locator('#tech-probes')).toHaveAttribute('open', '');

    await page.locator('nav a').filter({ hasText: 'Reset' }).click();

    await expect(page.locator('#candidate-name')).toHaveValue('');
    await expect(page.locator('#notes')).toHaveValue('');
    await expect(page.locator('#cheat-notes')).toHaveValue('');
    await expect(page.locator('#evidence-comm')).toHaveValue('');
    await expect(page.locator('#score-value')).toHaveText('0/18 rated');
    await expect(page.locator('#verdict-label')).toHaveText('Not assessed');
    await expect(page.locator('#tech-probes')).not.toHaveAttribute('open', '');
  });

  test('sidebar Reset Assessment button works', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#candidate-name').fill('Test');
    await setQuestion(page, 'vibe-1', 2);
    await page.locator('.reset-button').click();
    await expect(page.locator('#candidate-name')).toHaveValue('');
    await expect(page.locator('#score-value')).toHaveText('0/18 rated');
  });

  test('reset closes all probe dropdowns', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#solve-probes summary').click();
    await page.locator('#tech-probes summary').click();
    await page.locator('#cheat-probes summary').click();
    await expect(page.locator('#solve-probes')).toHaveAttribute('open', '');
    await expect(page.locator('#tech-probes')).toHaveAttribute('open', '');
    await expect(page.locator('#cheat-probes')).toHaveAttribute('open', '');

    await page.locator('.reset-button').click();
    await expect(page.locator('#solve-probes')).not.toHaveAttribute('open', '');
    await expect(page.locator('#tech-probes')).not.toHaveAttribute('open', '');
    await expect(page.locator('#cheat-probes')).not.toHaveAttribute('open', '');
    await expect(page.locator('#own-probes')).not.toHaveAttribute('open', '');
  });
});

// ── Sessions ──

test.describe('Sessions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PAGE);
    await page.evaluate(() => {
      localStorage.clear();
    });
    await page.reload();
  });

  test('save button persists candidate name and scores', async ({ page }) => {
    await page.locator('#candidate-name').fill('Alex Smith');
    await setQuestion(page, 'comm-1', 2);
    await setQuestion(page, 'comm-2', 0);
    await page.locator('#save-session-btn').click();

    const sessions = await page.evaluate(() => {
      return JSON.parse(localStorage.getItem('vibe-check-sessions') || '[]');
    });
    expect(sessions.length).toBe(1);
    expect(sessions[0].name).toBe('Alex Smith');
    expect(sessions[0].scores['comm-1']).toBe(2);
    expect(sessions[0].scores['comm-2']).toBe(0);
    expect(sessions[0].scores['comm-3']).toBe(null);
  });

  test('reload restores the current session', async ({ page }) => {
    await page.locator('#candidate-name').fill('Jamie Doe');
    await page.locator('#role-select').selectOption('tech-lead');
    await setQuestion(page, 'story-1', 0);
    await page.locator('#notes').fill('Good energy');
    await page.locator('#evidence-story').fill('Dates changed twice');
    await page.locator('#save-session-btn').click();

    await page.reload();
    await expect(page.locator('#candidate-name')).toHaveValue('Jamie Doe');
    await expect(page.locator('#role-select')).toHaveValue('tech-lead');
    await expect(page.locator('#score-value')).toHaveText('1/18 rated');
    await expect(page.locator('#evidence-story')).toHaveValue('Dates changed twice');
    await expect(page.locator('#notes')).toHaveValue('Good energy');
  });

  test('sessions drawer lists saved sessions', async ({ page }) => {
    await page.locator('#candidate-name').fill('Jordan');
    await page.locator('#save-session-btn').click();
    await page.locator('#sessions-btn').click();

    await expect(page.locator('#sessions-overlay')).toHaveClass(/visible/);
    await expect(page.locator('.sessions-item-name')).toHaveText('Jordan');
  });

  test('load a different session from the drawer', async ({ page }) => {
    await page.locator('#candidate-name').fill('First');
    await setQuestion(page, 'comm-1', 2);
    await page.locator('#save-session-btn').click();

    await page.locator('#new-session-btn').click();
    await page.locator('#candidate-name').fill('Second');
    await setQuestion(page, 'comm-1', 0);
    await page.locator('#save-session-btn').click();

    await page.locator('#sessions-btn').click();
    const items = page.locator('.sessions-item');
    await expect(items).toHaveCount(2);

    // Second is active; load first
    await items.nth(1).locator('button[data-action="load"]').click();
    await expect(page.locator('#candidate-name')).toHaveValue('First');
    await expect(page.locator('input[name="comm-1"][value="2"]')).toBeChecked();
  });

  test('delete a session from the drawer', async ({ page }) => {
    await page.locator('#candidate-name').fill('Delete Me');
    await page.locator('#save-session-btn').click();

    await page.locator('#sessions-btn').click();
    page.on('dialog', dialog => dialog.accept());
    await page.locator('button[data-action="delete"]').click();

    await expect(page.locator('.sessions-empty')).toBeVisible();
    const sessions = await page.evaluate(() => {
      return JSON.parse(localStorage.getItem('vibe-check-sessions') || '[]');
    });
    expect(sessions.length).toBe(0);
  });
});

// ── Sessions saved before unrated questions existed ──

test.describe('Version 1 sessions', () => {
  const open = async (page, changes) => {
    await page.evaluate(changes => {
      const scores = {};
      document.querySelectorAll('input[type="radio"]').forEach(r => { scores[r.name] = 1; });
      localStorage.setItem('vibe-check-sessions', JSON.stringify([{
        id: 'old', schemaVersion: 1, name: 'Old', role: 'tech-lead', notes: '', cheatNotes: '',
        createdAt: '2026-01-01', updatedAt: '2026-01-01', scores: { ...scores, ...changes }
      }]));
      localStorage.setItem('vibe-check-current-id', 'old');
    }, changes);
    await page.reload();
  };

  test('an untouched one opens blank, not Borderline', async ({ page }) => {
    await open(page, {});
    await expect(page.locator('#verdict-label')).toHaveText('Not assessed');
    await expect(page.locator('#legacy-note')).toBeHidden();
  });

  test('a rated one keeps its ratings and warns about defaults', async ({ page }) => {
    await open(page, { 'comm-1': 2 });
    await expect(page.locator('#score-value')).toHaveText('19/36');
    await expect(page.locator('#legacy-note')).toBeVisible();
  });
});

// ── Roles ──

test.describe('Role Selection', () => {
  test('role is saved and restored with the session', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#candidate-name').fill('Role Test');
    await page.locator('#role-select').selectOption('engineering-manager');
    await page.locator('#save-session-btn').click();

    await page.reload();
    await expect(page.locator('#role-select')).toHaveValue('engineering-manager');
  });

  test('internal report includes role context', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#role-select').selectOption('tech-lead');
    const md = await page.evaluate(() => generateInternalReport());
    expect(md).toContain('**Role:** Tech Lead');
    expect(md).toContain('For the **Tech Lead** role');
  });
});

// ── Timer ──

test.describe('Interview Timer', () => {
  test('timer starts and increments', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#timer-start').click();
    await page.waitForTimeout(1200);
    await expect(page.locator('#timer-display')).not.toHaveText('00:00');
  });

  test('insert timestamp button adds [MM:SS] to notes', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#timer-start').click();
    await page.waitForTimeout(1500);
    await page.locator('button[data-target="notes"]').click();
    const value = await page.locator('#notes').inputValue();
    expect(value).toMatch(/^\[\d{2}:\d{2}\] /);
  });
});

// ── Print ──

test.describe('Print Report', () => {
  test('Print Report button is visible', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('button').filter({ hasText: 'Print Report' })).toBeVisible();
  });
});

// ── Downloads ──

test.describe('Downloads', () => {
  test('Download Internal Review triggers a file download', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#candidate-name').fill('Jane Doe');
    const downloadPromise = page.waitForEvent('download');
    await page.locator('button').filter({ hasText: 'Download Internal Review' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/jane-doe.*internal-review\.md$/);
  });

  test('Download Candidate Feedback triggers a file download', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#candidate-name').fill('Jane Doe');
    await setAllBase(page, 1);
    const downloadPromise = page.waitForEvent('download');
    await page.locator('button').filter({ hasText: 'Download Candidate Feedback' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/jane-doe.*feedback\.md$/);
  });

  test('internal report contains score data', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#candidate-name').fill('Test Candidate');
    await setQuestion(page, 'comm-1', 2);

    const downloadPromise = page.waitForEvent('download');
    await page.locator('button').filter({ hasText: 'Download Internal Review' }).click();
    const download = await downloadPromise;
    const content = await (await download.createReadStream()).toArray();
    const text = Buffer.concat(content).toString();

    expect(text).toContain('Test Candidate');
    expect(text).toContain('Internal Review');
    expect(text).toContain('1 of 18');
    expect(text).toContain('not calculated until every question is rated');
    expect(text).toContain('none written down');
    expect(text).not.toMatch(/probability \||proceed/i);
  });

  test('candidate feedback contains growth areas for weak scores', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#candidate-name').fill('Low Scorer');
    await setAllBase(page, 1);
    await setQuestion(page, 'tech-1', 0);
    await setQuestion(page, 'tech-2', 0);
    await setQuestion(page, 'tech-3', 0);

    const downloadPromise = page.waitForEvent('download');
    await page.locator('button').filter({ hasText: 'Download Candidate Feedback' }).click();
    const download = await downloadPromise;
    const content = await (await download.createReadStream()).toArray();
    const text = Buffer.concat(content).toString();

    expect(text).toContain('Low Scorer');
    expect(text).toContain('Areas for Growth');
    expect(text).toContain('Technical');
  });

  test('internal report includes probe findings when probes are open', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#candidate-name').fill('Probed');
    await page.locator('#tech-probes summary').click();
    await pickRadio(page, 'tp1-c'); // tech-p1 = 0

    const downloadPromise = page.waitForEvent('download');
    await page.locator('button').filter({ hasText: 'Download Internal Review' }).click();
    const download = await downloadPromise;
    const content = await (await download.createReadStream()).toArray();
    const text = Buffer.concat(content).toString();

    expect(text).toContain('Probe Findings');
    expect(text).toContain('Hands-on exposure');
  });

  test('internal report includes solve probe findings when open', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#candidate-name').fill('SolveProbed');
    await page.locator('#solve-probes summary').click();
    await pickRadio(page, 'sp1-a'); // solve-p1 = 2

    const downloadPromise = page.waitForEvent('download');
    await page.locator('button').filter({ hasText: 'Download Internal Review' }).click();
    const download = await downloadPromise;
    const content = await (await download.createReadStream()).toArray();
    const text = Buffer.concat(content).toString();

    expect(text).toContain('Probe Findings');
    expect(text).toContain('Design trade-offs');
  });
});

// ── Auto-Advance ──

test.describe('Auto-Advance', () => {
  test('clicking a radio scrolls page toward next question', async ({ page }) => {
    await page.goto(PAGE);
    const scrollBefore = await page.evaluate(() => window.pageYOffset);
    await setQuestion(page, 'comm-1', 2);
    await page.waitForTimeout(1200);
    const scrollAfter = await page.evaluate(() => window.pageYOffset);
    expect(scrollAfter).toBeGreaterThanOrEqual(scrollBefore);
  });

  test('highlight animation class is applied and removed', async ({ page }) => {
    await page.goto(PAGE);
    await setQuestion(page, 'comm-1', 2);
    // Wait for delay + animation to complete
    await page.waitForTimeout(3000);
    const count = await page.locator('.control-group.highlight-next').count();
    expect(count).toBe(0);
  });
});

// ── Verdict Thresholds ──

test.describe('Verdict Thresholds', () => {
  test('More strong than weak at 24 of 36', async ({ page }) => {
    await page.goto(PAGE);
    await setAllBase(page, 1);
    // 6 questions at 2 + 12 at 1 = 24/36 = 67%
    await setQuestion(page, 'comm-1', 2);
    await setQuestion(page, 'comm-2', 2);
    await setQuestion(page, 'comm-3', 2);
    await setQuestion(page, 'story-1', 2);
    await setQuestion(page, 'story-2', 2);
    await setQuestion(page, 'story-3', 2);
    await expect(page.locator('#verdict-label')).toHaveText('More strong than weak');
  });

  test('Unlikely at low score', async ({ page }) => {
    await page.goto(PAGE);
    await setAllBase(page, 0);
    // Add back 12 points: 6 questions to 2 = 12/36 = 33%
    await setQuestion(page, 'comm-1', 2);
    await setQuestion(page, 'comm-2', 2);
    await setQuestion(page, 'comm-3', 2);
    await setQuestion(page, 'story-1', 2);
    await setQuestion(page, 'story-2', 2);
    await setQuestion(page, 'story-3', 2);
    await expect(page.locator('#verdict-label')).toHaveText('More weak than strong');
  });
});

// ── Piece Profile ──

test.describe('Piece Profile', () => {
  test('piece profile card is visible with all 5 pieces', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('#piece-card')).toBeVisible();
    const tiles = page.locator('.piece-tile');
    await expect(tiles).toHaveCount(5);
  });

  test('no archetype is suggested before every question is rated', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('.piece-tile.selected')).toHaveCount(0);
    await expect(page.locator('#piece-detail')).toBeHidden();
    await expect(page.locator('#sidebar-piece-name')).toHaveText('No archetype yet');
  });

  test('strong candidate matches Queen', async ({ page }) => {
    await page.goto(PAGE);
    await setAllBase(page, 2);
    await expect(page.locator('#piece-queen')).toHaveClass(/selected/);
    await expect(page.locator('#piece-detail-name')).toHaveText('Queen');
    await expect(page.locator('#pct-queen')).toHaveText('100%');
  });

  test('weak candidate matches Pawn', async ({ page }) => {
    await page.goto(PAGE);
    await setAllBase(page, 0);
    await expect(page.locator('#piece-pawn')).toHaveClass(/selected/);
    await expect(page.locator('#piece-detail-name')).toHaveText('Pawn');
    await expect(page.locator('#pct-pawn')).toHaveText('100%');
  });

  test('clicking a piece selects it manually', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#piece-rook').click();
    await expect(page.locator('#piece-rook')).toHaveClass(/selected/);
    await expect(page.locator('#piece-detail-name')).toHaveText('Rook');
    await expect(page.locator('#piece-detail-tag')).toContainText('Manual');
    await expect(page.locator('#piece-auto-label a')).toHaveText('Reset to auto-detect');
  });

  test('clicking selected piece deselects back to auto', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#piece-bishop').click();
    await expect(page.locator('#piece-detail-tag')).toContainText('Manual');
    await page.locator('#piece-bishop').click();
    await expect(page.locator('#piece-detail')).toBeHidden();
  });

  test('sidebar shows piece indicator', async ({ page }) => {
    await page.goto(PAGE);
    await setAllBase(page, 1);
    await expect(page.locator('#sidebar-piece-icon')).toBeVisible();
    await expect(page.locator('#sidebar-piece-name')).toContainText('%');
  });

  test('piece match percentages update with scores', async ({ page }) => {
    await page.goto(PAGE);
    const queenBefore = await page.locator('#pct-queen').textContent();
    await setAllBase(page, 2);
    const queenAfter = await page.locator('#pct-queen').textContent();
    expect(queenBefore).not.toBe(queenAfter);
  });

  test('piece detail shows dimension bars', async ({ page }) => {
    await page.goto(PAGE);
    await setAllBase(page, 1);
    const dims = page.locator('#piece-dims .piece-dim-row');
    await expect(dims).toHaveCount(6);
  });

  test('reset clears piece selection to auto', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('#piece-bishop').click();
    await expect(page.locator('#piece-detail-tag')).toContainText('Manual');
    await page.locator('.reset-button').click();
    await expect(page.locator('#piece-detail')).toBeHidden();
  });

  test('internal report includes piece profile section', async ({ page }) => {
    await page.goto(PAGE);
    await setAllBase(page, 1);
    const md = await page.evaluate(() => generateInternalReport());
    expect(md).toContain('## Piece Profile');
    expect(md).toContain('Closest Piece');
    expect(md).toContain('Dimension');
  });
});

// ── Responsive ──

test.describe('Responsive', () => {
  test('sidebar stacks on mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(PAGE);
    await expect(page.locator('.score-sidebar')).toBeVisible();
  });
});
