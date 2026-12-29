/** Buys Premium: the store's own window opens over the game. Under it, what it is and its price, or how it went */
import { PREMIUM_COUNT } from '../game/characters';
import { tr } from '../i18n';
import { usePremium } from '../state/premium';
import { StickerButton } from './Sticker';

export function PremiumButton() {
  const { price, at, buy } = usePremium();
  const what = price ? tr`${PREMIUM_COUNT} more characters · ${price}` : tr`${PREMIUM_COUNT} more characters`;
  const sub = { idle: what, busy: tr('One moment…'), waiting: tr('Waiting for the payment to be approved'), failed: tr("It didn't work. Try again") }[at];
  return <StickerButton kind="gold" icon="lock" label={tr('Get Premium')} sub={sub} disabled={at === 'busy'} onPress={() => void buy()} testID="get-premium" />;
}
