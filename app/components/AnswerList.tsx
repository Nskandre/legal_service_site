"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { services } from "../lib/content";
import { answerDate, type Answer, type LiveAnswer } from "../lib/answers";

export function AnswerText({ data }: { data: Answer }) {
  const service = services.find(item => item.slug === data.service);
  return (
    <div className="answer-text">
      {data.question && <p><b>Ситуация</b><br />{data.question}</p>}
      <p>{data.answer}</p>
      {data.tips && <p><b>Рекомендации</b><br />{data.tips}</p>}
      {data.law && <p><b>Правовое обоснование</b><br />{data.law.split(/(https:\/\/[^\s]+)/g).map((part, i) =>
        i % 2 ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a> : part
      )}</p>}
      {service && <p><Link href={"/uslugi/" + service.slug}>{service.short} →</Link></p>}
    </div>
  );
}

export function AnswerList({ items }: { items: LiveAnswer[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [copied, setCopied] = useState("");
  const categories = [...new Set(items.map(item => item.live.category))];
  const visible = items.filter(({ live }) => (!category || live.category === category) &&
    [live.title, live.category, live.answer, live.question, live.tips, live.law].join(" ").toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    function reveal() {
      const hash = location.hash.slice(1);
      if (!items.some(item => hash === "qa-" + item.id)) return;
      setQuery("");
      setCategory("");
      requestAnimationFrame(() => {
        const panel = document.getElementById(hash);
        if (panel instanceof HTMLDetailsElement) {
          panel.open = true;
          panel.scrollIntoView();
        }
      });
    }
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [items]);

  if (!items.length) return <p>Пока нет опубликованных разборов. Вы можете задать свой вопрос.</p>;
  return (
    <>
      <div className="answer-fields">
        <label>Поиск по разборам<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Слово или фраза" /></label>
        <label>Категория<select value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">Все категории</option>
          {categories.map(name => <option key={name}>{name}</option>)}
        </select></label>
      </div>
      {!visible.length && <p role="status">Ничего не найдено. Измените запрос или категорию.</p>}
      {visible.map(({ live, id, published_at, reviewed_at }, index) => (
        <details id={"qa-" + id} key={id} open={index === 0}>
          <summary>{live.title}</summary>
          <div className="answer-meta">
            <span>{live.category}</span>
            <span>Опубликовано {answerDate(published_at)}</span>
            {reviewed_at !== published_at && <span>Обновлено {answerDate(reviewed_at)}</span>}
          </div>
          <AnswerText data={live} />
          <div className="answer-meta">
            <a href={"#qa-" + id} onClick={async event => {
              const url = event.currentTarget.href;
              try { await navigator.clipboard.writeText(url); setCopied(id); }
              catch { setCopied(""); }
            }}>Ссылка на разбор</a>
            <span role="status">{copied === id ? "Ссылка скопирована" : ""}</span>
          </div>
        </details>
      ))}
    </>
  );
}
