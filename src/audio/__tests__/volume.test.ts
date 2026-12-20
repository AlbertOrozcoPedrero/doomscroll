import { vol, VOLUME_TOP } from '../sound';

describe('volume levels', () => {
  it('10 plays at the top volume, each step down 3 dB quieter', () => {
    expect(vol('music', 10)).toBeCloseTo(VOLUME_TOP.music, 5);
    expect(vol('music', 5)).toBeCloseTo(VOLUME_TOP.music * 10 ** (-15 / 20), 5);
    expect(vol('sfx', 9) / vol('sfx', 10)).toBeCloseTo(10 ** (-3 / 20), 5);
  });
  it('1 is still heard (about a twentieth of the top)', () => {
    for (const k of ['sfx', 'voices', 'music'] as const) expect(vol(k, 1) / VOLUME_TOP[k]).toBeGreaterThan(0.04);
  });
});
