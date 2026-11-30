/*
 * Additive class-assistant UI fixes.
 * Include after the existing class-assistant runtime and classes-recovery.js.
 * This adapter is intentionally read-only: it neither saves nor sends records.
 */
(function (window, document) {
  'use strict';

  /* Never install on the student/exam surfaces. */
  if (window.__MX_MODE || /[?&](?:mx|chat)=/.test(window.location.search || '')) return;

  var teacherMode = false;
  try {
    teacherMode = window.localStorage.getItem('mashati_role') === 'teacher' ||
      window.sessionStorage.getItem('mashati_auth') === 't';
  } catch (e) {}
  if (!teacherMode) return;

  /* The adapter depends only on helpers documented by the class assistant. */
  if (typeof window.cdOpenModal !== 'function' ||
      typeof window.cdEsc !== 'function' ||
      !window.CD) return;
  if (window.__cdUiButtonFixesInstalled) return;
  window.__cdUiButtonFixesInstalled = true;

  var esc = window.cdEsc;
  var own = Object.prototype.hasOwnProperty;

  function currentClass() {
    var cd = window.CD;
    return cd && cd.state && cd.classKey ? cd : null;
  }

  function validHttpUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      var parsed = new URL(value.trim());
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
    } catch (e) {
      return null;
    }
  }

  function plainSavedValue(value, depth) {
    depth = depth || 0;
    if (value === null || value === undefined) return '';
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }
    if (depth > 2) return '';
    if (Array.isArray(value)) {
      return value.map(function (item) {
        return plainSavedValue(item, depth + 1);
      }).filter(Boolean).join('، ');
    }
    if (typeof value === 'object') {
      return Object.keys(value).filter(function (key) {
        return ['studentId', 'student_id', 'id', 'classKey', 'class_key'].indexOf(key) < 0;
      }).map(function (key) {
        var text = plainSavedValue(value[key], depth + 1);
        return text ? key + ': ' + text : '';
      }).filter(Boolean).join(' · ');
    }
    return '';
  }

  /*
   * The active source has no learningStyles default/schema.  Only render a
   * class-scoped value that actually exists in the saved shared state; never
   * derive a style from scores or generate a profile.
   */
  function savedLearningStyles(cd) {
    var root = cd.state && cd.state.learningStyles;
    if (!root || typeof root !== 'object' || !own.call(root, cd.classKey)) return [];

    var bucket = root[cd.classKey];
    var students = {};
    (cd.students || []).forEach(function (student) {
      if (student && student.id) students[student.id] = student;
    });
    var rows = [];

    function add(studentId, value) {
      if (!students[studentId]) return;
      var text = plainSavedValue(value);
      if (text) rows.push({ student: students[studentId], value: text });
    }

    if (Array.isArray(bucket)) {
      bucket.forEach(function (record) {
        if (!record || typeof record !== 'object') return;
        var studentId = record.studentId || record.student_id;
        if (studentId) add(String(studentId), record);
      });
    } else if (bucket && typeof bucket === 'object') {
      Object.keys(bucket).forEach(function (studentId) {
        add(studentId, bucket[studentId]);
      });
    }
    return rows;
  }

  window.cdLearningStyles = function () {
    var cd = currentClass();
    var rows = cd ? savedLearningStyles(cd) : [];
    var body = '';

    if (!rows.length) {
      body = '<div style="text-align:center;padding:30px 18px;color:#6b7280;line-height:1.8">' +
        '<div style="font-size:40px;margin-bottom:10px">🧠</div>' +
        '<div style="font-weight:800;color:#4b5563">لا توجد بيانات أنماط تعلم محفوظة لهذه الشعبة</div>' +
        '<div style="font-size:12px;margin-top:7px">لا ينشئ هذا العرض تصنيفات أو ملفات تعريف تلقائية.</div>' +
        '</div>';
    } else {
      body = '<div style="font-size:12px;color:#6b7280;line-height:1.8;margin-bottom:12px">' +
        'عرض للبيانات المحفوظة فقط؛ لا يوجد تحليل أو تصنيف تلقائي.</div>';
      rows.forEach(function (row) {
        body += '<div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:11px;padding:11px 13px;margin-bottom:8px">' +
          '<div style="font-weight:800;color:#1a1d23;margin-bottom:4px">' + esc(row.student.name || '—') + '</div>' +
          '<div style="font-size:12px;color:#4b5563;line-height:1.7">' + esc(row.value) + '</div>' +
          '</div>';
      });
    }
    window.cdOpenModal('🧠 أنماط التعلم', body);
  };

  function savedManualFollowups(cd) {
    var source = cd.state && cd.state.followups && cd.state.followups[cd.classKey];
    if (!source || typeof source !== 'object') return [];

    var students = {};
    (cd.students || []).forEach(function (student) {
      if (student && student.id) students[student.id] = student;
    });
    var rows = [];

    Object.keys(source).forEach(function (studentId) {
      var records = source[studentId];
      if (!students[studentId] || !Array.isArray(records)) return;
      records.forEach(function (record) {
        if (!record || typeof record !== 'object') return;
        /* These are the only two types written by cdSaveStuReferral. */
        if (record.type !== 'إحالة' && record.type !== 'خطة علاجية') return;
        rows.push({ student: students[studentId], record: record });
      });
    });

    rows.sort(function (a, b) {
      return String(b.record.at || '').localeCompare(String(a.record.at || ''));
    });
    return rows;
  }

  function appendManualFollowups() {
    var cd = currentClass();
    var target = document.getElementById('cdDetailBody');
    if (!cd || !target || target.getAttribute('data-cd-manual-followups') === '1') return;

    var rows = savedManualFollowups(cd);
    if (!rows.length) return;

    var html = '<section data-cd-manual-followups="1" style="margin-top:18px;padding-top:14px;border-top:1px solid #e5e7eb">' +
      '<div style="font-weight:800;color:#1a1d23;margin-bottom:4px">السجلات اليدوية المحفوظة (' + rows.length + ')</div>' +
      '<div style="font-size:11.5px;color:#6b7280;line-height:1.7;margin-bottom:10px">إحالات وخطط علاجية محفوظة — للعرض فقط.</div>';

    rows.forEach(function (row) {
      var record = row.record;
      var date = record.at ? String(record.at).slice(0, 19).replace('T', ' ') : '—';
      html += '<div style="background:#f9fafb;border:1px solid #e5e7eb;border-right:3px solid ' +
        (record.type === 'خطة علاجية' ? '#dc2626' : '#0d9488') +
        ';border-radius:10px;padding:10px 12px;margin-bottom:7px">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">' +
        '<div style="font-weight:800;color:#1a1d23">' + esc(row.student.name || '—') + '</div>' +
        '<div style="font-size:10.5px;color:#6b7280;white-space:nowrap">' + esc(date) + '</div>' +
        '</div>' +
        '<div style="font-size:12px;color:#4b5563;margin-top:4px">' + esc(record.type || '') +
        (record.reason ? ': ' + esc(record.reason) : '') + '</div>' +
        '<div style="font-size:11.5px;color:#6b7280;margin-top:4px">الحالة: ' + esc(record.status || '—') + '</div>' +
        (record.text ? '<div style="font-size:12px;color:#374151;line-height:1.7;margin-top:6px">' + esc(record.text) + '</div>' : '') +
        '</div>';
    });

    target.insertAdjacentHTML('beforeend', html + '</section>');
  }

  var originalFollowups = typeof window.cdFollowups === 'function' ? window.cdFollowups : null;
  if (originalFollowups) {
    window.cdFollowups = function () {
      var result = originalFollowups.apply(this, arguments);
      appendManualFollowups();
      return result;
    };
  }

  /* Keep the existing suggestion filter behavior while retaining the supplement. */
  if (typeof window.cdFollowupFilter === 'function') {
    window.cdFollowupFilter = function (key) {
      window.CD_FU_FILTER = key;
      return typeof window.cdFollowups === 'function' ? window.cdFollowups() : undefined;
    };
  }

  function explicitStudentDocuments(cd, student) {
    var results = [];
    var seenUrls = {};
    var urlKeys = {
      url: true, href: true, link: true, fileUrl: true, file_url: true,
      documentUrl: true, document_url: true, downloadUrl: true, download_url: true,
      webUrl: true, web_url: true, sourceUrl: true, source_url: true
    };
    var titleKeys = ['title', 'name', 'fileName', 'file_name', 'label'];

    function labelFor(node, source, href) {
      var label = '';
      if (node && typeof node === 'object') {
        titleKeys.some(function (key) {
          if (typeof node[key] === 'string' && node[key].trim()) {
            label = node[key].trim();
            return true;
          }
          return false;
        });
      }
      if (label) return source + ' — ' + label;
      try { return source + ' — ' + new URL(href).hostname; } catch (e) { return source; }
    }

    function belongsToStudent(node) {
      if (!node || typeof node !== 'object') return false;
      return String(node.studentId || node.student_id || '') === String(student.id);
    }

    function visit(node, source, studentScoped, depth, visited) {
      if (!node || depth > 7) return;
      if (typeof node === 'object') {
        if (visited.indexOf(node) >= 0) return;
        visited.push(node);
      }

      if (typeof node === 'object' && !Array.isArray(node)) {
        var scopedHere = studentScoped || belongsToStudent(node);
        if (scopedHere) {
          Object.keys(node).forEach(function (key) {
            if (!urlKeys[key]) return;
            var href = validHttpUrl(node[key]);
            if (!href || seenUrls[href]) return;
            seenUrls[href] = true;
            results.push({ href: href, label: labelFor(node, source, href), source: source });
          });
        }
        Object.keys(node).forEach(function (key) {
          visit(node[key], source, scopedHere || String(key) === String(student.id), depth + 1, visited);
        });
      } else if (Array.isArray(node)) {
        node.forEach(function (item) {
          visit(item, source, studentScoped, depth + 1, visited);
        });
      }
    }

    [
      ['references', 'المراجع'],
      ['research', 'البحوث'],
      ['worksheets', 'أوراق العمل']
    ].forEach(function (item) {
      var key = item[0];
      var source = item[1];
      var stateValue = cd.state && cd.state[key];
      var classValue = stateValue && typeof stateValue === 'object' && own.call(stateValue, cd.classKey) ? stateValue[cd.classKey] : null;

      /* Only explicit student-scoped saved data is eligible. */
      if (stateValue && typeof stateValue === 'object' && own.call(stateValue, student.id)) {
        visit(stateValue[student.id], source, true, 0, []);
      }
      if (classValue && typeof classValue === 'object' && own.call(classValue, student.id)) {
        visit(classValue[student.id], source, true, 0, []);
      }
      if (classValue) visit(classValue, source, false, 0, []);
      if (student && own.call(student, key)) visit(student[key], source, true, 0, []);
    });

    return results;
  }

  window.cdStuFiles = function (student) {
    var cd = currentClass();
    var documents = cd && student && student.id ? explicitStudentDocuments(cd, student) : [];
    var body = '';

    if (!documents.length) {
      body = '<div style="text-align:center;padding:28px 18px;color:#6b7280;line-height:1.8">' +
        '<div style="font-size:40px;margin-bottom:9px">📁</div>' +
        '<div style="font-weight:800;color:#4b5563">لا توجد روابط مستندات محفوظة وآمنة لهذا الطالب</div>' +
        '<div style="font-size:12px;margin-top:7px">يعرض هذا القسم فقط روابط HTTP/HTTPS المحفوظة صراحةً في المراجع أو البحوث أو أوراق العمل والمرتبطة بالطالب. لا ينشئ مسارات أو ملفات.</div>' +
        '</div>';
    } else {
      body = '<div style="font-size:12px;color:#6b7280;line-height:1.8;margin-bottom:12px">' +
        'روابط محفوظة فقط (' + documents.length + ') — تُفتح في نافذة جديدة.</div>';
      documents.forEach(function (documentItem) {
        body += '<a href="' + esc(documentItem.href) + '" target="_blank" rel="noopener noreferrer" ' +
          'style="display:block;text-decoration:none;background:#f9fafb;border:1px solid #e5e7eb;border-radius:11px;padding:11px 13px;margin-bottom:8px;color:#1a1d23">' +
          '<div style="font-weight:800">🔗 ' + esc(documentItem.label) + '</div>' +
          '<div dir="ltr" style="font-size:10.5px;color:#6b7280;word-break:break-all;margin-top:4px">' + esc(documentItem.href) + '</div>' +
          '</a>';
      });
    }
    window.cdOpenModal('📁 ملفات ' + esc((student && student.name) || ''), body);
  };

  function configuredStudentPortal(cd) {
    var configured = cd.state && cd.state.mxConfig && cd.state.mxConfig.studentBase;
    var saved = validHttpUrl(configured);
    if (saved) return saved;
    /* Mirrors the existing account-card portal fallback without adding credentials or a token. */
    return validHttpUrl(window.location.origin + window.location.pathname);
  }

  window.cdStuLink = function (student) {
    var cd = currentClass();
    var portal = cd ? configuredStudentPortal(cd) : null;
    var accountCode = student && (student.code || student.username);
    var body = '<div style="text-align:center;padding:8px 0 15px"><div style="font-weight:800;color:#1a1d23">' +
      esc((student && student.name) || '—') + '</div></div>';

    if (portal) {
      body += '<div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:11px 12px;margin-bottom:10px">' +
        '<div style="font-size:11px;color:#6b7280;font-weight:700;margin-bottom:4px">بوابة الطالب</div>' +
        '<div dir="ltr" style="font-family:monospace;font-size:11px;word-break:break-all;color:#1a1d23">' + esc(portal) + '</div>' +
        '</div>';
    } else {
      body += '<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:11px 12px;margin-bottom:10px;color:#9a3412;font-size:12px;line-height:1.7">لا يتوفر عنوان بوابة طالب محفوظ في إعدادات المنصة الحالية.</div>';
    }

    body += '<div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:11px 12px">' +
      '<div style="font-size:11px;color:#6b7280;font-weight:700;margin-bottom:4px">كود الحساب</div>' +
      '<div dir="ltr" style="font-family:monospace;font-size:16px;font-weight:900;color:#1a1d23">' + esc(accountCode || 'غير محفوظ') + '</div>' +
      '</div>' +
      '<div style="font-size:12px;color:#6b7280;line-height:1.8;margin-top:12px">هذا عنوان البوابة وكود الحساب فقط. لا يحتوي على رمز دخول ولا يفتح بيانات الطالب تلقائياً؛ يدخل الطالب بكلمة مروره الخاصة.</div>';

    window.cdOpenModal('🔗 دخول الطالب', body);
  };

  /* Route only the confirmed missing tile to the real adapter handler. */
  var originalAction = typeof window.cdAction === 'function' ? window.cdAction : null;
  if (originalAction) {
    window.cdAction = function (type) {
      if (type === 'learningStyles') return window.cdLearningStyles();
      if (type === 'followups' && typeof window.cdFollowups === 'function') return window.cdFollowups();
      return originalAction.apply(this, arguments);
    };
  }
})(window, document);
