/**
 * What you're dragging, drawn at your finger on top of everything (state/drag.ts): it can leave the
 * shop's grid or the bar and pass over any drop zone. The original stays in its place, dimmed.
 * A screen renders one <DragGhost /> last. `save` names what a pack / card / offer is.
 */
import { StyleSheet, View } from 'react-native';
import { useDrag } from '../state/drag';
import { FriendAvatar } from './Friends';
import { ItemTile } from './ItemTile';
import { Face, KIND_LOOK } from './OfferCard';
import { PackArt } from './PackArt';
import { LinearGradient } from 'expo-linear-gradient';
import { PACK_MAP } from '../game/shop';
import { SaveData } from '../game/types';

const SIZE = 64;

export function DragGhost({ save }: { save: SaveData }) {
  const drag = useDrag((s) => s.drag);
  const at = useDrag((s) => s.at);
  // over a zone: small and see-through, so the zone's words (centred) show through it
  const over = useDrag((s) => !!s.hover);
  if (!drag || !at) return null;
  let art: React.ReactNode = null;
  if (drag.kind === 'friend') art = <FriendAvatar id={drag.id} size={SIZE * 0.8} showName={false} />;
  else if (drag.kind === 'item') art = <ItemTile itemKey={drag.key} size={SIZE * 0.8} />;
  else if (drag.kind === 'pack') {
    const def = PACK_MAP[save.shop?.packs.find((p) => p.id === drag.id)?.packId ?? ''];
    art = def ? <PackArt def={def} price={0} width={SIZE * 0.75} state="buy" bare onPress={() => {}} /> : null;
  } else {
    // an offer or a pack's card: a small tile with its face
    const kind = (drag.kind === 'offer' ? drag.offerKind : drag.choiceKind) as keyof typeof KIND_LOOK;
    const look = KIND_LOOK[kind] ?? KIND_LOOK.items;
    art = (
      <LinearGradient colors={[look.from, look.to]} style={styles.tile}>
        <Face kind={kind} keyId={drag.key} width={SIZE * 0.85} />
      </LinearGradient>
    );
  }
  return (
    <View pointerEvents="none" style={[styles.ghost, { left: at.x - SIZE / 2, top: at.y - SIZE / 2 }, over && styles.over]} testID="drag-ghost">
      {art}
    </View>
  );
}

const styles = StyleSheet.create({
  ghost: { position: 'absolute', width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center', zIndex: 100, elevation: 20, transform: [{ scale: 1.15 }, { rotate: '-6deg' }], shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } },
  over: { opacity: 0.35, transform: [{ scale: 0.75 }, { rotate: '-6deg' }] },
  tile: { width: SIZE, height: SIZE, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
