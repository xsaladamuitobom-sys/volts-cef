(() => {
    const RING_CIRCUMFERENCE = 2 * Math.PI * 20; // r = 20 -> 125.66

    // Mude para true quando quiser esconder o quadrado CEF e usar o radar nativo por baixo
    const USAR_RADAR_NATIVO_POR_BAIXO = false;

    const el = {
        root: document.getElementById('hud-root'),
        id: document.getElementById('hud-id'),
        lvl: document.getElementById('hud-lvl'),
        money: document.getElementById('hud-money'),
        moneyDelta: document.getElementById('hud-money-delta'),
        clock: document.getElementById('hud-clock'),
        minimapSlot: document.getElementById('hud-minimap-slot'),
        voiceBox: document.getElementById('hud-voice'),
        voiceDots: document.querySelectorAll('#voice-dots .v-dot'),
        stats: {
            health: {
                box: document.getElementById('stat-health'),
                ring: document.querySelector('#stat-health .ring-fill'),
                val: document.getElementById('val-health'),
                criticalBelow: 20,
                dimZero: false
            },
            armour: {
                box: document.getElementById('stat-armour'),
                ring: document.querySelector('#stat-armour .ring-fill'),
                val: document.getElementById('val-armour'),
                criticalBelow: -1,
                dimZero: true
            },
            hunger: {
                box: document.getElementById('stat-hunger'),
                ring: document.querySelector('#stat-hunger .ring-fill'),
                val: document.getElementById('val-hunger'),
                criticalBelow: 20,
                dimZero: false
            },
            thirst: {
                box: document.getElementById('stat-thirst'),
                ring: document.querySelector('#stat-thirst .ring-fill'),
                val: document.getElementById('val-thirst'),
                criticalBelow: 20,
                dimZero: false
            },
            energy: {
                box: document.getElementById('stat-energy'),
                ring: document.querySelector('#stat-energy .ring-fill'),
                val: document.getElementById('val-energy'),
                criticalBelow: 15,
                dimZero: false
            }
        }
    };

    let deltaTimer = null;

    if (USAR_RADAR_NATIVO_POR_BAIXO && el.minimapSlot) {
        el.minimapSlot.classList.add('native-spacer');
    }

    function clamp(v, min, max) {
        return Math.max(min, Math.min(max, v));
    }

    function formatMoney(amount) {
        const num = Number(amount) || 0;
        return '$' + num.toLocaleString('pt-BR');
    }

    function setRing(key, percent) {
        const s = el.stats[key];
        if (!s) return;

        const pct = clamp(Math.round(Number(percent) || 0), 0, 100);
        const offset = RING_CIRCUMFERENCE * (1 - pct / 100);

        s.ring.style.strokeDasharray = RING_CIRCUMFERENCE.toFixed(2);
        s.ring.style.strokeDashoffset = offset.toFixed(2);
        s.val.textContent = pct + '%';

        if (s.dimZero) {
            s.box.classList.toggle('dimmed', pct <= 0);
        }

        if (s.criticalBelow >= 0) {
            s.box.classList.toggle('critical', pct > 0 && pct <= s.criticalBelow);
        }
    }

    function showMoneyDelta(delta) {
        const d = Number(delta) || 0;
        if (d === 0) return;

        el.moneyDelta.textContent = (d > 0 ? '+' : '-') + formatMoney(Math.abs(d));
        el.moneyDelta.classList.remove('pos', 'neg', 'show');
        el.moneyDelta.classList.add(d > 0 ? 'pos' : 'neg');

        void el.moneyDelta.offsetWidth;
        el.moneyDelta.classList.add('show');

        if (deltaTimer) clearTimeout(deltaTimer);
        deltaTimer = setTimeout(() => {
            el.moneyDelta.classList.remove('show');
        }, 2200);
    }

    function updateHudFromPayload(payload) {
        if (typeof payload !== 'string') return;
        const parts = payload.split('|');
        if (parts.length < 11) return;

        const [
            playerId,
            level,
            money,
            delta,
            hour,
            minute,
            health,
            armour,
            hunger,
            thirst,
            energy
        ] = parts;

        el.id.textContent = playerId;
        el.lvl.textContent = level;
        el.money.textContent = formatMoney(money);
        el.clock.textContent = `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;

        showMoneyDelta(delta);

        setRing('health', health);
        setRing('armour', armour);
        setRing('hunger', hunger);
        setRing('thirst', thirst);
        setRing('energy', energy);
    }

    function updateVoice(talking, range) {
        const isTalking = Number(talking) === 1;
        const rng = clamp(Number(range) || 2, 1, 3);

        el.voiceBox.classList.toggle('talking', isTalking);
        el.voiceDots.forEach((dot, idx) => {
            // idx 0 = topo (grito), idx 1 = meio (normal), idx 2 = base (sussurro)
            const threshold = 3 - idx;
            dot.classList.toggle('active', rng >= threshold);
        });
    }

    function setVisible(visible) {
        el.root.classList.toggle('hidden', Number(visible) !== 1);
    }

    // Ponte omp-cef
    if (typeof cef !== 'undefined') {
        cef.on('volts:hud_update', updateHudFromPayload);
        cef.on('volts:hud_voice', updateVoice);
        cef.on('volts:hud_visible', setVisible);
        cef.emit('volts:hud_ready', '1');
    } else {
        // Preview automatico ao abrir index.html direto no navegador
        updateHudFromPayload('14|12|2500|0|18|47|100|100|75|80|90');
        updateVoice(0, 2);
    }

    // Helpers de teste no console do navegador
    window.VoltsHudDebug = {
        update: updateHudFromPayload,
        voice: updateVoice,
        visible: setVisible
    };
})();
