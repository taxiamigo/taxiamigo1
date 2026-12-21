/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { TaxiProvider, useTaxi } from './context/TaxiContext';
import { NavigationHeader } from './components/NavigationHeader';
import { OfflineIndicator } from './components/OfflineIndicator';
import { LandingPortal } from './pages/LandingPortal';
import { PwaRoot } from './pwa/PwaRoot';
import { CallCenterView } from './dashboard/callcenter/CallCenterView';
import { AdminView } from './dashboard/admin/AdminView';
import { SOSMonitorView } from './dashboard/sos/SOSMonitorView';

const MainAppContent: React.FC = () => {
  const { environment, currentUser, isPilotMode } = useTaxi();

  if (environment === 'landing' || !currentUser || currentUser.id === 'guest') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col antialiased selection:bg-amber-400 selection:text-slate-950">
        <OfflineIndicator />
        <LandingPortal />
      </div>
    );
  }

  const isDriver = currentUser.role === 'driver';
  const isOperator = currentUser.role === 'operator';
  const isAdmin = currentUser.role === 'admin' || currentUser.role === 'superadmin';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col antialiased selection:bg-amber-400 selection:text-slate-950">
      <NavigationHeader />
      <OfflineIndicator />

      <main className="flex-1 flex flex-col justify-start">
        {(environment === 'pwa-driver' && (isDriver || (!isPilotMode && isAdmin))) && <PwaRoot />}
        {environment === 'callcenter' && (isOperator || isAdmin) && <CallCenterView />}
        {environment === 'admin' && isAdmin && <AdminView />}
        {environment === 'sos-monitor' && (isOperator || isAdmin) && <SOSMonitorView />}
      </main>
    </div>
  );
};

export default function App() {
  return (
    <TaxiProvider>
      <MainAppContent />
    </TaxiProvider>
  );
}
