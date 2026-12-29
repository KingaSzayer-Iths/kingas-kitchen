& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'
    $node = Get-Command node.exe -CommandType Application -ErrorAction Stop
    $scriptPath = 'C:\projects\kingas-kitchen\tests\storage\verify-lifecycle-postgrest.mjs'
    if (-not (Test-Path -LiteralPath $scriptPath -PathType Leaf)) { throw 'Verifieringsskriptet saknas.' }

    $projectOrigin = (Read-Host 'Klistra in projektets publika Project URL').Trim().TrimEnd('/')
    $originHash = (Read-Host 'Klistra in origin_sha256 från SQL97').Trim().ToLowerInvariant()
    if ($projectOrigin -cnotmatch '^https://[a-z0-9]{20}\.supabase\.co$' -or $originHash -cnotmatch '^[0-9a-f]{64}$') {
        throw 'Projektadress eller fingeravtryck är ogiltigt.'
    }
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try { $actualHash = ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($projectOrigin)))).Replace('-', '').ToLowerInvariant() }
    finally { $sha.Dispose() }
    if ($actualHash -cne $originHash) { throw 'Projektadressen matchar inte SQL97. Inget API-anrop genomfört.' }
    Write-Host 'Projekt-origin matchar SQL97: OK'

    $secretInput = $null
    $secretPointer = [IntPtr]::Zero
    $plainKey = $null
    try {
        $secretInput = Read-Host 'Klistra in den moderna Secret key (sb_secret_) dolt' -AsSecureString
        $secretPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secretInput)
        $plainKey = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($secretPointer).Trim()
        if ($plainKey -cnotmatch '^sb_secret_[A-Za-z0-9_-]+$' -or $plainKey.Length -gt 8192) { throw 'Nyckelformatet är ogiltigt. Kopiera hela Secret key via Dashboard.' }
        # Nyckeln överförs endast via standardindata, aldrig som argument eller miljövariabel.
        $plainKey | & $node.Source $scriptPath $projectOrigin $originHash
        if ($LASTEXITCODE -ne 0) { throw 'PostgREST-kontrollen stoppades. Invänta granskning.' }
    }
    finally {
        $plainKey = $null
        if ($secretPointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($secretPointer) }
        if ($null -ne $secretInput) { $secretInput.Dispose() }
        Remove-Variable plainKey,secretInput,secretPointer -ErrorAction SilentlyContinue
        Write-Host 'Tillfällig nyckelhantering avvecklad.'
    }
}
