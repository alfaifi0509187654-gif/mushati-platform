-- واجبات الدروس الإلكترونية (المرحلة الثانية). إضافية فقط: لا تعدّل ولا تحذف أي جدول موجود.
-- الوصول عبر دوال SECURITY DEFINER فقط (المعلم: mx_t_hw_*، الطالب: mx_s_hw_* بالرمز).
-- الإجابات الصحيحة لا تُرسل للطالب قبل انتهاء الموعد. آخر تسليم قبل الموعد هو المحتسب.

create table if not exists public.mx_hw_assignments (
  owner uuid not null references auth.users(id) on delete cascade,
  id text not null,
  class_key text not null,
  lesson text,
  title text not null,
  max_grade numeric not null check (max_grade > 0),
  due date,
  questions jsonb not null default '[]'::jsonb,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner, id)
);
create table if not exists public.mx_hw_submissions (
  owner uuid not null,
  assignment_id text not null,
  student_id text not null,
  answers jsonb not null default '{}'::jsonb,
  score numeric not null,
  max numeric not null,
  correct int not null,
  total int not null,
  attempts int not null default 1,
  first_submitted_at timestamptz not null default now(),
  submitted_at timestamptz not null default now(),
  primary key (owner, assignment_id, student_id),
  foreign key (owner, assignment_id) references public.mx_hw_assignments(owner, id) on delete restrict
);
alter table public.mx_hw_assignments enable row level security;
alter table public.mx_hw_submissions enable row level security;
revoke all on public.mx_hw_assignments from anon, authenticated;
revoke all on public.mx_hw_submissions from anon, authenticated;
create index if not exists mx_hw_assignments_class_idx on public.mx_hw_assignments(owner, class_key) where published;

-- المعلم: نشر/تحديث واجب (الأسئلة بإجاباتها تبقى على الخادم)
create or replace function public.mx_t_hw_publish(p_a jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); v_id text; v_max numeric; v_due date; v_q jsonb := '[]'::jsonb; q jsonb; i int := 0;
  v_opts jsonb; v_ans int; old record; v_new boolean; v_pub boolean; s record; n int := 0;
begin
  if me is null or not public.mx_require_app_role(array['admin']) then return jsonb_build_object('error','forbidden'); end if;
  v_id := nullif(p_a->>'id','');
  if v_id is null or coalesce(p_a->>'class_key','')='' or coalesce(trim(p_a->>'title'),'')='' then return jsonb_build_object('error','invalid'); end if;
  v_max := nullif(p_a->>'max_grade','')::numeric;
  if v_max is null or v_max <= 0 then return jsonb_build_object('error','max'); end if;
  v_due := nullif(p_a->>'due','')::date;
  if jsonb_typeof(coalesce(p_a->'questions','[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_a->'questions','[]'::jsonb)) > 50 then return jsonb_build_object('error','questions'); end if;
  for q in select * from jsonb_array_elements(coalesce(p_a->'questions','[]'::jsonb)) loop
    i := i + 1;
    v_opts := q->'options';
    if jsonb_typeof(v_opts) <> 'array' or jsonb_array_length(v_opts) not between 2 and 6 or coalesce(trim(q->>'q'),'')='' then return jsonb_build_object('error','question_'||i); end if;
    v_ans := (q->>'answer')::int;
    if v_ans is null or v_ans < 0 or v_ans >= jsonb_array_length(v_opts) then return jsonb_build_object('error','answer_'||i); end if;
    v_q := v_q || jsonb_build_array(jsonb_build_object('id', coalesce(nullif(q->>'id',''), 'q'||i), 'q', q->>'q', 'options', v_opts, 'answer', v_ans));
  end loop;
  v_pub := coalesce((p_a->>'published')::boolean, true);
  select * into old from public.mx_hw_assignments where owner=me and id=v_id;
  if found and exists (select 1 from public.mx_hw_submissions where owner=me and assignment_id=v_id)
     and (old.max_grade <> v_max or old.questions <> v_q or old.class_key <> p_a->>'class_key') then
    return jsonb_build_object('error','locked','message','فيه تسليمات: لا يمكن تغيير الأسئلة أو الدرجة العظمى أو الشعبة');
  end if;
  insert into public.mx_hw_assignments(owner,id,class_key,lesson,title,max_grade,due,questions,published,updated_at)
  values (me, v_id, p_a->>'class_key', nullif(p_a->>'lesson',''), trim(p_a->>'title'), v_max, v_due, v_q, v_pub, now())
  on conflict (owner,id) do update set lesson=excluded.lesson, title=excluded.title, due=excluded.due, questions=excluded.questions,
    max_grade=excluded.max_grade, class_key=excluded.class_key, published=excluded.published, updated_at=now()
  returning (xmax = 0) into v_new;
  if v_new and v_pub and jsonb_array_length(v_q) > 0 then
    for s in select student_id from public.mx_students where owner=me and class_key=p_a->>'class_key' and active and coalesce(archive_status,'active')='active' loop
      begin
        perform public.mx_notify(me, s.student_id, 'homework', 'واجب جديد', trim(p_a->>'title'), jsonb_build_object('view','homework'), 'hw-new:'||v_id);
        n := n + 1;
      exception when others then null;
      end;
    end loop;
  end if;
  return jsonb_build_object('ok', true, 'questions', jsonb_array_length(v_q), 'notified', n);
end $$;

-- المعلم: قائمة الواجبات المنشورة مع عدد التسليمات
create or replace function public.mx_t_hw_list()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.mx_require_app_role(array['admin']) then return jsonb_build_object('error','forbidden'); end if;
  return jsonb_build_object('items', coalesce((
    select jsonb_agg(jsonb_build_object('id',a.id,'class_key',a.class_key,'lesson',a.lesson,'title',a.title,'max_grade',a.max_grade,'due',a.due,'published',a.published,
      'questions', jsonb_array_length(a.questions), 'submissions', (select count(*) from public.mx_hw_submissions x where x.owner=a.owner and x.assignment_id=a.id)) order by a.created_at)
    from public.mx_hw_assignments a where a.owner=me), '[]'::jsonb));
end $$;

-- المعلم: تسليمات واجب
create or replace function public.mx_t_hw_submissions(p_id text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.mx_require_app_role(array['admin']) then return jsonb_build_object('error','forbidden'); end if;
  return jsonb_build_object('items', coalesce((
    select jsonb_agg(jsonb_build_object('student_id',x.student_id,'score',x.score,'max',x.max,'correct',x.correct,'total',x.total,'attempts',x.attempts,'submitted_at',x.submitted_at,'answers',x.answers) order by x.submitted_at)
    from public.mx_hw_submissions x where x.owner=me and x.assignment_id=p_id), '[]'::jsonb));
end $$;

-- الطالب: واجبات شعبته (بدون الإجابات الصحيحة قبل انتهاء الموعد)
create or replace function public.mx_s_hw_list(p_token uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me record; v_today date := (now() at time zone 'Asia/Riyadh')::date;
begin
  select * into me from public.mx_s_me(p_token) as (owner uuid, student_id text, class_key text, group_no int, name text, active boolean);
  if me.owner is null or not me.active then return jsonb_build_object('error','session'); end if;
  return jsonb_build_object('items', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',a.id,'title',a.title,'lesson',a.lesson,'max_grade',a.max_grade,'due',a.due,
      'open',(a.due is null or v_today <= a.due),
      'questions',(select coalesce(jsonb_agg(jsonb_build_object('id',q->>'id','q',q->>'q','options',q->'options')), '[]'::jsonb) from jsonb_array_elements(a.questions) q),
      'key', case when a.due is not null and v_today > a.due then (select coalesce(jsonb_object_agg(q->>'id', q->'answer'), '{}'::jsonb) from jsonb_array_elements(a.questions) q) else null end,
      'mine', (select jsonb_build_object('answers',x.answers,'score',x.score,'max',x.max,'correct',x.correct,'total',x.total,'attempts',x.attempts,'submitted_at',x.submitted_at)
               from public.mx_hw_submissions x where x.owner=a.owner and x.assignment_id=a.id and x.student_id=me.student_id)
    ) order by a.due nulls last, a.created_at desc)
    from public.mx_hw_assignments a
    where a.owner=me.owner and a.class_key=me.class_key and a.published and jsonb_array_length(a.questions) > 0), '[]'::jsonb));
end $$;

-- الطالب: تسليم/إعادة تسليم حتى الموعد. التصحيح على الخادم، وآخر تسليم هو المحتسب.
create or replace function public.mx_s_hw_submit(p_token uuid, p_id text, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me record; a record; v_today date := (now() at time zone 'Asia/Riyadh')::date; q jsonb; v_total int; v_ok int := 0; v_score numeric; v_att int; v_clean jsonb := '{}'::jsonb; v_a int;
begin
  select * into me from public.mx_s_me(p_token) as (owner uuid, student_id text, class_key text, group_no int, name text, active boolean);
  if me.owner is null or not me.active then return jsonb_build_object('error','session'); end if;
  select * into a from public.mx_hw_assignments where owner=me.owner and id=p_id and class_key=me.class_key and published;
  if not found then return jsonb_build_object('error','not_found'); end if;
  if a.due is not null and v_today > a.due then return jsonb_build_object('error','closed'); end if;
  v_total := jsonb_array_length(a.questions);
  if v_total = 0 then return jsonb_build_object('error','no_questions'); end if;
  if jsonb_typeof(coalesce(p_answers,'{}'::jsonb)) <> 'object' then return jsonb_build_object('error','invalid'); end if;
  for q in select * from jsonb_array_elements(a.questions) loop
    begin v_a := (p_answers->>(q->>'id'))::int; exception when others then v_a := null; end;
    if v_a is not null then v_clean := v_clean || jsonb_build_object(q->>'id', v_a); end if;
    if v_a is not null and v_a = (q->>'answer')::int then v_ok := v_ok + 1; end if;
  end loop;
  v_score := round(a.max_grade * v_ok / v_total, 2);
  insert into public.mx_hw_submissions(owner,assignment_id,student_id,answers,score,max,correct,total,attempts)
  values (me.owner, a.id, me.student_id, v_clean, v_score, a.max_grade, v_ok, v_total, 1)
  on conflict (owner,assignment_id,student_id) do update set answers=excluded.answers, score=excluded.score, max=excluded.max,
    correct=excluded.correct, total=excluded.total, attempts=public.mx_hw_submissions.attempts+1, submitted_at=now()
  returning attempts into v_att;
  insert into public.mx_grade_items(owner,student_id,item_key,class_key,category,title,value,max,updated_at)
  values (me.owner, me.student_id, 'hw:'||a.id, a.class_key, 'homework', (case when a.lesson is not null then 'درس '||a.lesson||' · ' else '' end)||a.title, v_score, a.max_grade, now())
  on conflict (owner,student_id,item_key) do update set value=excluded.value, max=excluded.max, title=excluded.title, class_key=excluded.class_key, category=excluded.category, updated_at=now();
  return jsonb_build_object('ok', true, 'score', v_score, 'max', a.max_grade, 'correct', v_ok, 'total', v_total, 'attempts', v_att);
end $$;

revoke all on function public.mx_t_hw_publish(jsonb), public.mx_t_hw_list(), public.mx_t_hw_submissions(text) from public, anon;
grant execute on function public.mx_t_hw_publish(jsonb), public.mx_t_hw_list(), public.mx_t_hw_submissions(text) to authenticated, service_role;
revoke all on function public.mx_s_hw_list(uuid), public.mx_s_hw_submit(uuid, text, jsonb) from public;
grant execute on function public.mx_s_hw_list(uuid), public.mx_s_hw_submit(uuid, text, jsonb) to anon, authenticated, service_role;

-- تحديث (2026-12-06، بموافقة المالك): دالة المعلم mx_t_hw_submissions تُرجع الآن answers لتحليل الأسئلة. طُبّق على القاعدة كترحيل mx_t_hw_submissions_return_answers.
