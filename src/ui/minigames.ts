/** Assembly minigames (DOM overlays). Each returns a quality 0..1 and never blocks progress for good. */
export type SeatKind = 'cpu' | 'ram' | 'gpu';

const el = (html: string, cls: string): HTMLDivElement => {
  const d = document.createElement('div');
  d.className = cls;
  d.innerHTML = html;
  return d;
};

export class Minigames {
  private layer: HTMLDivElement;
  busy = false;

  constructor(root: HTMLElement, private onSound: (kind: 'tick' | 'good' | 'bad') => void) {
    this.layer = el('', 'mg-layer');
    this.layer.hidden = true;
    root.appendChild(this.layer);
  }

  private open(content: HTMLElement): void {
    this.busy = true;
    this.layer.hidden = false;
    this.layer.replaceChildren(content);
  }

  private close(): void {
    this.layer.hidden = true;
    this.layer.replaceChildren();
    this.busy = false;
  }

  /** Quick mode: hold the mouse button on the ring for a moment. */
  quick(title: string): Promise<number> {
    return new Promise((resolve) => {
      const box = el(`<h3>${title}</h3><p>Hold the left mouse button</p><div class="mg-ring"><div class="mg-ring-fill"></div></div>`, 'mg-box');
      const fill = box.querySelector<HTMLDivElement>('.mg-ring-fill')!;
      this.open(box);
      let t = 0;
      let down = false;
      let last = performance.now();
      const stop = (): void => {
        cancelAnimationFrame(raf);
        window.removeEventListener('mouseup', up);
        this.close();
      };
      const up = (): void => {
        down = false;
      };
      box.addEventListener('mousedown', () => (down = true));
      window.addEventListener('mouseup', up);
      const tick = (now: number): void => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        t = down ? t + dt / 0.7 : Math.max(0, t - dt * 2);
        fill.style.setProperty('--p', `${Math.min(1, t) * 360}deg`);
        if (t >= 1) {
          stop();
          this.onSound('good');
          resolve(0.9);
          return;
        }
        raf = requestAnimationFrame(tick);
      };
      let raf = requestAnimationFrame(tick);
    });
  }

  /** Timing bar: stop the marker inside the green zone. rounds = clicks needed. */
  seat(kind: SeatKind): Promise<number> {
    const cfg = { cpu: { title: 'Seat the CPU', hint: 'Line up the triangle, then lower the lever: click when the marker is in the green zone.', zone: 0.2, rounds: 1, speed: 1.1 }, ram: { title: 'Seat the RAM stick', hint: 'Press down on both ends: click in the green zone twice.', zone: 0.2, rounds: 2, speed: 1.3 }, gpu: { title: 'Seat the graphics card', hint: 'Push the card straight into the PCIe slot until the latch clicks.', zone: 0.14, rounds: 1, speed: 1.5 } }[kind];
    return new Promise((resolve) => {
      const box = el(`<h3>${cfg.title}</h3><p>${cfg.hint}</p><div class="mg-bar"><div class="mg-zone"></div><div class="mg-marker"></div></div><button class="mg-btn">Click here / Space</button><div class="mg-sub"></div>`, 'mg-box');
      const marker = box.querySelector<HTMLDivElement>('.mg-marker')!;
      const zoneEl = box.querySelector<HTMLDivElement>('.mg-zone')!;
      const sub = box.querySelector<HTMLDivElement>('.mg-sub')!;
      this.open(box);
      let round = 0;
      let tries = 0;
      let total = 0;
      let pos = 0;
      let dir = 1;
      let zoneC = 0.5;
      let last = performance.now();
      const newZone = (): void => {
        zoneC = 0.25 + Math.random() * 0.5;
        zoneEl.style.left = `${(zoneC - cfg.zone / 2) * 100}%`;
        zoneEl.style.width = `${cfg.zone * 100}%`;
      };
      newZone();
      const hit = (): void => {
        tries++;
        const ok = Math.abs(pos - zoneC) <= cfg.zone / 2;
        if (!ok) {
          this.onSound('bad');
          sub.textContent = 'Not quite - try again';
          return;
        }
        this.onSound('tick');
        total += tries === 1 ? 1 : tries === 2 ? 0.8 : 0.6;
        tries = 0;
        round++;
        if (round >= cfg.rounds) {
          cleanup();
          this.onSound('good');
          resolve(total / cfg.rounds);
          return;
        }
        sub.textContent = `${round}/${cfg.rounds} done`;
        newZone();
      };
      const key = (e: KeyboardEvent): void => {
        if (e.code === 'Space') {
          e.preventDefault();
          hit();
        }
      };
      const cleanup = (): void => {
        cancelAnimationFrame(raf);
        window.removeEventListener('keydown', key, true);
        this.close();
      };
      box.querySelector('.mg-btn')!.addEventListener('click', hit);
      window.addEventListener('keydown', key, true);
      const tick = (now: number): void => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        pos += dir * cfg.speed * dt;
        if (pos > 1) { pos = 1; dir = -1; }
        if (pos < 0) { pos = 0; dir = 1; }
        marker.style.left = `${pos * 100}%`;
        raf = requestAnimationFrame(tick);
      };
      let raf = requestAnimationFrame(tick);
    });
  }

  /** Thermal paste: hold to squeeze a pea-sized dot in the middle of the CPU, release to stop. */
  paste(): Promise<number> {
    return new Promise((resolve) => {
      const box = el('<h3>Apply thermal paste</h3><p>Hold the mouse button to squeeze, release for a pea-sized dot in the center.</p><canvas width="260" height="260"></canvas><div class="mg-sub"></div>', 'mg-box');
      const cv = box.querySelector<HTMLCanvasElement>('canvas')!;
      const sub = box.querySelector<HTMLDivElement>('.mg-sub')!;
      const g = cv.getContext('2d')!;
      this.open(box);
      let r = 0;
      let down = false;
      let at = { x: 130, y: 130 };
      let done = false;
      const ideal = 22;
      const draw = (): void => {
        g.fillStyle = '#2a2d33';
        g.fillRect(0, 0, 260, 260);
        g.fillStyle = '#b9bcc4';
        g.fillRect(40, 40, 180, 180);
        g.strokeStyle = '#7a8088';
        g.strokeRect(40.5, 40.5, 179, 179);
        g.strokeStyle = 'rgba(80,200,120,.7)';
        g.beginPath();
        g.arc(130, 130, ideal, 0, 7);
        g.stroke();
        if (r > 0) {
          g.fillStyle = '#e8e8ee';
          g.beginPath();
          g.arc(at.x, at.y, r, 0, 7);
          g.fill();
        }
      };
      const pos = (e: MouseEvent): { x: number; y: number } => {
        const b = cv.getBoundingClientRect();
        return { x: ((e.clientX - b.left) / b.width) * 260, y: ((e.clientY - b.top) / b.height) * 260 };
      };
      cv.addEventListener('mousedown', (e) => {
        if (done) return;
        down = true;
        at = pos(e);
        r = 2;
      });
      window.addEventListener('mouseup', finish);
      let raf = 0;
      const self = this;
      function finish(): void {
        if (!down || done) return;
        down = false;
        done = true;
        cancelAnimationFrame(raf);
        window.removeEventListener('mouseup', finish);
        const off = Math.hypot(at.x - 130, at.y - 130) / 60;
        const size = Math.abs(r - ideal) / ideal;
        const q = Math.max(0.2, 1 - Math.min(1, off) * 0.5 - Math.min(1, size) * 0.5);
        sub.textContent = q > 0.8 ? 'Perfect' : q > 0.55 ? 'Good enough' : 'A bit messy';
        self.onSound(q > 0.55 ? 'good' : 'bad');
        setTimeout(() => {
          self.close();
          resolve(q);
        }, 650);
      }
      const tick = (): void => {
        if (down) r = Math.min(70, r + 0.55);
        draw();
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
  }

  /** Cooler mount: tighten the four screws in a cross pattern (diagonal pairs). */
  cooler(): Promise<number> {
    return new Promise((resolve) => {
      const box = el('<h3>Mount the cooler</h3><p>Tighten the four screws in a cross pattern: opposite corners one after another.</p><div class="mg-cross"></div><div class="mg-sub"></div>', 'mg-box');
      const cross = box.querySelector<HTMLDivElement>('.mg-cross')!;
      const sub = box.querySelector<HTMLDivElement>('.mg-sub')!;
      const order: number[] = [];
      const done = new Set<number>();
      for (let i = 0; i < 4; i++) {
        const b = document.createElement('button');
        b.className = 'mg-screw';
        b.style.left = i % 2 ? '70%' : '10%';
        b.style.top = i < 2 ? '10%' : '70%';
        b.addEventListener('click', () => {
          if (done.has(i)) return;
          done.add(i);
          order.push(i);
          b.classList.add('on');
          this.onSound('tick');
          if (done.size === 4) {
            // good: 2nd screw is diagonal to the 1st (indices 0&3, 1&2) and the 4th diagonal to the 3rd
            const diag = (a: number, c: number): boolean => a + c === 3;
            const q = diag(order[0]!, order[1]!) && diag(order[2]!, order[3]!) ? 1 : 0.7;
            sub.textContent = q === 1 ? 'Even pressure' : 'Uneven pressure - works, but not ideal';
            this.onSound(q === 1 ? 'good' : 'bad');
            setTimeout(() => {
              this.close();
              resolve(q);
            }, 600);
          }
        });
        cross.appendChild(b);
      }
      this.open(box);
    });
  }
}
