
import type { Problem } from '../types';

// IMPORTANT: Replace this with your actual Microsoft Teams webhook URL.
// It's recommended to store this in an environment variable for security.
const TEAMS_WEBHOOK_URL = 'https://your-webhook-url.webhook.office.com/....';

/**
 * Formats a problem's correlated logs into a markdown string for the Teams card.
 * @param logs - The array of correlated log entries.
 * @returns A formatted string.
 */
const formatLogsForTeams = (logs: Problem['correlatedLogs']): string => {
  if (!logs || logs.length === 0) {
    return 'No detailed logs available.';
  }
  // Return a summary of the first few logs to keep the card clean
  return logs
    .slice(0, 5) // Limit to 5 logs for brevity
    .map(log => `- **${log.source}** (${new Date(log.timestamp).toLocaleTimeString()}): ${log.message}`)
    .join('\n');
};

/**
 * Sends a notification to a Microsoft Teams channel using a webhook.
 * @param problem - The problem details to send.
 */
export const sendTeamsNotification = async (problem: Problem): Promise<void> => {
  if (TEAMS_WEBHOOK_URL.includes('your-webhook-url')) {
    console.warn('Microsoft Teams webhook URL is not configured. Skipping notification.');
    // In a real app, you might throw an error or handle this differently.
    // For this demo, we'll just log a warning and resolve successfully.
    alert('Microsoft Teams webhook is not configured. See console for details.');
    return;
  }

  const cardPayload = {
    "@type": "MessageCard",
    "@context": "http://schema.org/extensions",
    "themeColor": "E81123", // A red color for alerts
    "summary": `Alert: ${problem.title}`,
    "sections": [{
      "activityTitle": `🚨 **Alert: ${problem.title}**`,
      "activitySubtitle": `Detected at ${new Date(problem.timestamp).toLocaleString()}`,
      "facts": [
        {
          "name": "Problem ID",
          "value": problem.id
        },
        {
            "name": "Correlated Logs Summary",
            "value": formatLogsForTeams(problem.correlatedLogs)
        }
      ],
      "markdown": true
    }]
  };

  try {
    const response = await fetch(TEAMS_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(cardPayload)
    });

    if (!response.ok) {
        // Teams webhook API returns text, so we read it as text.
        const errorText = await response.text();
        throw new Error(`Failed to send Teams notification. Status: ${response.status}. Details: ${errorText}`);
    }
    console.log('Successfully sent alert to Microsoft Teams.');
  } catch (error) {
    console.error('Error sending Microsoft Teams notification:', error);
    // Re-throw the error so the calling component can handle it
    throw error;
  }
};
