-- المكتبة (أوراق العمل · الملخص · مراجعة 100 سؤال): نشر المعلم → قراءة الطالب
-- لا يغيّر أي جدول قائم. يضيف جدولاً واحداً ودالتين. (لم يُطبَّق بعد — بانتظار موافقة المعلم)
create table if not exists public.mx_library_published(
  owner uuid primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.mx_library_published enable row level security;  -- بلا سياسات: الوصول عبر الدالتين فقط

create or replace function public.mx_t_library_publish(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.mx_require_app_role(array['admin']) then return jsonb_build_object('error','forbidden'); end if;
  if p_payload is null or jsonb_typeof(p_payload)<>'object' then return jsonb_build_object('error','invalid'); end if;
  if length(p_payload::text) > 600000 then return jsonb_build_object('error','too_large'); end if;
  insert into public.mx_library_published(owner,payload,updated_at) values(me,p_payload,now())
  on conflict (owner) do update set payload=excluded.payload, updated_at=now();
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.mx_s_library(p_token uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me record; p jsonb; u timestamptz;
begin
  select * into me from mx_s_me(p_token) as (owner uuid, student_id text, class_key text, group_no int, name text, active boolean);
  if me.owner is null or not me.active then return jsonb_build_object('error','session'); end if;
  select payload, updated_at into p, u from public.mx_library_published where owner=me.owner;
  return coalesce(p,'{}'::jsonb) || jsonb_build_object('updated_at',u);
end $$;

revoke all on function public.mx_t_library_publish(jsonb) from public, anon;
revoke all on function public.mx_s_library(uuid) from public;
grant execute on function public.mx_t_library_publish(jsonb) to authenticated;
grant execute on function public.mx_s_library(uuid) to anon, authenticated;
