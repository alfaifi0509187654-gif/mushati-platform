-- مكافأة الاستمرارية = درجة إضافية فوق أعمال السنة (سقف 60). لم يُطبَّق بعد — يحتاج موافقة صريحة.
-- 0) نسخة احتياطية من التعريف الحالي
create table if not exists public.backup_20261220_fn_defs(fn text primary key, def text, saved_at timestamptz default now());
alter table public.backup_20261220_fn_defs enable row level security;
insert into public.backup_20261220_fn_defs(fn,def) values ('mx_scores60', pg_get_functiondef('public.mx_scores60(uuid)'::regprocedure)) on conflict (fn) do nothing;

-- 1) عدد نقاط المكافأة لكل طالب (طلبات متجر الاستمرارية المعتمدة والمطبّقة من نوع grade)
create or replace function public.mx_streak_bonus(p_owner uuid)
returns table(student_id text, class_key text, bonus numeric)
language sql stable security definer set search_path to 'public' as $$
  select o.student_id, o.class_key, count(*)::numeric
  from mx_streak_orders o join mx_streak_items i on i.owner=o.owner and i.id=o.item_id
  where o.owner=p_owner and o.status='approved' and o.applied_at is not null and i.kind='grade'
  group by o.student_id, o.class_key;
$$;
revoke all on function public.mx_streak_bonus(uuid) from public, anon;

-- 2) mx_scores60: نفس التوقيع، مع إضافة المكافأة وسقف 60
create or replace function public.mx_scores60(p_owner uuid)
 returns table(student_id text, class_key text, name text, exam15 numeric, score60 numeric)
 language sql stable security definer set search_path to 'public' as $function$
  select s.student_id, s.class_key, s.name,
    round(ex.v,2) as exam15,
    round(least(60, coalesce(a.part,0)+coalesce(a.hw,0)+coalesce(a.res,0)+coalesce(a.ws,0)+coalesce(a.act,0)+ex.v + coalesce(b.bonus,0)),2) as score60
  from mx_students s
  left join lateral (
    select
      max(case when g.category='participation' and g.max>0 then least(coalesce(g.value,0)/g.max*10,10) end) as part,
      case when sum(case when g.category='homework' then g.max end)>0 then least(sum(case when g.category='homework' then coalesce(g.value,0) end)/sum(case when g.category='homework' then g.max end)*10,10) end as hw,
      max(case when g.category='research' and g.max>0 then least(coalesce(g.value,0)/g.max*10,10) end) as res,
      max(case when g.category='worksheets' and g.max>0 then least(coalesce(g.value,0)/g.max*10,10) end) as ws,
      max(case when g.category='activity' then least(greatest(coalesce(g.value,0),0),5) end) as act
    from mx_grade_items g where g.owner=s.owner and g.student_id=s.student_id
  ) a on true
  left join lateral (
    select least(coalesce(public.mx_exam15(s.owner,s.student_id,s.class_key),
      (select coalesce(sum(pct),0)*15/100 from (select case when g.max>0 then g.value/g.max*100 else 0 end pct from mx_grade_items g where g.owner=s.owner and g.student_id=s.student_id and g.category in ('quiz','chapter') order by pct desc limit 3) q),0),15) as v
  ) ex on true
  left join lateral (
    select count(*)::numeric as bonus from mx_streak_orders o join mx_streak_items i on i.owner=o.owner and i.id=o.item_id
    where o.owner=s.owner and o.student_id=s.student_id and o.class_key=s.class_key and o.status='approved' and o.applied_at is not null and i.kind='grade'
  ) b on true
  where s.owner=p_owner and s.active and coalesce(s.archive_status,'active')='active';
$function$;
-- للتراجع: نفّذ def المحفوظ في backup_20261220_fn_defs where fn='mx_scores60'

-- 3) (طُبّق 2026-12-20) قراءة المعلم لدرجات الخادم لقائمة المستحقين للشهادة
-- create or replace function public.mx_t_scores60() returns jsonb ... (يعتمد auth.uid ويرجع student_id,class_key,name,score60,bonus من mx_scores60)
