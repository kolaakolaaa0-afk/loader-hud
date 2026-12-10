(() => {
    'use strict';
    if (window.__bellMenuLoaded) return;
    window.__bellMenuLoaded = true;

    let signal = 0, session = null, request = Math.floor(Math.random() * 2147483645), pending = null, settings = null, sounds = [];
    let selected = -1, volume = 100, panel = null, host = null, menuStyle = null, loading = false, pollFailed = false;
    let stopVolumeDrag = null;
    const timing = window.performance;
    const navigationStart = timing && (timing.timeOrigin || (timing.timing && timing.timing.navigationStart));
    const startedAt = typeof navigationStart === 'number' && isFinite(navigationStart) && navigationStart > 0
        ? Math.floor(navigationStart) : Date.now();

    function status(text, error) {
        if (panel) {
            const element = panel.querySelector('.bell-status');
            element.textContent = text;
            element.classList.toggle('error', !!error);
        } else if (error && document.body) {
            let notice = document.getElementById('bell-error');
            if (!notice) {
                notice = document.createElement('div');
                notice.id = 'bell-error';
                notice.style.cssText = "position:fixed;right:20px;bottom:60px;z-index:2147483647;background:#2b121b;border:1px solid rgba(255,92,119,.4);border-radius:10px;color:#ff9bae;padding:12px 14px;font:500 13px 'Bell Open Sans','Hassle Open Sans',sans-serif;pointer-events:none;box-shadow:0 12px 30px rgba(0,0,0,.55)";
                document.body.appendChild(notice);
            }
            notice.textContent = '[BELL] ' + text;
            clearTimeout(notice._hideTimer);
            notice._hideTimer = setTimeout(() => notice.remove(), 6000);
        }
        if (error) console.error('[BELL]', text);
    }

    function send(action, id, level) {
        if (pending) return status('Дождись завершения предыдущего действия.', true);
        const loader = typeof loaderModule !== 'undefined' ? loaderModule : window.loaderModule;
        const chat = loader && loader.game && loader.game.chat;
        const sendInput = chat && typeof chat.sendInput === 'function'
            ? text => chat.sendInput(text)
            : typeof window.sendChatInput === 'function' ? text => window.sendChatInput(text) : null;
        if (!sendInput) return status('Не найден API чата для связи с ASI.', true);
        request = request % 2147483646 + 1;
        const current = request;
        pending = {
            id: current,
            action,
            sound: id,
            volume: level,
            timer: setTimeout(() => {
                if (pending && pending.id === current) {
                    pending = null;
                    status('Нет ответа от Bell. Проверь доступ к uiresources.', true);
                }
            }, 5000)
        };
        status(action ? 'Сохранение настроек...' : 'Прослушивание...');
        try {
            sendInput(`/bellui ${current} ${action} ${id} ${level}`);
        } catch (error) {
            clearTimeout(pending.timer);
            pending = null;
            status('Не удалось отправить команду: ' + error.message, true);
        }
    }

    function iconSvg(type) {
        if (type === 'play') return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
        if (type === 'mute') return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7l-1.4-1.4L9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z"/></svg>';
        return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11.2a4 4 0 1 1-2-3.46V6.2l10-2.5v10.5a4 4 0 1 1-2-3.46V6.26z"/></svg>';
    }

    function pulsePreviewIcon() {
        if (!panel) return;
        const icon = panel.querySelector('.bell-preview-icon');
        if (!icon) return;
        icon.classList.remove('pulse');
        void icon.offsetWidth;
        icon.classList.add('pulse');
        setTimeout(() => icon.classList.remove('pulse'), 160);
    }

    function updateProfile() {
        if (!panel) return;
        const isSaved = settings && settings.sound === selected && settings.volume === volume;
        const badge = panel.querySelector('.bell-profile');
        badge.textContent = isSaved ? 'Сохранено' : 'Изменено';
        badge.className = 'bell-badge bell-profile ' + (isSaved ? 'saved' : 'modified');
    }

    function updateVolumeDisplay() {
        const slider = panel.querySelector('.bell-volume-control');
        slider.setAttribute('aria-valuenow', String(volume));
        slider.setAttribute('aria-valuetext', volume + '%');
        panel.querySelector('.bell-value').textContent = volume + '%';
        panel.querySelector('.bell-volume-fill').setAttribute('style', 'width:' + volume + '% !important');
        panel.querySelector('.bell-volume-thumb').setAttribute('style', 'left:' + volume + '% !important');
    }

    function setVolume(value) {
        volume = Math.max(0, Math.min(100, Math.round(value)));
        updateVolumeDisplay();
        updateProfile();
    }

    function render() {
        if (!panel) return;
        const list = panel.querySelector('.bell-sounds');
        const scrollTop = list.scrollTop;
        list.textContent = '';

        if (!sounds.length) {
            const empty = document.createElement('p');
            empty.className = 'bell-empty';
            empty.textContent = 'Добавь звуки с числовыми именами (.wav или .mp3) в папку Bell.';
            list.appendChild(empty);
        }

        for (const id of sounds) {
            const isSelected = id === selected;
            const isActive = settings && settings.sound === id;

            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'bell-sound' + (isSelected ? ' active' : '');

            const icon = document.createElement('span');
            icon.className = 'bell-sound-icon';
            icon.innerHTML = iconSvg('music');

            const info = document.createElement('span');
            info.className = 'bell-sound-info';

            const label = document.createElement('span');
            label.className = 'bell-sound-label';
            label.textContent = 'Звук #' + id;

            const meta = document.createElement('span');
            meta.className = 'bell-sound-meta';
            meta.textContent = 'Файл: ' + id + '.wav / .mp3';
            meta.title = meta.textContent;

            info.appendChild(label);
            info.appendChild(meta);

            const tag = document.createElement('span');
            tag.className = 'bell-sound-tag';
            if (isActive) tag.textContent = 'Активен';
            else tag.innerHTML = iconSvg('play');

            button.appendChild(icon);
            button.appendChild(info);
            button.appendChild(tag);

            button.addEventListener('click', () => {
                if (pending) return status('Дождись завершения предыдущего действия.', true);
                selected = id;
                render();
                pulsePreviewIcon();
                send(0, selected, volume);
            });

            list.appendChild(button);
        }
        list.scrollTop = scrollTop;

        const isMuted = selected < 0;
        const previewIcon = panel.querySelector('.bell-preview-icon');
        previewIcon.innerHTML = iconSvg(isMuted ? 'mute' : 'music');
        previewIcon.classList.toggle('muted', isMuted);

        panel.querySelector('.bell-current').textContent = isMuted ? 'Звук выключен' : 'Звук #' + selected;
        panel.querySelector('.bell-preview-sub').textContent = isMuted ? 'Попадания без озвучки' : 'Звук попадания';
        panel.querySelector('.bell-count').textContent = sounds.length + ' звуков';

        updateProfile();

        updateVolumeDisplay();
        panel.querySelector('.bell-mute').classList.toggle('active', isMuted);

        if (selected >= 0 && !sounds.includes(selected)) {
            status('Сохранённый звук не найден в папке Bell. Верни файл или выбери другой.', true);
        }
    }

    function close(force) {
        if (!panel) return;
        if (pending && !force) return status('Дождись завершения действия.', true);
        if (pending) {
            clearTimeout(pending.timer);
            pending = null;
        }
        if (stopVolumeDrag) stopVolumeDrag();
        host.remove();
        if (menuStyle) menuStyle.remove();
        menuStyle = null;
        host = null;
        panel = null;
        try {
            window.setCursorStatus('BellSettings', false);
        } catch (error) {
            console.error('[BELL] Не удалось освободить курсор:', error);
        }
    }

    function open(attempt) {
        if (panel || !settings) return;
        if (typeof window.isOpenedChat === 'function' && window.isOpenedChat()) {
            if (attempt < 30) return setTimeout(() => open(attempt + 1), 100);
            return status('Закрой чат и повтори /bell.', true);
        }
        if (typeof window.setCursorStatus !== 'function' || window.cursorStatus) {
            return status('Курсор недоступен или открыто другое окно.', true);
        }

        try {
            createMenu();
        } catch (error) {
            console.error('[BELL] Ошибка открытия меню:', error);
            if (host) host.remove();
            if (menuStyle) menuStyle.remove();
            menuStyle = null;
            host = null;
            panel = null;
            status('Не удалось открыть меню: ' + (error.message || String(error)), true);
        }
    }

    function createMenu() {
        selected = settings.sound;
        volume = settings.volume;

        host = document.createElement('div');
        host.style.cssText = 'all:initial!important;position:fixed!important;top:0!important;right:0!important;bottom:0!important;left:0!important;z-index:2147483646!important;display:block!important;pointer-events:auto!important';
        const root = typeof host.attachShadow === 'function' ? host.attachShadow({ mode: 'open' }) : host;
        menuStyle = style.cloneNode(true);
        if (root === host) {
            menuStyle.textContent = protectStyles(style.textContent);
            document.head.appendChild(menuStyle);
        } else {
            root.appendChild(menuStyle);
        }
        panel = document.createElement('div');
        panel.id = 'bell-settings';
        panel.innerHTML = `
            <div class="bell-backdrop"></div>
            <section class="bell-panel" role="dialog" aria-modal="true" aria-label="Настройка хитсаунда">
                <header>
                    <div class="bell-heading">
                        <span class="bell-logo">${iconSvg('music')}</span>
                        <div>
                            <p class="bell-eyebrow">BELL AUDIO ENGINE</p>
                            <h2>Настройка хитсаунда</h2>
                            <p class="bell-subtitle">Выбери звук и громкость оповещения при попадании</p>
                        </div>
                    </div>
                    <button class="bell-close" type="button" aria-label="Закрыть">×</button>
                </header>
                <main>
                    <div class="bell-library">
                        <div class="bell-section-head">
                            <div>
                                <h3>Библиотека звуков</h3>
                                <p>Нажми на карточку для мгновенного прослушивания</p>
                            </div>
                            <span class="bell-badge bell-count"></span>
                        </div>
                        <div class="bell-sounds"></div>
                        <div class="bell-library-footer">
                            <span>Форматы: WAV / MP3</span>
                            <span>Папка: /Bell/</span>
                        </div>
                    </div>
                    <aside>
                        <div class="bell-card bell-preview">
                            <div class="bell-card-top">
                                <small>ТЕКУЩИЙ ПРОФИЛЬ</small>
                                <span class="bell-badge bell-profile"></span>
                            </div>
                            <div class="bell-preview-center">
                                <div class="bell-preview-icon">${iconSvg('music')}</div>
                                <h3 class="bell-current"></h3>
                                <p class="bell-preview-sub"></p>
                            </div>
                            <div class="bell-btn-row">
                                <button class="bell-btn bell-replay" type="button">${iconSvg('play')} Прослушать</button>
                                <button class="bell-btn bell-mute" type="button">Без звука</button>
                            </div>
                        </div>
                        <div class="bell-card bell-volume-card">
                            <div class="bell-volume-head">
                                <span>Громкость</span>
                                <output class="bell-value"></output>
                            </div>
                            <div class="bell-volume-control" role="slider" tabindex="0" aria-label="Громкость" aria-valuemin="0" aria-valuemax="100">
                                <div class="bell-volume-track" aria-hidden="true">
                                    <div class="bell-volume-fill"></div>
                                    <div class="bell-volume-thumb"></div>
                                </div>
                            </div>
                            <div class="bell-volume-scale">
                                <span>0%</span>
                                <span>50%</span>
                                <span>100%</span>
                            </div>
                        </div>
                        <p class="bell-status" role="status"></p>
                        <div class="bell-actions">
                            <button class="bell-apply" type="button">Применить и сохранить</button>
                            <button class="bell-cancel" type="button">Отмена</button>
                        </div>
                    </aside>
                </main>
            </section>
        `;

        panel.querySelector('.bell-close').addEventListener('click', () => close(false));
        panel.querySelector('.bell-cancel').addEventListener('click', () => close(false));
        panel.querySelector('.bell-backdrop').addEventListener('click', () => close(false));
        panel.querySelector('.bell-replay').addEventListener('click', () => {
            pulsePreviewIcon();
            send(0, selected, volume);
        });
        panel.querySelector('.bell-mute').addEventListener('click', () => {
            if (pending) return status('Дождись завершения предыдущего действия.', true);
            selected = -1;
            render();
            send(0, selected, volume);
        });
        const slider = panel.querySelector('.bell-volume-control');
        let volumePositionError = false;
        const updateFromMouse = event => {
            const rect = slider.getBoundingClientRect();
            let width = rect.right - rect.left;
            if (!(width > 0)) width = rect.width;
            if (!(width > 0)) width = slider.offsetWidth;
            const x = typeof event.clientX === 'number' && isFinite(event.clientX) ? event.clientX :
                typeof event.pageX === 'number' && isFinite(event.pageX) ? event.pageX - (window.pageXOffset || 0) : NaN;
            if (!(width > 18) || typeof rect.left !== 'number' || !isFinite(rect.left) || !isFinite(x)) {
                volumePositionError = true;
                status('Не удалось определить положение ползунка. Попробуй клавиши стрелок.', true);
                return;
            }
            if (volumePositionError) {
                volumePositionError = false;
                status('');
            }
            setVolume((x - rect.left - 9) * 100 / (width - 18));
        };
        slider.addEventListener('click', event => updateFromMouse(event));
        slider.addEventListener('mousedown', event => {
            if (event.button !== 0) return;
            event.preventDefault();
            if (typeof slider.focus === 'function') slider.focus();
            updateFromMouse(event);
            if (stopVolumeDrag) stopVolumeDrag();
            const move = event => updateFromMouse(event);
            const stop = () => {
                document.removeEventListener('mousemove', move, true);
                document.removeEventListener('mouseup', stop, true);
                window.removeEventListener('blur', stop);
                stopVolumeDrag = null;
            };
            stopVolumeDrag = stop;
            document.addEventListener('mousemove', move, true);
            document.addEventListener('mouseup', stop, true);
            window.addEventListener('blur', stop);
        });
        slider.addEventListener('keydown', event => {
            let next;
            if (event.keyCode === 37 || event.keyCode === 40) next = volume - 1;
            else if (event.keyCode === 38 || event.keyCode === 39) next = volume + 1;
            else if (event.keyCode === 33) next = volume + 10;
            else if (event.keyCode === 34) next = volume - 10;
            else if (event.keyCode === 36) next = 0;
            else if (event.keyCode === 35) next = 100;
            else return;
            event.preventDefault();
            event.stopPropagation();
            setVolume(next);
        });
        panel.querySelector('.bell-apply').addEventListener('click', () => send(1, selected, volume));

        root.appendChild(panel);
        document.body.appendChild(host);
        render();

        window.setCursorStatus('BellSettings', true);
    }

    function protectStyles(css) {
        return css.replace(/([^{}]+)\{([^{}]*)\}/g, (match, selector, declarations) => {
            if (selector.indexOf('#bell-settings') === -1) return match;
            const protectedSelector = selector.replace(/#bell-settings/g, '#bell-settings#bell-settings');
            const protectedDeclarations = declarations.replace(/([^;{}]+):([^;{}]+)(;|$)/g,
                (declaration, property, value, end) => property + ':' + value.replace(/\s+$/, '') + ' !important' + end);
            return protectedSelector + '{' + protectedDeclarations + '}';
        });
    }

    const fontStyle = document.createElement('style');
    fontStyle.textContent = "@font-face { font-family: 'Bell Open Sans'; src: url('./assets/HassleOpenSans-Regular.ttf') format('truetype'); font-style: normal; font-weight: 400; }";
    document.head.appendChild(fontStyle);

    const style = document.createElement('style');
    style.textContent = `
        #bell-settings {
            --accent: #9274ff;
            --text: #f4f3ff;
            --muted: #9a9eb5;
            --line: rgba(179, 173, 220, .14);
            position: fixed;
            top: 0; right: 0; bottom: 0; left: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            color: var(--text);
            background: rgba(5, 6, 14, .78);
            font: 14px/1.4 'Bell Open Sans', 'Hassle Open Sans', Arial, sans-serif;
        }
        #bell-settings *, #bell-settings *::before, #bell-settings *::after { box-sizing: border-box; }
        #bell-settings * { margin: 0; padding: 0; background: transparent; color: inherit; font-family: 'Bell Open Sans', 'Hassle Open Sans', Arial, sans-serif; }
        #bell-settings button, #bell-settings input { font: inherit; }
        #bell-settings button { -webkit-appearance: none; appearance: none; cursor: pointer; }
        #bell-settings svg { display: block; flex-shrink: 0; width: 18px; height: 18px; fill: currentColor; }
        #bell-settings svg path { fill: inherit; }
        #bell-settings .bell-backdrop { position: absolute; top: 0; right: 0; bottom: 0; left: 0; }
        #bell-settings .bell-panel {
            position: relative;
            display: flex;
            flex-direction: column;
            width: 880px;
            max-width: 100%;
            max-height: 100%;
            overflow: hidden;
            background: #10121e;
            border: 1px solid #303143;
            border-radius: 22px;
            box-shadow: 0 28px 80px rgba(0, 0, 0, .65);
        }
        #bell-settings header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 20px;
            padding: 23px 26px;
            background: linear-gradient(110deg, #211c3e, #141522 62%);
            border-bottom: 1px solid var(--line);
        }
        #bell-settings .bell-heading { display: flex; align-items: center; min-width: 0; }
        #bell-settings .bell-heading .bell-logo { margin-right: 14px; }
        #bell-settings .bell-logo, #bell-settings .bell-preview-icon, #bell-settings .bell-sound-icon {
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
        }
        #bell-settings .bell-logo {
            width: 48px; height: 48px; border-radius: 14px;
            color: white; background: linear-gradient(145deg, #9a7aff, #6549e8);
            box-shadow: 0 8px 22px rgba(125, 92, 255, .35);
        }
        #bell-settings .bell-eyebrow { margin-bottom: 3px; color: #b7a7ff; font-size: 10px; font-weight: 700; letter-spacing: 1.6px; }
        #bell-settings h2 { font-size: 20px; line-height: 1.2; }
        #bell-settings .bell-subtitle { margin-top: 4px; color: var(--muted); font-size: 12px; }
        #bell-settings .bell-close {
            flex-shrink: 0; width: 36px; height: 36px; border: 1px solid var(--line); border-radius: 10px;
            background: #202231; color: #b5b8ca; font-size: 22px; line-height: 1;
        }
        #bell-settings .bell-close:hover { background: #303246; color: white; }
        #bell-settings main { display: flex; flex: 1; min-height: 0; overflow-y: auto; }
        #bell-settings .bell-library { display: flex; flex: 1 1 58%; flex-direction: column; min-width: 0; padding: 24px 26px; }
        #bell-settings .bell-section-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
        #bell-settings .bell-section-head h3 { font-size: 15px; }
        #bell-settings .bell-section-head p { margin-top: 4px; color: var(--muted); font-size: 12px; }
        #bell-settings .bell-badge {
            flex-shrink: 0; padding: 5px 10px; border: 1px solid rgba(146,116,255,.3); border-radius: 20px;
            color: #c5b7ff; background: rgba(146,116,255,.12); font-size: 11px; font-weight: 700; white-space: nowrap;
        }
        #bell-settings .bell-badge.saved { color: #71dda9; border-color: rgba(74,203,143,.3); background: rgba(74,203,143,.12); }
        #bell-settings .bell-badge.modified { color: #ffc57d; border-color: rgba(255,185,93,.3); background: rgba(255,185,93,.1); }
        #bell-settings .bell-sounds {
            display: flex; flex-wrap: wrap; align-content: flex-start;
            min-height: 150px; max-height: 338px; padding: 2px;
            overflow-y: auto; scrollbar-color: #51496f transparent; scrollbar-width: thin;
        }
        #bell-settings .bell-sounds::-webkit-scrollbar { width: 5px; }
        #bell-settings .bell-sounds::-webkit-scrollbar-thumb { background: #51496f; border-radius: 6px; }
        #bell-settings .bell-empty { width: 100%; padding: 18px; border: 1px dashed #494456; border-radius: 12px; color: var(--muted); text-align: center; font-size: 12px; }
        #bell-settings .bell-sound {
            display: flex; align-items: center; width: calc(50% - 10px); min-width: 0; height: 66px; margin: 0 10px 10px 0;
            padding: 10px; overflow: hidden; border: 1px solid #303345; border-radius: 12px;
            background: #1a1d2b; color: var(--text); text-align: left;
            transition: background .15s, border-color .15s;
        }
        #bell-settings .bell-sound:hover { background: #25283a; border-color: #625781; }
        #bell-settings .bell-sound.active { background: #292244; border-color: #987dff; box-shadow: inset 0 0 0 1px rgba(152,125,255,.2); }
        #bell-settings .bell-sound-icon { width: 36px; height: 36px; margin-right: 10px; border-radius: 10px; color: #aaaec5; background: #282c3c; }
        #bell-settings .bell-sound-icon svg { width: 17px; height: 17px; }
        #bell-settings .bell-sound.active .bell-sound-icon { background: #8062ee; color: #fff; }
        #bell-settings .bell-sound-info { display: block; flex: 1; min-width: 0; }
        #bell-settings .bell-sound-label, #bell-settings .bell-sound-meta { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        #bell-settings .bell-sound-label { font-size: 13px; font-weight: 700; }
        #bell-settings .bell-sound-meta { margin-top: 3px; color: #9298b0; font-size: 11px; }
        #bell-settings .bell-sound-tag { flex-shrink: 0; color: #b8a8ff; font-size: 10px; font-weight: 700; }
        #bell-settings .bell-sound-tag svg { width: 14px; height: 14px; }
        #bell-settings .bell-library-footer { display: flex; justify-content: space-between; gap: 10px; margin-top: auto; padding-top: 20px; color: #7d829a; font-size: 11px; }
        #bell-settings aside { display: flex; flex: 0 0 38%; flex-direction: column; min-width: 0; padding: 24px; background: #0c0e18; border-left: 1px solid var(--line); }
        #bell-settings aside > * + * { margin-top: 12px; }
        #bell-settings .bell-card { padding: 16px; border: 1px solid #303345; border-radius: 15px; background: #1a1d2b; }
        #bell-settings .bell-card-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        #bell-settings .bell-card-top small { color: #9399b1; font-size: 10px; font-weight: 700; letter-spacing: 1px; }
        #bell-settings .bell-preview-center { margin: 15px 0; text-align: center; }
        #bell-settings .bell-preview-icon { width: 54px; height: 54px; margin: 0 auto 10px; border-radius: 50%; color: white; background: linear-gradient(145deg,#a384ff,#6448e7); box-shadow: 0 8px 22px rgba(124,92,255,.3); transition: transform .15s; }
        #bell-settings .bell-preview-icon svg { width: 24px; height: 24px; }
        #bell-settings .bell-preview-icon.pulse { transform: scale(1.12); }
        #bell-settings .bell-preview-icon.muted { color: #a0a4b8; background: #303344; box-shadow: none; }
        #bell-settings .bell-current { font-size: 16px; }
        #bell-settings .bell-preview-sub { margin-top: 4px; color: var(--muted); font-size: 12px; }
        #bell-settings .bell-btn-row { display: flex; }
        #bell-settings .bell-btn { display: flex; flex: 1 1 0; align-items: center; justify-content: center; min-width: 0; min-height: 40px; padding: 8px; border: 1px solid #393d50; border-radius: 10px; background: #252838; color: #e7e8f4; font-size: 12px; font-weight: 700; }
        #bell-settings .bell-btn + .bell-btn { margin-left: 8px; }
        #bell-settings .bell-btn svg { width: 14px; height: 14px; margin-right: 6px; }
        #bell-settings .bell-btn:hover { background: #343749; }
        #bell-settings .bell-replay { border-color: #7059c9; background: #332a55; color: #ddd4ff; }
        #bell-settings .bell-replay:hover { background: #45366f; }
        #bell-settings .bell-mute.active { border-color: #a75268; background: #442433; color: #ff9aaf; }
        #bell-settings .bell-volume-head { display: flex; justify-content: space-between; font-size: 13px; font-weight: 700; }
        #bell-settings .bell-value { color: #c1b2ff; }
        #bell-settings .bell-volume-control { position: relative; display: block; width: 100%; height: 30px; margin: 8px 0 2px; cursor: pointer; }
        #bell-settings .bell-volume-track { position: absolute; top: 12px; left: 9px; right: 9px; width: auto; height: 6px; border-radius: 6px; background: #393d50; pointer-events: none; }
        #bell-settings .bell-volume-fill { height: 100%; border-radius: 6px; background: #9476ff; }
        #bell-settings .bell-volume-thumb { position: absolute; top: -6px; width: 18px; height: 18px; margin-left: -9px; border: 3px solid #9476ff; border-radius: 50%; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,.4); }
        #bell-settings .bell-volume-control:focus { outline: 2px solid #c8baff; outline-offset: 2px; }
        #bell-settings .bell-volume-scale { display: flex; justify-content: space-between; color: #8b90a6; font-size: 10px; }
        #bell-settings .bell-status { min-height: 17px; color: #a8abc0; font-size: 12px; text-align: center; }
        #bell-settings .bell-status.error { color: #ff9aaf; }
        #bell-settings .bell-actions { display: flex; flex-direction: column; margin-top: auto; }
        #bell-settings .bell-cancel { margin-top: 8px; }
        #bell-settings .bell-apply, #bell-settings .bell-cancel { min-height: 42px; padding: 10px; border-radius: 10px; font-size: 13px; font-weight: 700; }
        #bell-settings .bell-apply { border: 0; color: #fff; background: linear-gradient(110deg,#916fff,#6749e7); box-shadow: 0 7px 20px rgba(124,92,255,.25); }
        #bell-settings .bell-apply:hover { background: linear-gradient(110deg,#a38aff,#795cf3); }
        #bell-settings .bell-cancel { border: 1px solid #303345; color: #afb3c7; background: transparent; }
        #bell-settings .bell-cancel:hover { background: #202231; color: white; }
        #bell-settings button:focus-visible, #bell-settings input:focus-visible { outline: 2px solid #c8baff; outline-offset: 2px; }
        @media (max-width: 700px) {
            #bell-settings { padding: 12px; }
            #bell-settings main { display: block; }
            #bell-settings .bell-library, #bell-settings aside { width: 100%; padding: 18px; }
            #bell-settings aside { border-top: 1px solid var(--line); border-left: 0; }
            #bell-settings .bell-sounds { max-height: 200px; }
            #bell-settings .bell-library-footer { padding-top: 14px; }
        }
        @media (max-width: 420px) {
            #bell-settings header { padding: 16px; }
            #bell-settings .bell-sound { width: calc(100% - 10px); }
            #bell-settings .bell-subtitle { display: none; }
        }
    `;
    document.addEventListener('keydown', event => {
        if (panel && (event.key === 'Escape' || event.keyCode === 27)) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
            close(true);
        }
    }, true);

    window.__bellSignal = (next, answer, success, sound, level, ids, nextSession, openedAt) => {
        if (!Number.isInteger(next) || next < 0 || !Number.isInteger(answer) || answer < 0 ||
            typeof success !== 'boolean' || !Number.isInteger(sound) || sound < -1 ||
            !Number.isInteger(level) || level < 0 || level > 100 || !Array.isArray(ids) ||
            !ids.every(id => Number.isInteger(id) && id >= 0 && id <= 2147483647) ||
            (nextSession !== undefined && (typeof nextSession !== 'string' || !/^\d+-\d+$/.test(nextSession))) ||
            (openedAt !== undefined && (!Number.isSafeInteger(openedAt) || openedAt < 0))) {
            return status('Некорректный ответ Bell ASI.', true);
        }
        settings = { sound, volume: level };
        sounds = ids;
        nextSession = nextSession || '';
        if (session === null) {
            session = nextSession;
            signal = next;
            if (next > 0 && openedAt !== undefined && openedAt >= startedAt) open(0);
            return;
        }
        if (session !== nextSession) {
            session = nextSession;
            signal = 0;
        }
        if (pending && answer === pending.id) {
            const done = pending;
            clearTimeout(done.timer);
            pending = null;
            if (!success || (done.action === 1 && (sound !== done.sound || level !== done.volume))) {
                status('Не удалось выполнить действие. Проверь звук и права доступа.', true);
            } else if (done.action === 1) close();
            else status('');
        }
        if (next < signal) {
            signal = next;
        } else if (next > signal) {
            signal = next;
            open(0);
        }
    };

    function poll() {
        if (loading) return;
        loading = true;
        const script = document.createElement('script');
        let finished = false;
        const timeout = setTimeout(() => finish(false), 5000);
        function finish(ok) {
            if (finished) return;
            finished = true;
            clearTimeout(timeout);
            script.remove();
            loading = false;
            //if (!ok && !pollFailed) status('Нет связи с Bell ASI: bell-signal.js недоступен.', true);
            pollFailed = !ok;
        }
        script.onload = () => finish(true);
        script.onerror = () => finish(false);
        script.src = './bell-signal.js?t=' + Date.now();
        document.head.appendChild(script);
    }

    poll();
    setInterval(poll, 100);
})();
