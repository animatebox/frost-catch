/**
 * AnimateBox.dev — Frost Catch (HTML/JS)
 * https://animatebox.dev
 *
 * Letters catch in reading order like frost on glass: each glyph blooms from
 * deep blue through cyan to ice white with a soft halo, then thaws to the
 * page colour. Drawn in WebGL over DOM text (see gl-text.js).
 *
 * © AnimateBox.dev — free / licensed use per product terms.
 */

/* Classic script — expects globalThis.GLText from ./gl-text.js (file:// safe). */
/* Do not bind a top-level `GLText` — it collides with `class GLText` in gl-text.js. */
if (!globalThis.GLText) {
  throw new Error(
    "createFrostCatch: GLText missing — load ./gl-text.js after GSAP/SplitText",
  );
}

const DEFAULTS = {
  /** Seconds each letter takes to frost up and thaw */
  duration: 1,
  /** Seconds between two letters catching */
  letter: 0.04,
  /** Seconds between the starts of two lines (with overlap) */
  line: 0.3,
  /** Softness of the halo letters, in em */
  blur: 0.12,
  /** Halo disc radius in em */
  haloRadius: 0.32,
  /** Sample taps across the halo disc */
  haloTaps: 24,
  /** Canvas pad past the text (px number or em string) */
  pad: "1em",
  /** Whether successive lines overlap in time */
  overlap: true,
  /** Auto-play on create (honors reduced motion → show) */
  autoplay: true,
  /** Replay when the root is clicked */
  replayOnClick: true,
};

/**
 * Build the frost bloom fragment shader for the given halo settings.
 * @param {{ haloRadius: number; haloTaps: number }} opts
 */
function buildFragment({ haloRadius, haloTaps }) {
  const taps = Array.from({ length: haloTaps }, (_, i) => {
    const k = i + 0.5;
    const radius = Math.sqrt(k / haloTaps) * haloRadius;
    const angle = k * 2.39996;
    return `vec2(${(Math.cos(angle) * radius).toFixed(4)}, ${(Math.sin(angle) * radius).toFixed(4)})`;
  });

  return `
const int HALO_TAPS = ${haloTaps};
const vec2 TAPS[HALO_TAPS] = vec2[HALO_TAPS](${taps.join(", ")});
const float HALO = 1.2;
const float PEAK = 0.45;
const float THAW = 0.5;
const float SPARKLING = 0.4;

float frostAt(float t) {
    return smoothstep(0.0, PEAK, t);
}

float thawAt(float t) {
    return smoothstep(THAW, 1.0, t);
}

// Deep blue → cyan → ice white
vec3 glow(float frost) {
    return vec3(
        0.55 * smoothstep(0.5, 1.0, frost),
        0.85 * smoothstep(0.2, 0.9, frost),
        smoothstep(0.0, 0.35, frost)
    );
}

float sparkle(float t, float seed) {
    if ( seed >= SPARKLING ) return 1.0;
    float s = seed / SPARKLING;
    float dips = s < 0.5 ? 2.0 : 3.0;
    float bright = 1.0;
    for (int i = 0; i < 3; i++) {
        float k = float(i);
        if ( k >= dips ) break;
        float at = 0.07 + 0.085 * k + 0.03 * fract(s * 7.0 + k * 0.37);
        float depth = mix(0.55, 0.85, fract(s * 13.0 + k * 0.61));
        bright -= depth * (1.0 - smoothstep(0.0, 0.022, abs(t - at)));
    }
    return max(bright, 0.0);
}

vec4 light(vec3 rgb) {
    return vec4(rgb, max(rgb.r, max(rgb.g, rgb.b)));
}

void main() {
    vec3 halo = vec3(0.0);
    for (int i = 0; i < HALO_TAPS; i++) {
        vec4 tap = texelNearby(TAPS[i] * uFontSize);
        if ( !hasLetter(tap) ) continue;
        float t = (uTime - letterStart(tap)) / uDuration;
        if ( t < 0.0 || t >= 1.0 ) continue;
        float frost = frostAt(t);
        halo += glow(frost) * tap.g * frost * frost * (1.0 - thawAt(t)) * sparkle(t, letterSeed(tap));
    }
    halo = min(halo * HALO / float(HALO_TAPS), 1.0);

    vec4 here = texel();
    vec4 letter = vec4(0.0);
    if ( hasLetter(here) ) {
        float t = (uTime - letterStart(here)) / uDuration;
        vec4 plain = paint(uColor.a);
        if ( t >= 1.0 ) {
            letter = plain * here.r;
        } else if ( t >= 0.0 ) {
            vec4 iced = light(glow(frostAt(t)) * sparkle(t, letterSeed(here)));
            letter = mix(iced, plain, thawAt(t)) * here.r;
        }
    }

    fragColor = letter + light(halo) * (1.0 - letter.a);
}
`;
}

/**
 * @param {HTMLElement | string} target
 * @param {Partial<typeof DEFAULTS>} options
 */
function createFrostCatch(target, options = {}) {
  const root =
    typeof target === "string" ? document.querySelector(target) : target;
  if (!root) throw new Error("createFrostCatch: root element not found");

  const lines = root.querySelectorAll("[data-line]");
  if (!lines.length) {
    throw new Error("createFrostCatch: expected at least one [data-line] child");
  }

  const opts = { ...DEFAULTS, ...options };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  root.classList.add("ab-frost-catch");
  root.dataset.animatebox = "frost-catch";
  root.dataset.abBrand = "AnimateBox.dev";

  const sr = document.createElement("p");
  sr.className = "ab-frost-catch__sr";
  sr.textContent = [...lines]
    .map((line) => line.textContent.trim())
    .filter(Boolean)
    .join(" ");
  root.before(sr);
  root.setAttribute("aria-hidden", "true");

  /** @type {GLText | null} */
  let engine = null;
  let destroyed = false;
  let resizeTimer = 0;

  function createEngine() {
    return new globalThis.GLText(root, {
      fragment: buildFragment(opts),
      duration: opts.duration,
      blur: opts.blur,
      letter: opts.letter,
      line: opts.line,
      overlap: opts.overlap,
      pad: opts.pad,
    });
  }

  function play() {
    if (destroyed) return;
    if (reducedMotion.matches) {
      engine?.show();
      return;
    }
    engine?.play();
  }

  function reset() {
    if (destroyed) return;
    engine?.reset();
  }

  function show() {
    if (destroyed) return;
    engine?.show();
  }

  function refresh() {
    if (destroyed) return;
    engine?.refresh();
  }

  function setOptions(next = {}) {
    if (destroyed) return;
    Object.assign(opts, next);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    window.clearTimeout(resizeTimer);
    window.removeEventListener("resize", onResize);
    root.removeEventListener("click", onClick);
    engine?.destroy();
    engine = null;
    sr.remove();
    root.removeAttribute("aria-hidden");
    root.classList.remove("ab-frost-catch");
    delete root.dataset.animatebox;
    delete root.dataset.abBrand;
  }

  const onClick = () => {
    if (destroyed || reducedMotion.matches) return;
    play();
  };

  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => refresh(), 120);
  };

  window.addEventListener("resize", onResize);
  if (opts.replayOnClick) root.addEventListener("click", onClick);

  engine = createEngine();

  if (reducedMotion.matches) {
    engine.show();
  } else if (opts.autoplay) {
    const start = () => {
      if (!destroyed) play();
    };
    if (document.fonts?.ready) document.fonts.ready.then(start);
    else start();
  } else {
    engine.reset();
  }

  return {
    play,
    reset,
    show,
    refresh,
    setOptions,
    destroy,
  };
}

globalThis.createFrostCatch = createFrostCatch;
