import { Check, Github, Minus, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { type AuditEntry, type Meta, api, dateTime, money, shortId } from "../api";
import { CtaLink, Logo, Nav } from "../Nav";
import { PrivacyPanel } from "../PrivacyPanel";
import { chainParties, network, nodeOf, partyHint, scenario, site } from "../site";
import { HeroMock } from "./HeroMock";

const anchors = [
  { href: "#how", label: "How it works" },
  { href: "#privacy", label: "Privacy" },
  { href: "#proof", label: "Live proof" },
  { href: "#faq", label: "FAQ" },
];

export function Landing() {
  return (
    <>
      <Nav links={anchors} cta={<CtaLink href={site.appPath} size="small">Open the demo</CtaLink>} />
      <main>
        <Hero />
        <BuiltOn />
        <Rules />
        <How />
        <Privacy />
        <Proof />
        <Faq />
      </main>
      <Footer />
    </>
  );
}

function Hero() {
  const facts = [
    `${network.nodes.length} Canton nodes, one per firm`,
    `${scenario.statutoryMaxDays}-day cap checked by the ledger`,
    "Privacy checked on every node",
  ];
  return (
    <header className="hero">
      <div className="page hero-copy">
        <p className="eyebrow">
          {site.event} · {site.track}
        </p>
        <h1 className="display">
          <span className="line">Your client signs off.</span>
          <span className="line display-dim">Every tier gets paid on time.</span>
        </h1>
        <p className="lede">
          Sluice turns one client acceptance into back-to-back acceptances down the subcontract chain, each on its own Canton node,
          each starting its own {scenario.statutoryMaxDays}-day payment clock. No firm ever sees another firm's contract.
        </p>
        <div className="cta-row">
          <CtaLink href={site.appPath}>Open the demo</CtaLink>
          <a className="btn btn-ghost btn-lg" href="#how">
            See how it works
          </a>
        </div>
        <ul className="facts">
          {facts.map((f) => (
            <li key={f}>
              <Check aria-hidden />
              {f}
            </li>
          ))}
        </ul>
      </div>
      <div className="page page-wide">
        <HeroMock />
      </div>
    </header>
  );
}

function BuiltOn() {
  return (
    <section className="band" aria-label="Built on">
      <div className="page band-inner">
        <p className="label band-label">Built on</p>
        <ul className="band-list">
          {site.builtOn.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        <p className="band-meta">
          synchronizer <code>{network.synchronizer}</code> · nodes{" "}
          {network.nodes.map((n, i) => (
            <span key={n.name}>
              {i > 0 && ", "}
              <code>{n.name}</code>
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}

function Rules() {
  return (
    <section className="section" aria-labelledby="rules-title">
      <div className="page">
        <div className="section-head">
          <p className="eyebrow">The rule</p>
          <h2 id="rules-title" className="h2">
            The clock runs at every tier.
            <span className="display-dim"> The sign-off rarely gets there.</span>
          </h2>
          <p className="lede">
            IT work flows down chains: a US retailer pays an Indian IT firm, which pays a small agency, which pays a freelancer. Indian law puts a clock on every one of those payments, and no tier will share its contract to keep the others on
            time, because the contract shows its margin.
          </p>
        </div>
        <div className="rule-row">
          {scenario.rules.map((r) => (
            <div className="rule-col" key={r.headline}>
              <p className="rule-big">{r.headline}</p>
              <p className="rule-text">{r.text}</p>
              <p className="rule-source">{r.source}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function How() {
  const [first, ...rest] = scenario.links;
  const steps = [
    {
      title: "Each link is its own contract",
      body: `${scenario.links.length} subcontracts, each a Daml contract signed by its two firms only and stored on their two nodes. The ledger rejects terms over ${scenario.statutoryMaxDays} days.`,
      data: scenario.links.map((l) => l.milestone).join("  ·  "),
    },
    {
      title: "The client accepts the work",
      body: `${partyHint(first?.payer ?? "")} accepts on its own node. That starts ${partyHint(first?.payee ?? "")}'s clock, with its own due date.`,
      data: first ? `${first.milestone}  →  accepted, ${first.termDays}-day clock` : "",
    },
    {
      title: "Back to back, down the chain",
      body: "Each firm's automation accepts its supplier's work on its own node. It passes only the upstream milestone id and time, never the upstream contract.",
      data: rest.map((l) => `${l.milestone} ← ${l.upstream}`).join("  ·  "),
    },
    {
      title: "Each firm pays once it's paid",
      body: "A payer splits off the exact amount, so a payee never sees its balance. Each payment gets a receipt marked on time or late, and each firm can export its own history for its accountant.",
      data: scenario.links.map((l) => money(l.amount, scenario.currency)).join("  →  "),
    },
  ];
  return (
    <section className="section section-split" id="how" aria-labelledby="how-title">
      <div className="page split">
        <div className="split-aside">
          <p className="eyebrow">How it works</p>
          <h2 id="how-title" className="h2">
            One sign-off,
            <span className="display-dim"> the whole chain moves.</span>
          </h2>
          <CtaLink href={site.appPath} tone="ink">
            Run it on the demo
          </CtaLink>
        </div>
        <ol className="steps-list">
          {steps.map((s, i) => (
            <li key={s.title}>
              <span className="step-no">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
                <code className="step-data">{s.data}</code>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Privacy() {
  const nodes = network.nodes.map((n) => n.name);
  return (
    <section className="section" id="privacy" aria-labelledby="privacy-h">
      <div className="page">
        <div className="section-head">
          <p className="eyebrow">Privacy</p>
          <h2 id="privacy-h" className="h2">
            No firm sees
            <span className="display-dim"> anyone else's margin.</span>
          </h2>
          <p className="lede">
            One Canton participant node per firm. Each subcontract lives only on the two nodes of the firms that signed it. Below is the
            design; the live check underneath reads every node to prove it.
          </p>
        </div>
        <div className="table-wrap">
          <table className="matrix">
            <caption className="sr-only">Which node should hold each subcontract</caption>
            <thead>
              <tr>
                <th scope="col">Subcontract</th>
                <th scope="col">Amount</th>
                {nodes.map((n) => (
                  <th scope="col" key={n}>
                    {n}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {scenario.links.map((l) => {
                const holders = [nodeOf(l.payer), nodeOf(l.payee)];
                return (
                  <tr key={l.milestone}>
                    <th scope="row">
                      <code>{l.milestone}</code>
                    </th>
                    <td>{money(l.amount, scenario.currency)}</td>
                    {nodes.map((n) => (
                      <td key={n} className={holders.includes(n) ? "cell-held" : "cell-none"}>
                        {holders.includes(n) ? "holds" : "never receives"}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

type ProofState = { kind: "loading" } | { kind: "down"; error: string } | { kind: "ready"; meta: Meta; audit: AuditEntry[] };

function Proof() {
  const [state, setState] = useState<ProofState>({ kind: "loading" });
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const meta = await api.meta();
        const rootPane = meta.panes[0];
        const audit = meta.runId && rootPane ? await api.audit(rootPane.key) : [];
        if (live) setState({ kind: "ready", meta, audit });
      } catch (e) {
        if (live) setState({ kind: "down", error: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  return (
    <section className="section" id="proof" aria-labelledby="proof-title">
      <div className="page">
        <div className="section-head">
          <p className="eyebrow">Live proof</p>
          <h2 id="proof-title" className="h2">
            Read it off the ledger,
            <span className="display-dim"> not off this page.</span>
          </h2>
          <p className="lede">
            When the local network is running, this section reads it: the latest transactions on {partyHint(chainParties[0]?.key ?? "")}'s
            node, with their ledger ids, and the privacy check across all {network.nodes.length} nodes.
          </p>
        </div>

        {state.kind === "loading" && (
          <div className="skeleton-stack" role="status">
            <span className="sr-only">Reading the local network…</span>
            <span className="skeleton skeleton-card" />
          </div>
        )}

        {state.kind === "down" && (
          <div className="state-panel proof-off">
            <span className="chip chip-neutral">
              <Minus aria-hidden />
              Network not running here
            </span>
            <p className="muted">
              There's no public deployment: every node runs on your machine. Start the network and the API, and this section fills in
              from the ledger.
            </p>
            <pre className="cmd">
              <code>{"cd app && npm install && cp .env.example .env\nnpm run network   # own terminal\nnpm run api       # own terminal\ncd ../ui && npm install && npm run dev"}</code>
            </pre>
            <a className="btn btn-ghost" href={`${site.repoUrl}#run-it`} target="_blank" rel="noreferrer">
              <Github aria-hidden />
              Full steps in the README
            </a>
          </div>
        )}

        {state.kind === "ready" && !state.meta.runId && (
          <div className="state-panel">
            <span className="chip chip-wait">Network up, no chain yet</span>
            <p className="muted">{state.meta.nodes.length} nodes are running. Set up the demo chain to see transactions here.</p>
            <CtaLink href={site.appPath}>Set it up in the demo</CtaLink>
          </div>
        )}

        {state.kind === "ready" && state.meta.runId && (
          <div className="proof-grid">
            <div className="proof-tx">
              <div className="proof-tx-head">
                <p className="label">Latest on node {state.meta.panes[0]?.node}</p>
                <span className="chip chip-ok">
                  <ShieldCheck aria-hidden />
                  live
                </span>
              </div>
              {state.audit.length === 0 ? (
                <p className="empty-line">No transactions yet</p>
              ) : (
                <ol className="tx-list">
                  {[...state.audit]
                    .reverse()
                    .slice(0, scenario.links.length + 1)
                    .map((e) => (
                      <li key={`${e.updateId}-${e.kind}`}>
                        <span className={`chip ${e.kind === "paid" ? "chip-ok" : e.kind === "accepted" ? "chip-wait" : "chip-neutral"}`}>{e.kind}</span>
                        <code className="tx-ms">{e.milestone}</code>
                        <code className="tx-id" title={e.updateId}>
                          {shortId(e.updateId)}
                        </code>
                        <span className="tx-at">{dateTime(e.effectiveAt)}</span>
                      </li>
                    ))}
                </ol>
              )}
            </div>
            <PrivacyPanel meta={state.meta} />
          </div>
        )}
      </div>
    </section>
  );
}

function Faq() {
  const items = [
    {
      q: "Is this real money?",
      a: "No. Payments use a demo token. Real firms would settle in INR over bank rails, with Canton holding the acceptances, obligations and proof of payment.",
    },
    {
      q: "What does a payee learn about the contract above it?",
      a: "That its payer's own client accepted, and when: the upstream milestone id and time travel as plain values. Never the upstream contract, its parties, terms or amount.",
    },
    {
      q: "Why Canton and not a shared database?",
      a: "Every firm runs its own node and only receives contracts it is party to. There is no shared database for a bigger firm to read, and the privacy check proves it per node.",
    },
    {
      q: "Can a firm turn the automation off?",
      a: "Yes. Each tier's back-to-back acceptance is a switch on its own pane. Off, it accepts its supplier's work by hand.",
    },
    {
      q: "Who sees token movements?",
      a: "The token's issuer, as a bank would. It never sees a subcontract.",
    },
    {
      q: "What about paying late?",
      a: "The receipt is marked late. The on-screen clock counts real days and the demo doesn't fast-forward time, so late payment is covered by the Daml tests.",
    },
  ];
  return (
    <section className="section" id="faq" aria-labelledby="faq-title">
      <div className="page split">
        <div className="split-aside">
          <p className="eyebrow">FAQ</p>
          <h2 id="faq-title" className="h2">
            Fair
            <span className="display-dim"> questions.</span>
          </h2>
        </div>
        <div className="faq">
          {items.map((it) => (
            <details key={it.q}>
              <summary>{it.q}</summary>
              <p>{it.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="site-foot">
      <div className="page foot-inner">
        <Logo />
        <p className="foot-note">
          Built on Canton for {site.event}. Demo token, not money. Tracks dates; not tax or legal advice. The rules apply to suppliers
          registered (Udyam) as micro or small enterprises.
        </p>
        <a className="btn btn-ghost btn-small" href={site.repoUrl} target="_blank" rel="noreferrer">
          <Github aria-hidden />
          Source
        </a>
      </div>
    </footer>
  );
}
