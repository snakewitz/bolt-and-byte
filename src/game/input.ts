/** Keyboard + mouse state with pointer lock, mouse buttons (Mouse0/1/2), wheel and cursor position. */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  mouseDX = 0;
  mouseDY = 0;
  wheel = 0;
  /** Cursor in normalized device coordinates (-1..1), valid when not pointer-locked. */
  cursorX = 0;
  cursorY = 0;
  locked = false;

  constructor(private canvas: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'F3' || e.code === 'F4' || e.code === 'Tab' || e.code === 'Space') {
        if ((e.target as HTMLElement | null)?.tagName !== 'TEXTAREA' && (e.target as HTMLElement | null)?.tagName !== 'INPUT') e.preventDefault();
      }
      if (e.repeat) return;
      this.down.add(e.code);
      this.pressed.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
    window.addEventListener('mousemove', (e) => {
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
      const r = this.canvas.getBoundingClientRect();
      this.cursorX = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.cursorY = -(((e.clientY - r.top) / r.height) * 2 - 1);
    });
    this.canvas.addEventListener('mousedown', (e) => {
      const code = `Mouse${e.button}`;
      this.down.add(code);
      this.pressed.add(code);
    });
    window.addEventListener('mouseup', (e) => this.down.delete(`Mouse${e.button}`));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.wheel += e.deltaY;
    }, { passive: false });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) this.down.clear();
    });
  }

  requestLock(): void {
    void this.canvas.requestPointerLock();
  }

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  /** True once per key/button press. */
  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  /** Call at end of every frame. */
  endFrame(): void {
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
  }
}
