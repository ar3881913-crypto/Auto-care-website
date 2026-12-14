(function () {
  "use strict";

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  let lenisInstance = null;

  /* ==================== 0. GSAP + LENIS SMOOTH SCROLL ==================== */
  function initSmoothScroll() {
    const hasGsap = typeof gsap !== "undefined";
    const hasST = typeof ScrollTrigger !== "undefined";
    if (hasGsap && hasST) {
      gsap.registerPlugin(ScrollTrigger);
      gsap.ticker.lagSmoothing(0);
    }

    if (typeof Lenis !== "undefined") {
      lenisInstance = new Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        wheelMultiplier: 0.95,
        touchMultiplier: 1.5,
      });

      lenisInstance.on("scroll", () => {
        if (hasST) ScrollTrigger.update();
      });

      if (hasGsap) {
        gsap.ticker.add((time) => {
          lenisInstance.raf(time * 1000);
        });
      } else {
        const lenisRaf = (t) => {
          lenisInstance.raf(t);
          requestAnimationFrame(lenisRaf);
        };
        requestAnimationFrame(lenisRaf);
      }

      // Smooth anchor navigation across menu, hero CTA, footer links
      document.querySelectorAll('a[href*="#"]').forEach((anchor) => {
        anchor.addEventListener("click", (e) => {
          const href = anchor.getAttribute("href");
          if (!href) return;
          const hashIdx = href.indexOf("#");
          if (hashIdx === -1) return;
          const hash = href.slice(hashIdx);
          if (hash.length <= 1) return;
          const isSamePage =
            href.startsWith("#") ||
            href.startsWith("./index.html#") && (location.pathname.endsWith("index.html") || location.pathname === "/" || location.pathname.endsWith("/"));
          if (!isSamePage) return;
          const target = document.querySelector(hash);
          if (!target) return;
          e.preventDefault();
          lenisInstance.start();
          lenisInstance.scrollTo(target, { offset: 0, duration: 1.2 });
        });
      });
    }

    if (hasST) {
      window.addEventListener("load", () => {
        ScrollTrigger.refresh();
      });
    }
  }

  /* ==================== 1. HEADER MENU DRAWER ==================== */
  function initHeaderMenu() {
    const header = document.getElementById("siteHeader");
    const toggleBtn = document.getElementById("menuToggleBtn");
    const backdrop = document.getElementById("menuBackdrop");
    const drawer = document.getElementById("menuDrawer");
    if (!header || !toggleBtn || !drawer) return;

    const setOpen = (open) => {
      header.classList.toggle("menu-open", open);
      toggleBtn.setAttribute("aria-expanded", String(open));
      const label = toggleBtn.querySelector(".menu-btn-label");
      if (label) label.textContent = open ? "Close" : "Menu";
      if (lenisInstance) {
        if (open) lenisInstance.stop();
        else lenisInstance.start();
      }
    };

    toggleBtn.addEventListener("click", () => {
      setOpen(!header.classList.contains("menu-open"));
    });

    if (backdrop) {
      backdrop.addEventListener("click", () => setOpen(false));
    }

    drawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && header.classList.contains("menu-open")) {
        setOpen(false);
      }
    });

    const preventBackgroundScroll = (e) => {
      if (!header.classList.contains("menu-open")) return;
      if (drawer.contains(e.target) && drawer.scrollHeight > drawer.clientHeight) return;
      e.preventDefault();
    };
    window.addEventListener("wheel", preventBackgroundScroll, { passive: false });
    window.addEventListener("touchmove", preventBackgroundScroll, { passive: false });
  }

  /* ==================== 2. HERO COVER, SLIDER & LIQUID WEBGL SHADER ==================== */
  function initHero() {
    const cover = document.getElementById("redCover");
    const heroSection = document.getElementById("hero");
    const slider = document.getElementById("canvasContainer");
    const slideContainer = document.getElementById("slideVariantContainer");
    const canvas = document.getElementById("heroCanvas");
    if (!slider || !canvas) return;

    let entranceTriggered = false;
    let entranceTimer = null;
    function triggerHeroEntrance() {
      if (entranceTriggered) return;
      entranceTriggered = true;
      if (entranceTimer) {
        clearTimeout(entranceTimer);
        entranceTimer = null;
      }

      if (cover) cover.classList.add("revealed");

      document.querySelectorAll(".char-anim").forEach((char, i) => {
        setTimeout(() => {
          char.classList.add("visible");
        }, i * 45);
      });

      const subtitle = document.querySelector(".hero-subtitle");
      if (subtitle) subtitle.classList.add("visible");

      const cta = document.querySelector(".framer-1nkgio4-container");
      if (cta) cta.classList.add("visible");
    }

    function scheduleHeroEntrance(delayMs) {
      if (entranceTriggered) return;
      if (entranceTimer) clearTimeout(entranceTimer);
      entranceTimer = setTimeout(triggerHeroEntrance, delayMs);
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        scheduleHeroEntrance(850);
      });
    } else {
      scheduleHeroEntrance(850);
    }
    window.addEventListener("load", () => scheduleHeroEntrance(80), { once: true });

    const CONFIG = {
      images: [
        "./assets/hero-car-1.jpg",
        "./assets/XNgoGrolNmVHtBrJCIIGRBAw4.jpg",
      ],
      distortionStrength: 0.018,
      hoverRadius: 0.19,
      decayTime: 2400,
      timeSpeed: 0.55,
      idleEnabled: false,
      slideInterval: 6000,
      hoverSlideDelay: 4000,
    };

    const isFileProtocol = window.location.protocol === "file:";
    const gl =
      canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true }) ||
      canvas.getContext("experimental-webgl");

    let currentSlideIndex = 0;
    let prevSlideIndex = 0;
    let isTransitioning = false;
    let transitionProgress = 1;
    let loadedImages = new Array(CONFIG.images.length).fill(null);
    let previousTexture = null;
    let currentTexture = null;
    let webglDisabled = !gl;
    let inlineFallbackPromise = null;
    let usingInlineBundle = false;

    slider.style.backgroundImage = `url(${CONFIG.images[0]})`;
    slider.style.backgroundSize = "cover";
    slider.style.backgroundPosition = "center";

    const dotButtons = Array.from(document.querySelectorAll("#heroSlideDots .hero-slide-dot"));

    function syncSlideUI(idx) {
      slider.style.backgroundImage = `url(${CONFIG.images[idx]})`;
      if (slideContainer) {
        slideContainer.classList.toggle("variant-slide-2", idx !== 0);
      }
      dotButtons.forEach((btn, i) => {
        const active = i === idx;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", String(active));
      });
    }

    const pointerZone = heroSection || slider;
    let heroInView = true;
    let hoverSlideTimer = null;
    let lastHoverClientX = null;
    let lastHoverClientY = null;

    function clearHoverSlide() {
      if (hoverSlideTimer) {
        clearTimeout(hoverSlideTimer);
        hoverSlideTimer = null;
      }
      lastHoverClientX = null;
      lastHoverClientY = null;
    }

    function scheduleHoverSlide(clientX, clientY, onSwitch) {
      if (lastHoverClientX === clientX && lastHoverClientY === clientY) return;
      lastHoverClientX = clientX;
      lastHoverClientY = clientY;
      if (hoverSlideTimer || document.hidden || CONFIG.images.length <= 1) return;
      hoverSlideTimer = setTimeout(() => {
        hoverSlideTimer = null;
        if (!document.hidden && heroInView) onSwitch();
      }, CONFIG.hoverSlideDelay);
    }

    function enableCssFallback() {
      scheduleHeroEntrance(120);
      if (webglDisabled && canvas.style.display === "none") return;
      webglDisabled = true;
      canvas.style.display = "none";
      slider.style.transition = "background-image 1s var(--ease-framer)";
      syncSlideUI(currentSlideIndex);
    }

    if (!gl) {
      enableCssFallback();
      const advanceFallbackSlide = () => {
        currentSlideIndex = (currentSlideIndex + 1) % CONFIG.images.length;
        syncSlideUI(currentSlideIndex);
      };
      dotButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.slideIndex);
          if (!Number.isFinite(idx)) return;
          clearHoverSlide();
          currentSlideIndex = ((idx % CONFIG.images.length) + CONFIG.images.length) % CONFIG.images.length;
          syncSlideUI(currentSlideIndex);
        });
      });
      pointerZone.addEventListener(
        "pointermove",
        (e) => scheduleHoverSlide(e.clientX, e.clientY, advanceFallbackSlide),
        { passive: true }
      );
      pointerZone.addEventListener(
        "touchmove",
        (e) => {
          if (e.touches.length > 0) {
            scheduleHoverSlide(e.touches[0].clientX, e.touches[0].clientY, advanceFallbackSlide);
          }
        },
        { passive: true }
      );
      pointerZone.addEventListener("pointerleave", clearHoverSlide);
      CONFIG.images.forEach((src) => {
        const preload = new Image();
        preload.src = src;
      });
      setInterval(() => {
        if (!document.hidden && CONFIG.images.length > 1) {
          advanceFallbackSlide();
        }
      }, CONFIG.slideInterval);
      return;
    }

    let offCanvas = document.createElement("canvas");
    let offCtx = offCanvas.getContext("2d");

    const vsSource = `
      attribute vec2 a_position;
      varying vec2 v_uv;
      void main() {
        v_uv = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `;

    const fsSource = `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      varying vec2 v_uv;

      uniform sampler2D u_currentTexture;
      uniform sampler2D u_previousTexture;
      uniform float u_crossfade;

      uniform float u_time;
      uniform vec4 u_wakes[12];
      uniform vec2 u_wakeVelocity[12];
      uniform int u_wakeCount;

      uniform vec2 u_pointer;
      uniform float u_pointerMix;

      uniform float u_distortionStrength;
      uniform float u_hoverRadius;
      uniform float u_decayTime;
      uniform vec2 u_aspect;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
      }

      vec2 toAspectSpace(vec2 v) { return v * u_aspect; }
      vec2 fromAspectSpace(vec2 v) { return v / max(u_aspect, vec2(0.0001)); }

      vec4 sampleTexture(sampler2D tex, vec2 uv) {
        return texture2D(tex, clamp(uv, 0.0, 1.0));
      }

      vec3 unpremultiply(vec4 c) {
        return c.a > 0.0001 ? c.rgb / c.a : vec3(0.0);
      }

      void main() {
        vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
        vec2 displacement = vec2(0.0);

        vec2 toPointerAspect = toAspectSpace(uv - u_pointer);
        float pointerDist = length(toPointerAspect) + 0.0001;
        float pointerRadius = u_hoverRadius * 1.5;
        float pointerFalloff = exp(-(pointerDist * pointerDist) / max(pointerRadius * pointerRadius, 0.00001));

        vec2 pointerDirAspect = toPointerAspect / pointerDist;
        vec2 pointerTangentAspect = vec2(-pointerDirAspect.y, pointerDirAspect.x);

        float n1 = noise(uv * 6.0 + vec2(u_time * 0.22, -u_time * 0.16));
        float n2 = noise(uv * 10.0 + vec2(-u_time * 0.17, u_time * 0.21));
        float idle = (n1 - 0.5) * 0.7 + (n2 - 0.5) * 0.4;

        vec2 pointerDispAspect = (
          pointerTangentAspect * (0.28 + idle * 0.12) -
          pointerDirAspect * 0.18
        ) * pointerFalloff * u_pointerMix;

        displacement += fromAspectSpace(pointerDispAspect);

        for (int i = 0; i < 12; i++) {
          if (i >= u_wakeCount) break;

          vec2 wakePos = u_wakes[i].xy;
          float born = u_wakes[i].z;
          float force = u_wakes[i].w;

          vec2 velocity = u_wakeVelocity[i];
          float speed = length(velocity);

          float age = max(u_time - born, 0.0);
          float life = clamp(age / max(u_decayTime / 1000.0, 0.0001), 0.0, 1.0);
          float fade = pow(max(1.0 - life, 0.0001), 1.65);

          vec2 toPixelAspect = toAspectSpace(uv - wakePos);
          float dist = length(toPixelAspect) + 0.0001;
          vec2 radialAspect = toPixelAspect / dist;
          vec2 tangentAspect = vec2(-radialAspect.y, radialAspect.x);

          vec2 velocityAspect = toAspectSpace(velocity);
          float velocityAspectLen = length(velocityAspect);
          vec2 velocityDirAspect = velocityAspectLen > 0.0001 ? velocityAspect / velocityAspectLen : vec2(0.0);

          float radius = u_hoverRadius * mix(1.15, 2.1, force);
          float falloff = exp(-(dist * dist) / max(radius * radius, 0.00001));

          float behind = max(0.0, dot(radialAspect, -velocityDirAspect));
          float ahead = max(0.0, dot(radialAspect, velocityDirAspect));

          vec2 dragAspect = velocityDirAspect * falloff * fade * behind * (0.30 + speed * 0.08);
          vec2 pullAspect = -radialAspect * falloff * fade * (0.22 + force * 0.25);
          vec2 swellAspect = radialAspect * falloff * fade * ahead * 0.07;
          vec2 swirlAspect = tangentAspect * falloff * fade * (0.32 + force * 0.18 + speed * 0.03);

          displacement += fromAspectSpace((dragAspect + swirlAspect + pullAspect + swellAspect) * force);
        }

        vec2 finalUV = uv + displacement * u_distortionStrength;

        vec4 currentColor = sampleTexture(u_currentTexture, finalUV);
        vec4 prevColor = sampleTexture(u_previousTexture, finalUV);
        vec4 finalColor = mix(prevColor, currentColor, u_crossfade);

        float alpha = finalColor.a;
        vec3 color = unpremultiply(finalColor);

        gl_FragColor = vec4(color * alpha, alpha);
      }
    `;

    function compileShader(type, source) {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compileShader(gl.VERTEX_SHADER, vsSource);
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) {
      enableCssFallback();
      return;
    }

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      enableCssFallback();
      return;
    }

    gl.useProgram(program);
    const quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const aPosition = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(aPosition);
    gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

    const uCurrentTexture = gl.getUniformLocation(program, "u_currentTexture");
    const uPreviousTexture = gl.getUniformLocation(program, "u_previousTexture");
    const uCrossfade = gl.getUniformLocation(program, "u_crossfade");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uWakes = gl.getUniformLocation(program, "u_wakes");
    const uWakeVelocity = gl.getUniformLocation(program, "u_wakeVelocity");
    const uWakeCount = gl.getUniformLocation(program, "u_wakeCount");
    const uPointer = gl.getUniformLocation(program, "u_pointer");
    const uPointerMix = gl.getUniformLocation(program, "u_pointerMix");
    const uDistortionStrength = gl.getUniformLocation(program, "u_distortionStrength");
    const uHoverRadius = gl.getUniformLocation(program, "u_hoverRadius");
    const uDecayTime = gl.getUniformLocation(program, "u_decayTime");
    const uAspect = gl.getUniformLocation(program, "u_aspect");

    function createEmptyTexture() {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return tex;
    }

    function updateTexture(tex, img) {
      if (!tex || !img || !offCanvas.width || !offCanvas.height || webglDisabled) return false;
      offCtx.clearRect(0, 0, offCanvas.width, offCanvas.height);

      const a = img.naturalWidth || img.width;
      const o = img.naturalHeight || img.height;
      if (a && o) {
        const s = Math.max(offCanvas.width / a, offCanvas.height / o);
        const nw = a * s;
        const nh = o * s;
        const x = (offCanvas.width - nw) * 0.5;
        const y = (offCanvas.height - nh) * 0.5;
        offCtx.drawImage(img, x, y, nw, nh);
      }

      try {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, offCanvas);
        return true;
      } catch (err) {
        offCanvas = document.createElement("canvas");
        offCtx = offCanvas.getContext("2d");
        offCanvas.width = canvas.width;
        offCanvas.height = canvas.height;
        if (!usingInlineBundle) {
          tryInlineWebGLFallback();
        } else {
          enableCssFallback();
        }
        return false;
      }
    }

    let wakes = [];
    let isPointerActive = false;
    let pointerPos = { x: 0.5, y: 0.5 };
    let smoothPointer = { x: 0.5, y: 0.5 };
    let lastPointer = null;
    let lastWakeDrop = null;
    let pointerVelocity = { vx: 0, vy: 0 };
    let pointerMix = 0;
    let lastMoveTime = performance.now() - 1600;
    const startTime = performance.now();
    let lastRenderTime = startTime;

    const idleState = {
      active: false,
      startTime: 0,
      ax1: 0.32, ax2: 0.08,
      ay1: 0.24, ay2: 0.06,
      fx1: 0.08, fx2: 0.16,
      fy1: 0.06, fy2: 0.13,
      px1: 0, px2: 1.0, py1: 2.0, py2: 3.0,
      last: null,
      lastWakeAt: 0,
    };

    function addWake(x, y, vx, vy, force) {
      const now = performance.now();
      wakes = wakes.filter((w) => now - w.t < CONFIG.decayTime);
      wakes.push({
        x,
        y,
        t: now,
        vx,
        vy,
        force: clamp(force, 0.14, 0.85),
      });
      if (wakes.length > 12) wakes.shift();
    }

    function handlePointer(clientX, clientY) {
      const rect = slider.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const x = clamp((clientX - rect.left) / rect.width, 0, 1);
      const y = clamp((clientY - rect.top) / rect.height, 0, 1);
      const now = performance.now();

      pointerPos.x = x;
      pointerPos.y = y;

      let vx = 0;
      let vy = 0;
      if (lastPointer) {
        const dt = Math.max((now - lastPointer.t) / 1000, 0.001);
        vx = (x - lastPointer.x) / dt;
        vy = (y - lastPointer.y) / dt;
      }

      pointerVelocity.vx = pointerVelocity.vx + (vx - pointerVelocity.vx) * 0.28;
      pointerVelocity.vy = pointerVelocity.vy + (vy - pointerVelocity.vy) * 0.28;

      const speed = Math.hypot(pointerVelocity.vx, pointerVelocity.vy);
      const force = clamp(0.18 + speed * 0.035, 0.18, 0.8);

      if (isPointerActive) {
        const movedEnough =
          !lastWakeDrop ||
          Math.hypot(x - lastWakeDrop.x, y - lastWakeDrop.y) >= 0.014 ||
          now - lastWakeDrop.t >= 28;
        if (movedEnough) {
          addWake(x, y, pointerVelocity.vx, pointerVelocity.vy, force);
          lastWakeDrop = { x, y, t: now };
        }
      }

      lastPointer = { x, y, t: now };
      lastMoveTime = now;
      idleState.active = false;
    }

    let rafPending = false;
    function scheduleRender() {
      if (webglDisabled || !heroInView || document.hidden || rafPending) return;
      rafPending = true;
      requestAnimationFrame(render);
    }

    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      enableCssFallback();
    });

    function resize() {
      const rect = slider.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.round(rect.width * dpr);
      const height = Math.round(rect.height * dpr);
      if (width <= 0 || height <= 0) return;

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        offCanvas.width = width;
        offCanvas.height = height;
        gl.viewport(0, 0, width, height);

        if (loadedImages[currentSlideIndex]) {
          if (!currentTexture) currentTexture = createEmptyTexture();
          updateTexture(currentTexture, loadedImages[currentSlideIndex]);
        }
        if (loadedImages[prevSlideIndex]) {
          if (!previousTexture) previousTexture = createEmptyTexture();
          updateTexture(previousTexture, loadedImages[prevSlideIndex]);
        }
      }
    }

    function goToSlide(index) {
      const targetIdx = ((index % CONFIG.images.length) + CONFIG.images.length) % CONFIG.images.length;
      if (targetIdx === currentSlideIndex) return;
      if (webglDisabled) {
        currentSlideIndex = targetIdx;
        syncSlideUI(currentSlideIndex);
        return;
      }
      if (!loadedImages[targetIdx]) return;

      prevSlideIndex = currentSlideIndex;
      currentSlideIndex = targetIdx;
      syncSlideUI(currentSlideIndex);

      if (!previousTexture) previousTexture = createEmptyTexture();
      if (!currentTexture) currentTexture = createEmptyTexture();
      if (loadedImages[prevSlideIndex]) {
        updateTexture(previousTexture, loadedImages[prevSlideIndex]);
      }
      updateTexture(currentTexture, loadedImages[currentSlideIndex]);

      transitionProgress = 0;
      isTransitioning = true;
      scheduleRender();
    }

    function render() {
      rafPending = false;
      if (webglDisabled || !heroInView || document.hidden) return;
      scheduleRender();
      if (!currentTexture || canvas.width <= 0 || canvas.height <= 0) return;

      const now = performance.now();
      const frameDt = clamp((now - lastRenderTime) / 1000, 0.001, 0.05);
      lastRenderTime = now;
      const elapsedTime = ((now - startTime) / 1000) * CONFIG.timeSpeed;

      if (isTransitioning) {
        transitionProgress += frameDt;
        if (transitionProgress >= 1) {
          transitionProgress = 1;
          isTransitioning = false;
        }
      }

      if (CONFIG.idleEnabled && !isPointerActive && now - lastMoveTime > 900) {
        if (!idleState.active) {
          idleState.active = true;
          idleState.startTime = now;
          idleState.last = null;
        }

        const tSec = (now - idleState.startTime) / 1000;
        const fadeIn = Math.min(1, tSec / 1.4);
        const ix =
          0.5 +
          (idleState.ax1 * Math.sin(tSec * idleState.fx1 * Math.PI * 2 + idleState.px1) +
            idleState.ax2 * Math.sin(tSec * idleState.fx2 * Math.PI * 2 + idleState.px2)) *
            fadeIn;
        const iy =
          0.5 +
          (idleState.ay1 * Math.sin(tSec * idleState.fy1 * Math.PI * 2 + idleState.py1) +
            idleState.ay2 * Math.sin(tSec * idleState.fy2 * Math.PI * 2 + idleState.py2)) *
            fadeIn;

        pointerPos.x = ix;
        pointerPos.y = iy;

        if (idleState.last && (!idleState.lastWakeAt || now - idleState.lastWakeAt >= 120)) {
          const dt = Math.max((now - idleState.last.t) / 1000, 0.001);
          const vx = (ix - idleState.last.x) / dt;
          const vy = (iy - idleState.last.y) / dt;
          addWake(ix, iy, vx, vy, 0.2);
          idleState.lastWakeAt = now;
          idleState.last = { x: ix, y: iy, t: now };
        } else if (!idleState.last) {
          idleState.last = { x: ix, y: iy, t: now };
        }
      }

      const pointerLerp = 1 - Math.exp(-6.5 * frameDt);
      const mixLerp = 1 - Math.exp(-6.5 * frameDt);
      smoothPointer.x += (pointerPos.x - smoothPointer.x) * pointerLerp;
      smoothPointer.y += (pointerPos.y - smoothPointer.y) * pointerLerp;

      const targetMix = isPointerActive || idleState.active ? 1.0 : 0.0;
      pointerMix += (targetMix - pointerMix) * mixLerp;

      wakes = wakes.filter((w) => now - w.t < CONFIG.decayTime);

      const wakeArray = new Float32Array(48);
      const velArray = new Float32Array(24);
      const recentWakes = wakes.slice(-12);

      for (let i = 0; i < recentWakes.length; i++) {
        const w = recentWakes[i];
        wakeArray[i * 4 + 0] = w.x;
        wakeArray[i * 4 + 1] = w.y;
        wakeArray[i * 4 + 2] = ((w.t - startTime) / 1000) * CONFIG.timeSpeed;
        wakeArray[i * 4 + 3] = w.force;
        velArray[i * 2 + 0] = w.vx;
        velArray[i * 2 + 1] = -w.vy;
      }

      const aspectH = canvas.width / Math.min(canvas.width, canvas.height);
      const aspectV = canvas.height / Math.min(canvas.width, canvas.height);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, currentTexture);
      gl.uniform1i(uCurrentTexture, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, previousTexture || currentTexture);
      gl.uniform1i(uPreviousTexture, 1);

      const easedCrossfade = transitionProgress * transitionProgress * (3 - 2 * transitionProgress);
      gl.uniform1f(uCrossfade, easedCrossfade);
      gl.uniform1f(uTime, elapsedTime);
      gl.uniform4fv(uWakes, wakeArray);
      gl.uniform2fv(uWakeVelocity, velArray);
      gl.uniform1i(uWakeCount, recentWakes.length);
      gl.uniform2f(uPointer, smoothPointer.x, smoothPointer.y);
      gl.uniform1f(uPointerMix, pointerMix);
      gl.uniform1f(uDistortionStrength, CONFIG.distortionStrength);
      gl.uniform1f(uHoverRadius, CONFIG.hoverRadius);
      gl.uniform1f(uDecayTime, CONFIG.decayTime);
      gl.uniform2f(uAspect, aspectH, aspectV);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND);
    }

    function advanceWebGLSlide() {
      if (webglDisabled || loadedImages.filter(Boolean).length > 1) {
        goToSlide((currentSlideIndex + 1) % CONFIG.images.length);
      }
    }

    dotButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.slideIndex);
        if (!Number.isFinite(idx)) return;
        clearHoverSlide();
        goToSlide(idx);
      });
    });

    pointerZone.addEventListener("pointerenter", (e) => {
      isPointerActive = true;
      handlePointer(e.clientX, e.clientY);
      if (pointerMix < 0.05) {
        smoothPointer.x = pointerPos.x;
        smoothPointer.y = pointerPos.y;
      }
      addWake(pointerPos.x, pointerPos.y, 0, 0, 0.35);
      lastWakeDrop = { x: pointerPos.x, y: pointerPos.y, t: performance.now() };
    });
    pointerZone.addEventListener(
      "pointermove",
      (e) => {
        isPointerActive = true;
        handlePointer(e.clientX, e.clientY);
        scheduleHoverSlide(e.clientX, e.clientY, advanceWebGLSlide);
      },
      { passive: true }
    );
    pointerZone.addEventListener(
      "pointerdown",
      (e) => {
        isPointerActive = true;
        handlePointer(e.clientX, e.clientY);
        addWake(pointerPos.x, pointerPos.y, pointerVelocity.vx, pointerVelocity.vy, 0.55);
        lastWakeDrop = { x: pointerPos.x, y: pointerPos.y, t: performance.now() };
      },
      { passive: true }
    );
    pointerZone.addEventListener("pointerleave", () => {
      isPointerActive = false;
      lastPointer = null;
      lastWakeDrop = null;
      clearHoverSlide();
    });
    pointerZone.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches.length > 0) {
          isPointerActive = true;
          handlePointer(e.touches[0].clientX, e.touches[0].clientY);
          scheduleHoverSlide(e.touches[0].clientX, e.touches[0].clientY, advanceWebGLSlide);
        }
      },
      { passive: true }
    );

    setInterval(() => {
      if (heroInView && !document.hidden && !hoverSlideTimer && (webglDisabled || loadedImages.filter(Boolean).length > 1)) {
        goToSlide((currentSlideIndex + 1) % CONFIG.images.length);
      }
    }, CONFIG.slideInterval);

    if ("IntersectionObserver" in window) {
      const heroVisObs = new IntersectionObserver(
        (entries) => {
          heroInView = entries[0].isIntersecting;
          if (heroInView) scheduleRender();
        },
        { rootMargin: "120px 0px" }
      );
      heroVisObs.observe(heroSection || slider);
    }

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && heroInView) scheduleRender();
    });

    window.addEventListener("resize", resize);
    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(() => resize());
      ro.observe(slider);
    }

    function loadInlineHeroBundle() {
      if (Array.isArray(window.__HERO_IMAGE_DATA__) && window.__HERO_IMAGE_DATA__.length > 0) {
        return Promise.resolve(window.__HERO_IMAGE_DATA__);
      }
      if (inlineFallbackPromise) return inlineFallbackPromise;
      inlineFallbackPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "./assets/hero-images.js";
        script.onload = () => {
          if (Array.isArray(window.__HERO_IMAGE_DATA__) && window.__HERO_IMAGE_DATA__.length > 0) {
            resolve(window.__HERO_IMAGE_DATA__);
          } else {
            reject(new Error("Hero image data missing"));
          }
        };
        script.onerror = () => reject(new Error("Failed to load hero-images.js"));
        document.head.appendChild(script);
      });
      return inlineFallbackPromise;
    }

    function tryInlineWebGLFallback() {
      if (usingInlineBundle) {
        enableCssFallback();
        return;
      }
      usingInlineBundle = true;
      loadInlineHeroBundle()
        .then((dataUrls) => {
          loadHeroSources(dataUrls, false);
        })
        .catch(() => {
          enableCssFallback();
        });
    }

    function loadHeroSources(sources, allowBundleFallback) {
      let failed = false;
      sources.forEach((src, idx) => {
        const img = new Image();
        img.onload = () => {
          if (webglDisabled || failed) return;
          loadedImages[idx] = img;
          resize();
          if (idx === currentSlideIndex) {
            if (!currentTexture) currentTexture = createEmptyTexture();
            updateTexture(currentTexture, img);
            transitionProgress = 1;
            scheduleRender();
            scheduleHeroEntrance(80);
          } else if (idx === (currentSlideIndex + 1) % sources.length) {
            if (!previousTexture) previousTexture = createEmptyTexture();
            updateTexture(previousTexture, img);
          }
        };
        img.onerror = () => {
          if (failed) return;
          failed = true;
          if (allowBundleFallback) {
            tryInlineWebGLFallback();
          } else {
            enableCssFallback();
          }
        };
        img.src = src;
      });
    }

    if (isFileProtocol) {
      tryInlineWebGLFallback();
    } else {
      loadHeroSources(CONFIG.images, true);
    }
  }

  function splitIntoWordSpans(el, spanClass, onSpan) {
    const nodes = Array.from(el.childNodes);
    if (nodes.length === 0) return [];
    el.textContent = "";
    const spans = [];
    let wordIdx = 0;

    nodes.forEach((node) => {
      if (node.nodeType === Node.ELEMENT_NODE && node.tagName === "BR") {
        el.appendChild(node.cloneNode(false));
        return;
      }
      const words = node.textContent.trim().split(/\s+/).filter(Boolean);
      if (words.length === 0) return;

      // Preserve word spacing if a responsive <br> is hidden via CSS
      if (el.lastChild && el.lastChild.nodeType === Node.ELEMENT_NODE && el.lastChild.tagName === "BR") {
        el.appendChild(document.createTextNode(" "));
      }

      words.forEach((word, i) => {
        const span = document.createElement("span");
        span.className = spanClass;
        span.textContent = word;
        if (onSpan) onSpan(span, wordIdx);
        wordIdx++;
        spans.push(span);
        el.appendChild(span);
        if (i < words.length - 1) {
          el.appendChild(document.createTextNode(" "));
        }
      });
    });

    return spans;
  }

  /* ==================== 3. SCROLL REVEALS & WORD BLUR ==================== */
  function initReveals() {
    // Prepare scroll-scrubbed word color reveal (light gray -> dark black on scroll)
    const scrollWordBlocks = [];
    document.querySelectorAll("[data-scroll-words]").forEach((el) => {
      const spans = splitIntoWordSpans(el, "scroll-word");
      if (spans.length === 0) return;
      scrollWordBlocks.push({ el, spans, current: 0, target: 0 });
    });

    const hasGsapST = typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined";

    if (scrollWordBlocks.length > 0) {
      if (hasGsapST) {
        scrollWordBlocks.forEach((block) => {
          gsap.fromTo(
            block.spans,
            { color: "rgba(11, 17, 23, 0.22)" },
            {
              color: "rgba(11, 17, 23, 1)",
              duration: 0.14,
              stagger: 0.12,
              ease: "none",
              scrollTrigger: {
                trigger: block.el,
                start: "top 95%",
                end: "top 14%",
                scrub: 1.35,
              },
            }
          );
        });
      } else {
        let animRunning = false;

        const computeTargets = () => {
          const vh = window.innerHeight || 800;
          const startY = vh * 0.96;
          const endY = vh * 0.12;

          scrollWordBlocks.forEach((block) => {
            const rect = block.el.getBoundingClientRect();
            const rawProgress = (startY - rect.top) / Math.max(1, startY - endY);
            block.target = clamp(rawProgress, 0, 1);
          });
        };

        const renderScrollWords = () => {
          let needsNextFrame = false;

          scrollWordBlocks.forEach((block) => {
            const diff = block.target - block.current;
            if (Math.abs(diff) > 0.0005) {
              block.current += diff * 0.055;
              needsNextFrame = true;
            } else {
              block.current = block.target;
            }

            const progress = block.current;
            const total = block.spans.length;
            const step = 1 / total;
            const windowSize = step * 0.9;

            for (let i = 0; i < total; i++) {
              const wordStart = i * step * (1 - windowSize / (total * step));
              const wordEnd = wordStart + windowSize;
              const wp = clamp((progress - wordStart) / Math.max(0.001, wordEnd - wordStart), 0, 1);
              const alphaStr = (0.22 + 0.78 * wp).toFixed(3);
              if (block.spans[i]._lastAlpha !== alphaStr) {
                block.spans[i]._lastAlpha = alphaStr;
                block.spans[i].style.color = `rgba(11, 17, 23, ${alphaStr})`;
              }
            }
          });

          if (needsNextFrame) {
            requestAnimationFrame(renderScrollWords);
          } else {
            animRunning = false;
          }
        };

        const onScroll = () => {
          computeTargets();
          if (!animRunning) {
            animRunning = true;
            requestAnimationFrame(renderScrollWords);
          }
        };

        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll, { passive: true });
        computeTargets();
        scrollWordBlocks.forEach((b) => { b.current = b.target; });
        renderScrollWords();
      }
    }

    // Prepare word-by-word blur elements (preserving explicit <br> line breaks)
    document.querySelectorAll("[data-blur-words]").forEach((el) => {
      splitIntoWordSpans(el, "blur-word", (span, idx) => {
        span.style.transitionDelay = `${Math.min(idx * 35, 520)}ms`;
      });
    });

    const syncEyebrowOffsets = () => {
      document.querySelectorAll("[data-eyebrow]").forEach((badge) => {
        if (badge.classList.contains("is-visible")) return;
        const textEl = badge.querySelector(".eyebrow-text");
        const icons = Array.from(badge.querySelectorAll(".star-icon"));
        if (!textEl || icons.length === 0) return;

        const textWidth = textEl.getBoundingClientRect().width || textEl.offsetWidth;
        if (icons.length >= 2) {
          const shift = Math.round(textWidth / 2 + 8);
          const leftIcon = badge.querySelector(".star-left") || icons[0];
          const rightIcon = badge.querySelector(".star-right") || icons[1];
          leftIcon.style.setProperty("--eyebrow-x", `${shift}px`);
          rightIcon.style.setProperty("--eyebrow-x", `${-shift}px`);
        } else {
          const shift = Math.round(textWidth / 2 + 6);
          icons[0].style.setProperty("--eyebrow-x", `${-shift}px`);
        }
      });
    };

    syncEyebrowOffsets();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncEyebrowOffsets);
    }

    const revealTarget = (target) => {
      if (target.hasAttribute("data-blur-words")) {
        target.querySelectorAll(".blur-word").forEach((w) => w.classList.add("is-visible"));
      } else {
        target.classList.add("is-visible");
      }
    };

    const revealEls = document.querySelectorAll("[data-blur-words], [data-eyebrow], .reveal-up");
    if (hasGsapST) {
      revealEls.forEach((el) => {
        ScrollTrigger.create({
          trigger: el,
          start: el.hasAttribute("data-eyebrow") ? "top 82%" : "top 88%",
          once: true,
          onEnter: () => revealTarget(el),
        });
      });
    } else {
      const revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            revealTarget(entry.target);
            revealObserver.unobserve(entry.target);
          });
        },
        { threshold: 0.15 }
      );
      revealEls.forEach((el) => revealObserver.observe(el));
    }

    // Benefit section sticky pin + side cards scroll-scrubbed slide-in
    const benefitRow = document.getElementById("benefitStickyRow");
    const benefitTrigger = document.getElementById("benefitTrigger");
    const benefitLeft = benefitRow ? benefitRow.querySelector(".benefit-img-left") : null;
    const benefitRight = benefitRow ? benefitRow.querySelector(".benefit-img-right") : null;
    if (benefitRow && benefitLeft && benefitRight) {
      if (hasGsapST && benefitTrigger) {
        const mmBenefit = gsap.matchMedia();
        mmBenefit.add("(min-width: 1200px)", () => {
          const benefitTl = gsap.timeline({
            scrollTrigger: {
              trigger: benefitTrigger,
              start: () => {
                const stickyTop = parseFloat(getComputedStyle(benefitRow).top) || 180;
                const gap = parseFloat(getComputedStyle(benefitRow.parentElement).rowGap) || 88;
                return `top ${Math.round(stickyTop + benefitRow.offsetHeight + gap)}px`;
              },
              end: () => {
                const stickyTop = parseFloat(getComputedStyle(benefitRow).top) || 180;
                return `bottom ${Math.round(stickyTop + benefitRow.offsetHeight)}px`;
              },
              scrub: 0.55,
              invalidateOnRefresh: true,
            },
          });

          benefitTl
            .fromTo(
              benefitLeft,
              { x: -460, opacity: 0 },
              { x: 0, opacity: 1, duration: 0.78, ease: "power2.out" },
              0
            )
            .fromTo(
              benefitRight,
              { x: 460, opacity: 0 },
              { x: 0, opacity: 1, duration: 0.78, ease: "power2.out" },
              0
            )
            .to({}, { duration: 0.22 });

          return () => {
            gsap.set([benefitLeft, benefitRight], { clearProps: "transform,opacity" });
          };
        });
      } else {
        benefitRow.classList.add("is-fallback");
        const benefitObs = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                benefitRow.classList.add("is-revealed");
                benefitObs.unobserve(benefitRow);
              }
            });
          },
          { threshold: 0.1 }
        );
        benefitObs.observe(benefitRow);
      }
    }

    // Testimonial sticky scroll-scrubbed card reveals (one-by-one as user scrolls)
    const testimonialGrid = document.querySelector(".testimonial-grid");
    const spacersEl = document.querySelector(".testimonial-scroll-spacers");
    const reviewCards = ["reviewCard2", "reviewCard3", "reviewCard4"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if (testimonialGrid && reviewCards.length) {
      if (hasGsapST && spacersEl) {
        const mm = gsap.matchMedia();
        mm.add("(min-width: 1200px)", () => {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: spacersEl,
              start: () => {
                const stickyTop = parseFloat(getComputedStyle(testimonialGrid).top) || 160;
                return `top ${Math.round(stickyTop + testimonialGrid.offsetHeight + 88)}px`;
              },
              end: () => {
                const stickyTop = parseFloat(getComputedStyle(testimonialGrid).top) || 160;
                return `bottom ${Math.round(stickyTop + testimonialGrid.offsetHeight)}px`;
              },
              scrub: 0.55,
              invalidateOnRefresh: true,
            },
          });

          reviewCards.forEach((cardEl, idx) => {
            tl.fromTo(
              cardEl,
              { y: 360, scale: 0.84, opacity: 0 },
              { y: 0, scale: 1, opacity: 1, duration: 1, ease: "power2.out" },
              idx === 0 ? 0 : ">-0.15"
            );
          });

          tl.to({}, { duration: 0.55 });

          return () => {
            gsap.set(reviewCards, { clearProps: "transform,opacity" });
          };
        });
      } else {
        reviewCards.forEach((cardEl) => cardEl.classList.add("is-fallback"));
        const revealReviews = () => {
          reviewCards.forEach((cardEl, idx) => {
            cardEl.style.transitionDelay = `${idx * 120}ms`;
            cardEl.classList.add("is-visible");
          });
        };

        const obs = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                revealReviews();
                obs.unobserve(testimonialGrid);
              }
            });
          },
          { threshold: 0.15 }
        );
        obs.observe(testimonialGrid);
      }
    }

    // Team Row 2 horizontal scroll-scrubbed shift (left -> right -> back to left)
    const teamRow2 = document.getElementById("teamRow2");
    const teamRowsContainer = teamRow2 ? teamRow2.closest(".team-rows") : null;
    if (hasGsapST && teamRow2 && teamRowsContainer) {
      const mmTeam = gsap.matchMedia();
      mmTeam.add("(min-width: 1200px)", () => {
        const getShift = () => Math.max(0, teamRowsContainer.clientWidth - teamRow2.offsetWidth);
        const teamTl = gsap.timeline({
          scrollTrigger: {
            trigger: teamRow2.parentElement,
            start: "top 90%",
            end: "top 35%",
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });

        teamTl.fromTo(
          teamRow2,
          { x: 0 },
          { x: getShift, ease: "power1.out" }
        );

        return () => {
          gsap.set(teamRow2, { clearProps: "transform" });
        };
      });
    }
  }

  /* ==================== 4. SERVICES ACCORDION ==================== */
  function initServicesAccordion() {
    const container = document.getElementById("servicesAccordion");
    if (!container) return;
    const items = Array.from(container.querySelectorAll(".service-item"));

    items.forEach((item) => {
      item.addEventListener("click", (e) => {
        if (e.target.closest("a.pill-btn")) return;
        const alreadyOpen = item.classList.contains("is-open");
        items.forEach((other) => {
          other.classList.remove("is-open");
          const otherVid = other.querySelector("video");
          if (otherVid && !otherVid.paused) otherVid.pause();
        });
        if (!alreadyOpen) {
          item.classList.add("is-open");
          const vid = item.querySelector("video");
          if (vid && vid.paused) vid.play().catch(() => {});
        }
        if (typeof ScrollTrigger !== "undefined") {
          setTimeout(() => ScrollTrigger.refresh(), 460);
        }
      });
    });
  }

  /* ==================== 4B. MEDIA / VIDEO PERFORMANCE ==================== */
  function initMediaPerformance() {
    document.querySelectorAll("img:not([decoding])").forEach((img) => {
      img.decoding = "async";
    });

    const videos = Array.from(document.querySelectorAll("video"));
    if (videos.length === 0) return;

    const canPlayVideo = (vid) => {
      const serviceItem = vid.closest(".service-item");
      return !serviceItem || serviceItem.classList.contains("is-open");
    };

    if ("IntersectionObserver" in window) {
      const videoObs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const vid = entry.target;
            if (entry.isIntersecting && canPlayVideo(vid)) {
              if (vid.paused) vid.play().catch(() => {});
            } else if (!vid.paused) {
              vid.pause();
            }
          });
        },
        { rootMargin: "200px 0px" }
      );
      videos.forEach((vid) => {
        if (!canPlayVideo(vid)) vid.pause();
        videoObs.observe(vid);
      });
    }
  }

  /* ==================== 5. FAQ ACCORDION ==================== */
  function initFaqAccordion() {
    const container = document.getElementById("faqAccordion");
    if (!container) return;
    const items = Array.from(container.querySelectorAll(".faq-item"));

    items.forEach((item) => {
      item.addEventListener("click", () => {
        const alreadyOpen = item.classList.contains("is-open");
        items.forEach((other) => other.classList.remove("is-open"));
        if (!alreadyOpen) {
          item.classList.add("is-open");
        }
        if (typeof ScrollTrigger !== "undefined") {
          setTimeout(() => ScrollTrigger.refresh(), 420);
        }
      });
    });
  }

  /* ==================== 6. BEFORE & AFTER SLIDER ==================== */
  function initBeforeAfterSlider() {
    const box = document.getElementById("baSlider");
    const clip = document.getElementById("baOverlayClip");
    const divider = document.getElementById("baDividerLine");
    const range = document.getElementById("baRange");
    if (!box || !clip || !divider || !range) return;

    let returnTimer = null;
    let isDragging = false;

    function clearReturnTimer() {
      if (returnTimer) {
        clearTimeout(returnTimer);
        returnTimer = null;
      }
    }

    function applyPos(val, animate) {
      const pct = clamp(Number(val), 0, 100);
      if (animate) {
        clip.style.transition = "clip-path 0.55s cubic-bezier(0.22, 1, 0.36, 1)";
        divider.style.transition = "left 0.55s cubic-bezier(0.22, 1, 0.36, 1)";
      } else {
        clip.style.transition = "";
        divider.style.transition = "";
      }
      clip.style.clipPath = `inset(0px 0px 0px ${pct}%)`;
      divider.style.left = `${pct}%`;
      range.value = String(pct);
    }

    function returnToCenter(delayMs) {
      isDragging = false;
      clearReturnTimer();
      if (delayMs > 0) {
        returnTimer = setTimeout(() => {
          returnTimer = null;
          applyPos(50, true);
        }, delayMs);
      } else {
        applyPos(50, true);
      }
    }

    range.addEventListener("pointerdown", () => {
      isDragging = true;
      clearReturnTimer();
    });

    range.addEventListener("input", (e) => {
      clearReturnTimer();
      applyPos(e.target.value, false);
    });

    range.addEventListener("change", () => returnToCenter(0));
    range.addEventListener("pointerup", () => returnToCenter(0));
    range.addEventListener("touchend", () => returnToCenter(0));
    range.addEventListener("pointercancel", () => returnToCenter(0));
    window.addEventListener("pointerup", () => {
      if (isDragging) returnToCenter(0);
    });

    box.querySelectorAll("[data-ba-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        clearReturnTimer();
        applyPos(btn.dataset.baJump, true);
        returnToCenter(800);
      });
    });

    applyPos(50, false);
  }

  /* ==================== 7. BOOKING & CONTACT FORMS ==================== */
  function initCustomSelects() {
    const selects = Array.from(document.querySelectorAll("select.form-input"));
    if (!selects.length) return;

    const instances = [];
    const closeAll = (except = null) => {
      instances.forEach((inst) => {
        if (inst !== except) inst.setOpen(false);
      });
    };

    selects.forEach((select) => {
      if (select.dataset.customized === "true") return;
      select.dataset.customized = "true";

      const field = select.closest(".form-field");
      const wrapper = document.createElement("div");
      wrapper.className = "custom-select";

      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "custom-select-trigger";
      trigger.setAttribute("aria-haspopup", "listbox");
      trigger.setAttribute("aria-expanded", "false");

      const valueSpan = document.createElement("span");
      valueSpan.className = "custom-select-value";

      const arrowSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      arrowSvg.setAttribute("class", "custom-select-arrow");
      arrowSvg.setAttribute("viewBox", "0 0 20 20");
      arrowSvg.setAttribute("fill", "none");
      arrowSvg.setAttribute("aria-hidden", "true");
      arrowSvg.innerHTML =
        '<path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';

      trigger.append(valueSpan, arrowSvg);

      const menu = document.createElement("div");
      menu.className = "custom-select-menu";
      menu.setAttribute("role", "listbox");

      const optionButtons = [];
      Array.from(select.options).forEach((opt) => {
        if (opt.disabled && opt.value === "") return;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "custom-select-option";
        btn.setAttribute("role", "option");
        btn.dataset.value = opt.value;

        const textSpan = document.createElement("span");
        textSpan.textContent = opt.textContent;

        const checkSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        checkSvg.setAttribute("class", "custom-select-check");
        checkSvg.setAttribute("viewBox", "0 0 16 16");
        checkSvg.setAttribute("fill", "none");
        checkSvg.setAttribute("aria-hidden", "true");
        checkSvg.innerHTML =
          '<path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';

        btn.append(textSpan, checkSvg);
        menu.appendChild(btn);
        optionButtons.push(btn);
      });

      const syncUI = () => {
        const selectedOpt = select.options[select.selectedIndex];
        const hasValue = Boolean(select.value);
        const placeholderOpt = Array.from(select.options).find((o) => o.value === "");
        valueSpan.textContent = hasValue && selectedOpt
          ? selectedOpt.textContent
          : (placeholderOpt ? placeholderOpt.textContent : "Select…");
        wrapper.classList.toggle("is-placeholder", !hasValue);

        optionButtons.forEach((btn) => {
          const isSelected = hasValue && btn.dataset.value === select.value;
          btn.classList.toggle("is-selected", isSelected);
          btn.setAttribute("aria-selected", String(isSelected));
        });
      };

      const setOpen = (open) => {
        wrapper.classList.toggle("is-open", open);
        if (field) field.classList.toggle("is-select-open", open);
        trigger.setAttribute("aria-expanded", String(open));
      };

      const inst = { wrapper, setOpen };
      instances.push(inst);

      select.parentNode.insertBefore(wrapper, select);
      select.classList.remove("form-input");
      select.classList.add("custom-select-native");
      select.tabIndex = -1;
      wrapper.append(select, trigger, menu);

      syncUI();

      trigger.addEventListener("click", () => {
        const willOpen = !wrapper.classList.contains("is-open");
        closeAll(willOpen ? inst : null);
        setOpen(willOpen);
      });

      trigger.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          closeAll(inst);
          setOpen(true);
          const selectedIdx = optionButtons.findIndex((b) => b.classList.contains("is-selected"));
          const targetIdx = selectedIdx >= 0 ? selectedIdx : (e.key === "ArrowDown" ? 0 : optionButtons.length - 1);
          if (optionButtons[targetIdx]) optionButtons[targetIdx].focus();
        }
      });

      optionButtons.forEach((btn, idx) => {
        btn.addEventListener("click", () => {
          select.value = btn.dataset.value || "";
          select.dispatchEvent(new Event("change", { bubbles: true }));
          syncUI();
          setOpen(false);
          trigger.focus();
        });

        btn.addEventListener("keydown", (e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            optionButtons[(idx + 1) % optionButtons.length].focus();
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            optionButtons[(idx - 1 + optionButtons.length) % optionButtons.length].focus();
          } else if (e.key === "Escape") {
            e.preventDefault();
            setOpen(false);
            trigger.focus();
          }
        });
      });

      select.addEventListener("change", syncUI);
      select.addEventListener("focus", () => wrapper.classList.add("is-focused"));
      select.addEventListener("blur", () => wrapper.classList.remove("is-focused"));

      if (select.id) {
        const label = document.querySelector(`label[for="${CSS.escape(select.id)}"]`);
        if (label) {
          label.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            const willOpen = !wrapper.classList.contains("is-open");
            closeAll(willOpen ? inst : null);
            trigger.focus();
            setOpen(willOpen);
          });
        }
      }

      const form = select.closest("form");
      if (form) {
        form.addEventListener("reset", () => {
          requestAnimationFrame(syncUI);
        });
      }
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".custom-select")) {
        closeAll();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAll();
    });
  }

  function initForms() {
    const bindForm = (formId, feedbackId, successText) => {
      const form = document.getElementById(formId);
      const feedback = document.getElementById(feedbackId);
      if (!form || !feedback) return;

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!form.checkValidity()) {
          form.reportValidity();
          return;
        }
        const nameInput = form.querySelector('[name="Name"]');
        const name = nameInput ? nameInput.value.trim() : "";
        feedback.textContent = name
          ? `Thank you, ${name}! ${successText}`
          : successText;
        feedback.classList.add("is-visible");
        form.reset();
      });
    };

    bindForm(
      "homeBookingForm",
      "homeBookingFeedback",
      "Your auto wash booking request has been received. We will confirm shortly."
    );
    bindForm(
      "contactPageForm",
      "contactPageFeedback",
      "Your message has been received. Our team will get back to you shortly."
    );
  }

  document.addEventListener("DOMContentLoaded", () => {
    initSmoothScroll();
    initHeaderMenu();
    initHero();
    initReveals();
    initServicesAccordion();
    initMediaPerformance();
    initFaqAccordion();
    initBeforeAfterSlider();
    initCustomSelects();
    initForms();
  });
})();
