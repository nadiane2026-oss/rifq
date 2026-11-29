// RIFQ · Activity templates
// Religious templates contain ONLY activity names: no Quranic or Hadith text.
// Their wording still needs review by a qualified person before public launch.

export const CATEGORIES = [
  { key: 'religion', icon: '🕌', religious: true },
  { key: 'health', icon: '🏃' },
  { key: 'nutrition', icon: '🥗' },
  { key: 'reading', icon: '📚' },
  { key: 'learning', icon: '🎓' },
  { key: 'productivity', icon: '🎯' },
  { key: 'family', icon: '🏡' },
  { key: 'character', icon: '🌱' },
  { key: 'social', icon: '🤝' },
  { key: 'sleep', icon: '🌙' },
  { key: 'goals', icon: '⭐' },
  { key: 'custom', icon: '✨' },
];

const daily = { kind: 'daily' };

export const TEMPLATES = [
  // ── Spirituality (shown only when religious content is enabled) ──
  { key: 'fajr', category: 'religion', icon: '🌅', type: 'binary', rule: daily,
    name: { ar: 'صلاة الفجر', en: 'Fajr prayer', fr: 'Prière du Fajr' } },
  { key: 'dhuhr', category: 'religion', icon: '☀️', type: 'binary', rule: daily,
    name: { ar: 'صلاة الظهر', en: 'Dhuhr prayer', fr: 'Prière du Dhuhr' } },
  { key: 'asr', category: 'religion', icon: '🌤️', type: 'binary', rule: daily,
    name: { ar: 'صلاة العصر', en: 'Asr prayer', fr: "Prière de l'Asr" } },
  { key: 'maghrib', category: 'religion', icon: '🌇', type: 'binary', rule: daily,
    name: { ar: 'صلاة المغرب', en: 'Maghrib prayer', fr: 'Prière du Maghrib' } },
  { key: 'isha', category: 'religion', icon: '🌙', type: 'binary', rule: daily,
    name: { ar: 'صلاة العشاء', en: 'Isha prayer', fr: "Prière de l'Isha" } },
  { key: 'witr', category: 'religion', icon: '✨', type: 'binary', rule: daily,
    name: { ar: 'صلاة الوتر', en: 'Witr prayer', fr: 'Prière du Witr' } },
  { key: 'quran_pages', category: 'religion', icon: '📖', type: 'counter', target: 5, unit: 'pages', rule: daily,
    name: { ar: 'قراءة القرآن', en: 'Quran reading', fr: 'Lecture du Coran' } },
  { key: 'adhkar_morning', category: 'religion', icon: '🌄', type: 'binary', rule: daily,
    name: { ar: 'أذكار الصباح', en: 'Morning adhkar', fr: 'Adhkar du matin' } },
  { key: 'adhkar_evening', category: 'religion', icon: '🌆', type: 'binary', rule: daily,
    name: { ar: 'أذكار المساء', en: 'Evening adhkar', fr: 'Adhkar du soir' } },
  { key: 'fast_mon_thu', category: 'religion', icon: '🌙', type: 'binary', rule: { kind: 'weekdays', days: [1, 4] },
    name: { ar: 'صيام الاثنين والخميس', en: 'Monday & Thursday fasting', fr: 'Jeûne du lundi et du jeudi' } },
  { key: 'charity_weekly', category: 'religion', icon: '🤲', type: 'binary', rule: { kind: 'times_per_week', count: 1 },
    name: { ar: 'صدقة', en: 'Charity', fr: 'Aumône' } },

  // ── Health & fitness ──
  { key: 'walk', category: 'health', icon: '🚶', type: 'duration', target: 30, unit: 'min', rule: daily,
    name: { ar: 'المشي', en: 'Walking', fr: 'Marche' } },
  { key: 'workout', category: 'health', icon: '🏋️', type: 'binary', rule: { kind: 'times_per_week', count: 3 },
    name: { ar: 'تمارين رياضية', en: 'Workout', fr: 'Séance de sport' } },
  { key: 'stretch', category: 'health', icon: '🧘', type: 'duration', target: 10, unit: 'min', rule: daily,
    name: { ar: 'تمارين الإطالة', en: 'Stretching', fr: 'Étirements' } },
  { key: 'steps', category: 'health', icon: '👟', type: 'quantity', target: 8000, unit: 'steps', rule: daily,
    name: { ar: 'عدد الخطوات', en: 'Daily steps', fr: 'Pas quotidiens' } },

  // ── Nutrition ──
  { key: 'water', category: 'nutrition', icon: '💧', type: 'quantity', target: 2000, unit: 'ml', rule: daily,
    name: { ar: 'شرب الماء', en: 'Drink water', fr: "Boire de l'eau" } },
  { key: 'fruit', category: 'nutrition', icon: '🍎', type: 'counter', target: 2, unit: 'servings', rule: daily,
    name: { ar: 'تناول الفاكهة', en: 'Eat fruit', fr: 'Manger des fruits' } },
  { key: 'veggies', category: 'nutrition', icon: '🥦', type: 'counter', target: 3, unit: 'servings', rule: daily,
    name: { ar: 'تناول الخضار', en: 'Eat vegetables', fr: 'Manger des légumes' } },
  { key: 'no_sugar', category: 'nutrition', icon: '🍬', type: 'binary', rule: daily,
    name: { ar: 'بدون سكر مضاف', en: 'No added sugar', fr: 'Sans sucre ajouté' } },

  // ── Reading & learning ──
  { key: 'read', category: 'reading', icon: '📚', type: 'counter', target: 10, unit: 'pages', rule: daily,
    name: { ar: 'قراءة كتاب', en: 'Read a book', fr: 'Lire un livre' } },
  { key: 'language', category: 'learning', icon: '🗣️', type: 'duration', target: 15, unit: 'min', rule: daily,
    name: { ar: 'تعلم لغة', en: 'Language practice', fr: 'Pratique d’une langue' } },
  { key: 'study', category: 'learning', icon: '🎓', type: 'duration', target: 45, unit: 'min', rule: { kind: 'weekdays', days: [0, 1, 2, 3, 4] },
    name: { ar: 'جلسة مراجعة', en: 'Study session', fr: 'Session de révision' } },

  // ── Productivity ──
  { key: 'plan_day', category: 'productivity', icon: '🗓️', type: 'binary', rule: daily,
    name: { ar: 'التخطيط لليوم', en: 'Plan the day', fr: 'Planifier la journée' } },
  { key: 'deep_work', category: 'productivity', icon: '🎯', type: 'duration', target: 60, unit: 'min', rule: daily,
    name: { ar: 'عمل مركّز', en: 'Deep work', fr: 'Travail concentré' } },
  { key: 'top3', category: 'productivity', icon: '✅', type: 'checklist', rule: daily,
    checklist: { ar: ['الأولوية 1', 'الأولوية 2', 'الأولوية 3'], en: ['Priority 1', 'Priority 2', 'Priority 3'], fr: ['Priorité 1', 'Priorité 2', 'Priorité 3'] },
    name: { ar: 'أهم 3 أولويات', en: 'Top 3 priorities', fr: '3 priorités du jour' } },

  // ── Family & relationships ──
  { key: 'call_parents', category: 'family', icon: '📞', type: 'binary', rule: daily,
    name: { ar: 'الاتصال بالوالدين', en: 'Call my parents', fr: 'Appeler mes parents' } },
  { key: 'family_time', category: 'family', icon: '🏡', type: 'duration', target: 30, unit: 'min', rule: daily,
    name: { ar: 'وقت مع العائلة', en: 'Family time', fr: 'Temps en famille' } },
  { key: 'visit_relatives', category: 'family', icon: '🤗', type: 'binary', rule: { kind: 'times_per_week', count: 1 },
    name: { ar: 'زيارة الأقارب', en: 'Visit relatives', fr: 'Rendre visite à la famille' } },

  // ── Character (private commitments) ──
  { key: 'gratitude', category: 'character', icon: '🙏', type: 'binary', rule: daily,
    name: { ar: 'الامتنان', en: 'Gratitude', fr: 'Gratitude' } },
  { key: 'kindness', category: 'character', icon: '💚', type: 'binary', rule: daily,
    name: { ar: 'عمل طيب', en: 'An act of kindness', fr: 'Un geste de bienveillance' } },
  { key: 'no_gossip', category: 'character', icon: '🤐', type: 'binary', rule: daily,
    name: { ar: 'تجنب الغيبة', en: 'Avoid gossip', fr: 'Éviter les commérages' } },
  { key: 'patience', category: 'character', icon: '🌿', type: 'binary', rule: daily,
    name: { ar: 'الصبر وكظم الغيظ', en: 'Patience, control anger', fr: 'Patience, maîtrise de la colère' } },

  // ── Social & sleep ──
  { key: 'volunteer', category: 'social', icon: '🤝', type: 'binary', rule: { kind: 'times_per_week', count: 1 },
    name: { ar: 'العمل التطوعي', en: 'Volunteering', fr: 'Bénévolat' } },
  { key: 'sleep_early', category: 'sleep', icon: '😴', type: 'time_target', target_time: '23:00', rule: daily,
    name: { ar: 'النوم مبكراً', en: 'Sleep early', fr: 'Se coucher tôt' } },
];

export const ICONS = ['✨','💧','📖','📚','🕌','🌅','🌙','☀️','🤲','🏃','🚶','🏋️','🧘','👟','🚴','🏊','🥗','🍎','🥦',
  '🎓','🗣️','💻','✍️','🎯','✅','🗓️','🏡','📞','🤗','💚','🙏','🌱','🌿','🤐','🤝','😴','⭐','🎨','🎵','🧹','💰','🧠'];

export const UNITS_BY_TYPE = {
  quantity: ['ml', 'steps', 'servings', 'pages'],
  duration: ['min'],
  counter: ['pages', 'times', 'servings'],
};

export function templateName(tpl, locale) { return tpl.name[locale] || tpl.name.en; }
