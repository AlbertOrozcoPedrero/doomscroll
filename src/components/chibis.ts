/**
 * The girls' chibis (assets/girls/chibi/<id>/<mood>.webp, cut by scripts/chibi-cut.ts) that the game shows: a cash
 * out's girl pops up with her `win` or `jackpot` one and says her line (HandScoreLayer). Every girl in GIFT_GIRLS has
 * both (girlChibi.test.ts).
 */
import type { ImageSourcePropType } from 'react-native';
import type { GiftGirl } from '../game/giftShop';

export type ChibiMood = 'win' | 'jackpot';

export const CHIBI: Record<GiftGirl, Record<ChibiMood, ImageSourcePropType>> = {
  freya: { win: require('../../assets/girls/chibi/freya/win.webp'), jackpot: require('../../assets/girls/chibi/freya/jackpot.webp') },
  kaede: { win: require('../../assets/girls/chibi/kaede/win.webp'), jackpot: require('../../assets/girls/chibi/kaede/jackpot.webp') },
  rin: { win: require('../../assets/girls/chibi/rin/win.webp'), jackpot: require('../../assets/girls/chibi/rin/jackpot.webp') },
  nia: { win: require('../../assets/girls/chibi/nia/win.webp'), jackpot: require('../../assets/girls/chibi/nia/jackpot.webp') },
  hana: { win: require('../../assets/girls/chibi/hana/win.webp'), jackpot: require('../../assets/girls/chibi/hana/jackpot.webp') },
  yara: { win: require('../../assets/girls/chibi/yara/win.webp'), jackpot: require('../../assets/girls/chibi/yara/jackpot.webp') },
  pip: { win: require('../../assets/girls/chibi/pip/win.webp'), jackpot: require('../../assets/girls/chibi/pip/jackpot.webp') },
  sol: { win: require('../../assets/girls/chibi/sol/win.webp'), jackpot: require('../../assets/girls/chibi/sol/jackpot.webp') },
  marisol: { win: require('../../assets/girls/chibi/marisol/win.webp'), jackpot: require('../../assets/girls/chibi/marisol/jackpot.webp') },
  lena: { win: require('../../assets/girls/chibi/lena/win.webp'), jackpot: require('../../assets/girls/chibi/lena/jackpot.webp') },
  juno: { win: require('../../assets/girls/chibi/juno/win.webp'), jackpot: require('../../assets/girls/chibi/juno/jackpot.webp') },
  priya: { win: require('../../assets/girls/chibi/priya/win.webp'), jackpot: require('../../assets/girls/chibi/priya/jackpot.webp') },
  mei: { win: require('../../assets/girls/chibi/mei/win.webp'), jackpot: require('../../assets/girls/chibi/mei/jackpot.webp') },
  bianca: { win: require('../../assets/girls/chibi/bianca/win.webp'), jackpot: require('../../assets/girls/chibi/bianca/jackpot.webp') },
  lulu: { win: require('../../assets/girls/chibi/lulu/win.webp'), jackpot: require('../../assets/girls/chibi/lulu/jackpot.webp') },
  ama: { win: require('../../assets/girls/chibi/ama/win.webp'), jackpot: require('../../assets/girls/chibi/ama/jackpot.webp') },
};
