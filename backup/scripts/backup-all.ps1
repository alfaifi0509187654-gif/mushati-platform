# ويندوز: نفس backup-all.sh. يتطلب PostgreSQL client tools (pg_dump).
# $env:SUPABASE_DB_URL = 'postgresql://postgres.bsdgapeavijvthzblxme:<كلمة-السر>@<host>:5432/postgres'
if (-not $env:SUPABASE_DB_URL) { throw 'اضبط SUPABASE_DB_URL أولاً' }
$D = "mushati-backup-$(Get-Date -Format yyyyMMdd-HHmm)"; New-Item -ItemType Directory $D | Out-Null
pg_dump $env:SUPABASE_DB_URL --schema=public --no-owner --no-privileges -Fc -f "$D/public-full.dump"
pg_dump $env:SUPABASE_DB_URL --schema=public --schema-only --no-owner --no-privileges -f "$D/public-schema.sql"
pg_dump $env:SUPABASE_DB_URL --schema=public --data-only --no-owner --inserts -f "$D/public-data.sql"
Copy-Item backup/edge-functions "$D/edge-functions" -Recurse; Copy-Item backup/infra.json $D
Compress-Archive $D "$D.zip"; Write-Host "تم: $D.zip"
