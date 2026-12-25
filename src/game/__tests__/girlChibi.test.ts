/** Every girl says her cash out line with her chibi: her win and jackpot ones are in the game (src/components/characterArt.generated.ts) */
import { existsSync } from 'fs';
import path from 'path';
import { GIFT_GIRLS } from '../giftShop';
import { CHIBI } from '../../components/characterArt.generated';

it('every girl in GIFT_GIRLS has her win and jackpot chibis, and their files exist', () => {
  for (const g of GIFT_GIRLS) {
    expect(CHIBI[g.id]?.win).toBeDefined();
    expect(CHIBI[g.id]?.jackpot).toBeDefined();
    for (const mood of ['win', 'jackpot']) expect(existsSync(path.join(__dirname, '../../../assets/girls/chibi', g.id, `${mood}.webp`))).toBe(true);
  }
});
