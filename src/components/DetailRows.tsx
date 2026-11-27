/**
 * What a thing is, as a row (for detail popovers): its art on the left, its name (+ rarity), what it does.
 * Items look like friends (FriendRow): you can always tell which one it is. Items and upgrades show their card (mini).
 */
import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FriendRow } from './Friends';
import { GameCard, itemCard } from './GameCard';
import { ChoiceDetail, ChoiceTitle, RarityChip, RichText } from './Chips';
import { IconText } from './Icons';
import { PackArt } from './PackArt';
import { itemInfo } from '../game/items';
import { categoryLevel } from '../game/economy';
import { runBalance } from '../game/locations';
import { describeChange, describeChoice, PackDef, PackKind, parseCategory } from '../game/shop';
import { SaveData } from '../game/types';
import { colors, RarityName } from '../theme';

const PACK_INSIDE: Record<PackKind, string> = {
  friends: 'Friends to add',
  phone: 'Account upgrades',
  category: 'Post upgrades: a category gets +1 level',
  items: 'Items for your bag',
  edits: 'Edits for posts of your feed: editions, filters, Rebrand (used right away)',
  tags: 'Hashtags for posts of your feed: seals and Go Viral (used right away)',
};

export function ItemRow({ itemKey, trailing, testID }: { itemKey: string; trailing?: ReactNode; testID?: string }) {
  const it = itemInfo(itemKey);
  return (
    <View style={styles.row} testID={testID}>
      <GameCard c={itemCard(itemKey)} w={40} mini />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>{it.name}</Text>
          <RarityChip rarity={it.rarity as RarityName} />
        </View>
        <RichText text={it.description} size={12} color={colors.textDim} />
      </View>
      {trailing}
    </View>
  );
}

/** A shop card / offer: a friend, an item, an account upgrade or a post upgrade */
export function ChoiceRow({ kind, keyId, save, trailing, testID }: { kind: PackKind; keyId: string; save: SaveData; trailing?: ReactNode; testID?: string }) {
  if (kind === 'friends') return <FriendRow id={keyId} trailing={trailing} testID={testID} style={{ backgroundColor: 'transparent', padding: 0 }} />;
  if (kind === 'items' || kind === 'edits' || kind === 'tags') return <ItemRow itemKey={keyId} trailing={trailing} testID={testID} />;
  const c = describeChoice(kind, keyId, save);
  const b = runBalance(save);
  return (
    <View style={styles.row} testID={testID}>
      <GameCard c={c} w={40} mini />
      <View style={{ flex: 1, gap: 2 }}>
        <ChoiceTitle kind={kind} keyId={keyId} fallback={c.title} level={kind === 'category' ? categoryLevel(save, parseCategory(keyId).type, parseCategory(keyId).action) + 1 : undefined} />
        <ChoiceDetail kind={kind} keyId={keyId} fallback={c.description} seeAmount={b.categoryPerk.seenPerLevel} likeAmount={b.categoryPerk.likePerLevel} change={describeChange(save, kind, keyId)} />
      </View>
      {trailing}
    </View>
  );
}

export function PackRow({ def, testID }: { def: PackDef; testID?: string }) {
  return (
    <View style={styles.row} testID={testID}>
      <View pointerEvents="none">
        <PackArt def={def} price={0} width={46} state="buy" bare onPress={() => {}} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.name}>{def.name}</Text>
        <Text style={styles.sub}>{def.picks === 1 ? `Pick 1 of ${def.size}` : `Pick ${def.picks} of ${def.size}`}</Text>
        <RichText text={PACK_INSIDE[def.kind]} size={12} color={colors.textDim} />
      </View>
    </View>
  );
}

/** "Hold it, then drag it onto your bar to buy · 👑 3" (the shop buys by drag and drop) */
export function DragHintLine({ text }: { text: string }) {
  return (
    <View style={styles.hint} testID="drag-hint">
      <IconText style={styles.hintText}>{text}</IconText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  name: { color: colors.text, fontWeight: '900', fontSize: 15, flexShrink: 1 },
  sub: { color: '#ffd23f', fontWeight: '800', fontSize: 12 },
  hint: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)', paddingTop: 8 },
  hintText: { color: colors.textDim, fontWeight: '700', fontSize: 12, textAlign: 'center' },
});
