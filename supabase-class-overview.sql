-- mx_t_class_overview: قراءة فقط. ملخص حضور/طلاب الشعبة من السحابة.
-- أوزان الحضور (قاعدة واحدة): present=1, early_leave=1, late=0.5, late_early=0.5, absent=0
create or replace function public.mx_t_class_overview(p_class_key text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v_owner uuid := auth.uid(); v_students int; v_sessions int; v_rate numeric; v_by jsonb; v_follow jsonb;
begin
  if v_owner is null then return jsonb_build_object('error','auth'); end if;
  select count(*) into v_students from mx_students s
    where s.owner=v_owner and s.class_key=p_class_key and s.active=true and coalesce(s.archive_status,'active')='active';
  with r as (
    select ar.session_id, ar.student_id, ar.status from mx_attendance_records ar
    where ar.owner=v_owner and ar.class_key=p_class_key and ar.deleted_at is null and ar.archived_at is null
      and coalesce(ar.archive_status,'active')='active'),
  st as (select s.student_id, s.name from mx_students s
    where s.owner=v_owner and s.class_key=p_class_key and s.active=true and coalesce(s.archive_status,'active')='active'),
  ss as (select count(distinct session_id) n from r)
  select (select n from ss) into v_sessions;
  with r as (
    select ar.session_id, ar.student_id, ar.status from mx_attendance_records ar
    where ar.owner=v_owner and ar.class_key=p_class_key and ar.deleted_at is null and ar.archived_at is null
      and coalesce(ar.archive_status,'active')='active'),
  st as (select s.student_id, s.name from mx_students s
    where s.owner=v_owner and s.class_key=p_class_key and s.active=true and coalesce(s.archive_status,'active')='active'),
  w as (select st.student_id, st.name,
      coalesce(sum(case r.status when 'present' then 1 when 'early_leave' then 1 when 'late' then .5 when 'late_early' then .5 else 0 end),0) pts,
      count(*) filter (where r.status='absent') abs_n,
      v_sessions n from st left join r on r.student_id=st.student_id group by st.student_id, st.name)
  select case when v_sessions>0 and v_students>0 then round(100*sum(pts)/(v_sessions*v_students)) end,
         coalesce((select jsonb_object_agg(status,c) from (select status,count(*) c from r group by status) x),'{}'::jsonb),
         coalesce((select jsonb_agg(jsonb_build_object('student_id',student_id,'name',name,'rate',round(100*pts/n),'absent',abs_n) order by pts/n)
                   from w where n>0 and (100*pts/n<75 or abs_n>=3)),'[]'::jsonb)
    into v_rate, v_by, v_follow from w;
  return jsonb_build_object('students',v_students,'sessions',v_sessions,'rate',v_rate,'by_status',v_by,'needs_follow_up',v_follow,'at',now());
end $$;
revoke all on function public.mx_t_class_overview(text) from public, anon;
grant execute on function public.mx_t_class_overview(text) to authenticated;
