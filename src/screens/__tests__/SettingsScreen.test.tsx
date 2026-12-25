/** Settings: who's in your feed and Test mode change the save at once. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { useRunStore } from '../../state/runStore';
import { SettingsScreen } from '../SettingsScreen';

it('picks whose posts you see, and turns Test mode on and off', async () => {
  useRunStore.setState({ save: makeSave() });
  await render(<SettingsScreen save={useRunStore.getState().save!} canAbandon={false} onAbandon={() => {}} onBack={() => {}} />);
  await fireEvent.press(screen.getByTestId('feed-boys'));
  expect(useRunStore.getState().save!.feed).toBe('boys');
  await fireEvent.press(screen.getByTestId('test-mode-on'));
  expect(useRunStore.getState().save!.difficulty).toBe('test');
  await fireEvent.press(screen.getByTestId('test-mode-off'));
  expect(useRunStore.getState().save!.difficulty).toBe('normal');
  expect(screen.queryByTestId('abandon-run')).toBeNull();
});
