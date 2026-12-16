// Plays the keyed brand animations (grayscale mask frames) on a canvas, in any colour.
// new WKAnim(canvas, 'assets/anim/logo', { color: '#F83F05', loop: false, autoplay: true, rest: 'first'|'last' })
// anim.setColor('#0F50D1') recolours instantly, mid-play or at rest.
class WKAnim {
  constructor(canvas, dir, opts = {}) {
    this.c = canvas; this.ctx = canvas.getContext('2d'); this.dir = dir;
    this.color = opts.color || '#F83F05'; this.loop = !!opts.loop; this.autoplay = opts.autoplay !== false;
    this.onend = opts.onend || null; this.rest = opts.rest || 'last';
    this.frames = []; this.i = 0; this.playing = false;
    this.ready = this.load();
  }
  async load() {
    this.meta = await (await fetch(`${this.dir}/meta.json`)).json();
    const { frames, width, height } = this.meta;
    this.c.width = width; this.c.height = height;
    this.fps = frames / this.meta.duration;
    const work = document.createElement('canvas'); work.width = width; work.height = height;
    const wctx = work.getContext('2d', { willReadFrequently: true });
    const imgs = await Promise.all(Array.from({ length: frames }, (_, k) => new Promise(res => {
      const im = new Image(); im.onload = () => res(im); im.src = `${this.dir}/${String(k).padStart(3, '0')}.png`;
    })));
    // turn each grayscale mask into an alpha-only bitmap; colour is applied at draw time
    for (const im of imgs) {
      wctx.clearRect(0, 0, width, height); wctx.drawImage(im, 0, 0);
      const d = wctx.getImageData(0, 0, width, height), p = d.data;
      for (let j = 0; j < p.length; j += 4) { p[j + 3] = p[j]; p[j] = p[j + 1] = p[j + 2] = 0; }
      this.frames.push(await createImageBitmap(d));
    }
    this.draw(this.autoplay || this.rest === 'first' ? 0 : frames - 1);
    if (this.autoplay) this.play();
  }
  setColor(c) { this.color = c; if (this.frames.length) this.draw(this.i); }
  draw(k) {
    const x = this.ctx, w = this.c.width, h = this.c.height;
    x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h); x.drawImage(this.frames[k], 0, 0);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = this.color; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'source-over'; this.i = k;
  }
  play(from = 0) {
    if (!this.frames.length) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { this.draw(this.frames.length - 1); this.onend && this.onend(); return; }
    this.playing = true; this.i = from; const start = performance.now() - from * 1000 / this.fps; const run = this.run = Symbol();
    const tick = now => {
      if (this.run !== run) return;
      const k = Math.max(0, Math.floor((now - start) * this.fps / 1000));
      if (k >= this.frames.length) {
        if (this.loop) { this.play(0); return; }
        this.draw(this.frames.length - 1); this.playing = false; this.onend && this.onend(); return;
      }
      if (k !== this.i) this.draw(k);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  stop() { this.run = null; this.playing = false; }
}
