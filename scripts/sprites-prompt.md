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

**Still missing:** marisol (her chibi stands in): the first try came back as her own character sheet, so her new message leaves that sheet out.
