import { publishedAnswers } from "@runtime/database";
import { AnswerList } from "../components/AnswerList";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OpenLeadButton, OrderButton, QuestionButton } from "../components/Actions";
import { LeadForm } from "../components/LeadForm";
import { SiteShell } from "../components/SiteShell";
import { caseCategories, practiceCases } from "../lib/cases";
import { meetingAddress, services, siteUrl } from "../lib/content";
import { configuredPricing, configuredServices, getSiteConfig, type SiteConfig } from "../lib/site-config";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string[] }> };

function pathFrom(slug: string[]) {
  return `/${slug.join("/")}`;
}

function getService(slug: string[]) {
  if (slug[0] !== "uslugi" || slug.length !== 2) return undefined;
  return services.find((service) => service.slug === slug[1]);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const path = pathFrom(slug);
  const service = getService(slug);
  if (service) {
    return {
      title: service.title,
      description: service.lead,
      alternates: { canonical: path },
      openGraph: { title: service.title, description: service.lead, url: path },
    };
  }
  const entries: Record<string, { title: string; description: string; noindex?: boolean }> = {
    "/ob-avtore": {
      title: "О юристе",
      description:
        "Евгения Бычихина — юрист гражданско-правовой специализации с опытом частной практики, адвокатской коллегии и судебной системы.",
    },
    "/stoimost": {
      title: "Стоимость юридических услуг",
      description:
        "Ориентиры стоимости консультаций, документов, сопровождения сделок и судебных дел.",
    },
    "/kontakty": {
      title: "Контакты",
      description:
        "Связаться с юристом Евгенией Бычихиной: Москва, метро Академическая · онлайн по России.",
    },
    "/praktika": {
      title: "Практические юридические ситуации",
      description:
        "Типовые семейные, наследственные и имущественные ситуации: возможный порядок работы и важные правовые оговорки.",
    },
    "/cookies": {
      title: "Политика использования cookie",
      description: "Технические файлы, Яндекс Метрика и настройки аналитики на legservice.ru.",
      noindex: true,
    },
    "/politika": {
      title: "Политика конфиденциальности",
      description: "Правила обработки персональных данных посетителей сайта.",
      noindex: true,
    },
    "/soglasie": {
      title: "Согласие на обработку персональных данных",
      description: "Условия согласия посетителя сайта на обработку персональных данных.",
      noindex: true,
    },
  };
  const entry = entries[path];
  return entry
    ? {
        title: entry.title,
        description: entry.description,
        alternates: { canonical: path },
        robots: entry.noindex ? { index: false, follow: true } : undefined,
      }
    : {};
}

export default async function ContentPage({ params }: Props) {
  const { slug } = await params;
  const config = await getSiteConfig();
  const pageServices = configuredServices(config);
  const path = pathFrom(slug);
  const service = slug[0] === "uslugi" && slug.length === 2 ? pageServices.find((item) => item.slug === slug[1]) : undefined;
  if (service) return <ServicePage service={service} config={config} />;
  if (path === "/ob-avtore") return <AboutPage config={config} />;
  if (path === "/stoimost") return <PricingPage config={config} />;
  if (path === "/kontakty") return <ContactsPage config={config} />;
  if (path === "/praktika") return <CasesPage config={config} />;
  if (path === "/cookies") return <CookiePage config={config} />;
  if (path === "/politika") return <PolicyPage consent={false} config={config} />;
  if (path === "/soglasie") return <PolicyPage consent config={config} />;
  notFound();
}

async function CasesPage({ config }: { config: SiteConfig }) {
  return (
    <SiteShell config={config}>
      <section className="inner-hero inner-hero--short cases-hero">
        <Breadcrumbs current="Практические ситуации" />
        <div className="inner-hero-grid">
          <div>
            <p className="eyebrow">Как может выглядеть работа</p>
            <h1>Практические ситуации</h1>
            <p className="inner-lead">
              Девять типовых задач, с которыми обращаются в семейных,
              наследственных и имущественных вопросах. Без обещаний заранее —
              с понятным порядком анализа и важными ограничениями.
            </p>
            <a className="questions-link" href="#voprosy"><span>Посмотреть вопросы и ответы</span><span aria-hidden="true">→</span></a>
          </div>
          <aside className="service-summary cases-summary">
            <span>Направления</span><b>3</b>
            <span>Ситуации</span><b>9</b>
            <small>Каждое дело индивидуально. Итог зависит от документов, фактов и позиции другой стороны.</small>
          </aside>
        </div>
      </section>

      <section className="section cases-overview" aria-labelledby="cases-overview-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Выберите тему</p>
            <h2 id="cases-overview-title">Сначала — узнать свою ситуацию</h2>
          </div>
          <p>
            Это не описания конкретных выигранных дел и не гарантия результата.
            Материалы помогают понять возможный порядок действий до консультации.
          </p>
        </div>
        <nav className="case-category-nav" aria-label="Разделы практических ситуаций">
          {caseCategories.map((category) => (
            <a key={category.id} href={`#${category.id}`}>{category.label}</a>
          ))}
        </nav>
      </section>

      {caseCategories.map((category) => {
        const items = practiceCases.filter((item) => item.category === category.id);
        return (
          <section className="section case-category" id={category.id} key={category.id}>
            <div className="case-category-heading">
              <div>
                <p className="eyebrow">{category.label}</p>
                <h2>{category.title}</h2>
              </div>
              <p>{category.description}</p>
            </div>
            <div className="case-grid">
              {items.map((item) => (
                <article className="case-card" key={item.id}>
                  <div className="case-card-topline">
                    <span>{item.number}</span>
                    <span>{category.label}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <dl>
                    <div><dt>Ситуация</dt><dd>{item.situation}</dd></div>
                    <div><dt>Подход</dt><dd>{item.approach}</dd></div>
                    <div><dt>Важно</dt><dd>{item.important}</dd></div>
                  </dl>
                  <OpenLeadButton
                    className="button--text"
                    label="Обсудить похожую ситуацию"
                    service={item.title}
                  />
                </article>
              ))}
            </div>
          </section>
        );
      })}

      <section className="section practice-questions" id="voprosy" aria-labelledby="questions-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Разборы ситуаций</p>
            <h2 id="questions-title">Вопросы и ответы</h2>
          </div>
          <p>Здесь собраны типовые примеры и ответы на вопросы. Ситуации читателей публикуются только после обезличивания.</p>
        </div>
        <AnswerList items={await publishedAnswers()} />
        <QuestionButton />
      </section>

      <section className="section case-disclaimer">
        <div>
          <p className="eyebrow">Почему нет обещанного результата</p>
          <h2>Правовая позиция начинается с документов</h2>
        </div>
        <p>
          Даже внешне похожие ситуации отличаются сроками, составом имущества,
          доказательствами и действиями участников. На первичном разборе можно
          определить риски, недостающие документы и следующий практический шаг.
        </p>
        <OpenLeadButton label="Оставить заявку" />
      </section>
    </SiteShell>
  );
}

function Breadcrumbs({ current }: { current: string }) {
  return (
    <nav className="breadcrumbs" aria-label="Хлебные крошки">
      <Link href="/">Главная</Link><span>→</span><span>{current}</span>
    </nav>
  );
}

function ServicePage({ service, config }: { service: (typeof services)[number]; config: SiteConfig }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: service.title,
        description: service.lead,
        provider: { "@id": `${siteUrl}/#legal-service` },
        areaServed: "Россия",
        offers: { "@type": "Offer", priceCurrency: "RUB", description: service.price },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Главная", item: siteUrl },
          {
            "@type": "ListItem",
            position: 2,
            name: service.short,
            item: `${siteUrl}/uslugi/${service.slug}`,
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: service.faq.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer },
        })),
      },
    ],
  };

  return (
    <SiteShell config={config}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <section className="inner-hero">
        <Breadcrumbs current={service.short} />
        <div className="inner-hero-grid">
          <div>
            <p className="eyebrow">{service.eyebrow}</p>
            <h1>{service.title}</h1>
            <p className="inner-lead">{service.lead}</p>
            <div className="hero-actions">
              <OpenLeadButton />
              <a className="button button--outline" href="#details">Что входит</a>
            </div>
          </div>
          <aside className="service-summary">
            <span>Стоимость</span><b>{service.price}</b>
            <span>Срок ответа</span><b>{service.timeline}</b>
            <small>Точная стоимость определяется после изучения ситуации.</small>
          </aside>
        </div>
      </section>

      <section className="section detail-grid" id="details">
        <div>
          <p className="eyebrow">Когда стоит обратиться</p>
          <h2>Ситуации, с которыми я работаю</h2>
          <ul className="check-list">
            {service.audience.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
        <div className="paper-card">
          <p className="eyebrow">В услугу входит</p>
          <ul className="included-list">
            {service.includes.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      </section>

      <section className="section service-result">
        <p className="eyebrow">Результат работы</p>
        <blockquote>{service.result}</blockquote>
      </section>

      <section className="section process">
        <div className="section-heading">
          <div><p className="eyebrow">Порядок работы</p><h2>От вопроса к юридически устойчивому решению</h2></div>
        </div>
        <div className="process-grid">
          {service.steps.map((step, index) => (
            <article key={step.title}>
              <span>0{index + 1}</span><h3>{step.title}</h3><p>{step.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section faq">
        <div><p className="eyebrow">Коротко о главном</p><h2>Частые вопросы</h2></div>
        <div className="faq-list">
          {service.faq.map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary><p>{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="section consultation">
        <div><p className="eyebrow">Следующий шаг</p><h2>Получите первичную оценку ситуации</h2><p>Оставьте контакты и коротко опишите задачу. Ответ — в ближайшее рабочее время.</p></div>
        <LeadForm service={service.title} contactDetails={config.contacts} />
      </section>
    </SiteShell>
  );
}

function AboutPage({ config }: { config: SiteConfig }) {
  return (
    <SiteShell config={config}>
      <section className="inner-hero inner-hero--short">
        <Breadcrumbs current="Обо мне" />
        <p className="eyebrow">Евгения Геннадьевна Бычихина</p>
        <h1>Юрист, который понимает судебный процесс изнутри</h1>
        <p className="inner-lead">
          Моя специализация — гражданское право: семейные и наследственные споры,
          недвижимость, сделки и взыскание задолженности.
        </p>
      </section>
      <section className="section biography">
        <div className="paper-card">
          <p className="eyebrow">Образование</p>
          <h2 className="card-heading">РАНХиГС, юридический факультет</h2>
          <p>Гражданско-правовая специализация, квалификация «юрист», 2014 год.</p>
        </div>
        <div>
          <p className="eyebrow">Профессиональный путь</p>
          <h2>Частная практика, адвокатская коллегия и судебная система</h2>
          <p>
            Профессиональный опыт включает частную юридическую практику, работу
            в судебной системе (районный суд, мировой суд) и адвокатуре.
          </p>
          <p>
            Этот путь сформировал практический взгляд на доказательства,
            процессуальные сроки, организацию судебного дела и исполнение решений.
          </p>
        </div>
      </section>
      <section className="section values-grid">
        {[
          ["Ясность", "Объясняю правовую ситуацию обычным языком и фиксирую следующие шаги."],
          ["Обоснованность", "Не обещаю результат без анализа документов и судебных рисков."],
          ["Организованность", "Контролирую сроки, документы и движение дела по этапам."],
          ["Деликатность", "Бережно работаю с конфиденциальными и эмоционально сложными вопросами."],
        ].map(([title, text]) => <article key={title}><h3>{title}</h3><p>{text}</p></article>)}
      </section>
      <section className="section consultation">
        <div><p className="eyebrow">Знакомство</p><h2>Обсудим вашу задачу</h2><p>Начнем с короткого описания ситуации и списка имеющихся документов.</p></div>
        <LeadForm contactDetails={config.contacts} />
      </section>
    </SiteShell>
  );
}

function PricingPage({ config }: { config: SiteConfig }) {
  const items = configuredPricing(config);
  return (
    <SiteShell config={config}>
      <section className="inner-hero inner-hero--short">
        <Breadcrumbs current="Стоимость" />
        <p className="eyebrow">Прозрачный бюджет</p>
        <h1>Стоимость юридических услуг</h1>
        <p className="inner-lead">
          До начала работы вы получаете описание объема, этапов и стоимости.
          Цены ниже — ориентиры; точная сумма зависит от документов и сложности.
        </p>
      </section>
      <section className="section pricing-list">
        {items.map(({ id, title, text, price }) => (
          <article key={id}>
            <div><h2 className="row-heading">{title}</h2><p>{text}</p></div>
            <b>{price}</b>
            <OrderButton service={title} />
          </article>
        ))}
      </section>
      <section className="section pricing-note">
        <div><h2>Можно оплачивать работу по этапам</h2><p>Для объемных дел стоимость делится на согласованные этапы: анализ, подготовка позиции, подача документов, заседания и исполнение.</p></div>
        <OpenLeadButton className="button--outline" label="Задать вопрос о стоимости" service="Вопрос о стоимости" submitLabel="Отправить вопрос" />
      </section>
    </SiteShell>
  );
}

function ContactsPage({ config }: { config: SiteConfig }) {
  const { contacts } = config;
  return (
    <SiteShell config={config}>
      <section className="inner-hero inner-hero--short">
        <Breadcrumbs current="Контакты" />
        <div className="contacts-grid">
          <div>
            <p className="eyebrow">Связаться</p>
            <h1>Удобным для вас способом</h1>
            <p className="inner-lead">{contacts.workFormat}</p>
          </div>
          <div className="contact-cards">
            <a href={`tel:${contacts.phone}`}><span>Телефон</span><b>{contacts.phoneDisplay}</b></a>
            <a href={`mailto:${contacts.email}`}><span>Электронная почта</span><b>{contacts.email}</b></a>
            <a href={contacts.max} target="_blank" rel="noreferrer"><span>MAX</span><b>Написать в MAX ↗</b></a>
            <a href={contacts.telegram} target="_blank" rel="noreferrer"><span>Telegram</span><b>Написать в Telegram ↗</b></a>
            <div>
              <span className="contact-address-label">Адрес</span>
              <address>
                <p>{meetingAddress(contacts.location)}</p>
                <p>Приём по предварительной договорённости</p>
              </address>
            </div>
          </div>
        </div>
      </section>
      <section className="section consultation">
        <div>
          <p className="eyebrow">Заявка</p>
          <h2>Опишите ваш вопрос</h2>
        </div>
        <div className="paper-card">
          <LeadForm contactDetails={contacts} />
        </div>
      </section>
    </SiteShell>
  );
}

function CookiePage({ config }: { config: SiteConfig }) {
  const { contacts } = config;
  return (
    <SiteShell config={config}>
      <article className="legal-page">
        <Breadcrumbs current="Политика использования cookie" />
        <p className="eyebrow">Правовая информация</p>
        <h1>Политика использования cookie</h1>
        <p>Сайт legservice.ru. Оператор — Бычихина Евгения Геннадьевна. Редакция от 22 декабря 2026 года.</p>
        <h2>Что сохраняет сайт</h2>
        <p>Cookie — небольшие файлы, которые браузер сохраняет для сайта. В разделе управления технический cookie поддерживает вход до восьми часов. Выбор аналитики сохраняется в localStorage до изменения или очистки данных сайта. В sessionStorage до закрытия вкладки сохраняются страница входа, источник перехода и метки UTM. При отправке формы они поступают вместе с заявкой для учёта источника.</p>
        <h2>Яндекс Метрика</h2>
        <p>Если вы выбрали «Продолжить», ООО «Яндекс» с помощью Яндекс Метрики обрабатывает идентификаторы cookie, IP-адрес, сведения об устройстве и браузере, просмотрах, переходах и действиях на сайте для статистики посещений. Вебвизор отключён. В цели не передаются введённые в формы имя, телефон и текст обращения. <a href="https://yandex.ru/legal/confidential/">Политика Яндекса</a>.</p>
        <p>Например, _ym_uid различает посетителей в течение года, а _ym_isad проверяет наличие блокировщика рекламы и хранится 20 часов. <a href="https://yandex.ru/support/metrica/ru/general/cookie-usage">Перечень файлов и сроки хранения у Яндекса</a>.</p>
        <h2>Как изменить выбор</h2>
        <p>Чтобы отказаться, выберите «Без аналитики». Формы останутся доступны. Изменить решение можно в разделе «Настройки cookie» внизу страницы. Ранее сохранённые cookie можно очистить в браузере.</p>
        <p>Подробности об обработке данных и ваших правах — в <Link href="/politika">политике конфиденциальности</Link>. Контакт оператора — <a href={`mailto:${contacts.email}`}>{contacts.email}</a>.</p>
      </article>
    </SiteShell>
  );
}

function PolicyPage({ consent, config }: { consent: boolean; config: SiteConfig }) {
  const { contacts } = config;
  const title = consent
    ? "Согласие на обработку персональных данных"
    : "Политика конфиденциальности";
  return (
    <SiteShell config={config}>
      <article className="legal-page">
        <Breadcrumbs current={title} />
        <p className="eyebrow">Правовая информация</p>
        <h1>{title}</h1>
        {consent ? (
          <>
            <p>Отмечая поле согласия на обработку данных в форме, пользователь свободно, своей волей и в своем интересе дает согласие Евгении Геннадьевне Бычихиной на обработку указанных им персональных данных.</p>
            <h2>1. Состав данных</h2>
            <p>Имя, телефон, дополнительный контакт и предпочтительный способ связи, услуга, текст обращения, дата, время и формат встречи, отметка о согласии, страница входа, источник перехода и метки кампании.</p>
            <h2>2. Цель обработки</h2>
            <p>Обработка обращения, обратная связь, согласование консультации, подготовка предложения о юридической помощи и учёт источника обращения. Для формы «Задать вопрос» также проводится отбор вопросов и подготовка обезличенного ответа. Разрешение на публикацию оформляется отдельно.</p>
            <h2>3. Действия с данными</h2>
            <p>Сбор, запись, систематизация, хранение, уточнение, использование, обезличивание, передача провайдерам хостинга и электронной почты для хранения и доставки заявки оператору, блокирование, удаление и уничтожение. Обработка ведётся с использованием средств автоматизации и без них.</p>
            <h2>4. Срок и отзыв</h2>
            <p>Согласие действует до достижения цели либо его отзыва. Отозвать согласие можно письмом на <a href={`mailto:${contacts.email}`}>{contacts.email}</a>.</p>
          </>
        ) : (
          <>
            <p>Оператор персональных данных посетителей legservice.ru — Бычихина Евгения Геннадьевна. Связаться с оператором можно по адресу <a href={`mailto:${contacts.email}`}>{contacts.email}</a>. Редакция от 22 декабря 2026 года.</p>
            <h2>1. Какие данные обрабатываются</h2>
            <p>В заявке, вопросе и при записи нужны имя и телефон. Можно указать дополнительный контакт и выбрать способ связи. Также обрабатываются содержание обращения, услуга, параметры встречи, время, отметки о согласии, страница входа, источник перехода и метки кампании. Не включайте в заявку сведения о здоровье, документы и данные других людей.</p>
            <h2>2. Цели и основания</h2>
            <p>На основании <Link href="/soglasie">отдельного согласия</Link> оператор отвечает на обращение, согласует консультацию, готовит обезличенный разбор вопроса и учитывает источник обращения. Для заключения договора по вашей инициативе и его исполнения используются необходимые для этого данные. Для защиты сайта от злоупотреблений обрабатываются технические сведения о запросах, в том числе IP-адрес и его хеш, в законных интересах оператора с учётом ваших прав.</p>
            <h2>3. Передача и хранение</h2>
            <p>Заявки, записи и вопросы хранятся в базе данных на хостинге Timeweb. При включённой доставке по электронной почте оператор получает содержание заявки через почтовый сервис (DashaMail при использовании этого канала). В уведомления Telegram, MAX и webhook текст обращения и контакты не включаются. Для ответа используется согласованный канал связи.</p>
            <p>Оператор собирает, записывает, систематизирует, хранит, уточняет и использует данные с автоматизацией и без неё. По достижении цели или отзыве согласия обработка прекращается, данные уничтожаются в течение 30 дней, если закон или договор не дают основания продолжить обработку. При наличии такого основания данные хранятся до его прекращения.</p>
            <h2>4. Права пользователя</h2>
            <p>Пользователь может запросить сведения об обработке, уточнение, блокирование или удаление данных, а также отозвать согласие по адресу <a href={`mailto:${contacts.email}`}>{contacts.email}</a>.</p>
            <h2>5. Безопасность</h2>
            <p>Журнал заявок доступен после авторизации. Сайт использует HTTPS и ограничивает частоту запросов. Вы можете обжаловать действия оператора в Роскомнадзоре или суде.</p>
            <h2 id="cookies">6. Cookie и Яндекс Метрика</h2>
            <p>Аналитика включается только с вашего согласия. О технических файлах, хранилищах браузера и порядке отказа читайте в <Link href="/cookies">политике использования cookie</Link>.</p>
            <h2 id="publication">7. Обезличенные разборы вопросов</h2>
            <p>Только в форме «Задать вопрос» вы отдельно разрешаете подготовить и разместить в открытом разделе <Link href="/praktika#voprosy">«Практика»</Link> обезличенный пересказ ситуации с ответом юриста. Редакция разрешения — qa-v1. Для частного обращения без публикации используйте заявку или запись на консультацию.</p>
            <p>Перед публикацией юрист убирает имена, контакты, адреса, реквизиты и сочетания обстоятельств, по которым можно узнать участников. Если идентификацию исключить нельзя, материал не публикуется. Разрешение не распространяется на публикацию персональных данных.</p>
            <p>Публикация не гарантируется. Чтобы отозвать разрешение до размещения или попросить снять материал, напишите на <a href={`mailto:${contacts.email}`}>{contacts.email}</a>. Укажите дату обращения или ссылку на разбор.</p>
          </>
        )}
      </article>
    </SiteShell>
  );
}
