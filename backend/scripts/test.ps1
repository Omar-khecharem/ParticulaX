param(
    [switch]$Clean
)

$ErrorActionPreference = "Stop"

$backendRoot = Split-Path -Parent $PSScriptRoot
$mainSourceRoot = Join-Path $backendRoot "src\main\java"
$testSourceRoot = Join-Path $backendRoot "src\test\java"
$outputRoot = Join-Path $backendRoot "out-test"

$javaHome = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { "C:\Program Files\Java\jdk-21" }
$javac = Join-Path $javaHome "bin\javac.exe"
$java = Join-Path $javaHome "bin\java.exe"

if (-not (Test-Path -LiteralPath $javac)) {
    throw "javac was not found. Set JAVA_HOME to a JDK 17+ installation."
}
if (-not (Test-Path -LiteralPath $java)) {
    throw "java was not found. Set JAVA_HOME to a JDK 17+ installation."
}

if ($Clean -and (Test-Path -LiteralPath $outputRoot)) {
    Remove-Item -LiteralPath $outputRoot -Recurse -Force
}

New-Item -ItemType Directory -Path $outputRoot -Force | Out-Null

$sources = @()
$sources += Get-ChildItem -LiteralPath $mainSourceRoot -Recurse -Filter "*.java" |
    ForEach-Object { $_.FullName }
$sources += Get-ChildItem -LiteralPath $testSourceRoot -Recurse -Filter "*.java" |
    ForEach-Object { $_.FullName }

if (-not $sources) {
    throw "No Java source files found."
}

& $javac --release 17 -encoding UTF-8 -d $outputRoot $sources

if ($LASTEXITCODE -ne 0) {
    throw "Test compilation failed."
}

$testClasses = @(
    "particulax.simulation.SimulationEngineTest",
    "particulax.synchronization.SynchronizationTest",
    "particulax.counter.CounterTest",
    "particulax.server.HttpApiTest"
)

foreach ($testClass in $testClasses) {
    Write-Output "Running $testClass"
    & $java -cp $outputRoot $testClass
    if ($LASTEXITCODE -ne 0) {
        throw "Test suite failed: $testClass"
    }
}
