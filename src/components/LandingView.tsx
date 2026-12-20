import React, { useEffect, useState } from 'react';
import { LobbyVoxelBg } from './LobbyVoxelBg';
import { IconEdit, IconMusic, IconPlay, IconVolumeOff, IconVolumeOn, IconX } from './Icons';
import { sfx } from '../utils/sfx';
import { exportQuizStoreBackup, importQuizStoreBackup } from '../data/defaultQuizzes';

interface LandingViewProps {
  onPlay: () => void;
  onEditor: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({ onPlay, onEditor }) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(() => sfx.isSfxMuted());
  const [musicMuted, setMusicMuted] = useState(() => sfx.isMusicMuted());
  const [sfxVol, setSfxVol] = useState(() => sfx.getSfxVolume());
  const [musicVol, setMusicVol] = useState(() => sfx.getMusicVolume());
  const [unfocused, setUnfocused] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  useEffect(() => {
    sfx.startLobbyBgm();
    const onBlur = () => {
      setUnfocused(true);
      sfx.pauseLobbyBgm();
    };
    const onFocus = () => {
      if (document.hidden) return;
      setUnfocused(false);
      sfx.startLobbyBgm();
    };
    const onVis = () => (document.hidden ? onBlur() : onFocus());
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const toggleSfxMute = () => {
    const next = !sfxMuted;
    setSfxMuted(next);
    sfx.setSfxMuted(next);
    if (!next) sfx.join();
  };

  const toggleMusicMute = () => {
    const next = !musicMuted;
    setMusicMuted(next);
    sfx.setMusicMuted(next);
  };

  const handleSfxVolume = (val: number) => {
    setSfxVol(val);
    sfx.setSfxVolume(val);
    if (sfxMuted && val > 0) {
      setSfxMuted(false);
      sfx.setSfxMuted(false);
    }
    sfx.tick();
  };

  const handleMusicVolume = (val: number) => {
    setMusicVol(val);
    sfx.setMusicVolume(val);
    if (musicMuted && val > 0) {
      setMusicMuted(false);
      sfx.setMusicMuted(false);
    }
  };

  const handleExportBackup = () => {
    exportQuizStoreBackup();
    setBackupNotice('Backup (.json) downloaded!');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importQuizStoreBackup(
        String(reader.result),
        undefined,
        file.name.replace(/\.json$/i, '')
      );
      setBackupNotice('error' in result ? result.error : result.message);
      inputEl.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="voxel-stage"
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        minHeight: '100dvh',
        padding: '28px 24px 150px',
        overflow: 'hidden'
      }}
    >
      <LobbyVoxelBg paused={unfocused} />

      <div
        className="glass-panel"
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth: 600,
          borderRadius: 'var(--radius-lg)',
          padding: '22px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
          <img
            src="/mr-d-icon.png"
            alt="Mr. D"
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              objectFit: 'cover',
              border: '1px solid var(--border-strong)',
              flexShrink: 0
            }}
          />
          <div>
            <h1 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 900, letterSpacing: '-0.02em', lineHeight: 1.2 }}>
              Trivia Night: Last Scholar
            </h1>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
          <button
            className="btn btn-primary"
            style={{ flex: '1 1 140px', padding: '12px 16px', fontSize: '0.98rem' }}
            onClick={onPlay}
          >
            <IconPlay size={16} /> Play
          </button>

          <button
            className="btn btn-secondary"
            style={{ flex: '1 1 140px', padding: '11px 16px' }}
            onClick={() => {
              sfx.stopLobbyBgm();
              onEditor();
            }}
          >
            <IconEdit size={15} /> Editor
          </button>

          <button
            className="btn btn-secondary"
            style={{ flex: '1 1 140px', padding: '11px 16px' }}
            onClick={() => setSettingsOpen((v) => !v)}
          >
            {sfxMuted && musicMuted ? <IconVolumeOff size={15} /> : <IconVolumeOn size={15} />} Settings
          </button>
        </div>

        {settingsOpen && (
          <div
            style={{
              marginTop: 4,
              paddingTop: 14,
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                AUDIO SETTINGS
              </span>
              <button
                className="btn btn-ghost btn-icon"
                style={{ width: 26, height: 26 }}
                onClick={() => setSettingsOpen(false)}
                aria-label="Close Settings"
              >
                <IconX size={14} />
              </button>
            </div>

            {/* Music Volume + Mute */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <button
                  className={`btn btn-sm ${musicMuted ? 'btn-secondary' : 'btn-gold'}`}
                  onClick={toggleMusicMute}
                >
                  <IconMusic size={14} /> {musicMuted ? 'Music Muted' : 'Music On'}
                </button>
                <strong className="tabular" style={{ fontSize: '0.82rem', color: 'var(--gold-bright)' }}>
                  {musicVol} / 10
                </strong>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={musicVol}
                onChange={(e) => handleMusicVolume(Number(e.target.value))}
                aria-label="Music Volume"
                style={{ width: '100%', accentColor: 'var(--gold)' }}
              />
            </div>

            {/* Sound Effects Volume + Mute */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <button
                  className={`btn btn-sm ${sfxMuted ? 'btn-secondary' : 'btn-primary'}`}
                  onClick={toggleSfxMute}
                >
                  {sfxMuted ? <><IconVolumeOff size={14} /> SFX Muted</> : <><IconVolumeOn size={14} /> SFX On</>}
                </button>
                <strong className="tabular" style={{ fontSize: '0.82rem', color: 'var(--gold-bright)' }}>
                  {sfxVol} / 10
                </strong>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={sfxVol}
                onChange={(e) => handleSfxVolume(Number(e.target.value))}
                aria-label="Sound Effects Volume"
                style={{ width: '100%', accentColor: 'var(--crimson)' }}
              />
            </div>

            {/* Offline Data Backup */}
            <div style={{ paddingTop: 10, borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                OFFLINE DATA BACKUP
              </span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn btn-secondary btn-sm" style={{ flex: '1 1 140px' }} onClick={handleExportBackup}>
                  Export Backup (.json)
                </button>
                <label className="btn btn-gold btn-sm" style={{ flex: '1 1 140px', cursor: 'pointer' }}>
                  Import Backup (.json)
                  <input type="file" accept=".json" style={{ display: 'none' }} onChange={handleImportBackup} />
                </label>
              </div>
              {backupNotice && (
                <div role="status" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--emerald)' }}>
                  {backupNotice}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
