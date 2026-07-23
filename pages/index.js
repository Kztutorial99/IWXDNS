import { useEffect, useState, useCallback } from 'react';

const DOH_URL = process.env.NEXT_PUBLIC_DOH_URL || 'https://iwxdns.vercel.app/api/dns-query';

function Badge({ blocked }) {
  return blocked ? (
    <span className="px-2 py-0.5 rounded text-xs font-bold bg-red-500/20 text-red-400 border border-red-500/30">BLOCKED</span>
  ) : (
    <span className="px-2 py-0.5 rounded text-xs font-bold bg-green-500/20 text-green-400 border border-green-500/30">ALLOWED</span>
  );
}

function StatCard({ title, value, sub, color = 'blue' }) {
  const colors = {
    blue: 'border-blue-500/30 bg-blue-500/5',
    red: 'border-red-500/30 bg-red-500/5',
    green: 'border-green-500/30 bg-green-500/5',
    yellow: 'border-yellow-500/30 bg-yellow-500/5',
    purple: 'border-purple-500/30 bg-purple-500/5',
  };
  return (
    <div className={`rounded-xl border p-5 ${colors[color]}`}>
      <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">{title}</p>
      <p className="text-3xl font-bold text-white">{value?.toLocaleString() ?? '—'}</p>
      {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
    </div>
  );
}

function TopList({ title, items, color }) {
  const barColor = color === 'red' ? 'bg-red-500' : 'bg-blue-500';
  const max = items[0]?.count || 1;
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-5">
      <h3 className="text-sm font-semibold text-gray-300 mb-4 uppercase tracking-widest">{title}</h3>
      <div className="space-y-2">
        {items.length === 0 && <p className="text-gray-500 text-sm">No data yet</p>}
        {items.map((item, i) => (
          <div key={i} className="group">
            <div className="flex justify-between text-xs mb-1">
              <span className="text-gray-300 truncate max-w-[200px]" title={item.domain}>{item.domain}</span>
              <span className="text-gray-500 ml-2">{item.count}</span>
            </div>
            <div className="h-1 rounded bg-white/10">
              <div className={`h-1 rounded ${barColor}`} style={{ width: `${(item.count / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('log');
  const [newDomain, setNewDomain] = useState('');
  const [newList, setNewList] = useState('block');
  const [customLists, setCustomLists] = useState({ blocked: [], allowed: [] });
  const [msg, setMsg] = useState('');

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch('/api/stats');
      const json = await res.json();
      setData(json);
    } catch {}
  }, []);

  const fetchCustom = useCallback(async () => {
    try {
      const res = await fetch('/api/custom-list');
      const json = await res.json();
      setCustomLists(json);
    } catch {}
  }, []);

  useEffect(() => {
    fetchStats();
    fetchCustom();
    const t = setInterval(fetchStats, 5000);
    return () => clearInterval(t);
  }, [fetchStats, fetchCustom]);

  const addDomain = async () => {
    if (!newDomain.trim()) return;
    const res = await fetch('/api/custom-list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'add', list: newList, domain: newDomain.trim() }),
    });
    if (res.ok) {
      setMsg(`✓ ${newDomain} added to ${newList}list`);
      setNewDomain('');
      fetchCustom();
      setTimeout(() => setMsg(''), 3000);
    }
  };

  const removeDomain = async (list, domain) => {
    await fetch('/api/custom-list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'remove', list, domain }),
    });
    fetchCustom();
  };

  const bl = data?.blocklist;
  const lg = data?.log;

  return (
    <div className="min-h-screen bg-[#0a0e1a] text-white font-mono">
      {/* Header */}
      <div className="border-b border-white/10 bg-[#0d1220]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center">
              <span className="text-white font-bold text-sm">IWX</span>
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">IWXDNS</h1>
              <p className="text-xs text-gray-500">Private DoH DNS Server</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs text-gray-400">Online</span>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* DoH URL Banner */}
        <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-5">
          <p className="text-xs text-blue-400 uppercase tracking-widest mb-2">DoH Endpoint</p>
          <div className="flex items-center gap-3">
            <code className="text-blue-300 text-sm break-all flex-1">{DOH_URL}</code>
            <button
              onClick={() => { navigator.clipboard.writeText(DOH_URL); }}
              className="text-xs px-3 py-1 rounded bg-blue-500/20 hover:bg-blue-500/40 text-blue-300 border border-blue-500/30 transition"
            >Copy</button>
          </div>
          <p className="text-xs text-gray-500 mt-3">
            Android 13+: Settings → Network → Private DNS → set to hostname mode → enter <strong className="text-gray-300">dns.kztutorial.site</strong>
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard title="Total Queries" value={lg?.counters?.total} color="blue" />
          <StatCard title="Blocked" value={lg?.counters?.blocked} color="red"
            sub={lg?.counters?.total ? `${Math.round(lg.counters.blocked / lg.counters.total * 100)}% of total` : ''} />
          <StatCard title="Allowed" value={lg?.counters?.allowed} color="green" />
          <StatCard title="Blocked Domains" value={bl?.total} color="purple" sub="in blocklist" />
        </div>

        {/* Blocklist Breakdown */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard title="Ads & Trackers" value={bl?.ads} color="yellow" />
          <StatCard title="Malware" value={bl?.malware} color="red" />
          <StatCard title="Adult" value={bl?.adult} color="purple" />
          <StatCard title="Custom Blocked" value={bl?.customBlocked} color="blue" />
        </div>

        {/* Top Lists */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <TopList title="Top Blocked Domains" items={data?.topBlocked || []} color="red" />
          <TopList title="Top Queried Domains" items={data?.topQueried || []} color="blue" />
        </div>

        {/* Tabs */}
        <div className="rounded-xl border border-white/10 bg-white/5 overflow-hidden">
          <div className="flex border-b border-white/10">
            {['log', 'custom'].map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-6 py-3 text-xs uppercase tracking-widest transition ${tab === t ? 'bg-white/10 text-white border-b-2 border-blue-400' : 'text-gray-500 hover:text-gray-300'}`}
              >
                {t === 'log' ? '📊 Query Log' : '⚙️ Custom Lists'}
              </button>
            ))}
          </div>

          {tab === 'log' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-gray-500 uppercase border-b border-white/10">
                    <th className="px-4 py-3 text-left">Domain</th>
                    <th className="px-4 py-3 text-left">Type</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Client IP</th>
                    <th className="px-4 py-3 text-left">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.recent || []).length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-600">No queries yet — start using the DNS server</td></tr>
                  )}
                  {(data?.recent || []).map((q, i) => (
                    <tr key={i} className="border-b border-white/5 hover:bg-white/5">
                      <td className="px-4 py-2 text-gray-300 max-w-[200px] truncate" title={q.domain}>{q.domain}</td>
                      <td className="px-4 py-2 text-gray-500">{q.type}</td>
                      <td className="px-4 py-2"><Badge blocked={q.blocked} /></td>
                      <td className="px-4 py-2 text-gray-600">{q.clientIp}</td>
                      <td className="px-4 py-2 text-gray-600">{new Date(q.ts).toLocaleTimeString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'custom' && (
            <div className="p-6 space-y-6">
              {msg && <div className="text-green-400 text-xs bg-green-500/10 border border-green-500/30 rounded px-4 py-2">{msg}</div>}

              {/* Add domain */}
              <div className="flex gap-3">
                <input
                  value={newDomain}
                  onChange={e => setNewDomain(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addDomain()}
                  placeholder="example.com"
                  className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-500/50"
                />
                <select
                  value={newList}
                  onChange={e => setNewList(e.target.value)}
                  className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="block">Blocklist</option>
                  <option value="allow">Allowlist</option>
                </select>
                <button
                  onClick={addDomain}
                  className="px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white text-sm font-bold transition"
                >Add</button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Blocklist */}
                <div>
                  <h3 className="text-xs uppercase tracking-widest text-red-400 mb-3">🚫 Custom Blocklist ({customLists.blocked?.length})</h3>
                  <div className="space-y-1 max-h-64 overflow-y-auto">
                    {customLists.blocked?.length === 0 && <p className="text-gray-600 text-xs">Empty</p>}
                    {customLists.blocked?.map((d, i) => (
                      <div key={i} className="flex items-center justify-between px-3 py-1.5 rounded bg-red-500/5 border border-red-500/10 group">
                        <span className="text-sm text-gray-300">{d}</span>
                        <button onClick={() => removeDomain('block', d)} className="text-red-500 text-xs opacity-0 group-hover:opacity-100 transition">✕</button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Allowlist */}
                <div>
                  <h3 className="text-xs uppercase tracking-widest text-green-400 mb-3">✅ Custom Allowlist ({customLists.allowed?.length})</h3>
                  <div className="space-y-1 max-h-64 overflow-y-auto">
                    {customLists.allowed?.length === 0 && <p className="text-gray-600 text-xs">Empty</p>}
                    {customLists.allowed?.map((d, i) => (
                      <div key={i} className="flex items-center justify-between px-3 py-1.5 rounded bg-green-500/5 border border-green-500/10 group">
                        <span className="text-sm text-gray-300">{d}</span>
                        <button onClick={() => removeDomain('allow', d)} className="text-red-500 text-xs opacity-0 group-hover:opacity-100 transition">✕</button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="text-center text-xs text-gray-700 pb-4">
          IWXDNS · DNS-over-HTTPS · Powered by Next.js + Vercel · Upstream: Cloudflare 1.1.1.1
        </div>
      </div>
    </div>
  );
}
