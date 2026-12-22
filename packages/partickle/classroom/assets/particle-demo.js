(() => {
    const GRAVITY = 450;
    const MAX_DT = 1 / 30;
    const LIFETIME = 1.6;
    const STATIC_AGE = 0.55;

    function stepParticle(particle, dt) {
        const vy = particle.vy + GRAVITY * dt;

        return {
            ...particle,
            x: particle.x + particle.vx * dt,
            y: particle.y + vy * dt,
            vy,
            age: particle.age + dt,
        };
    }

    function spawn(width, height) {
        return {
            x: width * 0.5,
            y: height * 0.78,
            vx: (Math.random() - 0.5) * 220,
            vy: -360,
            age: 0,
            lifetime: LIFETIME,
        };
    }

    function initDemo(root) {
        const canvas = root.querySelector('canvas');
        const context = canvas?.getContext('2d');

        if (!canvas || !context) {
            return;
        }

        const toggle = root.querySelector('[data-particle-toggle]');
        const replay = root.querySelector('[data-particle-replay]');
        const ageOutput = root.querySelector('[data-particle-stat="age"]');
        const speedOutput = root.querySelector('[data-particle-stat="speed"]');
        const alphaOutput = root.querySelector('[data-particle-stat="alpha"]');
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

        let width = 0;
        let height = 0;
        let particle = null;
        let frameId = 0;
        let lastTime = 0;
        let isPaused = reduceMotion.matches;

        const updateStats = (current, alpha) => {
            if (ageOutput) {
                ageOutput.textContent = `${current.age.toFixed(2)} s`;
            }

            if (speedOutput) {
                speedOutput.textContent = `${Math.round(Math.hypot(current.vx, current.vy))} px/s`;
            }

            if (alphaOutput) {
                alphaOutput.textContent = alpha.toFixed(2);
            }
        };

        const draw = (current) => {
            context.clearRect(0, 0, width, height);

            const life = Math.min(1, current.age / current.lifetime);
            const alpha = 1 - life;
            const radius = 5 + 5 * alpha;

            context.fillStyle = '#bd5428';
            context.globalAlpha = alpha * 0.18;
            context.beginPath();
            context.arc(current.x, current.y, radius * 2.2, 0, Math.PI * 2);
            context.fill();

            context.globalAlpha = alpha;
            context.beginPath();
            context.arc(current.x, current.y, radius, 0, Math.PI * 2);
            context.fill();
            context.globalAlpha = 1;

            updateStats(current, alpha);
        };

        const resize = () => {
            const rect = canvas.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);

            width = Math.max(1, rect.width);
            height = Math.max(1, rect.height);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);

            if (particle === null) {
                particle = spawn(width, height);

                if (isPaused) {
                    particle = stepParticle(particle, STATIC_AGE);
                }
            }

            if (isPaused) {
                draw(particle);
            }
        };

        const tick = (now) => {
            frameId = 0;

            if (isPaused) {
                return;
            }

            const dt = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DT);

            lastTime = now;

            if (particle === null) {
                particle = spawn(width, height);
            }

            particle = stepParticle(particle, dt);

            if (particle.age >= particle.lifetime) {
                particle = spawn(width, height);
            }

            draw(particle);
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

        replay?.addEventListener('click', () => {
            particle = spawn(width, height);
            lastTime = 0;

            if (isPaused) {
                draw(particle);
            }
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
        resize();

        if (!isPaused) {
            frameId = requestAnimationFrame(tick);
        }
    }

    for (const root of document.querySelectorAll('[data-particle-demo]')) {
        initDemo(root);
    }
})();
