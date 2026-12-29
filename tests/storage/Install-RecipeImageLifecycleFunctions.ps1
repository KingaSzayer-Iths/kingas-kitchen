& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'
    $projectFolder = 'C:\projects\kingas-kitchen'
    $packageFolder = 'C:\Users\kinga\AppData\Local\Temp\kingas-3d4-package-77jvcK'
    $scriptPath = Join-Path $projectFolder 'tests\storage\deploy-lifecycle-functions.mjs'
    $node = Get-Command node.exe -CommandType Application -ErrorAction Stop

    Push-Location -LiteralPath $projectFolder
    $secretInput = $null
    $secretPointer = [IntPtr]::Zero
    $plainToken = $null
    try {
        & $node.Source $scriptPath $packageFolder '--verify-only'
        if ($LASTEXITCODE -ne 0) { throw 'Det verifierade installationspaketet avviker.' }
        $projectOrigin = (Read-Host 'Klistra in projektets publika Project URL').Trim().TrimEnd('/')
        $originHash = (Read-Host 'Klistra in origin_sha256 från SQL97').Trim().ToLowerInvariant()
        if ($projectOrigin -cnotmatch '^https://[a-z0-9]{20}\.supabase\.co$' -or $originHash -cnotmatch '^[0-9a-f]{64}$') { throw 'Ogiltig projektadress eller fingeravtryck.' }
        $sha = [System.Security.Cryptography.SHA256]::Create()
        try { $actualHash = ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($projectOrigin)))).Replace('-', '').ToLowerInvariant() }
        finally { $sha.Dispose() }
        if ($actualHash -cne $originHash) { throw 'Projektadressen matchar inte SQL97.' }
        Write-Host 'Projekt-origin matchar SQL97: OK'
        if ((Read-Host 'Efter separat godkännande, skriv INSTALLERA 3D.4') -cne 'INSTALLERA 3D.4') { throw 'Installation avbruten före API-anrop.' }
        $secretInput = Read-Host 'Klistra in tillfällig PAT dolt' -AsSecureString
        $secretPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secretInput)
        $plainToken = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($secretPointer).Trim()
        if ($plainToken -cnotmatch '^sbp_[A-Za-z0-9_-]+$' -or $plainToken.Length -gt 8192) { throw 'PAT-formatet är ogiltigt.' }
        # PAT skickas till Node via standardindata och används endast i de avgränsade anropen.
        $plainToken | & $node.Source $scriptPath $packageFolder $projectOrigin $originHash '--approved-installation'
        if ($LASTEXITCODE -ne 0) { throw 'Installationen stoppades. Invänta separat granskning.' }
    }
    finally {
        $plainToken = $null
        if ($secretPointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($secretPointer) }
        if ($null -ne $secretInput) { $secretInput.Dispose() }
        Remove-Variable plainToken,secretInput,secretPointer -ErrorAction SilentlyContinue
        Pop-Location
        Write-Host 'Tillfällig PAT-hantering avvecklad.'
    }
}
