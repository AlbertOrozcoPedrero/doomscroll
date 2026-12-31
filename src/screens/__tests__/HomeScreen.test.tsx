/** The shop: friends and objects suggested, the voucher, the packs, your bar. */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { dragBy } from '../../../test/gestures';
import { ensureShop } from '../../game/shop';
import { suggestions } from '../../game/friendShop';
import { OBJECT_MAP, objectLabel } from '../../game/objects';
import { useRunStore } from '../../state/runStore';
import { BOSS_MAP, bossFor } from '../../game/run';
import { HomeScreen } from '../HomeScreen';

jest.useFakeTimers();

function App() {
  const save = useRunStore((s) => s.save)!;
  return <HomeScreen save={save} onStart={() => useRunStore.getState().toRound()} />;
}
const settle = (ms = 4000) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

describe('the shop', () => {
  beforeEach(() => {
    const s = ensureShop(makeSave({ day: 2, clout: 20, friends: ['pets.seen.4'] }));
    // (one friend and one object suggested, so every step below runs)
    const shop = { ...s.shop!, friends: [{ id: 'fr2-0-0', friend: 'food.seen.4', sold: false }], objects: [{ id: 'ob2-0-1', object: 'make.viral', sold: false }] };
    useRunStore.setState({ save: { ...s, shop }, screen: { name: 'home' } });
  });
  const save = () => useRunStore.getState().save!;

  it('your bar (and empty slots), two suggestions, the voucher and two packs', async () => {
    await render(<App />);
    expect(screen.getByTestId('friend-shop')).toBeTruthy();
    expect(screen.getByTestId('friend-pets.seen.4')).toBeTruthy();
    expect(screen.getAllByTestId(/^friend-slot-\d$/)).toHaveLength(5);
    expect(screen.getByTestId('friend-offer-food.seen.4')).toBeTruthy();
    expect(screen.getByTestId('object-offer-make.viral')).toBeTruthy();
    expect(screen.getAllByTestId(/^voucher-offer-/)).toHaveLength(1);
    expect(screen.getAllByTestId(/^object-pack-offer-/)).toHaveLength(2);
  });

  it('a card shows the face, @name and Follow; tap it: what the friend does, in a tooltip', async () => {
    await render(<App />);
    const o = save().shop!.friends![0];
    const card = screen.getByTestId(`friend-offer-${o.friend}`);
    expect(card).not.toHaveTextContent(/posts/);
    expect(screen.queryByTestId('friend-tip')).toBeNull();
    await fireEvent.press(card);
    // (the card is measured first; jest can't measure, so the tooltip comes after the fallback's short wait)
    await settle(100);
    expect(screen.getByTestId('friend-tip')).toHaveTextContent(/posts/);
  });

  it('Follow: the friend joins your bar for its price', async () => {
    await render(<App />);
    const o = save().shop!.friends![0];
    await fireEvent.press(screen.getByTestId(`add-${o.friend}`));
    expect(save().friends).toEqual(['pets.seen.4', o.friend]);
    expect(save().clout).toBeLessThan(20);
    expect(screen.getByTestId(`friend-${o.friend}`)).toBeTruthy();
    // followed: it leaves the suggestions
    expect(screen.queryByTestId(`friend-offer-${o.friend}`)).toBeNull();
  });

  it('the voucher says what it does; buy it and there is none until after the boss', async () => {
    useRunStore.setState({ save: { ...save(), clout: 99 } });
    await render(<App />);
    const [first] = save().vouchers!.offers.map((o) => o.key);
    expect(screen.getByTestId('voucher-text')).toHaveTextContent(/\S/);
    await fireEvent.press(screen.getByTestId(`buy-voucher-${first}`));
    expect(save().upgrades[first as 'likes']).toBe(1);
    expect(screen.queryByTestId(`voucher-offer-${first}`)).toBeNull();
    expect(screen.getByTestId('voucher-none')).toBeTruthy();
  });

  it('Block Button: the boss card has Change; it pays, and another boss comes', async () => {
    const s = save();
    useRunStore.setState({ save: ensureShop({ ...s, day: 3, clout: 99, shop: null, upgrades: { ...s.upgrades, block: 1 } }) });
    await render(<App />);
    const boss = bossFor(save(), 3);
    await fireEvent.press(screen.getByTestId('change-boss'));
    expect(bossFor(save(), 3)).not.toBe(boss);
    expect(save().clout).toBe(94);
    expect(screen.getByTestId('boss-ahead')).toHaveTextContent(new RegExp(BOSS_MAP[bossFor(save(), 3)!].name));
    expect(screen.queryByTestId('change-boss')).toBeNull();
  });

  it("Suggested: object cards; Buy puts it in your bar; tap one of yours: Sell for half", async () => {
    await render(<App />);
    const [o] = save().shop!.objects!;
    expect(screen.getByTestId(`object-offer-${o.object}`)).toHaveTextContent(new RegExp(objectLabel(OBJECT_MAP[o.object])));
    expect(screen.getAllByTestId(/^object-slot-\d$/)).toHaveLength(2);
    await fireEvent.press(screen.getByTestId(`buy-${o.object}`));
    expect(save().objects).toEqual([o.object]);
    // bought: it leaves the row
    expect(screen.queryByTestId(`object-offer-${o.object}`)).toBeNull();
    const clout = save().clout;
    // tap it: its name and what it does
    await fireEvent(screen.getByTestId('object-0'), 'accessibilityTap');
    await settle(100); // (it measures where it is)
    expect(screen.getByTestId(`object-info-${o.object}`)).toHaveTextContent(new RegExp(objectLabel(OBJECT_MAP[o.object])));
    // drag it down off the bar: sold
    await dragBy(screen.getByTestId('object-0'), 0, 80);
    expect(save().objects).toEqual([]);
    expect(save().clout).toBeGreaterThan(clout);
  });

  it('an open pack shows your bar: one of your own objects can be used on the posts picked', async () => {
    await render(<App />);
    useRunStore.setState({ save: { ...save(), clout: 50, objects: ['make.viral'] } });
    await fireEvent.press(screen.getByTestId(`open-pack-${save().shop!.objectPacks![0].id}`));
    expect(screen.getByTestId('loadout-bar')).toBeTruthy();
    const [post] = save().objectPack!.posts;
    await fireEvent.press(screen.getByTestId(`pack-post-${post}`));
    await fireEvent(screen.getByTestId('object-0'), 'accessibilityTap');
    await settle(100); // (it measures where it is)
    await fireEvent.press(screen.getByTestId('use-object-0'));
    expect(save().deck!.find((c) => c.id === post)!.rarity).toBe('viral');
    expect(save().objects).toEqual([]);
    // the pack's picks are still there
    expect(save().objectPack!.used).toEqual([]);
  });

  it('Skip closes an object pack at any time', async () => {
    await render(<App />);
    useRunStore.setState({ save: { ...save(), clout: 50 } });
    await fireEvent.press(screen.getByTestId(`open-pack-${save().shop!.objectPacks![0].id}`));
    expect(screen.getByTestId('object-pack')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pack-skip'));
    expect(save().objectPack).toBeNull();
    expect(screen.getByTestId('friend-shop')).toBeTruthy();
  });

  it("Amazin' offer: an object pack opens at once; pick an object and posts in any order, Use when they fit", async () => {
    await render(<App />);
    useRunStore.setState({ save: { ...save(), clout: 50 } });
    const offer = save().shop!.objectPacks![0];
    await fireEvent.press(screen.getByTestId(`open-pack-${offer.id}`));
    expect(screen.getByTestId('object-pack')).toBeTruthy();
    // (known objects, so every step below runs)
    await act(async () => useRunStore.setState({ save: { ...save(), objectPack: { ...save().objectPack!, size: '1of3', objects: ['make.food', 'make.viral', 'make.sparkle'] } } }));
    const pack = save().objectPack!;
    // posts first: up to 3 good ones (a category object can't change a bad post), then the object
    const posts = pack.posts.filter((id) => save().deck!.find((c) => c.id === id)!.type !== 'ads').slice(0, 3);
    expect(posts).toHaveLength(3);
    for (const id of posts) await fireEvent.press(screen.getByTestId(`pack-post-${id}`));
    expect(screen.queryByTestId('pack-use')).toBeNull();
    // an object that takes fewer: it's off, and Use says why
    const i = 1;
    {
      // 3 posts picked: the ones that take fewer are disabled (make.food, up to 3, isn't)
      expect(screen.getByTestId(`pack-object-${i}`)).toBeDisabled();
      expect(screen.getByTestId('pack-object-2')).toBeDisabled();
      expect(screen.getByTestId('pack-object-0')).not.toBeDisabled();
      await fireEvent.press(screen.getByTestId(`pack-object-${i}`));
      expect(screen.getByTestId('pack-use')).toBeDisabled();
      expect(screen.getByTestId('pack-use')).toHaveTextContent('Viral Energy takes 1 post');
      await fireEvent.press(screen.getByTestId(`pack-object-${i}`));
      expect(screen.queryByTestId('pack-tip')).toBeNull();
      // one post: Use is on
      for (const id of posts.slice(1)) await fireEvent.press(screen.getByTestId(`pack-post-${id}`));
      expect(screen.getByTestId(`pack-object-${i}`)).not.toBeDisabled();
      await fireEvent.press(screen.getByTestId(`pack-object-${i}`));
      await settle(100);
      expect(screen.getByTestId('pack-tip')).toBeTruthy();
      expect(screen.getByTestId('pack-use')).toHaveTextContent(/^Use /);
      await fireEvent.press(screen.getByTestId('pack-use'));
      expect(save().deck!.find((c) => c.id === posts[0])!.rarity).toBe('viral');
    }
    // nothing left to pick: a moment to see what it did, and the pack closes by itself
    expect(screen.getByTestId('object-pack')).toBeTruthy();
    expect(screen.queryByTestId('pack-use')).toBeNull();
    await settle(900);
    expect(screen.getByTestId('object-pack')).toBeTruthy();
    await settle(400);
    expect(save().objectPack).toBeNull();
    expect(screen.getByTestId('friend-shop')).toBeTruthy();
    // opened: it left the row
    expect(screen.queryByTestId(`open-pack-${offer.id}`)).toBeNull();
  });

  it('tap an object card: what it does, in a tooltip', async () => {
    await render(<App />);
    const [o] = save().shop!.objects!;
    await fireEvent.press(screen.getByTestId(`object-offer-${o.object}`));
    await settle(100);
    expect(screen.getByTestId('object-tip')).toHaveTextContent(/onscreen/);
  });

  it('one of yours: tap it for what it does; drag it down off the bar to unfollow it for half its price', async () => {
    await render(<App />);
    await fireEvent(screen.getByTestId('friend-pets.seen.4'), 'accessibilityTap');
    await settle(100); // (it measures where it is)
    expect(screen.getByTestId('friend-info-pets.seen.4')).toHaveTextContent(/posts/);
    expect(screen.getByTestId('friend-info-pets.seen.4')).not.toHaveTextContent(/Unfollow/);
    await dragBy(screen.getByTestId('friend-pets.seen.4'), 0, 80);
    expect(save().friends).toEqual([]);
    expect(save().clout).toBe(22);
  });

  it('New set rolls new offers for clout; then straight on to the night, no message in between', async () => {
    await render(<App />);
    const before = suggestions(save().shop).map((x) => x.o.id);
    await fireEvent.press(screen.getByTestId('new-set'));
    expect(save().clout).toBe(16);
    expect(suggestions(save().shop).map((x) => x.o.id)).not.toEqual(before);
    expect(screen.getAllByTestId(/^object-pack-offer-/)).toHaveLength(2);
    expect(screen.getByTestId('to-shop')).toHaveTextContent(/Continue/);
    await fireEvent.press(screen.getByTestId('to-shop'));
    expect(useRunStore.getState().screen).toEqual({ name: 'round' });
  });

  it('the next batch of posts has a boss: its card comes first (tap: what it does), and its face is on Continue', async () => {
    const view = await render(<App />);
    expect(screen.queryByTestId('boss-ahead')).toBeNull();
    expect(screen.queryByTestId('continue-boss')).toBeNull();
    await view.unmount();
    useRunStore.setState({ save: { ...save(), day: 3 } });
    await render(<App />);
    const boss = BOSS_MAP[bossFor(save(), 3)!];
    const card = screen.getByTestId('boss-ahead');
    expect(card).toHaveTextContent(`${boss.name}BOSS`);
    expect(within(screen.getByTestId('friend-cards')).getAllByTestId(/^(boss-ahead|friend-offer-.*|object-offer-.*)$/)[0]).toBe(card);
    expect(within(screen.getByTestId('to-shop')).getByTestId('continue-boss')).toBeTruthy();
    await fireEvent.press(card);
    await waitFor(() => expect(screen.getByTestId('boss-tip')).toHaveTextContent(new RegExp(boss.name)));
  });
});
