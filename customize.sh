SKIPUNZIP=0

[ ! "$MODPATH" ] && MODPATH=${0%/*}
DEVICE=$(getprop ro.product.vendor.device)
DEVICE2=$(getprop ro.product.device)
DEVICE3=$(getprop ro.build.product)
VERSION=$(getprop ro.build.version.release)
FILE_PATHS="/vendor/etc/dolby/dax-default.xml /system/vendor/etc/dolby/dax-default.xml /odm/etc/dolby/dax-default.xml"

file_exists=false
for path in $FILE_PATHS; do
    if [ -f "$path" ]; then
        file_exists=true
        break
    fi
done

ui_print ""
ui_print "  REDMI K80 Ultra 音质优化"
ui_print "  V7.0  by 菜徐鸡7"
ui_print ""
ui_print "  ▸ 检测设备…"

# 清理旧版本缓存
rm -f  "/data/local/tmp/k80u_audio.log"   2>/dev/null
rm -f  "/data/local/tmp/k80u_audio_done"  2>/dev/null
rm -rf "/data/local/tmp/k80u_audio_work"  2>/dev/null

# ============================================================
# 升级时保留用户的调音配置（4 个 Dolby XML + 属性配置文件）
# 检测到旧配置时用音量键询问:
#   音量[+] 或 电源键 = 保留我的调音
#   音量[-]           = 使用新版默认调音
#   15 秒未选择        = 默认保留
# 无人值守场景（ADB/自动化刷入）可提前放置重置标记文件
# k80u_reset_tuning（/sdcard/Download/ 或 /data/adb/）跳过询问
# ============================================================
OLD_MODDIR="/data/adb/modules/REDMI_K80_Ultra_audio"
PRESERVE_FILES="Link/odm/etc/dolby/dax-default.xml \
Link/odm/etc/dolby/dax-default-spatializer.xml \
vendor/etc/dolby/dax-default.xml \
vendor/etc/dolby/dax-default-spatializer.xml \
dolby_props.conf"

# 音量键选择: 返回 0=保留(音量+/电源) 1=重置(音量-) 超时默认使用新版
# 用 shell case 匹配而非 grep（toybox grep 不支持 \| 交替语法）
choose_port() {
    local start line
    command -v getevent >/dev/null 2>&1 || return 0   # getevent 不可用直接走默认
    start=$(date +%s)
    while true; do
        line=$(timeout 2 getevent -qlc 1 2>/dev/null)
        case "$line" in
            *KEY_VOLUMEUP*|*KEY_POWER*)     return 0 ;;
            *KEY_VOLUMEDOWN*)               return 1 ;;
        esac
        [ $(( $(date +%s) - start )) -ge 15 ] && return 1
    done
}

RESET_MARKER=""
[ -f "/sdcard/Download/k80u_reset_tuning" ] && RESET_MARKER="/sdcard/Download/k80u_reset_tuning"
[ -z "$RESET_MARKER" ] && [ -f "/data/adb/k80u_reset_tuning" ] && RESET_MARKER="/data/adb/k80u_reset_tuning"

# 检查旧模块是否有用户调音配置
USER_CFG_PRESENT=false
if [ -d "$OLD_MODDIR" ]; then
  for rel in $PRESERVE_FILES; do
    [ -f "$OLD_MODDIR/$rel" ] && USER_CFG_PRESENT=true
  done
fi

KEEP_CFG=true
if [ -n "$RESET_MARKER" ]; then
  rm -f "$RESET_MARKER" 2>/dev/null
  KEEP_CFG=false
  ui_print "  ✦ 检测到重置标记，将使用新版默认调音"
elif [ "$USER_CFG_PRESENT" = true ]; then
  ui_print ""
  ui_print "  ▸ 检测到已调好的配置文件，是否保留？"
  ui_print "    音量[+] 或 电源键 = 保留我的调音"
  ui_print "    音量[-]           = 使用新版默认调音"
  ui_print "    15 秒未选择将默认使用新版默认调音"
  if choose_port; then
    KEEP_CFG=true
    ui_print "  ✓ 已选择: 保留当前调音配置"
  else
    KEEP_CFG=false
    ui_print "  ✓ 已选择: 使用新版默认调音"
  fi
fi

if [ "$KEEP_CFG" = true ] && [ "$USER_CFG_PRESENT" = true ]; then
  kept=0
  for rel in $PRESERVE_FILES; do
    if [ -f "$OLD_MODDIR/$rel" ]; then
      cp -f "$OLD_MODDIR/$rel" "$MODPATH/$rel" 2>/dev/null && kept=$((kept+1))
    fi
  done
  [ "$kept" -gt 0 ] && ui_print "  ✦ 已保留 $kept 个调音配置文件"
fi

# 检测已安装版本
OLD_VER=""
for mod_path in "/data/adb/modules/REDMI_K80_Ultra_audio_plus" \
                "/data/adb/ksu/modules/REDMI_K80_Ultra_audio_plus" \
                "/data/adb/ap/modules/REDMI_K80_Ultra_audio_plus"; do
  if [ -f "$mod_path/module.prop" ]; then
    OLD_VER=$(grep '^version=' "$mod_path/module.prop" | cut -d= -f2)
    break
  fi
done
[ -n "$OLD_VER" ] && ui_print "  ✦ 检测到旧版本: $OLD_VER" || ui_print "  ✦ 全新安装"
sleep 0.3

# 找到匹配的设备代号
MATCHED_DEVICE=""
[ "$DEVICE"  = "dali" ] && MATCHED_DEVICE="$DEVICE"
[ -z "$MATCHED_DEVICE" ] && [ "$DEVICE2" = "dali" ] && MATCHED_DEVICE="$DEVICE2"
[ -z "$MATCHED_DEVICE" ] && [ "$DEVICE3" = "dali" ] && MATCHED_DEVICE="$DEVICE3"
[ -z "$MATCHED_DEVICE" ] && MATCHED_DEVICE="$DEVICE"
ui_print "  ✦ 设备: $MATCHED_DEVICE"
ui_print "  ✦ Android: $VERSION"
ui_print ""

if [ "$file_exists" = true ] && ( [ "$DEVICE" = "dali" ] || [ "$DEVICE2" = "dali" ] || [ "$DEVICE3" = "dali" ] ); then

ui_print "  ▸ Dolby 配置文件检测"
ui_print "  ✓ 检测通过，继续安装"
ui_print ""
ui_print "  REDMI K80 Ultra 专属调音"
ui_print "  紧实低频，中频自然，高解析，高频华丽，空气感强"
ui_print ""
ui_print "  ✓ 安装完成，重启生效"
ui_print ""

else

ui_print "  设备不兼容，已取消安装"
ui_print "  仅适配 REDMI K80 Ultra (dali)"
ui_print ""
abort

fi

echo "$(getprop ro.build.display.id)" > "$MODPATH/system_version"
rm -rf /data/system/package_cache/*

set_permissions() {
    set_perm_recursive $MODPATH 0 0 0755 0644
    [ -d "$MODPATH/vendor" ] && set_perm_recursive $MODPATH/vendor 0 0 0755 0644 u:object_r:vendor_configs_file:s0
    [ -d "$MODPATH/Link" ]   && set_perm_recursive $MODPATH/Link   0 0 0755 0644
    [ -d "$MODPATH/webroot" ] && set_perm_recursive $MODPATH/webroot 0 0 0755 0644
    [ -f "$MODPATH/post-fs-data.sh" ] && set_perm $MODPATH/post-fs-data.sh 0 0 0755
    [ -f "$MODPATH/service.sh" ] && set_perm $MODPATH/service.sh 0 0 0755
    [ -f "$MODPATH/uninstall.sh" ] && set_perm $MODPATH/uninstall.sh 0 0 0755
    [ -f "$MODPATH/webroot/backend.sh" ] && set_perm $MODPATH/webroot/backend.sh 0 0 0755
}

set_permissions