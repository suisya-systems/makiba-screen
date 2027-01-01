# Installs the screen into herdr-app on Windows, or updates it, with neither
# WSL nor git. In Windows PowerShell:
#
#   irm https://raw.githubusercontent.com/suisya-systems/makiba-screen/main/install.ps1 | iex
#
# It gets the newest state of main, has herdr-app check it, and only then puts
# it in the place of the installed screen, which it keeps a copy of. It speaks
# Japanese when the Windows display language is Japanese, else English.
#
# It runs inside the person's own window (iex), so: no `exit`, and everything
# in a block of its own. UTF-8 with no byte order mark: run it by that line
# (Windows PowerShell 5.1 would read the file itself in another encoding).
& {
  $ErrorActionPreference = 'Stop'
  $global:LASTEXITCODE = 1
  $japanese = [Globalization.CultureInfo]::CurrentUICulture.Name -like 'ja*'
  function T($english, $other) { if ($japanese) { $other } else { $english } }

  $app = $env:HERDR_APP_HOME
  if (-not $app) { $app = Join-Path $env:USERPROFILE '.config\herdr-app' }
  if (-not (Test-Path -LiteralPath $app -PathType Container)) {
    Write-Host (T "herdr-app's folder is not there (%USERPROFILE%\.config\herdr-app). Install herdr-app, open it once, then run this line again. Nothing was changed." 'herdr-app のフォルダー（%USERPROFILE%\.config\herdr-app）がありません。herdr-app をインストールして一度開いてから、この行をもう一度実行してください。何も変更していません。')
    return
  }
  $app = (Resolve-Path -LiteralPath $app).ProviderPath

  $found = @(Get-Command herdr-app.exe -CommandType Application -ErrorAction SilentlyContinue)
  if ($found.Count -eq 0) {
    Write-Host (T 'herdr-app was not found (no herdr-app.exe from this window). Install herdr-app, open a new PowerShell window, then run this line again. Nothing was changed.' 'herdr-app が見つかりません（このウィンドウから herdr-app.exe を呼び出せません）。herdr-app をインストールし、新しい PowerShell ウィンドウでこの行をもう一度実行してください。何も変更していません。')
    return
  }
  $program = $found[0].Path

  $mods = Join-Path $app 'mods'
  $installed = Join-Path $mods 'makiba-screen'
  # Outside mods\, so that herdr-app takes nothing here for a mod.
  $work = Join-Path $app 'makiba-screen-install'
  $previous = Join-Path $work 'previous'
  # The screen being replaced, until the new one is in its place.
  $next = Join-Path $work 'previous.next'
  $new = Join-Path $work 'new'

  # Makes the screen that was replaced the copy that is kept.
  function Save-Replaced {
    if (Test-Path -LiteralPath $previous) { [IO.Directory]::Delete($previous, $true) }
    [IO.Directory]::Move($next, $previous)
  }

  # The tests give a folder of their own in MAKIBA_SCREEN_SOURCE.
  if ($env:MAKIBA_SCREEN_SOURCE) {
    $commitAddress = "$env:MAKIBA_SCREEN_SOURCE/commit"
    $zipFolder = $env:MAKIBA_SCREEN_SOURCE
  } else {
    $commitAddress = 'https://api.github.com/repos/suisya-systems/makiba-screen/commits/main'
    $zipFolder = 'https://github.com/suisya-systems/makiba-screen/archive'
  }

  # Whether the installed files are those of the new screen. What herdr-app
  # writes into a mod's folder by itself does not count.
  function Test-Same($new, $old) {
    $new = (Get-Item -LiteralPath $new).FullName
    $old = (Get-Item -LiteralPath $old).FullName
    $count = 0
    foreach ($file in Get-ChildItem -LiteralPath $old -Recurse -File -Force) {
      $name = $file.FullName.Substring($old.Length + 1)
      $other = Join-Path $new $name
      if (Test-Path -LiteralPath $other) {
        $a = [Convert]::ToBase64String([IO.File]::ReadAllBytes($file.FullName))
        if ($a -cne [Convert]::ToBase64String([IO.File]::ReadAllBytes($other))) { return $false }
        $count++
      } elseif (-not ($file.Name -eq 'jsconfig.json' -or $file.Name -like '*.d.ts' -or $file.Name.StartsWith('.'))) {
        return $false
      }
    }
    return $count -eq @(Get-ChildItem -LiteralPath $new -Recurse -File -Force).Count
  }

  $had = $false
  $protocol = [Net.ServicePointManager]::SecurityProtocol
  # One run at a time for this herdr-app folder, also from another Windows
  # session: two would share the folders above. A second one says so and ends.
  # Nothing may come between this and the `try` whose `finally` gives it back.
  $lock = New-Object Threading.Mutex($false, ('Global\makiba-screen-install ' + $app.ToLowerInvariant().Replace('\', '/')))
  try {
    $mine = $lock.WaitOne(0)
  } catch [Threading.AbandonedMutexException] {
    # The window of the run that held it was closed: it is this run's now.
    $mine = $true
  }
  if (-not $mine) {
    $lock.Dispose()
    Write-Host (T 'Another window is installing or updating the screen. Nothing was changed here. Run this line again once it has ended.' '別のウィンドウで画面のインストールか更新を実行中です。ここでは何も変更していません。そちらが終わってから、この行をもう一度実行してください。')
    return
  }
  try {
    # What a run left that was ended in the middle of the swap: with no screen
    # installed, the replaced one goes back; else it is the copy to keep. When
    # that fails the run stops here, so that no swap can lose the copy.
    $cause = T 'the screen could not be replaced' '画面を入れ替えられませんでした'
    $had = (Test-Path -LiteralPath $installed) -or (Test-Path -LiteralPath $next)
    if (Test-Path -LiteralPath $next) {
      if (Test-Path -LiteralPath $installed) {
        Save-Replaced
      } else {
        [void][IO.Directory]::CreateDirectory($mods)
        [IO.Directory]::Move($next, $installed)
      }
    }
    $had = Test-Path -LiteralPath $installed

    $cause = T 'the newest screen could not be downloaded' '最新の画面をダウンロードできませんでした'
    [Net.ServicePointManager]::SecurityProtocol = $protocol -bor [Net.SecurityProtocolType]::Tls12
    Write-Host (T 'Getting the newest screen...' '最新の画面を取得しています…')
    $web = New-Object Net.WebClient
    $web.Headers['User-Agent'] = 'makiba-screen-install'
    $web.Headers['Accept'] = 'application/vnd.github.sha'
    $commit = ([string]$web.DownloadString($commitAddress)).Trim()
    if ($commit -cnotmatch '^[0-9a-f]{40}$') { throw (T 'the answer was not a commit' '応答がコミットではありません') }

    if (Test-Path -LiteralPath $new) { [IO.Directory]::Delete($new, $true) }
    [void][IO.Directory]::CreateDirectory($new)
    $zip = Join-Path $new 'screen.zip'
    $web = New-Object Net.WebClient
    $web.Headers['User-Agent'] = 'makiba-screen-install'
    $web.DownloadFile("$zipFolder/$commit.zip", $zip)
    $unpacked = Join-Path $new 'unpacked'
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::ExtractToDirectory($zip, $unpacked)
    # The zip holds one folder, named after the repository and the commit.
    $top = @(Get-ChildItem -LiteralPath $unpacked -Directory)[0].FullName
    $staged = Join-Path $top 'makiba-screen'
    if (-not (Test-Path -LiteralPath (Join-Path $staged 'mod.json'))) { throw (T 'the download holds no screen' 'ダウンロードしたものに画面がありません') }
    [IO.File]::WriteAllText((Join-Path $staged 'commit.txt'), "$commit`n")

    $cause = T 'the screen could not be replaced' '画面を入れ替えられませんでした'
    if ($had -and (Test-Same $staged $installed)) {
      $global:LASTEXITCODE = 0
      Write-Host (T "The screen is already the newest: commit $commit. Nothing was changed." "画面はすでに最新です（コミット ${commit}）。何も変更していません。")
      return
    }

    # herdr-app.exe is not a program PowerShell waits for by itself: start it,
    # wait for its end and go by its exit code.
    $cause = T "herdr-app's check of the new files did not pass" '新しいファイルが herdr-app の検査に通りませんでした'
    $start = New-Object Diagnostics.ProcessStartInfo
    $start.FileName = $program
    $start.Arguments = 'check "' + $staged + '"'
    $start.UseShellExecute = $false
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $check = [Diagnostics.Process]::Start($start)
    $said = @($check.StandardOutput.ReadToEndAsync(), $check.StandardError.ReadToEndAsync())
    if (-not $check.WaitForExit(300000)) {
      $check.Kill()
      throw (T 'it had not ended after 5 minutes' '5分たっても終わりませんでした')
    }
    foreach ($text in $said) {
      if ($text.Wait(5000) -and $text.Result.Trim()) { Write-Host $text.Result.TrimEnd() }
    }
    if ($check.ExitCode -ne 0) { throw (T "exit $($check.ExitCode)" "終了コード $($check.ExitCode)") }

    # The whole folder is swapped, so a file that is gone does not stay. The
    # screen's settings are not in it: herdr-app keeps them. The copy of the
    # update before goes only once the new screen is in.
    $cause = T 'the screen could not be replaced' '画面を入れ替えられませんでした'
    [void][IO.Directory]::CreateDirectory($mods)
    if ($had) { [IO.Directory]::Move($installed, $next) }
    try {
      [IO.Directory]::Move($staged, $installed)
    } catch {
      if ($had) { [IO.Directory]::Move($next, $installed) }
      throw
    }

    $global:LASTEXITCODE = 0
    if ($had) {
      $kept = 'makiba-screen-install\previous'
      try {
        Save-Replaced
      } catch {
        $kept = 'makiba-screen-install\previous.next'
      }
      Write-Host (T "The screen is updated. Installed now: commit $commit" "画面を更新しました。いま入っているのはコミット ${commit} です。")
      Write-Host (T "The screen you had is kept in $kept, in herdr-app's folder." "更新前の画面は、herdr-app のフォルダーの ${kept} に残しています。")
      Write-Host (T 'Press Refresh on the screen.' '画面の Refresh を押してください。')
    } else {
      Write-Host (T "The screen is installed. Installed now: commit $commit" "画面をインストールしました。いま入っているのはコミット ${commit} です。")
      Write-Host (T 'Open it in herdr-app: Ctrl+Shift+P, makiba screen. Then set it up under Settings (see the README, Install).' 'herdr-app で Ctrl+Shift+P を押して makiba screen を開き、Settings で設定してください（README の Install を参照）。')
    }
  } catch {
    $detail = $_.Exception.GetBaseException().Message
    if (-not $had) {
      $state = T 'The screen is not installed.' '画面はインストールされていません。'
    } elseif (Test-Path -LiteralPath $installed) {
      $state = T 'The screen you had is still there, whole, and still in use.' 'これまでの画面はそのまま残っていて、引き続き使われています。'
    } else {
      $state = T "The screen you had could not be put back: it is in makiba-screen-install\previous.next, in herdr-app's folder. Move it to mods\makiba-screen." 'これまでの画面を元に戻せませんでした。herdr-app のフォルダーの makiba-screen-install\previous.next にあります。mods\makiba-screen へ移してください。'
    }
    if ($had) {
      Write-Host (T "FAILED, the screen was not updated: $cause ($detail). $state" "失敗しました。画面は更新されていません：${cause}（${detail}）。${state}")
    } else {
      Write-Host (T "FAILED, the screen was not installed: $cause ($detail). $state" "失敗しました。画面はインストールされていません：${cause}（${detail}）。${state}")
    }
  } finally {
    try {
      [Net.ServicePointManager]::SecurityProtocol = $protocol
      try {
        if (Test-Path -LiteralPath $new) { [IO.Directory]::Delete($new, $true) }
        if ((Test-Path -LiteralPath $work) -and -not (Get-ChildItem -LiteralPath $work -Force)) { [IO.Directory]::Delete($work) }
      } catch {
        Write-Host (T "Left behind, and safe to delete: makiba-screen-install\new, in herdr-app's folder." '削除して問題ないものが残りました：herdr-app のフォルダーの makiba-screen-install\new')
      }
    } finally {
      # Whatever fails above, another window must not wait for ever.
      $lock.ReleaseMutex()
      $lock.Dispose()
    }
  }
}
