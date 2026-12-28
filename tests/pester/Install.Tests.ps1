# SPDX-License-Identifier: GPL-3.0-or-later

BeforeAll {
    $script:repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
    $script:installScript = Join-Path $repoRoot 'scripts\install.ps1'

    function New-InstallFixture {
        $root = Join-Path $TestDrive ([guid]::NewGuid().ToString('N'))
        $fixture = [pscustomobject]@{
            Root        = $root
            Startup     = Join-Path $root 'wps\startup'
            WordStartup = Join-Path $root 'Microsoft\Word\Startup'
            JsAddons    = Join-Path $root 'wps\jsaddons'
            Backup      = Join-Path $root 'backup'
            ArtifactDir = Join-Path $root 'release'
        }
        foreach ($directory in @($fixture.Startup, $fixture.WordStartup, $fixture.JsAddons, $fixture.Backup, $fixture.ArtifactDir)) {
            New-Item -ItemType Directory -Path $directory -Force | Out-Null
        }
        $artifact = Join-Path $fixture.ArtifactDir 'ZotWisp.dotm'
        [System.IO.File]::WriteAllText($artifact, 'fake dotm content v1')
        $hash = (Get-FileHash -LiteralPath $artifact -Algorithm SHA256).Hash.ToLowerInvariant()
        [System.IO.File]::WriteAllText(
            (Join-Path $fixture.ArtifactDir 'SHA256SUMS.txt'),
            "$hash  ZotWisp.dotm`n"
        )
        $fixture | Add-Member -NotePropertyName ArtifactPath -NotePropertyValue $artifact
        $fixture | Add-Member -NotePropertyName Hash -NotePropertyValue $hash
        return $fixture
    }

    function Get-InstallParams {
        param($Fixture, [hashtable]$Extra = @{})
        $parameters = @{
            ArtifactPath         = $Fixture.ArtifactPath
            StartupDirectory     = $Fixture.Startup
            WordStartupDirectory = $Fixture.WordStartup
            JsAddonsDirectory    = $Fixture.JsAddons
            BackupDirectory      = $Fixture.Backup
            SkipProcessCheck     = $true
        }
        foreach ($key in $Extra.Keys) {
            $parameters[$key] = $Extra[$key]
        }
        return $parameters
    }

    function Invoke-Install {
        param($Fixture, [hashtable]$Extra = @{})
        $parameters = Get-InstallParams -Fixture $Fixture -Extra $Extra
        & $script:installScript @parameters
    }
}

Describe 'install.ps1' {
    It 'installs ZotWisp.dotm, verifies its checksum, and prints next steps' {
        $fixture = New-InstallFixture
        $output = Invoke-Install -Fixture $fixture
        $target = Join-Path $fixture.Startup 'ZotWisp.dotm'
        Test-Path -LiteralPath $target | Should -BeTrue
        (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant() | Should -Be $fixture.Hash
        ($output -join "`n") | Should -Match 'Installed'
        ($output -join "`n") | Should -Match 'Zotero'
    }

    It 'is idempotent, replaces older content, preserves unrelated files, and cleans stale locks' {
        $fixture = New-InstallFixture
        $target = Join-Path $fixture.Startup 'ZotWisp.dotm'
        $unrelated = Join-Path $fixture.Startup 'OtherAddin.dotm'
        $lock = Join-Path $fixture.Startup '~$otwisp.dotm'
        [System.IO.File]::WriteAllText($target, 'old version')
        [System.IO.File]::WriteAllText($unrelated, 'keep me')
        [System.IO.File]::WriteAllText($lock, 'stale lock')

        Invoke-Install -Fixture $fixture | Out-Null

        (Get-Content -LiteralPath $target -Raw) | Should -Match 'fake dotm content v1'
        (Get-Content -LiteralPath $unrelated -Raw) | Should -Be 'keep me'
        Test-Path -LiteralPath $lock | Should -BeFalse
    }

    It 'accepts an uppercase checksum entry with a wildcard prefix' {
        $fixture = New-InstallFixture
        [System.IO.File]::WriteAllText(
            (Join-Path $fixture.ArtifactDir 'SHA256SUMS.txt'),
            ("{0} *ZotWisp.dotm`r`n" -f $fixture.Hash.ToUpperInvariant())
        )
        Invoke-Install -Fixture $fixture | Out-Null
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeTrue
    }

    It 'fails closed when the checksum does not match' {
        $fixture = New-InstallFixture
        [System.IO.File]::WriteAllText($fixture.ArtifactPath, 'tampered artifact')
        { Invoke-Install -Fixture $fixture } | Should -Throw -ExpectedMessage '*Checksum mismatch*'
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeFalse
    }

    It 'supports -ExpectedSha256 and rejects malformed or mismatched values' {
        $fixture = New-InstallFixture
        Invoke-Install -Fixture $fixture -Extra @{ ExpectedSha256 = $fixture.Hash.ToUpperInvariant() } | Out-Null
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeTrue

        $fixture2 = New-InstallFixture
        { Invoke-Install -Fixture $fixture2 -Extra @{ ExpectedSha256 = ('0' * 64) } } |
            Should -Throw -ExpectedMessage '*Checksum mismatch*'
        Test-Path -LiteralPath (Join-Path $fixture2.Startup 'ZotWisp.dotm') | Should -BeFalse

        $fixture3 = New-InstallFixture
        { Invoke-Install -Fixture $fixture3 -Extra @{ ExpectedSha256 = 'abc' } } |
            Should -Throw -ExpectedMessage '*64-character*'
    }

    It 'warns but proceeds when no checksum source is available' {
        $fixture = New-InstallFixture
        Remove-Item -LiteralPath (Join-Path $fixture.ArtifactDir 'SHA256SUMS.txt') -Force
        $warnings = $null
        $parameters = Get-InstallParams -Fixture $fixture
        & $script:installScript @parameters -WarningVariable warnings -WarningAction SilentlyContinue | Out-Null
        @($warnings).Count | Should -BeGreaterThan 0
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeTrue
    }

    It 'rejects a checksum file that lacks an entry for the artifact' {
        $fixture = New-InstallFixture
        [System.IO.File]::WriteAllText(
            (Join-Path $fixture.ArtifactDir 'SHA256SUMS.txt'),
            (('0' * 64) + "  OtherFile.dotm`n")
        )
        { Invoke-Install -Fixture $fixture } | Should -Throw -ExpectedMessage '*no entry*'
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeFalse
    }

    It 'fails for a missing artifact' {
        $fixture = New-InstallFixture
        { Invoke-Install -Fixture $fixture -Extra @{ ArtifactPath = (Join-Path $fixture.Root 'missing.dotm') } } |
            Should -Throw -ExpectedMessage '*Artifact not found*'
    }

    It 'blocks on a conflicting Microsoft Word Zotero.dotm and leaves it untouched' {
        $fixture = New-InstallFixture
        $wordTemplate = Join-Path $fixture.WordStartup 'Zotero.dotm'
        [System.IO.File]::WriteAllText($wordTemplate, 'word template')
        { Invoke-Install -Fixture $fixture } | Should -Throw -ExpectedMessage '*conflicts*'
        Test-Path -LiteralPath $wordTemplate | Should -BeTrue
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeFalse

        Invoke-Install -Fixture $fixture -Extra @{ MoveWordTemplate = $true } | Out-Null
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeTrue
        Test-Path -LiteralPath $wordTemplate | Should -BeFalse
        $backups = @(Get-ChildItem -LiteralPath $fixture.Backup -Filter 'Zotero.dotm.bak-*' -File)
        $backups.Count | Should -Be 1
        (Get-Content -LiteralPath $backups[0].FullName -Raw) | Should -Be 'word template'
    }

    It 'can proceed past the Word template conflict only with -IgnoreConflicts' {
        $fixture = New-InstallFixture
        $wordTemplate = Join-Path $fixture.WordStartup 'Zotero.dotm'
        [System.IO.File]::WriteAllText($wordTemplate, 'word template')
        Invoke-Install -Fixture $fixture -Extra @{ IgnoreConflicts = $true } -WarningAction SilentlyContinue | Out-Null
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeTrue
        Test-Path -LiteralPath $wordTemplate | Should -BeTrue
    }

    It 'detects legacy Zotero jsaddons by directory or publish.xml and never deletes them' {
        $fixture = New-InstallFixture
        $legacyDir = Join-Path $fixture.JsAddons 'Zotero-Jsa_1.0.0'
        New-Item -ItemType Directory -Path $legacyDir -Force | Out-Null
        $legacyFile = Join-Path $legacyDir 'manifest.json'
        [System.IO.File]::WriteAllText($legacyFile, '{}')
        { Invoke-Install -Fixture $fixture } | Should -Throw -ExpectedMessage '*jsaddons*'
        Test-Path -LiteralPath $legacyFile | Should -BeTrue
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeFalse

        Invoke-Install -Fixture $fixture -Extra @{ IgnoreConflicts = $true } | Out-Null
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeTrue
        Test-Path -LiteralPath $legacyFile | Should -BeTrue
    }

    It 'detects a publish.xml that references a Zotero add-in but allows unrelated add-ins' {
        $fixture = New-InstallFixture
        $publish = Join-Path $fixture.JsAddons 'publish.xml'
        [System.IO.File]::WriteAllText($publish, '<jsplugins><jsplugin name="Zotero-Jsa" url="file:///x"/></jsplugins>')
        { Invoke-Install -Fixture $fixture } | Should -Throw -ExpectedMessage '*jsaddons*'
        [System.IO.File]::WriteAllText($publish, '<jsplugins><jsplugin name="UnrelatedAddin" url="file:///y"/></jsplugins>')
        Invoke-Install -Fixture $fixture | Out-Null
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeTrue
    }

    It 'blocks on other Zotero startup templates and preserves them when ignored' {
        $fixture = New-InstallFixture
        $legacyTemplate = Join-Path $fixture.Startup 'OldZotero.dotm'
        [System.IO.File]::WriteAllText($legacyTemplate, 'legacy')
        { Invoke-Install -Fixture $fixture } | Should -Throw -ExpectedMessage '*startup templates*'
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeFalse

        Invoke-Install -Fixture $fixture -Extra @{ IgnoreConflicts = $true } | Out-Null
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeTrue
        Test-Path -LiteralPath $legacyTemplate | Should -BeTrue
    }

    It 'creates the startup directory when it does not exist' {
        $fixture = New-InstallFixture
        Remove-Item -LiteralPath $fixture.Startup -Recurse -Force
        Invoke-Install -Fixture $fixture | Out-Null
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeTrue
    }

    It 'verifies against an explicit -ChecksumFile path' {
        $fixture = New-InstallFixture
        $defaultChecksums = Join-Path $fixture.ArtifactDir 'SHA256SUMS.txt'
        $customChecksums = Join-Path $fixture.Root 'custom-checksums.txt'
        Move-Item -LiteralPath $defaultChecksums -Destination $customChecksums
        Invoke-Install -Fixture $fixture -Extra @{ ChecksumFile = $customChecksums } | Out-Null
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeTrue
    }

    It 'honours -WhatIf without copying or changing files' {
        $fixture = New-InstallFixture
        $unrelated = Join-Path $fixture.Startup 'Keep.dotm'
        [System.IO.File]::WriteAllText($unrelated, 'keep')
        Invoke-Install -Fixture $fixture -Extra @{ WhatIf = $true } | Out-Null
        Test-Path -LiteralPath (Join-Path $fixture.Startup 'ZotWisp.dotm') | Should -BeFalse
        Test-Path -LiteralPath $unrelated | Should -BeTrue
    }
}
