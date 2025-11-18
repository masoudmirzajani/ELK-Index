
export interface LogEntry {
  timestamp: string;
  source: string;
  message: string;
}

export interface Problem {
  id: string;
  title: string;
  timestamp: string;
  correlatedLogs: LogEntry[];
  isSilenced?: boolean;
  alertSent?: boolean;
}
