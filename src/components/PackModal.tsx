import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FRIEND_MAP } from '../game/friends';
import { Choice, describeChange, PackDef } from '../game/shop';
import { SaveData } from '../game/types';
import { colors } from '../theme';
import { FriendAvatar } from './Friends';
import { ChoiceDetail, ChoiceTitle } from './Chips';
import { getBalance } from '../game/balance';

export interface OpenPack {
  pack: PackDef;
  choices: Choice[];
  picksLeft: number;
}

interface Props {
  open: OpenPack | null;
  save: SaveData;
  installed: string[];
  slots: number;
  onPick: (choice: Choice, replaceIndex?: number) => void;
  onDone: () => void;
}

const RARITY_COLOR: Record<string, string> = { common: colors.border, uncommon: '#5ec8ff', rare: '#ffcc33' };

export function PackModal({ open, save, installed, slots, onPick, onDone }: Props) {
  const [replacing, setReplacing] = useState<Choice | null>(null);
  if (!open) return null;
  const full = installed.length >= slots; // installed = your friends

  const choose = (c: Choice) => {
    if (c.kind === 'friends' && full) setReplacing(c);
    else onPick(c);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onDone}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} testID="pack-modal">
          <Text style={styles.packIcon}>{open.pack.icon}</Text>
          <Text style={styles.title}>{open.pack.name}</Text>
          <View style={styles.infoRow}>
            <View style={styles.infoPill}>
              <Text style={styles.infoText}>🃏 {open.pack.size} cards</Text>
            </View>
            <View style={[styles.infoPill, { backgroundColor: '#ffd23f' }]}>
              <Text style={[styles.infoText, { color: '#1a1a1a' }]}>
                Pick {open.picksLeft}
                {open.pack.picks > 1 && open.picksLeft < open.pack.picks ? ` more` : ''}
              </Text>
            </View>
          </View>

          {replacing ? (
            <View style={{ gap: 10 }}>
              <Text style={styles.replaceTitle}>You already have {slots} friends. Who makes room for {FRIEND_MAP[replacing.key].title}?</Text>
              <View style={styles.replaceRow}>
                {installed.map((id, i) => (
                  <Pressable key={id} onPress={() => { onPick(replacing, i); setReplacing(null); }} testID={`replace-${id}`}>
                    <FriendAvatar id={id} size={46} />
                  </Pressable>
                ))}
              </View>
              <Pressable onPress={() => setReplacing(null)}>
                <Text style={styles.skip}>Cancel</Text>
              </Pressable>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={styles.cards}>
              {open.choices.map((c) => (
                <Pressable key={c.key} style={[styles.card, { borderColor: RARITY_COLOR[c.rarity ?? 'common'] }]} onPress={() => choose(c)} testID={`pick-${c.key}`}>
                  {c.kind === 'friends' ? <FriendAvatar id={c.key} size={50} showName={false} /> : c.kind === 'phone' || c.kind === 'items' ? <Text style={styles.cardIcon}>{c.icon}</Text> : null}
                  <View style={{ flex: 1 }}>
                    <ChoiceTitle kind={c.kind} keyId={c.key} fallback={c.title} />
                    <ChoiceDetail kind={c.kind} keyId={c.key} fallback={c.description} stepPct={getBalance().typeBias.stepPct} seeAmount={getBalance().tagPerk.flatPerLevel} likeAmount={getBalance().tagPerk.likeFlatPerLevel} change={c.kind === 'friends' ? null : describeChange(save, c.kind, c.key)} />
                    {c.rarity && <Text style={[styles.cardRarity, { color: RARITY_COLOR[c.rarity] }]}>{c.rarity.toUpperCase()}</Text>}
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {!replacing && (
            <Pressable onPress={onDone} testID="pack-skip">
              <Text style={styles.skip}>Skip</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 16 },
  sheet: { backgroundColor: colors.surface, borderRadius: 24, padding: 18, gap: 8 },
  packIcon: { fontSize: 48, textAlign: 'center' },
  title: { color: colors.text, fontWeight: '900', fontSize: 22, textAlign: 'center' },
  sub: { color: colors.textDim, textAlign: 'center', marginBottom: 6 },
  infoRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 8 },
  infoPill: { backgroundColor: colors.surface2, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  infoText: { color: colors.text, fontWeight: '900', fontSize: 13 },
  cards: { gap: 10 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface2, borderRadius: 16, padding: 12, borderWidth: 2 },
  cardIcon: { fontSize: 34, width: 66, textAlign: 'center' },
  cardTitle: { color: colors.text, fontWeight: '900', fontSize: 15 },
  cardDesc: { color: colors.text, fontSize: 13, marginTop: 2 },
  cardRarity: { fontSize: 10, fontWeight: '900', marginTop: 4, letterSpacing: 1 },
  skip: { color: colors.textDim, textAlign: 'center', paddingVertical: 10, textDecorationLine: 'underline' },
  replaceTitle: { color: colors.text, fontWeight: '800', textAlign: 'center' },
  replaceRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 4 },
});
