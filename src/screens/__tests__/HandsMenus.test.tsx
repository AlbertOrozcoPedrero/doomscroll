/** Seen hands outside the night: the summary lists tonight's hands; combos (off) aren't shown anywhere. */
import { render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { ctxFromSave, finishNight, nextPost, startNight } from '../../game/engine';
import { NightOptions } from '../../components/NightOptions';
import { SummaryScreen } from '../SummaryScreen';
import { NumbersScreen } from '../NumbersScreen';
import { getBalance } from '../../game/balance';

function playedNight() {
  const save = makeSave({ friends: [] });
  const ctx = ctxFromSave(save);
  let n = startNight(save, 42, ctx);
  for (let i = 0; i < 40 && !n.ended; i++) n = nextPost(ctx, { ...n, sleepiness: 0 });
  return { save, night: n, result: finishNight(ctx, { ...n, ended: 'asleep' }) };
}

describe('hands in the menus', () => {
  it('the summary lists every hand scored tonight (name, chips, Points × Mult = 🧠) and no combos', async () => {
    const { save, result } = playedNight();
    expect(result.hands!.length).toBeGreaterThan(2);
    await render(<SummaryScreen result={{ ...result, passed: true }} save={save} isFirstNight={false} onContinue={() => {}} onNewRun={() => {}} onMenu={() => {}} />);
    expect(screen.getByTestId('summary-hands')).toBeTruthy();
    result.hands!.forEach((_, i) => expect(screen.getByTestId(`summary-hand-${i}`)).toBeTruthy());
    expect(screen.queryByText(/Combos hit/)).toBeNull();
  });

  it('the night menu shows Hands instead of Combos hit', async () => {
    const { save, night } = playedNight();
    await render(<NightOptions visible night={night} save={save} onClose={() => {}} onMainMenu={() => {}} />);
    const { fireEvent } = require('@testing-library/react-native');
    await fireEvent.press(screen.getByTestId('opt-tab-tonight'));
    expect(screen.getByTestId('opt-hands')).toBeTruthy();
    expect(screen.queryByTestId('opt-combos')).toBeNull();
  });

  it('the numbers screen lists the five hands and hides combos', async () => {
    await render(<NumbersScreen b={getBalance('normal')} label="Normal" onBack={() => {}} />);
    for (const name of ['Double', 'Triple', 'Two Doubles', 'Full', 'Poker']) expect(screen.getAllByText(new RegExp(name)).length).toBeGreaterThan(0);
    expect(screen.getByText('Seen hands (posts you see in a row)')).toBeTruthy();
    expect(screen.queryByText(/Combos \(linked/)).toBeNull();
  });
});
