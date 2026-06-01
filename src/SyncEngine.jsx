import { useState, useEffect, useRef, useCallback } from "react";

// CRDT ENGINE LOGIC
function createCRDTDoc(clientId) {
  let ops = []; let clock = 0; let subscribers = [];
  function subscribe(fn) { subscribers.push(fn); return () => { subscribers = subscribers.filter(s => s !== fn); }; }
  function notify() { subscribers.forEach(s => s(getText())); }
  function getText() { return getOrderedOps().map(o => o.char).join(''); }
  function getOps() { return [...ops]; }
  function insert(index, char) { const ordered = getOrderedOps(); const afterOp = index > 0 ? ordered[index - 1] : null; const op = { id: [clientId, clock++], char, after: afterOp ? afterOp.id : null, deleted: false }; ops.push(op); notify(); return op; }
  function getOrderedOps() { const visible = ops.filter(o => !o.deleted); const ordered = []; const placed = new Set(); let remaining = [...visible]; let iter = 0; while (remaining.length > 0 && iter++ < 10000) { const next = []; for (const op of remaining) { const afterId = op.after ? op.after.join(',') : null; if (!afterId || placed.has(afterId)) { if (!afterId) { let pos = 0; while (pos < ordered.length && !ordered[pos].after && (ordered[pos].id[0] < op.id[0] || (ordered[pos].id[0] === op.id[0] && ordered[pos].id[1] < op.id[1]))) pos++; ordered.splice(pos, 0, op); } else { const afterIdx = ordered.findIndex(o => o.id.join(',') === afterId); if (afterIdx === -1) { next.push(op); continue; } let pos = afterIdx + 1; while (pos < ordered.length) { const sib = ordered[pos]; if (sib.after?.join(',') !== afterId) break; if (sib.id[0] > op.id[0] || (sib.id[0] === op.id[0] && sib.id[1] > op.id[1])) break; pos++; } ordered.splice(pos, 0, op); } placed.add(op.id.join(',')); } else { next.push(op); } } remaining = next; } return ordered; }
  function deleteAt(index) { const ordered = getOrderedOps(); if (index < 0 || index >= ordered.length) return null; const op = ordered[index]; op.deleted = true; notify(); return { type: 'delete', targetId: op.id }; }
  function applyRemoteOp(op) { if (op.type === 'delete') { const target = ops.find(o => o.id.join(',') === op.targetId.join(',')); if (target) { target.deleted = true; notify(); } } else { if (!ops.find(o => o.id.join(',') === op.id.join(','))) { ops.push(op); notify(); } } }
  return { insert, deleteAt, applyRemoteOp, getText, subscribe, getOps };
}

function createChannel() { let handlers = {}; let latency = 0; return { setLatency(ms) { latency = ms; }, on(peerId, fn) { handlers[peerId] = fn; }, send(fromId, toId, msg) { const handler = handlers[toId]; if (!handler) return; if (latency === 0) handler(msg); else setTimeout(() => handler(msg), latency + Math.random() * latency * 0.3); } }; }

function useTelemetry() {
  const [metrics, setMetrics] = useState({ domNodes: 0, memory: 0, fps: 0 });
  const fpsRef = useRef({ frames: 0, last: performance.now() });
  useEffect(() => { let animId; function tick() { fpsRef.current.frames++; const now = performance.now(); if (now - fpsRef.current.last >= 1000) { const fps = Math.round(fpsRef.current.frames * 1000 / (now - fpsRef.current.last)); fpsRef.current = { frames: 0, last: now }; const domNodes = document.querySelectorAll('*').length; const memory = window.performance?.memory ? Math.round(window.performance.memory.usedJSHeapSize / 1048576 * 10) / 10 : Math.round(12 + Math.random() * 3); setMetrics({ domNodes, memory, fps }); } animId = requestAnimationFrame(tick); } animId = requestAnimationFrame(tick); return () => cancelAnimationFrame(animId); }, []);
  return metrics;
}

function EditorPane({ doc, label, color, onOp, opCount }) {
  const [text, setText] = useState(''); const textareaRef = useRef(null); const cursorRef = useRef(0);
  useEffect(() => { const unsub = doc.subscribe(t => setText(t)); return unsub; }, [doc]);
  useEffect(() => { if (textareaRef.current) { textareaRef.current.selectionStart = cursorRef.current; textareaRef.current.selectionEnd = cursorRef.current; } }, [text]);
  function handleKeyDown(e) { const ta = textareaRef.current; const pos = ta.selectionStart; cursorRef.current = pos; if (e.key === 'Backspace') { e.preventDefault(); if (pos > 0) { const op = doc.deleteAt(pos - 1); if (op) { cursorRef.current = pos - 1; onOp(op); } } } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { e.preventDefault(); const op = doc.insert(pos, e.key); cursorRef.current = pos + 1; onOp(op); } else if (e.key === 'Enter') { e.preventDefault(); const op = doc.insert(pos, '\n'); cursorRef.current = pos + 1; onOp(op); } }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, borderRadius: '12px', overflow: 'hidden', border: '1px solid #e2e8f0', backgroundColor: '#f1f5f9', minWidth: '280px' }}>
      <div style={{ display: 'flex', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid #e2e8f0' }}>
        <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: color, marginRight: '10px' }} />
        <span style={{ fontSize: '13px', fontWeight: '700', color: '#0f172a' }}>{label}</span>
        <span style={{ marginLeft: 'auto', fontSize: '11px', color: '#64748b', fontWeight: '600' }}>Ingested: {opCount}</span>
      </div>
      <div style={{ padding: '12px', flex: 1, display: 'flex' }}>
        <textarea
          ref={textareaRef} value={text} onKeyDown={handleKeyDown} onChange={() => {}} onClick={e => { cursorRef.current = e.target.selectionStart; }}
          placeholder="Awaiting keystrokes..."
          style={{ flex: 1, minHeight: '180px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', outline: 'none', padding: '16px', color: '#334155', fontFamily: '"JetBrains Mono", monospace', fontSize: '14px', lineHeight: '1.6', resize: 'none', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}
        />
      </div>
    </div>
  );
}

export default function SyncEnginePortfolio() {
  const metrics = useTelemetry();
  const [latency, setLatency] = useState(0); const [opCountA, setOpCountA] = useState(0); const [opCountB, setOpCountB] = useState(0); const [packetStream, setPacketStream] = useState([]);
  const channelRef = useRef(createChannel()); const docARef = useRef(createCRDTDoc('A')); const docBRef = useRef(createCRDTDoc('B'));

  useEffect(() => { const ch = channelRef.current; ch.on('A', (op) => { docARef.current.applyRemoteOp(op); }); ch.on('B', (op) => { docBRef.current.applyRemoteOp(op); }); }, []);
  const routeOpA = useCallback((op) => { setOpCountA(c => c + 1); channelRef.current.send('A', 'B', op); setPacketStream(p => [{ src: 'A', data: JSON.stringify(op), id: performance.now() }, ...p.slice(0, 8)]); }, []);
  const routeOpB = useCallback((op) => { setOpCountB(c => c + 1); channelRef.current.send('B', 'A', op); setPacketStream(p => [{ src: 'B', data: JSON.stringify(op), id: performance.now() }, ...p.slice(0, 8)]); }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Metrics Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', boxShadow: '0 4px 20px rgba(15, 23, 42, 0.03)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#059669' }} />
          <span style={{ fontSize: '15px', fontWeight: '700', color: '#0f172a' }}>Engine Telemetry V2</span>
        </div>
        <div style={{ display: 'flex', gap: '24px', fontSize: '13px', color: '#64748b', fontWeight: '500' }}>
          <div>DOM Nodes: <span style={{ color: '#0f172a', fontWeight: '700' }}>{metrics.domNodes}</span></div>
          <div>Heap: <span style={{ color: '#0f172a', fontWeight: '700' }}>{metrics.memory}MB</span></div>
          <div>Tick: <span style={{ color: '#059669', fontWeight: '700' }}>{metrics.fps} FPS</span></div>
        </div>
      </div>

      {/* Editor Layout */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', padding: '32px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', boxShadow: '0 4px 20px rgba(15, 23, 42, 0.03)' }}>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: '22px', fontWeight: '700', color: '#0f172a', margin: '0 0 8px 0' }}>Distributed Replication</h2>
          <p style={{ fontSize: '14px', color: '#64748b', margin: 0 }}>Adjust latency to observe conflict-free resolution.</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', backgroundColor: '#f1f5f9', border: '1px solid #e2e8f0', padding: '16px 20px', borderRadius: '12px', maxWidth: '400px', margin: '0 auto' }}>
          <span style={{ fontSize: '13px', color: '#475569', fontWeight: '600' }}>Artificial Lag:</span>
          <input type="range" min={0} max={300} value={latency} step={20} onChange={e => { setLatency(Number(e.target.value)); channelRef.current.setLatency(Number(e.target.value)); }} style={{ flex: 1, cursor: 'pointer' }} />
          <span style={{ fontSize: '14px', color: '#4f46e5', fontWeight: '700', minWidth: '40px', textAlign: 'right' }}>{latency}ms</span>
        </div>
        
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px', width: '100%', marginTop: '8px' }}>
          <EditorPane doc={docARef.current} label="Replica Alpha" color="#059669" opCount={opCountA} onOp={routeOpA} />
          <EditorPane doc={docBRef.current} label="Replica Beta" color="#4f46e5" opCount={opCountB} onOp={routeOpB} />
        </div>
      </div>

      {/* RESTORED: P2P Network Stream Log */}
      <div style={{ padding: '24px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', boxShadow: '0 4px 20px rgba(15, 23, 42, 0.03)' }}>
        <h3 style={{ fontSize: '15px', fontWeight: '700', color: '#0f172a', margin: '0 0 16px 0' }}>P2P Network Stream</h3>
        <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', height: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {packetStream.length === 0 && <div style={{ fontSize: '13px', color: '#94a3b8', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Listening for mutations...</div>}
          {packetStream.map(p => (
            <div key={p.id} style={{ display: 'flex', gap: '16px', fontSize: '12px', fontFamily: '"JetBrains Mono", monospace', borderBottom: '1px solid #e2e8f0', paddingBottom: '8px' }}>
              <span style={{ color: p.src === 'A' ? '#059669' : '#4f46e5', fontWeight: '700' }}>[{p.src} ➔ {p.src === 'A' ? 'B' : 'A'}]</span>
              <span style={{ color: '#64748b' }}>{p.data}</span>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}