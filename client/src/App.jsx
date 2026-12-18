import { useState } from 'react';
import Home from './pages/Home';
import TeamBuilder from './pages/TeamBuilder';

export default function App() {
  const [screen, setScreen] = useState('home');

  if (screen === 'teambuilder' || screen === 'local') {
    return (
      <TeamBuilder
        initialMode="singles"
        onBack={() => setScreen('home')}
        onStartBattle={(config) => {
          console.log('Battle ready:', config);
        }}
      />
    );
  }

  return <Home onNavigate={(mode) => setScreen(mode)} />;
}