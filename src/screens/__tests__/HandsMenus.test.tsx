/** Seen hands outside the night: the summary and the night menu list tonight's hands. */
import { render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { ctxFromSave, finishNight, likeCurrent, nextPost, startNight } from '../../game/engine';
import { NightOptions } from '../../components/NightOptions';
import { SummaryScreen } from '../SummaryScreen';

function playedNight() {
  const save = makeSave();
  const ctx = ctxFromSave(save);
  let n = startNight(save, 42, ctx);
  n = { ...n, target: 1e6 };
  for (let i = 0; i < 40 && !n.ended; i++) {
    n = nextPost(ctx, { ...n, sleepiness: 0 });
    n = likeCurrent(n, ctx);
  }
  return { save, night: n, result: finishNight(ctx, { ...n, ended: 'asleep' }) };
}

describe('hands in the menus', () => {
  it('the summary lists every hand scored tonight (its kind, its runs, dopamine × Rush = 🧠)', async () => {
    const { save, result } = playedNight();
    expect(result.hands!.length).toBeGreaterThan(2);
    await render(<SummaryScreen result={{ ...result, passed: true }} save={save} isFirstNight={false} onContinue={() => {}} onNewRun={() => {}} onMenu={() => {}} />);
    expect(screen.getByTestId('summary-hands')).toBeTruthy();
    result.hands!.forEach((_, i) => expect(screen.getByTestId(`summary-hand-${i}`)).toBeTruthy());
  });

  it('the night menu shows the bosses: the next one, none beaten yet', async () => {
    const { save, night } = playedNight();
    await render(<NightOptions visible night={night} save={save} onClose={() => {}} onMainMenu={() => {}} />);
    expect(screen.getByTestId('opt-bosses-beaten')).toHaveTextContent('0 of 8 bosses beaten');
    expect(screen.getByTestId('opt-boss-1')).toHaveTextContent(/Next/);
    expect(screen.queryByTestId('opt-boss-2')).toBeNull();
  });
});
