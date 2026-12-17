# النسخ الاحتياطي التلقائي إلى OneDrive — ثلاث طبقات

1. **نسخة كاملة يومية من جهازك (ويندوز)** — `backup/scripts/setup-onedrive-backup.ps1`
   - شغّله مرة واحدة في PowerShell. يسألك رابط اتصال Supabase ويحفظه مشفّراً لحسابك على الجهاز.
   - ينشئ مهمة مجدولة `Mushati-Daily-Backup` (23:30 افتراضياً): تصدّر القاعدة (هيكل + بيانات) وكود المنصة إلى `OneDrive\Mushati-Backups` ويحتفظ بآخر 30 نسخة.
   - المتطلب: PostgreSQL client tools على الجهاز + OneDrive مسجّل الدخول. الجهاز يجب أن يكون مفتوحاً وقت التشغيل (المهمة تعمل عند أول فرصة).
2. **نسخة التطبيق** — يرفع التطبيق حالة المعلم (تشمل الدرجات) إلى OneDrive **يومياً** (كان أسبوعياً) عند فتح المنصة بعد الاتصال بـ OneDrive من الإعدادات.
3. **نسخة الخادم الليلية (اختيارية)** — `backup/edge-functions/mx-onedrive-backup`
   - لا تعمل قبل أن تسجّل تطبيقاً في Microsoft Entra (حساب شخصي) وتضع الأسرار `MS_CLIENT_ID` و`MS_REFRESH_TOKEN` و`BACKUP_CRON_KEY` في Supabase، ثم تنشر الدالة وتجدولها بـ pg_cron.
   - تصدّر الجداول الأساسية JSON إلى `OneDrive\Mushati-Backups\server-YYYY-MM-DD.json`.
لا تُحفظ كلمات السر أو المفاتيح في المستودع.
