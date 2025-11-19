const { Client } = require('@elastic/elasticsearch');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const esClient = new Client({
  node: 'http://localhost:9200', // یا همون که قبلاً درست کردی
  // auth اگر نیاز بود
});

const INDEX_NAME = 'filebeat-*'; // ایندکس‌های اصلیت
const INCIDENT_INDEX = 'incidents-000001';
const TEAMS_WEBHOOK_URL = 'https://your-webhook-url-here'; // وب‌هوک تیمزت رو اینجا بذار

const SILENCE_FILE = path.join(__dirname, 'silenceStore.json');

// مطمئن شو فایل silence وجود داره
if (!fs.existsSync(SILENCE_FILE)) {
  fs.writeFileSync(SILENCE_FILE, JSON.stringify([]));
}

function loadSilenced() {
  return JSON.parse(fs.readFileSync(SILENCE_FILE));
}

function saveSilenced(arr) {
  fs.writeFileSync(SILENCE_FILE, JSON.stringify(arr, null, 2));
}

// قوانین correlation ساده ولی خیلی قوی (می‌تونی بعداً اضافه کنی)
const CORRELATION_RULES = [
  {
    trigger: /restart|reboot|shutdown/i,
    related: [/port.*down|link.*down|interface.*down|flapping/i, /connection.*lost/i],
    title: 'Server Restart → Switch Port Down',
    timeWindowMinutes: 10
  },
  {
    trigger: /oom|out of memory|killed process/i,
    related: [/java.*OutOfMemoryError/i, /killed process.*nginx|apache|mysql/i],
    title: 'Out of Memory Kill',
    timeWindowMinutes: 5
  },
  {
    trigger: /disk full|no space left/i,
    related: [/write error|I\/O error|failed to write/i],
    title: 'Disk Full → Write Failures',
    timeWindowMinutes: 15
  }
  // اینجا می‌تونی ۵۰ تا قانون دیگه اضافه کنی
];

async function createIncidentIndexIfNotExists() {
  const exists = await esClient.indices.exists({ index: INCIDENT_INDEX });
  if (!exists) {
    await esClient.indices.create({
      index: INCIDENT_INDEX,
      body: {
        mappings: {
          properties: {
            incident_id: { type: 'keyword' },
            title: { type: 'text' },
            severity: { type: 'keyword' },
            timestamp: { type: 'date' },
            related_log_ids: { type: 'keyword' },
            silenced: { type: 'boolean' },
            alerted: { type: 'boolean' }
          }
        }
      }
    });
  }
}

async function processIncidents() {
  await createIncidentIndexIfNotExists();

  const now = Date.now();
  const from = new Date(now - 30 * 60 * 1000); // ۳۰ دقیقه قبل

  const { hits } = await esClient.search({
    index: INDEX_NAME,
    size: 10000,
    query: {
      bool: {
        must: [{ range: { '@timestamp': { gte: from } } }],
        must_not: { exists: { field: 'incident_id' } } // فقط لاگ‌های بدون incident
      }
    }
  });

  const logs = hits.hits;
  const silencedIds = new Set();
  const silenced = loadSilenced();

  for (const rule of CORRELATION_RULES) {
    const triggerLogs = logs.filter(log => rule.trigger.test(log._source.message || ''));
    
    for (const triggerLog of triggerLogs) {
      const triggerTime = new Date(triggerLog._source['@timestamp']);
      const windowStart = new Date(triggerTime - rule.timeWindowMinutes * 60 * 1000);
      const windowEnd = new Date(triggerTime + rule.timeWindowMinutes * 60 * 1000);

      const relatedLogs = logs.filter(log => {
        if (log._id === triggerLog._id) return false;
        const logTime = new Date(log._source['@timestamp']);
        if (logTime < windowStart || logTime > windowEnd) return false;
        return rule.related.some(pattern => pattern.test(log._source.message || ''));
      });

      if (relatedLogs.length > 0 || triggerLogs.length > 0) {
        const allLogs = [triggerLog, ...relatedLogs];
        const incidentId = uuidv4();

        // چک silence
        const isSilenced = silenced.includes(incidentId);

        // ذخیره incident
        await esClient.index({
          index: INCIDENT_INDEX,
          id: incidentId,
          body: {
            incident_id: incidentId,
            title: rule.title,
            severity: relatedLogs.length > 3 ? 'high' : 'medium',
            timestamp: triggerTime,
            related_log_ids: allLogs.map(l => l._id),
            silenced: isSilenced,
            alerted: !isSilenced
          }
        });

        allLogs.forEach(l => ids.add(l._id));

        // ارسال به Teams فقط یک بار و اگر silence نباشه
        if (!isSilenced && TEAMS_WEBHOOK_URL) {
          const message = {
            "@type": "MessageCard",
            "themeColor": relatedLogs.length > 3 ? "d71212" : "e67e22",
            "title": `Incident Detected: ${rule.title}`,
            "text": `تعداد لاگ‌های مرتبط: ${allLogs.length} تا\nزمان: ${triggerTime.toLocaleString('fa-IR')}\nسرور: ${triggerLog._source.host?.name || 'نامشخص'}`
          };

          try {
            await axios.post(TEAMS_WEBHOOK_URL, message);
          } catch (e) {
            console.error('Teams webhook failed:', e.message);
          }
        }
      }
    }
  }
}

// API برای silence کردن
async function silenceIncident(incidentId) {
  const silenced = loadSilenced();
  if (!silenced.includes(incidentId)) {
    silenced.push(incidentId);
    saveSilenced(silenced);

    // آپدیت در الستیک هم
    await esClient.updateByQuery({
      index: INCIDENT_INDEX,
      query: { term: { incident_id: incidentId } },
      script: { source: "ctx._source.silenced = true; ctx._source.alerted = false" }
    });
  }
}

module.exports = { processIncidents, silenceIncident };
