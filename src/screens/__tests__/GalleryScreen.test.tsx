/** Gallery (main menu): every picture in the game, by category and girl, with filters and a big view. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { GIRL_ART, POST_ART } from '../../components/postArt.generated';
import { GIFT_GIRLS } from '../../game/giftShop';
import { galleryGroups, GalleryScreen } from '../GalleryScreen';

describe('galleryGroups', () => {
  it('has every picture of the game once, each girl under her category', () => {
    const groups = galleryGroups();
    const all = Object.values(POST_ART).flatMap((l) => l ?? []);
    const key = (l: unknown[]) => l.map((x) => JSON.stringify(x)).sort();
    expect(key(groups.flatMap((g) => g.girls.flatMap((x) => x.pics)))).toEqual(key(all));
    for (const g of GIFT_GIRLS) {
      if (!GIRL_ART[g.id]) continue;
      const group = groups.find((x) => x.type === g.category)!;
      expect(group.girls.find((x) => x.id === g.id)!.pics).toEqual(GIRL_ART[g.id]);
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
