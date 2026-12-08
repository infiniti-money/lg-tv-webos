#!/bin/sh
# Explicit opt-in controller for V8. No remount, no exclusive key grab.
set -eu
D=/home/root/lg-tv-vibehack
I=/var/lib/webosbrew/init.d/infiniti-legacy-v8
PROOF=/tmp/infiniti-legacy-v8-trial-ok
P="$D/configd-permanent-enabled"
PI=/var/lib/webosbrew/init.d/infiniti-configd-supervisor
audit_control() {
  [ ! -f "$D/boot-audit.js" ] || /usr/bin/node "$D/boot-audit.js" "$1" || echo 'BOOT_AUDIT_UNAVAILABLE: control event not persisted' >&2
}
[ "$(id -u)" = 0 ] || { echo "Root required" >&2; exit 1; }
no_input_hook() {
  [ ! -e /tmp/inputhook ] && [ ! -e /var/lib/webosbrew/init.d/inputhook ] || return 1
  for p in $(pidof RELEASE lginput2 micomservice tvservice testapp 2>/dev/null || true); do
    [ -r "/proc/$p/maps" ] || return 1
    if grep -Eq 'libphp\.so|libinputhookpp\.so' "/proc/$p/maps"; then return 1; fi
  done
}
check() {
  [ ! -e "$D/personal-backups/lock" ] || { echo 'Đang sao lưu hoặc phục hồi; kiểm tra trước khi tiếp tục'; exit 1; }
  [ -f "$D/legacy-home-v8.py" ] || { echo "Install root tools first"; exit 1; }
  [ ! -e "$D/home-enabled" ] && [ ! -e /var/lib/webosbrew/init.d/97-homekey ] ||
    { echo "Existing Home hook: use existing recovery before V8"; exit 1; }
  [ ! -e /var/luna/preferences/webosbrew_failsafe ] ||
    { echo "Homebrew FAILSAFE: do not activate"; exit 1; }
  [ -f "$D/legacy-luna.js" ] || { echo "Missing legacy-luna.js"; exit 1; }
  command -v python >/dev/null
  command -v /usr/bin/node >/dev/null
}
case "${1:-status}" in
  personal-backup|personal-restore)
    if [ "$1" = personal-backup ]; then
      exec /usr/bin/node "$D/personal-backup.js" backup
    else
      exec /usr/bin/node "$D/personal-backup.js" restore
    fi
    ;;
  rescue)
    [ ! -e /tmp/infiniti-update-lock ] || { echo 'Đang cập nhật; không ngắt giữa chừng'; exit 1; }
    sh "$D/safe-recovery.sh"
    [ ! -e "$D/configd-home-transaction" ] || { echo 'Cứu hộ chưa hoàn tất; nhật ký vẫn còn'; exit 2; }
    /usr/bin/node -e "require('$D/configd-home.js').read(function(e,v){if(e||v!==false)process.exit(2);})"
    echo 'Đã xác minh quyền Home LG được phục hồi.'
    ;;
  background-off)
    [ ! -e /tmp/infiniti-update-lock ] || { echo 'Đang cập nhật; không dừng giữa chừng'; exit 1; }
    rm -f "$D/auto-update-enabled" "$D/boot-services-enabled" "$D/legacy-v8-wallpaper"
    sync
    echo 'Đã tắt dịch vụ nền; không thay đổi quyền Home.'
    ;;
  auto-update-off)
    rm -f "$D/auto-update-enabled"
    sync
    echo 'Đã tắt tự cập nhật; không hủy trình cài đang chạy.'
    ;;
  auto-update-on)
    check
    no_input_hook || exit 1
    [ ! -e "$P" ] && [ ! -e "$D/configd-home-transaction" ] && [ ! -e /tmp/infiniti-configd-supervisor.lock ] && [ ! -e /tmp/infiniti-legacy-v8-lock ] && [ ! -e /tmp/infiniti-update-lock ] && [ ! -e "$D/configd-persistent-session" ] || { echo 'Tắt Home vĩnh viễn và chờ phục hồi trước'; exit 1; }
    for f in session armed trial enabled; do [ ! -e "$D/legacy-v8-$f" ] || exit 1; done
    /usr/bin/node -e "require('$D/configd-home.js').read(function(e,v){if(e||v!==false)process.exit(1);})"
    U=/var/lib/webosbrew/init.d/lg-tv-vibehack
    [ -f "$D/boot.sh" ] && [ -f "$D/auto-update.sh" ] || exit 1
    [ ! -e "$U" ] || cmp -s "$D/boot.sh" "$U" || { echo 'Hook hiện tại khác bản đã cài; cần kiểm tra qua SSH'; exit 1; }
    umask 077
    if [ ! -e "$U" ]; then cp "$D/boot.sh" "$U.new"; chmod 700 "$U.new"; mv "$U.new" "$U"; fi
    touch "$D/boot-services-enabled" "$D/auto-update-enabled"
    sync
    echo 'Đã bật tự cập nhật bản ổn định từ lần khởi động tiếp theo.'
    ;;
  options-session)
    exec /usr/bin/node "$D/home-options.js"
    ;;
  permanent-arm)
    check
    no_input_hook || { echo 'Input Hook conflict'; exit 1; }
    [ ! -e "$D/configd-home-transaction" ] && [ ! -e /tmp/infiniti-configd-supervisor.lock ] && [ ! -e /tmp/infiniti-legacy-v8-lock ] && [ ! -e /tmp/infiniti-update-lock ] && [ ! -e "$D/auto-update-enabled" ] || { echo 'Stop active modes/update; recover first'; exit 1; }
    for f in session armed trial enabled; do [ ! -e "$D/legacy-v8-$f" ] || { echo 'Disable legacy boot/watch first'; exit 1; }; done
    [ -f "$D/legacy-v8-ribbon" ] && [ -f "$D/legacy-v8-fast" ] && [ -f "$D/configd-supervisor.js" ] || { echo 'Select ribbon-on and fast-on; install v1.8.15 tools'; exit 1; }
    /usr/bin/node -e "require('$D/configd-home.js').read(function(e,v){if(e||v!==false)process.exit(1);})"
    [ ! -e "$PI" ] || grep -qx '# Infiniti Configd supervisor hook' "$PI" || { echo 'Unknown hook; refusing overwrite'; exit 1; }
    audit_control ARM_INTENT
    umask 077
    cat > "$PI.new" <<'HOOK'
#!/bin/sh
# Infiniti Configd supervisor hook
D=/home/root/lg-tv-vibehack
# Record hook entry even when the enable flag is absent; Node performs the guard.
# Capture ancestry before returning; detached worker inherits only stdio.
/usr/bin/node "$D/configd-supervisor.js" capture-hook >> /tmp/infiniti-configd-supervisor.log 2>&1 </dev/null
exit $?
HOOK
    chmod 700 "$PI.new"
    mv "$PI.new" "$PI"
    sync
    rm -f "$D/configd-persistent-session"
    touch "$P"
    sync
    audit_control ARMED
    echo 'Permanent Configd armed for NEXT boot only; experimental, recover-disarm on stale journal.'
    ;;
  permanent-off)
    rm -f "$D/legacy-v8-smart-return" "$D/legacy-v8-smart-persistent" "$D/legacy-v8-permanent-wake"
    audit_control DISARM_REQUEST
    rm -f "$P"
    sync
    audit_control DISARMED
    if [ -d "$D/configd-home-transaction" ]; then /usr/bin/node "$D/configd-home.js" recover || exit 1; fi
    echo 'Permanent Configd disarmed; verify status before reboot.'
    ;;
  configd-status|configd-trial|configd-recover|configd-diagnose)
    exec /usr/bin/node "$D/configd-home.js" "${1#configd-}"
    ;;
  status)
    if [ -f "$P" ]; then echo 'permanent: ON'; else echo 'permanent: OFF'; fi
    if [ -f "$D/auto-update-enabled" ]; then echo 'auto-update: ON'; else echo 'auto-update: OFF'; fi
    [ ! -d "$D/configd-home-transaction" ] || echo 'Configd journal exists; use configd-status/recover'
    for f in session armed trial enabled wake permanent-wake smart-return smart-persistent wallpaper ribbon fast; do
      if [ -f "$D/legacy-v8-$f" ]; then echo "$f: ON"; else echo "$f: OFF"; fi
    done
    [ ! -f /tmp/infiniti-legacy-v8.log ] || tail -n 15 /tmp/infiniti-legacy-v8.log
    ;;
  lsm-probe)
    echo "=== LSM configuration (read only; no writes) ==="
    for f in /etc/lsm/default.json /etc/lsm/product.json /etc/init/surface-manager.conf /etc/init/surface-manager-snapshot.conf /etc/init/surface-manager-finalize.conf; do
      [ -r "$f" ] || continue
      echo "=== $f ==="
      cat "$f"
    done
    echo "=== Home API permission names ==="
    grep -i 'com.webos.surfacemanager/' /usr/share/luna-service2/api-permissions.d/*.json 2>/dev/null | sort -u || true
    echo "=== current state ==="
    /usr/bin/node "$D/legacy-luna.js" lsm-state
    ;;
  fast-on)
    check
    [ -f "$D/legacy-v8-ribbon" ] || { echo "Select ribbon-on first"; exit 1; }
    for f in session armed trial enabled; do
      [ ! -e "$D/legacy-v8-$f" ] || { echo "Stop existing observer first"; exit 1; }
    done
    [ ! -e /tmp/infiniti-legacy-v8-lock ] && no_input_hook || { echo "Observer or Input Hook conflict"; exit 1; }
    touch "$D/legacy-v8-fast"
    echo "V9.1 fast trial selected; run watch. No firmware changes."
    ;;
  fast-off)
    [ ! -e /tmp/infiniti-legacy-v8-lock ] || { echo "Stop observer first"; exit 1; }
    rm -f "$D/legacy-v8-fast"
    ;;
  ribbon-probe)
    echo "=== V9 read-only compatibility ==="
    [ -r /var/log/messages ] && echo "system log: readable" || echo "system log: unavailable"
    grep -E 'surface-manager-starfish.*LSM NL_HOME_(SHOWN|HIDDEN)' /var/log/messages 2>/dev/null | tail -n 20 || true
    if [ -f /usr/palm/applications/com.webos.app.home/appinfo.json ]; then
      echo "Home manifest exists; separate compatibility review required"
    else
      echo "No Home manifest: directory bind-mount unavailable"
    fi
    for p in /tmp/inputhook /var/lib/webosbrew/init.d/inputhook; do
      [ ! -e "$p" ] || echo "Input Hook conflict: $p"
    done
    ;;
  ribbon-on)
    check
    [ ! -e "$D/legacy-v8-session" ] && [ ! -e "$D/legacy-v8-enabled" ] && [ ! -e "$D/legacy-v8-armed" ] && [ ! -e "$D/legacy-v8-trial" ] && [ ! -e /tmp/infiniti-legacy-v8-lock ] ||
      { echo "Stop existing observer and boot modes before changing engine"; exit 1; }
    no_input_hook ||
      { echo "Input Hook detected: uninstall and reboot cleanly before V9"; exit 1; }
    [ -r /var/log/messages ] || { echo "System log unavailable"; exit 1; }
    touch "$D/legacy-v8-ribbon"
    echo "V9 ribbon correlation selected; run watch first. No boot hook created."
    ;;
  ribbon-off)
    [ ! -e /tmp/infiniti-legacy-v8-lock ] && [ ! -e "$D/legacy-v8-enabled" ] && [ ! -e "$D/legacy-v8-armed" ] && [ ! -e "$D/legacy-v8-trial" ] && [ ! -e "$D/legacy-v8-session" ] ||
      { echo "Disable existing mode before changing engine"; exit 1; }
    rm -f "$D/legacy-v8-ribbon" "$D/legacy-v8-fast"
    ;;
  watch)
    [ ! -e "$P" ] || [ "${INFINITI_CONFIGD_PERMANENT:-}" = 1 ] || { echo 'Permanent mode armed; disable first'; exit 1; }
    [ ! -d "$D/configd-home-transaction" ] || [ "${INFINITI_CONFIGD_GUARDIAN:-}" = 1 ] || { echo 'Recover Configd transaction before ordinary watch'; exit 1; }
    check
    if [ -f "$D/legacy-v8-ribbon" ]; then no_input_hook || { echo "Input Hook conflict; clean reboot required"; exit 1; }; fi
    if [ "${INFINITI_CONFIGD_PERMANENT:-}" != 1 ]; then /usr/bin/node "$D/legacy-luna.js" probe || exit 1; fi
    [ ! -e "$D/legacy-v8-enabled" ] && [ ! -e "$D/legacy-v8-armed" ] ||
      { echo "Disable boot mode before interactive testing"; exit 1; }
    [ ! -e "$D/legacy-v8-session" ] || { echo "Session already armed; use disable first"; exit 1; }
    touch "$D/legacy-v8-session"
    trap 'rm -f "$D/legacy-v8-session"' EXIT
    trap 'exit 130' INT TERM
    python -u "$D/legacy-home-v8.py" watch
    ;;
  arm)
    [ ! -e "$P" ] || { echo 'Disarm permanent mode first'; exit 1; }
    [ ! -d "$D/configd-home-transaction" ] || { echo 'Recover Configd before boot trial'; exit 1; }
    check
    if [ -f "$D/legacy-v8-ribbon" ]; then no_input_hook || { echo "Input Hook conflict; clean reboot required"; exit 1; }; fi
    /usr/bin/node "$D/legacy-luna.js" probe || exit 1
    [ ! -e "$D/legacy-v8-session" ] && [ ! -e "$D/legacy-v8-enabled" ] ||
      { echo "Disable existing mode first"; exit 1; }
    rm -f "$D/legacy-v8-trial" "$PROOF" "$D/legacy-v8-wake"
    [ ! -e "$I" ] || grep -q '^# Infiniti Legacy V8 hook$' "$I" ||
      { echo "Unknown hook at $I; refusing overwrite"; exit 1; }
    umask 077
    cat > "$I" <<'HOOK'
#!/bin/sh
# Infiniti Legacy V8 hook
D=/home/root/lg-tv-vibehack
[ ! -e "$D/home-enabled" ] || exit 0
if [ -f "$D/legacy-v8-armed" ]; then
  mv "$D/legacy-v8-armed" "$D/legacy-v8-trial" || exit 1
  mode=trial
elif [ -f "$D/legacy-v8-enabled" ]; then
  mode=enabled
else
  exit 0
fi
nohup /usr/bin/python -u "$D/legacy-home-v8.py" "$mode" >> /tmp/infiniti-legacy-v8.log 2>&1 </dev/null &
HOOK
    chmod 700 "$I"
    touch "$D/legacy-v8-armed"
    echo "One-shot cold boot trial armed; reboot manually. Confirm only after seeing launcher."
    ;;
  confirm)
    check
    [ -f "$D/legacy-v8-trial" ] && [ -f "$PROOF" ] && [ -f "$I" ] ||
      { echo "No successful trial recorded on this boot"; exit 1; }
    grep -qx 'foreground and render confirmed' "$PROOF" || { echo 'Render proof missing; re-arm and test V8.5'; exit 1; }
    touch "$D/legacy-v8-enabled"
    rm -f "$D/legacy-v8-trial" "$PROOF"
    echo "Confirmed. Persistent boot + Home observer starts on next cold boot."
    ;;
  smart-persistent-on)
    check
    no_input_hook || exit 1
    [ -f "$P" ] && [ -f "$D/legacy-v8-smart-return" ] || { echo 'Arm permanent and enable Smart Return first'; exit 1; }
    [ ! -e /tmp/infiniti-configd-supervisor.lock ] && [ ! -e "$D/configd-home-transaction" ] && [ ! -e "$D/configd-persistent-session" ] && [ ! -e /tmp/infiniti-legacy-v8-lock ] && [ ! -e /tmp/infiniti-update-lock ] && [ ! -e "$D/auto-update-enabled" ] || { echo 'Persistent opt-in requires clean next boot'; exit 1; }
    rm -f "$D/legacy-v8-wake" "$D/legacy-v8-permanent-wake"
    umask 077
    touch "$D/legacy-v8-smart-persistent"
    sync
    echo 'Experimental Persistent Return enabled for next boot; Wake OFF'
    ;;
  smart-persistent-off)
    rm -f "$D/legacy-v8-smart-persistent"
    sync
    ;;
  smart-return-on|permanent-wake-on)
    check
    no_input_hook || { echo 'Input Hook conflict'; exit 1; }
    [ -f "$P" ] && [ ! -e "$D/legacy-v8-enabled" ] || { echo 'Arm permanent mode first'; exit 1; }
    [ ! -e /tmp/infiniti-update-lock ] && [ ! -e "$D/auto-update-enabled" ] || exit 1
    umask 077
    if [ "$1" = smart-return-on ]; then
      touch "$D/legacy-v8-smart-return"
      echo 'Experimental Smart Return enabled for Miracast and Connection Wizard; inferred exit, not exact X event.'
    else
      [ ! -e "$D/legacy-v8-smart-persistent" ] && [ ! -e "$D/configd-persistent-session" ] || { echo 'Persistent Return requires Wake OFF'; exit 1; }
      touch "$D/legacy-v8-permanent-wake"
      echo 'Experimental wake enabled; only a surviving valid lease may launch.'
    fi
    ;;
  smart-return-off)
    rm -f "$D/legacy-v8-smart-return" "$D/legacy-v8-smart-persistent"
    sync
    ;;
  permanent-wake-off)
    rm -f "$D/legacy-v8-permanent-wake"
    ;;
  wake-on)
    check
    [ -f "$D/legacy-v8-enabled" ] || { echo "Confirm boot trial first"; exit 1; }
    touch "$D/legacy-v8-wake"
    echo "Experimental wake trigger enabled. Some standby states may not be observable."
    ;;
  wallpaper-on)
    check
    [ -f "$D/wallpaper-server.js" ] && [ -f "$D/wallpaper.html" ] && [ -f "$D/sync.js" ] || { echo "Missing wallpaper tools"; exit 1; }
    touch "$D/legacy-v8-wallpaper"
    nohup /usr/bin/node "$D/wallpaper-server.js" --legacy-managed >> /tmp/infiniti-wallpaper.log 2>&1 </dev/null &
    echo "Wallpaper service requested. Check /tmp/infiniti-wallpaper.log and refresh QR."
    ;;
  wallpaper-off)
    rm -f "$D/legacy-v8-wallpaper"
    ;;
  wake-off)
    rm -f "$D/legacy-v8-wake" "$D/legacy-v8-permanent-wake"
    ;;
  disable)
    rm -f "$D/legacy-v8-smart-return" "$D/legacy-v8-smart-persistent" "$D/legacy-v8-permanent-wake"
    audit_control DISABLE_INTENT
    rm -f "$P"
    sync
    if [ -d "$D/configd-home-transaction" ]; then
      /usr/bin/node "$D/configd-home.js" recover || exit 1
    fi
    rm -f "$D/legacy-v8-session" "$D/legacy-v8-armed" "$D/legacy-v8-trial" \
      "$D/legacy-v8-enabled" "$D/legacy-v8-wake" "$D/legacy-v8-wallpaper" "$D/legacy-v8-ribbon" "$D/legacy-v8-fast" "$PROOF"
    if [ -f "$I" ] && grep -q '^# Infiniti Legacy V8 hook$' "$I"; then
      rm -f "$I"
    fi
    if [ -f "$PI" ] && grep -qx '# Infiniti Configd supervisor hook' "$PI" && [ ! -d "$D/configd-home-transaction" ]; then rm -f "$PI"; fi
    audit_control DISABLED
    echo "V8 disarmed; observer exits after current bounded operation. Native Home untouched."
    ;;
  *) echo "Usage: $0 personal-backup|personal-restore|rescue|background-off|auto-update-on|auto-update-off|options-session|permanent-arm|permanent-off|configd-status|configd-trial|configd-recover|configd-diagnose|status|lsm-probe|fast-on|fast-off|ribbon-probe|ribbon-on|ribbon-off|watch|arm|confirm|smart-return-on|smart-return-off|smart-persistent-on|smart-persistent-off|permanent-wake-on|permanent-wake-off|wake-on|wake-off|wallpaper-on|wallpaper-off|disable"; exit 2 ;;
esac
