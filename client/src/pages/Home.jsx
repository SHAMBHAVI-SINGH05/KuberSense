import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../hooks/useAuth';

// Temporary logged-in home page. The scanner replaces it in M6.
export default function Home() {
  const { user, logout } = useAuth();
  const [health, setHealth] = useState(null);

  useEffect(() => {
    api.get('/health').then((res) => setHealth(res.data)).catch(() => setHealth(null));
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="bg-white rounded-xl shadow p-8 max-w-md w-full">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">KubeSense</h1>
            <p className="text-slate-500 mt-1">Signed in as {user.name} ({user.email})</p>
          </div>
          <button onClick={logout} className="text-sm text-slate-600 border rounded-md px-3 py-1 hover:bg-slate-100">
            Log out
          </button>
        </div>
        <ul className="mt-6 text-sm space-y-1">
          <li>API: <span className="font-medium">{health ? health.status : 'unreachable'}</span></li>
          <li>Database: <span className="font-medium">{health ? health.db : '—'}</span></li>
        </ul>
      </div>
    </main>
  );
}
