import '@testing-library/jest-dom';
import React from 'react';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import {
  getTestParams,
  getTestPathname,
  setTestPathname,
  subscribeTestRouter,
} from './testAppHarness';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: (href: string) => setTestPathname(href),
    replace: (href: string) => setTestPathname(href),
    back: () => undefined,
    refresh: () => undefined,
    prefetch: () => Promise.resolve(),
  }),
  usePathname: () =>
    React.useSyncExternalStore(subscribeTestRouter, getTestPathname, getTestPathname),
  useParams: () => getTestParams(),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    onClick,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    React.createElement(
      'a',
      {
        href,
        onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
          e.preventDefault();
          onClick?.(e);
          setTestPathname(href);
        },
        ...rest,
      },
      children,
    ),
}));

afterEach(() => {
  cleanup();
});
