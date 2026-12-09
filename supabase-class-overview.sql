-- mx_t_class_overview (النسخة المطبّقة v2) — قراءة فقط.
-- الأوزان للحضوري والمجموعات فقط (mx_onsite_attendance): present=1, early_leave=1, late=.5, late_early=.5, absent=0
-- الحضور عن بعد (mx_attendance_records) غير موزون: نسبة غير الغائبين -> remote_rate
create or replace function public.mx_t_class_overview(p_class_key text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v_owner uuid := auth.uid(); v_students int; v_on int; v_rem int; v_rate numeric; v_rrate numeric; v_by jsonb; v_follow jsonb;
begin
  if v_owner is null then return jsonb_build_object('error','auth'); end if;
  select count(*) into v_students from mx_students s
    where s.owner=v_owner and s.class_key=p_class_key and s.active=true and coalesce(s.archive_status,'active')='active';
  select count(distinct o.session_key) into v_on from mx_onsite_attendance o
    where o.owner=v_owner and o.class_key=p_class_key and coalesce(o.archive_status,'active')='active';
  select count(distinct ar.session_id) into v_rem from mx_attendance_records ar
    where ar.owner=v_owner and ar.class_key=p_class_key and ar.deleted_at is null and ar.archived_at is null and coalesce(ar.archive_status,'active')='active';
  with st as (select s.student_id, s.name from mx_students s
      where s.owner=v_owner and s.class_key=p_class_key and s.active=true and coalesce(s.archive_status,'active')='active'),
  o as (select o.student_id, o.status from mx_onsite_attendance o
      where o.owner=v_owner and o.class_key=p_class_key and coalesce(o.archive_status,'active')='active'),
  r as (select ar.student_id, ar.status from mx_attendance_records ar
      where ar.owner=v_owner and ar.class_key=p_class_key and ar.deleted_at is null and ar.archived_at is null and coalesce(ar.archive_status,'active')='active'),
  w as (select st.student_id, st.name,
      coalesce((select sum(case o.status when 'present' then 1 when 'early_leave' then 1 when 'late' then .5 when 'late_early' then .5 else 0 end) from o where o.student_id=st.student_id),0) pts,
      (select count(*) from o where o.student_id=st.student_id and o.status='absent') abs_on,
      (select count(*) from r where r.student_id=st.student_id and r.status='absent') abs_rem,
      (select count(*) from r where r.student_id=st.student_id and r.status<>'absent') att_rem
      from st)
  select case when v_on>0 and v_students>0 then round(100*sum(pts)/(v_on*v_students)) end,
         case when v_rem>0 and v_students>0 then round(100*sum(att_rem)/(v_rem*v_students)) end,
         coalesce((select jsonb_object_agg(status,c) from (select status,count(*) c from o group by status) x),'{}'::jsonb),
         coalesce((select jsonb_agg(jsonb_build_object('student_id',student_id,'name',name,
              'rate',case when v_on>0 then round(100*pts/v_on) end,'absent',abs_on+abs_rem) order by (case when v_on>0 then pts/v_on else 1 end), abs_on+abs_rem desc)
              from w where (v_on>=3 and 100*pts/v_on<75) or abs_on+abs_rem>=3),'[]'::jsonb)
    into v_rate, v_rrate, v_by, v_follow from w;
  return jsonb_build_object('students',v_students,'sessions',v_on,'rate',v_rate,'remote_sessions',v_rem,'remote_rate',v_rrate,'by_status',v_by,'needs_follow_up',v_follow,'at',now());
end $$;
revoke all on function public.mx_t_class_overview(text) from public, anon;
grant execute on function public.mx_t_class_overview(text) to authenticated;
