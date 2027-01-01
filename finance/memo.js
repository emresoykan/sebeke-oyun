// Render in the browser so the report uses the same glyphs and local number formatting as the screen.
function pdf(page) {
  const data = atob(page.toDataURL("image/jpeg", 0.96).split(",")[1]);
  const img = Uint8Array.from(data, (c) => c.charCodeAt(0));
  const parts = [],
    index = [0],
    enc = new TextEncoder();
  let size = 0;
  const write = (p) => {
    const bytes = typeof p === "string" ? enc.encode(p) : p;
    parts.push(bytes);
    size += bytes.length;
  };
  const obj = (id, body) => {
    index[id] = size;
    write(id + " 0 obj\n" + body + "\nendobj\n");
  };
  write("%PDF-1.4\n%âãÏÓ\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Count 1 /Kids [3 0 R] >>");
  obj(
    3,
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>",
  );
  index[4] = size;
  write(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`,
  );
  write(img);
  write("\nendstream\nendobj\n");
  const program = "q 595 0 0 842 0 0 cm /Im0 Do Q\n";
  obj(5, `<< /Length ${program.length} >>\nstream\n${program}endstream`);
  const offset = size;
  write("xref\n0 6\n0000000000 65535 f \n");
  for (const n of index.slice(1)) write(String(n).padStart(10, "0") + " 00000 n \n");
  write(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}
export async function memo({ study, year, t, s, holding, currency, title, labels, L, cash, ratio, risk, illustrative }) {
  const logo = document.querySelector(".brand img");
  await Promise.all([document.fonts.ready, logo.decode()]);
  const canvas = document.createElement("canvas");
  canvas.width = 794 * 3;
  canvas.height = 1123 * 3;
  const ctx = canvas.getContext("2d");
  ctx.scale(3, 3);
  const ink = "#0b3539",
    green = "#057363",
    muted = "#4d676b",
    coral = "#a83520",
    paper = "#ffffff",
    mint = "#e8f5f0";
  // Arabic mirrors the sheet; isolation keeps figures and their units together.
  const rtl = document.documentElement.dir === "rtl",
    keep = (v) => (rtl ? "\u2066" + v + "\u2069" : v);
  function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(rtl ? 794 - x - w : x, y, w, h);
  }
  function put(text, x, y, sz = 15, weight = 500, color = ink, w = 700, align = "left") {
    ctx.font = weight + " " + sz + "px Board, Arial, sans-serif";
    text = String(text);
    ctx.textAlign = rtl ? (align === "left" ? "right" : "left") : align;
    ctx.direction = rtl && /[\u0600-\u06ff]/.test(text) ? "rtl" : "ltr";
    ctx.fillStyle = color;
    ctx.fillText(text, rtl ? 794 - x : x, y, w);
  }
  const right = (v, x, y, w = 155, color = ink, sz = 15) => put(v, x, y, sz, 650, color, w, "right");
  const short = (str) => (str.length > 25 ? str.slice(0, 24) + "…" : str);
  box(0, 0, 794, 1123, paper);
  box(0, 0, 794, 150, ink);
  ctx.drawImage(logo, rtl ? 718 : 44, 26, 32, 32);
  put("VIRTENS Energy Finance", 86, 49, 23, 700, paper);
  right(new Date().toISOString().slice(0, 10) + "   /   " + currency, 750, 49, 235, "#b6dbce");
  put(L("Yatırım komitesi özeti", "Investment committee memo"), 44, 102, 34, 680, paper);
  put(
    [
      title,
      L("12 aylık stres testi", "12-month stress test"),
      illustrative ? L("Örnek", "Illustrative") : L("Kullanıcı senaryosu", "User scenario"),
    ].join("    /    "),
    44,
    130,
    15,
    500,
    "#f5cf7a",
  );
  const labs = [
    L("Fiyat", "Price"),
    L("Üretim", "Output"),
    L("Gider", "Costs"),
    L("Faiz", "Rate"),
    L("Kur", "FX"),
  ];
  put(
    ["price", "output", "cost", "rate", "fx"]
      .map((k, i) => labs[i] + "  " + keep((s[k] > 0 ? "+" : "") + s[k] + (k === "rate" ? "" : "%")) + (k === "rate" ? " " + L("bp", "bp") : ""))
      .join("       •       "),
    44,
    185,
    15,
    600,
    green,
  );
  box(44, 207, 706, 88, mint);
  [
    [L("Borç sonrası nakit", "After debt"), cash(t.cash)],
    ["DSCR", ratio(t.dscr)],
    [L("Kredi eşiği altında", "Below covenant"), t.breaches + " / " + t.rows.length],
    [L("Kısıtlı nakit", "Cash retained"), cash(t.retained)],
  ].forEach(([h, v], i) => {
    const x = 57 + i * 176;
    put(h, x, 237, 14, 500, muted, 155);
    put(v, x, 272, 23, 700, ink, 155);
  });
  const group = (k, v, y) => {
    put(k, 44, y, 14, 700, green);
    put(v, 83, y, 21, 670);
  };
  group("01", L("Öncelikli projeler", "Priority exposures"), 338);
  const priority = t.rows
    .map((r, i) => ({ ...r, id: labels[i] }))
    .sort(
      (a, b) =>
        b.breach - a.breach || b.support - a.support || b.blocked - a.blocked || b.testGap - a.testGap,
    );
  right(
    L("Gösterilen ", "Showing ") + keep(Math.min(5, t.rows.length) + " / " + t.rows.length),
    750,
    338,
    190,
    muted,
    14,
  );
  box(44, 356, 706, 34, ink);
  put(L("Proje", "Project"), 54, 379, 13, 600, paper);
  ["DSCR", L("Borç sonrası", "After debt"), L("Destek", "Support"), L("Durum", "Status")].forEach((v, i) =>
    right(v, [313, 449, 584, 740][i], 379, 130, paper, 13),
  );
  priority.slice(0, 5).forEach((r, i) => {
    const y = 417 + 42 * i;
    put(short(r.id), 54, y, 15, 630, ink, 184);
    right(ratio(r.dscr), 313, y, 72);
    right(cash(r.cash), 449, y, 125, r.cash < 0 ? coral : ink);
    right(cash(r.support), 584, y, 125);
    right(risk(r.status), 740, y, 145, r.breach ? coral : r.blocked ? "#815500" : green, 14);
    box(44, y + 14, 706, 1, "#dce4e2");
  });
  const y = 450 + 42 * Math.min(5, t.rows.length);
  group("02", L("Fonlama ve dağıtım", "Funding & distributions"), y);
  [
    [
      ["CFADS", t.cfads],
      [L("Borç servisi", "Debt service"), t.debt],
      [L("DSRA çekimi", "DSRA draws"), t.draw],
      [L("DSRA hedef açığı", "Reserve gap"), t.shortReserve],
      [L("Toplam nakit desteği", "Total cash support"), t.support],
    ],
    [
      [L("Holding açılışı", "Parent opening cash"), holding.opening],
      [L("Holding gideri", "Parent outflows"), holding.costs],
      [L("Holding katkısı", "Parent funding"), t.contribution],
      [L("Dağıtım payı", "Parent receipts"), t.upstream],
      [L("Holding kapanışı", "Parent closing cash"), t.end],
    ],
  ].forEach((rows, j) =>
    rows.forEach(([l, v], i) => {
      const x = 44 + j * 368,
        base = y + 35 + 29 * i;
      put(l, x, base, 15, 500, muted, 171);
      right(cash(v), x + 338, base, 157);
    }),
  );
  const first = priority[0];
  box(44, y + 177, 706, 98, "#fcf3dc");
  put(
    L("Dağıtım öncesi holding ihtiyacı", "Parent funding gap before distributions") +
      "   " +
      keep(cash(t.bridge)),
    59,
    y + 206,
    18,
    675,
    ink,
    670,
  );
  put(
    keep(short(first.id)) +
      "   /   " +
      L("Kredi eşiğine kalan CFADS", "Covenant CFADS gap") +
      "  " +
      keep(cash(first.testGap)) +
      "   /   " +
      L("İlk destek ayı", "First support month") +
      "  " +
      (first.firstNeed || "—"),
    59,
    y + 231,
    15,
    600,
    ink,
    666,
  );
  put(
    t.breaches
      ? L(
          "Kredi koşullarını, düzeltme hakkını ve süreyi kontrol edin.",
          "Review covenant definitions, cure rights and deadlines with the lender.",
        )
      : t.support || t.shortReserve
        ? L(
            "Ödeme takvimini ve rezervin tamamlanmasını doğrulayın.",
            "Confirm funding dates and reserve replenishment.",
          )
        : L(
            "Dağıtımdan önce sözleşme kısıtlarını doğrulayın.",
            "Verify all contractual restrictions before releasing cash.",
          ),
    59,
    y + 258,
    15,
    500,
    ink,
    666,
  );
  box(44, 974, 706, 1, "#b1c6c5");
  [
    L("Kapsam ve sınırlamalar", "Basis & limitations"),
    L(
      "DSCR = CFADS / yıllık borç servisi. Destek ve rezerv kullanımı CFADS’a dahil değildir.",
      "DSCR = CFADS / annual debt service. Cash support and reserve draws are excluded from CFADS.",
    ),
    L(
      "Yıl sonu dağıtımları pay oranındadır. Kapanış ek köprü finansmanı içermez.",
      "Year-end distributions reflect ownership. Closing cash excludes new bridge financing.",
    ),
    L(
      "Ön değerlendirme. Yasal temerrüt, temettü kararı veya yatırım tavsiyesi değildir.",
      "Indicative screening only. No determination of default, dividend approval or investment advice.",
    ),
  ].forEach((v, i) => put(v, 44, 1000 + 22 * i, 14, i ? 460 : 670, i ? muted : green));
  if(study) right("WRI / EIA · "+study.row+" · "+year+" · CC BY 4.0",750,1100,350,muted,12);
  put("VIRTENS Energy Finance   /   " + L("Gizli", "Confidential"), 44, 1100, 13, 600, muted);
  right("01 / 01", 750, 1100, 88, muted, 13);
  return pdf(canvas);
}
