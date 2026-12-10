(() => {
    "use strict";
    if (window.__radarMenuLoaded)
        return;
    window.__radarMenuLoaded = !0;
    const e = { width: 21.5, height: 21.5, shape: "circle", x: 0, y: 0, border: 3, color: "#000000", enabled: !0, alpha: 255 }, t = ["circle", "square", "rectangle", "oval"], a = { circle: { width: 21.5, height: 21.5, lift: 0 }, square: { width: 22, height: 22, lift: 0 }, rectangle: { width: 27, height: 18, lift: 3 }, oval: { width: 26, height: 22, lift: 3 } }, r = { width: { min: 10, max: 35, step: .5, unit: " vh" }, height: { min: 10, max: 35, step: .5, unit: " vh" }, border: { min: 0, max: 10, step: 1, unit: " px" } };
    function n(e) { return "circle" === e || "oval" === e ? "50%" : "12%"; }
    let i, o, d, s = null, l = { ...e }, p = !1, h = 0, u = !1, c = 0, m = null, g = !1, f = 0, b = null, x = null;
    function y(e, t = !1) { if (i) {
        const a = i.querySelector(".radar-status");
        if (a.textContent = e, a.classList.toggle("error", t), t && !p) {
            let t = document.getElementById("radar-error");
            t || (t = document.createElement("div"), t.id = "radar-error", t.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483647;padding:12px 16px;background:#231b25;color:#ff9b9b;border:1px solid #b25464;border-radius:8px;font:14px "Radar Open Sans", "Hassle Open Sans", sans-serif;pointer-events:none', document.body.appendChild(t)), t.textContent = "[RADAR] " + e, clearTimeout(d), d = setTimeout((() => t.remove()), 6e3);
        }
    } t && console.error("[RADAR]", e); }
    function v(e) { if (!e)
        return o && o.remove(), void (o = null); const t = n(e.shape), a = Math.ceil(100 * Math.hypot(e.width, e.height)) / 100, r = document.createElement("style"); r.id = "radar-map-style", r.textContent = `\n            .hud-radmir-radar { align-items: flex-end; bottom: 4.68vh; display: flex; height: 25.93vh; justify-content: center; left: 6.58vh; position: absolute; text-align: center; width: 25.93vh; }\n            .hud-radmir-radar__radar { align-items: center; display: flex; justify-content: center; position: relative; width: ${e.width}vh !important; height: ${e.height}vh !important; }\n            .hud-hassle-radar { height: 35.65vh; left: 6.67vh; position: absolute; top: 6.57vh; transform-origin: left top; width: 35.83vh; }\n            .hud-radmir-radar { left: ${9.045 + e.x}vh !important; bottom: ${4.68 + e.y}vh !important; width: ${e.width}vh !important; }\n            .hud-hassle-radar { left: ${6.67 + e.x}vh !important; top: ${6.57 - e.y}vh !important; }\n            .hud-radmir-radar__map_hidden, .hud-hassle-radar__map_hidden { opacity: 0; visibility: hidden; }\n            .hud-radmir-radar__map, .hud-hassle-radar__map { box-sizing: border-box !important; flex-shrink: 0 !important; width: ${e.width}vh !important; height: ${e.height}vh !important; padding: 0 !important; position: relative !important; overflow: hidden !important; border: ${e.border}px solid ${radarCssColor(e)} !important; border-radius: ${t} !important; }\n            .hud-radmir-radar__map .hud-hassle-map, .hud-hassle-radar__map .hud-hassle-map { align-items: center; display: flex; justify-content: center; position: absolute !important; width: ${a}vh !important; height: ${a}vh !important; left: 50% !important; top: 50% !important; margin-left: -${a / 2}vh !important; margin-top: -${a / 2}vh !important; border-radius: 0 !important; }\n            .hud-hassle-map .map-mask, .hud-hassle-map .tiles-container, .hud-hassle-map .gang-zones, .hud-hassle-map .gang-zones__wrapper, .hud-hassle-map .markers-container, .hud-hassle-map .nearby-players-container { align-items: center; display: flex; justify-content: center; position: absolute; }\n            .hud-hassle-map .map-mask { height: 100%; overflow: hidden; width: 100%; z-index: 0; }\n            .hud-hassle-map .tile { background-size: cover; height: 256px; position: absolute; width: 256px; }\n            .hud-hassle-map .route { height: 6144px; position: absolute; width: 6144px; }\n            .hud-hassle-map .gang-zones__wrapper { transform: scaleY(-1); }\n            .hud-hassle-map .gang-zones__item { opacity: .4; position: absolute; }\n            .hud-hassle-map .markers-container, .hud-hassle-map .nearby-players-container { z-index: 99; }\n            .hud-hassle-map .marker, .hud-hassle-map .nearby-player { position: absolute; }\n            .hud-hassle-map .marker-icon { background-size: cover; height: 32px; width: 32px; }\n            .hud-hassle-map .marker-checkpoint { background: #c30202; border: 3px solid #000; height: 18px; left: 50%; position: absolute; top: 50%; transform: translate(-50%, -50%); width: 18px; }\n            .hud-hassle-map .nearby-player-icon { background: #000; border: 1px solid #000; height: 15px; opacity: 1; width: 15px; }\n            .hud-hassle-map .player-icon { position: relative; z-index: 99; }\n            .hud-hassle-map .player-icon img { height: 48px; width: 48px; }\n            .hud-radmir-radar__map .hud-hassle-map .map-mask, .hud-hassle-map .hud-hassle-map .map-mask { box-sizing: border-box !important; border: 0 !important; border-radius: 0 !important; }\n            .hud-radmir-radar__map .hud-radmir-radar__radar-border, .hud-radmir-radar__radar > .hud-radmir-radar__radar-border_new-year, .hud-hassle-radar__map .hud-hassle-radar__map-new-year-border { display: none !important; }\n        `, document.head.appendChild(r), o && o.remove(), o = r; }
    function w() { const e = document.querySelectorAll(".hud-radmir-radar__map .hud-hassle-map, .hud-hassle-radar__map .hud-hassle-map"); for (const t of e) {
        let e = t, a = !0;
        for (; e && 1 === e.nodeType;) {
            const t = window.getComputedStyle(e);
            if ("none" === t.display || "hidden" === t.visibility || 0 === parseFloat(t.opacity)) {
                a = !1;
                break;
            }
            e = e.parentElement;
        }
        const r = t.getBoundingClientRect();
        if (a && r.width > 0 && r.height > 0)
            return t;
    } return null; }
    function radarCssColor(settings) {
        const rgb = parseInt(settings.color.slice(1), 16);
        return 'rgba(' + ((rgb >> 16) & 255) + ',' + ((rgb >> 8) & 255) + ',' + (rgb & 255) + ',' + (settings.alpha / 255) + ')';
    }
    function radarParseColor(text) {
        let value = text.trim().toLowerCase();
        let hex;
        if (/^0x[0-9a-f]{8}$/.test(value)) {
            hex = value.slice(4) + value.slice(2, 4);
        } else if (/^0x[0-9a-f]{6}$/.test(value)) {
            hex = value.slice(2);
        } else if (/^#?[0-9a-f]{3,4}$/.test(value)) {
            hex = value.replace('#', '').split('').map(ch => ch + ch).join('');
        } else if (/^#?[0-9a-f]{6}([0-9a-f]{2})?$/.test(value)) {
            hex = value.replace('#', '');
        }
        if (hex) return { color: '#' + hex.slice(0, 6), alpha: hex.length === 8 ? parseInt(hex.slice(6), 16) : 255 };
        if (/^\d+(?:\s*,\s*\d+){2}$/.test(value)) value = 'rgb(' + value + ')';
        if (!/^(?:[a-z]+|(?:rgb|rgba|hsl|hsla)\([\d.,%+\-\s/]+\))$/.test(value) || /^(?:inherit|initial|unset|revert|currentcolor)$/.test(value)) return null;
        const element = document.createElement('span');
        element.style.color = value;
        if (!element.style.color) return null;
        element.setAttribute('style', 'color:' + value + ' !important;position:absolute;visibility:hidden');
        document.body.appendChild(element);
        const computed = window.getComputedStyle(element).color;
        element.remove();
        const match = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/.exec(computed);
        if (!match) return null;
        const rgb = [1, 2, 3].map(index => ('0' + Number(match[index]).toString(16)).slice(-2)).join('');
        return { color: '#' + rgb, alpha: match[4] === undefined ? 255 : Math.round(Number(match[4]) * 255) };
    }
    function radarColorText(settings) {
        return settings.color.toUpperCase() + (settings.alpha === 255 ? '' : ('0' + settings.alpha.toString(16)).slice(-2).toUpperCase());
    }
    function radarCommitColor(showError) {
        const input = i.querySelector('.radar-color-input');
        const color = radarParseColor(input.value);
        if (!color) {
            if (showError) y('Некорректный цвет. Пример: #FF8800, rgb(255, 136, 0), hsl(32, 100%, 50%).', true);
            return false;
        }
        l.color = color.color;
        l.alpha = color.alpha;
        x();
        k();
        return true;
    }
    function k() { Object.keys(r).forEach((e => { const t = r[e], a = i.querySelector('[data-slider="' + e + '"]'), n = 100 * (l[e] - t.min) / (t.max - t.min); i.querySelector('[data-value="' + e + '"]').textContent = l[e] + t.unit, a.querySelector(".slider-fill").style.width = n + "%", a.querySelector(".slider-thumb").style.left = n + "%", a.setAttribute("aria-valuenow", l[e]); })), i.querySelectorAll("[data-shape]").forEach((e => { e.classList.toggle("active", e.dataset.shape === l.shape); })), i.querySelector(".color-value").textContent = radarColorText(l), i.querySelector(".color-swatch").style.background = radarCssColor(l); const colorInput = i.querySelector(".radar-color-input"); if (document.activeElement !== colorInput) colorInput.value = radarColorText(l); const e = i.querySelector(".radar-preview-map"); e.style.width = l.width / 35 * 150 + "px", e.style.height = l.height / 35 * 150 + "px", e.style.borderRadius = n(l.shape), e.style.border = l.border + "px solid " + radarCssColor(l), v(l); }
    function _() { if (p)
        if (m)
            y("Дождись завершения сохранения.", !0);
        else {
            b && b(), p = !1, i.remove(), v(s);
            try {
                window.setCursorStatus("RadarSettings", !1);
            }
            catch (e) {
                console.error("[RADAR] Не удалось освободить курсор:", e);
            }
        } }
    function E() { if (!radarCommitColor(true)) return; if (m)
        return; if (!u)
        return void y("Нет связи с radar.asi. Проверь radar.log.", !0); if (!w())
        return void y("Игровая HTML-карта скрыта или не найдена. Настройки не сохранены.", !0); const e = "undefined" != typeof loaderModule ? loaderModule : window.loaderModule, a = e && e.game && e.game.chat, r = a && "function" == typeof a.sendInput ? e => a.sendInput(e) : "function" == typeof window.sendChatInput ? e => window.sendChatInput(e) : null; if (!r)
        return void y("Не найден API чата для сохранения. Проверь совместимость клиента.", !0); c = c % 2147483646 + 1; const n = c; m = { id: n, settings: { ...l }, timer: null }, m.timer = setTimeout((() => { m && m.id === n && (m = null, y("Нет подтверждения от radar.asi. Проверь radar.log.", !0)); }), 5e3), y("Сохранение в radar-settings.json..."); try {
        r(`/radarsave ${n} ${2 * l.width} ${2 * l.height} ${t.indexOf(l.shape)} ${l.x} ${l.y} ${l.border} ${parseInt(l.color.slice(1), 16)} ${l.enabled ? 1 : 0} ${l.alpha}`);
    }
    catch (e) {
        clearTimeout(m.timer), m = null, y("Не удалось отправить настройки: " + e.message, !0);
    } }
    function S() { const n = document.createElement("style"); function o(e, t) { const a = r[e]; return `<div class="field"><label>${t}<output data-value="${e}"></output></label><div class="slider-row"><button data-adjust="${e}" data-step="-1">−</button><div class="slider" data-slider="${e}" role="slider" tabindex="0" aria-label="${t}" aria-valuemin="${a.min}" aria-valuemax="${a.max}"><div class="slider-track"><div class="slider-fill"></div></div><div class="slider-thumb"></div></div><button data-adjust="${e}" data-step="1">+</button></div></div>`; } function d(e, t) { const a = r[e]; l[e] = Math.max(a.min, Math.min(a.max, l[e] + t * a.step)), "circle" !== l.shape && "square" !== l.shape || "width" !== e && "height" !== e || (l["width" === e ? "height" : "width"] = l[e]), k(); } n.textContent = "\n            @font-face { font-family: 'Radar Open Sans'; src: url('./assets/HassleOpenSans-Regular.ttf') format('truetype'); font-style: normal; font-weight: 400; }\n            #radar-settings { position:fixed; left:0; right:0; top:0; bottom:0; z-index:2147483646; display:flex; align-items:center; justify-content:center; background:rgba(0,0,0,.52); font:14px 'Radar Open Sans','Hassle Open Sans',sans-serif; color:#f2f4f8; pointer-events:auto; }\n            #radar-settings * { box-sizing:border-box; font-family:'Radar Open Sans','Hassle Open Sans',sans-serif !important; }\n            #radar-settings .radar-panel { width:740px; max-width:95vw; max-height:95vh; overflow:auto; border:1px solid #303546; border-radius:14px; background:#12151e; box-shadow:0 20px 70px rgba(0,0,0,.7); display:flex; }\n            #radar-settings .radar-main, #radar-settings .radar-side { padding:24px; }\n            #radar-settings .radar-main { width:60%; } #radar-settings .radar-side { width:40%; background:#0f121a; border-left:1px solid #282d3c; }\n            #radar-settings h2 { margin:0 0 4px; font-size:20px; } #radar-settings .sub { color:#8f96a8; font-size:12px; margin:0 0 25px; }\n            #radar-settings .field { margin:0 0 12px; } #radar-settings .field label { display:flex; justify-content:space-between; margin-bottom:4px; } #radar-settings output { color:#a99dfc; }\n            #radar-settings .slider-row, #radar-settings .shapes, #radar-settings .colors { display:flex; align-items:center; }\n            #radar-settings .slider-row button { width:32px; padding:3px; }\n            #radar-settings .slider { position:relative; flex:1; height:24px; margin:0 10px; cursor:pointer; }\n            #radar-settings .slider-track { position:absolute; left:0; right:0; top:9px; height:6px; background:#34394a; border-radius:3px; }\n            #radar-settings .slider-fill { position:absolute; left:0; top:0; height:6px; background:#8072f4; border-radius:3px; }\n            #radar-settings .slider-thumb { position:absolute; top:4px; margin-left:-8px; width:16px; height:16px; border-radius:50%; background:#c5bdff; }\n            #radar-settings .shapes { flex-wrap:wrap; }\n            #radar-settings .shapes button { width:50%; }\n            #radar-settings .palette { height:70px; position:relative; cursor:crosshair; background:linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, red); }\n            #radar-settings .hue { position:relative; height:18px; margin-top:6px; cursor:crosshair; background:linear-gradient(to right, red, yellow, lime, cyan, blue, magenta, red); }\n            #radar-settings .palette-marker, #radar-settings .hue-marker { position:absolute; width:10px; height:10px; margin:-5px 0 0 -5px; border:2px solid white; border-radius:50%; pointer-events:none; }\n            #radar-settings .radar-color-input { display:block; width:100%; margin-top:8px; padding:7px; color:#f2f4f8; background:#1b202e; border:1px solid #515a73; border-radius:6px; font:inherit; }\n            #radar-settings .color-swatch { display:inline-block; width:24px; height:18px; border:1px solid #aaa; vertical-align:middle; }\n            #radar-settings button { font:inherit; cursor:pointer; color:#d8deeb; border:1px solid #31374a; background:#1b202e; border-radius:8px; padding:7px 4px; }\n            #radar-settings button:hover { background:#272d40; } #radar-settings button.active { background:#302950; border-color:#8072f4; color:white; }\n            #radar-drag-layer { position:fixed; z-index:2147483646; left:0; top:0; right:0; bottom:0; pointer-events:auto; }\n            #radar-drag-handle { position:fixed; z-index:1; background:rgba(128,114,244,.18); border:2px dashed #c5bdff; cursor:move; box-sizing:border-box; pointer-events:auto; user-select:none; }\n            #radar-drag-done { position:fixed; z-index:2; top:20px; left:30%; width:40%; padding:12px; color:white; background:#302950; border:1px solid #8072f4; cursor:pointer; pointer-events:auto; }\n            #radar-settings .radar-preview { height:195px; display:flex; align-items:center; justify-content:center; border-radius:10px; background:#151924; border:1px solid #292e3c; }\n            #radar-settings .radar-preview-map { display:flex; align-items:center; justify-content:center; overflow:hidden; background:linear-gradient(135deg,#455a73,#334152 45%,#294b42 46%,#3f5b50); border:2px solid #9a8eff; transition:width .1s,height .1s,border-radius .1s; }\n            #radar-settings .radar-preview-map:after { content:'▲'; color:#fff; font-size:18px; text-shadow:0 1px 5px #000; }\n            #radar-settings .caption { color:#8f96a8; margin:0 0 10px; font-size:12px; }\n            #radar-settings .radar-status { min-height:50px; color:#8f96a8; font-size:12px; margin:15px 0; } #radar-settings .radar-status.error { color:#ff8585; }\n            #radar-settings .actions button { display:block; width:100%; margin-bottom:8px; } #radar-settings .apply { background:#6c5ce7; border-color:#6c5ce7; color:white; } #radar-settings .apply:hover { background:#8072f4; }\n        ", document.head.appendChild(n), i = document.createElement("div"), i.id = "radar-settings", i.innerHTML = `<div class="radar-panel"><section class="radar-main"><h2>Настройка радара</h2><p class="sub">Команда /radar · Локальный профиль</p>\n            ${o("width", "Ширина")}${o("height", "Высота")}${o("border", "Толщина обводки")}\n            <div class="field"><label>Форма</label><div class="shapes"><button data-shape="square">Квадратный</button><button data-shape="rectangle">Прямоугольный</button><button data-shape="circle">Круг</button><button data-shape="oval">Овальный</button></div></div>\n            <div class="field"><label>Цвет обводки <span><span class="color-swatch"></span> <span class="color-value"></span></span></label><div class="palette"><div class="palette-marker"></div></div><div class="hue"><div class="hue-marker"></div></div><input class="radar-color-input" type="text" spellcheck="false" aria-label="Код цвета обводки" placeholder="#FF8800 или rgb(255, 136, 0)"></div>\n            <button class="reset">По умолчанию</button></section><aside class="radar-side"><p class="caption">ПРЕДПРОСМОТР</p><div class="radar-preview"><div class="radar-preview-map"></div></div><div class="radar-status" role="status"></div><div class="actions"><button class="move">Переместить мышкой</button><button class="apply">Применить</button><button class="cancel">Отмена / Закрыть</button></div></aside></div>`, i.querySelectorAll("[data-adjust]").forEach((e => e.addEventListener("click", (() => { d(e.dataset.adjust, Number(e.dataset.step)); })))); const colorInput = i.querySelector('.radar-color-input');
        colorInput.addEventListener('input', () => { radarCommitColor(false); });
        colorInput.addEventListener('change', () => { if (radarCommitColor(true)) { colorInput.value = radarColorText(l); y(''); } });
        colorInput.addEventListener('keydown', event => { if (event.key === 'Enter' || event.keyCode === 13) { event.preventDefault(); if (radarCommitColor(true)) { colorInput.value = radarColorText(l); y(''); } } });
        let S = null; function M(e) { if (!S)
        return; const t = r[S.dataset.slider], a = S.getBoundingClientRect(); if (!a.width)
        return; const n = Math.max(0, Math.min(1, (e.clientX - a.left) / a.width)), i = S.dataset.slider; l[i] = Math.round((t.min + n * (t.max - t.min)) / t.step) * t.step, "circle" !== l.shape && "square" !== l.shape || "width" !== i && "height" !== i || (l["width" === i ? "height" : "width"] = l[i]), k(); } i.querySelectorAll("[data-slider]").forEach((e => { e.addEventListener("mousedown", (t => { S = e, M(t), t.preventDefault(); })), e.addEventListener("keydown", (t => { "ArrowLeft" !== t.key && "ArrowDown" !== t.key || (d(e.dataset.slider, -1), t.preventDefault()), "ArrowRight" !== t.key && "ArrowUp" !== t.key || (d(e.dataset.slider, 1), t.preventDefault()); })); })), document.addEventListener("mousemove", M), document.addEventListener("mouseup", (() => { S = null; })), i.querySelectorAll("[data-shape]").forEach((e => e.addEventListener("click", (() => { const t = a[e.dataset.shape]; l.y = Math.max(-50, Math.min(50, l.y + t.lift - a[l.shape].lift)), l.shape = e.dataset.shape, l.width = t.width, l.height = t.height, k(); })))); let $ = 0, C = 1, L = 1, q = null; const A = i.querySelector(".palette"); function R() { A.style.background = "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(" + $ + ",100%,50%))"; const e = i.querySelector(".palette-marker"); e.style.left = 100 * C + "%", e.style.top = 100 * (1 - L) + "%"; const t = i.querySelector(".hue-marker"); t.style.left = $ / 360 * 100 + "%", t.style.top = "50%"; } function z(e) { if (!q)
        return; const t = q.getBoundingClientRect(); if (!t.width || !t.height)
        return; const a = Math.max(0, Math.min(1, (e.clientX - t.left) / t.width)), r = Math.max(0, Math.min(1, (e.clientY - t.top) / t.height)); q === A ? (C = a, L = 1 - r) : $ = 360 * a; const n = e => { const t = (e + $ / 60) % 6; return L - L * C * Math.max(0, Math.min(t, 4 - t, 1)); }; l.color = "#" + [n(5), n(3), n(1)].map((e => Math.round(255 * e).toString(16).padStart(2, "0"))).join(""), R(), k(); } x = function () { const e = [1, 3, 5].map((e => parseInt(l.color.substr(e, 2), 16) / 255)), t = Math.max(...e), a = t - Math.min(...e); L = t, C = t ? a / t : 0, $ = a ? t === e[0] ? ((e[1] - e[2]) / a + 6) % 6 * 60 : t === e[1] ? 60 * ((e[2] - e[0]) / a + 2) : 60 * ((e[0] - e[1]) / a + 4) : 0, R(); }, [A, i.querySelector(".hue")].forEach((e => e.addEventListener("mousedown", (t => { q = e, z(t), t.preventDefault(); })))), document.addEventListener("mousemove", z), document.addEventListener("mouseup", (() => { q = null; })); let j = null, I = null, O = null, D = null, T = null, P = null, H = null; function N() { if (P = null, !D || !I || !T)
        return; if (!document.documentElement.contains(T))
        return b(), void y("Радар исчез во время перемещения.", !0); const e = T.classList.contains("hud-hassle-radar"); T.style.setProperty("left", (e ? 6.67 : 9.045) + l.x + "vh", "important"), T.style.setProperty(e ? "top" : "bottom", (e ? 6.57 - l.y : 4.68 + l.y) + "vh", "important"), I.style.left = D.left + (l.x - D.dx) * D.pixelsPerVh + "px", I.style.top = D.top - (l.y - D.dy) * D.pixelsPerVh + "px"; } function B() { null !== P && (cancelAnimationFrame(P), N()), D && (T && H && (Object.keys(H).forEach((e => { const t = H[e]; t.value ? T.style.setProperty(e, t.value, t.priority) : T.style.removeProperty(e); })), H = null), D = null, v(l)); } b = function () { I && (B(), j.remove(), j = null, I = null, O = null, T = null, i.style.display = "", k()); }, i.querySelector(".move").addEventListener("click", (() => { const e = w(); if (!e)
        return void y("Игровая HTML-карта скрыта или не найдена.", !0); const t = e.closest(".hud-radmir-radar, .hud-hassle-radar"); if (!t)
        return void y("Контейнер радара не найден.", !0); T = t, i.style.display = "none", j = document.createElement("div"), j.id = "radar-drag-layer", I = document.createElement("div"), I.id = "radar-drag-handle", O = document.createElement("button"), O.id = "radar-drag-done", O.textContent = "Перетащи радар или используй стрелки · Готово"; const a = e.parentElement.getBoundingClientRect(); I.style.left = a.left + "px", I.style.top = a.top + "px", I.style.width = a.width + "px", I.style.height = a.height + "px", j.appendChild(I), j.appendChild(O), document.body.appendChild(j), I.addEventListener("mousedown", (e => { const t = T.getBoundingClientRect(), a = T.offsetWidth ? t.width / T.offsetWidth : 1, r = I.getBoundingClientRect(); if (!window.innerHeight || !a)
        return void y("Не удалось определить масштаб радара.", !0); const n = T.classList.contains("hud-hassle-radar") ? "top" : "bottom"; H = {}, ["left", n].forEach((e => { H[e] = { value: T.style.getPropertyValue(e), priority: T.style.getPropertyPriority(e) }; })), D = { x: e.clientX, y: e.clientY, dx: l.x, dy: l.y, left: r.left, top: r.top, pixelsPerVh: window.innerHeight * a / 100 }, e.preventDefault(); })), O.addEventListener("click", b); })), document.addEventListener("mousemove", (e => { D && I && (l.x = Math.max(-50, Math.min(50, Math.round(D.dx + (e.clientX - D.x) / D.pixelsPerVh))), l.y = Math.max(-50, Math.min(50, Math.round(D.dy - (e.clientY - D.y) / D.pixelsPerVh))), null === P && (P = requestAnimationFrame(N))); }), !0), document.addEventListener("mouseup", B, !0), window.addEventListener("blur", B), i.querySelector(".reset").addEventListener("click", (() => { l = { ...e }, x(), k(); })), i.querySelector(".apply").addEventListener("click", E), i.querySelector(".cancel").addEventListener("click", _), document.addEventListener("keydown", (e => { if (p)
        if ("Escape" === e.key)
            e.preventDefault(), e.stopImmediatePropagation(), I ? b() : _();
        else if (I && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
            e.preventDefault(), e.stopImmediatePropagation(), B(), "ArrowLeft" === e.key && (l.x = Math.max(-50, l.x - 1)), "ArrowRight" === e.key && (l.x = Math.min(50, l.x + 1)), "ArrowUp" === e.key && (l.y = Math.min(50, l.y + 1)), "ArrowDown" === e.key && (l.y = Math.max(-50, l.y - 1)), v(l);
            const t = I && T && w();
            if (t) {
                const e = t.parentElement.getBoundingClientRect();
                I.style.left = e.left + "px", I.style.top = e.top + "px";
            }
        } }), !0), v(s); let V = null; function F() { if (g)
        return; g = !0; const e = document.createElement("script"); let t = !1; const a = setTimeout((() => r(!1)), 5e3); function r(r) { t || (t = !0, clearTimeout(a), e.remove(), g = !1, r && (f = 0)); } e.onload = () => r(!0), e.onerror = () => r(!1), e.src = "./radar-signal.js?t=" + Date.now(), document.head.appendChild(e); } window.__radarSignal = (a, r, n, o) => { if (r && r.alpha === undefined) r.alpha = 255; if (!Number.isInteger(a) || a < 0 || !Number.isInteger(n) || n < 0 || "boolean" != typeof o || !function (e) { return null === e || e && Number.isFinite(e.width) && e.width >= 10 && e.width <= 35 && Number.isInteger(2 * e.width) && Number.isFinite(e.height) && e.height >= 10 && e.height <= 35 && Number.isInteger(2 * e.height) && t.includes(e.shape) && ("circle" !== e.shape && "square" !== e.shape || e.width === e.height) && Number.isInteger(e.x) && e.x >= -50 && e.x <= 50 && Number.isInteger(e.y) && e.y >= -50 && e.y <= 50 && Number.isInteger(e.border) && e.border >= 0 && e.border <= 10 && /^#[0-9a-f]{6}$/.test(e.color) && Number.isInteger(e.alpha) && e.alpha >= 0 && e.alpha <= 255 && "boolean" == typeof e.enabled; }(r))
        return void y("Некорректный ответ radar.asi. Проверь radar.log.", !0); if (!u)
        return u = !0, s = r, c = n, h = a, void (p || v(s)); if (m && n === m.id) {
        const t = m;
        clearTimeout(t.timer), m = null, o && r && Object.keys(e).every((e => r[e] === t.settings[e])) ? (s = r, p ? _() : v(s)) : y("Не удалось сохранить radar-settings.json. Проверь radar.log.", !0);
    } if (a === h)
        return; if (a < h)
        return h = a, clearTimeout(V), s = r, c = n, void (p || v(s)); h = a, clearTimeout(V); let d = 0; !function t() { !p && "function" == typeof window.isOpenedChat && window.isOpenedChat() && d++ < 30 ? V = setTimeout(t, 100) : function () { if (p)
        return void _(); if ("function" != typeof window.setCursorStatus)
        return void y("Курсор ещё не готов. Войди на сервер и повтори /radar.", !0); if ("function" == typeof window.isOpenedChat && window.isOpenedChat() || window.cursorStatus)
        return void y("Сначала закрой чат или другое окно.", !0); l = { ...s || e, enabled: !0 }, x(), k(), document.body.appendChild(i); try {
        window.setCursorStatus("RadarSettings", !0);
    }
    catch (e) {
        return i.remove(), v(s), void y("Не удалось включить курсор: " + e.message, !0);
    } p = !0; const t = w(); y(t ? "Настрой радар и нажми «Применить»." : "Игровая HTML-карта не найдена. Проверь HUD.", !t); }(); }(); }, F(), setInterval(F, 350); }
    "loading" === document.readyState ? document.addEventListener("DOMContentLoaded", S, { once: !0 }) : S();
})();
