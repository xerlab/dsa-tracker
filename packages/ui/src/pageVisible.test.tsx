// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { usePageVisible } from './pageVisible';

function Probe() {
  return <span>{usePageVisible() ? 'visible' : 'hidden'}</span>;
}
const setVisibility = (v: 'visible' | 'hidden') =>
  act(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
    document.dispatchEvent(new Event('visibilitychange'));
  });

afterEach(() => {
  delete (document as unknown as Record<string, unknown>).visibilityState;
});

describe('usePageVisible (NFR-4)', () => {
  it('follows the document visibility the shell sets when the flyout hides and shows', () => {
    render(<Probe />);
    expect(screen.getByText('visible')).toBeTruthy();
    setVisibility('hidden');
    expect(screen.getByText('hidden')).toBeTruthy();
    setVisibility('visible');
    expect(screen.getByText('visible')).toBeTruthy();
  });
});
