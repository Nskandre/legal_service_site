CREATE TABLE IF NOT EXISTS answers (
  id uuid PRIMARY KEY,
  source_id uuid UNIQUE,
  revision integer NOT NULL,
  state text NOT NULL CHECK (state IN ('draft','published','archived')),
  draft jsonb NOT NULL,
  live jsonb,
  published_at timestamptz,
  reviewed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((state = 'published') = (live IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS answer_history (
  answer_id uuid NOT NULL REFERENCES answers(id),
  revision integer NOT NULL,
  action text NOT NULL CHECK (action IN ('draft','publish','archive')),
  content jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (answer_id, revision)
);

-- Seed once. Repeated deployments must not overwrite edits or restore archived examples.
WITH examples(id, content) AS (VALUES
  ('00000000-0000-4000-8000-000000000001', '{"title":"Хочу проверить квартиру до покупки. С чего начать?","question":"","answer":"Уточните, кто продаёт квартиру и как продавец стал собственником. Для первичной проверки подготовьте свежую выписку из ЕГРН, документ о приобретении квартиры и проект договора. Расскажите, кто живёт в квартире и как планируете передать деньги.","category":"Недвижимость","tips":"","law":"","service":"nedvizhimost","position":10}'::jsonb),
  ('00000000-0000-4000-8000-000000000002', '{"title":"Какие сведения собрать для консультации по наследству?","question":"","answer":"Составьте хронологию. Отметьте дату смерти наследодателя, когда вы узнали о наследстве и обращались ли к нотариусу. Перечислите известное имущество и документы, которые у вас есть. Если каких-то бумаг нет, обсудите сроки с юристом сразу.","category":"Наследство","tips":"","law":"","service":"nasledstvo","position":20}'::jsonb)
), inserted AS (
  INSERT INTO answers (id, revision, state, draft, live, published_at, reviewed_at)
  SELECT id::uuid, 1, 'published', content, content, now(), now() FROM examples
  ON CONFLICT (id) DO NOTHING
  RETURNING id, draft
)
INSERT INTO answer_history (answer_id, revision, action, content)
SELECT id, 1, 'publish', draft FROM inserted;
