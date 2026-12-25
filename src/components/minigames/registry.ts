/**
 * What every minigame component gets. A game calls `onEnd(won)` exactly once; the host
 * (MinigameHost) shows the intro, the ad and the result around it. The id → component map is in MinigameHost.
 */
import type { Balance } from '../../game/balance';
import type { Player } from './kit';

export interface MinigameProps {
  /** the run's balance (difficulty + location): a game plays the same in practice and in the feed */
  b: Balance;
  onEnd: (won: boolean) => void;
  /** who you play as and whose posts you see: who's in the game (the rhythm game always has the same ones) */
  player?: Player;
}
