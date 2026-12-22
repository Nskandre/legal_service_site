"use client";

import { FormEvent, useState } from "react";
import { checkPhone, ContactFields, Consent } from "./ContactFields";
import { contacts } from "../lib/content";
import { getLeadAttribution } from "../lib/lead-attribution";
import type { SiteConfig } from "../lib/site-config";
import { metrikaGoal } from "./Metrika";

type LeadFormProps = {
  service?: string;
  compact?: boolean;
  submitLabel?: string;
  contactDetails?: SiteConfig["contacts"];
};

export function LeadForm({ service = "Первичная консультация", compact, submitLabel = "Отправить заявку", contactDetails = contacts }: LeadFormProps) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const [suggest, setSuggest] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending" || !checkPhone(event.currentTarget)) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!suggest && !String(form.get("alternative")).trim()) {
      setSuggest(true);
      return;
    }
    setStatus("sending");
    const payload = { ...Object.fromEntries(form.entries()), ...getLeadAttribution() };
    try {
      const response = await fetch("/api/lead", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("request failed");
      metrikaGoal("lead_success", { service });
      setStatus("sent");
    } catch {
      metrikaGoal("lead_error", { service });
      setStatus("error");
    }
  }

  if (status === "sent") {
    return (
      <div className={`lead-success ${compact ? "lead-success--compact" : ""}`} role="status" aria-live="polite">
        <strong>Заявка отправлена</strong>
        <p>Я свяжусь с вами в ближайшее рабочее время.</p>
      </div>
    );
  }

  return (
    <form className={`lead-form ${compact ? "lead-form--compact" : ""}`} onSubmit={submit} onInput={(event) => { if ((event.target as HTMLInputElement).name === "alternative") setSuggest(false); }}>
      <input type="hidden" name="service" value={service} />
      <label className="honeypot" aria-hidden="true">
        Не заполняйте это поле
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <ContactFields />
      {!compact && (
        <label>
          <span>Коротко о ситуации</span>
          <textarea
            name="message"
            rows={4}
            required
            placeholder="Что произошло и какой результат вам нужен?"
          />
        </label>
      )}
      <Consent />
      {suggest && <p role="status" className="contact-tip">Рекомендуем добавить email или мессенджер на случай, если не получится дозвониться. Можно выбрать SMS или нажать «{submitLabel}» ещё раз без дополнительного контакта.</p>}
      <button className="button button--primary" type="submit" disabled={status === "sending"}>
        {status === "sending" ? "Отправляем…" : submitLabel}
      </button>
      <p className="form-note" aria-live="polite">
        {status === "error" && (
          <>
            Не удалось отправить форму. Напишите на{" "}
            <a href={`mailto:${contactDetails.email}`}>{contactDetails.email}</a> или позвоните{" "}
            <a href={`tel:${contactDetails.phone}`}>{contactDetails.phoneDisplay}</a>.
          </>
        )}
        {status === "idle" && "Ответ — в ближайшее рабочее время. Без навязчивых звонков."}
      </p>
    </form>
  );
}
