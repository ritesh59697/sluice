import { CheckCircle2, Network, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { LinkView } from "../api";
import { LinkCard } from "../LinkCard";
import { PaneHead } from "../Pane";
import { type ScenarioLink, chainParties, network, nodeOf, partyHint, scenario, site, tokenNumber } from "../site";

const DAY_MS = 24 * 60 * 60 * 1000;
type Accepted = Record<string, string>; // milestone -> acceptedAt

/** Links in cascade order: the root link first, then each link after its upstream. */
function cascadeOrder(links: ScenarioLink[]): ScenarioLink[] {
  const out: ScenarioLink[] = [];
  let next = links.filter((l) => !("upstream" in l) || !l.upstream);
  while (next.length) {
    out.push(...next);
    next = links.filter((l) => "upstream" in l && next.some((n) => n.milestone === l.upstream));
  }
  return out;
}

function toView(l: ScenarioLink, role: "payer" | "payee", accepted: Accepted): LinkView {
  const at = accepted[l.milestone];
  return {
    contractId: l.milestone,
    milestone: l.milestone,
    description: l.description,
    amount: l.amount,
    currency: scenario.currency,
    termDays: l.termDays,
    role,
    counterparty: partyHint(role === "payer" ? l.payee : l.payer),
    upstreamMilestone: "upstream" in l ? (l.upstream ?? null) : null,
    status: at ? "accepted" : "signed",
    acceptedAt: at,
    dueAt: at ? new Date(new Date(at).getTime() + l.termDays * DAY_MS).toISOString() : undefined,
  };
}

/**
 * The hero visual: the real demo screen's cards, fed from data/demo-scenario.json, with the
 * back-to-back cascade played client side. Clicking Accept replays what the ledger does.
 */
export function HeroMock() {
  const order = cascadeOrder(scenario.links);
  const root = order[0];
  const [accepted, setAccepted] = useState<Accepted>({});
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  const run = useCallback(() => {
    clear();
    setAccepted({});
    const step = tokenNumber("--mock-step-ms");
    order.forEach((l, i) => {
      timers.current.push(
        window.setTimeout(() => setAccepted((a) => ({ ...a, [l.milestone]: new Date().toISOString() })), step * (i + 1)),
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Play once on load, unless the viewer prefers reduced motion (then show the end state).
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const now = new Date().toISOString();
      setAccepted(Object.fromEntries(order.map((l) => [l.milestone, now])));
    } else {
      timers.current.push(window.setTimeout(run, tokenNumber("--mock-step-ms") * 2));
    }
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const done = order.every((l) => accepted[l.milestone]);
  const last = order[order.length - 1];

  return (
    <div className="mock" aria-label="The Sluice demo screen, playing the cascade with the demo scenario">
      <div className="mock-window">
        <div className="mock-bar">
          <span className="mock-dots" aria-hidden>
            <span />
            <span />
            <span />
          </span>
          <span className="mock-url">localhost{site.appPath}</span>
          <span className="chip chip-neutral mock-nodes">
            <Network aria-hidden />
            {network.nodes.length} Canton nodes
          </span>
          <button type="button" className="btn btn-ghost btn-small mock-replay" onClick={run}>
            <RotateCcw aria-hidden />
            Replay
          </button>
        </div>
        <div className="mock-panes">
          {chainParties.map((p) => {
            const incoming = scenario.links.filter((l) => l.payee === p.key);
            const outgoing = scenario.links.filter((l) => l.payer === p.key);
            return (
              <div className="pane mock-pane" key={p.key}>
                <PaneHead name={p.hint} role={p.label} node={nodeOf(p.key)} />
                {incoming.length > 0 && (
                  <section className="pane-section">
                    <h3 className="label">Gets paid by</h3>
                    {incoming.map((l) => (
                      <LinkCard key={l.milestone} link={toView(l, "payee", accepted)} />
                    ))}
                  </section>
                )}
                {outgoing.length > 0 && (
                  <section className="pane-section">
                    <h3 className="label">Pays</h3>
                    {outgoing.map((l) => (
                      <LinkCard key={l.milestone} link={toView(l, "payer", accepted)}>
                        {root && l.milestone === root.milestone && !accepted[l.milestone] && (
                          <button type="button" className="btn btn-primary btn-block" onClick={run}>
                            Accept {partyHint(l.payee)}'s work
                          </button>
                        )}
                      </LinkCard>
                    ))}
                  </section>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className={`toast${done ? " toast-in" : ""}`} role="status" aria-live="polite">
        {done && last && (
          <>
            <CheckCircle2 aria-hidden />
            <div>
              <p className="toast-title">
                <code>{last.milestone}</code> accepted back to back
              </p>
              <p className="toast-sub">
                {partyHint(last.payee)}'s {last.termDays}-day clock started on node <code>{nodeOf(last.payee)}</code>
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
