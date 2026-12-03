const EPS=.001;
const distance=(p,a,b)=>{
  const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
};
export function ringIncludes(ring,p){
  if(ring.some((a,i)=>distance(p,a,ring[(i+1)%ring.length])<EPS))return true;
  let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }return inside;
}
// Split a union edge where its enclosed/open source sections change ownership.
// The floor boundary remains untouched; only wall generation uses these spans.
export function enclosedSpans(a,b,sections=[]){
  if(!sections.some(s=>s.open))return [[0,1]];
  const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy;if(length<EPS)return [];
  const cuts=[0,1];
  for(const section of sections)for(let i=0;i<section.points.length;i++){
    const c=section.points[i],d=section.points[(i+1)%section.points.length];
    for(const p of [c,d])if(distance(p,a,b)<EPS)cuts.push(Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/length)));
    const ox=d.x-c.x,oy=d.y-c.y,cross=dx*oy-dy*ox;if(Math.abs(cross)<EPS)continue;
    const t=((c.x-a.x)*oy-(c.y-a.y)*ox)/cross,u=((c.x-a.x)*dy-(c.y-a.y)*dx)/cross;
    if(t>0&&t<1&&u>=0&&u<=1)cuts.push(t);
  }
  const ts=cuts.sort((x,y)=>x-y).filter((t,i,values)=>!i||t-values[i-1]>1e-8);
  return ts.slice(1).flatMap((end,i)=>{
    const start=ts[i],t=(start+end)/2,p={x:a.x+dx*t,y:a.y+dy*t},owners=sections.filter(s=>ringIncludes(s.points,p));
    return end-start>1e-8&&(!owners.length||owners.some(s=>!s.open))?[[start,end]]:[];
  });
}
export function exteriorSegments(home){
  const rings=[...(home.outlines?.length?home.outlines:home.boundary?.length?[home.boundary]:[]),...(home.holes||[])];
  return rings.flatMap(ring=>ring.flatMap((a,i)=>{const b=ring[(i+1)%ring.length];return enclosedSpans(a,b,home.sections).map(([start,end])=>({a:{x:a.x+(b.x-a.x)*start,y:a.y+(b.y-a.y)*start},b:{x:a.x+(b.x-a.x)*end,y:a.y+(b.y-a.y)*end}}));}));
}
