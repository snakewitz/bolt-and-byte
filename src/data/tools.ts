/** Hotbar tools. */
export interface ToolDef {
  id: string;
  name: string;
  /** Drawing in `ui/icons.ts`. */
  icon: string;
}

export const TOOLS: readonly ToolDef[] = [
  { id: 'hand', name: 'Hands', icon: 'hand' },
  { id: 'ph1', name: 'Phillips PH1', icon: 'ph1' },
  { id: 'ph2', name: 'Phillips PH2', icon: 'ph2' },
  { id: 'hex', name: 'Hex driver', icon: 'hex' },
  { id: 'air', name: 'Compressed air', icon: 'air' },
  { id: 'psutester', name: 'PSU tester', icon: 'psutester' },
  { id: 'esd', name: 'ESD strap', icon: 'esd' },
  { id: 'loupe', name: 'Loupe', icon: 'loupe' },
  { id: 'multimeter', name: 'Multimeter', icon: 'multimeter' },
];
