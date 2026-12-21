/** Onboarding: the current objective for the first jobs, derived from the save (no extra state). */
import type { SaveGame } from '../core/save';

export interface ObjectiveInfo {
  /** Short headline shown all the time. */
  title: string;
  /** Detail steps shown on hover / H. `[Key]` marks a keyboard key. */
  steps: string[];
}

export function objectiveInfo(s: SaveGame, shopOpen: boolean): ObjectiveInfo | null {
  if (s.jobsDone >= 2) return null;
  const job = s.job;
  if (!job) {
    return shopOpen
      ? { title: 'Wait for your first customer', steps: ['Goal: repair your first PC.', 'A customer will walk in soon: wait near the counter and press [E] on them.', '[Tab] > Job > skip time speeds it up.'] }
      : { title: 'The shop is closed', steps: ['The shop is closed.', '[Tab] > Job > "Skip time" jumps to the next customer.'] };
  }
  switch (job.state) {
    case 'offered':
      return { title: 'A customer is waiting', steps: ['A customer is waiting at the counter.', 'Press [E] on them and accept the job.', 'Your workbench must be empty.'] };
    case 'diagnosing':
      return s.build.caseUid
        ? {
            title: 'Find the fault in the PC',
            steps: [
              'Walk to the workbench and press [Space].',
              'Take cables from the cable cabinet on the wall ([E]): a power cable from the power strip to the PC power inlet (rear), plus an HDMI cable from the PC to the monitor.',
              'Turn the monitor on, flip the PSU switch, press the power button on the case front (click with the left mouse button).',
              'Find the fault (loupe = [8], PSU tester = [6]).',
              'Send a quote in [Tab] > Job.',
            ],
          }
        : { title: 'Workbench is empty', steps: ['Your workbench is empty: ask the customer again or check the tablet.'] };
    case 'repairing':
      return { title: 'Repair the PC', steps: ['Fix it: take replacement parts from the crate ([E]).', 'Swap them with the right screwdriver (keys [1]-[4]), then check with the stress test.', '[Tab] > Job > "Repair done".'] };
    case 'waiting-pickup':
      return { title: 'Customer is coming back', steps: ['The customer comes back soon ([Tab] > Job > "Skip time" if you do not want to wait).', 'Talk to them ([E]) to get paid.'] };
    default:
      return null;
  }
}

/** Plain-text form (tests, logs). */
export function objective(s: SaveGame, shopOpen: boolean): string | null {
  const o = objectiveInfo(s, shopOpen);
  return o ? o.steps.join(' ').replace(/[[\]]/g, '') : null;
}
