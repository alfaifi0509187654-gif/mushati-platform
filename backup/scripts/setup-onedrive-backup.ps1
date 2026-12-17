# إعداد نسخة احتياطية يومية تلقائية إلى OneDrive (ويندوز). يُشغَّل مرة واحدة.
# المتطلبات: PostgreSQL client tools (pg_dump) + تطبيق OneDrive مسجّل الدخول على الجهاز.
# كلمة سر القاعدة تُحفظ مشفّرة لحسابك على هذا الجهاز فقط (لا تُرسل لأي مكان).
param([string]$Time = '23:30', [int]$Keep = 30)
$ErrorActionPreference = 'Stop'
$od = $env:OneDrive; if (-not $od) { throw 'لم أجد مجلد OneDrive. سجّل الدخول في تطبيق OneDrive أولاً.' }
$root = Join-Path $od 'Mushati-Backups'; New-Item -ItemType Directory -Force $root | Out-Null
$cfg = Join-Path $env:LOCALAPPDATA 'mushati-backup'; New-Item -ItemType Directory -Force $cfg | Out-Null
Write-Host 'الصق رابط الاتصال من Supabase (Project Settings > Database > Connection string) ثم Enter:'
$sec = Read-Host -AsSecureString; $sec | ConvertFrom-SecureString | Set-Content (Join-Path $cfg 'dburl.enc')
$run = @'
param([string]$Root,[string]$Cfg,[int]$Keep)
$ErrorActionPreference='Stop'
$url = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR((Get-Content "$Cfg\dburl.enc" | ConvertTo-SecureString)))
$d = Join-Path $Root ("backup-" + (Get-Date -Format 'yyyyMMdd-HHmm')); New-Item -ItemType Directory $d | Out-Null
pg_dump $url --schema=public --no-owner --no-privileges -Fc -f "$d\public-full.dump"
pg_dump $url --schema=public --schema-only --no-owner --no-privileges -f "$d\public-schema.sql"
pg_dump $url --schema=public --data-only --no-owner --inserts -f "$d\public-data.sql"
Invoke-WebRequest 'https://codeload.github.com/alfaifi0509187654-gif/mushati-platform/zip/refs/heads/main' -OutFile "$d\platform-code-main.zip"
Compress-Archive "$d\*" "$d.zip" -Force; Remove-Item $d -Recurse -Force
Get-ChildItem $Root -Filter 'backup-*.zip' | Sort-Object Name -Descending | Select-Object -Skip $Keep | Remove-Item -Force
'@
$script = Join-Path $cfg 'run-backup.ps1'; Set-Content $script $run -Encoding UTF8
$act = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$script`" -Root `"$root`" -Cfg `"$cfg`" -Keep $Keep"
$trg = New-ScheduledTaskTrigger -Daily -At $Time
$set = New-ScheduledTaskSettingsSet -StartWhenAvailable -WakeToRun:$false
Register-ScheduledTask -TaskName 'Mushati-Daily-Backup' -Action $act -Trigger $trg -Settings $set -Force | Out-Null
Write-Host "تم. النسخة اليومية الساعة $Time في: $root (آخر $Keep نسخة). للتجربة الآن: Start-ScheduledTask Mushati-Daily-Backup"
