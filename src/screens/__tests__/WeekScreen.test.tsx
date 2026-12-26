/**
 * The week screen as a story: tap a day's bar to see that day (its selfie, none for a day still to come),
 * then tap today to come back.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { skipRewardFor } from '../../game/run';
import { WeekScreen } from '../WeekScreen';

jest.useFakeTimers();

const show = (save = makeSave({ day: 3, history: ['played', 'skipped'] })) =>
  render(<WeekScreen save={save} onPlay={jest.fn()} onSkip={jest.fn()} onExit={jest.fn()} />);

describe('week screen: bosses and Skip', () => {
  it('a weekend boss is one line; tapping it shows what it does', async () => {
    await show();
    expect(screen.queryByTestId('boss-tip')).toBeNull();
    await fireEvent.press(screen.getByTestId('boss-minor'));
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    expect(screen.getByTestId('boss-tip')).toBeTruthy();
  });

  it('Skip shows only what it pays', async () => {
    await show();
    expect(screen.getByTestId('skip-night')).toBeTruthy();
    expect(screen.queryByText(/right away/)).toBeNull();
  });

  it('Skip says what you get next night, never just "Bonus"', async () => {
    const saves = Array.from({ length: 40 }, (_, i) => makeSave({ seed: i + 1, day: 3, history: ['played', 'skipped'] }));
    const paying = (what: 'likes' | 'seenAdd') => saves.find((s) => {
      const r = skipRewardFor(s);
      return r.kind === 'buff' && !!r.buff[what];
    })!;
    for (const what of ['likes', 'seenAdd'] as const) {
      const r = skipRewardFor(paying(what));
      const view = await show(paying(what));
      expect(screen.getByTestId('skip-card')).toHaveTextContent(what === 'likes' ? /\+\d+\s*(likes|hands?)/ : new RegExp(`\\+${r.kind === 'buff' ? r.buff.seenAdd : ''}`));
      expect(screen.queryByText(/Bonus/)).toBeNull();
      await view.unmount();
    }
  });
});

describe('week screen: tonight\'s effects', () => {
  it('sit under the header, and only while you look at tonight', async () => {
    const save = makeSave({ day: 3, history: ['played', 'skipped'] });
    await show({ ...save, nextNightBuffs: [{ source: 'gift', friend: 'pets.seen.4' }] });
    expect(screen.getByTestId('week-buffs')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('day-1'));
    expect(screen.queryByTestId('week-buffs')).toBeNull();
  });
});

describe('week screen: the days behind you', () => {
  it('every one is stamped: DONE if you beat it (a boss too), SKIP if you skipped it', async () => {
    await show(makeSave({ day: 7, history: ['played', 'skipped', 'played', 'skipped', 'played', 'played'] }));
    [1, 3, 5, 6].forEach((d) => expect(screen.getByTestId(`week-stamp-${d}`)).toHaveTextContent('DONE'));
    [2, 4].forEach((d) => expect(screen.getByTestId(`week-stamp-${d}`)).toHaveTextContent('SKIP'));
    expect(screen.queryByTestId('week-stamp-7')).toBeNull();
  });
});

describe('week screen: seeing another day', () => {
  it('opens on tonight, with her selfie; the arrow (what you see) and the box (today) both on today', async () => {
    await show();
    expect(screen.getByTestId('tonight-target')).toBeTruthy();
    expect(screen.getByTestId('week-selfie')).toBeTruthy();
    expect(screen.getByTestId('week-arrow-3')).toBeTruthy();
    expect(screen.getByTestId('week-today-3')).toBeTruthy();
  });

  it('a past day shows its selfie and how it went', async () => {
    await show();
    await fireEvent.press(screen.getByTestId('day-1'));
    expect(screen.getByTestId('week-target')).toBeTruthy();
    expect(screen.queryByTestId('tonight-target')).toBeNull();
    expect(screen.getByTestId('week-arrow-1')).toBeTruthy();
    expect(screen.queryByTestId('week-arrow-3')).toBeNull();
    expect(screen.getByTestId('week-today-3')).toBeTruthy();
    expect(screen.getByTestId('week-selfie')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('day-2'));
    expect(screen.getByTestId('week-selfie')).toBeTruthy();
  });

  it('a day still to come has no picture yet; tapping today returns to tonight', async () => {
    await show();
    await fireEvent.press(screen.getByTestId('day-5'));
    expect(screen.getByTestId('week-target')).toBeTruthy();
    expect(screen.queryByTestId('week-selfie')).toBeNull();
    expect(screen.queryByTestId('tonight-target')).toBeNull();
    await fireEvent.press(screen.getByTestId('day-3'));
    expect(screen.getByTestId('tonight-target')).toBeTruthy();
    expect(screen.getByTestId('week-selfie')).toBeTruthy();
  });
});
