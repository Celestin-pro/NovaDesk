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
  RefreshCw,
  ServerCog,
  Thermometer,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

const navigation = [
  { id: "overview", label: "Vue", icon: Gauge },
  { id: "services", label: "Services", icon: ServerCog },
  { id: "processes", label: "Processus", icon: ListTree },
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");

    try {
      const [systemData, processData, serviceData] = await Promise.all([
        fetchJson("/api/system"),
        fetchJson("/api/processes?limit=8"),
        fetchJson("/api/services?limit=12"),
      ]);

      setSystem(systemData);
      setProcesses(processData);
      setServices(serviceData);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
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
