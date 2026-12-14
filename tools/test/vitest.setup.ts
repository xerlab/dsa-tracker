/** Vitest setup: DOM matchers and React Testing Library cleanup (component tests opt into jsdom per file). */
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';

afterEach(async () => {
  if (typeof document === 'undefined') return;
  const { cleanup } = await import('@testing-library/react');
  cleanup();
});
