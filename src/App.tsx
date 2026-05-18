import { Suspense, useState } from 'react';
import { Scene3D } from './components/Scene3D';
import { VideoIntro } from './components/VideoIntro';

function App() {
  const [introDone, setIntroDone] = useState(false);

  return (
    <div className="min-h-screen bg-slate-950">
      <Suspense
        fallback={
          <div className="h-screen flex items-center justify-center text-violet-300 text-sm">
            Loading 3D scene…
          </div>
        }
      >
        <Scene3D />
      </Suspense>
      {!introDone && <VideoIntro onDone={() => setIntroDone(true)} />}
    </div>
  );
}

export default App;
