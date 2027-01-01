# 仅离线生成三段原创台词，混入已有实时音频总线。无需浏览器语音服务或远程请求。
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dst = Join-Path $root 'public/radio'
New-Item -ItemType Directory -Force -Path $dst | Out-Null
$voice = New-Object -ComObject SAPI.SpVoice
$voice.Voice = $voice.GetVoices('Language=804').Item(0)
$voice.Rate = -2
$lines = @('下一首，松风入弦。请听，风从第七根弦上走过。','下一首，檐下夜航。雨声替你翻页。','下一首，星潮。把灯留在岸上，我们去听海。')
for ($i=0; $i -lt $lines.Count; $i++) {
    $wave = Join-Path $dst "voice-$i.wav"
    $stream = New-Object -ComObject SAPI.SpFileStream
    $stream.Format.Type = 22
    $stream.Open($wave, 3, $false)
    try {
        $voice.AudioOutputStream = $stream
        [void]$voice.Speak($lines[$i])
    } finally { $stream.Close() }
    ffmpeg.exe -nostdin -loglevel error -y -i $wave -af 'highpass=f=95,lowpass=f=7400,acompressor=threshold=0.12:ratio=2:attack=8:release=135,aecho=0.85:0.85:95:0.08,loudnorm=I=-20:TP=-3:LRA=8' -ar 24000 -ac 1 -b:a 64k (Join-Path $dst "voice-$i.mp3")
    if ($LASTEXITCODE) { throw '编码失败' }
    Remove-Item -LiteralPath $wave
}
