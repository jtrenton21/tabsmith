import { describe, it, expect } from "vitest";
import { specToHtml, specToMarkdown } from "@/lib/export";
import { LayoutSpec } from "@/lib/schema";

const tableSpec: LayoutSpec = {
  viewType: "comparison_table",
  title: "Park Comparison",
  intro: "Three parks.",
  sources: [
    { index: 0, url: "https://a.com", title: "Yosemite" },
    { index: 1, url: "https://b.com", title: "Zion" },
  ],
  comparisonTable: {
    items: ["Yosemite", "Zion"],
    attributes: [{ name: "State", values: [{ value: "California", sourceIndex: 0 }, { value: "Utah", sourceIndex: 1 }] }],
  },
};

const boardSpec: LayoutSpec = {
  viewType: "summary_board",
  title: "Board",
  intro: "",
  sources: [{ index: 0, url: "https://x.com/<script>", title: "X & Co" }],
  summaryBoard: { cards: [{ title: "Card", body: "Body <b>with</b> markup & symbols", tag: "note", sourceIndex: 0 }] },
};

describe("specToMarkdown", () => {
  it("renders a comparison table with source footnotes", () => {
    const md = specToMarkdown(tableSpec);
    expect(md).toContain("# Park Comparison");
    expect(md).toContain("| | Yosemite | Zion |");
    expect(md).toContain("California [1]");
    expect(md).toContain("[Yosemite](https://a.com/)");
  });

  it("omits invalid source links in markdown exports", () => {
    const md = specToMarkdown({
      ...tableSpec,
      sources: [{ index: 0, url: "javascript:alert(1)", title: "Bad Link" }],
    });
    expect(md).toContain("1. Bad Link");
    expect(md).not.toContain("javascript:alert(1)");
  });
});

const itinerarySpec: LayoutSpec = {
  viewType: "itinerary",
  title: "Kyoto & Nara",
  intro: "",
  sources: [{ index: 0, url: "https://a.com", title: "Kyoto" }],
  itinerary: {
    days: [
      {
        title: "Day 1",
        items: [
          { time: "9:00", title: "Fushimi Inari", lat: 34.9671, lng: 135.7727, sourceIndex: 0 },
          { title: "Free afternoon" }, // no coordinates → no marker/link
        ],
      },
    ],
  },
};

describe("itinerary map export", () => {
  it("adds an OpenStreetMap link only for located items in Markdown", () => {
    const md = specToMarkdown(itinerarySpec);
    expect(md).toContain("mlat=34.9671&mlon=135.7727");
    // The non-located item has no map link.
    const freeLine = md.split("\n").find((l) => l.includes("Free afternoon"))!;
    expect(freeLine).not.toContain("📍");
  });

  it("embeds a Leaflet map in HTML when items have coordinates", () => {
    const html = specToHtml(itinerarySpec);
    expect(html).toContain('id="ts-map"');
    expect(html).toContain("leaflet@1.9.4/dist/leaflet.js");
    expect(html).toContain("34.9671");
  });

  it("omits the map when no itinerary item has coordinates", () => {
    const noCoords: LayoutSpec = {
      ...itinerarySpec,
      itinerary: { days: [{ title: "Day 1", items: [{ title: "Rest" }] }] },
    };
    const html = specToHtml(noCoords);
    expect(html).not.toContain('id="ts-map"');
    expect(html).not.toContain("leaflet");
  });
});

describe("specToHtml", () => {
  it("produces a standalone document with a table", () => {
    const html = specToHtml(tableSpec);
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain("<table>");
    expect(html).toContain("California");
    expect(html).toContain('class="chip"');
  });

  it("escapes HTML in user/model content to prevent injection", () => {
    const html = specToHtml(boardSpec);
    expect(html).toContain("Body &lt;b&gt;with&lt;/b&gt; markup &amp; symbols");
    expect(html).toContain("X &amp; Co");
    expect(html).not.toContain("<b>with</b>");
  });

  it("omits invalid source hrefs from HTML exports", () => {
    const html = specToHtml({
      ...boardSpec,
      sources: [{ index: 0, url: "javascript:alert(1)", title: "Bad Link" }],
    });
    expect(html).toContain("<li>Bad Link</li>");
    expect(html).not.toContain("javascript:alert(1)");
  });
});
