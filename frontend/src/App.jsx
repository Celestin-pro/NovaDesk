import { useEffect, useState } from "react";
import {
  Activity,
  Clock3,
  Cpu,
  Gauge,
  HardDrive,
  ListTree,
  MemoryStick,
  Monitor,
  Play,
  RefreshCw,
  Rocket,
  ServerCog,
  ShieldAlert,
  Terminal,
  Thermometer,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

const navigation = [
  { id: "overview", label: "Vue", icon: Gauge },
  { id: "services", label: "Services", icon: ServerCog },
  { id: "processes", label: "Processus", icon: ListTree },
  { id: "deployments", label: "Deploiements", icon: Rocket },
  { id: "terminal", label: "Terminal", icon: Terminal },
];

function formatBytes(value) {
  if (!Number.isFinite(value)) {
    return "-";
  }

  const units = ["o", "Ko", "Mo", "Go", "To"];
  let size = value;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  return `${size.toFixed(size >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) {
    return "-";
  }

  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) {
    return `${days}j ${hours}h`;
  }

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  return `${minutes}m`;
}

async function fetchJson(path) {
  const response = await fetch(`${API_BASE}${path}`);

  if (!response.ok) {
    throw new Error(`${path} returned ${response.status}`);
  }

  return response.json();
}

async function postJson(path, body = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`${path} returned ${response.status}`);
  }

  return response.json();
}

function Metric({ icon: Icon, label, value, detail, tone = "neutral" }) {
  return (
    <article className={`metric metric--${tone}`}>
      <div className="metric__icon" aria-hidden="true">
        <Icon size={20} strokeWidth={2.2} />
      </div>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <span>{detail}</span>
      </div>
    </article>
  );
}

function StatusPill({ loading, error }) {
  const label = error ? "API hors ligne" : loading ? "Synchronisation" : "API active";

  return (
    <span className={`status-pill ${error ? "is-error" : ""}`}>
      <span aria-hidden="true" />
      {label}
    </span>
  );
}

export default function App() {
  const [activeView, setActiveView] = useState("overview");
  const [system, setSystem] = useState(null);
  const [processes, setProcesses] = useState([]);
  const [services, setServices] = useState({ available: false, services: [] });
  const [deployments, setDeployments] = useState({ enabled: false, deployments: [] });
  const [terminalStatus, setTerminalStatus] = useState({ enabled: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [command, setCommand] = useState("pwd && ls -la");
  const [commandCwd, setCommandCwd] = useState("");
  const [commandTimeout, setCommandTimeout] = useState(10);
  const [allowDangerous, setAllowDangerous] = useState(false);
  const [commandRunning, setCommandRunning] = useState(false);
  const [commandResult, setCommandResult] = useState(null);
  const [deploymentRunning, setDeploymentRunning] = useState("");
  const [deploymentResult, setDeploymentResult] = useState(null);

  async function loadDashboard() {
    setLoading(true);
    setError("");

    try {
      const [systemData, processData, serviceData, terminalData, deploymentData] =
        await Promise.all([
          fetchJson("/api/system"),
          fetchJson("/api/processes?limit=8"),
          fetchJson("/api/services?limit=12"),
          fetchJson("/api/terminal/status"),
          fetchJson("/api/deployments"),
        ]);

      setSystem(systemData);
      setProcesses(processData);
      setServices(serviceData);
      setTerminalStatus(terminalData);
      setDeployments(deploymentData);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function runCommand(event) {
    event.preventDefault();
    setCommandRunning(true);
    setCommandResult(null);

    try {
      const result = await postJson("/api/terminal/execute", {
        command,
        cwd: commandCwd || null,
        timeout: Number(commandTimeout),
        allowDangerous,
      });
      setCommandResult(result);
    } catch (requestError) {
      setCommandResult({
        ok: false,
        message: requestError.message,
        stdout: "",
        stderr: "",
      });
    } finally {
      setCommandRunning(false);
    }
  }

  async function runDeployment(deploymentId) {
    setDeploymentRunning(deploymentId);
    setDeploymentResult(null);

    try {
      const result = await postJson(`/api/deployments/${deploymentId}/run`);
      setDeploymentResult(result);
    } catch (requestError) {
      setDeploymentResult({
        ok: false,
        message: requestError.message,
        results: [],
      });
    } finally {
      setDeploymentRunning("");
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const metrics = [
    {
      icon: Cpu,
      label: "CPU",
      value: system ? `${system.cpu.percent}%` : "-",
      detail: system ? `${system.cpu.cores} coeurs / ${system.cpu.threads} threads` : "-",
      tone: "red",
    },
    {
      icon: MemoryStick,
      label: "Memoire",
      value: system ? `${system.memory.percent}%` : "-",
      detail: system ? `${formatBytes(system.memory.used)} utilises` : "-",
      tone: "green",
    },
    {
      icon: HardDrive,
      label: "Disque",
      value: system ? `${system.disk.percent}%` : "-",
      detail: system ? `${formatBytes(system.disk.free)} libres` : "-",
      tone: "amber",
    },
    {
      icon: Clock3,
      label: "Uptime",
      value: system ? formatDuration(system.uptimeSeconds) : "-",
      detail: system ? `Kernel ${system.kernel}` : "-",
      tone: "steel",
    },
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <Monitor size={28} strokeWidth={2.2} />
          <div>
            <strong>InterfaceLinux</strong>
            <span>Debian control</span>
          </div>
        </div>

        <nav className="nav" aria-label="Navigation principale">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={activeView === item.id ? "is-active" : ""}
                type="button"
                onClick={() => setActiveView(item.id)}
                title={item.label}
              >
                <Icon size={18} strokeWidth={2.2} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Poste local</p>
            <h1>{system?.hostname ?? "Debian"}</h1>
          </div>
          <div className="topbar__actions">
            <StatusPill loading={loading} error={error} />
            <button
              className="icon-button"
              type="button"
              onClick={loadDashboard}
              title="Rafraichir"
              aria-label="Rafraichir"
            >
              <RefreshCw size={18} strokeWidth={2.2} />
            </button>
          </div>
        </header>

        {error ? <p className="error-line">{error}</p> : null}

        <section className="metrics-grid" aria-label="Indicateurs systeme">
          {metrics.map((metric) => (
            <Metric key={metric.label} {...metric} />
          ))}
        </section>

        <section className={`view-grid view-grid--${activeView}`}>
          {activeView === "deployments" && (
            <>
              <article className="panel panel--wide">
                <div className="panel__heading">
                  <div>
                    <p className="eyebrow">Livraison</p>
                    <h2>Deploiements</h2>
                  </div>
                  <span>{deployments.enabled ? "Actif" : "Verrouille"}</span>
                </div>

                {!deployments.enabled ? (
                  <p className="warning-line">
                    Activer avec INTERFACELINUX_ENABLE_DEPLOY=1 au demarrage du backend.
                  </p>
                ) : null}

                <div className="deployment-list">
                  {deployments.deployments.length > 0 ? (
                    deployments.deployments.map((deployment) => (
                      <div className="deployment-row" key={deployment.id}>
                        <div>
                          <strong>{deployment.name}</strong>
                          <span>{deployment.id}</span>
                          <p>{deployment.description || "Pipeline local"}</p>
                        </div>
                        <div className="deployment-row__meta">
                          <span>{deployment.commands.length} commandes</span>
                          <code>{deployment.workdir}</code>
                        </div>
                        <button
                          className="primary-button"
                          type="button"
                          disabled={!deployments.enabled || deploymentRunning === deployment.id}
                          onClick={() => runDeployment(deployment.id)}
                        >
                          <Play size={17} strokeWidth={2.2} />
                          {deploymentRunning === deployment.id ? "En cours" : "Deployer"}
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="empty">Aucun manifest trouve</p>
                  )}
                </div>
              </article>

              {deploymentResult ? (
                <article className="panel panel--wide">
                  <div className="panel__heading">
                    <div>
                      <p className="eyebrow">Resultat</p>
                      <h2>{deploymentResult.ok ? "Deploiement termine" : "Deploiement arrete"}</h2>
                    </div>
                    <span>{deploymentResult.message}</span>
                  </div>
                  <div className="command-stack">
                    {deploymentResult.results?.map((result, index) => (
                      <pre className="terminal-output" key={`${result.command}-${index}`}>
{`$ ${result.command}
exit ${result.exitCode ?? "-"} in ${result.durationMs ?? 0}ms

${result.stdout || ""}
${result.stderr || ""}`}
                      </pre>
                    ))}
                  </div>
                </article>
              ) : null}
            </>
          )}

          {activeView === "terminal" && (
            <>
              <article className="panel panel--wide">
                <div className="panel__heading">
                  <div>
                    <p className="eyebrow">Shell</p>
                    <h2>Terminal</h2>
                  </div>
                  <span>{terminalStatus.enabled ? "Actif" : "Verrouille"}</span>
                </div>

                {!terminalStatus.enabled ? (
                  <p className="warning-line">
                    Activer avec INTERFACELINUX_ENABLE_TERMINAL=1 au demarrage du backend.
                  </p>
                ) : null}

                <form className="terminal-form" onSubmit={runCommand}>
                  <label>
                    Commande
                    <textarea
                      value={command}
                      onChange={(event) => setCommand(event.target.value)}
                      spellCheck="false"
                    />
                  </label>

                  <div className="form-grid">
                    <label>
                      Repertoire
                      <input
                        value={commandCwd}
                        onChange={(event) => setCommandCwd(event.target.value)}
                        placeholder={terminalStatus.workdirRoot || "/home/user"}
                      />
                    </label>
                    <label>
                      Timeout
                      <input
                        max={terminalStatus.maxTimeout || 120}
                        min="1"
                        type="number"
                        value={commandTimeout}
                        onChange={(event) => setCommandTimeout(event.target.value)}
                      />
                    </label>
                  </div>

                  <label className="checkbox-line">
                    <input
                      checked={allowDangerous}
                      onChange={(event) => setAllowDangerous(event.target.checked)}
                      type="checkbox"
                    />
                    Autoriser les commandes bloquees
                  </label>

                  <button
                    className="primary-button"
                    disabled={!terminalStatus.enabled || !command.trim() || commandRunning}
                    type="submit"
                  >
                    <Terminal size={17} strokeWidth={2.2} />
                    {commandRunning ? "Execution" : "Executer"}
                  </button>
                </form>
              </article>

              {commandResult ? (
                <article className="panel panel--wide">
                  <div className="panel__heading">
                    <div>
                      <p className="eyebrow">Sortie</p>
                      <h2>{commandResult.ok ? "Commande terminee" : "Commande refusee"}</h2>
                    </div>
                    <span>{commandResult.exitCode ?? commandResult.message}</span>
                  </div>
                  <pre className="terminal-output">
{`$ ${commandResult.command || command}
${commandResult.message || ""}

${commandResult.stdout || ""}
${commandResult.stderr || ""}`}
                  </pre>
                </article>
              ) : null}

              <article className="panel panel--wide">
                <div className="panel__heading">
                  <div>
                    <p className="eyebrow">Garde-fous</p>
                    <h2>Execution locale</h2>
                  </div>
                  <ShieldAlert size={20} strokeWidth={2.2} />
                </div>
                <dl className="details">
                  <div>
                    <dt>Racine</dt>
                    <dd>{terminalStatus.workdirRoot || "-"}</dd>
                  </div>
                  <div>
                    <dt>Timeout max</dt>
                    <dd>{terminalStatus.maxTimeout || "-"}s</dd>
                  </div>
                  <div>
                    <dt>Dossiers externes</dt>
                    <dd>{terminalStatus.allowAnyWorkdir ? "Autorises" : "Bloques"}</dd>
                  </div>
                </dl>
              </article>
            </>
          )}

          {(activeView === "overview" || activeView === "services") && (
            <article className="panel panel--wide">
              <div className="panel__heading">
                <div>
                  <p className="eyebrow">systemd</p>
                  <h2>Services actifs</h2>
                </div>
                <span>{services.available ? `${services.services.length} visibles` : "Indisponible"}</span>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Unite</th>
                      <th>Etat</th>
                      <th>Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {services.services.length > 0 ? (
                      services.services.map((service) => (
                        <tr key={service.unit}>
                          <td>{service.unit}</td>
                          <td>
                            <span className="state-dot">{service.state}</span>
                          </td>
                          <td>{service.description || "-"}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="3">{services.message || "Aucun service affiche"}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>
          )}

          {(activeView === "overview" || activeView === "processes") && (
            <article className="panel">
              <div className="panel__heading">
                <div>
                  <p className="eyebrow">Charge</p>
                  <h2>Processus</h2>
                </div>
                <Activity size={20} strokeWidth={2.2} />
              </div>

              <div className="process-list">
                {processes.length > 0 ? (
                  processes.map((process) => (
                    <div className="process-row" key={`${process.pid}-${process.name}`}>
                      <div>
                        <strong>{process.name}</strong>
                        <span>PID {process.pid} / {process.user}</span>
                      </div>
                      <div className="process-row__stats">
                        <span>{process.cpu}% CPU</span>
                        <span>{process.memory}% RAM</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="empty">Aucun processus affiche</p>
                )}
              </div>
            </article>
          )}

          {activeView === "overview" && (
            <article className="panel">
              <div className="panel__heading">
                <div>
                  <p className="eyebrow">Machine</p>
                  <h2>Identite</h2>
                </div>
                <Thermometer size={20} strokeWidth={2.2} />
              </div>

              <dl className="details">
                <div>
                  <dt>Plateforme</dt>
                  <dd>{system?.platform ?? "-"}</dd>
                </div>
                <div>
                  <dt>Architecture</dt>
                  <dd>{system?.architecture ?? "-"}</dd>
                </div>
                <div>
                  <dt>Python</dt>
                  <dd>{system?.python ?? "-"}</dd>
                </div>
                <div>
                  <dt>Temperature</dt>
                  <dd>
                    {system?.temperature?.available
                      ? `${system.temperature.current} C`
                      : "Non disponible"}
                  </dd>
                </div>
              </dl>
            </article>
          )}
        </section>
      </main>
    </div>
  );
}
