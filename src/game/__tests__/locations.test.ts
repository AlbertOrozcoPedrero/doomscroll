/** Locations: skins for now, but the run is wired for mutations (balance changes + always-on effects). */
import { getBalance } from '../balance';
import { ctxFromSave, startNight } from '../engine';
import { newRun, newSave } from '../economy';
import { DEFAULT_LOCATION, LOCATION_MAP, LOCATIONS, locationOf, runBalance } from '../locations';
import { migrateSave } from '../storage';
import { nightTarget } from '../engine';

describe('locations', () => {
  it('bed, bathroom, bus, couch and office exist; none has rules yet (skins only)', () => {
    expect(LOCATIONS.map((l) => l.id)).toEqual(['bed', 'bathroom', 'bus', 'couch', 'office']);
    for (const l of LOCATIONS) expect(l.mutations).toEqual([]);
    for (const l of LOCATIONS) expect(runBalance({ difficulty: 'normal', location: l.id })).toBe(getBalance('normal'));
  });

  it('new saves start in bed, old saves get the bed, and every new run is in bed for now', () => {
    expect(newSave(1).location).toBe('bed');
    const old = { ...newSave(1) } as Partial<ReturnType<typeof newSave>>;
    delete old.location;
    expect(migrateSave(old as never).location).toBe(DEFAULT_LOCATION);
    expect(migrateSave({ ...newSave(1), location: 'moon' } as never).location).toBe('bed');
    expect(newRun({ ...newSave(1), location: 'bus' }).location).toBe('bed');
    expect(locationOf({}).id).toBe('bed');
  });

  it('mutations reach the run: balance (targets, charges) and always-on effects', () => {
    const bus = LOCATION_MAP.bus;
    const keep = bus.mutations;
    bus.mutations = [
      { id: 'test-likes', description: '+1 hand, harder targets', balance: (b) => ({ ...b, start: { ...b.start, hands: b.start.hands + 1 }, target: { ...b.target, mult: b.target.mult * 2 } }) },
      { id: 'test-hook', description: 'sleepier', hooks: { sleepMult: 1.5 } },
    ];
    try {
      const save = { ...newSave(7), location: 'bus' as const };
      const b = runBalance(save);
      expect(b.start.hands).toBe(getBalance('normal').start.hands + 1);
      expect(nightTarget(save, 3)).toBeGreaterThan(nightTarget({ ...save, location: 'bed' }, 3));
      const ctx = ctxFromSave(save);
      expect(ctx.b).toBe(b);
      expect(ctx.hooks[0]).toMatchObject({ sleepMult: 1.5, label: 'Bus' });
      expect(startNight(save).handsLeft).toBe(startNight({ ...save, location: 'bed' }).handsLeft + 1);
    } finally {
      bus.mutations = keep;
    }
  });
});
