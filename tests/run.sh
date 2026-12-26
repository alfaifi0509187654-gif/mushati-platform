#!/usr/bin/env bash
# شغّل هذا قبل أي رفع: bash tests/run.sh
set -e
cd "$(dirname "$0")"
node grade-outbox.test.js
node smoke.test.js
node homework.test.js
node homework-online.test.js
node homework-student.test.js
node homework-insights.test.js
node student-dashboard.test.js
node year-work-accuracy.test.js
node batt-lesson.test.js
node classes-page.test.js
node chat-media.test.js
node streak.test.js
node streak-student.test.js
node question-bank-audit.test.js
node purge-roster.test.js
node storage-quota.test.js
node report-library.test.js
node library.test.js
node report-exam-server.test.js
node student-certificate.test.js
node activity-sync.test.js
node score-parity.test.js
echo "كل الاختبارات نجحت"
