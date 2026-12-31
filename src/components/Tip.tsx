/**
 * What's inside a tooltip, the same everywhere (its box, and where it points: Popover.tsx): a picture, a name, maybe a
 * short note in a colour, what it does, and under a line what each rarity, filter or hashtag it names does. `children`: anything under that (a button, more lines).
 */
import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BOSS_MAP, BossPick, bossText } from '../game/bosses';
import { getBalance } from '../game/balance';
import { layersNamed } from '../game/deck';
import { BossId } from '../game/types';
import { friendOf } from '../game/friends';
import { FONT } from './AnimeText';
import { RichText } from './Chips';
import { BossPic } from './BossPic';
import { ItemPic } from './ItemPic';
import { S } from './Sticker';

/** a tooltip's picture: a friend round, an object square */
export const TIP_PIC = 50;

/** What something does, with where it does it ("At night") above */
export interface TipLine { label?: string; text: string }
export function TipLines({ lines, size }: { lines: TipLine[]; size: number }) {
  return (
    <View style={st.lines}>
      {lines.map((l, i) => (
        <View key={i}>
          {!!l.label && <Text style={[st.note, { color: S.gold }]}>{l.label}</Text>}
          <RichText text={l.text} size={size} />
        </View>
      ))}
    </View>
  );
}

/** Under a line, what the rarities, filters and hashtags its text names do (none: nothing) */
export function Explained({ texts, size = 13 }: { texts: string[]; size?: number }) {
  const named = layersNamed(texts, getBalance());
  if (!named.length) return null;
  return (
    <View style={st.explained} testID="explained">
      <View style={st.line} />
      {named.map((t) => <RichText key={t} text={t} size={size} color={S.soft} />)}
    </View>
  );
}

export function Tip({ pic, title, note, noteColor = S.gold, text, lines, children, testID }: { pic?: ReactNode; title?: string; note?: string; noteColor?: string; text?: string; lines?: TipLine[]; children?: ReactNode; testID?: string }) {
  return (
    <View style={st.tip} testID={testID}>
      {(!!pic || !!title || !!text || !!lines) && (
        <View style={st.top}>
          {!!pic && <View style={st.pic}>{pic}</View>}
          <View style={st.words}>
            {!!title && <Text style={st.title} numberOfLines={2}>{title}</Text>}
            {!!note && <Text style={[st.note, { color: noteColor }]}>{note}</Text>}
            {!!text && <RichText text={text} size={14} />}
            {lines && <TipLines lines={lines} size={14} />}
          </View>
        </View>
      )}
      <Explained texts={[...(text ? [text] : []), ...(lines ?? []).map((l) => l.text)]} />
      {children}
    </View>
  );
}

/** A friend or an object (`id`: its alias, for its picture) */
export function ItemTip({ id, ...tip }: { id: string; title: string; text?: string; lines?: TipLine[]; note?: string; noteColor?: string; children?: ReactNode; testID?: string }) {
  return <Tip {...tip} pic={<ItemPic id={id} size={TIP_PIC} radius={friendOf(id) ? TIP_PIC / 2 : 11} />} />;
}

export const BOSS_COLOR = { minor: '#c46e18', major: '#be302d', final: '#8425b8' } as const;
const BOSS_NOTE = { minor: '#ffb066', major: '#ff8f8f', final: '#e0a3ff' } as const;

/** A boss: what it does */
export function BossTip({ id, note, picked, children }: { id: BossId; note: string; /** what it has picked for tonight */ picked?: BossPick; children?: ReactNode }) {
  const boss = BOSS_MAP[id];
  return (
    <Tip
      pic={
        <View style={[st.boss, { backgroundColor: BOSS_COLOR[boss.tier] }]}>
          <BossPic id={id} size={TIP_PIC - 4} />
        </View>
      }
      title={boss.name}
      note={note}
      noteColor={BOSS_NOTE[boss.tier]}
      text={bossText(id, picked)}
    >
      {children}
    </Tip>
  );
}

const st = StyleSheet.create({
  tip: { gap: 10 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  // it starts where the title does, however long the text (4: the room over the letters in the title's line)
  pic: { marginTop: 4 },
  words: { flex: 1, gap: 2 },
  title: { color: '#fff', fontFamily: FONT.black, fontSize: 16, lineHeight: 22 },
  lines: { gap: 6 },
  explained: { gap: 7 },
  line: { height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.28)' },
  note: { fontFamily: FONT.heavy, fontSize: 12, lineHeight: 16 },
  boss: { width: TIP_PIC, height: TIP_PIC, borderRadius: TIP_PIC / 2, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
