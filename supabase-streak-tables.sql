-- نظام الاستمرارية (الستريك) — طُبّق في Supabase 2026-12-12
-- كل الجداول RLS مفعّل بلا سياسات: الوصول عبر دوال security definer فقط. لا يمس أي جدول موجود.
-- اليوم = (now() at time zone 'Asia/Riyadh')::date من الخادم، لا من جهاز الطالب.

create table public.mx_streak_cfg(
  owner uuid primary key, daily_xp int not null default 100 check (daily_xp>=0),
  hide_board boolean not null default false, updated_at timestamptz not null default now());

create table public.mx_streak_items(
  owner uuid not null, id text not null, icon text not null default '🛍️', name text not null,
  price int not null check (price>=0), kind text not null default 'custom' check (kind in ('shield','waiver','grade','custom')),
  needs_approval boolean not null default false, active boolean not null default true, sort int not null default 0,
  primary key(owner,id));

create table public.mx_streak(
  owner uuid not null, class_key text not null, student_id text not null,
  streak int not null default 0, best int not null default 0,
  xp_earned int not null default 0, xp_spent int not null default 0,   -- الرصيد = earned - spent
  tree_xp int not null default 0, shields int not null default 0,
  last_day date, box_day date, updated_at timestamptz not null default now(),
  primary key(owner,class_key,student_id));

create table public.mx_streak_log(
  id bigserial primary key, owner uuid not null, class_key text not null, student_id text not null,
  day date not null, kind text not null check (kind in ('entry','shield_used','reset','box','buy','refund','adjust')),
  xp int not null default 0, note text, at timestamptz not null default now());
-- دخول واحد فقط لكل طالب في اليوم
create unique index mx_streak_log_entry_once on public.mx_streak_log(owner,student_id,day) where kind='entry';

create table public.mx_streak_orders(
  id uuid primary key default gen_random_uuid(), owner uuid not null, class_key text not null, student_id text not null,
  item_id text not null, item_name text not null, price int not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(), decided_at timestamptz, applied_at timestamptz, note text);

alter table public.mx_streak_cfg enable row level security;
alter table public.mx_streak_items enable row level security;
alter table public.mx_streak enable row level security;
alter table public.mx_streak_log enable row level security;
alter table public.mx_streak_orders enable row level security;

-- ===== الدوال (طُبّقت 2026-12-12؛ النص الكامل في قاعدة البيانات عبر pg_get_functiondef) =====
-- داخلية: mx_day() · mx_streak_seed(owner) · mx_streak_state_json(owner,class,sid,extra)
-- للطالب (token): mx_s_streak_enter · mx_s_streak_state · mx_s_streak_box · mx_s_streak_buy(item)
-- للمعلم: mx_t_streak_overview(class) · mx_t_streak_decide(id,approve,note) · mx_t_streak_applied(id)
--         mx_t_streak_adjust(class,student,xp,note) · mx_t_streak_cfg_set(daily,hide) · mx_t_streak_items_set(items)
-- اختُبرت داخل معاملة تراجعت: دخول مرة واحدة/يوم، تتابع، انقطاع، درع، شراء، رصيد غير كافٍ، صندوق مرة واحدة.
