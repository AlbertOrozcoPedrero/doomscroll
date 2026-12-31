/**
 * A post, small: the one look it has everywhere but the feed itself (your feed's grid and its tooltip, object packs,
 * your saved posts): its picture with its filter on it (no picture: its category's colours and icon), its rarity's frame,
 * and its layers as one line of icons. It fills its parent, which clips it (`width` × `height`, corners `radius`).
 */
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';
import { TYPE_MAP } from '../game/content';
import { feedPic } from '../game/characters';
import { badPic, shownPic } from '../game/postArt';
import { nightSeed } from '../game/rng';
import { useRunStore } from '../state/runStore';
import { BadKind, badOf } from '../game/deck';
import { DeckCard, SaveData } from '../game/types';
import { FILTER_LOOK, FilterLook, filterColors, GoldHalo } from './FilterLook';
import { TypeIcon } from './Icons';
import { Pic } from './Pic';
import { PICS } from './postArt.generated';
import { FilterLayer, LayerIcons, RarityFrame } from './PostLook';

/** `bad`: a bad post's kind (its own icon) */
export type FaceCard = Pick<DeckCard, 'type' | 'rarity' | 'filter' | 'seal' | 'pic'> & { bad?: BadKind; /** its id, or (a post of the feed) its card's: its filter's own drawing goes by it */ id?: string; card?: string };

/** Its picture (none: its category's colours and icon). `feed`: whose posts your feed shows (Settings): the girl's picture or her pair's boy's */
export const faceArt = (card: Pick<FaceCard, 'pic'>, feed: SaveData['feed']): number | undefined => (card.pic ? PICS[shownPic(feedPic(card.pic, feed))] : undefined);

/** How a post of your feed looks: a bad one shows its kind's icon, and the picture it has tonight (between targets: in the next one) */
export function faceOf(save: SaveData, card: DeckCard): FaceCard {
  const bad = badOf(card);
  return bad ? { ...card, bad, pic: badPic(bad, card.id, nightSeed(save.seed, save.day))?.pic } : card;
}

export function PostFace({ card, width, height, radius = 3, stroke = 3, iconSize = 17, popSeal, testID }: {
  card: FaceCard;
  width: number;
  height: number;
  radius?: number;
  /** the rarity frame's width */
  stroke?: number;
  /** its layers' icons */
  iconSize?: number;
  /** its hashtag pops on after that many ms (an object just gave it) */
  popSeal?: number;
  testID?: string;
}) {
  const feed = useRunStore((s) => s.save?.feed);
  const art = faceArt(card, feed);
  const post = card.card ?? card.id;
  return (
    <>
      {art !== undefined ? (
        <>
          <Pic source={art} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />
          <FilterLayer filter={card.filter} art={art} width={width} height={height} badge={false} post={post} />
        </>
      ) : (
        <LinearGradient colors={filterColors(card.filter, TYPE_MAP[card.type].colors[0])} style={[StyleSheet.absoluteFill, styles.plain]}>
          <FilterLook filter={card.filter} width={width} height={height} post={post} still />
          {card.filter && FILTER_LOOK[card.filter].halo && <GoldHalo size={width * 0.4} />}
          <TypeIcon type={card.type} bad={card.bad} size={Math.round(width * 0.36)} strokeWidth={2.2} />
        </LinearGradient>
      )}
      <RarityFrame rarity={card.rarity} width={width} height={height} radius={radius} stroke={stroke} badge={false} />
      <LayerIcons card={card} size={iconSize} popSeal={popSeal} testID={testID} />
    </>
  );
}

const styles = StyleSheet.create({
  plain: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
