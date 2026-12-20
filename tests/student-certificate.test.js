/* شهادة الشكر: تظهر بطاقتها عند 60/60 فقط، ولها تصميمان قابلان للاختيار. */
const assert = require('assert'), fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'mx-student-dashboard.js'), 'utf8');
assert(/m\.total>=60\?/.test(src), 'بطاقة الشهادة مشروطة بالوصول إلى 60');
assert(/id:'classic'/.test(src) && !/id:'blue'/.test(src), 'تصميم واحد معتمد');
['cert-classic.jpg', 'ministry-logo.png', 'razi-logo.png'].forEach(f => assert(fs.existsSync(path.join(__dirname, '..', 'assets', 'certificates', f)), 'ملف ' + f));
assert(/v==='cert'\?pCert\(m\)/.test(src), 'صفحة الشهادة مربوطة');
console.log('✅ student-certificate');
