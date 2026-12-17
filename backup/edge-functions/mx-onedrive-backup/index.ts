// نسخة احتياطية ليلية من الخادم إلى OneDrive (لا تحتاج جهازك).
// الأسرار المطلوبة (تُضاف من لوحة Supabase > Edge Functions > Secrets، لا في المحادثة):
//   MS_CLIENT_ID, MS_REFRESH_TOKEN, BACKUP_CRON_KEY   (+ MS_CLIENT_SECRET إن كان التطبيق سرياً)
import { createClient } from "jsr:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const TABLES = ["mx_students", "mx_grade_items", "mx_attendance_records", "mx_onsite_attendance", "mx_remote_attendance", "mx_remote_sessions", "mx_exams", "mx_attempts", "mx_hw_submissions", "mx_messages", "mx_state"];
async function token(): Promise<string> {
  const body = new URLSearchParams({ client_id: Deno.env.get("MS_CLIENT_ID")!, grant_type: "refresh_token", refresh_token: Deno.env.get("MS_REFRESH_TOKEN")!, scope: "Files.ReadWrite offline_access" });
  const sec = Deno.env.get("MS_CLIENT_SECRET"); if (sec) body.set("client_secret", sec);
  const r = await fetch("https://login.microsoftonline.com/consumers/oauth2/v2.0/token", { method: "POST", body });
  const j = await r.json(); if (!j.access_token) throw new Error("token: " + JSON.stringify(j).slice(0, 200));
  return j.access_token;
}
async function all(t: string) {
  const out: unknown[] = []; for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from(t).select("*").range(from, from + 999);
    if (error) throw new Error(t + ": " + error.message); out.push(...(data || [])); if (!data || data.length < 1000) break;
  } return out;
}
Deno.serve(async (req) => {
  if (req.headers.get("x-backup-key") !== Deno.env.get("BACKUP_CRON_KEY")) return new Response("forbidden", { status: 403 });
  try {
    const dump: Record<string, unknown> = { ts: new Date().toISOString() };
    for (const t of TABLES) dump[t] = await all(t);
    const name = `Mushati-Backups/server-${new Date().toISOString().slice(0, 10)}.json`;
    const tk = await token();
    const r = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${name}:/content`, { method: "PUT", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" }, body: JSON.stringify(dump) });
    if (!r.ok) throw new Error("upload " + r.status);
    return new Response(JSON.stringify({ ok: true, name, tables: TABLES.length }), { headers: { "Content-Type": "application/json" } });
  } catch (e) { return new Response(JSON.stringify({ ok: false, error: String((e as Error).message) }), { status: 500 }); }
});
