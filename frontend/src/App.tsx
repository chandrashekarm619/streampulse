import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { NavTab } from '@/types';
import { useTheme } from '@/hooks/useTheme';
import { useStreamSocket } from '@/hooks/useStreamSocket';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ToastContainer } from '@/components/ToastContainer';
import { OverviewPage } from '@/pages/OverviewPage';
import { LiveStreamPage } from '@/pages/LiveStreamPage';
import { StreamProcessingPage } from '@/pages/StreamProcessingPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { EventExplorerPage } from '@/pages/EventExplorerPage';
import { HistoricalReportsPage } from '@/pages/HistoricalReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const { theme, toggleTheme } = useTheme();
  const {
    connectionStatus,
    stats,
    liveEvents,
    rules,
    streamState,
    maxFeedSize,
    setMaxFeedSize,
    toasts,
    addToast,
    dismissToast,
    actionLoading,
    startStream,
    pauseStream,
    resumeStream,
    stopStream,
    clearFeed,
    updateRules,
    refreshInitialData,
  } = useStreamSocket();

  return (
    <>
      <DashboardLayout
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        theme={theme}
        onToggleTheme={toggleTheme}
        streamState={streamState}
        connectionStatus={connectionStatus}
        onStartStream={startStream}
        onPauseStream={pauseStream}
        onResumeStream={resumeStream}
        actionLoading={actionLoading}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
          >
            {activeTab === 'overview' && (
              <OverviewPage
                stats={stats}
                liveEvents={liveEvents}
                streamState={streamState}
              />
            )}

            {activeTab === 'live-stream' && (
              <LiveStreamPage
                stats={stats}
                liveEvents={liveEvents}
                streamState={streamState}
                connectionStatus={connectionStatus}
                actionLoading={actionLoading}
                onStart={startStream}
                onPause={pauseStream}
                onResume={resumeStream}
                onStop={stopStream}
                onClear={clearFeed}
              />
            )}

            {activeTab === 'stream-processing' && (
              <StreamProcessingPage
                stats={stats}
                rules={rules}
                actionLoading={actionLoading}
                onUpdateRules={updateRules}
              />
            )}

            {activeTab === 'analytics' && (
              <AnalyticsPage liveTick={stats?.totalReceived ?? 0} />
            )}

            {activeTab === 'event-explorer' && <EventExplorerPage />}

            {activeTab === 'historical-reports' && <HistoricalReportsPage />}

            {activeTab === 'settings' && (
              <SettingsPage
                theme={theme}
                onToggleTheme={toggleTheme}
                rules={rules}
                onUpdateRules={updateRules}
                maxFeedSize={maxFeedSize}
                onChangeMaxFeedSize={setMaxFeedSize}
                connectionStatus={connectionStatus}
                onAddToast={addToast}
                onRefreshAll={refreshInitialData}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </DashboardLayout>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default App;
