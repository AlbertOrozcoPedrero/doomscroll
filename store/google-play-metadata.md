# Google Play metadata (copy and paste)

What's the same as in the App Store isn't written twice: it's in `app-store-metadata.md`. The steps and the decisions are in `docs/store-launch.md`.

| Field | Value | Limit |
|---|---|---|
| **App name** | Doom Scroll: Just One More | 30 |
| **App or game** | Game | |
| **Category** | Card | |
| **Free or paid** | Free, with one in-app purchase (a free app can't be made paid later) | |
| **Default language** | English (United States), plus Spanish (Spain) | |
| **Package** | `com.sillytoast.doomscroll` | |
| **Email** | doomscroll.sillytoast@gmail.com | |
| **Website and privacy policy** | https://doomscroll-sillytoast.expo.app | |

## Texts

**Short description, English (80):** Your feed is your deck. Like the right posts and beat the algorithm.

**Short description, Spanish (80):** Tu feed es tu mazo. Dale like a los posts buenos y gánale al algoritmo.

**Full description (4000), both languages:** the **Description** in `app-store-metadata.md`, as it is. Google has no subtitle, promotional text or keywords: it searches the name and the descriptions.

## Pictures

| What | File | Google asks for |
|---|---|---|
| Icon | `store/google-play/icon-512.png` | 512 × 512 PNG |
| Feature graphic (the banner) | `store/google-play/feature-graphic.png`, the same in both languages | 1024 × 500, no transparency |
| Phone screenshots | `store/screenshots/en/` and `es/`, 1 to 6 in order (not `premium-review.jpg`) | 2 to 8, no longer than 2.3 times their width (ours: 2.17) |

The icon and the banner are made by `npx tsx scripts/play-graphics.ts`. The screenshots, by `scripts/store-shots.ts`: make them again when a screen changes.

## The purchase (Monetise → Products → One-time products)

| Field | Value |
|---|---|
| **Product ID** | `premium` (it can't be changed or used again) |
| **Name** | Premium / Premium |
| **Description, English** | 24 more characters, for good |
| **Description, Spanish** | 24 personajes más, para siempre |
| **Price** | $4.99 |

It can be created once a build with the billing permission is uploaded (ours has it), and must be active to be tested. Add the testers who should buy without paying as **licence testers**. Then copy the licensing key into `PLAY_KEY` (`src/store/playSignature.ts`).

## App content (the forms)

- **Privacy policy:** the link above.
- **Ads:** No.
- **Sign-in details:** nothing needs a login.
- **Target audience:** 16–17 and 18 and over; no group under 13. The art is flirty and there's alcohol in it. If it asks whether it could appeal to children, read the question with the art in mind (chibi stickers, pets).
- **Permissions declaration:** none expected. The build asks for internet, network state, vibration, audio settings and billing; `blockedPermissions` in `app.json` removes drawing over other apps and storage.

### Content rating (suggested answers)
Read each question as it is, and look at the gallery first. Answering too low can get the game removed.
- Category: Game.
- Violence, fear, drugs: **No**.
- Sexuality: **Yes** to suggestive themes or revealing clothes (swimwear, flirty poses); **No** to nudity and sex.
- Alcohol: **Yes**. Ama is a bartender: cocktails, shots and champagne in most of her posts.
- Crude humour or language: the same as in the App Store's form (**mild**).
- Gambling, real or simulated: **No**.
- Can players talk to each other or share content: **No**. Feedback only reaches us; votes are only shown as totals.
- Shares the player's location: **No**.
- Digital purchases: **Yes**. Random items for real money: **No** (packs are bought only with clout, which can't be bought).

### Data safety
Collects data: **Yes**. Shares it: **No** (Cloudflare runs our server for us, which Google counts as a service provider). Encrypted in transit: **Yes**. Accounts: **none**.

| Google's data type | What it is | Required or optional | Why |
|---|---|---|---|
| App activity → App interactions | The runs played | Required (it can't be turned off) | App functionality, Analytics |
| App activity → App interactions | Likes and dislikes in the Gallery | (the type gets one answer: Required, because of the runs) | App functionality, Analytics |
| App activity → Other user-generated content | Feedback written in Settings | Optional | App functionality, Analytics |
| App info and performance → Crash logs | The game's errors, with the phone's model and system | Required (it can't be turned off) | Analytics (Google puts finding and fixing errors there) |
| Device or other IDs | The phone's scrambled id, for one vote per phone and the daily limits | Required (it goes with the runs and the errors) | App functionality, Fraud prevention and security |

Processed only in memory ("ephemerally"): **No**. A way to ask for the data to be deleted: feedback can be deleted by email and votes taken back in the Gallery, but the runs and the errors have nothing that says whose they are, so don't claim that all of it can.
