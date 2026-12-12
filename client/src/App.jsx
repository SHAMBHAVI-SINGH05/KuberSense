import { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import axios from 'axios';

// Temporary home page for M0: proves the frontend can reach the backend
// through the Vite proxy. Replaced by real pages in later milestones.
function Home() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    axios
      .get('/api/health')
      .then((res) => setHealth(res.data))
      .catch(() => setError('Cannot reach the API. Is the server running on port 5000?'));
  }, []); // [] = run once, when the page first appears

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="bg-white rounded-xl shadow p-8 max-w-md w-full">
        <h1 className="text-2xl font-bold text-slate-800">KubeSense</h1>
        <p className="text-slate-500 mt-1">Kubernetes configuration health &amp; cost analyzer</p>

        <div className="mt-6 text-sm">
          {error && <p className="text-red-600">{error}</p>}
          {!error && !health && <p className="text-slate-500">Checking API…</p>}
          {health && (
            <ul className="space-y-1">
              <li>API: <span className="font-medium text-green-700">{health.status}</span></li>
              <li>Database: <span className="font-medium">{health.db}</span></li>
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
    </Routes>
  );
}
