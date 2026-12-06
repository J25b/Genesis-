// Root application component mounting error boundary, global state, portrait frame, and screen router.
import { ErrorBoundary } from './ui/ErrorBoundary';
import { GameStateProvider } from './ui/gameState';
import { PortraitFrame } from './ui/PortraitFrame';
import { ScreenRouter } from './ui/ScreenRouter';

export default function App() {
  return (
    <ErrorBoundary>
      <GameStateProvider>
        <PortraitFrame>
          <ScreenRouter />
        </PortraitFrame>
      </GameStateProvider>
    </ErrorBoundary>
  );
}
