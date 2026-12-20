/** Seen hands outside the night: the summary lists tonight's hands; combos (off) aren't shown anywhere. */
import { render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { ctxFromSave, finishNight, likeCurrent, nextPost, startNight } from '../../game/engine';
import { NightOptions } from '../../components/NightOptions';
import { SummaryScreen } from '../SummaryScreen';

function playedNight() {
  const save = makeSave();
  const ctx = ctxFromSave(save);
  let n = startNight(save, 42, ctx);
  n = { ...n, likesLeft: 99 };
  for (let i = 0; i < 40 && !n.ended; i++) {
    n = nextPost(ctx, { ...n, sleepiness: 0 });
    if (i % 4 === 3) n = likeCurrent(n, ctx);
  }
  return { save, night: n, result: finishNight(ctx, { ...n, ended: 'asleep' }) };
}

describe('hands in the menus', () => {
  it('the summary lists every pot cashed out tonight (what cashed it, its streaks, dopamine × Rush = 🧠) and no combos', async () => {
    const { save, result } = playedNight();
    expect(result.hands!.length).toBeGreaterThan(2);
    await render(<SummaryScreen result={{ ...result, passed: true }} save={save} isFirstNight={false} onContinue={() => {}} onNewRun={() => {}} onMenu={() => {}} />);
    expect(screen.getByTestId('summary-hands')).toBeTruthy();
    result.hands!.forEach((_, i) => expect(screen.getByTestId(`summary-hand-${i}`)).toBeTruthy());
    expect(screen.queryByText(/Combos hit/)).toBeNull();
  });

  it('the night menu shows Pots instead of Combos hit', async () => {
    const { save, night } = playedNight();
    await render(<NightOptions visible night={night} save={save} onClose={() => {}} onMainMenu={() => {}} />);
    const { fireEvent } = require('@testing-library/react-native');
    await fireEvent.press(screen.getByTestId('opt-tab-tonight'));
    expect(screen.getByTestId('opt-hands')).toBeTruthy();
    expect(screen.queryByTestId('opt-combos')).toBeNull();
  });
});
