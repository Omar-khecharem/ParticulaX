param(
    [switch]$Clean
)

$ErrorActionPreference = "Stop"

$backendRoot = Split-Path -Parent $PSScriptRoot
$sourceRoot = Join-Path $backendRoot "src\main\java"
$outputRoot = Join-Path $backendRoot "out"

$javaHome = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { "C:\Program Files\Java\jdk-21" }
$javac = Join-Path $javaHome "bin\javac.exe"

if (-not (Test-Path -LiteralPath $javac)) {
    throw "javac was not found. Set JAVA_HOME to a JDK 17+ installation."
}

if ($Clean -and (Test-Path -LiteralPath $outputRoot)) {
    Remove-Item -LiteralPath $outputRoot -Recurse -Force
}

New-Item -ItemType Directory -Path $outputRoot -Force | Out-Null

$sources = Get-ChildItem -LiteralPath $sourceRoot -Recurse -Filter "*.java" |
    ForEach-Object { $_.FullName }

if (-not $sources) {
    throw "No Java source files found under $sourceRoot."
}

& $javac --release 17 -encoding UTF-8 -d $outputRoot $sources

if ($LASTEXITCODE -ne 0) {
    throw "Backend compilation failed."
}

Write-Output "Backend compiled to $outputRoot"
