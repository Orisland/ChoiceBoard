<#
.SYNOPSIS
  构建选择板，装到 Cursor 的本地插件目录，逐个文件核对，并列出还在跑的旧工具服务。
.PARAMETER NoPause
  结束时不等回车。给别的脚本或智能体调用时用。
#>
param([switch]$NoPause)

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$server = Join-Path $root "server"
$dest = Join-Path $env:USERPROFILE ".cursor\plugins\local\choice-board"
# 整个目录镜像过去：源里删掉的文件，装好的副本里也删掉。
$directories = @(".cursor-plugin", "rules", "skills", "commands", "docs", "assets", "server\dist")
$topFiles = @("mcp.json", "README.md", "LICENSE")
$registry = "https://registry.npmmirror.com"
$stepCount = 5

function Write-Step([int]$index, [string]$message) {
  Write-Host "[$index/$stepCount] $message" -ForegroundColor Cyan
}

# 在 server 目录里跑 npm，失败时抛错。
function Invoke-ServerNpm([string[]]$arguments) {
  Push-Location $server
  try {
    & npm @arguments
    if ($LASTEXITCODE -ne 0) { throw "npm $($arguments -join ' ') 失败，退出码 $LASTEXITCODE" }
  } finally {
    Pop-Location
  }
}

function Install-Dependencies {
  if (Test-Path (Join-Path $server "node_modules")) {
    Write-Host "  依赖已装好，跳过。"
    return
  }
  $command = if (Test-Path (Join-Path $server "package-lock.json")) { "ci" } else { "install" }
  Write-Host "  还没装依赖，用国内镜像 $registry 安装…"
  Invoke-ServerNpm @($command, "--registry", $registry)
}

function Copy-Plugin {
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
  foreach ($relative in $directories) {
    & robocopy (Join-Path $root $relative) (Join-Path $dest $relative) /MIR /NFL /NDL /NJH /NJS /NC /NS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "复制 $relative 失败，robocopy 退出码 $LASTEXITCODE" }
    Write-Host "  $relative"
  }
  foreach ($file in $topFiles) {
    Copy-Item -Force -LiteralPath (Join-Path $root $file) -Destination (Join-Path $dest $file)
    Write-Host "  $file"
  }
}

# 目录下全部文件相对这个目录的路径。目录不存在时为空。
function Get-RelativeFiles([string]$base) {
  if (-not (Test-Path -LiteralPath $base)) { return @() }
  return @(Get-ChildItem -LiteralPath $base -Recurse -File -Force |
    ForEach-Object { $_.FullName.Substring($base.Length).TrimStart("\") })
}

function Test-SameFile([string]$source, [string]$target) {
  if (-not (Test-Path -LiteralPath $target)) { return $false }
  return (Get-FileHash -LiteralPath $source).Hash -eq (Get-FileHash -LiteralPath $target).Hash
}

# 逐个文件比对内容。返回有问题的文件说明，全部一致时为空。
function Compare-Installed {
  $problems = New-Object System.Collections.Generic.List[string]
  $checked = 0
  foreach ($relative in $directories) {
    $from = Join-Path $root $relative
    $to = Join-Path $dest $relative
    $sourceFiles = Get-RelativeFiles $from
    foreach ($file in $sourceFiles) {
      $checked++
      if (-not (Test-SameFile (Join-Path $from $file) (Join-Path $to $file))) { $problems.Add("缺少或内容不同：$relative\$file") }
    }
    foreach ($file in Get-RelativeFiles $to) {
      if ($sourceFiles -notcontains $file) { $problems.Add("装好的副本里多出：$relative\$file") }
    }
  }
  foreach ($file in $topFiles) {
    $checked++
    if (-not (Test-SameFile (Join-Path $root $file) (Join-Path $dest $file))) { $problems.Add("缺少或内容不同：$file") }
  }
  Write-Host "  核对了 $checked 个文件。"
  return ,$problems
}

# Cursor 启动的选择板工具服务。它们还在跑安装前的代码，要等 Reload Window 才换。
function Show-RunningServers {
  $running = @(Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
    Where-Object { $_.CommandLine -like "*choice-board*index.js*" })
  if ($running.Count -eq 0) {
    Write-Host "  没有在跑的选择板工具服务。"
    return
  }
  Write-Host "  还在跑的选择板工具服务（跑的是安装前的代码）：" -ForegroundColor Yellow
  foreach ($process in $running) {
    Write-Host ("  PID {0}，启动于 {1:yyyy-MM-dd HH:mm:ss}" -f $process.ProcessId, $process.CreationDate)
  }
}

function Install-Plugin {
  $version = (Get-Content -Raw -Encoding UTF8 (Join-Path $server "package.json") | ConvertFrom-Json).version
  Write-Host "安装选择板 $version 到 $dest"

  Write-Step 1 "检查依赖"
  Install-Dependencies

  Write-Step 2 "构建界面和工具服务"
  Invoke-ServerNpm @("run", "build")

  Write-Step 3 "复制插件文件"
  Copy-Plugin

  Write-Step 4 "逐个文件核对"
  $problems = Compare-Installed
  if ($problems.Count -gt 0) {
    $problems | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
    throw "有 $($problems.Count) 个文件没装对"
  }
  Write-Host "  全部一致。" -ForegroundColor Green

  Write-Step 5 "检查还在跑的工具服务"
  Show-RunningServers

  Write-Host ""
  Write-Host "已装好选择板 $version。" -ForegroundColor Green
  Write-Host "下一步：在 Cursor 里按 Ctrl+Shift+P，运行 Developer: Reload Window，换上新的工具服务。"
}

$exitCode = 0
try {
  Install-Plugin
} catch {
  Write-Host "安装没有完成：$($_.Exception.Message)" -ForegroundColor Red
  $exitCode = 1
}
if (-not $NoPause) { Read-Host "按回车键结束" | Out-Null }
exit $exitCode
