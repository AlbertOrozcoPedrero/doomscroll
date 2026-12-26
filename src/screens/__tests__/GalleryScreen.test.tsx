/** Gallery (main menu): every picture in the game, by category and girl, with filters and a big view. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import { GIRL_ART, POST_ART } from '../../components/postArt.generated';
import { GIFT_GIRLS } from '../../game/giftShop';
import { BAD_PIC_IDS, BOY_PIC_IDS } from '../../game/artIds.generated';
import { CHARACTER_MAP } from '../../game/characters';
import { BAD_KINDS, BAD_POSTS } from '../../game/deck';
import { galleryGroups, GalleryScreen } from '../GalleryScreen';

describe('galleryGroups', () => {
  it('has every picture of the game once, each girl under her category', () => {
    const groups = galleryGroups();
    const all = Object.values(POST_ART).flatMap((l) => l ?? []);
    const key = (l: unknown[]) => l.map((x) => JSON.stringify(x)).sort();
    expect(key(groups.flatMap((g) => g.girls.filter((x) => CHARACTER_MAP[x.id]?.who !== 'boy' && !BAD_KINDS.some((k) => BAD_POSTS[k].who === x.id)).flatMap((x) => x.pics)))).toEqual(key(all));
    // every boy's picture made so far is on his page
    expect(groups.flatMap((g) => g.girls.filter((x) => CHARACTER_MAP[x.id]?.who === 'boy').flatMap((x) => x.pics))).toHaveLength(BOY_PIC_IDS.length);
    for (const g of GIFT_GIRLS) {
      if (!GIRL_ART[g.id]) continue;
      const group = groups.find((x) => x.type === g.category)!;
      expect(group.girls.find((x) => x.id === g.id)!.pics).toEqual(GIRL_ART[g.id]);
    }
  });
});

describe('galleryGroups: bad posts', () => {
  it('has every bad-post girl under Ads, with all her pictures', () => {
    const ads = galleryGroups().find((g) => g.type === 'ads')!;
    for (const k of BAD_KINDS) {
      const girl = ads.girls.find((x) => x.id === BAD_POSTS[k].who)!;
      expect(girl.role).toBe(BAD_POSTS[k].name);
      expect(girl.pics).toHaveLength(BAD_PIC_IDS[k]!.length);
    }
  });
});

describe('GalleryScreen', () => {
  it('an album of covers by category; a cover opens their pictures, and a picture opens big', async () => {
    // (Android asks the last screen that listens first)
    const handlers: ((e: never) => boolean | null | undefined)[] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, h) => {
      handlers.push(h);
      return { remove: () => void handlers.splice(handlers.indexOf(h), 1) };
    });
    await render(<GalleryScreen onBack={jest.fn()} />);
    expect(screen.getByTestId('gallery-cover-freya')).toBeTruthy();
    expect(screen.getByTestId('gallery-cover-finn')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('gallery-type-pets'));
    expect(screen.queryByTestId('gallery-cover-freya')).toBeNull();

    await fireEvent.press(screen.getByTestId('gallery-cover-hana'));
    expect(screen.getByTestId('gallery-profile-hana')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('gallery-pic-hana-0'));
    expect(screen.getByTestId('gallery-viewer').props.accessibilityLabel).toBe('Hana, picture 1');
    await fireEvent.press(screen.getByTestId('gallery-next'));
    expect(screen.getByTestId('gallery-viewer').props.accessibilityLabel).toBe('Hana, picture 2');
    await fireEvent.press(screen.getByTestId('gallery-close'));
    expect(screen.queryByTestId('gallery-viewer')).toBeNull();
    // Android's back: the same, one step at a time
    await fireEvent.press(screen.getByTestId('gallery-pic-hana-0'));
    await act(async () => void [...handlers].reverse().some((h) => h({} as never)));
    expect(screen.queryByTestId('gallery-viewer')).toBeNull();
    expect(screen.getByTestId('gallery-profile-hana')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('gallery-profile-back'));
    expect(screen.queryByTestId('gallery-profile-hana')).toBeNull();
  });
});
