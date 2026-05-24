// SKY HIGH Business Hub - Route Configuration
import type { ReactNode } from 'react';

export interface RouteConfig {
  name: string;
  path: string;
  element: ReactNode;
  public?: boolean;
}

// Routes are registered in App.tsx using AppShell (protected) and standalone (public) layouts.
// This file is reserved for future route metadata usage.
export const routes: RouteConfig[] = [];
