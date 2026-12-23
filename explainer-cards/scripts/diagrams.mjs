// 14 reusable parameterized SVG diagram primitives for 4:5 technical explainer cards.
// Every color binds to CSS custom properties declared in themes/*.css so one deck.json
// renders identically across clean-white, warm-editorial, and whiteboard-notes skins.

export function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function lines(text) {
  return String(text ?? "").split("\n");
}

function renderMultiline(text, x, y, lineHeight, attrs = "") {
  const arr = lines(text);
  const startY = y - ((arr.length - 1) * lineHeight) / 2;
  return arr
    .map(
      (line, i) =>
        `<text x="${x}" y="${(startY + i * lineHeight).toFixed(1)}" ${attrs}>${esc(line)}</text>`
    )
    .join("\n      ");
}

function statusColors(status = "normal") {
  if (status === "accent" || status === "done") {
    return {
      fill: "var(--accent-bg)",
      stroke: "var(--accent)",
      text: "var(--accent-text)",
      sw: 2.4,
    };
  }
  if (status === "danger") {
    return {
      fill: "var(--danger-bg)",
      stroke: "var(--danger)",
      text: "var(--danger-text)",
      sw: 2.4,
    };
  }
  if (status === "muted") {
    return {
      fill: "var(--muted-bg)",
      stroke: "var(--muted-border)",
      text: "var(--muted)",
      sw: 2,
    };
  }
  return {
    fill: "var(--box-fill)",
    stroke: "var(--box-stroke)",
    text: "var(--ink)",
    sw: 2.2,
  };
}

function arrowHead(x1, y1, x2, y2, color, size = 10) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const ax = x2 - size * Math.cos(angle - Math.PI / 6);
  const ay = y2 - size * Math.sin(angle - Math.PI / 6);
  const bx = x2 - size * Math.cos(angle + Math.PI / 6);
  const by = y2 - size * Math.sin(angle + Math.PI / 6);
  return `<polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${ax.toFixed(1)},${ay.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}" fill="${color}"/>`;
}

// Optional mini horizontal story strip used inside cover.mode="typo"
export function renderStoryStrip(story) {
  const steps = (story.steps ?? []).slice(0, 4);
  const n = steps.length;
  const gap = 36;
  const totalW = 624;
  const boxW = Math.floor((totalW - 16 - gap * (n - 1)) / n);
  const items = steps
    .map((s, i) => {
      const x = 8 + i * (boxW + gap);
      const c = statusColors(s.status);
      const arrow =
        i < n - 1
          ? `<line x1="${x + boxW}" y1="54" x2="${x + boxW + gap - 8}" y2="54" stroke="var(--accent)" stroke-width="2.2"/>
      ${arrowHead(x + boxW, 54, x + boxW + gap - 1, 54, "var(--accent)", 9)}`
          : "";
      return `<rect x="${x}" y="24" width="${boxW}" height="60" rx="8" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${c.sw}"/>
      <text x="${x + boxW / 2}" y="60" font-size="17.5" font-weight="600" fill="${c.text}" text-anchor="middle">${esc(s.label)}</text>
      ${arrow}`;
    })
    .join("\n      ");

  const cap = story.caption
    ? `<text x="312" y="118" font-size="16" font-weight="500" fill="var(--muted)" text-anchor="middle">${esc(story.caption)}</text>`
    : "";
  const h = story.caption ? 136 : 108;
  return `<svg viewBox="0 0 ${totalW} ${h}" width="100%" xmlns="http://www.w3.org/2000/svg">
      ${items}
      ${cap}
    </svg>`;
}

// 1. latency-compare
function renderLatencyCompare(d) {
  const top = d.top ?? {};
  const bottom = d.bottom ?? {};
  const fastWidth = Math.max(10, Math.min(48, Number(bottom.fastWidth ?? 12)));
  const bgX = 12 + fastWidth + 84;
  const bgW = 624 - bgX;
  const bgMid = bgX + bgW / 2;

  return `<svg viewBox="0 0 636 336" width="100%" xmlns="http://www.w3.org/2000/svg">
      <text x="12" y="34" font-size="19" font-weight="600" fill="var(--ink)">${esc(top.title)}</text>
      <rect x="12" y="54" width="612" height="58" rx="4" fill="var(--danger-bg)" stroke="var(--danger)" stroke-width="2.5"/>
      <text x="318" y="90" font-size="20" font-weight="500" fill="var(--danger-text)" text-anchor="middle">${esc(top.barLabel)}</text>

      <text x="12" y="162" font-size="19" font-weight="600" fill="var(--ink)">${esc(bottom.title)}</text>
      <rect x="12" y="182" width="${fastWidth}" height="58" rx="3" fill="var(--accent)"/>
      <text x="${12 + fastWidth + 10}" y="218" font-size="19" font-weight="600" fill="var(--accent-text)">${esc(bottom.fastLabel)}</text>

      <rect x="${bgX}" y="182" width="${bgW}" height="58" rx="4" fill="var(--muted-bg)" stroke="var(--muted-stroke)" stroke-width="2"/>
      <text x="${bgMid}" y="218" font-size="19" font-weight="500" fill="var(--muted)" text-anchor="middle">${esc(bottom.backgroundLabel)}</text>

      <line x1="${12 + fastWidth / 2}" y1="284" x2="${12 + fastWidth / 2}" y2="250" stroke="var(--accent)" stroke-width="2.2"/>
      ${arrowHead(12 + fastWidth / 2, 284, 12 + fastWidth / 2, 245, "var(--accent)", 9)}
      ${renderMultiline(bottom.fastNote, 12, 312, 21, 'font-size="16" font-weight="500" fill="var(--accent-text)"')}

      <line x1="${bgMid}" y1="284" x2="${bgMid}" y2="250" stroke="var(--muted-stroke)" stroke-width="2.2"/>
      ${arrowHead(bgMid, 284, bgMid, 245, "var(--muted-stroke)", 9)}
      ${renderMultiline(bottom.backgroundNote, bgMid, 316, 21, 'font-size="16" font-weight="400" fill="var(--muted)" text-anchor="middle"')}
    </svg>`;
}

// 2. fanout (variant: "compare" | "tree")
function renderFanout(d) {
  if (d.variant === "tree") {
    const items = (d.targets ?? []).slice(0, 3);
    const centers = items.length === 2 ? [180, 464] : [107, 322, 537];
    const boxW = 166;
    const targetMarkup = items
      .map((item, idx) => {
        const cx = centers[idx];
        const x = cx - boxW / 2;
        const c = statusColors(item.status);
        const startX =
          idx === 0 && items.length === 3 ? 256 : idx === items.length - 1 && items.length === 3 ? 388 : 322;
        const cross = item.crossed
          ? `<line x1="${x + boxW - 10}" y1="208" x2="${x + boxW + 10}" y2="228" stroke="var(--danger-text)" stroke-width="4" stroke-linecap="round"/>
      <line x1="${x + boxW + 10}" y1="208" x2="${x + boxW - 10}" y2="228" stroke="var(--danger-text)" stroke-width="4" stroke-linecap="round"/>`
          : "";
        const sub = item.note
          ? `<text x="${cx}" y="300" font-size="16" font-weight="${item.status === "danger" ? 600 : 400}" fill="${item.status === "danger" ? "var(--danger-text)" : "var(--muted)"}" text-anchor="middle">${esc(item.note)}</text>`
          : "";
        const follow = item.followUp
          ? `<line x1="${cx}" y1="310" x2="${cx}" y2="334" stroke="var(--danger)" stroke-width="2" stroke-dasharray="5,4"/>
      ${arrowHead(cx, 310, cx, 340, "var(--danger)", 8)}
      ${renderMultiline(item.followUp, cx, 369, 21, 'font-size="16" font-weight="600" fill="var(--danger-text)" text-anchor="middle"')}`
          : "";
        return `<line x1="${startX}" y1="160" x2="${cx}" y2="213" stroke="var(--accent)" stroke-width="2.2"/>
      ${arrowHead(startX, 160, cx, 218, "var(--accent)", 10)}
      <rect x="${x}" y="220" width="${boxW}" height="54" rx="4" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${c.sw}"/>
      <text x="${cx}" y="254" font-size="19" font-weight="${item.status === "danger" ? 600 : 500}" fill="${c.text}" text-anchor="middle">${esc(item.label)}</text>
      ${cross}
      ${sub}
      ${follow}`;
      })
      .join("\n      ");

    const caption = d.caption
      ? `<text x="322" y="346" font-size="16" font-weight="500" fill="var(--muted)" text-anchor="middle">${esc(d.caption)}</text>`
      : "";

    const h = items.some((i) => i.followUp) ? 392 : d.caption ? 364 : 326;
    return `<svg viewBox="0 0 644 ${h}" width="100%" xmlns="http://www.w3.org/2000/svg">
      <rect x="212" y="12" width="220" height="52" rx="6" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      <text x="322" y="45" font-size="19" font-weight="600" fill="var(--ink)" text-anchor="middle">${esc(d.source)}</text>

      <line x1="322" y1="64" x2="322" y2="99" stroke="var(--accent)" stroke-width="2.2"/>
      ${arrowHead(322, 64, 322, 106, "var(--accent)", 10)}

      <rect x="196" y="108" width="252" height="52" rx="6" fill="var(--accent-bg)" stroke="var(--accent)" stroke-width="2.5"/>
      <text x="322" y="141" font-size="18.5" font-weight="600" fill="var(--accent-text)" text-anchor="middle">${esc(d.hub)}</text>

      ${targetMarkup}
      ${caption}
    </svg>`;
  }

  const top = d.command ?? {};
  const ev = d.event ?? {};
  const consumers = (ev.targets ?? []).slice(0, 4);
  const startYs =
    consumers.length === 3 ? [168, 236, 304] : consumers.length === 2 ? [190, 276] : [142, 206, 270, 334];
  const consumerMarkup = consumers
    .map((item, i) => {
      const y = startYs[i];
      const cy = y + 25;
      const dashed = item.dashed ? ' stroke-dasharray="6,5"' : "";
      const c = item.dashed ? statusColors("accent") : statusColors(item.status);
      const ayStart = 260 + (i - (consumers.length - 1) / 2) * 14;
      return `<line x1="356" y1="${ayStart.toFixed(1)}" x2="429" y2="${cy}" stroke="var(--accent)" stroke-width="2.2"${dashed}/>
      ${arrowHead(356, ayStart, 434, cy, "var(--accent)", 10)}
      <rect x="436" y="${y}" width="184" height="50" rx="4" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2.2"${dashed}/>
      <text x="528" y="${y + 32}" font-size="19" font-weight="${item.dashed ? 600 : 500}" fill="${c.text}" text-anchor="middle">${esc(item.label)}</text>`;
    })
    .join("\n      ");

  const annotation = ev.note
    ? renderMultiline(ev.note, 290, 360, 22, 'font-size="16" font-weight="500" fill="var(--accent-text)" text-anchor="middle"')
    : "";

  return `<svg viewBox="0 0 636 408" width="100%" xmlns="http://www.w3.org/2000/svg">
      <text x="16" y="28" font-size="18" font-weight="500" fill="var(--muted)">${esc(top.title)}</text>
      <rect x="16" y="46" width="166" height="54" rx="4" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      <text x="99" y="80" font-size="19" font-weight="500" fill="var(--ink)" text-anchor="middle">${esc(top.from)}</text>
      <line x1="182" y1="73" x2="424" y2="73" stroke="var(--box-stroke)" stroke-width="2.2"/>
      ${arrowHead(182, 73, 434, 73, "var(--box-stroke)", 10)}
      <text x="308" y="61" font-size="17" font-weight="500" fill="var(--body-ink)" text-anchor="middle">${esc(top.arrowLabel)}</text>
      <rect x="436" y="46" width="184" height="54" rx="4" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      <text x="528" y="80" font-size="19" font-weight="500" fill="var(--ink)" text-anchor="middle">${esc(top.to)}</text>

      <text x="16" y="148" font-size="18" font-weight="600" fill="var(--accent-text)">${esc(ev.title)}</text>
      <rect x="16" y="232" width="154" height="56" rx="4" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      <text x="93" y="267" font-size="19" font-weight="500" fill="var(--ink)" text-anchor="middle">${esc(ev.from)}</text>
      <line x1="170" y1="260" x2="210" y2="260" stroke="var(--accent)" stroke-width="2.2"/>
      ${arrowHead(170, 260, 218, 260, "var(--accent)", 10)}
      <rect x="220" y="228" width="136" height="64" rx="4" fill="var(--accent-bg)" stroke="var(--accent)" stroke-width="2.5"/>
      ${renderMultiline(ev.hub, 288, 260, 23, 'font-size="19" font-weight="600" fill="var(--accent-text)" text-anchor="middle"')}

      ${consumerMarkup}
      ${annotation}
    </svg>`;
}

// 3. hub-spoke
function renderHubSpoke(d) {
  const slots = [
    { rx: 28, ry: 34, cx: 118, badgeX: 30, badgeY: 34, noteX: 108, noteY: 116, ax1: 262, ay1: 168, ax2: 173, ay2: 90 },
    { rx: 436, ry: 34, cx: 526, badgeX: 438, badgeY: 34, noteX: 536, noteY: 116, ax1: 382, ay1: 168, ax2: 471, ay2: 90 },
    { rx: 28, ry: 316, cx: 118, badgeX: 30, badgeY: 316, noteX: 118, noteY: 392, ax1: 262, ay1: 236, ax2: 173, ay2: 314 },
    { rx: 436, ry: 316, cx: 526, badgeX: 438, badgeY: 316, noteX: 526, noteY: 392, ax1: 382, ay1: 236, ax2: 471, ay2: 314 },
  ];

  const nodes = (d.nodes ?? []).slice(0, 4);
  const arrows = nodes
    .map((node, i) => {
      const s = slots[i];
      const dashed = node.status === "muted" || node.dashed;
      const stroke = dashed ? "var(--muted-stroke)" : "var(--accent)";
      return `<line x1="${s.ax1}" y1="${s.ay1}" x2="${s.ax2}" y2="${s.ay2}" stroke="${stroke}" stroke-width="${dashed ? 2 : 2.2}"${dashed ? ' stroke-dasharray="6,5"' : ""}/>
      ${arrowHead(s.ax1, s.ay1, s.ax2, s.ay2, stroke, 10)}`;
    })
    .join("\n      ");

  const boxes = nodes
    .map((node, i) => {
      const s = slots[i];
      const c = statusColors(node.status);
      const badgeFill =
        node.status === "danger" ? "var(--danger)" : node.status === "muted" ? "var(--muted-border)" : "var(--accent)";
      const noteColor =
        node.status === "danger"
          ? "var(--danger-text)"
          : node.status === "done" || node.status === "accent"
            ? "var(--accent-text)"
            : "var(--muted)";
      const note = node.note
        ? `<text x="${s.noteX}" y="${s.noteY}" font-size="16" font-weight="600" fill="${noteColor}" text-anchor="middle">${esc(node.note)}</text>`
        : "";
      return `<rect x="${s.rx}" y="${s.ry}" width="180" height="54" rx="4" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${c.sw}"/>
      <text x="${s.cx}" y="${s.ry + 34}" font-size="19" font-weight="${node.status === "danger" ? 600 : 500}" fill="${c.text}" text-anchor="middle">${esc(node.label)}</text>
      <circle cx="${s.badgeX}" cy="${s.badgeY}" r="16" fill="${badgeFill}"/>
      <text x="${s.badgeX}" y="${s.badgeY + 6}" font-size="16" font-weight="700" fill="#FFFFFF" text-anchor="middle">${esc(node.step ?? i + 1)}</text>
      ${note}`;
    })
    .join("\n      ");

  const bottomNote = d.bottomNote
    ? renderMultiline(d.bottomNote, 322, 342, 24, 'font-size="16" font-weight="500" fill="var(--body-ink)" text-anchor="middle"')
    : "";

  return `<svg viewBox="0 0 644 402" width="100%" xmlns="http://www.w3.org/2000/svg">
      ${arrows}
      ${boxes}
      <rect x="210" y="168" width="224" height="68" rx="4" fill="var(--accent-bg)" stroke="var(--accent)" stroke-width="2.5"/>
      ${renderMultiline(d.hub, 322, 202, 25, 'font-size="18.5" font-weight="600" fill="var(--accent-text)" text-anchor="middle"')}
      ${bottomNote}
    </svg>`;
}

// 4. queue-dlq
function renderQueueDlq(d) {
  const items = (d.items ?? ["3", "6", "5", "4"]).slice(0, 4);
  const qBoxes = items
    .map((val, i) => {
      const x = 20 + i * 66;
      const isHighlight = i === 0;
      return `<rect x="${x}" y="42" width="54" height="54" rx="4" fill="${isHighlight ? "var(--accent-bg)" : "var(--box-fill)"}" stroke="${isHighlight ? "var(--accent)" : "var(--box-stroke)"}" stroke-width="${isHighlight ? 2.5 : 2.2}"/>
      <text x="${x + 27}" y="76" font-size="21" font-weight="${isHighlight ? 700 : 600}" fill="${isHighlight ? "var(--accent-text)" : "var(--ink)"}" text-anchor="middle">${esc(val)}</text>`;
    })
    .join("\n      ");
  const lastX = 20 + (items.length - 1) * 66 + 54;

  return `<svg viewBox="0 0 644 374" width="100%" xmlns="http://www.w3.org/2000/svg">
      <text x="20" y="28" font-size="18" font-weight="500" fill="var(--muted)">${esc(d.queueLabel ?? "队列")}</text>
      ${qBoxes}

      <line x1="${lastX}" y1="69" x2="395" y2="69" stroke="var(--box-stroke)" stroke-width="2.2"/>
      ${arrowHead(lastX, 69, 403, 69, "var(--box-stroke)", 10)}

      <rect x="405" y="34" width="218" height="68" rx="4" fill="var(--accent-bg)" stroke="var(--accent)" stroke-width="2.5"/>
      ${renderMultiline(d.workerLabel, 514, 68, 25, 'font-size="18.5" font-weight="600" fill="var(--accent-text)" text-anchor="middle"')}

      <line x1="514" y1="102" x2="514" y2="174" stroke="var(--danger)" stroke-width="2.4"/>
      ${arrowHead(514, 102, 514, 183, "var(--danger)", 10)}
      <text x="528" y="148" font-size="17" font-weight="600" fill="var(--danger-text)">${esc(d.errorArrowLabel)}</text>

      <rect x="405" y="185" width="218" height="68" rx="4" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      ${renderMultiline(d.handlerLabel, 514, 219, 24, 'font-size="18" font-weight="600" fill="var(--ink)" text-anchor="middle"')}

      <polyline points="405,219 47,219 47,108" fill="none" stroke="var(--accent)" stroke-width="2.4"/>
      ${arrowHead(47, 130, 47, 99, "var(--accent)", 10)}
      <text x="234" y="206" font-size="17" font-weight="600" fill="var(--accent-text)" text-anchor="middle">${esc(d.requeueLabel)}</text>

      <line x1="514" y1="253" x2="514" y2="300" stroke="var(--box-stroke)" stroke-width="2.2"/>
      ${arrowHead(514, 253, 514, 308, "var(--box-stroke)", 10)}
      <text x="500" y="286" font-size="16" font-weight="500" fill="var(--muted)" text-anchor="end">${esc(d.fallbackArrowLabel)}</text>

      <rect x="405" y="310" width="218" height="52" rx="4" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      <text x="514" y="343" font-size="18" font-weight="500" fill="var(--ink)" text-anchor="middle">${esc(d.fallbackLabel)}</text>
    </svg>`;
}

// 5. pipeline-risks
function renderPipelineRisks(d) {
  const stages = (d.stages ?? []).slice(0, 4);
  const risks = (d.risks ?? []).slice(0, 3);
  const stageW = 114;
  const gap = 52;
  const startX = 12;

  const stageMarkup = stages
    .map((stage, i) => {
      const label = typeof stage === "string" ? stage : stage.label;
      const highlight = typeof stage === "object" && stage.status === "accent";
      const x = startX + i * (stageW + gap);
      const c = statusColors(highlight ? "accent" : "normal");
      const arrow =
        i < stages.length - 1
          ? `<line x1="${x + stageW}" y1="69" x2="${x + stageW + gap - 8}" y2="69" stroke="var(--box-stroke)" stroke-width="2.2"/>
      ${arrowHead(x + stageW, 69, x + stageW + gap - 1, 69, "var(--box-stroke)", 9)}
      <circle cx="${x + stageW + gap / 2}" cy="24" r="16" fill="var(--danger-text)"/>
      <text x="${x + stageW + gap / 2}" y="30" font-size="16" font-weight="700" fill="#FFFFFF" text-anchor="middle">${i + 1}</text>`
          : "";
      return `<rect x="${x}" y="42" width="${stageW}" height="54" rx="4" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${c.sw}"/>
      <text x="${x + stageW / 2}" y="76" font-size="18.5" font-weight="${highlight ? 600 : 500}" fill="${c.text}" text-anchor="middle">${esc(label)}</text>
      ${arrow}`;
    })
    .join("\n      ");

  const rowMarkup = risks
    .map((r, i) => {
      const y = 186 + i * 66;
      const sep =
        i < risks.length - 1 ? `<line x1="60" y1="${y + 34}" x2="594" y2="${y + 34}" stroke="var(--divider)" stroke-width="1.5"/>` : "";
      return `<circle cx="80" cy="${y}" r="15" fill="var(--danger-text)"/>
      <text x="80" y="${y + 6}" font-size="15.5" font-weight="700" fill="#FFFFFF" text-anchor="middle">${esc(r.step ?? i + 1)}</text>
      <text x="122" y="${y + 7}" font-size="19" font-weight="600" fill="var(--danger-text)">${esc(r.risk)}</text>
      <text x="352" y="${y + 7}" font-size="19" font-weight="600" fill="var(--accent-text)">${esc(r.fix)}</text>
      ${sep}`;
    })
    .join("\n      ");

  const h = 152 + risks.length * 66;
  return `<svg viewBox="0 0 636 ${h}" width="100%" xmlns="http://www.w3.org/2000/svg">
      ${stageMarkup}
      <text x="122" y="142" font-size="17" font-weight="500" fill="var(--muted)">${esc(d.riskHeader ?? "怎么丢的")}</text>
      <text x="352" y="142" font-size="17" font-weight="500" fill="var(--muted)">${esc(d.fixHeader ?? "怎么保住")}</text>
      ${rowMarkup}
    </svg>`;
}

// 6. req-reply
function renderReqReply(d) {
  const skipped = (d.skippedReplies ?? ["回复 120", "回复 122"]).slice(0, 2);
  const skippedMarkup = skipped
    .map((text, i) => {
      const x = i === 0 ? 224 : 220;
      const w = i === 0 ? 184 : 192;
      const y = 198 + i * 48;
      return `<rect x="${x}" y="${y}" width="${w}" height="42" rx="3" fill="var(--muted-bg)" stroke="var(--muted-border)" stroke-width="1.8"/>
      <text x="316" y="${y + 28}" font-size="17" fill="var(--muted)" text-anchor="middle">${esc(text)}</text>`;
    })
    .join("\n      ");

  return `<svg viewBox="0 0 644 374" width="100%" xmlns="http://www.w3.org/2000/svg">
      <text x="316" y="28" font-size="17" font-weight="500" fill="var(--muted)" text-anchor="middle">${esc(d.requestQueueLabel ?? "请求队列")}</text>
      <rect x="214" y="42" width="204" height="52" rx="4" fill="var(--accent-bg)" stroke="var(--accent)" stroke-width="2.5"/>
      <text x="316" y="75" font-size="19" font-weight="600" fill="var(--accent-text)" text-anchor="middle">${esc(d.requestLabel)}</text>

      <rect x="12" y="138" width="136" height="92" rx="4" fill="var(--accent-bg)" stroke="var(--accent)" stroke-width="2.5"/>
      ${renderMultiline(d.leftBox, 80, 184, 28, 'font-size="18.5" font-weight="600" fill="var(--accent-text)" text-anchor="middle"')}

      <rect x="496" y="144" width="136" height="80" rx="4" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      ${renderMultiline(d.rightBox, 564, 184, 26, 'font-size="19" font-weight="500" fill="var(--ink)" text-anchor="middle"')}

      <text x="316" y="182" font-size="17" font-weight="500" fill="var(--muted)" text-anchor="middle">${esc(d.replyQueueLabel ?? "回复队列")}</text>
      ${skippedMarkup}

      <rect x="214" y="294" width="204" height="50" rx="4" fill="var(--accent-bg)" stroke="var(--accent)" stroke-width="2.5"/>
      <text x="316" y="326" font-size="19" font-weight="600" fill="var(--accent-text)" text-anchor="middle">${esc(d.matchedReply)}</text>

      <polyline points="80,138 80,68 203,68" fill="none" stroke="var(--accent)" stroke-width="2.4"/>
      ${arrowHead(180, 68, 212, 68, "var(--accent)", 10)}

      <polyline points="418,68 564,68 564,133" fill="none" stroke="var(--accent)" stroke-width="2.4"/>
      ${arrowHead(564, 110, 564, 142, "var(--accent)", 10)}

      <polyline points="564,224 564,319 429,319" fill="none" stroke="var(--accent)" stroke-width="2.4"/>
      ${arrowHead(452, 319, 420, 319, "var(--accent)", 10)}

      <polyline points="214,319 80,319 80,241" fill="none" stroke="var(--accent)" stroke-width="2.4"/>
      ${arrowHead(80, 264, 80, 232, "var(--accent)", 10)}

      <text x="108" y="352" font-size="16.5" font-weight="500" fill="var(--body-ink)" text-anchor="middle">${esc(d.returnNote)}</text>
    </svg>`;
}

// 7. two-col-compare
function renderTwoColCompare(d) {
  const left = d.left ?? {};
  const right = d.right ?? {};
  const leftItems = left.items ?? [];
  const rightItems = right.items ?? [];
  const count = Math.max(leftItems.length, rightItems.length, 1);

  let y = 48;
  const rows = [];
  for (let i = 0; i < count; i++) {
    const lt = leftItems[i] ?? "";
    const rt = rightItems[i] ?? "";
    const maxLines = Math.max(lines(lt).length, lines(rt).length);
    const boxH = maxLines > 1 ? 72 : 58;
    const midY = y + boxH / 2 + 6;
    rows.push(`<rect x="16" y="${y}" width="284" height="${boxH}" rx="4" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      ${renderMultiline(lt, 158, maxLines > 1 ? y + boxH / 2 + 1 : midY, 26, 'font-size="18.5" font-weight="500" fill="var(--ink)" text-anchor="middle"')}
      <rect x="336" y="${y}" width="284" height="${boxH}" rx="4" fill="var(--accent-bg)" stroke="var(--accent)" stroke-width="2.2"/>
      ${renderMultiline(rt, 478, maxLines > 1 ? y + boxH / 2 + 1 : midY, 26, 'font-size="18.5" font-weight="600" fill="var(--accent-text)" text-anchor="middle"')}`);
    y += boxH + 14;
  }

  const footerY = y + 34;
  const totalH = footerY + 42;
  return `<svg viewBox="0 0 636 ${totalH}" width="100%" xmlns="http://www.w3.org/2000/svg">
      <text x="158" y="30" font-size="20" font-weight="700" fill="var(--ink)" text-anchor="middle">${esc(left.title)}</text>
      <text x="478" y="30" font-size="20" font-weight="700" fill="var(--accent-text)" text-anchor="middle">${esc(right.title)}</text>
      ${rows.join("\n      ")}
      ${left.caption ? renderMultiline(left.caption, 158, footerY, 24, 'font-size="16.5" fill="var(--muted)" text-anchor="middle"') : ""}
      ${right.caption ? renderMultiline(right.caption, 478, footerY, 24, 'font-size="16.5" fill="var(--muted)" text-anchor="middle"') : ""}
    </svg>`;
}

// 8. roles-row (v0.2): 3-4 horizontal role cards with top badges + bottom role tags
function renderRolesRow(d) {
  const roles = (d.roles ?? []).slice(0, 4);
  const n = roles.length;
  const gap = 30;
  const startX = 8;
  const boxW = Math.floor((644 - startX * 2 - gap * (n - 1)) / n);

  const markup = roles
    .map((r, i) => {
      const x = startX + i * (boxW + gap);
      const cx = x + boxW / 2;
      const c = statusColors(r.status);
      const badgeFill = r.status === "accent" ? "var(--accent)" : r.status === "danger" ? "var(--danger)" : "var(--box-stroke)";
      const arrow =
        i < n - 1
          ? `<line x1="${x + boxW}" y1="127" x2="${x + boxW + gap - 7}" y2="127" stroke="var(--accent)" stroke-width="2.4"/>
      ${arrowHead(x + boxW, 127, x + boxW + gap - 1, 127, "var(--accent)", 9)}`
          : "";
      const tagColor = r.status === "accent" ? "var(--accent-text)" : "var(--muted)";
      const tagLine = r.tag
        ? `<line x1="${x + 18}" y1="226" x2="${x + boxW - 18}" y2="226" stroke="${r.status === "accent" ? "var(--accent)" : "var(--muted-border)"}" stroke-width="2"/>
      <text x="${cx}" y="254" font-size="15.5" font-weight="600" fill="${tagColor}" text-anchor="middle">${esc(r.tag)}</text>`
        : "";
      return `<rect x="${x}" y="66" width="${boxW}" height="122" rx="8" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${c.sw}"/>
      <circle cx="${cx}" cy="40" r="17" fill="${badgeFill}"/>
      <text x="${cx}" y="46" font-size="16" font-weight="700" fill="#FFFFFF" text-anchor="middle">${i + 1}</text>
      <text x="${cx}" y="108" font-size="18.5" font-weight="700" fill="${c.text}" text-anchor="middle">${esc(r.title)}</text>
      ${renderMultiline(r.desc, cx, 148, 22, `font-size="15" fill="${r.status === "accent" ? "var(--accent-text)" : "var(--muted)"}" text-anchor="middle"`)}
      ${tagLine}
      ${arrow}`;
    })
    .join("\n      ");

  const cap = d.caption
    ? `<text x="322" y="302" font-size="16.5" font-weight="600" fill="var(--accent-text)" text-anchor="middle">${esc(d.caption)}</text>`
    : "";
  return `<svg viewBox="0 0 644 ${d.caption ? 326 : 278}" width="100%" xmlns="http://www.w3.org/2000/svg">
      ${markup}
      ${cap}
    </svg>`;
}

// 9. event-outcomes (v0.2): 2-4 cause -> effect rows + bottom note
function renderEventOutcomes(d) {
  const rows = (d.rows ?? []).slice(0, 4);
  const markup = rows
    .map((r, i) => {
      const y = 56 + i * 94;
      const mid = y + 34;
      const leftC = r.status === "danger" ? statusColors("danger") : statusColors("normal");
      const rightC = statusColors(r.status ?? "accent");
      const arrowCol = r.status === "danger" ? "var(--danger)" : "var(--accent)";
      return `<rect x="16" y="${y}" width="268" height="66" rx="6" fill="${leftC.fill}" stroke="${leftC.stroke}" stroke-width="${leftC.sw}"/>
      <text x="150" y="${mid + 6}" font-size="18.5" font-weight="600" fill="${leftC.text}" text-anchor="middle">${esc(r.event)}</text>
      <line x1="284" y1="${mid}" x2="318" y2="${mid}" stroke="${arrowCol}" stroke-width="2.4"/>
      ${arrowHead(284, mid, 326, mid, arrowCol, 10)}
      <rect x="328" y="${y}" width="292" height="66" rx="6" fill="${rightC.fill}" stroke="${rightC.stroke}" stroke-width="${rightC.sw}"/>
      <text x="474" y="${mid + 6}" font-size="18" font-weight="600" fill="${rightC.text}" text-anchor="middle">${esc(r.outcome)}</text>`;
    })
    .join("\n      ");

  const footY = 56 + rows.length * 94 + 14;
  const caption = d.caption
    ? `<text x="318" y="${footY}" font-size="16" font-weight="500" fill="var(--muted)" text-anchor="middle">${esc(d.caption)}</text>`
    : "";
  return `<svg viewBox="0 0 636 ${d.caption ? footY + 22 : footY - 8}" width="100%" xmlns="http://www.w3.org/2000/svg">
      <text x="150" y="32" font-size="17" font-weight="600" fill="var(--muted)" text-anchor="middle">${esc(d.leftHeader ?? "发生了什么")}</text>
      <text x="474" y="32" font-size="17" font-weight="600" fill="var(--muted)" text-anchor="middle">${esc(d.rightHeader ?? "结果会怎样")}</text>
      ${markup}
      ${caption}
    </svg>`;
}

// 10. two-to-one-merge (v0.2): two lanes merging into one shared target
function renderTwoToOneMerge(d) {
  const top = d.top ?? {};
  const bottom = d.bottom ?? {};
  const target = d.target ?? {};
  return `<svg viewBox="0 0 644 ${d.caption ? 356 : 318}" width="100%" xmlns="http://www.w3.org/2000/svg">
      <rect x="16" y="42" width="138" height="74" rx="6" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      <text x="85" y="75" font-size="18.5" font-weight="600" fill="var(--ink)" text-anchor="middle">${esc(top.from)}</text>
      <text x="85" y="100" font-size="14.5" fill="var(--muted)" text-anchor="middle">${esc(top.fromSub)}</text>

      <line x1="154" y1="79" x2="212" y2="79" stroke="var(--accent)" stroke-width="2.4"/>
      ${arrowHead(154, 79, 220, 79, "var(--accent)", 10)}

      <rect x="222" y="34" width="174" height="90" rx="6" fill="var(--accent-bg)" stroke="var(--accent)" stroke-width="2.5"/>
      <text x="309" y="68" font-size="18.5" font-weight="700" fill="var(--accent-text)" text-anchor="middle">${esc(top.via)}</text>
      ${renderMultiline(top.viaSub, 309, 102, 19, 'font-size="14" fill="var(--muted)" text-anchor="middle"')}

      <rect x="16" y="218" width="138" height="74" rx="6" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      <text x="85" y="251" font-size="18.5" font-weight="600" fill="var(--ink)" text-anchor="middle">${esc(bottom.from)}</text>
      <text x="85" y="276" font-size="14.5" fill="var(--muted)" text-anchor="middle">${esc(bottom.fromSub)}</text>

      <line x1="154" y1="255" x2="212" y2="255" stroke="var(--box-stroke)" stroke-width="2.4"/>
      ${arrowHead(154, 255, 220, 255, "var(--box-stroke)", 10)}

      <rect x="222" y="210" width="174" height="90" rx="6" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      <text x="309" y="244" font-size="18.5" font-weight="700" fill="var(--ink)" text-anchor="middle">${esc(bottom.via)}</text>
      ${renderMultiline(bottom.viaSub, 309, 278, 19, 'font-size="14" fill="var(--muted)" text-anchor="middle"')}

      <polyline points="396,79 426,79 426,144 452,144" fill="none" stroke="var(--accent)" stroke-width="2.4"/>
      ${arrowHead(434, 144, 460, 144, "var(--accent)", 10)}

      <polyline points="396,255 426,255 426,190 452,190" fill="none" stroke="var(--box-stroke)" stroke-width="2.4"/>
      ${arrowHead(434, 190, 460, 190, "var(--box-stroke)", 10)}

      <rect x="462" y="106" width="166" height="122" rx="8" fill="var(--accent-bg)" stroke="var(--accent)" stroke-width="2.5"/>
      <text x="545" y="150" font-size="19" font-weight="700" fill="var(--accent-text)" text-anchor="middle">${esc(target.title)}</text>
      ${renderMultiline(target.sub, 545, 190, 22, 'font-size="15" fill="var(--muted)" text-anchor="middle"')}

      ${d.caption ? `<text x="322" y="338" font-size="16" font-weight="500" fill="var(--muted)" text-anchor="middle">${esc(d.caption)}</text>` : ""}
    </svg>`;
}

// 11. auth-guard (v0.2): bad bypass path (top) vs verified gate check blocking access (bottom)
function renderAuthGuard(d) {
  const bad = d.bad ?? {};
  const good = d.good ?? {};
  return `<svg viewBox="0 0 636 ${d.caption ? 350 : 312}" width="100%" xmlns="http://www.w3.org/2000/svg">
      <text x="16" y="32" font-size="18" font-weight="700" fill="var(--danger-text)">${esc(bad.title)}</text>
      <rect x="16" y="50" width="150" height="68" rx="6" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      <text x="91" y="91" font-size="18.5" font-weight="600" fill="var(--ink)" text-anchor="middle">${esc(bad.actor)}</text>

      <line x1="166" y1="84" x2="411" y2="84" stroke="var(--danger)" stroke-width="2.4"/>
      ${arrowHead(166, 84, 419, 84, "var(--danger)", 10)}
      <text x="292" y="72" font-size="16" font-weight="600" fill="var(--danger-text)" text-anchor="middle">${esc(bad.claim)}</text>

      <rect x="422" y="50" width="196" height="68" rx="6" fill="var(--danger-bg)" stroke="var(--danger)" stroke-width="2.4"/>
      <text x="520" y="81" font-size="18.5" font-weight="700" fill="var(--danger-text)" text-anchor="middle">${esc(bad.target)}</text>
      <text x="520" y="106" font-size="15" fill="var(--danger-text)" text-anchor="middle">${esc(bad.result)}</text>

      <line x1="16" y1="158" x2="620" y2="158" stroke="var(--divider)" stroke-width="1.5"/>

      <text x="16" y="198" font-size="18" font-weight="700" fill="var(--accent-text)">${esc(good.title)}</text>
      <rect x="16" y="218" width="150" height="68" rx="6" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      <text x="91" y="259" font-size="18.5" font-weight="600" fill="var(--ink)" text-anchor="middle">${esc(good.actor)}</text>

      <line x1="166" y1="252" x2="247" y2="252" stroke="var(--accent)" stroke-width="2.4"/>
      ${arrowHead(166, 252, 255, 252, "var(--accent)", 10)}

      <rect x="258" y="212" width="128" height="80" rx="6" fill="var(--accent-bg)" stroke="var(--accent)" stroke-width="2.4"/>
      <text x="322" y="246" font-size="18" font-weight="700" fill="var(--accent-text)" text-anchor="middle">${esc(good.gate)}</text>
      <text x="322" y="272" font-size="15" fill="var(--accent-text)" text-anchor="middle">${esc(good.gateSub)}</text>

      <line x1="386" y1="252" x2="416" y2="252" stroke="var(--danger)" stroke-width="2.2" stroke-dasharray="5,4"/>
      <line x1="398" y1="241" x2="416" y2="263" stroke="var(--danger-text)" stroke-width="3.6" stroke-linecap="round"/>
      <line x1="416" y1="241" x2="398" y2="263" stroke="var(--danger-text)" stroke-width="3.6" stroke-linecap="round"/>

      <rect x="422" y="218" width="196" height="68" rx="6" fill="var(--muted-bg)" stroke="var(--muted-border)" stroke-width="2"/>
      <text x="520" y="249" font-size="18.5" font-weight="600" fill="var(--muted)" text-anchor="middle">${esc(good.target)}</text>
      <text x="520" y="274" font-size="15" fill="var(--muted)" text-anchor="middle">${esc(good.result)}</text>

      ${d.caption ? `<text x="318" y="330" font-size="16" font-weight="500" fill="var(--muted)" text-anchor="middle">${esc(d.caption)}</text>` : ""}
    </svg>`;
}

// 12. room-group (v0.2): shared dashed boundary with 1 lead + 2-3 members inside
function renderRoomGroup(d) {
  const members = (d.members ?? []).slice(0, 3);
  const centers = members.length === 2 ? [208, 436] : [124, 322, 520];
  const boxW = 160;
  const membersMarkup = members
    .map((m, i) => {
      const cx = centers[i];
      const x = cx - boxW / 2;
      const startX = i === 0 && members.length === 3 ? 258 : i === members.length - 1 && members.length === 3 ? 386 : 322;
      return `<line x1="${startX}" y1="154" x2="${cx}" y2="210" stroke="var(--accent)" stroke-width="2.2"/>
      ${arrowHead(startX, 154, cx, 216, "var(--accent)", 10)}
      <rect x="${x}" y="218" width="${boxW}" height="82" rx="8" fill="var(--box-fill)" stroke="var(--box-stroke)" stroke-width="2.2"/>
      <text x="${cx}" y="254" font-size="18" font-weight="700" fill="var(--ink)" text-anchor="middle">${esc(m.title)}</text>
      <text x="${cx}" y="282" font-size="15" fill="var(--muted)" text-anchor="middle">${esc(m.sub)}</text>`;
    })
    .join("\n      ");

  return `<svg viewBox="0 0 644 ${d.caption ? 374 : 344}" width="100%" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="20" width="604" height="316" rx="14" fill="var(--box-fill)" stroke="var(--accent)" stroke-width="2.2" stroke-dasharray="8,6"/>
      <text x="322" y="52" font-size="17" font-weight="700" fill="var(--accent-text)" text-anchor="middle">${esc(d.boundaryTitle)}</text>

      <rect x="220" y="82" width="204" height="72" rx="8" fill="var(--accent-bg)" stroke="var(--accent)" stroke-width="2.5"/>
      <text x="322" y="114" font-size="19" font-weight="700" fill="var(--accent-text)" text-anchor="middle">${esc(d.lead?.title)}</text>
      <text x="322" y="140" font-size="15" fill="var(--accent-text)" text-anchor="middle">${esc(d.lead?.sub)}</text>

      ${membersMarkup}
      ${d.caption ? `<text x="322" y="362" font-size="16" font-weight="500" fill="var(--muted)" text-anchor="middle">${esc(d.caption)}</text>` : ""}
    </svg>`;
}

// 13. timeline-outcomes (v0.2): 3-step timeline (top) + divider + 3 outcome rows
function renderTimelineOutcomes(d) {
  const steps = (d.steps ?? []).slice(0, 3);
  const outcomes = (d.outcomes ?? []).slice(0, 3);
  const xs = [14, 230, 456];
  const ws = [166, 176, 174];

  const stepMarkup = steps
    .map((s, i) => {
      const c = statusColors(s.status);
      const nextCol = i + 1 < steps.length && steps[i + 1].status === "danger" ? "var(--danger)" : "var(--box-stroke)";
      const arrow =
        i < steps.length - 1
          ? `<line x1="${xs[i] + ws[i]}" y1="55" x2="${xs[i + 1] - 9}" y2="55" stroke="${nextCol}" stroke-width="2.2"/>
      ${arrowHead(xs[i] + ws[i], 55, xs[i + 1] - 2, 55, nextCol, 9)}`
          : "";
      return `<rect x="${xs[i]}" y="24" width="${ws[i]}" height="62" rx="6" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${c.sw}"/>
      <text x="${xs[i] + ws[i] / 2}" y="52" font-size="17" font-weight="700" fill="${c.text}" text-anchor="middle">${esc(s.title)}</text>
      <text x="${xs[i] + ws[i] / 2}" y="75" font-size="14" fill="${s.status === "danger" ? "var(--danger-text)" : "var(--muted)"}" text-anchor="middle">${esc(s.sub)}</text>
      ${arrow}`;
    })
    .join("\n      ");

  const outMarkup = outcomes
    .map((o, i) => {
      const y = 176 + i * 68;
      const mid = y + 27;
      const c = statusColors(o.status);
      const arrowCol = o.status === "danger" ? "var(--danger)" : o.status === "muted" ? "var(--muted-stroke)" : "var(--accent)";
      return `<rect x="14" y="${y}" width="224" height="54" rx="6" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${c.sw}"/>
      <text x="126" y="${mid + 6}" font-size="16.5" font-weight="600" fill="${c.text}" text-anchor="middle">${esc(o.when)}</text>
      <line x1="238" y1="${mid}" x2="274" y2="${mid}" stroke="${arrowCol}" stroke-width="2.2"/>
      ${arrowHead(238, mid, 282, mid, arrowCol, 9)}
      <rect x="284" y="${y}" width="346" height="54" rx="6" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${c.sw}"/>
      <text x="457" y="${mid + 6}" font-size="16.5" font-weight="600" fill="${c.text}" text-anchor="middle">${esc(o.result)}</text>`;
    })
    .join("\n      ");

  const h = 176 + outcomes.length * 68;
  return `<svg viewBox="0 0 644 ${h}" width="100%" xmlns="http://www.w3.org/2000/svg">
      ${stepMarkup}
      <line x1="14" y1="126" x2="630" y2="126" stroke="var(--divider)" stroke-width="1.5"/>
      <text x="322" y="156" font-size="17" font-weight="700" fill="var(--ink)" text-anchor="middle">${esc(d.dividerTitle ?? "恢复后分三种情况：")}</text>
      ${outMarkup}
    </svg>`;
}

// 14. stored-vs-steps (v0.2): left persistence checklist + right 3-step reconnect flow + bottom callout
function renderStoredVsSteps(d) {
  const left = d.left ?? {};
  const right = d.right ?? {};
  const leftItems = (left.items ?? []).slice(0, 3);
  const rightSteps = (right.steps ?? []).slice(0, 3);

  const leftMarkup = leftItems
    .map((item, i) => {
      const y = 54 + i * 74;
      const c = statusColors(item.status ?? "accent");
      return `<rect x="20" y="${y}" width="276" height="56" rx="6" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${c.sw}"/>
      <text x="158" y="${y + 35}" font-size="18" font-weight="600" fill="${c.text}" text-anchor="middle">${esc(item.label)}</text>`;
    })
    .join("\n      ");

  const rightMarkup = rightSteps
    .map((step, i) => {
      const y = 54 + i * 76;
      const c = statusColors(step.status ?? (i === rightSteps.length - 1 ? "accent" : "normal"));
      const arrow =
        i < rightSteps.length - 1
          ? `<line x1="486" y1="${y + 54}" x2="486" y2="${y + 68}" stroke="var(--accent)" stroke-width="2.2"/>
      ${arrowHead(486, y + 54, 486, y + 73, "var(--accent)", 8)}`
          : "";
      return `<rect x="348" y="${y}" width="276" height="54" rx="6" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${c.sw}"/>
      <text x="486" y="${y + 34}" font-size="18" font-weight="600" fill="${c.text}" text-anchor="middle">${esc(step.label)}</text>
      ${arrow}`;
    })
    .join("\n      ");

  const callout = d.callout
    ? `<rect x="20" y="286" width="604" height="50" rx="6" fill="var(--muted-bg)" stroke="var(--divider)" stroke-width="1.5"/>
      <text x="322" y="317" font-size="16" font-weight="600" fill="var(--body-ink)" text-anchor="middle">${esc(d.callout)}</text>`
    : "";

  return `<svg viewBox="0 0 644 ${d.callout ? 352 : 284}" width="100%" xmlns="http://www.w3.org/2000/svg">
      <text x="158" y="32" font-size="19" font-weight="700" fill="var(--ink)" text-anchor="middle">${esc(left.title)}</text>
      ${leftMarkup}
      <text x="486" y="32" font-size="19" font-weight="700" fill="var(--accent-text)" text-anchor="middle">${esc(right.title)}</text>
      ${rightMarkup}
      ${callout}
    </svg>`;
}

export const DIAGRAM_RENDERERS = {
  "latency-compare": renderLatencyCompare,
  fanout: renderFanout,
  "hub-spoke": renderHubSpoke,
  "queue-dlq": renderQueueDlq,
  "pipeline-risks": renderPipelineRisks,
  "req-reply": renderReqReply,
  "two-col-compare": renderTwoColCompare,
  "roles-row": renderRolesRow,
  "event-outcomes": renderEventOutcomes,
  "two-to-one-merge": renderTwoToOneMerge,
  "auth-guard": renderAuthGuard,
  "room-group": renderRoomGroup,
  "timeline-outcomes": renderTimelineOutcomes,
  "stored-vs-steps": renderStoredVsSteps,
};

export function renderDiagram(diagram) {
  const fn = DIAGRAM_RENDERERS[diagram?.type];
  if (!fn) {
    throw new Error(`Unsupported diagram type: ${diagram?.type}`);
  }
  return fn(diagram);
}
