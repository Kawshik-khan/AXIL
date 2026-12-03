"use client";

import React from "react";
import { AlertTriangle, ArrowRight, Check } from "lucide-react";
import type { ConnectorGoal } from "@/types/connector";
import styles from "./overview.module.css";

export type StoreGoal = Extract<ConnectorGoal, "SELL_CHAT" | "GET_PAID" | "DELIVER" | "ADS">;

/** One goal's real numbers, worked out by the page from each card's status. */
export interface GoalStat {
  goal: StoreGoal;
  label: string;
  total: number;
  linked: number;
  /** Names of the connected providers, for the tile's note. */
  linkedNames: string[];
  /** Names of the providers that can be connected today (not coming soon), for the setup hints. */
  availableNames: string[];
}

/** A connector whose status says it needs the merchant (reconnect, expiring token, degraded channel). */
export interface AttentionItem {
  providerId: string;
  name: string;
  status: string;
  actionLabel: string;
  onAction: () => void;
}

const GOAL_EMPTY_NOTE: Record<StoreGoal, string> = {
  SELL_CHAT: "No channel connected yet",
  GET_PAID: "No gateway connected yet",
  DELIVER: "No courier connected yet",
  ADS: "No ad account connected yet",
};

function namesNote(names: string[]): string {
  if (names.length <= 2) return names.join(", ");
  return `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
}

/** The lime "Connected" tile and one tile per goal; picking a goal tile filters the cards below. */
export function GoalTiles({
  stats,
  linkedTotal,
  total,
  attention,
  active,
  onPick,
}: {
  stats: GoalStat[];
  linkedTotal: number;
  total: number;
  attention: number;
  active: StoreGoal | null;
  onPick: (goal: StoreGoal | null) => void;
}) {
  const pct = total > 0 ? Math.round((linkedTotal / total) * 100) : 0;
  return (
    <section className={styles.tiles} aria-label="Filter by what a connector is for">
      <button type="button" className={`${styles.tile} ${styles.tileLead}`} aria-pressed={active === null} onClick={() => onPick(null)}>
        <span className={styles.tileLabel}>All connectors</span>
        <span>
          <span className={styles.tileValue}>
            {linkedTotal}
            <span className={styles.tileOf}>/{total}</span>
          </span>
          <span
            className={styles.track}
            role="progressbar"
            aria-label="Connectors connected"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <span className={styles.fill} style={{ width: `${pct}%` }} />
          </span>
          <span className={styles.tileNote}>
            Connected{attention > 0 ? ` · ${attention} need${attention === 1 ? "s" : ""} attention` : ""}
          </span>
        </span>
      </button>
      {stats.map((stat) => (
        <button
          key={stat.goal}
          type="button"
          className={styles.tile}
          aria-pressed={active === stat.goal}
          onClick={() => onPick(active === stat.goal ? null : stat.goal)}
        >
          <span className={styles.tileHead}>
            <span className={styles.tileLabel}>{stat.label}</span>
            {stat.linked > 0 && <span className={styles.tileDot} aria-hidden="true" />}
          </span>
          <span>
            <span className={styles.tileValue}>
              {stat.linked}
              <span className={styles.tileOf}>/{stat.total}</span>
            </span>
            <span className={styles.tileNote}>{stat.linked > 0 ? namesNote(stat.linkedNames) : GOAL_EMPTY_NOTE[stat.goal]}</span>
          </span>
        </button>
      ))}
    </section>
  );
}

/** Connectors that need the merchant now, each with the one action that fixes it. Hidden when nothing needs attention. */
export function AttentionPanel({ items }: { items: AttentionItem[] }) {
  if (items.length === 0) return null;
  return (
    <section className={`${styles.panel} ${styles.attention}`} aria-label="Needs attention">
      <header className={styles.panelHead}>
        <span className={styles.attentionIcon} aria-hidden="true">
          <AlertTriangle size={15} />
        </span>
        <div>
          <h2 className={styles.panelTitle}>Needs attention</h2>
          <p className={styles.panelNote}>Messages, payments or parcels may stop until these are fixed.</p>
        </div>
      </header>
      <ul className={styles.attentionList}>
        {items.map((item) => (
          <li key={item.providerId} className={styles.attentionRow}>
            <span className={styles.attentionText}>
              <strong>{item.name}</strong>
              <span>{item.status}</span>
            </span>
            <button type="button" className={styles.inkSmall} onClick={item.onAction}>
              {item.actionLabel}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The three things a shop needs to take an order end to end. Hidden once every step has a live connection. */
export function SetupSteps({ stats, onPick }: { stats: GoalStat[]; onPick: (goal: StoreGoal) => void }) {
  const statOf = (goal: StoreGoal) => stats.find((s) => s.goal === goal);
  // A step only shows when the catalog has connectors for it
  const steps: Array<{ goal: StoreGoal; title: string }> = [
    { goal: "SELL_CHAT" as const, title: "Connect where you sell" },
    { goal: "GET_PAID" as const, title: "Take payments" },
    { goal: "DELIVER" as const, title: "Ship with a courier" },
  ].filter((step) => statOf(step.goal) !== undefined);
  const linkedOf = (goal: StoreGoal) => statOf(goal)?.linked ?? 0;
  /** The hint names what the catalog really offers for that step. */
  const hintOf = (goal: StoreGoal) => {
    const names = statOf(goal)?.availableNames ?? [];
    return names.length > 0 ? namesNote(names) : "Nothing available yet";
  };
  const done = steps.filter((s) => linkedOf(s.goal) > 0).length;
  if (steps.length === 0 || done === steps.length) return null;

  return (
    <section className={`${styles.panel} ${styles.setup}`} aria-label="Set up your shop">
      <header className={styles.panelHead}>
        <div>
          <h2 className={styles.panelTitle}>Set up your shop</h2>
          <p className={styles.panelNote}>
            {done} of {steps.length} done
          </p>
        </div>
        <span className={styles.stepMeter} aria-hidden="true">
          {steps.map((s) => (
            <span key={s.goal} className={`${styles.stepPip} ${linkedOf(s.goal) > 0 ? styles.stepPipDone : ""}`} />
          ))}
        </span>
      </header>
      <ol className={styles.steps}>
        {steps.map((step, index) => {
          const isDone = linkedOf(step.goal) > 0;
          return (
            <li key={step.goal} className={`${styles.step} ${isDone ? styles.stepDone : ""}`}>
              <span className={styles.stepMark} aria-hidden="true">
                {isDone ? <Check size={13} strokeWidth={3} /> : index + 1}
              </span>
              <span className={styles.stepText}>
                <strong>{step.title}</strong>
                <span>{isDone ? `Connected · ${namesNote(statOf(step.goal)?.linkedNames ?? [])}` : hintOf(step.goal)}</span>
              </span>
              {!isDone && (
                <button type="button" className={styles.stepAction} onClick={() => onPick(step.goal)} aria-label={`${step.title}: show options`}>
                  Choose <ArrowRight size={13} aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
