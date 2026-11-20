/**
 * What every minigame component gets. A game calls `onEnd(won)` exactly once; the host
 * (MinigameHost) shows the intro and the result around it. The id → component map is in MinigameHost.
 */
import type { Balance } from '../../game/balance';

export interface MinigameProps {
  /** the run's balance (difficulty + location): a game plays the same in practice and in the feed */
  b: Balance;
  onEnd: (won: boolean) => void;
}
