import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { DIAGRAM_RENDERERS } from "./diagrams.mjs";

const VALID_THEMES = new Set(["clean-white", "warm-editorial", "whiteboard-notes"]);
const VALID_SIZES = new Set(["1638x2048", "1080x1350"]);
const VALID_DIAGRAMS = new Set(Object.keys(DIAGRAM_RENDERERS));

function reqString(obj, key, ctx, errors) {
  if (typeof obj?.[key] !== "string" || obj[key].trim() === "") {
    errors.push(`${ctx}.${key} must be a non-empty string`);
  }
}

export function validateDeck(deck, deckDir) {
  const errors = [];
  const warnings = [];

  if (!deck || typeof deck !== "object" || Array.isArray(deck)) {
    return { errors: ["deck.json root must be an object"], warnings };
  }

  reqString(deck, "title", "deck", errors);
  if (!VALID_THEMES.has(deck.theme)) {
    errors.push(`deck.theme must be one of: ${[...VALID_THEMES].join(", ")}`);
  }
  if (deck.size !== undefined && !VALID_SIZES.has(deck.size)) {
    errors.push(`deck.size must be one of: ${[...VALID_SIZES].join(", ")}`);
  }

  if (deck.cover) {
    if (deck.cover.mode === "image") {
      reqString(deck.cover, "image", "deck.cover", errors);
      if (typeof deck.cover.image === "string" && deckDir) {
        const imgPath = path.resolve(deckDir, deck.cover.image);
        if (!fs.existsSync(imgPath)) {
          errors.push(`deck.cover.image not found: ${imgPath}`);
        }
      }
    } else if (deck.cover.mode === "typo") {
      if (!deck.cover.title && !deck.title) {
        errors.push("deck.cover.title or deck.title is required for typo cover");
      }
    } else {
      errors.push('deck.cover.mode must be "image" or "typo"');
    }
  }

  if (!Array.isArray(deck.cards) || deck.cards.length === 0) {
    errors.push("deck.cards must be a non-empty array");
    return { errors, warnings };
  }

  deck.cards.forEach((card, i) => {
    const ctx = `deck.cards[${i}]`;
    reqString(card, "title", ctx, errors);
    reqString(card, "takeaway", ctx, errors);

    if (typeof card.takeaway === "string" && card.takeaway.length > 42) {
      warnings.push(`${ctx}.takeaway is ${card.takeaway.length} chars (recommended <= 32)`);
    }

    if (!Array.isArray(card.bullets) || card.bullets.length < 2 || card.bullets.length > 5) {
      errors.push(`${ctx}.bullets must contain 2 to 5 items`);
    } else {
      card.bullets.forEach((b, bi) => {
        if (typeof b !== "string" || b.trim() === "") {
          errors.push(`${ctx}.bullets[${bi}] must be a non-empty string`);
        } else if (b.length > 64) {
          warnings.push(`${ctx}.bullets[${bi}] is ${b.length} chars (recommended <= 48)`);
        }
      });
    }

    const d = card.diagram;
    if (!d || typeof d !== "object") {
      errors.push(`${ctx}.diagram must be an object`);
      return;
    }
    if (!VALID_DIAGRAMS.has(d.type)) {
      errors.push(`${ctx}.diagram.type "${d.type}" is not supported (${[...VALID_DIAGRAMS].join(", ")})`);
      return;
    }

    switch (d.type) {
      case "latency-compare":
        reqString(d.top, "title", `${ctx}.diagram.top`, errors);
        reqString(d.top, "barLabel", `${ctx}.diagram.top`, errors);
        reqString(d.bottom, "title", `${ctx}.diagram.bottom`, errors);
        reqString(d.bottom, "fastLabel", `${ctx}.diagram.bottom`, errors);
        reqString(d.bottom, "backgroundLabel", `${ctx}.diagram.bottom`, errors);
        break;
      case "fanout":
        if (d.variant === "tree") {
          reqString(d, "source", `${ctx}.diagram`, errors);
          reqString(d, "hub", `${ctx}.diagram`, errors);
          if (!Array.isArray(d.targets) || d.targets.length < 2 || d.targets.length > 3) {
            errors.push(`${ctx}.diagram.targets must have 2 to 3 items in tree variant`);
          }
        } else {
          reqString(d.command, "from", `${ctx}.diagram.command`, errors);
          reqString(d.command, "to", `${ctx}.diagram.command`, errors);
          reqString(d.event, "from", `${ctx}.diagram.event`, errors);
          reqString(d.event, "hub", `${ctx}.diagram.event`, errors);
          if (!Array.isArray(d.event?.targets) || d.event.targets.length < 2 || d.event.targets.length > 4) {
            errors.push(`${ctx}.diagram.event.targets must have 2 to 4 items`);
          }
        }
        break;
      case "hub-spoke":
        reqString(d, "hub", `${ctx}.diagram`, errors);
        if (!Array.isArray(d.nodes) || d.nodes.length < 2 || d.nodes.length > 4) {
          errors.push(`${ctx}.diagram.nodes must have 2 to 4 items`);
        }
        break;
      case "queue-dlq":
        reqString(d, "workerLabel", `${ctx}.diagram`, errors);
        reqString(d, "handlerLabel", `${ctx}.diagram`, errors);
        reqString(d, "fallbackLabel", `${ctx}.diagram`, errors);
        break;
      case "pipeline-risks":
        if (!Array.isArray(d.stages) || d.stages.length < 2 || d.stages.length > 4) {
          errors.push(`${ctx}.diagram.stages must have 2 to 4 items`);
        }
        if (!Array.isArray(d.risks) || d.risks.length < 1 || d.risks.length > 3) {
          errors.push(`${ctx}.diagram.risks must have 1 to 3 items`);
        }
        break;
      case "req-reply":
        reqString(d, "requestLabel", `${ctx}.diagram`, errors);
        reqString(d, "leftBox", `${ctx}.diagram`, errors);
        reqString(d, "rightBox", `${ctx}.diagram`, errors);
        reqString(d, "matchedReply", `${ctx}.diagram`, errors);
        break;
      case "two-col-compare":
        reqString(d.left, "title", `${ctx}.diagram.left`, errors);
        reqString(d.right, "title", `${ctx}.diagram.right`, errors);
        if (!Array.isArray(d.left?.items) || !Array.isArray(d.right?.items)) {
          errors.push(`${ctx}.diagram.left.items and right.items must be arrays`);
        }
        break;
      case "roles-row":
        if (!Array.isArray(d.roles) || d.roles.length < 3 || d.roles.length > 4) {
          errors.push(`${ctx}.diagram.roles must have 3 to 4 items`);
        }
        break;
      case "event-outcomes":
        if (!Array.isArray(d.rows) || d.rows.length < 2 || d.rows.length > 4) {
          errors.push(`${ctx}.diagram.rows must have 2 to 4 items`);
        }
        break;
      case "two-to-one-merge":
        reqString(d.top, "from", `${ctx}.diagram.top`, errors);
        reqString(d.top, "via", `${ctx}.diagram.top`, errors);
        reqString(d.bottom, "from", `${ctx}.diagram.bottom`, errors);
        reqString(d.bottom, "via", `${ctx}.diagram.bottom`, errors);
        reqString(d.target, "title", `${ctx}.diagram.target`, errors);
        break;
      case "auth-guard":
        reqString(d.bad, "actor", `${ctx}.diagram.bad`, errors);
        reqString(d.bad, "target", `${ctx}.diagram.bad`, errors);
        reqString(d.good, "actor", `${ctx}.diagram.good`, errors);
        reqString(d.good, "gate", `${ctx}.diagram.good`, errors);
        reqString(d.good, "target", `${ctx}.diagram.good`, errors);
        break;
      case "room-group":
        reqString(d, "boundaryTitle", `${ctx}.diagram`, errors);
        reqString(d.lead, "title", `${ctx}.diagram.lead`, errors);
        if (!Array.isArray(d.members) || d.members.length < 2 || d.members.length > 3) {
          errors.push(`${ctx}.diagram.members must have 2 to 3 items`);
        }
        break;
      case "timeline-outcomes":
        if (!Array.isArray(d.steps) || d.steps.length < 2 || d.steps.length > 3) {
          errors.push(`${ctx}.diagram.steps must have 2 to 3 items`);
        }
        if (!Array.isArray(d.outcomes) || d.outcomes.length < 2 || d.outcomes.length > 3) {
          errors.push(`${ctx}.diagram.outcomes must have 2 to 3 items`);
        }
        break;
      case "stored-vs-steps":
        reqString(d.left, "title", `${ctx}.diagram.left`, errors);
        reqString(d.right, "title", `${ctx}.diagram.right`, errors);
        if (!Array.isArray(d.left?.items) || !Array.isArray(d.right?.steps)) {
          errors.push(`${ctx}.diagram.left.items and right.steps must be arrays`);
        }
        break;
    }
  });

  return { errors, warnings };
}

function main() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    console.error("Usage: node scripts/validate.mjs <path/to/deck.json>");
    process.exit(1);
  }
  const absPath = path.resolve(inputPath);
  const deck = JSON.parse(fs.readFileSync(absPath, "utf8"));
  const { errors, warnings } = validateDeck(deck, path.dirname(absPath));

  for (const w of warnings) console.warn(`[WARN] ${w}`);
  for (const e of errors) console.error(`[ERROR] ${e}`);

  if (errors.length > 0) {
    console.error(`Validation failed with ${errors.length} error(s).`);
    process.exit(1);
  }
  const total = deck.cards.length + (deck.cover ? 1 : 0);
  console.log(`Validation passed: ${total} page(s) (${deck.theme}, ${deck.size ?? "1638x2048"}).`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
