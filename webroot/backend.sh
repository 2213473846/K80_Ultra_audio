#!/system/bin/sh
# ============================================================
# REDMI K80 Ultra 音质优化 — KSU WebUI GEQ 后端脚本
# 支持三种 EQ 类型：geq / ao (audio-optimizer) / ieq (balanced)
# 作者：菜徐鸡7& .016
# ============================================================

# 模块根目录（backend.sh 在 webroot/ 下，取上级目录）
SCRIPT_DIR=${0%/*}
MODDIR=${SCRIPT_DIR%/*}
[ -d "$MODDIR/Link" ] || MODDIR="/data/adb/modules/REDMI_K80_Ultra_audio"

# 4 个 XML 文件（dax-default + dax-default-spatializer，各 Link/odm 和 vendor 版本）
FILE1="$MODDIR/Link/odm/etc/dolby/dax-default.xml"
FILE2="$MODDIR/vendor/etc/dolby/dax-default.xml"
FILE3="$MODDIR/Link/odm/etc/dolby/dax-default-spatializer.xml"
FILE4="$MODDIR/vendor/etc/dolby/dax-default-spatializer.xml"
# 全部文件（所有 EQ 类型都修改这 4 个文件）
ALL_FILES="$FILE1 $FILE2 $FILE3 $FILE4"
FREQS="47 141 234 328 469 656 844 1031 1313 1688 2250 3000 3750 4688 5813 7125 9000 11250 13875 19688"
LOG="/data/local/tmp/redmi_k80_ultra_geq_webui.log"

# WebUI 属性配置文件（与 service.sh 共享，重启后保留用户修改）
PROPS_CONF="$MODDIR/dolby_props.conf"
PROPS_DEFAULT="$MODDIR/dolby_props.default"

# 导出/导入的配置文件清单（相对 MODDIR 的路径）
CONF_FILES="Link/odm/etc/dolby/dax-default.xml Link/odm/etc/dolby/dax-default-spatializer.xml vendor/etc/dolby/dax-default.xml vendor/etc/dolby/dax-default-spatializer.xml dolby_props.conf"

# resetprop 路径检测（兼容 Magisk/KSU/APatch）
RESETPROP=""
for rp in "/data/adb/magisk/resetprop" "/data/adb/ksu/bin/resetprop" "/data/adb/ap/bin/resetprop" "resetprop"; do
    [ -x "$rp" ] && { RESETPROP="$rp"; break; }
done
# 如果没找到可执行路径，尝试直接用 resetprop（可能在 PATH 中）
[ -z "$RESETPROP" ] && RESETPROP="resetprop"

# 设置属性（同时写入 persist 和非 persist）
set_prop() {
    [ -n "$RESETPROP" ] || return 1
    "$RESETPROP" "$1" "$2" 2>/dev/null
}

# 更新配置文件中的属性值（让 service.sh 重启后应用相同的值）
# 用法: update_props_conf "persist.vendor.dolby.xxx" "value"
update_props_conf() {
    local key="$1" value="$2"
    # 首次运行时从 default 复制
    [ -f "$PROPS_CONF" ] || { [ -f "$PROPS_DEFAULT" ] && cp "$PROPS_DEFAULT" "$PROPS_CONF" 2>/dev/null; }
    [ -f "$PROPS_CONF" ] || return 1
    # key 已存在则替换，不存在则追加
    if grep -q "^${key}=" "$PROPS_CONF" 2>/dev/null; then
        sed "s|^${key}=.*|${key}=${value}|" "$PROPS_CONF" > "${PROPS_CONF}.tmp" 2>/dev/null
        cat "${PROPS_CONF}.tmp" > "$PROPS_CONF" 2>/dev/null
        rm -f "${PROPS_CONF}.tmp"
    else
        echo "${key}=${value}" >> "$PROPS_CONF"
    fi
}

log() {
    # 日志超过 256KB 自动清空，避免无限增长
    if [ -f "$LOG" ]; then
        [ "$(wc -c < "$LOG" 2>/dev/null)" -gt 262144 ] 2>/dev/null && : > "$LOG"
    fi
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> "$LOG"
}

get_first_file() {
    # 优先读 /vendor 那份（设备实际挂载生效的文件），Link/odm 作为兜底
    if [ -f "$FILE2" ]; then echo "$FILE2"
    elif [ -f "$FILE1" ]; then echo "$FILE1"
    else echo ""; fi
}

# ============================================================
# GEQ（图形均衡器）— gain 范围 -12~+12
# ============================================================
read_geq() {
    f=$(get_first_file)
    [ -z "$f" ] && { echo "ERROR: 未找到 XML"; return 1; }
    sed -n '/<preset id="0" type="geq">/,/<\/preset>/p' "$f" 2>/dev/null | \
        grep -o 'gain="[^"]*"' | sed 's/gain="//;s/"//' | tr '\n' ' '
    echo ""
}

write_geq() {
    values="$1"
    set -- $values
    i=1
    for freq in $FREQS; do
        eval "gain=\${$i}"
        [ "$gain" -gt 12 ] 2>/dev/null && gain=12
        [ "$gain" -lt -12 ] 2>/dev/null && gain=-12
        for f in $ALL_FILES; do
            [ -f "$f" ] || continue
            # 用 cat 写回原文件保持 inode（mount --bind 立即生效）
            sed "s|<band_geq frequency=\"$freq\" gain=\"[^\"]*\"|<band_geq frequency=\"$freq\" gain=\"$gain\"|g" "$f" > "${f}.tmp" 2>/dev/null
            cat "${f}.tmp" > "$f" 2>/dev/null
            rm -f "${f}.tmp"
        done
        i=$((i+1))
    done
    echo "OK"
}

# ============================================================
# audio-optimizer（音频优化器）— gain 范围 -50~+50
# 修改所有 tuning 中的 audio-optimizer-bands
# ============================================================
read_ao() {
    f=$(get_first_file)
    [ -z "$f" ] && { echo "ERROR: 未找到 XML"; return 1; }
    # 只取第一个 audio-optimizer-bands 块（避免把下一个 tuning 的频段也算进来）
    awk '/<audio-optimizer-bands>/{s=1} s{print} /<\/audio-optimizer-bands>/{exit}' "$f" 2>/dev/null | \
        grep -o 'gain_left="[^"]*"' | sed 's/gain_left="//;s/"//' | tr '\n' ' '
    echo ""
}

write_ao() {
    values="$1"
    set -- $values
    i=1
    for freq in $FREQS; do
        eval "gain=\${$i}"
        [ "$gain" -gt 50 ] 2>/dev/null && gain=50
        [ "$gain" -lt -50 ] 2>/dev/null && gain=-50
        # 修改全部 4 个文件（spatializer 左右声道已统一）
        for f in $ALL_FILES; do
            [ -f "$f" ] || continue
            # 用 cat 写回原文件保持 inode（mount --bind 立即生效）
            sed "s|<band_optimizer frequency=\"$freq\" gain_left=\"[^\"]*\" gain_right=\"[^\"]*\"|<band_optimizer frequency=\"$freq\" gain_left=\"$gain\" gain_right=\"$gain\"|g" "$f" > "${f}.tmp" 2>/dev/null
            cat "${f}.tmp" > "$f" 2>/dev/null
            rm -f "${f}.tmp"
        done
        i=$((i+1))
    done
    echo "OK"
}

# ============================================================
# IEQ preset — target 范围 -300~+300
# 支持三种 preset: 1=detailed, 2=balanced, 3=warm
# ============================================================
read_ieq() {
    pid="${2:-2}"  # 默认 balanced
    f=$(get_first_file)
    [ -z "$f" ] && { echo "ERROR: 未找到 XML"; return 1; }
    # 提取指定 preset 的 target 值
    awk -v pid="$pid" '
        $0 ~ "<preset id=\""pid"\"" && /type="ieq"/{in_preset=1}
        /<\/preset>/{if(in_preset) in_preset=0}
        in_preset && /target=/{
            match($0, /target="[^"]*"/)
            s=substr($0, RSTART+8, RLENGTH-9)
            print s
        }
    ' "$f" 2>/dev/null | tr '\n' ' '
    echo ""
}

write_ieq() {
    values="$1"
    pid="${2:-2}"  # 默认 balanced
    set -- $values
    i=1
    for freq in $FREQS; do
        eval "target=\${$i}"
        [ "$target" -gt 300 ] 2>/dev/null && target=300
        [ "$target" -lt -300 ] 2>/dev/null && target=-300
        for f in $ALL_FILES; do
            [ -f "$f" ] || continue
            # 用 cat 写回原文件保持 inode（mount --bind 立即生效）
            awk -v freq="$freq" -v target="$target" -v pid="$pid" '
                $0 ~ "<preset id=\""pid"\"" && /type="ieq"/{in_preset=1}
                /<\/preset>/{if(in_preset) in_preset=0}
                in_preset && $0 ~ "frequency=\""freq"\""{
                    gsub(/target="[^"]*"/, "target=\""target"\"")
                }
                {print}
            ' "$f" > "${f}.tmp" 2>/dev/null
            cat "${f}.tmp" > "$f" 2>/dev/null
            rm -f "${f}.tmp"
        done
        i=$((i+1))
    done
    echo "OK"
}

# ============================================================
# 通用操作
# ============================================================
reset_geq() { write_geq "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0"; }
reset_ao()  { backup_all >/dev/null 2>&1; write_ao  "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0"; }
reset_ieq() { write_ieq "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0" "${2:-2}"; }

# ============================================================
# IEQ 开关 — 启用/禁用所有 ieq-enable
# ============================================================
ieq_status() {
    f=$(get_first_file)
    [ -z "$f" ] && { echo "ERROR"; return 1; }
    # 统计 ieq-enable=true 的数量
    total=$(grep -c 'ieq-enable' "$f" 2>/dev/null)
    enabled=$(grep -c 'ieq-enable value="true"' "$f" 2>/dev/null)
    echo "total=$total enabled=$enabled"
}

ieq_enable() {
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        sed 's|<ieq-enable value="false"/>|<ieq-enable value="true"/>|g; s|<ieq-enable value="false" />|<ieq-enable value="true"/>|g' "$f" > "${f}.tmp" 2>/dev/null
        cat "${f}.tmp" > "$f" 2>/dev/null
        rm -f "${f}.tmp"
    done
    echo "OK"
}

ieq_disable() {
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        sed 's|<ieq-enable value="true"/>|<ieq-enable value="false"/>|g; s|<ieq-enable value="true" />|<ieq-enable value="false"/>|g' "$f" > "${f}.tmp" 2>/dev/null
        cat "${f}.tmp" > "$f" 2>/dev/null
        rm -f "${f}.tmp"
    done
    echo "OK"
}

# ============================================================
# bass-enhancer — boost 范围 0~200
# 读取/修改所有 tuning 的 bass-enhancer-boost
# ============================================================
read_bass() {
    f=$(get_first_file)
    [ -z "$f" ] && { echo "ERROR"; return 1; }
    # 读取第一个 bass-enhancer-boost 值
    grep -o 'bass-enhancer-boost value="[^"]*"' "$f" 2>/dev/null | head -1 | \
        sed 's/bass-enhancer-boost value="//;s/"//'
    echo ""
}

write_bass() {
    boost="$1"
    [ "$boost" -gt 200 ] 2>/dev/null && boost=200
    [ "$boost" -lt 0 ] 2>/dev/null && boost=0
    # 修改 XML 文件
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        sed "s|<bass-enhancer-boost value=\"[^\"]*\"|<bass-enhancer-boost value=\"$boost\"|g" "$f" > "${f}.tmp" 2>/dev/null
        cat "${f}.tmp" > "$f" 2>/dev/null
        rm -f "${f}.tmp"
    done
    # 同时修改属性（属性优先级高于 XML，立即生效）+ 持久化到配置文件
    set_prop persist.vendor.dolby.bass.boost "$boost"
    update_props_conf "persist.vendor.dolby.bass.boost" "$boost"
    log "bass-enhancer-boost = $boost (XML + prop + conf)"
    echo "OK"
}

bass_status() {
    f=$(get_first_file)
    [ -z "$f" ] && { echo "ERROR"; return 1; }
    total=$(grep -c 'bass-enhancer-enable' "$f" 2>/dev/null)
    enabled=$(grep -c 'bass-enhancer-enable value="true"' "$f" 2>/dev/null)
    boost=$(grep -o 'bass-enhancer-boost value="[^"]*"' "$f" 2>/dev/null | head -1 | sed 's/bass-enhancer-boost value="//;s/"//')
    echo "total=$total enabled=$enabled boost=$boost"
}

bass_enable() {
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        sed 's|<bass-enhancer-enable value="false"/>|<bass-enhancer-enable value="true"/>|g; s|<bass-enhancer-enable value="false" />|<bass-enhancer-enable value="true"/>|g' "$f" > "${f}.tmp" 2>/dev/null
        cat "${f}.tmp" > "$f" 2>/dev/null
        rm -f "${f}.tmp"
    done
    set_prop persist.vendor.dolby.bass.boost 1
    update_props_conf "persist.vendor.dolby.bass.boost" 1
    echo "OK"
}

bass_disable() {
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        sed 's|<bass-enhancer-enable value="true"/>|<bass-enhancer-enable value="false"/>|g; s|<bass-enhancer-enable value="true" />|<bass-enhancer-enable value="false"/>|g' "$f" > "${f}.tmp" 2>/dev/null
        cat "${f}.tmp" > "$f" 2>/dev/null
        rm -f "${f}.tmp"
    done
    set_prop persist.vendor.dolby.bass.boost 0
    update_props_conf "persist.vendor.dolby.bass.boost" 0
    echo "OK"
}

# ============================================================
# dialog-enhancer — amount 范围 0~12
# 读取/修改所有 profile 的 dialog-enhancer-amount
# ============================================================
read_dialog() {
    f=$(get_first_file)
    [ -z "$f" ] && { echo "ERROR"; return 1; }
    # 读取第一个 dialog-enhancer-amount 值
    grep -o 'dialog-enhancer-amount value="[^"]*"' "$f" 2>/dev/null | head -1 | \
        sed 's/dialog-enhancer-amount value="//;s/"//'
    echo ""
}

write_dialog() {
    amount="$1"
    [ "$amount" -gt 12 ] 2>/dev/null && amount=12
    [ "$amount" -lt 0 ] 2>/dev/null && amount=0
    # 修改 XML 文件
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        sed "s|<dialog-enhancer-amount value=\"[^\"]*\"|<dialog-enhancer-amount value=\"$amount\"|g" "$f" > "${f}.tmp" 2>/dev/null
        cat "${f}.tmp" > "$f" 2>/dev/null
        rm -f "${f}.tmp"
    done
    # 同时修改属性 + 持久化到配置文件
    set_prop persist.vendor.dolby.dialog.enhancer.amount "$amount"
    update_props_conf "persist.vendor.dolby.dialog.enhancer.amount" "$amount"
    log "dialog-enhancer-amount = $amount (XML + prop + conf)"
    echo "OK"
}

dialog_status() {
    f=$(get_first_file)
    [ -z "$f" ] && { echo "ERROR"; return 1; }
    total=$(grep -c 'dialog-enhancer-enable' "$f" 2>/dev/null)
    enabled=$(grep -c 'dialog-enhancer-enable value="true"' "$f" 2>/dev/null)
    amount=$(grep -o 'dialog-enhancer-amount value="[^"]*"' "$f" 2>/dev/null | head -1 | sed 's/dialog-enhancer-amount value="//;s/"//')
    echo "total=$total enabled=$enabled amount=$amount"
}

dialog_enable() {
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        sed 's|<dialog-enhancer-enable value="false"/>|<dialog-enhancer-enable value="true"/>|g; s|<dialog-enhancer-enable value="false" />|<dialog-enhancer-enable value="true"/>|g' "$f" > "${f}.tmp" 2>/dev/null
        cat "${f}.tmp" > "$f" 2>/dev/null
        rm -f "${f}.tmp"
    done
    set_prop persist.vendor.dolby.dialog.enhancer.enable 1
    update_props_conf "persist.vendor.dolby.dialog.enhancer.enable" 1
    echo "OK"
}

dialog_disable() {
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        sed 's|<dialog-enhancer-enable value="true"/>|<dialog-enhancer-enable value="false"/>|g; s|<dialog-enhancer-enable value="true" />|<dialog-enhancer-enable value="false"/>|g' "$f" > "${f}.tmp" 2>/dev/null
        cat "${f}.tmp" > "$f" 2>/dev/null
        rm -f "${f}.tmp"
    done
    # 同时禁用属性 + 持久化
    set_prop persist.vendor.dolby.dialog.enhancer.enable 0
    update_props_conf "persist.vendor.dolby.dialog.enhancer.enable" 0
    echo "OK"
}

# ============================================================
# XML 写入工具 — DAX3 只读 XML / dax_sqlite3.db，不读 persist 属性
#   xml_set <tag> <value>         修改 4 个 XML 里的 <tag value="...">
#   xml_set_ao_band <freq> <gain> 修改 audio-optimizer 指定频段增益
# ============================================================
xml_set() {
    _tag="$1"
    _val="$2"
    _ok=0
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        sed "s|<${_tag} value=\"[^\"]*\"|<${_tag} value=\"${_val}\"|g" "$f" > "${f}.tmp" 2>/dev/null || { rm -f "${f}.tmp"; continue; }
        cat "${f}.tmp" > "$f" 2>/dev/null && _ok=$((_ok+1))
        rm -f "${f}.tmp"
    done
    echo "$_ok"
}

xml_set_ao_band() {
    _band="$1"
    _gain="$2"
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        sed "s|<band_optimizer frequency=\"${_band}\" gain_left=\"[^\"]*\" gain_right=\"[^\"]*\"/>|<band_optimizer frequency=\"${_band}\" gain_left=\"${_gain}\" gain_right=\"${_gain}\"/>|g" "$f" > "${f}.tmp" 2>/dev/null || { rm -f "${f}.tmp"; continue; }
        cat "${f}.tmp" > "$f" 2>/dev/null
        rm -f "${f}.tmp"
    done
}

# ============================================================
# Virtualizer 虚拟器 — 写入 XML 的 virtualizer-enable
# amount 0=关, >0=开（DAX3 无独立强度参数，仅开关）
# ============================================================
read_virtualizer() {
    f="$FILE2"
    [ -f "$f" ] || f=$(get_first_file)
    [ -f "$f" ] || { echo "0"; return; }
    v=$(grep -m1 -o '<virtualizer-enable value="[a-z]*"' "$f" 2>/dev/null | sed 's/.*value="//;s/"//')
    if [ "$v" = "true" ]; then echo "2"; else echo "0"; fi
}

write_virtualizer() {
    amount="$1"
    [ "$amount" -gt 12 ] 2>/dev/null && amount=12
    [ "$amount" -lt 0 ] 2>/dev/null && amount=0
    if [ "$amount" -gt 0 ]; then en=true; en_num=1; else en=false; en_num=0; fi
    n=$(xml_set virtualizer-enable "$en")
    set_prop persist.vendor.dolby.virtualizer.enable "$en_num"
    set_prop persist.vendor.dolby.virtualizer.amount "$amount"
    update_props_conf "persist.vendor.dolby.virtualizer.amount" "$amount"
    log "virtualizer -> XML virtualizer-enable=$en ($n 个文件, amount=$amount)"
    echo "OK"
}

virtualizer_status() {
    f="$FILE2"
    [ -f "$f" ] || f=$(get_first_file)
    v=$(grep -m1 -o '<virtualizer-enable value="[a-z]*"' "$f" 2>/dev/null | sed 's/.*value="//;s/"//')
    if [ "$v" = "true" ]; then enable=1; amount=2; else enable=0; amount=0; fi
    echo "enable=$enable amount=$amount"
}

virtualizer_enable()  { xml_set virtualizer-enable true >/dev/null; set_prop persist.vendor.dolby.virtualizer.enable 1; update_props_conf "persist.vendor.dolby.virtualizer.enable" 1; log "virtualizer -> XML true"; echo "OK"; }
virtualizer_disable() { xml_set virtualizer-enable false >/dev/null; set_prop persist.vendor.dolby.virtualizer.enable 0; update_props_conf "persist.vendor.dolby.virtualizer.enable" 0; log "virtualizer -> XML false"; echo "OK"; }

# ============================================================
# Spectral 频谱增强 — 写入 XML 的 audio-optimizer 高频段
# boost 0~12 → 9000/11250/13875/19688Hz 各 +0~+6dB
# ============================================================
read_spectral() {
    f="$FILE2"
    [ -f "$f" ] || f=$(get_first_file)
    [ -f "$f" ] || { echo "0"; return; }
    g=$(grep -m1 -o 'frequency="9000" gain_left="[0-9-]*"' "$f" 2>/dev/null | sed 's/.*gain_left="//;s/"//')
    [ -z "$g" ] && g=0
    echo $((g * 2))
}

write_spectral() {
    boost="$1"
    [ "$boost" -gt 12 ] 2>/dev/null && boost=12
    [ "$boost" -lt 0 ] 2>/dev/null && boost=0
    g=$((boost / 2))
    for b in 9000 11250 13875 19688; do xml_set_ao_band "$b" "$g"; done
    if [ "$boost" -gt 0 ]; then en=1; else en=0; fi
    set_prop persist.vendor.dolby.spectral.enable "$en"
    set_prop persist.vendor.dolby.spectral.boost "$boost"
    update_props_conf "persist.vendor.dolby.spectral.boost" "$boost"
    log "spectral -> XML 高频段增益 ${g}dB (boost=$boost)"
    echo "OK"
}

spectral_status() {
    boost=$(read_spectral)
    [ -z "$boost" ] && boost=0
    if [ "$boost" -gt 0 ]; then enable=1; else enable=0; fi
    echo "enable=$enable boost=$boost"
}

spectral_enable()  { write_spectral 4 >/dev/null; echo "OK"; }
spectral_disable() { write_spectral 0 >/dev/null; echo "OK"; }

# ============================================================
# Volume Leveler 音量调节器 — 写入 XML 的 volume-leveler-*
# amount (0~12)：0=关，>0=开
# ============================================================
read_volumeleveler() {
    f="$FILE2"
    [ -f "$f" ] || f=$(get_first_file)
    [ -f "$f" ] || { echo "0"; return; }
    a=$(grep -m1 -o 'volume-leveler-amount value="[0-9-]*"' "$f" 2>/dev/null | sed 's/.*value="//;s/"//')
    [ -z "$a" ] && a=0
    [ "$a" -lt 0 ] 2>/dev/null && a=0
    echo "$a"
}

write_volumeleveler() {
    amount="$1"
    [ "$amount" -gt 12 ] 2>/dev/null && amount=12
    [ "$amount" -lt 0 ] 2>/dev/null && amount=0
    if [ "$amount" -gt 0 ]; then en=true; en_num=1; else en=false; en_num=0; fi
    xml_set volume-leveler-enable "$en" >/dev/null
    xml_set volume-leveler-amount "$amount" >/dev/null
    set_prop persist.vendor.dolby.volume.leveler.enable "$en_num"
    set_prop persist.vendor.dolby.volume.leveler.amount "$amount"
    update_props_conf "persist.vendor.dolby.volume.leveler.amount" "$amount"
    log "volumeleveler -> XML enable=$en amount=$amount"
    echo "OK"
}

volumeleveler_status() {
    f="$FILE2"
    [ -f "$f" ] || f=$(get_first_file)
    v=$(grep -m1 -o '<volume-leveler-enable value="[a-z]*"' "$f" 2>/dev/null | sed 's/.*value="//;s/"//')
    if [ "$v" = "true" ]; then enable=1; else enable=0; fi
    amount=$(read_volumeleveler)
    [ -z "$amount" ] && amount=0
    echo "enable=$enable amount=$amount"
}

volumeleveler_enable()  { xml_set volume-leveler-enable true >/dev/null; set_prop persist.vendor.dolby.volume.leveler.enable 1; update_props_conf "persist.vendor.dolby.volume.leveler.enable" 1; log "volumeleveler -> XML true"; echo "OK"; }
volumeleveler_disable() { xml_set volume-leveler-enable false >/dev/null; set_prop persist.vendor.dolby.volume.leveler.enable 0; update_props_conf "persist.vendor.dolby.volume.leveler.enable" 0; log "volumeleveler -> XML false"; echo "OK"; }

backup_geq() {
    backed=0
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        cp "$f" "$f.webui_bak" 2>/dev/null && backed=1
    done
    [ "$backed" = "1" ] && echo "OK" || echo "ERROR: 备份失败"
}

restore_geq() {
    restored=0
    for f in $ALL_FILES; do
        if [ -f "${f}.webui_bak" ]; then
            # 用 cat 保持 inode（mount --bind 立即生效）
            cat "${f}.webui_bak" > "$f" 2>/dev/null && restored=1
        fi
    done
    [ "$restored" = "1" ] && echo "OK" || echo "ERROR: 未找到备份"
}

check_backup() {
    for f in $ALL_FILES; do
        [ -f "${f}.webui_bak" ] && { echo "EXISTS"; return 0; }
    done
    echo "NONE"
}

# ============================================================
# 配置导出/导入 — 将当前全部调音打包/恢复
# 包含: 4 个 Dolby XML（IEQ/GEQ/AO/音效参数/高级调音）+ dolby_props.conf
# 用法: export [目标路径] / import [源路径]
# 默认路径: /sdcard/Download/k80u_tuning_export.tar.gz
# ============================================================
config_export() {
    local dest="$1"
    [ -z "$dest" ] && dest="/sdcard/Download/k80u_tuning_export.tar.gz"

    # 确保 conf 存在（首次使用前从 default 生成）
    if [ ! -f "$PROPS_CONF" ] && [ -f "$PROPS_DEFAULT" ]; then
        cp "$PROPS_DEFAULT" "$PROPS_CONF" 2>/dev/null
    fi

    local files="" rel
    for rel in $CONF_FILES; do
        [ -f "$MODDIR/$rel" ] && files="$files $rel"
    done
    [ -z "$files" ] && { echo "ERROR: 未找到可导出的配置文件"; return 0; }

    local dir="${dest%/*}"
    [ "$dir" = "$dest" ] && dir="."
    mkdir -p "$dir" 2>/dev/null
    [ -d "$dir" ] || { echo "ERROR: 目录不存在且无法创建: $dir"; return 0; }

    if ! tar -czf "$dest" -C "$MODDIR" $files 2>/dev/null; then
        echo "ERROR: 打包失败（路径可能不可写，可尝试 /data/local/tmp/ 目录）"
        return 0
    fi

    local size
    size=$(wc -c < "$dest" 2>/dev/null | tr -d ' ')
    log "导出配置: $dest ($size 字节)"
    echo "OK: 已导出到 $dest ($size 字节)"
    echo "包含: 4 个 Dolby XML + dolby_props.conf"
}

config_import() {
    local src="$1"
    local mode="$2"   # 空=导入并自动应用; stage=仅导入文件不应用
    [ -z "$src" ] && src="/sdcard/Download/k80u_tuning_export.tar.gz"
    [ -f "$src" ] || { echo "ERROR: 文件不存在: $src"; return 0; }

    # 预检包内容（防路径穿越，只允许白名单路径）
    local listing
    listing=$(tar -tzf "$src" 2>/dev/null || tar -tf "$src" 2>/dev/null)
    [ -z "$listing" ] && { echo "ERROR: 无法读取配置包（文件损坏或非 tar 格式）"; return 0; }
    if echo "$listing" | grep -vE '^(Link/|vendor/|dolby_props\.conf)' | grep -q .; then
        echo "ERROR: 配置包内含异常路径，已拒绝导入"
        return 0
    fi

    # 解压到临时目录
    local tmpdir="/data/local/tmp/k80u_import_tmp"
    rm -rf "$tmpdir" 2>/dev/null
    mkdir -p "$tmpdir" 2>/dev/null
    if ! tar -xzf "$src" -C "$tmpdir" 2>/dev/null; then
        tar -xf "$src" -C "$tmpdir" 2>/dev/null || {
            rm -rf "$tmpdir" 2>/dev/null
            echo "ERROR: 解压失败，文件可能损坏"
            return 0
        }
    fi

    # 校验后用 cat 写回（保持 inode，bind mount 立即生效）
    local restored=0 skipped=0 rel
    for rel in $CONF_FILES; do
        [ -f "$tmpdir/$rel" ] || continue
        case "$rel" in
            *.xml)
                grep -q '<device_data' "$tmpdir/$rel" 2>/dev/null || {
                    skipped=$((skipped+1)); continue; }
                ;;
            *.conf)
                grep -q '=' "$tmpdir/$rel" 2>/dev/null || {
                    skipped=$((skipped+1)); continue; }
                ;;
        esac
        if cat "$tmpdir/$rel" > "$MODDIR/$rel" 2>/dev/null; then
            restored=$((restored+1))
        else
            skipped=$((skipped+1))
        fi
    done
    rm -rf "$tmpdir" 2>/dev/null

    [ "$restored" -eq 0 ] && { echo "ERROR: 配置包内无有效文件（跳过 $skipped 个）"; return 0; }
    chmod 644 "$MODDIR/dolby_props.conf" 2>/dev/null
    log "导入配置: $src（恢复 $restored 个，跳过 $skipped 个，mode=$mode）"

    if [ "$mode" = "stage" ]; then
        # 仅导入文件，不应用（等待用户点击"应用"按钮）
        echo "OK: 已导入 $restored 个文件（未应用），点击「应用配置」生效"
    else
        # 应用属性并重启音频服务（免重启手机生效）
        apply_props >/dev/null 2>&1
        apply_changes >/dev/null 2>&1
        echo "OK: 已导入 $restored 个文件并应用，音频服务已重启"
    fi
    if [ "$skipped" -gt 0 ]; then
        echo "警告: $skipped 个文件校验失败被跳过"
    fi
    return 0
}

# 应用已导入的配置（配合 stage 模式使用，由 WebUI「应用配置」按钮调用）
import_apply() {
    # 只做一次重挂载 + 重启音频服务（apply_props 内部也会调用 apply_changes，避免重复挂载）
    apply_changes >/dev/null 2>&1
    log "应用已导入的配置（重新挂载 XML + 重启音频服务）"
    echo "OK: XML 已重新挂载并重启音频服务；重启设备后真正生效"
}

# ============================================================
# 整包备份 / 还原（最多保留最近 5 份）
# ============================================================
BACKUP_ROOT="$MODDIR/backup"
backup_all() {
    ts=$(date +%Y%m%d_%H%M%S)
    dest="$BACKUP_ROOT/$ts"
    mkdir -p "$dest" 2>/dev/null
    n=0
    for rel in $CONF_FILES; do
        [ -f "$MODDIR/$rel" ] || continue
        mkdir -p "$dest/$(dirname "$rel")" 2>/dev/null
        cp "$MODDIR/$rel" "$dest/$rel" 2>/dev/null && n=$((n+1))
    done
    ls -t "$BACKUP_ROOT" 2>/dev/null | tail -n +6 | while read d; do rm -rf "$BACKUP_ROOT/$d"; done
    log "备份完成: $dest ($n 个文件)"
    echo "OK: 已备份 $n 个文件到 backup/$ts"
}

restore_latest() {
    latest=$(ls -t "$BACKUP_ROOT" 2>/dev/null | head -1)
    [ -z "$latest" ] && { echo "ERROR: 没有可用的备份"; return 0; }
    n=0
    for rel in $CONF_FILES; do
        [ -f "$BACKUP_ROOT/$latest/$rel" ] || continue
        cat "$BACKUP_ROOT/$latest/$rel" > "$MODDIR/$rel" 2>/dev/null && n=$((n+1))
    done
    apply_changes >/dev/null 2>&1
    log "已还原备份 $latest ($n 个文件)"
    echo "OK: 已还原 backup/$latest（$n 个文件），重启设备后真正生效"
}

# ============================================================
# 配置导出/导入（base64 模式，供 WebUI 文件选择框使用）
# 导出: 打包后输出 base64（前端转成文件下载）
# 导入: 前端分片上传 base64，解码后走 config_import 校验流程
# ============================================================
EXPORT_TMP="/data/local/tmp/k80u_export.tar.gz"
IMPORT_B64="/data/local/tmp/k80u_import.b64"
IMPORT_TMP="/data/local/tmp/k80u_import.tar.gz"

# 导出并输出 base64（输出格式: OK 行 + B64_BEGIN/数据/B64_END）
export_b64() {
    local dest="$1"
    [ -z "$dest" ] && dest="/sdcard/Download/k80u_tuning_export.tar.gz"
    local out
    out=$(config_export "$dest")
    case "$out" in
        OK*) ;;
        *)  echo "$out"; return 0 ;;
    esac
    echo "OK: $dest"
    echo "B64_BEGIN"
    base64 "$dest" 2>/dev/null | tr -d '\n'
    echo ""
    echo "B64_END"
}

# 开始 base64 上传（清空临时文件）
import_b64_start() {
    : > "$IMPORT_B64" 2>/dev/null || { echo "ERROR: 无法创建临时文件"; return 0; }
    echo "OK"
}

# 追加一段 base64 数据（base64 字符集不含单引号，单引号包裹安全）
import_b64_chunk() {
    [ -n "$1" ] || { echo "OK 0"; return 0; }
    printf '%s' "$1" >> "$IMPORT_B64" 2>/dev/null || { echo "ERROR: 写入临时文件失败"; return 0; }
    echo "OK $(wc -c < "$IMPORT_B64" 2>/dev/null | tr -d ' ')"
}

# 结束上传，解码并导入配置（stage 模式：不自动应用，等待「应用配置」按钮）
import_b64_finish() {
    [ -f "$IMPORT_B64" ] || { echo "ERROR: 没有上传数据"; return 0; }
    rm -f "$IMPORT_TMP" 2>/dev/null
    base64 -d "$IMPORT_B64" > "$IMPORT_TMP" 2>/dev/null
    if [ ! -s "$IMPORT_TMP" ]; then
        rm -f "$IMPORT_B64" "$IMPORT_TMP" 2>/dev/null
        echo "ERROR: base64 解码失败（文件可能损坏）"
        return 0
    fi
    rm -f "$IMPORT_B64" 2>/dev/null
    config_import "$IMPORT_TMP" stage
    rm -f "$IMPORT_TMP" 2>/dev/null
    return 0
}

# 从路径导入配置（stage 模式：不自动应用，与文件选择导入流程一致）
import_path() {
    [ -n "$1" ] || { echo "ERROR: 请提供配置文件路径"; return 0; }
    [ -f "$1" ] || { echo "ERROR: 文件不存在: $1"; return 0; }
    config_import "$1" stage
}

get_status() {
    echo "=== 模块状态 ==="
    [ -f "$MODDIR/module.prop" ] && grep -E '^(id|name|version|versionCode)=' "$MODDIR/module.prop" || echo "ERROR: 模块未安装"
    echo ""
    echo "=== XML 文件状态（共 4 个）==="
    n=0
    for f in $ALL_FILES; do
        n=$((n+1))
        if [ -f "$f" ]; then
            echo "FILE$n OK: $f ($(wc -l < "$f") 行)"
        else
            echo "FILE$n MISSING: $f"
        fi
    done
    echo ""
    echo "=== IEQ balanced (preset id=2) ==="
    read_ieq
    echo ""
    echo "=== GEQ (preset id=0) ==="
    read_geq
    echo ""
    echo "=== MODDIR ==="
    echo "MODDIR=$MODDIR"
}

# 获取机型名称（优先营销名，如 "REDMI K80 Ultra"；无则回退 品牌+型号）
get_device_model() {
    local name
    name=$(getprop ro.product.marketname 2>/dev/null | tr -d '\r')
    [ -z "$name" ] && name=$(getprop ro.marketname 2>/dev/null | tr -d '\r')
    if [ -z "$name" ]; then
        local brand model
        brand=$(getprop ro.product.brand 2>/dev/null | tr -d '\r')
        model=$(getprop ro.product.model 2>/dev/null | tr -d '\r')
        name="$brand $model"
    fi
    [ -z "$name" ] && { echo "ERROR: 无法获取机型"; return 0; }
    echo "OK: $name"
}

apply_changes() {
    log "开始应用更改..."

    # 1. 重新挂载 bind（确保 mount --bind 的目标看到最新内容）
    # 虽然用 cat 保持 inode，但重新挂载更保险
    for src in "$FILE1" "$FILE2" "$FILE3" "$FILE4"; do
        [ -f "$src" ] || continue
        case "$src" in
            */Link/odm/etc/dolby/dax-default.xml)
                dst="/odm/etc/dolby/dax-default.xml" ;;
            */Link/odm/etc/dolby/dax-default-spatializer.xml)
                dst="/odm/etc/dolby/dax-default-spatializer.xml" ;;
            */vendor/etc/dolby/dax-default.xml)
                dst="/vendor/etc/dolby/dax-default.xml" ;;
            */vendor/etc/dolby/dax-default-spatializer.xml)
                dst="/vendor/etc/dolby/dax-default-spatializer.xml" ;;
            *)
                continue ;;
        esac
        # 先 umount 再 mount（如果已挂载）
        umount "$dst" 2>/dev/null
        mount --bind "$src" "$dst" 2>/dev/null
        restorecon "$dst" 2>/dev/null
        log "重新挂载: $src -> $dst"
    done

    # 2. kill Dolby 相关进程（系统会自动重启它们）
    # 实际进程名（从 ps -A 获取）：
    #   vendor.dolby.dms.service
    #   vendor.dolby.media.c2-default-service-dax
    #   vendor.dolby.media.c2-service-vision
    killall -9 vendor.dolby.dms.service 2>/dev/null
    killall -9 vendor.dolby.media.c2-default-service-dax 2>/dev/null
    killall -9 vendor.dolby.media.c2-service-vision 2>/dev/null
    # 兼容旧名称
    killall -9 dax_service 2>/dev/null
    killall -9 dolby_ata 2>/dev/null
    log "已 kill Dolby 进程"

    # 3. 重启 audioserver（重新加载 Dolby 配置）
    # 方式 1: 用 Android stop/start（需要 root）
    stop audioserver 2>/dev/null
    start audioserver 2>/dev/null
    # 方式 2: 如果 stop/start 不可用，用 killall
    killall -9 audioserver 2>/dev/null
    log "已重启 audioserver"

    log "应用更改完成"
    echo "OK: XML 已重新挂载，音频服务已重启"
    echo "提示: Dolby 参数库 dax_sqlite3.db 在开机时由 XML 生成，重启设备后才真正生效"
}

# ============================================================
# 配置文件管理（与 service.sh 共享 dolby_props.conf）
# ============================================================

# 重新从配置文件应用所有属性（立即生效，等同于 service.sh 的属性注入部分）
apply_props() {
    [ -f "$PROPS_CONF" ] || {
        [ -f "$PROPS_DEFAULT" ] && cp "$PROPS_DEFAULT" "$PROPS_CONF" 2>/dev/null
    }
    [ -f "$PROPS_CONF" ] || { echo "ERROR: 配置文件不存在"; return 1; }
    applied=0
    while IFS='=' read -r key value; do
        case "$key" in
            ""|\#*) continue ;;
        esac
        key=$(echo "$key" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')
        value=$(echo "$value" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')
        [ -z "$key" ] && continue
        set_prop "$key" "$value"
        applied=$((applied+1))
    done < "$PROPS_CONF"
    # DAP 不读取 persist.vendor.dolby.*，真正生效的是 XML：重新挂载并重启音频服务
    apply_changes >/dev/null 2>&1
    log "已重新挂载 XML 并重启音频服务（$applied 条属性仅记录，DAP 不读取）"
    echo "OK: XML 已重新挂载并重启音频服务；若未听到变化请重启设备"
}

# 显示配置文件内容
status_conf() {
    echo "=== 配置文件路径 ==="
    echo "PROPS_CONF=$PROPS_CONF"
    echo "PROPS_DEFAULT=$PROPS_DEFAULT"
    echo ""
    echo "=== dolby_props.conf 内容 ==="
    if [ -f "$PROPS_CONF" ]; then
        cat "$PROPS_CONF"
    else
        echo "(配置文件不存在，首次运行时会从 default 复制)"
    fi
    echo ""
    echo "=== 当前实际属性值 ==="
    for p in bass.boost dialog.enhancer.amount dialog.enhancer.enable virtualizer.amount virtualizer.enable spectral.boost spectral.enable volume.leveler.amount volume.leveler.enable; do
        echo "persist.vendor.dolby.$p = $(getprop persist.vendor.dolby.$p 2>/dev/null)"
    done
}

# 重置配置文件为默认值
reset_conf() {
    if [ -f "$PROPS_DEFAULT" ]; then
        cp "$PROPS_DEFAULT" "$PROPS_CONF" 2>/dev/null
        log "配置文件已重置为默认值"
        echo "OK: 已重置为默认值，可执行 apply_props 应用"
    else
        echo "ERROR: dolby_props.default 不存在"
    fi
}

# ============================================================
# 通用 Dolby 属性管理（支持任意 persist.vendor.dolby.* 修改）
# ============================================================

# 列出所有 persist.vendor.dolby.* 属性
list_props() {
    # 只列出可修改的 persist.vendor.dolby.* 属性（ro.* 为只读，不列出）
    getprop 2>/dev/null | grep -E '^\[persist\.vendor\.dolby\.' | while IFS= read -r line; do
        # 格式: [key]: [value]
        key=$(echo "$line" | sed 's/^\[//; s/\].*//')
        value=$(echo "$line" | sed 's/.*\]: \[//; s/\].*//')
        echo "$key=$value"
    done
}

# 设置任意属性（用法: set_prop_value <key> <value>）
# key 可以是完整属性名（如 persist.vendor.dolby.xxx）或简写（如 bass.boost）
# 只允许 persist.* 属性（ro.* 为只读，不可修改）
set_prop_value() {
    local key="$1" value="$2"
    [ -z "$key" ] && { echo "ERROR: 缺少 key"; return 1; }
    # 简写支持：bass.boost -> persist.vendor.dolby.bass.boost
    case "$key" in
        persist.*) : ;;                       # 完整 persist 属性名，直接用
        ro.*|vendor.*|sys.*)                  # 只读属性，拒绝修改
            echo "ERROR: 只读属性不可修改 ($key)"
            return 1
            ;;
        *) key="persist.vendor.dolby.$key" ;; # 简写自动补全前缀
    esac
    set_prop "$key" "$value"
    # 如果是 persist.vendor.dolby.* 属性，同时持久化到配置文件
    case "$key" in
        persist.vendor.dolby.*) update_props_conf "$key" "$value" ;;
    esac
    log "set_prop_value: $key=$value"
    echo "OK: $key=$value"
}

# 获取任意属性值（用法: get_prop_value <key>）
get_prop_value() {
    local key="$1"
    [ -z "$key" ] && { echo "ERROR: 缺少 key"; return 1; }
    case "$key" in
        persist.*) : ;;
        *) key="persist.vendor.dolby.$key" ;;
    esac
    getprop "$key" 2>/dev/null
}

# ============================================================
# 高级调音 — 通用 XML 参数读写
# 支持 profile 级别（profile_endpoint / profile_global）和 tuning 级别
# ============================================================

# 读取 profile endpoint 参数
# 用法: read_adv_pe <param> <profile_id> <endpoint>
read_adv_pe() {
    local param="$1" pid="${2:-0}" ep="${3:-speaker}"
    f=$(get_first_file)
    [ -z "$f" ] && { echo ""; return 1; }
    # 用 awk 定位 profile + endpoint，提取第一个匹配的 param 值
    awk -v pid="$pid" -v ep="$ep" -v param="<$param " '
        BEGIN { inp=0; ine=0; done=0 }
        $0 ~ "<profile id=\""pid"\"" { inp=1 }
        inp && /<\/profile>/ { inp=0; ine=0 }
        inp && $0 ~ "endpoint_type id=\""ep"\"" { ine=1 }
        inp && ine && /<\/endpoint_type>/ { ine=0 }
        inp && ine && !done && $0 ~ param {
            if (match($0, /value="[^"]*"/)) {
                print substr($0, RSTART+7, RLENGTH-8)
                done=1
            }
        }
    ' "$f" 2>/dev/null
}

# 写入 profile endpoint 参数（修改全部 4 个 XML）
# 用法: write_adv_pe <param> <value> <profile_id> <endpoint>
write_adv_pe() {
    local param="$1" val="$2" pid="${3:-0}" ep="${4:-speaker}"
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        awk -v pid="$pid" -v ep="$ep" -v param="<$param " -v val="$val" '
            BEGIN { inp=0; ine=0; done=0 }
            $0 ~ "<profile id=\""pid"\"" { inp=1 }
            inp && /<\/profile>/ { inp=0; ine=0; done=0 }
            inp && $0 ~ "endpoint_type id=\""ep"\"" { ine=1 }
            inp && ine && /<\/endpoint_type>/ { ine=0; done=0 }
            inp && ine && !done && $0 ~ param {
                gsub(/value="[^"]*"/, "value=\""val"\"")
                done=1
            }
            {print}
        ' "$f" > "${f}.tmp" 2>/dev/null
        cat "${f}.tmp" > "$f" 2>/dev/null
        rm -f "${f}.tmp"
    done
}

# 读取 profile 全局参数（profile 内，endpoint 之外）
# 用法: read_adv_pg <param> <profile_id>
read_adv_pg() {
    local param="$1" pid="${2:-0}"
    f=$(get_first_file)
    [ -z "$f" ] && { echo ""; return 1; }
    awk -v pid="$pid" -v param="<$param " '
        BEGIN { inp=0; ine=0; done=0 }
        $0 ~ "<profile id=\""pid"\"" { inp=1 }
        inp && /<endpoint_type/ { ine=1 }
        inp && /<\/profile>/ { inp=0; ine=0 }
        inp && !ine && !done && $0 ~ param {
            if (match($0, /value="[^"]*"/)) {
                print substr($0, RSTART+7, RLENGTH-8)
                done=1
            }
        }
    ' "$f" 2>/dev/null
}

# 写入 profile 全局参数
# 用法: write_adv_pg <param> <value> <profile_id>
write_adv_pg() {
    local param="$1" val="$2" pid="${3:-0}"
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        awk -v pid="$pid" -v param="<$param " -v val="$val" '
            BEGIN { inp=0; ine=0; done=0 }
            $0 ~ "<profile id=\""pid"\"" { inp=1 }
            inp && /<endpoint_type/ { ine=1 }
            inp && /<\/profile>/ { inp=0; ine=0; done=0 }
            inp && !ine && !done && $0 ~ param {
                gsub(/value="[^"]*"/, "value=\""val"\"")
                done=1
            }
            {print}
        ' "$f" > "${f}.tmp" 2>/dev/null
        cat "${f}.tmp" > "$f" 2>/dev/null
        rm -f "${f}.tmp"
    done
}

# 读取 tuning 参数
# 用法: read_adv_t <param> <tuning_name>
read_adv_t() {
    local param="$1" tname="${2:-speaker}"
    f=$(get_first_file)
    [ -z "$f" ] && { echo ""; return 1; }
    awk -v tname="$tname" -v param="<$param " '
        BEGIN { int=0; done=0 }
        $0 ~ "<tuning name=\""tname"\"" { int=1 }
        int && /<\/tuning>/ { int=0 }
        int && !done && $0 ~ param {
            if (match($0, /value="[^"]*"/)) {
                print substr($0, RSTART+7, RLENGTH-8)
                done=1
            }
        }
    ' "$f" 2>/dev/null
}

# 写入 tuning 参数
# 用法: write_adv_t <param> <value> <tuning_name>
write_adv_t() {
    local param="$1" val="$2" tname="${3:-speaker}"
    for f in $ALL_FILES; do
        [ -f "$f" ] || continue
        awk -v tname="$tname" -v param="<$param " -v val="$val" '
            BEGIN { int=0; done=0 }
            $0 ~ "<tuning name=\""tname"\"" { int=1 }
            int && /<\/tuning>/ { int=0; done=0 }
            int && !done && $0 ~ param {
                gsub(/value="[^"]*"/, "value=\""val"\"")
                done=1
            }
            {print}
        ' "$f" > "${f}.tmp" 2>/dev/null
        cat "${f}.tmp" > "$f" 2>/dev/null
        rm -f "${f}.tmp"
    done
}

# 通用读取入口
# 用法: read_adv <param> <scope> [profile_id] [endpoint_or_tuning]
read_adv() {
    local param="$1" scope="$2" a3="${3:-0}" a4="${4:-speaker}"
    case "$scope" in
        pe) read_adv_pe "$param" "$a3" "$a4" ;;
        pg) read_adv_pg "$param" "$a3" ;;
        t)  read_adv_t  "$param" "$a4" ;;
        *)  echo "ERROR: scope 必须是 pe/pg/t" ;;
    esac
}

# 通用写入入口
# 用法: write_adv <param> <value> <scope> [profile_id] [endpoint_or_tuning]
write_adv() {
    local param="$1" val="$2" scope="$3" a4="${4:-0}" a5="${5:-speaker}"
    case "$scope" in
        pe) write_adv_pe "$param" "$val" "$a4" "$a5" ;;
        pg) write_adv_pg "$param" "$val" "$a4" ;;
        t)  write_adv_t  "$param" "$val" "$a5" ;;
        *)  echo "ERROR: scope 必须是 pe/pg/t"; return 1 ;;
    esac
    log "write_adv: $param=$val (scope=$scope, pid=$a4, ep=$a5)"
    echo "OK"
}

# ============================================================
# 命令分发
# ============================================================
case "$1" in
    read)
        case "$2" in
            geq)           read_geq ;;
            ieq)           read_ieq ieq "$3" ;;
            ao)            read_ao ;;
            bass)          read_bass ;;
            dialog)        read_dialog ;;
            virtualizer)   read_virtualizer ;;
            spectral)      read_spectral ;;
            volumeleveler) read_volumeleveler ;;
            *)   echo "ERROR: 用法: $0 read {geq|ieq [pid]|ao|bass|dialog|virtualizer|spectral|volumeleveler}";;
        esac
        ;;
    write)
        case "$2" in
            geq)           write_geq "$3" ;;
            ieq)           write_ieq "$3" "$4" ;;
            ao)            write_ao "$3" ;;
            bass)          write_bass "$3" ;;
            dialog)        write_dialog "$3" ;;
            virtualizer)   write_virtualizer "$3" ;;
            spectral)      write_spectral "$3" ;;
            volumeleveler) write_volumeleveler "$3" ;;
            *)   echo "ERROR: 用法: $0 write {geq|ieq|ao|bass|dialog|virtualizer|spectral|volumeleveler} 'values' [pid]";;
        esac
        ;;
    reset)
        case "$2" in
            geq)    reset_geq ;;
            ieq)    reset_ieq ieq "$3" ;;
            ao)     reset_ao ;;
            *)   echo "ERROR: 用法: $0 reset {geq|ieq [pid]|ao}";;
        esac
        ;;
    # IEQ 开关
    ieq_status)  ieq_status ;;
    ieq_enable)  ieq_enable ;;
    ieq_disable) ieq_disable ;;
    # 超级音效预设（0=原声 1=低音增强 2=3D环绕 3=人声 4=自定义音效）
    sound_mode)     getprop persist.sys.audio.supereffect.type 2>/dev/null ;;
    set_sound_mode) setprop persist.sys.audio.supereffect.type "$2" 2>/dev/null; echo "OK: 音效预设已切换为 #$2" ;;
    # 整包备份 / 还原
    backup_all)      backup_all ;;
    restore_latest)  restore_latest ;;
    # bass-enhancer 开关
    bass_status)  bass_status ;;
    bass_enable)  bass_enable ;;
    bass_disable) bass_disable ;;
    # dialog-enhancer 开关
    dialog_status)  dialog_status ;;
    dialog_enable)  dialog_enable ;;
    dialog_disable) dialog_disable ;;
    # virtualizer 开关
    virtualizer_status)  virtualizer_status ;;
    virtualizer_enable)  virtualizer_enable ;;
    virtualizer_disable) virtualizer_disable ;;
    # spectral 开关
    spectral_status)  spectral_status ;;
    spectral_enable)  spectral_enable ;;
    spectral_disable) spectral_disable ;;
    # volume leveler 开关
    volumeleveler_status)  volumeleveler_status ;;
    volumeleveler_enable)  volumeleveler_enable ;;
    volumeleveler_disable) volumeleveler_disable ;;
    # 通用
    backup)  backup_geq ;;
    restore) restore_geq ;;
    status)  get_status ;;
    device_model) get_device_model ;;
    check_backup) check_backup ;;
    apply)   apply_changes ;;
    # 配置导出/导入（备份/分享调音配置）
    export)  config_export "$2" ;;
    import)  config_import "$2" ;;
    import_path) import_path "$2" ;;
    # 配置导出/导入（base64 模式，WebUI 文件选择框用）
    export_b64)       export_b64 "$2" ;;
    import_b64_start) import_b64_start ;;
    import_b64_chunk) import_b64_chunk "$2" ;;
    import_b64_finish) import_b64_finish ;;
    import_apply)     import_apply ;;
    # 配置文件管理（持久化属性，重启后保留）
    apply_props) apply_props ;;
    status_conf) status_conf ;;
    reset_conf)  reset_conf ;;
    # 通用 Dolby 属性管理
    list_props)    list_props ;;
    get_prop)      get_prop_value "$2" ;;
    set_prop)      set_prop_value "$2" "$3" ;;
    # 高级调音（通用 XML 参数读写）
    # read_adv <param> <scope> [profile_id] [endpoint]
    # write_adv <param> <value> <scope> [profile_id] [endpoint]
    # scope: pe=profile_endpoint, pg=profile_global, t=tuning
    read_adv)  read_adv "$2" "$3" "$4" "$5" ;;
    write_adv) write_adv "$2" "$3" "$4" "$5" "$6" ;;
    *)
        echo "REDMI K80 Ultra EQ WebUI 后端"
        echo "用法:"
        echo "  设备信息:"
        echo "    $0 device_model - 获取机型名称"
        echo "  EQ 读写:"
        echo "    $0 read {geq|ieq [pid]|ao|bass|dialog|virtualizer|spectral|volumeleveler}"
        echo "    $0 write {geq|ieq|ao|bass|dialog|virtualizer|spectral|volumeleveler} 'values' [pid]"
        echo "    $0 reset {geq|ieq [pid]|ao}"
        echo "  开关类:"
        echo "    $0 ieq_{status|enable|disable}"
        echo "    $0 bass_{status|enable|disable}"
        echo "    $0 dialog_{status|enable|disable}"
        echo "    $0 virtualizer_{status|enable|disable}"
        echo "    $0 spectral_{status|enable|disable}"
        echo "    $0 volumeleveler_{status|enable|disable}"
        echo "  通用:"
        echo "    $0 backup | restore | status | check_backup | apply"
        echo "  配置文件管理（持久化属性，重启后保留）:"
        echo "    $0 apply_props  - 重新从 dolby_props.conf 应用所有属性"
        echo "    $0 status_conf  - 查看配置文件内容和当前属性值"
        echo "    $0 reset_conf   - 重置配置文件为默认值"
        echo "  配置导出/导入:"
        echo "    $0 export [path] - 导出全部调音配置到 tar.gz（默认 /sdcard/Download/k80u_tuning_export.tar.gz）"
        echo "    $0 import [path] - 从 tar.gz 导入调音配置并立即应用（默认同上）"
        echo "  配置导出/导入（base64 模式，WebUI 文件选择框用）:"
        echo "    $0 export_b64 [path]       - 导出并输出 base64"
        echo "    $0 import_b64_start        - 开始 base64 上传导入"
        echo "    $0 import_b64_chunk <data> - 追加一段 base64 数据"
        echo "    $0 import_b64_finish       - 结束上传，解码并导入（不自动应用）"
        echo "    $0 import_path <path>      - 从路径导入配置（不自动应用）"
        echo "    $0 import_apply            - 应用已导入的配置"
        echo "  通用 Dolby 属性管理（只支持 persist.* 属性）:"
        echo "    $0 list_props           - 列出所有 persist.vendor.dolby.* 属性"
        echo "    $0 get_prop <key>       - 获取属性值（支持简写: bass.boost）"
        echo "    $0 set_prop <key> <val> - 设置属性值（立即生效 + 持久化）"
        echo ""
        echo "EQ 类型:"
        echo "  ieq           - 智能均衡器 (target: -300~+300, preset: 1/2/3) [XML]"
        echo "  geq           - 图形均衡器 (gain: -12~+12) [XML]"
        echo "  ao            - 音频优化器 (gain: -50~+50) [XML]"
        echo "  bass          - 低音增强 (boost: 0~200) [XML+属性]"
        echo "  dialog        - 对话增强 (amount: 0~12) [XML+属性]"
        echo "  virtualizer   - 虚拟器 (amount: 0~12, 0=关) [XML]"
        echo "  spectral      - 频谱增强 (boost: 0~12) [XML]"
        echo "  volumeleveler - 音量调节器 (amount: 0~12) [XML]"
        ;;
esac
