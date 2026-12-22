"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { questionService } from "../lib/lead-contact";
import { nav, questionsLink, services } from "../lib/content";
import { captureLeadAttribution } from "../lib/lead-attribution";
import type { SiteConfig } from "../lib/site-config";
import { BookingForm } from "./BookingForm";
import { LeadForm } from "./LeadForm";

export function SiteShell({ children, config }: { children: React.ReactNode; config: SiteConfig }) {
  const { contacts } = config;
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogService, setDialogService] = useState("Первичная консультация");
  const [dialogSubmitLabel, setDialogSubmitLabel] = useState("Отправить заявку");
  const [bookingOpen, setBookingOpen] = useState(false);
  const [reserved, setReserved] = useState<string[]>([]);
  const [confirmation, setConfirmation] = useState("");
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [headerContact, setHeaderContact] = useState<"phone" | "email" | null>(null);
  const [showScrollCue, setShowScrollCue] = useState(false);

  useEffect(() => {
    captureLeadAttribution();
  }, []);

  useEffect(() => {
    const open = (event: Event) => {
      const detail = (event as CustomEvent<{ service?: string; submitLabel?: string }>).detail;
      setDialogService(detail?.service || "Первичная консультация");
      setDialogSubmitLabel(detail?.submitLabel || "Отправить заявку");
      setDialogOpen(true);
    };
    const openBooking = () => setBookingOpen(true);
    window.addEventListener("open-lead-dialog", open);
    window.addEventListener("open-booking-dialog", openBooking);
    return () => {
      window.removeEventListener("open-lead-dialog", open);
      window.removeEventListener("open-booking-dialog", openBooking);
    };
  }, []);

  useEffect(() => {
    if (!dialogOpen && !bookingOpen) return;

    const opener = document.activeElement;
    const dialog = document.querySelector<HTMLElement>(".lead-dialog");
    dialog?.querySelector<HTMLElement>(".dialog-close")?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Tab" && dialog) {
        const items = dialog.querySelectorAll<HTMLElement>("button:enabled, input:enabled:not([type=hidden]):not([tabindex='-1']), textarea, select, a[href]");
        const last = items[items.length - 1];
        if (document.activeElement === (event.shiftKey ? items[0] : last)) {
          event.preventDefault();
          (event.shiftKey ? last : items[0])?.focus();
        }
      }
      if (event.key !== "Escape") return;
      setDialogOpen(false);
      setBookingOpen(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = previous;
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [dialogOpen, bookingOpen]);

  useEffect(() => {
    const updateScrollCue = () => {
      const remaining = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      setShowScrollCue(remaining > 40);
    };

    updateScrollCue();
    window.addEventListener("scroll", updateScrollCue, { passive: true });
    window.addEventListener("resize", updateScrollCue);
    return () => {
      window.removeEventListener("scroll", updateScrollCue);
      window.removeEventListener("resize", updateScrollCue);
    };
  }, []);

  const scrollForward = () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollBy({
      top: Math.max(window.innerHeight * 0.72, 320),
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  return (
    <div className="site-shell">
      <a className="skip-link" href="#content">К содержанию</a>
      <header className="site-header">
        <Link className="brand" href="/" aria-label="Евгения Бычихина — главная">
          Евгения Бычихина
        </Link>
        <button
          className="menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="site-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span />
          <span />
          <span />
          <b className="sr-only">Меню</b>
        </button>
        <nav id="site-navigation" className={menuOpen ? "site-nav is-open" : "site-nav"}>
          {nav.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>
              {item.label}
            </Link>
          ))}
          <button
            className="button button--small button--primary"
            onClick={() => {
              setDialogService("Первичная консультация");
              setDialogSubmitLabel("Отправить заявку");
              setDialogOpen(true);
            }}
          >
            Оставить заявку
          </button>
        </nav>
        <div className="header-contacts" aria-label="Контакты">
          <button type="button" aria-expanded={headerContact === "phone"} onClick={() => setHeaderContact(headerContact === "phone" ? null : "phone")}>{contacts.phoneDisplay}</button>
          <button type="button" aria-expanded={headerContact === "email"} onClick={() => setHeaderContact(headerContact === "email" ? null : "email")}>{contacts.email}</button>
          <a href={contacts.max} target="_blank" rel="noreferrer">MAX</a>
          <a href={contacts.telegram} target="_blank" rel="noreferrer">Telegram</a>
        </div>
        {headerContact && (
          <div className="header-contact-popover" role="status">
            <span>{headerContact === "phone" ? "Телефон" : "Электронная почта"}</span>
            <b>{headerContact === "phone" ? contacts.phoneDisplay : contacts.email}</b>
          </div>
        )}
      </header>

      <main id="content">{children}</main>

      <footer className="site-footer">
        <div className="footer-top">
          <div>
            <Link className="brand brand--footer" href="/">Евгения Бычихина</Link>
            <p>Гражданско-правовая практика: {contacts.workFormat}.</p>
            <Link className="questions-link" href={questionsLink.href}>{questionsLink.label}</Link>
          </div>
          <div>
            <b>Услуги</b>
            {services.map((service) => (
              <Link key={service.slug} href={`/uslugi/${service.slug}`}>{service.short}</Link>
            ))}
          </div>
          <div>
            <b>Связаться</b>
            <a href={`tel:${contacts.phone}`}>{contacts.phoneDisplay}</a>
            <a href={`mailto:${contacts.email}`}>{contacts.email}</a>
            <a href={contacts.max} target="_blank" rel="noreferrer">MAX</a>
            <a href={contacts.telegram} target="_blank" rel="noreferrer">Telegram</a>
            <span>{contacts.location}</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Евгения Бычихина</span>
          <div>
            <Link href="/politika">Конфиденциальность</Link>
            <Link href="/cookies">Политика cookie</Link>
            <button type="button" className="cookie-settings" onClick={() => window.dispatchEvent(new Event("cookie-settings"))}>Настройки cookie</button>
            <Link href="/soglasie">Согласие на обработку данных</Link>
          </div>
          <span>
            Информация на страницах сайта не является индивидуальной юридической
            консультацией и не содержит гарантии результата по делу.
          </span>
        </div>
      </footer>

      <div className="messengers" aria-label="Быстрая связь">
        {phoneOpen && (
          <div className="phone-popover" role="status">
            <span>Телефон</span>
            <a href={`tel:${contacts.phone}`}>{contacts.phoneDisplay}</a>
          </div>
        )}
        <button
          className="messenger messenger--phone"
          type="button"
          aria-label="Показать номер телефона"
          aria-expanded={phoneOpen}
          onClick={() => setPhoneOpen(!phoneOpen)}
        >
          ☎
        </button>
        <a className="messenger messenger--max" href={contacts.max} target="_blank" rel="noreferrer" aria-label="Написать в MAX">M</a>
        <a className="messenger messenger--telegram" href={contacts.telegram} target="_blank" rel="noreferrer" aria-label="Написать в Telegram">T</a>
      </div>

      <button
        className={`scroll-cue ${showScrollCue ? "is-visible" : ""}`}
        type="button"
        aria-label="Ниже — показать следующую часть страницы"
        aria-hidden={!showScrollCue}
        tabIndex={showScrollCue ? 0 : -1}
        onClick={scrollForward}
      >
        <span>Ниже</span>
        <i aria-hidden="true" />
      </button>

      {confirmation && !dialogOpen && !bookingOpen && (
        <div className="booking-notice" role="status">{confirmation}
          <button type="button" aria-label="Закрыть уведомление" onClick={() => setConfirmation("")}>×</button>
        </div>
      )}
      {dialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={() => setDialogOpen(false)}>
          <section
            className="lead-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="lead-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button className="dialog-close" onClick={() => setDialogOpen(false)} aria-label="Закрыть">×</button>
            {dialogService === questionService ? (
              <>
                <p className="eyebrow">Вопросы и ответы</p>
                <h2 id="lead-title">Задайте вопрос юристу</h2>
                <p>Выбранные вопросы и ответы публикуются в разделе «Практика» после обезличивания. Для личного ответа без публикации выберите «Оставить заявку».</p>
              </>
            ) : <>
              <p className="eyebrow">Заявка на юридические услуги</p>
              <h2 id="lead-title">Расскажите, что произошло</h2>
              <p>Я уточню задачу, назову возможный формат работы и стоимость следующего шага.</p>
            </>}
            <LeadForm key={dialogService} service={dialogService} submitLabel={dialogSubmitLabel} contactDetails={contacts} />
          </section>
        </div>
      )}
      {bookingOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={() => setBookingOpen(false)}>
          <section className="lead-dialog booking-dialog" role="dialog" aria-modal="true" aria-labelledby="booking-title" onMouseDown={(event) => event.stopPropagation()}>
            <button className="dialog-close" onClick={() => setBookingOpen(false)} aria-label="Закрыть">×</button>
            <p className="eyebrow">Запись на консультацию</p>
            <h2 id="booking-title">Выберите удобное время</h2>
            <BookingForm
              config={{ ...config, bookingSlots: config.bookingSlots.filter(slot => !reserved.includes(slot.date + slot.time)) }}
              onBooked={(date, time) => {
                setReserved(current => [...current, date + time]);
                setBookingOpen(false);
                setConfirmation("Запись отправлена на " + date.split("-").reverse().join(".") + " в " + time + ". Я подтвержу выбранное время.");
              }}
            />
          </section>
        </div>
      )}
    </div>
  );
}
