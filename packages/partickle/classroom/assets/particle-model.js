(() => {
    const GRAVITY = 450;
    const MAX_DT = 1 / 30;

    function createParticle(x, y, vx, vy, lifetime) {
        return { x, y, vx, vy, age: 0, lifetime };
    }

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

    function isDead(particle) {
        return particle.age >= particle.lifetime;
    }

    function lifeFraction(particle) {
        return Math.min(1, particle.age / particle.lifetime);
    }

    function stepParticles(particles, dt) {
        const alive = [];

        for (const particle of particles) {
            const next = stepParticle(particle, dt);

            if (!isDead(next)) {
                alive.push(next);
            }
        }

        return alive;
    }

    globalThis.ParticleModel = {
        GRAVITY,
        MAX_DT,
        createParticle,
        stepParticle,
        isDead,
        lifeFraction,
        stepParticles,
    };
})();
