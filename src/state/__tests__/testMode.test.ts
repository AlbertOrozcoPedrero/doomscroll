/** Test mode (a free shop) is only for us: in a build for players, a save that has it on loses it. */
import { makeSave } from '../../../test/fixtures';

it.each([[true, true], [false, undefined]])('trying the game: %s', (trying, test) => {
  jest.isolateModules(() => {
    jest.doMock('../../trying', () => ({ TRYING: trying }));
    const { useRunStore } = require('../runStore') as typeof import('../runStore');
    useRunStore.getState().hydrate({ ...makeSave(), test: true });
    expect(useRunStore.getState().save!.test).toBe(test);
  });
});
