/** The shop (FriendShop), and over it the pack you opened, until you're done or skip it. */
import { runBalance } from '../game/runBalance';
import { SaveData } from '../game/types';
import { useRunStore } from '../state/runStore';
import { FriendShop } from '../components/FriendShop';
import { facesSeed } from '../components/PackOffer';
import { moveFriend } from '../game/friends';
import { moveObject } from '../game/objects';
import { FeedPackScreen } from '../components/FeedPackScreen';
import { FriendPackScreen } from '../components/FriendPackScreen';
import { ObjectPackScreen } from '../components/ObjectPackScreen';
import { packKind, packSize } from '../game/objectPack';
import { playFx } from '../state/fx';

interface Props {
  save: SaveData;
  onStart: () => void;
}

export function HomeScreen({ save, onStart }: Props) {
  const run = useRunStore.getState;
  // an object pack you opened: over the shop until you're done or skip it
  if (save.objectPack) {
    const kind = packKind(save.objectPack);
    const PackScreen = kind === 'friends' ? FriendPackScreen : kind === 'posts' ? FeedPackScreen : ObjectPackScreen;
    return (
      <PackScreen
        key={save.objectPack.id}
        save={save}
        onUse={(i, ids) => run().applyPackObject(i, ids)}
        onUseOwned={(i, ids) => run().applyOwnedObject(i, ids)}
        onMoveFriend={(from, to) => run().apply((s) => moveFriend(s, from, to))}
        onMoveObject={(from, to) => run().apply((s) => moveObject(s, from, to))}
        onSellFriend={(i) => run().sellFriend(i)}
        onSellObject={(i) => run().sellObject(i)}
        onClose={() => run().closeObjectPack()}
      />
    );
  }
  if (!save.shop) return null;
  return (
    <FriendShop
      save={save}
      onAdd={(id) => run().buyFriend(id)}
      onSell={(i) => run().sellFriend(i)}
      onNewSet={() => run().newFriendSet()}
      onBuyObject={(id) => run().buyObject(id)}
      onSellObject={(i) => run().sellObject(i)}
      onUseObject={(i) => run().applyOwnedObject(i, [])}
      onBuyPack={(id, at) => {
        run().buyObjectPack(id);
        const p = useRunStore.getState().save?.objectPack;
        if (!p) return;
        const s = packSize(p.size, runBalance(save));
        playFx({ kind: 'pack', seed: facesSeed(save, p.id), pack: packKind(p), count: `${s.picks}/${s.objects}`, from: at });
      }}
      onBuyVoucher={(id) => run().buyVoucher(id)}
      onMoveFriend={(from, to) => run().apply((s) => moveFriend(s, from, to))}
      onMoveObject={(from, to) => run().apply((s) => moveObject(s, from, to))}
      onNext={onStart}
    />
  );
}
