import { useEffect, useState } from 'react';
import { IconText } from '../components/Icons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { mockAdBus } from './AdService';

const SECONDS = { rewarded: 5, interstitial: 3 };

/** Renders the placeholder ad for the mock provider. Mount once at the app root. */
export function AdHost() {
  const [req, setReq] = useState<{ kind: 'rewarded' | 'interstitial'; placement: string } | null>(null);
  const [left, setLeft] = useState(0);

  useEffect(() => mockAdBus.subscribe((r) => {
    setReq(r);
    if (r) setLeft(SECONDS[r.kind]);
  }), []);

  useEffect(() => {
    if (!req || left <= 0) return;
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [req, left]);

  if (!req) return null;
  const done = left <= 0;
  return (
    <Modal visible transparent={false} animationType="fade" onRequestClose={() => {
      if (done) mockAdBus.finish(true);
    }}>
      <View style={styles.root} testID="mock-ad">
        <Text style={styles.tag}>AD · placeholder ({req.kind})</Text>
        <IconText style={styles.big}>📺</IconText>
        <Text style={styles.title}>Your real ad goes here</Text>
        <Text style={styles.sub}>Placement: {req.placement}</Text>
        {done ? (
          <Pressable style={styles.btn} onPress={() => mockAdBus.finish(true)} testID="mock-ad-close">
            <IconText style={styles.btnText}>{req.kind === 'rewarded' ? 'Claim reward ✓' : 'Close ✕'}</IconText>
          </Pressable>
        ) : (
          <Text style={styles.count}>{left}</Text>
        )}
        {req.kind === 'rewarded' && !done && (
          <Pressable onPress={() => mockAdBus.finish(false)} style={styles.skip} testID="mock-ad-skip">
            <Text style={styles.skipText}>Skip (no reward)</Text>
          </Pressable>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#101018', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  tag: { position: 'absolute', top: 60, color: '#888', fontWeight: '700', letterSpacing: 1 },
  big: { fontSize: 96 },
  title: { color: '#fff', fontSize: 24, fontWeight: '900' },
  sub: { color: '#999' },
  count: { color: '#fff', fontSize: 40, fontWeight: '900', marginTop: 20 },
  btn: { marginTop: 20, backgroundColor: '#ffd23f', paddingHorizontal: 28, paddingVertical: 14, borderRadius: 26 },
  btnText: { color: '#1a1a1a', fontWeight: '900', fontSize: 17 },
  skip: { position: 'absolute', bottom: 60 },
  skipText: { color: '#888', textDecorationLine: 'underline' },
});
