/** Fixed-timestep simulation loop decoupled from rendering. */
export class GameLoop {
  private acc = 0;
  private last = 0;
  private raf = 0;
  private running = false;
  readonly fixedDt = 1 / 60;
  /** Max sim steps per frame to avoid the spiral of death after tab switches. */
  private readonly maxSteps = 5;
  fps = 0;
  private fpsAcc = 0;
  private fpsFrames = 0;

  constructor(
    private fixedUpdate: (dt: number) => void,
    private frame: (dt: number) => void,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number): void => {
      if (!this.running) return;
      const dt = Math.min((now - this.last) / 1000, 0.25);
      this.last = now;
      this.acc += dt;
      let steps = 0;
      while (this.acc >= this.fixedDt && steps < this.maxSteps) {
        this.fixedUpdate(this.fixedDt);
        this.acc -= this.fixedDt;
        steps++;
      }
      if (steps === this.maxSteps) this.acc = 0;
      this.frame(dt);
      this.fpsAcc += dt;
      this.fpsFrames++;
      if (this.fpsAcc >= 0.5) {
        this.fps = this.fpsFrames / this.fpsAcc;
        this.fpsAcc = 0;
        this.fpsFrames = 0;
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
}
