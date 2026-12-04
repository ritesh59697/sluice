import { Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type LinkView, daysBetween, money, shortDate } from "./api";
import { tokenNumber } from "./site";

type Tone = "neutral" | "wait" | "ok" | "bad";

export function statusOf(link: Pick<LinkView, "status" | "onTime">): { label: string; tone: Tone } {
  switch (link.status) {
    case "proposed":
      return { label: "Proposed", tone: "neutral" };
    case "signed":
      return { label: "Signed", tone: "neutral" };
    case "accepted":
      return { label: "Accepted", tone: "wait" };
    case "paid":
      return link.onTime === false ? { label: "Paid late", tone: "bad" } : { label: "Paid on time", tone: "ok" };
  }
}

export function Chip({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`chip chip-${tone}`}>{children}</span>;
}

/** One subcontract as one firm sees it. Shared by the demo screen and the landing-page mock. */
export function LinkCard({ link, now, children }: { link: LinkView; now?: Date; children?: React.ReactNode }) {
  // Flash the card when its status changes, so the cascade is visible.
  const prev = useRef(link.status);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (prev.current !== link.status) {
      prev.current = link.status;
      setFlash(true);
      const t = setTimeout(() => setFlash(false), tokenNumber("--flash-ms"));
      return () => clearTimeout(t);
    }
  }, [link.status]);

  const s = statusOf(link);
  return (
    <div className={`link-card status-${link.status}${flash ? " flash" : ""}`}>
      <div className="link-top">
        <span className="counterparty">{link.counterparty}</span>
        <Chip tone={s.tone}>{s.label}</Chip>
      </div>
      <p className="amount">{money(link.amount, link.currency)}</p>
      <p className="link-meta">
        <code className="milestone">{link.milestone}</code>
        <span>
          {link.description} · {link.termDays}-day terms
        </span>
      </p>
      <PayClock link={link} now={now ?? new Date()} />
      {children}
    </div>
  );
}

function PayClock({ link, now }: { link: LinkView; now: Date }) {
  if (!link.acceptedAt || !link.dueAt) return null;
  if (link.status === "paid" && link.paidAt) {
    return (
      <p className={`clock ${link.onTime ? "clock-ok" : "clock-late"}`}>
        <Clock aria-hidden />
        Paid {shortDate(link.paidAt)}, {link.onTime ? "on time" : "late"}
      </p>
    );
  }
  const day = daysBetween(link.acceptedAt, now);
  const pct = Math.min(100, Math.max(0, (day / link.termDays) * 100));
  return (
    <div className="clock">
      <p className="clock-line">
        <Clock aria-hidden />
        <span>
          {link.role === "payer" ? "Pay by" : "Due"} <strong>{shortDate(link.dueAt)}</strong>
        </span>
        <span className="clock-day">
          day {day}/{link.termDays}
        </span>
      </p>
      <div className="clock-bar" role="progressbar" aria-label="Days of the payment term used" aria-valuemin={0} aria-valuemax={link.termDays} aria-valuenow={day}>
        <span style={{ transform: `scaleX(${pct / 100})` }} />
      </div>
    </div>
  );
}
