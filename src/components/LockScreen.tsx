/**
 * The morning after a night you passed: your phone's lock screen, with what the night paid as its notifications, and who
 * you play as cheering. Unlock: on to the shop.
 */
import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { characterOf } from '../game/characters';
import { giftGirl, giftUnread } from '../game/giftShop';
import { HAND_NAMES } from '../game/hands';
import { NightResult, SaveData } from '../game/types';
import { fmt, short } from '../theme';
import { FONT, INK, OutlinedText } from './AnimeText';
import { Chibi } from './Character';
import { Face } from './GirlFace';
import { IconText } from './Icons';
import { Backdrop, S, StickerButton } from './Sticker';

const DAWN = ['#ffb36b', '#ff7d9c', '#7c4fd0'] as const;

function Note({ title, text, hot, icon, testID }: { title: string; text: string; hot?: boolean; icon?: ReactNode; testID?: string }) {
  return (
    <View style={[styles.note, hot && { backgroundColor: S.gold }]} testID={testID}>
      {icon}
      <View style={{ flex: 1 }}>
        <IconText style={[styles.noteTitle, hot && { fontSize: 32, lineHeight: 42 }]}>{title}</IconText>
        <IconText style={[styles.noteText, hot && { color: INK }]}>{text}</IconText>
      </View>
    </View>
  );
}

export function LockScreen({ save, result, onUnlock }: { save: SaveData; result: NightResult; onUnlock: () => void }) {
  const insets = useSafeAreaInsets();
  const pay = save.lastPayout;
  const lines = pay
    ? [
        `${result.boss ? 'Boss night' : 'Night'} +${pay.night}`,
        pay.likes > 0 && `Hands left +${pay.likes}`,
        pay.interest > 0 && `Interest +${pay.interest}`,
        pay.seals > 0 && `#motivation +${pay.seals}`,
        !!pay.filters && `Filters +${pay.filters}`,
        !!pay.friends && `Friends +${pay.friends}`,
      ].filter(Boolean)
    : [];
  const hands = result.hands ?? [];
  const best = hands.reduce<(typeof hands)[number] | null>((a, h) => (!a || h.total > a.total ? h : a), null);
  const girl = giftGirl(save);
  return (
    <View style={StyleSheet.absoluteFill} testID="lock-screen">
      <Backdrop colors={DAWN} />
      <View style={[styles.clock, { paddingTop: insets.top + 28 }]}>
        <OutlinedText style={styles.time} stroke={4}>7:42</OutlinedText>
        <OutlinedText style={styles.hello}>Good morning</OutlinedText>
      </View>
      <View style={styles.notes}>
        <Note hot title={`${fmt(result.total)} 🧠`} text={`Target ${short(result.target)} reached`} testID="lock-total" />
        {pay && <Note title={`👑 +${pay.total} clout`} text={lines.join(' · ')} testID="lock-clout" />}
        {best && <Note title={`${hands.length} ${hands.length === 1 ? 'hand' : 'hands'}`} text={`Best: ${HAND_NAMES[best.id]}, ${short(best.total)} 🧠`} testID="lock-hands" />}
        {giftUnread(save) > 0 && <Note title={girl.handle} text="New message" icon={<Face who={girl.id} size={38} />} testID="lock-message" />}
      </View>
      <View style={{ flex: 1 }} />
      <Chibi id={characterOf(save).id} mood="win" height={170} style={styles.chibi} />
      <View style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}>
        <StickerButton label="Unlock" onPress={onUnlock} testID="unlock" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  clock: { alignItems: 'center' },
  time: { color: '#fff', fontSize: 76, lineHeight: 92 },
  hello: { color: '#fff', fontSize: 21, lineHeight: 28 },
  notes: { paddingHorizontal: 20, paddingTop: 24, gap: 12 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 17, paddingHorizontal: 14, paddingVertical: 8, boxShadow: `0px 0px 0px 2.5px ${INK}, 0px 4px 0px 1px ${INK}` },
  noteTitle: { color: INK, fontFamily: FONT.black, fontSize: 18, lineHeight: 25 },
  noteText: { color: '#5b5270', fontFamily: FONT.heavy, fontSize: 13, lineHeight: 18 },
  chibi: { alignSelf: 'flex-end', marginRight: 12, marginBottom: 6 },
});
