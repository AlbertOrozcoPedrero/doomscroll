/** What rarities, filters and hashtags do: under a tooltip that names them, and all of them in the run's menu */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../../game/balance';
import { layersNamed } from '../../game/deck';
import { FRIEND_MAP, friendText } from '../../game/friends';
import { OBJECT_MAP } from '../../game/objects';
import { objectTexts } from '../../game/objectPack';
import { RichText } from '../Chips';
import { RunMenuButton } from '../RunMenu';
import { Tip } from '../Tip';

const named = (id: string) => layersNamed([friendText(FRIEND_MAP[id])], BASE).map((t) => /^\[(\w+:\w+)\]/.exec(t)![1]);

it('explains what a text names, once each and in its order', () => {
  expect(named('motivation.seen.15')).toEqual(['tag:motivation']);
  expect(named('bw.like.4')).toEqual(['filter:bw']);
  expect(named('rarity.like.x1.5')).toEqual(['post:rare', 'post:trending', 'post:viral']);
  expect(named('pets.seen.4')).toEqual([]);
  // (it says it twice: in the feed, in a pack)
  expect(layersNamed(objectTexts(OBJECT_MAP['make.viral'], BASE).map((l) => l.text), BASE)).toHaveLength(1);
});

it('not all of them for "a random rarity, filter or hashtag", nor the one a friend has itself', () => {
  expect(layersNamed(objectTexts(OBJECT_MAP['layer.random'], BASE).map((l) => l.text), BASE)).toEqual([]);
  expect(layersNamed(['[post:viral]: every hit ×1.5 Rush'], BASE)).toEqual([]);
});

it('a tooltip shows them under its text, and nothing if there are none', async () => {
  await render(<><Tip text="[filter:bw] posts" testID="one" /><Tip text="+2 saves" testID="none" /></>);
  expect(screen.getAllByTestId('explained')).toHaveLength(1);
  expect(screen.getByTestId('explained')).toHaveTextContent(/Black & White.*:.*any\s*category/);
});

it('a rarity, a filter and a category in a text: icon and name', async () => {
  await render(<RichText text="[post:viral] posts, [filter:goldhour] ones, [type:pets] posts" />);
  expect(screen.getByTestId('type-name-pets')).toHaveTextContent('Pets');
  expect(screen.getByTestId('edition-viral')).toHaveTextContent('Viral');
  expect(screen.getByTestId('filter-name-goldhour')).toHaveTextContent(/Gold Hour/);
});

it('the run menu between targets: this run and every effect, not this target', async () => {
  await render(<RunMenuButton save={makeSave()} />);
  await fireEvent.press(screen.getByTestId('run-menu'));
  expect(screen.queryByTestId('opt-tab-tonight')).toBeNull();
  expect(screen.getByTestId('opt-run')).toBeTruthy();
  await act(async () => void fireEvent.press(screen.getByTestId('opt-tab-effects')));
  for (const id of ['edition-rare', 'edition-trending', 'edition-viral', 'filter-name-bw', 'filter-name-goldhour', 'filter-name-sparkle']) expect(screen.getByTestId(id)).toBeTruthy();
  expect(screen.getByTestId('opt-effects-tag')).toHaveTextContent(/#relatable.*#motivation.*#duet/);
});
