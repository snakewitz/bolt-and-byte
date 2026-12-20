import { Rng } from '../sim/core/rng';
import { bootDevice, mountDevicePart, partOf, randomBrokenDevice, unmountDevicePart } from '../sim/devices/device';
import type { DeviceState, DeviceType } from '../sim/devices/types';

/** Feature-flagged tablet tab: a sample broken device you can diagnose and repair (proof of concept). */
export function renderDeviceLab(body: HTMLElement, type: DeviceType, holder: { dev: DeviceState | null }): void {
  body.replaceChildren();
  const h = document.createElement('h2');
  h.textContent = `${type.name} (beta)`;
  body.appendChild(h);
  const intro = document.createElement('p');
  intro.className = 'muted';
  intro.textContent = 'Experimental second device type. Swap parts until it boots. Not part of the normal jobs yet.';
  body.appendChild(intro);
  const again = document.createElement('button');
  again.textContent = 'New broken console';
  again.addEventListener('click', () => {
    holder.dev = randomBrokenDevice(type, new Rng(Date.now() >>> 0));
    renderDeviceLab(body, type, holder);
  });
  body.appendChild(again);
  const dev = holder.dev;
  if (!dev) return;
  for (const slot of type.slots) {
    const inst = dev.mounts[slot.id];
    const row = document.createElement('div');
    row.className = 'build-line ok';
    row.textContent = `${slot.label}: ${inst ? partOf(type, inst.partId).name : 'empty'}  `;
    const swap = document.createElement('button');
    swap.textContent = inst ? 'Swap for a new one' : 'Insert new part';
    swap.addEventListener('click', () => {
      const part = type.parts.find((p) => p.role === slot.role);
      if (!part) return;
      unmountDevicePart(dev, slot.id);
      mountDevicePart(dev, slot.id, part.id);
      renderDeviceLab(body, type, holder);
    });
    row.appendChild(swap);
    body.appendChild(row);
  }
  const boot = bootDevice(dev);
  const res = document.createElement('div');
  res.className = `build-line ${boot.ok ? 'ok' : 'blocked'}`;
  res.textContent = `Boot test: ${boot.screen.toUpperCase()}. ${boot.messages.join(' ')}`;
  body.appendChild(res);
}
