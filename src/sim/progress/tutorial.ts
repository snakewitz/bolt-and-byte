/** Onboarding: the current objective for the first jobs, derived from the save (no extra state). */
import type { SaveGame } from '../core/save';

export function objective(s: SaveGame, shopOpen: boolean): string | null {
  if (s.jobsDone >= 2) return null;
  const job = s.job;
  if (!job) {
    return shopOpen
      ? 'Goal: repair your first PC. A customer will walk in soon: wait near the counter and press E on them. (Tab > Job > skip time speeds it up.)'
      : 'The shop is closed. Tab > Job > "Skip time" jumps to the next customer.';
  }
  switch (job.state) {
    case 'offered':
      return 'A customer is waiting at the counter. Press E on them and accept the job. Your workbench must be empty.';
    case 'diagnosing':
      return s.build.caseUid
        ? 'Walk to the workbench and press Space. Take cables from the cable cabinet on the wall (E): a power cable from the power strip to the power inlet of the PC (rear) and another to the monitor, plus a video cable (HDMI or DisplayPort) from the PC to the monitor. Turn the monitor on, flip the PSU switch, press the power button on the case front (E). Find the fault (loupe = key 8, PSU tester = key 6), then send a quote in Tab > Job.'
        : 'Your workbench is empty: ask the customer again or check the tablet.';
    case 'repairing':
      return 'Fix it: take replacement parts from the crate (E), swap them with the right screwdriver (keys 1-4), then check with the stress test. Then Tab > Job > "Repair done".';
    case 'waiting-pickup':
      return 'The customer comes back soon (Tab > Job > "Skip time" if you do not want to wait). Talk to them (E) to get paid.';
    default:
      return null;
  }
}
