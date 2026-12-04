import { AlertTriangle, CircleDashed, HardDrive, Wallet } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { type Meta, type PaneView, api, money } from "./api";
import { History } from "./History";
import { LinkCard } from "./LinkCard";

type PaneMeta = Meta["panes"][number];

export function PaneHead({ name, role, node }: { name: string; role: string; node: string }) {
  return (
    <header className="pane-head">
      <div className="pane-title">
        <h2 className="pane-name">{name}</h2>
        <span className="node-tag" title={`Reads only node ${node}`}>
          <HardDrive aria-hidden />
          {node}
        </span>
      </div>
      <p className="pane-role">{role}</p>
    </header>
  );
}

export function Pane({ meta, pane, isRoot, onChanged }: { meta: Meta; pane: PaneMeta; isRoot: boolean; onChanged: () => void }) {
  const [view, setView] = useState<PaneView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setView(await api.view(pane.key));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [pane.key]);

  useEffect(() => {
    void load();
    const t = setInterval(load, meta.pollMs);
    return () => clearInterval(t);
  }, [load, meta.pollMs]);

  const act = async (label: string, fn: () => Promise<unknown>) => {
    setActing(label);
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setActing(null);
    }
  };

  const incoming = view?.links.filter((l) => l.role === "payee") ?? [];
  const held = (currency: string) => (view?.cash ?? []).filter((c) => c.currency === currency).reduce((n, c) => n + Number(c.amount), 0);
  const outgoing = view?.links.filter((l) => l.role === "payer") ?? [];

  return (
    <article className="pane" aria-label={`${pane.hint}'s view`} aria-busy={!view && !error}>
      <PaneHead name={pane.hint} role={pane.label} node={pane.node} />

      {!view && !error && <PaneSkeleton node={pane.node} />}

      {incoming.length > 0 && (
        <Section title="Gets paid by">
          {incoming.map((l) => (
            <LinkCard key={l.milestone} link={l} />
          ))}
        </Section>
      )}

      {outgoing.length > 0 && (
        <Section title="Pays">
          {outgoing.map((l) => (
            <LinkCard key={l.milestone} link={l}>
              {isRoot && l.status === "signed" && (
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  disabled={acting !== null}
                  onClick={() => act("accept", () => api.accept(pane.key, l.milestone).then(onChanged))}
                >
                  {acting === "accept" ? "Accepting…" : `Accept ${l.counterparty}'s work`}
                </button>
              )}
              {!isRoot && l.status === "signed" && (
                <p className="hint">
                  <CircleDashed aria-hidden />
                  Waits for <code>{l.upstreamMilestone}</code> to be accepted upstream
                </p>
              )}
              {l.status === "accepted" && held(l.currency) < Number(l.amount) && (
                <p className="hint">
                  <CircleDashed aria-hidden />
                  Waiting to be paid upstream before paying {l.counterparty}
                </p>
              )}
              {l.status === "accepted" && held(l.currency) >= Number(l.amount) && (
                <button
                  type="button"
                  className="btn btn-ink btn-block"
                  disabled={acting !== null}
                  onClick={() => act("pay", () => api.pay(pane.key))}
                >
                  {acting === "pay" ? "Paying…" : `Pay ${money(l.amount, l.currency)}`}
                </button>
              )}
            </LinkCard>
          ))}
          {pane.automation !== null && <AutomationSwitch pane={pane} onChanged={onChanged} />}
        </Section>
      )}

      {view && (
        <Section title="Holds">
          {view.cash.length === 0 ? (
            <p className="empty-line">No payment token yet</p>
          ) : (
            view.cash.map((c, i) => (
              <p className="holding" key={i}>
                <Wallet aria-hidden />
                <span className="amount-sm">{money(c.amount, c.currency)}</span>
              </p>
            ))
          )}
        </Section>
      )}

      {view && <History paneKey={pane.key} name={pane.hint} node={pane.node} version={view.links.map((l) => `${l.milestone}:${l.status}`).join("|")} />}

      {error && (
        <div className="banner banner-error" role="alert">
          <AlertTriangle aria-hidden />
          <div>
            <p>Problem on node {pane.node}</p>
            <p className="banner-detail">{error}</p>
          </div>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => void load()}>
            Retry
          </button>
        </div>
      )}
    </article>
  );
}

function PaneSkeleton({ node }: { node: string }) {
  return (
    <div className="skeleton-stack" role="status">
      <span className="sr-only">Loading from {node}…</span>
      <span className="skeleton skeleton-label" />
      <span className="skeleton skeleton-card" />
      <span className="skeleton skeleton-label" />
      <span className="skeleton skeleton-line" />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="pane-section">
      <h3 className="label">{title}</h3>
      {children}
    </section>
  );
}

function AutomationSwitch({ pane, onChanged }: { pane: PaneMeta; onChanged: () => void }) {
  const [on, setOn] = useState(Boolean(pane.automation));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toggle = async () => {
    setSaving(true);
    try {
      setOn((await api.automation(pane.key, !on)).on);
      setError(null);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="switch-wrap">
      <div className="switch-row">
        <button type="button" role="switch" aria-checked={on} className="switch" onClick={toggle} disabled={saving} id={`auto-${pane.key}`}>
          <span className="switch-thumb" />
        </button>
        <label htmlFor={`auto-${pane.key}`}>Accept my supplier's work as soon as my client accepts mine</label>
      </div>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
