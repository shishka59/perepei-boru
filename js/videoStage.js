// Рендерер живых видео-реакций Б. Н. Ельцина с альфа-каналом (RGB сверху + Alpha снизу в H.264 MP4)
// Работает через WebGL шейдер с кроссфейдом между реакциями и автоматическим 2D Canvas фоллбэком.
class BoryaVideoStage {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.clips = [
      'idle_think',
      'point_you',
      'drink_shot',
      'boss_mics',
      'squint_trick',
      'taiko_rage',
      'suit_dance',
      'white_cheer',
      'loosen_tie',
      'full_dance',
    ];
    this.blobUrls = {};
    this.defaultIdle = 'idle_think';
    this.currentClip = null;

    this.vidA = this.createVideoEl();
    this.vidB = this.createVideoEl();

    this.fadeStart = 0;
    this.fadeDuration = 160;
    this.fading = false;
    this.onClipEnded = null;

    this.gl = null;
    this.use2DFallback = false;
    this.initRenderer();
    this.preloadBlobs();
    this.startRenderLoop();
  }

  createVideoEl() {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      v.crossOrigin = 'anonymous';
    }
    v.dataset.clipName = '';
    return v;
  }

  async preloadBlobs() {
    if (window.__BLOB_ASSETS__) {
      this.clips.forEach((name) => {
        const key = `assets/video/${name}.mp4`;
        if (window.__BLOB_ASSETS__[key]) {
          this.blobUrls[name] = window.__BLOB_ASSETS__[key];
        }
      });
      this.playReaction('idle_think', { loop: true, immediate: true });
      return;
    }

    this.playReaction('idle_think', { loop: true, immediate: true });

    await Promise.all(
      this.clips.map(async (name) => {
        try {
          const resp = await fetch(`assets/video/${name}.mp4`);
          if (!resp.ok) return;
          const blob = await resp.blob();
          this.blobUrls[name] = URL.createObjectURL(blob);
        } catch (_) {
          // Фоллбэк на прямой URL
        }
      })
    );
  }

  getSrc(name) {
    const resolve = window.resolveAsset || ((p) => p);
    return this.blobUrls[name] || resolve(`assets/video/${name}.mp4`);
  }

  setDefaultIdle(name) {
    this.defaultIdle = name;
  }

  playReaction(name, opts = {}) {
    const { loop = false, onEnded = null, immediate = false } = opts;
    if (!this.clips.includes(name)) return;

    if (this.currentClip === name && loop && !this.vidA.paused) {
      return;
    }

    // Очищаем обработчики на обоих плеерах перед свопом, чтобы уходящий клип никогда не обрывал новый!
    this.vidA.onended = null;
    this.vidB.onended = null;

    if (!immediate && this.currentClip && this.vidA.readyState >= 2) {
      const prevVid = this.vidB;
      this.vidB = this.vidA;
      this.vidA = prevVid;
      this.fading = true;
      this.fadeStart = performance.now();
    }

    this.currentClip = name;
    this.onClipEnded = loop ? null : onEnded;
    this.vidA.loop = loop;
    if (!loop) {
      const activeEl = this.vidA;
      activeEl.onended = () => {
        if (this.vidA === activeEl) {
          this.handleEnded();
        }
      };
    }

    const targetSrc = this.getSrc(name);
    if (this.vidA.dataset.clipName !== name || this.vidA.dataset.srcUrl !== targetSrc) {
      this.vidA.src = targetSrc;
      this.vidA.dataset.clipName = name;
      this.vidA.dataset.srcUrl = targetSrc;
    }
    this.vidA.currentTime = 0;
    this.vidA.play().catch(() => {});
  }

  handleEnded() {
    const cb = this.onClipEnded;
    this.onClipEnded = null;
    this.playReaction(this.defaultIdle, { loop: true });
    if (typeof cb === 'function') {
      cb();
    }
  }

  initRenderer() {
    const gl =
      this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true }) ||
      this.canvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: true });

    if (!gl) {
      this.init2DFallback();
      return;
    }

    const vsSrc = `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `;

    const fsSrc = `
      precision mediump float;
      varying vec2 vUv;
      uniform sampler2D uTexA;
      uniform sampler2D uTexB;
      uniform float uMix;
      uniform float uHasB;

      vec4 sampleStacked(sampler2D tex, vec2 uv) {
        float yRgb = clamp(uv.y * 0.5, 0.002, 0.497);
        float yAlpha = clamp(uv.y * 0.5 + 0.5, 0.503, 0.998);
        vec3 rgb = texture2D(tex, vec2(uv.x, yRgb)).rgb;
        float a = texture2D(tex, vec2(uv.x, yAlpha)).g;
        a = smoothstep(0.04, 0.96, a);
        return vec4(rgb * a, a);
      }

      void main() {
        vec4 colA = sampleStacked(uTexA, vUv);
        if (uHasB > 0.5) {
          vec4 colB = sampleStacked(uTexB, vUv);
          gl_FragColor = mix(colB, colA, uMix);
        } else {
          gl_FragColor = colA;
        }
      }
    `;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) {
      this.init2DFallback();
      return;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      this.init2DFallback();
      return;
    }

    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const makeTex = (unit) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([0, 0, 0, 0])
      );
      return t;
    };

    this.texA = makeTex(0);
    this.texB = makeTex(1);

    gl.uniform1i(gl.getUniformLocation(prog, 'uTexA'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTexB'), 1);
    this.uMixLoc = gl.getUniformLocation(prog, 'uMix');
    this.uHasBLoc = gl.getUniformLocation(prog, 'uHasB');

    this.gl = gl;
  }

  init2DFallback() {
    this.use2DFallback = true;
    this.ctx2d = this.canvas.getContext('2d', { willReadFrequently: true });
    this.offCanvas = document.createElement('canvas');
    this.offCanvas.width = 270;
    this.offCanvas.height = 640;
    this.offCtx = this.offCanvas.getContext('2d', { willReadFrequently: true });
    this.outCanvas = document.createElement('canvas');
    this.outCanvas.width = 270;
    this.outCanvas.height = 320;
    this.outCtx = this.outCanvas.getContext('2d');
  }

  renderFrame() {
    if (this.use2DFallback) {
      if (this.vidA.readyState >= 2) {
        const w = 270;
        const h = 320;
        this.offCtx.drawImage(this.vidA, 0, 0, w, h * 2);
        const rgbData = this.offCtx.getImageData(0, 0, w, h);
        const alphaData = this.offCtx.getImageData(0, h, w, h).data;
        const d = rgbData.data;
        for (let i = 0; i < d.length; i += 4) {
          d[i + 3] = alphaData[i + 1];
        }
        this.outCtx.putImageData(rgbData, 0, 0);
        this.ctx2d.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx2d.drawImage(this.outCanvas, 0, 0, this.canvas.width, this.canvas.height);
      }
      return;
    }

    const gl = this.gl;
    if (!gl) return;

    if (this.vidA.readyState < 2) {
      return;
    }

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texA);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.vidA);

    let mix = 1.0;
    let hasB = 0.0;
    if (this.fading && this.vidB.readyState >= 2) {
      const elapsed = performance.now() - this.fadeStart;
      mix = Math.min(1.0, elapsed / this.fadeDuration);
      hasB = 1.0;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.texB);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.vidB);
      if (mix >= 1.0) {
        this.fading = false;
        this.vidB.pause();
      }
    }

    gl.uniform1f(this.uMixLoc, mix);
    gl.uniform1f(this.uHasBLoc, hasB);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  startRenderLoop() {
    const tick = () => {
      try {
        this.renderFrame();
      } catch (_) {
        if (!this.use2DFallback) {
          this.gl = null;
          this.init2DFallback();
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

window.BoryaVideoStage = BoryaVideoStage;
