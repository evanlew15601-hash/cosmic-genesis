// Fixed-timestep game loop

export interface GameLoopCallbacks {
  update: (dt: number, totalTime: number) => void;
  render: (interpolation: number) => void;
}

const FIXED_DT = 1 / 60; // 60 Hz simulation
const MAX_FRAME_TIME = 0.25; // prevent spiral of death

export class GameLoop {
  private running = false;
  private rafId = 0;
  private accumulator = 0;
  private totalTime = 0;
  private lastTimestamp = 0;

  constructor(private callbacks: GameLoopCallbacks) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    this.tick(this.lastTimestamp);
  }

  stop(): void {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  private tick = (timestamp: number): void => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.tick);

    let frameTime = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    if (frameTime > MAX_FRAME_TIME) frameTime = MAX_FRAME_TIME;

    this.accumulator += frameTime;

    while (this.accumulator >= FIXED_DT) {
      this.callbacks.update(FIXED_DT, this.totalTime);
      this.totalTime += FIXED_DT;
      this.accumulator -= FIXED_DT;
    }

    this.callbacks.render(this.accumulator / FIXED_DT);
  };

  get elapsed(): number {
    return this.totalTime;
  }
}
