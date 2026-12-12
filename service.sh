#!/system/bin/sh
# REDMI K80 Ultra 音质优化 — service.sh — by 016.
# 说明：DAX3 只读取 /vendor/etc/dolby/dax-default.xml（开机时据此生成
#       /data/vendor/dolby/dax_sqlite3.db），不读取 persist.vendor.dolby.* 属性。
#       因此这里不做属性注入，参数以 XML 为准。

MODDIR=${0%/*}
LOG="/data/local/tmp/redmi_k80_ultra_audio.log"
echo "" > "$LOG"
log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> "$LOG"; }
log "service.sh 启动"

# WebUI 的参数记录文件（仅用于记录/展示，不再写入属性）
PROPS_CONF="$MODDIR/dolby_props.conf"
PROPS_DEFAULT="$MODDIR/dolby_props.default"

if [ ! -f "$PROPS_CONF" ] && [ -f "$PROPS_DEFAULT" ]; then
  cp "$PROPS_DEFAULT" "$PROPS_CONF" 2>/dev/null
  chmod 644 "$PROPS_CONF" 2>/dev/null
  log "已从 dolby_props.default 复制配置文件"
fi

log "跳过属性注入：DAX3 不读取 persist.vendor.dolby.*，实际参数由 XML 决定"
log "参数文件: $MODDIR/vendor/etc/dolby/dax-default.xml"
log "service.sh 完成"
