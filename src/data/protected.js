// Korunan alanlar: dünyaca bilinen milli parklar, merkez + yaklaşık yarıçap (km).
// Oyun dengesi için temsili daireler; gerçek park sınırları değildir.
// Ad kayda yazılır (world.js protectedAt → t.park); İngilizce arayüzde görünen ad parkName ile (5. öğe, Türkçeden farklıysa).
import { EN } from "../i18n.js";
export const PROTECTED=[
  ["Yellowstone",44.6,-110.5,55],["Yosemite",37.85,-119.55,25],["Büyük Kanyon",36.1,-112.1,35,"Grand Canyon"],["Banff",51.5,-116.0,45],
  ["Serengeti",-2.33,34.83,70],["Kruger",-24.0,31.5,70],["Masai Mara",-1.5,35.15,30],["Etosha",-18.85,16.3,55],
  ["Okavango Deltası",-19.3,22.9,55,"Okavango Delta"],["Virunga",-0.9,29.2,40],["Galápagos",-0.6,-90.5,110],["Jaú (Amazon)",-2.0,-62.0,70],
  ["Torres del Paine",-51.0,-73.0,25],["Iguazú",-25.65,-54.4,20],["Kakadu",-13.0,132.5,60],["Uluru-Kata Tjuta",-25.3,131.0,25],
  ["Fiordland",-45.4,167.5,60],["Plitvice Gölleri",44.88,15.6,12,"Plitvice Lakes"],["İsviçre Milli Parkı",46.66,10.2,12,"Swiss National Park"],["Lake District",54.5,-3.1,20],
  ["Białowieża Ormanı",52.75,23.85,18,"Białowieża Forest"],["Sarek",67.3,17.7,25],["Kaçkar Dağları",40.85,41.1,22,"Kaçkar Mountains"],["Göreme",38.65,34.85,10],
  ["Köprülü Kanyon",37.2,31.2,13,"Köprülü Canyon"],["Uludağ",40.1,29.15,9],["Jiuzhaigou",33.2,103.9,18],["Sundarbans",21.9,89.2,45],
  ["Chitwan",27.5,84.35,22],["Komodo",-8.55,119.5,22],["Fuji-Hakone-Izu",35.36,138.73,18],["Wadi Rum",29.6,35.4,18]
];
const EN_N=new Map(PROTECTED.filter(p=>p[4]).map(p=>[p[0],p[4]]));
// kayıttaki (Türkçe) park adının görünen adı
export const parkName=n=>EN&&n?EN_N.get(n)||n:n;
