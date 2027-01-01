// Public fixture only. No private project, location, username or company inputs.
import { contest } from "./world.js";
import { saveFile } from "../investment/files.js";
export async function scorecard(week, path, L) {
  const { s, points } = contest(week, path);
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 628;
  const c = canvas.getContext("2d"),
    logo = document.querySelector(".brand img");
  const atlas = new Image();
  atlas.src = import.meta.env.BASE_URL + "textures/atlas-world.webp";
  await Promise.all([atlas.decode(), logo.decode(), document.fonts.ready]);
  c.fillStyle = "#092f35";
  c.fillRect(0, 0, 1200, 628);
  c.drawImage(atlas, 0, 480, 2048, 1100, 190, 15, 1080, 580);
  const gradient = c.createLinearGradient(330, 0, 1200, 0);
  gradient.addColorStop(0, "#092f35");
  gradient.addColorStop(0.6, "#092f3555");
  gradient.addColorStop(1, "#092f3522");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 1200, 628);
  const shade = c.createLinearGradient(0, 0, 0, 628);
  shade.addColorStop(0, "#092f35");
  shade.addColorStop(0.38, "#092f3500");
  shade.addColorStop(0.72, "#092f35d9");
  shade.addColorStop(1, "#092f35");
  c.fillStyle = shade;
  c.fillRect(0, 0, 1200, 628);
  const mint = "#b4e1d4",
    gold = "#ffda79",
    white = "#fffdf1";
  function text(t, x, y, size, color = white, weight = 650, max = 1050) {
    c.font = weight + " " + size + "px Board, sans-serif";
    c.fillStyle = color;
    c.fillText(t, x, y, max);
  }
  c.drawImage(logo, 55, 40, 52, 52);
  text("VIRTENS Energy Finance", 122, 77, 34);
  text(L("HAFTA", "WEEK") + "  /  " + week, 927, 77, 22, gold);
  text("CEO Challenge", 55, 198, 72);
  text(points + " " + L("puan", "pts"), 54, 304, 94, gold);
  text(
    L(
      "Benim kararlarım. Aynı şirketle sen ne yapardın?",
      "My decisions. What would you do with the same company?",
    ),
    58,
    362,
    26,
    white,
    530,
  );
  const events = L(
    ["Fiyat şoku", "Üretim düşüşü", "Faiz ve kur"],
    ["Price crash", "Resource drought", "Credit squeeze"],
  );
  s.world.years.forEach((r, i) => {
    const x = 56 + i * 369;
    c.fillStyle = "#0b4946";
    c.beginPath();
    if (c.roundRect) c.roundRect(x, 409, 350, 125, 17);
    else c.rect(x, 409, 350, 125);
    c.fill();
    text("0" + (i + 1) + "    " + events[(week + i) % 3], x + 20, 448, 23, mint, 590, 310);
    text(
      "DSCR   " +
        r.dscr.toLocaleString(document.documentElement.lang, {
          minimumFractionDigits: 3,
          maximumFractionDigits: 3,
        }) +
        "×",
      x + 20,
      503,
      35,
      white,
      680,
      310,
    );
  });
  text(
    L("Simülasyon   /   Örnek şirket   /   USD", "Simulation   /   Sample company   /   USD"),
    58,
    591,
    21,
    mint,
    500,
  );
  text("emresoykan.github.io/sebeke-oyun", 756, 591, 21, gold, 590, 389);
  const png = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) throw Error("png");
  saveFile("VIRTENS-CEO-" + week + ".png", png, "image/png");
}
