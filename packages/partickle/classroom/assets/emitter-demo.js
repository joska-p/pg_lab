(() => {
    const { MAX_DT, createParticle, lifeFraction, stepParticles } = globalThis.ParticleModel;

    const DEFAULT_RATE = 120;
    const COLOR = '#bd5428';

    function spawn(width, height) {
        return createParticle(
            width * 0.5 + (Math.random() - 0.5) * 12,
            height * 0.8,
            (Math.random() - 0.5) * 320,
            -260 - Math.random() * 180,
            1.1 + Math.random() * 0.9,
        );
    }

    function initEmitterDemo(root) {
        const canvas = root.querySelector('canvas');
        const context = canvas?.getContext('2d');

        if (!canvas || !context) {
            return;
        }

        const rateInput = root.querySelector('[data-emitter-rate]');
        const rateOutput = root.querySelector('[data-emitter-stat="rate"]');
        const aliveOutput = root.querySelector('[data-emitter-stat="alive"]');
        const accOutput = root.querySelector('[data-emitter-stat="acc"]');
        const toggle = root.querySelector('[data-emitter-toggle]');
        const reset = root.querySelector('[data-emitter-reset]');
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

        let width = 0;
        let height = 0;
        let particles = [];
        let emitAccumulator = 0;
        let emitRate = DEFAULT_RATE;
        let frameId = 0;
        let lastTime = 0;
        let isPaused = reduceMotion.matches;

        const syncStats = () => {
            if (rateOutput) {
                rateOutput.textContent = `${Math.round(emitRate)} /s`;
            }

            if (aliveOutput) {
                aliveOutput.textContent = String(particles.length);
            }

            if (accOutput) {
                accOutput.textContent = emitAccumulator.toFixed(2);
            }
        };

        const draw = () => {
            context.clearRect(0, 0, width, height);
            context.fillStyle = COLOR;

            for (const particle of particles) {
                const alpha = 1 - lifeFraction(particle);
                const radius = 2 + 4 * alpha;

                context.globalAlpha = alpha;
                context.beginPath();
                context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
                context.fill();
            }

            context.globalAlpha = 1;
        };

        const seedStill = () => {
            particles = [];

            for (let index = 0; index < 80; index += 1) {
                particles.push(spawn(width, height));
            }

            for (let step = 0; step < 24; step += 1) {
                particles = stepParticles(particles, 1 / 60);
            }
        };

        const resize = () => {
            const rect = canvas.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);

            width = Math.max(1, rect.width);
            height = Math.max(1, rect.height);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);

            if (isPaused && particles.length === 0) {
                seedStill();
            }

            if (isPaused) {
                draw();
                syncStats();
            }
        };

        const tick = (now) => {
            frameId = 0;

            if (isPaused) {
                return;
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            emitAccumulator += emitRate * dt;

            while (emitAccumulator >= 1) {
                particles.push(spawn(width, height));
                emitAccumulator -= 1;
            }

            particles = stepParticles(particles, dt);
            draw();
            syncStats();
            frameId = requestAnimationFrame(tick);
        };

        const syncToggle = () => {
            if (toggle) {
                toggle.textContent = isPaused ? 'Lire' : 'Pause';
            }
        };

        const play = () => {
            if (!isPaused) {
                return;
            }

            isPaused = false;
            lastTime = 0;
            syncToggle();
            frameId = requestAnimationFrame(tick);
        };

        const pause = () => {
            if (isPaused) {
                return;
            }

            isPaused = true;

            if (frameId !== 0) {
                cancelAnimationFrame(frameId);
                frameId = 0;
            }

            syncToggle();
        };

        toggle?.addEventListener('click', () => {
            if (isPaused) {
                play();
            } else {
                pause();
            }
        });

        reset?.addEventListener('click', () => {
            particles = [];
            emitAccumulator = 0;
            lastTime = 0;
            draw();
            syncStats();
        });

        rateInput?.addEventListener('input', () => {
            emitRate = Number(rateInput.value);
            syncStats();
        });

        reduceMotion.addEventListener('change', (event) => {
            if (event.matches) {
                pause();
            } else {
                play();
            }
        });

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        syncToggle();
        syncStats();
        resize();

        if (!isPaused) {
            frameId = requestAnimationFrame(tick);
        }
    }

    for (const root of document.querySelectorAll('[data-emitter-demo]')) {
        initEmitterDemo(root);
    }
})();
