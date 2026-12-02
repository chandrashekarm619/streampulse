import React from 'react';
import { Badge } from '@/components/ui/badge';
import { EventStatus, StreamState } from '@/types';
import { ConnectionStatus } from '@/hooks/useStreamSocket';

export const EventStatusBadge: React.FC<{ status: EventStatus }> = ({ status }) => {
  switch (status) {
    case 'processed':
      return <Badge variant="default">Processed</Badge>;
    case 'failed':
      return <Badge variant="destructive">Failed</Badge>;
    case 'filtered':
      return <Badge variant="warning">Filtered</Badge>;
    default:
      return <Badge variant="blue">Received</Badge>;
  }
};

export const StreamStateBadge: React.FC<{ state: StreamState }> = ({ state }) => {
  if (state === 'running') {
    return (
      <Badge variant="default">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
        Streaming Active
      </Badge>
    );
  }
  if (state === 'paused') {
    return (
      <Badge variant="warning">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        Paused
      </Badge>
    );
  }
  return (
    <Badge variant="secondary">
      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
      Stopped
    </Badge>
  );
};

export const ConnectionBadge: React.FC<{ status: ConnectionStatus }> = ({ status }) => {
  if (status === 'connected') {
    return (
      <Badge variant="default">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
        Live Socket
      </Badge>
    );
  }
  if (status === 'connecting') {
    return (
      <Badge variant="blue">
        <span className="h-1.5 w-1.5 rounded-full bg-blue-400 animate-ping" />
        Connecting
      </Badge>
    );
  }
  return (
    <Badge variant="destructive">
      <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
      Disconnected
    </Badge>
  );
};
