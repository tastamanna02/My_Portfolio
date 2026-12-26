/**
 * ═══════════════════════════════════════════════════════════════
 *  script.js  —  Neural OS Portfolio
 *  Author: Farjana Tasnim Tamanna
 *
 *  Sections:
 *    1.  Constants & State
 *    2.  Utility Helpers
 *    3.  Loading Screen Logic
 *    4.  Three.js Scene Setup (Hero Background)
 *    5.  Three.js Animation Loop
 *    6.  Three.js Window Resize Handler
 *    7.  Three.js Visibility-Change Optimization
 *    8.  Custom Animated Cursor
 *    9.  Navbar Scroll Behavior & Active Link Tracking
 *   10.  Mobile Hamburger Menu
 *   11.  Smooth-Scroll for Nav Links & CTA Buttons
 *   12.  AOS (Animate On Scroll) Initialization
 *   13.  Skill Card 3D Tilt Effect
 *   14.  Profile Image 3D Tilt Effect
 *   15.  Project Card Depth-Parallax Effect
 *   16.  Skill Progress Bar Animation (IntersectionObserver)
 *   17.  Contact Form Submission (Formspree)
 *   18.  Footer Year Auto-Update
 *   19.  Bootstrap — Calls everything in the right order
 * ═══════════════════════════════════════════════════════════════
 */

'use strict';

/* ═══════════════════════════════════════════════════════════════
   1. CONSTANTS & STATE
═══════════════════════════════════════════════════════════════ */
const STATE = {
  mouse: { x: 0, y: 0 },          // Normalised mouse (-1 to 1)
  mousePx: { x: 0, y: 0 },        // Pixel mouse position
  isTabVisible: true,              // Tab visibility for perf throttle
  threeReady: false,               // Three.js scene fully initialised
  loadProgress: 0,                 // Loader progress 0–100
  isTouchDevice: false,            // Set on init
};

// Throttle timer refs
let _navRafId = null;
let _threeRafId = null;

/* ═══════════════════════════════════════════════════════════════
   2. UTILITY HELPERS
═══════════════════════════════════════════════════════════════ */

/**
 * Linearly interpolate between a and b by t.
 * @param {number} a
 * @param {number} b
 * @param {number} t  0–1
 */
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Map a value from one range to another.
 */
const mapRange = (value, inMin, inMax, outMin, outMax) =>
  outMin + ((value - inMin) / (inMax - inMin)) * (outMax - outMin);

/**
 * Clamp a value between min and max.
 */
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Debounce a function.
 */
const debounce = (fn, delay) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};

/* ═══════════════════════════════════════════════════════════════
   3. LOADING SCREEN LOGIC
   - Simulates an asset-loading progress (0 → 100%)
   - Actual Three.js init is called during the progress ramp
   - Fades out the overlay once done
═══════════════════════════════════════════════════════════════ */
function initLoadingScreen() {
  const screen  = document.getElementById('loading-screen');
  const bar     = document.getElementById('loader-bar');
  const percent = document.getElementById('loader-percent');
  const status  = document.getElementById('loader-status');

  const statusMessages = [
    'getting things ready ✨',
    'gathering pastel sprinkles 🌸',
    'baking sweet animations 🧁',
    'tying up the ribbons 🎀',
    'welcome to my world 💖',
  ];

  let progress = 0;
  let msgIdx = 0;

  /**
   * Advance the progress bar.
   * Steps vary in speed to feel like real loading.
   */
  const tick = () => {
    // Speed slows near milestones to feel realistic
    let step;
    if (progress < 30)  step = Math.random() * 4 + 2;
    else if (progress < 65)  step = Math.random() * 2 + 1;
    else if (progress < 90)  step = Math.random() * 1.5 + 0.5;
    else                step = Math.random() * 0.6 + 0.1;

    progress = Math.min(100, progress + step);
    STATE.loadProgress = progress;

    bar.style.width = progress + '%';
    percent.textContent = Math.floor(progress) + '%';

    // Rotate status messages at certain thresholds
    const thresholds = [0, 25, 50, 75, 95];
    const newIdx = thresholds.filter(t => progress >= t).length - 1;
    if (newIdx !== msgIdx && newIdx < statusMessages.length) {
      msgIdx = newIdx;
      status.textContent = statusMessages[msgIdx];
    }

    if (progress < 100) {
      setTimeout(tick, 40 + Math.random() * 60);
    } else {
      // Done — wait briefly then fade out
      setTimeout(hideLoader, 500);
    }
  };

  const hideLoader = () => {
    screen.classList.add('fade-out');
    // Remove from DOM after transition
    screen.addEventListener('transitionend', () => {
      screen.remove();
    }, { once: true });
  };

  tick();
}

/* ═══════════════════════════════════════════════════════════════
   4. THREE.JS SCENE SETUP
   - Creates a full-screen canvas background for the Hero section
   - Uses a floating particle network + optional wireframe shape
   - Mouse movement subtly rotates the camera (no OrbitControls)
═══════════════════════════════════════════════════════════════ */

// Module-scoped Three.js vars (avoids polluting global scope)
let _three = {
  renderer: null,
  scene: null,
  camera: null,
  particles: null,
  lineSegments: null,
  torusKnot: null,
  clock: null,
  // Smooth rotation values (lerped toward mouse target)
  rotX: 0,
  rotY: 0,
};

/**
 * Initialise the Three.js scene.
 * Called once after the DOM is ready.
 */
function initThreeScene() {
  const canvas = document.getElementById('hero-canvas');
  if (!canvas || typeof THREE === 'undefined') {
    console.warn('Three.js or hero canvas not found — skipping 3D scene.');
    return;
  }

  const W = canvas.clientWidth  || window.innerWidth;
  const H = canvas.clientHeight || window.innerHeight;

  // ── Renderer ────────────────────────────────────────────────
  _three.renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,          // Transparent background so CSS bg shows through
    powerPreference: 'high-performance',
  });
  _three.renderer.setSize(W, H);
  _three.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  _three.renderer.setClearColor(0x000000, 0);    // Fully transparent

  // ── Scene ────────────────────────────────────────────────────
  _three.scene = new THREE.Scene();

  // ── Camera ───────────────────────────────────────────────────
  _three.camera = new THREE.PerspectiveCamera(65, W / H, 0.1, 1000);
  _three.camera.position.set(0, 0, 28);

  // ── Clock (for time-based animation) ─────────────────────────
  _three.clock = new THREE.Clock();

  // ── Build scene objects ───────────────────────────────────────
  _buildParticleNetwork();
  _buildTorusKnot();
  _buildAmbientLights();

  STATE.threeReady = true;

  // Start the render loop
  _threeAnimationLoop();
}

/**
 * Build a floating particle network (dots + connecting lines).
 * Creates NUM_PARTICLES points; pairs within CONNECT_DISTANCE
 * are connected by a semi-transparent line.
 */
function _buildParticleNetwork() {
  const NUM_PARTICLES  = 110;
  const SPREAD         = 30;      // World-space spread
  const CONNECT_DIST   = 8;       // Max distance for connecting lines

  // ── Particle points ──────────────────────────────────────────
  const pointsGeo = new THREE.BufferGeometry();
  const positions  = new Float32Array(NUM_PARTICLES * 3);
  const colors     = new Float32Array(NUM_PARTICLES * 3);
  const sizes      = new Float32Array(NUM_PARTICLES);

  // Store original positions for animation
  const origPos = [];

  const colorPink     = new THREE.Color(0xFF9FC4);
  const colorLavender = new THREE.Color(0xB79CFF);

  for (let i = 0; i < NUM_PARTICLES; i++) {
    const x = (Math.random() - 0.5) * SPREAD;
    const y = (Math.random() - 0.5) * SPREAD;
    const z = (Math.random() - 0.5) * SPREAD * 0.5;

    origPos.push(x, y, z);
    positions[i * 3]     = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    // Blend pastel colors
    const t = Math.random();
    const c = colorPink.clone().lerp(colorLavender, t * t);
    colors[i * 3]     = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;

    sizes[i] = Math.random() * 0.8 + 0.3;
  }

  pointsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pointsGeo.setAttribute('color',    new THREE.BufferAttribute(colors,    3));

  const pointsMat = new THREE.PointsMaterial({
    size:         0.16,
    vertexColors: true,
    transparent:  true,
    opacity:      0.45,
    sizeAttenuation: true,
  });

  _three.particles = new THREE.Points(pointsGeo, pointsMat);
  // Attach original positions for animation reference
  _three.particles.userData.origPos = origPos;
  _three.particles.userData.numParticles = NUM_PARTICLES;
  _three.scene.add(_three.particles);

  // ── Connecting lines ─────────────────────────────────────────
  const linePositions = [];
  const lineColors    = [];

  for (let i = 0; i < NUM_PARTICLES; i++) {
    for (let j = i + 1; j < NUM_PARTICLES; j++) {
      const ax = origPos[i * 3],     ay = origPos[i * 3 + 1], az = origPos[i * 3 + 2];
      const bx = origPos[j * 3],     by = origPos[j * 3 + 1], bz = origPos[j * 3 + 2];
      const dx = ax - bx, dy = ay - by, dz = az - bz;
      const dist = Math.sqrt(dx*dx + dy*dy + dz*dz);

      if (dist < CONNECT_DIST) {
        linePositions.push(ax, ay, az, bx, by, bz);
        // Fade line opacity based on distance
        const alpha = (1 - dist / CONNECT_DIST) * 0.5;
        const c1 = colorPink.clone().lerp(colorLavender, Math.random());
        lineColors.push(c1.r * alpha, c1.g * alpha, c1.b * alpha,
                        c1.r * alpha, c1.g * alpha, c1.b * alpha);
      }
    }
  }

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(linePositions), 3));
  lineGeo.setAttribute('color',    new THREE.BufferAttribute(new Float32Array(lineColors),    3));

  const lineMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent:  true,
    opacity:      0.1,
  });

  _three.lineSegments = new THREE.LineSegments(lineGeo, lineMat);
  _three.scene.add(_three.lineSegments);
}

/**
 * Build a wireframe torus knot as a subtle focal centerpiece.
 */
function _buildTorusKnot() {
  // p=2, q=3 gives a nice trefoil look
  const geo = new THREE.TorusKnotGeometry(3.5, 0.8, 120, 16, 2, 3);
  const mat = new THREE.MeshBasicMaterial({
    color:       0xFF9FC4,
    wireframe:   true,
    transparent: true,
    opacity:     0.05,
  });

  _three.torusKnot = new THREE.Mesh(geo, mat);
  _three.torusKnot.position.set(8, -2, -8);
  _three.scene.add(_three.torusKnot);
}

/**
 * Add ambient and point lights
 */
function _buildAmbientLights() {
  const ambient = new THREE.AmbientLight(0xFFF5F8, 1);
  _three.scene.add(ambient);

  const ptPink = new THREE.PointLight(0xFF9FC4, 1.2, 40);
  ptPink.position.set(10, 10, 10);
  _three.scene.add(ptPink);

  const ptLavender = new THREE.PointLight(0xB79CFF, 1, 40);
  ptLavender.position.set(-10, -5, 5);
  _three.scene.add(ptLavender);
}

/* ═══════════════════════════════════════════════════════════════
   5. THREE.JS ANIMATION LOOP
   - Auto-rotate scene group
   - Smoothly follow mouse (parallax rotation)
   - Animate particles (floating drift)
   - Pauses when tab is hidden (visibilityState optimization)
═══════════════════════════════════════════════════════════════ */
function _threeAnimationLoop() {
  if (!STATE.threeReady || !STATE.isTabVisible) {
    // Re-schedule with a lower frequency when paused
    _threeRafId = requestAnimationFrame(_threeAnimationLoop);
    if (!STATE.isTabVisible) return;   // Skip actual render
  }

  _threeRafId = requestAnimationFrame(_threeAnimationLoop);

  const elapsed = _three.clock.getElapsedTime();
  const delta   = _three.clock.getDelta ? 0.016 : 0.016;   // ~60fps fallback

  // ── Smooth mouse-follow rotation (parallax effect) ──────────
  // Target rotation based on normalised mouse position
  const targetRotX = STATE.mouse.y * 0.3;
  const targetRotY = STATE.mouse.x * 0.3;

  // Lerp current rotation toward target (smooth lag)
  _three.rotX = lerp(_three.rotX, targetRotX, 0.04);
  _three.rotY = lerp(_three.rotY, targetRotY, 0.04);

  // ── Rotate particle group & lines together ───────────────────
  if (_three.particles) {
    _three.particles.rotation.x = _three.rotX + elapsed * 0.03;
    _three.particles.rotation.y = _three.rotY + elapsed * 0.05;
  }
  if (_three.lineSegments) {
    _three.lineSegments.rotation.x = _three.rotX + elapsed * 0.03;
    _three.lineSegments.rotation.y = _three.rotY + elapsed * 0.05;
  }

  // ── Torus knot: self-rotate + slight mouse influence ─────────
  if (_three.torusKnot) {
    _three.torusKnot.rotation.x = elapsed * 0.18 + _three.rotX * 0.5;
    _three.torusKnot.rotation.y = elapsed * 0.25 + _three.rotY * 0.5;
    // Subtle floating bob
    _three.torusKnot.position.y = -2 + Math.sin(elapsed * 0.6) * 0.6;
  }

  // ── Animate individual particle positions (floating drift) ───
  if (_three.particles) {
    const posAttr   = _three.particles.geometry.attributes.position;
    const origPos   = _three.particles.userData.origPos;
    const nParticles = _three.particles.userData.numParticles;

    for (let i = 0; i < nParticles; i++) {
      // Each particle drifts independently using sin/cos with unique offsets
      const offset = i * 0.31;
      posAttr.setXYZ(
        i,
        origPos[i * 3]     + Math.sin(elapsed * 0.4 + offset) * 0.25,
        origPos[i * 3 + 1] + Math.cos(elapsed * 0.35 + offset) * 0.25,
        origPos[i * 3 + 2] + Math.sin(elapsed * 0.5 + offset) * 0.15,
      );
    }
    posAttr.needsUpdate = true;
  }

  // ── Render ───────────────────────────────────────────────────
  _three.renderer.render(_three.scene, _three.camera);
}

/* ═══════════════════════════════════════════════════════════════
   6. THREE.JS WINDOW RESIZE HANDLER
   - Updates camera aspect + renderer size on viewport change
═══════════════════════════════════════════════════════════════ */
function _handleThreeResize() {
  const canvas = document.getElementById('hero-canvas');
  if (!canvas || !_three.renderer || !_three.camera) return;

  const W = canvas.clientWidth;
  const H = canvas.clientHeight;

  _three.camera.aspect = W / H;
  _three.camera.updateProjectionMatrix();
  _three.renderer.setSize(W, H);
  _three.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
}

/* ═══════════════════════════════════════════════════════════════
   7. THREE.JS VISIBILITY-CHANGE OPTIMIZATION
   - Pauses animation loop when browser tab is hidden
═══════════════════════════════════════════════════════════════ */
function initVisibilityOptimization() {
  document.addEventListener('visibilitychange', () => {
    STATE.isTabVisible = document.visibilityState === 'visible';
    if (STATE.isTabVisible && _three.clock) {
      // Reset clock delta to avoid huge jumps on resume
      _three.clock.getDelta();
    }
  });
}

/* ═══════════════════════════════════════════════════════════════
   8. CUSTOM ANIMATED CURSOR
   - A glowing dot that follows the mouse precisely
   - A slightly lagging ring (trail) for flair
   - Enlarges on hover of interactive elements
   - Disabled on touch devices
═══════════════════════════════════════════════════════════════ */
function initCustomCursor() {
  // Bail out on touch devices
  if (STATE.isTouchDevice) return;

  const dot   = document.getElementById('cursor-dot');
  const trail = document.getElementById('cursor-trail');
  const sparkleContainer = document.getElementById('sparkle-container') || document.body;
  if (!dot || !trail) return;

  let trailX = 0, trailY = 0;
  let lastSparkleTime = 0;
  const sparkles = ['✨', '💗', '⭐', '🌸', '🎀'];

  // Update dot position immediately on every move
  document.addEventListener('mousemove', (e) => {
    STATE.mousePx.x = e.clientX;
    STATE.mousePx.y = e.clientY;

    dot.style.left = e.clientX + 'px';
    dot.style.top  = e.clientY + 'px';

    // Normalised mouse for Three.js (-1 to 1)
    STATE.mouse.x =  (e.clientX / window.innerWidth  - 0.5) * 2;
    STATE.mouse.y = -(e.clientY / window.innerHeight - 0.5) * 2;

    // Spawn cute floating sparkles throttled
    const now = Date.now();
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReducedMotion && now - lastSparkleTime > 75) {
      lastSparkleTime = now;
      const spark = document.createElement('span');
      spark.className = 'sparkle-particle';
      spark.textContent = sparkles[Math.floor(Math.random() * sparkles.length)];
      spark.style.left = e.clientX + 'px';
      spark.style.top = e.clientY + 'px';
      spark.style.setProperty('--dx', (Math.random() * 36 - 18) + 'px');
      sparkleContainer.appendChild(spark);
      setTimeout(() => spark.remove(), 900);
    }
  });

  // Trail lags behind using lerp in an rAF loop
  const updateTrail = () => {
    trailX = lerp(trailX, STATE.mousePx.x, 0.14);
    trailY = lerp(trailY, STATE.mousePx.y, 0.14);
    trail.style.left = trailX + 'px';
    trail.style.top  = trailY + 'px';
    requestAnimationFrame(updateTrail);
  };
  updateTrail();

  // Change cursor state on hoverable elements
  const hoverEls = 'a, button, .skill-card, .project-card, .social-icon, .contact-link, [data-skill-tilt], [data-project-parallax], .hero-pill, .stat-chip, .pookie-avatar-wrapper';

  document.addEventListener('mouseover', (e) => {
    if (e.target.closest(hoverEls)) {
      document.body.classList.add('cursor-hover');
    }
  });
  document.addEventListener('mouseout', (e) => {
    if (e.target.closest(hoverEls)) {
      document.body.classList.remove('cursor-hover');
    }
  });

  // Hide cursor when it leaves the window
  document.addEventListener('mouseleave', () => {
    dot.style.opacity   = '0';
    trail.style.opacity = '0';
  });
  document.addEventListener('mouseenter', () => {
    dot.style.opacity   = '1';
    trail.style.opacity = '1';
  });
}

/* ═══════════════════════════════════════════════════════════════
   9. NAVBAR SCROLL BEHAVIOR & ACTIVE LINK TRACKING
   - Adds 'scrolled' class to navbar when page scrolls down
   - Highlights the nav link matching the visible section
═══════════════════════════════════════════════════════════════ */
function initNavbarBehavior() {
  const navbar   = document.getElementById('navbar');
  const navLinks = document.querySelectorAll('.nav-link');
  const sections = document.querySelectorAll('section[id]');

  if (!navbar) return;

  // Throttled scroll handler via rAF
  let scrollY = window.scrollY;
  let rafScheduled = false;

  const onScroll = () => {
    scrollY = window.scrollY;
    if (!rafScheduled) {
      rafScheduled = true;
      requestAnimationFrame(() => {
        // Glassmorphic navbar after 60px scroll
        navbar.classList.toggle('scrolled', scrollY > 60);

        // Active section detection
        let currentSection = 'home';
        sections.forEach((sec) => {
          const secTop = sec.offsetTop - 90;
          if (scrollY >= secTop) currentSection = sec.id;
        });

        navLinks.forEach((link) => {
          link.classList.toggle('active', link.dataset.section === currentSection);
        });

        rafScheduled = false;
      });
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll(); // Run once on init
}

/* ═══════════════════════════════════════════════════════════════
   10. MOBILE HAMBURGER MENU
    - Toggles the slide-in nav drawer on mobile
    - Closes on outside click or nav-link click
═══════════════════════════════════════════════════════════════ */
function initHamburgerMenu() {
  const hamburger = document.getElementById('hamburger');
  const navLinks  = document.getElementById('nav-links');
  if (!hamburger || !navLinks) return;

  const openMenu = () => {
    hamburger.classList.add('open');
    hamburger.setAttribute('aria-expanded', 'true');
    navLinks.classList.add('open');
  };

  const closeMenu = () => {
    hamburger.classList.remove('open');
    hamburger.setAttribute('aria-expanded', 'false');
    navLinks.classList.remove('open');
  };

  hamburger.addEventListener('click', () => {
    hamburger.classList.contains('open') ? closeMenu() : openMenu();
  });

  // Close when a nav link is clicked
  navLinks.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', closeMenu);
  });

  // Close on click outside
  document.addEventListener('click', (e) => {
    if (!hamburger.contains(e.target) && !navLinks.contains(e.target)) {
      closeMenu();
    }
  });
}

/* ═══════════════════════════════════════════════════════════════
   11. SMOOTH-SCROLL FOR NAV & CTA BUTTONS
    - All href="#section" links scroll smoothly (CSS does this,
      but we also handle offset for the fixed navbar height)
═══════════════════════════════════════════════════════════════ */
function initSmoothScroll() {
  const NAV_HEIGHT = parseInt(
    getComputedStyle(document.documentElement).getPropertyValue('--nav-height') || '68'
  );

  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      const targetId = anchor.getAttribute('href').slice(1);
      const target   = document.getElementById(targetId);
      if (!target) return;

      e.preventDefault();
      const offsetTop = target.getBoundingClientRect().top + window.scrollY - NAV_HEIGHT;
      window.scrollTo({ top: offsetTop, behavior: 'smooth' });
    });
  });
}

/* ═══════════════════════════════════════════════════════════════
   12. AOS (ANIMATE ON SCROLL) INITIALIZATION
═══════════════════════════════════════════════════════════════ */
function initAOS() {
  if (typeof AOS === 'undefined') return;
  AOS.init({
    duration:   700,
    easing:     'ease-out-cubic',
    once:       true,      // Animate only once (not on scroll-up)
    offset:     80,
    delay:      0,
  });
}

/* ═══════════════════════════════════════════════════════════════
   13. SKILL CARD 3D TILT EFFECT
    - Each [data-skill-tilt] card tilts on mouse move within it
    - Uses CSS perspective + rotateX/rotateY via inline transform
    - Resets smoothly on mouse leave
═══════════════════════════════════════════════════════════════ */
function initSkillCardTilt() {
  const TILT_MAX = 15;  // Max tilt in degrees

  document.querySelectorAll('[data-skill-tilt]').forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect    = card.getBoundingClientRect();
      const centerX = rect.left + rect.width  / 2;
      const centerY = rect.top  + rect.height / 2;
      const dx = e.clientX - centerX;
      const dy = e.clientY - centerY;

      // Normalise to -1...1 then multiply by max tilt
      const rotY =  (dx / (rect.width  / 2)) * TILT_MAX;
      const rotX = -(dy / (rect.height / 2)) * TILT_MAX;

      card.style.transform = `perspective(600px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale3d(1.03, 1.03, 1.03)`;
    });

    card.addEventListener('mouseleave', () => {
      card.style.transform = 'perspective(600px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
    });
  });
}

/* ═══════════════════════════════════════════════════════════════
   14. PROFILE IMAGE 3D TILT EFFECT
    - The profile frame tilts subtly on mouse move
═══════════════════════════════════════════════════════════════ */
function initProfileTilt() {
  const frame = document.getElementById('profile-frame');
  if (!frame) return;

  const TILT_MAX = 10;

  frame.addEventListener('mousemove', (e) => {
    const rect    = frame.getBoundingClientRect();
    const centerX = rect.left + rect.width  / 2;
    const centerY = rect.top  + rect.height / 2;
    const dx = e.clientX - centerX;
    const dy = e.clientY - centerY;

    const rotY =  (dx / (rect.width  / 2)) * TILT_MAX;
    const rotX = -(dy / (rect.height / 2)) * TILT_MAX;

    frame.style.transform = `perspective(800px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
  });

  frame.addEventListener('mouseleave', () => {
    frame.style.transition = 'transform 0.5s ease';
    frame.style.transform  = 'perspective(800px) rotateX(0deg) rotateY(0deg)';
  });

  frame.addEventListener('mouseenter', () => {
    frame.style.transition = 'transform 0.1s linear';
  });
}

/* ═══════════════════════════════════════════════════════════════
   15. PROJECT CARD DEPTH-PARALLAX EFFECT
    - On mouse move over a project card, the image layer and text
      layer shift at slightly different rates, creating the illusion
      of depth (parallax / layered 3D).
    - [data-parallax-layer="img"]  — moves opposite direction, more
    - [data-parallax-layer="text"] — moves same direction, subtly
═══════════════════════════════════════════════════════════════ */
function initProjectParallax() {
  document.querySelectorAll('[data-project-parallax]').forEach(card => {
    const imgLayer  = card.querySelector('[data-parallax-layer="img"]');
    const textLayer = card.querySelector('[data-parallax-layer="text"]');

    card.addEventListener('mousemove', (e) => {
      const rect    = card.getBoundingClientRect();
      const xRatio  = (e.clientX - rect.left)  / rect.width  - 0.5;  // -0.5 to 0.5
      const yRatio  = (e.clientY - rect.top)   / rect.height - 0.5;

      if (imgLayer) {
        // Image moves at 2× rate for strong depth effect
        imgLayer.style.transform = `translate(${xRatio * -14}px, ${yRatio * -10}px) scale(1.08)`;
      }
      if (textLayer) {
        // Text floats forward slightly (1× rate)
        textLayer.style.transform = `translate(${xRatio * 6}px, ${yRatio * 4}px)`;
      }

      // Subtle 3D tilt on the whole card
      const rotY =  xRatio * 8;
      const rotX = -yRatio * 8;
      card.style.transform = `perspective(800px) rotateX(${rotX}deg) rotateY(${rotY}deg) translateY(-4px)`;
    });

    card.addEventListener('mouseleave', () => {
      if (imgLayer)  { imgLayer.style.transform  = 'translate(0,0) scale(1)'; }
      if (textLayer) { textLayer.style.transform = 'translate(0,0)'; }
      card.style.transform = 'perspective(800px) rotateX(0deg) rotateY(0deg) translateY(0)';

      // Smooth reset
      [card, imgLayer, textLayer].forEach(el => {
        if (el) el.style.transition = 'transform 0.5s ease';
      });
    });

    card.addEventListener('mouseenter', () => {
      [card, imgLayer, textLayer].forEach(el => {
        if (el) el.style.transition = 'transform 0.12s linear';
      });
    });
  });
}

/* ═══════════════════════════════════════════════════════════════
   16. SKILL PROGRESS BAR ANIMATION
    - Progress bars animate from 0% to their target width
    - Triggered by IntersectionObserver when skill section enters
      the viewport (fires once)
═══════════════════════════════════════════════════════════════ */
function initSkillBars() {
  const bars = document.querySelectorAll('.skill-bar');
  if (!bars.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const bar = entry.target;
        const targetWidth = bar.dataset.width || '0';
        // Small delay so AOS reveal happens first
        setTimeout(() => {
          bar.style.width = targetWidth + '%';
        }, 300);
        observer.unobserve(bar);
      }
    });
  }, { threshold: 0.3 });

  bars.forEach(bar => observer.observe(bar));
}

/* ═══════════════════════════════════════════════════════════════
   17. CONTACT FORM SUBMISSION (Formspree)
    - Handles fetch-based form submission for no-page-reload UX
    - Shows success / error status message
═══════════════════════════════════════════════════════════════ */
function initContactForm() {
  const form   = document.getElementById('contact-form');
  const status = document.getElementById('form-status');
  const btn    = document.getElementById('form-submit-btn');
  if (!form || !status || !btn) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Basic client-side validation
    const name    = form.querySelector('#contact-name').value.trim();
    const email   = form.querySelector('#contact-email').value.trim();
    const message = form.querySelector('#contact-message').value.trim();

    if (!name || !email || !message) {
      status.textContent = '⚠ Please fill in all fields.';
      status.style.color = '#f87171';
      return;
    }

    // Update UI to loading state
    btn.disabled = true;
    btn.querySelector('span').textContent = 'Sending...';
    status.textContent = '';

    try {
      const response = await fetch(form.action, {
        method:  'POST',
        body:    new FormData(form),
        headers: { Accept: 'application/json' },
      });

      if (response.ok) {
        status.textContent = '✓ Message sent! I\'ll get back to you soon.';
        status.style.color = '#4ade80';
        form.reset();
      } else {
        const data = await response.json();
        status.textContent = data.errors
          ? data.errors.map(err => err.message).join(', ')
          : '✗ Something went wrong. Try emailing directly.';
        status.style.color = '#f87171';
      }
    } catch (_) {
      status.textContent = '✗ Network error. Please try again.';
      status.style.color = '#f87171';
    } finally {
      btn.disabled = false;
      btn.querySelector('span').textContent = 'Send Message';
    }
  });
}

/* ═══════════════════════════════════════════════════════════════
   18. FOOTER YEAR AUTO-UPDATE
═══════════════════════════════════════════════════════════════ */
function initFooterYear() {
  const yearEl = document.getElementById('footer-year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();
}

/* ═══════════════════════════════════════════════════════════════
   19. BOOTSTRAP — Initialise Everything
/* ═══════════════════════════════════════════════════════════════
   18. HERO AVATAR 3D TILT & TYPEWRITER
═══════════════════════════════════════════════════════════════ */
function initHeroAvatarTilt() {
  const frame = document.getElementById('hero-avatar-frame');
  if (!frame) return;

  const TILT_MAX = 10;

  frame.addEventListener('mousemove', (e) => {
    const rect = frame.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = e.clientX - centerX;
    const dy = e.clientY - centerY;

    const rotY = (dx / (rect.width / 2)) * TILT_MAX;
    const rotX = -(dy / (rect.height / 2)) * TILT_MAX;

    frame.style.transform = `perspective(1000px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale3d(1.02, 1.02, 1.02)`;

    const badges = frame.querySelectorAll('.floating-badge');
    badges.forEach((b, idx) => {
      const factor = idx === 0 ? 12 : -12;
      b.style.transform = `translate3d(${(dx / rect.width) * factor}px, ${(dy / rect.height) * factor}px, 20px)`;
    });
  });

  frame.addEventListener('mouseleave', () => {
    frame.style.transition = 'transform 0.6s cubic-bezier(0.2, 0, 0.4, 1)';
    frame.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';

    const badges = frame.querySelectorAll('.floating-badge');
    badges.forEach(b => {
      b.style.transition = 'transform 0.6s ease';
      b.style.transform = 'translate3d(0, 0, 0)';
    });
  });

  frame.addEventListener('mouseenter', () => {
    frame.style.transition = 'transform 0.12s ease-out';
    const badges = frame.querySelectorAll('.floating-badge');
    badges.forEach(b => {
      b.style.transition = 'transform 0.12s ease-out';
    });
  });
}

function initTypewriter() {
  const el = document.getElementById('typewriter-text');
  if (!el) return;

  const roles = [
    'Software Engineer',
    'Frontend Web Developer',
    'AI Systems & Python Engineer',
    'Interactive 3D UI Designer',
  ];

  let roleIdx = 0;
  let charIdx = roles[0].length;
  let isDeleting = false;
  let delay = 2000;

  function type() {
    const currentRole = roles[roleIdx];

    if (isDeleting) {
      charIdx--;
      el.textContent = currentRole.substring(0, charIdx);
      delay = 40;
    } else {
      charIdx++;
      el.textContent = currentRole.substring(0, charIdx);
      delay = 90;
    }

    if (!isDeleting && charIdx === currentRole.length) {
      delay = 2200; // Pause at end of text
      isDeleting = true;
    } else if (isDeleting && charIdx === 0) {
      isDeleting = false;
      roleIdx = (roleIdx + 1) % roles.length;
      delay = 400; // Brief pause before typing next
    }

    setTimeout(type, delay);
  }

  setTimeout(type, 1500);
}

/* ═══════════════════════════════════════════════════════════════
   19. BOOTSTRAP — Calls everything in the right order
    - Detect touch device first
    - Start loading screen immediately
    - Init Three.js + all interactive features after DOM is ready
    - Add window resize listener
═══════════════════════════════════════════════════════════════ */
(function bootstrap() {
  // Detect touch device
  STATE.isTouchDevice =
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    navigator.msMaxTouchPoints > 0;

  // Start loading screen (runs immediately, before DOM is fully loaded)
  initLoadingScreen();

  // Everything else waits for DOM
  document.addEventListener('DOMContentLoaded', () => {

    // --- 3D Scene (Three.js) ---
    initThreeScene();
    initVisibilityOptimization();

    // --- Custom cursor (desktop only) ---
    if (!STATE.isTouchDevice) {
      initCustomCursor();
    }

    // --- Navigation ---
    initNavbarBehavior();
    initHamburgerMenu();
    initSmoothScroll();

    // --- Scroll animations ---
    initAOS();
    initSkillBars();

    // --- Interactive 3D/Parallax effects ---
    initSkillCardTilt();
    initProfileTilt();
    initHeroAvatarTilt();
    initProjectParallax();
    initTypewriter();

    // --- Form & Footer ---
    initContactForm();
    initFooterYear();

    // --- Global resize handler ---
    window.addEventListener('resize', debounce(() => {
      _handleThreeResize();
      // Re-initialise AOS on resize so offset recalculates
      if (typeof AOS !== 'undefined') AOS.refresh();
    }, 200));

    // --- Track mouse globally for Three.js (if not already set by cursor) ---
    if (STATE.isTouchDevice) {
      // On touch, still update normalised mouse on touch move for Three.js
      document.addEventListener('touchmove', (e) => {
        const t = e.touches[0];
        if (!t) return;
        STATE.mouse.x =  (t.clientX / window.innerWidth  - 0.5) * 2;
        STATE.mouse.y = -(t.clientY / window.innerHeight - 0.5) * 2;
      }, { passive: true });
    }

    console.log('%c✨ [frozen] :: Portfolio loaded with love 💖', 'color:#FF6599;font-family:sans-serif;font-size:14px;font-weight:bold;');
    console.log('%c🌸 Farjana Tasnim Tamanna | Software Engineer', 'color:#B79CFF;font-family:sans-serif;font-size:12px;');
  });
})();
