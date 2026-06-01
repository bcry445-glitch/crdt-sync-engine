import { useState, useEffect, useRef } from "react";

function createTokenBucket(capacity, refillRate) {
  let tokens = capacity; let lastRefill = performance.now();
  return function consume() {
    const now = performance.now();
    tokens = Math.min(capacity, tokens + ((now - lastRefill) / 1000) * refillRate);
    lastRefill = now;
    if (tokens >= 1) { tokens -= 1; return true; }
    return false;
  };
}

export default function LoadBalancerSimulation() {
  const [incomingRPS, setIncomingRPS] = useState(10);
  const [metrics, setMetrics] = useState({ total: 0, routed: 0, dropped: 0 });
  const [servers, setServers] = useState([
    { id: 'us-east-1a', health: 100, activeConnections: 0, color: '#059669', bg: '#ecfdf5', status: 'ONLINE' },
    { id: 'us-east-1b', health: 100, activeConnections: 0, color: '#4f46e5', bg: '#eef2ff', status: 'ONLINE' },
    { id: 'us-west-2a', health: 100, activeConnections: 0, color: '#d97706', bg: '#fffbeb', status: 'ONLINE' }
  ]);
  const [activeRequests, setActiveRequests] = useState([]);
  
  const requestIdRef = useRef(0);
  const rateLimiterRef = useRef(createTokenBucket(50, 40));

  useEffect(() => {
    const intervalTime = 1000 / incomingRPS;
    let isActive = true;
    const trafficLoop = setInterval(() => {
      if (!isActive) return;
      const reqId = ++requestIdRef.current;
      const isAllowed = rateLimiterRef.current();

      setMetrics(m => ({ total: m.total + 1, routed: m.routed + (isAllowed ? 1 : 0), dropped: m.dropped + (isAllowed ? 0 : 1) }));

      const newReq = { id: reqId, status: isAllowed ? 'ROUTING' : 'DROPPED', targetNode: null, timestamp: Date.now() };

      if (isAllowed) {
        setServers(prevServers => {
          const onlineServers = prevServers.filter(s => s.status === 'ONLINE');
          if (onlineServers.length === 0) { newReq.status = '503_UNAVAILABLE'; return prevServers; }
          const target = onlineServers.reduce((prev, curr) => prev.activeConnections < curr.activeConnections ? prev : curr);
          newReq.targetNode = target.id;
          return prevServers.map(s => s.id === target.id ? { ...s, activeConnections: s.activeConnections + 1, health: Math.max(0, s.health - 0.5) } : s);
        });
      }

      setActiveRequests(prev => [newReq, ...prev].slice(0, 8));

      if (isAllowed && newReq.targetNode) {
        setTimeout(() => {
          setServers(prevServers => prevServers.map(s => {
            if (s.id === newReq.targetNode) {
              const isCrashing = s.health < 20 && Math.random() > 0.9;
              return { ...s, activeConnections: Math.max(0, s.activeConnections - 1), status: isCrashing ? 'CRASHED' : s.status, health: isCrashing ? 0 : s.health };
            }
            return s;
          }));
        }, 800 + Math.random() * 400);
      }
    }, intervalTime);
    return () => { isActive = false; clearInterval(trafficLoop); };
  }, [incomingRPS]);

  useEffect(() => {
    const recoveryLoop = setInterval(() => {
      setServers(prev => prev.map(s => {
        if (s.status === 'CRASHED') return { ...s, status: 'REBOOTING', health: 10 };
        if (s.status === 'REBOOTING') return { ...s, status: 'ONLINE', health: 100, activeConnections: 0 };
        if (s.status === 'ONLINE' && s.health < 100) return { ...s, health: Math.min(100, s.health + 2) };
        return s;
      }));
    }, 2000);
    return () => clearInterval(recoveryLoop);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Header Stats */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#4f46e5' }} />
          <span style={{ fontSize: '15px', fontWeight: '700', color: '#0f172a' }}>L7 Reverse Proxy</span>
        </div>
        <div style={{ display: 'flex', gap: '24px', fontSize: '13px', color: '#64748b', fontWeight: '600' }}>
          <div>Total: <span style={{ color: '#0f172a', fontWeight: '700' }}>{metrics.total}</span></div>
          <div>Routed: <span style={{ color: '#059669', fontWeight: '700' }}>{metrics.routed}</span></div>
          <div>Dropped: <span style={{ color: '#e11d48', fontWeight: '700' }}>{metrics.dropped}</span></div>
        </div>
      </div>

      {/* Traffic Control */}
      <div style={{ padding: '24px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
        <h2 style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a', margin: '0 0 8px 0' }}>Traffic Ingress</h2>
        <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 16px 0' }}>Simulate spikes to test token-bucket rate limiting (Max 40 RPS).</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', backgroundColor: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <span style={{ fontSize: '13px', color: '#475569', fontWeight: '600' }}>Requests / Sec:</span>
          <input type="range" min={5} max={100} value={incomingRPS} onChange={e => setIncomingRPS(Number(e.target.value))} style={{ flex: 1, cursor: 'pointer' }} />
          <span style={{ fontSize: '15px', color: incomingRPS > 40 ? '#e11d48' : '#0f172a', fontWeight: '700', minWidth: '30px', textAlign: 'right' }}>{incomingRPS}</span>
        </div>
      </div>

      {/* Server Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
        {servers.map(server => (
          <div key={server.id} style={{ padding: '20px', border: `1px solid ${server.status === 'ONLINE' ? server.color + '30' : '#fecdd3'}`, backgroundColor: server.status === 'ONLINE' ? server.bg : '#fff1f2', borderRadius: '16px', transition: 'all 0.3s', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px', alignItems: 'center' }}>
              <span style={{ fontSize: '15px', fontWeight: '700', color: server.status === 'ONLINE' ? server.color : '#e11d48' }}>{server.id}</span>
              <span style={{ fontSize: '11px', fontWeight: '700', padding: '4px 8px', borderRadius: '6px', backgroundColor: '#ffffff', color: server.status === 'ONLINE' ? server.color : '#e11d48', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>{server.status}</span>
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#475569', marginBottom: '8px', fontWeight: '600' }}>
              <span>Active Conns: {server.activeConnections}</span>
              <span>Health: {Math.round(server.health)}%</span>
            </div>
            <div style={{ width: '100%', height: '6px', backgroundColor: '#ffffff', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ width: `${server.health}%`, height: '100%', backgroundColor: server.health > 50 ? server.color : '#e11d48', transition: 'width 0.2s ease' }} />
            </div>
          </div>
        ))}
      </div>

      {/* RESTORED: L7 Proxy Log */}
      <div style={{ padding: '24px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
        <h3 style={{ fontSize: '15px', fontWeight: '700', color: '#0f172a', margin: '0 0 16px 0' }}>L7 Proxy Routing Log</h3>
        <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', height: '240px', overflowY: 'hidden', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {activeRequests.map(req => (
            <div key={req.timestamp + req.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', fontFamily: '"JetBrains Mono", monospace', borderBottom: '1px solid #e2e8f0', paddingBottom: '8px' }}>
              <span style={{ color: '#94a3b8', width: '90px' }}>{new Date(req.timestamp).toISOString().split('T')[1].slice(0,-1)}</span>
              <span style={{ color: req.status === 'DROPPED' ? '#e11d48' : req.status === '503_UNAVAILABLE' ? '#d97706' : '#059669', width: '80px', fontWeight: '700' }}>
                {req.status === 'DROPPED' ? '429_ERR' : req.status === '503_UNAVAILABLE' ? '503_ERR' : '200_OK'}
              </span>
              <span style={{ color: '#64748b', flex: 1, textAlign: 'center' }}>REQ_{req.id.toString().padStart(5, '0')}</span>
              <span style={{ color: req.targetNode ? '#4f46e5' : '#e11d48', fontWeight: '700', width: '110px', textAlign: 'right' }}>
                {req.status === 'DROPPED' ? 'BLOCKED' : `➔ ${req.targetNode}`}
              </span>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}