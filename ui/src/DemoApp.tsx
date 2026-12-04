import { AlertTriangle, ChevronRight, Network, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { type Meta, api } from "./api";
import { Nav } from "./Nav";
import { Pane } from "./Pane";
import { PrivacyPanel } from "./PrivacyPanel";
import { chainParties, site } from "./site";

export function DemoApp() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settingUp, setSettingUp] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setMeta(await api.meta());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setup = async () => {
    setSettingUp(true);
    try {
      await api.setup();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSettingUp(false);
    }
  };

  const newChain = meta?.runId ? (
    <button type="button" className="btn btn-ghost btn-small" onClick={setup} disabled={settingUp}>
      <RotateCcw aria-hidden />
      {settingUp ? "Setting up…" : "New chain"}
    </button>
  ) : undefined;

  return (
    <>
      <Nav links={[]} cta={newChain} />
      <main className="shell">
        <header className="app-head">
          <div>
            <p className="eyebrow">Demo · {site.event}</p>
            <h1 className="app-title">Four firms, each on its own node</h1>
            <p className="app-lede">One client sign-off pays the whole subcontract chain on time. Each firm sees only its own contracts.</p>
          </div>
          {meta && (
            <span className="chip chip-neutral chip-lg">
              <Network aria-hidden />
              {meta.topology === "network" ? `${meta.nodes.length} Canton nodes, one per firm` : "Single Canton sandbox"}
            </span>
          )}
        </header>

        {!meta && !error && <ShellSkeleton />}

        {!meta && error && (
          <section className="state-panel" role="alert">
            <AlertTriangle aria-hidden className="state-icon state-icon-bad" />
            <h2>Can't reach the Sluice API</h2>
            <p className="muted">The screen reads each firm's node through the demo API. Start the network and the API, then retry.</p>
            <pre className="cmd">
              <code>{"cd app\nnpm run network   # own terminal\nnpm run api       # own terminal"}</code>
            </pre>
            <p className="banner-detail">{error}</p>
            <button type="button" className="btn btn-ink" onClick={() => void refresh()}>
              Retry
            </button>
          </section>
        )}

        {meta && error && (
          <div className="banner banner-error" role="alert">
            <AlertTriangle aria-hidden />
            <p>{error}</p>
          </div>
        )}

        {meta && !meta.runId && (
          <section className="state-panel">
            <p className="eyebrow">Step 1 of 1</p>
            <h2>No chain on the network yet</h2>
            <p className="muted">
              Setting up gives each firm a party on its own node, signs the three subcontracts between them, and funds the end client
              with the demo payment token.
            </p>
            <button type="button" className="btn btn-primary btn-cta" onClick={setup} disabled={settingUp}>
              {settingUp ? "Setting up the chain…" : "Set up the demo chain"}
            </button>
          </section>
        )}

        {meta?.runId && (
          <>
            {meta.rules.length > 0 && (
              <section className="rules" aria-label="The rule this tracks">
                {meta.rules.map((r) => (
                  <div className="rule" key={r.headline}>
                    <p className="rule-head">{r.headline}</p>
                    <p className="rule-text">{r.text}</p>
                    <p className="rule-source">{r.source}</p>
                  </div>
                ))}
              </section>
            )}
            <section className="panes" aria-label="Each firm's own view">
              {meta.panes.map((p, i) => (
                <div className="pane-slot" key={`${meta.runId}-${p.key}`}>
                  {i > 0 && (
                    <span className="connector" aria-hidden>
                      <ChevronRight />
                    </span>
                  )}
                  <Pane meta={meta} pane={p} isRoot={i === 0} onChanged={refresh} />
                </div>
              ))}
            </section>
            <PrivacyPanel key={meta.runId} meta={meta} />
          </>
        )}
        <footer className="footnote">
          The rules apply only to suppliers registered (Udyam) as micro or small enterprises; the demo firms are stated as registered.
          Amounts move as a demo token, not real money. Sluice tracks dates; it isn't tax or legal advice.
        </footer>
      </main>
    </>
  );
}

function ShellSkeleton() {
  return (
    <div className="panes" role="status" aria-label="Connecting to the Sluice API">
      {chainParties.map((p) => (
        <div className="pane" key={p.key}>
          <span className="skeleton skeleton-title" />
          <span className="skeleton skeleton-label" />
          <span className="skeleton skeleton-card" />
        </div>
      ))}
    </div>
  );
}
