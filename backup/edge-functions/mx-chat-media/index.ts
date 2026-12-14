import { createClient } from "jsr:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const B = "mx-chat-media";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-student-token, x-kind, x-ext, x-class, x-conv", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const MAX: Record<string, number> = { image: 1_500_000, audio: 1_500_000, video: 8_000_000 };
const EXT: Record<string, string[]> = { image: ["jpg", "png", "webp"], audio: ["webm", "m4a", "mp4", "ogg", "mp3"], video: ["mp4", "webm"] };
const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", webm: "AUDIO_OR_VIDEO", m4a: "audio/mp4", mp4: "AUDIO_OR_VIDEO", ogg: "audio/ogg", mp3: "audio/mpeg" };
const hex = (s: string) => Array.from(new TextEncoder().encode(s)).map((b) => b.toString(16).padStart(2, "0")).join("");
const dec = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

type Who = { role: "teacher" | "student"; owner: string; cls?: string; sid?: string; group?: number | null };
async function who(req: Request): Promise<Who | null> {
  const st = req.headers.get("x-student-token");
  if (st) {
    if (!/^[0-9a-f-]{36}$/i.test(st)) return null;
    const { data: s } = await sb.from("mx_sessions").select("owner,student_id,expires_at,limited").eq("token", st).maybeSingle();
    if (!s || s.limited || new Date(s.expires_at) < new Date()) return null;
    const { data: p } = await sb.from("mx_students").select("class_key,group_no,active,archive_status,must_change").eq("owner", s.owner).eq("student_id", s.student_id).maybeSingle();
    if (!p || !p.active || p.must_change || (p.archive_status ?? "active") !== "active") return null;
    return { role: "student", owner: s.owner, cls: p.class_key, sid: s.student_id, group: p.group_no };
  }
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return null;
  const { data, error } = await sb.auth.getUser(jwt);
  if (error || !data.user) return null;
  return { role: "teacher", owner: data.user.id };
}
function convOk(w: Who, conv: string) {
  if (w.role === "student") return conv === "dm:" + w.sid || (w.group != null && conv === "g:" + w.group);
  return /^dm:[\w-]+$/.test(conv) || /^g:[0-9]+$/.test(conv);
}
function pathOk(w: Who, path: string) {
  const parts = path.split("/");
  if (parts.length !== 4 || parts[0] !== w.owner) return false;
  if (w.role === "student") {
    const okConv = parts[2] === "dm-" + w.sid || (w.group != null && parts[2] === "g-" + w.group);
    if (parts[1] !== hex(w.cls!) || !okConv) return false;
  }
  return true;
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    const w = await who(req);
    if (!w) return J({ error: "auth" }, 401);
    const u = new URL(req.url), a = u.searchParams.get("a");
    if (a === "up" && req.method === "POST") {
      const kind = req.headers.get("x-kind") || "", ext = (req.headers.get("x-ext") || "").toLowerCase();
      const conv = dec(req.headers.get("x-conv") || "");
      const cls = w.role === "student" ? w.cls! : dec(req.headers.get("x-class") || "");
      if (!MAX[kind] || !EXT[kind].includes(ext)) return J({ error: "bad_type" }, 400);
      if (!cls || !convOk(w, conv)) return J({ error: "forbidden", why: "conv" }, 403);
      if (w.role === "teacher") {
        const { count } = await sb.from("mx_students").select("student_id", { count: "exact", head: true }).eq("owner", w.owner).eq("class_key", cls);
        if (!count) return J({ error: "forbidden", why: "class" }, 403);
      }
      const buf = new Uint8Array(await req.arrayBuffer());
      if (!buf.length) return J({ error: "empty" }, 400);
      if (buf.length > MAX[kind]) return J({ error: "too_big", max: MAX[kind] }, 413);
      let ct = MIME[ext]; if (ct === "AUDIO_OR_VIDEO") ct = (kind === "audio" ? "audio/" : "video/") + ext;
      const path = `${w.owner}/${hex(cls)}/${conv.replace(":", "-")}/${crypto.randomUUID()}.${ext}`;
      const { error } = await sb.storage.from(B).upload(path, buf, { contentType: ct, upsert: false });
      if (error) return J({ error: "upload", message: error.message }, 500);
      return J({ path, size: buf.length });
    }
    if (a === "sign" && req.method === "GET") {
      const path = u.searchParams.get("path") || "";
      if (!pathOk(w, path)) return J({ error: "forbidden" }, 403);
      const { data, error } = await sb.storage.from(B).createSignedUrl(path, 3600);
      if (error || !data) return J({ error: "gone" }, 404);
      return J({ url: data.signedUrl });
    }
    if (a === "rm" && req.method === "POST") {
      /* حذف ملفات مرفقات بعد حذف رسائلها: لا يُحذف أي ملف ما دامت رسالة ما تشير إليه */
      const body = await req.json().catch(() => ({}));
      const paths: string[] = (Array.isArray(body.paths) ? body.paths : []).filter((p: unknown) => typeof p === "string").slice(0, 100);
      const del: string[] = [];
      for (const p of paths) {
        if (!pathOk(w, p)) continue;
        const { data: used } = await sb.rpc("mx_media_in_use", { p_path: p });
        if (used === false) del.push(p);
      }
      let n = 0;
      if (del.length) { const { data: d } = await sb.storage.from(B).remove(del); n = (d || []).length; }
      return J({ removed: n, asked: paths.length });
    }
    if (a === "purge" && req.method === "POST" && w.role === "teacher") {
      const { data } = await sb.rpc("mx_media_expired", { p_owner: w.owner, p_days: 60 });
      const names: string[] = (data || []) as string[];
      let n = 0;
      for (let i = 0; i < names.length; i += 50) { const { data: d } = await sb.storage.from(B).remove(names.slice(i, i + 50)); n += (d || []).length; }
      return J({ removed: n });
    }
    return J({ error: "bad_request" }, 400);
  } catch (e) {
    return J({ error: "server", message: String((e as Error).message || e) }, 500);
  }
});
