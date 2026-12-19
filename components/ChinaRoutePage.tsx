import Image from "next/image";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { discoveryChapters } from "@/lib/discovery";
import { resolveImageSource } from "@/lib/image";

type RouteBlock = {
  title: string;
  copy: string;
};

type SnapshotItem = {
  label: string;
  value: string;
};

type RouteGalleryImage = {
  alt: string;
  copy: string;
  src: string;
  title: string;
  credit?: { author: string; source: string; license: string; licenseUrl: string };
};

type RouteGallery = {
  body: string;
  eyebrow: string;
  images: readonly RouteGalleryImage[];
  title: string;
};

export type ChinaRoutePageContent = {
  eyebrow: string;
  title: string;
  sampleDayTitle: string;
  sampleDayNote: string;
  image: string;
  alt: string;
  body: string;
  routeNote?: string;
  opens: readonly RouteBlock[];
  rhythm: readonly string[];
  hostHelps: readonly string[];
  handles: readonly string[];
  snapshot: readonly SnapshotItem[];
  gallery?: RouteGallery;
  sampleDay: readonly RouteBlock[];
  hostChanges: readonly string[];
  themes: readonly string[];
  practicalNotes: readonly string[];
  fit: {
    question: string;
    guidance: string;
    alternative: (typeof discoveryChapters)[number]["slug"];
    reason: string;
  };
  ctaLabel: string;
  final: string;
};

type ChinaRoutePageProps = {
  route: ChinaRoutePageContent;
};

function routeInquiryContext(route: ChinaRoutePageContent) {
  if (route.title.includes("Shanxi")) {
    return {
      href: "/inquiry?type=traveler&route=shanxi&sourcePage=%2Fchina%2Fshanxi&sourceLabel=Shanxi%20route%20page"
    };
  }

  if (route.title.includes("Shaolin")) {
    return {
      href: "/inquiry?type=traveler&route=shaolin&sourcePage=%2Fchina%2Fshaolin&sourceLabel=Shaolin%20route%20page"
    };
  }

  if (route.title.includes("Shanghai")) {
    return {
      href: "/inquiry?type=traveler&route=shanghai&sourcePage=%2Fchina%2Fshanghai&sourceLabel=Shanghai%20route%20page"
    };
  }

  return {
    href: "/inquiry?type=traveler&route=huizhou&sourcePage=%2Fchina%2Fhuizhou&sourceLabel=Huizhou%20route%20page"
  };
}

function RouteFacts({ items }: { items: SnapshotItem[] }) {
  return (
    <dl className="route-decision-facts">
      {items.map((item) => (
        <div key={item.label}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ChinaRoutePage({ route }: ChinaRoutePageProps) {
  const inquiry = routeInquiryContext(route);
  const place = route.title.split(" —")[0];
  const chapter = discoveryChapters.find((item) => item.place === place);
  const otherChapters = discoveryChapters.filter((item) => item.place !== place);
  const alternative = otherChapters.find((item) => item.slug === route.fit.alternative);
  const decisionFacts = route.snapshot.filter(({ label }) =>
    ["Ideal Length", "Entry", "Pace", "Physical Demand"].includes(label)
  );
  const planningFacts = [
    ...route.snapshot.filter(({ label }) => ["Season", "Comfort", "Host Role"].includes(label)),
    { label: "Possible themes", value: route.themes.join(" · ") }
  ];

  return (
    <>
      <SiteHeader tone="transparent" discovery />
      <main
        id="main-content"
        tabIndex={-1}
        className="discovery-route"
        data-route-page={place}
        data-track-route={place}
        data-track-source="route_page"
      >
        <section className="chapter-opening" aria-labelledby="chapter-title">
          {/* The local AVIF already fits a full-height portrait crop. */}
          <Image
            src={resolveImageSource(route.image)}
            alt={route.alt}
            fill
            fetchPriority="high"
            priority
            unoptimized
            className="chapter-opening-image"
          />
          <div className="chapter-opening-shade" />
          <div className="chapter-opening-copy">
            <p className="eyebrow">{route.eyebrow}</p>
            <h1 id="chapter-title">{place}</h1>
            <p>{chapter?.introduction || route.body}</p>
            {route.gallery ? (
              <a className="discovery-explore" href="#chapter-places">
                Begin with the places <span aria-hidden="true">↓</span>
              </a>
            ) : null}
          </div>
          <p className="chapter-opening-setting">{chapter?.setting}</p>
        </section>

        {route.gallery ? (
          <section className="section route-gallery-section" id="chapter-places" aria-labelledby="chapter-places-title" tabIndex={-1}>
            <div className="section-heading">
              <p className="eyebrow">{route.gallery.eyebrow}</p>
              <h2 id="chapter-places-title">{route.gallery.title}</h2>
              <p>{route.gallery.body}</p>
            </div>
            <div className={`route-gallery-grid${route.gallery.images.length === 3 ? " route-gallery-grid--three" : ""}`}>
              {route.gallery.images.map((image, index) => (
                <article
                  className={`route-gallery-card${index === 0 ? " route-gallery-card--featured" : ""}`}
                  key={image.src}
                >
                  <div className="route-gallery-media">
                    <Image
                      src={resolveImageSource(image.src)}
                      alt={image.alt}
                      fill
                      fetchPriority="low"
                      sizes={route.gallery!.images.length === 3 ? "(min-width: 900px) 33vw, 100vw" : index === 0 ? "(min-width: 900px) 56vw, 100vw" : "(min-width: 900px) 28vw, 100vw"}
                    />
                  </div>
                  <div className="route-gallery-copy">
                    <h3>{image.title}</h3>
                    <p>{image.copy}</p>
                    {image.credit ? (
                      <p className="route-photo-credit">
                        Photo: <a href={image.credit.source}>{image.credit.author}</a>
                        {" · "}<a href={image.credit.licenseUrl}>{image.credit.license}</a>
                        {" · Cropped and toned for display."}
                      </p>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
            <p className="scope-note">Photographs are credited place references, not records of a Localhost-hosted journey. Visits and any private access are confirmed separately.</p>
          </section>
        ) : null}

        <section className="section route-read-section" aria-labelledby="sample-day-title">
          <header>
            <p className="eyebrow">Example Rhythm</p>
            <h2 id="sample-day-title">{route.sampleDayTitle}</h2>
            <p className="sample-day-note">{route.sampleDayNote}</p>
          </header>
          <div className="chapter-rhythm">
            {route.sampleDay.map((item) => (
              <article className="support-detail-card" key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.copy}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section section--stone route-decision-section" aria-labelledby="route-fit-title">
          <div className="route-decision-shell">
            <header className="route-decision-header">
              <div>
                <p className="eyebrow">Route fit · {place}</p>
                <h2 id="route-fit-title">{route.fit.question}</h2>
              </div>
              <div className="route-decision-intro">
                <p>{route.fit.guidance}</p>
                <Link className="text-link" data-focus-destination href="/journeys">Compare the four routes</Link>
              </div>
            </header>

            <RouteFacts items={decisionFacts} />

            <details className="route-planning">
              <summary>Season, comfort and local support</summary>
              <RouteFacts items={planningFacts} />
            </details>

            {alternative && (
              <div className="route-alternative">
                <p>{route.fit.reason}</p>
                <Link
                  className="text-link"
                  data-focus-destination
                  data-track-event="route_select"
                  data-track-route={alternative.place}
                  data-track-source="route_fit"
                  href={`/china/${alternative.slug}`}
                >
                  Explore {alternative.place} <span aria-hidden="true">→</span>
                </Link>
              </div>
            )}
          </div>
        </section>

        <section className="section section--stone">
          <div className="section-heading section-heading--center">
            <p className="eyebrow">Host & Support</p>
            <h2>Know who joins you, and what is agreed.</h2>
            <p>
              Host time, transport, costs, and support are clarified before
              confirmation. A local host and a driver are separate roles.
            </p>
          </div>
          <div className="support-card-grid support-card-grid--three">
            <article className="support-detail-card">
              <h3>Where a host helps</h3>
              <ul className="clean-list">
                {route.hostHelps.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
            <article className="support-detail-card">
              <h3>What we agree before confirmation</h3>
              <ul className="clean-list">
                {[
                  "When the host joins you, and when you travel independently.",
                  "Transport arrangements and the separate roles of host and driver.",
                  "Fees, third-party costs, availability, and cancellation terms.",
                  "Your point of contact, reply window, and support boundaries."
                ].map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
            <article className="support-detail-card">
              <h3>Practical notes</h3>
              <ul className="clean-list">
                {route.practicalNotes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          </div>
        </section>

        <section className="section final-section">
          <div className="section-heading">
            <p className="eyebrow">Private Route Inquiry</p>
            <h2>Discuss the route before making plans.</h2>
          </div>
          <div className="editorial-copy">
            <p>{route.final}</p>
            <div className="inline-actions">
              <Link
                className="text-link"
                data-track-event="request_route"
                data-track-route={place}
                data-track-source="route_final"
                href={inquiry.href}
              >
                {route.ctaLabel}
              </Link>
              <Link className="text-link" href="/travelers">
                For travelers
              </Link>
            </div>
          </div>
          <nav className="chapter-continuation" aria-label="Other China chapters">
            <p className="eyebrow">Continue exploring</p>
            <ul>
              {otherChapters.map((item) => (
                <li key={item.slug}>
                  <Link
                    className="chapter-continuation-link"
                    data-focus-destination
                    data-track-event="route_select"
                    data-track-route={item.place}
                    data-track-source="route_page"
                    href={`/china/${item.slug}`}
                  >
                    <span>{item.place}</span>
                    <span>{item.perspective}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </section>
      </main>
      <SiteFooter discovery />
    </>
  );
}
