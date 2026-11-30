-- Class bag v1 — REVIEW/APPLY MANUALLY ONLY. This file is never applied by the app.
-- Additive: only mx_bag_* tables/functions. No changes to auth users, mx_s_me,
-- official grades, existing student/session tables, or existing permission policies.
-- Requires the existing public.mx_sessions / public.mx_students columns documented
-- below and Supabase's auth.uid(). Students authenticate with an opaque mx_sessions
-- UUID, NOT a fabricated Realtime JWT. Transport is authenticated RPC polling.
BEGIN;

CREATE TABLE IF NOT EXISTS public.mx_bag_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL,
  class_key text NOT NULL CHECK (length(class_key) BETWEEN 1 AND 200),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  teacher_name text NOT NULL CHECK (length(teacher_name) <= 120),
  selected_student text, grant_student text,
  grant_epoch bigint NOT NULL DEFAULT 0 CHECK (grant_epoch >= 0),
  active boolean NOT NULL DEFAULT true, rev bigint NOT NULL DEFAULT 0,
  last_seq bigint NOT NULL DEFAULT 0, board_ops bigint NOT NULL DEFAULT 0,
  activities jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(activities) = 'object'),
  round_id uuid, status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','ended')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  last_activity_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mx_bag_sessions_class ON public.mx_bag_sessions(owner,class_key,active);

-- One idempotency UUID per session across ALL teacher/student mutations.
-- request_hash binds the original actor, action, epoch and complete canonical JSON.
CREATE TABLE IF NOT EXISTS public.mx_bag_ops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seq bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  session_id uuid NOT NULL REFERENCES public.mx_bag_sessions(id),
  client_id uuid NOT NULL, actor text NOT NULL, kind text NOT NULL,
  payload jsonb NOT NULL, request_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(session_id,client_id), CHECK (octet_length(payload::text) <= 131072)
);
CREATE INDEX IF NOT EXISTS mx_bag_ops_cursor ON public.mx_bag_ops(session_id,seq);

CREATE TABLE IF NOT EXISTS public.mx_bag_rounds (
  round_id uuid PRIMARY KEY, session_id uuid NOT NULL REFERENCES public.mx_bag_sessions(id),
  student_id text NOT NULL, outcome text NOT NULL DEFAULT 'pending'
    CHECK (outcome IN ('pending','settled','skipped')), delta integer CHECK (delta IN (-1,0,1)),
  reason text, settled_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(session_id,round_id), CHECK ((outcome IN ('pending','skipped') AND delta IS NULL) OR (outcome='settled' AND delta IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS public.mx_bag_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.mx_bag_sessions(id),
  round_id uuid NOT NULL REFERENCES public.mx_bag_rounds(round_id),
  operation_id uuid NOT NULL REFERENCES public.mx_bag_ops(id),
  actor text NOT NULL, owner uuid NOT NULL, student_id text NOT NULL,
  delta integer NOT NULL CHECK (delta IN (-1,0,1)), reason text NOT NULL DEFAULT '',
  reverse_of uuid UNIQUE REFERENCES public.mx_bag_points(id), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(session_id,operation_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS mx_bag_points_round_once ON public.mx_bag_points(round_id) WHERE reverse_of IS NULL;
CREATE INDEX IF NOT EXISTS mx_bag_points_student ON public.mx_bag_points(session_id,student_id);

-- Poll eligibility is frozen on open, then current active class membership is checked
-- again on every vote. One current ballot per student; changing it never adds a row.
CREATE TABLE IF NOT EXISTS public.mx_bag_votes (
  session_id uuid NOT NULL REFERENCES public.mx_bag_sessions(id), poll_id uuid NOT NULL,
  student_id text NOT NULL, choice integer NOT NULL CHECK (choice BETWEEN 0 AND 19),
  actor text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(session_id,poll_id,student_id)
);
CREATE TABLE IF NOT EXISTS public.mx_bag_presence (
  session_id uuid NOT NULL REFERENCES public.mx_bag_sessions(id), student_id text NOT NULL,
  last_seen timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(session_id,student_id)
);

-- No direct table/sequence access, even for authenticated owners; RPCs are the only
-- write/read surface. RLS intentionally has NO permissive policies. Definer functions
-- below always verify their caller before using the owner's table privileges.
ALTER TABLE public.mx_bag_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mx_bag_ops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mx_bag_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mx_bag_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mx_bag_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mx_bag_presence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.mx_bag_sessions,public.mx_bag_ops,public.mx_bag_rounds,
  public.mx_bag_points,public.mx_bag_votes,public.mx_bag_presence FROM PUBLIC,anon,authenticated;
REVOKE ALL ON SEQUENCE public.mx_bag_ops_seq_seq FROM PUBLIC,anon,authenticated;

-- Internal identity resolver intentionally uses a direct join instead of invoking
-- mx_s_me RETURNS record (whose caller must supply its composite column definition).
-- Fail closed for NULL active/must_change/limited. A NULL archive_status means active
-- for existing pre-archive rows. No token or auth-owner UUID is ever serialized.
CREATE OR REPLACE FUNCTION public.mx_bag_identity(p_token uuid)
RETURNS TABLE(owner uuid,student_id text,class_key text,name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT s.owner,s.student_id,s.class_key,s.name
  FROM public.mx_sessions x JOIN public.mx_students s
    ON s.owner=x.owner AND s.student_id=x.student_id
  WHERE x.token=p_token AND x.expires_at>now() AND x.limited IS FALSE
    AND s.active IS TRUE AND s.must_change IS FALSE
    AND COALESCE(s.archive_status,'active')='active'
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.mx_bag_member(p_owner uuid,p_class text,p_student text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT EXISTS(SELECT 1 FROM public.mx_students s WHERE s.owner=p_owner
    AND s.class_key=p_class AND s.student_id=p_student AND s.active IS TRUE
    AND COALESCE(s.archive_status,'active')='active')
$$;

CREATE OR REPLACE FUNCTION public.mx_bag_hash(p_request jsonb)
RETURNS text LANGUAGE sql IMMUTABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT encode(sha256(convert_to(p_request::text,'UTF8')),'hex')
$$;

-- Caller MUST hold the session row FOR UPDATE before replay checking/recording.
CREATE OR REPLACE FUNCTION public.mx_bag_replay(p_session uuid,p_client uuid,p_actor text,p_request jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE o public.mx_bag_ops%ROWTYPE;
BEGIN
  IF p_client IS NULL THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
  SELECT * INTO o FROM public.mx_bag_ops WHERE session_id=p_session AND client_id=p_client;
  IF NOT FOUND THEN RETURN false; END IF;
  IF o.actor<>p_actor OR o.request_hash<>public.mx_bag_hash(p_request) THEN
    RAISE EXCEPTION 'BAG_CLIENT_CONFLICT';
  END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.mx_bag_record(p_session uuid,p_client uuid,p_actor text,p_kind text,p_payload jsonb,p_request jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_id uuid; v_seq bigint;
BEGIN
  INSERT INTO public.mx_bag_ops(session_id,client_id,actor,kind,payload,request_hash)
    VALUES(p_session,p_client,p_actor,p_kind,p_payload,public.mx_bag_hash(p_request)) RETURNING id,seq INTO v_id,v_seq;
  UPDATE public.mx_bag_sessions SET rev=rev+1,last_seq=v_seq,updated_at=now(),last_activity_at=now(),
    board_ops=board_ops+CASE WHEN p_kind='board' THEN 1 ELSE 0 END WHERE id=p_session;
  RETURN v_id;
END $$;

-- One board submission: {type,...} OR {ops:[{type,...},...]}, max 64 operations,
-- total <=128 KiB, stroke <=1500 points. Points accept [x,y] or {x,y,pressure?}
-- with normalized x/y in [0,1]. ID is a <=100-character safe identifier; omitted
-- stroke/text ID defaults to client UUID for a single-op submission only.
-- Public board fields only: NO actor/name/owner/studentId from a submitted payload.
-- Undo uses targetId (or strokeId), students can undo only their own strokes.
CREATE OR REPLACE FUNCTION public.mx_bag_board(p_session uuid,p_client uuid,p_actor text,p_teacher boolean,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE items jsonb; item jsonb; pt jsonb; canonical jsonb:='[]'::jsonb;
  typ text; ident text; target text; prior jsonb; prior_actor text; ids text[]:=ARRAY[]::text[];
  xx numeric; yy numeric; k text;
BEGIN
  IF p_payload IS NULL OR jsonb_typeof(p_payload)<>'object' OR octet_length(p_payload::text)>131072 THEN
    RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
  IF p_payload ? 'ops' THEN
    IF p_payload-'ops'<>'{}'::jsonb OR jsonb_typeof(p_payload->'ops')<>'array' THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    items:=p_payload->'ops';
  ELSE items:=jsonb_build_array(p_payload); END IF;
  IF jsonb_array_length(items) NOT BETWEEN 1 AND 64 THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
    IF jsonb_typeof(item)<>'object' THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    -- App dialect: kind/mode/target/size. Canonical stored form remains type.
    IF item ? 'kind' THEN
      IF item ? 'type' AND item->>'type' IS DISTINCT FROM item->>'kind' THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
      item:=(item-'kind')||jsonb_build_object('type',item->>'kind');
    END IF;
    IF item ? 'target' THEN item:=(item-'target')||jsonb_build_object('targetId',item->'target'); END IF;
    IF item ? 'size' THEN item:=(item-'size')||jsonb_build_object('fontSize',item->'size'); END IF;
    typ:=item->>'type';
    IF typ IS NULL OR typ NOT IN ('stroke','text','clear','undo','redo','background') THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    IF NOT p_teacher AND typ NOT IN ('stroke','text','undo') THEN RAISE EXCEPTION 'BAG_FORBIDDEN'; END IF;
    FOR k IN SELECT jsonb_object_keys(item) LOOP
      IF k NOT IN ('type','id','points','color','width','mode','text','x','y','fontSize','targetId','strokeId','background','data') THEN
        RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
      IF (typ='stroke' AND k NOT IN ('type','id','points','color','width','mode'))
        OR (typ='text' AND k NOT IN ('type','id','text','x','y','fontSize','color'))
        OR (typ IN ('undo','redo') AND k NOT IN ('type','targetId','strokeId'))
        OR (typ='clear' AND k<>'type')
        OR (typ='background' AND k NOT IN ('type','color','background','data')) THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    END LOOP;
    IF item ? 'color' AND (jsonb_typeof(item->'color')<>'string' OR (item->>'color') !~ '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$') THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    IF typ IN ('stroke','text') THEN
      ident:=COALESCE(item->>'id',CASE WHEN jsonb_array_length(items)=1 THEN p_client::text END);
      IF ident IS NULL OR ident !~ '^[A-Za-z0-9_-]{1,100}$' OR ident=ANY(ids) THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
      IF EXISTS(SELECT 1 FROM public.mx_bag_ops o CROSS JOIN LATERAL jsonb_array_elements(o.payload->'ops') b
        WHERE o.session_id=p_session AND o.kind='board' AND b->>'id'=ident) THEN RAISE EXCEPTION 'BAG_STROKE_EXISTS'; END IF;
      ids:=array_append(ids,ident); item:=item||jsonb_build_object('id',ident);
    END IF;
    IF typ='stroke' THEN
      IF jsonb_typeof(item->'points') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
      IF jsonb_array_length(item->'points') NOT BETWEEN 1 AND 1500 THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
      IF item ? 'mode' AND (item->>'mode' IS NULL OR item->>'mode' NOT IN ('pen','eraser')) THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
      IF item ? 'width' AND (jsonb_typeof(item->'width')<>'number' OR (item->>'width')::numeric NOT BETWEEN 0.0001 AND 64) THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
      FOR pt IN SELECT value FROM jsonb_array_elements(item->'points') LOOP
        IF jsonb_typeof(pt)='array' THEN
          IF jsonb_array_length(pt)<>2 OR jsonb_typeof(pt->0)<>'number' OR jsonb_typeof(pt->1)<>'number' THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
          xx:=(pt->>0)::numeric; yy:=(pt->>1)::numeric;
        ELSIF jsonb_typeof(pt)='object' THEN
          IF pt-ARRAY['x','y','pressure']<>'{}'::jsonb OR jsonb_typeof(pt->'x') IS DISTINCT FROM 'number' OR jsonb_typeof(pt->'y') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
          xx:=(pt->>'x')::numeric; yy:=(pt->>'y')::numeric;
          IF pt ? 'pressure' AND (jsonb_typeof(pt->'pressure')<>'number' OR (pt->>'pressure')::numeric NOT BETWEEN 0 AND 1) THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
        ELSE RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
        IF xx NOT BETWEEN 0 AND 1 OR yy NOT BETWEEN 0 AND 1 THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
      END LOOP;
    ELSIF typ='text' THEN
      IF jsonb_typeof(item->'text') IS DISTINCT FROM 'string' OR length(item->>'text') NOT BETWEEN 1 AND 2000
        OR jsonb_typeof(item->'x') IS DISTINCT FROM 'number' OR jsonb_typeof(item->'y') IS DISTINCT FROM 'number'
        OR (item->>'x')::numeric NOT BETWEEN 0 AND 1 OR (item->>'y')::numeric NOT BETWEEN 0 AND 1 THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
      IF item ? 'fontSize' AND (jsonb_typeof(item->'fontSize')<>'number' OR (item->>'fontSize')::numeric NOT BETWEEN 1 AND 128) THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    ELSIF typ IN ('undo','redo') THEN
      target:=COALESCE(item->>'targetId',item->>'strokeId');
      IF target IS NULL OR target !~ '^[A-Za-z0-9_-]{1,100}$' THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
      SELECT b,o.actor INTO prior,prior_actor FROM public.mx_bag_ops o
        CROSS JOIN LATERAL jsonb_array_elements(o.payload->'ops') b
        WHERE o.session_id=p_session AND o.kind='board' AND b->>'id'=target AND b->>'type' IN ('stroke','text') LIMIT 1;
      IF prior IS NULL THEN
        SELECT b INTO prior FROM jsonb_array_elements(canonical) b WHERE b->>'id'=target LIMIT 1;
        prior_actor:=p_actor;
      END IF;
      IF prior IS NULL THEN RAISE EXCEPTION 'BAG_STROKE_NOT_FOUND'; END IF;
      IF NOT p_teacher AND (prior_actor<>p_actor OR prior->>'type'<>'stroke') THEN RAISE EXCEPTION 'BAG_FORBIDDEN'; END IF;
      item:=jsonb_build_object('type',typ,'targetId',target);
    ELSIF typ='background' THEN
      IF item ? 'data' THEN
        -- Raster data URLs only, never SVG/HTML/javascript or remote tracking URLs.
        IF jsonb_typeof(item->'data')<>'string' OR (item->>'data') !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$' THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
        item:=jsonb_build_object('type',typ,'data',item->>'data');
      ELSE
        IF COALESCE(item->>'background',item->>'color','') !~ '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$' THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
        item:=jsonb_build_object('type',typ,'color',COALESCE(item->>'background',item->>'color'));
      END IF;
    END IF;
    canonical:=canonical||jsonb_build_array(item);
  END LOOP;
  IF octet_length(jsonb_build_object('ops',canonical)::text)>131072 THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
  RETURN jsonb_build_object('ops',canonical);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RAISE EXCEPTION 'BAG_PAYLOAD';
END $$;

-- Internal snapshot: callers authorize access first. Cursor is max seq SCANNED, not
-- max seq visible; students can skip private settlement/vote events without getting
-- stuck. Fetch hasMore pages using lastSeq. serverSeq is session's current high-water.
-- A student sees public activity, aggregate votes and ONLY their own point ledger.
CREATE OR REPLACE FUNCTION public.mx_bag_snapshot(p_session uuid,p_after bigint,p_student text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE s public.mx_bag_sessions%ROWTYPE; result jsonb; cursor_seq bigint; public_activity jsonb; poll jsonb;
BEGIN
  SELECT * INTO s FROM public.mx_bag_sessions WHERE id=p_session;
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_NOT_FOUND'; END IF;
  IF p_after IS NULL OR p_after<0 OR p_after>s.last_seq THEN RAISE EXCEPTION 'BAG_CURSOR'; END IF;
  SELECT COALESCE(max(seq),p_after) INTO cursor_seq FROM
    (SELECT seq FROM public.mx_bag_ops WHERE session_id=p_session AND seq>p_after ORDER BY seq LIMIT 200) page;
  public_activity:=s.activities;
  IF public_activity ? 'poll' THEN
    poll:=public_activity->'poll';
    -- Eligibility IDs are private server state, not a public roster.
    public_activity:=jsonb_set(public_activity,'{vote}',(poll-ARRAY['eligible','id'])||jsonb_build_object(
      'pollId',poll->>'id','closed',NOT (poll->>'open')::boolean,'status',CASE WHEN (poll->>'open')::boolean THEN 'open' ELSE 'closed' END),true);
    public_activity:=jsonb_set(public_activity,'{poll}',poll-'eligible');
  END IF;
  result:=jsonb_build_object('id',s.id,'class_key',s.class_key,'title',s.title,'teacher_name',s.teacher_name,
    'rev',s.rev,'active',s.active,'status',s.status,'selected_student',s.selected_student,
    'selected_name',(SELECT st.name FROM public.mx_students st WHERE st.owner=s.owner AND st.class_key=s.class_key
      AND st.student_id=s.selected_student AND st.active IS TRUE AND COALESCE(st.archive_status,'active')='active' LIMIT 1),
    'grant_student',s.grant_student,'grant_epoch',s.grant_epoch,'activities',public_activity,
    'round',CASE WHEN s.round_id IS NULL THEN NULL ELSE
      (SELECT jsonb_build_object('id',r.round_id,'roundId',r.round_id,'studentId',r.student_id,'outcome',r.outcome,
        'status',CASE WHEN r.outcome='skipped' OR r.delta=0 THEN 'skipped' ELSE r.outcome END)
       || CASE WHEN p_student IS NULL OR p_student=r.student_id THEN jsonb_build_object('delta',r.delta,'reason',r.reason) ELSE '{}'::jsonb END
       FROM public.mx_bag_rounds r WHERE r.round_id=s.round_id AND r.session_id=s.id) END,
    'ops',COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'id',COALESCE(b.item->>'id',o.client_id::text),'seq',o.seq,'clientId',o.client_id,
      'actor',CASE WHEN o.actor='teacher' THEN 'teacher' ELSE substring(o.actor FROM 9) END,
      'kind',COALESCE(b.item->>'type',o.kind),
      'payload',CASE WHEN o.kind='board' THEN (b.item-ARRAY['type','fontSize','targetId'])||jsonb_build_object('kind',b.item->>'type')
        || CASE WHEN b.item ? 'targetId' THEN jsonb_build_object('target',b.item->>'targetId') ELSE '{}'::jsonb END
        || CASE WHEN b.item ? 'fontSize' THEN jsonb_build_object('size',b.item->'fontSize') ELSE '{}'::jsonb END
        || CASE WHEN b.item->>'type'='stroke' THEN jsonb_build_object('points',(SELECT jsonb_agg(
             CASE WHEN jsonb_typeof(pt)='object' THEN jsonb_build_array(pt->'x',pt->'y') ELSE pt END)
             FROM jsonb_array_elements(b.item->'points') pt)) ELSE '{}'::jsonb END
        ELSE o.payload END,'created_at',o.created_at) ORDER BY o.seq,b.ordinality)
      FROM public.mx_bag_ops o CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN o.kind='board' THEN o.payload->'ops' ELSE '[null]'::jsonb END) WITH ORDINALITY b(item,ordinality)
      WHERE o.session_id=s.id AND o.seq>p_after AND o.seq<=cursor_seq
        AND (p_student IS NULL OR o.kind IN ('board','control'))),'[]'::jsonb),
    'points',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'operationId',p.operation_id,'roundId',p.round_id,
      'student_id',p.student_id,'round_id',p.round_id,'reverse_of',p.reverse_of,
      'studentId',p.student_id,'delta',p.delta,'reverseOf',p.reverse_of,'reason',p.reason,'created_at',p.created_at) ORDER BY p.created_at,p.id)
      FROM public.mx_bag_points p WHERE p.session_id=s.id AND (p_student IS NULL OR p.student_id=p_student)),'[]'::jsonb),
    'votes',jsonb_build_object('pollId',public_activity#>>'{poll,id}','counts',COALESCE((SELECT jsonb_agg(jsonb_build_object('choice',q.choice,'count',q.n) ORDER BY q.choice)
      FROM (SELECT v.choice,count(*) n FROM public.mx_bag_votes v WHERE v.session_id=s.id
        AND v.poll_id::text=public_activity#>>'{poll,id}' GROUP BY v.choice) q),'[]'::jsonb),
      'ownChoice',(SELECT v.choice FROM public.mx_bag_votes v WHERE v.session_id=s.id
        AND v.poll_id::text=public_activity#>>'{poll,id}' AND v.student_id=p_student)),
    'lastSeq',cursor_seq,'last_seq',cursor_seq,'serverSeq',s.last_seq,'hasMore',cursor_seq<s.last_seq,'updated_at',s.updated_at);
  IF p_student IS NULL THEN
    result:=result||jsonb_build_object('presence',COALESCE((SELECT jsonb_agg(jsonb_build_object('studentId',p.student_id,'last_seen',p.last_seen))
      FROM public.mx_bag_presence p WHERE p.session_id=s.id AND p.last_seen>now()-interval '45 seconds'),'[]'::jsonb),
      'voteRows',COALESCE((SELECT jsonb_agg(jsonb_build_object('pollId',v.poll_id,'studentId',v.student_id,'choice',v.choice))
       FROM public.mx_bag_votes v WHERE v.session_id=s.id),'[]'::jsonb));
  END IF;
  RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.mx_bag_t_create(p_class_key text,p_title text,p_teacher_name text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_owner uuid:=auth.uid(); v_id uuid;
BEGIN
  IF v_owner IS NULL THEN RAISE EXCEPTION 'BAG_AUTH'; END IF;
  IF p_class_key IS NULL OR length(p_class_key) NOT BETWEEN 1 AND 200
    OR p_title IS NULL OR length(trim(p_title)) NOT BETWEEN 1 AND 200
    OR p_teacher_name IS NULL OR length(p_teacher_name)>120 THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
  -- Class ownership is demonstrated through the existing owner-scoped roster.
  IF NOT EXISTS(SELECT 1 FROM public.mx_students s WHERE s.owner=v_owner AND s.class_key=p_class_key
    AND s.active IS TRUE AND COALESCE(s.archive_status,'active')='active') THEN RAISE EXCEPTION 'BAG_CLASS'; END IF;
  INSERT INTO public.mx_bag_sessions(owner,class_key,title,teacher_name)
    VALUES(v_owner,p_class_key,trim(p_title),p_teacher_name) RETURNING id INTO v_id;
  RETURN public.mx_bag_snapshot(v_id,0,NULL);
END $$;

CREATE OR REPLACE FUNCTION public.mx_bag_t_get(p_session uuid,p_after bigint DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'BAG_AUTH'; END IF;
  PERFORM 1 FROM public.mx_bag_sessions WHERE id=p_session AND owner=auth.uid() FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_NOT_FOUND'; END IF;
  RETURN public.mx_bag_snapshot(p_session,p_after,NULL);
END $$;

CREATE OR REPLACE FUNCTION public.mx_bag_t_control(p_session uuid,p_action text,p_value jsonb,p_client uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE s public.mx_bag_sessions%ROWTYPE; req jsonb; val jsonb:=COALESCE(p_value,'{}'::jsonb);
  student text; rid uuid; pollid uuid; opts jsonb; eligibility jsonb; public_val jsonb; patch jsonb; tool text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'BAG_AUTH'; END IF;
  SELECT * INTO s FROM public.mx_bag_sessions WHERE id=p_session AND owner=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_NOT_FOUND'; END IF;
  IF jsonb_typeof(val)<>'object' OR octet_length(val::text)>131072 OR p_action IS NULL THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
  req:=jsonb_build_object('action',p_action,'value',val);
  IF public.mx_bag_replay(p_session,p_client,'teacher',req) THEN RETURN public.mx_bag_snapshot(p_session,s.last_seq,NULL); END IF;
  -- Exact control retries are no-ops even after an end; fresh controls still fail.
  IF NOT s.active THEN RAISE EXCEPTION 'BAG_ENDED'; END IF;
  -- The app uses activity {tool:'vote',patch:...}. Convert that UI dialect to
  -- server-controlled lifecycle actions; NEVER accept supplied ballots/eligibility.
  IF p_action='activity' AND val->>'tool'='vote' THEN
    IF val-ARRAY['tool','patch']<>'{}'::jsonb THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    patch:=val->'patch';
    IF jsonb_typeof(patch) IS DISTINCT FROM 'object' OR octet_length(patch::text)>32768
      OR patch-ARRAY['pollId','question','options','status','open','closed','ballots','startedAt','closedAt']<>'{}'::jsonb
      OR (patch ? 'ballots' AND patch->'ballots'<>'{}'::jsonb) THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    IF patch->>'status'='open' AND patch->'open'='true'::jsonb AND patch->'closed'='false'::jsonb THEN
      p_action:='poll_open';
      val:=jsonb_build_object('pollId',patch->'pollId','question',patch->'question','options',patch->'options');
    ELSIF patch->>'status'='closed' AND patch->'open'='false'::jsonb AND patch->'closed'='true'::jsonb THEN
      p_action:='poll_close';
      IF patch ? 'pollId' AND patch->>'pollId' IS DISTINCT FROM s.activities#>>'{poll,id}' THEN RAISE EXCEPTION 'BAG_POLL'; END IF;
      val:=jsonb_build_object('pollId',s.activities#>>'{poll,id}');
    ELSIF patch->>'status'='draft' AND patch->'open'='false'::jsonb AND patch->'closed'='true'::jsonb AND patch->'pollId'='null'::jsonb THEN
      p_action:='poll_draft';
      val:=jsonb_build_object('question',patch->'question','options',patch->'options');
    ELSE RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
  END IF;
  public_val:=val;
  IF p_action='select' THEN
    IF val-ARRAY['studentId','roundId']<>'{}'::jsonb THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    student:=val->>'studentId'; rid:=(val->>'roundId')::uuid;
    IF rid IS NULL OR NOT public.mx_bag_member(s.owner,s.class_key,student) THEN RAISE EXCEPTION 'BAG_CLASS'; END IF;
    INSERT INTO public.mx_bag_rounds(round_id,session_id,student_id) VALUES(rid,p_session,student);
    UPDATE public.mx_bag_rounds SET outcome='skipped',reason='selection changed without assessment',settled_at=now()
      WHERE round_id=s.round_id AND session_id=p_session AND outcome='pending';
    UPDATE public.mx_bag_sessions SET selected_student=student,round_id=rid,grant_student=NULL,grant_epoch=grant_epoch+1 WHERE id=p_session;
  ELSIF p_action='grant' THEN
    IF val-ARRAY['studentId']<>'{}'::jsonb THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    student:=val->>'studentId';
    IF student IS NULL OR student IS DISTINCT FROM s.selected_student OR NOT public.mx_bag_member(s.owner,s.class_key,student) THEN RAISE EXCEPTION 'BAG_CLASS'; END IF;
    UPDATE public.mx_bag_sessions SET grant_student=student,grant_epoch=grant_epoch+1 WHERE id=p_session;
  ELSIF p_action IN ('revoke','end') THEN
    IF val<>'{}'::jsonb THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    UPDATE public.mx_bag_sessions SET grant_student=NULL,grant_epoch=grant_epoch+1,
      active=CASE WHEN p_action='end' THEN false ELSE active END,
      status=CASE WHEN p_action='end' THEN 'ended' ELSE status END WHERE id=p_session;
    IF p_action='end' AND s.activities ? 'poll' THEN
      UPDATE public.mx_bag_sessions SET activities=jsonb_set(activities,'{poll,open}','false'::jsonb) WHERE id=p_session;
    END IF;
  ELSIF p_action='activity' THEN
    IF val-ARRAY['tool','patch']<>'{}'::jsonb THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    tool:=val->>'tool'; patch:=val->'patch';
    -- Poll lifecycle cannot be bypassed with an arbitrary activity patch.
    IF tool IS NULL OR tool !~ '^[a-zA-Z][a-zA-Z0-9_-]{0,39}$' OR tool='poll'
      OR jsonb_typeof(patch) IS DISTINCT FROM 'object' OR octet_length(patch::text)>32768 THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    IF octet_length(jsonb_set(s.activities,ARRAY[tool],COALESCE(s.activities->tool,'{}'::jsonb)||patch,true)::text)>65536 THEN
      RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    UPDATE public.mx_bag_sessions SET activities=jsonb_set(activities,ARRAY[tool],COALESCE(activities->tool,'{}'::jsonb)||patch,true) WHERE id=p_session;
  ELSIF p_action IN ('poll_open','poll_draft') THEN
    IF val-ARRAY['pollId','question','options']<>'{}'::jsonb THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    pollid:=(val->>'pollId')::uuid; opts:=val->'options';
    IF (p_action='poll_open' AND pollid IS NULL) OR jsonb_typeof(opts) IS DISTINCT FROM 'array' OR jsonb_typeof(val->'question') IS DISTINCT FROM 'string'
      OR length(val->>'question') NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    IF jsonb_array_length(opts) NOT BETWEEN 2 AND 20 OR EXISTS(SELECT 1 FROM jsonb_array_elements(opts) q
      WHERE jsonb_typeof(q)<>'string' OR length(q#>>'{}') NOT BETWEEN 1 AND 200) THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    IF EXISTS(SELECT 1 FROM jsonb_array_elements(opts) q GROUP BY q HAVING count(*)>1) THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    IF s.activities#>>'{poll,open}'='true' THEN RAISE EXCEPTION 'BAG_POLL'; END IF;
    IF p_action='poll_draft' THEN
      UPDATE public.mx_bag_sessions SET activities=(activities-'poll')||jsonb_build_object('vote',jsonb_build_object(
        'pollId',NULL,'question',val->>'question','options',opts,'open',false,'closed',true,'status','draft')) WHERE id=p_session;
    ELSE
    -- A poll UUID is never reused, including an old poll with zero votes.
    IF EXISTS(SELECT 1 FROM public.mx_bag_ops o WHERE o.session_id=p_session AND o.kind='control'
      AND o.payload->>'action'='poll_open' AND o.payload#>>'{value,pollId}'=pollid::text) THEN RAISE EXCEPTION 'BAG_POLL_EXISTS'; END IF;
    SELECT COALESCE(jsonb_agg(st.student_id),'[]'::jsonb) INTO eligibility FROM public.mx_students st
      WHERE st.owner=s.owner AND st.class_key=s.class_key AND st.active IS TRUE AND COALESCE(st.archive_status,'active')='active';
    UPDATE public.mx_bag_sessions SET activities=jsonb_set(activities,'{poll}',jsonb_build_object('id',pollid,
      'question',val->>'question','options',opts,'open',true,'eligible',eligibility),true) WHERE id=p_session;
    END IF;
  ELSIF p_action='poll_close' THEN
    IF val-ARRAY['pollId']<>'{}'::jsonb OR NOT s.activities ? 'poll'
      OR val->>'pollId' IS DISTINCT FROM s.activities#>>'{poll,id}' THEN RAISE EXCEPTION 'BAG_POLL'; END IF;
    UPDATE public.mx_bag_sessions SET activities=jsonb_set(activities,'{poll,open}','false'::jsonb) WHERE id=p_session;
  ELSIF p_action IN ('teacher_vote','vote') THEN
    IF val-ARRAY['studentId','pollId','choice']<>'{}'::jsonb THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    student:=val->>'studentId';
    IF student IS NULL OR student IS DISTINCT FROM s.selected_student THEN RAISE EXCEPTION 'BAG_FORBIDDEN'; END IF;
    IF jsonb_typeof(val->'choice') IS DISTINCT FROM 'number' OR (val->>'choice') !~ '^[0-9]{1,2}$' THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
    PERFORM public.mx_bag_vote_locked(p_session,student,'teacher',(val->>'pollId')::uuid,(val->>'choice')::integer);
    PERFORM public.mx_bag_record(p_session,p_client,'teacher','vote',val,req);
    RETURN public.mx_bag_snapshot(p_session,s.last_seq,NULL);
  ELSE RAISE EXCEPTION 'BAG_ACTION'; END IF;
  PERFORM public.mx_bag_record(p_session,p_client,'teacher','control',jsonb_build_object('action',p_action,'value',public_val),req);
  RETURN public.mx_bag_snapshot(p_session,s.last_seq,NULL);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RAISE EXCEPTION 'BAG_PAYLOAD';
  WHEN unique_violation THEN RAISE EXCEPTION 'BAG_ROUND_EXISTS';
END $$;

CREATE OR REPLACE FUNCTION public.mx_bag_t_stroke(p_session uuid,p_client uuid,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE s public.mx_bag_sessions%ROWTYPE; req jsonb; val jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'BAG_AUTH'; END IF;
  SELECT * INTO s FROM public.mx_bag_sessions WHERE id=p_session AND owner=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_NOT_FOUND'; END IF;
  IF NOT s.active THEN RAISE EXCEPTION 'BAG_ENDED'; END IF;
  req:=jsonb_build_object('action','stroke','payload',p_payload);
  IF public.mx_bag_replay(p_session,p_client,'teacher',req) THEN RETURN public.mx_bag_snapshot(p_session,s.last_seq,NULL); END IF;
  val:=public.mx_bag_board(p_session,p_client,'teacher',true,p_payload);
  PERFORM public.mx_bag_record(p_session,p_client,'teacher','board',val,req);
  RETURN public.mx_bag_snapshot(p_session,s.last_seq,NULL);
END $$;

CREATE OR REPLACE FUNCTION public.mx_bag_t_settle(p_session uuid,p_round uuid,p_delta integer,p_reason text,p_client uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE s public.mx_bag_sessions%ROWTYPE; r public.mx_bag_rounds%ROWTYPE; req jsonb; op uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'BAG_AUTH'; END IF;
  SELECT * INTO s FROM public.mx_bag_sessions WHERE id=p_session AND owner=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_NOT_FOUND'; END IF;
  IF NOT s.active THEN RAISE EXCEPTION 'BAG_ENDED'; END IF;
  IF p_delta IS NULL OR p_delta NOT IN (-1,0,1) OR p_reason IS NULL OR length(p_reason)>1000 THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
  req:=jsonb_build_object('action','settle','roundId',p_round,'delta',p_delta,'reason',p_reason);
  IF public.mx_bag_replay(p_session,p_client,'teacher',req) THEN RETURN public.mx_bag_snapshot(p_session,s.last_seq,NULL); END IF;
  SELECT * INTO r FROM public.mx_bag_rounds WHERE round_id=p_round AND session_id=p_session;
  IF NOT FOUND OR p_round IS DISTINCT FROM s.round_id OR r.student_id IS DISTINCT FROM s.selected_student THEN RAISE EXCEPTION 'BAG_ROUND'; END IF;
  IF NOT public.mx_bag_member(s.owner,s.class_key,r.student_id) THEN RAISE EXCEPTION 'BAG_CLASS'; END IF;
  IF r.outcome<>'pending' THEN RAISE EXCEPTION 'BAG_SETTLED'; END IF;
  op:=public.mx_bag_record(p_session,p_client,'teacher','settle',req,req);
  UPDATE public.mx_bag_rounds SET outcome='settled',delta=p_delta,reason=p_reason,settled_at=now() WHERE round_id=p_round;
  INSERT INTO public.mx_bag_points(session_id,round_id,operation_id,actor,owner,student_id,delta,reason)
    VALUES(p_session,p_round,op,'teacher',s.owner,r.student_id,p_delta,p_reason);
  UPDATE public.mx_bag_sessions SET grant_student=NULL,grant_epoch=grant_epoch+1 WHERE id=p_session;
  RETURN public.mx_bag_snapshot(p_session,s.last_seq,NULL);
END $$;

-- Append one unique inverse entry; never delete/edit the original award or any
-- official grade. operationId is the operation_id of the ORIGINAL ledger entry.
CREATE OR REPLACE FUNCTION public.mx_bag_t_undo_point(p_session uuid,p_operation uuid,p_client uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE s public.mx_bag_sessions%ROWTYPE; p public.mx_bag_points%ROWTYPE; req jsonb; op uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'BAG_AUTH'; END IF;
  SELECT * INTO s FROM public.mx_bag_sessions WHERE id=p_session AND owner=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_NOT_FOUND'; END IF;
  -- Compensation remains available to the owner after ending a session.
  req:=jsonb_build_object('action','undo_point','operationId',p_operation);
  IF public.mx_bag_replay(p_session,p_client,'teacher',req) THEN RETURN public.mx_bag_snapshot(p_session,s.last_seq,NULL); END IF;
  SELECT * INTO p FROM public.mx_bag_points WHERE session_id=p_session AND (operation_id=p_operation OR id=p_operation) AND owner=s.owner AND reverse_of IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_POINT'; END IF;
  IF EXISTS(SELECT 1 FROM public.mx_bag_points WHERE reverse_of=p.id) THEN RAISE EXCEPTION 'BAG_REVERSED'; END IF;
  op:=public.mx_bag_record(p_session,p_client,'teacher','undo_point',req,req);
  INSERT INTO public.mx_bag_points(session_id,round_id,operation_id,actor,owner,student_id,delta,reason,reverse_of)
    VALUES(p_session,p.round_id,op,'teacher',s.owner,p.student_id,-p.delta,'undo',p.id);
  RETURN public.mx_bag_snapshot(p_session,s.last_seq,NULL);
END $$;

CREATE OR REPLACE FUNCTION public.mx_bag_s_list(p_token uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE me record;
BEGIN
  SELECT * INTO me FROM public.mx_bag_identity(p_token);
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_SESSION'; END IF;
  RETURN jsonb_build_object('student',jsonb_build_object('studentId',me.student_id,'classKey',me.class_key,'name',me.name),
    'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',q.id,'class_key',q.class_key,'title',q.title,
      'teacher_name',q.teacher_name,'active',q.active,'rev',q.rev) ORDER BY q.created_at DESC)
      FROM (SELECT id,class_key,title,teacher_name,active,rev,created_at FROM public.mx_bag_sessions
        WHERE owner=me.owner AND class_key=me.class_key AND active=true ORDER BY created_at DESC LIMIT 50) q),'[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.mx_bag_s_get(p_token uuid,p_session uuid,p_after bigint DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE me record; s public.mx_bag_sessions%ROWTYPE;
BEGIN
  SELECT * INTO me FROM public.mx_bag_identity(p_token);
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_SESSION'; END IF;
  SELECT * INTO s FROM public.mx_bag_sessions WHERE id=p_session AND owner=me.owner AND class_key=me.class_key FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_NOT_FOUND'; END IF;
  -- A lock wait must not preserve a token/roster identity invalidated while waiting.
  IF NOT EXISTS(SELECT 1 FROM public.mx_bag_identity(p_token) i WHERE i.owner=s.owner
    AND i.class_key=s.class_key AND i.student_id=me.student_id) THEN RAISE EXCEPTION 'BAG_SESSION'; END IF;
  -- Final ended snapshot is readable, but it cannot accept strokes/votes.
  INSERT INTO public.mx_bag_presence(session_id,student_id,last_seen) VALUES(p_session,me.student_id,now())
    ON CONFLICT(session_id,student_id) DO UPDATE SET last_seen=EXCLUDED.last_seen;
  RETURN public.mx_bag_snapshot(p_session,p_after,me.student_id);
END $$;

CREATE OR REPLACE FUNCTION public.mx_bag_s_stroke(p_token uuid,p_session uuid,p_client uuid,p_epoch bigint,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE me record; s public.mx_bag_sessions%ROWTYPE; actor_id text; req jsonb; val jsonb;
BEGIN
  SELECT * INTO me FROM public.mx_bag_identity(p_token);
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_SESSION'; END IF;
  SELECT * INTO s FROM public.mx_bag_sessions WHERE id=p_session AND owner=me.owner AND class_key=me.class_key FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_NOT_FOUND'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.mx_bag_identity(p_token) i WHERE i.owner=s.owner
    AND i.class_key=s.class_key AND i.student_id=me.student_id) THEN RAISE EXCEPTION 'BAG_SESSION'; END IF;
  -- Validate current authorization BEFORE replay: revoked or stale-epoch batches
  -- cannot turn a previously accepted request into a fresh successful write.
  IF NOT s.active THEN RAISE EXCEPTION 'BAG_ENDED'; END IF;
  IF p_epoch IS NULL OR p_epoch<>s.grant_epoch THEN RAISE EXCEPTION 'BAG_EPOCH'; END IF;
  IF s.grant_student IS DISTINCT FROM me.student_id OR s.selected_student IS DISTINCT FROM me.student_id THEN RAISE EXCEPTION 'BAG_FORBIDDEN'; END IF;
  actor_id:='student:'||me.student_id;
  req:=jsonb_build_object('action','stroke','epoch',p_epoch,'payload',p_payload);
  IF public.mx_bag_replay(p_session,p_client,actor_id,req) THEN RETURN public.mx_bag_snapshot(p_session,s.last_seq,me.student_id); END IF;
  val:=public.mx_bag_board(p_session,p_client,actor_id,false,p_payload);
  PERFORM public.mx_bag_record(p_session,p_client,actor_id,'board',val,req);
  INSERT INTO public.mx_bag_presence(session_id,student_id,last_seen) VALUES(p_session,me.student_id,now())
    ON CONFLICT(session_id,student_id) DO UPDATE SET last_seen=EXCLUDED.last_seen;
  RETURN public.mx_bag_snapshot(p_session,s.last_seq,me.student_id);
END $$;

-- Called only with session row locked by s_vote / t_control. Same-choice retries
-- are no-ops; a different choice updates the single ballot only while open.
CREATE OR REPLACE FUNCTION public.mx_bag_vote_locked(p_session uuid,p_student text,p_actor text,p_poll uuid,p_choice integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE s public.mx_bag_sessions%ROWTYPE; existing integer;
BEGIN
  SELECT * INTO s FROM public.mx_bag_sessions WHERE id=p_session;
  IF NOT s.active THEN RAISE EXCEPTION 'BAG_ENDED'; END IF;
  IF p_poll IS NULL OR s.activities#>>'{poll,id}' IS DISTINCT FROM p_poll::text
    OR s.activities#>>'{poll,open}' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'BAG_POLL_CLOSED'; END IF;
  IF p_choice IS NULL OR p_choice<0 OR p_choice>=jsonb_array_length(s.activities#>'{poll,options}') THEN RAISE EXCEPTION 'BAG_PAYLOAD'; END IF;
  IF NOT public.mx_bag_member(s.owner,s.class_key,p_student) OR NOT (s.activities#>'{poll,eligible}') ? p_student THEN RAISE EXCEPTION 'BAG_CLASS'; END IF;
  SELECT choice INTO existing FROM public.mx_bag_votes WHERE session_id=p_session AND poll_id=p_poll AND student_id=p_student;
  IF FOUND THEN
    IF existing=p_choice THEN RETURN false; END IF;
    UPDATE public.mx_bag_votes SET choice=p_choice,actor=p_actor
      WHERE session_id=p_session AND poll_id=p_poll AND student_id=p_student;
    RETURN true;
  END IF;
  INSERT INTO public.mx_bag_votes(session_id,poll_id,student_id,choice,actor) VALUES(p_session,p_poll,p_student,p_choice,p_actor);
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.mx_bag_s_vote(p_token uuid,p_session uuid,p_poll uuid,p_choice integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE me record; s public.mx_bag_sessions%ROWTYPE; inserted boolean;
BEGIN
  SELECT * INTO me FROM public.mx_bag_identity(p_token);
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_SESSION'; END IF;
  SELECT * INTO s FROM public.mx_bag_sessions WHERE id=p_session AND owner=me.owner AND class_key=me.class_key FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'BAG_NOT_FOUND'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.mx_bag_identity(p_token) i WHERE i.owner=s.owner
    AND i.class_key=s.class_key AND i.student_id=me.student_id) THEN RAISE EXCEPTION 'BAG_SESSION'; END IF;
  inserted:=public.mx_bag_vote_locked(p_session,me.student_id,'student:'||me.student_id,p_poll,p_choice);
  IF inserted THEN
    -- Votes have a natural idempotency key (session,poll,student), not a client UUID.
    UPDATE public.mx_bag_sessions SET rev=rev+1,updated_at=now(),last_activity_at=now() WHERE id=p_session;
  END IF;
  RETURN public.mx_bag_snapshot(p_session,s.last_seq,me.student_id);
END $$;

-- Remove implicit PUBLIC execute AND any grants inherited from Supabase defaults.
-- Helpers are never exposed to anon/authenticated; only explicit RPCs below are.
DO $$ DECLARE f record; BEGIN
  FOR f IN SELECT p.oid::regprocedure signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND left(p.proname,7)='mx_bag_'
  LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.signature); END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.mx_bag_t_create(text,text,text),public.mx_bag_t_get(uuid,bigint),
  public.mx_bag_t_control(uuid,text,jsonb,uuid),public.mx_bag_t_stroke(uuid,uuid,jsonb),
  public.mx_bag_t_settle(uuid,uuid,integer,text,uuid),public.mx_bag_t_undo_point(uuid,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mx_bag_s_list(uuid),public.mx_bag_s_get(uuid,uuid,bigint),
  public.mx_bag_s_stroke(uuid,uuid,uuid,bigint,jsonb),public.mx_bag_s_vote(uuid,uuid,uuid,integer) TO anon,authenticated;

-- OFFICIAL GRADE PUBLICATION IS INTENTIONALLY OMITTED. A future separate teacher
-- mx_bag_t_publish_points must require explicit confirmation, owner/class checks,
-- explicit min/max caps and a documented mapping; ordinary settle/undo NEVER publish.
COMMIT;
