[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
param(
    [string]$StartupDirectory = '',
    [switch]$SkipProcessCheck
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($StartupDirectory)) {
    $StartupDirectory = Join-Path $env:APPDATA 'kingsoft\wps\startup'
}
$StartupDirectory = [System.IO.Path]::GetFullPath($StartupDirectory)
$targetPath = Join-Path $StartupDirectory 'ZotWisp.dotm'

Write-Output 'ZotWisp uninstaller / ZotWisp 卸载程序'

if (-not $SkipProcessCheck) {
    $runningWps = @(Get-Process -Name wps -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 })
    if ($runningWps.Count -gt 0) {
        throw 'WPS Office is running. Close all WPS Writer windows, then run this uninstaller again. / WPS 正在运行，请先关闭所有 WPS 文字窗口后重试。'
    }
}

if (-not (Test-Path -LiteralPath $StartupDirectory -PathType Container)) {
    Write-Output 'Startup directory does not exist; nothing to uninstall. / 启动目录不存在，无需卸载。'
    return
}

$hasTarget = Test-Path -LiteralPath $targetPath -PathType Leaf
$lockFiles = @(Get-ChildItem -LiteralPath $StartupDirectory -Filter '~$*.dotm' -File -Force -ErrorAction SilentlyContinue)
if (-not $hasTarget -and $lockFiles.Count -eq 0) {
    Write-Output 'ZotWisp.dotm is not installed; nothing to uninstall. / 未安装 ZotWisp.dotm，无需卸载。'
    return
}

if (-not $PSCmdlet.ShouldProcess($targetPath, 'Remove ZotWisp.dotm')) {
    return
}

if ($hasTarget) {
    Remove-Item -LiteralPath $targetPath -Force
    Write-Output "Removed / 已删除: $targetPath"
}
foreach ($lockFile in $lockFiles) {
    Remove-Item -LiteralPath $lockFile.FullName -Force
    Write-Output "Removed stale lock file / 已清理锁文件: $($lockFile.Name)"
}

Write-Output 'Uninstall complete. Restart WPS Writer to apply the change. / 卸载完成，请重启 WPS 文字使更改生效。'
Write-Output 'Other templates, jsaddons, and Zotero settings were not modified. / 未修改其他模板、jsaddons 与 Zotero 配置。'
