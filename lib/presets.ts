import { ViewType } from "./schema";

export interface Preset {
  id: string;
  label: string;
  goal: string;
  urls: string[];
  suggestedType?: ViewType;
}

// One-click demos that teach by example. All public Wikipedia pages so they
// load reliably and carry no IP concerns.
export const PRESETS: Preset[] = [
  {
    id: "parks",
    label: "Compare national parks",
    goal: "Compare these national parks for a summer trip — size, location, and what they're known for.",
    urls: [
      "https://en.wikipedia.org/wiki/Yosemite_National_Park",
      "https://en.wikipedia.org/wiki/Yellowstone_National_Park",
      "https://en.wikipedia.org/wiki/Zion_National_Park",
    ],
    suggestedType: "comparison_table",
  },
  {
    id: "languages",
    label: "Study guide: programming languages",
    goal: "Make a study guide comparing these programming languages — key features and paradigms — with flashcards.",
    urls: [
      "https://en.wikipedia.org/wiki/Python_(programming_language)",
      "https://en.wikipedia.org/wiki/Rust_(programming_language)",
      "https://en.wikipedia.org/wiki/Go_(programming_language)",
    ],
    suggestedType: "study_guide",
  },
  {
    id: "cities",
    label: "Trip plan across cities",
    goal: "Plan a 3-day itinerary hitting the highlights of these cities.",
    urls: [
      "https://en.wikipedia.org/wiki/Kyoto",
      "https://en.wikipedia.org/wiki/Osaka",
      "https://en.wikipedia.org/wiki/Nara",
    ],
    suggestedType: "itinerary",
  },
];
