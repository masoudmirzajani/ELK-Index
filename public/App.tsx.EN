import React, { useState, useEffect } from 'react';

function App() {
  const [incidents, setIncidents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [silencedList, setSilencedList] = useState<string[]>([]);
  const [selected, setSelected] = useState<any>(null);

  const fetchData = async () => {
    try {
      const res = await fetch('/api/incidents');
      const data = await res.json();
      setIncidents(data.hits || []);
      setLoading(false);
    } catch (e) { setLoading(false); }
  };

  const loadSilenced = async () => {
    try {
      const res = await fetch('/silenceStore.json?t=' + Date.now());
      if (res.ok) {
        const list = await res.json();
        setSilencedList(list);
      }
    } catch (e) { }
  };

  useEffect(() => {
    fetchData();
    loadSilenced();
    const i = setInterval(() => { fetchData(); loadSilenced(); }, 10000);
    return () => clearInterval(i);
  }, []);

  const silence = async (id: string) => {
    await fetch(`/api/silence/${id}`, { method: 'POST' });
    setSilencedList(prev => [...prev, id]);
  };

  const unsilence = async (id: string) => {
    const newList = silencedList.filter(x => x !== id);
    setSilencedList(newList);
    await fetch('/api/unsilence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-cyan-500"></div>
      </div>
    );
  }

  if (incidents.length === 0) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900 text-green-500 text-4xl font-light">
        All Clear - No Active Alerts
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-gray-200">
      <div className="container mx-auto px-6 py-12 max-w-7xl">
        <h1 className="text-4xl md:text-5xl font-light text-cyan-400 text-center mb-16 tracking-wider">
          Network Alert Dashboard
        </h1>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {incidents.map((inc: any) => {
            const s = inc._source;
            const logCount = (s.related_log_ids?.length || 0) + 1;
            const isSilenced = silencedList.includes(s.incident_id);

            return (
              <div
                key={inc._id}
                className={`relative bg-gray-800 border border-gray-700 rounded-xl p-6 shadow-lg transition-all hover:shadow-2xl hover:border-gray-600
                  ${isSilenced ? 'opacity-60' : ''}
                `}
              >
                {isSilenced && (
                  <div className="absolute -top-3 -right-3 bg-green-600 text-white text-xs px-3 py-1 rounded-full font-medium">
                    Silenced
                  </div>
                )}

                <h3 className="text-lg font-medium text-gray-300 mb-4 line-clamp-2">
                  {s.title}
                </h3>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">Log Count</span>
                    <span className={`font-bold text-2xl ${logCount > 10 ? 'text-yellow-400' : 'text-cyan-400'}`}>
                      {logCount}
                    </span>
                  </div>

                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Time</span>
                    <span className="text-gray-400">
                      {new Date(s.timestamp).toLocaleTimeString()}
                    </span>
                  </div>

                  <div className="text-xs text-gray-500 truncate">
                    {s.hosts || 'Multiple Devices'}
                  </div>
                </div>

                <div className="mt-6 flex gap-2">
                  <button
                    onClick={() => setSelected(inc)}
                    className="flex-1 bg-gray-700 hover:bg-gray-600 text-cyan-400 text-sm py-2.5 rounded-lg font-medium transition"
                  >
                    Details
                  </button>

                  {isSilenced ? (
                    <button
                      onClick={() => unsilence(s.incident_id)}
                      className="flex-1 bg-green-600 hover:bg-green-500 text-white text-sm py-2.5 rounded-lg font-medium transition"
                    >
                      Activate
                    </button>
                  ) : (
                    <button
                      onClick={() => silence(s.incident_id)}
                      className="flex-1 bg-gray-700 hover:bg-gray-600 text-red-400 text-sm py-2.5 rounded-lg font-medium transition"
                    >
                      Silence
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 p-4" onClick={() => setSelected(null)}>
          <div className="bg-gray-800 rounded-2xl p-8 max-w-4xl w-full max-h-screen overflow-y-auto border border-gray-700" onClick={e => e.stopPropagation()}>
            <h2 className="text-3xl font-light text-cyan-400 mb-8 text-center">
              {selected._source.title}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 text-sm">
              <div>
                <span className="text-gray-500">Related Logs:</span>
                <span className="block text-3xl font-bold text-yellow-400 mt-1">
                  {selected._source.related_log_ids?.length || 0}
                </span>
              </div>
              <div>
                <span className="text-gray-500">Time:</span>
                <div className="text-lg text-gray-300 mt-1">
                  {new Date(selected._source.timestamp).toLocaleString()}
                </div>
              </div>
            </div>

            <div className="bg-gray-900 rounded-xl p-6 border border-gray-700">
              <h3 className="text-lg font-medium text-cyan-300 mb-4">Related Log IDs</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs font-mono">
                {selected._source.related_log_ids?.map((id: string) => (
                  <div key={id} className="bg-gray-800 p-3 rounded border border-gray-700 break-all">
                    {id}
                  </div>
                ))}
              </div>
            </div>

            <div className="text-center mt-10">
              <button onClick={() => setSelected(null)} className="bg-gray-700 hover:bg-gray-600 text-white px-10 py-4 rounded-xl font-medium text-lg transition">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
