// Kıta, okyanus ve deniz adları (düz haritada uzak planda; koyu temalı dünya haritalarındaki gibi)
// [ad, boylam, enlem, tür]: k = kıta, o = okyanus, d = deniz
import { T } from "../i18n.js";
export const GEO_LABELS=[
  [T("AVRUPA","EUROPE"),15,52,"k"],[T("AFRİKA","AFRICA"),20,5,"k"],[T("ASYA","ASIA"),92,48,"k"],[T("KUZEY AMERİKA","NORTH AMERICA"),-100,46,"k"],[T("GÜNEY AMERİKA","SOUTH AMERICA"),-58,-14,"k"],[T("OKYANUSYA","OCEANIA"),134,-26,"k"],[T("ANTARKTİKA","ANTARCTICA"),20,-76,"k"],
  [T("Kuzey Atlas Okyanusu","North Atlantic Ocean"),-40,32,"o"],[T("Güney Atlas Okyanusu","South Atlantic Ocean"),-15,-28,"o"],[T("Kuzey Büyük Okyanus","North Pacific Ocean"),-150,28,"o"],[T("Güney Büyük Okyanus","South Pacific Ocean"),-120,-32,"o"],
  [T("Hint Okyanusu","Indian Ocean"),80,-20,"o"],[T("Güney Okyanusu","Southern Ocean"),60,-60,"o"],[T("Arktik Okyanusu","Arctic Ocean"),-20,80,"o"],
  [T("Akdeniz","Mediterranean Sea"),18,34.6,"d"],[T("Karadeniz","Black Sea"),34,43.4,"d"],[T("Kızıldeniz","Red Sea"),38.5,20.5,"d"],[T("Arap Denizi","Arabian Sea"),64,15,"d"],[T("Karayip Denizi","Caribbean Sea"),-75,15,"d"],[T("Kuzey Denizi","North Sea"),3,56,"d"],
  [T("Baltık Denizi","Baltic Sea"),19.5,57.5,"d"],[T("Hazar Denizi","Caspian Sea"),51,42,"d"],[T("Ege Denizi","Aegean Sea"),25,38.6,"d"],[T("Bengal Körfezi","Bay of Bengal"),88,15,"d"],[T("Güney Çin Denizi","South China Sea"),114,14,"d"],[T("Meksika Körfezi","Gulf of Mexico"),-90,25,"d"],
  [T("Basra Körfezi","Persian Gulf"),51,27,"d"],[T("Japon Denizi","Sea of Japan"),134,40,"d"],[T("Tasman Denizi","Tasman Sea"),160,-38,"d"],[T("Barents Denizi","Barents Sea"),40,73,"d"]
];
