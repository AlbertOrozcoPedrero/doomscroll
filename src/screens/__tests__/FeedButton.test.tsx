/** Your feed opens from every screen of a run that isn't the posts: the shop, each kind of pack, what it paid, the targets, how it ended. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ReactElement } from 'react';
import { makeSave } from '../../../test/fixtures';
import { PACK_KINDS, rollObjectPack } from '../../game/objectPack';
import { ensureShop } from '../../game/shop';
import { NightResult } from '../../game/types';
import { HomeScreen } from '../HomeScreen';
import { PayoutScreen } from '../PayoutScreen';
import { RoundScreen } from '../RoundScreen';
import { SummaryScreen } from '../SummaryScreen';

jest.useFakeTimers();

const nothing = () => {};
const save = ensureShop(makeSave({ day: 2, clout: 50 }));
const result = { day: 2, passed: true, reason: 'target', total: 500, target: 450, earned: 500, postsSeen: 9, liked: 5 } as NightResult;
const end = (over: boolean) => <SummaryScreen result={{ ...result, passed: !over }} save={{ ...save, runOver: over, runWon: !over }} isFirstNight={false} onContinue={nothing} onNewRun={nothing} onMenu={nothing} />;

const SCREENS: [string, ReactElement][] = [
  ['the shop', <HomeScreen save={save} onStart={nothing} />],
  ...(Object.keys(PACK_KINDS) as (keyof typeof PACK_KINDS)[]).map((k): [string, ReactElement] => [`a pack: ${k}`, <HomeScreen save={{ ...save, objectPack: rollObjectPack(save, `t-${k}`, '1of3', k) }} onStart={nothing} />]),
  ['what it paid', <PayoutScreen save={save} result={result} onNext={nothing} />],
  ['the targets', <RoundScreen save={save} onPlay={nothing} />],
  ['game over', end(true)],
  ['the run won', end(false)],
];

it.each(SCREENS)('%s', async (_name, el) => {
  await render(el);
  expect(screen.queryByTestId('run-deck-view')).toBeNull();
  await fireEvent.press(screen.getByTestId('run-feed'));
  expect(screen.getByTestId('run-deck-view')).toBeTruthy();
});
