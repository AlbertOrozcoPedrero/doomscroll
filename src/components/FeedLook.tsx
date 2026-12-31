/**
 * What fills the screen behind a post's words, the same in the feed (PostCard) and in a pack's stories (PackStories): its
 * picture in its category's colours, its rarity (a foil on Viral and Trending, and its frame at the screen's edge), its
 * filter, and a shade at the top and the bottom for what's written over it. A Friend pack's friends too: a buzz is a rarity.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { FilterId, Rarity } from '../game/types';
import { FilterLook, filterColors } from './FilterLook';
import { Pic } from './Pic';
import type { ViewRef } from './Popover';
import { FilterLayer, RarityFrame } from './PostLook';
import { ViralFoil } from './ViralFoil';

/** The rarity frame's corner radius: about a phone screen's own corners */
const RARITY_R = 46;

export function FeedLook({ art, colors, tint = true, rarity, filter, post, caption, width, height, shadeTop, shadeBottom, children }: {
  /** its picture (none: only its colours) */
  art?: number;
  colors: [string, string];
  /** its colours a little over the picture too, so its category reads at a glance */
  tint?: boolean;
  rarity: Rarity;
  filter?: FilterId;
  /** its card in your feed (its filter's own drawing), and what she wrote (on an Instant) */
  post?: string;
  caption?: string;
  width: number;
  height: number;
  shadeTop: number;
  shadeBottom: number;
  children?: ReactNode;
}) {
  // Viral's and Trending's foil is laid into the picture on the screen (ViralFoil), once it's there
  const foil = rarity === 'viral' || rarity === 'trending' ? rarity : undefined;
  // (an Instant covers the picture: the foil goes in its photo)
  const foiled = foil && !(filter === 'instant' && art !== undefined);
  const picture = useRef<ViewRef>(null);
  const [picShown, setPicShown] = useState<number>();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={StyleSheet.absoluteFill}>
        <LinearGradient colors={filterColors(filter, colors)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        {art !== undefined && (
          <>
            <View ref={picture} collapsable={false} style={StyleSheet.absoluteFill}>
              <Pic source={art} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} onDisplay={() => setPicShown(art)} testID="post-art" />
            </View>
            {tint && <LinearGradient colors={[`${colors[0]}26`, `${colors[1]}40`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
          </>
        )}
        {/* Viral: a holo foil in the picture (Skia); Trending: a lighter, icy one */}
        {foiled && <ViralFoil art={art} picture={picture} there={picShown === art} width={width} height={height} light={rarity === 'trending'} />}
        {/* its filter: on a picture it changes the picture itself (a grey manga panel, golden light, sparkles);
            on a plain post, its motif over the colours. Its name is the chip next to the category. */}
        {/* (`free`: under the places for your likes, over its words) */}
        {art !== undefined ? <FilterLayer filter={filter} art={art} width={width} height={height} badge={false} post={post} caption={caption} foil={foil} free={{ top: Math.min(shadeTop + 60, height * 0.24), bottom: Math.max(height - shadeBottom, height * 0.7) }} /> : <FilterLook filter={filter} width={width} height={height} post={post} />}
        <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} style={[styles.shade, { top: 0, height: shadeTop }]} />
        <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']} style={[styles.shade, { bottom: 0, height: shadeBottom }]} />
      </View>
      {children}
      {/* its rarity (Hyped / Trending / Viral): a gacha card frame right at the screen's edge */}
      <RarityFrame rarity={rarity} width={width} height={height} inset={0} radius={RARITY_R} badge={false} />
    </View>
  );
}

const styles = StyleSheet.create({ shade: { position: 'absolute', left: 0, right: 0 } });
