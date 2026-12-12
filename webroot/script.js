// ============================================================
// REDMI K80 Ultra EQ WebUI 前端逻辑
// 支持三种 EQ 类型：ieq / geq / ao + 音效参数
// ============================================================

// 20 个频段定义
const BANDS = [
    { freq: 47, label: '47 Hz', group: 'bass', color: '#ff6b6b' },
    { freq: 141, label: '141 Hz', group: 'bass', color: '#ff8e6b' },
    { freq: 234, label: '234 Hz', group: 'bass', color: '#ffb36b' },
    { freq: 328, label: '328 Hz', group: 'bass', color: '#ffd66b' },
    { freq: 469, label: '469 Hz', group: 'lowmid', color: '#e8ff6b' },
    { freq: 656, label: '656 Hz', group: 'lowmid', color: '#c4ff6b' },
    { freq: 844, label: '844 Hz', group: 'lowmid', color: '#9eff6b' },
    { freq: 1031, label: '1.0 kHz', group: 'lowmid', color: '#6bff8e' },
    { freq: 1313, label: '1.3 kHz', group: 'mid', color: '#6bffc4' },
    { freq: 1688, label: '1.7 kHz', group: 'mid', color: '#6bffe8' },
    { freq: 2250, label: '2.2 kHz', group: 'mid', color: '#6bd4ff' },
    { freq: 3000, label: '3.0 kHz', group: 'mid', color: '#6baeff' },
    { freq: 3750, label: '3.7 kHz', group: 'highmid', color: '#6b8eff' },
    { freq: 4688, label: '4.7 kHz', group: 'highmid', color: '#8e6bff' },
    { freq: 5813, label: '5.8 kHz', group: 'highmid', color: '#ae6bff' },
    { freq: 7125, label: '7.1 kHz', group: 'highmid', color: '#c46bff' },
    { freq: 9000, label: '9.0 kHz', group: 'treble', color: '#e86bff' },
    { freq: 11250, label: '11.2 kHz', group: 'treble', color: '#ff6bd4' },
    { freq: 13875, label: '13.9 kHz', group: 'treble', color: '#ff6bae' },
    { freq: 19688, label: '19.7 kHz', group: 'treble', color: '#ff6b8e' }
];

// EQ 类型配置
const EQ_TYPES = {
    ieq: {
        name: 'IEQ Balanced',
        unit: 'target',
        min: -300,
        max: 300,
        desc: '智能均衡器 balanced preset 目标曲线'
    },
    geq: {
        name: '图形均衡器',
        unit: 'dB',
        min: -12,
        max: 12,
        desc: 'GEQ preset 图形均衡器（默认全 0）'
    },
    ao: {
        name: '音频优化器',
        unit: 'dB',
        min: -50,
        max: 50,
        desc: 'audio-optimizer 扬声器调音参数'
    }
};

// IEQ 预设（范围 -300~+300）
const PRESETS_IEQ = {
    flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [200, 180, 150, 120, 80, 40, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    treble: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 50, 100, 150, 200, 250, 280, 300, 300],
    vshape: [200, 180, 150, 100, 50, 0, 0, 0, 0, 0, 0, 0, 0, 50, 100, 150, 200, 250, 280, 300],
    vocal: [-50, -40, -20, 0, 50, 100, 150, 200, 250, 250, 200, 150, 100, 50, 0, -50, -100, -100, -150, -150],
    rock: [150, 120, 80, 50, -50, -100, -100, -50, 50, 100, 150, 150, 100, 50, 100, 150, 200, 250, 280, 300],
    pop: [-30, 0, 50, 100, 150, 150, 100, 50, 0, 0, 0, 0, 50, 100, 150, 150, 100, 50, 0, -30],
    warm: [180, 150, 100, 50, 50, 0, 0, -50, -50, -100, -100, -100, -50, 0, 50, 50, 0, -50, -100, -150]
};

// GEQ 预设（范围 -12~+12）
const PRESETS_GEQ = {
    flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [10, 8, 6, 5, 3, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    treble: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 4, 6, 8, 10, 11, 12, 12],
    vshape: [12, 10, 8, 5, 2, 0, 0, 0, 0, 0, 0, 0, 0, 2, 4, 6, 8, 10, 11, 12],
    vocal: [-4, -3, -2, 0, 2, 4, 6, 8, 10, 10, 8, 6, 4, 2, 0, -2, -4, -4, -6, -6],
    rock: [8, 6, 4, 2, -2, -4, -4, -2, 2, 4, 6, 6, 4, 2, 4, 6, 8, 10, 11, 12],
    pop: [-2, 0, 2, 4, 6, 6, 4, 2, 0, 0, 0, 0, 2, 4, 6, 6, 4, 2, 0, -2],
    warm: [10, 8, 5, 2, 2, 0, 0, -2, -2, -4, -4, -4, -2, 0, 2, 2, 0, -2, -4, -6]
};

// AO 预设（范围 -50~+50）
const PRESETS_AO = {
    flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: [20, 18, 15, 12, 8, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    treble: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 15, 20, 25, 30, 35, 40],
    vshape: [25, 20, 15, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 15, 20, 25, 30, 35],
    vocal: [-10, -8, -5, 0, 5, 10, 15, 20, 25, 25, 20, 15, 10, 5, 0, -5, -10, -10, -15, -15],
    rock: [15, 12, 8, 5, -5, -10, -10, -5, 5, 10, 15, 15, 10, 5, 10, 15, 20, 25, 30, 35],
    pop: [-5, 0, 5, 10, 15, 15, 10, 5, 0, 0, 0, 0, 5, 10, 15, 15, 10, 5, 0, -5],
    warm: [20, 15, 10, 5, 5, 0, 0, -5, -5, -10, -10, -10, -5, 0, 5, 5, 0, -5, -10, -15]
};

const BACKEND = '/data/adb/modules/REDMI_K80_Ultra_audio/webroot/backend.sh';

// 当前状态
// currentTab: 当前标签页（transfer/ieq/geq/ao/effects/props/advanced）
// currentType: EQ 页面类型（ieq/geq/ao），仅用于 EQ 数据读写
let currentTab = 'transfer';
let currentType = 'ieq';
let eqDataDirty = false;  // 导入配置后置 true，下次进入 EQ 页面时强制重新读取
let currentIeqPreset = 2;  // 1=detailed, 2=balanced, 3=warm
let currentValues = new Array(20).fill(0);
let originalValues = new Array(20).fill(0);

const IEQ_PRESET_NAMES = { 1: 'Detailed', 2: 'Balanced', 3: 'Warm' };

// ============================================================
// 高级调音参数定义（XML 可调节参数全集）
// type: 'toggle' 开关 | 'number' 数值 | 'select' 选择
// scope: 'pe'=profile_endpoint | 'pg'=profile_global | 't'=tuning
// group: 分组名称
// ============================================================
const ADVANCED_PARAMS = [
    // ===== Profile-Endpoint 级别参数（pe） =====
    { name: 'ieq-amount', label: 'IEQ 智能均衡强度', type: 'number', min: 0, max: 12, scope: 'pe', group: '智能均衡 IEQ', desc: '智能均衡器强度，0-12，越大调整越明显' },
    { name: 'graphic-equalizer-enable', label: '图形均衡器开关', type: 'toggle', scope: 'pe', group: '智能均衡 IEQ', desc: 'GEQ 图形均衡器开关' },
    { name: 'virtualizer-enable', label: '虚拟器开关', type: 'toggle', scope: 'pe', group: '虚拟器', desc: '空间虚拟器开关' },
    { name: 'virtualizer-start-band', label: '虚拟器起始频段', type: 'number', min: 0, max: 20, scope: 'pe', group: '虚拟器', desc: '虚拟器作用起始频段索引' },
    { name: 'surround-decoder-enable', label: '环绕解码器开关', type: 'toggle', scope: 'pe', group: '虚拟器', desc: '环绕声解码器开关' },
    { name: 'surround-boost', label: '环绕增益', type: 'number', min: 0, max: 200, scope: 'pe', group: '虚拟器', desc: '环绕声增益，单位 1/256 dB' },
    { name: 'virtual-bass-process-enable', label: '虚拟低音处理开关', type: 'toggle', scope: 'pe', group: '低音', desc: '虚拟低音处理开关' },
    { name: 'bass-enhancer-enable', label: '低音增强开关', type: 'toggle', scope: 'pe', group: '低音', desc: '低音增强器开关' },
    { name: 'calibration-boost', label: '校准增益', type: 'number', min: 0, max: 200, scope: 'pe', group: '音量', desc: '校准增益，单位 1/256 dB' },
    { name: 'volmax-boost', label: '音量最大增益', type: 'number', min: 0, max: 200, scope: 'pe', group: '音量', desc: '音量上限增益，单位 1/256 dB' },
    { name: 'volume-leveler-enable', label: '音量级别器开关', type: 'toggle', scope: 'pe', group: '音量', desc: '音量级别器开关' },
    { name: 'volume-leveler-amount', label: '音量级别器强度', type: 'number', min: 0, max: 12, scope: 'pe', group: '音量', desc: '音量级别器强度 0-12' },
    { name: 'hearing-protection-enable', label: '听力保护开关', type: 'toggle', scope: 'pe', group: '音量', desc: '听力保护开关' },
    { name: 'dialog-enhancer-ducking', label: '对话 Ducking', type: 'number', min: 0, max: 6, scope: 'pe', group: '对话增强', desc: '对话增强 ducking 强度' },
    { name: 'mi-dialog-enhancer-steering-enable', label: '小米对话增强引导', type: 'toggle', scope: 'pe', group: '对话增强', desc: '小米定制对话增强引导开关' },
    { name: 'mi-virtualizer-binaural-steering-enable', label: '小米双耳虚拟器引导', type: 'toggle', scope: 'pe', group: '虚拟器', desc: '小米定制双耳虚拟器引导开关' },
    { name: 'headphone-virtualizer-steerer-source-distance', label: '耳机虚拟器声源距离', type: 'number', min: 1, max: 20, scope: 'pe', group: '虚拟器', desc: '耳机虚拟器声源距离 (米)' },

    // ===== Profile-全局 级别参数（pg） =====
    { name: 'volume-modeler-enable', label: '音量建模器开关', type: 'toggle', scope: 'pg', group: '音量建模', desc: '音量建模器开关，影响整体响度' },
    { name: 'reverb-suppression-enable', label: '混响抑制开关', type: 'toggle', scope: 'pg', group: '混响抑制', desc: '混响抑制开关，去除环境混响' },
    { name: 'reverb-suppression-amount', label: '混响抑制强度', type: 'number', min: 0, max: 100, scope: 'pg', group: '混响抑制', desc: '混响抑制强度 0-100' },
    { name: 'headphone-virtualizer-mode', label: '耳机虚拟器模式', type: 'select', options: [['0', '0 - 关闭'], ['1', '1 - 标准'], ['2', '2 - 高级']], scope: 'pg', group: '虚拟器', desc: '耳机虚拟器模式 0/1/2' },
    { name: 'advanced-headphone-virtualizer-lr-angle', label: '耳机虚拟器 LR 角度', type: 'number', min: 0, max: 180, scope: 'pg', group: '虚拟器', desc: '高级耳机虚拟器左右声道角度' },
    { name: 'surround-decoder-diffuse-relocating-to-front-amount', label: '环绕声前移量', type: 'number', min: 0, max: 512, scope: 'pg', group: '虚拟器', desc: '环绕声扩散重定位到前方的量' },
    { name: 'mi-dv-leveler-steering-enable', label: '小米 DV 级别器引导', type: 'toggle', scope: 'pg', group: '小米定制', desc: '小米 DV 级别器引导开关' },
    { name: 'mi-ieq-steering-enable', label: '小米 IEQ 引导', type: 'toggle', scope: 'pg', group: '小米定制', desc: '小米 IEQ 引导开关' },
    { name: 'mi-surround-compressor-steering-enable', label: '小米环绕压缩器引导', type: 'toggle', scope: 'pg', group: '小米定制', desc: '小米环绕压缩器引导开关' },
    { name: 'mi-adaptive-virtualizer-steering-enable', label: '小米自适应虚拟器引导', type: 'toggle', scope: 'pg', group: '小米定制', desc: '小米自适应虚拟器引导开关' },

    // ===== Tuning 级别参数（t） =====
    { name: 'audio-optimizer-enable', label: '音频优化器开关', type: 'toggle', scope: 't', group: '音频优化器', desc: '音频优化器开关' },
    { name: 'bass-enhancer-cutoff-frequency', label: '低音增强截止频率', type: 'number', min: 20, max: 500, scope: 't', group: '低音处理', desc: '低音增强器截止频率 (Hz)' },
    { name: 'bass-enhancer-width', label: '低音增强宽度', type: 'number', min: 1, max: 100, scope: 't', group: '低音处理', desc: '低音增强器宽度系数' },
    { name: 'bass-extraction-enable', label: '低音提取开关', type: 'toggle', scope: 't', group: '低音处理', desc: '低音提取开关' },
    { name: 'bass-mbdrc-enable', label: '低音多段动态范围控制', type: 'toggle', scope: 't', group: '低音处理', desc: '低音多频段动态范围控制开关' },
    { name: 'virtual-bass-overall-gain', label: '虚拟低音总增益', type: 'number', min: -50, max: 50, scope: 't', group: '低音处理', desc: '虚拟低音总增益 (dB)' },
    { name: 'virtual-bass-slope-gain', label: '虚拟低音斜率增益', type: 'number', min: -50, max: 50, scope: 't', group: '低音处理', desc: '虚拟低音斜率增益 (dB)' },
    { name: 'speaker-virtualizer-mode', label: '扬声器虚拟器模式', type: 'select', options: [['0', '0 - 关闭'], ['1', '1 - 标准'], ['2', '2 - 高级']], scope: 't', group: '虚拟器调音', desc: '扬声器虚拟器模式' },
    { name: 'height-filter-mode', label: '高度滤波器模式', type: 'number', min: 0, max: 3, scope: 't', group: '虚拟器调音', desc: '高度滤波器模式 0-3' },
    { name: 'virtualizer-front-speaker-angle', label: '前置扬声器角度', type: 'number', min: 0, max: 180, scope: 't', group: '虚拟器调音', desc: '虚拟器前置扬声器角度' },
    { name: 'virtualizer-height-speaker-angle', label: '高度扬声器角度', type: 'number', min: 0, max: 180, scope: 't', group: '虚拟器调音', desc: '虚拟器高度扬声器角度' },
    { name: 'virtualizer-surround-speaker-angle', label: '环绕扬声器角度', type: 'number', min: 0, max: 180, scope: 't', group: '虚拟器调音', desc: '虚拟器环绕扬声器角度' },
    { name: 'virtualizer-rear-height-speaker-angle', label: '后置高度扬声器角度', type: 'number', min: 0, max: 180, scope: 't', group: '虚拟器调音', desc: '虚拟器后置高度扬声器角度' },
    { name: 'virtualizer-rear-surround-speaker-angle', label: '后置环绕扬声器角度', type: 'number', min: 0, max: 180, scope: 't', group: '虚拟器调音', desc: '虚拟器后置环绕扬声器角度' },
    { name: 'volume-modeler-calibration', label: '音量建模器校准', type: 'number', min: -100, max: 100, scope: 't', group: '音量建模', desc: '音量建模器校准值' },
    { name: 'volume-leveler-compressor-enable', label: '音量级别器压缩器', type: 'toggle', scope: 't', group: '音量建模', desc: '音量级别器压缩器开关' },
    { name: 'complex-equalizer-enable', label: '复合均衡器开关', type: 'toggle', scope: 't', group: '调节器', desc: '复合均衡器开关' },
    { name: 'regulator-enable', label: '调节器开关', type: 'toggle', scope: 't', group: '调节器', desc: '调节器开关' },
    { name: 'regulator-speaker-dist-enable', label: '扬声器距离调节', type: 'toggle', scope: 't', group: '调节器', desc: '扬声器距离调节器开关' },
    { name: 'regulator-sibilance-suppress-enable', label: '齿音抑制开关', type: 'toggle', scope: 't', group: '调节器', desc: '齿音抑制调节器开关' },
    { name: 'regulator-overdrive', label: '调节器过载', type: 'number', min: 0, max: 100, scope: 't', group: '调节器', desc: '调节器过载量 0-100' },
    { name: 'regulator-timbre-preservation', label: '调节器音色保留', type: 'number', min: 0, max: 100, scope: 't', group: '调节器', desc: '调节器音色保留 0-100' }
];

// 高级调音当前 Profile/Endpoint/Tuning 选择
let advProfileId = 0;
let advEndpoint = 'speaker';
let advTuningName = 'speaker';

// ============================================================
// KSU WebUI API
// ============================================================
function exec(command) {
    return new Promise((resolve, reject) => {
        const cbName = `__cb_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
        window[cbName] = function (errno, stdout, stderr) {
            delete window[cbName];
            if (arguments.length === 1) {
                resolve(String(arguments[0]));
                return;
            }
            const err = parseInt(errno);
            if (err === 0 || isNaN(err)) {
                resolve(stdout ? String(stdout) : '');
            } else {
                reject(stderr || `执行失败 (errno=${errno})`);
            }
        };
        try {
            if (typeof ksu !== 'undefined' && ksu.exec) {
                ksu.exec(command, '{}', cbName);
            } else {
                reject('KSU API 不可用，请在 KernelSU 管理器中打开此 WebUI');
            }
        } catch (e) {
            reject(e.message || String(e));
        }
    });
}

// 执行锁：防止并发执行导致竞态条件（如保存和应用配置同时执行）
let _execLockQueue = [];
let _execLockBusy = false;

function execLocked(command, description) {
    return new Promise((resolve, reject) => {
        const task = { command, description, resolve, reject };
        _execLockQueue.push(task);
        _processExecQueue();
    });
}

async function _processExecQueue() {
    if (_execLockBusy) return;
    if (_execLockQueue.length === 0) return;
    _execLockBusy = true;
    const task = _execLockQueue.shift();
    try {
        const result = await exec(task.command);
        task.resolve(result);
    } catch (e) {
        task.reject(e);
    } finally {
        _execLockBusy = false;
        // 处理队列中的下一个任务
        if (_execLockQueue.length > 0) {
            setTimeout(_processExecQueue, 50);
        }
    }
}

function debug(msg) {
    console.log('[EQ]', msg);
}

function toast(message, duration = 2500) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

function setLastAction(text) {
    document.getElementById('lastAction').textContent = `${new Date().toLocaleTimeString()} ${text}`;
}

// ============================================================
// 滑块渲染（水平布局）
// ============================================================
function renderBands() {
    const container = document.getElementById('bandsList');
    container.innerHTML = '';
    const config = EQ_TYPES[currentType];

    BANDS.forEach((band, idx) => {
        const item = document.createElement('div');
        item.className = 'band-row';
        item.innerHTML = `
            <div class="band-freq" style="color: ${band.color}">${band.label}</div>
            <div class="band-group-tag">${getGroupName(band.group)}</div>
            <input type="range" class="band-slider-h"
                   min="${config.min}" max="${config.max}" step="1" value="0"
                   data-idx="${idx}"
                   style="--color: ${band.color}">
            <div class="band-value-h" id="val-${idx}">0</div>
        `;
        container.appendChild(item);
    });

    // 绑定事件
    document.querySelectorAll('.band-slider-h').forEach(slider => {
        slider.addEventListener('input', (e) => {
            const idx = parseInt(e.target.dataset.idx);
            const val = parseInt(e.target.value);
            currentValues[idx] = val;
            const valEl = document.getElementById(`val-${idx}`);
            valEl.textContent = val > 0 ? `+${val}` : val;
            valEl.className = `band-value-h ${val > 0 ? 'pos' : (val < 0 ? 'neg' : '')}`;
            updateSliderColor(e.target, val);
            drawCurve();
        });
    });
}

function getGroupName(group) {
    const names = {
        bass: '低音', lowmid: '中低', mid: '中频',
        highmid: '中高', treble: '高频'
    };
    return names[group] || '';
}

function updateSliderColor(slider, val) {
    const color = slider.style.getPropertyValue('--color');
    const config = EQ_TYPES[currentType];
    const percent = ((val - config.min) / (config.max - config.min)) * 100;
    slider.style.background = `linear-gradient(to right, ${color} 0%, ${color} ${percent}%, var(--slider-bg) ${percent}%, var(--slider-bg) 100%)`;
}

function setAllSliders(values) {
    currentValues = [...values];
    BANDS.forEach((band, idx) => {
        const slider = document.querySelector(`.band-slider-h[data-idx="${idx}"]`);
        const val = values[idx];
        slider.value = val;
        const valEl = document.getElementById(`val-${idx}`);
        valEl.textContent = val > 0 ? `+${val}` : val;
        valEl.className = `band-value-h ${val > 0 ? 'pos' : (val < 0 ? 'neg' : '')}`;
        updateSliderColor(slider, val);
    });
    drawCurve();
}

// ============================================================
// 频率响应曲线
// ============================================================
function drawCurve() {
    const canvas = document.getElementById('curveCanvas');
    const ctx = canvas.getContext('2d');
    // 容器隐藏时 offsetWidth 为 0，此时跳过（切回 EQ 页/resize 时会重绘），
    // 且不可用回退值——否则内联宽度会覆盖 CSS 的 width:100% 导致曲线溢出
    const w = canvas.offsetWidth;
    const h = canvas.offsetHeight;
    if (!w || !h) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, w, h);

    const config = EQ_TYPES[currentType];
    const midY = h / 2;
    const scale = (h / 2 - 10) / config.max;

    // 网格
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY); ctx.lineTo(w, midY);
    ctx.stroke();
    for (let i = 1; i <= 4; i++) {
        const y1 = midY - (i * h / 10);
        const y2 = midY + (i * h / 10);
        ctx.beginPath();
        ctx.moveTo(0, y1); ctx.lineTo(w, y1);
        ctx.moveTo(0, y2); ctx.lineTo(w, y2);
        ctx.stroke();
    }
    const step = w / 19;
    for (let i = 0; i < 20; i++) {
        ctx.beginPath();
        ctx.moveTo(i * step, 0);
        ctx.lineTo(i * step, h);
        ctx.stroke();
    }

    // 渐变
    const gradient = ctx.createLinearGradient(0, 0, w, 0);
    BANDS.forEach((band, idx) => {
        gradient.addColorStop(idx / 19, band.color);
    });

    // 填充
    ctx.beginPath();
    ctx.moveTo(0, midY);
    currentValues.forEach((val, idx) => {
        ctx.lineTo(idx * step, midY - val * scale);
    });
    ctx.lineTo(w, midY);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.globalAlpha = 0.15;
    ctx.fill();
    ctx.globalAlpha = 1;

    // 曲线
    ctx.beginPath();
    currentValues.forEach((val, idx) => {
        const x = idx * step;
        const y = midY - val * scale;
        idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 节点
    currentValues.forEach((val, idx) => {
        const x = idx * step;
        const y = midY - val * scale;
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fillStyle = BANDS[idx].color;
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.stroke();
    });
}

// ============================================================
// EQ 类型切换
// ============================================================
// 标签页内容容器 ID 列表
const TAB_CONTENT_IDS = ['eqContent', 'effectsContent', 'propsContent', 'advancedContent', 'transferContent', 'tutorialContent'];

// 切换标签页内容显示（只显示 showId 对应的容器）
function showTabContent(showId) {
    TAB_CONTENT_IDS.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = (id === showId) ? '' : 'none';
    });
}

function switchType(type) {
    currentTab = type;

    // 更新标签 UI
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.type === type);
    });

    // EQ 专用操作按钮（保存/重置/备份/恢复/应用）仅在 EQ 页面显示
    const isEqTab = (type === 'ieq' || type === 'geq' || type === 'ao');
    document.querySelector('.actions').style.display = isEqTab ? '' : 'none';

    // 音效参数页面特殊处理
    if (type === 'effects') {
        showTabContent('effectsContent');
        loadEffects();
        return;
    }

    // Dolby 属性页面特殊处理
    if (type === 'props') {
        showTabContent('propsContent');
        loadProps();
        return;
    }

    // 高级调音页面特殊处理
    if (type === 'advanced') {
        showTabContent('advancedContent');
        renderAdvanced();
        loadAdvanced();
        return;
    }

    // 导入导出页面特殊处理
    if (type === 'transfer') {
        showTabContent('transferContent');
        return;
    }

    // 使用教程页面特殊处理
    if (type === 'tutorial') {
        showTabContent('tutorialContent');
        return;
    }

    // EQ 页面（ieq/geq/ao）
    showTabContent('eqContent');
    // 容器刚显示，先重绘曲线（启动时因隐藏被跳过），再做类型未变的提前返回
    drawCurve();
    if (currentType === type && !eqDataDirty) return;
    currentType = type;
    eqDataDirty = false;

    const config = EQ_TYPES[type];
    document.getElementById('eqTypeName').textContent = config.name;
    document.getElementById('eqRange').textContent = `${config.min} ~ +${config.max}`;
    document.getElementById('eqUnit').textContent = config.unit;
    document.getElementById('eqDesc').textContent = config.desc;
    document.getElementById('rangeLabel').textContent = `(${config.min} ~ +${config.max})`;

    // IEQ preset 选择器显示/隐藏
    document.getElementById('ieqPresets').style.display = (type === 'ieq') ? '' : 'none';

    // 重新渲染滑块
    renderBands();
    drawCurve();

    // 加载数据
    loadGEQ();
}

// 切换 IEQ preset
function switchIeqPreset(presetId) {
    if (currentIeqPreset === presetId) return;
    currentIeqPreset = presetId;
    document.getElementById('ieqPresetName').textContent = IEQ_PRESET_NAMES[presetId];
    document.querySelectorAll('.ieq-preset-btn').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.presetId) === presetId);
    });
    loadGEQ();
}

// ============================================================
// 后端调用
// ============================================================
async function loadGEQ() {
    try {
        document.getElementById('statusBadge').textContent = '读取中';
        document.getElementById('statusBadge').className = 'status-badge loading';
        const ieqParam = (currentType === 'ieq') ? ` ${currentIeqPreset}` : '';
        debug(`读取 ${currentType}${ieqParam}...`);
        const output = await exec(`sh ${BACKEND} read ${currentType}${ieqParam}`);
        debug(`原始输出: "${output}"`);

        const trimmed = output.trim();
        if (trimmed.startsWith('ERROR')) throw new Error(trimmed);

        const values = trimmed.split(/\s+/)
            .filter(v => v.trim() !== '')
            .map(v => {
                const n = parseInt(v, 10);
                return isNaN(n) ? 0 : n;
            });

        debug(`解析到 ${values.length} 个值`);

        if (values.length === 20) {
            originalValues = [...values];
            setAllSliders(values);
            document.getElementById('statusBadge').textContent = '已加载';
            document.getElementById('statusBadge').className = 'status-badge ok';
            setLastAction(`${EQ_TYPES[currentType].name} 读取成功`);
            toast(`${EQ_TYPES[currentType].name} 已加载`);
        } else if (values.length === 0) {
            throw new Error('未读取到数据');
        } else {
            const padded = new Array(20).fill(0);
            for (let i = 0; i < Math.min(values.length, 20); i++) {
                padded[i] = values[i];
            }
            originalValues = [...padded];
            setAllSliders(padded);
            document.getElementById('statusBadge').textContent = '部分加载';
            document.getElementById('statusBadge').className = 'status-badge ok';
            setLastAction(`读取 ${values.length}/20 个值`);
            toast(`警告: 只读到 ${values.length} 个值`);
        }
    } catch (e) {
        document.getElementById('statusBadge').textContent = '失败';
        document.getElementById('statusBadge').className = 'status-badge error';
        const errMsg = String(e.message || e);
        toast('加载失败: ' + errMsg, 4000);
        setLastAction('读取失败: ' + errMsg);
    }
}

async function saveGEQ() {
    try {
        const valuesStr = currentValues.join(' ');
        const ieqParam = (currentType === 'ieq') ? ` ${currentIeqPreset}` : '';
        const output = await exec(`sh ${BACKEND} write ${currentType} '${valuesStr}'${ieqParam}`);
        if (output.trim().startsWith('OK')) {
            originalValues = [...currentValues];
            toast('保存成功，建议点击"应用"或重启手机');
            setLastAction('保存成功');
        } else {
            throw new Error(output);
        }
    } catch (e) {
        toast('保存失败: ' + e, 3500);
        setLastAction('保存失败: ' + e);
    }
}

async function resetGEQ() {
    if (!confirm('确认重置所有值为 0？')) return;
    try {
        const ieqParam = (currentType === 'ieq') ? ` ${currentIeqPreset}` : '';
        const output = await exec(`sh ${BACKEND} reset ${currentType}${ieqParam}`);
        if (output.trim().startsWith('OK')) {
            setAllSliders(new Array(20).fill(0));
            toast('已重置');
            setLastAction('重置成功');
        }
    } catch (e) {
        toast('重置失败: ' + e, 3500);
    }
}

async function backupGEQ() {
    try {
        const output = await exec(`sh ${BACKEND} backup`);
        if (output.trim().startsWith('OK')) {
            toast('备份成功');
            setLastAction('备份成功');
            checkBackupStatus();
        }
    } catch (e) {
        toast('备份失败: ' + e, 3500);
    }
}

async function restoreGEQ() {
    if (!confirm('确认恢复到上次备份？当前未保存的修改将丢失')) return;
    try {
        const output = await exec(`sh ${BACKEND} restore`);
        if (output.trim().startsWith('OK')) {
            toast('恢复成功');
            setLastAction('恢复成功');
            await loadGEQ();
        }
    } catch (e) {
        toast('恢复失败: ' + e, 3500);
    }
}

async function applyChanges() {
    try {
        const output = await exec(`sh ${BACKEND} apply`);
        toast(output.replace('OK: ', ''));
        setLastAction('应用: ' + output);
    } catch (e) {
        toast('应用失败: ' + e, 3500);
    }
}

async function loadStatus() {
    try {
        const output = await exec(`sh ${BACKEND} status`);
        const lines = output.split('\n');
        lines.forEach(line => {
            const m = line.match(/^version=(.*)$/);
            if (m) document.getElementById('moduleVersion').textContent = m[1];
        });
        checkBackupStatus();
    } catch (e) {
        document.getElementById('moduleVersion').textContent = '获取失败';
    }
    loadDeviceTitle();
}

// 从设备属性读取机型名更新标题（完全自动获取，无固定默认值）
async function loadDeviceTitle() {
    const title = document.getElementById('deviceTitle');
    try {
        const out = await exec(`sh ${BACKEND} device_model`);
        const m = out.trim().match(/^OK:\s*(.+)$/m);
        if (m && m[1].trim()) {
            title.textContent = m[1].trim();
            return;
        }
        throw new Error(out.trim());
    } catch (e) {
        debug('获取机型失败: ' + e);
        title.textContent = 'Xiaomi 设备';
    }
}

async function checkBackupStatus() {
    try {
        const output = await exec(`sh ${BACKEND} check_backup`);
        const status = output.trim();
        const el = document.getElementById('backupStatus');
        if (status === 'EXISTS') {
            el.textContent = '已有备份';
            el.className = 'info-value ok';
        } else {
            el.textContent = '无备份';
            el.className = 'info-value warn';
        }
    } catch (e) {
        document.getElementById('backupStatus').textContent = '未知';
    }
}

// ============================================================
// 预设应用
// ============================================================
function applyPreset(presetName) {
    let presets;
    if (currentType === 'ieq') presets = PRESETS_IEQ;
    else if (currentType === 'geq') presets = PRESETS_GEQ;
    else if (currentType === 'ao') presets = PRESETS_AO;
    else return;
    const preset = presets[presetName];
    if (!preset) return;
    setAllSliders(preset);
    const names = {
        flat: '平直', bass: '低音+', treble: '高音+', vshape: 'V 型',
        vocal: '人声', rock: '摇滚', pop: '流行', warm: '暖声'
    };
    toast(`已应用预设: ${names[presetName]}`);
    setLastAction(`预设: ${names[presetName]}`);
}

// ============================================================
// 音效参数（IEQ 开关 / Bass / Dialog）
// ============================================================
// ============================================================
// Dolby 音效模式（movie / music / game / voice）
// ============================================================
async function loadMode() {
    const tag = document.getElementById('modeStatusTag');
    if (!tag) return;
    try {
        const out = (await exec(`sh ${BACKEND} sound_mode`)).trim();
        const names = { '0': '原声', '1': '低音增强', '2': '3D环绕', '3': '人声', '4': '自定义音效' };
        tag.textContent = names[out] ? names[out] : (out ? `#${out}` : '未知');
    } catch (e) {
        tag.textContent = '读取失败';
    }
}

async function loadEffects() {
    debug('加载音效参数...');
    loadMode();
    // IEQ 状态
    try {
        const out = await exec(`sh ${BACKEND} ieq_status`);
        debug(`IEQ 状态: "${out}"`);
        const m = out.match(/total=(\d+)\s+enabled=(\d+)/);
        if (m) {
            const enabled = parseInt(m[2]);
            const total = parseInt(m[1]);
            const tag = document.getElementById('ieqStatusTag');
            const detail = document.getElementById('ieqStatusDetail');
            if (enabled === 0) {
                tag.textContent = '已禁用';
                tag.className = 'status-tag disabled';
            } else if (enabled === total) {
                tag.textContent = '已启用';
                tag.className = 'status-tag enabled';
            } else {
                tag.textContent = `部分启用(${enabled}/${total})`;
                tag.className = 'status-tag partial';
            }
            detail.textContent = `(共 ${total} 处)`;
        }
    } catch (e) { debug('IEQ 状态查询失败: ' + e); }

    // Bass 状态
    try {
        const out = await exec(`sh ${BACKEND} bass_status`);
        debug(`Bass 状态: "${out}"`);
        const m = out.match(/total=(\d+)\s+enabled=(\d+)\s+boost=(\d+)/);
        if (m) {
            const enabled = parseInt(m[2]);
            const total = parseInt(m[1]);
            const boost = parseInt(m[3]);
            const tag = document.getElementById('bassStatusTag');
            const detail = document.getElementById('bassStatusDetail');
            if (enabled === 0) {
                tag.textContent = '已禁用';
                tag.className = 'status-tag disabled';
            } else {
                tag.textContent = '已启用';
                tag.className = 'status-tag enabled';
            }
            detail.textContent = `(boost=${boost}, ${enabled}/${total})`;
            document.getElementById('bassSlider').value = boost;
            document.getElementById('bassValue').textContent = boost;
        }
    } catch (e) { debug('Bass 状态查询失败: ' + e); }

    // Dialog 状态
    try {
        const out = await exec(`sh ${BACKEND} dialog_status`);
        debug(`Dialog 状态: "${out}"`);
        const m = out.match(/total=(\d+)\s+enabled=(\d+)\s+amount=(\d+)/);
        if (m) {
            const enabled = parseInt(m[2]);
            const total = parseInt(m[1]);
            const amount = parseInt(m[3]);
            const tag = document.getElementById('dialogStatusTag');
            const detail = document.getElementById('dialogStatusDetail');
            if (enabled === 0) {
                tag.textContent = '已禁用';
                tag.className = 'status-tag disabled';
            } else {
                tag.textContent = '已启用';
                tag.className = 'status-tag enabled';
            }
            detail.textContent = `(amount=${amount}, ${enabled}/${total})`;
            document.getElementById('dialogSlider').value = amount;
            document.getElementById('dialogValue').textContent = amount;
        }
    } catch (e) { debug('Dialog 状态查询失败: ' + e); }

    // 加载属性级效果（virtualizer / spectral / volumeleveler）
    loadPropEffect('virtualizer');
    loadPropEffect('spectral');
    loadPropEffect('volumeleveler');
}

async function ieqEnable() {
    try {
        const out = await exec(`sh ${BACKEND} ieq_enable`);
        if (out.trim().startsWith('OK')) {
            toast('IEQ 已启用');
            setLastAction('启用 IEQ');
            loadEffects();
        }
    } catch (e) { toast('启用失败: ' + e, 3500); }
}

async function ieqDisable() {
    try {
        const out = await exec(`sh ${BACKEND} ieq_disable`);
        if (out.trim().startsWith('OK')) {
            toast('IEQ 已禁用');
            setLastAction('禁用 IEQ');
            loadEffects();
        }
    } catch (e) { toast('禁用失败: ' + e, 3500); }
}

async function bassEnable() {
    try {
        const out = await exec(`sh ${BACKEND} bass_enable`);
        if (out.trim().startsWith('OK')) {
            toast('Bass Enhancer 已启用');
            setLastAction('启用 Bass');
            loadEffects();
        }
    } catch (e) { toast('启用失败: ' + e, 3500); }
}

async function bassDisable() {
    try {
        const out = await exec(`sh ${BACKEND} bass_disable`);
        if (out.trim().startsWith('OK')) {
            toast('Bass Enhancer 已禁用');
            setLastAction('禁用 Bass');
            loadEffects();
        }
    } catch (e) { toast('禁用失败: ' + e, 3500); }
}

async function bassSave() {
    const boost = document.getElementById('bassSlider').value;
    try {
        const out = await exec(`sh ${BACKEND} write bass ${boost}`);
        if (out.trim().startsWith('OK')) {
            toast(`Bass boost 已保存: ${boost}`);
            setLastAction(`Bass boost=${boost}`);
        }
    } catch (e) { toast('保存失败: ' + e, 3500); }
}

async function dialogEnable() {
    try {
        const out = await exec(`sh ${BACKEND} dialog_enable`);
        if (out.trim().startsWith('OK')) {
            toast('Dialog Enhancer 已启用');
            setLastAction('启用 Dialog');
            loadEffects();
        }
    } catch (e) { toast('启用失败: ' + e, 3500); }
}

async function dialogDisable() {
    try {
        const out = await exec(`sh ${BACKEND} dialog_disable`);
        if (out.trim().startsWith('OK')) {
            toast('Dialog Enhancer 已禁用');
            setLastAction('禁用 Dialog');
            loadEffects();
        }
    } catch (e) { toast('禁用失败: ' + e, 3500); }
}

async function dialogSave() {
    const amount = document.getElementById('dialogSlider').value;
    try {
        const out = await exec(`sh ${BACKEND} write dialog ${amount}`);
        if (out.trim().startsWith('OK')) {
            toast(`Dialog amount 已保存: ${amount}`);
            setLastAction(`Dialog amount=${amount}`);
        }
    } catch (e) { toast('保存失败: ' + e, 3500); }
}

// ============================================================
// 通用效果（virtualizer / spectral / volumeleveler）
// 写入 XML（DAX3 不读 persist 属性），重启后生效
// ============================================================
const PROP_EFFECTS = {
    virtualizer: { name: 'Virtualizer', propAmount: 'virtualizer.amount', max: 12 },
    spectral: { name: 'Spectral', propAmount: 'spectral.boost', max: 12 },
    volumeleveler: { name: 'Volume Leveler', propAmount: 'volume.leveler.amount', max: 12 }
};

// 通用属性效果状态加载
async function loadPropEffect(type) {
    const cfg = PROP_EFFECTS[type];
    if (!cfg) return;
    try {
        const out = await exec(`sh ${BACKEND} ${type}_status`);
        debug(`${cfg.name} 状态: "${out}"`);
        const m = out.match(/enable=(\S+)\s+amount=(\d+)/) || out.match(/enable=(\S+)\s+boost=(\d+)/);
        if (m) {
            const enabled = m[1];
            const value = parseInt(m[2]);
            const tag = document.getElementById(`${type}StatusTag`);
            const detail = document.getElementById(`${type}StatusDetail`);
            const slider = document.getElementById(`${type}Slider`);
            const valSpan = document.getElementById(`${type}Value`);
            if (enabled === '1' || enabled === 'true') {
                tag.textContent = '已启用';
                tag.className = 'status-tag enabled';
            } else {
                tag.textContent = '已禁用';
                tag.className = 'status-tag disabled';
            }
            detail.textContent = `(${cfg.propAmount}=${value})`;
            if (slider) slider.value = value;
            if (valSpan) valSpan.textContent = value;
        }
    } catch (e) { debug(`${cfg.name} 状态查询失败: ` + e); }
}

// 通用属性效果操作
async function propEffectAction(type, action) {
    const cfg = PROP_EFFECTS[type];
    if (!cfg) return;
    try {
        const out = await exec(`sh ${BACKEND} ${type}_${action}`);
        if (out.trim().startsWith('OK')) {
            const names = { enable: '启用', disable: '禁用', save: '保存' };
            toast(`${cfg.name} 已${names[action] || action}`);
            setLastAction(`${cfg.name} ${action}`);
            loadPropEffect(type);
        }
    } catch (e) { toast('操作失败: ' + e, 3500); }
}

async function propEffectSave(type) {
    const cfg = PROP_EFFECTS[type];
    const value = document.getElementById(`${type}Slider`).value;
    try {
        const out = await exec(`sh ${BACKEND} write ${type} ${value}`);
        if (out.trim().startsWith('OK')) {
            toast(`${cfg.name} 已保存: ${value}`);
            setLastAction(`${cfg.name}=${value}`);
        }
    } catch (e) { toast('保存失败: ' + e, 3500); }
}

// ============================================================
// Dolby 属性管理（通用属性编辑器）
// ============================================================

// 属性说明字典（简写名 -> 说明信息）
const PROP_DESCRIPTIONS = {
    'dialog.enhancer.enable': {
        name: '人声增强开关',
        desc: '0=关闭  1=开启。提升中频人声清晰度，让对话更突出',
        range: '0 / 1', default: '1', recommend: '1'
    },
    'dialog.enhancer.amount': {
        name: '人声增强强度',
        desc: '提升中频人声清晰度。场景: 播客、有声书、视频通话、电影对话',
        range: '0 ~ 12', default: '5', recommend: '3 ~ 6'
    },
    'spectral.enable': {
        name: '高频延伸开关',
        desc: '0=关闭  1=开启。提升高频细节和空气感，让声音更通透',
        range: '0 / 1', default: '1', recommend: '1'
    },
    'spectral.boost': {
        name: '高频延伸强度',
        desc: '提升高频细节和空气感。场景: 古典乐、女声、器乐独奏。过高会刺耳',
        range: '0 ~ 12', default: '5', recommend: '3 ~ 6'
    },
    'bass.boost': {
        name: '低音增强',
        desc: '增强低频量感和冲击力。场景: 电子乐、嘻哈、电影爆破。0=关闭防过载',
        range: '0 ~ 200', default: '0', recommend: '50 ~ 100'
    },
    'virtualizer.enable': {
        name: '虚拟器开关',
        desc: '0=关闭  1=开启。模拟环绕立体声，扩展声场宽度',
        range: '0 / 1', default: '0', recommend: '1 (耳机)'
    },
    'virtualizer.amount': {
        name: '虚拟器强度',
        desc: '模拟环绕立体声。场景: 耳机听音乐、看电影。过高声场不自然',
        range: '0 ~ 12', default: '0', recommend: '2 ~ 4'
    },
    'volume.leveler.enable': {
        name: '响度均衡开关',
        desc: '0=关闭  1=开启。自动调节音量，避免突然变声。影响动态范围',
        range: '0 / 1', default: '0', recommend: '0'
    },
    'volume.leveler.amount': {
        name: '响度均衡强度',
        desc: '让安静部分更响、响亮部分更柔和。场景: 夜间听音乐。会导致音乐缺乏冲击力',
        range: '0 ~ 12', default: '0', recommend: '0 ~ 3'
    },
    'global.enable': {
        name: 'Dolby 总开关',
        desc: '0=完全关闭 Dolby  1=开启 Dolby 音效。固定为 1，不要修改',
        range: '0 / 1', default: '1', recommend: '1 (固定)'
    },
    'spatial.audio.enable': {
        name: '空间音频开关',
        desc: '0=关闭  1=开启。空间音频功能总开关',
        range: '0 / 1', default: '1', recommend: '1'
    }
};

// 获取属性说明（支持简写和完整名）
function getPropDescription(key) {
    // 先尝试完整简写名
    if (key.startsWith('persist.vendor.dolby.')) {
        const short = key.substring('persist.vendor.dolby.'.length);
        if (PROP_DESCRIPTIONS[short]) return PROP_DESCRIPTIONS[short];
    }
    // 再尝试直接匹配
    if (PROP_DESCRIPTIONS[key]) return PROP_DESCRIPTIONS[key];
    // 未知属性返回 null
    return null;
}

async function loadProps() {
    const list = document.getElementById('propsList');
    list.innerHTML = '<p style="text-align:center; color:var(--text-secondary); padding:20px;">加载中...</p>';
    try {
        debug('加载 Dolby 属性列表...');
        const output = await execLocked(`sh ${BACKEND} list_props`, '加载属性列表');
        debug(`属性列表输出: "${output.substring(0, 200)}..."`);

        const lines = output.split('\n').filter(l => l.includes('=') && !l.startsWith('==='));
        if (lines.length === 0) {
            list.innerHTML = '<p style="text-align:center; color:var(--text-secondary); padding:20px;">未找到属性</p>';
            return;
        }

        list.innerHTML = '';
        lines.forEach(line => {
            const eqIdx = line.indexOf('=');
            const key = line.substring(0, eqIdx).trim();
            const value = line.substring(eqIdx + 1).trim();
            if (!key) return;

            // 简写形式
            let shortKey = key;
            if (key.startsWith('persist.vendor.dolby.')) {
                shortKey = key.substring('persist.vendor.dolby.'.length);
            }

            // 获取属性说明
            const info = getPropDescription(key);
            const hasInfo = info !== null;

            const row = document.createElement('div');
            row.className = 'prop-row';
            if (hasInfo) {
                row.innerHTML = `
                    <div class="prop-info">
                        <div class="prop-key">
                            <span class="prop-name">${info.name}</span>
                            <span class="prop-key-short">${shortKey}</span>
                            <span class="prop-key-full">${key}</span>
                        </div>
                        <div class="prop-desc">${info.desc}</div>
                        <div class="prop-meta">
                            <span class="prop-tag">范围: ${info.range}</span>
                            <span class="prop-tag">默认: ${info.default}</span>
                            <span class="prop-tag prop-recommend">推荐: ${info.recommend}</span>
                            <span class="prop-tag">当前: <strong>${value}</strong></span>
                        </div>
                    </div>
                    <input type="text" class="prop-input" value="${value}" data-key="${key}">
                    <button class="prop-save-btn" data-key="${key}">保存</button>
                `;
            } else {
                row.innerHTML = `
                    <div class="prop-info">
                        <div class="prop-key">
                            <span class="prop-name">${shortKey}</span>
                            <span class="prop-key-full">${key}</span>
                        </div>
                        <div class="prop-desc">未知属性（可手动设置）</div>
                    </div>
                    <input type="text" class="prop-input" value="${value}" data-key="${key}">
                    <button class="prop-save-btn" data-key="${key}">保存</button>
                `;
            }
            list.appendChild(row);
        });

        // 绑定保存按钮事件
        document.querySelectorAll('.prop-save-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const key = e.target.dataset.key;
                const input = document.querySelector(`.prop-input[data-key="${key}"]`);
                const value = input.value.trim();
                await saveProp(key, value);
            });
        });

        // 回车键保存
        document.querySelectorAll('.prop-input').forEach(input => {
            input.addEventListener('keypress', async (e) => {
                if (e.key === 'Enter') {
                    const key = e.target.dataset.key;
                    const value = e.target.value.trim();
                    await saveProp(key, value);
                }
            });
        });

        setLastAction(`已加载 ${lines.length} 个 Dolby 属性`);
        toast(`已加载 ${lines.length} 个属性`);
    } catch (e) {
        list.innerHTML = `<p style="text-align:center; color:var(--danger); padding:20px;">加载失败: ${e}</p>`;
        debug('属性列表加载失败: ' + e);
    }
}

async function saveProp(key, value) {
    try {
        debug(`保存属性: ${key}=${value}`);
        const output = await execLocked(`sh ${BACKEND} set_prop ${key} ${value}`, `保存 ${key}`);
        if (output.trim().startsWith('OK')) {
            toast(`已保存: ${key}=${value}`);
            setLastAction(`属性: ${key}=${value}`);
            debug('保存成功: ' + output);
        } else {
            throw new Error(output);
        }
    } catch (e) {
        toast('保存失败: ' + e, 3500);
        debug('保存失败: ' + e);
    }
}

async function applyPropsConf() {
    try {
        const output = await execLocked(`sh ${BACKEND} apply_props`, '应用配置');
        toast(output.replace('OK: ', ''));
        setLastAction('应用配置: ' + output);
    } catch (e) {
        toast('应用失败: ' + e, 3500);
    }
}

async function resetPropsConf() {
    if (!confirm('确认重置配置文件为默认值？所有自定义属性将丢失。')) return;
    try {
        const output = await execLocked(`sh ${BACKEND} reset_conf`, '重置配置');
        toast(output.replace('OK: ', ''));
        setLastAction('重置配置: ' + output);
        // 重置后自动应用
        await applyPropsConf();
        // 重新加载属性列表
        await loadProps();
    } catch (e) {
        toast('重置失败: ' + e, 3500);
    }
}

async function addCustomProp() {
    const keyInput = document.getElementById('newPropKey');
    const valueInput = document.getElementById('newPropValue');
    const key = keyInput.value.trim();
    const value = valueInput.value.trim();
    if (!key) { toast('请输入属性名', 2500); return; }
    if (value === '') { toast('请输入属性值', 2500); return; }
    await saveProp(key, value);
    keyInput.value = '';
    valueInput.value = '';
    // 重新加载列表
    setTimeout(loadProps, 500);
}

// ============================================================
// 高级调音（XML 参数通用读写）
// 通过 backend.sh 的 read_adv / write_adv 命令操作
// scope: pe=profile_endpoint, pg=profile_global, t=tuning
// ============================================================

// 渲染高级调音参数卡片（按分组组织）
function renderAdvanced() {
    const container = document.getElementById('advGroups');
    container.innerHTML = '';

    // 按分组聚合参数
    const groups = {};
    ADVANCED_PARAMS.forEach(p => {
        if (!groups[p.group]) groups[p.group] = [];
        groups[p.group].push(p);
    });

    // 按顺序生成卡片：先 pe 组，再 pg 组，再 t 组
    const peGroups = [];
    const pgGroups = [];
    const tGroups = [];
    Object.keys(groups).forEach(gname => {
        const params = groups[gname];
        const hasPe = params.some(p => p.scope === 'pe');
        const hasPg = params.some(p => p.scope === 'pg');
        const hasT = params.some(p => p.scope === 't');
        if (hasPe) peGroups.push(gname);
        else if (hasPg) pgGroups.push(gname);
        else if (hasT) tGroups.push(gname);
    });

    const renderGroup = (gname, scopeType) => {
        const params = groups[gname].filter(p => p.scope === scopeType);
        if (params.length === 0) return;

        const card = document.createElement('section');
        card.className = 'adv-group-card';
        const scopeLabel = scopeType === 'pe' ? `Profile ${advProfileId} / ${advEndpoint}` :
            (scopeType === 'pg' ? `Profile ${advProfileId} 全局` :
                `Tuning ${advTuningName}`);
        card.innerHTML = `
            <div class="adv-group-header">
                <h2>${gname}</h2>
                <span class="adv-scope-tag">${scopeLabel}</span>
            </div>
            <div class="adv-params-list"></div>
        `;
        const list = card.querySelector('.adv-params-list');
        params.forEach(p => list.appendChild(renderAdvParamRow(p)));
        container.appendChild(card);
    };

    // 添加分隔标题
    const addSectionTitle = (title, scope) => {
        const t = document.createElement('div');
        t.className = 'adv-section-title';
        t.innerHTML = `<span>${title}</span><span class="adv-section-scope">${scope}</span>`;
        container.appendChild(t);
    };

    if (peGroups.length > 0) {
        addSectionTitle('Profile-Endpoint 参数', `Profile ${advProfileId} / Endpoint ${advEndpoint}`);
        peGroups.forEach(g => renderGroup(g, 'pe'));
    }
    if (pgGroups.length > 0) {
        addSectionTitle('Profile 全局参数', `Profile ${advProfileId}`);
        pgGroups.forEach(g => renderGroup(g, 'pg'));
    }
    if (tGroups.length > 0) {
        addSectionTitle('Tuning 参数', `Tuning ${advTuningName}`);
        tGroups.forEach(g => renderGroup(g, 't'));
    }
}

// 渲染单个参数行
function renderAdvParamRow(p) {
    const row = document.createElement('div');
    row.className = 'adv-param-row';
    row.dataset.name = p.name;
    row.dataset.scope = p.scope;

    let controlHtml = '';
    if (p.type === 'toggle') {
        controlHtml = `
            <div class="adv-toggle" data-name="${p.name}">
                <span class="adv-toggle-state">加载中</span>
                <button class="adv-toggle-btn on">开</button>
                <button class="adv-toggle-btn off">关</button>
            </div>
        `;
    } else if (p.type === 'select') {
        const opts = p.options.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('');
        controlHtml = `
            <select class="adv-input adv-select-input" data-name="${p.name}">${opts}</select>
            <button class="adv-save-btn" data-name="${p.name}">保存</button>
        `;
    } else {
        controlHtml = `
            <input type="number" class="adv-input adv-number-input" min="${p.min}" max="${p.max}"
                   data-name="${p.name}" placeholder="?">
            <button class="adv-save-btn" data-name="${p.name}">保存</button>
        `;
    }

    const rangeText = p.type === 'toggle' ? 'true / false' :
        p.type === 'select' ? p.options.map(o => o[0]).join(' / ') :
            `${p.min} ~ ${p.max}`;

    row.innerHTML = `
        <div class="adv-param-info">
            <div class="adv-param-name">${p.label} <span class="adv-param-key">${p.name}</span></div>
            <div class="adv-param-desc">${p.desc}</div>
            <div class="adv-param-meta">
                <span class="adv-tag">范围: ${rangeText}</span>
                <span class="adv-tag adv-current">当前: <strong>?</strong></span>
            </div>
        </div>
        <div class="adv-param-control">${controlHtml}</div>
    `;

    // 绑定事件
    if (p.type === 'toggle') {
        row.querySelectorAll('.adv-toggle-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const val = btn.classList.contains('on') ? 'true' : 'false';
                await saveAdvParam(p.name, val, p.scope);
            });
        });
    } else {
        const saveBtn = row.querySelector('.adv-save-btn');
        const input = row.querySelector('.adv-input');
        saveBtn.addEventListener('click', async () => {
            const val = input.value.trim();
            if (val === '') { toast('请输入值', 2000); return; }
            await saveAdvParam(p.name, val, p.scope);
        });
        input.addEventListener('keypress', async (e) => {
            if (e.key === 'Enter') {
                const val = input.value.trim();
                if (val === '') { toast('请输入值', 2000); return; }
                await saveAdvParam(p.name, val, p.scope);
            }
        });
    }

    return row;
}

// 加载所有高级调音参数的当前值
async function loadAdvanced() {
    debug('加载高级调音参数...');
    const rows = document.querySelectorAll('.adv-param-row');
    if (rows.length === 0) return;

    // 串行加载每个参数（避免并发导致竞态）
    for (const row of rows) {
        const name = row.dataset.name;
        const scope = row.dataset.scope;
        // 拼接命令: sh backend.sh read_adv <param> <scope> <profile_id> <endpoint_or_tuning>
        let cmd;
        if (scope === 'pe') {
            cmd = `sh ${BACKEND} read_adv ${name} pe ${advProfileId} ${advEndpoint}`;
        } else if (scope === 'pg') {
            cmd = `sh ${BACKEND} read_adv ${name} pg ${advProfileId}`;
        } else {
            cmd = `sh ${BACKEND} read_adv ${name} t 0 ${advTuningName}`;
        }
        try {
            const out = await execLocked(cmd, `读取 ${name}`);
            const val = out.trim();
            updateAdvRowDisplay(row, val);
        } catch (e) {
            debug(`读取 ${name} 失败: ${e}`);
            updateAdvRowDisplay(row, '');
        }
    }
    setLastAction(`高级调音已加载 (Profile ${advProfileId}/${advEndpoint}, Tuning ${advTuningName})`);
    toast('参数已加载');
}

// 更新参数行的显示（根据值切换 UI）
function updateAdvRowDisplay(row, val) {
    const name = row.dataset.name;
    const param = ADVANCED_PARAMS.find(p => p.name === name);
    if (!param) return;

    const currentTag = row.querySelector('.adv-current strong');
    if (currentTag) currentTag.textContent = val === '' ? '(未找到)' : val;

    if (param.type === 'toggle') {
        const stateEl = row.querySelector('.adv-toggle-state');
        const onBtn = row.querySelector('.adv-toggle-btn.on');
        const offBtn = row.querySelector('.adv-toggle-btn.off');
        const isTrue = val === 'true' || val === '1';
        if (stateEl) {
            if (val === '') {
                stateEl.textContent = '未找到';
                stateEl.className = 'adv-toggle-state unknown';
            } else {
                stateEl.textContent = isTrue ? '已开启' : '已关闭';
                stateEl.className = `adv-toggle-state ${isTrue ? 'on' : 'off'}`;
            }
        }
        if (onBtn) onBtn.classList.toggle('active', isTrue);
        if (offBtn) offBtn.classList.toggle('active', !isTrue && val !== '');
    } else {
        const input = row.querySelector('.adv-input');
        if (input) input.value = val;
    }
}

// 保存单个高级调音参数
async function saveAdvParam(name, value, scope) {
    let cmd;
    if (scope === 'pe') {
        cmd = `sh ${BACKEND} write_adv ${name} ${value} pe ${advProfileId} ${advEndpoint}`;
    } else if (scope === 'pg') {
        cmd = `sh ${BACKEND} write_adv ${name} ${value} pg ${advProfileId}`;
    } else {
        cmd = `sh ${BACKEND} write_adv ${name} ${value} t 0 ${advTuningName}`;
    }
    try {
        const out = await execLocked(cmd, `保存 ${name}=${value}`);
        if (out.trim().startsWith('OK')) {
            toast(`已保存: ${name} = ${value}`);
            setLastAction(`高级调音: ${name}=${value}`);
            // 更新该行显示
            const row = document.querySelector(`.adv-param-row[data-name="${name}"][data-scope="${scope}"]`);
            if (row) updateAdvRowDisplay(row, value);
        } else {
            throw new Error(out);
        }
    } catch (e) {
        toast('保存失败: ' + e, 3500);
        debug(`保存 ${name} 失败: ${e}`);
    }
}

// 高级调音应用按钮：调用 apply 命令重新加载 Dolby 服务
async function applyAdvanced() {
    try {
        const out = await execLocked(`sh ${BACKEND} apply`, '应用更改');
        toast(out.replace('OK: ', ''));
        setLastAction('高级调音应用: ' + out);
    } catch (e) {
        toast('应用失败: ' + e, 3500);
    }
}

// ============================================================
// 配置导出/导入（文件选择框模式）
// 导出: backend 打包返回 base64 → Blob 触发系统下载对话框
// 导入: <input type="file"> 选择文件 → base64 分片上传 → 后端解码应用
// ============================================================

// ArrayBuffer → base64（分块处理避免栈溢出）
function bufToB64(buf) {
    const bytes = new Uint8Array(buf);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
}

// 读取 File 为 ArrayBuffer（兼容旧 WebView）
function readAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => reject(r.error || '文件读取失败');
        r.readAsArrayBuffer(file);
    });
}

async function exportConfig() {
    const pathInput = document.getElementById('exportPathInput');
    const path = pathInput.value.trim();
    if (!path) { toast('请输入导出路径', 2500); return; }
    toast('正在导出配置...');
    try {
        const out = await execLocked(`sh ${BACKEND} export '${path}'`, '导出配置');
        const trimmed = out.trim();
        if (trimmed.startsWith('OK')) {
            localStorage.setItem('k80u_export_path', path);
            toast(trimmed.replace('OK: ', ''), 3500);
            setLastAction('导出配置: ' + path);
        } else {
            throw new Error(trimmed || '导出失败');
        }
    } catch (e) {
        toast('导出失败: ' + (e.message || e), 4000);
        setLastAction('导出失败');
    }
}

// 通过文件选择框导入（stage 模式: 只导入文件，不自动应用）
let importStaged = false;

async function importFromFile(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
        toast('文件过大（超过 5MB），不是有效的配置包', 4000);
        return;
    }
    if (!confirm(`确认导入 "${file.name}" ？\n\n导入后需点击「应用配置」才会覆盖当前调音设置并使其生效。`)) return;
    toast('正在读取文件...');
    try {
        const buf = await readAsArrayBuffer(file);
        const b64 = bufToB64(buf);
        const CHUNK = 32768;
        const total = Math.ceil(b64.length / CHUNK);

        let out = await execLocked(`sh ${BACKEND} import_b64_start`, '开始导入');
        if (!out.trim().startsWith('OK')) throw new Error(out.trim());
        for (let i = 0; i < b64.length; i += CHUNK) {
            const idx = Math.floor(i / CHUNK) + 1;
            toast(`正在上传配置 ${idx}/${total}...`);
            out = await execLocked(`sh ${BACKEND} import_b64_chunk '${b64.substring(i, i + CHUNK)}'`, `上传配置 ${idx}/${total}`);
            if (!out.trim().startsWith('OK')) throw new Error(out.trim());
        }
        toast('正在导入配置...');
        out = await execLocked(`sh ${BACKEND} import_b64_finish`, '导入配置');
        const trimmed = out.trim();
        if (trimmed.startsWith('OK')) {
            importStaged = true;
            eqDataDirty = true;  // XML 已被导入覆盖，EQ 页面需重新读取
            document.getElementById('importApplyBtn').disabled = false;
            toast(trimmed.replace('OK: ', ''), 3500);
            setLastAction('导入配置: ' + file.name + '（未应用）');
        } else {
            throw new Error(trimmed || '导入失败');
        }
    } catch (e) {
        toast('导入失败: ' + (e.message || e), 4000);
        setLastAction('导入失败');
    }
}

// 应用已导入的配置（属性注入 + 重启音频服务）
async function applyImported() {
    if (!importStaged) { toast('请先选择文件导入配置', 2500); return; }
    if (!confirm('确认应用已导入的配置？\n\n当前全部调音设置将被覆盖，音频服务会自动重启（播放会短暂中断）。')) return;
    toast('正在应用配置...', 4000);
    try {
        const out = await execLocked(`sh ${BACKEND} import_apply`, '应用配置');
        const trimmed = out.trim();
        if (trimmed.startsWith('OK')) {
            importStaged = false;
            document.getElementById('importApplyBtn').disabled = true;
            toast(trimmed.replace('OK: ', ''), 3500);
            setLastAction('应用已导入的配置');
            // 刷新当前页数值，避免界面仍显示导入前的旧值
            eqDataDirty = true;
            if (currentType) switchType(currentType);
        } else {
            throw new Error(trimmed || '应用失败');
        }
    } catch (e) {
        toast('应用失败: ' + (e.message || e), 4000);
        setLastAction('应用配置失败');
    }
}

// 通过路径导入（stage 模式: 只导入文件，不自动应用）
async function importFromPath() {
    const pathInput = document.getElementById('importPathInput');
    const path = pathInput.value.trim();
    if (!path) { toast('请输入导入路径', 2500); return; }
    if (!confirm(`确认从以下路径导入配置？\n\n${path}\n\n导入后需点击「应用配置」才会覆盖当前调音设置并使其生效。`)) return;
    toast('正在导入配置...');
    try {
        const out = await execLocked(`sh ${BACKEND} import_path '${path}'`, '按路径导入');
        const trimmed = out.trim();
        if (trimmed.startsWith('OK')) {
            importStaged = true;
            eqDataDirty = true;  // XML 已被导入覆盖，EQ 页面需重新读取
            localStorage.setItem('k80u_import_path', path);
            document.getElementById('importApplyBtn').disabled = false;
            toast(trimmed.replace('OK: ', ''), 3500);
            setLastAction('导入配置: ' + path + '（未应用）');
        } else {
            throw new Error(trimmed || '导入失败');
        }
    } catch (e) {
        toast('导入失败: ' + (e.message || e), 4000);
        setLastAction('导入失败');
    }
}

// ============================================================
// 诊断
// ============================================================
async function runDiagnostics() {
    const output = document.getElementById('debugOutput');
    const section = document.getElementById('debugSection');
    section.style.display = 'block';
    output.textContent = '正在运行诊断...\n';

    const append = (text) => {
        output.textContent += text + '\n';
        output.scrollTop = output.scrollHeight;
    };

    append('=== 环境检测 ===');
    append(`ksu 对象: ${typeof ksu !== 'undefined' ? '存在' : '不存在'}`);
    append(`user agent: ${navigator.userAgent}`);
    append('');

    append('=== 后端状态 ===');
    try {
        const status = await exec(`sh ${BACKEND} status`);
        append(status);
    } catch (e) { append(`错误: ${e}`); }
    append('');

    for (const pid of [1, 2, 3]) {
        append(`=== 读取 IEQ preset ${pid} (${IEQ_PRESET_NAMES[pid]}) ===`);
        try {
            const raw = await exec(`sh ${BACKEND} read ieq ${pid}`);
            append(`输出: "${raw.trim()}"`);
            const values = raw.trim().split(/\s+/).filter(v => v.trim() !== '');
            append(`数量: ${values.length}`);
        } catch (e) { append(`错误: ${e}`); }
        append('');
    }

    append(`=== 读取 GEQ ===`);
    try {
        const raw = await exec(`sh ${BACKEND} read geq`);
        append(`输出: "${raw.trim()}"`);
        const values = raw.trim().split(/\s+/).filter(v => v.trim() !== '');
        append(`数量: ${values.length}`);
    } catch (e) { append(`错误: ${e}`); }
    append('');
    append('=== 诊断完成 ===');
}

// ============================================================
// 初始化
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    renderBands();
    drawCurve();

    // 默认显示导入导出页，隐藏 EQ 专用操作按钮
    document.querySelector('.actions').style.display = 'none';
    // 默认显示 IEQ preset 选择器（因为默认类型是 ieq）
    document.getElementById('ieqPresets').style.display = '';

    // EQ 类型切换
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchType(btn.dataset.type));
    });

    // IEQ preset 切换
    document.querySelectorAll('.ieq-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => switchIeqPreset(parseInt(btn.dataset.presetId)));
    });

    // 预设按钮
    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
    });

    // EQ 操作按钮
    document.getElementById('saveBtn').addEventListener('click', saveGEQ);
    document.getElementById('resetBtn').addEventListener('click', resetGEQ);
    document.getElementById('backupBtn').addEventListener('click', backupGEQ);
    document.getElementById('restoreBtn').addEventListener('click', restoreGEQ);
    document.getElementById('applyBtn').addEventListener('click', applyChanges);

    // 音效参数按钮
    document.getElementById('ieqEnableBtn').addEventListener('click', ieqEnable);
    document.getElementById('ieqDisableBtn').addEventListener('click', ieqDisable);
    document.getElementById('bassEnableBtn').addEventListener('click', bassEnable);
    document.getElementById('bassDisableBtn').addEventListener('click', bassDisable);
    document.getElementById('bassSaveBtn').addEventListener('click', bassSave);
    document.getElementById('dialogEnableBtn').addEventListener('click', dialogEnable);
    document.getElementById('dialogDisableBtn').addEventListener('click', dialogDisable);
    document.getElementById('dialogSaveBtn').addEventListener('click', dialogSave);
    document.getElementById('effectsApplyBtn').addEventListener('click', applyChanges);
    document.getElementById('backupNowBtn').addEventListener('click', async () => {
        try {
            const out = await exec(`sh ${BACKEND} backup_all`);
            toast(out.replace('OK: ', ''), 3000);
        } catch (e) {
            toast('备份失败: ' + (e.message || e), 3000);
        }
    });
    document.getElementById('restoreLatestBtn').addEventListener('click', async () => {
        if (!confirm('确认还原最近一次备份？当前调音会被覆盖。')) return;
        try {
            const out = await exec(`sh ${BACKEND} restore_latest`);
            toast(out.replace('OK: ', ''), 3500);
            eqDataDirty = true;
            if (currentType) switchType(currentType);
        } catch (e) {
            toast('还原失败: ' + (e.message || e), 3000);
        }
    });
    document.querySelectorAll('[data-mode]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const mode = btn.dataset.mode;
            try {
                const out = await exec(`sh ${BACKEND} set_sound_mode ${mode}`);
                toast(out.replace('OK: ', ''), 3000);
                await exec(`sh ${BACKEND} apply`);
                loadMode();
            } catch (e) {
                toast('切换失败: ' + (e.message || e), 3000);
            }
        });
    });

    // Dolby 属性管理按钮
    document.getElementById('propsRefreshBtn').addEventListener('click', loadProps);
    document.getElementById('propsApplyAllBtn').addEventListener('click', applyPropsConf);
    document.getElementById('propsResetConfBtn').addEventListener('click', resetPropsConf);
    document.getElementById('addPropBtn').addEventListener('click', addCustomProp);

    // 高级调音按钮
    document.getElementById('advLoadBtn').addEventListener('click', () => {
        advProfileId = parseInt(document.getElementById('advProfile').value);
        advEndpoint = document.getElementById('advEndpoint').value;
        advTuningName = document.getElementById('advTuning').value;
        renderAdvanced();
        loadAdvanced();
    });
    document.getElementById('advApplyBtn').addEventListener('click', applyAdvanced);
    // 选择器变化时重新渲染（不自动加载，等用户点击加载按钮）
    document.getElementById('advProfile').addEventListener('change', () => {
        advProfileId = parseInt(document.getElementById('advProfile').value);
        renderAdvanced();
        loadAdvanced();
    });
    document.getElementById('advEndpoint').addEventListener('change', () => {
        advEndpoint = document.getElementById('advEndpoint').value;
        renderAdvanced();
        loadAdvanced();
    });
    document.getElementById('advTuning').addEventListener('change', () => {
        advTuningName = document.getElementById('advTuning').value;
        renderAdvanced();
        loadAdvanced();
    });

    // 配置导出/导入按钮
    document.getElementById('exportBtn').addEventListener('click', exportConfig);
    document.getElementById('importPickBtn').addEventListener('click', () => {
        document.getElementById('importFileInput').click();
    });
    document.getElementById('importFileInput').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';  // 允许重复选择同一文件
        importFromFile(file);
    });
    document.getElementById('importApplyBtn').addEventListener('click', applyImported);
    document.getElementById('importPathBtn').addEventListener('click', importFromPath);
    // 恢复上次使用的导出/导入路径
    const savedExportPath = localStorage.getItem('k80u_export_path');
    if (savedExportPath) document.getElementById('exportPathInput').value = savedExportPath;
    const savedImportPath = localStorage.getItem('k80u_import_path');
    if (savedImportPath) document.getElementById('importPathInput').value = savedImportPath;

    // Virtualizer / Spectral / Volume Leveler 按钮（通用函数）
    ['virtualizer', 'spectral', 'volumeleveler'].forEach(type => {
        const enableBtn = document.getElementById(`${type}EnableBtn`);
        const disableBtn = document.getElementById(`${type}DisableBtn`);
        const saveBtn = document.getElementById(`${type}SaveBtn`);
        const slider = document.getElementById(`${type}Slider`);
        const valSpan = document.getElementById(`${type}Value`);
        if (enableBtn) enableBtn.addEventListener('click', () => propEffectAction(type, 'enable'));
        if (disableBtn) disableBtn.addEventListener('click', () => propEffectAction(type, 'disable'));
        if (saveBtn) saveBtn.addEventListener('click', () => propEffectSave(type));
        if (slider) slider.addEventListener('input', (e) => {
            if (valSpan) valSpan.textContent = e.target.value;
        });
    });

    // 滑块实时更新
    document.getElementById('bassSlider').addEventListener('input', (e) => {
        document.getElementById('bassValue').textContent = e.target.value;
    });
    document.getElementById('dialogSlider').addEventListener('input', (e) => {
        document.getElementById('dialogValue').textContent = e.target.value;
    });

    // 诊断
    document.getElementById('retryBtn').addEventListener('click', () => {
        toast('正在重新加载...');
        loadStatus();
        if (currentTab === 'effects') loadEffects();
        else loadGEQ();
    });
    document.getElementById('diagBtn').addEventListener('click', runDiagnostics);
    document.getElementById('closeDebugBtn').addEventListener('click', () => {
        document.getElementById('debugSection').style.display = 'none';
    });

    window.addEventListener('resize', drawCurve);

    loadStatus();
    loadGEQ();
});


// ============================================================
// 主题切换（经典 / 液态玻璃），选择保存在 localStorage
// ============================================================
(function initTheme() {
    const KEY = 'k80u_theme';
    function applyTheme(name) {
        document.body.classList.toggle('theme-glass', name === 'glass');
        const btn = document.getElementById('themeToggleBtn');
        if (btn) btn.textContent = (name === 'glass') ? '经典' : '液态玻璃';
    }
    function boot() {
        const saved = localStorage.getItem(KEY) || 'classic';
        applyTheme(saved);
        const btn = document.getElementById('themeToggleBtn');
        if (btn) btn.addEventListener('click', () => {
            const next = document.body.classList.contains('theme-glass') ? 'classic' : 'glass';
            try { localStorage.setItem(KEY, next); } catch (e) {}
            applyTheme(next);
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();