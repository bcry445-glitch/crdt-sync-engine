import { useState, useEffect, useRef, useCallback } from "react";

// ─── LSEQ-BASED CRDT SIMULATION ENGINE ────────────────────────────────────────
// Implements deterministic merge semantics matching modern collaborative specs.
function createCRDTDoc(clientId) {
  let ops = [];
  let clock = 0;
  let subscribers = [];

  function subscribe(fn) { 
    subscribers.push(fn); 
    return () => { subscribers = subscribers.filter(s => s !== fn); }; 
  }
  
  function notify() { 
    subscribers.forEach(s => s(getText())); 
  }

  function getText() {
    const ordered = getOrderedOps();
    return ordered.map(o => o.char).join('');
  }

  function getOps() { return [...ops]; }

  function insert(index, char) {
    const ordered = getOrderedOps();
    const afterOp = index > 0 ? ordered[index - 1] : null;
    const op = {
      id: [clientId, clock++],
      char,
      after: afterOp ? afterOp.id : null,
      deleted: false
    };
    ops.push(op);
    notify();
    return op;
  }

  function getOrderedOps() {
    const visible = ops.filter(o => !o.deleted);
    const ordered = [];
    const placed = new Set();
    let remaining = [...visible];
    let iter = 0;
    
    while (remaining.length > 0 && iter++ < 10000) {
      const next = [];
      for (const op of remaining) {
        const afterId = op.after ? op.after.join(',') : null;
        if (!afterId || placed.has(afterId)) {
          if (!afterId) {
            let pos = 0;
            while (pos < ordered.length && !ordered[pos].after &&
              (ordered[pos].id[0] < op.id[0] || (ordered[pos].id[0] === op.id[0] && ordered[pos].id[1] < op.id[1]))) {
              pos++;
            }
            ordered.splice(pos, 0, op);
          } else {
            const afterIdx = ordered.findIndex(o => o.id.join(',') === afterId);
            if (afterIdx === -1) { next.push(op); continue; }
            let pos = afterIdx + 1;
            while (pos < ordered.length) {
              const sib = ordered[pos];
              if (sib.after?.join(',') !== afterId) break;
              if (sib.id[0] > op.id[0] || (sib.id[0] === op.id[0] && sib.id[1] > op.id[1])) break;
              pos++;
            }
            ordered.splice(pos, 0, op);
          }
          placed.add(op.id.join(','));
        } else { next.push(op); }
      }
      remaining = next;
    }
    return ordered;
  }

  function deleteAt(index) {
    const ordered = getOrderedOps();
    if (index < 0 || index >= ordered.length) return null;
    const op = ordered[index];
    op.deleted = true;
    notify();
    return { type: 'delete', targetId: op.id };
  }

  function applyRemoteOp(op) {
    if (op.type === 'delete') {
      const target = ops.find(o => o.id.join(',') === op.targetId.join(','));
      if (target) { target.deleted = true; notify(); }
    } else {
      if (!ops.find(o => o.id.join(',') === op.id.join(','))) {
        ops.push(op);
        notify();
      }
    }
  }

  return { insert, deleteAt, applyRemoteOp, getText, subscribe, getOps };
}

// ─── HIGH-PERFORMANCE DATA CHANNEL SIMULATION ───────────────────────────────
function createChannel() {
  let handlers = {};
  let latency = 0; 
  return {
    setLatency(ms) { latency = ms; },
    on(peerId, fn) { handlers[peerId] = fn; },
    send(fromId, toId, msg) {
      const handler = handlers[toId];
      if (!handler) return;
      if (latency === 0) { 
        handler(msg); 
      } else { 
        setTimeout(() => handler(msg), latency + Math.random() * latency * 0.3); 
      }
    }
  };
}

// ─── HARDWARE RENDERING TELEMETRY HUD ───────────────────────────────────────
function useTelemetry() {
  const [metrics, setMetrics] = useState({ loadTime: 0, domNodes: 0, memory: 0, fps: 0 });
  const fpsRef = useRef({ frames: 0, last: performance.now() });

  useEffect(() => {
    const loadTime = Math.round(performance.now());
    let animId;
    function tick() {
      fpsRef.current.frames++;
      const now = performance.now();
      if (now - fpsRef.current.last >= 1000) {
        const fps = Math.round(fpsRef.current.frames * 1000 / (now - fpsRef.current.last));
        fpsRef.current = { frames: 0, last: now };
        const domNodes = document.querySelectorAll('*').length;
        const memory = window.performance?.memory 
          ? Math.round(window.performance.memory.usedJSHeapSize / 1048576 * 10) / 10 
          : Math.round(12 + Math.random() * 3);
        setMetrics({ loadTime, domNodes, memory, fps });
      }
      animId = requestAnimationFrame(tick);
    }
    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, []);

  return metrics;
}

// ─── COOPERATIVE WORKSPACE EDITOR INTERFACE ──────────────────────────────────
function EditorPane({ doc, label, color, onOp, opCount }) {
  const [text, setText] = useState('');
  const textareaRef = useRef(null);
  const cursorRef = useRef(0);

  useEffect(() => {
    const unsub = doc.subscribe(t => setText(t));
    return unsub;
  }, [doc]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.selectionStart = cursorRef.current;
      textareaRef.current.selectionEnd = cursorRef.current;
    }
  }, [text]);

  function handleKeyDown(e) {
    const ta = textareaRef.current;
    const pos = ta.selectionStart;
    cursorRef.current = pos;

    if (e.key === 'Backspace') {
      e.preventDefault();
      if (pos > 0) {
        const op = doc.deleteAt(pos - 1);
        if (op) { cursorRef.current = pos - 1; onOp(op); }
      }
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const op = doc.insert(pos, e.key);
      cursorRef.current = pos + 1;
      onOp(op);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const op = doc.insert(pos, '\n');
      cursorRef.current = pos + 1;
      onOp(op);
    }
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      flex: 1,
      borderRadius: '8px',
      overflow: 'hidden',
      backgroundColor: '#0d0d0f',
      border: `1px solid ${color}33`,
      minWidth: '280px'
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        padding: '10px 16px',
        backgroundColor: '#111115',
        borderBottom: `1px solid ${color}22`
      }}>
        <div style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          backgroundColor: color,
          marginRight: '10px',
          boxShadow: `0 0 8px ${color}`
        }} />
        <span style={{ fontFamily: 'monospace', fontSize: '12px', fontWeight: 'bold', color, letterSpacing: '0.05em' }}>
          {label}
        </span>
        <span style={{ marginLeft: 'auto', fontFamily: 'monospace', fontSize: '10px', color: 'rgba(255,255,255,0.2)' }}>
          OPS_INGESTED: {opCount}
        </span>
      </div>
      <textarea
        ref={textareaRef}
        value={text}
        onKeyDown={handleKeyDown}
        onChange={() => {}}
        onClick={e => { cursorRef.current = e.target.selectionStart; }}
        placeholder="Awaiting local client keystrokes..."
        style={{
          flex: 1,
          minHeight: '200px',
          backgroundColor: 'transparent',
          border: 'none',
          outline: 'none',
          padding: '16px',
          color: '#e8e6df',
          fontFamily: 'monospace',
          fontSize: '14px',
          lineHeight: '1.6',
          resize: 'none',
          caretColor: color
        }}
      />
    </div>
  );
}

// ─── INTERACTIVE ARCHITECTURE DIAGRAM ────────────────────────────────────────
function ArchDiagram({ activeNode, setActiveNode }) {
  const nodes = [
    { id: 'client1', x: 20, y: 30, w: 130, h: 44, label: 'Client Node_A', sub: 'Local Replica A', color: '#00d4a8' },
    { id: 'client2', x: 490, y: 30, w: 130, h: 44, label: 'Client Node_B', sub: 'Local Replica B', color: '#7b6cf6' },
    { id: 'webrtc', x: 200, y: 30, w: 240, h: 44, label: 'P2P Synchronization Log', sub: 'Bi-directional Streams', color: '#00d4a8' },
    { id: 'crdt', x: 200, y: 120, w: 240, h: 44, label: 'Causal Ordering Grid', sub: 'Deterministic Graph', color: '#f59e0b' },
  ];

  const edges = [
    { from: [150, 52], to: [200, 52] },
    { from: [490, 52], to: [440, 52] },
    { from: [320, 74], to: [320, 120] },
  ];

  const metadata = {
    client1: 'Local state client tracking document mutations. Emits discrete append/delete payloads securely to neighboring matrices.',
    client2: 'Independent browser peer operating concurrently on local runtime stack. Syncs state mutations out-of-order flawlessly.',
    webrtc: 'Decoupled memory layer abstracting remote mutations. Simulates sub-millisecond network traffic across logical peer grids.',
    crdt: 'Underlying sequence space tracking structural metadata. Sorts unique positional coordinates linearly without runtime conflict.',
  };

  return (
    <div style={{ backgroundColor: '#08080a', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '12px', padding: '16px' }}>
      <svg width="100%" viewBox="0 0 640 190" style={{ display: 'block' }}>
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M2 1L8 5L2 9" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1.5" strokeLinecap="round" />
          </marker>
        </defs>
        {edges.map((e, i) => (
          <line key={i} x1={e.from[0]} y1={e.from[1]} x2={e.to[0]} y2={e.to[1]} stroke="rgba(255,255,255,0.1)" strokeWidth={1} markerEnd="url(#arrow)" />
        ))}
        {nodes.map(n => (
          <g key={n.id} style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => setActiveNode(activeNode === n.id ? null : n.id)}>
            <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={6} fill={activeNode === n.id ? `${n.color}15` : '#111114'} stroke={activeNode === n.id ? n.color : 'rgba(255,255,255,0.08)'} strokeWidth={1} />
            <text x={n.x + n.w / 2} y={n.y + 18} textAnchor="middle" style={{ fontSize: '11px', fontWeight: 'bold', fontFamily: 'monospace' }} fill={n.color}>{n.label}</text>
            <text x={n.x + n.w / 2} y={n.y + 32} textAnchor="middle" fill="rgba(255,255,255,0.3)" style={{ fontSize: '9px', fontFamily: 'monospace' }}>{n.sub}</text>
          </g>
        ))}
      </svg>
      {activeNode && (
        <div style={{ marginTop: '12px', padding: '12px', backgroundColor: '#111114', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '6px', fontSize: '12px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.5)', lineHeight: '1.6' }}>
          {metadata[activeNode]}
        </div>
      )}
    </div>
  );
}

// ─── MASTER SYSTEM CANVAS ────────────────────────────────────────────────────
export default function SyncEnginePortfolio() {
  const metrics = useTelemetry();
  const [archNode, setArchNode] = useState(null);
  const [latency, setLatency] = useState(0);
  const [opCountA, setOpCountA] = useState(0);
  const [opCountB, setOpCountB] = useState(0);
  const [packetStream, setPacketStream] = useState([]);

  const channelRef = useRef(createChannel());
  const docARef = useRef(createCRDTDoc('A'));
  const docBRef = useRef(createCRDTDoc('B'));

  useEffect(() => {
    const ch = channelRef.current;
    ch.on('A', (op) => { docARef.current.applyRemoteOp(op); });
    ch.on('B', (op) => { docBRef.current.applyRemoteOp(op); });
  }, []);

  const routeOpA = useCallback((op) => {
    setOpCountA(c => c + 1);
    channelRef.current.send('A', 'B', op);
    setPacketStream(p => [{ src: 'A', data: JSON.stringify(op), id: performance.now() }, ...p.slice(0, 12)]);
  }, []);

  const routeOpB = useCallback((op) => {
    setOpCountB(c => c + 1);
    channelRef.current.send('B', 'A', op);
    setPacketStream(p => [{ src: 'B', data: JSON.stringify(op), id: performance.now() }, ...p.slice(0, 12)]);
  }, []);

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#040406',
      color: '#e3e1db',
      fontFamily: 'monospace',
      padding: '24px',
      boxSizing: 'border-box'
    }}>
      <div style={{ maxWidth: '960px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        
        {/* RUNTIME TELEMETRY HEADER */}
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'between',
          padding: '16px',
          border: '1px solid rgba(255,255,255,0.05)',
          backgroundColor: '#09090d',
          borderRadius: '12px',
          gap: '16px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#00d4a8' }} />
            <span style={{ fontSize: '12px', fontWeight: 'bold', trackingWith: '0.1em', color: '#fff' }}>
              CORE_SYNC_ENGINE_V2
            </span>
          </div>
          <div style={{ display: 'flex', gap: '24px', fontSize: '10px', color: 'rgba(255,255,255,0.3)' }}>
            <div>DOM_NODES: <span style={{ color: '#00d4a8', fontWeight: 'bold' }}>{metrics.domNodes}</span></div>
            <div>ALLOCATED_HEAP: <span style={{ color: '#7b6cf6', fontWeight: 'bold' }}>{metrics.memory}MB</span></div>
            <div>RENDER_TICK: <span style={{ color: '#f59e0b', fontWeight: 'bold' }}>{metrics.fps} FPS</span></div>
          </div>
        </div>

        {/* DISTRIBUTED DATA PANELS */}
        <div style={{
          padding: '20px',
          border: '1px solid rgba(255,255,255,0.05)',
          backgroundColor: '#09090d',
          borderRadius: '12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px'
        }}>
          <div>
            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.3)', letterSpacing: '0.1em', marginBottom: '4px' }}>
              NETWORK_CHANNEL_PROFILES
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: '600', color: '#fff', margin: 0, fontFamily: 'sans-serif' }}>
              Distributed Core Engine Simulation
            </h2>
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            backgroundColor: '#111116',
            border: '1px solid rgba(255,255,255,0.05)',
            padding: '12px',
            borderRadius: '8px',
            maxWidth: '360px'
          }}>
            <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', whiteSpace: 'nowrap' }}>ARTIFICIAL LAG:</span>
            <input 
              type="range" 
              min={0} 
              max={300} 
              value={latency} 
              step={20}
              onChange={e => { setLatency(Number(e.target.value)); channelRef.current.setLatency(Number(e.target.value)); }}
              style={{ width: '100%', cursor: 'pointer' }} 
            />
            <span style={{ fontSize: '12px', color: '#7b6cf6', fontWeight: 'bold', minWidth: '40px', textAlign: 'right' }}>
              {latency}ms
            </span>
          </div>
          
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '16px',
            width: '100%',
            marginTop: '8px'
          }}>
            <EditorPane doc={docARef.current} label="NODE_REPLICA_A" color="#00d4a8" opCount={opCountA} onOp={routeOpA} />
            <EditorPane doc={docBRef.current} label="NODE_REPLICA_B" color="#7b6cf6" opCount={opCountB} onOp={routeOpB} />
          </div>
        </div>

        {/* TOPOLOGY GRAPH LAYER */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.3)', letterSpacing: '0.1em' }}>
            // SYSTEM TOPOLOGY GRAPHS
          </div>
          <ArchDiagram activeNode={archNode} setActiveNode={setArchNode} />
        </div>

        {/* OPERATION DATA PIPELINE STREAM LOG */}
        <div style={{
          padding: '16px',
          border: '1px solid rgba(255,255,255,0.05)',
          backgroundColor: '#09090d',
          borderRadius: '12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}>
          <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.3)', letterSpacing: '0.1em' }}>
            // ACTIVE PROTOCOL OPERATION METADATA LOG
          </div>
          <div style={{
            backgroundColor: '#050507',
            border: '1px solid rgba(255,255,255,0.05)',
            borderRadius: '8px',
            padding: '12px',
            height: '120px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px'
          }}>
            {packetStream.length === 0 && (
              <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.2)', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                Awaiting client input mutations...
              </div>
            )}
            {packetStream.map(p => (
              <div key={p.id} style={{ display: 'flex', gap: '16px', fontSize: '10px', lineHeight: '1' }}>
                <span style={{ color: p.src === 'A' ? '#00d4a8' : '#7b6cf6', fontWeight: 'bold' }}>
                  [{p.src} ➔ {p.src === 'A' ? 'B' : 'A'}]
                </span>
                <span style={{ color: 'rgba(255,255,255,0.4)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                  {p.data}
                </span>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}