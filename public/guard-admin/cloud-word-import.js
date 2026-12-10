'use strict';
// Chrome's isolated app requires a Trusted Type even for XML. Keep the policy
// private to an inert XML parser. Never return trusted markup to the caller.
const parseWordXML=(()=>{
  const check=xml=>{
    if(/<!DOCTYPE|<!ENTITY|<\?(?!xml\s)/i.test(xml))throw Error('Unsafe XML');
    return xml;
  };
  let parserPolicy;
  return xml=>{
    if(location.protocol==='isolated-app:'){
      parserPolicy??=trustedTypes.createPolicy('word-document-xml',{createHTML:check});
      xml=parserPolicy.createHTML(xml);
    }else check(xml);
    return new DOMParser().parseFromString(xml,'application/xml');
  };
})();
// Read one bounded OOXML part. Never follow links, expand attachments or render imported HTML.
async function wordParagraphs(file) {
  const max = 2 * 1024 * 1024;
  const bad = () => { throw Error('Try a smaller .docx or paste the words from your document.'); };
  if (!/\.docx$/i.test(file.name) || file.size > 12*1024*1024) bad();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const u16 = p => view.getUint16(p,true), u32 = p => view.getUint32(p,true);
  const decode = (start,size) => new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(start,start+size));
  let end = bytes.length-22;
  while(end >= Math.max(0,bytes.length-65557) && u32(end)!==0x06054b50)end--;
  if(end<0 || u32(end)!==0x06054b50 || end+22+u16(end+20)!==bytes.length || u16(end+10)>4096)bad();
  let p=u32(end+16), part;
  for(let n=0;n<u16(end+10);n++){
    if(p>=end || u32(p)!==0x02014b50)bad();
    if(decode(p+46,u16(p+28))==='word/document.xml'){
      if(part!==undefined)bad();
      part=p;
    }
    p+=46+u16(p+28)+u16(p+30)+u16(p+32);
  }
  if(p!==end || part===undefined || (u16(part+8)&1))bad();
  const method=u16(part+10), packed=u32(part+20), size=u32(part+24), local=u32(part+42);
  if(size>max || packed>max || ![0,8].includes(method) || u32(local)!==0x04034b50 ||
     method!==u16(local+8) || decode(local+30,u16(local+26))!=='word/document.xml')bad();
  const offset=local+30+u16(local+26)+u16(local+28);
  if(offset+packed>u32(end+16))bad();
  let data=bytes.subarray(offset,offset+packed);
  if(method===8){
    const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    data=new Uint8Array(size);
    let pos=0;
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      if(pos+value.length>size){await reader.cancel();bad();}
      data.set(value,pos);pos+=value.length;
    }
    if(pos!==size)bad();
  }
  if(data.length!==size)bad();
  let crc=-1;
  for(const octet of data){
    crc^=octet;
    for(let b=0;b<8;b++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  if(((~crc)>>>0)!==u32(part+16))bad();
  const xml=new TextDecoder('utf-8',{fatal:true}).decode(data);
  const doc=parseWordXML(xml);
  const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const lines=[];
  function read(node,depth){
    if(depth>64)bad();
    if(node.namespaceURI!==ns || ['del','moveFrom','drawing','object','pict'].includes(node.localName))return;
    if(node.localName==='p')lines.push('');
    if(lines.length>5000)bad();
    const text=node.localName==='t'?node.textContent:node.localName==='tab'?'\t':node.localName==='br'?'\n':'';
    if(text && lines.length)lines[lines.length-1]+=text;
    for(const child of node.children)read(child,depth+1);
  }
  read(doc.documentElement,0);
  const text=lines.join('\n');
  if(!text.trim()||text.length>200000||doc.getElementsByTagName('parsererror').length)bad();
  return text;
}

export { wordParagraphs };
