-- 2026-12-19: مصدر واحد لدرجة الاختبارات (من 15) لكل شاشات المعلم والطالب
-- الأولوية: متوسط محاولات الاختبارات الإلكترونية (الخادم) ← آخر صف exam_average ← متوسط درجات exam اليدوية.
create or replace function public.mx_exam15(p_owner uuid, p_student text, p_class text)
returns numeric language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (public.mx_exam_average_for_student(p_owner,p_student,p_class)->>'value')::numeric,
    (select g.value from public.mx_grade_items g where g.owner=p_owner and g.student_id=p_student and g.category='exam_average' and g.max>0 order by g.updated_at desc limit 1),
    (select round(avg(least(g.value/g.max*15,15)),2) from public.mx_grade_items g where g.owner=p_owner and g.student_id=p_student and g.category='exam' and g.max>0)
  );
$$;
revoke all on function public.mx_exam15(uuid,text,text) from public, anon, authenticated;
alter function public.mx_day() set search_path to 'public';
revoke execute on function public.mx_student_visible(uuid,text) from authenticated, public;
-- ثم أُعيد تعريف: mx_scores60 و mx_s_grades و mx_t_exam_grades لتستخدم mx_exam15 (النسخ القديمة: backup_20261219_fn_defs)
