/** The run's menu on the screens between targets (what it paid, the shop and its packs, the three targets): the same one as over the posts (NightOptions) */
import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { SaveData } from '../game/types';
import { tr } from '../i18n';
import { lets } from '../state/guide';
import { useRunStore } from '../state/runStore';
import { STATUS_H } from './CloutSpot';
import { Icon } from './Icons';
import { NightOptions } from './NightOptions';
import { Pressable } from './Pressable';
import { S, stickerSm } from './Sticker';

export function RunMenuButton({ save }: { save: SaveData }) {
  const [open, setOpen] = useState(false);
  /** Main menu pressed: once the drawer is gone */
  const leaving = useRef(false);
  return (
    <>
      <Pressable onPress={() => lets('other') && setOpen(true)} style={styles.button} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr('Run menu')} testID="run-menu">
        <Icon name="more" size={20} color="#fff" strokeWidth={4} shadow={false} />
      </Pressable>
      <NightOptions
        visible={open}
        save={save}
        onClose={() => setOpen(false)}
        onClosed={() => leaving.current && useRunStore.getState().toMenu()}
        onMainMenu={() => {
          leaving.current = true;
          setOpen(false);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // (as tall as your clout, next to it)
  button: { ...stickerSm, height: STATUS_H, width: 38, borderRadius: STATUS_H / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: S.box },
});
