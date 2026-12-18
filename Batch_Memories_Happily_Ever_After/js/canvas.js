/**
 * Twilight Canvas Engine: twinkling stars, shooting stars, golden stardust,
 * and soft floating sky lanterns. Respects prefers-reduced-motion.
 */

window.TwilightCanvas = (function () {
  function init(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let stars = [];
    let lanterns = [];
    let shootingStars = [];
    let frameId = null;

    function resize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      buildParticles();
    }

    function buildParticles() {
      const starCount = Math.min(130, Math.floor((width * height) / 11000));
      stars = Array.from({ length: starCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height * 0.78,
        r: Math.random() * 1.7 + 0.4,
        alpha: Math.random() * 0.7 + 0.25,
        delta: (Math.random() * 0.015 + 0.004) * (Math.random() > 0.5 ? 1 : -1),
        gold: Math.random() > 0.72,
      }));

      lanterns = Array.from({ length: 12 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        size: Math.random() * 8 + 7,
        speedY: Math.random() * 0.35 + 0.16,
        swayOffset: Math.random() * Math.PI * 2,
        opacity: Math.random() * 0.38 + 0.2,
      }));
    }

    function maybeSpawnShootingStar() {
      if (reduceMotion) return;
      if (shootingStars.length < 2 && Math.random() < 0.008) {
        shootingStars.push({
          x: Math.random() * width * 0.75,
          y: Math.random() * height * 0.3,
          len: Math.random() * 90 + 60,
          speed: Math.random() * 7 + 8,
          alpha: 1,
        });
      }
    }

    function drawFrame(time) {
      ctx.clearRect(0, 0, width, height);

      // Twinkling stars & golden stardust
      for (const s of stars) {
        if (!reduceMotion) {
          s.alpha += s.delta;
          if (s.alpha > 0.95 || s.alpha < 0.18) s.delta *= -1;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.gold
          ? `rgba(255, 209, 102, ${s.alpha.toFixed(2)})`
          : `rgba(255, 253, 247, ${s.alpha.toFixed(2)})`;
        ctx.fill();
      }

      // Soft ambient floating lanterns
      for (const l of lanterns) {
        if (!reduceMotion) {
          l.y -= l.speedY;
          l.x += Math.sin(time * 0.0008 + l.swayOffset) * 0.25;
          if (l.y < -40) {
            l.y = height + 30;
            l.x = Math.random() * width;
          }
        }
        const glow = ctx.createRadialGradient(l.x, l.y, 1, l.x, l.y, l.size * 2.4);
        glow.addColorStop(0, `rgba(255, 235, 175, ${l.opacity})`);
        glow.addColorStop(0.45, `rgba(244, 162, 54, ${(l.opacity * 0.55).toFixed(2)})`);
        glow.addColorStop(1, "rgba(244, 162, 54, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.size * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shooting stars
      maybeSpawnShootingStar();
      for (let i = shootingStars.length - 1; i >= 0; i -= 1) {
        const st = shootingStars[i];
        ctx.strokeStyle = `rgba(255, 230, 150, ${st.alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x - st.len, st.y - st.len * 0.45);
        ctx.stroke();

        st.x += st.speed;
        st.y += st.speed * 0.45;
        st.alpha -= 0.022;
        if (st.alpha <= 0 || st.x > width + 100) {
          shootingStars.splice(i, 1);
        }
      }

      if (!reduceMotion) {
        frameId = window.requestAnimationFrame(drawFrame);
      }
    }

    resize();
    window.addEventListener("resize", resize);

    if (reduceMotion) {
      drawFrame(0);
    } else {
      frameId = window.requestAnimationFrame(drawFrame);
    }

    return () => {
      window.removeEventListener("resize", resize);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }

  return { init };
})();
