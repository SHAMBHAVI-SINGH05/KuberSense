import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

// App-wide interface state: the colour theme and the small "Saved" notifications (toasts).
const UiContext = createContext(null);

function startingTheme() {
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function UiProvider({ children }) {
  const [theme, setTheme] = useState(startingTheme);
  const [toasts, setToasts] = useState([]);

  // index.css reads data-theme to decide which set of colours to use.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toast = useCallback((message, kind = 'success') => {
    const id = crypto.randomUUID?.() ?? String(Math.random());
    setToasts((list) => [...list, { id, message, kind }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4000);
  }, []);

  const value = useMemo(() => ({ theme, setTheme, toast }), [theme, toast]);

  return (
    <UiContext.Provider value={value}>
      {children}
      <div role="status" className="no-print fixed bottom-4 right-4 z-50 space-y-2">
        {toasts.map((t) => (
          <p key={t.id} className="card flex items-center gap-2 px-4 py-3 text-sm shadow-lg">
            <span className={`h-2 w-2 rounded-full ${t.kind === 'error' ? 'bg-critical' : 'bg-good'}`} />
            {t.message}
          </p>
        ))}
      </div>
    </UiContext.Provider>
  );
}

export const useUi = () => useContext(UiContext);
