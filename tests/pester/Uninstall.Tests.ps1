# SPDX-License-Identifier: GPL-3.0-or-later

BeforeAll {
    $script:repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
    $script:uninstallScript = Join-Path $repoRoot 'scripts\uninstall.ps1'

    function New-UninstallFixture {
        $root = Join-Path $TestDrive ([guid]::NewGuid().ToString('N'))
        $startup = Join-Path $root 'wps\startup'
        New-Item -ItemType Directory -Path $startup -Force | Out-Null
        return [pscustomobject]@{
            Root    = $root
            Startup = $startup
        }
    }
}

Describe 'uninstall.ps1' {
    It 'removes ZotWisp.dotm and stale locks while preserving other files and directories' {
        $fixture = New-UninstallFixture
        $target = Join-Path $fixture.Startup 'ZotWisp.dotm'
        $otherTemplate = Join-Path $fixture.Startup 'OtherAddin.dotm'
        $lock = Join-Path $fixture.Startup '~$otwisp.dotm'
        $otherLock = Join-Path $fixture.Startup '~$other.dotm'
        $nested = Join-Path $fixture.Startup 'nested\keep.txt'
        New-Item -ItemType Directory -Path (Split-Path -Parent $nested) -Force | Out-Null
        [System.IO.File]::WriteAllText($target, 'template')
        [System.IO.File]::WriteAllText($otherTemplate, 'keep')
        [System.IO.File]::WriteAllText($lock, 'lock')
        [System.IO.File]::WriteAllText($otherLock, 'lock')
        [System.IO.File]::WriteAllText($nested, 'keep')

        $output = & $script:uninstallScript -StartupDirectory $fixture.Startup -SkipProcessCheck

        Test-Path -LiteralPath $target | Should -BeFalse
        Test-Path -LiteralPath $lock | Should -BeFalse
        Test-Path -LiteralPath $otherLock | Should -BeFalse
        Test-Path -LiteralPath $otherTemplate | Should -BeTrue
        Test-Path -LiteralPath $nested | Should -BeTrue
        ($output -join "`n") | Should -Match 'Removed'
    }

    It 'reports when ZotWisp is not installed and does not fail' {
        $fixture = New-UninstallFixture
        $output = & $script:uninstallScript -StartupDirectory $fixture.Startup -SkipProcessCheck
        ($output -join "`n") | Should -Match 'not installed'
    }

    It 'reports when the startup directory does not exist' {
        $fixture = New-UninstallFixture
        $missing = Join-Path $fixture.Root 'does\not\exist'
        $output = & $script:uninstallScript -StartupDirectory $missing -SkipProcessCheck
        ($output -join "`n") | Should -Match 'does not exist'
    }

    It 'cleans stale lock files even when ZotWisp.dotm is absent' {
        $fixture = New-UninstallFixture
        $lock = Join-Path $fixture.Startup '~$otwisp.dotm'
        [System.IO.File]::WriteAllText($lock, 'lock')
        $output = & $script:uninstallScript -StartupDirectory $fixture.Startup -SkipProcessCheck
        Test-Path -LiteralPath $lock | Should -BeFalse
        ($output -join "`n") | Should -Match 'Removed stale lock file'
    }

    It 'honours -WhatIf and keeps the template' {
        $fixture = New-UninstallFixture
        $target = Join-Path $fixture.Startup 'ZotWisp.dotm'
        [System.IO.File]::WriteAllText($target, 'template')
        & $script:uninstallScript -StartupDirectory $fixture.Startup -SkipProcessCheck -WhatIf | Out-Null
        Test-Path -LiteralPath $target | Should -BeTrue
    }
}
