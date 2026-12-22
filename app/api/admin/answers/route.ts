import { isAdmin, sameOrigin } from "../../../lib/admin-auth";
import { permissionMarker } from "../../../lib/lead-contact";
import { isId, publicationError, readAnswer } from "../../../lib/answers";
import { services } from "../../../lib/content";
import { answerHistory, changeAnswer, databaseConfigured, listAnswers } from "@runtime/database";

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function access(request: Request) {
  if (!(await isAdmin(request))) return reply({ error: "Войдите в управление сайтом." }, 401);
  if (!databaseConfigured()) return reply({ error: "База данных недоступна." }, 503);
}

export async function GET(request: Request) {
  const denied = await access(request);
  if (denied) return denied;
  const id = new URL(request.url).searchParams.get("history");
  if (id !== null && !isId(id)) return reply({ error: "Неверный номер разбора." }, 422);
  return id ? reply({ history: await answerHistory(id) }) : reply({ entries: await listAnswers() });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: "Недопустимый источник." }, 403);
  const denied = await access(request);
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  const { action, source, revision } = body || {};
  const content = readAnswer(body?.content, services.map(item => item.slug));
  if (!content || (action !== "draft" && action !== "publish" && action !== "archive") ||
      !Number.isSafeInteger(revision) || revision < 0 ||
      (revision === 0 ? body.id !== null : !isId(body.id)) ||
      (source !== null && !isId(source))) {
    return reply({ error: "Проверьте поля и длину текста разбора." }, 422);
  }
  if (action === "publish") {
    const error = publicationError(content);
    if (error || body.reviewed !== true) return reply({ error: error || "Подтвердите проверку текста и разрешения." }, 422);
  }
  const id = body.id || crypto.randomUUID();
  const result = await changeAnswer({ id, source, revision, content, action }, permissionMarker);
  if (result === "permission") return reply({ error: "Нет исходного вопроса с действующей отметкой разрешения." }, 422);
  if (result !== "ok") return reply({ error: "Разбор уже создан или изменён. Обновите список перед продолжением." }, 409);
  return reply({ id });
}
