# تقرير دمج المشاطي — 30 نوفمبر 2026
- الأساس: فرع main في هذا المستودع (آخر تحديث 16 نوفمبر)، لأنه أحدث من الملفين المرفوعين (9 نوفمبر) ويحوي ملفات mx-* و`index.html` الأحدث.
- مشكلة وُجدت: `index.html` في main يستدعي `class-bag/app.mjs` لكن مجلد `class-bag/` و`vendor/` لم يكونا مرفوعين.
- أُضيف من النسختين المرفوعتين (دون حذف أو استبدال أي ملف موجود): class-bag/، vendor/ (three وpdf)، supabase-class-bag-v1.sql، recovery-snapshots/، data-recovery-core.js، data-recovery-ui.js، ui-button-fixes.js، floating-windows-prototype-report.md، وأقسام الحقيبة في TODO.md وplan.md.
- ملفات data-recovery-*.js وui-button-fixes.js غير مربوطة في index.html؛ حُفظت كما هي.
- supabase-class-bag-v1.sql لم يُنفَّذ على Supabase.
