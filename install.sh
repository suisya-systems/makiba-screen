#!/bin/sh
# Installs the screen into herdr-app, or updates it, on Linux, macOS and
# Windows with WSL: copies makiba-screen/ into herdr-app's mods folder, runs
# herdr-app's mod check and, with WSL, registers makiba's session as a herdr
# machine. Run it from a terminal (with WSL, the WSL one):
#
#   sh install.sh [--app-home DIR]
#
# POSIX sh only: macOS ships bash 3.2 and BSD tools.
set -eu

say() { printf '%s\n' "$*"; }
stop() { printf 'install.sh: %s\n' "$*" >&2; exit 1; }
usage() {
  say "usage: sh install.sh [--app-home DIR]"
  say "  --app-home DIR  herdr-app's folder, when it is not found by itself"
}

# A word of a printed command, quoted for sh and for PowerShell.
sh_word() { printf "'%s'" "$(printf '%s' "$1" | sed "s/'/'\\\\''/g")"; }
ps_word() { printf "'%s'" "$(printf '%s' "$1" | sed "s/'/''/g")"; }

app_home=
while [ $# -gt 0 ]; do
  case $1 in
    --app-home)
      [ $# -ge 2 ] && [ -n "$2" ] || stop "--app-home needs a folder"
      app_home=$2
      shift 2
      ;;
    -h | --help) usage; exit 0 ;;
    *) usage >&2; stop "unknown argument: $1" ;;
  esac
done

here=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
source_dir=$here/makiba-screen
[ -f "$source_dir/mod.json" ] ||
  stop "no makiba-screen/mod.json beside this script; run it from a copy of the makiba-screen repository"

case $(uname -s) in
  Darwin) system=macos ;;
  Linux)
    system=linux
    case "$(uname -r)" in *[Mm]icrosoft*) system=wsl ;; esac
    [ -z "${WSL_DISTRO_NAME:-}" ] || system=wsl
    ;;
  *) stop "this script is for Linux, macOS and Windows with WSL (run it in the WSL terminal)" ;;
esac

# Find herdr-app's folder. Nothing is changed before it is found.
if [ -n "$app_home" ]; then
  [ -d "$app_home" ] || stop "herdr-app's folder is not there: $app_home. Nothing was changed."
  app_home=$(CDPATH='' cd -- "$app_home" && pwd)
elif [ "$system" = wsl ]; then
  users=$(wslpath -u 'C:\Users' 2>/dev/null) || users=/mnt/c/Users
  found=0
  for dir in "$users"/*/.config/herdr-app; do
    [ -d "$dir" ] || continue
    found=$((found + 1))
    app_home=$dir
  done
  [ "$found" -gt 0 ] ||
    stop "no herdr-app folder (.config/herdr-app) in any Windows user's folder under $users. Install herdr-app on Windows and open it once, or give the folder with --app-home. Nothing was changed."
  if [ "$found" -gt 1 ]; then
    printf '%s\n' "$users"/*/.config/herdr-app >&2
    stop "more than one Windows user has a herdr-app folder (above); give yours with --app-home. Nothing was changed."
  fi
else
  app_home=$HOME/.config/herdr-app
  [ -d "$app_home" ] ||
    stop "herdr-app's folder is not there: $app_home. Install herdr-app and open it once, or give the folder with --app-home. Nothing was changed."
fi

dest=$app_home/mods/makiba-screen
say "herdr-app's folder: $app_home"
mkdir -p "$dest"
cp -R "$source_dir/." "$dest/"
say "Copied the mod to $dest"

# herdr-app's mod check. A Windows program may be one WSL cannot call: then
# the command is printed for the person.
if [ "$system" = wsl ]; then
  win_dest=$(wslpath -w "$dest" 2>/dev/null) || win_dest=
  if [ -n "$win_dest" ]; then
    check_line="herdr-app.exe check $(ps_word "$win_dest")"
  else
    check_line='herdr-app.exe check "$env:USERPROFILE\.config\herdr-app\mods\makiba-screen"'
  fi
  check_shell="Windows PowerShell"
  app_program=$(command -v herdr-app.exe) || app_program=
  check_target=$win_dest
else
  app_program=$(command -v herdr-app) || app_program=
  if [ -z "$app_program" ] && [ -x "$HOME/.local/bin/herdr-app" ]; then
    app_program=$HOME/.local/bin/herdr-app
  fi
  check_line="\"\$HOME/.local/bin/herdr-app\" check $(sh_word "$dest")"
  check_shell="a terminal"
  check_target=$dest
fi

check_status=127
if [ -n "$app_program" ] && [ -n "$check_target" ]; then
  say "Checking the mod: $app_program check $check_target"
  check_status=0
  "$app_program" check "$check_target" </dev/null || check_status=$?
fi
case $check_status in
  0) say "herdr-app's mod check passed." ;;
  126 | 127)
    say "The mod check was not run: herdr-app could not be called from here."
    say "Run it in $check_shell; you should see no error:"
    say "  $check_line"
    ;;
  *)
    say "The mod check did not pass, or herdr-app could not run (exit $check_status)."
    say "The mod is copied. Run the check in $check_shell to see why:"
    say "  $check_line"
    exit 1
    ;;
esac

# Windows with WSL: register makiba's session as a herdr machine, once.
status=0
if [ "$system" = wsl ]; then
  add_line="hc.exe machine add wsl --name makiba --session makiba"
  if hc=$(command -v hc.exe) && machines=$("$hc" machine ls </dev/null); then
    machines=$(printf '%s\n' "$machines" | tr -d '\r')
    # A line is read as: name, target, session. Another layout reads as
    # "other", which registers nothing and says so.
    listed=$(printf '%s\n' "$machines" | awk '
      $1 == "makiba" { state = $2 == "wsl" && $3 == "makiba" ? "same" : "other" }
      END { print state ? state : "none" }')
    if [ "$listed" = same ]; then
      say "The herdr machine makiba is already listed."
    elif [ "$listed" = other ]; then
      say "A herdr machine makiba is listed, but its line does not show target wsl and session makiba."
      say "Nothing was registered; check it in the list below."
    elif "$hc" machine add wsl --name makiba --session makiba; then
      say "Registered the herdr machine makiba."
      machines=$("$hc" machine ls </dev/null | tr -d '\r') || machines=
    else
      status=1
      say "Registering the herdr machine makiba failed. Run in Windows PowerShell:"
      say "  $add_line"
    fi
    say "herdr's machines (hc.exe machine ls):"
    say "$machines"
    say "The list should show makiba (target wsl, session makiba) and a machine wsl"
    say "for your own WSL; if wsl is missing, run: hc.exe machine add wsl"
  else
    say "The herdr machines were not read: hc.exe could not be called from here."
    say "Once, in Windows PowerShell (skip add if the list already shows makiba):"
    say "  hc.exe machine ls"
    say "  $add_line"
    say "The list should also show a machine wsl; if not, run: hc.exe machine add wsl"
  fi
fi

case $system in
  wsl) keys="Ctrl+Shift+P" machine="wsl (your own environment, not makiba)" ;;
  macos) keys="Cmd+Shift+P" machine="this computer" ;;
  *) keys="Ctrl+Shift+P" machine="this computer" ;;
esac
say ""
if program=$(command -v makiba); then
  say "makiba program (full path): $program"
else
  program="the full path"
  say "makiba is not on this shell's PATH; find its full path (command -v makiba)."
fi
say "Left to do in herdr-app:"
say "  - Open the screen: $keys, type makiba screen, choose makiba screen."
say "  - Press Settings (then Other settings when the dialog shows that) and type"
say "    $program into the makiba program field; leave prefix empty."
say "  - For machine pick $machine."
say "  - Close the dialog and press Refresh."
say "Already set up? Then only press Refresh. To update: git pull, then run this again."
exit "$status"
