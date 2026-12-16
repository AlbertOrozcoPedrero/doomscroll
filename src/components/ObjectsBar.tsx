/**
 * Your objects on the night screen: small squares at the end of the sleep bar (one per object you hold, then the
 * empty slots, dashed).
 *   tap    a popover with what it does and "Use on this post" (or why it can't be used on this one)
 *   use    the post on screen gets its rarity, hashtag or filter and is scored again; the object is used up
 * Pictures are emoji stand-ins for now (objects.ts `placeholderArt`).
 */
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BASE } from '../game/balance';
import { OBJECT_MAP, objectLabel, objectText } from '../game/objects';
import { RichText } from './Chips';
import { RarityBadge } from './RarityBadge';

export const OBJECT_SIZE = 30;
const POPOVER_MS = 6000;

interface Props {
  /** your objects (objects.ts ids), in bar order */
  objects?: string[];
  slots?: number;
  /** why this object can't be used on the post on screen (null = it can) */
  why?: (id: string) => string | null;
  /** use the object at this index on the post on screen */
  onUse?: (index: number) => void;
}

export function ObjectsBar({ objects = [], slots = BASE.objects.slots, why = () => null, onUse }: Props) {
  const known = objects.filter((id) => OBJECT_MAP[id]).slice(0, slots);
  const [open, setOpen] = useState<number | null>(null);

  // the popover closes on its own, and when its object is gone
  useEffect(() => {
    if (open === null) return;
    const t = setTimeout(() => setOpen(null), POPOVER_MS);
    return () => clearTimeout(t);
  }, [open]);
  useEffect(() => {
    if (open !== null && open >= known.length) setOpen(null);
  }, [open, known.length]);

  const info = open !== null ? OBJECT_MAP[known[open]] : null;
  const blocked = info ? why(info.id) : null;

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.row} testID="objects-bar">
        {known.map((id, i) => (
          <Pressable
            key={`${id}-${i}`}
            onPress={() => setOpen((o) => (o === i ? null : i))}
            style={[styles.slot, styles.filled, open === i && styles.open, why(id) !== null && styles.dim]}
            accessibilityRole="button"
            accessibilityLabel={objectLabel(OBJECT_MAP[id])}
            testID={`object-${i}`}
          >
            <Text style={styles.emoji}>{OBJECT_MAP[id].emoji}</Text>
          </Pressable>
        ))}
        {Array.from({ length: Math.max(0, slots - known.length) }, (_, i) => (
          <View key={`empty-${i}`} style={styles.slot} testID={`object-slot-${known.length + i}`} />
        ))}
      </View>
      {info && open !== null && (
        <View style={styles.popover} testID={`object-info-${info.id}`}>
          <Pressable onPress={() => setOpen(null)} style={styles.popTop}>
            <Text style={styles.popEmoji}>{info.emoji}</Text>
            <View style={{ flex: 1, gap: 3 }}>
              <View style={styles.popHead}>
                <Text style={styles.popName} numberOfLines={1}>
                  {objectLabel(info)}
                </Text>
                <RarityBadge rarity={info.tier} size={16} />
              </View>
              <RichText text={objectText(info)} size={13} />
            </View>
          </Pressable>
          {blocked ? (
            <Text style={styles.why} testID="object-why">{blocked}</Text>
          ) : (
            <Pressable
              style={styles.use}
              onPress={() => {
                setOpen(null);
                onUse?.(open);
              }}
              testID={`use-object-${open}`}
            >
              <Text style={styles.useText}>Use on this post</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { zIndex: 20 },
  row: { flexDirection: 'row', gap: 6 },
  slot: { width: OBJECT_SIZE, height: OBJECT_SIZE, borderRadius: 8, borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)', borderStyle: 'dashed', backgroundColor: 'rgba(14,10,28,0.35)', alignItems: 'center', justifyContent: 'center' },
  filled: { borderStyle: 'solid', borderColor: '#ffffff', backgroundColor: 'rgba(40,28,80,0.9)' },
  open: { borderColor: '#ffcc33' },
  dim: { opacity: 0.55 },
  emoji: { fontSize: 16 },
  popover: {
    position: 'absolute', top: OBJECT_SIZE + 8, right: 0, width: 270, gap: 8, padding: 10, borderRadius: 14,
    backgroundColor: 'rgba(20,14,40,0.96)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)',
  },
  popTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  popEmoji: { fontSize: 28 },
  popHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  popName: { color: '#fff', fontWeight: '800', fontSize: 15, flexShrink: 1 },
  use: { height: 34, borderRadius: 9, backgroundColor: '#ff3d7f', alignItems: 'center', justifyContent: 'center' },
  useText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  why: { color: '#c9c1e6', fontWeight: '700', fontSize: 13, textAlign: 'center' },
});
