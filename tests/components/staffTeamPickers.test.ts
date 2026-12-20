import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { StaffActivityAdapter } from '@/lib/features/staff/featureTypes';
import { StaffPage } from '@/lib/features/staff/ui/StaffWorkspace';

const updateTeam = vi.hoisted(() => vi.fn());
const team = { id: 'existing', name: 'Cellar', memberIds: [], defaultTaskTypes: [], icon: '🍇', description: '' };
const activity = {
  catalog: { getTaskTypeDisplayName: (name: string) => name },
  reads: { getAll: async () => [] },
  ui: { renderStaffSearchOptions: () => null },
} as unknown as StaffActivityAdapter;

vi.mock('@/hooks/useGameState', () => ({
  useGameState: () => ({ teams: [team], staff: [] }),
  useGameStateWithData: () => [],
}));
vi.mock('@/lib/features/staff/services/teamService', () => ({ updateTeam }));
vi.mock('@/lib/features/staff/services/staffService', () => ({}));
vi.mock('@/lib/features/staff/services/teamDefinitions', () => ({}));
vi.mock('@/lib/features/staff/services/staffPresentationService', () => ({}));
vi.mock('@/lib/utils', async () => ({ ...await import('@/lib/utils/utils'), EMOJI_OPTIONS: ['🍇', '🍷'] }));
vi.mock('@/components/ui', async () => ({
  ...await import('@/components/ui/shadCN/button'),
  ...await import('@/components/ui/shadCN/dialog'),
  ...await import('@/components/ui/shadCN/label'),
  ...await import('@/components/ui/shadCN/input'),
}));

afterEach(() => vi.unstubAllGlobals());

it('keeps new-team pickers separate from the selected team and saves edits to the correct team', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const buttons = (selector: string) => [...document.querySelectorAll<HTMLButtonElement>(selector)];
  const click = async (button: HTMLButtonElement) => act(async () => button.click());
  try {
    await act(async () => root.render(createElement(StaffPage, { title: 'Staff', activity })));
    await click(buttons('button').find(button => button.textContent?.includes(team.name))!);
    await click(buttons('button').find(button => button.textContent?.includes('New Team'))!);
    const [draft, existing] = buttons('button[aria-label="Choose team icon"]');
    await click(draft);
    expect(document.querySelectorAll('[role=dialog]')).toHaveLength(1);
    await click(buttons('button[aria-label^="Select team icon"]').find(button => button.textContent === '🍷')!);
    expect(draft.textContent).toBe('🍷');
    expect(existing.textContent).toBe('🍇');
    await click(buttons('button[aria-label="Choose default task types"]')[0]);
    expect(document.querySelectorAll('[role=dialog]')).toHaveLength(1);
    await click(buttons('[role=dialog] .grid button')[0]);
    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(updateTeam).not.toHaveBeenCalled();
    await click(existing);
    await click(buttons('button[aria-label^="Select team icon"]').find(button => button.textContent === '🍷')!);
    expect(updateTeam).toHaveBeenCalledExactlyOnceWith({ ...team, icon: '🍷' });
  } finally {
    act(() => root.unmount());
    host.remove();
  }
});
