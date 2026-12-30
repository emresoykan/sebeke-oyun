// Small scenic illustrations at real locations. These are never game assets
// in the site registry and cannot be purchased by clicking the drawing.
import { pen, stamp, shadow } from "./brushes.js";

// motif, name (TR / EN), latitude, longitude, zoom, thumbnail background
export const sights=[
  ["balloons","Kapadokya","Cappadocia",38.65,34.83,6.3,"#f6d996"],
  ["dam","Norveç fiyortları","Norwegian fjords",60.41,7.36,5.55,"#9ed9c4"],
  ["pyramids","Gize Piramitleri","Giza pyramids",29.98,31.14,5.55,"#fad497"],
  ["wind","Kuzey Denizi","North Sea",55.15,1.78,5.35,"#287b8b"],
  ["torii","Fuji Dağı","Mount Fuji",35.36,138.73,6.25,"#bcdfa1"],
  ["toucan","Amazon Havzası","Amazon basin",-3.42,-62.1,5.4,"#8bcc95"],
  ["solar","Benban Güneş Parkı","Benban solar park",24.46,32.74,6.25,"#ffcc7f"],
  ["bison","Yellowstone","Yellowstone",44.6,-110.5,5.25,"#dcc882"],
  ["rock","Uluru","Uluru",-25.34,131.03,5.3,"#f8bc83"],
  ["giraffe","Serengeti","Serengeti",-2.33,34.82,5.35,"#f4d87c"],
  ["tower","Paris","Paris",48.858,2.294,5.55,"#bfdb96"],
  ["terraces","Machu Picchu","Machu Picchu",-13.163,-72.545,5.6,"#b5d6a7"],
  ["temple","Bali","Bali",-8.37,115.19,6.4,"#abdca2"],
  ["dam","Itaipu Barajı","Itaipu dam",-25.41,-54.59,6.2,"#9ad4af"],
  ["wind","Horns Rev","Horns Rev",55.52,7.85,6.4,"#2f8593"],
  ["solar","Nûr Güneş Parkı","Noor solar complex",31.05,-6.86,6.1,"#ffcc7f"],
];
const white="#fff8d9",ink="#19494d",sun="#ffc345",water="#48baba";
const motifs={
  balloons(c,p){
    p("#aa6640","M-24 0l8-17 6 11 10-7L6 0ZM10 1l9-11 7 12Z");
    p("#ffe4ac","M-24 0l8-17-2 16ZM-16 0l15-13-5 12ZM10 1l9-11-3 11Z");
    function balloon(x,y,s,col){
      stamp(c,x,y,s,()=>{
        p("#77412d","M-3-5H3L2-1H-2ZM-2-4l-2-5h8L2-4Z");
        p(col,"M-3-7C-6-12-13-16-12-25C-11-40 11-40 12-25C13-16 6-12 3-7Z");
        p(white,"M-2-7C-6-17-11-29-3-35Q-6-25 0-7ZM2-7Q10-23 3-35Q14-29 3-7Z");
        p("#74363c42","M-11-19Q1-26 11-20L4-8H-3Z");
        p(sun,"M-10-17Q0-20 10-17L8-14Q0-17-8-14Z");
      });
    }
    balloon(14,-14,.64,"#178b93");balloon(-3,-2,1.11,"#e9563b");
  },
  pyramids(c,p){
    for(const [x,y,s] of [[13,-6,.78],[-6,0,1], [17,3,.51]])stamp(c,x,y,s,()=>{
      p("#995231","M-23 0L1-31L23-4 5 2Z");
      p("#ffdc77","M-23 0L1-31 5 2Z");
      p(white,"M-23 0L1-31 5 2",1.35);
      p("#e3a141","M-16-7l18 1m-13-7l13 1m-8-7l7 1",1.3);
    });
  },
  wind(c,p){
    for(const [x,y,s] of [[-20,-7,.68],[17,-9,.76],[-2,0,1]])stamp(c,x,y,s,()=>{
      p("#83e6e4","M-10 0q5 4 10 0q4 4 10 0",1.5);
      p(ink,"M-2 0L0-27 2 0Z");
      p(white,"M0-2V-25",2);
      p(sun,"M-2-1v-6h4v6Z");
      for(let i=0;i<3;i++){
        c.save();c.translate(0,-26);c.rotate(Math.PI*(i*2/3+.06));
        p(white,"M0 0L-2-7 1-20 2-5Z");c.restore();
      }
      p(sun,"M-2-26a2 2 0 1 1 4 0a2 2 0 1 1-4 0");
    });
  },
  dam(c,p){
    p("#336c61","M-30 0l7-27 6 7 8-19 17 18 13-12L31-2Z");
    p("#a0c9b1","M-23-27l7 20 7-32 1 25 29-19-6 20L4-7Z");
    p(white,"M-17-24l8-15 11 12-9-3-2 4-3-3ZM12-24l9-9 5 14-6-7-3 4Z");
    p(water,"M-21-16L0-21 23-17 0-6ZM-17 0L1-5l23 6-19 5Z");
    p("#456073","M-23-18Q0-11 22-18L17-1Q0 5-16 0Z");
    p("#fff2d6","M-23-18Q0-11 22-18L21-14Q0-7-21-14Z");
    p("#d4e6cf","M-15-14l4 14M-8-13L-6 0M13-15L11 0M6-13L5 0",3);
    p("#9be5e8","M-4-12h7L5 3H-7Z");
    p(white,"M-3-11L-5 1M0-11V0M-9 2Q-3 0 1 3L9 2",1.6);
  },
  solar(c,p){
    p(sun,"M-1-33A9 9 0 1 1 17-33A9 9 0 1 1-1-33");
    p(white,"M8-46V-50M20-34H24M-4-34H-8M17-42L20-45M-1-42L-4-45",1.7);
    for(let i=0;i<3;i++)stamp(c,5-i*5,-18+i*10,1,()=>{
      p(ink,"M-18 0V4M14 0V4",2.5);
      p("#245081","M-22 0l6-10H22L16 0Z");
      p("#c7faf4","M-22 0l6-10H22L16 0ZM-12 0l6-10M-2 0L4-10M7 0l6-10M-19-5H19",1.1);
    });
  },
  torii(c,p){
    p("#426a88","M-31-4Q-14-15-6-36H5Q11-17 31-4Z");
    p("#a0bbc4","M-31-4Q-14-15-6-36L-1-28-8-5Z");
    p(white,"M-17-17Q-10-26-6-36H5Q8-25 15-19L6-23 3-19 0-24-5-20-6-25Z");
    p("#fbb8bb","M-23-18a7 7 0 1 1 0 13a6 6 0 1 1 0-13M21-16a6 6 0 1 1 0 12a6 6 0 1 1 0-12");
    p("#b63724","M-9-20L-11 1M9-20L11 1M-15-15H15M-16-21Q0-18 16-21",4);
    p(ink,"M-18-24Q0-21 18-24M-11-3V1M11-3V1",3);
    p(sun,"M-2-20H2V-14H-2Z");
  },
  toucan(c,p){
    p("#337648","M-30-12Q-20-29 0-6Q7-19 30-14Q16 2-1-6L-26 5Z");
    p("#643e30","M-21 0Q-4-9 21-4",4);
    p("#133c45","M-24 1L-17-20Q-15-37-5-36Q6-34 4-21Q9-4-9-5Z");
    p("#255c69","M-21-3Q-12-29-5-19Q-1-13-21-3");
    p(white,"M-8-28Q0-39 3-27L4-13Q-5-10-8-28");
    p("#ec6740","M0-33Q25-38 24-18L0-24Z");
    p(sun,"M0-33Q20-37 24-21Q15-29 0-26Z");
    p(ink,"M16-28Q25-29 24-18L18-20ZM-6-29a2 2 0 1 1 4 0a2 2 0 1 1-4 0");
  },
  rock(c,p){
    p("#ba492e","M-30 0L-24-14-15-20 3-21 17-18 23-10 29 0 0 2Z");
    p("#f68641","M-30 0L-24-14-15-20 3-21 17-18 23-10 6-12-2-6-6-14-12-7-12-12-18-7-19-9Z");
    p("#88302d","M-22 0l9-12-5 12M-8 0l4-9L-5 0M3 0l1-11L7 0M18 0l-3-12 8 12");
    p("#ffbd5a","M-23-14l9-5 17-1 13 3",2);
  },
  giraffe(c,p){
    p("#7f4122","M-14-12L-17 1M2-14L5 0M-14-16Q-23-14-20-6M11-34L10-42M14-34L15-41",2);
    p("#ea9731","M-14 1L-15-13Q-14-20-4-19L2-20 9-37 16-37 22-32 20-29 13-30 7-12 8 1H5L1-11-10-10-11 1Z");
    p("#995329","M-12-17l5-1v4l-4 1ZM-4-18H1V-14H-4ZM6-24l4 1-1 4-5-1ZM8-29l3-4 3 3-2 4ZM9-35l-7-5q0 7 7 5");
    p(ink,"M15-34h1M19-30h2",2);
  },
  bison(c,p){
    p("#493234","M-15 0l-3-12 4-9 8 4Q7-31 16-22L22-14 20-5 13-8 9-4 8-11 6-10 4 1H0V-8H-9L-11 1Z");
    p("#976043","M-24-9Q-17-26-5-19L-9-11-13-8-18-17Z");
    p("#744238","M-6-19Q8-35 18-21L11-18 10-13-2-11Z");
    p(white,"M13-18Q22-15 24-23Q25-12 14-14ZM15-12h2v2H15Z");
  },
  tower(c,p){
    p("#344e57","M-19 0Q-3-13-2-44H2Q3-13 19 0H10Q0-17-10 0ZM-12-12H12V-9H-12ZM-7-24H7V-21H-7Z");
    p("#d58b45","M-16-1Q-1-18-1-41M-9-11H10M-5-23H5",1.8);
    p("#b9553e","M0-42v-9",1.6);
  },
  terraces(c,p){
    p("#316c58","M-28-4L-16-23-10-16 4-41 12-34 26-1Z");
    p("#81ae65","M4-41L-1-6-21 0ZM12-34L26-1H16Z");
    p("#d9c890","M-27-4L7-11V-6L22-8V-4L-19 3ZM-23-10L6-17V-13L-23-7Z");
    p("#815f4d","M-18-12V-21L-8-22V-15ZM-1-11V-18H9V-13Z");
    p(white,"M-15-14V-18M2-12V-16",2);
  },
  temple(c,p){
    p("#a15030","M-10 0v-24h20V0M-4-25v-11h8v11");
    for(let i=0;i<4;i++)stamp(c,0,-28+i*8,.45+i*.22,()=>{
      p(ink,"M-22-5Q-12-4 0-16Q12-4 22-5L16 0H-16Z");
      p("#f4b43f","M-21-5L-16 0H16L21-5",1.6);
    });
    p(sun,"M0-39V-46M-4-12V-8M4-12V-8",2.4);
  }
};

export function drawSight(c,x,y,scale,kind){
  stamp(c,x,y,scale,()=>{
    shadow(c,26,4);motifs[kind](c,pen(c));
  });
}
