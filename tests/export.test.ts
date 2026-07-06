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
    expect(md).toContain("[Yosemite](https://a.com)");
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
});
