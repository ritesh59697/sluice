// Off-ledger facts the landing page shows. Demo data comes from ../data, never from here.
import network from "../../data/network.json";
import scenario from "../../data/demo-scenario.json";

export const site = {
  name: "Sluice",
  repoUrl: "https://github.com/ritesh59697/sluice",
  event: "HackCanton Season 4",
  track: "RWA & Business Workflows",
  appPath: "/app",
  /** What the build actually uses (README "What's here"). */
  builtOn: ["Canton", "Daml 3.7", "Canton JSON Ledger API v2", "TypeScript", "React", "Vite"],
};

export { network, scenario };

export type Scenario = typeof scenario;
export type ScenarioLink = Scenario["links"][number];

export const partyHint = (key: string) => scenario.parties.find((p) => p.key === key)?.hint ?? key;
export const nodeOf = (key: string) => network.nodes.find((n) => n.hosts.includes(key))?.name ?? key;
/** Firms that appear in the chain, in chain order (payers before payees). */
export const chainParties = scenario.parties.filter((p) => scenario.links.some((l) => l.payer === p.key || l.payee === p.key));

/** Reads a number token (e.g. --flash-ms) from the token block. */
export function tokenNumber(name: string): number {
  const v = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
  if (!Number.isFinite(v)) throw new Error(`Missing numeric token ${name}`);
  return v;
}
