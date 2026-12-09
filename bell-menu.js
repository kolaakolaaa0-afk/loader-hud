(() => {
    'use strict';
    if (window.__bellMenuLoaded) return;
    window.__bellMenuLoaded = true;

    let signal = 0, session = null, request = Math.floor(Math.random() * 2147483645), pending = null, settings = null, sounds = [];
    let selected = -1, volume = 100, panel = null, loading = false, pollFailed = false;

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

    function setImportantStyles(element, styles) {
        for (const [property, value] of Object.entries(styles)) {
            element.style.setProperty(property, value, 'important');
        }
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

    function render() {
        if (!panel) return;
        const list = panel.querySelector('.bell-sounds');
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
            setImportantStyles(button, {
                appearance: 'none', '-webkit-appearance': 'none', display: 'flex', 'align-items': 'center',
                gap: '11px', width: '100%', height: '62px', 'min-height': '62px', margin: '0',
                padding: '10px 12px', 'border-radius': '13px',
                border: isSelected ? '1px solid #8a6cff' : '1px solid rgba(255,255,255,.08)',
                background: isSelected ? 'linear-gradient(110deg, rgba(124,92,255,.25), rgba(124,92,255,.09))' : '#151926',
                color: '#f3f5fc', 'text-align': 'left', 'font-family': "'Bell Open Sans', 'Inter', sans-serif",
                'font-size': '13px', 'line-height': '17px', cursor: 'pointer', overflow: 'hidden',
                'box-shadow': isSelected ? '0 0 0 1px rgba(124,92,255,.12), inset 3px 0 #8a6cff' : '0 2px 6px rgba(0,0,0,.16)'
            });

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

        const isMuted = selected < 0;
        const previewIcon = panel.querySelector('.bell-preview-icon');
        previewIcon.innerHTML = iconSvg(isMuted ? 'mute' : 'music');
        previewIcon.classList.toggle('muted', isMuted);

        panel.querySelector('.bell-current').textContent = isMuted ? 'Звук выключен' : 'Звук #' + selected;
        panel.querySelector('.bell-preview-sub').textContent = isMuted ? 'Попадания без озвучки' : 'Звук попадания';
        panel.querySelector('.bell-count').textContent = sounds.length + ' звуков';

        updateProfile();

        panel.querySelector('.bell-volume').value = volume;
        panel.querySelector('.bell-value').textContent = volume + '%';
        const muteButton = panel.querySelector('.bell-mute');
        muteButton.classList.toggle('active', isMuted);
        setImportantStyles(muteButton, {
            background: isMuted ? 'rgba(255,92,119,.14)' : '#1a1e2b',
            border: isMuted ? '1px solid rgba(255,92,119,.42)' : '1px solid rgba(255,255,255,.09)',
            color: isMuted ? '#ff8ea1' : '#b9bfd0'
        });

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
        panel.remove();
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

        selected = settings.sound;
        volume = settings.volume;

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
                                <label for="bell-volume">Громкость</label>
                                <output class="bell-value"></output>
                            </div>
                            <input id="bell-volume" class="bell-volume" type="range" min="0" max="100" step="1">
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

        setImportantStyles(panel, {
            position: 'fixed', inset: '0', 'z-index': '2147483646', display: 'flex',
            'align-items': 'center', 'justify-content': 'center',
            background: 'rgba(4,6,12,.78)', 'background-image': 'none', opacity: '1',
            'pointer-events': 'auto'
        });
        const panelElement = panel.querySelector('.bell-panel');
        setImportantStyles(panelElement, {
            position: 'relative', width: '860px', 'max-width': '94vw', 'max-height': '90vh',
            display: 'flex', 'flex-direction': 'column', background: '#0e111a', opacity: '1',
            border: '1px solid rgba(255,255,255,.08)', 'border-radius': '22px', overflow: 'hidden'
        });
        const soundList = panel.querySelector('.bell-sounds');
        setImportantStyles(soundList, {
            display: 'grid', 'grid-template-columns': 'repeat(2, minmax(0, 1fr))',
            'grid-auto-rows': '62px', gap: '10px', padding: '4px', margin: '-4px',
            'max-height': '344px', 'min-height': '168px', 'overflow-y': 'auto', 'overflow-x': 'hidden'
        });
        for (const button of panel.querySelectorAll('.bell-btn')) {
            const replay = button.classList.contains('bell-replay');
            setImportantStyles(button, {
                appearance: 'none', '-webkit-appearance': 'none', display: 'flex',
                'align-items': 'center', 'justify-content': 'center', gap: '7px',
                width: '100%', 'min-height': '42px', margin: '0', padding: '10px 12px',
                'border-radius': '11px',
                border: replay ? '1px solid rgba(124,92,255,.38)' : '1px solid rgba(255,255,255,.09)',
                background: replay ? 'rgba(124,92,255,.18)' : '#1a1e2b',
                color: replay ? '#d4c9ff' : '#b9bfd0', 'font-family': "'Bell Open Sans', 'Inter', sans-serif",
                'font-size': '12px', 'font-weight': '600', 'line-height': '18px', cursor: 'pointer'
            });
        }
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
        panel.querySelector('.bell-volume').addEventListener('input', event => {
            volume = Number(event.target.value);
            panel.querySelector('.bell-value').textContent = volume + '%';
            updateProfile();
        });
        panel.querySelector('.bell-apply').addEventListener('click', () => send(1, selected, volume));

        document.body.appendChild(panel);
        render();

        try {
            window.setCursorStatus('BellSettings', true);
        } catch (error) {
            panel.remove();
            panel = null;
            console.error('[BELL] Не удалось включить курсор:', error);
        }
    }

    const style = document.createElement('style');
    style.textContent = `
        @font-face {
            font-family: 'Bell Open Sans';
            src: url('./assets/HassleOpenSans-Regular.ttf') format('truetype');
            font-style: normal;
            font-weight: 400;
        }
        @keyframes bellFadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
        }
        @keyframes bellScaleUp {
            from { opacity: 0; transform: scale(0.96) translateY(8px); }
            to { opacity: 1; transform: scale(1) translateY(0); }
        }
        #bell-settings {
            --bg-overlay: rgba(4, 6, 12, 0.78);
            --bg-panel: #0e111a;
            --bg-sidebar: #090b12;
            --bg-card: #151926;
            --bg-card-hover: #1c2233;
            --bg-active: rgba(124, 92, 255, 0.15);
            --border-subtle: rgba(255, 255, 255, 0.08);
            --border-active: #7c5cff;
            --accent: #7c5cff;
            --accent-hover: #8f73ff;
            --accent-glow: rgba(124, 92, 255, 0.35);
            --text-primary: #f3f5fc;
            --text-secondary: #8c95b0;
            --text-muted: #5d6682;
            --danger: #ff5c77;
            --danger-bg: rgba(255, 92, 119, 0.14);
            --success: #3dd68c;
            --success-bg: rgba(61, 214, 140, 0.13);
            position: fixed;
            inset: 0;
            z-index: 2147483646;
            display: flex;
            align-items: center;
            justify-content: center;
            background: var(--bg-overlay);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            animation: bellFadeIn 0.2s ease-out;
            font: 14px/1.4 'Bell Open Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
            color: var(--text-primary);
            pointer-events: auto;
        }
        #bell-settings * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            font-family: 'Bell Open Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif !important;
        }
        #bell-settings button {
            appearance: none;
            -webkit-appearance: none;
            font: inherit;
            line-height: normal;
        }
        #bell-settings .bell-logo,
        #bell-settings .bell-sound-icon,
        #bell-settings .bell-preview-icon,
        #bell-settings .bell-sound-tag svg,
        #bell-settings .bell-replay svg {
            display: inline-flex;
            align-items: center;
            justify-content: center;
        }
        #bell-settings .bell-logo svg,
        #bell-settings .bell-sound-icon svg,
        #bell-settings .bell-preview-icon svg {
            display: block;
            width: 18px;
            height: 18px;
            fill: currentColor;
        }
        #bell-settings .bell-logo svg {
            width: 20px;
            height: 20px;
        }
        #bell-settings .bell-preview-icon svg {
            width: 24px;
            height: 24px;
        }
        #bell-settings .bell-sound-tag svg,
        #bell-settings .bell-replay svg {
            width: 13px;
            height: 13px;
            vertical-align: -2px;
            fill: currentColor;
        }
        #bell-settings .bell-backdrop {
            position: absolute;
            inset: 0;
        }
        #bell-settings .bell-panel {
            position: relative;
            width: 860px;
            max-width: 94vw;
            max-height: 90vh;
            display: flex;
            flex-direction: column;
            background: var(--bg-panel);
            border: 1px solid var(--border-subtle);
            border-radius: 22px;
            box-shadow: 0 32px 90px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.03) inset;
            overflow: hidden;
            animation: bellScaleUp 0.24s cubic-bezier(0.16, 1, 0.3, 1);
        }
        #bell-settings header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 22px 28px;
            background: linear-gradient(135deg, rgba(124, 92, 255, 0.14) 0%, rgba(14, 17, 26, 0) 65%);
            border-bottom: 1px solid var(--border-subtle);
        }
        #bell-settings .bell-heading {
            display: flex;
            align-items: center;
            gap: 16px;
        }
        #bell-settings .bell-logo {
            width: 48px;
            height: 48px;
            border-radius: 14px;
            background: linear-gradient(135deg, #7c5cff, #5438dc);
            color: #fff;
            font-size: 22px;
            flex-shrink: 0;
            box-shadow: 0 8px 20px var(--accent-glow);
        }
        #bell-settings .bell-eyebrow {
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 1.8px;
            text-transform: uppercase;
            color: #a48fff;
            margin-bottom: 2px;
        }
        #bell-settings header h2 {
            font-size: 20px;
            font-weight: 700;
            letter-spacing: -0.3px;
            color: var(--text-primary);
        }
        #bell-settings .bell-subtitle {
            font-size: 12px;
            color: var(--text-secondary);
            margin-top: 2px;
        }
        #bell-settings .bell-close {
            width: 36px;
            height: 36px;
            border-radius: 10px;
            border: 1px solid var(--border-subtle);
            background: rgba(255, 255, 255, 0.03);
            color: var(--text-secondary);
            font-size: 20px;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: background 0.15s ease, color 0.15s ease;
        }
        #bell-settings .bell-close:hover {
            background: rgba(255, 255, 255, 0.08);
            color: #fff;
        }
        #bell-settings main {
            display: flex;
            flex: 1;
            min-height: 0;
        }
        #bell-settings .bell-library {
            width: 58%;
            padding: 24px 26px;
            display: flex;
            flex-direction: column;
            min-width: 0;
        }
        #bell-settings .bell-section-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            margin-bottom: 14px;
        }
        #bell-settings .bell-section-head h3 {
            font-size: 15px;
            font-weight: 600;
            color: var(--text-primary);
        }
        #bell-settings .bell-section-head p {
            font-size: 12px;
            color: var(--text-secondary);
            margin-top: 3px;
        }
        #bell-settings .bell-badge {
            font-size: 11px;
            font-weight: 600;
            padding: 5px 11px;
            border-radius: 99px;
            background: rgba(124, 92, 255, 0.14);
            border: 1px solid rgba(124, 92, 255, 0.28);
            color: #bbaaff;
            white-space: nowrap;
        }
        #bell-settings .bell-badge.saved {
            background: var(--success-bg);
            border-color: rgba(61, 214, 140, 0.28);
            color: var(--success);
        }
        #bell-settings .bell-badge.modified {
            background: rgba(255, 184, 77, 0.14);
            border-color: rgba(255, 184, 77, 0.3);
            color: #ffca7a;
        }
        #bell-settings .bell-sounds {
            display: grid !important;
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            grid-auto-rows: 62px !important;
            gap: 10px;
            padding: 4px;
            margin: -4px;
            max-height: 344px;
            min-height: 168px;
            overflow-y: auto;
            overflow-x: hidden;
        }
        #bell-settings .bell-sounds::-webkit-scrollbar {
            width: 5px;
        }
        #bell-settings .bell-sounds::-webkit-scrollbar-track {
            background: transparent;
        }
        #bell-settings .bell-sounds::-webkit-scrollbar-thumb {
            background: rgba(255, 255, 255, 0.12);
            border-radius: 99px;
        }
        #bell-settings .bell-empty {
            grid-column: 1 / -1;
            width: 100%;
            padding: 18px;
            border-radius: 12px;
            background: var(--bg-card);
            border: 1px dashed var(--border-subtle);
            color: var(--text-secondary);
            font-size: 12px;
            text-align: center;
        }
        #bell-settings .bell-sound {
            position: relative;
            display: flex;
            align-items: center;
            gap: 11px;
            width: 100%;
            height: 100%;
            min-height: 62px;
            padding: 11px 12px;
            border-radius: 13px;
            background: var(--bg-card);
            border: 1px solid var(--border-subtle);
            color: var(--text-primary);
            text-align: left;
            cursor: pointer;
            transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
            overflow: hidden;
        }
        #bell-settings .bell-sound:hover {
            background: var(--bg-card-hover);
            border-color: rgba(255, 255, 255, 0.16);
            transform: translateY(-1px);
        }
        #bell-settings .bell-sound.active {
            background: linear-gradient(110deg, rgba(124, 92, 255, 0.24), rgba(124, 92, 255, 0.09));
            border-color: var(--border-active);
            box-shadow: 0 4px 18px rgba(124, 92, 255, 0.16), inset 3px 0 #8a6cff;
        }
        #bell-settings .bell-sound-icon {
            position: relative;
            z-index: 1;
            flex: 0 0 34px;
            width: 34px;
            height: 34px;
            border-radius: 10px;
            background: rgba(255, 255, 255, 0.05);
            color: var(--text-secondary);
            font-size: 15px;
            transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
        }
        #bell-settings .bell-sound.active .bell-sound-icon {
            background: var(--accent);
            color: #fff;
            box-shadow: 0 4px 12px rgba(124, 92, 255, 0.3);
        }
        #bell-settings .bell-sound-info {
            position: relative;
            z-index: 1;
            flex: 1 1 auto;
            min-width: 0;
            text-align: left;
        }
        #bell-settings .bell-sound-label {
            display: block;
            font-size: 13px;
            font-weight: 600;
            line-height: 17px;
            color: var(--text-primary);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        #bell-settings .bell-sound-meta {
            display: block;
            font-size: 11px;
            font-weight: 400;
            line-height: 14px;
            color: var(--text-muted);
            margin-top: 2px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        #bell-settings .bell-sound-tag {
            position: relative;
            z-index: 1;
            flex: 0 0 auto;
            min-width: 14px;
            font-size: 11px;
            font-weight: 600;
            color: #a896ff;
        }
        #bell-settings .bell-library-footer {
            margin-top: auto;
            padding-top: 14px;
            border-top: 1px solid var(--border-subtle);
            font-size: 11px;
            color: var(--text-muted);
            display: flex;
            justify-content: space-between;
            gap: 12px;
        }
        #bell-settings aside {
            width: 42%;
            padding: 24px;
            background: var(--bg-sidebar);
            border-left: 1px solid var(--border-subtle);
            display: flex;
            flex-direction: column;
            gap: 14px;
        }
        #bell-settings .bell-card {
            background: var(--bg-card);
            border: 1px solid var(--border-subtle);
            border-radius: 16px;
            padding: 18px;
        }
        #bell-settings .bell-card-top {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }
        #bell-settings .bell-card-top small {
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 1.2px;
            color: var(--text-muted);
        }
        #bell-settings .bell-preview-center {
            text-align: center;
            margin: 16px 0;
        }
        #bell-settings .bell-preview-icon {
            width: 56px;
            height: 56px;
            margin: 0 auto 12px;
            border-radius: 50%;
            background: radial-gradient(circle at 30% 30%, #8f73ff, #583cd6);
            color: #fff;
            font-size: 24px;
            box-shadow: 0 10px 25px rgba(124, 92, 255, 0.35);
            transition: transform 0.15s ease;
        }
        #bell-settings .bell-preview-icon.pulse {
            transform: scale(1.12);
        }
        #bell-settings .bell-preview-icon.muted {
            background: #232838;
            color: var(--text-muted);
            box-shadow: none;
        }
        #bell-settings .bell-current {
            font-size: 16px;
            font-weight: 700;
            color: var(--text-primary);
        }
        #bell-settings .bell-preview-sub {
            font-size: 12px;
            color: var(--text-secondary);
            margin-top: 3px;
        }
        #bell-settings .bell-btn-row {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 8px !important;
            width: 100% !important;
        }
        #bell-settings .bell-btn {
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 7px !important;
            width: 100% !important;
            min-height: 42px !important;
            margin: 0 !important;
            padding: 10px 12px !important;
            border-radius: 11px !important;
            border: 1px solid rgba(255,255,255,.09) !important;
            background: #1a1e2b !important;
            color: #e5e7f2 !important;
            font-size: 12px !important;
            font-weight: 600 !important;
            line-height: 18px !important;
            cursor: pointer !important;
            transition: all .15s ease !important;
        }
        #bell-settings .bell-btn:hover {
            transform: translateY(-1px) !important;
            background: #24293a !important;
            border-color: rgba(255,255,255,.16) !important;
        }
        #bell-settings .bell-replay {
            background: rgba(124,92,255,.18) !important;
            border-color: rgba(124,92,255,.38) !important;
            color: #d4c9ff !important;
        }
        #bell-settings .bell-replay:hover {
            background: rgba(124,92,255,.28) !important;
            border-color: #8a6cff !important;
        }
        #bell-settings .bell-mute {
            background: #1a1e2b !important;
            color: #b9bfd0 !important;
        }
        #bell-settings .bell-mute:hover {
            background: rgba(255,92,119,.12) !important;
            border-color: rgba(255,92,119,.34) !important;
            color: #ff9dad !important;
        }
        #bell-settings .bell-mute.active {
            background: var(--danger-bg) !important;
            border-color: rgba(255,92,119,.42) !important;
            color: #ff8ea1 !important;
        }
        #bell-settings .bell-volume-head {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 13px;
            font-weight: 600;
        }
        #bell-settings .bell-value {
            color: #b4a2ff;
            font-variant-numeric: tabular-nums;
        }
        #bell-settings input[type="range"] {
            -webkit-appearance: none;
            width: 100%;
            height: 6px;
            margin: 16px 0 8px;
            border-radius: 99px;
            background: #252b3d;
            outline: none;
        }
        #bell-settings input[type="range"]::-webkit-slider-thumb {
            -webkit-appearance: none;
            width: 18px;
            height: 18px;
            border-radius: 50%;
            background: #fff;
            border: 3px solid var(--accent);
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
            cursor: pointer;
            transition: transform 0.12s ease;
        }
        #bell-settings input[type="range"]::-webkit-slider-thumb:hover {
            transform: scale(1.15);
        }
        #bell-settings .bell-volume-scale {
            display: flex;
            justify-content: space-between;
            font-size: 10px;
            color: var(--text-muted);
        }
        #bell-settings .bell-status {
            min-height: 18px;
            font-size: 12px;
            color: var(--text-secondary);
            text-align: center;
        }
        #bell-settings .bell-status.error {
            color: var(--danger);
        }
        #bell-settings .bell-actions {
            margin-top: auto;
            display: flex;
            flex-direction: column;
            gap: 8px;
        }
        #bell-settings .bell-apply {
            padding: 12px;
            border-radius: 12px;
            border: none;
            background: linear-gradient(135deg, #7c5cff, #6242eb);
            color: #fff;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            box-shadow: 0 6px 20px var(--accent-glow);
            transition: background 0.15s ease, transform 0.15s ease;
        }
        #bell-settings .bell-apply:hover {
            background: linear-gradient(135deg, #8b6eff, #7050f5);
            transform: translateY(-1px);
        }
        #bell-settings .bell-cancel {
            padding: 10px;
            border-radius: 12px;
            border: 1px solid var(--border-subtle);
            background: transparent;
            color: var(--text-secondary);
            font-size: 13px;
            font-weight: 500;
            cursor: pointer;
            transition: background 0.15s ease, color 0.15s ease;
        }
        #bell-settings .bell-cancel:hover {
            background: rgba(255, 255, 255, 0.04);
            color: var(--text-primary);
        }
        #bell-settings button:focus-visible,
        #bell-settings input:focus-visible {
            outline: 2px solid #a99dfc;
            outline-offset: 2px;
        }
        @media (max-width: 680px) {
            #bell-settings main { flex-direction: column; }
            #bell-settings .bell-library, #bell-settings aside { width: 100%; }
            #bell-settings aside { border-left: 0; border-top: 1px solid var(--border-subtle); }
            #bell-settings .bell-sounds { max-height: 200px; min-height: 0; }
        }
    `;
    document.head.appendChild(style);

    document.addEventListener('keydown', event => {
        if (panel && (event.key === 'Escape' || event.keyCode === 27)) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
            close(true);
        }
    }, true);

    window.__bellSignal = (next, answer, success, sound, level, ids, nextSession) => {
        if (!Number.isInteger(next) || next < 0 || !Number.isInteger(answer) || answer < 0 ||
            typeof success !== 'boolean' || !Number.isInteger(sound) || sound < -1 ||
            !Number.isInteger(level) || level < 0 || level > 100 || !Array.isArray(ids) ||
            !ids.every(id => Number.isInteger(id) && id >= 0 && id <= 2147483647) ||
            (nextSession !== undefined && (typeof nextSession !== 'string' || !/^\d+-\d+$/.test(nextSession)))) {
            return status('Некорректный ответ Bell ASI.', true);
        }
        settings = { sound, volume: level };
        sounds = ids;
        nextSession = nextSession || '';
        if (session === null) {
            session = nextSession;
            signal = next;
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
            if (!ok && !pollFailed) status('Нет связи с Bell ASI: bell-signal.js недоступен.', true);
            pollFailed = !ok;
        }
        script.onload = () => finish(true);
        script.onerror = () => finish(false);
        script.src = './bell-signal.js?t=' + Date.now();
        document.head.appendChild(script);
    }

    poll();
    setInterval(poll, 500);
})();
