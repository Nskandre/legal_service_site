"use client";

import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { AnswerText } from "../components/AnswerList";
import { services } from "../lib/content";
import { answerDate, emptyAnswer, labels, limits, publicationError, type Answer, type Entry, type Revision } from "../lib/answers";

type Origin = { id: string; number: string };
export type EditorHandle = { prepare: (origin: Origin) => void };

async function request(path = "", body?: object) {
  const response = await fetch("/api/admin/answers" + path, {
    cache: "no-store",
    ...(body && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Данные недоступны.");
  return result;
}

const fields = { question: "Ситуация без личных данных", answer: "Ответ", tips: "Рекомендации", law: "Правовое обоснование и ссылки https://" };
const actionNames = { draft: "Черновик", publish: "Публикация", archive: "Архив" };
const errorText = (error: unknown) => error instanceof Error ? error.message : "Ошибка соединения.";

export const AnswerEditor = forwardRef<EditorHandle>(function AnswerEditor(_, ref) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [current, setCurrent] = useState<Entry | null>(null);
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [data, setData] = useState<Answer | null>(null);
  const [history, setHistory] = useState<Revision[]>([]);
  const [preview, setPreview] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    let active = true;
    request().then(result => { if (active) setEntries(result.entries); })
      .catch(error => { if (active) setMessage(errorText(error)); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = true; }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function scroll() {
    requestAnimationFrame(() => document.getElementById("admin-answers")?.scrollIntoView());
  }

  function start(item: Entry | null, source: Origin | null = null) {
    if (busy || (dirty && !confirm("Закрыть без сохранения изменений?"))) return;
    setOrigin(source);
    setCurrent(item);
    setData(item?.draft || emptyAnswer);
    setHistory([]);
    setPreview(false);
    setReviewed(false);
    setMessage("");
    setDirty(false);
    scroll();
  }

  useImperativeHandle(ref, () => ({
    prepare(source) {
      if (!entries) { scroll(); return; }
      start(entries.find(item => item.source_id === source.id) || null, source);
    },
  }));

  function edit(changes: Partial<Answer>) {
    if (data) setData({ ...data, ...changes });
    setDirty(true);
    setReviewed(false);
    setMessage("");
  }

  async function refresh() {
    setBusy(true);
    try {
      setEntries((await request()).entries);
      setMessage("");
    } catch (error) { setMessage(errorText(error)); }
    finally { setBusy(false); }
  }

  async function save(action: Revision["action"]) {
    if (!data || busy) return;
    if (action === "publish" && (!reviewed || publicationError(data))) {
      setMessage(publicationError(data) || "Подтвердите проверку текста.");
      return;
    }
    if (action === "archive" && !confirm("Переместить материал в архив и убрать с сайта?")) return;
    setBusy(true);
    setMessage("");
    try {
      await request("", { id: current?.id ?? null, source: current?.source_id ?? origin?.id ?? null,
        revision: current?.revision ?? 0, content: data, action, reviewed });
      setData(null);
      setDirty(false);
      setQuery("");
      setFilter("");
      setMessage(action === "publish" ? "Разбор опубликован." : action === "archive" ? "Разбор в архиве." :
        current?.state === "published" ? "Черновик сохранён. На сайте остаётся прежняя версия." : "Черновик сохранён.");
      setEntries(null);
      scroll();
      try { setEntries((await request()).entries); }
      catch { setMessage("Изменения сохранены. Обновите список."); }
    } catch (error) { setMessage(errorText(error)); }
    finally { setBusy(false); }
  }

  async function revisions() {
    if (!current) return;
    setBusy(true);
    try { setHistory((await request("?history=" + current.id)).history); }
    catch (error) { setMessage(errorText(error)); }
    finally { setBusy(false); }
  }

  const visible = entries?.filter(item => (!filter || item.state === filter) &&
    Object.values(item.draft).join(" ").toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => Number(a.state === "archived") - Number(b.state === "archived"));
  return (
    <section className="admin-card answer-editor" id="admin-answers">
      <div className="admin-card-heading">
        <div><h2>Вопросы и ответы</h2><p>{data ? current ? "Редактирование разбора" : "Новый разбор" : "Материалы раздела «Практика»"}</p></div>
        {!data && <button className="button button--primary" disabled={!entries || busy} onClick={() => start(null)}>Добавить разбор</button>}
      </div>
      {!data ? <>
        {message && <p role="status">{message}</p>}
        <div className="answer-fields">
          <label>Поиск<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Заголовок, категория, текст" /></label>
          <label>Статус<select value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="">Все материалы</option>
            {Object.entries(labels).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
          </select></label>
          <button className="button button--outline" disabled={busy} onClick={refresh}>Обновить список</button>
        </div>
        {visible?.map(item => <article key={item.id} className="answer-row">
          <div>
            <div className="answer-meta"><b>{labels[item.state]}</b>{item.changed && <span>Есть неопубликованные правки</span>}
              <span>{item.draft.category}</span><span>Порядок {item.draft.position}</span>
              <span>Изменён {answerDate(item.updated_at)}</span>{item.source_id && <span>Из журнала</span>}
            </div>
            <h3>{item.draft.title}</h3>
            {item.state === "published" && <a target="_blank" rel="noopener" href={"/praktika#qa-" + item.id}>Открыть на сайте ↗</a>}
          </div>
          <button className="button button--outline" disabled={busy} onClick={() => start(item)}>Редактировать</button>
        </article>)}
        {visible?.length === 0 && <p>Материалов по этим условиям нет.</p>}
      </> : <form onSubmit={event => { event.preventDefault(); void save("draft"); }}>
        <fieldset disabled={busy}>
          {(origin || current?.source_id) && <p className="answer-notice">Вопрос из журнала{origin && " №" + origin.number}. Текст и контакты не копируются. Перескажите ситуацию своими словами. Перед публикацией проверьте, что разрешение не отозвано.</p>}
          {current?.state === "published" && <p>Черновые правки не изменят опубликованный текст до повторной публикации.</p>}
          {!preview ? <>
            <label>Заголовок вопроса *<input name="title" value={data.title} required maxLength={limits.title} onChange={e => edit({ title: e.target.value })} /></label>
            <div className="answer-fields">
              <label>Категория<input list="qa-categories" name="category" maxLength={limits.category} value={data.category} onChange={e => edit({ category: e.target.value })} /></label>
              <datalist id="qa-categories">{[...new Set([...services.map(s => s.short), ...(entries || []).map(x => x.draft.category)])].filter(Boolean).map(name => <option value={name} key={name} />)}</datalist>
              <label>Связанная услуга<select name="service" value={data.service} onChange={e => edit({ service: e.target.value })}>
                <option value="">Без ссылки</option>{services.map(s => <option key={s.slug} value={s.slug}>{s.short}</option>)}
              </select></label>
              <label>Порядок (0 — первым)<input name="position" type="number" min="0" max="9999" required value={Number.isNaN(data.position) ? "" : data.position} onChange={e => edit({ position: e.target.valueAsNumber })} /></label>
            </div>
            {(Object.keys(fields) as Array<keyof typeof fields>).map(key => (
              <label key={key}>{fields[key]}<textarea name={key} value={data[key]} rows={key === "answer" ? 6 : 3}
                maxLength={limits[key]} onChange={e => edit({ [key]: e.target.value })} /></label>
            ))}
          </> : <>
            <article className="answer-preview">
              <p className="eyebrow">Предпросмотр · {data.category}</p>
              <h3>{data.title}</h3>
              <AnswerText data={data} />
            </article>
            <label className="review-check"><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} />
              <span>Проверено вручную. Участников нельзя идентифицировать. Для вопроса читателя есть разрешение на публикацию, отзыв не поступал.</span>
            </label>
          </>}
          {message && <p role="alert">{message}</p>}
          <div className="answer-actions">
            {preview && <button className="button button--primary" type="button" disabled={!reviewed} onClick={() => void save("publish")}>Опубликовать</button>}
            <button type="button" className="button button--outline" onClick={e => {
              if (preview || e.currentTarget.form?.reportValidity()) { setPreview(!preview); setMessage(""); scroll(); }
            }}>{preview ? "К редактированию" : "Предпросмотр"}</button>
            <button type="submit" className="button button--outline">Сохранить черновик</button>
            {current && current.state !== "archived" && <button type="button" className="button button--quiet" disabled={dirty} onClick={() => void save("archive")}>В архив</button>}
            <button type="button" className="button button--quiet" onClick={() => {
              if (!dirty || confirm("Закрыть без сохранения изменений?")) { setData(null); setDirty(false); setMessage(""); scroll(); }
            }}>Закрыть</button>
          </div>
          {current && <button type="button" className="button button--quiet" onClick={revisions}>История изменений</button>}
          {history.map(version => <details key={version.revision}>
            <summary>Версия {version.revision} · {actionNames[version.action]} · {answerDate(version.created_at)}</summary>
            <p>{version.content.category} · Порядок {version.content.position}</p>
            <h3>{version.content.title}</h3><AnswerText data={version.content} />
            <button type="button" className="button button--outline" onClick={() => {
              if (!dirty || confirm("Заменить текущие правки этой версией?")) { edit(version.content); setPreview(false); scroll(); }
            }}>Взять за основу</button>
          </details>)}
        </fieldset>
      </form>}
    </section>
  );
});
