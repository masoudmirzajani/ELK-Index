const express = require('express');
const { Client } = require('@elastic/elasticsearch');
const axios = require('axios');
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 9000;

// Elasticsearch client
const esClient = new Client({
  node: 'https://172.18.86.61:9200',
  auth: { username: 'masoud.mirzajani', password: 'mahdi@313A' },
  tls: { rejectUnauthorized: false }
});

const SOURCE_INDEX = 'logs-unified-alerts-alerts*';
const INCIDENT_INDEX = 'test-incidents-000001';
const TEAMS_WEBHOOK_URL = 'https://snappcab.webhook.office.com/webhookb2/0a454c2a-f32e-4485-8c07-e271267cb586@17d2e12c-c498-4570-85de-a88e58c5bb02/IncomingWebhook/c8fa5d0dc66a4bf688b8d250eae05203/ecbb1286-f729-474d-9e48-2db7c0cf2df4/V26KcXV_KWCx5U7dbPP327kTs7f_ambNJV_UchMnFkd8s1';

// Alert deduplication state
const ALERT_STATE_FILE = path.join(__dirname, 'alert_state.json');
const ALERT_COOLDOWN_MINUTES = parseInt(process.env.ALERT_COOLDOWN_MINUTES, 10) || 10;

let alertState = {};

if (fs.existsSync(ALERT_STATE_FILE)) {
  try {
    alertState = JSON.parse(fs.readFileSync(ALERT_STATE_FILE, 'utf8'));
  } catch (e) {
    alertState = {};
  }
}

function saveAlertState() {
  fs.writeFileSync(ALERT_STATE_FILE, JSON.stringify(alertState, null, 2));
}

function getAlertHash(queryName, message, level, host) {
  const key = `${queryName}|${message || ''}|${level || ''}|${host || ''}`;
  return crypto.createHash('md5').update(key).digest('hex');
}

async function sendToTeams(webhookUrl, query, hits) {
  const latest = hits[0]._source;
  const card = {
    "@type": "MessageCard",
    "@context": "http://schema.org/extensions",
    "themeColor": "d63333",
    "title": `Alert: ${query.name}`,
    "text": `Found **${hits.length}** matching logs.\n\nLatest log:\n\`\`\`json\n${JSON.stringify(latest, null, 2)}\n\`\`\``,
  };

  try {
    await axios.post(webhookUrl, card);
    console.log(`[SUCCESS] Alert "${query.name}" sent to Teams`);
  } catch (err) {
    console.error(`[ERROR] Failed to send alert "${query.name}":`, err.message);
  }
}

app.use(express.json());
app.use(express.static('public'));

app.post('/api/alerts', async (req, res) => {
  const { queries } = req.body;

  if (!Array.isArray(queries)) {
    return res.status(400).json({ error: 'queries must be an array' });
  }

  for (const query of queries) {
    const { index, query: esQuery, webhook, name } = query;

    try {
      const result = await esClient.search({
        index,
        body: esQuery,
        size: 10,
        sort: [{ '@timestamp': { order: 'desc' } }],
      });

      const hits = result.body.hits.hits;

      if (hits.length === 0) continue;

      const latest = hits[0]._source;
      const message = latest.message || latest.log?.message || 'no-message';
      const level = latest.level || latest.log_level || latest.log?.level || '';
      const host = latest.host || latest.hostname || latest.host?.name || '';

      const hash = getAlertHash(name, message, level, host);
      const now = Date.now();
      const lastSent = alertState[hash] || 0;
      const cooldownMs = ALERT_COOLDOWN_MINUTES * 60 * 1000;

      if (now - lastSent > cooldownMs) {
        await sendToTeams(webhook, query, hits);
        alertState[hash] = now;
        saveAlertState();
        console.log(`[NEW] Alert "${name}" triggered and sent`);
      } else {
        console.log(`[DUP] Alert "${name}" suppressed – last sent ${Math.round((now - lastSent) / 60000)} min ago`);
      }
    } catch (err) {
      console.error(`[ERROR] Query "${name}" failed:`, err.message);
    }
  }

  res.json({ status: 'processed' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Alert cooldown set to ${ALERT_COOLDOWN_MINUTES} minute(s)`);
});
