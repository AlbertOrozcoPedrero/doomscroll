# App Store Connect metadata (copy and paste)

> Check that the name is still free in App Store Connect before you start. Names are unique on the store. Fallbacks: **Doom Scroll: Night Feed**, **Just One More Post**, **Scroll Till You Sleep**.

| Field | Value | Limit |
|---|---|---|
| **App name** | Doom Scroll | 30 |
| **Subtitle** | Scroll, like, sleep. Repeat. | 30 |
| **Primary category** | Games → Casual | |
| **Secondary category** | Games → Simulation | |
| **Price** | Free | |
| **Bundle ID** | the one you set in `app.json` (`ios.bundleIdentifier`) | |
| **SKU** | doomscroll-ios-001 | |

## Promotional text (170)
It’s 11 PM. Your battery is at 100%. How much dopamine can you farm before you fall asleep or your phone dies?

## Description (4000)
It's 11 PM. You're in bed. Just one more post…

Doom Scroll is a cosy, satirical idle game about the feed we can't put down. Scroll an endless feed of fake posts and farm as much dopamine as you can before the night ends.

HOW IT WORKS
• Scroll: one swipe, one post. Every post gives you dopamine just for looking, unless it's doom news, an ad or (ugh) your ex.
• Like: collect a post's bonus and trigger combos. Likes are limited each night, so pick wisely.
• Report & Follow: see less of what drains you and more of the channels you love. Train your own algorithm.
• Save for later: keep a combo post and fire it when the moment is right.
• Battery: every post drains your phone. Videos drain it faster.
• Sleepiness: ASMR makes you drowsy and drama keeps you awake. Fall asleep for a Sweet Dreams bonus.

THE NIGHT ENDS WHEN YOUR PHONE DIES OR YOU FALL ASLEEP.

Wake up, spend your dopamine on upgrades (bigger battery, more likes, late-night coffee, an algorithm hack for viral posts) and go back to bed.

FEATURES
• Endless procedural feed with 12 kinds of content
• Rare and viral posts worth 2× and 5× rewards
• Tolerance system: binge one thing and it stops hitting
• Short sessions, perfect for… well, bedtime
• No ads, no accounts, no tracking

All posts are fictional. No real social network was harmed.

## Keywords (100, comma-separated, no spaces)
scroll,feed,idle,clicker,dopamine,social,satire,casual,sleep,swipe,likes,simulator,meme,night

## Support URL
CHANGEME, a simple page or GitHub repo with a contact email

## Privacy Policy URL
CHANGEME, host `store/privacy-policy.md` publicly (GitHub Pages, Notion public page, Google Sites…) and also set the URL in `src/screens/HomeScreen.tsx` → `PRIVACY_URL`

## App Privacy ("nutrition label")
Answer **"Yes, we collect data from this app"**, none of it used for tracking (no longer "Data Not Collected": the gallery's votes carry a scrambled phone id):
- **Identifiers → Device ID:** app functionality (one vote per phone).
- **Usage Data → Product Interaction:** the likes and dislikes; app functionality and product improvement.
- **User Content → Other User Content:** the feedback from Settings; product improvement.

The purchase (`expo-iap`) goes straight to Apple or Google, and the iCloud copy to the player's own account: neither reaches us, so neither is collected by us.

Google Play's Data safety form: the same three (Device or other IDs, App interactions, Other user-generated content), encrypted in transit, not shared. Read each form's definitions when filling it in, above all "linked to the user".

## Age rating questionnaire (suggested answers)
Answer the questionnaire honestly. These suggestions match the current build:
- User-generated content / social networking / messaging: **No.** All content is generated offline by the game. There are no other users.
- Unrestricted web access: **No**
- Gambling / simulated gambling: **No** (there are no wagers or chance-based purchases)
- Profanity / crude humor: **Infrequent/Mild** (meme-style jokes)
- Mature/suggestive themes: **None**
- Contests, loot boxes, in-app purchases: **No**

Expected result: a low age rating (4+ or 9+). Apple decides the final value.

## Export compliance
`ITSAppUsesNonExemptEncryption = false` is already set in `app.json`, so App Store Connect won't ask about encryption.

## Screenshots
`store/screenshots/` holds iPhone 6.9" screenshots (1320 × 2868), which is the required size. Upload them in this order:
1. store-1-pickup.png (picking up the phone in bed)
2. store-2-combo.png (rare post, like and combo)
3. store-3-feed.png
4. store-4-shop.png (feed tuning)
5. store-5-asleep.png (falling asleep)

`supportsTablet` is `false`, so you **don't** need iPad screenshots.

## App Review notes
> Single-player offline game. No login required. All posts in the feed are fictional and procedurally generated on the device. The only data sent is optional: likes and dislikes of the gallery's pictures, with a scrambled device id, and feedback written in Settings.
