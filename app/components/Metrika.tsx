"use client";

import Link from "next/link";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

declare global {
  interface Window {
    ym?: (id: number, action: string, ...parameters: unknown[]) => void;
  }
}

const DEFAULT_COUNTER_ID = 113130690;

function resolveCounterId(value?: string) {
  const configured = Number(value);
  return Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_COUNTER_ID;
}

function goalForLink(link: HTMLAnchorElement) {
  const href = link.getAttribute("href") || "";
  if (href.startsWith("tel:")) return "phone_click";
  if (href.startsWith("mailto:")) return "email_click";
  if (href.includes("t.me/")) return "telegram_click";
  if (href.includes("max.ru/")) return "max_click";
  return undefined;
}

export function metrikaGoal(name: string, parameters?: Record<string, string>) {
  window.ym?.(resolveCounterId(process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID), "reachGoal", name, parameters);
}

export function Metrika({ counterId }: { counterId?: string }) {
  const id = resolveCounterId(counterId);
  const pathname = usePathname();
  const isAdministration = pathname === "/upravlenie" || pathname.startsWith("/upravlenie/");
  const [choice, setChoice] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  useEffect(() => {
    const open = () => setSettings(true);
    function restore() {
      let value;
      try { value = localStorage.getItem("legservice:analytics:v1"); } catch { /* session only */ }
      setChoice(value === "yes" || value === "no" ? value : "ask");
    }
    restore();
    window.addEventListener("cookie-settings", open);
    return () => window.removeEventListener("cookie-settings", open);
  }, []);

  function choose(value: "yes" | "no") {
    try { localStorage.setItem("legservice:analytics:v1", value); } catch { /* session only */ }
    setSettings(false);
    setChoice(value);
    if (choice === "yes" && value === "no") {
      window.ym?.(id, "destruct");
      window.location.reload();
    }
  }

  const initScript =
    "(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};" +
    "m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}" +
    "k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})" +
    "(window,document,'script','https://mc.yandex.ru/metrika/tag.js','ym');ym(" +
    id +
    ",'init',{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:false});";

  useEffect(() => {
    if (isAdministration || choice !== "yes") return;
    const trackContact = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest("a");
      if (!link) return;
      const goal = goalForLink(link);
      if (goal) window.ym?.(id, "reachGoal", goal);
    };
    document.addEventListener("click", trackContact);
    return () => document.removeEventListener("click", trackContact);
  }, [id, isAdministration, choice]);

  if (isAdministration) return null;

  return (
    <>
      {choice === "yes" && <Script id="yandex-metrika" strategy="afterInteractive">{initScript}</Script>}
      {(choice === "ask" || settings) && (
        <aside className="cookie-notice" aria-label="Использование cookie">
          <p>Нажимая «Продолжить», вы разрешаете использовать cookie Яндекс Метрики для анализа посещений сайта. <Link href="/politika#cookies">Подробнее в политике конфиденциальности</Link></p>
          <div>
            <button type="button" className="button button--primary" onClick={() => choose("yes")}>Продолжить</button>
            <button type="button" className="button button--outline" onClick={() => choose("no")}>Без аналитики</button>
          </div>
        </aside>
      )}
    </>
  );
}
