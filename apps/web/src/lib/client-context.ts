import { createContext, useContext } from 'react';
import type { RatecallClient } from './api.ts';

export const ClientContext = createContext<RatecallClient | null>(null);

export function useClient(): RatecallClient {
  const client = useContext(ClientContext);
  if (!client) throw new Error('useClient must be used inside <ClientContext.Provider>');
  return client;
}
