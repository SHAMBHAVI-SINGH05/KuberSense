import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { UiProvider } from '../context/UiContext';
import Login from '../pages/Login';
import Register from '../pages/Register';
import NewScan from '../pages/NewScan';
import ScanReport from '../pages/ScanReport';
import History from '../pages/History';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  createScan: vi.fn(),
  getScan: vi.fn(),
  listScans: vi.fn(),
  deleteScan: vi.fn(),
  generateSummary: vi.fn(),
  explainFinding: vi.fn(),
}));

vi.mock('../hooks/useAuth', () => ({ useAuth: () => mocks.auth() }));
vi.mock('../api/scans', () => ({
  createScan: mocks.createScan,
  getScan: mocks.getScan,
  listScans: mocks.listScans,
  deleteScan: mocks.deleteScan,
  generateSummary: mocks.generateSummary,
  explainFinding: mocks.explainFinding,
}));
vi.mock('../components/YamlEditor', async () => import('../test/YamlEditorMock.jsx'));

function LocationText() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

function renderPage(element, path = '/', routePath = '*') {
  return render(
    <UiProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route path={routePath} element={element} /></Routes>
        <LocationText />
      </MemoryRouter>
    </UiProvider>,
  );
}

function apiError(message, details) {
  return { response: { data: { error: { message, details } } } };
}

const goodScan = {
  id: 'scan-1',
  title: 'Payments production',
  createdAt: '2026-12-12T10:00:00.000Z',
  yaml: 'kind: Deployment\nmetadata:\n  name: payments',
  resources: [{ kind: 'Deployment', name: 'payments' }],
  unsupported: [],
  warnings: [],
  maskedSecretCount: 0,
  disabledRules: [],
  findings: [
    {
      id: 'f-high', ruleId: 'SEC-002', category: 'Security', severity: 'High',
      title: 'Privileged container', description: 'Container is privileged.', impact: 'It can affect the host.',
      recommendation: 'Disable privileged mode.', yamlPath: 'spec.containers[0].securityContext.privileged',
      resourceKind: 'Deployment', resourceName: 'payments', line: 12, autoFixAvailable: false,
    },
    {
      id: 'f-medium', ruleId: 'REL-001', category: 'Reliability', severity: 'Medium',
      title: 'Only one replica', description: 'Only one replica is configured.', impact: 'There is no replica for failover.',
      recommendation: 'Use at least two replicas.', yamlPath: 'spec.replicas',
      resourceKind: 'Deployment', resourceName: 'payments', line: 5, autoFixAvailable: true,
    },
  ],
  scores: { overall: 72, security: 70, reliability: 65, cost: 90 },
  severityCounts: { Critical: 0, High: 1, Medium: 1, Low: 0 },
  gate: { passed: false, checks: [{ name: 'Minimum score', detail: 'Need 80', passed: false }] },
  cost: {
    monthlyCost: 12.4, currency: 'USD', totalCpuCores: 1, totalMemoryGiB: 2,
    incomplete: false, missingRequests: [], breakdown: [],
    assumptions: { cpuPerCoreHour: 0.03, memoryPerGiBHour: 0.004, hoursPerMonth: 730 },
  },
  ai: {},
};

const historyResponse = {
  scans: [{
    id: 'scan-1', title: 'Payments production', createdAt: '2026-12-12T10:00:00.000Z',
    scores: { overall: 72 }, severityCounts: { Critical: 0, High: 1, Medium: 1, Low: 0 },
    gate: { passed: false }, cost: { monthlyCost: 12.4, currency: 'USD' },
  }],
  page: 1, totalPages: 1, total: 1,
};

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('authentication forms', () => {
  it('submits login credentials and returns to the requested page', async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValue({ id: 'user-1' });
    mocks.auth.mockReturnValue({ user: null, login, register: vi.fn() });
    renderPage(<Login />, '/login');

    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct-horse-9');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() => expect(login).toHaveBeenCalledWith('asha@example.com', 'correct-horse-9'));
    expect(screen.getByTestId('location')).toHaveTextContent('/');
  });

  it('shows server login errors instead of navigating', async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockRejectedValue(apiError('Invalid email or password'));
    mocks.auth.mockReturnValue({ user: null, login, register: vi.fn() });
    renderPage(<Login />, '/login');
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
  });

  it('submits registration fields and enters the application', async () => {
    const user = userEvent.setup();
    const register = vi.fn().mockResolvedValue({ id: 'user-2' });
    mocks.auth.mockReturnValue({ user: null, login: vi.fn(), register });
    renderPage(<Register />, '/register');
    await user.type(screen.getByLabelText('Name'), 'Asha Rao');
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password (min 8 characters)'), 'correct-horse-9');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(register).toHaveBeenCalledWith({
      name: 'Asha Rao', email: 'asha@example.com', password: 'correct-horse-9',
    }));
    expect(screen.getByTestId('location')).toHaveTextContent('/');
  });
});

describe('new scan workflow', () => {
  it('loads a sample into the YAML editor, submits it, and opens its report', async () => {
    const user = userEvent.setup();
    mocks.createScan.mockResolvedValue({ id: 'created-scan' });
    renderPage(<NewScan />, '/scans/new');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Load an example' }), '0');

    const editor = screen.getByRole('textbox', { name: 'YAML editor' });
    expect(editor.value).toContain('kind: Deployment');
    await user.click(screen.getByRole('button', { name: 'Scan YAML' }));

    await waitFor(() => expect(mocks.createScan).toHaveBeenCalledWith(expect.objectContaining({
      yaml: expect.stringContaining('kind: Deployment'), source: 'paste',
    })));
    expect(screen.getByTestId('location')).toHaveTextContent('/scans/created-scan');
  });

  it('reads an uploaded YAML file and sends upload metadata on scan', async () => {
    const user = userEvent.setup();
    const yamlText = 'apiVersion: v1\nkind: Pod\nmetadata:\n  name: uploaded';
    mocks.createScan.mockResolvedValue({ id: 'uploaded-scan' });
    renderPage(<NewScan />, '/scans/new');
    const file = new File([yamlText], 'uploaded.yaml', { type: 'text/yaml' });
    Object.defineProperty(file, 'text', { value: async () => yamlText });
    await user.upload(document.querySelector('input[type="file"]'), file);

    expect(await screen.findByText(/Loaded from file: uploaded\.yaml/)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'YAML editor' })).toHaveValue(yamlText);
    await user.click(screen.getByRole('button', { name: 'Scan YAML' }));
    await waitFor(() => expect(mocks.createScan).toHaveBeenCalledWith({
      yaml: yamlText, title: 'uploaded.yaml', source: 'upload', fileName: 'uploaded.yaml',
    }));
  });

  it('rejects a non-YAML upload and displays API validation details', async () => {
    const user = userEvent.setup();
    renderPage(<NewScan />, '/scans/new');
    const badFile = new File(['not yaml'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(document.querySelector('input[type="file"]'), { target: { files: [badFile] } });
    expect(await screen.findByText('Please choose a .yaml or .yml file.')).toBeInTheDocument();
    expect(mocks.createScan).not.toHaveBeenCalled();

    const editor = screen.getByRole('textbox', { name: 'YAML editor' });
    await user.type(editor, 'kind: Pod');
    mocks.createScan.mockRejectedValue(apiError('Invalid YAML', [{ line: 3, col: 2, message: 'Unexpected indentation' }]));
    await user.click(screen.getByRole('button', { name: 'Scan YAML' }));
    expect(await screen.findByText('Invalid YAML')).toBeInTheDocument();
    expect(screen.getByText('Unexpected indentation')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Line 3:2' })).toBeInTheDocument();
  });
});

describe('scan report and history', () => {
  it('renders health scores and filters findings by severity', async () => {
    const user = userEvent.setup();
    mocks.getScan.mockResolvedValue(goodScan);
    renderPage(<ScanReport />, '/scans/scan-1', '/scans/:id');

    expect(await screen.findByRole('img', { name: 'Score 72 out of 100, Fair' })).toBeInTheDocument();
    expect(screen.getByText('Security', { selector: 'span' }).parentElement).toHaveTextContent('70');
    expect(screen.getByText('Reliability', { selector: 'span' }).parentElement).toHaveTextContent('65');
    expect(screen.getByText('Estimated $12.40 / month')).toBeInTheDocument();
    expect(screen.getByText('Privileged container')).toBeInTheDocument();
    expect(screen.getByText('Only one replica')).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Severity' }), 'High');
    expect(screen.getByText('Privileged container')).toBeInTheDocument();
    expect(screen.queryByText('Only one replica')).not.toBeInTheDocument();
    expect(screen.getByText('Findings (1 of 2)')).toBeInTheDocument();
  });

  it('shows API errors and retries loading a report', async () => {
    const user = userEvent.setup();
    mocks.getScan.mockRejectedValueOnce(apiError('Scan could not be loaded'))
      .mockResolvedValueOnce(goodScan);
    renderPage(<ScanReport />, '/scans/scan-1', '/scans/:id');
    expect(await screen.findByRole('alert')).toHaveTextContent('Scan could not be loaded');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Payments production')).toBeInTheDocument();
    expect(mocks.getScan).toHaveBeenCalledTimes(2);
  });

  it('renders scan history and sends search and severity filters to the API', async () => {
    const user = userEvent.setup();
    mocks.listScans.mockResolvedValue(historyResponse);
    renderPage(<History />, '/history');

    expect(await screen.findByRole('link', { name: 'Payments production' })).toHaveAttribute('href', '/scans/scan-1');
    expect(screen.getByText('72')).toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Severity' }), 'High');
    await waitFor(() => expect(mocks.listScans).toHaveBeenLastCalledWith(expect.objectContaining({ severity: 'High' })));

    await user.type(screen.getByRole('textbox', { name: 'Search by title' }), 'payments');
    await waitFor(() => expect(mocks.listScans).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'payments', severity: 'High' })), { timeout: 1500 });
  });
});
