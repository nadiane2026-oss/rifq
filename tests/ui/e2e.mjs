// RIFQ UI smoke/e2e test with a mocked Supabase client.
// Run:  npx playwright install chromium && python3 -m http.server 8765 -d web &  node tests/ui/e2e.mjs
import { createRequire } from 'module';
import fs from 'fs';
let chromium;
try { ({ chromium } = await import('playwright')); }
catch { ({ chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright')); }

const BASE = 'http://127.0.0.1:8765/';
const SHOTS = process.argv[2] || new URL('./shots', import.meta.url).pathname;
fs.mkdirSync(SHOTS, { recursive: true });
const mock = fs.readFileSync(new URL('./mock-supabase.js', import.meta.url), 'utf8');
const errors = [];
const results = [];
const ok = (name) => { results.push('✔ ' + name); };

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});

async function newPage(viewport, cfg) {
  const ctx = await browser.newContext({ viewport, locale: 'ar-DZ', timezoneId: 'Africa/Algiers' });
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'application/javascript', body: mock }));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await ctx.addInitScript(c => { if (!sessionStorage.getItem('init')) { localStorage.clear(); localStorage.setItem('mock.cfg', JSON.stringify(c)); sessionStorage.setItem('init', '1'); } }, cfg);
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`[pageerror] ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(`[console] ${m.text()}`); });
  return page;
}
const expectText = async (page, text, name) => {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout: 5000 });
  ok(name);
};

// ── 1. Signed out: auth screen, RTL, language switch ──
{
  const page = await newPage({ width: 390, height: 844 }, { signedIn: false });
  await page.goto(BASE);
  await expectText(page, 'تسجيل الدخول', 'auth screen renders in Arabic');
  const dir = await page.evaluate(() => document.documentElement.dir);
  if (dir !== 'rtl') errors.push('Arabic is not RTL'); else ok('Arabic page is dir=rtl');
  await page.screenshot({ path: `${SHOTS}/01-auth-ar.png` });
  await page.getByRole('button', { name: 'Français' }).click();
  await expectText(page, 'Se connecter', 'switch to French');
  if (await page.evaluate(() => document.documentElement.dir) !== 'ltr') errors.push('French not LTR'); else ok('French page is dir=ltr');
  await page.locator('input[type=email]').fill('a@b.co'); await page.locator('input[type=password]').fill('wrongpass');
  await page.getByRole('button', { name: 'Se connecter' }).last().click();
  await expectText(page, 'E-mail ou mot de passe incorrect', 'translated login error');
  await page.getByRole('button', { name: 'Créer un compte' }).click();
  await page.locator('input[type=email]').fill('a@b.co'); await page.locator('input[type=password]').fill('longenough');
  await page.locator('input[autocomplete=given-name]').fill('Lucas');
  await page.getByRole('button', { name: 'Créer un compte' }).last().click();
  await expectText(page, "J'ai 16 ans", 'signup requires age confirmation');
  await page.locator('input[type=checkbox]').check();
  await page.getByRole('button', { name: 'Créer un compte' }).last().click();
  await expectText(page, 'Consultez votre boîte mail', 'signup asks to confirm email');
  await page.context().close();
}

// ── 2. Onboarding → Today → check-ins (mobile, Arabic) ──
{
  const page = await newPage({ width: 390, height: 844 }, { signedIn: true, onboarded: false, locale: 'ar' });
  await page.goto(BASE);
  await expectText(page, 'اختر لغتك', 'onboarding step 1');
  await page.getByRole('button', { name: 'العربية' }).click();
  await expectText(page, 'هل تريد إظهار الأنشطة الدينية', 'onboarding step 2 (religious opt-in)');
  await page.getByRole('button', { name: 'نعم، أظهرها' }).click();
  await expectText(page, 'منطقتك الزمنية', 'onboarding step 3 (timezone)');
  await page.getByRole('button', { name: 'متابعة' }).click();
  await expectText(page, 'على ماذا تريد', 'onboarding step 4 (templates)');
  await page.screenshot({ path: `${SHOTS}/02-onboarding-ar.png` });
  await page.getByRole('button', { name: 'تحديد الكل' }).click();
  await page.getByRole('button', { name: 'إلغاء التحديد' }).click();
  if (await page.locator('.chip.on').count()) errors.push('deselect all failed'); else ok('onboarding select/deselect all');
  for (const n of ['صلاة الفجر', 'شرب الماء', 'قراءة كتاب', 'أهم 3 أولويات', 'تمارين رياضية']) await page.getByRole('button', { name: n }).click();
  await page.getByRole('button', { name: 'ابدأ' }).click();
  await expectText(page, 'صباح الخير', 'today greeting', ).catch(async () => { await expectText(page, 'أمينة', 'today header'); });
  await expectText(page, 'صلاة الفجر', 'today lists the chosen activities');
  await page.screenshot({ path: `${SHOTS}/03-today-empty-ar.png` });

  await page.getByRole('button', { name: /تحديد كمنجز: صلاة الفجر/ }).click();
  await page.waitForFunction(() => document.querySelector('.act-row.done'));
  ok('binary check-in marks done');
  await page.getByRole('button', { name: '+250 مل' }).click();
  await page.waitForTimeout(300);
  await expectText(page, '250 / 2,000', 'quantity quick-add updates progress');
  await page.getByRole('button', { name: /أهم 3 أولويات/ }).click();
  await page.locator('.checklist input').first().check();
  await page.getByRole('button', { name: 'حفظ' }).click();
  await expectText(page, '1/3', 'checklist partial saved');
  await page.getByRole('button', { name: /إضافة: تمارين رياضية/ }).click();
  await expectText(page, 'هذا الأسبوع · 1/3', 'weekly quota +1');
  await page.locator('.act-row').filter({ hasText: 'قراءة كتاب' }).getByRole('button', { name: 'المزيد' }).click();
  await page.getByRole('button', { name: 'يوم راحة' }).click();
  await expectText(page, 'يوم عطلة', 'rest day marks activity off');
  await page.screenshot({ path: `${SHOTS}/04-today-ar.png`, fullPage: true });

  // Challenge a friend from Today
  await expectText(page, 'تحدَّ صديقاً', 'Today shows "challenge a friend" call to action');
  await page.screenshot({ path: `${SHOTS}/04b-today-cta-ar.png` });
  await page.locator('.cta-card').getByRole('button', { name: /تحدَّ صديقاً/ }).click();
  await expectText(page, 'في أي الأنشطة تتنافسان', 'challenge sheet lists my activities');
  await page.getByRole('button', { name: 'تحديد الكل' }).click();
  const offCount = await page.locator('.sheet .chip:not(.on)').count();
  if (offCount) errors.push('select all left ' + offCount + ' unselected'); else ok('"select all" selects every activity');
  await expectText(page, 'إلغاء التحديد', 'toggle switches to "deselect all"');
  await page.getByRole('button', { name: 'إنشاء التحدي ودعوة صديق' }).click();
  await expectText(page, 'ترتيب هذا الأسبوع', 'challenge group shows weekly ranking');
  await page.locator('a.btn.wa').first().waitFor({ timeout: 5000 });
  const wa = await page.locator('a.btn.wa').first().getAttribute('href');
  if (!wa.startsWith('https://wa.me/?text=') || !decodeURIComponent(wa).includes('#/join/')) errors.push('WhatsApp link malformed: ' + wa); else ok('WhatsApp invite link contains the join link');
  await page.screenshot({ path: `${SHOTS}/04c-challenge-ar.png`, fullPage: true });
  await page.keyboard.press('Escape');
  await expectText(page, 'تقدم اليوم', 'challenge opens the room');
  await page.locator('.composer textarea').fill('السلام عليكم، بالتوفيق 💪');
  await page.locator('.composer button').click();
  await page.locator('.msg.mine').filter({ hasText: 'السلام عليكم' }).waitFor({ timeout: 5000 });
  ok('chat message sent and shown');
  await page.screenshot({ path: `${SHOTS}/04e-room-ar.png`, fullPage: true });
  await page.goto(page.url().split('#')[0] + '#' + page.url().split('#')[1].split('?')[0] + '?tab=today');
  await expectText(page, 'Sara', 'ranking lists both members');
  await expectText(page, 'الصلاة والقرآن والأخلاق لا تدخل في الترتيب', 'ranking explains worship is excluded');
  await page.screenshot({ path: `${SHOTS}/04d-ranking-ar.png`, fullPage: true });
  await page.goto(BASE + '#/today');
  await expectText(page, 'تحدَّ صديقاً آخر', 'Today keeps a smaller challenge button once in a group');

  // Past day via week strip
  await page.locator('.wday').nth(4).click();
  await expectText(page, 'أنت تشاهد يوماً سابقاً', 'week strip opens a past day');

  // Calendar
  await page.goto(BASE + '#/calendar');
  await expectText(page, 'أُنجز جزئياً', 'calendar renders with legend');
  await page.screenshot({ path: `${SHOTS}/05-calendar-ar.png` });

  // Create a custom activity
  await page.goto(BASE + '#/new');
  await page.getByRole('button', { name: 'أنشئ نشاطي الخاص' }).click();
  await page.getByLabel('الاسم').fill('الاتصال بجدتي');
  await page.locator('select').filter({ has: page.locator('option[value=weekdays]') }).selectOption('weekdays');
  await page.screenshot({ path: `${SHOTS}/06-new-activity-ar.png`, fullPage: true });
  await page.getByRole('button', { name: 'إنشاء النشاط' }).click();
  await expectText(page, 'الاتصال بجدتي', 'custom activity created');

  // Activity detail
  await page.locator('a.act-main').filter({ hasText: 'صلاة الفجر' }).click();
  await expectText(page, 'أيام متتالية', 'activity detail shows streak');
  await page.screenshot({ path: `${SHOTS}/07-detail-ar.png`, fullPage: true });

  // Groups
  await page.goto(BASE + '#/spaces');
  await page.getByRole('button', { name: 'مجموعة جديدة' }).click();
  await page.getByLabel('اسم المجموعة').fill('حلقة القرآن');
  await page.getByRole('button', { name: 'إنشاء المجموعة' }).click();
  await expectText(page, 'K7PQ 2MXA', 'group created with invite code');
  await page.screenshot({ path: `${SHOTS}/08-group-settings-ar.png`, fullPage: true });
  await page.getByRole('tab', { name: 'الأعضاء' }).click();
  await expectText(page, 'Sara', 'members tab lists members');
  await page.getByRole('tab', { name: 'اليوم' }).click();
  await page.getByRole('link', { name: 'إضافة نشاط مشترك' }).click();
  await page.getByRole('button', { name: /قراءة القرآن/ }).click();
  await page.getByRole('button', { name: 'إنشاء النشاط' }).click();
  await page.waitForTimeout(400);
  const gid = await page.evaluate(() => JSON.parse(localStorage.getItem('mock.db')).workspaces.filter(w => w.type === 'group').at(-1).id);
  await page.goto(BASE + `#/g/${gid}?tab=today`);
  await expectText(page, 'أنجزوا اليوم', 'group today shows member progress');
  await page.locator('.act-row').filter({ hasText: 'قراءة القرآن' }).getByRole('button', { name: /الكمية/ }).click();
  await page.locator('.stepper input').fill('5');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await page.waitForTimeout(400);
  await page.getByRole('tab', { name: 'الغرفة' }).click();
  await page.locator('.event.completion').first().waitFor({ timeout: 5000 });
  ok('room shows completion events');
  await page.locator('.person').first().waitFor();
  ok('room shows member progress rings');
  await page.getByRole('button', { name: 'تشجيع' }).first().click().catch(() => {});
  await page.screenshot({ path: `${SHOTS}/09-group-feed-ar.png`, fullPage: true });
  await page.goto(BASE + '#/join/K7PQ2MXA');
  await expectText(page, 'أنت عضو في هذه المجموعة', 'join preview for existing member');

  // Notifications & settings
  await page.goto(BASE + '#/notifications');
  await expectText(page, 'انضم إلى', 'notifications list');
  await page.goto(BASE + '#/me');
  await expectText(page, 'الخصوصية والبيانات', 'settings page');
  await page.screenshot({ path: `${SHOTS}/10-settings-ar.png`, fullPage: true });
  await page.getByRole('radio', { name: 'English' }).click();
  await expectText(page, 'Profile & settings', 'switch app language to English');
  if (await page.evaluate(() => document.documentElement.dir) !== 'ltr') errors.push('English not LTR'); else ok('English page is dir=ltr');
  await page.getByRole('radio', { name: '٠ ١ ٢ ٣' }).click();
  await page.goto(BASE + '#/today');
  await expectText(page, '٢٥٠', 'Eastern Arabic numerals applied');
  await page.context().close();
}

// ── 3. Desktop, French, dark ──
{
  const page = await newPage({ width: 1280, height: 860 }, { signedIn: true, onboarded: true, locale: 'fr' });
  await page.addInitScript(() => localStorage.setItem('rifq.theme', 'dark'));
  await page.goto(BASE + '#/today');
  await expectText(page, "Rien de prévu", 'desktop French empty today');
  await page.goto(BASE + '#/new');
  await page.getByRole('button', { name: /Boire de l'eau/ }).click();
  await page.getByRole('button', { name: "Créer l'activité" }).click();
  await expectText(page, "Boire de l'eau", 'template activity created (fr)');
  await page.getByRole('button', { name: '+250 ml' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/11-desktop-fr-dark.png` });
  if (!(await page.locator('.sidebar').isVisible())) errors.push('sidebar not visible on desktop'); else ok('desktop sidebar layout');
  await page.context().close();
}

// ── 4. Desktop Arabic light (RTL sidebar on the right) ──
{
  const page = await newPage({ width: 1280, height: 860 }, { signedIn: true, onboarded: true, locale: 'ar' });
  await page.goto(BASE + '#/new');
  await page.getByRole('button', { name: /شرب الماء/ }).click();
  await page.getByRole('button', { name: 'إنشاء النشاط' }).click();
  await page.waitForTimeout(300);
  const box = await page.locator('.sidebar').boundingBox();
  if (box.x < 600) errors.push('RTL sidebar should be on the right'); else ok('RTL sidebar on the right');
  await page.screenshot({ path: `${SHOTS}/12-desktop-ar.png` });
  await page.context().close();
}

await browser.close();
console.log(results.join('\n'));
console.log(`\n${results.length} checks passed`);
if (errors.length) { console.log('\nERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('No page or console errors.');
