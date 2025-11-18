const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const { Client } = require('@elastic/elasticsearch');

// --- CONFIGURATION ---
// IMPORTANT: Fill in your Elasticsearch and Teams details here.
const CONFIG = {
  PORT: 3000,
  ELASTICSEARCH: {
    host: 'http://localhost:9200', // Your Elasticsearch host
    username: 'elastic',             // Your Elasticsearch username
    password: 'changeme',            // Your Elasticsearch password
    index: 'logs-*'                  // Your log index pattern
  },
  TEAMS: {
    webhookUrl: 'https://your-webhook-url.webhook.office.com/....' // Your Teams webhook URL
  }
};
// --- END CONFIGURATION ---

const app = express();
const esClient = new Client({
  node: CONFIG.ELASTICSEARCH.host,
  auth: {
    username: CONFIG.ELASTICSEARCH.username,
    password: CONFIG.ELASTICSEARCH.password
  },
  tls: {
    // This might be needed if you're using a self-signed certificate
    rejectUnauthorized: false 
  }
});

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

/**
 * A simple log correlation logic.
 * It groups logs that occur within a 5-minute window of each other.
 * This is a basic example; real-world correlation would be more complex.
 * @param {Array} hits - The array of log hits from Elasticsearch.
 * @returns {Array} An array of correlated problems.
 */
const correlateLogs = (hits) => {
  if (!hits || hits.length === 0) {
    return [];
  }

  // Sort logs by timestamp
  const sortedLogs = hits.map(hit => ({ ...hit._source, id: hit._id })).sort((a, b) => new Date(a['@timestamp']) - new Date(b['@timestamp']));

  const problems = [];
  let currentProblem = null;

  for (const log of sortedLogs) {
    const logEntry = {
      timestamp: log['@timestamp'],
      source: log.agent?.hostname || log.host?.name || 'unknown-source',
      message: log.message
    };

    if (!currentProblem) {
      // Start a new problem
      currentProblem = {
        id: log.id,
        title: `Potential Issue Detected around ${logEntry.source}`,
        timestamp: logEntry.timestamp,
        correlatedLogs: [logEntry],
      };
    } else {
      const lastLogTime = new Date(currentProblem.correlatedLogs[currentProblem.correlatedLogs.length - 1].timestamp).getTime();
      const currentLogTime = new Date(logEntry.timestamp).getTime();
      const timeDiffMinutes = (currentLogTime - lastLogTime) / (1000 * 60);

      if (timeDiffMinutes < 5) {
        // Add to the current problem
        currentProblem.correlatedLogs.push(logEntry);
      } else {
        // Time window exceeded, finalize the previous problem and start a new one
        problems.push(currentProblem);
        currentProblem = {
          id: log.id,
          title: `Potential Issue Detected around ${logEntry.source}`,
          timestamp: logEntry.timestamp,
          correlatedLogs: [logEntry],
        };
      }
    }
  }
  
  if (currentProblem) {
    problems.push(currentProblem);
  }
  
  // Use the first significant log message as the title
  return problems.map(p => ({
    ...p,
    title: p.correlatedLogs[0].message.substring(0, 80) + (p.correlatedLogs[0].message.length > 80 ? '...' : '')
  })).reverse(); // Show most recent first
};

// API Endpoint to get correlated problems
app.get('/api/problems', async (req, res) => {
  try {
    const result = await esClient.search({
      index: CONFIG.ELASTICSEARCH.index,
      body: {
        size: 100,
        sort: [{ "@timestamp": "desc" }],
        query: {
          // A simple query to find potential errors. Customize as needed.
          bool: {
            should: [
              { match: { "log.level": "error" } },
              { match: { "message": "error" } },
              { match: { "message": "exception" } },
              { match: { "message": "failed" } }
            ],
            minimum_should_match: 1
          }
        }
      }
    });

    const problems = correlateLogs(result.hits.hits);
    res.json(problems);
  } catch (error) {
    console.error('Error fetching from Elasticsearch:', error.meta?.body || error);
    res.status(500).json({ error: 'Failed to fetch data from Elasticsearch.', details: error.message });
  }
});

// API Endpoint to send a Teams alert
app.post('/api/problems/:id/alert', async (req, res) => {
    const problem = req.body; // The full problem object is sent from the frontend

    if (!problem || !problem.title) {
        return res.status(400).json({ error: 'Invalid problem data provided.' });
    }

    if (CONFIG.TEAMS.webhookUrl.includes('your-webhook-url')) {
        console.warn('Microsoft Teams webhook URL is not configured. Skipping notification.');
        return res.status(501).json({ error: 'Teams webhook is not configured on the server.' });
    }

    const formatLogsForTeams = (logs) => {
        if (!logs || logs.length === 0) return 'No detailed logs available.';
        return logs.slice(0, 5).map(log => `- **${log.source}** (${new Date(log.timestamp).toLocaleTimeString()}): ${log.message}`).join('\n');
    };

    const cardPayload = {
        "@type": "MessageCard",
        "@context": "http://schema.org/extensions",
        "themeColor": "E81123",
        "summary": `Alert: ${problem.title}`,
        "sections": [{
            "activityTitle": `🚨 **Alert: ${problem.title}**`,
            "activitySubtitle": `Detected at ${new Date(problem.timestamp).toLocaleString()}`,
            "facts": [
                { "name": "Problem ID", "value": problem.id },
                { "name": "Correlated Logs Summary", "value": formatLogsForTeams(problem.correlatedLogs) }
            ],
            "markdown": true
        }]
    };

    try {
        const response = await fetch(CONFIG.TEAMS.webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(cardPayload)
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Teams API responded with ${response.status}: ${errorText}`);
        }
        
        console.log(`Successfully sent alert for problem ID: ${problem.id}`);
        res.status(200).json({ message: 'Alert sent successfully.' });
    } catch (error) {
        console.error('Error sending Teams notification:', error);
        res.status(500).json({ error: 'Failed to send alert to Teams.', details: error.message });
    }
});


// Serve the frontend for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(CONFIG.PORT, () => {
  console.log(`Server is running on http://localhost:${CONFIG.PORT}`);
});
