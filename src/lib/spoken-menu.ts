// Compare the short dish name supplied by the voice assistant with catalog names.
function normalize(text:string){
 return text.normalize("NFKD").toLowerCase().replace(/\p{M}/gu,"").replace(/[يى]/g,"ی")
  .replace(/ك/g,"ک").replace(/[‌ـ]/g," ").replace(/[^\p{L}\p{N}]+/gu," ").trim()
  .replace(/(?:غورمه|قرمه|قوره|غرم(?:ه|ۀ))\s*سبزی/gu,"قورمه سبزی")
  .replace(/پ[یي]?پ[یي]?رون[یي]/gu,"پپرونی");
}
function distance(a:string,b:string){
 let prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){
  const row=[i];
  for(let j=1;j<=b.length;j++)row[j]=Math.min(row[j-1]!+1,prev[j]!+1,prev[j-1]!+Number(a[i-1]!==b[j-1]));
  prev=row;
 }
 return prev[b.length]!;
}
export function spokenMatches<T extends {name:Record<string,string|undefined>}>(menu:T[],input:string){
 const q=normalize(input), needle=q.replace(/ /g,""),width=q.split(" ").length;
 if(!needle)return {matches:menu,approximate:false};
 const ranked=menu.map(item=>{
  let score=0;
  for(const raw of new Set(Object.values(item.name))){
   if(!raw)continue;
   const name=normalize(raw);
   if(name===q){score=4;break;}
   if(name.includes(q)){score=Math.max(score,3);continue;}
   if(score>=3||needle.length<4)continue;
   const words=name.split(" "),limit=needle.length<7?1:2;
   for(let start=0;start<words.length;start++){
    for(let n=Math.max(1,width-1);n<=width+1&&start+n<=words.length;n++){
     const fragment=words.slice(start,start+n).join("");
     if(Math.abs(fragment.length-needle.length)>limit)continue;
     const edits=distance(needle,fragment);
     if(edits<=limit)score=Math.max(score,2-edits/needle.length);
    }
   }
  }
  return {item,score};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
 const approximate=!!ranked.length&&ranked[0]!.score<3;
 return {matches:ranked.filter(x=>approximate||x.score>=3).slice(0,approximate?3:undefined).map(x=>x.item),approximate};
}
