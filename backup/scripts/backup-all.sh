#!/usr/bin/env bash
# نسخة كاملة: المخطط + الدوال + السياسات + البيانات (Supabase) في ملف واحد.
# الاستخدام:  export SUPABASE_DB_URL='postgresql://postgres.bsdgapeavijvthzblxme:<كلمة-السر>@<host>:5432/postgres'
#             bash backup/scripts/backup-all.sh
# كلمة السر من: Supabase → Project Settings → Database → Connection string. لا تضعها في المستودع ولا في المحادثة.
set -euo pipefail
: "${SUPABASE_DB_URL:?اضبط SUPABASE_DB_URL أولاً}"
D="mushati-backup-$(date +%Y%m%d-%H%M)"; mkdir -p "$D"
pg_dump "$SUPABASE_DB_URL" --schema=public --no-owner --no-privileges -Fc -f "$D/public-full.dump"
pg_dump "$SUPABASE_DB_URL" --schema=public --schema-only --no-owner --no-privileges -f "$D/public-schema.sql"
pg_dump "$SUPABASE_DB_URL" --schema=public --data-only --no-owner --inserts -f "$D/public-data.sql" || true
psql "$SUPABASE_DB_URL" -Atc "select jsonb_agg(row_to_json(b)) from storage.buckets b" > "$D/storage-buckets.json"
cp -r backup/edge-functions "$D/" ; cp backup/infra.json "$D/"
zip -qr "$D.zip" "$D" && echo "تم: $D.zip (يحوي بيانات طلاب وهاشات كلمات سر — احفظه في مكان خاص)"
