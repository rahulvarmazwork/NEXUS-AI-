import React from 'react';
import { AuthProvider } from './context/AuthContext';
import { NexusProvider } from './context/NexusContext';
import { ThemeProvider } from './context/ThemeContext';
import { WorkspacePhase1Provider } from './context/WorkspacePhase1Context';
import { CookieConsentBanner } from './components/common/CookieConsentBanner';
import { AppRouter } from './routes/AppRouter';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NexusProvider>
          <WorkspacePhase1Provider>
            <AppRouter />
            <CookieConsentBanner />
          </WorkspacePhase1Provider>
        </NexusProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
