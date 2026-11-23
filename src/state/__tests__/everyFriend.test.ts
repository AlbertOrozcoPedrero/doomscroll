/**
 * One effect test per friend: with the friend vs. without, in the situation that triggers it, the outcome
 * differs the way its text says. Friends that act outside the night are tested through the run store (the
 * path the shop / week screens use). The last test fails if any friend in FRIEND_MAP has no effect test.
 */
import { makeNight, makeSave, postOf } from '../../../test/fixtures';
import { applyLike, applySeen, AppState } from '../../game/apps';
import { getBalance } from '../../game/balance';
import { TYPES } from '../../game/content';
import { activeBoss, ctxFromSave, finishNight, foreseeCount, likeCurrent, nextPost, startNight, upcomingPosts } from '../../game/engine';
import { dispatch } from '../../game/events';
import { FRIEND_MAP, friendHooks, PAIRS, pairPartner } from '../../game/friends';
import { allItemKeys, itemInfo } from '../../game/items';
import { countersOf, nightCategory, runInfo } from '../../game/runInfo';
import { ensureShop, packCost } from '../../game/shop';
import { NightState, Post, SaveData, TypeId } from '../../game/types';
import { useRunStore } from '../runStore';

const B = getBalance('normal');
const V = B.friendFx;
const R = B.friendRules;
const covered = new Set<string>();
const cover = (...ids: string[]) => ids.forEach((id) => covered.add(id));

const GOOD = TYPES.filter((t) => t.positive).map((t) => t.id) as TypeId[];
const save = (friends: string[] = [], o: Partial<SaveData> = {}) => makeSave({ friends, items: [], ...o });
const stateOf = (s: SaveData, night: Partial<NightState> = {}, o: Partial<AppState> = {}): AppState => ({
  seenCount: 0,
  likedCount: 0,
  activeCombos: [],
  firstOfType: false,
  night: { ...makeNight(s), ...night },
  run: runInfo(s),
  ...o,
});
/** Seen / Like of a post worth 10, with these friends (and this night / state) */
const seenOf = (s: SaveData, p: Post, night: Partial<NightState> = {}, o: Partial<AppState> = {}) => applySeen(friendHooks(s.friends, runInfo(s)), 10, p, stateOf(s, night, o));
const likeOf = (s: SaveData, p: Post, night: Partial<NightState> = {}, o: Partial<AppState> = {}) => applyLike(friendHooks(s.friends, runInfo(s)), 10, p, stateOf(s, night, o));
/** 🧠 a share of this post gives through friends' share handlers */
const shareGain = (s: SaveData, p: Post) => {
  const ctx = ctxFromSave(s);
  const n = makeNight(s);
  return dispatch(ctx, ctx.apps, n, { type: 'share', post: p, friend: 'x' }).earned - n.earned;
};
const sharePost = (type: TypeId) => postOf({ type, share: { kind: 'dopamine', amount: 10 } });
const other = (types: TypeId[]) => GOOD.find((t) => !types.includes(t))!;
/** Runs an event over many dice and counts how often `hit` is true */
const trials = (s: SaveData, night: Partial<NightState>, ev: Parameters<typeof dispatch>[3], hit: (n: NightState) => boolean, k = 60) => {
  const ctx = ctxFromSave(s);
  let c = 0;
  for (let i = 0; i < k; i++) if (hit(dispatch(ctx, ctx.apps, { ...makeNight(s), ...night, eventSeq: i }, ev))) c++;
  return c;
};
const store = (s: SaveData) => {
  useRunStore.setState({ save: s, screen: { name: 'home' } });
  return useRunStore.getState;
};
const passedResult = (s: SaveData, earned = 100000) => finishNight(ctxFromSave(s), { ...makeNight(s), ended: 'asleep', earned });
const BOSS_DAY = 7;

describe('category and pair friends', () => {
  for (const t of GOOD) {
    const o = other([t, pairPartner(t)]);
    it(`${t}: Lurker / Fan / Spammer add +${V.catAdd} on their category only`, () => {
      cover(`${t}-see`, `${t}-like`, `${t}-share`);
      expect(seenOf(save([`${t}-see`]), postOf({ type: t }))).toBe(10 + V.catAdd);
      expect(seenOf(save([`${t}-see`]), postOf({ type: o }))).toBe(10);
      expect(likeOf(save([`${t}-like`]), postOf({ type: t }))).toBe(10 + V.catAdd);
      expect(likeOf(save([`${t}-like`]), postOf({ type: o }))).toBe(10);
      expect(shareGain(save([`${t}-share`]), sharePost(t))).toBe(V.catAdd);
      expect(shareGain(save([`${t}-share`]), sharePost(o))).toBe(0);
      expect(shareGain(save(), sharePost(t))).toBe(0);
    });
  }
  for (const p of PAIRS) {
    const [a, b] = p.types;
    const o = other(p.types);
    it(`${p.name}: Lurker / Fan / Spammer +${V.pairAdd}, Addict / Superfan / Influencer ×${V.pairMult} on both categories`, () => {
      cover(`${p.id}-see`, `${p.id}-like`, `${p.id}-share`, `${p.id}-seex`, `${p.id}-likex`, `${p.id}-sharex`);
      for (const t of [a, b]) {
        expect(seenOf(save([`${p.id}-see`]), postOf({ type: t }))).toBe(10 + V.pairAdd);
        expect(likeOf(save([`${p.id}-like`]), postOf({ type: t }))).toBe(10 + V.pairAdd);
        expect(shareGain(save([`${p.id}-share`]), sharePost(t))).toBe(V.pairAdd);
        expect(seenOf(save([`${p.id}-seex`]), postOf({ type: t }))).toBe(Math.round(10 * V.pairMult));
        expect(likeOf(save([`${p.id}-likex`]), postOf({ type: t }))).toBe(Math.round(10 * V.pairMult));
        expect(shareGain(save([`${p.id}-sharex`]), sharePost(t))).toBe(Math.round(10 * (V.pairMult - 1)));
      }
      expect(seenOf(save([`${p.id}-see`, `${p.id}-seex`]), postOf({ type: o }))).toBe(10);
      expect(shareGain(save([`${p.id}-share`, `${p.id}-sharex`]), sharePost(o))).toBe(0);
    });
  }
});

describe('the other friends of the first roster', () => {
  it('The Plug / Group Chat / Hall Monitor: +1 like / share / report every night', () => {
    cover('plug', 'groupchat', 'hallmonitor');
    const plain = startNight(save());
    expect(startNight(save(['plug'])).likesLeft).toBe(plain.likesLeft + V.charge);
    expect(startNight(save(['groupchat'])).shareCharges).toBe(plain.shareCharges + V.charge);
    expect(startNight(save(['hallmonitor'])).reportsLeft).toBe(plain.reportsLeft + V.charge);
  });

  it('The Networker / Clout Chaser / Connector: +N per friend you have', () => {
    cover('networker', 'cloutchaser', 'connector');
    expect(seenOf(save(['networker', 'pets-like']), postOf({ type: 'memes' }))).toBe(10 + 2 * V.perFriend);
    expect(likeOf(save(['cloutchaser', 'pets-see']), postOf({ type: 'memes' }))).toBe(10 + 2 * V.perFriend);
    expect(shareGain(save(['connector', 'pets-see']), sharePost('memes'))).toBe(2 * V.perFriend);
  });

  it('The Zen One / Premium One / Therapist: Doom news / Ads / Your ex never show up', () => {
    cover('zen', 'premium', 'therapist');
    // feed posts only: playable-ad (game) posts are sponsored, not the Ads category
    const types = (s: SaveData) => new Set(upcomingPosts(ctxFromSave(s), makeNight(s), 400).filter((p) => !p.playable && !p.appAd).map((p) => p.type));
    const plain = types(save());
    for (const [id, t] of [['zen', 'news'], ['premium', 'ads'], ['therapist', 'ex']] as const) {
      expect(plain.has(t)).toBe(true);
      expect(types(save([id])).has(t)).toBe(false);
    }
  });

  it('The Algorithm / Hype Beast / Reposter: +N on any post', () => {
    cover('algorithm', 'hypebeast', 'reposter');
    expect(seenOf(save(['algorithm']), postOf({ type: 'memes' }))).toBe(10 + V.anyAdd);
    expect(likeOf(save(['hypebeast']), postOf({ type: 'memes' }))).toBe(10 + V.anyAdd);
    expect(shareGain(save(['reposter']), sharePost('memes'))).toBe(V.anyAdd);
  });

  it('Your dad: every post Seen ×3', () => {
    cover('dad');
    expect(seenOf(save(['dad']), postOf({ type: 'food' }))).toBe(10 * V.anyMult);
  });

  it('Your mum: takes a share of any post that gives 🧠', () => {
    cover('mum');
    const s = save(['mum']);
    const n = makeNight(s);
    expect(require('../../game/engine').shareTargets(ctxFromSave(s), n, sharePost('crypto'))).toEqual(['mum']);
    expect(require('../../game/engine').shareTargets(ctxFromSave(save()), n, sharePost('crypto'))).toEqual([]);
  });

  it('The Snoop / Insider / Oracle / Your grandpa: reveal N more upcoming posts', () => {
    cover('snoop', 'insider', 'oracle', 'grandpa');
    expect(foreseeCount(ctxFromSave(save()))).toBe(0);
    expect(foreseeCount(ctxFromSave(save(['snoop'])))).toBe(V.foresee);
    expect(foreseeCount(ctxFromSave(save(['insider'])))).toBe(V.foreseeBig);
    expect(foreseeCount(ctxFromSave(save(['oracle'])))).toBe(V.foreseeRare);
    expect(foreseeCount(ctxFromSave(save(['grandpa'])))).toBe(Math.min(B.foresee.max, V.foreseeLegend));
  });
});

describe('friends that read the night', () => {
  it('The Gambler: every 8th post, a chance of an item (never on other posts, never without him)', () => {
    cover('gambler');
    const got = (n: NightState) => n.items.length > 0;
    const ev = { type: 'seen' as const, post: postOf({ type: 'pets' }), firstOfType: false };
    expect(trials(save(['gambler']), { seenCount: R.gamblerEvery, items: [] }, ev, got)).toBeGreaterThan(10);
    expect(trials(save(['gambler']), { seenCount: R.gamblerEvery - 1, items: [] }, ev, got)).toBe(0);
    expect(trials(save(), { seenCount: R.gamblerEvery, items: [] }, ev, got)).toBe(0);
  });

  it('The Ice Cream Kid: Seen +N on the first post, less after', () => {
    cover('icecream');
    expect(seenOf(save(['icecream']), postOf({ type: 'pets' }), {}, { seenCount: 0 })).toBe(10 + V.icecream);
    expect(seenOf(save(['icecream']), postOf({ type: 'pets' }), {}, { seenCount: 2 })).toBe(10 + V.icecream - 2);
  });

  it('The Simp: reports turn into likes', () => {
    cover('simp');
    const plain = startNight(save());
    const n = startNight(save(['simp']));
    expect(n.reportsLeft).toBe(0);
    expect(n.likesLeft).toBe(plain.likesLeft + plain.reportsLeft * V.simp);
  });

  it('The Math Nerd: Like +N on posts 1, 2, 3, 5, 8…', () => {
    cover('mathnerd');
    expect(likeOf(save(['mathnerd']), postOf({ type: 'pets', index: 4 }))).toBe(10 + V.mathnerd);
    expect(likeOf(save(['mathnerd']), postOf({ type: 'pets', index: 3 }))).toBe(10);
  });

  it('The Regular: every 6th like ×N', () => {
    cover('regular');
    expect(likeOf(save(['regular']), postOf({ type: 'pets' }), {}, { likedCount: R.regularEvery - 1 })).toBe(10 * V.regular);
    expect(likeOf(save(['regular']), postOf({ type: 'pets' }), {}, { likedCount: R.regularEvery - 2 })).toBe(10);
  });

  it('The Stargazer: a like sometimes levels its category', () => {
    cover('stargazer');
    const ev = { type: 'like' as const, post: postOf({ type: 'pets' }), firstOfType: true };
    const up = (n: NightState) => (n.runDelta.catLike?.pets ?? 0) > 0;
    expect(trials(save(['stargazer']), {}, ev, up)).toBeGreaterThan(5);
    expect(trials(save(), {}, ev, up)).toBe(0);
  });

  it('The Glow Guru: a rare post goes viral when it shows up', () => {
    cover('glowguru');
    const rare = postOf({ type: 'pets', rarity: 'rare' });
    const go = (s: SaveData) => {
      const ctx = ctxFromSave(s);
      const n = makeNight(s, { current: rare });
      return dispatch(ctx, ctx.apps, n, { type: 'seen', post: n.posts[n.index], firstOfType: true }).posts[n.index].rarity;
    };
    expect(go(save(['glowguru']))).toBe('viral');
    expect(go(save())).toBe('rare');
  });

  it('The Doomer: Seen +N per bad post seen tonight', () => {
    cover('doomer');
    expect(seenOf(save(['doomer']), postOf({ type: 'pets' }), { typeSeen: { news: 2, ex: 1, pets: 5 } })).toBe(10 + 3 * V.doomer);
    expect(seenOf(save(), postOf({ type: 'pets' }), { typeSeen: { news: 2 } })).toBe(10);
  });

  it('The Tarot Girl: an item every night', () => {
    cover('tarot');
    // a pack item won at night opens right away (a pending pack) instead of going into the bag
    const got = (n: NightState) => n.items.length + (n.pendingPacks?.length ?? 0);
    expect(got(startNight(save(['tarot'])))).toBe(got(startNight(save())) + V.tarot);
  });

  it('The Psychic: like and share post 6 → a legend item', () => {
    cover('psychic');
    const p = postOf({ type: 'pets', index: R.psychicSlot - 1, liked: true, shared: true, share: { kind: 'dopamine', amount: 5 } });
    const got = (s: SaveData) => {
      const ctx = ctxFromSave(s);
      return dispatch(ctx, ctx.apps, makeNight(s, { items: [] }), { type: 'share', post: p, friend: 'x' }).items;
    };
    expect(got(save(['psychic'])).map((k) => itemInfo(k).rarity)).toEqual(['legend']);
    expect(got(save())).toEqual([]);
  });

  it('The Loner: ×(1 + N per empty slot)', () => {
    cover('loner');
    expect(seenOf(save(['loner']), postOf({ type: 'pets' }), {}, {})).toBe(Math.round(10 * (1 + V.loner * (B.friends.slots - 1))));
  });

  it('The Stunt Kid: Seen +N, −2 likes', () => {
    cover('stuntkid');
    expect(seenOf(save(['stuntkid']), postOf({ type: 'pets' }))).toBe(10 + V.stuntkid);
    expect(startNight(save(['stuntkid'])).likesLeft).toBe(startNight(save()).likesLeft - R.stuntLikes);
  });

  it('The Hater: the first report levels your most-liked category', () => {
    cover('hater');
    const go = (s: SaveData) => {
      const ctx = ctxFromSave(s);
      return dispatch(ctx, ctx.apps, { ...makeNight(s), reportedCount: 1, typeLiked: { food: 2, pets: 1 } }, { type: 'report', post: postOf({ type: 'news' }) }).runDelta.catLike?.food ?? 0;
    };
    expect(go(save(['hater']))).toBe(V.hater);
    expect(go(save())).toBe(0);
  });

  it('The Screenshotter: the first like also saves the post, free', () => {
    cover('screenshotter');
    const go = (s: SaveData) => {
      const ctx = ctxFromSave(s);
      const n = makeNight(s, { current: postOf({ type: 'pets' }), savesLeft: 0 });
      return likeCurrent(n, ctx).saved.length;
    };
    expect(go(save(['screenshotter']))).toBe(1);
    expect(go(save())).toBe(0);
  });

  it('Your grandma: boss nights have no boss', () => {
    cover('grandma');
    expect(activeBoss(save([], { day: BOSS_DAY }))).not.toBeNull();
    expect(activeBoss(save(['grandma'], { day: BOSS_DAY }))).toBeNull();
  });

  it('The Minimalist: Like +N per like left', () => {
    cover('minimalist');
    expect(likeOf(save(['minimalist']), postOf({ type: 'pets' }), { likesLeft: 4 })).toBe(10 + 4 * V.minimalist);
  });

  it('The Like / Report / Share Saver and The Sponsor: 🧠 at night end', () => {
    cover('likesaver', 'reportsaver', 'sharesaver', 'sponsor');
    const total = (s: SaveData) => finishNight(ctxFromSave(s), { ...makeNight(s), ended: 'asleep', likesLeft: 2, reportsLeft: 3, shareCharges: 1 }).total;
    const plain = total(save());
    expect(total(save(['likesaver'])) - plain).toBe(2 * V.likesaver);
    expect(total(save(['reportsaver'])) - plain).toBe(3 * V.reportsaver);
    expect(total(save(['sharesaver'])) - plain).toBe(1 * V.sharesaver);
    expect(total(save(['sponsor'])) - plain).toBe(V.sponsor);
  });

  it('The Planner / Trendsetter: the category of the night', () => {
    cover('planner', 'trendsetter');
    const s = save(['planner']);
    const cat = nightCategory(s.seed, s.day);
    const off = GOOD.find((t) => t !== cat)!;
    expect(likeOf(s, postOf({ type: cat }))).toBe(10 + V.planner);
    expect(likeOf(s, postOf({ type: off }))).toBe(10);
    expect(seenOf(save(['trendsetter']), postOf({ type: cat }))).toBe(Math.round(10 * V.trendsetter));
    expect(seenOf(save(['trendsetter']), postOf({ type: off }))).toBe(10);
  });

  it('The Early Bird: the first post counts its Seen again; The Party Animal: the next posts count ×2', () => {
    cover('earlybird', 'partyanimal');
    let seed = 1;
    while (startNight(save([], { seed })).posts[0].viewReward <= 0) seed++;
    const v = startNight(save([], { seed })).posts[0].viewReward;
    expect(startNight(save(['earlybird'], { seed })).posts[0].viewReward).toBe(v * (1 + V.earlybird));
    expect(startNight(save(['partyanimal'], { seed })).posts[0].viewReward).toBe(v * R.partyMult);
  });

  it('The Hacker: posts 2–5 count their Seen twice', () => {
    cover('hacker');
    let seed = 1;
    const second = (s: SaveData) => {
      const ctx = ctxFromSave(s);
      return nextPost(ctx, { ...startNight(s), battery: 100, sleepiness: 0 }).posts[1].viewReward;
    };
    while (second(save([], { seed })) <= 0) seed++;
    expect(second(save(['hacker'], { seed }))).toBe(second(save([], { seed })) * (1 + V.hacker));
    expect(startNight(save(['hacker'], { seed })).posts[0].viewReward).toBe(startNight(save([], { seed })).posts[0].viewReward);
  });

  it('The Stan / Witch: Like +N per like of that category / item used this run', () => {
    cover('stan', 'witch');
    expect(likeOf(save(['stan'], { runCounts: { seen: {}, liked: { pets: 3 }, shared: {} } }), postOf({ type: 'pets' }))).toBe(10 + 3 * V.stan);
    expect(likeOf(save(['witch'], { runCounters: { itemsUsed: 2, refreshes: 0, packsSkipped: 0, postsSeen: 0 } }), postOf({ type: 'pets' }))).toBe(10 + 2 * V.witch);
  });

  it('The Ramen Guy: Seen ×N, fading', () => {
    cover('ramen');
    const s = save(['ramen'], { friendState: { ramen: { nights: 0, since: 0 } } });
    expect(seenOf(s, postOf({ type: 'pets' }))).toBe(Math.round(10 * V.ramen));
  });

  it('The Situationship: Like +N, and leaves after some like', () => {
    cover('situationship');
    expect(likeOf(save(['situationship']), postOf({ type: 'pets' }))).toBe(10 + V.situationship);
    const ev = { type: 'like' as const, post: postOf({ type: 'pets' }), firstOfType: true };
    const left = (n: NightState) => !!n.left?.includes('situationship');
    expect(trials(save(['situationship']), {}, ev, left)).toBeGreaterThan(2);
    expect(trials(save(), {}, ev, left)).toBe(0);
  });
});

describe('friends that act in the shop, mornings and skips (through the run store)', () => {
  const withPack = (s: SaveData, packId: string) => {
    const x = ensureShop({ ...s, dopamine: 100000 });
    return { ...x, shop: { ...x.shop!, packs: [{ id: 'pk', packId, sold: false }] } };
  };

  it('The Dreamer: opening a pack gives a random item (and says so)', () => {
    cover('dreamer');
    const run = store(withPack(save(['dreamer'], { day: 2 }), 'items'));
    run().openPack('pk');
    expect(run().save!.items).toHaveLength(1);
    expect(run().save!.friendNotices?.[0]).toMatchObject({ friend: 'dreamer', item: run().save!.items[0] });
    const plain = store(withPack(save([], { day: 2 }), 'items'));
    plain().openPack('pk');
    expect(plain().save!.items).toHaveLength(0);
  });

  it('The Coach: Boost packs are free', () => {
    cover('coach');
    const s = withPack(save(['coach'], { day: 3 }), 'category');
    expect(packCost(s, 'category')).toBe(0);
    const run = store(s);
    run().openPack('pk');
    expect(run().save!.dopamine).toBe(s.dopamine);
    expect(run().save!.friendNotices?.[0]).toMatchObject({ friend: 'coach' });
    const p = withPack(save([], { day: 3 }), 'category');
    const plain = store(p);
    plain().openPack('pk');
    expect(plain().save!.dopamine).toBeLessThan(p.dopamine);
  });

  it('The Picky One: closing a pack without a card counts, and adds to likes', () => {
    cover('picky');
    const run = store(withPack(save(['picky'], { day: 2 }), 'items'));
    run().openPack('pk');
    run().closePack();
    expect(countersOf(run().save!).packsSkipped).toBe(1);
    expect(likeOf(run().save!, postOf({ type: 'pets' }))).toBe(10 + V.picky);
  });

  it('The Shopaholic: each refresh adds to likes', () => {
    cover('shopaholic');
    const run = store(ensureShop(save(['shopaholic'], { day: 2, dopamine: 100000 })));
    run().reroll();
    run().reroll();
    expect(countersOf(run().save!).refreshes).toBe(2);
    expect(likeOf(run().save!, postOf({ type: 'pets' }))).toBe(10 + 2 * V.shopaholic);
  });

  it('The Nostalgic: each skipped night multiplies', () => {
    cover('nostalgic');
    const run = store(save(['nostalgic'], { day: 2, history: ['played'] }));
    run().skipNight();
    expect(seenOf(run().save!, postOf({ type: 'pets' }))).toBe(Math.round(10 * (1 + V.nostalgic)));
  });

  it('The Bookworm: +N saves, 1 fewer each night, leaves at 0 (and says so)', () => {
    cover('bookworm');
    expect(startNight(save(['bookworm'])).savesLeft).toBe(startNight(save()).savesLeft + V.bookworm);
    const run = store(save(['bookworm'], { day: 2, history: ['played'] }));
    for (let i = 0; i < V.bookworm; i++) {
      // skip non-boss nights only
      useRunStore.setState({ save: { ...run().save!, day: 2 } });
      run().skipNight();
    }
    expect(run().save!.friends).not.toContain('bookworm');
    expect(run().save!.friendNotices?.some((n) => n.friend === 'bookworm' && n.text === 'Left you')).toBe(true);
  });

  it('Your little brother: copies an item every morning (and says so)', () => {
    cover('littlebro');
    const key = allItemKeys()[0];
    const s = save(['littlebro'], { items: [key] });
    const run = store(s);
    run().bankNight(passedResult(s));
    expect(run().save!.items).toEqual([key, key]);
    expect(run().save!.friendNotices?.[0]).toMatchObject({ friend: 'littlebro', item: key });
    const p = save([], { items: [key] });
    const plain = store(p);
    plain().bankNight(passedResult(p));
    expect(plain().save!.items).toEqual([key]);
  });

  it('The Ride-or-Die: a near miss doesn\'t end the run; then they leave', () => {
    cover('rideordie');
    const near = (s: SaveData) => finishNight(ctxFromSave(s), { ...makeNight(s), ended: 'asleep', earned: Math.ceil(makeNight(s).target * 0.8) });
    const s = save(['rideordie']);
    const run = store(s);
    run().bankNight(near(s));
    expect(run().save!.runOver).toBe(false);
    expect(run().save!.friends).toEqual([]);
    const p = save();
    const plain = store(p);
    plain().bankNight(near(p));
    expect(plain().save!.runOver).toBe(true);
  });

  it('The Wrestler: unfriended on a boss night, that boss is off (and says so)', () => {
    cover('wrestler');
    const run = store(save(['wrestler'], { day: BOSS_DAY }));
    expect(activeBoss(run().save!)).not.toBeNull();
    run().unfriend('wrestler');
    expect(activeBoss(run().save!)).toBeNull();
    expect(run().save!.friendNotices?.[0]).toMatchObject({ friend: 'wrestler' });
    const day2 = store(save(['wrestler'], { day: 2 }));
    day2().unfriend('wrestler');
    expect(day2().save!.bossOffDay).toBeUndefined();
  });

  it('The Ghost: unfriended after 2 nights, a rare friend you don\'t have takes his place', () => {
    cover('ghost');
    const run = store(save(['ghost', 'pets-see'], { friendState: { ghost: { nights: R.ghostNights, since: 0 }, 'pets-see': { nights: 0, since: 0 } } }));
    run().unfriend('ghost');
    const fr = run().save!.friends;
    expect(fr).toHaveLength(2);
    expect(FRIEND_MAP[fr[1]].rarity).toBe('rare');
    const early = store(save(['ghost', 'pets-see'], { friendState: { ghost: { nights: R.ghostNights - 1, since: 0 } } }));
    early().unfriend('ghost');
    expect(early().save!.friends).toEqual(['pets-see']);
  });
});

describe('every friend has an effect test', () => {
  it('no friend in FRIEND_MAP is left out', () => {
    expect(Object.keys(FRIEND_MAP).filter((id) => !covered.has(id))).toEqual([]);
  });
});
