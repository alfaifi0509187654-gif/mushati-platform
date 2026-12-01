// فحص بنيوي: وجود حماية التزامن في index.html
const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
const s=fs.readFileSync(__dirname+'/../index.html','utf8');
test('index.html يحمّل وحدة الدمج قبل كتلة الحفظ',()=>{assert(s.indexOf('state-merge.js')>0&&s.indexOf('state-merge.js')<s.indexOf('الحفظ السحابي الدائم (v3.12)'));});
test('الحفظ يرسل قاعدة التزامن ويعالج التعارض',()=>{['p_base_saved_at','p_force',"'conflict'","'shrink_guard'",'mashati_before_merge','syncCheck'].forEach(k=>assert(s.includes(k),k));});
