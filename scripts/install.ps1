[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
param(
    [string]$ArtifactPath = '',
    [string]$StartupDirectory = '',
    [string]$WordStartupDirectory = '',
    [string]$JsAddonsDirectory = '',
    [string]$BackupDirectory = '',
    [string]$ExpectedSha256 = '',
    [string]$ChecksumFile = '',
    [switch]$MoveWordTemplate,
    [switch]$IgnoreConflicts,
    [switch]$SkipProcessCheck
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Write-Info {
    param([string]$Message)
    Write-Output $Message
}

function Get-ChecksumEntry {
    param(
        [string]$Path,
        [string]$FileName
    )
    $lines = Get-Content -LiteralPath $Path -ErrorAction Stop
    foreach ($line in $lines) {
        if ($line -match '^\s*([0-9a-fA-F]{64})\s+\*?(.+?)\s*$') {
            $hash = $Matches[1].ToLowerInvariant()
            $name = $Matches[2].Trim()
            $leaf = [System.IO.Path]::GetFileName($name.Replace('/', '\'))
            if ($leaf -ieq $FileName) {
                return $hash
            }
        }
    }
    return $null
}

# Resolve the artifact to install.
if ([string]::IsNullOrWhiteSpace($ArtifactPath)) {
    $releaseCandidate = Join-Path $PSScriptRoot 'ZotWisp.dotm'
    $repoCandidate = Join-Path (Split-Path -Parent $PSScriptRoot) 'dist\ZotWisp.dotm'
    if (Test-Path -LiteralPath $releaseCandidate -PathType Leaf) {
        $ArtifactPath = $releaseCandidate
    }
    elseif (Test-Path -LiteralPath $repoCandidate -PathType Leaf) {
        $ArtifactPath = $repoCandidate
    }
    else {
        throw 'ZotWisp.dotm was not found. Pass -ArtifactPath or run "npm run build" first. / 未找到 ZotWisp.dotm，请使用 -ArtifactPath 指定路径或先运行 npm run build。'
    }
}
$ArtifactPath = [System.IO.Path]::GetFullPath($ArtifactPath)
if (-not (Test-Path -LiteralPath $ArtifactPath -PathType Leaf)) {
    throw "Artifact not found: $ArtifactPath / 未找到安装包：$ArtifactPath"
}
if ([string]::IsNullOrWhiteSpace($StartupDirectory)) {
    $StartupDirectory = Join-Path $env:APPDATA 'kingsoft\wps\startup'
}
if ([string]::IsNullOrWhiteSpace($WordStartupDirectory)) {
    $WordStartupDirectory = Join-Path $env:APPDATA 'Microsoft\Word\Startup'
}
if ([string]::IsNullOrWhiteSpace($JsAddonsDirectory)) {
    $JsAddonsDirectory = Join-Path $env:APPDATA 'kingsoft\wps\jsaddons'
}
if ([string]::IsNullOrWhiteSpace($BackupDirectory)) {
    $BackupDirectory = Join-Path $env:APPDATA 'ZotWisp\Backup'
}
$ArtifactPath = [System.IO.Path]::GetFullPath($ArtifactPath)
$StartupDirectory = [System.IO.Path]::GetFullPath($StartupDirectory)
$WordStartupDirectory = [System.IO.Path]::GetFullPath($WordStartupDirectory)
$JsAddonsDirectory = [System.IO.Path]::GetFullPath($JsAddonsDirectory)
$BackupDirectory = [System.IO.Path]::GetFullPath($BackupDirectory)
$targetPath = Join-Path $StartupDirectory 'ZotWisp.dotm'
$artifactFileName = [System.IO.Path]::GetFileName($ArtifactPath)

Write-Info "ZotWisp installer / ZotWisp 安装程序"
Write-Info "Artifact / 安装包: $ArtifactPath"

# Verify the artifact hash when a checksum is supplied or discoverable.
$expectedHash = $null
if (-not [string]::IsNullOrWhiteSpace($ExpectedSha256)) {
    $candidate = $ExpectedSha256.Trim().ToLowerInvariant()
    if ($candidate -notmatch '^[0-9a-f]{64}$') {
        throw '-ExpectedSha256 must be a 64-character hexadecimal SHA-256 hash. / -ExpectedSha256 必须是 64 位十六进制 SHA-256 值。'
    }
    $expectedHash = $candidate
}
else {
    $checksumCandidates = @()
    if (-not [string]::IsNullOrWhiteSpace($ChecksumFile)) {
        $checksumCandidates += [System.IO.Path]::GetFullPath($ChecksumFile)
    }
    else {
        $checksumCandidates += (Join-Path (Split-Path -Parent $ArtifactPath) 'SHA256SUMS.txt')
        $checksumCandidates += (Join-Path $PSScriptRoot 'SHA256SUMS.txt')
    }
    $checksumSource = $null
    foreach ($candidate in $checksumCandidates) {
        if (Test-Path -LiteralPath $candidate -PathType Leaf) {
            $checksumSource = $candidate
            break
        }
    }
    if ($null -ne $checksumSource) {
        $expectedHash = Get-ChecksumEntry -Path $checksumSource -FileName $artifactFileName
        if ($null -eq $expectedHash) {
            throw "Checksum file $checksumSource has no entry for $artifactFileName. / 校验文件 $checksumSource 中没有 $artifactFileName 的记录。"
        }
    }
    else {
        Write-Warning 'No SHA256SUMS.txt or -ExpectedSha256 supplied; skipping artifact checksum verification. / 未提供 SHA256SUMS.txt 或 -ExpectedSha256，跳过安装包哈希校验。'
    }
}
$actualHash = (Get-FileHash -LiteralPath $ArtifactPath -Algorithm SHA256).Hash.ToLowerInvariant()
if ($null -ne $expectedHash -and $actualHash -ne $expectedHash) {
    throw "Checksum mismatch for $ArtifactPath. Expected $expectedHash but found $actualHash. / 安装包哈希不匹配：期望 $expectedHash，实际 $actualHash。"
}
if ($null -ne $expectedHash) {
    Write-Info "Checksum verified / 哈希校验通过: $actualHash"
}

# Refuse to modify startup while a visible WPS Writer window is open.
if (-not $SkipProcessCheck) {
    $runningWps = @(Get-Process -Name wps -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 })
    if ($runningWps.Count -gt 0) {
        throw 'WPS Office is running. Close all WPS Writer windows, then run this installer again. / WPS 正在运行，请先关闭所有 WPS 文字窗口后重试。'
    }
}

# Detect conflicting templates and legacy Zotero add-ins without deleting them by default.
$conflicts = New-Object System.Collections.Generic.List[string]
$wordTemplatePath = Join-Path $WordStartupDirectory 'Zotero.dotm'
$hasWordTemplate = Test-Path -LiteralPath $wordTemplatePath -PathType Leaf
if ($hasWordTemplate -and -not $MoveWordTemplate -and -not $IgnoreConflicts) {
    $conflicts.Add("Microsoft Word Zotero template found: $wordTemplatePath. It conflicts with ZotWisp in WPS. Re-run with -MoveWordTemplate to back it up, or remove it manually. / 发现 Microsoft Word 版 Zotero.dotm，会与 ZotWisp 冲突。请使用 -MoveWordTemplate 备份移走，或手动移除。")
}

$hasJsAddonsConflict = $false
if (Test-Path -LiteralPath $JsAddonsDirectory -PathType Container) {
    $zoteroEntries = @(Get-ChildItem -LiteralPath $JsAddonsDirectory -Force -ErrorAction SilentlyContinue | Where-Object { $_.Name -match 'zotero' })
    if ($zoteroEntries.Count -gt 0) {
        $hasJsAddonsConflict = $true
    }
    $publishPath = Join-Path $JsAddonsDirectory 'publish.xml'
    if (Test-Path -LiteralPath $publishPath -PathType Leaf) {
        $publishText = Get-Content -LiteralPath $publishPath -Raw -ErrorAction SilentlyContinue
        if ($null -ne $publishText -and $publishText -match 'zotero') {
            $hasJsAddonsConflict = $true
        }
    }
}
if ($hasJsAddonsConflict -and -not $IgnoreConflicts) {
    $conflicts.Add("Legacy Zotero JSA add-in data found in $JsAddonsDirectory (jsaddons). Uninstall the old add-in first; ZotWisp never modifies jsaddons automatically. / 在 jsaddons 中发现旧版 Zotero JSA 加载项数据，请先卸载旧加载项；ZotWisp 不会自动修改 jsaddons。")
}

$legacyStartupTemplates = @()
if (Test-Path -LiteralPath $StartupDirectory -PathType Container) {
    $legacyStartupTemplates = @(Get-ChildItem -LiteralPath $StartupDirectory -Filter '*.dotm' -File -Force -ErrorAction SilentlyContinue | Where-Object {
            $_.Name -notmatch '^~\$' -and $_.Name -ine 'ZotWisp.dotm' -and $_.Name -match 'zotero'
        })
}
if ($legacyStartupTemplates.Count -gt 0 -and -not $IgnoreConflicts) {
    $names = ($legacyStartupTemplates | ForEach-Object { $_.Name }) -join ', '
    $conflicts.Add("Other Zotero startup templates found in ${StartupDirectory}: $names. Remove them manually before installing ZotWisp. / 启动目录中存在其他 Zotero 模板：$names，请先手动移除。")
}

if ($conflicts.Count -gt 0) {
    $detail = ($conflicts | ForEach-Object { " - $_" }) -join [Environment]::NewLine
    throw ("Installation blocked by conflicts / 存在冲突，已中止安装：" + [Environment]::NewLine + $detail)
}

# Warn when WPS previously disabled this exact startup path after a crash.
$disabledKey = 'HKCU:\Software\Kingsoft\Office\6.0\wps\DisabledTemplatesAndWlls'
if (Test-Path -LiteralPath $disabledKey) {
    $disabledItem = Get-Item -LiteralPath $disabledKey -ErrorAction SilentlyContinue
    if ($null -ne $disabledItem) {
        foreach ($propertyName in @($disabledItem.Property)) {
            if ($propertyName.Trim().ToLowerInvariant() -eq $targetPath.Trim().ToLowerInvariant()) {
                Write-Warning "WPS has disabled this template path in the registry ($disabledKey). With WPS closed, remove the value for $targetPath before starting WPS, otherwise the Zotero tab may not appear. / WPS 曾禁用该模板路径，请在关闭 WPS 后删除该注册表值，否则功能区可能不显示 Zotero 选项卡。"
            }
        }
    }
}

if (-not $PSCmdlet.ShouldProcess($targetPath, 'Install ZotWisp.dotm')) {
    return
}

# Optionally back up the conflicting Microsoft Word template when explicitly requested.
if ($MoveWordTemplate -and $hasWordTemplate) {
    if (-not (Test-Path -LiteralPath $BackupDirectory -PathType Container)) {
        New-Item -ItemType Directory -Path $BackupDirectory -Force | Out-Null
    }
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $backupPath = Join-Path $BackupDirectory ("Zotero.dotm.bak-$stamp")
    $suffix = 1
    while (Test-Path -LiteralPath $backupPath) {
        $backupPath = Join-Path $BackupDirectory ("Zotero.dotm.bak-$stamp-$suffix")
        $suffix += 1
    }
    Move-Item -LiteralPath $wordTemplatePath -Destination $backupPath -Force
    Write-Info "Moved conflicting Word template to backup / 已将冲突的 Word 模板备份至: $backupPath"
}
elseif ($hasWordTemplate -and $IgnoreConflicts) {
    Write-Warning "Keeping conflicting Word template because -IgnoreConflicts was specified. / 已指定 -IgnoreConflicts，保留冲突的 Word 模板。"
}

if (-not (Test-Path -LiteralPath $StartupDirectory -PathType Container)) {
    New-Item -ItemType Directory -Path $StartupDirectory -Force | Out-Null
}

# Clean stale WPS lock files in the startup directory (WPS is closed at this point).
$lockFiles = @(Get-ChildItem -LiteralPath $StartupDirectory -Filter '~$*.dotm' -File -Force -ErrorAction SilentlyContinue)
foreach ($lockFile in $lockFiles) {
    Remove-Item -LiteralPath $lockFile.FullName -Force
    Write-Info "Removed stale lock file / 已清理锁文件: $($lockFile.Name)"
}

Copy-Item -LiteralPath $ArtifactPath -Destination $targetPath -Force
$installedHash = (Get-FileHash -LiteralPath $targetPath -Algorithm SHA256).Hash.ToLowerInvariant()
if ($installedHash -ne $actualHash) {
    Remove-Item -LiteralPath $targetPath -Force -ErrorAction SilentlyContinue
    throw 'Installed file hash does not match the artifact; installation rolled back. / 安装后文件哈希与安装包不一致，已回滚。'
}

Write-Info "Installed / 已安装: $targetPath"
Write-Info 'Next steps / 后续步骤:'
Write-Info '  1. Start Zotero and keep it running. / 先启动 Zotero 并保持运行。'
Write-Info '  2. Start WPS Writer; a "Zotero" tab with seven buttons should appear. / 启动 WPS 文字，功能区应出现带 7 个按钮的 Zotero 选项卡。'
Write-Info '  3. If the tab is missing, read the troubleshooting guide. / 如选项卡未出现，请查看排障文档。'
