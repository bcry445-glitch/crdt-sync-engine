import { useState, useEffect, useRef } from "react";

function generateMarketTick(basePrice) {
  const volatility = 0.002;
  const change = basePrice * volatility * (Math.random() - 0.5);
  const newPrice = basePrice + change;
  const bids = Array.from({ length: 6 }).map((_, i) => ({ price: newPrice - (i * 0.5) - Math.random(), size: Math.random() * 5 + 0.1 }));
  const asks = Array.from({ length: 6 }).map((_, i) => ({ price: newPrice + (i * 0.5) + Math.random(), size: Math.random() * 5 + 0.1 }));
  return { price: newPrice, bids, asks, timestamp: performance.now() };
}

export default function TradingEngine() {
  const [market, setMarket] = useState({ price: 64200.50, bids: [], asks: [] });
  const [metrics, setMetrics] = useState({ latency: 0, memory: 0, uptime: 0 });
  const [tradeLog, setTradeLog] = useState([]);
  const [portfolio, setPortfolio] = useState({ pnl: 0, winRate: 68.4, activePositions: 3 });
  const [engineStatus, setEngineStatus] = useState('ACTIVE');

  const priceHistoryRef = useRef(Array(20).fill(64200.50));
  const tickCountRef = useRef(0);
  const startTimeRef = useRef(Date.now());

  useEffect(() => {
    let animationFrameId; let lastTick = performance.now();
    const loop = (time) => {
      if (time - lastTick > 100 && engineStatus === 'ACTIVE') {
        setMarket(prev => {
          const nextData = generateMarketTick(prev.price);
          priceHistoryRef.current.push(nextData.price); priceHistoryRef.current.shift();
          const movingAvg = priceHistoryRef.current.reduce((a, b) => a + b) / 20;
          
          if (Math.abs(nextData.price - movingAvg) > 5) {
            const side = nextData.price < movingAvg ? 'BUY' : 'SELL';
            const size = (Math.random() * 0.5 + 0.01).toFixed(3);
            const execLatency = (Math.random() * 1.5 + 0.5).toFixed(2);
            
            setTradeLog(log => [{ id: ++tickCountRef.current, side, price: nextData.price, size, latency: execLatency, time: new Date().toISOString().split('T')[1].slice(0, -1) }, ...log].slice(0, 7));
            setPortfolio(p => ({ ...p, pnl: p.pnl + (side === 'BUY' ? 12.50 : -8.20) * Math.random(), activePositions: Math.floor(Math.random() * 5) }));
          }

          const mem = window.performance?.memory ? Math.round(window.performance.memory.usedJSHeapSize / 1048576) : 14;
          setMetrics({ latency: Math.floor(Math.random() * 4 + 1), memory: mem, uptime: Math.floor((Date.now() - startTimeRef.current) / 1000) });
          return nextData;
        });
        lastTick = time;
      }
      animationFrameId = requestAnimationFrame(loop);
    };
    animationFrameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [engineStatus]);

  const maxBidVol = Math.max(...market.bids.map(b => b.size), 1);
  const maxAskVol = Math.max(...market.asks.map(a => a.size), 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* Sleek Dark Header for Differentiation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', backgroundColor: '#0f172a', borderRadius: '12px', color: '#fff', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: engineStatus === 'ACTIVE' ? '#10b981' : '#f59e0b' }} />
          <span style={{ fontSize: '15px', fontWeight: '700' }}>Quant Execution Node</span>
        </div>
        <div style={{ display: 'flex', gap: '24px', fontSize: '12px', fontWeight: '500', color: '#94a3b8' }}>
          <div>Latency: <span style={{ color: '#fff', fontWeight: '700' }}>{metrics.latency}ms</span></div>
          <div>Memory: <span style={{ color: '#fff', fontWeight: '700' }}>{metrics.memory}MB</span></div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ padding: '24px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', boxShadow: '0 2px 8px rgba(15,23,42,0.02)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: '12px', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>BTC / USD</div>
                <div style={{ fontSize: '32px', fontWeight: '700', color: '#0f172a' }}>${market.price.toFixed(2)}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '12px', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Session PnL</div>
                <div style={{ fontSize: '20px', fontWeight: '700', color: portfolio.pnl >= 0 ? '#059669' : '#e11d48' }}>
                  {portfolio.pnl >= 0 ? '+' : '-'}${Math.abs(portfolio.pnl).toFixed(2)}
                </div>
              </div>
            </div>
            <button onClick={() => setEngineStatus(s => s === 'ACTIVE' ? 'PAUSED' : 'ACTIVE')} style={{ width: '100%', marginTop: '20px', padding: '12px', backgroundColor: engineStatus === 'ACTIVE' ? '#fef3c7' : '#d1fae5', color: engineStatus === 'ACTIVE' ? '#b45309' : '#047857', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '700', fontSize: '13px' }}>
              {engineStatus === 'ACTIVE' ? 'HALT ALGORITHM' : 'RESUME ALGORITHM'}
            </button>
          </div>

          <div style={{ padding: '24px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', boxShadow: '0 2px 8px rgba(15,23,42,0.02)' }}>
            <div style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a', marginBottom: '16px' }}>Order Book Depth</div>
            <div style={{ display: 'flex', gap: '16px' }}>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {market.bids.map((bid, i) => (
                  <div key={i} style={{ position: 'relative', height: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 8px', fontSize: '11px', fontFamily: '"JetBrains Mono", monospace' }}>
                    <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, backgroundColor: '#d1fae5', width: `${(bid.size / maxBidVol) * 100}%`, borderRadius: '4px' }} />
                    <span style={{ color: '#64748b', zIndex: 1 }}>{bid.size.toFixed(3)}</span>
                    <span style={{ color: '#059669', fontWeight: '700', zIndex: 1 }}>{bid.price.toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {market.asks.map((ask, i) => (
                  <div key={i} style={{ position: 'relative', height: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 8px', fontSize: '11px', fontFamily: '"JetBrains Mono", monospace' }}>
                    <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#ffe4e6', width: `${(ask.size / maxAskVol) * 100}%`, borderRadius: '4px' }} />
                    <span style={{ color: '#e11d48', fontWeight: '700', zIndex: 1 }}>{ask.price.toFixed(2)}</span>
                    <span style={{ color: '#64748b', zIndex: 1 }}>{ask.size.toFixed(3)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div style={{ padding: '24px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', boxShadow: '0 2px 8px rgba(15,23,42,0.02)' }}>
          <div style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a', marginBottom: '16px' }}>Execution Log</div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {tradeLog.map(trade => (
              <div key={trade.id} style={{ 
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                fontSize: '11px', fontFamily: '"JetBrains Mono", monospace',
                paddingBottom: '8px', borderBottom: '1px solid #f1f5f9'
              }}>
                <span style={{ color: '#94a3b8', whiteSpace: 'nowrap', width: '65px' }}>{trade.time}</span>
                <span style={{ color: trade.side === 'BUY' ? '#059669' : '#e11d48', fontWeight: '700', whiteSpace: 'nowrap', width: '35px' }}>{trade.side}</span>
                <span style={{ color: '#0f172a', fontWeight: '600', whiteSpace: 'nowrap', width: '40px' }}>{trade.size}</span>
                <span style={{ color: '#64748b', whiteSpace: 'nowrap', flex: 1, textAlign: 'right', paddingRight: '12px' }}>@ ${trade.price.toFixed(2)}</span>
                <span style={{ color: '#4f46e5', fontWeight: '700', whiteSpace: 'nowrap', width: '45px', textAlign: 'right' }}>{trade.latency}ms</span>
              </div>
            ))}
          </div>
        </div>
        
      </div>
    </div>
  );
}