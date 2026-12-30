/** The game's sound comes from one place: src/sound.ts, and components/Pressable.tsx for all that's tapped. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Animated } from 'react-native';
import { createAudioPlayer } from 'expo-audio';
import { Pressable } from '../components/Pressable';
import { haptic } from '../haptics';
import * as Haptics from 'expo-haptics';
import { cloutSound, holdSong, lowerSong, scoreStep, sound, startSound } from '../sound';
import { SOUNDS } from '../sounds.generated';
import { loadFeel, setFeel, useFeel, volumeOf } from '../state/feel';
import { VolumeSlider } from '../components/VolumeSlider';
import { BedroomStage } from '../components/BedroomStage';
import { ASLEEP_MS } from '../components/AsleepPanels';
import { PICKUP_MS } from '../components/PickupPanels';

/** the files still on their way to the phone: what's waiting for them (null: they're all here) */
let mockComing: (() => void)[] | null = null;
jest.mock('expo-asset', () => ({
  Asset: { fromModule: () => ({ downloaded: !mockComing, downloadAsync: () => ({ then: (f: () => void) => (mockComing!.push(f), { catch: () => {} }) }) }) },
}));

const made = jest.mocked(createAudioPlayer);
/** how many times this sound has played */
const played = (name: keyof typeof SOUNDS) => made.mock.calls.reduce((n, [file], i) => (file === SOUNDS[name].file ? n + jest.mocked((made.mock.results[i].value as { play: () => void }).play).mock.calls.length : n), 0);

beforeEach(() => {
  jest.useFakeTimers();
  setFeel({ music: 9, effects: 10, vibration: true });
});
afterEach(() => {
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

it('a tap sounds; one whose action sounded adds nothing; its own sound, null and disabled', async () => {
  await render(
    <>
      <Pressable testID="plain" onPress={() => {}} />
      <Pressable testID="like" onPress={() => haptic('medium', 'like')} />
      <Pressable testID="back" sound="back" onPress={() => {}} />
      <Pressable testID="none" haptic={null} onPress={() => {}} />
      <Pressable testID="off" disabled onPress={() => {}} />
    </>,
  );
  for (const id of ['plain', 'like', 'back', 'none', 'off']) await fireEvent.press(screen.getByTestId(id));
  expect([played('tap'), played('like'), played('back')]).toEqual([1, 1, 1]);
});

it('off in Settings: no sound effect, no vibration', () => {
  const impact = jest.mocked(Haptics.impactAsync);
  impact.mockClear();
  const before = played('drop');
  setFeel({ effects: 0 });
  haptic('drop');
  expect(played('drop')).toBe(before);
  expect(impact).toHaveBeenCalledTimes(1);
  setFeel({ effects: 10, vibration: false });
  haptic('drop');
  expect(played('drop')).toBe(before + 1);
  expect(impact).toHaveBeenCalledTimes(1);
});

it('the same sound over itself: up to three at once, and each is ready again once it ends', () => {
  const players = () => made.mock.calls.filter(([file]) => file === SOUNDS.scroll.file).length;
  for (let i = 0; i < 5; i++) sound('scroll');
  expect(players()).toBe(3);
  expect(played('scroll')).toBe(5);
  jest.advanceTimersByTime(2000);
  sound('scroll');
  expect(players()).toBe(3);
});

it('what you pick in Settings is kept', async () => {
  setFeel({ music: 4 });
  expect(JSON.parse((await AsyncStorage.getItem('doomscroll.feel'))!)).toEqual({ music: 4, effects: 10, vibration: true });
  useFeel.setState({ music: 9 });
  await loadFeel();
  expect(useFeel.getState().music).toBe(4);
  // (as it was kept before there were levels)
  await AsyncStorage.setItem('doomscroll.feel', JSON.stringify({ music: false, effects: true }));
  await loadFeel();
  expect(useFeel.getState()).toMatchObject({ music: 0, effects: 10 });
});

it('clout: one coin up to 5 at once, a handful above', () => {
  cloutSound(1);
  cloutSound(5);
  expect([played('clout'), played('cloutMany')]).toEqual([2, 0]);
  cloutSound(6);
  expect([played('clout'), played('cloutMany')]).toEqual([2, 1]);
});

it('a hit climbs, less and less, up to the last note', () => {
  const steps = Array.from({ length: 200 }, (_, n) => scoreStep(n));
  expect(steps[0]).toBe(0);
  expect(steps.every((x, i) => !i || x >= steps[i - 1])).toBe(true);
  expect(steps[199]).toBe(8);
});

it('the song: loops, stops when it is off or a minigame has its own, and goes on after', () => {
  startSound();
  const i = made.mock.calls.findIndex(([file]) => file === require('../../assets/music/night-lofi.m4a'));
  const song = made.mock.results[i].value as { loop: boolean; volume: number; play: jest.Mock; pause: jest.Mock };
  expect(song.loop).toBe(true);
  expect(song.play).toHaveBeenCalledTimes(1);
  setFeel({ music: 0 });
  expect(song.pause).toHaveBeenCalledTimes(1);
  setFeel({ music: 9 });
  holdSong(true);
  expect(song.pause).toHaveBeenCalledTimes(2);
  holdSong(false);
  expect(song.play).toHaveBeenCalledTimes(3);
  // quieter while a hit scores, then back
  const loud = song.volume;
  lowerSong(true);
  jest.advanceTimersByTime(600);
  expect(song.volume).toBeCloseTo(loud * 0.3);
  lowerSong(false);
  jest.advanceTimersByTime(1500);
  expect(song.volume).toBeCloseTo(loud);
  // a level down: quieter at once
  setFeel({ music: 8 });
  expect(song.volume).toBeCloseTo(loud * 0.708);
});

it('the slider: a level at a time, never past its ends, and each heard at its own volume', async () => {
  const Slider = () => <VolumeSlider label="Sound effects" value={useFeel((f) => f.effects)} onChange={(effects) => setFeel({ effects })} says="tap" testID="vol" />;
  await render(<Slider />);
  const step = (actionName: string) => fireEvent(screen.getByTestId('vol'), 'accessibilityAction', { nativeEvent: { actionName } });
  await step('increment');
  expect(useFeel.getState().effects).toBe(10);
  for (let i = 9; i >= 0; i--) {
    await step('decrement');
    expect(useFeel.getState().effects).toBe(i);
  }
  expect(screen.getByTestId('vol-level')).toHaveTextContent('Off');
  await step('decrement');
  expect(useFeel.getState().effects).toBe(0);
  expect([volumeOf(0), volumeOf(10)]).toEqual([0, 1]);
  expect(volumeOf(1)).toBeGreaterThan(0.03);
});

it('picking the phone up and falling asleep: each moment sounds once, in order; skipped, the rest stays quiet', async () => {
  const stage = (phase: 'intro' | 'outro-asleep') => <BedroomStage width={390} height={844} phase={phase} room="girl" onIntroDone={() => {}} onOutroDone={() => {}}>{null}</BedroomStage>;
  // (under Jest an animation is over as soon as it starts: here it lasts)
  const lasts = { start: () => {}, stop: () => {}, reset: () => {} } as unknown as Animated.CompositeAnimation;
  jest.spyOn(Animated, 'sequence').mockReturnValue(lasts);
  jest.spyOn(Animated, 'parallel').mockReturnValue(lasts);
  const names = ['buzz', 'grab', 'flip', 'comes', 'slip', 'fall', 'bonk'] as const;
  const now = () => names.map(played).join('');
  await render(stage('intro'));
  expect(now()).toBe('0000000');
  await act(async () => void jest.advanceTimersByTime(500 + PICKUP_MS));
  expect(now()).toBe('1111000');
  await screen.rerender(stage('outro-asleep'));
  await act(async () => void jest.advanceTimersByTime(4000));
  expect(now()).toBe('1111100');
  await fireEvent.press(screen.getByTestId('stage-skip'));
  await act(async () => void jest.advanceTimersByTime(ASLEEP_MS));
  expect(now()).toBe('1111100');
  await screen.unmount();
  await render(stage('outro-asleep'));
  await act(async () => void jest.advanceTimersByTime(ASLEEP_MS));
  expect(now()).toBe('1111211');
});

it('the song plays by itself as soon as its file is on the phone, and an effect only if its file comes in time', () => {
  jest.isolateModules(() => {
    const fresh = require('../sound') as typeof import('../sound');
    const { createAudioPlayer: make } = require('expo-audio') as { createAudioPlayer: jest.Mock };
    make.mockClear();
    const files = (mockComing = [] as (() => void)[]);
    fresh.startSound();
    expect(make).not.toHaveBeenCalled(); // (never an empty player: a play() on it is lost)
    files.shift()!();
    expect(make).toHaveBeenCalledTimes(1);
    expect(make.mock.results[0].value.play).toHaveBeenCalledTimes(1);
    fresh.sound('tap');
    files.shift()!();
    expect(make.mock.results[1].value.play).toHaveBeenCalledTimes(1);
    fresh.sound('like');
    jest.advanceTimersByTime(299);
    jest.setSystemTime(Date.now() + 1000);
    files.shift()!();
    expect(make).toHaveBeenCalledTimes(2);
    mockComing = null;
  });
});
