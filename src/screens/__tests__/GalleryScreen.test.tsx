/** Gallery (main menu): every picture in the game, by category and girl, with filters and a big view. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { GIRL_ART, POST_ART } from '../../components/postArt.generated';
import { GIFT_GIRLS } from '../../game/giftShop';
import { BAD_PIC_IDS } from '../../game/artIds.generated';
import { BAD_KINDS, BAD_POSTS } from '../../game/deck';
import { galleryGroups, GalleryScreen } from '../GalleryScreen';

describe('galleryGroups', () => {
  it('has every picture of the game once, each girl under her category', () => {
    const groups = galleryGroups();
    const all = Object.values(POST_ART).flatMap((l) => l ?? []);
    const key = (l: unknown[]) => l.map((x) => JSON.stringify(x)).sort();
    expect(key(groups.flatMap((g) => g.girls.filter((x) => !BAD_KINDS.some((k) => BAD_POSTS[k].who === x.id)).flatMap((x) => x.pics)))).toEqual(key(all));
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
  it('filters by category and by girl, and opens a picture big', async () => {
    await render(<GalleryScreen onBack={jest.fn()} />);
    expect(screen.getByTestId('gallery-fitness')).toBeTruthy();
    expect(screen.getByTestId('gallery-pets')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('gallery-type-pets'));
    expect(screen.queryByTestId('gallery-fitness')).toBeNull();
    expect(screen.queryByTestId('gallery-girl-freya')).toBeNull();

    await fireEvent.press(screen.getByTestId('gallery-girl-hana'));
    expect(screen.getByTestId('gallery-pets-hana')).toBeTruthy();
    expect(screen.queryByTestId('gallery-pets-pip')).toBeNull();

    await fireEvent.press(screen.getByTestId('gallery-pic-hana-0'));
    expect(screen.getByText(`Pets · 1 of ${GIRL_ART.hana.length}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('gallery-next'));
    expect(screen.getByText(`Pets · 2 of ${GIRL_ART.hana.length}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('gallery-close'));
    expect(screen.queryByTestId('gallery-viewer')).toBeNull();
  });
});
