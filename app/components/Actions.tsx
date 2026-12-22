"use client";

import { questionService } from "../lib/lead-contact";

export function QuestionButton() {
  return <OpenLeadButton label="Задать вопрос" className="button--outline" service={questionService} submitLabel="Отправить вопрос" />;
}

export function OpenLeadButton({
  label = "Оставить заявку",
  className = "",
  service = "Первичная консультация",
  submitLabel,
}: {
  label?: string;
  className?: string;
  service?: string;
  submitLabel?: string;
}) {
  return (
    <button
      className={`button button--primary ${className}`}
      onClick={() =>
        window.dispatchEvent(
          new CustomEvent("open-lead-dialog", { detail: { service, submitLabel } }),
        )
      }
    >
      {label}
    </button>
  );
}

export function OrderButton({ service }: { service: string }) {
  return <OpenLeadButton label="Задать вопрос" service={service} submitLabel="Отправить вопрос" />;
}

export function OpenBookingButton({ className = "" }: { className?: string }) {
  return (
    <button
      className={`button button--primary ${className}`}
      onClick={() => window.dispatchEvent(new CustomEvent("open-booking-dialog"))}
    >
      Записаться на консультацию
    </button>
  );
}
