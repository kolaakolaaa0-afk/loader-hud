    (() => {
    'use strict';

    const currentHub = window.RadmirBuildHub;
    if (window.__radmirBuildHubLoaded && currentHub && currentHub.interfaceSettings &&
        typeof currentHub.interfaceSettings.get === 'function' && typeof currentHub.interfaceSettings.set === 'function' &&
        typeof currentHub.interfaceSettings.cancelPending === 'function') return;

    const DEFAULT_BUILD_ID = 1;
    const LOAD_TIMEOUT_MS = 12000;
    const ERROR_DISPLAY_MS = 15000;

    const SITE_CONFIG = {
        loaderName: 'SBORKA HUB',
        kicker: 'Загрузка сборки',
        autoHideMs: 8000,
        builds: [
            {
                id: 1,
                name: 'MANSORY PACK v1',
                CMD: { wbm: true, autorem: true, radar: true, bell: true, screentime: true, worldtime: true, weather: true },
                cssMatch: 'hud.css',
                preserveOriginalCss: true,
                cssOverrideUrl: 'https://raw.githubusercontent.com/kolaakolaaa0-afk/loader-hud/refs/heads/main/radmir-old-hud.css',
                urls: [
                    'https://raw.githubusercontent.com/kolaakolaaa0-afk/launcher_meloniry_server/refs/heads/main/loader-module-hud-assets.js',
                    'https://raw.githubusercontent.com/kolaakolaaa0-afk/launcher_meloniry_server/refs/heads/main/radmir-old-hud.js'
                ]
            },
            {
                id: 2,
                name: 'Сырная шаурма',
                CMD: { wbm: true, autorem: true, radar: true, bell: true, screentime: true, worldtime: true, weather: true },
                cssMatch: 'hud.css',
                cssOverrideUrl: 'https://raw.githubusercontent.com/kolaakolaaa0-afk/loader-hud/refs/heads/main/radmir-old-hud.css',
                urls: [
                    'https://raw.githubusercontent.com/kolaakolaaa0-afk/launcher_meloniry_server/refs/heads/main/image-shaurma-chez.js',
                    'https://raw.githubusercontent.com/kolaakolaaa0-afk/launcher_meloniry_server/refs/heads/main/radmir-old-hud.js'
                ]
            },
            {
                id: 3,
                name: 'New Year’s vibe',
                CMD: { wbm: true, autorem: true, radar: true, bell: true, screentime: true, worldtime: true, weather: true },
                cssMatch: 'hud.css',
                cssOverrideUrl: 'https://raw.githubusercontent.com/kolaakolaaa0-afk/loader-hud/refs/heads/main/radmir-old-hud.css',
                assetsUrls: {
                    radmir: 'https://raw.githubusercontent.com/kolaakolaaa0-afk/loader-hud/refs/heads/main/new-year.js',
                    hassle: 'https://raw.githubusercontent.com/kolaakolaaa0-afk/loader-hud/refs/heads/main/new-year-hassle.js'
                },
                urls: [
                    'https://raw.githubusercontent.com/kolaakolaaa0-afk/launcher_meloniry_server/refs/heads/main/radmir-old-hud.js'
                ]
            },
            {
                id: 4,
                name: 'Media / Recording Pack',
                CMD: { wbm: true, autorem: true, radar: true, bell: true, screentime: true, worldtime: true, weather: true },
                cssMatch: 'hud.css',
                cssOverrideUrl: 'https://example.com/build-4/hud.css',
                urls: []
            },
            {
                id: 5,
                name: 'By Mansory?',
                CMD: { wbm: true, autorem: true, radar: true, bell: true, screentime: true, worldtime: true, weather: true },
                cssMatch: 'hud.css',
                cssOverrideUrl: 'https://raw.githubusercontent.com/kolaakolaaa0-afk/loader-hud/refs/heads/main/radmir-old-hud.css',
                assetsUrls: {
                    radmir: 'https://raw.githubusercontent.com/kolaakolaaa0-afk/loader-hud/refs/heads/main/assemblies/bymansory-radmir.js',
                    hassle: 'https://raw.githubusercontent.com/kolaakolaaa0-afk/loader-hud/refs/heads/main/assemblies/bymansory-hassle.js'
                },
                urls: [
                    'https://raw.githubusercontent.com/kolaakolaaa0-afk/launcher_meloniry_server/refs/heads/main/radmir-old-hud.js'
                ]
            }
        ]
    };

    const FONT_STACK = '"Noto Sans", "Roboto", "Segoe UI", "Arial", sans-serif';
    const stagedAssets = window.RADMIR_ASI_ASSETS;
    if (stagedAssets && window.RADMIR_ASI_BUILD_CONFIG) {
        const config = window.RADMIR_ASI_BUILD_CONFIG;
        SITE_CONFIG.builds = [{
            id: config.id,
            name: config.name,
            cssMatch: config.cssMatch,
            preserveOriginalCss: config.preserveOriginalCss,
            cssOverrideUrl: 'local-hud.css',
            urls: stagedAssets.urls
        }];
    } else if (stagedAssets) {
        const stagedBuild = SITE_CONFIG.builds.find((b) => Number(b.id) === Number(stagedAssets.buildId));
        if (stagedBuild) {
            stagedBuild.urls = stagedAssets.urls;
            delete stagedBuild.assetsUrls;
        }
    }

    let ui = null;
    let hideTimer = null;
    let hideFinishTimer = null;
    let timeoutTimer = null;
    let noticeTimer = null;
    let activeElement = null;
    let activeErrorHandler = null;
    let allowedSources = [];
    let loadSeq = 0;
    let interceptorInstalled = false;
    let currentBuildId = Number(window.RADMIR_SELECTED_BUILD_ID ?? DEFAULT_BUILD_ID);
    let startedOnce = false;
    let buildStarted = false;
    let buildReady = false;
    let buildLoadError = '';

    const cssCacheByBuild = Object.create(null);
    const nativeFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
    const INTERFACE_NAMES = ['hud', 'inventory', 'dialog', 'radar'];
    const INTERFACE_KEY = 'radmir-build-interface-v1:';
    const BUILD_INTERFACE_STYLE_IDS = [
        'radmir-build-css-override',
        'radmir-user-build-css',
        'radmir-interface-theme',
        'hassle-dialog-theme',
        'radmir-old-hud-styles'
    ];
    const NATIVE_HUD_STYLE_ID = 'radmir-stock-hud-css';
    function classFamilySelectors(names) {
        return names.flatMap(name => [`[class~="${name}"]`, `[class^="${name}-"]`, `[class*=" ${name}-"]`]).join(', ');
    }
    const INTERFACE_SELECTORS = {
        hud: '#hud.old-hud, ' + classFamilySelectors(['old-hud', 'old-top', 'old-logo', 'old-bonus', 'old-main', 'old-money', 'old-params', 'old-param', 'old-progress', 'old-weapon', 'old-ammo', 'old-wanted', 'old-radar', 'old-zz', 'old-freeze']),
        inventory: classFamilySelectors(['inventory']),
        dialog: classFamilySelectors(['modal-container-wrapper', 'modal-container', 'modal-mask', 'modal-overlay', 'window-table']),
        radar: classFamilySelectors(['hud-hassle-map', 'hud-hassle-radar', 'hud-radmir-radar'])
    };

    function splitSelectors(text) {
        const result = [];
        let start = 0, depth = 0, quote = '';
        for (let i = 0; i < text.length; i++) {
            const character = text[i];
            if (quote) {
                if (character === '\\') i++;
                else if (character === quote) quote = '';
            } else if (character === '"' || character === "'") quote = character;
            else if (character === '(' || character === '[') depth++;
            else if (character === ')' || character === ']') depth--;
            else if (character === ',' && depth === 0) {
                result.push(text.slice(start, i).trim());
                start = i + 1;
            }
        }
        if (quote || depth !== 0) throw new Error('CSS selector could not be parsed');
        result.push(text.slice(start).trim());
        return result;
    }

    function selectorCategories(selector) {
        const classes = Array.from(selector.matchAll(/\.([\w-]+)/g), match => match[1]);
        const categories = new Set();
        if (/(?:#hud(?![\w-])|\.hud-radmir-info(?![\w-]))/i.test(selector) ||
            classes.some(name => /^old-(?:hud|top|logo|bonus|main|money|params|param|progress|weapon|ammo|wanted|radar|zz|freeze)(?:$|[-_])/.test(name))) categories.add('hud');
        if (classes.some(name => /^inventory(?:$|[-_])/.test(name))) categories.add('inventory');
        if (classes.some(name => /^(?:modal(?:$|[-_])|window-table(?:$|[-_]))/.test(name))) categories.add('dialog');
        if (classes.some(name => /^hud-(?:hassle-map|hassle-radar|radmir-radar)(?:$|[-_])/.test(name))) categories.add('radar');
        return categories;
    }

    function filterInterfaceCssRules(rules, settings) {
        let output = '';
        for (const rule of Array.from(rules)) {
            if (rule.type === 1 && typeof rule.selectorText === 'string') {
                const retained = splitSelectors(rule.selectorText).filter(selector => {
                    const categories = selectorCategories(selector);
                    if (categories.size > 1) throw new Error(`Ambiguous CSS selector: ${selector.slice(0, 100)}`);
                    const category = categories.values().next().value;
                    return !category || settings[category];
                });
                if (retained.length) output += `${retained.join(', ')} { ${rule.style.cssText} }\n`;
            } else if (rule.type === 3) {
                throw new Error('CSS @import cannot be filtered safely');
            } else if (rule.cssRules) {
                const text = rule.cssText;
                const open = text.indexOf('{');
                if (open < 0) throw new Error('Unsupported nested CSS rule');
                output += text.slice(0, open + 1) + filterInterfaceCssRules(rule.cssRules, settings) + '}\n';
            } else {
                output += rule.cssText + '\n';
            }
        }
        return output;
    }

    const interfaceCssCache = new Map();

    function parseCssText(css) {
        function skipSpace(pos, end) {
            while (pos < end) {
                if (/\s/.test(css[pos])) { pos++; continue; }
                if (css[pos] === '/' && css[pos + 1] === '*') {
                    const close = css.indexOf('*/', pos + 2);
                    if (close < 0 || close >= end) throw new Error('Unclosed CSS comment');
                    pos = close + 2;
                    continue;
                }
                break;
            }
            return pos;
        }
        function scan(pos, end, stopAtBlock) {
            let quote = '', parens = 0, brackets = 0, braces = 0;
            for (; pos < end; pos++) {
                const c = css[pos];
                if (quote) {
                    if (c === '\\') pos++;
                    else if (c === quote) quote = '';
                    continue;
                }
                if (c === '/' && css[pos + 1] === '*') {
                    const close = css.indexOf('*/', pos + 2);
                    if (close < 0 || close >= end) throw new Error('Unclosed CSS comment');
                    pos = close + 1;
                } else if (c === '\\') pos++;
                else if (c === '"' || c === "'") quote = c;
                else if (c === '(') parens++;
                else if (c === ')') { if (--parens < 0) throw new Error('Invalid CSS parentheses'); }
                else if (c === '[') brackets++;
                else if (c === ']') { if (--brackets < 0) throw new Error('Invalid CSS brackets'); }
                else if (!parens && !brackets) {
                    if (stopAtBlock && (c === '{' || c === '}' || (stopAtBlock === true && c === ';'))) return pos;
                    if (!stopAtBlock && c === '{') braces++;
                    else if (!stopAtBlock && c === '}') { if (!braces) return pos; braces--; }
                }
            }
            if (quote || parens || brackets || braces) throw new Error('Unclosed CSS block');
            return pos;
        }
        function parse(start, end) {
            const rules = [];
            let pos = start;
            while ((pos = skipSpace(pos, end)) < end) {
                const headerEnd = scan(pos, end, true);
                if (headerEnd >= end || css[headerEnd] === '}') throw new Error('Unclosed CSS block');
                const header = css.slice(pos, headerEnd).trim();
                if (!header) throw new Error('Empty CSS rule');
                if (css[headerEnd] === ';') {
                    if (!header.startsWith('@')) throw new Error('Invalid CSS at-rule');
                    rules.push({ type: /^@import\b/i.test(header) ? 3 : 0, cssText: css.slice(pos, headerEnd + 1) });
                    pos = headerEnd + 1;
                    continue;
                }
                const close = scan(headerEnd + 1, end, false);
                if (close >= end) throw new Error('Unclosed CSS block');
                const text = css.slice(pos, close + 1);
                if (/^@(media|supports|container|layer)\b/i.test(header)) {
                    rules.push({ cssText: text, cssRules: parse(headerEnd + 1, close) });
                } else if (header[0] === '@') {
                    if (!/^@(?:-webkit-)?keyframes\b|^@font-face\b|^@(?:-webkit-)?page\b|^@property\b/i.test(header)) {
                        throw new Error(`Unsupported CSS at-rule: ${header.slice(0, 80)}`);
                    }
                    rules.push({ type: 0, cssText: text });
                } else {
                    const body = css.slice(headerEnd + 1, close);
                    if (scan(headerEnd + 1, close, 'nested') < close) throw new Error('Nested CSS rules are unsupported');
                    rules.push({ type: 1, selectorText: header, style: { cssText: body }, cssText: text });
                }
                pos = close + 1;
            }
            return rules;
        }
        return parse(0, css.length);
    }

    function snapshotCssRules(rules) {
        return Array.from(rules, rule => {
            if (rule.type === 1 && typeof rule.selectorText === 'string') {
                return { type: rule.type, selectorText: rule.selectorText, style: { cssText: rule.style.cssText } };
            }
            if (rule.cssRules) return { type: rule.type, cssText: rule.cssText, cssRules: snapshotCssRules(rule.cssRules) };
            return { type: rule.type, cssText: rule.cssText };
        });
    }

    function filterInterfaceCss(css, settings) {
        let cached = interfaceCssCache.get(css);
        if (!cached) {
            const probe = document.createElement('style');
            probe.media = 'not all';
            probe.dataset.radmirCssProbe = '1';
            probe.textContent = css;
            const target = document.head || document.documentElement;
            if (!target) throw new Error('CSS filtering requires a document head');
            target.appendChild(probe);
            try {
                const rules = probe.sheet ? snapshotCssRules(probe.sheet.cssRules) : parseCssText(css);
                cached = { rules, variants: new Map() };
                interfaceCssCache.set(css, cached);
            } finally {
                probe.remove();
            }
        }
        const key = INTERFACE_NAMES.map(name => settings[name] ? '1' : '0').join('');
        if (!cached.variants.has(key)) cached.variants.set(key, filterInterfaceCssRules(cached.rules, settings));
        return cached.variants.get(key);
    }

    function interfaceNeedsNativeCss(settings) {
        return INTERFACE_NAMES.some(name => !settings[name]);
    }

    let interfaceStorageError = '';
    let interfaceState = readInterfaceSettings(currentBuildId);

    function readInterfaceSettings(buildId) {
        const state = { hud: true, inventory: true, dialog: true, radar: true };
        interfaceStorageError = '';
        try {
            const raw = window.localStorage.getItem(INTERFACE_KEY + buildId);
            if (raw === null) return state;
            const saved = JSON.parse(raw);
            if (!saved || typeof saved !== 'object' || Array.isArray(saved) ||
                INTERFACE_NAMES.some(name => saved[name] !== undefined && typeof saved[name] !== 'boolean')) {
                throw new Error('Некорректные настройки переключателей интерфейса.');
            }
            for (const name of INTERFACE_NAMES) if (typeof saved[name] === 'boolean') state[name] = saved[name];
        } catch (error) {
            interfaceStorageError = error.message || String(error);
            console.error('[RadmirBuildHub] Не удалось прочитать настройки интерфейса:', interfaceStorageError);
        }
        return state;
    }

    function resolveNativeHudCssUrls(css) {
        const build = getCurrentBuild();
        const nativeLink = Array.from(document.querySelectorAll('link[rel~="stylesheet"]'))
            .find(link => isTargetCssUrl(link.href || link.getAttribute('href'), build));
        const baseUrl = nativeLink ? nativeLink.href : document.baseURI;
        return css.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi, (match, doubleQuoted, singleQuoted, unquoted) => {
            const url = (doubleQuoted || singleQuoted || unquoted || '').trim();
            if (!url || /^(?:data:|https?:|blob:|#)/i.test(url)) return match;
            return `url("${new URL(url, baseUrl).href}")`;
        });
    }

    function applyInterfaceSettings() {
        const parent = document.head || document.documentElement;
        if (!parent) return;
        const nativeHud = !interfaceState.hud;
        const hudStyles = document.getElementById('radmir-old-hud-styles');
        if (hudStyles) {
            const selector = nativeHud
                ? 'body.radmir-old-hud-active:not(.radmir-hub-native-hud) #app .hud-radmir-info'
                : 'body.radmir-old-hud-active #app .hud-radmir-info';
            hudStyles.textContent = hudStyles.textContent.replace(
                /body\.radmir-old-hud-active(?::not\(\.radmir-hub-native-hud\))?\s+#app\s+\.hud-radmir-info/g,
                selector
            );
        }
        if (document.body) document.body.classList.toggle('radmir-hub-native-hud', nativeHud);
        for (const id of BUILD_INTERFACE_STYLE_IDS) {
            const style = document.getElementById(id);
            if (style) style.disabled = nativeHud;
        }
        document.querySelectorAll('link[data-radmir-active-build="1"][rel~="stylesheet"]').forEach(link => {
            link.disabled = nativeHud;
        });
        const nativeCss = window.RADMIR_NATIVE_HUD_CSS;
        let nativeStyle = document.getElementById(NATIVE_HUD_STYLE_ID);
        if (nativeHud && typeof nativeCss === 'string' && nativeCss) {
            if (!nativeStyle) {
                nativeStyle = document.createElement('style');
                nativeStyle.id = NATIVE_HUD_STYLE_ID;
                parent.appendChild(nativeStyle);
            }
            const resolvedCss = resolveNativeHudCssUrls(nativeCss);
            if (nativeStyle.textContent !== resolvedCss) nativeStyle.textContent = resolvedCss;
            nativeStyle.disabled = false;
        } else if (nativeStyle) nativeStyle.disabled = true;
        let marker = document.getElementById('radmir-interface-hud-switch');
        if (nativeHud) {
            if (!marker) {
                marker = document.createElement('style');
                marker.id = 'radmir-interface-hud-switch';
                marker.textContent = 'html body #hud.old-hud { display: none !important; }';
                parent.appendChild(marker);
            }
        } else if (marker) marker.remove();
        let style = document.getElementById('radmir-interface-settings');
        if (!style) {
            style = document.createElement('style');
            style.id = 'radmir-interface-settings';
        }
        const rules = INTERFACE_NAMES.filter(name => !interfaceState[name])
            .map(name => `${INTERFACE_SELECTORS[name]} { display: none !important; visibility: hidden !important; }`);
        style.textContent = rules.join('\n');
        if (style.parentNode !== parent) parent.appendChild(style);
        syncReplacedLinksForCurrentBuild();
    }

    function setInterfaceSetting(name, enabled) {
        if (!INTERFACE_NAMES.includes(name) || typeof enabled !== 'boolean') throw new Error('Некорректная настройка интерфейса.');
        if (interfaceStorageError) throw new Error(interfaceStorageError);
        const next = { ...interfaceState, [name]: enabled };
        const cssEntry = ensureBuildCssEntry(currentBuildId);
        if (next.hud && interfaceNeedsNativeCss(next) && cssEntry.css) filterInterfaceCss(cssEntry.css, next);
        window.localStorage.setItem(INTERFACE_KEY + currentBuildId, JSON.stringify(next));
        interfaceState = next;
        applyInterfaceSettings();
        document.dispatchEvent(new Event('wbm-interface-changed'));
        return { reloadRequired: false };
    }

    function interfaceStatus() {
        return Object.fromEntries(INTERFACE_NAMES.map(name => [name, {
            available: !interfaceStorageError,
            reason: interfaceStorageError
        }]));
    }

    function getBuildById(id) {
        return SITE_CONFIG.builds.find((b) => Number(b.id) === Number(id)) || null;
    }

    function getCurrentBuild() {
        return getBuildById(currentBuildId);
    }

    function isTargetCssUrl(url, build) {
        const activeBuild = build || getCurrentBuild();
        if (!activeBuild || !activeBuild.cssOverrideUrl || !url) return false;

        const clean = String(url).split('?')[0].split('#')[0].toLowerCase();
        const match = String(activeBuild.cssMatch || 'hud.css').trim().toLowerCase();
        return Boolean(match) && (clean.endsWith('/' + match) || clean === match);
    }

    function ensureBuildCssEntry(buildId) {
        const key = String(Number(buildId));
        if (!cssCacheByBuild[key]) {
            cssCacheByBuild[key] = { css: '', promise: null, link: null };
        }
        return cssCacheByBuild[key];
    }

    function loadBuildCssLink(build, url) {
        const entry = ensureBuildCssEntry(build.id);
        const target = document.head || document.documentElement;
        if (!target) return Promise.reject(new Error('Нет DOM для CSS'));
        if (entry.link && document.documentElement.contains(entry.link)) return Promise.resolve(null);

        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = url;
        link.dataset.radmirActiveBuild = '1';
        link.dataset.radmirBuildCssOverride = '1';
        link.dataset.buildId = String(build.id);
        entry.link = link;

        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                entry.link = null;
                link.remove();
                reject(new Error('CSS timeout'));
            }, LOAD_TIMEOUT_MS);
            link.onload = () => {
                clearTimeout(timer);
                if (Number(currentBuildId) === Number(build.id)) syncReplacedLinksForCurrentBuild();
                resolve(null);
            };
            link.onerror = () => {
                clearTimeout(timer);
                entry.link = null;
                link.remove();
                reject(new Error('CSS stylesheet network error'));
            };
            target.appendChild(link);
        });
    }

    function fetchBuildCss(build) {
        if (!build || !build.cssOverrideUrl) return Promise.resolve('');
        const entry = ensureBuildCssEntry(build.id);
        if (entry.css) return Promise.resolve(entry.css);
        if (entry.link && document.documentElement.contains(entry.link)) return Promise.resolve(null);
        if (entry.promise) return entry.promise;
        if (stagedAssets && Number(build.id) === stagedAssets.buildId) {
            if (typeof stagedAssets.css !== 'string' || !stagedAssets.css.trim()) {
                return Promise.reject(new Error('ASI CSS not loaded'));
            }
            entry.css = stagedAssets.css;
            syncReplacedLinksForCurrentBuild();
            return Promise.resolve(entry.css);
        }
        const url = withCacheBust(String(build.cssOverrideUrl).trim());
        let request;
        let timer;
        if (nativeFetch) {
            const controller = typeof AbortController === 'function' ? new AbortController() : null;
            const options = { cache: 'no-store' };
            if (controller) options.signal = controller.signal;
            const timeout = new Promise((resolve, reject) => {
                timer = setTimeout(() => {
                    reject(new Error('CSS timeout'));
                    if (controller) controller.abort();
                }, LOAD_TIMEOUT_MS);
            });
            request = Promise.race([nativeFetch(url, options).then((res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.text();
            }), timeout]);
        } else if (typeof XMLHttpRequest === 'function') {
            request = new Promise((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open('GET', url, true);
                xhr.timeout = LOAD_TIMEOUT_MS;
                xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve(xhr.responseText) : reject(new Error(`HTTP ${xhr.status}`));
                xhr.onerror = () => reject(new Error('CSS network error'));
                xhr.ontimeout = () => reject(new Error('CSS timeout'));
                xhr.onabort = () => reject(new Error('CSS request aborted'));
                xhr.send();
            });
        } else {
            request = Promise.reject(new Error('fetch and XMLHttpRequest unavailable'));
        }
        entry.promise = request.catch((fetchError) => loadBuildCssLink(build, url).catch((linkError) => {
            throw new Error(`CSS request failed: ${fetchError.message || fetchError}; stylesheet fallback failed: ${linkError.message || linkError}`);
        })).then((cssText) => {
            if (cssText === null) return '';
            if (!cssText.trim()) throw new Error('Пустой CSS');
            entry.css = cssText;
            if (Number(currentBuildId) === Number(build.id)) {
                syncReplacedLinksForCurrentBuild();
            }
            return cssText;
        }).finally(() => {
            clearTimeout(timer);
            entry.promise = null;
        });

        return entry.promise;
    }

    function applyCurrentBuildCssStyle() {
        const styleId = 'radmir-build-css-override';
        let styleEl = document.getElementById(styleId);
        const build = getCurrentBuild();
        const entry = build && build.cssOverrideUrl ? ensureBuildCssEntry(build.id) : null;
        if (!entry || !entry.css) {
            if (styleEl) styleEl.remove();
            return;
        }

        if (!interfaceState.hud) {
            if (styleEl) styleEl.disabled = true;
            return;
        }
        const css = interfaceNeedsNativeCss(interfaceState) ? filterInterfaceCss(entry.css, interfaceState) : entry.css;
        const head = document.head || document.documentElement;
        if (!head) return;
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = styleId;
            styleEl.dataset.radmirBuildCssOverride = '1';
        }
        styleEl.dataset.buildId = String(build.id);
        styleEl.disabled = false;
        if (styleEl.textContent !== css) styleEl.textContent = css;
        if (head.lastElementChild !== styleEl) head.appendChild(styleEl);
    }

    function syncReplacedLinksForCurrentBuild() {
        const build = getCurrentBuild();
        const entry = build && build.cssOverrideUrl ? ensureBuildCssEntry(build.id) : null;
        const hasOverride = Boolean(entry && (entry.css || (entry.link && document.documentElement.contains(entry.link))));
        const ready = Boolean(hasOverride && interfaceState.hud && !build.preserveOriginalCss && !interfaceNeedsNativeCss(interfaceState));
        if (entry && entry.link && document.documentElement.contains(entry.link)) entry.link.disabled = !interfaceState.hud;
        document.querySelectorAll('link[data-radmir-css-replaced="1"]').forEach((linkEl) => {
            if (!ready || !isTargetCssUrl(linkEl.getAttribute('href'), build) ||
                !(linkEl.getAttribute('rel') || '').toLowerCase().split(/\s+/).includes('stylesheet')) {
                linkEl.disabled = linkEl.dataset.radmirWasDisabled === '1';
                delete linkEl.dataset.radmirCssReplaced;
                delete linkEl.dataset.radmirWasDisabled;
            }
        });
        applyCurrentBuildCssStyle();
        if (ready) document.querySelectorAll('link').forEach(hijackLinkElement);
    }

    function hijackLinkElement(linkEl) {
        if (!linkEl || linkEl.tagName !== 'LINK') return;
        const build = getCurrentBuild();
        const entry = build && build.cssOverrideUrl ? ensureBuildCssEntry(build.id) : null;
        const rel = (linkEl.getAttribute('rel') || '').toLowerCase().split(/\s+/);
        const href = linkEl.getAttribute('href') || '';
        const hasOverride = Boolean(entry && (entry.css || (entry.link && document.documentElement.contains(entry.link))));
        if (!entry || !hasOverride || linkEl === entry.link || linkEl.dataset.radmirBuildCssOverride === '1' || build.preserveOriginalCss || interfaceNeedsNativeCss(interfaceState) || !isTargetCssUrl(href, build) ||
            !rel.includes('stylesheet') || rel.includes('alternate')) return;

        if (linkEl.dataset.radmirCssReplaced !== '1') {
            linkEl.dataset.radmirWasDisabled = linkEl.disabled ? '1' : '0';
            linkEl.dataset.radmirCssReplaced = '1';
        }
        linkEl.disabled = true;
        applyCurrentBuildCssStyle();
    }

    function installCssInterceptor() {
        if (interceptorInstalled) return;
        interceptorInstalled = true;

        const rootTarget = document.documentElement || document;
        if (rootTarget && typeof MutationObserver === 'function') {
            const observer = new MutationObserver((mutations) => {
                for (const m of mutations) {
                    if (m.type === 'attributes' && m.target && m.target.tagName === 'LINK') {
                        syncReplacedLinksForCurrentBuild();
                    }
                    for (const node of m.addedNodes) {
                        if (!node || node.nodeType !== 1 || node.dataset.radmirCssProbe === '1') continue;
                        if (node.tagName === 'LINK') {
                            hijackLinkElement(node);
                        } else if (typeof node.querySelectorAll === 'function') {
                            node.querySelectorAll('link').forEach(hijackLinkElement);
                        }
                        if (node.parentNode === document.head && node.id !== 'radmir-build-css-override' &&
                            (node.tagName === 'LINK' || node.tagName === 'STYLE')) {
                            applyCurrentBuildCssStyle();
                        }
                    }
                }
            });
            observer.observe(rootTarget, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['href', 'rel']
            });
        }

        if (nativeFetch) {
            window.fetch = async (input, init) => {
                const url = typeof input === 'string' || (typeof URL !== 'undefined' && input instanceof URL) ? String(input) : (input && input.url) || '';
                const method = (init && init.method) || (input && input.method) || 'GET';
                const build = getCurrentBuild();
                const entry = build && build.cssOverrideUrl ? ensureBuildCssEntry(build.id) : null;
                if (build && entry && entry.css && interfaceState.hud && !interfaceNeedsNativeCss(interfaceState) && !build.preserveOriginalCss && String(method).toUpperCase() === 'GET' && isTargetCssUrl(url, build)) {
                    const css = entry.css;
                    return new Response(css, {
                        status: 200,
                        headers: { 'Content-Type': 'text/css; charset=utf-8' }
                    });
                }
                return nativeFetch(input, init);
            };
        }

        const origOpen = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function (method, url, ...rest) {
            const build = getCurrentBuild();
            const entry = build && build.cssOverrideUrl ? ensureBuildCssEntry(build.id) : null;
            if (build && entry && entry.css && interfaceState.hud && !interfaceNeedsNativeCss(interfaceState) && !build.preserveOriginalCss && String(method).toUpperCase() === 'GET' && isTargetCssUrl(String(url), build)) {
                url = withCacheBust(String(build.cssOverrideUrl).trim());
            }
            return origOpen.call(this, method, url, ...rest);
        };
    }

    function ensureCharsetAndFont() {
        const head = document.head || document.documentElement;
        if (!head) return;

        if (!document.querySelector('meta[charset]')) {
            const meta = document.createElement('meta');
            meta.setAttribute('charset', 'utf-8');
            head.prepend(meta);
        }

        if (!document.getElementById('wbm-loading-radmir-hub-font')) {
            const link = document.createElement('link');
            link.id = 'wbm-loading-radmir-hub-font';
            link.rel = 'stylesheet';
            link.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;600;700;800&subset=cyrillic&display=swap';
            head.appendChild(link);
        }
    }

    function resolveBuildName(item) {
        const fromSite = item && typeof item.name === 'string' ? item.name.trim() : '';
        const fromAsi = typeof window.RADMIR_BUILD_NAME === 'string' ? window.RADMIR_BUILD_NAME.trim() : '';
        return fromSite || fromAsi || `ID ${currentBuildId}`;
    }

    function resolveToastTitle() {
        return `Сборка ${resolveBuildName(getCurrentBuild())}`;
    }

    function normalizeBuildUrls(item) {
        if (!item) return [];
        const rawList = [];

        if (item.assetsUrls !== undefined) {
            const project = window.SBORKA_PROJECT_NUMBER === undefined ? 0 : window.SBORKA_PROJECT_NUMBER;
            if (project !== 0 && project !== 1) throw new Error('Неизвестный проект ASI: ожидается 0 (Radmir) или 1 (HASSLE)');
            const game = project === 1 ? 'hassle' : 'radmir';
            const url = item.assetsUrls && item.assetsUrls[game];
            if (typeof url !== 'string' || !url.trim()) throw new Error(`Не указана ссылка ресурсов ${game === 'hassle' ? 'HASSLE' : 'Radmir'} для ID ${item.id}`);
            rawList.push(url);
        }

        if (Array.isArray(item.urls)) {
            rawList.push(...item.urls);
        } else if (typeof item.urls === 'string') {
            rawList.push(item.urls);
        }

        if (typeof item.url === 'string' && item.url.trim()) {
            rawList.push(item.url);
        }

        return Array.from(new Set(rawList
            .map((u) => (typeof u === 'string' ? u.trim() : ''))
            .filter(Boolean)));
    }

    function ensureUi() {
        if (!document.body) return null;
        ensureCharsetAndFont();
        const parent = document.body;

        if (ui && parent.contains(ui.root)) {
            ui.titleEl.textContent = resolveToastTitle();
            return ui;
        }

        const head = document.head || document.documentElement;
        if (head && !document.getElementById('wbm-loading-radmir-hub-style')) {
            const style = document.createElement('style');
            style.id = 'wbm-loading-radmir-hub-style';
            style.textContent = `
                @keyframes wbm-loading-radmir-hub-enter {
                    from { opacity: 0; transform: translateY(14px) scale(.97); }
                    to { opacity: 1; transform: translateY(0) scale(1); }
                }
                @keyframes wbm-loading-radmir-hub-shimmer {
                    from { background-position: 0 0; }
                    to { background-position: 36px 0; }
                }
                @keyframes wbm-loading-radmir-hub-pulse {
                    50% { box-shadow: 0 0 0 5px rgba(242, 139, 50, .14); }
                }
                @media (prefers-reduced-motion: reduce) {
                    #wbm-loading-radmir-hub-ui, #wbm-loading-radmir-hub-ui * { animation-duration: .01ms !important; transition-duration: .01ms !important; }
                }
                #wbm-loading-radmir-hub-ui {
                    position: fixed !important;
                    right: 24px !important;
                    bottom: 24px !important;
                    width: min(390px, calc(100vw - 32px)) !important;
                    color: #f1f3f4 !important;
                    background: #111315 !important;
                    border: 1px solid #2b3035 !important;
                    border-radius: 13px !important;
                    box-shadow: 0 18px 55px rgba(0, 0, 0, 0.72) !important;
                    overflow: hidden !important;
                    z-index: 2147483647 !important;
                    opacity: 1;
                    transform: translateY(0) scale(1);
                    transform-origin: bottom right !important;
                    font-family: ${FONT_STACK} !important;
                    font-size: 12px !important;
                    line-height: 1.35 !important;
                    transition: opacity .22s ease, transform .22s ease !important;
                    animation: wbm-loading-radmir-hub-enter .32s cubic-bezier(.2,.8,.2,1) both !important;
                }

                #wbm-loading-radmir-hub-ui,
                #wbm-loading-radmir-hub-ui *,
                #wbm-loading-radmir-hub-ui *::before,
                #wbm-loading-radmir-hub-ui *::after {
                    box-sizing: border-box !important;
                    font-family: ${FONT_STACK} !important;
                }

                #wbm-loading-radmir-hub-ui.wbm-loading-is-hidden {
                    opacity: 0;
                    transform: translateY(9px) scale(.985);
                    pointer-events: none !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-top {
                    display: flex !important;
                    align-items: center !important;
                    justify-content: space-between !important;
                    gap: 14px !important;
                    padding: 15px 17px 13px !important;
                    background: #16191d !important;
                    border-bottom: 1px solid #2b3035 !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-brand {
                    display: flex !important;
                    align-items: center !important;
                    gap: 10px !important;
                    min-width: 0 !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-mark {
                    width: 30px !important;
                    height: 30px !important;
                    flex: 0 0 30px !important;
                    display: grid !important;
                    place-items: center !important;
                    border-radius: 8px !important;
                    background: #2b2119 !important;
                    color: #f28b32 !important;
                    font-size: 15px !important;
                    font-weight: 800 !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-brand-copy {
                    min-width: 0 !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-kicker {
                    color: #9aa2aa !important;
                    font-size: 9px !important;
                    font-weight: 700 !important;
                    letter-spacing: 1.2px !important;
                    text-transform: uppercase !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-loader-title {
                    margin-top: 2px !important;
                    color: #f1f3f4 !important;
                    font-size: 12px !important;
                    font-weight: 700 !important;
                    white-space: nowrap !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-content {
                    padding: 17px 18px 15px !important;
                    background: #111315 !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-build-label {
                    margin-bottom: 6px !important;
                    color: #9aa2aa !important;
                    font-size: 10px !important;
                    font-weight: 700 !important;
                    letter-spacing: .8px !important;
                    text-transform: uppercase !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-build-name {
                    color: #ffffff !important;
                    font-size: 18px !important;
                    font-weight: 700 !important;
                    white-space: nowrap !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-status-line {
                    display: flex !important;
                    align-items: center !important;
                    gap: 8px !important;
                    margin-top: 12px !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-status-dot {
                    width: 7px !important;
                    height: 7px !important;
                    flex: 0 0 7px !important;
                    border-radius: 50% !important;
                    background: #e5ad55 !important;
                    animation: wbm-loading-radmir-hub-pulse 1.2s ease-in-out infinite !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-status-dot.wbm-loading-is-ok {
                    background: #55c58a !important;
                    animation: none !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-status-dot.wbm-loading-is-error {
                    background: #ef6666 !important;
                    animation: none !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-status {
                    color: #d6dce0 !important;
                    font-size: 12px !important;
                    white-space: nowrap !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-progress-area {
                    margin-top: 16px !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-progress-meta {
                    display: flex !important;
                    justify-content: space-between !important;
                    align-items: center !important;
                    margin-bottom: 7px !important;
                    color: #9aa2aa !important;
                    font-size: 10px !important;
                    font-weight: 700 !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-percent {
                    color: #ffffff !important;
                    font-size: 11px !important;
                    font-weight: 700 !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-track {
                    position: relative !important;
                    height: 5px !important;
                    border-radius: 10px !important;
                    background: #2a2f33 !important;
                    overflow: hidden !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-fill {
                    width: 0%;
                    height: 100% !important;
                    background: linear-gradient(110deg, #f28b32 0%, #ffc06e 45%, #f28b32 80%) !important;
                    background-size: 36px 100% !important;
                    transition: width .25s ease !important;
                    animation: wbm-loading-radmir-hub-shimmer .9s linear infinite !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-footer {
                    display: flex !important;
                    justify-content: space-between !important;
                    align-items: center !important;
                    gap: 12px !important;
                    margin-top: 15px !important;
                    padding-top: 11px !important;
                    border-top: 1px solid #2b3035 !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-script-state {
                    display: flex !important;
                    align-items: center !important;
                    gap: 7px !important;
                    color: #c2c9cf !important;
                    font-size: 10.5px !important;
                    min-width: 0 !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-script-icon {
                    width: 16px !important;
                    height: 16px !important;
                    flex: 0 0 16px !important;
                    display: grid !important;
                    place-items: center !important;
                    border-radius: 50% !important;
                    border: 1px solid #485057 !important;
                    font-size: 9px !important;
                    font-weight: 800 !important;
                    color: #d6dce0 !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-script-state.wbm-loading-is-ok .wbm-loading-rh-script-icon {
                    color: #55c58a !important;
                    border-color: #55c58a !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-script-state.wbm-loading-is-error .wbm-loading-rh-script-icon {
                    color: #ef6666 !important;
                    border-color: #ef6666 !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-script-text {
                    white-space: nowrap !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                }

                #wbm-loading-radmir-hub-ui .wbm-loading-rh-build-id {
                    color: #8b949c !important;
                    font-size: 10px !important;
                    white-space: nowrap !important;
                }

                @keyframes wbm-loading-rh-toast-enter {
                    from { opacity: 0; transform: translateX(24px); }
                    to { opacity: 1; transform: translateX(0); }
                }
                @keyframes wbm-loading-rh-toast-exit {
                    from { opacity: 1; transform: translateX(0); }
                    to { opacity: 0; transform: translateX(24px); }
                }
                #wbm-loading-radmir-hub-ui {
                    right: 18px !important;
                    bottom: 18px !important;
                    width: min(345px, calc(100vw - 36px)) !important;
                    background: #fff !important;
                    color: #222b33 !important;
                    border: 1px solid #e4e9ef !important;
                    border-left: 4px solid #168ce2 !important;
                    border-radius: 10px !important;
                    box-shadow: 0 8px 26px rgba(17, 30, 45, .24) !important;
                    pointer-events: none !important;
                    animation: wbm-loading-rh-toast-enter .3s ease-out backwards !important;
                }
                #wbm-loading-radmir-hub-ui.wbm-loading-is-ok { border-left-color: #3ba760 !important; }
                #wbm-loading-radmir-hub-ui.wbm-loading-is-error { border-left-color: #d84a4a !important; }
                #wbm-loading-radmir-hub-ui.wbm-loading-is-hidden { animation: wbm-loading-rh-toast-exit .45s ease-in forwards !important; }
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-toast {
                    display: flex !important;
                    align-items: center !important;
                    gap: 10px !important;
                    padding: 11px 12px !important;
                }
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-status-dot {
                    width: 23px !important;
                    height: 23px !important;
                    flex: 0 0 23px !important;
                    background: #168ce2 !important;
                    animation: none !important;
                }
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-status-dot.wbm-loading-is-ok { background: #3ba760 !important; }
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-status-dot.wbm-loading-is-error { background: #d84a4a !important; }
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-toast-copy { min-width: 0 !important; flex: 1 !important; }
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-loader-title,
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-author,
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-status {
                    position: static !important;
                    height: auto !important;
                    line-height: 1.35 !important;
                    text-shadow: none !important;
                    text-transform: none !important;
                    font-style: normal !important;
                    transform: none !important;
                }
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-loader-title {
                    display: block !important;
                    margin: 0 !important;
                    color: #252a2e !important;
                    font-size: 12px !important;
                    font-weight: 700 !important;
                    white-space: normal !important;
                    overflow-wrap: anywhere !important;
                }
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-author {
                    display: block !important;
                    margin-top: 2px !important;
                    color: #74818d !important;
                    font-size: 10px !important;
                    font-weight: 600 !important;
                    letter-spacing: .2px !important;
                }
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-status {
                    display: block !important;
                    margin-top: 3px !important;
                    color: #737d84 !important;
                    font-size: 11px !important;
                    white-space: normal !important;
                    overflow-wrap: anywhere !important;
                }
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-progress-area {
                    width: min(220px, 100%) !important;
                    margin-top: 7px !important;
                }
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-track {
                    width: 100% !important;
                    height: 3px !important;
                    background: #e4e9ec !important;
                }
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-fill { background: #168ce2 !important; animation: none !important; }
                #wbm-loading-radmir-hub-ui.wbm-loading-is-ok .wbm-loading-rh-fill { background: #3ba760 !important; }
                #wbm-loading-radmir-hub-ui.wbm-loading-is-error .wbm-loading-rh-fill { background: #d84a4a !important; }
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-details,
                #wbm-loading-radmir-hub-ui .wbm-loading-rh-details * { display: none !important; }
                #wbm-loading-radmir-hub-stack {
                    position: fixed !important;
                    display: block !important;
                    right: 18px !important;
                    bottom: 18px !important;
                    width: 345px !important;
                    min-width: 0 !important;
                    max-width: calc(100vw - 36px) !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    border: 0 !important;
                    background: transparent !important;
                    box-sizing: border-box !important;
                    zoom: 1 !important;
                    transform: none !important;
                    z-index: 2147483647 !important;
                    pointer-events: none !important;
                }
                #wbm-loading-radmir-hub-stack #wbm-loading-radmir-hub-ui {
                    position: relative !important;
                    display: block !important;
                    right: auto !important;
                    bottom: auto !important;
                    width: 100% !important;
                    min-width: 0 !important;
                    max-width: 100% !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    box-sizing: border-box !important;
                    zoom: 1 !important;
                }
                #wbm-loading-radmir-hub-notices {
                    position: static !important;
                    display: block !important;
                    width: 100% !important;
                    min-width: 0 !important;
                    max-width: 100% !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    border: 0 !important;
                    box-sizing: border-box !important;
                    zoom: 1 !important;
                    transform: none !important;
                    pointer-events: none !important;
                    font-family: ${FONT_STACK} !important;
                    font-size: 12px !important;
                    font-weight: 600 !important;
                    line-height: 1.35 !important;
                }
                #wbm-loading-radmir-hub-notices .wbm-loading-notice {
                    display: block !important;
                    box-sizing: border-box !important;
                    width: 100% !important;
                    min-width: 0 !important;
                    max-width: 100% !important;
                    margin: 0 0 7px !important;
                    padding: 11px 12px !important;
                    border: 1px solid #e4e9ef !important;
                    border-left: 4px solid #3ba760 !important;
                    border-radius: 10px !important;
                    background: #fff !important;
                    color: #252a2e !important;
                    box-shadow: 0 8px 26px rgba(17,30,45,.24) !important;
                    font-family: ${FONT_STACK} !important;
                    font-size: 12px !important;
                    font-weight: 600 !important;
                    line-height: 1.35 !important;
                    white-space: normal !important;
                    overflow-wrap: anywhere !important;
                    zoom: 1 !important;
                    animation: wbm-loading-rh-toast-enter .3s ease-out backwards !important;
                }
                #wbm-loading-radmir-hub-notices.wbm-loading-is-hidden .wbm-loading-notice {
                    animation: wbm-loading-rh-toast-exit .45s ease-in forwards !important;
                }
                @media (prefers-reduced-motion: reduce) {
                    #wbm-loading-radmir-hub-ui, #wbm-loading-radmir-hub-ui *,
                    #wbm-loading-radmir-hub-notices .wbm-loading-notice { animation-duration: .01ms !important; transition-duration: .01ms !important; }
                }
            `;
            head.appendChild(style);
        }

        const root = document.createElement('section');
        root.id = 'wbm-loading-radmir-hub-ui';

        const title = resolveToastTitle();
        root.setAttribute('role', 'status');
        root.setAttribute('aria-live', 'polite');
        root.innerHTML = `
            <div class="wbm-loading-rh-toast">
                <span class="wbm-loading-rh-status-dot" id="wbm-loading-rh-status-dot"></span>
                <div class="wbm-loading-rh-toast-copy">
                    <div class="wbm-loading-rh-loader-title" id="wbm-loading-rh-title"></div>
                    <span class="wbm-loading-rh-author">By Work Mansory</span>
                    <span class="wbm-loading-rh-status" id="wbm-loading-rh-status">Подготовка сборки...</span>
                    <div class="wbm-loading-rh-progress-area">
                        <div class="wbm-loading-rh-track"><div class="wbm-loading-rh-fill" id="wbm-loading-rh-fill"></div></div>
                    </div>
                </div>
            </div>
            <div class="wbm-loading-rh-details" aria-hidden="true">
                <span id="wbm-loading-rh-build-name"></span><span id="wbm-loading-rh-percent"></span>
                <span id="wbm-loading-rh-script-state"><span id="wbm-loading-rh-script-icon"></span><span id="wbm-loading-rh-script-text"></span></span>
                <span id="wbm-loading-rh-build-id"></span>
            </div>
        `;

        const stack = document.createElement('div');
        stack.id = 'wbm-loading-radmir-hub-stack';
        stack.appendChild(root);
        parent.appendChild(stack);

        ui = {
            root,
            stack,
            titleEl: root.querySelector('#wbm-loading-rh-title'),
            buildName: root.querySelector('#wbm-loading-rh-build-name'),
            status: root.querySelector('#wbm-loading-rh-status'),
            statusDot: root.querySelector('#wbm-loading-rh-status-dot'),
            fill: root.querySelector('#wbm-loading-rh-fill'),
            percent: root.querySelector('#wbm-loading-rh-percent'),
            scriptState: root.querySelector('#wbm-loading-rh-script-state'),
            scriptIcon: root.querySelector('#wbm-loading-rh-script-icon'),
            scriptText: root.querySelector('#wbm-loading-rh-script-text'),
            buildId: root.querySelector('#wbm-loading-rh-build-id')
        };

        ui.titleEl.textContent = title;
        return ui;
    }

    function show() {
        const box = ensureUi();
        if (!box) return;
        clearTimeout(hideTimer);
        clearTimeout(hideFinishTimer);
        box.root.style.removeProperty('display');
        box.root.removeAttribute('aria-hidden');
        box.root.classList.remove('wbm-loading-is-hidden');
    }

    function hide() {
        clearTimeout(hideTimer);
        clearTimeout(hideFinishTimer);
        if (!ui) return;
        const root = ui.root;
        root.classList.add('wbm-loading-is-hidden');
        root.setAttribute('aria-hidden', 'true');
        hideFinishTimer = setTimeout(() => {
            root.style.setProperty('display', 'none', 'important');
        }, 500);
    }

    function scheduleHide(keepOpen) {
        clearTimeout(hideTimer);
        if (keepOpen || SITE_CONFIG.autoHideMs <= 0) return;
        hideTimer = setTimeout(hide, SITE_CONFIG.autoHideMs);
    }

    function setProgress(pct) {
        const box = ensureUi();
        if (!box) return;
        const v = Math.max(0, Math.min(100, Number(pct) || 0));
        box.fill.style.width = `${v}%`;
        box.percent.textContent = `${Math.round(v)}%`;
    }

    function setState(statusText, footerText, mode, pct) {
        const box = ensureUi();
        if (!box) return;
        show();
        box.status.textContent = mode === 'err' ? `${statusText}: ${footerText}` : statusText;
        box.scriptText.textContent = footerText;

        box.root.classList.remove('wbm-loading-is-ok', 'wbm-loading-is-error');
        if (mode === 'ok') box.root.classList.add('wbm-loading-is-ok');
        else if (mode === 'err') box.root.classList.add('wbm-loading-is-error');
        box.statusDot.className = 'wbm-loading-rh-status-dot';
        box.scriptState.className = 'wbm-loading-rh-script-state';
        box.scriptIcon.textContent = mode === 'ok' ? '✓' : mode === 'err' ? '!' : 'JS';

        if (mode === 'ok') {
            box.statusDot.classList.add('wbm-loading-is-ok');
            box.scriptState.classList.add('wbm-loading-is-ok');
        } else if (mode === 'err') {
            box.statusDot.classList.add('wbm-loading-is-error');
            box.scriptState.classList.add('wbm-loading-is-error');
        }

        if (typeof pct === 'number') setProgress(pct);
    }

    function clearPending() {
        clearTimeout(timeoutTimer);
        timeoutTimer = null;
        clearTimeout(noticeTimer);
        noticeTimer = null;

        if (activeErrorHandler) {
            window.removeEventListener('error', activeErrorHandler);
            activeErrorHandler = null;
        }

        if (activeElement) {
            activeElement.onload = null;
            activeElement.onerror = null;
            activeElement.remove();
            activeElement = null;
        }

        allowedSources = [];
        document.querySelectorAll('[data-radmir-active-build="1"]').forEach((el) => el.remove());
        Object.values(cssCacheByBuild).forEach((entry) => {
            if (entry.link && !document.documentElement.contains(entry.link)) entry.link = null;
        });
        document.getElementById('wbm-loading-radmir-hub-notices')?.remove();
    }

    const ASI_LOAD_NOTICES = [
        'Радар — изменить: /radar',
        'Прицелы — изменить: /pricel',
        'Колокольчик — изменить: /bell'
    ];

    function showAsiLoadNotices(seq) {
        if (seq !== loadSeq || window.RADMIR_SELECTED_BUILD_ID == null || !document.body) return;

        clearTimeout(noticeTimer);
        noticeTimer = null;
        document.getElementById('wbm-loading-radmir-hub-notices')?.remove();

        const box = ensureUi();
        if (!box) return;

        const notices = document.createElement('div');
        notices.id = 'wbm-loading-radmir-hub-notices';
        notices.className = 'wbm-loading-notice-stack';

        ASI_LOAD_NOTICES.forEach((message) => {
            const notice = document.createElement('div');
            notice.className = 'wbm-loading-notice';
            notice.textContent = message;
            notices.appendChild(notice);
        });

        box.stack.insertBefore(notices, box.root);
        if (SITE_CONFIG.autoHideMs > 0) {
            noticeTimer = setTimeout(() => {
                notices.classList.add('wbm-loading-is-hidden');
                notices.setAttribute('aria-hidden', 'true');
                noticeTimer = setTimeout(() => {
                    notices.remove();
                    noticeTimer = null;
                }, 500);
            }, SITE_CONFIG.autoHideMs);
        }
    }

    function completeLoad(customText) {
        buildReady = true;
        clearTimeout(timeoutTimer);
        timeoutTimer = null;
        if (activeErrorHandler) {
            window.removeEventListener('error', activeErrorHandler);
            activeErrorHandler = null;
        }
        activeElement = null;
        allowedSources = [];
        setState(customText || 'Сборка загружена', customText || 'Готово', 'ok', 100);
        scheduleHide(false);
        showAsiLoadNotices(loadSeq);
        buildLoadError = '';
        document.dispatchEvent(new Event('wbm-interface-loader-ready'));
    }

    function failLoad(reasonText) {
        buildReady = false;
        ++loadSeq;
        clearPending();
        const msg = reasonText || 'Невозможно подгрузить';
        buildLoadError = msg;
        console.error('[RadmirBuildHub]', msg);
        setState('Ошибка загрузки', msg, 'err', 0);
        document.dispatchEvent(new Event('wbm-interface-loader-failed'));
        clearTimeout(hideTimer);
        hideTimer = setTimeout(hide, ERROR_DISPLAY_MS);
    }

    function resetBuildGuards() {
        if (window.radmirOldHud && typeof window.radmirOldHud.dispose === 'function') {
            window.radmirOldHud.dispose();
        }
        if (buildStarted) {
            document.getElementById('radmir-user-build-css')?.remove();
            delete window.RADMIR_USER_CSS;
            delete window.RADMIR_APPLY_USER_CSS;
        }
        buildStarted = true;
        try {
            delete window.__radmirOldHudLoaded;
            delete window.__shaurmaHudOverrideActive;
        } catch (_) {
            window.__radmirOldHudLoaded = false;
            window.__shaurmaHudOverrideActive = false;
        }
    }

    function withCacheBust(rawUrl) {
        const hashPos = rawUrl.indexOf('#');
        const base = hashPos === -1 ? rawUrl : rawUrl.slice(0, hashPos);
        const hash = hashPos === -1 ? '' : rawUrl.slice(hashPos);
        const sep = base.includes('?') ? '&' : '?';
        return `${base}${sep}t=${Date.now()}${hash}`;
    }

    function loadSingleAsset(rawUrl, index, total, seq, onDone) {
        const cleanUrl = rawUrl.trim();
        const isCss = /\.css(\?|#|$)/i.test(cleanUrl);
        const target = document.head || document.body || document.documentElement;

        if (!target) {
            failLoad('Нет DOM');
            return;
        }

        const finalUrl = withCacheBust(cleanUrl);
        allowedSources.push(cleanUrl, finalUrl);

        const basePct = (index / total) * 100;
        const stepPct = 100 / total;
        const shortLabel = 'Загружаем компоненты сборки...';

        setState(shortLabel, shortLabel, 'info', Math.min(95, basePct + stepPct * 0.35));

        clearTimeout(timeoutTimer);
        let settled = false;
        const el = document.createElement(isCss ? 'link' : 'script');
        if (isCss) {
            el.rel = 'stylesheet';
            el.href = finalUrl;
        } else {
            el.src = finalUrl;
            el.async = false;
        }
        el.dataset.radmirActiveBuild = '1';
        activeElement = el;

        timeoutTimer = setTimeout(() => {
            if (settled || seq !== loadSeq) return;
            settled = true;
            failLoad(`Таймаут (${index + 1}/${total})`);
        }, LOAD_TIMEOUT_MS);

        el.onload = () => {
            if (settled || seq !== loadSeq) return;
            settled = true;
            clearTimeout(timeoutTimer);
            setProgress(Math.min(99, ((index + 1) / total) * 100));
            onDone();
        };

        el.onerror = () => {
            if (settled || seq !== loadSeq) return;
            settled = true;
            clearTimeout(timeoutTimer);
            failLoad(`Ошибка файла ${index + 1}/${total}`);
        };

        target.appendChild(el);
    }

    function loadById(id) {
        const nextBuildId = Number(id ?? DEFAULT_BUILD_ID);
        buildLoadError = '';
        if (nextBuildId !== currentBuildId) interfaceState = readInterfaceSettings(nextBuildId);
        currentBuildId = nextBuildId;
        window.RADMIR_SELECTED_BUILD_ID = currentBuildId;
        document.dispatchEvent(new Event('wbm-build-changed'));
        applyInterfaceSettings();
        if (!document.body) return;

        const seq = ++loadSeq;
        buildReady = false;

        clearPending();
        resetBuildGuards();
        installCssInterceptor();
        syncReplacedLinksForCurrentBuild();

        const item = getBuildById(id);
        const box = ensureUi();

        if (!item) {
            if (box) {
                box.buildName.textContent = resolveBuildName(null);
                box.buildId.textContent = `ID ${id}`;
            }
            failLoad(`ID ${id} не найден`);
            return;
        }

        let urls;
        try {
            urls = interfaceState.hud ? normalizeBuildUrls(item) : [];
        } catch (error) {
            if (box) {
                box.buildName.textContent = resolveBuildName(item);
                box.buildId.textContent = `ID ${item.id}`;
            }
            failLoad(error.message);
            return;
        }

        if (box) {
            box.buildName.textContent = resolveBuildName(item);
            box.buildId.textContent = urls.length > 1 ? `ID ${item.id} · ${urls.length} шт.` : `ID ${item.id}`;
            setState('Подготовка сборки...', 'Подготовка файлов...', 'info', urls.length ? 15 : 100);
        }

        const onWindowErr = (event) => {
            if (seq !== loadSeq) return;
            const src = event && event.filename ? String(event.filename) : '';
            const matchesBuild = allowedSources.some((u) => src.includes(u) || u.includes(src));
            if (src && !src.includes('shaurma.js') && !matchesBuild) return;
            const errMsg = event && event.message ? event.message : 'Ошибка в скрипте сборки';
            failLoad(errMsg);
        };
        activeErrorHandler = onWindowErr;
        window.addEventListener('error', onWindowErr);

        const next = (idx) => {
            if (seq !== loadSeq) return;
            applyInterfaceSettings();
            if (idx >= urls.length) {
                completeLoad('Сборка успешно загружена');
                return;
            }
            loadSingleAsset(urls[idx], idx, urls.length, seq, () => next(idx + 1));
        };

        if (item.cssOverrideUrl && interfaceState.hud) {
            setState('Загружаем стиль HUD...', 'CSS · загрузка', 'info', 5);
            fetchBuildCss(item).then(() => {
                if (seq === loadSeq) next(0);
            }).catch((err) => {
                if (seq === loadSeq) failLoad(`Ошибка CSS: ${err.message || err}`);
            });
        } else {
            next(0);
        }
    }

    function start() {
        const requestedBuildId = Number(window.RADMIR_SELECTED_BUILD_ID ?? DEFAULT_BUILD_ID);
        if (requestedBuildId !== currentBuildId) {
            loadById(requestedBuildId);
            return;
        }
        installCssInterceptor();
        syncReplacedLinksForCurrentBuild();

        if (!document.body) {
            document.addEventListener('DOMContentLoaded', start, { once: true });
            return;
        }

        if (startedOnce && ui && document.body.contains(ui.root) && Number(ui.buildId?.dataset?.activeId) === currentBuildId) {
            return;
        }

        startedOnce = true;
        ensureUi();
        if (ui && ui.buildId) {
            ui.buildId.dataset.activeId = String(currentBuildId);
        }
        loadById(currentBuildId);
    }

    // Ставим перехватчик как можно раньше (даже до DOMContentLoaded)
    installCssInterceptor();

    window.RadmirBuildHub = {
        config: SITE_CONFIG,
        interfaceSettings: {
            get: () => ({ ...interfaceState }),
            set: setInterfaceSetting,
            cancelPending: () => false,
            status: interfaceStatus,
            isReady: () => buildReady,
            loadError: () => buildLoadError
        },
        loadById: (id) => {
            const requestedBuildId = Number(id);
            loadById(requestedBuildId);
            if (!document.body) document.addEventListener('DOMContentLoaded', () => loadById(requestedBuildId), { once: true });
        },
        complete: completeLoad,
        fail: failLoad,
        show,
        hide,
        refreshBuildCss: (buildId = currentBuildId) => {
            const build = getBuildById(buildId);
            if (!build || !build.cssOverrideUrl) return Promise.reject(new Error(`CSS для ID ${buildId} не найден`));
            const entry = ensureBuildCssEntry(build.id);
            entry.css = '';
            if (Number(build.id) === currentBuildId) syncReplacedLinksForCurrentBuild();
            return fetchBuildCss(build);
        }
    };
    window.__radmirBuildHubLoaded = true;
    document.dispatchEvent(new Event('wbm-build-changed'));
    applyInterfaceSettings();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start, { once: true });
        window.addEventListener('load', start, { once: true });
    } else {
        start();
    }
})();
