"use client";

import { useState } from "react";
import { normalizePhone, phoneHint, preferences } from "../lib/lead-contact";

export function checkPhone(form: HTMLFormElement) {
  const field = form.elements.namedItem("contact");
  if (!(field instanceof HTMLInputElement)) return false;
  field.setCustomValidity(normalizePhone(field.value) ? "" : phoneHint);
  return field.reportValidity();
}

export function ContactFields() {
  const [preferred, setPreferred] = useState("any");
  const [error, setError] = useState("");
  return (
    <div className="field-grid contact-fields">
      <label>
        <span>Ваше имя *</span>
        <input name="name" autoComplete="name" maxLength={120} required placeholder="Как к вам обращаться"
          pattern=".*\S.*" title="Укажите имя" />
      </label>
      <label>
        <span>Телефон *</span>
        <input name="contact" type="tel" autoComplete="tel" required maxLength={32}
          placeholder="+7 (999) 123-45-67" aria-invalid={!!error}
          onInvalid={() => setError(phoneHint)}
          onInput={({ currentTarget: field }) => {
            const valid = normalizePhone(field.value);
            field.setCustomValidity(valid ? "" : phoneHint);
            if (valid) setError("");
          }}
          onBlur={({ currentTarget }) => setError(normalizePhone(currentTarget.value) ? "" : phoneHint)} />
        {error && <span className="field-error" role="alert">{error}</span>}
      </label>
      <label>
        <span>Email или мессенджер (по желанию)</span>
        <input name="alternative" maxLength={100} placeholder={preferred === "email" ? "Ваш email" : preferred === "messenger" ? "Мессенджер и имя пользователя" : "Email, Telegram или MAX"} />
      </label>
      <label>
        <span>Предпочтительный способ связи</span>
        <select name="preference" value={preferred} onChange={(event) => setPreferred(event.target.value)}>
          {Object.entries(preferences).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select>
      </label>
    </div>
  );
}

export function Consent({ question = false }: { question?: boolean }) {
  return (
    <>
      <a className="privacy-link" href="/politika" target="_blank" rel="noopener">Политика конфиденциальности</a>
      <label className="consent">
        <input type="checkbox" name="consent" value="yes" required />
        <span>Даю <a href="/soglasie" target="_blank" rel="noopener">согласие на обработку персональных данных</a> {question ? "для отбора вопроса и подготовки ответа" : "для ответа на обращение"}.&nbsp;*</span>
      </label>
    </>
  );
}
