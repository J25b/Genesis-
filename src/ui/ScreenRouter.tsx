// Screen router switching between Intro, Setup, Game, and Settings screens.
import { GameScreen } from './GameScreen';
import { useGameState } from './gameState';
import { IntroScreen } from './IntroScreen';
import { SettingsScreen } from './SettingsScreen';
import { SetupScreen } from './SetupScreen';

export function ScreenRouter() {
  const { currentScreen } = useGameState();

  if (currentScreen === 'intro') {
    return <IntroScreen />;
  }

  if (currentScreen === 'setup') {
    return <SetupScreen />;
  }

  if (currentScreen === 'game') {
    return <GameScreen />;
  }

  return <SettingsScreen />;
}
