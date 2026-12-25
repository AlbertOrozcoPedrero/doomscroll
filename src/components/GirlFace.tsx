/** The gift girls' cut-outs (assets/girls, scripts/girl-cutouts.ts) and their faces cropped from them. */
import { View } from 'react-native';
import { Pic } from './Pic';
import { GiftGirl } from '../game/giftShop';

/** each girl's cut-out (width / height) and where her face is on it (centre x, y and its width, in file px) */
export const GIRL_CUT: Record<GiftGirl, { img: number; aspect: number; face: [number, number, number] }> = {
  freya: { img: require('../../assets/girls/freya.png'), aspect: 280 / 1008, face: [112, 132, 58] },
  kaede: { img: require('../../assets/girls/kaede.png'), aspect: 280 / 943, face: [140, 84, 58] },
  rin: { img: require('../../assets/girls/rin.png'), aspect: 280 / 925, face: [117, 70, 55] },
  nia: { img: require('../../assets/girls/nia.png'), aspect: 280 / 833, face: [128, 80, 56] },
  hana: { img: require('../../assets/girls/hana.png'), aspect: 280 / 730, face: [136, 86, 68] },
  yara: { img: require('../../assets/girls/yara.png'), aspect: 280 / 989, face: [140, 80, 60] },
  pip: { img: require('../../assets/girls/pip.png'), aspect: 280 / 1044, face: [146, 104, 86] },
  sol: { img: require('../../assets/girls/sol.png'), aspect: 280 / 792, face: [182, 82, 66] },
  marisol: { img: require('../../assets/girls/marisol.png'), aspect: 280 / 913, face: [145, 105, 72] },
  lena: { img: require('../../assets/girls/lena.png'), aspect: 280 / 857, face: [148, 62, 56] },
  juno: { img: require('../../assets/girls/juno.png'), aspect: 280 / 732, face: [134, 72, 46] },
  priya: { img: require('../../assets/girls/priya.png'), aspect: 280 / 936, face: [140, 105, 62] },
  mei: { img: require('../../assets/girls/mei.png'), aspect: 280 / 798, face: [140, 75, 52] },
  bianca: { img: require('../../assets/girls/bianca.png'), aspect: 280 / 600, face: [182, 60, 40] },
  lulu: { img: require('../../assets/girls/lulu.png'), aspect: 280 / 953, face: [140, 96, 54] },
  ama: { img: require('../../assets/girls/ama.png'), aspect: 280 / 933, face: [143, 98, 52] },
};
export const CUT_W = 280;

/** Her face, cropped from her cut-out, in a circle (`bare`: no circle and nothing behind her) */
export function Face({ who, size, bare }: { who: GiftGirl; size: number; bare?: boolean }) {
  const g = GIRL_CUT[who];
  const [cx, cy, fw] = g.face;
  const k = (size / fw) * 0.9;
  return (
    <View style={{ width: size, height: size, overflow: 'hidden', ...(bare ? {} : { borderRadius: size / 2, backgroundColor: '#2c2645' }) }}>
      <Pic source={g.img} style={{ position: 'absolute', width: CUT_W * k, height: (CUT_W / g.aspect) * k, left: size / 2 - cx * k, top: size / 2 - cy * k }} />
    </View>
  );
}

