param(
    [int]$Port = 8080
)

$ErrorActionPreference = "Stop"

$backendRoot = Split-Path -Parent $PSScriptRoot
$outputRoot = Join-Path $backendRoot "out"
$mainClass = Join-Path $outputRoot "particulax\Main.class"

if (-not (Test-Path -LiteralPath $mainClass)) {
    & (Join-Path $PSScriptRoot "build.ps1")
}

$javaHome = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { "C:\Program Files\Java\jdk-21" }
$java = Join-Path $javaHome "bin\java.exe"

if (-not (Test-Path -LiteralPath $java)) {
    throw "java was not found. Set JAVA_HOME to a JDK 17+ installation."
}

& $java -cp $outputRoot particulax.Main $Port
