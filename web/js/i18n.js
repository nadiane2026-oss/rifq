// RIFQ · Internationalization (ar / en / fr)
// Phrasing avoids count-dependent plurals ("Label: N"), so Arabic's six plural
// forms never produce broken grammar.

const dict = {
  en: {
    'app.name': 'RIFQ', 'app.tagline': 'Grow together. Stay consistent. Live better.',
    'nav.today': 'Today', 'nav.calendar': 'Calendar', 'nav.activities': 'Activities', 'nav.spaces': 'Spaces',
    'nav.me': 'Me', 'nav.notifications': 'Notifications', 'nav.new': 'New',

    'auth.signin': 'Sign in', 'auth.signup': 'Create account', 'auth.email': 'Email', 'auth.password': 'Password',
    'auth.password_hint': 'At least 8 characters', 'auth.name': 'Your name', 'auth.adult': 'I am 16 or older',
    'auth.forgot': 'Forgot password?', 'auth.send_reset': 'Send reset link',
    'auth.reset_sent': 'If this email has an account, a reset link is on its way.',
    'auth.check_email': 'Check your inbox to confirm your email, then sign in.',
    'auth.have_account': 'Already have an account?', 'auth.no_account': 'New to RIFQ?',
    'auth.new_password': 'Choose a new password', 'auth.save_password': 'Save password',
    'auth.password_updated': 'Password updated.', 'auth.signout': 'Sign out',
    'auth.welcome': 'Meaningful goals. A clear system. You are not alone.',

    'onb.step': 'Step', 'onb.language': 'Choose your language', 'onb.religious_q': 'Show religious activities?',
    'onb.religious_hint': 'Prayer, Quran and dhikr templates. You can change this any time in settings.',
    'onb.yes': 'Yes, show them', 'onb.no': 'Not for me', 'onb.timezone': 'Your time zone',
    'onb.timezone_hint': 'Your day starts and ends in this time zone.',
    'onb.pick': 'What do you want to work on?', 'onb.pick_hint': 'Pick a few to start. You can adjust them later.',
    'onb.start': 'Start', 'onb.skip': 'Skip for now', 'onb.next': 'Continue',

    'today.greeting_morning': 'Good morning', 'today.greeting_day': 'Good afternoon', 'today.greeting_evening': 'Good evening',
    'today.progress': 'Today', 'today.empty_title': 'Nothing planned for this day',
    'today.empty_body': 'Add an activity you want to keep up. Start small.',
    'today.add': 'Add activity', 'today.all_done': 'Everything done. Well done.',
    'today.personal': 'Personal', 'today.past_day': 'You are viewing a past day', 'today.back_today': 'Back to today',

    'check.done': 'Done', 'check.mark': 'Mark as done', 'check.undo': 'Undo', 'check.add': 'Add',
    'check.value': 'Amount', 'check.note': 'Private note', 'check.note_hint': 'Only you can see this note.',
    'check.rest': 'Rest day', 'check.excused': 'Excused', 'check.clear_off': 'Remove rest/excuse',
    'check.save': 'Save', 'check.this_week': 'This week', 'check.off': 'Day off', 'check.paused': 'Paused',
    'check.locked': 'This day can no longer be edited in this group.', 'check.details': 'Details',
    'check.before': 'Before',

    'cal.title': 'Calendar', 'cal.done': 'All done', 'cal.partial': 'Partly done', 'cal.none': 'Not done',
    'cal.hint': 'Tap a day to see or correct it.',

    'act.title': 'My activities', 'act.new': 'New activity', 'act.edit': 'Edit activity',
    'act.empty': 'No activities yet.', 'act.name': 'Name', 'act.icon': 'Icon', 'act.category': 'Category',
    'act.type': 'How do you measure it?', 'act.target': 'Daily target', 'act.unit': 'Unit',
    'act.items': 'Steps', 'act.add_item': 'Add step', 'act.schedule': 'When?', 'act.start': 'Start date',
    'act.end': 'End date', 'act.space': 'Space', 'act.for_all': 'For all members',
    'act.for_all_hint': 'Everyone in the group gets their own record. New members join automatically.',
    'act.create': 'Create activity', 'act.save': 'Save changes', 'act.archive': 'Archive',
    'act.unarchive': 'Restore', 'act.delete': 'Delete', 'act.delete_confirm': 'Delete this activity and its entire history? This cannot be undone.',
    'act.pause': 'Pause', 'act.resume': 'Resume', 'act.paused_range': 'Paused',
    'act.pause_from': 'From', 'act.pause_until': 'Until (optional)',
    'act.share': 'What can the group see?', 'act.share_status': 'Done / not done only', 'act.share_full': 'Also my amounts',
    'act.streak': 'Kept in a row', 'act.rate': 'Last 30 days', 'act.history': 'History',
    'act.templates': 'Start from a template', 'act.custom': 'Create my own',
    'act.join': 'Join', 'act.leave': 'Leave', 'act.leave_confirm': 'Leave this activity? Your records for it will be removed.',
    'act.participants': 'Participants', 'act.archived': 'Archived', 'act.target_time': 'Before',
    'act.members_week': 'This week in the group', 'act.description': 'Description',
    'act.weekly_target': 'Times per week',

    'type.binary': 'Done / not done', 'type.quantity': 'Amount', 'type.duration': 'Duration',
    'type.counter': 'Count', 'type.time_target': 'Before a time', 'type.checklist': 'Checklist',

    'sched.daily': 'Every day', 'sched.weekdays': 'Specific days', 'sched.times_per_week': 'Times per week',
    'sched.every_n_days': 'Every few days', 'sched.monthly': 'Monthly', 'sched.once': 'Once',
    'sched.n': 'Every how many days?', 'sched.day': 'Day of the month',
    'sched.desc_daily': 'Every day', 'sched.desc_tpw': '{n}× per week', 'sched.desc_every': 'Every {n} days',
    'sched.desc_monthly': 'Monthly · day {n}', 'sched.desc_once': 'Once · {d}',

    'cat.religion': 'Spirituality', 'cat.health': 'Health & fitness', 'cat.nutrition': 'Nutrition',
    'cat.reading': 'Reading', 'cat.learning': 'Learning', 'cat.productivity': 'Productivity',
    'cat.family': 'Family & relationships', 'cat.character': 'Character', 'cat.social': 'Social responsibility',
    'cat.sleep': 'Sleep', 'cat.goals': 'Personal goals', 'cat.custom': 'Other',

    'unit.ml': 'ml', 'unit.min': 'min', 'unit.pages': 'pages', 'unit.steps': 'steps', 'unit.servings': 'servings', 'unit.times': 'times',

    'spaces.title': 'Spaces', 'spaces.new_group': 'New group', 'spaces.join': 'Join with a code',
    'spaces.code': 'Invitation code', 'spaces.join_btn': 'Continue', 'spaces.group_name': 'Group name',
    'spaces.group_desc': 'What is this group about? (optional)', 'spaces.create': 'Create group',
    'spaces.members': 'Members', 'spaces.personal': 'Personal', 'spaces.personal_hint': 'Private. Only you can see it.',
    'spaces.groups': 'Groups', 'spaces.empty': 'Create a group for friends, family or colleagues, or join one with a code.',

    'group.today': 'Today', 'group.feed': 'Activity', 'group.members': 'Members', 'group.settings': 'Settings',
    'group.invite': 'Invite people', 'group.invite_hint': 'Share the link or the code. It expires on {d}.',
    'group.copy_link': 'Copy link', 'group.copied': 'Copied', 'group.share': 'Share', 'group.new_code': 'New code',
    'group.revoke': 'Disable', 'group.leave': 'Leave group',
    'group.leave_confirm': 'Leave this group? Your records in this group will be removed.',
    'group.done_today': 'done today', 'group.not_joined': 'You are not participating',
    'group.feed_empty': 'Nothing here yet. Completed activities will appear here.',
    'group.role_owner': 'Owner', 'group.role_admin': 'Admin', 'group.role_member': 'Member',
    'group.make_admin': 'Make admin', 'group.make_member': 'Make member', 'group.remove': 'Remove from group',
    'group.remove_confirm': 'Remove this member from the group?', 'group.window': 'Days members can correct past entries',
    'group.no_activities': 'No shared activities yet.', 'group.add_activity': 'Add shared activity',
    'group.details': 'Group details', 'group.you': 'you',

    'feed.completed': 'completed', 'feed.joined': 'joined the group', 'feed.created': 'added a new activity',
    'react.encourage': 'Encourage', 'react.heart': 'Support', 'react.applause': 'Applause', 'react.dua': 'Dua',

    'join.title': 'Group invitation', 'join.members': 'Members', 'join.accept': 'Join group',
    'join.already': 'You are already a member.', 'join.open': 'Open group',
    'join.signin_first': 'Sign in or create an account to join this group.',

    'notif.title': 'Notifications', 'notif.empty': 'You are all caught up.',
    'notif.member_joined': 'joined', 'notif.reaction': 'reacted to your progress in',

    'me.title': 'Profile & settings', 'me.profile': 'Profile', 'me.display_name': 'Display name', 'me.emoji': 'Avatar',
    'me.preferences': 'Preferences', 'me.language': 'Language', 'me.numerals': 'Numbers', 'me.numerals_latn': '0 1 2 3',
    'me.numerals_arab': '٠ ١ ٢ ٣', 'me.week_start': 'Week starts on', 'me.timezone': 'Time zone',
    'me.religious': 'Show religious activities', 'me.hijri': 'Show Hijri date', 'me.theme': 'Appearance',
    'me.theme_system': 'Automatic', 'me.theme_light': 'Light', 'me.theme_dark': 'Dark', 'me.saved': 'Saved',
    'me.privacy': 'Privacy & data', 'me.export': 'Download my data',
    'me.export_hint': 'A file containing your profile, activities and history.',
    'me.delete': 'Delete my account', 'me.delete_hint': 'Deletes your account and all your data permanently. Groups you own pass to another member.',
    'me.delete_type': 'Type DELETE to confirm', 'me.delete_btn': 'Delete permanently',
    'me.privacy_note': 'Your activities are private by default. In groups, others see only what you choose.',

    'err.not_allowed': 'You are not allowed to do this.', 'err.not_found': 'This item no longer exists.',
    'err.rate_limited': 'Too many attempts. Please wait a few minutes.', 'err.invalid_invitation': 'This invitation is invalid or has expired.',
    'err.group_full': 'This group is full.', 'err.outside_window': 'This day is too old to edit in this group.',
    'err.future_occurrence': 'You cannot complete a future day.', 'err.already_completed': 'This day is already completed.',
    'err.invalid_input': 'Please check the values you entered.', 'err.offline': 'You are offline. Check your connection.',
    'err.generic': 'Something went wrong. Please try again.', 'err.invalid_login': 'Wrong email or password.',
    'err.email_not_confirmed': 'Please confirm your email first. Check your inbox.',
    'err.user_exists': 'An account with this email already exists.', 'err.weak_password': 'Password must be at least 8 characters.',
    'err.required': 'Please fill in this field.',

    'challenge.cta_title': 'Challenge a friend', 'challenge.cta_body': 'Consistency is easier together. Create a challenge and send the link on WhatsApp.',
    'challenge.button': 'Challenge a friend', 'challenge.default_name': 'Consistency challenge', 'challenge.pick': 'Which activities do you compete on?',
    'challenge.pick_hint': 'They move into the challenge with their history. Your friend gets their own record for each one.',
    'challenge.create': 'Create challenge & invite', 'challenge.another': 'Challenge another friend',
    'board.title': 'This week’s ranking', 'board.alone': 'You are alone here for now. Invite a friend to start competing.',
    'board.note': 'Prayer, Quran and character are never ranked. They stay between you and God.', 'board.score': '{d} of {t}',
    'group.whatsapp': 'WhatsApp', 'group.invite_msg': 'Join my challenge “{name}” on RIFQ so we stay consistent together 💪\n{link}',
    'group.rankings': 'Weekly ranking', 'group.rankings_hint': 'Show who kept their commitments best this week.',
    'act.share_group': 'Move to a group', 'act.share_group_hint': 'Members of the group will each get their own record. Your history is kept.',
    'common.select_all': 'Select all', 'common.select_none': 'Deselect all',
    'group.room': 'Room', 'room.today': 'Today', 'room.placeholder': 'Write a message…', 'room.send': 'Send',
    'room.empty': 'Say hello 👋 Messages and completed activities appear here.', 'room.delete': 'Delete message', 'room.delete_confirm': 'Delete this message?',
    'room.live': 'Live',
    'common.cancel': 'Cancel', 'common.save': 'Save', 'common.close': 'Close', 'common.back': 'Back',
    'common.loading': 'Loading…', 'common.retry': 'Try again', 'common.confirm': 'Confirm', 'common.optional': 'optional',
    'common.more': 'More', 'common.offline': 'You are offline. Changes will not be saved.',
  },

  ar: {
    'app.name': 'رِفْق', 'app.tagline': 'معاً نلتزم، معاً نتطور.',
    'nav.today': 'اليوم', 'nav.calendar': 'التقويم', 'nav.activities': 'الأنشطة', 'nav.spaces': 'المساحات',
    'nav.me': 'حسابي', 'nav.notifications': 'الإشعارات', 'nav.new': 'جديد',

    'auth.signin': 'تسجيل الدخول', 'auth.signup': 'إنشاء حساب', 'auth.email': 'البريد الإلكتروني', 'auth.password': 'كلمة المرور',
    'auth.password_hint': '8 أحرف على الأقل', 'auth.name': 'اسمك', 'auth.adult': 'عمري 16 سنة أو أكثر',
    'auth.forgot': 'نسيت كلمة المرور؟', 'auth.send_reset': 'إرسال رابط الاستعادة',
    'auth.reset_sent': 'إذا كان لهذا البريد حساب، فسيصلك رابط الاستعادة.',
    'auth.check_email': 'افتح بريدك لتأكيد الحساب، ثم سجّل الدخول.',
    'auth.have_account': 'لديك حساب؟', 'auth.no_account': 'جديد في رِفْق؟',
    'auth.new_password': 'اختر كلمة مرور جديدة', 'auth.save_password': 'حفظ كلمة المرور',
    'auth.password_updated': 'تم تحديث كلمة المرور.', 'auth.signout': 'تسجيل الخروج',
    'auth.welcome': 'أهداف ذات معنى. نظام واضح. ولست وحدك.',

    'onb.step': 'الخطوة', 'onb.language': 'اختر لغتك', 'onb.religious_q': 'هل تريد إظهار الأنشطة الدينية؟',
    'onb.religious_hint': 'قوالب الصلاة والقرآن والأذكار. يمكنك تغيير هذا متى شئت من الإعدادات.',
    'onb.yes': 'نعم، أظهرها', 'onb.no': 'لا، شكراً', 'onb.timezone': 'منطقتك الزمنية',
    'onb.timezone_hint': 'يبدأ يومك وينتهي حسب هذه المنطقة الزمنية.',
    'onb.pick': 'على ماذا تريد أن تعمل؟', 'onb.pick_hint': 'اختر بعض الأنشطة للبداية، ويمكنك تعديلها لاحقاً.',
    'onb.start': 'ابدأ', 'onb.skip': 'تخطَّ الآن', 'onb.next': 'متابعة',

    'today.greeting_morning': 'صباح الخير', 'today.greeting_day': 'طاب يومك', 'today.greeting_evening': 'مساء الخير',
    'today.progress': 'اليوم', 'today.empty_title': 'لا شيء مخطط لهذا اليوم',
    'today.empty_body': 'أضف نشاطاً تريد المداومة عليه. ابدأ بخطوة صغيرة.',
    'today.add': 'إضافة نشاط', 'today.all_done': 'أنجزت كل شيء. بارك الله فيك.',
    'today.personal': 'الشخصية', 'today.past_day': 'أنت تشاهد يوماً سابقاً', 'today.back_today': 'العودة إلى اليوم',

    'check.done': 'تم', 'check.mark': 'تحديد كمنجز', 'check.undo': 'تراجع', 'check.add': 'إضافة',
    'check.value': 'الكمية', 'check.note': 'ملاحظة خاصة', 'check.note_hint': 'لا يرى هذه الملاحظة أحد غيرك.',
    'check.rest': 'يوم راحة', 'check.excused': 'معذور', 'check.clear_off': 'إلغاء الراحة/العذر',
    'check.save': 'حفظ', 'check.this_week': 'هذا الأسبوع', 'check.off': 'يوم عطلة', 'check.paused': 'متوقف مؤقتاً',
    'check.locked': 'لم يعد بالإمكان تعديل هذا اليوم في هذه المجموعة.', 'check.details': 'التفاصيل',
    'check.before': 'قبل',

    'cal.title': 'التقويم', 'cal.done': 'أُنجز كله', 'cal.partial': 'أُنجز جزئياً', 'cal.none': 'لم يُنجز',
    'cal.hint': 'اضغط على يوم لعرضه أو تصحيحه.',

    'act.title': 'أنشطتي', 'act.new': 'نشاط جديد', 'act.edit': 'تعديل النشاط',
    'act.empty': 'لا توجد أنشطة بعد.', 'act.name': 'الاسم', 'act.icon': 'الأيقونة', 'act.category': 'الفئة',
    'act.type': 'كيف تقيسه؟', 'act.target': 'الهدف اليومي', 'act.unit': 'الوحدة',
    'act.items': 'الخطوات', 'act.add_item': 'إضافة خطوة', 'act.schedule': 'متى؟', 'act.start': 'تاريخ البداية',
    'act.end': 'تاريخ النهاية', 'act.space': 'المساحة', 'act.for_all': 'لكل الأعضاء',
    'act.for_all_hint': 'لكل عضو سجله الخاص، وينضم الأعضاء الجدد تلقائياً.',
    'act.create': 'إنشاء النشاط', 'act.save': 'حفظ التعديلات', 'act.archive': 'أرشفة',
    'act.unarchive': 'استعادة', 'act.delete': 'حذف', 'act.delete_confirm': 'هل تريد حذف هذا النشاط وكل سجله؟ لا يمكن التراجع عن ذلك.',
    'act.pause': 'إيقاف مؤقت', 'act.resume': 'استئناف', 'act.paused_range': 'متوقف مؤقتاً',
    'act.pause_from': 'من', 'act.pause_until': 'إلى (اختياري)',
    'act.share': 'ماذا ترى المجموعة؟', 'act.share_status': 'أنجزت أو لم أنجز فقط', 'act.share_full': 'والكميات أيضاً',
    'act.streak': 'أيام متتالية', 'act.rate': 'آخر 30 يوماً', 'act.history': 'السجل',
    'act.templates': 'ابدأ من قالب', 'act.custom': 'أنشئ نشاطي الخاص',
    'act.join': 'انضمام', 'act.leave': 'مغادرة', 'act.leave_confirm': 'هل تريد مغادرة هذا النشاط؟ ستُحذف سجلاتك فيه.',
    'act.participants': 'المشاركون', 'act.archived': 'مؤرشف', 'act.target_time': 'قبل الساعة',
    'act.members_week': 'هذا الأسبوع في المجموعة', 'act.description': 'الوصف',
    'act.weekly_target': 'عدد المرات في الأسبوع',

    'type.binary': 'أنجزت / لم أنجز', 'type.quantity': 'كمية', 'type.duration': 'مدة',
    'type.counter': 'عدد', 'type.time_target': 'قبل وقت معين', 'type.checklist': 'قائمة خطوات',

    'sched.daily': 'كل يوم', 'sched.weekdays': 'أيام محددة', 'sched.times_per_week': 'مرات في الأسبوع',
    'sched.every_n_days': 'كل بضعة أيام', 'sched.monthly': 'شهرياً', 'sched.once': 'مرة واحدة',
    'sched.n': 'كل كم يوماً؟', 'sched.day': 'يوم الشهر',
    'sched.desc_daily': 'كل يوم', 'sched.desc_tpw': '{n}× في الأسبوع', 'sched.desc_every': 'كل {n} أيام',
    'sched.desc_monthly': 'شهرياً · يوم {n}', 'sched.desc_once': 'مرة واحدة · {d}',

    'cat.religion': 'الروحانيات', 'cat.health': 'الصحة واللياقة', 'cat.nutrition': 'التغذية',
    'cat.reading': 'القراءة', 'cat.learning': 'التعلم', 'cat.productivity': 'الإنتاجية',
    'cat.family': 'الأسرة والعلاقات', 'cat.character': 'الأخلاق', 'cat.social': 'المسؤولية الاجتماعية',
    'cat.sleep': 'النوم', 'cat.goals': 'أهداف شخصية', 'cat.custom': 'أخرى',

    'unit.ml': 'مل', 'unit.min': 'دقيقة', 'unit.pages': 'صفحة', 'unit.steps': 'خطوة', 'unit.servings': 'حصة', 'unit.times': 'مرة',

    'spaces.title': 'المساحات', 'spaces.new_group': 'مجموعة جديدة', 'spaces.join': 'الانضمام برمز',
    'spaces.code': 'رمز الدعوة', 'spaces.join_btn': 'متابعة', 'spaces.group_name': 'اسم المجموعة',
    'spaces.group_desc': 'ما موضوع المجموعة؟ (اختياري)', 'spaces.create': 'إنشاء المجموعة',
    'spaces.members': 'الأعضاء', 'spaces.personal': 'الشخصية', 'spaces.personal_hint': 'خاصة، لا يراها غيرك.',
    'spaces.groups': 'المجموعات', 'spaces.empty': 'أنشئ مجموعة للأصدقاء أو العائلة أو الزملاء، أو انضم إلى مجموعة برمز.',

    'group.today': 'اليوم', 'group.feed': 'النشاط', 'group.members': 'الأعضاء', 'group.settings': 'الإعدادات',
    'group.invite': 'دعوة أشخاص', 'group.invite_hint': 'شارك الرابط أو الرمز. ينتهي في {d}.',
    'group.copy_link': 'نسخ الرابط', 'group.copied': 'تم النسخ', 'group.share': 'مشاركة', 'group.new_code': 'رمز جديد',
    'group.revoke': 'تعطيل', 'group.leave': 'مغادرة المجموعة',
    'group.leave_confirm': 'هل تريد مغادرة المجموعة؟ ستُحذف سجلاتك فيها.',
    'group.done_today': 'أنجزوا اليوم', 'group.not_joined': 'لست مشاركاً',
    'group.feed_empty': 'لا شيء هنا بعد. ستظهر هنا الأنشطة المنجزة.',
    'group.role_owner': 'المالك', 'group.role_admin': 'مشرف', 'group.role_member': 'عضو',
    'group.make_admin': 'جعله مشرفاً', 'group.make_member': 'جعله عضواً', 'group.remove': 'إزالة من المجموعة',
    'group.remove_confirm': 'هل تريد إزالة هذا العضو من المجموعة؟', 'group.window': 'عدد الأيام المسموح فيها بتصحيح السجلات السابقة',
    'group.no_activities': 'لا توجد أنشطة مشتركة بعد.', 'group.add_activity': 'إضافة نشاط مشترك',
    'group.details': 'معلومات المجموعة', 'group.you': 'أنت',

    'feed.completed': 'أنجز', 'feed.joined': 'انضم إلى المجموعة', 'feed.created': 'أضاف نشاطاً جديداً',
    'react.encourage': 'تشجيع', 'react.heart': 'دعم', 'react.applause': 'تصفيق', 'react.dua': 'دعاء',

    'join.title': 'دعوة إلى مجموعة', 'join.members': 'الأعضاء', 'join.accept': 'الانضمام إلى المجموعة',
    'join.already': 'أنت عضو في هذه المجموعة.', 'join.open': 'فتح المجموعة',
    'join.signin_first': 'سجّل الدخول أو أنشئ حساباً للانضمام إلى هذه المجموعة.',

    'notif.title': 'الإشعارات', 'notif.empty': 'لا جديد.',
    'notif.member_joined': 'انضم إلى', 'notif.reaction': 'تفاعل مع إنجازك في',

    'me.title': 'الحساب والإعدادات', 'me.profile': 'الملف الشخصي', 'me.display_name': 'الاسم الظاهر', 'me.emoji': 'الصورة الرمزية',
    'me.preferences': 'التفضيلات', 'me.language': 'اللغة', 'me.numerals': 'الأرقام', 'me.numerals_latn': '0 1 2 3',
    'me.numerals_arab': '٠ ١ ٢ ٣', 'me.week_start': 'يبدأ الأسبوع يوم', 'me.timezone': 'المنطقة الزمنية',
    'me.religious': 'إظهار الأنشطة الدينية', 'me.hijri': 'إظهار التاريخ الهجري', 'me.theme': 'المظهر',
    'me.theme_system': 'تلقائي', 'me.theme_light': 'فاتح', 'me.theme_dark': 'داكن', 'me.saved': 'تم الحفظ',
    'me.privacy': 'الخصوصية والبيانات', 'me.export': 'تنزيل بياناتي',
    'me.export_hint': 'ملف يحتوي على ملفك وأنشطتك وسجلك.',
    'me.delete': 'حذف حسابي', 'me.delete_hint': 'يحذف حسابك وكل بياناتك نهائياً. المجموعات التي تملكها تنتقل إلى عضو آخر.',
    'me.delete_type': 'اكتب DELETE للتأكيد', 'me.delete_btn': 'حذف نهائي',
    'me.privacy_note': 'أنشطتك خاصة افتراضياً. في المجموعات، لا يرى الآخرون إلا ما تختاره.',

    'err.not_allowed': 'لا تملك صلاحية القيام بهذا.', 'err.not_found': 'هذا العنصر لم يعد موجوداً.',
    'err.rate_limited': 'محاولات كثيرة. انتظر بضع دقائق.', 'err.invalid_invitation': 'هذه الدعوة غير صالحة أو منتهية.',
    'err.group_full': 'هذه المجموعة ممتلئة.', 'err.outside_window': 'هذا اليوم قديم ولا يمكن تعديله في هذه المجموعة.',
    'err.future_occurrence': 'لا يمكنك إنجاز يوم لم يأتِ بعد.', 'err.already_completed': 'هذا اليوم منجز بالفعل.',
    'err.invalid_input': 'يرجى التحقق من القيم المدخلة.', 'err.offline': 'أنت غير متصل. تحقق من الاتصال.',
    'err.generic': 'حدث خطأ ما. حاول مرة أخرى.', 'err.invalid_login': 'البريد أو كلمة المرور غير صحيحة.',
    'err.email_not_confirmed': 'يرجى تأكيد بريدك أولاً. افتح صندوق الوارد.',
    'err.user_exists': 'يوجد حساب بهذا البريد.', 'err.weak_password': 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.',
    'err.required': 'يرجى ملء هذا الحقل.',

    'challenge.cta_title': 'تحدَّ صديقاً', 'challenge.cta_body': 'الالتزام أسهل مع صديق. أنشئ تحدياً وأرسل الرابط عبر واتساب.',
    'challenge.button': 'تحدَّ صديقاً', 'challenge.default_name': 'تحدي الالتزام', 'challenge.pick': 'في أي الأنشطة تتنافسان؟',
    'challenge.pick_hint': 'تنتقل إلى التحدي مع سجلها، ويحصل صديقك على سجله الخاص لكل نشاط.',
    'challenge.create': 'إنشاء التحدي ودعوة صديق', 'challenge.another': 'تحدَّ صديقاً آخر',
    'board.title': 'ترتيب هذا الأسبوع', 'board.alone': 'أنت وحدك هنا الآن. ادعُ صديقاً لتبدأ المنافسة.',
    'board.note': 'الصلاة والقرآن والأخلاق لا تدخل في الترتيب، تبقى بينك وبين الله.', 'board.score': '{d} من {t}',
    'group.whatsapp': 'واتساب', 'group.invite_msg': 'انضم إليّ في تحدي «{name}» على رِفْق لنلتزم معاً 💪\n{link}',
    'group.rankings': 'الترتيب الأسبوعي', 'group.rankings_hint': 'إظهار من التزم أكثر هذا الأسبوع.',
    'act.share_group': 'نقل إلى مجموعة', 'act.share_group_hint': 'يحصل كل عضو في المجموعة على سجله الخاص، ويبقى سجلك كما هو.',
    'common.select_all': 'تحديد الكل', 'common.select_none': 'إلغاء التحديد',
    'group.room': 'الغرفة', 'room.today': 'تقدم اليوم', 'room.placeholder': 'اكتب رسالة…', 'room.send': 'إرسال',
    'room.empty': 'قل السلام عليكم 👋 تظهر هنا الرسائل والأنشطة المنجزة.', 'room.delete': 'حذف الرسالة', 'room.delete_confirm': 'هل تريد حذف هذه الرسالة؟',
    'room.live': 'مباشر',
    'common.cancel': 'إلغاء', 'common.save': 'حفظ', 'common.close': 'إغلاق', 'common.back': 'رجوع',
    'common.loading': 'جارٍ التحميل…', 'common.retry': 'إعادة المحاولة', 'common.confirm': 'تأكيد', 'common.optional': 'اختياري',
    'common.more': 'المزيد', 'common.offline': 'أنت غير متصل. لن تُحفظ التغييرات.',
  },

  fr: {
    'app.name': 'RIFQ', 'app.tagline': 'Grandir ensemble. Rester constant. Mieux vivre.',
    'nav.today': "Aujourd'hui", 'nav.calendar': 'Calendrier', 'nav.activities': 'Activités', 'nav.spaces': 'Espaces',
    'nav.me': 'Moi', 'nav.notifications': 'Notifications', 'nav.new': 'Nouveau',

    'auth.signin': 'Se connecter', 'auth.signup': 'Créer un compte', 'auth.email': 'E-mail', 'auth.password': 'Mot de passe',
    'auth.password_hint': '8 caractères minimum', 'auth.name': 'Votre prénom', 'auth.adult': "J'ai 16 ans ou plus",
    'auth.forgot': 'Mot de passe oublié ?', 'auth.send_reset': 'Envoyer le lien',
    'auth.reset_sent': 'Si un compte existe pour cet e-mail, un lien de réinitialisation arrive.',
    'auth.check_email': 'Consultez votre boîte mail pour confirmer votre adresse, puis connectez-vous.',
    'auth.have_account': 'Déjà un compte ?', 'auth.no_account': 'Nouveau sur RIFQ ?',
    'auth.new_password': 'Choisissez un nouveau mot de passe', 'auth.save_password': 'Enregistrer',
    'auth.password_updated': 'Mot de passe mis à jour.', 'auth.signout': 'Se déconnecter',
    'auth.welcome': 'Des objectifs qui comptent. Un système clair. Vous n’êtes pas seul.',

    'onb.step': 'Étape', 'onb.language': 'Choisissez votre langue', 'onb.religious_q': 'Afficher les activités religieuses ?',
    'onb.religious_hint': 'Modèles de prière, Coran et dhikr. Modifiable à tout moment dans les réglages.',
    'onb.yes': 'Oui, les afficher', 'onb.no': 'Non merci', 'onb.timezone': 'Votre fuseau horaire',
    'onb.timezone_hint': 'Votre journée commence et se termine selon ce fuseau.',
    'onb.pick': 'Sur quoi voulez-vous progresser ?', 'onb.pick_hint': 'Choisissez-en quelques-unes pour commencer. Vous pourrez les ajuster.',
    'onb.start': 'Commencer', 'onb.skip': 'Passer', 'onb.next': 'Continuer',

    'today.greeting_morning': 'Bonjour', 'today.greeting_day': 'Bon après-midi', 'today.greeting_evening': 'Bonsoir',
    'today.progress': "Aujourd'hui", 'today.empty_title': 'Rien de prévu ce jour-là',
    'today.empty_body': 'Ajoutez une activité que vous voulez tenir. Commencez petit.',
    'today.add': 'Ajouter une activité', 'today.all_done': 'Tout est fait. Bravo.',
    'today.personal': 'Personnel', 'today.past_day': 'Vous consultez un jour passé', 'today.back_today': "Revenir à aujourd'hui",

    'check.done': 'Fait', 'check.mark': 'Marquer comme fait', 'check.undo': 'Annuler', 'check.add': 'Ajouter',
    'check.value': 'Quantité', 'check.note': 'Note privée', 'check.note_hint': 'Vous seul voyez cette note.',
    'check.rest': 'Jour de repos', 'check.excused': 'Excusé', 'check.clear_off': 'Retirer repos/excuse',
    'check.save': 'Enregistrer', 'check.this_week': 'Cette semaine', 'check.off': 'Jour off', 'check.paused': 'En pause',
    'check.locked': 'Ce jour ne peut plus être modifié dans ce groupe.', 'check.details': 'Détails',
    'check.before': 'Avant',

    'cal.title': 'Calendrier', 'cal.done': 'Tout fait', 'cal.partial': 'En partie', 'cal.none': 'Pas fait',
    'cal.hint': 'Touchez un jour pour le consulter ou le corriger.',

    'act.title': 'Mes activités', 'act.new': 'Nouvelle activité', 'act.edit': "Modifier l'activité",
    'act.empty': 'Aucune activité pour le moment.', 'act.name': 'Nom', 'act.icon': 'Icône', 'act.category': 'Catégorie',
    'act.type': 'Comment la mesurer ?', 'act.target': 'Objectif quotidien', 'act.unit': 'Unité',
    'act.items': 'Étapes', 'act.add_item': 'Ajouter une étape', 'act.schedule': 'Quand ?', 'act.start': 'Date de début',
    'act.end': 'Date de fin', 'act.space': 'Espace', 'act.for_all': 'Pour tous les membres',
    'act.for_all_hint': 'Chaque membre a son propre suivi. Les nouveaux membres sont inclus automatiquement.',
    'act.create': "Créer l'activité", 'act.save': 'Enregistrer', 'act.archive': 'Archiver',
    'act.unarchive': 'Restaurer', 'act.delete': 'Supprimer', 'act.delete_confirm': 'Supprimer cette activité et tout son historique ? Action irréversible.',
    'act.pause': 'Mettre en pause', 'act.resume': 'Reprendre', 'act.paused_range': 'En pause',
    'act.pause_from': 'Du', 'act.pause_until': 'Au (facultatif)',
    'act.share': 'Que voit le groupe ?', 'act.share_status': 'Fait / pas fait uniquement', 'act.share_full': 'Aussi mes quantités',
    'act.streak': "D'affilée", 'act.rate': '30 derniers jours', 'act.history': 'Historique',
    'act.templates': 'Partir d’un modèle', 'act.custom': 'Créer la mienne',
    'act.join': 'Participer', 'act.leave': 'Quitter', 'act.leave_confirm': 'Quitter cette activité ? Votre suivi sera supprimé.',
    'act.participants': 'Participants', 'act.archived': 'Archivée', 'act.target_time': 'Avant',
    'act.members_week': 'Cette semaine dans le groupe', 'act.description': 'Description',
    'act.weekly_target': 'Fois par semaine',

    'type.binary': 'Fait / pas fait', 'type.quantity': 'Quantité', 'type.duration': 'Durée',
    'type.counter': 'Nombre', 'type.time_target': 'Avant une heure', 'type.checklist': 'Liste d’étapes',

    'sched.daily': 'Tous les jours', 'sched.weekdays': 'Certains jours', 'sched.times_per_week': 'Fois par semaine',
    'sched.every_n_days': 'Tous les X jours', 'sched.monthly': 'Mensuel', 'sched.once': 'Une fois',
    'sched.n': 'Tous les combien de jours ?', 'sched.day': 'Jour du mois',
    'sched.desc_daily': 'Tous les jours', 'sched.desc_tpw': '{n}× par semaine', 'sched.desc_every': 'Tous les {n} jours',
    'sched.desc_monthly': 'Mensuel · le {n}', 'sched.desc_once': 'Une fois · {d}',

    'cat.religion': 'Spiritualité', 'cat.health': 'Santé & sport', 'cat.nutrition': 'Alimentation',
    'cat.reading': 'Lecture', 'cat.learning': 'Apprentissage', 'cat.productivity': 'Productivité',
    'cat.family': 'Famille & relations', 'cat.character': 'Caractère', 'cat.social': 'Engagement social',
    'cat.sleep': 'Sommeil', 'cat.goals': 'Objectifs personnels', 'cat.custom': 'Autre',

    'unit.ml': 'ml', 'unit.min': 'min', 'unit.pages': 'pages', 'unit.steps': 'pas', 'unit.servings': 'portions', 'unit.times': 'fois',

    'spaces.title': 'Espaces', 'spaces.new_group': 'Nouveau groupe', 'spaces.join': 'Rejoindre avec un code',
    'spaces.code': "Code d'invitation", 'spaces.join_btn': 'Continuer', 'spaces.group_name': 'Nom du groupe',
    'spaces.group_desc': 'De quoi parle ce groupe ? (facultatif)', 'spaces.create': 'Créer le groupe',
    'spaces.members': 'Membres', 'spaces.personal': 'Personnel', 'spaces.personal_hint': 'Privé. Vous seul le voyez.',
    'spaces.groups': 'Groupes', 'spaces.empty': 'Créez un groupe pour vos amis, votre famille ou vos collègues, ou rejoignez-en un avec un code.',

    'group.today': "Aujourd'hui", 'group.feed': 'Activité', 'group.members': 'Membres', 'group.settings': 'Réglages',
    'group.invite': 'Inviter', 'group.invite_hint': 'Partagez le lien ou le code. Expire le {d}.',
    'group.copy_link': 'Copier le lien', 'group.copied': 'Copié', 'group.share': 'Partager', 'group.new_code': 'Nouveau code',
    'group.revoke': 'Désactiver', 'group.leave': 'Quitter le groupe',
    'group.leave_confirm': 'Quitter ce groupe ? Votre suivi dans ce groupe sera supprimé.',
    'group.done_today': "ont fini aujourd'hui", 'group.not_joined': 'Vous ne participez pas',
    'group.feed_empty': 'Rien pour le moment. Les activités terminées apparaîtront ici.',
    'group.role_owner': 'Propriétaire', 'group.role_admin': 'Admin', 'group.role_member': 'Membre',
    'group.make_admin': 'Nommer admin', 'group.make_member': 'Rétrograder membre', 'group.remove': 'Retirer du groupe',
    'group.remove_confirm': 'Retirer ce membre du groupe ?', 'group.window': 'Jours pendant lesquels les membres peuvent corriger',
    'group.no_activities': 'Aucune activité partagée pour le moment.', 'group.add_activity': 'Ajouter une activité partagée',
    'group.details': 'Infos du groupe', 'group.you': 'vous',

    'feed.completed': 'a terminé', 'feed.joined': 'a rejoint le groupe', 'feed.created': 'a ajouté une activité',
    'react.encourage': 'Encourager', 'react.heart': 'Soutenir', 'react.applause': 'Applaudir', 'react.dua': "Du'a",

    'join.title': 'Invitation à un groupe', 'join.members': 'Membres', 'join.accept': 'Rejoindre le groupe',
    'join.already': 'Vous êtes déjà membre.', 'join.open': 'Ouvrir le groupe',
    'join.signin_first': 'Connectez-vous ou créez un compte pour rejoindre ce groupe.',

    'notif.title': 'Notifications', 'notif.empty': 'Rien de nouveau.',
    'notif.member_joined': 'a rejoint', 'notif.reaction': 'a réagi à votre progression dans',

    'me.title': 'Profil & réglages', 'me.profile': 'Profil', 'me.display_name': 'Nom affiché', 'me.emoji': 'Avatar',
    'me.preferences': 'Préférences', 'me.language': 'Langue', 'me.numerals': 'Chiffres', 'me.numerals_latn': '0 1 2 3',
    'me.numerals_arab': '٠ ١ ٢ ٣', 'me.week_start': 'La semaine commence le', 'me.timezone': 'Fuseau horaire',
    'me.religious': 'Afficher les activités religieuses', 'me.hijri': 'Afficher la date hégirienne', 'me.theme': 'Apparence',
    'me.theme_system': 'Automatique', 'me.theme_light': 'Clair', 'me.theme_dark': 'Sombre', 'me.saved': 'Enregistré',
    'me.privacy': 'Confidentialité & données', 'me.export': 'Télécharger mes données',
    'me.export_hint': 'Un fichier avec votre profil, vos activités et votre historique.',
    'me.delete': 'Supprimer mon compte', 'me.delete_hint': 'Supprime définitivement votre compte et vos données. Vos groupes passent à un autre membre.',
    'me.delete_type': 'Tapez DELETE pour confirmer', 'me.delete_btn': 'Supprimer définitivement',
    'me.privacy_note': 'Vos activités sont privées par défaut. Dans les groupes, les autres ne voient que ce que vous choisissez.',

    'err.not_allowed': "Vous n'avez pas l'autorisation.", 'err.not_found': "Cet élément n'existe plus.",
    'err.rate_limited': 'Trop de tentatives. Patientez quelques minutes.', 'err.invalid_invitation': 'Invitation invalide ou expirée.',
    'err.group_full': 'Ce groupe est complet.', 'err.outside_window': 'Ce jour est trop ancien pour être modifié dans ce groupe.',
    'err.future_occurrence': 'Impossible de valider un jour futur.', 'err.already_completed': 'Ce jour est déjà validé.',
    'err.invalid_input': 'Vérifiez les valeurs saisies.', 'err.offline': 'Vous êtes hors ligne. Vérifiez votre connexion.',
    'err.generic': 'Une erreur est survenue. Réessayez.', 'err.invalid_login': 'E-mail ou mot de passe incorrect.',
    'err.email_not_confirmed': "Confirmez d'abord votre e-mail. Consultez votre boîte mail.",
    'err.user_exists': 'Un compte existe déjà avec cet e-mail.', 'err.weak_password': 'Le mot de passe doit contenir au moins 8 caractères.',
    'err.required': 'Champ obligatoire.',

    'challenge.cta_title': 'Défier un ami', 'challenge.cta_body': 'La constance, c’est plus facile à deux. Créez un défi et envoyez le lien sur WhatsApp.',
    'challenge.button': 'Défier un ami', 'challenge.default_name': 'Défi de constance', 'challenge.pick': 'Sur quelles activités vous affrontez-vous ?',
    'challenge.pick_hint': 'Elles passent dans le défi avec leur historique. Votre ami aura son propre suivi pour chacune.',
    'challenge.create': 'Créer le défi et inviter', 'challenge.another': 'Défier un autre ami',
    'board.title': 'Classement de la semaine', 'board.alone': 'Vous êtes seul pour l’instant. Invitez un ami pour lancer la compétition.',
    'board.note': 'La prière, le Coran et le caractère ne sont jamais classés.', 'board.score': '{d} sur {t}',
    'group.whatsapp': 'WhatsApp', 'group.invite_msg': 'Rejoins mon défi « {name} » sur RIFQ pour rester constants ensemble 💪\n{link}',
    'group.rankings': 'Classement hebdomadaire', 'group.rankings_hint': 'Montrer qui a le mieux tenu ses engagements cette semaine.',
    'act.share_group': 'Déplacer vers un groupe', 'act.share_group_hint': 'Chaque membre aura son propre suivi. Votre historique est conservé.',
    'common.select_all': 'Tout sélectionner', 'common.select_none': 'Tout désélectionner',
    'group.room': 'Salon', 'room.today': 'Aujourd’hui', 'room.placeholder': 'Écrire un message…', 'room.send': 'Envoyer',
    'room.empty': 'Dites bonjour 👋 Les messages et activités terminées apparaissent ici.', 'room.delete': 'Supprimer le message', 'room.delete_confirm': 'Supprimer ce message ?',
    'room.live': 'En direct',
    'common.cancel': 'Annuler', 'common.save': 'Enregistrer', 'common.close': 'Fermer', 'common.back': 'Retour',
    'common.loading': 'Chargement…', 'common.retry': 'Réessayer', 'common.confirm': 'Confirmer', 'common.optional': 'facultatif',
    'common.more': 'Plus', 'common.offline': 'Vous êtes hors ligne. Les modifications ne seront pas enregistrées.',
  },
};

export const LOCALES = [
  { code: 'ar', label: 'العربية' },
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
];

let locale = 'ar';
let numerals = 'latn';

export function detectLocale() {
  try {
    const saved = localStorage.getItem('rifq.locale');
    if (saved && dict[saved]) return saved;
  } catch {}
  const nav = (navigator.language || 'ar').slice(0, 2);
  return dict[nav] ? nav : 'ar';
}

export function setLocale(code, numeralSystem) {
  locale = dict[code] ? code : 'ar';
  if (numeralSystem) numerals = numeralSystem;
  try { localStorage.setItem('rifq.locale', locale); } catch {}
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
}

export const getLocale = () => locale;
export const isRTL = () => locale === 'ar';

export function t(key, params) {
  let s = dict[locale][key] ?? dict.en[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.replaceAll(`{${k}}`, v);
  return s;
}

const tag = (extra = '') => `${locale}-u-nu-${numerals}${extra}`;

export function fmtNum(n, opts) {
  return new Intl.NumberFormat(tag(), opts).format(n);
}

// d = 'YYYY-MM-DD'. Formatted at UTC noon so the calendar day never shifts.
export function fmtDate(d, opts = { day: 'numeric', month: 'long' }) {
  return new Intl.DateTimeFormat(tag(), { timeZone: 'UTC', ...opts }).format(new Date(d + 'T12:00:00Z'));
}

export function fmtHijri(d) {
  try {
    return new Intl.DateTimeFormat(`${locale}-u-ca-islamic-umalqura-nu-${numerals}`,
      { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d + 'T12:00:00Z'));
  } catch { return ''; }
}

export function weekdayName(dow, style = 'short') {
  // 2023-01-01 was a Sunday (dow 0)
  const d = new Date(Date.UTC(2023, 0, 1 + dow, 12));
  return new Intl.DateTimeFormat(tag(), { timeZone: 'UTC', weekday: style }).format(d);
}

export function fmtTime(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  return new Intl.DateTimeFormat(tag(), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' })
    .format(new Date(Date.UTC(2023, 0, 1, h, m)));
}

export function fmtRelative(iso) {
  const diff = (Date.now() - Date.parse(iso)) / 1000;
  const rtf = new Intl.RelativeTimeFormat(tag(), { numeric: 'auto' });
  if (diff < 60) return rtf.format(0, 'second');
  if (diff < 3600) return rtf.format(-Math.floor(diff / 60), 'minute');
  if (diff < 86400) return rtf.format(-Math.floor(diff / 3600), 'hour');
  return rtf.format(-Math.floor(diff / 86400), 'day');
}
