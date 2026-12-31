const xe=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"");
const col=i=>{let s="";for(i++;i;i=(i-1)/26|0)s=String.fromCharCode(65+(i-1)%26)+s;return s;};
let tab=null;const crc=b=>{tab??=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^(n>>>1):n>>>1;return n>>>0;});let c=~0;for(let i=0;i<b.length;i++)c=tab[(c^b[i])&255]^(c>>>8);return ~c>>>0;};
export function zip(files){
  const te=new TextEncoder(),out=[],dir=[];let off=0;
  for(const[name,txt]of files){const n=te.encode(name),d=typeof txt==="string"?te.encode(txt):txt,h=new DataView(new ArrayBuffer(30)),c=crc(d);h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,0x21,true);h.setUint32(14,c,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,n.length,true);
    const e=new DataView(new ArrayBuffer(46));e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x800,true);e.setUint16(14,0x21,true);e.setUint32(16,c,true);e.setUint32(20,d.length,true);e.setUint32(24,d.length,true);e.setUint16(28,n.length,true);e.setUint32(42,off,true);
    out.push(new Uint8Array(h.buffer),n,d);dir.push(new Uint8Array(e.buffer),n);off+=30+n.length+d.length;}
  const ds=dir.reduce((a,x)=>a+x.length,0),z=new DataView(new ArrayBuffer(22));z.setUint32(0,0x06054b50,true);z.setUint16(8,files.length,true);z.setUint16(10,files.length,true);z.setUint32(12,ds,true);z.setUint32(16,off,true);
  const all=[...out,...dir,new Uint8Array(z.buffer)],r=new Uint8Array(all.reduce((a,x)=>a+x.length,0));let p=0;for(const x of all){r.set(x,p);p+=x.length;}return r;
}
// sheets: [{n:ad, r:[[...]], w:[sütun genişliği]}]; ilk satır kalın
// Only explicit instances created by the application may become formulas.
// User-provided strings, even those beginning with "=" remain inline text.
export class Formula {
  constructor(expr, value, style = 2) {
    this.expr = expr;
    this.value = value;
    this.style = style;
  }
}
export function xlsx(sheets){
  const cell=(v,r,c,b)=>{const a=col(c)+(r+1);if (v instanceof Formula) {
    const empty = v.value == null;
    if (!empty && !Number.isFinite(v.value)) throw Error("Invalid workbook value");
    return `<c r="${a}" s="${v.style}"${empty?' t="str"':""}><f>${xe(v.expr)}</f><v>${empty?"":v.value}</v></c>`;
  }
  return v==null||v===""||typeof v==="number"&&!isFinite(v)?"":typeof v==="number"?`<c r="${a}"${b?' s="1"':""}><v>${v}</v></c>`:`<c r="${a}" t="inlineStr"${b?' s="1"':""}><is><t xml:space="preserve">${xe(v)}</t></is></c>`;};
  const H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',M="http://schemas.openxmlformats.org/spreadsheetml/2006/main",R="http://schemas.openxmlformats.org/officeDocument/2006/relationships",P="http://schemas.openxmlformats.org/package/2006/";
  return zip([["[Content_Types].xml",`${H}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels",`${H}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml",`${H}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${sheets.map((s,i)=>`<sheet name="${xe(s.n).slice(0,31)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels",`${H}<Relationships xmlns="${P}relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${R}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length+1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml",`${H}<styleSheet xmlns="${M}"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0000"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B534F"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf fontId="0"/></cellStyleXfs><cellXfs count="5"><xf fontId="0" xfId="0"/><xf fontId="1" xfId="0" applyFont="1" applyFill="1" fillId="2"/><xf xfId="0" numFmtId="4" applyNumberFormat="1"/><xf xfId="0" numFmtId="164" applyNumberFormat="1"/><xf xfId="0" numFmtId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s,i)=>[`xl/worksheets/sheet${i+1}.xml`,`${H}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${(s.w||[]).map((w,k)=>`<col min="${k+1}" max="${k+1}" width="${w}" customWidth="1"/>`).join("")||'<col min="1" max="1" width="24" customWidth="1"/>'}</cols><sheetData>${s.r.map((r,y)=>`<row r="${y+1}">${r.map((v,x)=>cell(v,y,x,y===0)).join("")}</row>`).join("")}</sheetData></worksheet>`])]);
}
