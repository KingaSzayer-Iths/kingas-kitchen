param([string]$testRoot,[switch]$ResumeDatabase)
$ErrorActionPreference = 'Stop'
$dockerExe = 'C:\Program Files\Docker\Docker\resources\bin\docker.exe'
$runLabel = (Split-Path -Leaf $testRoot)
if ($runLabel -notmatch '^kingas-storage-test-3d1-[0-9a-f]{12}$') { throw 'Invalid temporary test directory name' }
$testNetwork = $runLabel + '-net'
$baseline = Get-Content -LiteralPath (Join-Path $testRoot 'baseline.json') -Raw | ConvertFrom-Json

function Invoke-DockerChecked {
    param([string[]]$Arguments)
    $result = & $dockerExe @Arguments
    if ($LASTEXITCODE -ne 0) { throw ('Docker command failed: ' + $Arguments[0]) }
    $result
}
function Get-TestImage([string]$Tag) {
    $raw = Invoke-DockerChecked @('image','inspect',$Tag,'--format','{{.Id}} {{.Os}} {{.Architecture}}')
    if ($raw -notmatch '^(sha256:[0-9a-f]{64}) linux amd64$') { throw 'Unexpected image identity or architecture' }
    $Matches[1]
}
function Register-Resource([string]$Kind,[string]$Name,[string]$Identity) {
    [ordered]@{kind=$Kind;name=$Name;id=$Identity} | ConvertTo-Json -Compress | Add-Content -LiteralPath (Join-Path $testRoot 'resources.jsonl') -Encoding UTF8
}
function Assert-Isolated([string]$ContainerId) {
    $inspection = (Invoke-DockerChecked @('inspect',$ContainerId)) | Out-String | ConvertFrom-Json
    if ($inspection.Id -cne $ContainerId -or $inspection.Config.Labels.'kingas.storage.test' -cne $runLabel -or $inspection.HostConfig.NetworkMode -cne $testNetwork -or $inspection.HostConfig.PublishAllPorts -or $inspection.HostConfig.Privileged -or @($inspection.NetworkSettings.Networks.PSObject.Properties).Count -ne 1 -or $inspection.NetworkSettings.Networks.PSObject.Properties.Name -cne $testNetwork) { throw 'Container isolation check failed' }
    $ports = Invoke-DockerChecked @('inspect',$ContainerId,'--format','{{json .HostConfig.PortBindings}}')
    if ($ports -cnotin @('{}','null')) { throw 'Unexpected published ports' }
    $binds = Invoke-DockerChecked @('inspect',$ContainerId,'--format','{{json .HostConfig.Binds}}')
    if ($binds -cnotin @('[]','null')) { throw 'Unexpected host bind mount' }
    if (@($inspection.Mounts | Where-Object { $_ -and $_.Type -ne 'volume' }).Count -ne 0) { throw 'Unexpected mount type' }
    $inspection
}
function New-TestContainer([string]$Name,[string[]]$Arguments) {
    $containerId = Invoke-DockerChecked (@('create','--pull=never','--name',$Name,'--label',('kingas.storage.test=' + $runLabel),'--network',$testNetwork,'--restart=no','--security-opt','no-new-privileges') + $Arguments)
    if ($containerId -notmatch '^[0-9a-f]{64}$') { throw 'Unexpected container ID' }
    Register-Resource 'container' $Name $containerId
    $inspection = Assert-Isolated $containerId
    foreach ($mount in @($inspection.Mounts | Where-Object { $_ })) {
        if ($mount.Name -in $baseline.volumes) { throw 'Existing Docker volume unexpectedly attached' }
        Register-Resource 'volume' $mount.Name $mount.Name
    }
    $null = Invoke-DockerChecked @('start',$containerId)
    $null = Assert-Isolated $containerId
    Write-Host "$Name isolated and started"
    $containerId
}
$dbImage = Get-TestImage 'supabase/postgres:17.6.1.136'
$authImage = Get-TestImage 'supabase/gotrue:v2.200.0'
$storageImage = Get-TestImage 'supabase/storage-api:v1.112.8'
if ($ResumeDatabase) {
    $records = @(Get-Content -LiteralPath (Join-Path $testRoot 'resources.jsonl') -Encoding UTF8 | ForEach-Object { $_ | ConvertFrom-Json })
    $networkRecord = @($records | Where-Object { $_.kind -eq 'network' -and $_.name -ceq $testNetwork })
    $dbRecord = @($records | Where-Object { $_.kind -eq 'container' -and $_.name -ceq ($runLabel + '-db') })
    if ($networkRecord.Count -ne 1 -or $dbRecord.Count -ne 1 -or @($records | Where-Object { $_.kind -eq 'container' }).Count -ne 1) { throw 'Unexpected prior resource inventory' }
    $networkId = $networkRecord[0].id
    $dbId = $dbRecord[0].id
    $inspection = Assert-Isolated $dbId
    if (-not $inspection.State.Running -or $inspection.Image -cne $dbImage) { throw 'Prior test database identity changed' }
    $testDbPassword = Invoke-DockerChecked @('exec',$dbId,'printenv','POSTGRES_PASSWORD')
    if ($testDbPassword -notmatch '^[0-9a-f]{64}$') { throw 'Unexpected synthetic password format' }
} else {
    if (@(Invoke-DockerChecked @('network','ls','--format','{{.Name}}')) -contains $testNetwork) { throw 'Test network name already exists' }
    if (@(Invoke-DockerChecked @('ps','-a','--format','{{.Names}}') | Where-Object { $_.StartsWith($runLabel) }).Count -ne 0) { throw 'Test container name already exists' }
    $networkId = Invoke-DockerChecked @('network','create','--internal','--driver','bridge','--label',('kingas.storage.test=' + $runLabel),$testNetwork)
    Register-Resource 'network' $testNetwork $networkId
    $testDbPassword = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
}
$network = (Invoke-DockerChecked @('network','inspect',$networkId)) | Out-String | ConvertFrom-Json
if (-not $network.Internal -or $network.Name -cne $testNetwork -or $network.Id -cne $networkId) { throw 'Unexpected network configuration' }
if ($ResumeDatabase) { if (@($network.Containers.PSObject.Properties.Name).Count -ne 1 -or $network.Containers.PSObject.Properties.Name -cne $dbId) { throw 'Unexpected prior network membership' } }
else { if (@($network.Containers.PSObject.Properties).Count -ne 0) { throw 'Unexpected network members' } }

$testJwtSecret = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
function New-TestJwt([string]$Role) {
    function Encode-Part([byte[]]$InputBytes) { [Convert]::ToBase64String($InputBytes).TrimEnd('=').Replace('+','-').Replace('/','_') }
    $header = Encode-Part ([Text.Encoding]::UTF8.GetBytes('{"alg":"HS256","typ":"JWT"}'))
    $claims = @{role=$Role;iss='supabase';iat=[DateTimeOffset]::UtcNow.ToUnixTimeSeconds();exp=[DateTimeOffset]::UtcNow.AddDays(2).ToUnixTimeSeconds()} | ConvertTo-Json -Compress
    $payload = Encode-Part ([Text.Encoding]::UTF8.GetBytes($claims))
    $hmac = New-Object System.Security.Cryptography.HMACSHA256
    try { $hmac.Key = [Text.Encoding]::UTF8.GetBytes($testJwtSecret); $signature = Encode-Part ($hmac.ComputeHash([Text.Encoding]::UTF8.GetBytes("$header.$payload"))); "$header.$payload.$signature" } finally { $hmac.Dispose() }
}
$anonToken = New-TestJwt 'anon'
$serviceToken = New-TestJwt 'service_role'
if (-not $ResumeDatabase) { $dbId = New-TestContainer ($runLabel + '-db') @('--network-alias','db','--memory','1536m','--shm-size','256m','-e',('POSTGRES_PASSWORD=' + $testDbPassword),'-e','POSTGRES_DB=postgres','-e','JWT_EXP=3600',$dbImage) }
$ready = $false
for ($attempt=0; $attempt -lt 90; $attempt++) {
    & $dockerExe exec $dbId pg_isready -U postgres -h 127.0.0.1 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { $ready=$true; break }
    Start-Sleep -Seconds 2
}
if (-not $ready) { throw 'Database not ready' }
$roleSql = "ALTER ROLE supabase_auth_admin WITH PASSWORD '$testDbPassword'; ALTER ROLE supabase_storage_admin WITH PASSWORD '$testDbPassword';"
$roleSql | & $dockerExe exec -i $dbId psql -X -U supabase_admin -d postgres -v ON_ERROR_STOP=1
if ($LASTEXITCODE -ne 0) { throw 'Synthetic service roles were not configured' }
$authId = New-TestContainer ($runLabel + '-auth') @('--network-alias','auth','--memory','512m','-e','GOTRUE_API_HOST=0.0.0.0','-e','GOTRUE_API_PORT=9999','-e','API_EXTERNAL_URL=http://auth:9999','-e','GOTRUE_DB_DRIVER=postgres','-e',("GOTRUE_DB_DATABASE_URL=postgres://supabase_auth_admin:${testDbPassword}@db:5432/postgres"),'-e','GOTRUE_SITE_URL=http://auth:9999','-e','GOTRUE_DISABLE_SIGNUP=false','-e','GOTRUE_EXTERNAL_EMAIL_ENABLED=true','-e','GOTRUE_MAILER_AUTOCONFIRM=true','-e','GOTRUE_JWT_ADMIN_ROLES=service_role','-e','GOTRUE_JWT_AUD=authenticated','-e','GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated','-e','GOTRUE_JWT_EXP=3600','-e',('GOTRUE_JWT_SECRET=' + $testJwtSecret),$authImage)
$storageId = New-TestContainer ($runLabel + '-storage') @('--network-alias','storage','--memory','1280m','-e',('ANON_KEY=' + $anonToken),'-e',('SERVICE_KEY=' + $serviceToken),'-e',('AUTH_JWT_SECRET=' + $testJwtSecret),'-e',("DATABASE_URL=postgres://supabase_storage_admin:${testDbPassword}@db:5432/postgres"),'-e','STORAGE_PUBLIC_URL=http://storage:5000','-e','FILE_SIZE_LIMIT=52428800','-e','STORAGE_BACKEND=file','-e','GLOBAL_S3_BUCKET=stub','-e','FILE_STORAGE_BACKEND_PATH=/var/lib/storage','-e','TENANT_ID=stub','-e','REGION=local','-e','ENABLE_IMAGE_TRANSFORMATION=false',$storageImage)
$network = (Invoke-DockerChecked @('network','inspect',$networkId)) | Out-String | ConvertFrom-Json
$members = @($network.Containers.PSObject.Properties.Name | Sort-Object)
$expected = @($dbId,$authId,$storageId | Sort-Object)
if (-not $network.Internal -or (Compare-Object $members $expected)) { throw 'Unexpected network membership' }
foreach ($containerId in $expected) { $null = Assert-Isolated $containerId }
[ordered]@{db=$dbId;auth=$authId;storage=$storageId;network=$networkId;label=$runLabel} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $testRoot 'environment.json') -Encoding UTF8
Write-Host 'KINGAS_STORAGE_INTERNAL_NETWORK_OK'
