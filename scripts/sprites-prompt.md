# Doom Scroll: the game sprites (for the fake ad games)

Started 2026-12-25. The games are in `docs/fake-ad-games.md`. A sprite sheet is one character in chibi form, small, seen **from behind and from the front**, in the few poses the games need. The movement itself is done by the game (see "How they move").

**Status:** Freya's sheet made on 2026-12-25, first try (`reports/incoming/more/freya-sprites.jpg`), cut into 9 stickers with `reports/sprites/cut.py` (`reports/sprites/freya/`, not in the game yet). The user likes them (2026-12-25).

**Queue for all four games (27 sheets, queued 2026-12-25 behind the portraits):** the messages are written by `reports/chatgpt-relay/spritesbuild.py`; each one attaches Freya's finished sheet as the style to copy. Files arrive as `reports/incoming/more/<key>-sprites.jpg`.

| Game | Characters | Things |
|---|---|---|
| Never Skip a Beat | finn, ren, kenji, kaedeball (volleyball), rin, kaede, nia (the class) | gym |
| Bath Time | sol, silas | dogsa |
| Order Up! | bianca, bruno | dishes, cafe |
| Final Boarding | priya, pranav, lena, lars, juno, jude, marisol, mateo | airport, tourists |

Customers in the café are the chibis we have. Not made: the other pet and food characters as player (12 more sheets), only if the user wants everyone playable in every game. Backgrounds of the cells: magenta, but green for bianca and bruno (pink clothes) and blue for dishes and cafe.

**Stickers, not 3D (user, 2026-12-25):** the sprites are drawn like the chibis, and cutting them adds the same white sticker border. No 3D models anywhere in the games.

## What's on the sheet (3×3, in this order)
| | 1 | 2 | 3 |
|---|---|---|---|
| **From behind** | `back-stand` | `back-run-l` left foot up | `back-run-r` right foot up |
| **Behind, then front** | `back-cheer` jumping, both arms up | `front-stand` | `front-run` running towards us |
| **From the front, for the rhythm game** | `front-ready` knees bent, hands up | `front-catch` arms up, just caught it | `front-hit` knocked back, dizzy |

(`front-run`'s other step is the same picture mirrored.)

## Message (in her project, new chat, her character sheet AND her chibi sheet attached)
Freya's, ready to send:
```
fitness/freya-sprites: a GAME SPRITE SHEET of Freya in chibi form. Two images are attached: her character sheet and her chibi sheet. Match the chibi sheet exactly: same head size, body, face, line thickness and colours. Use the character sheet's back view for how she looks from behind.
FORMAT: square 1:1. A 3×3 grid of 9 separate full-body drawings of her, each centred in its own cell with a wide empty gap around it. Nothing touches or crosses into another cell.
SAME SIZE EVERYWHERE: identical proportions in all 9 (about 2.5 heads tall) and the same scale. When she is standing or running, her feet are at the same height in the cell, near its bottom.
CAMERA: the same in all 9: slightly above her, looking a little down, as in a mobile runner game. "From behind" means directly from behind: we see the back of her head and NO face at all.
BACKGROUND: one flat pure MAGENTA (#FF00FF) everywhere, also in the gaps between her hair strands, between her arm and body and between her legs. No floor, no shadow, no gradient, no grid lines, no frames. No magenta or pink light on her.
READABLE WHEN TINY: she is shown about 80 pixels tall. Simple, clear silhouette, a clean dark outline, flat cel shading. Her high messy ponytail is ONE chunky shape with only 3 or 4 big strands, no thin loose hairs. Hands are simple mitten-like shapes with the thumb visible.
HER LOOK: blonde high messy ponytail with a green scrunchie, green sports bra (racer back from behind), dark charcoal leggings with a green side stripe, black wristbands on both wrists, white and green trainers. Empty hands in every drawing.
THE 9 DRAWINGS, row by row, left to right:
1 from behind: standing, feet apart, arms relaxed, ready to go.
2 from behind: running away from us, LEFT foot lifted high behind her so we see its sole, right leg on the ground, right arm swinging back, ponytail swinging to the right.
3 from behind: running away from us, the opposite step: RIGHT foot lifted high behind her so we see its sole, left leg on the ground, left arm swinging back, ponytail swinging to the left.
4 from behind: jumping for joy, both fists in the air, knees bent, feet off the ground.
5 from the front: standing, feet apart, fists up, a confident grin.
6 from the front: running towards us, her left knee up, a determined smile.
7 from the front: getting ready to catch something thrown to her: knees bent, both hands open in front of her chest, eyes looking up, focused.
8 from the front: just caught it: standing tall, both arms straight up over her head, hands open and flat as if holding a big plate, mouth open in a proud shout.
9 from the front: knocked back, arms thrown out, eyes as spirals, mouth open. Funny, not hurt.
She is an adult in her 20s drawn in chibi style: cute, never childlike in outfit or behaviour. No text, letters, numbers, effects, props, speed lines or other people.
Create the image now. After it, reply with ONE line only: fitness/freya-sprites · done.
```
For another character: change the id, the name and HER LOOK. A pink character (hair or clothes) needs a flat pure GREEN (#00FF00) background instead.

## Check before using it
- 1 to 4: no face showing, and she's the same person as in the others.
- 2 and 3 are really opposite steps (most likely thing to go wrong: the same foot twice). Then ask for that one cell again, or mirror 2.
- The same size and the same foot height. Small differences are lined up when cutting.
- Magenta in every gap of the hair, none on her.

## How they move (done by the game, no extra pictures)
- **Running:** the two steps swap about 8 times a second, and she bobs up on each one, leans into the direction you slide and squashes a little when she lands.
- **Crowds:** the same few pictures many times, each starting at a different moment and a slightly different size, so they don't march in step.
- **Distance:** further away is smaller and a bit darker, with a soft round shadow under the feet.
- **Catching on the beat:** ready → catch, with a big stretch and pop on the beat, then back to ready.
- **Hit:** a white flash, a spin, then she drops out.

## Cutting and using them
`~/trellis-lab/venv/bin/python reports/sprites/sheet.py <key> <px> <m|b|g> <9 names>` writes `assets/sprites/<key>/<name>.webp` (`-` skips one). In the games since 2026-12-25: freya, finn, kenji, kaedeball (rhythm game), sol and dogsa (Bath Time; the dogs cut at 480), dishes (Order Up!).

**In the games since 2026-12-26:** ren, rin, kaede, nia, gym (Never Skip a Beat), silas (Bath Time), bianca, bruno and the café's lamp (Order Up!), priya, pranav, lena, lars, juno, jude, mateo, tourists and the airport's trolley, sign and plane (Final Boarding).

All drawn (marisol's second try on 2026-12-26: a message without her character sheet attached).

## Second sheets, for the music games (2026-12-31)
Bath Time, Order Up! and Final Boarding are deleted; their sprites stay in `assets/sprites/` for the pets, food and travel songs (a sprite nobody `require`s isn't in the app).

**freyagym** (`assets/sprites/freyagym/`, first try): push-up low and high, barbell standing and squatting, medicine ball held and thrown (facing right), tucked jump, shaker, flex. The message is Freya's own with nine new cells, her character sheet, her chibi sheet AND her first sprite sheet attached ("this is a SECOND sheet of the same girl"): `reports/chatgpt-relay/gymbuild.py`. Lying-down poses come out about 30 px of 480 higher than the standing ones: the scene moves them down.

**finngym** (`assets/sprites/finngym/`): **FALLBACK, TO REPLACE as soon as the boys' pictures are finished** (2026-12-31, ChatGPT's picture limit was used up). Finn does Freya's exercises beside her, but the nine files are copies of his other drawings: `pushup-low`, `bar-squat`, `crouch` = finn/wind; `pushup-high`, `bar-stand`, `shaker-hold` = finn/stand; `jump` = finn/cheer; `shaker` = finn/point; `flex` = finn/flex. The message for the real sheet is ready: `finngym-sprites` in `reports/chatgpt-relay/msgs.json` (made by `finngymbuild.py`), in Finn's project, with finn, finnchibi, finnsprites and freyagymsprites attached. Then `sheet.py finngym 480 m pushup-low,pushup-high,bar-stand,bar-squat,jump,crouch,shaker,shaker-hold,flex` writes over the fallbacks; check his size and height in each scene of `FreyaScenes.tsx`, and delete this flag and the one there.

One picture is all it needs. The message, in full:

```
fitness/finngym-sprites: a GAME SPRITE SHEET of Finn in chibi form, for a rhythm game. Four images are attached. 1: Finn's character sheet: WHO to draw (use its back view for how they look from behind). 2: Finn's chibi sheet: the same person in chibi form. 3: his finished first sprite sheet: this is a SECOND sheet of the same man, so copy his face, hair, stubble, clothes, line thickness, flat colours, proportions and size in the cell exactly. Do NOT repeat its poses. 4: the sheet of his gym partner, Freya, doing the same exercises: copy the POSES and the PROPS from it (the barbell, the green shaker), but every drawing is of Finn: never her face, hair or clothes.
FORMAT: square 1:1. A 3×3 grid of 9 separate full-body drawings of Finn, each centred in its own cell with a wide empty gap around it. Nothing touches or crosses into another cell.
SAME SIZE EVERYWHERE: identical proportions in all 9 (about 2.5 heads tall) and the same scale as Freya's. When standing, the feet are at the same height in the cell, near its bottom.
CAMERA: the same in all 9: at the viewer's eye height, straight on. "From behind" means directly from behind: the back of the head and NO face at all.
BACKGROUND: one flat pure MAGENTA (#FF00FF) everywhere, also in every gap (between hair strands, arms and body, legs). No floor, no shadow, no gradient, no grid lines, no frames. No magenta or pink anywhere else, and no magenta or pink light.
READABLE WHEN TINY: shown about 80 pixels tall. Simple, clear silhouette, a clean dark outline, flat cel shading. Hair in a few big chunky shapes, no thin loose hairs.
THE LOOK: blond messy half-up bun, light stubble, fitted green tank top, black joggers, white trainers, green wristband. Muscular.
His hands are empty unless a line says what he holds. The same outfit in all 9.
THE 9 DRAWINGS, row by row, left to right:
1 side view, head to the RIGHT: a push-up, at the BOTTOM: body one straight line just above the ground, elbows bent, focused. Hands and toes on the ground. (Like drawing 1 of image 4.)
2 side view, head to the RIGHT: the same push-up at the TOP: arms straight, body one straight line, a confident grin. Same size and place as drawing 1.
3 from the front: standing tall with a barbell across his shoulders behind his neck, both hands on the bar, one big round yellow plate on each end. Confident. (Like drawing 3 of image 4.)
4 from the front: the same barbell, at the bottom of a deep squat, knees out, effort. The barbell the same size as in drawing 3.
5 from the front: in the air, a tucked jump: both knees up to his chest, fists up, feet well off the ground, having fun. (Like drawing 7 of image 4.)
6 from the front: about to jump: knees bent, arms swung back, looking ahead, a grin. Feet on the ground.
7 from the front: shaking a green protein shaker bottle beside his head with both hands, eyes shut, all energy. (Like drawing 8 of image 4.)
8 from the front: holding the same green shaker bottle in one hand at chest height, the other fist on his hip, relaxed smile.
9 from the front: flexing both biceps, winking, very proud.
He is an adult in his 20s drawn in chibi style: cute, never childlike in outfit or behaviour. Tasteful. No text, letters, numbers, effects, speed lines or other people.
Create the image now. After it, reply with ONE line only: fitness/finngym-sprites · done.
```
