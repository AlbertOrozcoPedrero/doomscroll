/**
 * The girls' voices: VOICEVOX (free Japanese text-to-speech), one voice per girl and 8 lines, one per moment, with the
 * same intent for every girl but in her own words. `npx tsx scripts/girl-voices.ts` (with the VOICEVOX engine running)
 * turns these into assets/voices/<girl>/<slot>.mp3 and src/components/voices.generated.ts.
 *
 * Every voice here was checked against its character's own terms (not only VOICEVOX's): commercial use in a game, as
 * the voice of an original character, with only a credit and no asking first. A new girl's voice must pass the same
 * check (scripts/post-art-prompt.md, "Every new girl goes everywhere the girls are listed"). Each voice's credit,
 * `VOICEVOX:<voice>`, is listed in Settings → Credits (VOICE_CREDITS).
 *
 * Where they speak: the gift chat (greeting, flirty on liking her selfie, gift thanks, good night) and the night
 * (win / jackpot on a cash out, bust when the pot is lost; voiceCues.ts). `tease` has no place yet.
 */
import type { GiftGirl } from './giftShop';

export const VOICE_SLOTS = ['greeting', 'tease', 'win', 'jackpot', 'bust', 'gift', 'flirty', 'night'] as const;
export type VoiceSlot = (typeof VOICE_SLOTS)[number];

/**
 * How a line is delivered (VOICEVOX's speed, pitch and intonation; 1 / 0 / 1 are VOICEVOX's defaults). A to D are
 * ours, P1 to P6 are settings shared online (P2's pitch and P3's intonation are our reading of a range, P5's pitch is
 * clamped to VOICEVOX's limit, P6 is unverified). D uses the girl's `mood` style when she has one, else a soft read.
 */
export const VOICE_TAKES = {
  A: { label: 'as recorded', speed: 1, pitch: 0, intonation: 1 },
  B: { label: 'livelier', speed: 1, pitch: 0, intonation: 1.4 },
  C: { label: 'very lively', speed: 1.08, pitch: 0.04, intonation: 1.7 },
  D: { label: 'her mood style, or soft', speed: 1, pitch: 0, intonation: 1.4 },
  P1: { label: 'basic (simulationroom999.com)', speed: 1.1, pitch: 0, intonation: 1.2 },
  P2: { label: 'low tension (simulationroom999.com)', speed: 1, pitch: -0.03, intonation: 0.7 },
  P3: { label: 'narration (crystal-method.com)', speed: 0.9, pitch: 0, intonation: 1.35 },
  P4: { label: 'energetic (nekosakamiti.com)', speed: 1, pitch: 0, intonation: 1.5 },
  P5: { label: 'sweet & slow (note.com/lef_works)', speed: 0.8, pitch: -0.15, intonation: 1 },
  P6: { label: 'Metan base (has-iroha.com, unverified)', speed: 1.12, pitch: -0.06, intonation: 1.12 },
} as const;
/** D without a mood style: softer, lower, slower */
export const SOFT_TAKE = { speed: 0.9, pitch: -0.04, intonation: 1.3 } as const;
export type VoiceTake = keyof typeof VOICE_TAKES;

export interface VoiceLine {
  /** VOICEVOX style id (a voice's styles: Normal, Sweet, Whisper…) */
  style: number;
  text: string;
  /** what it means */
  en: string;
  take: VoiceTake;
}
export interface GirlVoice {
  /** the VOICEVOX voice (its credit is `VOICEVOX:<voice>`) */
  voice: string;
  /** the style take D uses */
  mood?: { style: number; name: string };
  lines: Record<VoiceSlot, VoiceLine>;
}

export const GIRL_VOICES: Record<GiftGirl, GirlVoice> = {
  freya: {
    voice: '中部つるぎ',
    mood: { style: 96, name: 'Hushed' },
    lines: {
      greeting: { style: 94, text: 'よっ、来たね。今日も脚の日だよ', en: 'hey, you came. it\'s leg day', take: 'B' },
      tease: { style: 94, text: '見てた？この重さ、余裕だから', en: 'did you see? this weight is easy', take: 'P1' },
      win: { style: 94, text: 'よっしゃー！自己ベスト！', en: 'yes! personal best!', take: 'C' },
      jackpot: { style: 94, text: '大当たり！ほら、筋肉は裏切らない', en: 'jackpot! muscles never lie', take: 'C' },
      bust: { style: 95, text: 'くっ、もう一回！', en: 'ugh, one more time!', take: 'P4' },
      gift: { style: 94, text: 'プロテイン？うれしい、ありがと', en: 'protein? yay, thanks', take: 'B' },
      flirty: { style: 94, text: 'ふふ、こっち見すぎ', en: 'heh, you\'re staring', take: 'D' },
      night: { style: 94, text: 'おやすみ。明日もサボらないでよ', en: 'night. don\'t skip tomorrow', take: 'P1' },
    },
  },
  kaede: {
    voice: '春日部つむぎ',
    lines: {
      greeting: { style: 8, text: 'おっす！今日も試合だよ、見ててね', en: 'hey! game day again, watch me', take: 'B' },
      tease: { style: 8, text: '見た？今のスパイク、止められないでしょ', en: 'see that spike? unstoppable, right?', take: 'C' },
      win: { style: 8, text: 'よっしゃ！ゲームポイント！', en: 'yes! game point!', take: 'C' },
      jackpot: { style: 8, text: '完全勝利！キャプテンについてきて正解でしょ', en: 'total victory! good thing you followed the captain', take: 'C' },
      bust: { style: 8, text: '負けた…でも次はリベンジだから！', en: 'lost… but it\'s a rematch next time!', take: 'P4' },
      gift: { style: 8, text: 'え、新しいシューズ？最高、ありがと！', en: 'new shoes? the best, thanks!', take: 'B' },
      flirty: { style: 8, text: '次の試合、最前列で応援してよね', en: 'cheer for me from the front row next game', take: 'P1' },
      night: { style: 8, text: 'おやすみ。明日の朝練、遅れないでよ', en: 'night. don\'t be late for morning practice', take: 'P1' },
    },
  },
  rin: {
    voice: '波音リツ',
    mood: { style: 65, name: 'Queen' },
    lines: {
      greeting: { style: 9, text: 'おはよう。街より先に、起きてた', en: 'morning. i was up before the city', take: 'P3' },
      tease: { style: 9, text: '呼吸を合わせて。…そう、上手', en: 'breathe with me. …yes, good', take: 'P5' },
      win: { style: 9, text: '一本、取った', en: 'point taken', take: 'B' },
      jackpot: { style: 9, text: '大当たり。心が静かだと、よく見える', en: 'jackpot. a quiet mind sees clearly', take: 'P3' },
      bust: { style: 9, text: 'ふむ。焦らない、もう一度', en: 'hm. no rush, once more', take: 'P2' },
      gift: { style: 9, text: 'ありがとう。大切にする', en: 'thank you. i\'ll take care of it', take: 'P3' },
      flirty: { style: 9, text: '隣で座禅、してみる？', en: 'want to meditate beside me?', take: 'D' },
      night: { style: 9, text: 'おやすみ。深く息を吸って', en: 'good night. breathe deep', take: 'P5' },
    },
  },
  nia: {
    voice: '四国めたん',
    mood: { style: 4, name: 'Sexy' },
    lines: {
      greeting: { style: 6, text: '信じて。今回は大丈夫だから', en: 'trust me. it\'s fine this time', take: 'P6' },
      tease: { style: 6, text: 'え、怖いの？かわいいね', en: 'what, scared? cute', take: 'D' },
      win: { style: 0, text: 'やったぁ！言ったでしょ？', en: 'yay! told you so', take: 'C' },
      jackpot: { style: 0, text: '大当たり〜！わたし天才かも', en: 'jackpot~ maybe i\'m a genius', take: 'P4' },
      bust: { style: 6, text: 'あれ？たぶん、計算どおり', en: 'huh? probably part of the plan', take: 'P2' },
      gift: { style: 0, text: 'プレゼント？もう、ずるい', en: 'a present? ugh, not fair', take: 'B' },
      flirty: { style: 0, text: 'ふふっ、ついてきて', en: 'hehe, follow me', take: 'D' },
      night: { style: 0, text: 'おやすみ。夢でも一緒に跳ぼうね', en: 'night. let\'s jump together in dreams too', take: 'P5' },
    },
  },
  hana: {
    voice: '四国めたん',
    mood: { style: 37, name: 'Hushed' },
    lines: {
      greeting: { style: 36, text: 'ふぁ…おはよ。猫が上から降りてくれない', en: 'yawn… morning. the cat won\'t get off me', take: 'P5' },
      tease: { style: 0, text: '見て、箱の中で寝てる。ベッド買ったのに', en: 'look, asleep in the box. i bought a bed', take: 'B' },
      win: { style: 0, text: 'やったぁ…お昼寝の勝ち', en: 'yay… the nap wins', take: 'P1' },
      jackpot: { style: 0, text: '大当たり…猫たちもごろごろ言ってる', en: 'jackpot… the cats are purring too', take: 'B' },
      bust: { style: 36, text: 'あぁ…まあいっか、寝よ', en: 'ah… whatever, let\'s sleep', take: 'P2' },
      gift: { style: 0, text: 'ちゅーる？みんな大喜びだよ、ありがと', en: 'cat treats? they\'re thrilled, thanks', take: 'B' },
      flirty: { style: 36, text: '一緒にお昼寝、する？', en: 'nap with me?', take: 'D' },
      night: { style: 36, text: 'おやすみ…猫と一緒に、まるくなるね', en: 'night… curling up with the cats', take: 'P5' },
    },
  },
  yara: {
    voice: '中国うさぎ',
    mood: { style: 62, name: 'Surprised' },
    lines: {
      greeting: { style: 61, text: 'こんにちは！今日もモフモフだよ', en: 'hi! fluffy day again', take: 'B' },
      tease: { style: 61, text: '見て見て、チュロスがドラゴンに！', en: 'look look, churro\'s a dragon!', take: 'C' },
      win: { style: 62, text: 'えっ、すごい！やったー！', en: 'what, amazing! yay!', take: 'C' },
      jackpot: { style: 62, text: '大当たり！みんなでお祝いだね', en: 'jackpot! let\'s all celebrate', take: 'C' },
      bust: { style: 64, text: 'あう、ざんねん…', en: 'aww, too bad…', take: 'P2' },
      gift: { style: 61, text: 'おやつのプレゼント？ありがとう！', en: 'a treat for us? thank you!', take: 'P4' },
      flirty: { style: 61, text: 'いいね押してくれた？えへへ', en: 'did you like it? hehe', take: 'B' },
      night: { style: 61, text: 'おやすみなさい。みんなでくっついて寝るね', en: 'good night. we\'ll all cuddle up', take: 'P5' },
    },
  },
  pip: {
    voice: '櫻歌ミコ',
    lines: {
      greeting: { style: 43, text: 'おはよー！小鳥たちと一緒に起きたよ', en: 'morning! woke up with the birdies', take: 'C' },
      tease: { style: 43, text: '見て見て、肩の上が満員なの', en: 'look look, my shoulder is full', take: 'C' },
      win: { style: 43, text: 'やったー！ピピッと決まった！', en: 'yay! nailed it, tweet!', take: 'C' },
      jackpot: { style: 43, text: '大当たり！みんなでさえずってる！', en: 'jackpot! everyone\'s chirping!', take: 'C' },
      bust: { style: 43, text: 'あれれ、羽が抜けちゃった…', en: 'uh-oh, lost a feather…', take: 'P1' },
      gift: { style: 43, text: 'わぁ、ひまわりの種！ありがとう！', en: 'wow, sunflower seeds! thank you!', take: 'P4' },
      flirty: { style: 43, text: 'ねえ、わたしの髪に何かついてない？', en: 'hey, is something in my hair?', take: 'B' },
      night: { style: 43, text: 'おやすみ。巣に帰る時間だね', en: 'night. time to fly home to the nest', take: 'D' },
    },
  },
  sol: {
    voice: '満別花丸',
    mood: { style: 72, name: 'Cutesy' },
    lines: {
      greeting: { style: 70, text: 'おはよう！トレーニングの時間だよ！', en: 'morning! training time!', take: 'P4' },
      tease: { style: 70, text: 'いい子いい子！今の見た？', en: 'good girl! did you see that?', take: 'C' },
      win: { style: 70, text: 'やったー！満点！', en: 'yay! full marks!', take: 'C' },
      jackpot: { style: 70, text: '大当たりー！ごほうびだね！', en: 'jackpot! treat time!', take: 'C' },
      bust: { style: 69, text: 'あちゃー、もう一回いこう', en: 'oops, let\'s go again', take: 'P1' },
      gift: { style: 70, text: 'わぁ、プレゼント！ありがとう！', en: 'wow, a present! thank you!', take: 'C' },
      flirty: { style: 72, text: 'わたしもごほうび、ほしいなぁ', en: 'i want a treat too~', take: 'D' },
      night: { style: 69, text: 'おやすみ！明日もがんばろうね', en: 'night! let\'s do our best tomorrow', take: 'B' },
    },
  },
  marisol: {
    voice: '九州そら',
    mood: { style: 17, name: 'Sexy' },
    lines: {
      greeting: { style: 15, text: 'いちばん乗り。一緒に泳ぐ？', en: 'first in. swim with me?', take: 'B' },
      tease: { style: 15, text: '景色より、わたしを見てるでしょ', en: 'you\'re looking at me, not the view', take: 'D' },
      win: { style: 15, text: 'やったぁ！最高の一日！', en: 'yay! best day ever!', take: 'C' },
      jackpot: { style: 16, text: '大当たり！今夜はお祝いね', en: 'jackpot! celebrating tonight', take: 'P4' },
      bust: { style: 15, text: 'あらら、ざんねん', en: 'oh no, too bad', take: 'P1' },
      gift: { style: 15, text: 'プレゼント？うれしい、大事にするね', en: 'a present? i love it, i\'ll treasure it', take: 'B' },
      flirty: { style: 19, text: 'ねえ、次はどこに行きたい？', en: 'hey, where do you want to go next?', take: 'D' },
      night: { style: 15, text: 'おやすみ。波の音、聞こえる？', en: 'night. can you hear the waves?', take: 'P5' },
    },
  },
  lena: {
    voice: '冥鳴ひまり',
    lines: {
      greeting: { style: 14, text: 'おはよう。静かな朝だよ', en: 'morning. it\'s a quiet morning', take: 'D' },
      tease: { style: 14, text: 'ここ、きみにも見せたかった', en: 'i wanted to show you this place', take: 'P3' },
      win: { style: 14, text: 'やった。登りきったよ', en: 'did it. made it to the top', take: 'B' },
      jackpot: { style: 14, text: '大当たり。空まで踊ってる', en: 'jackpot. even the sky is dancing', take: 'B' },
      bust: { style: 14, text: 'ざんねん。でも、また来ようね', en: 'too bad. but let\'s come again', take: 'D' },
      gift: { style: 14, text: 'ありがとう。あったかいね', en: 'thank you. that\'s warm', take: 'D' },
      flirty: { style: 14, text: 'となり、座る？', en: 'sit next to me?', take: 'P5' },
      night: { style: 14, text: 'おやすみ。星がきれいだよ', en: 'good night. the stars are beautiful', take: 'P5' },
    },
  },
  juno: {
    voice: 'WhiteCUL',
    mood: { style: 24, name: 'Happy' },
    lines: {
      greeting: { style: 23, text: 'やっほー。今日のベストショット、見る？', en: 'yo. want to see today\'s best shot?', take: 'P1' },
      tease: { style: 24, text: 'この屋上、教えてあげない', en: 'not telling you where this rooftop is', take: 'D' },
      win: { style: 24, text: 'やったー！完璧な一枚！', en: 'yay! the perfect shot!', take: 'C' },
      jackpot: { style: 24, text: '大当たり！フレームに収まりきらない', en: 'jackpot! it won\'t fit in the frame', take: 'C' },
      bust: { style: 25, text: 'あー、ピンボケ…ざんねん', en: 'ah, out of focus… too bad', take: 'P2' },
      gift: { style: 24, text: 'フィルム？わかってるね、ありがと', en: 'film? you get me, thanks', take: 'B' },
      flirty: { style: 23, text: 'ほら、笑って。一枚撮るよ', en: 'come on, smile. one shot', take: 'P1' },
      night: { style: 23, text: 'おやすみ。夜の街、きれいだったね', en: 'night. the city was pretty tonight', take: 'P3' },
    },
  },
  priya: {
    voice: '小夜/SAYO',
    lines: {
      greeting: { style: 46, text: 'こんにちは。今日はどこを描こうかな', en: 'hello. where should i draw today?', take: 'P3' },
      tease: { style: 46, text: '見て。思わず声が出ちゃった', en: 'look. i gasped out loud', take: 'B' },
      win: { style: 46, text: 'やった。うまく描けたよ', en: 'yay. it came out nicely', take: 'B' },
      jackpot: { style: 46, text: '大当たり。この景色、ずっと覚えてる', en: 'jackpot. i\'ll remember this view forever', take: 'B' },
      bust: { style: 46, text: 'ざんねん。でも、いい思い出', en: 'too bad. still a good memory', take: 'D' },
      gift: { style: 46, text: '新しい絵の具？ありがとう', en: 'new paints? thank you', take: 'B' },
      flirty: { style: 46, text: 'きみのことも、描いてあげようか', en: 'want me to draw you too?', take: 'P5' },
      night: { style: 46, text: 'おやすみ。また明日、旅の続きね', en: 'good night. more travels tomorrow', take: 'D' },
    },
  },
  mei: {
    voice: '櫻歌ミコ',
    lines: {
      greeting: { style: 44, text: 'こんばんは。夜はこれからだよ', en: 'evening. the night is just starting', take: 'D' },
      tease: { style: 44, text: '小籠包、はい、あーんして', en: 'soup dumpling. here, say aah', take: 'P1' },
      win: { style: 44, text: 'やった。辛さレベル、クリア', en: 'did it. spice level cleared', take: 'B' },
      jackpot: { style: 44, text: '大当たり。今夜は全部わたしのおごり', en: 'jackpot. everything\'s on me tonight', take: 'P4' },
      bust: { style: 44, text: 'あーあ、スープこぼしちゃった', en: 'ah, i spilled the soup', take: 'P2' },
      gift: { style: 44, text: '夜食の差し入れ？わかってるね', en: 'a midnight snack for me? you get me', take: 'B' },
      flirty: { style: 44, text: '二時の屋台、付き合ってくれる？', en: 'keep me company at the 2am stall?', take: 'D' },
      night: { style: 44, text: 'おやすみ。…まだ寝ないけどね', en: 'good night. …not that i\'m sleeping yet', take: 'P1' },
    },
  },
  bianca: {
    voice: '東北ずん子',
    lines: {
      greeting: { style: 107, text: 'いらっしゃい！ちょうどパスタが茹で上がったよ', en: 'welcome! the pasta just finished boiling', take: 'B' },
      tease: { style: 107, text: 'ほら、あーん。熱いから気をつけて', en: 'here, say aah. careful, it\'s hot', take: 'P1' },
      win: { style: 107, text: 'やった！最高の出来！マンマミーア！', en: 'yes! a perfect dish! mamma mia!', take: 'C' },
      jackpot: { style: 107, text: '大当たり！今夜はごちそうよ！', en: 'jackpot! it\'s a feast tonight!', take: 'C' },
      bust: { style: 107, text: 'あら、焦がしちゃった。もう一回作るね', en: 'oh, i burned it. i\'ll make another', take: 'P1' },
      gift: { style: 107, text: '新しいエプロン？うれしい、ありがとう！', en: 'a new apron? i love it, thank you!', take: 'B' },
      flirty: { style: 107, text: '最初のひと口は、あなたのものよ', en: 'the first bite is yours', take: 'D' },
      night: { style: 107, text: 'おやすみ。お腹いっぱいで寝てね', en: 'good night. sleep with a full tummy', take: 'D' },
    },
  },
  lulu: {
    voice: 'あいえるたん',
    lines: {
      greeting: { style: 68, text: 'おはよう！朝ごはんはケーキだよ！', en: 'morning! cake for breakfast!', take: 'C' },
      tease: { style: 68, text: '見て、ぷるぷるしてる！かわいい！', en: 'look, it\'s jiggling! so cute!', take: 'C' },
      win: { style: 68, text: 'やったー！いちばん上のマカロン、ゲット！', en: 'yay! i got the top macaron!', take: 'C' },
      jackpot: { style: 68, text: '大当たり！ドーナツの壁、ぜんぶ食べちゃう！', en: 'jackpot! i\'ll eat the whole doughnut wall!', take: 'C' },
      bust: { style: 68, text: 'えーん、ケーキ落としちゃった…', en: 'waah, i dropped my cake…', take: 'B' },
      gift: { style: 68, text: 'ケーキのプレゼント？大好き！ありがとう！', en: 'a cake for me? i love it! thank you!', take: 'C' },
      flirty: { style: 68, text: 'ひと口あげる。…ほんとにひと口だけね', en: 'you can have a bite. …just one bite', take: 'P1' },
      night: { style: 68, text: 'おやすみ。夢でもスイーツ食べるね', en: 'good night. i\'ll eat sweets in my dreams too', take: 'P5' },
    },
  },
  ama: {
    voice: '東北イタコ',
    lines: {
      greeting: { style: 109, text: 'いらっしゃい。いつもの、作るわね', en: 'welcome. the usual?', take: 'D' },
      tease: { style: 109, text: 'シェイクしてるところ、見てたでしょ', en: 'you were watching me shake that', take: 'D' },
      win: { style: 109, text: 'やったわ。今夜は最高の一杯', en: 'there. tonight\'s best drink', take: 'P1' },
      jackpot: { style: 109, text: '大当たり。この一杯はおごりよ', en: 'jackpot. this one\'s on the house', take: 'B' },
      bust: { style: 109, text: 'あら、ざんねん。もう一杯いかが', en: 'oh, too bad. one more?', take: 'D' },
      gift: { style: 109, text: '花束？うれしい、ありがとう', en: 'flowers? how sweet, thank you', take: 'B' },
      flirty: { style: 109, text: 'もう少し、ここにいて', en: 'stay a little longer', take: 'P5' },
      night: { style: 109, text: 'おやすみなさい。また来てね', en: 'good night. come again', take: 'D' },
    },
  },
};

/** Every voice's credit, once each (the voices' terms ask for it where players can find it) */
export const VOICE_CREDITS = [...new Set(Object.values(GIRL_VOICES).map((v) => `VOICEVOX:${v.voice}`))];
