import { describe, it, expect } from "vitest";
import { extractJson, layoutJsonSchema, parseLayoutSpec, VIEW_TYPES } from "@/lib/schema";

const validTable = {
  viewType: "comparison_table",
  title: "Parks",
  intro: "",
  sources: [{ index: 0, url: "https://a.com", title: "A" }],
  comparisonTable: {
    items: ["Yosemite", "Zion"],
    attributes: [{ name: "State", values: [{ value: "California", sourceIndex: 0 }, { value: "Utah" }] }],
  },
};

describe("parseLayoutSpec", () => {
  it("accepts a well-formed comparison_table", () => {
    const res = parseLayoutSpec(JSON.stringify(validTable));
    expect(res.ok).toBe(true);
    expect(res.spec?.viewType).toBe("comparison_table");
    expect(res.spec?.comparisonTable?.items.length).toBe(2);
  });

  it("rejects a spec whose payload doesn't match viewType", () => {
    const bad = { ...validTable, viewType: "itinerary" };
    const res = parseLayoutSpec(JSON.stringify(bad));
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/itinerary/);
  });

  it("rejects invalid JSON", () => {
    const res = parseLayoutSpec("not json at all");
    expect(res.ok).toBe(false);
  });

  it("tolerates prose and markdown fences around the JSON", () => {
    const wrapped = "Here is your layout:\n```json\n" + JSON.stringify(validTable) + "\n```\nEnjoy!";
    const res = parseLayoutSpec(wrapped);
    expect(res.ok).toBe(true);
  });

  it("defaults missing intro and flashcards", () => {
    const guide = {
      viewType: "study_guide",
      title: "Guide",
      sources: [],
      studyGuide: { sections: [{ heading: "S", points: [{ text: "p" }] }] },
    };
    const res = parseLayoutSpec(JSON.stringify(guide));
    expect(res.ok).toBe(true);
    expect(res.spec?.intro).toBe("");
    expect(res.spec?.studyGuide?.flashcards).toEqual([]);
  });

  it("accepts an object (already-parsed) as well as a string", () => {
    const res = parseLayoutSpec(validTable);
    expect(res.ok).toBe(true);
  });
});

describe("extractJson", () => {
  it("finds a balanced object ignoring braces inside strings", () => {
    const s = 'prefix {"a": "has } brace", "b": 1} suffix';
    expect(extractJson(s)).toBe('{"a": "has } brace", "b": 1}');
  });

  it("returns null when there is no object", () => {
    expect(extractJson("no braces here")).toBeNull();
  });
});

describe("layoutJsonSchema", () => {
  it("emits the full viewType enum when unforced", () => {
    const schema = layoutJsonSchema() as any;
    expect(schema.properties.viewType.enum).toEqual([...VIEW_TYPES]);
  });

  it("pins viewType when forced", () => {
    const schema = layoutJsonSchema("itinerary") as any;
    expect(schema.properties.viewType.enum).toEqual(["itinerary"]);
  });
});
