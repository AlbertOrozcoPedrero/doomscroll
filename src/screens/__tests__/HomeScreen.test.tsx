/** Shop interactions: buy an offer, open a pack, pick from the carousel. */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { dragBy } from '../../../test/gestures';
import { describeChoice, ensureShop, PACK_MAP } from '../../game/shop';
import { getBalance } from '../../game/balance';
import { setShopStage, suggestions } from '../../game/friendShop';
import { useRunStore } from '../../state/runStore';
import { DragPayload, useDrag } from '../../state/drag';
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

/** drag this onto BUY (jest can't measure: BUY's rect is set by hand); `label`: what BUY says */
async function dropOnBuy(d: DragPayload, label: string) {
  await act(async () => useDrag.getState().start(d, 10, 10));
  expect(screen.getByTestId('zone-shop-buy')).toHaveTextContent(new RegExp(label));
  await act(async () => {
    useDrag.getState().setRect('shop-buy', { x: 0, y: 100, w: 390, h: 60 });

    useDrag.getState().move(-999, -999); // (the finger comes from outside the zone: it's armed)
    useDrag.getState().move(200, 130);
  });
  await act(async () => void useDrag.getState().end());
}

beforeEach(() => {
  // (the shop's stage 2, the grid: the Friends stage has its own tests below)
  useRunStore.setState({ save: setShopStage(ensureShop(makeSave({ day: 2, clout: 100000, history: ['played'] })), 'shop'), screen: { name: 'home' } });
});

describe('shop', () => {
  it('tap an offer: its details in a popover pointing at it (no Buy: a hint says to drag it up onto BUY)', async () => {
    await render(<App />);
    const offer = useRunStore.getState().save!.shop!.offers[0];
    await fireEvent(screen.getByTestId(`offer-${offer.id}`), 'accessibilityTap');
    await settle(100);
    expect(screen.getByTestId(`detail-offer-${offer.id}`)).toBeTruthy();
    expect(screen.getByTestId('drag-hint')).toHaveTextContent(/drag it up onto BUY/);
    expect(screen.queryByTestId('offer-sheet')).toBeNull();
    expect(useRunStore.getState().save!.shop!.offers[0].sold).toBe(false);
    await fireEvent.press(screen.getByTestId('shop-detail-close'));
    expect(screen.queryByTestId(`detail-offer-${offer.id}`)).toBeNull();
  });

  it('drag an offer onto BUY (over your profile): bought; BUY says why it can\'t take one', async () => {
    const base = useRunStore.getState().save!;
    useRunStore.setState({ save: { ...base, shop: { ...base.shop!, offers: [{ id: 'oA', kind: 'phone', key: 'likes', sold: false }, { id: 'oB', kind: 'phone', key: 'coffee', sold: false }] } } });
    await render(<App />);
    const before = useRunStore.getState().save!.upgrades.likes;
    await dropOnBuy({ kind: 'offer', id: 'oA', offerKind: 'phone', key: 'likes' }, 'BUY');
    expect(useRunStore.getState().save!.upgrades.likes).toBe(before + 1);
    expect(useRunStore.getState().save!.shop!.offers[0].sold).toBe(true);
    await dropOnBuy({ kind: 'offer', id: 'oA', offerKind: 'phone', key: 'likes' }, 'Sold');
    // not enough clout
    useRunStore.setState((st) => ({ save: { ...st.save!, clout: 0 } }));
    const coffee = useRunStore.getState().save!.upgrades.coffee;
    await dropOnBuy({ kind: 'offer', id: 'oB', offerKind: 'phone', key: 'coffee' }, 'Not enough clout');
    expect(useRunStore.getState().save!.upgrades.coffee).toBe(coffee);
  });

  it('drag a pack onto OPEN: it opens in place of the grid (your profile stays)', async () => {
    await render(<App />);
    const pack = useRunStore.getState().save!.shop!.packs[0];
    // tap: the pack's details
    await fireEvent(screen.getByTestId(`pack-${pack.id}`), 'accessibilityTap');
    await settle(100);
    expect(screen.getByTestId(`detail-pack-${pack.id}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('shop-detail-close'));
    await dropOnBuy({ kind: 'pack', id: pack.id }, 'OPEN');
    expect(useRunStore.getState().save!.openPack).toBeTruthy();
    // the opening plays first (tap skips it), then the cards come in where the grid was
    expect(screen.getByTestId('pack-opening')).toBeTruthy();
    expect(screen.queryByTestId('shop-pack')).toBeNull();
    await fireEvent.press(screen.getByTestId('pack-reveal'));
    await settle(1500);
    expect(screen.queryByTestId('pack-opening')).toBeNull();
    expect(screen.getByTestId('shop-pack')).toBeTruthy();
    expect(screen.queryByTestId('shop-grid')).toBeNull();
    expect(screen.getByTestId('profile-row')).toBeTruthy();
    expect(screen.getByTestId('start-night')).toBeTruthy();
    // while it's open, another pack can't be opened
    await act(async () => useDrag.getState().start({ kind: 'pack', id: useRunStore.getState().save!.shop!.packs[1].id }, 10, 10));
    expect(screen.getByTestId('zone-shop-buy')).toHaveTextContent('Finish the open pack');
    await act(async () => useDrag.getState().cancel());
  });

  it('a Boost pack: its card is used over your profile (USE), used up with a burst, then the pick is spent; the last pick closes the pack', async () => {
    const s0 = useRunStore.getState().save!;
    const choices = ['pets:see', 'food:like'].map((k) => describeChoice('category', k, s0));
    useRunStore.setState({ save: { ...s0, openPack: { id: 'p1', pack: PACK_MAP['category-viral'], choices, picksLeft: 2, taken: [] } } });
    await render(<App />);
    await act(async () => useDrag.getState().start({ kind: 'card', key: 'pets:see', choiceKind: 'category' }, 10, 10));
    expect(screen.getByTestId('zone-pack-take')).toHaveTextContent('USE');
    expect(screen.queryByTestId('zone-pack-use')).toBeNull();
    await act(async () => {
      useDrag.getState().setRect('pack-take', { x: 0, y: 100, w: 390, h: 60 });
      useDrag.getState().move(-999, -999);
      useDrag.getState().move(200, 130);
    });
    await act(async () => void useDrag.getState().end());
    // the burst plays first
    expect(screen.getByTestId('consuming-pets:see')).toBeTruthy();
    expect(useRunStore.getState().save!.openPack!.picksLeft).toBe(2);
    await settle(1500);
    expect(screen.queryByTestId('consuming-pets:see')).toBeNull();
    expect(useRunStore.getState().save!.openPack!.picksLeft).toBe(1);
    expect(screen.queryByTestId('shop-card-pets:see')).toBeNull();
    expect(screen.getByTestId('shop-card-food:like')).toBeTruthy();
    await act(async () => useDrag.getState().start({ kind: 'card', key: 'food:like', choiceKind: 'category' }, 10, 10));
    await act(async () => {
      useDrag.getState().setRect('pack-take', { x: 0, y: 100, w: 390, h: 60 });
      useDrag.getState().move(200, 130);
    });
    await act(async () => void useDrag.getState().end());
    await settle(1500);
    expect(useRunStore.getState().save!.openPack).toBeNull();
    expect(screen.getByTestId('shop-grid')).toBeTruthy();
  });

  it('your algorithm (upgrades so far) opens from the floating •••', async () => {
    await render(<App />);
    await fireEvent.press(screen.getByTestId('algorithm-button'));
    expect(screen.getByTestId('algorithm-sheet')).toBeTruthy();
    expect(screen.getByTestId('algorithm-likes')).toBeTruthy();
  });

  it('Skip closes the pack', async () => {
    await render(<App />);
    const id = useRunStore.getState().save!.shop!.packs[0].id;
    await dropOnBuy({ kind: 'pack', id }, 'OPEN');
    await fireEvent.press(screen.getByTestId('pack-reveal'));
    await settle(1500);
    await fireEvent.press(screen.getByTestId('pack-skip'));
    expect(useRunStore.getState().save!.openPack).toBe(null);
  });
});

describe('shop stage 1: Friends', () => {
  beforeEach(() => {
    const s = ensureShop(makeSave({ day: 2, clout: 20, friends: ['pets.seen.4'], history: ['played'] }));
    // (one friend and one object suggested, so every step below runs)
    const shop = { ...s.shop!, friends: [{ id: 'fr2-0-0', friend: 'food.seen.4', sold: false }], objects: [{ id: 'ob2-0-1', object: 'make.viral', sold: false }] };
    useRunStore.setState({ save: { ...s, shop }, screen: { name: 'home' } });
  });
  const save = () => useRunStore.getState().save!;

  it('a morning opens on Friends: your bar (and empty slots), two suggestions, the voucher and two packs, no grid', async () => {
    await render(<App />);
    expect(screen.getByTestId('friend-shop')).toBeTruthy();
    expect(screen.queryByTestId('shop-grid')).toBeNull();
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
    expect(screen.getByTestId('voucher-text')).toHaveTextContent(/\d/);
    await fireEvent.press(screen.getByTestId(`buy-voucher-${first}`));
    expect(save().upgrades[first as 'likes']).toBe(1);
    expect(screen.queryByTestId(`voucher-offer-${first}`)).toBeNull();
    expect(screen.getByTestId('voucher-none')).toBeTruthy();
  });

  it("Suggested: object cards; Buy puts it in your bar; tap one of yours: Sell for half", async () => {
    await render(<App />);
    const [o] = save().shop!.objects!;
    expect(screen.getByTestId(`object-offer-${o.object}`)).toHaveTextContent(new RegExp(o.object.replace('.', '\\.')));
    expect(screen.getAllByTestId(/^object-slot-\d$/)).toHaveLength(2);
    await fireEvent.press(screen.getByTestId(`buy-${o.object}`));
    expect(save().objects).toEqual([o.object]);
    // bought: it leaves the row
    expect(screen.queryByTestId(`object-offer-${o.object}`)).toBeNull();
    const clout = save().clout;
    // tap it: its name and what it does
    await fireEvent(screen.getByTestId('object-0'), 'accessibilityTap');
    await settle(100); // (it measures where it is)
    expect(screen.getByTestId(`object-info-${o.object}`)).toHaveTextContent(new RegExp(o.object.replace('.', '\\.')));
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
      expect(screen.getByTestId('pack-use')).toHaveTextContent('make.viral takes 1 post');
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
    // nothing left to pick: the pack stays open (it never closes by itself); Done, in the fan's place, closes it
    expect(screen.getByTestId('object-pack')).toBeTruthy();
    expect(screen.queryByTestId('pack-use')).toBeNull();
    await fireEvent.press(screen.getByTestId('pack-done'));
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
    expect(save().clout).toBe(18);
    expect(suggestions(save().shop).map((x) => x.o.id)).not.toEqual(before);
    expect(screen.getAllByTestId(/^object-pack-offer-/)).toHaveLength(2);
    expect(screen.getByTestId('to-shop')).toHaveTextContent(/Continue/);
    expect(screen.queryByTestId('gift-badge')).toBeNull();
    await fireEvent.press(screen.getByTestId('to-shop'));
    expect(screen.queryByTestId('gift-shop')).toBeNull();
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

  it('a save left in the gift chat is back at Friends', async () => {
    useRunStore.setState({ save: setShopStage(save(), 'gift') });
    await render(<App />);
    expect(screen.getByTestId('friend-shop')).toBeTruthy();
  });
});

// switched off in the game for now (balance gift.on): its code is still tested
describe('shop stage 2: Gift', () => {
  afterEach(() => void (getBalance('normal').gift.on = false));
  beforeEach(() => {
    getBalance('normal').gift.on = true;
    useRunStore.setState({ save: setShopStage(ensureShop(makeSave({ day: 2, clout: 20, history: ['played'] })), 'gift'), screen: { name: 'home' } });
  });
  const save = () => useRunStore.getState().save!;

  it('a chat with her: a selfie, then 3 presents; the first is free, she types and answers with what it was', async () => {
    await render(<App />);
    expect(screen.getByTestId('gift-shop')).toBeTruthy();
    expect(screen.getByTestId(/^gift-girl-/)).toBeTruthy();
    // her "good morning" is waiting, with 3 answers; nothing else until you answer
    expect(screen.getAllByText(/morning/i).length).toBeGreaterThan(0);
    expect(screen.getByTestId('gift-answers')).toBeTruthy();
    expect(screen.queryByTestId('gift-boxes')).toBeNull();
    await settle(5000);
    expect(screen.queryByTestId('gift-boxes')).toBeNull();
    await fireEvent.press(screen.getByTestId('gift-answer-1'));
    expect(save().shop!.gift!.reply).toBe(1);
    expect(screen.queryByTestId('gift-answers')).toBeNull();
    // then her messages arrive one by one, each after "typing…"
    await settle(200);
    await settle(400);
    expect(screen.getByTestId('gift-typing')).toBeTruthy();
    // (each message's timers start once the one before it is on screen)
    for (let i = 0; i < 10; i++) await settle(1000);
    expect(screen.getByTestId('gift-selfie')).toBeTruthy();
    expect(screen.queryByTestId('gift-typing')).toBeNull();
    // a double tap on her selfie likes it (one tap doesn't)
    await fireEvent.press(screen.getByTestId('gift-selfie'));
    await settle(500);
    await fireEvent.press(screen.getByTestId('gift-selfie'));
    expect(save().shop!.gift!.liked).toBeFalsy();
    await fireEvent.press(screen.getByTestId('gift-selfie'));
    expect(save().shop!.gift!.liked).toBe(true);
    expect(screen.getByTestId('gift-liked')).toBeTruthy();
    const [a, b2] = save().shop!.gift!.boxes;
    expect(screen.getByTestId(`gift-${a.id}`)).toHaveTextContent(/FREE/);
    await fireEvent.press(screen.getByTestId(`gift-${a.id}`));
    expect(save().clout).toBe(20);
    expect(save().nextNightBuffs).toEqual([expect.objectContaining({ friend: a.friend })]);
    // the box is open; she types, then says what it was; the others now cost
    expect(screen.getByTestId(`gift-open-${a.id}`)).toBeTruthy();
    // no message from you (the box opens where it is): she types, then answers
    expect(screen.queryByText(/one 👀/)).toBeNull();
    await settle(400);
    expect(screen.getByTestId('gift-typing')).toBeTruthy();
    for (let i = 0; i < 4; i++) await settle(1000);
    expect(screen.getByTestId('gift-reply')).toHaveTextContent(/posts/);
    expect(screen.getByTestId(`gift-${b2.id}`)).toHaveTextContent(/5/);
    await fireEvent.press(screen.getByTestId(`gift-${b2.id}`));
    expect(save().clout).toBe(15);
    // tap an opened one: what it does, tonight only
    await fireEvent.press(screen.getByTestId(`gift-open-${a.id}`));
    await settle(100);
    expect(screen.getByTestId('gift-tip')).toHaveTextContent(/next target only/);
  });

  it('is the last stage, and only forward: no shop, no way back; Night shows once the free gift is open', async () => {
    await render(<App />);
    expect(screen.queryByTestId('to-shop')).toBeNull();
    expect(screen.queryByTestId('to-friends')).toBeNull();
    expect(screen.queryByTestId('gift-night')).toBeNull();
    await fireEvent.press(screen.getByTestId('gift-answer-0'));
    for (let i = 0; i < 10; i++) await settle(1000);
    const [a] = save().shop!.gift!.boxes;
    await fireEvent.press(screen.getByTestId(`gift-${a.id}`));
    expect(screen.getByTestId('gift-night')).toHaveTextContent(/Night 2/);
  });
});
