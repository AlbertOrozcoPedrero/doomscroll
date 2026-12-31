/**
 * An open Feed pack (objectPack.ts): new posts for your feed, as stories (PackStories). Each one looks as it will in the
 * feed: its picture with its filter, its rarity's foil and frame, and its words (PostWords); what its layers do is under the pack's name.
 */
import { feedPic } from '../game/characters';
import { TYPE_MAP } from '../game/content';
import { applyPackWhy } from '../game/objectPack';
import { picPost } from '../game/postArt';
import { postValues } from '../game/shop';
import { useRunStore } from '../state/runStore';
import { RichText } from './Chips';
import { PackProps, PackStories, StoryItem } from './PackStories';
import { faceArt, PostFace } from './PostFace';
import { PostWords } from './PostWords';
import { tr } from '../i18n';

export function FeedPackScreen(p: PackProps) {
  const { save, onUse } = p;
  const feed = useRunStore((s) => s.save?.feed) ?? save.feed;
  const items = (save.objectPack!.cards ?? []).map((c, i): StoryItem => {
    const v = postValues(save, c);
    const who = c.pic ? picPost(feedPic(c.pic, feed)) : null;
    return {
      key: c.id,
      label: tr`${TYPE_MAP[c.type].label} post, ${v.seen[0]} Dopamine`,
      look: { art: faceArt(c, feed), colors: TYPE_MAP[c.type].colors[0], rarity: c.rarity, filter: c.filter, post: c.id, caption: who?.caption },
      info: v.extras.length ? v.extras.map((t) => <RichText key={t} text={t} size={15} />) : null,
      words: <PostWords post={{ ...c, user: who?.user ?? '', girl: who?.girl, caption: who?.caption ?? '' }} dopamine={v.seen[0]} />,
      face: (w, h) => <PostFace card={c} width={w} height={h} radius={11} stroke={5} iconSize={20} testID={`feed-pack-face-${c.id}`} />,
      why: applyPackWhy(save, i, []),
    };
  });
  return <PackStories {...p} items={items} verb={tr('Add')} what={tr('posts')} taken={tr('All added')} leaves="down" onTake={(i) => onUse(i, [])} />;
}
