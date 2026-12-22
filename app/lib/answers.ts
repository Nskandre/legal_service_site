export type Answer = {
  title: string; category: string; question: string; answer: string;
  tips: string; law: string; service: string; position: number;
};
export type LiveAnswer = {
  id: string; live: Answer; published_at: string; reviewed_at: string;
};
export type Entry = {
  id: string; source_id: string | null; revision: number; state: "draft" | "published" | "archived";
  draft: Answer; changed: boolean; updated_at: string; published_at: string | null; reviewed_at: string | null;
};
export type Revision = { revision: number; action: "publish" | "draft" | "archive"; content: Answer; created_at: string };
export type Change = {
  id: string; source: string | null; revision: number;
  content: Answer; action: Revision["action"];
};
export const labels = { draft: "Черновик", published: "Опубликован", archived: "Архив" };
export const limits = { title: 180, category: 60, question: 2000, answer: 10000, tips: 3000, law: 2000, service: 100 };
export const emptyAnswer: Answer = { title: "", category: "", question: "", answer: "", tips: "", law: "", service: "", position: 100 };
export const isId = (id: unknown): id is string => typeof id === "string" && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);

export function readAnswer(value: unknown, services: string[]): Answer | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  const result = { ...emptyAnswer };
  for (const key of Object.keys(limits) as Array<keyof typeof limits>) {
    const field = data[key];
    if (typeof field !== "string" || field.includes("\0") || field.length > limits[key]) return null;
    result[key] = field.trim();
  }
  const pos = data.position;
  if (typeof pos !== "number" || !Number.isInteger(pos) || pos < 0 || pos > 9999) return null;
  if (!result.title || (result.service && !services.includes(result.service))) return null;
  return { ...result, position: pos };
}

export function publicationError(data: Answer) {
  if (!data.category || !data.answer) return "Заполните категорию и ответ.";
  const text = [data.title, data.category, data.question, data.answer, data.tips, data.law].join("\n");
  if (/\S+@\S+\.\S+|(?:\+7|8)[ (.-]*\d{3}[ )-]*\d{3}[ -]*\d{2}[ -]*\d{2}\b/.test(text)) {
    return "Проверьте текст и удалите контактные данные.";
  }
  return "";
}

export function answerDate(value: string) {
  return new Date(value).toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" });
}
