/** Fault catalog. Data only: how each fault looks to the customer, to tools, and how it gets fixed. */
export type FaultId = 'psu-dead' | 'psu-weak' | 'gpu-short' | 'ram-bad' | 'ram-loose' | 'eps-missing' | 'pcie-missing' | 'paste-dried' | 'dust' | 'ssd-dead' | 'fp-misplugged';

export interface FaultDef {
  id: FaultId;
  name: string;
  /** Relative chance when generating a job. */
  weight: number;
  minTier: number;
  /** What the customer says (symptoms only, never the cause). */
  symptoms: string[];
  /** What a loupe shows (null = nothing visible). */
  sign: string | null;
  /** Knowledge-base text for the tablet (shown with hints on). */
  kb: string;
  /** The correct repair in plain words. */
  fix: string;
  /** Labor price for the fair quote. */
  labor: number;
  /** A replacement part is needed (category). */
  replaces?: 'psu' | 'gpu' | 'ram' | 'storage';
}

export const FAULTS: Record<FaultId, FaultDef> = {
  'psu-dead': { id: 'psu-dead', name: 'Dead power supply', weight: 10, minTier: 1, symptoms: ['It is completely dead. No lights, no fans, nothing.', 'I press the power button and absolutely nothing happens.'], sign: null, kb: 'No board standby LED and no fan at all with AC and switch on? Test the PSU with the PSU tester or swap in a known-good unit.', fix: 'Replace the power supply.', labor: 35, replaces: 'psu' },
  'psu-weak': { id: 'psu-weak', name: 'Weak power supply', weight: 8, minTier: 2, symptoms: ['It works for a while, then suddenly turns itself off when I play.', 'Random shutdowns, especially when the computer is busy.'], sign: null, kb: 'Runs idle but dies under load? Run the stress test and test the PSU: voltage sags under load.', fix: 'Replace the power supply.', labor: 35, replaces: 'psu' },
  'gpu-short': { id: 'gpu-short', name: 'Shorted graphics card', weight: 7, minTier: 2, symptoms: ['There is a click and everything switches off the moment I press the button.', 'It starts for half a second and dies again.'], sign: 'Burn marks around the power stage of the graphics card.', kb: 'Instant shutdown at power-on? Remove the graphics card and try again; inspect it with the loupe.', fix: 'Replace the graphics card.', labor: 35, replaces: 'gpu' },
  'ram-bad': { id: 'ram-bad', name: 'Faulty memory stick', weight: 9, minTier: 1, symptoms: ['Black screen and the computer beeps at me.', 'The fans spin but I never get a picture, and it beeps.'], sign: 'One memory chip has a cracked corner.', kb: 'DRAM LED and beep code: reseat the RAM. Still failing? Test sticks one at a time.', fix: 'Replace the bad memory stick.', labor: 30, replaces: 'ram' },
  'ram-loose': { id: 'ram-loose', name: 'Memory not seated', weight: 8, minTier: 1, symptoms: ['I moved the PC and now it just beeps and shows nothing.', 'Black screen with beeping since I cleaned inside.'], sign: 'The memory sticks sit slightly crooked in their slots.', kb: 'DRAM LED after the PC was moved or opened: take the RAM out and push it back in until both clips click.', fix: 'Reseat the memory.', labor: 15 },
  'eps-missing': { id: 'eps-missing', name: 'CPU power cable unplugged', weight: 8, minTier: 1, symptoms: ['Fans spin but the screen stays black, no beeps.', 'The lights come on, the fans spin, and nothing else happens.'], sign: 'The 8-pin CPU power cable is hanging loose.', kb: 'Fans run, CPU LED lit? The board is not getting CPU power: check the 8-pin EPS cable.', fix: 'Plug in the CPU power cable.', labor: 10 },
  'pcie-missing': { id: 'pcie-missing', name: 'Graphics power cable unplugged', weight: 8, minTier: 1, symptoms: ['No picture at all, but everything seems to be running.', 'The monitor says no signal. I changed my graphics card recently.'], sign: 'The PCIe power cable is not connected to the graphics card.', kb: 'VGA LED lit with a powerful graphics card? Check its PCIe power cables.', fix: 'Plug in the graphics card power cable.', labor: 10 },
  'paste-dried': { id: 'paste-dried', name: 'Dried-out thermal paste', weight: 8, minTier: 2, symptoms: ['It gets really slow and then shuts down when I game.', 'The fan is loud and the computer switches off by itself after a while.'], sign: 'The thermal paste is dry and crumbly.', kb: 'Hot CPU and shutdowns under load? Remove the cooler, clean the old paste, apply fresh paste.', fix: 'Remove the cooler and apply fresh thermal paste.', labor: 30 },
  dust: { id: 'dust', name: 'Dust-clogged cooler', weight: 8, minTier: 1, symptoms: ['It sounds like a jet engine and shuts off when it gets busy.', 'It has been getting slower and hotter for months.'], sign: 'A thick felt of dust is blocking the CPU cooler.', kb: 'Loud fans, high temperatures, nothing else wrong? Clean the cooler with compressed air.', fix: 'Clean the cooler with compressed air.', labor: 20 },
  'ssd-dead': { id: 'ssd-dead', name: 'Dead drive', weight: 8, minTier: 1, symptoms: ['It starts, but says there is no bootable device.', 'I get a black screen asking me to insert boot media.'], sign: null, kb: 'POST works but no boot drive found? Check the cables, then try another drive.', fix: 'Replace the drive.', labor: 30, replaces: 'storage' },
  'fp-misplugged': { id: 'fp-misplugged', name: 'Front-panel header misplugged', weight: 7, minTier: 1, symptoms: ['The power button does nothing, although a small light is on on the board.', 'I cannot turn it on any more since a friend rebuilt the front of it.'], sign: 'The front-panel cable sits on the wrong pins.', kb: 'Board standby LED on but the button is dead? Unplug and re-seat the case front-panel connector.', fix: 'Re-plug the front-panel connector.', labor: 10 },
};
