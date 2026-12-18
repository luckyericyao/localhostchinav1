import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PhotographCredit } from "@/components/PhotographCredit";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { chinaRoutePages, futureChinaJourneys } from "@/lib/content";
import { discoveryChapters } from "@/lib/discovery";
import { buildLocalhostPageMetadata } from "@/lib/metadata";

export const metadata: Metadata = buildLocalhostPageMetadata({
  title: "China Routes — Localhost Global",
  description:
    "Compare four active private China routes by cultural focus, length, arrival point and pace.",
  image: "/images/real-ancient-china-hero.png",
  imageAlt:
    "A quiet ancient Chinese stone path leading through a restrained mountain landscape.",
  path: "/journeys",
  shareTitle: "Four Private Ways Into China"
});

type RoutePage = (typeof chinaRoutePages)[keyof typeof chinaRoutePages];
type SnapshotLabel = RoutePage["snapshot"][number]["label"];

function snapshotValue(route: RoutePage, label: SnapshotLabel) {
  return route.snapshot.find((item) => item.label === label)?.value || "To be shaped";
}

const journeysInquiryHref =
  "/inquiry?type=traveler&sourcePage=%2Fjourneys&sourceLabel=China%20Routes%20page";

export default function JourneysPage() {
  const activeJourneys = discoveryChapters.map((chapter) => {
    const { slug } = chapter;
    const route = chinaRoutePages[slug];
    return {
      chapter,
      facts: [
        { id: `${slug}-best-for`, label: "Highlights", value: snapshotValue(route, "Best For") },
        {
          id: `${slug}-length-entry`,
          label: "Length and arrival",
          value: `${snapshotValue(route, "Ideal Length")} · ${snapshotValue(route, "Entry")}`
        },
        { id: `${slug}-pace`, label: "Pace", value: snapshotValue(route, "Pace") }
      ]
    };
  });

  return (
    <>
      <SiteHeader discovery />
      <main id="main-content" tabIndex={-1} className="journeys-index">
        <section className="section journeys-decision-section">
          <header className="journeys-decision-header">
            <h1>Four routes into China.</h1>
            <div className="journeys-decision-copy">
              <Link
                className="text-link"
                data-focus-destination
                href="/china"
              >
                Explore the regions
              </Link>
            </div>
          </header>
          <div className="journey-comparison-grid">
            {activeJourneys.map(({ chapter, facts }) => (
              <Link
                aria-describedby={facts.map(({ id }) => `${id}-term ${id}-value`).join(" ")}
                aria-label={`View ${chapter.place}`}
                className="journey-comparison-card"
                data-focus-destination
                data-track-event="route_select"
                data-track-route={chapter.place}
                data-track-source="journeys_comparison"
                href={`/china/${chapter.slug}`}
                key={chapter.slug}
              >
                <span className="journey-comparison-media">
                  <Image
                    src={chapter.photograph.src}
                    alt={chapter.imageAlt}
                    fill
                    sizes="(max-width: 374px) 56px, (max-width: 389px) 68px, (max-width: 720px) 76px, (max-width: 1020px) and (max-height: 819px) 100px, (max-width: 1020px) 50vw, (max-width: 1292px) 25vw, 282px"
                    style={{ objectPosition: "imagePosition" in chapter ? chapter.imagePosition : "center" }}
                  />
                </span>
                <div className="journey-comparison-copy">
                  <h2>
                    {chapter.place}
                    {chapter.slug === "shanxi" && <span className="journey-comparison-kicker">Flagship</span>}
                    <span aria-hidden="true" className="journey-comparison-arrow">→</span>
                  </h2>
                  <dl className="journey-comparison-meta">
                    {facts.map(({ id, label, value }) => (
                      <div key={id}>
                        <dt id={`${id}-term`}>{label}</dt>
                        <dd id={`${id}-value`}>{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </Link>
            ))}
          </div>
          <details className="journey-photo-credits">
            <summary>Photography credits</summary>
            <ul>
              {discoveryChapters.map(({ slug, imageCaption, photograph }) => (
                <li key={slug}>
                  <strong>{imageCaption}</strong>
                  <PhotographCredit photograph={photograph} />
                </li>
              ))}
            </ul>
          </details>
        </section>

        <section className="section section--stone journeys-future-section">
          <h2>In development</h2>
          <ul className="journeys-future-list">
            {futureChinaJourneys.map((journey) => (
              <li key={journey.place}>{journey.place}</li>
            ))}
          </ul>
        </section>

        <section className="discovery-conversation">
          <p className="eyebrow">A conversation</p>
          <h2>A first direction is enough.</h2>
          <p>Tell us how much time you have and what caught your eye. If two places appeal to you, we can help you choose where to start.</p>
          <div className="discovery-context-links">
            <Link
              className="text-link"
              data-track-event="request_route"
              data-track-source="journeys_final"
              href={journeysInquiryHref}
            >
              Begin a conversation
            </Link>
            <Link className="text-link" data-focus-destination href="/china">
              Return to China
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter discovery />
    </>
  );
}
