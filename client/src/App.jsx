import { lazy } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import { Empty } from './components/ui';
import Login from './pages/Login';
import Register from './pages/Register';

// lazy(): each page's code is downloaded only when that page is first opened,
// so the login page doesn't have to load the code editor and the charts.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Workloads = lazy(() => import('./pages/Workloads'));
const NewScan = lazy(() => import('./pages/NewScan'));
const ScanReport = lazy(() => import('./pages/ScanReport'));
const FixStudio = lazy(() => import('./pages/FixStudio'));
const History = lazy(() => import('./pages/History'));
const Compare = lazy(() => import('./pages/Compare'));
const CostPlanner = lazy(() => import('./pages/CostPlanner'));
const Policies = lazy(() => import('./pages/Policies'));
const RulesLibrary = lazy(() => import('./pages/RulesLibrary'));
const Settings = lazy(() => import('./pages/Settings'));

function NotFound() {
  return (
    <Empty title="Page not found">
      <p>Check the address, or go back to the start.</p>
      <Link to="/dashboard" className="btn mt-5">Open dashboard</Link>
    </Empty>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Public pages */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Everything inside here requires login and shares the sidebar */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/workloads" element={<Workloads />} />
          <Route path="/scans/new" element={<NewScan />} />
          <Route path="/scans/:id" element={<ScanReport />} />
          <Route path="/scans/:id/fix" element={<FixStudio />} />
          <Route path="/history" element={<History />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/cost-planner" element={<CostPlanner />} />
          <Route path="/policies" element={<Policies />} />
          <Route path="/rules" element={<RulesLibrary />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
