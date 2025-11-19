const express = require('express');
const { Client } = require('@elastic/elasticsearch');
const esbuild = require('esbuild');
const cron = require('node-cron');
const path = require('path');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');

const app = express();
const PORT = 9000;

const esClient = new Client({
  node: 'https://172.18.86.61:9200',
  auth: { username: 'masoud.mirzajani', password: 'mahdi@313A' },
  tls: { rejectUnauthorized: false }
});

const SOURCE_INDEX = 'logs-unified-alerts-alerts*';
const INCIDENT_INDEX = 'test-incidents-000001';
const TEAMS_WEBHOOK_URL = 'https://snappcab.webhook.office.com/webhookb2/0a454c2a-f32e-4485-8c07-e271267cb586@17d2e12c-c498-4570-85de-a88e58c5bb02/IncomingWebhook/c8fa5d0dc66a4bf688b8d250eae05203/ecbb1286-f729-474d-9e48-2db7c0cf2df4/V26KcXV_KWCx5U7dbPP327kTs7f_ambNJV_UchMnFkd8s1';

const SILENCE_FILE = path.join(__dirname, 'silenceStore.json');
if (!fs.existsSync(SILENCE_FILE)) fs.writeFileSync(SILENCE_FILE, '[]');

const loadSilenced = () => JSON.parse(fs.readFileSync(SILENCE_FILE));
const saveSilenced = arr => fs.writeFileSync(SILENCE_FILE, JSON.stringify(arr, null, 2));

const ACTIVE_INCIDENTS = new Map();

const RULES = [
  { title: 'Server Restart → Port Down', trigger: /restart|reboot|XML login: noc |reload|shutdown|restarted/i, related: /port.*down|link.*down|interface.*down|flapping|err-disable/i, window: 15 },
  { title: 'Out of Memory (OOM)', trigger: /oom|out of memory|killed process/i, related: /Killed process|OutOfMemory/i, window: 8 },
  { title: 'Disk Full', trigger: /disk full|no space left|read.only/i, related: /I\/O error|write error|read.only/i, window: 20 }
];

async function ensureIndex() {
  const exists = await esClient.indices.exists({ index: INCIDENT_INDEX });
  if (!exists) {
    await esClient.indices.create({ index: INCIDENT_INDEX, body: { mappings: { properties: {
     incident_id: { type: 'keyword' },
      title: { type: 'text' },
      severity: { type: 'keyword' },
      timestamp: { type: 'date' },
      count: { type: 'integer' },
      hostess: { type: 'keyword' },
      silenced: { type: 'boolean' },
      last_seen: { type: 'date' }
    }}}});
  }
}

async function processIncidents() {
  try {
    console.log('\nStarting log processing...');
    await esClient.ping();

    const from = new Date(Date.now() - 30 * 60 * 1000);
    const response = await esClient.search({
      index: SOURCE_INDEX,
      size: 5000,
      timeout: '60s',
      body: { query: { range: { '@timestamp': { gte: from } } } }
    });

    const logs = response.hits.hits;
    if (logs.length === 0) return;

    await ensureIndex();

    for (const rule of RULES) {
      const triggers = logs.filter(l => {
        const msg = (l._source?.message || l._source?.event?.original || '').toLowerCase();
        return rule.trigger.test(msg);
      });

      if (triggers.length === 0) continue;

      const relatedLogs = logs.filter(l => {
        const msg = (l._source?.message || l._source?.event?.original || '').toLowerCase();
        return rule.related.test(msg);
      });

      const allLogs = [...triggers, ...relatedLogs];
      if (allLogs.length < 2) continue;

      const hosts = [...new Set(allLogs.map(l => l._source.host?.name || l._source.source?.ip || 'Unknown'))].slice(0, 5);
      const latestTime = new Date(Math.max(...allLogs.map(l => new Date(l._source['@timestamp']))));

      const existing = ACTIVE_INCIDENTS.get(rule.title);
      const silencedList = loadSilenced();

      if (existing && silencedList.includes(existing.incident_id)) {
        await esClient.update({
          index: INCIDENT_INDEX,
          id: existing.incident_id,
          body: { doc: { count: existing.count + allLogs.length, last_seen: latestTime, hosts } }
        });
        existing.count += allLogs.length;
        existing.last_seen = latestTime;
        ACTIVE_INCIDENTS.set(rule.title, existing);
        continue;
      }

      if (existing) {
        await esClient.update({
          index: INCIDENT_INDEX,
          id: existing.incident_id,
          body: { doc: { count: existing.count + 1, last_seen: latestTime, hosts } }
        });
        existing.count += 1;
        existing.last_seen = latestTime;
        ACTIVE_INCIDENTS.set(rule.title, existing);
      } else {
        const id = uuidv4();
        const incident = {
          incident_id: id,
          title: rule.title,
          severity: allLogs.length > 20 ? 'high' : 'medium',
          timestamp: latestTime,
          count: allLogs.length,
          hosts,
          silenced: false,
          last_seen: latestTime
        };

        await esClient.index({ index: INCIDENT_INDEX, id, body: incident });
        ACTIVE_INCIDENTS.set(rule.title, incident);

        if (TEAMS_WEBHOOK_URL) {
          await axios.post(TEAMS_WEBHOOK_URL, {
            "@type": "MessageCard",
            "themeColor": allLogs.length > 20 ? "d00000" : "e67e22",
            "title": `New Alert: ${rule.title}`,
            "text": `Log Count: **${allLogs.length}**\nHosts: ${hosts.join(', ')}\nTime: ${latestTime.toLocaleString()}`
          }).catch(() => {});
        }
      }
    }
    console.log(`Processing complete — ${ACTIVE_INCIDENTS.size} active alerts`);
  } catch (err) {
    console.error('Error:', err.message);
  }
}

app.post('/api/silence/:id', express.json(), (req, res) => {
  const list = loadSilenced();
  if (!list.includes(req.params.id)) {
    list.push(req.params.id);
    saveSilenced(list);
  }
  res.json({ ok: true });
});

app.get('/api/incidents', async (req, res) => {
  try {
    const result = await esClient.search({
      index: INCIDENT_INDEX,
      size: 50,
      sort: { last_seen: { order: 'desc' } }
    });
    res.json(result.hits);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('*', async (req, res) => {
  try {
    const result = await esbuild.build({
      entryPoints: [path.join(__dirname, 'public/index.tsx')],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: 'AppBundle',
      loader: { '.tsx': 'tsx', '.ts': 'ts' },
      jsx: 'transform',
      jsxImportSource: 'react',
      target: 'es2020'
    });

    const js = result.outputFiles[0].text;
    const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Network Alert Dashboard</title><script src="https://cdn.tailwindcss.com"></script></head>
<body class="bg-gray-900 text-white min-h-screen"><div id="root"></div><script>${js}</script>
<script>ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(AppBundle.App || AppBundle));</script>
</body></html>`;
    res.send(html);
  } catch (e) { res.status(500).send('<pre>' + e.message + '</pre>'); }
});

cron.schedule('*/2 * * * *', () => { console.log('Cron job running'); processIncidents(); });

app.listen(PORT, () => {
  console.log(`\nDashboard running at → http://localhost:${PORT}\n`);
  processIncidents();
});
