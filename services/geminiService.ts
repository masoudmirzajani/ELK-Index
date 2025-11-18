import type { Problem } from '../types';

/**
 * Generates mock problem data to simulate fetching from a real source.
 * This allows the application to run as a self-contained demo without
 * needing a live backend or database connection.
 */
const generateMockProblems = (): Problem[] => {
  const now = Date.now();
  return [
    {
      id: 'mock-1',
      title: 'API Gateway Latency Spike',
      timestamp: new Date(now - 120000).toISOString(),
      correlatedLogs: [
        { timestamp: new Date(now - 180000).toISOString(), source: 'frontend-app', message: 'User reports slow page loads on /dashboard.' },
        { timestamp: new Date(now - 150000).toISOString(), source: 'api-gateway', message: 'p99 latency for /api/v1/data is 2500ms.' },
        { timestamp: new Date(now - 120000).toISOString(), source: 'user-service', message: 'Request from api-gateway timed out after 2000ms.' },
      ],
      isSilenced: false,
      alertSent: false,
    },
    {
      id: 'mock-2',
      title: 'Database Connection Pool Exhausted',
      timestamp: new Date(now - 3600000).toISOString(),
      correlatedLogs: [
        { timestamp: new Date(now - 3660000).toISOString(), source: 'db-primary-01', message: 'High number of active connections: 98/100.' },
        { timestamp: new Date(now - 3630000).toISOString(), source: 'auth-service', message: 'Error: Connection pool timeout. Could not get a connection from the pool.' },
        { timestamp: new Date(now - 3600000).toISOString(), source: 'api-gateway', message: 'Upstream service auth-service returned 503 Service Unavailable' },
      ],
      isSilenced: true, // Example of a silenced problem
      alertSent: false,
    },
    {
      id: 'mock-3',
      title: 'Server Restart Detected: aprod-web-04',
      timestamp: new Date(now - 86400000).toISOString(),
      correlatedLogs: [
        { timestamp: new Date(now - 86401000).toISOString(), source: 'aprod-web-04', message: 'System shutdown initiated.' },
        { timestamp: new Date(now - 86400500).toISOString(), source: 'switch-3b', message: 'Port 27 link down.' },
        { timestamp: new Date(now - 86340000).toISOString(), source: 'aprod-web-04', message: 'System startup complete. SSH listening.' },
        { timestamp: new Date(now - 86339000).toISOString(), source: 'switch-3b', message: 'Port 27 link up.' },
      ],
      isSilenced: false,
      alertSent: true, // Example of an alert that was already sent
    },
  ];
};


/**
 * Fetches correlated problem data.
 * In this version, it returns mock data to ensure the app is self-contained.
 */
export const fetchProblemData = async (): Promise<Problem[]> => {
  console.log("Generating mock problem data...");
  // Simulate a network delay for a realistic loading experience
  return new Promise(resolve => {
    setTimeout(() => {
      const data = generateMockProblems();
      // Sort by most recent timestamp
      const sortedData = data.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      resolve(sortedData);
    }, 1000); // 1 second delay
  });
};
