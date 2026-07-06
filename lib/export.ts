import { LayoutSpec, Source } from "./schema";

function sourceLabel(sources: Source[], idx?: number | null): string {
  if (idx === null || idx === undefined) return "";
  const s = sources.find((x) => x.index === idx);
  return s ? ` [${idx + 1}]` : "";
}

/** Render a spec as clean Markdown for copy-to-clipboard. */
export function specToMarkdown(spec: LayoutSpec): string {
  const out: string[] = [`# ${spec.title}`];
  if (spec.intro) out.push("", spec.intro);

  if (spec.viewType === "comparison_table" && spec.comparisonTable) {
    const t = spec.comparisonTable;
    out.push("", `| | ${t.items.join(" | ")} |`);
    out.push(`| --- | ${t.items.map(() => "---").join(" | ")} |`);
    for (const attr of t.attributes) {
      const cells = attr.values.map((c) => `${c.value}${sourceLabel(spec.sources, c.sourceIndex)}`);
      out.push(`| **${attr.name}** | ${cells.join(" | ")} |`);
    }
  } else if (spec.viewType === "itinerary" && spec.itinerary) {
    for (const day of spec.itinerary.days) {
      out.push("", `## ${day.title}`);
      for (const item of day.items) {
        const time = item.time ? `**${item.time}** — ` : "";
        const detail = item.detail ? ` — ${item.detail}` : "";
        out.push(`- ${time}${item.title}${detail}${sourceLabel(spec.sources, item.sourceIndex)}`);
      }
    }
  } else if (spec.viewType === "study_guide" && spec.studyGuide) {
    for (const section of spec.studyGuide.sections) {
      out.push("", `## ${section.heading}`);
      for (const p of section.points) out.push(`- ${p.text}${sourceLabel(spec.sources, p.sourceIndex)}`);
    }
    if (spec.studyGuide.flashcards.length) {
      out.push("", "## Flashcards");
      for (const f of spec.studyGuide.flashcards) {
        out.push(`- **Q:** ${f.front}  \n  **A:** ${f.back}${sourceLabel(spec.sources, f.sourceIndex)}`);
      }
    }
  } else if (spec.viewType === "summary_board" && spec.summaryBoard) {
    for (const card of spec.summaryBoard.cards) {
      out.push("", `## ${card.title}${card.tag ? ` (${card.tag})` : ""}`);
      out.push(`${card.body}${sourceLabel(spec.sources, card.sourceIndex)}`);
    }
  }

  if (spec.sources.length) {
    out.push("", "## Sources");
    spec.sources.forEach((s) => out.push(`${s.index + 1}. [${s.title}](${s.url})`));
  }
  out.push("", "_Generated with tabsmith._");
  return out.join("\n");
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

function chip(sources: Source[], idx?: number | null): string {
  if (idx === null || idx === undefined) return "";
  const s = sources.find((x) => x.index === idx);
  if (!s) return "";
  return ` <a class="chip" href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.title)}">${idx + 1}</a>`;
}

/** Render a fully self-contained, styled HTML document for the export button. */
export function specToHtml(spec: LayoutSpec): string {
  let body = "";

  if (spec.viewType === "comparison_table" && spec.comparisonTable) {
    const t = spec.comparisonTable;
    body += `<div class="scroll"><table><thead><tr><th></th>${t.items
      .map((i) => `<th>${esc(i)}</th>`)
      .join("")}</tr></thead><tbody>`;
    for (const attr of t.attributes) {
      body += `<tr><th scope="row">${esc(attr.name)}</th>${attr.values
        .map((c) => `<td>${esc(c.value)}${chip(spec.sources, c.sourceIndex)}</td>`)
        .join("")}</tr>`;
    }
    body += `</tbody></table></div>`;
  } else if (spec.viewType === "itinerary" && spec.itinerary) {
    for (const day of spec.itinerary.days) {
      body += `<section class="card"><h2>${esc(day.title)}</h2><ul class="timeline">`;
      for (const item of day.items) {
        body += `<li>${item.time ? `<span class="time">${esc(item.time)}</span>` : ""}<strong>${esc(
          item.title,
        )}</strong>${item.detail ? `<p>${esc(item.detail)}</p>` : ""}${chip(spec.sources, item.sourceIndex)}</li>`;
      }
      body += `</ul></section>`;
    }
  } else if (spec.viewType === "study_guide" && spec.studyGuide) {
    for (const section of spec.studyGuide.sections) {
      body += `<section class="card"><h2>${esc(section.heading)}</h2><ul>`;
      for (const p of section.points) body += `<li>${esc(p.text)}${chip(spec.sources, p.sourceIndex)}</li>`;
      body += `</ul></section>`;
    }
    if (spec.studyGuide.flashcards.length) {
      body += `<section class="card"><h2>Flashcards</h2><div class="cards">`;
      for (const f of spec.studyGuide.flashcards) {
        body += `<div class="flash"><strong>${esc(f.front)}</strong><p>${esc(f.back)}</p>${chip(
          spec.sources,
          f.sourceIndex,
        )}</div>`;
      }
      body += `</div></section>`;
    }
  } else if (spec.viewType === "summary_board" && spec.summaryBoard) {
    body += `<div class="cards">`;
    for (const card of spec.summaryBoard.cards) {
      body += `<div class="card"><h2>${esc(card.title)}</h2>${
        card.tag ? `<span class="tag">${esc(card.tag)}</span>` : ""
      }<p>${esc(card.body)}</p>${chip(spec.sources, card.sourceIndex)}</div>`;
    }
    body += `</div>`;
  }

  const sourcesHtml = spec.sources.length
    ? `<section class="sources"><h2>Sources</h2><ol>${spec.sources
        .map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`)
        .join("")}</ol></section>`
    : "";

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(spec.title)} — tabsmith</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #0A0A0B; color: #ECECEE; font: 16px/1.6 -apple-system, system-ui, "Segoe UI", sans-serif; }
  main { max-width: 960px; margin: 0 auto; padding: 48px 20px 80px; }
  h1 { font-size: 2rem; margin: 0 0 8px; letter-spacing: -0.02em; }
  h2 { font-size: 1.15rem; margin: 0 0 12px; }
  .intro { color: #9A9AA3; margin: 0 0 32px; }
  .card { background: #141417; border: 1px solid rgba(255,255,255,0.08); border-radius: 14px; padding: 20px; margin: 0 0 16px; }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px; }
  .scroll { overflow-x: auto; border: 1px solid rgba(255,255,255,0.08); border-radius: 14px; }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; padding: 12px 14px; border-bottom: 1px solid rgba(255,255,255,0.06); vertical-align: top; }
  thead th { background: #141417; position: sticky; top: 0; }
  th[scope=row] { color: #9A9AA3; font-weight: 600; white-space: nowrap; }
  ul { margin: 0; padding-left: 18px; } li { margin: 6px 0; }
  .timeline { list-style: none; padding: 0; } .timeline .time { display: inline-block; min-width: 64px; color: #7C8BFF; font-weight: 600; }
  .timeline li { padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.05); } .timeline p { margin: 4px 0 0; color: #9A9AA3; }
  .flash strong { display: block; margin-bottom: 6px; } .flash p { margin: 0; color: #9A9AA3; }
  .tag { display: inline-block; font-size: 0.72rem; color: #7C8BFF; background: rgba(124,139,255,0.14); padding: 2px 8px; border-radius: 999px; margin-bottom: 8px; }
  .chip { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 5px; margin-left: 4px; font-size: 0.7rem; color: #7C8BFF; background: rgba(124,139,255,0.14); border-radius: 999px; text-decoration: none; vertical-align: super; }
  .sources { margin-top: 32px; color: #9A9AA3; } .sources a { color: #7C8BFF; }
  footer { margin-top: 40px; color: #5C5C66; font-size: 0.85rem; }
  a { color: #7C8BFF; }
</style></head>
<body><main>
<h1>${esc(spec.title)}</h1>
${spec.intro ? `<p class="intro">${esc(spec.intro)}</p>` : ""}
${body}
${sourcesHtml}
<footer>Generated with <a href="https://trentonliebman.com" target="_blank" rel="noopener">tabsmith</a>.</footer>
</main></body></html>`;
}
