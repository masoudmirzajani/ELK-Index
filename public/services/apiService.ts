import type { Problem } from '../types';

/**
 * Fetches correlated problem data from the backend server.
 */
export const fetchProblemData = async (): Promise<Problem[]> => {
  try {
    const response = await fetch('/api/problems');
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Network response was not ok');
    }
    const data: Problem[] = await response.json();
    return data;
  } catch (error) {
    console.error('Failed to fetch problem data from backend:', error);
    // Return an empty array or re-throw to be handled by the UI
    throw error;
  }
};

/**
 * Sends a request to the backend to trigger a Microsoft Teams notification.
 * @param problem - The full problem object to send for the alert.
 */
export const sendAlert = async (problem: Problem): Promise<void> => {
  try {
    const response = await fetch(`/api/problems/${problem.id}/alert`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(problem),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to send alert');
    }
    console.log(`Alert request for problem ${problem.id} sent successfully.`);
  } catch (error) {
    console.error(`Error sending alert for problem ${problem.id}:`, error);
    // We'll alert the user about the failure
    alert(`Failed to send Teams alert: ${error.message}. Please check server configuration and logs.`);
    throw error;
  }
};
