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
                notice.style.cssText = "position:fixed;right:20px;bottom:60px;z-index:2147483647;background:#391d25;color:white;padding:12px;font:14px 'Bell Open Sans','Hassle Open Sans',sans-serif;pointer-events:none";
                document.body.appendChild(notice);
            }
            notice.textContent = '[BELL] ' + text;
            setTimeout(() => notice.remove(), 6000);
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
        pending = { id: current, action, sound: id, volume: level, timer: setTimeout(() => {
            if (pending && pending.id === current) {
                pending = null;
                status('Нет ответа от Bell. Проверь доступ к uiresources.', true);
            }
        }, 5000) };
        status(action ? 'Сохранение настроек...' : 'Прослушивание...');
        try { sendInput(`/bellui ${current} ${action} ${id} ${level}`); }
        catch (error) {
            clearTimeout(pending.timer);
            pending = null;
            status('Не удалось отправить команду: ' + error.message, true);
        }
    }

    function render() {
        if (!panel) return;
        const list = panel.querySelector('.bell-sounds');
        list.textContent = '';
        if (!sounds.length) {
            const empty = document.createElement('p');
            empty.textContent = 'Добавь звуки с числовыми именами (.wav или .mp3) в папку Bell.';
            list.appendChild(empty);
        }
        for (const id of sounds) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'bell-sound' + (id === selected ? ' active' : '');
            const icon = document.createElement('span');
            icon.className = 'bell-sound-icon';
            icon.textContent = '♪';
            const label = document.createElement('span');
            label.className = 'bell-sound-label';
            label.textContent = 'Звук #' + id;
            const tag = document.createElement('span');
            tag.className = 'bell-sound-tag';
            tag.textContent = settings && settings.sound === id ? 'Активен' : '▶';
            button.appendChild(icon);
            button.appendChild(label);
            button.appendChild(tag);
            button.addEventListener('click', () => {
                if (pending) return status('Дождись завершения предыдущего действия.', true);
                selected = id;
                render();
                send(0, selected, volume);
            });
            list.appendChild(button);
        }
        panel.querySelector('.bell-current').textContent = selected < 0 ? 'Звук выключен' : 'Звук #' + selected;
        panel.querySelector('.bell-count').textContent = sounds.length + ' звуков';
        panel.querySelector('.bell-profile').textContent = settings && settings.sound === selected && settings.volume === volume ? 'Сохранено' : 'Изменено';
        panel.querySelector('.bell-volume').value = volume;
        panel.querySelector('.bell-value').textContent = volume + '%';
        panel.querySelector('.bell-mute').classList.toggle('active', selected < 0);
        if (selected >= 0 && !sounds.includes(selected)) {
            status('Сохранённый звук не найден в папке Bell. Верни файл или выбери другой.', true);
        }
    }

    function close() {
        if (!panel) return;
        if (pending) return status('Дождись завершения действия.', true);
        panel.remove();
        panel = null;
        try { window.setCursorStatus('BellSettings', false); }
        catch (error) { console.error('[BELL] Не удалось освободить курсор:', error); }
    }

    function open(attempt) {
        if (panel) return;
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
        panel.innerHTML = `<div class="bell-backdrop"></div><section class="bell-panel" role="dialog" aria-modal="true" aria-label="Настройка хитсаунда"><header><div class="bell-heading"><span class="bell-logo">♪</span><div><p class="bell-eyebrow">НАСТРОЙКИ ЗВУКА</p><h2>Хитсаунд</h2><p class="bell-subtitle">Выбери звук для каждого попадания</p></div></div><button class="bell-close" type="button" aria-label="Закрыть">×</button></header><main><div class="bell-library"><div class="bell-section-head"><div><h3>Библиотека звуков</h3><p>Нажми на карточку, чтобы прослушать</p></div><span class="bell-count"></span></div><div class="bell-sounds"></div><div class="bell-library-footer">Файлы WAV и MP3 из папки Bell</div></div><aside><div class="bell-card bell-preview"><div class="bell-card-top"><small>ТВОЙ ВЫБОР</small><span class="bell-profile"></span></div><div class="bell-preview-icon">♪</div><h3 class="bell-current"></h3><p>Звук попадания</p><button class="bell-replay" type="button">▶ &nbsp; Прослушать</button><button class="bell-mute" type="button">Выключить хитсаунд</button></div><div class="bell-card bell-volume-card"><label for="bell-volume">Громкость <output class="bell-value"></output></label><input id="bell-volume" class="bell-volume" type="range" min="0" max="100" step="1"><div class="bell-volume-scale"><span>0%</span><span>100%</span></div></div><p class="bell-status" role="status"></p><button class="bell-apply" type="button">Применить и сохранить</button><button class="bell-cancel" type="button">Отмена</button></aside></main></section>`;
        panel.querySelector('.bell-close').addEventListener('click', close);
        panel.querySelector('.bell-cancel').addEventListener('click', close);
        panel.querySelector('.bell-replay').addEventListener('click', () => send(0, selected, volume));
        panel.querySelector('.bell-mute').addEventListener('click', () => {
            if (pending) return status('Дождись завершения предыдущего действия.', true);
            selected = -1;
            render();
            send(0, selected, volume);
        });
        panel.querySelector('.bell-volume').addEventListener('input', event => {
            volume = Number(event.target.value);
            panel.querySelector('.bell-value').textContent = volume + '%';
            panel.querySelector('.bell-profile').textContent = settings && settings.sound === selected && settings.volume === volume ? 'Сохранено' : 'Изменено';
        });
        panel.querySelector('.bell-apply').addEventListener('click', () => send(1, selected, volume));
        document.body.appendChild(panel);
        render();
        try { window.setCursorStatus('BellSettings', true); }
        catch (error) { panel.remove(); panel = null; console.error('[BELL] Не удалось включить курсор:', error); }
    }

    const style = document.createElement('style');
    style.textContent = `
        @font-face {font-family:'Bell Open Sans';src:url('./assets/HassleOpenSans-Regular.ttf') format('truetype');font-style:normal;font-weight:400}
        #bell-settings {position:fixed;left:0;right:0;top:0;bottom:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;background:rgba(3,5,12,.72);font:14px 'Bell Open Sans','Hassle Open Sans',sans-serif;color:#e8eaf5;pointer-events:auto}
        #bell-settings * {box-sizing:border-box;font-family:'Bell Open Sans','Hassle Open Sans',sans-serif !important}
        #bell-settings .bell-backdrop {position:absolute;left:0;right:0;top:0;bottom:0}
        #bell-settings .bell-panel {position:relative;width:820px;max-width:94vw;max-height:92vh;overflow:auto;background:#11131d;border:1px solid #323548;border-radius:18px;box-shadow:0 28px 80px rgba(0,0,0,.72)}
        #bell-settings header {display:flex;align-items:center;justify-content:space-between;padding:24px 28px;border-bottom:1px solid #282b3a;background:linear-gradient(110deg,#1d1b32,#151724 70%)}
        #bell-settings .bell-heading {display:flex;align-items:center} #bell-settings .bell-logo {display:flex;align-items:center;justify-content:center;width:52px;height:52px;margin-right:15px;border:1px solid #6559b9;border-radius:15px;background:#302957;color:#c9bdff;font-size:28px}
        #bell-settings h2 {margin:2px 0;color:#fff;font-size:23px} #bell-settings h3 {margin:0;color:#f6f5ff;font-size:15px} #bell-settings p {margin:0;color:#9298ae}
        #bell-settings .bell-eyebrow {color:#a99dfc;font-size:10px;letter-spacing:1.6px} #bell-settings .bell-subtitle {font-size:12px}
        #bell-settings button {font:inherit;color:#d8deeb;border:1px solid #34394e;background:#202333;border-radius:9px;padding:10px;cursor:pointer}
        #bell-settings button:hover {background:#2c3045} #bell-settings button:focus {outline:2px solid #a99dfc;outline-offset:2px} #bell-settings button.active {background:#302950;border-color:#8c7dff;color:white}
        #bell-settings .bell-close {width:34px;height:34px;padding:0;color:#b8bdd0;font-size:22px;background:#252638}
        #bell-settings main {display:flex} #bell-settings .bell-library {width:60%;padding:24px 22px 22px 28px} #bell-settings aside {width:40%;padding:24px;background:#0d1019;border-left:1px solid #282b3a}
        #bell-settings .bell-section-head {display:flex;align-items:center;justify-content:space-between;margin-bottom:18px} #bell-settings .bell-section-head p {font-size:11px;margin-top:5px}
        #bell-settings .bell-count,#bell-settings .bell-profile {color:#c4b8ff;background:#302952;border:1px solid #51487b;border-radius:20px;padding:5px 9px;font-size:10px;white-space:nowrap}
        #bell-settings .bell-sounds {display:flex;flex-wrap:wrap;align-content:flex-start;max-height:330px;min-height:160px;overflow:auto}
        #bell-settings .bell-sounds .bell-sound {display:flex;align-items:center;text-align:left;width:calc(50% - 8px);min-height:62px;margin:0 8px 8px 0;padding:10px;background:#1b1e2c;border-color:#303446}
        #bell-settings .bell-sounds .bell-sound:hover {background:#282b40} #bell-settings .bell-sounds .bell-sound.active {background:#292444;border-color:#8b7bfa}
        #bell-settings .bell-sound-icon {display:flex;align-items:center;justify-content:center;flex-shrink:0;width:32px;height:32px;border-radius:9px;background:#353052;color:#b7aaff;font-size:18px}
        #bell-settings .bell-sound-label {flex:1;min-width:0;margin-left:9px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} #bell-settings .bell-sound-tag {color:#a99dfc;font-size:10px}
        #bell-settings .bell-library-footer {margin-top:12px;padding-top:14px;border-top:1px solid #292c3b;color:#737b92;font-size:11px}
        #bell-settings .bell-card {background:#181b28;border:1px solid #2c3041;border-radius:13px;padding:16px;margin-bottom:12px}
        #bell-settings .bell-card-top {display:flex;align-items:center;justify-content:space-between} #bell-settings small {color:#9095ac;letter-spacing:1px;font-size:10px}
        #bell-settings .bell-preview-icon {display:flex;align-items:center;justify-content:center;width:52px;height:52px;margin:17px auto 10px;border-radius:50%;background:#342c58;color:#c8baff;font-size:26px}
        #bell-settings .bell-current,#bell-settings .bell-preview p {text-align:center} #bell-settings .bell-preview p {margin:5px 0 10px;font-size:11px}
        #bell-settings aside button {width:100%;margin-top:8px} #bell-settings .bell-replay {background:#292441;border-color:#4b406f;color:#d7cfff}
        #bell-settings .bell-mute.active {background:#422633;border-color:#ac536a} #bell-settings label {display:flex;justify-content:space-between;color:#d8deeb} #bell-settings .bell-value {color:#b4a7ff}
        #bell-settings input {width:100%;margin:16px 0 4px;accent-color:#8072f4} #bell-settings .bell-volume-scale {display:flex;justify-content:space-between;color:#737b92;font-size:10px}
        #bell-settings .bell-status {min-height:20px;margin:6px 0;color:#9298ae;font-size:11px} #bell-settings .bell-status.error {color:#ff9b9b}
        #bell-settings .bell-apply {background:#6c5ce7;border-color:#6c5ce7;color:white} #bell-settings .bell-apply:hover {background:#8072f4} #bell-settings .bell-cancel {background:transparent}
        @media(max-width:600px){#bell-settings header{padding:18px} #bell-settings main{display:block} #bell-settings .bell-library,#bell-settings aside{width:100%;padding:18px} #bell-settings aside{border-left:0;border-top:1px solid #282b3a} #bell-settings .bell-sounds{min-height:0;max-height:160px}}
    `;
    document.head.appendChild(style);
    document.addEventListener('keydown', event => {
        if (panel && event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); close(); }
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
