/**
 * What you're dragging, drawn at your finger on top of everything (state/drag.ts): it can leave the
 * shop's grid or the bar and pass over any drop zone. The original stays in its place, dimmed.
 * It looks the same as where it came from: a card (GameCard) for items, friends, boosts; a pack's art for a pack.
 * A screen renders one <DragGhost /> last. `save` names what a pack / card / offer is.
 */
import { LiftShadow } from './LiftShadow';
import { StyleSheet, View } from 'react-native';
import { useDrag } from '../state/drag';
import { PackArt } from './PackArt';
import { describeChoice, PACK_MAP, PackKind } from '../game/shop';
import { SaveData } from '../game/types';
import { CARD_RATIO, friendCard, GameCard, itemCard } from './GameCard';

const W = 62;
const H = W * CARD_RATIO;

export function DragGhost({ save }: { save: SaveData }) {
  const drag = useDrag((s) => s.drag);
  const at = useDrag((s) => s.at);
  if (!drag || !at) return null;
  let art: React.ReactNode = null;
  if (drag.kind === 'friend') art = <GameCard c={friendCard(drag.id)} w={W} />;
  else if (drag.kind === 'item') art = <GameCard c={itemCard(drag.key)} w={W} />;
  else if (drag.kind === 'pack') {
    const def = PACK_MAP[save.shop?.packs.find((p) => p.id === drag.id)?.packId ?? ''];
    art = def ? <PackArt def={def} price={0} width={W * 0.9} state="buy" bare onPress={() => {}} /> : null;
  } else {
    // an offer or a pack's card
    const kind = (drag.kind === 'offer' ? drag.offerKind : drag.choiceKind) as PackKind;
    art = <GameCard c={describeChoice(kind, drag.key, save)} w={W} />;
  }
  return (
    <View pointerEvents="none" style={[styles.ghost, { left: at.x - W / 2, top: at.y - H / 2 }]} testID="drag-ghost">
      {/* lifted: its shadow falls on the screen below */}
      <LiftShadow w={W} h={H} r={W * 0.13} />
      {art}
    </View>
  );
}

const styles = StyleSheet.create({
  ghost: { position: 'absolute', width: W, height: H, alignItems: 'center', justifyContent: 'center', zIndex: 100, elevation: 20, transform: [{ scale: 1.1 }, { rotate: '-6deg' }], },
});
