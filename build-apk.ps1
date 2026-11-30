$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$tools = Join-Path $root 'buildtools\android'
$java = 'C:\Program Files (x86)\Steam\steamapps\common\3DMark\bin\x64\jre\bin\java.exe'
$keytool = 'C:\Program Files (x86)\Steam\steamapps\common\3DMark\bin\x64\jre\bin\keytool.exe'
$ecj = Join-Path $tools 'ecj.jar'
$buildTools = Join-Path $tools 'build-tools\android-14'
$aapt2 = Join-Path $buildTools 'aapt2.exe'
$d8 = Join-Path $buildTools 'lib\d8.jar'
$zipalign = Join-Path $buildTools 'zipalign.exe'
$apksigner = Join-Path $buildTools 'lib\apksigner.jar'
$androidJar = Join-Path $tools 'platform\android-34\android.jar'

$project = Join-Path $root 'android'
$outDir = Join-Path $root 'dist\android'
$tmpRoot = Join-Path $root 'buildtools\tmp'
New-Item -ItemType Directory -Force $tmpRoot | Out-Null
$env:TEMP = $tmpRoot
$env:TMP = $tmpRoot
$build = Join-Path $tmpRoot 'coderush-apk-build'
if (Test-Path $build) { Remove-Item -Recurse -Force $build }
New-Item -ItemType Directory -Force $build | Out-Null
New-Item -ItemType Directory -Force $outDir | Out-Null

$classes = Join-Path $build 'classes'
New-Item -ItemType Directory -Force $classes | Out-Null
$src = Join-Path $project 'src\com\coderush\dx\MainActivity.java'
$src2 = Join-Path $project 'src\com\coderush\dx\OnlineActivity.java'
$src3 = Join-Path $project 'src\com\coderush\dx\SoloActivity.java'
$src4 = Join-Path $project 'src\com\coderush\dx\I18n.java'
$src5 = Join-Path $project 'src\com\coderush\dx\RaceGenerator.java'
$src6 = Join-Path $project 'src\com\coderush\dx\LocalLobbyServer.java'
& $java -jar $ecj -source 8 -target 8 -encoding UTF-8 -bootclasspath $androidJar -d $classes $src $src2 $src3 $src4 $src5 $src6
if ($LASTEXITCODE -ne 0) { throw 'ecj compile failed' }

$dexDir = Join-Path $build 'dex'
New-Item -ItemType Directory -Force $dexDir | Out-Null
$classFiles = Get-ChildItem $classes -Recurse -Filter *.class | ForEach-Object { $_.FullName }
& $java -cp $d8 com.android.tools.r8.D8 --lib $androidJar --min-api 23 --output $dexDir @classFiles
if ($LASTEXITCODE -ne 0) { throw 'd8 failed' }
$dex = Join-Path $dexDir 'classes.dex'

$res = Join-Path $project 'res'
$assets = Join-Path $project 'assets'
$compiled = Join-Path $build 'compiled.zip'
& $aapt2 compile --dir $res -o $compiled
if ($LASTEXITCODE -ne 0) { throw 'aapt2 compile failed' }

$unsigned = Join-Path $build 'unsigned.apk'
& $aapt2 link -o $unsigned -I $androidJar --manifest (Join-Path $project 'AndroidManifest.xml') `
    -R $compiled -A $assets --min-sdk-version 23 --target-sdk-version 34 `
    --auto-add-overlay --version-code 3 --version-name 1.2
if ($LASTEXITCODE -ne 0) { throw 'aapt2 link failed' }

Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($unsigned, 'Update')
try {
    if (Get-Item $dex) {
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $dex, 'classes.dex') | Out-Null
    }
} finally { $zip.Dispose() }

$aligned = Join-Path $build 'aligned.apk'
& $zipalign -f 4 $unsigned $aligned
if ($LASTEXITCODE -ne 0) { throw 'zipalign failed' }

$ks = Join-Path $project 'coderush.keystore'
if (-not (Test-Path $ks)) {
    & $keytool -genkeypair -keystore $ks -alias coderush -keyalg RSA -keysize 2048 -validity 10000 `
        -storepass coderush -keypass coderush `
        -dname "CN=Code Rush, OU=DX, O=CodeRush, L=LAN, ST=CN, C=CN" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'keytool failed' }
}

$apk = Join-Path $outDir 'CodeRush.apk'
if (Test-Path $apk) { Remove-Item -Force $apk }
& $java -jar $apksigner sign --ks $ks --ks-pass pass:coderush --key-pass pass:coderush --out $apk $aligned
if ($LASTEXITCODE -ne 0) { throw 'apksigner sign failed' }
& $java -jar $apksigner verify --print-certs $apk
if ($LASTEXITCODE -ne 0) { throw 'apksigner verify failed' }

Get-Item $apk | Select-Object FullName,Length,@{n='MB';e={[math]::Round($_.Length/1MB,2)}}
