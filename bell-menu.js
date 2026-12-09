(() => {
    'use strict';
    if (window.__bellMenuLoaded) return;
    window.__bellMenuLoaded = true;

    let signal = 0, request = Math.floor(Math.random() * 2147483645), pending = null, settings = null, sounds = [];
    let selected = -1, volume = 100, panel = null, loading = false, pollFailed = false;

    function status(text, error) {
        if (panel) {
            const element = panel.querySelector('.bell-status');
            element.textContent = text;
            element.classList.toggle('error', !!error);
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
            button.className = id === selected ? 'active' : '';
            button.textContent = 'Звук #' + id + (settings && settings.sound === id ? ' • активен' : '');
            button.addEventListener('click', () => {
                if (pending) return status('Дождись завершения предыдущего действия.', true);
                selected = id;
                render();
                send(0, selected, volume);
            });
            list.appendChild(button);
        }
        panel.querySelector('.bell-current').textContent = selected < 0 ? 'Звук выключен' : 'Звук #' + selected;
        panel.querySelector('.bell-volume').value = volume;
        panel.querySelector('.bell-value').textContent = volume + '%';
        panel.querySelector('.bell-mute').classList.toggle('active', selected < 0);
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
            return console.error('[BELL] Закрой чат и повтори /bell.');
        }
        if (typeof window.setCursorStatus !== 'function' || window.cursorStatus) {
            return console.error('[BELL] Курсор недоступен или открыто другое окно.');
        }
        selected = settings.sound;
        volume = settings.volume;
        panel = document.createElement('div');
        panel.id = 'bell-settings';
        panel.innerHTML = `<div class="bell-backdrop"></div><section class="bell-panel"><header><div><h2>Настройка хитсаунда</h2><p>Команда /bell · Локальный профиль</p></div><button class="bell-close" type="button">×</button></header><main><div><h3>Звуки</h3><div class="bell-sounds"></div></div><aside><div class="bell-card"><small>ПРЕДПРОСМОТР</small><h3 class="bell-current"></h3><button class="bell-replay" type="button">Прослушать</button><button class="bell-mute" type="button">Выключить хитсаунд</button></div><div class="bell-card"><label>Громкость <output class="bell-value"></output></label><input class="bell-volume" type="range" min="0" max="100" step="1"></div><p class="bell-status" role="status"></p><button class="bell-apply" type="button">Применить</button><button class="bell-cancel" type="button">Отмена / Закрыть</button></aside></main></section>`;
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
        });
        panel.querySelector('.bell-apply').addEventListener('click', () => send(1, selected, volume));
        document.body.appendChild(panel);
        render();
        try { window.setCursorStatus('BellSettings', true); }
        catch (error) { panel.remove(); panel = null; console.error('[BELL] Не удалось включить курсор:', error); }
    }

    const style = document.createElement('style');
    style.textContent = `
        #bell-settings {position:fixed;inset:0;z-index:2147483646;font:14px Arial,sans-serif;color:#d8deeb;pointer-events:auto}
        #bell-settings * {box-sizing:border-box} #bell-settings .bell-backdrop {position:absolute;inset:0;background:#0009}
        #bell-settings .bell-panel {position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(740px,94vw);max-height:90vh;overflow:auto;background:#12151e;border:1px solid #34394a;border-radius:14px;box-shadow:0 12px 40px #0009;padding:22px}
        #bell-settings header {display:flex;justify-content:space-between;border-bottom:1px solid #292e3c;padding-bottom:14px}
        #bell-settings h2 {margin:0;color:#f2f4f8;font-size:20px} #bell-settings h3 {margin:0 0 12px;font-size:15px;color:#f2f4f8}
        #bell-settings p {color:#8f96a8;margin:8px 0} #bell-settings main {display:grid;grid-template-columns:3fr 2fr;gap:20px;padding-top:20px}
        #bell-settings .bell-sounds {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;max-height:320px;overflow:auto}
        #bell-settings .bell-sounds p {grid-column:1 / -1} #bell-settings button {font:inherit;color:#d8deeb;border:1px solid #31374a;background:#1b202e;border-radius:8px;padding:10px;cursor:pointer}
        #bell-settings button:hover {background:#272d40} #bell-settings button.active {background:#302950;border-color:#8072f4;color:white}
        #bell-settings .bell-close {font-size:20px;padding:2px 10px} #bell-settings .bell-card {background:#151924;border:1px solid #292e3c;border-radius:10px;padding:14px;margin-bottom:12px}
        #bell-settings small {color:#8f96a8} #bell-settings .bell-current {margin:12px 0} #bell-settings aside button {width:100%;margin-top:8px}
        #bell-settings label {display:flex;justify-content:space-between} #bell-settings input {width:100%;margin:16px 0 4px;accent-color:#8072f4}
        #bell-settings .bell-status {min-height:20px;font-size:12px} #bell-settings .bell-status.error {color:#ff9b9b} #bell-settings .bell-apply {background:#6c5ce7;color:white}
        @media(max-width:600px){#bell-settings main{grid-template-columns:1fr} #bell-settings .bell-sounds{max-height:160px}}
    `;
    document.head.appendChild(style);
    document.addEventListener('keydown', event => {
        if (panel && event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); close(); }
    }, true);

    window.__bellSignal = (next, answer, success, sound, level, ids) => {
        if (!Number.isInteger(next) || next < 0 || !Number.isInteger(answer) || answer < 0 ||
            typeof success !== 'boolean' || !Number.isInteger(sound) || sound < -1 ||
            !Number.isInteger(level) || level < 0 || level > 100 || !Array.isArray(ids) ||
            !ids.every(id => Number.isInteger(id) && id >= 0 && id <= 2147483647)) {
            return status('Некорректный ответ Bell ASI.', true);
        }
        settings = { sound, volume: level };
        sounds = ids;
        if (pending && answer === pending.id) {
            const done = pending;
            clearTimeout(done.timer);
            pending = null;
            if (!success || (done.action === 1 && (sound !== done.sound || level !== done.volume))) {
                status('Не удалось выполнить действие. Проверь звук и права доступа.', true);
            } else if (done.action === 1) close();
            else status('');
        }
        if (next !== signal) {
            signal = next;
            if (next > 0) open(0);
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
