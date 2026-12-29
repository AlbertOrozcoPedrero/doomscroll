/** Feedback in Settings: what's written goes to the server once, and isn't lost if it can't. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { FeedbackBox } from '../FeedbackBox';

jest.mock('../../state/phone', () => ({ phoneId: async () => 'phone-a' }));

it('a message that fails stays, and goes again with the same id; once sent the box is empty', async () => {
  const bodies: { id: string; text: string; version: string }[] = [];
  let ok = false;
  global.fetch = jest.fn(async (_u, init) => {
    bodies.push(JSON.parse(init.body));
    if (!ok) throw new Error('offline');
    return { ok: true, status: 204 };
  }) as never;
  await render(<FeedbackBox />);
  await fireEvent.press(screen.getByTestId('feedback-send'));
  expect(bodies).toEqual([]);
  await fireEvent.changeText(screen.getByTestId('feedback-text'), ' Nia is weak ');
  await fireEvent.press(screen.getByTestId('feedback-send'));
  expect(screen.getByText('Not sent. Try again')).toBeTruthy();
  expect(screen.getByTestId('feedback-text').props.value).toBe(' Nia is weak ');
  ok = true;
  await fireEvent.press(screen.getByTestId('feedback-send'));
  expect(screen.getByText('Sent, thank you!')).toBeTruthy();
  expect(screen.getByTestId('feedback-text').props.value).toBe('');
  expect(bodies[0]).toEqual({ id: expect.stringMatching(/^[a-z0-9]{20}$/), phone: 'phone-a', text: 'Nia is weak', version: expect.stringMatching(/^\d+\.\d+\.\d+$/) });
  expect(bodies[1]).toEqual(bodies[0]);
});
