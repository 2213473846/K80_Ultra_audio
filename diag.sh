#!/system/bin/sh
MODDIR="/data/adb/modules/REDMI_K80_Ultra_audio"
BACKEND="$MODDIR/webroot/backend.sh"

echo "========== 步骤1: 初始状态 =========="
echo "list_props: $(sh "$BACKEND" list_props | grep spectral.enable)"
echo "配置文件: $(grep '^persist.vendor.dolby.spectral.enable=' "$MODDIR/dolby_props.conf")"
echo "实际值:   $(getprop persist.vendor.dolby.spectral.enable)"
echo ""

echo "========== 步骤2: 点保存 (改成 1) =========="
sh "$BACKEND" set_prop persist.vendor.dolby.spectral.enable 1
echo ""
echo "保存后:"
echo "  list_props: $(sh "$BACKEND" list_props | grep spectral.enable)"
echo "  配置文件:   $(grep '^persist.vendor.dolby.spectral.enable=' "$MODDIR/dolby_props.conf")"
echo "  实际值:     $(getprop persist.vendor.dolby.spectral.enable)"
echo ""

echo "========== 步骤3: 点应用配置 (apply_props) =========="
sh "$BACKEND" apply_props
echo ""
echo "apply_props 后:"
echo "  实际值: $(getprop persist.vendor.dolby.spectral.enable)"
echo ""

echo "========== 步骤4: 点刷新属性 (list_props) =========="
echo "list_props: $(sh "$BACKEND" list_props | grep spectral.enable)"
echo ""

echo "========== 步骤5: 恢复原值 (改成 0) =========="
sh "$BACKEND" set_prop persist.vendor.dolby.spectral.enable 0
echo "恢复后实际值: $(getprop persist.vendor.dolby.spectral.enable)"
