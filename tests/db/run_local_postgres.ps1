param([switch]$KeepTemp)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$pgConfigPath = (Get-Command pg_config.exe -ErrorAction SilentlyContinue).Source
if (-not $pgConfigPath) {
    $postgresRoots = Get-ChildItem 'C:\Program Files\PostgreSQL' -Directory -ErrorAction SilentlyContinue |
        Sort-Object Name -Descending
    foreach ($root in $postgresRoots) {
        $candidate = Join-Path $root.FullName 'bin\pg_config.exe'
        if (Test-Path -LiteralPath $candidate) { $pgConfigPath = $candidate; break }
    }
}
if (-not $pgConfigPath) { throw 'PostgreSQL pg_config.exe was not found. Install PostgreSQL locally, or run supabase test db.' }

$pgBin = (& $pgConfigPath --bindir).Trim()
$pgShare = (& $pgConfigPath --sharedir).Trim()
$initdb = Join-Path $pgBin 'initdb.exe'
$pgCtl = Join-Path $pgBin 'pg_ctl.exe'
$psql = Join-Path $pgBin 'psql.exe'
foreach ($required in @($initdb, $pgCtl, $psql)) {
    if (-not (Test-Path -LiteralPath $required)) { throw "Required PostgreSQL executable is missing: $required" }
}

$tempRoot = [System.IO.Path]::GetFullPath([System.IO.Path]::GetTempPath()).TrimEnd('\') + '\'
$clusterRoot = Join-Path $tempRoot ("ai-needs-survey-pgtest-" + [Guid]::NewGuid().ToString('N'))
$portProbe = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
$portProbe.Start()
$port = ([System.Net.IPEndPoint]$portProbe.LocalEndpoint).Port
$portProbe.Stop()
$started = $false
$cleanupSafe = $true

try {
    New-Item -ItemType Directory -Path $clusterRoot | Out-Null
    & $initdb --pgdata $clusterRoot --username postgres --auth=trust --encoding=UTF8 --locale=C
    if ($LASTEXITCODE -ne 0) { throw "initdb failed with exit code $LASTEXITCODE" }

    $logPath = Join-Path $clusterRoot 'postgres.log'
    & $pgCtl --pgdata $clusterRoot --options "-h 127.0.0.1 -p $port" --log $logPath start
    if ($LASTEXITCODE -ne 0) { throw "pg_ctl start failed. See $logPath" }
    $started = $true

    $bootstrap = @'
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable set search_path = ''
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;
'@
    $bootstrapPath = Join-Path $clusterRoot 'bootstrap.sql'
    [System.IO.File]::WriteAllText($bootstrapPath, $bootstrap, [System.Text.UTF8Encoding]::new($false))

    $psqlArgs = @('-X', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1', '-p', "$port", '-U', 'postgres', '-d', 'postgres')
    $foundationMigration = Join-Path $repoRoot 'supabase\migrations\202612070001_phase0_admin_settings.sql'
    $schemaFiles = @(
        $bootstrapPath,
        $foundationMigration,
        $foundationMigration,
        (Join-Path $repoRoot 'supabase\migrations\202612070002_domain_schema.sql'),
        (Join-Path $repoRoot 'supabase\migrations\202612080001_optional_interview_answers.sql'),
        (Join-Path $repoRoot 'supabase\seed.sql')
    )
    $schemaArgs = [System.Collections.Generic.List[string]]::new()
    foreach ($argument in $psqlArgs) { $schemaArgs.Add($argument) }
    $schemaArgs.Add('-q')
    foreach ($file in $schemaFiles) { $schemaArgs.Add('-f'); $schemaArgs.Add($file) }
    & $psql @schemaArgs
    if ($LASTEXITCODE -ne 0) { throw "Migration or Seed execution failed with exit code $LASTEXITCODE" }
    Write-Output 'Foundation migration applied twice successfully.'

    $testFiles = @(Get-ChildItem (Join-Path $repoRoot 'supabase\tests') -Filter '*.test.sql' | Sort-Object Name)
    $testArgs = [System.Collections.Generic.List[string]]::new()
    foreach ($argument in $psqlArgs) { $testArgs.Add($argument) }
    $testArgs.Add('-q')
    if (Test-Path -LiteralPath (Join-Path $pgShare 'extension\pgtap.control')) {
        & $psql @psqlArgs -c 'create extension pgtap'
        if ($LASTEXITCODE -ne 0) { throw 'Could not create pgTAP in the disposable test cluster' }
    } else {
        $testArgs.Add('-f')
        $testArgs.Add((Join-Path $PSScriptRoot 'pgtap_compat.sql'))
        Write-Output 'pgTAP is not installed; using the repository TAP compatibility assertions in this disposable database.'
    }
    foreach ($file in $testFiles) { $testArgs.Add('-f'); $testArgs.Add($file.FullName) }
    & $psql @testArgs
    if ($LASTEXITCODE -ne 0) { throw "PostgreSQL database assertions failed with exit code $LASTEXITCODE" }

    $seedCounts = & $psql @psqlArgs -Atc "select (select count(*) from public.ai_services), (select count(*) from public.ai_features), (select count(*) from public.ai_plans)"
    if ($LASTEXITCODE -ne 0) { throw 'Could not verify Seed row counts' }
    if ($seedCounts.Trim() -ne '35|41|35') { throw "Unexpected Seed counts (services|features|plans): $seedCounts" }
    Write-Output "Seed counts (services|features|plans): $($seedCounts.Trim())"
    $logoCount = & $psql @psqlArgs -Atc "select count(*) from public.ai_services where logo_url like '/logos/%'"
    if ($LASTEXITCODE -ne 0) { throw 'Could not verify seeded local logo count' }
    if ($logoCount.Trim() -ne '29') { throw "Unexpected local logo count (expected 29): $logoCount" }
    Write-Output "Seeded same-origin local service logos: $($logoCount.Trim())/35"
    & $psql @psqlArgs -q -c "update public.ai_services set logo_url = '/logos/owner-custom.svg' where slug = 'chatgpt'"
    if ($LASTEXITCODE -ne 0) { throw 'Could not set a temporary administrator logo URL' }
    & $psql @psqlArgs -q -f (Join-Path $repoRoot 'supabase\seed.sql')
    if ($LASTEXITCODE -ne 0) { throw 'Could not verify idempotent Seed behavior' }
    $preservedLogo = & $psql @psqlArgs -Atc "select logo_url from public.ai_services where slug = 'chatgpt'"
    if ($LASTEXITCODE -ne 0) { throw 'Could not verify administrator logo URL preservation' }
    if ($preservedLogo.Trim() -ne '/logos/owner-custom.svg') { throw "Seed overwrote an administrator logo URL: $preservedLogo" }
    Write-Output 'Seed rerun preserves an administrator-supplied logo URL.'
} finally {
    if ($started) {
        & $pgCtl --pgdata $clusterRoot --mode fast stop
        if ($LASTEXITCODE -ne 0) {
            $cleanupSafe = $false
            Write-Warning "Could not stop the temporary PostgreSQL cluster at $clusterRoot"
        }
    }
    if (-not $KeepTemp -and $cleanupSafe -and (Test-Path -LiteralPath $clusterRoot)) {
        $resolvedTarget = [System.IO.Path]::GetFullPath($clusterRoot)
        if ($resolvedTarget.StartsWith($tempRoot, [System.StringComparison]::OrdinalIgnoreCase) -and
            (Split-Path -Leaf $resolvedTarget).StartsWith('ai-needs-survey-pgtest-', [System.StringComparison]::Ordinal)) {
            Remove-Item -LiteralPath $resolvedTarget -Recurse -Force
        } else {
            Write-Warning "Skipped cleanup because the resolved path was outside the generated temporary directory: $resolvedTarget"
        }
    } elseif ($KeepTemp -or -not $cleanupSafe) {
        Write-Output "Temporary PostgreSQL files retained at $clusterRoot"
    }
}
