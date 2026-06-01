import { useState } from 'react';
import SyncEnginePortfolio from './SyncEngine';
import LoadBalancerSimulation from './LoadBalancer';
import TradingEngine from './TradingEngine';

export default function App() {
  const [activeProject, setActiveProject] = useState('sync');
  const [isDarkMode, setIsDarkMode] = useState(false);

  const navItemStyle = (id) => ({
    width: '100%',
    padding: '14px 20px',
    backgroundColor: activeProject === id ? '#6366f1' : 'transparent', 
    color: activeProject === id ? '#ffffff' : (isDarkMode ? '#94a3b8' : '#64748b'),
    border: 'none',
    borderRadius: '12px',
    cursor: 'pointer',
    fontWeight: '600',
    fontSize: '14px',
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    transition: 'all 0.2s ease',
    textAlign: 'left',
    boxShadow: activeProject === id ? '0 8px 16px rgba(99, 102, 241, 0.25)' : 'none'
  });

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: isDarkMode ? '#0B1120' : '#f8fafc', fontFamily: '"Plus Jakarta Sans", sans-serif', transition: 'background-color 0.3s' }}>
      
      {/* ── GLOBAL BASE CSS ── */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap');
        body { margin: 0; padding: 0; background-color: ${isDarkMode ? '#0B1120' : '#f8fafc'} !important; transition: background-color 0.3s; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: ${isDarkMode ? '#334155' : '#cbd5e1'}; border-radius: 10px; }
      `}</style>

      {/* ── DARK MODE OVERRIDE ENGINE ── */}
      {isDarkMode && (
        <style>{`
          /* Invert main cards to Dark Slate */
          .content-wrapper div[style*="backgroundColor: '#ffffff'"],
          .content-wrapper div[style*="background-color: #ffffff"],
          .content-wrapper div[style*="backgroundColor: #ffffff"] {
            background-color: #1e293b !important;
            border-color: #334155 !important;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2) !important;
          }

          /* Invert inset panels & logs to Deep Navy */
          .content-wrapper div[style*="backgroundColor: '#f1f5f9'"],
          .content-wrapper div[style*="background-color: #f1f5f9"],
          .content-wrapper div[style*="backgroundColor: #f8fafc"],
          .content-wrapper div[style*="background-color: #f8fafc"] {
            background-color: #0f172a !important;
            border-color: #1e293b !important;
          }

          /* Invert Primary Text to White */
          .content-wrapper span[style*="color: '#0f172a'"],
          .content-wrapper span[style*="color: #0f172a"],
          .content-wrapper div[style*="color: '#0f172a'"],
          .content-wrapper div[style*="color: #0f172a"],
          .content-wrapper h2, .content-wrapper h3 {
            color: #f8fafc !important;
          }

          /* Invert Secondary Text to Light Gray */
          .content-wrapper span[style*="color: '#64748b'"],
          .content-wrapper span[style*="color: #64748b"],
          .content-wrapper div[style*="color: '#64748b'"],
          .content-wrapper div[style*="color: #64748b"],
          .content-wrapper p, .content-wrapper span[style*="color: #475569"] {
            color: #94a3b8 !important;
          }

          /* Fix borders on rows and grids */
          .content-wrapper div[style*="borderBottom: '1px solid #e2e8f0'"],
          .content-wrapper div[style*="borderBottom: '1px solid #f1f5f9'"] {
            border-bottom: 1px solid #334155 !important;
          }

          /* Invert Textareas */
          .content-wrapper textarea {
            background-color: #0f172a !important;
            color: #f8fafc !important;
            border-color: #334155 !important;
          }
        `}</style>
      )}

      {/* ── SIDEBAR NAVIGATION ── */}
      <aside style={{ 
        width: '260px', 
        backgroundColor: isDarkMode ? '#0f172a' : '#ffffff', 
        padding: '32px 20px',
        display: 'flex',
        flexDirection: 'column',
        borderRight: `1px solid ${isDarkMode ? '#1e293b' : '#e2e8f0'}`,
        zIndex: 10,
        transition: 'all 0.3s'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', paddingLeft: '8px', marginBottom: '40px' }}>
          <div style={{ width: '32px', height: '32px', backgroundColor: '#6366f1', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 'bold', fontSize: '18px' }}>✦</div>
          <span style={{ fontSize: '20px', fontWeight: '700', color: isDarkMode ? '#f8fafc' : '#0f172a', letterSpacing: '-0.02em' }}>Systems</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ fontSize: '11px', fontWeight: '700', color: isDarkMode ? '#64748b' : '#94a3b8', letterSpacing: '0.1em', paddingLeft: '8px', marginBottom: '12px' }}>INFRASTRUCTURE</div>
          <button onClick={() => setActiveProject('sync')} style={navItemStyle('sync')}><span style={{ fontSize: '16px' }}>◫</span> CRDT Sync</button>
          <button onClick={() => setActiveProject('lb')} style={navItemStyle('lb')}><span style={{ fontSize: '16px' }}>⚡</span> Load Balancer</button>
          <button onClick={() => setActiveProject('trade')} style={navItemStyle('trade')}><span style={{ fontSize: '16px' }}>📈</span> Trading Engine</button>
        </div>
      </aside>

      {/* ── MAIN CONTENT AREA ── */}
      <main style={{ flex: 1, padding: '32px 40px', overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        
        {/* ── TOP RIGHT CONTROLS ── */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '32px', maxWidth: '1100px', margin: '0 auto 32px auto', width: '100%' }}>
          <button 
            onClick={() => setIsDarkMode(!isDarkMode)}
            style={{
              padding: '10px 18px',
              backgroundColor: isDarkMode ? '#1e293b' : '#ffffff',
              border: `1px solid ${isDarkMode ? '#334155' : '#e2e8f0'}`,
              borderRadius: '100px', // Professional pill shape
              cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: '10px',
              color: isDarkMode ? '#f8fafc' : '#0f172a',
              fontWeight: '600', fontSize: '13px', fontFamily: '"Plus Jakarta Sans", sans-serif',
              boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
              transition: 'all 0.2s ease'
            }}
          >
            {isDarkMode ? (
              <><span style={{ fontSize: '16px' }}>☀️</span> Light</>
            ) : (
              <><span style={{ fontSize: '16px' }}>🌙</span> Dark</>
            )}
          </button>
        </div>

        {/* ── PROJECT WRAPPER ── */}
        <div className="content-wrapper" style={{ maxWidth: '1100px', margin: '0 auto', width: '100%' }}>
          {activeProject === 'sync' && <SyncEnginePortfolio />}
          {activeProject === 'lb' && <LoadBalancerSimulation />}
          {activeProject === 'trade' && <TradingEngine />}
        </div>
        {/* ── FOOTER TIMESTAMP ── */}
        <footer style={{ marginTop: 'auto', paddingTop: '40px', textAlign: 'center' }}>
          <div style={{ 
            fontSize: '11px', 
            color: isDarkMode ? '#475569' : '#94a3b8', 
            fontWeight: '500',
            letterSpacing: '0.05em' 
          }}>
            SYSTEMS_INFRASTRUCTURE_V2 // LAST_SYNC: {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </div>
        </footer>
      </main>
      
    </div>
  );
}