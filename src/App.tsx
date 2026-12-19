import React, { useState } from 'react';
import { LandingView } from './components/LandingView';
import { HostView } from './components/HostView';
import { PlayerView } from './components/PlayerView';
import { EditorView } from './components/EditorView';

type Mode = 'landing' | 'host' | 'player' | 'editor';

export function App() {
  const params = new URLSearchParams(window.location.search);
  const joinCode = params.get('join') || '';

  const [mode, setMode] = useState<Mode>(() => (joinCode ? 'player' : 'landing'));
  const [editorReturnMode, setEditorReturnMode] = useState<'landing' | 'host'>('landing');

  if (mode === 'player') {
    return (
      <PlayerView
        initialRoomCode={joinCode}
        onSwitchToHost={() => setMode('host')}
      />
    );
  }

  if (mode === 'editor') {
    return <EditorView onBack={() => setMode(editorReturnMode)} />;
  }

  if (mode === 'landing') {
    return (
      <LandingView
        onPlay={() => setMode('host')}
        onEditor={() => {
          setEditorReturnMode('landing');
          setMode('editor');
        }}
      />
    );
  }

  return (
    <HostView
      onOpenEditor={() => {
        setEditorReturnMode('host');
        setMode('editor');
      }}
      onSwitchToPlayer={() => setMode('player')}
    />
  );
}

export default App;
