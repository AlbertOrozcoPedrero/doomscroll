/**
 * Your feed, from every screen of a run that isn't the posts (what it paid, the shop, its packs, the three targets, how it
 * ended): always at the same spot, the bottom left corner, beside that screen's main button.
 */
import { useState } from 'react';
import { SaveData } from '../game/types';
import { tr } from '../i18n';
import { lets } from '../state/guide';
import { FEED_ICON, FeedSheet } from './DeckCards';
import { StickerButton } from './Sticker';

/** Where it is: from the left, and from the bottom (over the safe area) */
export const FEED_LEFT = 18;
export const FEED_BOTTOM = 14;
/** what's beside it leaves this much between them */
export const FEED_GAP = 12;
export const FEED_W = 52;

export function FeedButton({ save }: { save: SaveData }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <StickerButton kind="dark" icon={FEED_ICON} onPress={() => lets('other') && setOpen(true)} style={{ width: FEED_W }} accessibilityLabel={tr('Your feed')} testID="run-feed" />
      <FeedSheet visible={open} onClose={() => setOpen(false)} deck={save.deck ?? []} save={save} testID="run-deck" />
    </>
  );
}
