#!/system/bin/sh

MODDIR=${0%/*}
bind_tree() {
    local src_root="$1"
    local dst_root="$2"

    [ -d "$src_root" ] || return 0

    find "$src_root" -type f | while IFS= read -r src; do
        rel="${src#$src_root/}"
        dst="${dst_root%/}/$rel"

        [ -e "$dst" ] || continue

        mount --bind "$src" "$dst"
        restorecon "$dst" 2>/dev/null
    done
}

f="/odm/etc/audio/audio_lowpower_app_list.xml";[ -f "$f" ]&&mount --bind /dev/null "$f"

bind_tree "$MODDIR/Link" "/"
bind_tree "$MODDIR/vendor" "/vendor"
