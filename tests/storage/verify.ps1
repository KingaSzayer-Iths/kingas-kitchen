param([Parameter(Mandatory=$true)][string]$testRoot,[string]$testFilesRoot = $PSScriptRoot)
$ErrorActionPreference = 'Stop'
$dockerExe = 'C:\Program Files\Docker\Docker\resources\bin\docker.exe'
$label = Split-Path -Leaf $testRoot
if ($label -notmatch '^kingas-storage-test-3d1-[0-9a-f]{12}$') { throw 'Invalid temporary test directory name' }
$testEnv = Get-Content -LiteralPath (Join-Path $testRoot 'environment.json') -Raw | ConvertFrom-Json
if ($testEnv.label -cne $label) { throw 'Test environment identity differs' }

function Invoke-CheckedDocker([string[]]$Arguments) {
    $result = & $dockerExe @Arguments
    if ($LASTEXITCODE -ne 0) { throw ('Docker command failed: ' + $Arguments[0]) }
    $result
}

# Verifiera isoleringen innan de syntetiska skrivoperationerna börjar.
$network = (Invoke-CheckedDocker @('network','inspect',$testEnv.network)) | Out-String | ConvertFrom-Json
$expectedMembers = @($testEnv.db,$testEnv.auth,$testEnv.storage | Sort-Object)
if (-not $network.Internal -or $network.Name -cne ($label + '-net') -or (Compare-Object @($network.Containers.PSObject.Properties.Name | Sort-Object) $expectedMembers)) { throw 'Network isolation failed' }
foreach ($containerId in $expectedMembers) {
    $settings = (Invoke-CheckedDocker @('inspect',$containerId)) | Out-String | ConvertFrom-Json
    if ($settings.Id -cne $containerId -or -not $settings.State.Running -or $settings.Config.Labels.'kingas.storage.test' -cne $label -or $settings.HostConfig.Privileged -or $settings.HostConfig.PublishAllPorts -or @($settings.NetworkSettings.Networks.PSObject.Properties).Count -ne 1 -or $settings.HostConfig.NetworkMode -cne $network.Name -or (Invoke-CheckedDocker @('inspect',$containerId,'--format','{{json .HostConfig.PortBindings}}')) -cnotin @('{}','null') -or (Invoke-CheckedDocker @('inspect',$containerId,'--format','{{json .HostConfig.Binds}}')) -cnotin @('[]','null')) { throw 'Container isolation failed' }
}
Write-Output 'Internal network and no published ports: OK'

$preSql = "SELECT c.relrowsecurity::text || ':' || (SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND tablename='objects')::text FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='storage' AND c.relname='objects';"
Invoke-CheckedDocker @('cp',(Join-Path $testFilesRoot 'storage-test.cjs'),($testEnv.storage + ':/tmp/kingas-storage-test.cjs'))
Invoke-CheckedDocker @('cp',(Join-Path $testFilesRoot 'test.jpg'),($testEnv.storage + ':/tmp/kingas-storage-test.jpg'))
$setupOutput = @(Invoke-CheckedDocker @('exec',$testEnv.storage,'node','/tmp/kingas-storage-test.cjs','setup'))
$adminLine = @($setupOutput | Where-Object { $_ -match '^TEST_ADMIN_ID=[0-9a-f-]{36}$' })
if ($adminLine.Count -ne 1 -or $setupOutput -cnotcontains 'SYNTHETIC_AUTH_AND_BUCKET_OK') { throw 'Synthetic identity or bucket setup not verified' }
$testAdminId = $adminLine[0].Substring(14)
if ($testAdminId -notmatch '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') { throw 'Invalid synthetic ID' }
$pre = @(Invoke-CheckedDocker @('exec',$testEnv.db,'psql','-X','-U','supabase_admin','-d','postgres','-v','ON_ERROR_STOP=1','-Atc',$preSql))
if ($pre.Count -ne 1 -or $pre[0] -cne 'true:0') { throw 'Unexpected Storage RLS baseline' }
Get-Content -LiteralPath (Join-Path $testFilesRoot 'test-policies.sql') -Raw -Encoding UTF8 | & $dockerExe exec -i $testEnv.db psql -X -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -v "test_admin_id=$testAdminId"
if ($LASTEXITCODE -ne 0) { throw 'Policy setup failed' }
$policyCheck = "SELECT cmd || ':' || array_to_string(roles, ',') FROM pg_policies WHERE schemaname='storage' AND tablename='objects' ORDER BY cmd;"
$actual = @(Invoke-CheckedDocker @('exec',$testEnv.db,'psql','-X','-U','supabase_admin','-d','postgres','-v','ON_ERROR_STOP=1','-Atc',$policyCheck))
if (Compare-Object @('INSERT:authenticated','SELECT:authenticated') $actual) { throw 'Policy list mismatch' }
Write-Output 'KINGAS_STORAGE_POLICY_SETUP_OK'

# Spara även delresultat om en framtida regression gör att testprocessen misslyckas.
& $dockerExe exec $testEnv.storage node /tmp/kingas-storage-test.cjs verify | Tee-Object -FilePath (Join-Path $testRoot 'test-results.txt')
$testExit = $LASTEXITCODE
if ($testExit -ne 0) { throw 'Storage test failed; preserve environment for review' }
