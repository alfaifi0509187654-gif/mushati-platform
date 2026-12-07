-- إصلاح متوسط الاختبارات (أعمال السنة) — لم يُطبَّق بعد على القاعدة، ينتظر موافقة صريحة.
-- القاعدة الجديدة (مصدر واحد لكل الصفحات):
--  1) لكل باب (عنوان الاختبار) تُؤخذ أفضل محاولة مسلَّمة صحيحة للطالب من أي نسخة لاختبار الباب في شعبته.
--  2) المحاولة المنتهية تلقائيًا بصفر وبلا أي إجابة (فتحها ثم تركها) لا تُعدّ اختبارًا مؤدّى.
--  3) المتوسط على الأبواب التي اختبرها الطالب فقط، ومن لم يختبر أي باب لا متوسط له (يظهر «لم يختبر») ولا يُحسب صفرًا خفيًا.
--  4) درجة الاختبارات في ترتيب الطلاب (mx_scores60) تؤخذ من آخر صف متوسط للطالب بدل أعلى قيمة بين صفوف قديمة.

-- نسخة احتياطية للصفوف المشتقة قبل أي تعديل
create table if not exists public.mx_exam_average_backup_20261207 as
  select * from public.mx_grade_items where category = 'exam_average';

create or replace function public.mx_exam_average_for_student(p_owner uuid, p_student_id text, p_class_key text)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  with v as (
    select e.title, max(a.score / a.max_score) as pct
    from public.mx_exams e
    join public.mx_attempts a on a.exam_id = e.id and a.owner = p_owner and a.student_id = p_student_id
    where e.owner = p_owner
      and coalesce(e.archive_status,'active') = 'active'
      and e.starts_at <= now()
      and (e.class_key = coalesce(p_class_key,'') or coalesce(p_class_key,'') like e.class_key || '_%')
      and a.submitted_at is not null and a.max_score > 0
      and not (a.score = 0 and (a.answers is null or a.answers = '{}'::jsonb or a.answers = '[]'::jsonb))
    group by e.title
  )
  select jsonb_build_object('value', round(avg(pct) * 15, 2), 'max', 15, 'exam_count', count(*)::int, 'submitted_count', count(*)::int)
  from v having count(*) > 0;
$$;

create or replace function public.mx_recompute_exam_average(p_owner uuid, p_student_id text, p_class_key text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare sk text; j jsonb;
begin
  select class_key into sk from public.mx_students where owner = p_owner and student_id = p_student_id;
  j := public.mx_exam_average_for_student(p_owner, p_student_id, coalesce(sk, p_class_key));
  if j is null then
    delete from public.mx_grade_items where owner = p_owner and student_id = p_student_id and item_key = 'exam_average:' || p_class_key;
  else
    insert into public.mx_grade_items(owner,student_id,item_key,class_key,category,title,value,max,updated_at)
    values (p_owner,p_student_id,'exam_average:'||p_class_key,p_class_key,'exam_average','متوسط الاختبارات',(j->>'value')::numeric,15,now())
    on conflict (owner,student_id,item_key) do update set class_key=excluded.class_key, category=excluded.category, title=excluded.title, value=excluded.value, max=excluded.max, updated_at=now();
  end if;
end $$;

create or replace function public.mx_scores60(p_owner uuid)
returns table(student_id text, class_key text, name text, exam15 numeric, score60 numeric)
language sql stable security definer set search_path to 'public' as $$
  select s.student_id, s.class_key, s.name,
    round(ex.v,2) as exam15,
    round(coalesce(a.part,0)+coalesce(a.hw,0)+coalesce(a.res,0)+coalesce(a.ws,0)+coalesce(a.act,0)+ex.v,2) as score60
  from mx_students s
  left join lateral (
    select
      max(case when g.category='participation' and g.max>0 then least(coalesce(g.value,0)/g.max*10,10) end) as part,
      case when sum(case when g.category='homework' then g.max end)>0 then least(sum(case when g.category='homework' then coalesce(g.value,0) end)/sum(case when g.category='homework' then g.max end)*10,10) end as hw,
      max(case when g.category='research' and g.max>0 then least(coalesce(g.value,0)/g.max*10,10) end) as res,
      max(case when g.category='worksheets' and g.max>0 then least(coalesce(g.value,0)/g.max*10,10) end) as ws,
      max(case when g.category='activity' and g.max>0 then least(coalesce(g.value,0),5) end) as act,
      (array_agg(least(coalesce(g.value,0)/g.max*15,15) order by g.updated_at desc) filter (where g.category='exam_average' and g.max>0))[1] as exavg,
      case when bool_or(g.category='exams') then least(case when max(case when g.category='exams' then g.max end)=15 then sum(case when g.category='exams' then coalesce(g.value,0) end) else sum(case when g.category='exams' then coalesce(g.value,0) end)/nullif(sum(case when g.category='exams' then g.max end),0)*15 end,15) end as exold
    from mx_grade_items g where g.owner=s.owner and g.student_id=s.student_id
  ) a on true
  left join lateral (
    select coalesce(a.exavg, a.exold, (select coalesce(sum(pct),0)*15/100 from (select case when g.max>0 then g.value/g.max*100 else 0 end pct from mx_grade_items g where g.owner=s.owner and g.student_id=s.student_id and g.category in ('quiz','chapter') order by pct desc limit 3) q), 0) as v
  ) ex on true
  where s.owner=p_owner and s.active and coalesce(s.archive_status,'active')='active';
$$;

-- تحديث الصفوف المشتقة الموجودة للطلاب الفعّالين (لا يُنشئ صفوفًا جديدة ولا يمسّ درجات الاختبارات الأصلية exam:*)
delete from public.mx_grade_items g using public.mx_students s
 where g.category = 'exam_average' and s.owner = g.owner and s.student_id = g.student_id and s.active
   and coalesce(g.value,0) = 0
   and public.mx_exam_average_for_student(g.owner, g.student_id, s.class_key) is null;

update public.mx_grade_items g
   set value = (public.mx_exam_average_for_student(g.owner, g.student_id, s.class_key)->>'value')::numeric, updated_at = now()
  from public.mx_students s
 where g.category = 'exam_average' and s.owner = g.owner and s.student_id = g.student_id and s.active
   and public.mx_exam_average_for_student(g.owner, g.student_id, s.class_key) is not null
   and abs(coalesce(g.value,0) - (public.mx_exam_average_for_student(g.owner, g.student_id, s.class_key)->>'value')::numeric) > 0.001;
