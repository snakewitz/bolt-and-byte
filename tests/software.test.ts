import { describe, expect, it } from 'vitest';
import { simulateBoot, type Rig } from '../src/sim/boot/boot';
import { Rng } from '../src/sim/core/rng';
import { generateJob, applyFault, repairFault } from '../src/sim/jobs/jobs';
import { benchmark, bootDriveOf, cleanMalware, driverSource, emptySw, installDriver, installOs, network, ramTest, smart, softwareIssues } from '../src/sim/software/software';

const rig: Rig = { keyboard: true, mouse: true, lan: true, usb: 'none', ac: true, psuSwitch: true, monitorCable: 'hdmi', monitorPort: 'gpu', monitorSource: 'hdmi' };

/** A healthy customer PC (generate with a dummy fault, then repair it). */
function pc(template = 'gamer') {
  let n = 0;
  const next = (): string => `s${n++}`;
  const g = generateJob(new Rng(5), 2, next, 0, 1, { template, faults: ['dust'] });
  repairFault('dust', g.machine, g.parts, next);
  return g;
}
const boot = (g: ReturnType<typeof pc>, r: Rig = rig, stress = false) => simulateBoot({ m: g.machine, parts: g.parts, rig: r, faults: [], pressed: true, stress });

describe('software layer', () => {
  it('a drive without an OS does not boot; the installer stick boots the installer', () => {
    const g = pc();
    const d = bootDriveOf(g.machine, g.parts)!;
    d.sw = emptySw();
    expect(boot(g).screen).toBe('no-boot');
    expect(boot(g, { ...rig, usb: 'os' }).screen).toBe('installer');
    installOs(d);
    expect(boot(g).screen).toBe('os');
    expect(softwareIssues(g.machine, g.parts)).toEqual(['Chipset driver missing', 'Graphics driver missing', 'Network driver missing']);
  });

  it('drivers come from the stick, or from the internet once the network driver is in', () => {
    const g = pc();
    const d = bootDriveOf(g.machine, g.parts)!;
    installOs(d);
    expect(driverSource(rig, g.machine, g.parts, 'gpu')).toBeNull();
    expect(driverSource({ ...rig, usb: 'drivers' }, g.machine, g.parts, 'lan')).toBe('usb');
    installDriver(d, 'lan');
    expect(driverSource(rig, g.machine, g.parts, 'gpu')).toBe('internet');
    expect(network(rig, g.machine, g.parts).ip).not.toBeNull();
    expect(network({ ...rig, lan: false }, g.machine, g.parts).link).toBe(false);
  });

  it('malware and missing drivers lower the benchmark; XMP raises the memory score', () => {
    const g = pc();
    const res = boot(g);
    const base = benchmark(g.machine, g.parts, res);
    const d = bootDriveOf(g.machine, g.parts)!;
    d.sw = { ...d.sw!, malware: true };
    expect(benchmark(g.machine, g.parts, res).cpu).toBeLessThan(base.cpu);
    cleanMalware(d);
    d.sw!.drivers.gpu = false;
    expect(benchmark(g.machine, g.parts, res).gpu).toBeLessThan(base.gpu / 4);
    d.sw!.drivers.gpu = true;
    g.machine.bios = { xmp: true };
    expect(benchmark(g.machine, g.parts, res).ram).toBeGreaterThan(base.ram);
  });

  it('memory test and SMART reflect hardware faults', () => {
    const g = pc();
    expect(ramTest(g.machine, g.parts).ok).toBe(true);
    applyFault('ram-bad', g.machine, g.parts);
    expect(ramTest(g.machine, g.parts).ok).toBe(false);
    const d = bootDriveOf(g.machine, g.parts)!;
    expect(smart(d).health).toBeGreaterThan(50);
    d.fault = 'ssd-dead';
    expect(smart(d).health).toBe(0);
  });
});
