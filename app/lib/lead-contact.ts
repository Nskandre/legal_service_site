export const phoneHint = "Введите телефон в формате +7 (999) 123-45-67 или 8 999 123-45-67";
export const questionService = "Вопрос для разбора";
export const publicationVersion = "qa-v1";
export const permissionMarker = `[Разрешён обезличенный разбор на legservice.ru, ${publicationVersion}]\n`;

export const preferences = {
  any: "Не важно",
  call: "По телефону",
  email: "Email",
  messenger: "Мессенджеры",
  sms: "SMS",
};

export function normalizePhone(value: unknown) {
  if (typeof value !== "string") return "";
  const number = value.trim();
  if (!/^(?:\+7|8)[ \u00a0-]?(?:\([3489]\d{2}\)|[3489]\d{2})[ \u00a0-]?\d{3}[ \u00a0-]?\d{2}[ \u00a0-]?\d{2}$/.test(number)) return "";
  return "+7" + number.replace(/\D/g, "").slice(1);
}

export function formatContact(phone: unknown, alternative: unknown = "", preference: unknown = "any") {
  const number = normalizePhone(phone);
  if (!number || typeof alternative !== "string" || alternative.length > 100 ||
      /[\x00-\x1f\x7f]/.test(alternative) ||
      typeof preference !== "string" || !Object.hasOwn(preferences, preference)) return "";
  const extra = alternative.trim();
  return number + (extra ? " · " + extra : "") + " · Предпочтительно: " + preferences[preference as keyof typeof preferences];
}
