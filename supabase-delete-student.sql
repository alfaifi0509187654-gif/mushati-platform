-- حذف طالب نهائيًا (مع نسخة احتياطية كاملة في mx_deleted_students يمكن الاسترجاع منها يدويًا)
create table if not exists public.mx_deleted_students(
  id bigserial primary key, owner uuid not null, student_id text not null, student_name text, class_key text,
  snapshot jsonb not null, deleted_at timestamptz not null default now());
alter table public.mx_deleted_students enable row level security;

create or replace function public.mx_t_delete_student(p_student_id text, p_confirm text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); s public.mx_students%rowtype; snap jsonb := '{}'::jsonb; counts jsonb := '{}'::jsonb; t text; r jsonb;
begin
  if me is null then return jsonb_build_object('error','auth'); end if;
  if p_confirm is distinct from 'حذف' then return jsonb_build_object('error','confirm_required'); end if;
  select * into s from public.mx_students where owner=me and student_id=p_student_id for update;
  if not found then return jsonb_build_object('error','student_not_found'); end if;
  foreach t in array array['mx_attempts','mx_attendance_records','mx_bag_points','mx_grade_items','mx_grade_sync_outbox','mx_hw_submissions','mx_madrasati_student_map','mx_notifications','mx_onsite_attendance','mx_remote_attendance','mx_session_end_log','mx_sessions','mx_streak','mx_streak_log','mx_streak_orders','mx_student_state_log'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)),''[]''::jsonb) from public.%I x where owner=$1 and student_id=$2', t) into r using me, p_student_id;
    snap := snap || jsonb_build_object(t, r); counts := counts || jsonb_build_object(t, jsonb_array_length(r));
  end loop;
  snap := snap || jsonb_build_object('mx_students', to_jsonb(s));
  insert into public.mx_deleted_students(owner,student_id,student_name,class_key,snapshot) values(me,s.student_id,s.name,s.class_key,snap);
  foreach t in array array['mx_attempts','mx_attendance_records','mx_bag_points','mx_grade_items','mx_grade_sync_outbox','mx_hw_submissions','mx_madrasati_student_map','mx_notifications','mx_onsite_attendance','mx_remote_attendance','mx_session_end_log','mx_sessions','mx_streak','mx_streak_log','mx_streak_orders','mx_student_state_log'] loop
    execute format('delete from public.%I where owner=$1 and student_id=$2', t) using me, p_student_id;
  end loop;
  delete from public.mx_students where owner=me and student_id=p_student_id;
  return jsonb_build_object('ok',true,'student_id',p_student_id,'deleted',counts);
end $$;
revoke all on function public.mx_t_delete_student(text,text) from public, anon;
grant execute on function public.mx_t_delete_student(text,text) to authenticated;
