/**
 * What's written on a post, bottom left: whose it is, its category and hashtag, what it gives and its filter, its caption.
 * The same in the feed (PostCard) and in a Feed pack (FeedPackScreen).
 */
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { isWild } from '../game/deck';
import type { Post } from '../game/types';
import { CharacterFace, hasFace } from './Character';
import { TagChip, TypeChip } from './Chips';
import { FilterChip } from './FilterLook';
import { HashtagSticker } from './PostLook';
import { PostStats } from './PostStats';

type Words = Pick<Post, 'type' | 'user' | 'caption'> & Partial<Pick<Post, 'girl' | 'avatar' | 'bad' | 'filter' | 'seal' | 'tags'>>;

export function PostWords({ post, plain, dopamine, scrolls, likes, sealAdded, clear = 0 }: {
  post: Words;
  /** only whose it is and its caption (a playable ad) */
  plain?: boolean;
  /** what it gives in a hand (null: no stats) */
  dopamine: number | null;
  /** how many times you've scrolled it away and liked it this run */
  scrolls?: number;
  likes?: number;
  /** its hashtag just went on: it pops in */
  sealAdded?: boolean;
  /** the chips stay this far from the right (the foresee column) */
  clear?: number;
}) {
  // the category chip's height (the hashtag next to it matches it)
  const [chipH, setChipH] = useState<number | null>(null);
  return (
    <>
      {!!post.user && <View style={styles.channelRow}>
        {/* her post: her face (a post with no girl's picture keeps its channel's emoji; in a pack it has no channel yet) */}
        <View style={styles.avatar} testID={post.girl ? `post-avatar-${post.girl}` : undefined}>
          {post.girl && hasFace(post.girl) ? <CharacterFace id={post.girl} size={31} /> : <Text style={styles.avatarText}>{post.avatar}</Text>}
        </View>
        <Text style={styles.handle} numberOfLines={1}>{post.user}</Text>
      </View>}
      {/* Category first, tags right next to it; wraps to a new line only if needed */}
      {!plain && (
        <View style={[styles.row, { marginRight: clear }]} testID="post-type">
          {/* (a Black & White post is wild, any category: its chip, empty) */}
          <View onLayout={(e) => setChipH(Math.round(e.nativeEvent.layout.height))}>
            <TypeChip type={post.type} bad={post.bad} large center iconOnly={false} empty={isWild(post.filter)} />
          </View>
          {/* its hashtag (seal): right after the category, straight, as tall as the category chip */}
          {post.seal && <HashtagSticker seal={post.seal} height={chipH ?? 28} pop={sealAdded} />}
          {post.tags?.filter((t) => t !== post.seal).map((t) => <TagChip key={t} tag={t} small center />)}
        </View>
      )}
      {/* small chips: the dopamine it gives in a hand (its category's levels and glow-ups in it; what its layers and your friends add plays as it scores), then how many times you've scrolled it away and liked it this run. A post that gives none, a bad one: no chip. Its filter's name next to them */}
      {!plain && (dopamine !== null || post.filter) && (
        <View style={[styles.row, { marginRight: clear }]} testID="post-stats">
          {dopamine !== null && <PostStats dopamine={dopamine || undefined} scrolls={scrolls} likes={likes} />}
          {post.filter && <FilterChip filter={post.filter} />}
        </View>
      )}
      {!!post.caption && <Text style={styles.caption} numberOfLines={1}>{post.caption}</Text>}
    </>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 };

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  channelRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 34, height: 34, borderRadius: 17, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.7)' },
  avatarText: { fontSize: 18 },
  handle: { color: '#fff', fontWeight: '800', fontSize: 15, flexShrink: 1, ...shadow },
  caption: { color: '#fff', fontSize: 14, ...shadow },
});
