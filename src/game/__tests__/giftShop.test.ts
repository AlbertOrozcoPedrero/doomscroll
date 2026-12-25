/** The shop's stage 2, Gift: the boxes, opening them (first free), and what's inside working for one night. */
import { makeSave } from '../../../test/fixtures';
import { BASE, getBalance } from '../balance';
import { ctxFromSave } from '../engine';
import { FRIEND_MAP, friendsOn, FRIENDS, friendText, giftDef } from '../friends';
import { giftCost, giftGirl, giftUnread, likeGift, openGift, openGiftWhy, replyGift, rollGift } from '../giftShop';
import { describeBuff } from '../run';
import { ensureShop } from '../shop';
import { SaveData } from '../types';

// (switched off in the game for now: balance gift.on)
beforeAll(() => void (getBalance('normal').gift.on = true));
afterAll(() => void (getBalance('normal').gift.on = false));

const morning = (o: Partial<SaveData> = {}) => ensureShop(makeSave({ day: 3, clout: 50, ...o }));
const box = (s: SaveData, i: number) => s.shop!.gift!.boxes[i].id;

describe('the boxes', () => {
  it('every morning brings 3 boxes with different friends’ effects, none opened', () => {
    const g = morning().shop!.gift!;
    expect(g.boxes).toHaveLength(BASE.gift.boxes);
    expect(new Set(g.boxes.map((x) => x.friend)).size).toBe(g.boxes.length);
    expect(g.boxes.every((x) => !x.opened && FRIEND_MAP[x.friend])).toBe(true);
    expect(g.opened).toBe(0);
  });

  it('are the same for the same run and day, and change the next day', () => {
    expect(rollGift(makeSave({ day: 3 }))).toEqual(rollGift(makeSave({ day: 3 })));
    expect(rollGift(makeSave({ day: 4 })).boxes.map((x) => x.friend)).not.toEqual(rollGift(makeSave({ day: 3 })).boxes.map((x) => x.friend));
  });

  it('a shop from before the gift gets its boxes', () => {
    const s = morning();
    const old = { ...s, shop: { ...s.shop!, gift: undefined } };
    expect(ensureShop(old).shop!.gift!.boxes).toHaveLength(BASE.gift.boxes);
  });

  it('the girls take turns by the day', () => {
    expect(giftGirl({ day: 2 })).not.toBe(giftGirl({ day: 3 }));
  });
});

describe('opening', () => {
  it('the first is free, then 5, then 10', () => {
    let s = morning();
    expect(giftCost(s)).toBe(0);
    s = openGift(s, box(s, 0));
    expect(s.clout).toBe(50);
    expect(giftCost(s)).toBe(BASE.gift.extraBase);
    s = openGift(s, box(s, 1));
    expect(s.clout).toBe(45);
    expect(giftCost(s)).toBe(BASE.gift.extraBase + BASE.gift.extraStep);
    s = openGift(s, box(s, 2));
    expect(s.clout).toBe(35);
    expect(s.shop!.gift!.boxes.every((x) => x.opened)).toBe(true);
  });

  it('an opened box can’t be opened again; no clout, no second box', () => {
    let s = morning({ clout: 3 });
    s = openGift(s, box(s, 0));
    expect(openGiftWhy(s, box(s, 0))).toBe('Opened');
    expect(openGiftWhy(s, box(s, 1))).toBe('Not enough clout');
    expect(openGift(s, box(s, 1))).toBe(s);
  });

  it('what was inside waits for your next night, as that friend’s effect', () => {
    let s = morning({ friends: [] });
    const f = s.shop!.gift!.boxes[0].friend;
    s = openGift(s, box(s, 0));
    expect(s.nextNightBuffs).toEqual([expect.objectContaining({ friend: f })]);
    expect(describeBuff(s.nextNightBuffs[0])).toBe(friendText(giftDef(f, s.shop!.gift!.boxes[0].type)!));
    // tonight it scores like a friend of yours (named as a gift)
    const tonight = ctxFromSave(s).friends;
    expect(tonight.map((x) => x.id)).toEqual([f]);
    expect(tonight[0].label).toMatch(/gift/);
    // and you don't follow it
    expect(s.friends).toEqual([]);
  });

  it('the Test difficulty makes them free', () => {
    let s = morning({ difficulty: 'test', clout: 0 });
    s = openGift(s, box(s, 0));
    expect(giftCost(s)).toBe(0);
  });
});

describe('her category', () => {
  it('a girl’s boxes never hold another category’s friend, and are marked with her category', () => {
    for (let day = 1; day <= 30; day++) {
      const s = makeSave({ day });
      const cat = giftGirl(s).category;
      for (const x of rollGift(s).boxes) {
        const t = FRIEND_MAP[x.friend].target;
        expect(t.kind !== 'type' || t.id === cat).toBe(true);
        expect(x.type).toBe(cat);
      }
    }
  });

  it('a filter / rarity / hashtag gift works on her category’s posts only, and says so', () => {
    const duet = FRIENDS.find((f) => f.target.kind === 'seal' && f.target.id === 'duet' && f.add)!;
    const g = giftDef(duet.id, 'fitness')!;
    const info = { edited: true, category: 'fitness' as const };
    expect(friendsOn([g], { type: 'fitness', seal: 'duet' } as never, info)).toHaveLength(1);
    expect(friendsOn([g], { type: 'pets', seal: 'duet' } as never, { ...info, category: 'pets' })).toHaveLength(0);
    expect(friendText(g)).toMatch(/^\[type:fitness\] /);
    // her category's own friend stays as it is
    const fit = FRIENDS.find((f) => f.target.kind === 'type' && f.target.id === 'fitness')!;
    expect(giftDef(fit.id, 'fitness')!.onlyType).toBeUndefined();
  });

  it('opening one carries her category into tonight', () => {
    let s = morning();
    const i = s.shop!.gift!.boxes.findIndex((x) => FRIEND_MAP[x.friend].target.kind !== 'type');
    s = openGift(s, box(s, i));
    expect(s.nextNightBuffs[0].onlyType).toBe(giftGirl(s).category);
    expect(ctxFromSave(s).friends[0].onlyType).toBe(giftGirl(s).category);
  });

  it('her message is unread until you answer it (once; any of the 3)', () => {
    let s = ensureShop(makeSave({ day: 2 }));
    expect(giftUnread(s)).toBe(1);
    s = replyGift(s, 2);
    expect(s.shop!.gift!.reply).toBe(2);
    expect(giftUnread(s)).toBe(0);
    expect(replyGift(s, 0).shop!.gift!.reply).toBe(2);
    expect(likeGift(s).shop!.gift!.liked).toBe(true);
    expect(likeGift(s).shop!.gift!.reply).toBe(2);
    // opening a box keeps your answer
    expect(openGift(s, s.shop!.gift!.boxes[0].id).shop!.gift!.reply).toBe(2);
  });
});

it('switched off: no box opens, not even the free one', () => {
  getBalance('normal').gift.on = false;
  const s = morning();
  expect(openGift(s, box(s, 0))).toBe(s);
  getBalance('normal').gift.on = true;
});
