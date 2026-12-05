(() => {
    const RING_CIRCUMFERENCE = 2 * Math.PI * 20;
    const MAP_IMAGE_SIZE = 2048;
    const WORLD_SIZE = 6000; // GTA SA: -3000 ate +3000
    const WORLD_HALF = 3000;

    const MINIMAP_W = 184;
    const MINIMAP_H = 164;
    const HALF_W = MINIMAP_W / 2;
    const HALF_H = MINIMAP_H / 2;

    const el = {
        root: document.getElementById('hud-root'),
        id: document.getElementById('hud-id'),
        lvl: document.getElementById('hud-lvl'),
        money: document.getElementById('hud-money'),
        moneyDelta: document.getElementById('hud-money-delta'),
        clock: document.getElementById('hud-clock'),
        mapRotate: document.getElementById('minimap-rotate'),
        mapTranslate: document.getElementById('minimap-translate'),
        mapArrow: document.getElementById('minimap-arrow'),
        mapNorth: document.getElementById('minimap-north'),
        mapBlip: document.getElementById('minimap-blip'),
        mapInterior: document.getElementById('minimap-interior'),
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

    const radarState = {
        x: 1481.0,
        y: -1771.0,
        camHeading: 0,
        camSmooth: 0,
        playerHeading: 0,
        zoom: 1.0,
        interior: 0,
        blipActive: false,
        blipX: 0,
        blipY: 0,
        blipColor: '#EF4444'
    };

    let deltaTimer = null;

    function clamp(v, min, max) {
        return Math.max(min, Math.min(max, v));
    }

    function shortestAngleDelta(fromDeg, toDeg) {
        let diff = ((toDeg - fromDeg + 540) % 360) - 180;
        return diff;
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

    // Posiciona o indicador 'N' exatamente na borda do quadrado do minimapa
    function updateNorthIndicator(camDeg) {
        const rad = (-camDeg) * (Math.PI / 180);
        const dx = Math.sin(rad);
        const dy = -Math.cos(rad);

        const maxX = HALF_W - 1;
        const maxY = HALF_H - 1;

        const scaleX = Math.abs(dx) > 0.0001 ? maxX / Math.abs(dx) : Infinity;
        const scaleY = Math.abs(dy) > 0.0001 ? maxY / Math.abs(dy) : Infinity;
        const scale = Math.min(scaleX, scaleY);

        const posX = HALF_W + dx * scale;
        const posY = HALF_H + dy * scale;

        el.mapNorth.style.transform = `translate3d(${posX.toFixed(1)}px, ${posY.toFixed(1)}px, 0)`;
    }

    // Posiciona o marcador GPS dentro do minimapa ou fixado na borda se estiver longe
    function updateBlipPosition() {
        if (!radarState.blipActive || radarState.interior !== 0) {
            el.mapBlip.classList.add('hidden');
            return;
        }

        el.mapBlip.classList.remove('hidden');
        el.mapBlip.style.background = radarState.blipColor;
        el.mapBlip.style.boxShadow = `0 0 10px ${radarState.blipColor}`;

        const pxPerUnit = (MAP_IMAGE_SIZE / WORLD_SIZE) * radarState.zoom;
        const dxWorld = (radarState.blipX - radarState.x) * pxPerUnit;
        const dyWorld = -(radarState.blipY - radarState.y) * pxPerUnit;

        const rad = (-radarState.camHeading) * (Math.PI / 180);
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);

        let rx = dxWorld * cos - dyWorld * sin;
        let ry = dxWorld * sin + dyWorld * cos;

        const limX = HALF_W - 9;
        const limY = HALF_H - 9;

        if (Math.abs(rx) > limX || Math.abs(ry) > limY) {
            const s = Math.min(limX / Math.abs(rx || 0.001), limY / Math.abs(ry || 0.001));
            rx *= s;
            ry *= s;
        }

        el.mapBlip.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
    }

    function renderRadar() {
        const px = ((radarState.x + WORLD_HALF) / WORLD_SIZE) * MAP_IMAGE_SIZE;
        const py = ((WORLD_HALF - radarState.y) / WORLD_SIZE) * MAP_IMAGE_SIZE;

        // Evita giro de 360 graus ao cruzar 0/360
        radarState.camSmooth += shortestAngleDelta(radarState.camSmooth, radarState.camHeading);

        el.mapRotate.style.transform = `scale(${radarState.zoom.toFixed(3)}) rotate(${(-radarState.camSmooth).toFixed(1)}deg)`;
        el.mapTranslate.style.transform = `translate3d(${(-px).toFixed(1)}px, ${(-py).toFixed(1)}px, 0)`;

        const arrowRel = shortestAngleDelta(radarState.camHeading, radarState.playerHeading);
        el.mapArrow.style.transform = `rotate(${arrowRel.toFixed(1)}deg)`;

        el.mapInterior.classList.toggle('hidden', radarState.interior === 0);

        updateNorthIndicator(radarState.camHeading);
        updateBlipPosition();
    }

    function updateRadarFromPayload(payload) {
        if (typeof payload !== 'string') return;
        const parts = payload.split('|');
        if (parts.length < 7) return;

        const x = parseFloat(parts[0]) || 0;
        const y = parseFloat(parts[1]) || 0;
        const camHeading = parseFloat(parts[2]) || 0;
        const playerHeading = parseFloat(parts[3]) || 0;
        const speedKmh = parseInt(parts[4], 10) || 0;
        const inVehicle = parseInt(parts[5], 10) === 1;
        const interior = parseInt(parts[6], 10) || 0;

        radarState.x = x;
        radarState.y = y;
        radarState.camHeading = camHeading;
        radarState.playerHeading = playerHeading;
        radarState.interior = interior;

        // Zoom suave: 1.05 a pe | 0.85 a 0.58 conforme acelera no veiculo
        if (inVehicle) {
            const speedFactor = clamp(speedKmh / 160, 0, 1);
            radarState.zoom = 0.85 - (speedFactor * 0.27);
        } else {
            radarState.zoom = 1.05;
        }

        renderRadar();
    }

    function updateBlipFromPayload(payload) {
        if (typeof payload !== 'string') return;
        const parts = payload.split('|');
        if (parts.length < 4) return;

        radarState.blipActive = parseInt(parts[0], 10) === 1;
        radarState.blipX = parseFloat(parts[1]) || 0;
        radarState.blipY = parseFloat(parts[2]) || 0;
        radarState.blipColor = parts[3] || '#EF4444';

        updateBlipPosition();
    }

    function updateVoice(talking, range) {
        const isTalking = Number(talking) === 1;
        const rng = clamp(Number(range) || 2, 1, 3);

        el.voiceBox.classList.toggle('talking', isTalking);
        el.voiceDots.forEach((dot, idx) => {
            const threshold = 3 - idx;
            dot.classList.toggle('active', rng >= threshold);
        });
    }

    function setVisible(visible) {
        el.root.classList.toggle('hidden', Number(visible) !== 1);
    }

    if (typeof cef !== 'undefined') {
        cef.on('volts:hud_update', updateHudFromPayload);
        cef.on('volts:hud_radar', updateRadarFromPayload);
        cef.on('volts:hud_blip', updateBlipFromPayload);
        cef.on('volts:hud_voice', updateVoice);
        cef.on('volts:hud_visible', setVisible);
        cef.emit('volts:hud_ready', '1');
    } else {
        // Preview local no navegador (Pershing Square / Prefeitura)
        updateHudFromPayload('14|12|2500|0|18|47|100|100|75|80|90');
        updateRadarFromPayload('1481.0|-1771.0|0.0|0.0|0|0|0');
        updateVoice(0, 2);
    }

    window.VoltsHudDebug = {
        update: updateHudFromPayload,
        radar: updateRadarFromPayload,
        blip: updateBlipFromPayload,
        voice: updateVoice,
        visible: setVisible
    };
})();
