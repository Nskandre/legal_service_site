"use client";

import { FormEvent, useMemo, useState } from "react";
import { checkPhone, ContactFields, Consent } from "./ContactFields";
import { meetingAddress } from "../lib/content";
import { getLeadAttribution } from "../lib/lead-attribution";
import type { SiteConfig } from "../lib/site-config";
import { metrikaGoal } from "./Metrika";

const noSlotsMessage = "Свободных слотов для записи пока нет, но вы всегда можете связаться со мной любым удобным для Вас способом и согласовать дату и время встречи.";

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function BookingForm({ config, onBooked }: { config: SiteConfig; onBooked: (date: string, time: string) => void }) {
  const slots = config.bookingSlots;
  const address = meetingAddress(config.contacts.location);
  const [customMethod, setCustomMethod] = useState(false);
  const first = slots[0]?.date ? new Date(`${slots[0].date}T12:00:00`) : new Date();
  const [month, setMonth] = useState(new Date(first.getFullYear(), first.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const available = useMemo(() => new Set(slots.map((slot) => slot.date)), [slots]);
  const calendar = useMemo(() => {
    const start = new Date(month);
    const offset = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - offset);
    return Array.from({ length: 42 }, (_, index) => {
      const value = new Date(start);
      value.setDate(start.getDate() + index);
      return value;
    });
  }, [month]);
  const times = slots.filter((slot) => slot.date === selectedDate).map((slot) => slot.time);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending" || !checkPhone(event.currentTarget)) return;
    setStatus("sending");
    setErrorMessage("");
    const form = new FormData(event.currentTarget);
    const method = String(form.get("method") || "");
    const payload = {
      name: form.get("name"),
      contact: form.get("contact"),
      alternative: form.get("alternative"),
      preference: form.get("preference"),
      consent: form.get("consent"),
      service: "Запись на консультацию",
      bookingDate: selectedDate,
      bookingTime: selectedTime,
      message: form.get("message"),
      bookingMethod: method,
      bookingProposal: method === "custom" ? form.get("bookingProposal") : undefined,
      ...getLeadAttribution(),
    };
    try {
      const response = await fetch("/api/lead", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error || "Не удалось отправить запись.");
      metrikaGoal("booking_success", { method });
      onBooked(selectedDate, selectedTime);
    } catch (error) {
      metrikaGoal("booking_error", { method });
      setErrorMessage(error instanceof Error ? error.message : "Не удалось отправить запись.");
      setStatus("error");
    }
  }

  if (!slots.length) {
    return (
      <div className="booking-empty">
        <p>{noSlotsMessage}</p>
        <div className="booking-contacts">
          <a href={`tel:${config.contacts.phone}`}>{config.contacts.phoneDisplay}</a>
          <a href={`mailto:${config.contacts.email}`}>{config.contacts.email}</a>
          <a href={config.contacts.max} target="_blank" rel="noreferrer">MAX</a>
          <a href={config.contacts.telegram} target="_blank" rel="noreferrer">Telegram</a>
        </div>
      </div>
    );
  }

  return (
    <form className="booking-form" onSubmit={submit}>
      <fieldset>
        <legend>1. Выберите свободную дату</legend>
        <div className="calendar-heading"><button type="button" aria-label="Предыдущий месяц" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>←</button><b>{new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(month)}</b><button type="button" aria-label="Следующий месяц" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>→</button></div>
        <div className="calendar-weekdays" aria-hidden="true">{["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => <span key={day}>{day}</span>)}</div>
        <div className="calendar-grid">
          {calendar.map((date) => {
            const key = dateKey(date);
            const inMonth = date.getMonth() === month.getMonth();
            const isAvailable = available.has(key);
            return <button key={key} type="button" className={`${inMonth ? "" : "is-outside"} ${isAvailable ? "is-available" : ""} ${selectedDate === key ? "is-selected" : ""}`} aria-pressed={selectedDate === key} disabled={!isAvailable} aria-label={new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(date)} onClick={() => { setSelectedDate(key); setSelectedTime(""); }}>{date.getDate()}</button>;
          })}
        </div>
        <p className="calendar-legend"><i /> Свободная дата</p>
      </fieldset>

      <fieldset disabled={!selectedDate}>
        <legend>2. Выберите время</legend>
        <div className="time-options">{times.map((time) => <button type="button" className={selectedTime === time ? "is-selected" : ""} key={time} aria-pressed={selectedTime === time} onClick={() => setSelectedTime(time)}>{time}</button>)}</div>
        <p className="calendar-legend"><i /> Свободное время</p>
      </fieldset>

      <fieldset className="method-options">
        <legend>3. Формат встречи</legend>
        <label><input type="radio" name="method" onChange={() => setCustomMethod(false)} value={`Очно — ${address}`} required /> Очно — {address}</label>
        <label><input type="radio" name="method" onChange={() => setCustomMethod(false)} value="Онлайн — Яндекс Телемост" required /> Онлайн — Яндекс Телемост</label>
        <label><input type="radio" name="method" onChange={() => setCustomMethod(false)} value="Онлайн — VK Звонки" required /> Онлайн — VK Звонки</label>
        <label><input type="radio" name="method" onChange={() => setCustomMethod(true)} value="custom" required /> Предложите свой способ</label>
        {customMethod && (
          <label className="meeting-proposal">
            <span>Как вы хотите встретиться? *</span>
            <input name="bookingProposal" required maxLength={120} pattern=".*\S.*"
              title="Опишите формат встречи, до 120 символов" placeholder="Например, по видеосвязи в MAX" />
          </label>
        )}
      </fieldset>

      <label className="booking-question">
        <span>Ваш вопрос или ситуация (по желанию)</span>
        <textarea name="message" rows={4} maxLength={2000}
          placeholder="Что произошло и что вы хотите обсудить? Это поможет мне подготовиться к консультации." />
      </label>
      <ContactFields />
      <Consent />
      <button className="button button--primary" disabled={!selectedTime || status === "sending"}>{status === "sending" ? "Отправляем…" : "Записаться"}</button>
      <p className="form-note" aria-live="polite">{status === "error" && `${errorMessage} Пожалуйста, свяжитесь со мной по телефону или в мессенджере.`}</p>
    </form>
  );
}
