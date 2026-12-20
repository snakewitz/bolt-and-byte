/** Hotbar tools (placeholders in Phase 1; behaviour arrives with screws in Phase 2). */
export interface ToolDef {
  id: string;
  name: string;
  icon: string;
}

export const TOOLS: readonly ToolDef[] = [
  { id: 'hand', name: 'Hands', icon: '\u270B' },
  { id: 'ph1', name: 'Phillips PH1', icon: '\u{1FA9B}' },
  { id: 'ph2', name: 'Phillips PH2', icon: '\u{1FA9B}' },
  { id: 'hex', name: 'Hex driver', icon: '\u{1F527}' },
  { id: 'air', name: 'Compressed air', icon: '\u{1F4A8}' },
  { id: 'psutester', name: 'PSU tester', icon: '\u{1F50C}' },
  { id: 'esd', name: 'ESD strap', icon: '\u{1F9E4}' },
  { id: 'loupe', name: 'Loupe', icon: '\u{1F50D}' },
  { id: 'multimeter', name: 'Multimeter', icon: '\u{1F4DF}' },
];
