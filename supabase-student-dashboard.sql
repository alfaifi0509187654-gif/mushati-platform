-- لوحة الطالب: دالة قراءة فقط تُرجع بيانات الطالب نفسه (يُحدَّد بالرمز السري للجلسة).
-- لا تعدّل أي جدول ولا تحذف شيئًا.
-- attendance: سجلات الحضور عن بعد + الحضوري (mx_onsite_attendance) الفعّالة للطالب مع تاريخ الجلسة بتوقيت الرياض وحالته.
-- exams: اختبارات الأبواب مرة واحدة لكل باب (عنوان الاختبار)، وعند تكرار العنوان تُؤخذ النتيجة الأعلى نسبة.
create or replace function public.mx_s_dashboard(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare me record;
begin
  select * into me from public.mx_s_me(p_token) as (owner uuid, student_id text, class_key text, group_no int, name text, active boolean);
  if me.owner is null or not me.active then return jsonb_build_object('error','session'); end if;
  return jsonb_build_object(
    'attendance', coalesce((
      select jsonb_agg(jsonb_build_object('d', u.d, 'status', u.status, 'title', u.title) order by u.d, u.title)
      from (
        select to_char(s.starts_at at time zone 'Asia/Riyadh','YYYY-MM-DD') as d, r.status, s.title
        from public.mx_attendance_records r
        join public.mx_remote_sessions s on s.id = r.session_id
        where r.owner = me.owner and r.student_id = me.student_id
          and r.archive_status = 'active' and r.deleted_at is null
          and s.deleted_at is null and s.archive_status = 'active'
        union all
        select o.session_key, o.status, 'حصة حضورية'
        from public.mx_onsite_attendance o
        where o.owner = me.owner and o.student_id = me.student_id
          and coalesce(o.archive_status,'active') = 'active'
          and o.session_key ~ '^\d{4}-\d{2}-\d{2}$' and o.status in ('present','absent','late','early_leave','late_early')
      ) u), '[]'::jsonb),
    'exams', coalesce((
      select jsonb_agg(jsonb_build_object('title', x.title, 'value', x.value, 'max', x.max) order by x.title)
      from (
        select distinct on (g.title) g.title, g.value, g.max
        from public.mx_grade_items g
        where g.owner = me.owner and g.student_id = me.student_id
          and g.category = 'exam' and g.item_key ~ '^exam:[0-9a-f-]{36}$' and g.value is not null and coalesce(g.max,0) > 0
        order by g.title, (g.value / g.max) desc
      ) x), '[]'::jsonb)
  );
end $$;
revoke all on function public.mx_s_dashboard(uuid) from public;
grant execute on function public.mx_s_dashboard(uuid) to anon, authenticated;
