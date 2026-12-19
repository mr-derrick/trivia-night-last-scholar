import React, { useState, useEffect, useRef } from 'react';
import { SyncState } from '../types';
import { choreographEntrance } from '../utils/motion';
import { buildWsUrl } from '../utils/wsClient';
import { usePwaInstall } from '../utils/pwa';
import { IconLightbulb } from './Icons';
import { VoxelDicePair, VoxelMathCube, VoxelTrapLock } from './VoxelArt';
import { AnimatedVoxelChalice, CHALICE_NAMES } from './AnimatedVoxelChalice';
import { PlayerAvatar } from './PlayerAvatar';

interface PlayerViewProps {
  initialRoomCode?: string;
  onSwitchToHost?: () => void;
}

const LETTERS = ['A', 'B', 'C', 'D'];

export const PlayerView: React.FC<PlayerViewProps> = ({ initialRoomCode = '', onSwitchToHost }) => {
  const [roomCode, setRoomCode] = useState(
    () => initialRoomCode || sessionStorage.getItem('tmp_room_code') || ''
  );
  const [name, setName] = useState(() => sessionStorage.getItem('tmp_player_name') || '');
  const [playerId, setPlayerId] = useState<string | null>(
    () => sessionStorage.getItem('tmp_player_id') || null
  );
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [mgError, setMgError] = useState('');
  const [wordInput, setWordInput] = useState('');
  const [pendingAnswer, setPendingAnswer] = useState<number | null>(null);
  const [pendingFinal, setPendingFinal] = useState<number[]>([]);
  const [state, setState] = useState<SyncState | null>(null);
  const { canInstall, triggerInstall } = usePwaInstall();

  const wsRef = useRef<WebSocket | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const lastPhaseRef = useRef<string | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const disposedRef = useRef(false);
  const kickedRef = useRef(false);

  useEffect(() => {
    setPendingAnswer(null);
  }, [state?.questionIndex, state?.phase]);

  useEffect(() => {
    setPendingFinal([]);
  }, [state?.finalRoundIndex, state?.phase]);

  const connectToRoom = (code: string, playerName: string, existingId: string | null) => {
    const cleanCode = code.trim().toUpperCase();
    const cleanName = playerName.trim().slice(0, 12);
    if (!cleanCode || !cleanName) return;

    setConnecting(true);
    setJoinError('');

    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    if (wsRef.current) {
      wsRef.current.close();
    }

    const ws = new WebSocket(buildWsUrl('player', cleanCode));
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'join_player',
          roomCode: cleanCode,
          name: cleanName,
          playerId: existingId
        })
      );
    };

    ws.onmessage = (event) => {
      let raw: any;
      try {
        raw = JSON.parse(event.data);
      } catch {
        return;
      }
      if (raw.type === 'joined') {
        setPlayerId(raw.playerId);
        sessionStorage.setItem('tmp_player_id', raw.playerId);
        sessionStorage.setItem('tmp_room_code', cleanCode);
        sessionStorage.setItem('tmp_player_name', cleanName);
        setConnected(true);
        setConnecting(false);
      } else if (raw.type === 'join_error') {
        setJoinError(raw.message);
        setConnecting(false);
      } else if (raw.type === 'minigame_error') {
        setMgError(raw.message);
      } else if (raw.type === 'kicked') {
        kickedRef.current = true;
        sessionStorage.removeItem('tmp_player_id');
        alert(raw.message);
        window.location.reload();
      } else if (raw.type === 'state') {
        setState(raw.state);
      }
    };

    ws.onclose = () => {
      setConnected(false);
      setConnecting(false);
      if (disposedRef.current || kickedRef.current) return;
      const savedId = sessionStorage.getItem('tmp_player_id');
      const savedRoom = sessionStorage.getItem('tmp_room_code');
      const savedName = sessionStorage.getItem('tmp_player_name');
      if (savedId && savedRoom && savedName && !reconnectTimerRef.current) {
        reconnectTimerRef.current = window.setTimeout(() => {
          reconnectTimerRef.current = null;
          if (!disposedRef.current && !kickedRef.current) {
            connectToRoom(savedRoom, savedName, savedId);
          }
        }, 1200);
      }
    };

    ws.onerror = () => {
      setJoinError('Could not connect to the classroom Wi-Fi server. Check the room code!');
      setConnecting(false);
    };
  };

  useEffect(() => {
    disposedRef.current = false;
    const tryResumeConnection = () => {
      if (document.hidden || disposedRef.current || kickedRef.current) return;
      const cur = wsRef.current;
      if (cur && (cur.readyState === WebSocket.OPEN || cur.readyState === WebSocket.CONNECTING)) {
        return;
      }
      const savedId = sessionStorage.getItem('tmp_player_id');
      const savedRoom = sessionStorage.getItem('tmp_room_code');
      const savedName = sessionStorage.getItem('tmp_player_name');
      if (savedId && savedRoom && savedName) {
        connectToRoom(savedRoom, savedName, savedId);
      }
    };
    window.addEventListener('focus', tryResumeConnection);
    document.addEventListener('visibilitychange', tryResumeConnection);
    return () => {
      disposedRef.current = true;
      window.removeEventListener('focus', tryResumeConnection);
      document.removeEventListener('visibilitychange', tryResumeConnection);
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (!state) return;
    const phaseChanged = state.phase !== lastPhaseRef.current;
    if (phaseChanged) {
      setMgError('');
      setWordInput('');
      if (state.phase === 'QUESTION') {
        choreographEntrance(wrapRef.current, { lead: '.card', support: '.ans-btn' });
      } else if (state.phase !== 'QUESTION_REVEAL' && state.phase !== 'FINAL_RESULT') {
        choreographEntrance(wrapRef.current, { lead: '.card' });
      }
    }
    lastPhaseRef.current = state.phase;
  }, [state?.phase]);

  const send = (payload: Record<string, any>) => {
    setMgError('');
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const me = state?.players.find((p) => p.id === playerId) || null;

  return (
    <div className="studio-bg" style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      {/* Paused overlay */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(11, 12, 16, 0.88)',
          display: 'grid',
          placeItems: 'center',
          zIndex: 50,
          textAlign: 'center',
          padding: 24,
          opacity: state?.paused ? 1 : 0,
          filter: state?.paused ? 'blur(0px)' : 'blur(2px)',
          pointerEvents: state?.paused ? 'auto' : 'none',
          transition: 'opacity 180ms ease, filter 180ms ease'
        }}
      >
        <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', maxWidth: 380 }}>
          <div className="badge badge-gold">PAUSED</div>
          <h2 style={{ margin: '12px 0 6px', letterSpacing: '-0.02em' }}>Game Paused</h2>
          <p className="prose-cap" style={{ color: 'var(--text-secondary)', margin: 0 }}>
            Your teacher paused the timer. Hang tight!
          </p>
        </div>
      </div>

      {me && state && (
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 'calc(12px + env(safe-area-inset-top, 0px)) 16px 12px',
            background: 'rgba(11, 12, 16, 0.88)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            borderBottom: '1px solid var(--border-subtle)',
            position: 'sticky',
            top: 0,
            gap: 8,
            zIndex: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, minWidth: 0 }}>
            <span
              title={connected ? 'Connected' : 'Reconnecting...'}
              aria-label={connected ? 'Connected' : 'Reconnecting'}
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                flexShrink: 0,
                background: connected ? 'var(--emerald)' : 'var(--gold)',
                boxShadow: connected ? '0 0 8px rgba(16, 185, 129, 0.7)' : '0 0 8px rgba(245, 158, 11, 0.7)'
              }}
            />
            <PlayerAvatar avatar={me.avatar} alive={me.alive} size={28} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{me.name}</span>
            <span className={`badge ${me.alive ? 'badge-alive' : 'badge-ghost'}`}>
              {me.alive ? 'Alive' : 'Ghost'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
            <span className="tabular" style={{ fontWeight: 800, color: 'var(--gold-bright)' }}>
              ₱{me.score.toLocaleString()}
            </span>
            {state.phase !== 'LOBBY' && state.phase !== 'GAME_OVER' && !state.lightsFlickering && !state.curtainActive && state.phase !== 'MINIGAME_INTRO' && (
              <span
                className={`badge ${state.timer <= 5 && state.timer > 0 ? 'badge-crimson timer-urgent' : 'badge-gold'} tabular`}
                style={{ fontSize: '1.15rem', padding: '5px 12px', fontWeight: 900 }}
              >
                {state.timer}s
              </span>
            )}
          </div>
        </header>
      )}

      <main
        ref={wrapRef}
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '18px 16px calc(32px + env(safe-area-inset-bottom, 0px))',
          maxWidth: 520,
          width: '100%',
          margin: '0 auto',
          overflowX: 'hidden'
        }}
      >
        {!connected || !state || !me ? (
          <div
            className="card"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              padding: '24px 20px',
              boxShadow: 'var(--shadow-card)'
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: 18 }}>
              <img
                src="/mr-d-icon.png"
                alt="Mr. D"
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 16,
                  objectFit: 'cover',
                  margin: '0 auto 10px',
                  display: 'block',
                  border: '1px solid var(--border-strong)'
                }}
              />
              <div className="badge badge-doomed">CLASSROOM GAME</div>
              <h1 style={{ margin: '10px 0 4px', fontSize: '1.7rem', letterSpacing: '-0.02em' }}>
                Trivia Night: Last Scholar
              </h1>
              <p className="prose-cap" style={{ margin: '0 auto', color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                Enter the 4-letter Room Code on the projector.
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                connectToRoom(roomCode, name, playerId);
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  ROOM CODE
                </label>
                <input
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  maxLength={4}
                  placeholder="ABCD"
                  required
                  autoComplete="off"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  enterKeyHint="next"
                  style={{
                    width: '100%',
                    padding: '14px 16px',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                    color: 'var(--text-primary)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.2em',
                    fontSize: '1.4rem',
                    textAlign: 'center',
                    fontWeight: 900
                  }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  YOUR NAME
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, 12))}
                  maxLength={12}
                  placeholder="First Name or Nickname (max 12)"
                  required
                  autoComplete="off"
                  enterKeyHint="go"
                  style={{
                    width: '100%',
                    padding: '14px 16px',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                    color: 'var(--text-primary)',
                    fontWeight: 600
                  }}
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={connecting}
                style={{ width: '100%', padding: 15, fontSize: '1.05rem' }}
              >
                {connecting ? 'Connecting...' : 'Join Game'}
              </button>
              {joinError && (
                <div style={{ color: 'var(--crimson-bright)', fontSize: '0.9rem', fontWeight: 700, marginTop: 10, textAlign: 'center' }}>
                  {joinError}
                </div>
              )}
            </form>
            {canInstall && (
              <div style={{ textAlign: 'center', marginTop: 12 }}>
                <button className="btn btn-secondary btn-sm" onClick={triggerInstall}>
                  Install App on This Device
                </button>
              </div>
            )}
            {onSwitchToHost && (
              <div style={{ textAlign: 'center', marginTop: 16 }}>
                <button className="btn btn-ghost" style={{ fontSize: '0.85rem' }} onClick={onSwitchToHost}>
                  Are you the Teacher? Open Host Screen →
                </button>
              </div>
            )}
          </div>
        ) : state.curtainActive || state.lightsFlickering ? (
          <div className="card" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '32px 20px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
              <PlayerAvatar avatar={me.avatar} alive={me.alive} size={60} />
            </div>
            <div className="badge badge-gold" style={{ marginBottom: 10 }}>GET READY</div>
            <h2 style={{ margin: '0 0 8px', letterSpacing: '-0.02em' }}>
              {state.curtainActive ? 'The curtains are opening...' : 'The lights are flickering...'}
            </h2>
            <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
              {state.curtainActive
                ? 'Watch the main screen as the next room is revealed!'
                : 'Watch the main screen. The round begins as soon as the lights turn on!'}
            </p>
          </div>
        ) : state.phase === 'LOBBY' ? (
          <div className="card" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
              <PlayerAvatar avatar={me.avatar} alive={me.alive} size={68} />
            </div>
            <h2 style={{ margin: '0 0 6px', letterSpacing: '-0.02em' }}>You're In, {me.name}!</h2>
            <p className="prose-cap" style={{ color: 'var(--text-secondary)', margin: '0 auto' }}>
              Watch the projector screen. The host will start the game soon.
            </p>
          </div>
        ) : (state.phase === 'QUESTION' || state.phase === 'QUESTION_REVEAL') && state.question ? (
          <div className="card" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', boxShadow: 'var(--shadow-card)' }}>
            {state.phase === 'QUESTION_REVEAL' ? (
              <div className={`badge ${me.answer === state.question.correctIndex ? 'badge-alive' : 'badge-doomed'}`} style={{ marginBottom: 10 }}>
                {me.answer === state.question.correctIndex
                  ? '✓ CORRECT! YOU SURVIVED'
                  : me.alive
                  ? '✕ WRONG — HEADING TO THE KILLING FLOOR'
                  : '✕ WRONG ANSWER'}
              </div>
            ) : me.answer !== null ? (
              <div className="badge badge-gold" style={{ marginBottom: 10 }}>
                Answer Locked In!
              </div>
            ) : null}

            <div style={{ fontWeight: 800, fontSize: '1.1rem', lineHeight: 1.35 }}>{state.question.prompt}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}>
              {state.question.options.map((opt, idx) => {
                const isReveal = state.phase === 'QUESTION_REVEAL';
                const isLocked = me.answer !== null;
                const isSelected = isLocked ? me.answer === idx : pendingAnswer === idx;
                const isCorrect = isReveal && idx === state.question?.correctIndex;
                const isWrong = isReveal && me.answer === idx && !isCorrect;
                return (
                  <button
                    key={idx}
                    className="ans-btn"
                    disabled={isLocked || isReveal}
                    onClick={() => {
                      setPendingAnswer(idx);
                      send({ type: 'player:answer_draft', index: idx });
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: 16,
                      borderRadius: 'var(--radius-md)',
                      background: isCorrect
                        ? 'var(--emerald-dim)'
                        : isWrong
                        ? 'var(--crimson-dim)'
                        : isSelected
                        ? 'var(--gold-dim)'
                        : 'var(--bg-surface)',
                      border: `2px solid ${
                        isCorrect
                          ? 'var(--emerald)'
                          : isWrong
                          ? 'var(--crimson)'
                          : isSelected
                          ? 'var(--gold-bright)'
                          : 'var(--border-strong)'
                      }`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      fontSize: '1.05rem',
                      fontWeight: 700,
                      transition: 'transform 120ms var(--ease-out), border-color 160ms ease, background-color 160ms ease'
                    }}
                  >
                    <span
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 9,
                        background: 'var(--bg-elevated)',
                        color: 'var(--gold-bright)',
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 900,
                        flexShrink: 0
                      }}
                    >
                      {LETTERS[idx]}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
            {state.phase === 'QUESTION' && me.answer === null && (
              <button
                className="btn btn-primary"
                disabled={pendingAnswer === null}
                onClick={() => {
                  if (pendingAnswer !== null) {
                    send({ type: 'player:answer', index: pendingAnswer });
                  }
                }}
                style={{ width: '100%', marginTop: 16, padding: '14px 18px', fontSize: '1.05rem', fontWeight: 800 }}
              >
                {pendingAnswer !== null ? `Lock In ${LETTERS[pendingAnswer]}` : 'Select an Answer'}
              </button>
            )}
            {state.phase === 'QUESTION_REVEAL' && state.question.explanation?.trim() && (
              <div
                style={{
                  marginTop: 14,
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--gold-dim)',
                  border: '1px solid rgba(251, 191, 36, 0.35)',
                  fontSize: '0.92rem',
                  lineHeight: 1.45,
                  color: 'var(--text-primary)'
                }}
              >
                <strong style={{ color: 'var(--gold-bright)', display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4 }}>
                  <IconLightbulb size={14} /> Why this is right
                </strong>
                {state.question.explanation}
              </div>
            )}
          </div>
        ) : (state.phase === 'MINIGAME_INTRO' || state.phase === 'MINIGAME_PLAY' || state.phase === 'MINIGAME_RESULT') && state.minigame ? (
          (() => {
            const isDoomed =
              state.doomedIds.includes(me.id) &&
              (me.alive || state.phase === 'MINIGAME_RESULT');
            const mg = state.minigame;
            if (state.phase === 'MINIGAME_INTRO') {
              return (
                <div className="card killing-slam" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
                  <div className={`badge ${isDoomed ? 'badge-doomed' : 'badge-alive'}`}>
                    {isDoomed ? 'KILLING FLOOR — GET READY' : 'SAFE THIS ROUND — SPECTATING'}
                  </div>
                  <h2 style={{ margin: '12px 0 6px', color: isDoomed ? 'var(--crimson-bright)' : 'var(--gold-bright)', letterSpacing: '-0.02em' }}>
                    {mg.title}
                  </h2>
                  <p className="prose-cap" style={{ color: 'var(--text-primary)', fontWeight: 600, margin: '0 auto' }}>
                    {mg.instruction}
                  </p>
                </div>
              );
            }
            if (!isDoomed) {
              return (
                <div className="card killing-slam" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
                  <div className="badge badge-alive">SAFE THIS ROUND</div>
                  <h2 style={{ margin: '12px 0 6px', letterSpacing: '-0.02em' }}>
                    {me.alive ? 'You Survived!' : 'Ghost Spectator'}
                  </h2>
                  <p className="prose-cap" style={{ color: 'var(--text-secondary)', margin: '0 auto 8px' }}>
                    Watch the doomed players battle in <strong>{mg.title}</strong>!
                  </p>
                  <p className="prose-cap" style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '0 auto' }}>
                    {mg.instruction}
                  </p>
                </div>
              );
            }
            if (state.phase === 'MINIGAME_RESULT') {
              const poisonedIdx = mg.type === 'poison' ? mg.revealData?.poisonedCup : undefined;
              return (
                <div className="card killing-slam" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
                  <div className={`badge ${me.minigameSurvived ? 'badge-alive' : 'badge-ghost'}`}>
                    {me.minigameSurvived ? 'SURVIVED!' : 'YOU ARE NOW A GHOST'}
                  </div>
                  <h2 style={{ margin: '12px 0 6px', letterSpacing: '-0.02em' }}>
                    {me.minigameSurvived ? 'You Escaped the Killing Floor!' : 'Don’t Give Up!'}
                  </h2>
                  {typeof poisonedIdx === 'number' && (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, margin: '8px 0' }}>
                      <AnimatedVoxelChalice variant={poisonedIdx as 0 | 1 | 2} poisoned paused={state.paused} size={84} />
                      <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--crimson-bright)' }}>
                        Poisoned: {CHALICE_NAMES[poisonedIdx]}
                      </span>
                    </div>
                  )}
                  <p className="prose-cap" style={{ color: 'var(--text-secondary)', margin: '0 auto' }}>
                    {me.minigameDetail}
                    {!me.minigameSurvived && ' As a Ghost, you can still steal the win in the Final Escape!'}
                  </p>
                </div>
              );
            }
            if (me.minigameDone) {
              return (
                <div className="card killing-slam" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
                  <div className="badge badge-gold">LOCKED IN</div>
                  <h2 style={{ margin: '12px 0 6px', letterSpacing: '-0.02em' }}>Choice Submitted</h2>
                  <p className="prose-cap" style={{ color: 'var(--text-secondary)', margin: '0 auto' }}>
                    Waiting for the other doomed players...
                  </p>
                </div>
              );
            }

            if (mg.type === 'poison') {
              return (
                <div className="card killing-slam" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
                  <div className="badge badge-doomed">POISON CHALICE</div>
                  <h2 style={{ margin: '10px 0 4px', letterSpacing: '-0.02em' }}>Pick a Safe Cup!</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0 }}>1 of these 3 cups is poisoned.</p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 16 }}>
                    {[0, 1, 2].map((i) => (
                      <button
                        key={i}
                        className="btn btn-secondary chalice-btn"
                        style={{ flexDirection: 'column', padding: '14px 6px', gap: 6 }}
                        onClick={() => send({ type: 'player:minigame_action', cup: i })}
                      >
                        <AnimatedVoxelChalice variant={i as 0 | 1 | 2} poisoned={false} size={68} />
                        <span style={{ fontWeight: 800, fontSize: '0.84rem' }}>{CHALICE_NAMES[i]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            }

            if (mg.type === 'math' && mg.playerState?.[me.id]) {
              const pd = mg.playerState[me.id];
              const isFrozen = Boolean(pd.frozenUntil && Date.now() < pd.frozenUntil);
              return (
                <div className="card killing-slam" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
                  <div className="badge badge-doomed tabular">
                    SOLVED: {pd.solved}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: 10 }}>
                    <VoxelMathCube size={64} />
                  </div>
                  <h1 key={pd.problem.text} className="tabular math-pop" style={{ margin: '8px 0 6px', fontSize: '2.2rem' }}>
                    {pd.problem.text}
                  </h1>
                  {isFrozen && (
                    <div style={{ color: 'var(--crimson-bright)', fontWeight: 800, fontSize: '0.92rem', marginTop: 4 }}>
                      Wrong! Wait 1s...
                    </div>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, marginTop: 16 }}>
                    {pd.problem.options.map((opt: number) => (
                      <button
                        key={opt}
                        className="btn btn-secondary tabular"
                        disabled={isFrozen}
                        style={{ padding: 18, fontSize: '1.4rem', fontWeight: 900, opacity: isFrozen ? 0.45 : 1 }}
                        onClick={() => send({ type: 'player:minigame_action', answer: opt })}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              );
            }

            if (mg.type === 'highlow') {
              return (
                <div className="card killing-slam" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
                  <div className="badge badge-gold">HOST ROLLED: {mg.publicData.targetRoll}</div>
                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
                    <VoxelDicePair size={48} rolling />
                  </div>
                  <h2 style={{ margin: '10px 0 6px', letterSpacing: '-0.02em' }}>High-Low Dice Gamble</h2>
                  <p className="prose-cap" style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: '0 auto' }}>
                    Will your 2 dice roll HIGHER or LOWER than {mg.publicData.targetRoll}?
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}>
                    <button
                      className="btn btn-gold"
                      style={{ padding: 18, fontSize: '1.15rem' }}
                      onClick={() => send({ type: 'player:minigame_action', choice: 'high' })}
                    >
                      ▲ ROLL HIGHER
                    </button>
                    <button
                      className="btn btn-primary"
                      style={{ padding: 18, fontSize: '1.15rem' }}
                      onClick={() => send({ type: 'player:minigame_action', choice: 'low' })}
                    >
                      ▼ ROLL LOWER
                    </button>
                  </div>
                </div>
              );
            }

            if (mg.type === 'wordtrap') {
              const forbiddenList: string[] = Array.isArray(mg.publicData.forbidden)
                ? mg.publicData.forbidden
                : [mg.publicData.forbidden];
              const targetLen: number = mg.publicData.targetLength || 4;
              return (
                <div className="card killing-slam" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
                  <div className="badge badge-doomed">
                    FORBIDDEN: {forbiddenList.join(', ')} · {targetLen} LETTERS
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: 10 }}>
                    <VoxelTrapLock size={62} letter={forbiddenList.join('')} />
                  </div>
                  <h2 style={{ margin: '8px 0 6px', letterSpacing: '-0.02em' }}>Type a {targetLen}-Letter Word!</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                    Exact {targetLen} letters — NO {forbiddenList.join(', ')} allowed! Last player loses.
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      send({ type: 'player:minigame_action', word: wordInput });
                    }}
                  >
                    <input
                      value={wordInput}
                      onChange={(e) => setWordInput(e.target.value)}
                      maxLength={targetLen}
                      placeholder={`Type ${targetLen} letters...`}
                      autoComplete="off"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      enterKeyHint="send"
                      required
                      style={{
                        width: '100%',
                        padding: '14px 16px',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-strong)',
                        color: 'var(--text-primary)',
                        marginBottom: 8,
                        textAlign: 'center',
                        fontSize: '1.2rem'
                      }}
                    />
                    <div className="tabular" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
                      {wordInput.trim().length} / {targetLen} letters
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: 14 }}>
                      Submit Word
                    </button>
                  </form>
                  {mgError && (
                    <div style={{ color: 'var(--crimson-bright)', fontSize: '0.9rem', fontWeight: 700, marginTop: 8 }}>
                      {mgError}
                    </div>
                  )}
                </div>
              );
            }
            return null;
          })()
        ) : state.phase === 'FINAL_INTRO' ? (
          <div className="card" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
            <div className="badge badge-gold">FINAL ESCAPE RACE</div>
            <h2 style={{ margin: '12px 0 6px', letterSpacing: '-0.02em' }}>Get Ready to Sprint!</h2>
            <p className="prose-cap" style={{ color: 'var(--text-secondary)', margin: '0 auto' }}>
              Tap <strong>1 or 2 true statements</strong> each round to walk 1 tile per correct answer toward the Exit.{' '}
              {!me.alive && 'As a Ghost, your starting tile depends on your Peso score!'}
            </p>
          </div>
        ) : (state.phase === 'FINAL_PLAY' || state.phase === 'FINAL_RESULT') && state.finalRound ? (() => {
          const hasEscaped = !me.finalEliminated && me.finalStep >= state.exitSteps;
          return (
          <div className="card" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', boxShadow: 'var(--shadow-card)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span className={`badge ${me.finalEliminated ? 'badge-doomed' : hasEscaped || me.finalLocked ? 'badge-alive' : 'badge-gold'}`}>
                {me.finalEliminated ? 'ELIMINATED' : hasEscaped ? 'ESCAPED 🏅' : me.finalLocked ? 'LOCKED IN' : 'PICK UP TO 2 TRUE'}
              </span>
              <span className="tabular" style={{ fontWeight: 800, color: me.finalEliminated ? '#fca5a5' : hasEscaped ? 'var(--emerald)' : 'var(--gold-bright)' }}>
                Step {me.finalStep}/{state.exitSteps}
              </span>
            </div>
            {hasEscaped && (
              <div
                style={{
                  background: 'rgba(16, 185, 129, 0.16)',
                  border: '1px solid rgba(16, 185, 129, 0.45)',
                  color: '#a7f3d0',
                  borderRadius: 10,
                  padding: '10px 12px',
                  fontWeight: 800,
                  fontSize: '0.88rem',
                  textAlign: 'center',
                  marginBottom: 12
                }}
              >
                YOU ESCAPED! 🏅 Watching the remaining players...
              </div>
            )}
            {me.finalEliminated && (
              <div
                style={{
                  background: 'rgba(239, 68, 68, 0.16)',
                  border: '1px solid rgba(239, 68, 68, 0.45)',
                  color: '#fecaca',
                  borderRadius: 10,
                  padding: '10px 12px',
                  fontWeight: 800,
                  fontSize: '0.88rem',
                  textAlign: 'center',
                  marginBottom: 12
                }}
              >
                CAUGHT BY THE DARKNESS — ELIMINATED
              </div>
            )}
            <div style={{ fontWeight: 800, fontSize: '1.05rem', marginBottom: 12 }}>{state.finalRound.prompt}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {state.finalRound.statements.map((s, idx) => {
                const isRes = state.phase === 'FINAL_RESULT';
                const isLocked = !!me.finalLocked;
                const picked = isLocked || isRes ? me.finalSelections.includes(idx) : pendingFinal.includes(idx);
                const isCorrect = isRes && s.isTrue;
                const isWrong = isRes && picked && !s.isTrue;
                const toggleLocal = () => {
                  setPendingFinal((prev) => {
                    const next = prev.includes(idx)
                      ? prev.filter((i) => i !== idx)
                      : prev.length >= 2
                        ? prev
                        : [...prev, idx];
                    send({ type: 'player:final_draft', indices: next });
                    return next;
                  });
                };
                return (
                  <button
                    key={idx}
                    className="ans-btn"
                    disabled={isRes || me.finalEliminated || isLocked || hasEscaped}
                    onClick={toggleLocal}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: 16,
                      borderRadius: 'var(--radius-md)',
                      background: isCorrect
                        ? 'var(--emerald-dim)'
                        : isWrong
                        ? 'var(--crimson-dim)'
                        : picked
                        ? 'var(--gold-dim)'
                        : 'var(--bg-surface)',
                      border: `2px solid ${
                        isCorrect
                          ? 'var(--emerald)'
                          : isWrong
                          ? 'var(--crimson)'
                          : picked
                          ? 'var(--gold-bright)'
                          : 'var(--border-strong)'
                      }`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      fontSize: '1.05rem',
                      fontWeight: 700,
                      transition: 'transform 120ms var(--ease-out), border-color 160ms ease, background-color 160ms ease'
                    }}
                  >
                    <span
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 9,
                        background: 'var(--bg-elevated)',
                        color: 'var(--gold-bright)',
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 900,
                        flexShrink: 0
                      }}
                    >
                      {picked ? '✓' : ''}
                    </span>
                    <span>{s.text}</span>
                  </button>
                );
              })}
            </div>
            {state.phase === 'FINAL_PLAY' && !me.finalEliminated && !me.finalLocked && !hasEscaped && (
              <button
                className="btn btn-primary"
                disabled={pendingFinal.length === 0}
                onClick={() => send({ type: 'player:final_submit', indices: pendingFinal })}
                style={{ width: '100%', marginTop: 16, padding: '14px 18px', fontSize: '1.05rem', fontWeight: 800 }}
              >
                {pendingFinal.length === 0
                  ? 'Select 1 or 2 Statements'
                  : `Lock In (${pendingFinal.length}/2)`}
              </button>
            )}
          </div>
          );
        })() : state.phase === 'GAME_OVER' ? (
          <div className="card winner-burst" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '24px 20px', textAlign: 'center', boxShadow: 'var(--shadow-card)' }}>
            {(() => {
              const isChampion = state.winnerIds?.includes(me.id) || state.winnerId === me.id;
              const escaped = !me.finalEliminated && me.finalStep >= state.exitSteps;
              return (
                <>
                  <div style={{ fontSize: '3rem' }}>
                    {isChampion ? '👑' : escaped ? '🏅' : me.alive ? me.avatar : '👻'}
                  </div>
                  <h1 style={{ margin: '8px 0 4px', letterSpacing: '-0.02em' }}>
                    {isChampion
                      ? `YOU ARE THE CHAMPION!${escaped ? ' 🏅' : ''}`
                      : escaped
                        ? 'YOU ESCAPED! 🏅'
                        : 'Game Over'}
                  </h1>
                </>
              );
            })()}
            <p className="tabular" style={{ color: 'var(--gold-bright)', fontWeight: 800, fontSize: '1.2rem' }}>
              Final Score: ₱{me.score.toLocaleString()}
            </p>
            <p className="prose-cap" style={{ color: 'var(--text-secondary)', margin: '8px auto 0' }}>
              Check the projector for the full class leaderboard!
            </p>
          </div>
        ) : null}
      </main>
    </div>
  );
};
