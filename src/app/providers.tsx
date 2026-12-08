'use client';

import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/Toaster';

export function AppProviders({
  children,
  queryClient: externalClient,
}: {
  children: React.ReactNode;
  queryClient?: QueryClient;
}) {
  const [internalClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={externalClient ?? internalClient}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
