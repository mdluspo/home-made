// Local, unscaled furniture solids. Rotation changes the plan axes, never
// gravity. The SVG wrapper owns placement/rotation/scale, as it does for stairs.
const p=(x,y,z=0)=>({x,y,z});
const shade=(hex,amount)=>'#'+hex.slice(1).match(/../g).map(c=>Math.max(0,Math.min(255,parseInt(c,16)+amount)).toString(16).padStart(2,'0')).join('');
// Old projects may contain 45-degree rotations. Render and hit-test them using
// the same nearest cardinal direction without rewriting the saved project.
export const furnitureAngle=item=>{
  const angle=((Number.isFinite(item?.rotation)?item.rotation:0)%360+360)%360;
  return item?.type==='fence'?angle:Math.round(angle/90)*90%360;
};
export function projectFurniturePoint(point,rotation=0,flipped=false,projection){
  const r=rotation*Math.PI/180,z=point.z||0,x=flipped?-point.x:point.x;
  const depthScale=projection?.depthScale??1,anchorY=projection?.anchorY??0;
  // Foreshorten camera-space depth, NEVER the physical model's depth. Turning
  // a cabinet sideways must expose its real side width, not a flattened top.
  const planDepth=x*Math.sin(r)+point.y*Math.cos(r),lift=z+(1-depthScale)*planDepth-anchorY;
  return {x:x-Math.sin(r)*lift,y:point.y-Math.cos(r)*lift};
}
export function furnitureDepth(point,rotation=0,flipped=false,projection){
  const r=rotation*Math.PI/180;
  return (flipped?-point.x:point.x)*Math.sin(r)+point.y*Math.cos(r)+(point.z||0)*(projection?.depthScale??1);
}
export function furnitureFaceVisible(face,rotation=0,flipped=false,projection){
  if(!face.normal)return true;
  const r=rotation*Math.PI/180,n=face.normal;
  return (flipped?-n.x:n.x)*Math.sin(r)+n.y*Math.cos(r)+n.z*(projection?.depthScale??1)>1e-6;
}

// Sort intersecting projected surfaces by their actual depth at the overlap,
// rather than by the centre of each face. A large seat/tabletop must not paint
// OVER a smaller cushion/cup that physically rests on it.
const area=poly=>poly.reduce((sum,p,i)=>{const q=poly[(i+1)%poly.length];return sum+p.x*q.y-q.x*p.y;},0)/2;
function overlap(a,b){
  let output=a;
  const sign=Math.sign(area(b));
  for(let i=0;i<b.length&&output.length;i++){
    const c=b[i],d=b[(i+1)%b.length],input=output;output=[];
    const side=p=>sign*((d.x-c.x)*(p.y-c.y)-(d.y-c.y)*(p.x-c.x));
    let prev=input.at(-1),before=side(prev);
    for(const point of input){
      const after=side(point);
      if((after>=0)!==(before>=0)){
        const t=before/(before-after);output.push({x:prev.x+(point.x-prev.x)*t,y:prev.y+(point.y-prev.y)*t});
      }
      if(after>=0)output.push(point);
      prev=point;before=after;
    }
  }
  return output;
}
const orderedViews=new WeakMap();
export function furnitureSurfaces(mesh,rotation=0,flipped=false){
  const key=`${rotation}:${flipped}`;
  if(orderedViews.get(mesh)?.has(key))return orderedViews.get(mesh).get(key);
  const r=rotation*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
  const depthScale=mesh.projection?.depthScale??1,anchorY=mesh.projection?.anchorY??0;
  const faces=mesh.map((face,index)=>{
    const points=face.points.map(p=>{
      const x=flipped?-p.x:p.x,y=x*s+p.y*c;
      return {x:x*c-p.y*s,y:y*depthScale+anchorY-p.z,depth:y+p.z*depthScale};
    });
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y),pad=face.open?(face.width||1)/2:0;
    const bounds={x:Math.min(...xs)-pad,y:Math.min(...ys)-pad,X:Math.max(...xs)+pad,Y:Math.max(...ys)+pad};
    const polygon=face.open?[{x:bounds.x,y:bounds.y},{x:bounds.X,y:bounds.y},{x:bounds.X,y:bounds.Y},{x:bounds.x,y:bounds.Y}]:points;
    const depth=points.reduce((sum,p)=>sum+p.depth,0)/points.length+(face.bias||0);
    let depthAt=()=>depth;
    if(!face.open)for(let i=1;i<points.length-1;i++){
      const a=points[0],b=points[i],d=points[i+1],bx=b.x-a.x,by=b.y-a.y,dx=d.x-a.x,dy=d.y-a.y,det=bx*dy-by*dx;
      if(Math.abs(det)<1e-6)continue;
      const u=((b.depth-a.depth)*dy-(d.depth-a.depth)*by)/det,v=(bx*(d.depth-a.depth)-dx*(b.depth-a.depth))/det;
      depthAt=p=>a.depth+u*(p.x-a.x)+v*(p.y-a.y)+(face.bias||0);break;
    }
    return {...face,index,depth,depthAt,polygon,bounds,after:[],before:0,hardBefore:0};
  }).filter(f=>furnitureFaceVisible(f,rotation,flipped,mesh.projection));
  for(let i=0;i<faces.length;i++)for(let j=i+1;j<faces.length;j++){
    const a=faces[i],b=faces[j],A=a.bounds,B=b.bounds;
    if(A.X<=B.x||B.X<=A.x||A.Y<=B.y||B.Y<=A.y)continue;
    const poly=overlap(a.polygon,b.polygon);
    if(poly.length<3||Math.abs(area(poly))<.001)continue;
    const point={x:poly.reduce((sum,p)=>sum+p.x,0)/poly.length,y:poly.reduce((sum,p)=>sum+p.y,0)/poly.length};
    const delta=a.depthAt(point)-b.depthAt(point);
    if(Math.abs(delta)<.001)continue;
    const [back,front]=delta<0?[a,b]:[b,a];
    // Parallel surfaces cannot physically cross. Keep their ordering even
    // when an intersecting frame/leg produces a cycle elsewhere in the graph.
    const an=a.normal,bn=b.normal,hard=an&&bn&&Math.abs(an.x-bn.x)+Math.abs(an.y-bn.y)+Math.abs(an.z-bn.z)<1e-6;
    back.after.push({face:front,hard});front.before++;if(hard)front.hardBefore++;
  }
  const sorted=[],pending=new Set(faces);
  while(pending.size){
    const candidates=[...pending].filter(f=>!f.before),safe=[...pending].filter(f=>!f.hardBefore);
    const next=(candidates.length?candidates:safe.length?safe:[...pending]).sort((a,b)=>a.depth-b.depth||a.index-b.index)[0];
    sorted.push(next);pending.delete(next);next.after.forEach(({face,hard})=>{face.before--;if(hard)face.hardBefore--;});
  }
  // Keep only the order/immutable design in the cache, not the temporary
  // intersection graph and closures (important on memory-limited phones).
  const ordered=sorted.map(({index})=>({...mesh[index],index}));
  const views=orderedViews.get(mesh)||new Map();views.set(key,ordered);orderedViews.set(mesh,views);return ordered;
}

function buildFurnitureGeometry(type,w,h){
  const surfaces=[],W='#c7a277',F='#b7c59e',C='#e8ebdb',M='#a6b5a0',G='#bdd7cb';
  const face=(points,fill,normal,options={})=>surfaces.push({points,fill,normal,...options});
  const wire=(points,stroke='#8a997b',width=1.3)=>face(points,'none',null,{stroke,width,open:true,bias:.15});
  const panel=(x,y,z,width,height,fill,options={})=>face([p(x,y,z),p(x+width,y,z),p(x+width,y,z+height),p(x,y,z+height)],fill,p(0,1,0),options);
  const top=(x,y,z,width,depth,fill,options={})=>face([p(x,y,z),p(x+width,y,z),p(x+width,y+depth,z),p(x,y+depth,z)],fill,p(0,0,1),options);
  const box=(x,y,z,width,depth,height,color=W,material='wood',options={})=>{
    const X=x+width,Y=y+depth,Z=z+height;
    face([p(x,y,z),p(X,y,z),p(X,y,Z),p(x,y,Z)],shade(color,-8),p(0,-1,0),{material,...options});
    face([p(x,y,z),p(x,Y,z),p(x,Y,Z),p(x,y,Z)],shade(color,-13),p(-1,0,0),{material,...options});
    face([p(X,y,z),p(X,Y,z),p(X,Y,Z),p(X,y,Z)],shade(color,-5),p(1,0,0),{material,...options});
    face([p(x,Y,z),p(X,Y,z),p(X,Y,Z),p(x,Y,Z)],color,p(0,1,0),{material,...options});
    top(x,y,Z,width,depth,shade(color,18),{material,...options});
  };
  const cylinder=(x,y,z,rx,ry,height,color,material,n=24,options={})=>{
    const ring=Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n;return p(x+rx*Math.cos(a),y+ry*Math.sin(a),z);});
    ring.forEach((a,i)=>{const b=ring[(i+1)%n],theta=(i+.5)*2*Math.PI/n;face([a,b,{...b,z:z+height},{...a,z:z+height}],shade(color,Math.round(-6-7*Math.cos(theta))),p(Math.cos(theta),Math.sin(theta),0),{material,stroke:'none',width:0,...options});});
    face(ring.map(q=>({...q,z:z+height})),shade(color,13),p(0,0,1),{material,width:1.1,...options});
  };
  const leg=(x,y,z=0,height=18,color=W)=>box(x-1.8,y-1.8,z,3.6,3.6,height,color,'wood',{part:'leg'});
  const legs=(width=w,depth=h,height=18,z=0)=>{for(const x of [-width/2+6,width/2-6])for(const y of [-depth/2+5,depth/2-5])leg(x,y,z,height);};
  const knob=(x,y,z)=>box(x-2,y,z-1,4,1.5,2,'#e8dbaf','metal');
  const drawer=(x,y,z,width,height)=>{panel(x,y+.05,z,width,height,shade(W,5),{material:'wood',width:.8});knob(x+width/2,y+.2,z+height-3);};
  const cup=(x,y,z)=>{cylinder(x,y,z,4,3,6,'#e7dfc5','ceramic',16);cylinder(x,y,z+6,3,2,.3,'#9f8864','');wire([p(x+4,y,z+2),p(x+7,y,z+2),p(x+7,y,z+5),p(x+4,y,z+5)],'#b5a07b',1.2);};
  const book=(x,y,z,width=17,depth=13)=>{box(x,y,z,width,depth,3,'#e4dbc1','paper');top(x-.5,y-.5,z+3.2,width+1,depth+1,'#a0b09b',{material:'fabric'});};
  const frontTexture=(x,y,z,width,height,source,material)=>panel(x,y+.03,z,width,height,material==='glass'?G:W,{texture:source,bias:.04,material});
  const topTexture=(x,y,z,width,depth,source)=>top(x,y,z+.03,width,depth,W,{texture:{...source,plane:'top'},bias:.04});
  const solidCase=(height=34,sourceTop=-h/2-4,sourceBottom=h/2-4)=>{
    legs(w,h,5);box(-w/2,-h/2,4,w,h,height,W,type==='filingCabinet'?'metal':'wood');frontTexture(-w/2,h/2,4,w,height,{x:-w/2,y:sourceTop,width:w,height:sourceBottom-sourceTop},type==='bathroomCabinet'?'glass':undefined);
    const crop=type==='cabinet'?[-h/2-16,19]:type==='nightstand'?[-h/2-12,15]:type==='filingCabinet'?[-h/2-28,8]:[sourceTop-12,12];
    topTexture(-w/2,-h/2,height+4.1,w,h,{x:-w/2,y:crop[0],width:w,height:crop[1]});
  };
  switch(type){
    case 'chair':{
      // The original chair is a honey-coloured wooden armchair, not a green
      // miniature sofa. All four views share these exact parts and finishes.
      const x=-w/2,y=-h/2;
      legs(w,h,9);box(x+3,y+5,8,w-6,h-7,10,'#b7956c');
      box(x+2,y+1,16,w-4,5,23,'#caa679');
      panel(x+6,y+6.05,20,w-12,15,'#e3c795',{material:'fabric'});
      frontTexture(x+6,y+6.1,20,w-12,15,{x:x+6,y:y-10,width:w-12,height:15});
      box(x+6,y+9,18,w-12,h-15,4,'#e4c694','fabric');
      topTexture(x+6,y+9,22,w-12,h-15,{x:x+6,y:-10,width:w-12,height:23});
      for(const xx of [x,w/2-3]){
        box(xx,y+10,9,3,h-12,16,'#c3a272');
        box(xx-1,y+9,25,5,h-10,3,'#c3a272');
      }
      break;
    }
    case 'sofa':case 'sectional':case 'recliner':{
      const arm=type==='sofa'?11:9,seat=14,back=35,sectional=type==='sectional';
      legs(w,h,6);box(-w/2,-h/2,5,w,h,seat-5,'#9fac8b','fabric');
      box(-w/2,-h/2,seat,w,8,back-seat,'#a0b18b','fabric');
      box(-w/2,-h/2+7,seat,arm,h-7,10,'#a7b891','fabric');
      box(w/2-arm,-h/2+7,seat,arm,h-7,10,'#a7b891','fabric');
      const count=type==='sofa'?2:sectional?3:1,sw=(w-arm*2-3)/count;
      for(let i=0;i<count;i++)box(-w/2+arm+1+i*sw,-h/2+9,seat,sw-1,h-11,4,'#c0cbaa','fabric');
      for(let i=0;i<count;i++)box(-w/2+4+i*(w-8)/count,-h/2-1,seat+8,(w-8)/count-1,7,11,'#b0c098','fabric');
      if(sectional){box(w/2-41,0,6,40,h*.72,10,'#9fac8b','fabric');box(w/2-39,0,16,36,h*.72,4,'#b9c8a2','fabric');}
      if(w>75){box(-w/2+arm+8,-h/2+12,seat+4,17,18,4,type==='sofa'?'#e5cd98':'#e9d9b3','fabric');box(w/2-arm-26,-h/2+13,seat+4,17,17,4,type==='sofa'?'#eee4cc':'#d1b295','fabric');}
      break;
    }
    case 'ottoman':legs(w,h,5);box(-w/2,-h/2,4,w,h,11,'#aa9072','fabric');box(-w/2-1,-h/2-1,15,w+2,h+2,5,'#c7b08c','fabric');wire([p(-5,0,20.1),p(5,0,20.1)],'#a89274',.8);break;
    case 'diningChair':case 'barStool':{
      const z=type==='barStool'?27:18;
      legs(w,h,z);box(-w/2,-h/2,z,w,h,4,'#d4b68a','wood');
      for(const x of [-w/2+3,w/2-3])leg(x,-h/2+3,z,21);
      box(-w/2+1,-h/2+1,z+9,w-2,4,15,W);panel(-w/2+5,-h/2+5.1,z+12,w-10,9,'#e1c89e',{material:'fabric'});
      top(-w/2+3,-h/2+3,z+4.1,w-6,h-6,'#e3c795',{material:'fabric'});
      frontTexture(-w/2+5,-h/2+5.2,z+12,w-10,9,{x:-w/2+6,y:-h/2-12,width:w-12,height:12});
      if(type==='barStool')box(-w/2+4,h/2-6,9,w-8,2,2,W);
      break;
    }
    case 'officeChair':{
      cylinder(0,0,0,3,3,13,M,'metal',12);
      for(let i=0;i<5;i++){const a=i*Math.PI*2/5,xx=Math.cos(a)*15,yy=Math.sin(a)*15;wire([p(0,0,5),p(xx,yy,2)],'#819278',3);cylinder(xx,yy,0,2.5,2.5,2,'#75876c','metal',10);}
      box(-w/2,-h/2,14,w,h,5,F,'fabric');box(-w/2+3,-h/2,20,w-6,5,23,'#a7b993','fabric');
      for(const x of [-w/2,w/2-3]){box(x,-4,17,3,12,9,'#869a78','metal');box(x-1,-7,26,5,18,2,'#a6b894','fabric');}
      break;
    }
    case 'table':case 'coffeeTable':case 'sideTable':case 'diningTable':case 'bar':case 'entryTable':case 'desk':case 'vanity':case 'bench':case 'ironingBoard':{
      const z=type==='coffeeTable'?16:type==='bar'?30:24,round=['table','coffeeTable','diningTable'].includes(type);
      if(type==='ironingBoard'){
        wire([p(-w*.32,0,0),p(w*.28,0,z),p(w*.32,0,0)],'#8b9b7a',3);wire([p(w*.32,0,0),p(-w*.28,0,z),p(-w*.32,0,0)],'#8b9b7a',3);
        cylinder(0,0,z,w/2,h/2,3,'#becda4','fabric');box(-w*.3,-3,z+3,13,7,5,'#dfdac1','metal');
      }else{
        if(round){
          // Rectangle-corner supports sit OUTSIDE an oval. Inset all four
          // supports underneath the ellipse and overlap its underside slightly.
          for(const xx of [-w*.29,w*.29])for(const yy of [-h*.27,h*.27])leg(xx,yy,0,z+.6);
          cylinder(0,0,z,w/2,h/2,4,'#d6b58a','wood',24,{part:'tabletop'});
        }else{legs(w,h,z);box(-w/2,-h/2,z,w,h,4,'#d6b58a','wood',{part:'tabletop'});}
        if(type==='bench')for(const yy of [-h/6,h/6])wire([p(-w/2+3,yy,z+4.1),p(w/2-3,yy,z+4.1)],'#ac8b63',.8);
        else wire([p(-w*.31,-h*.18,z+4.1),p(w*.22,-h*.18,z+4.1)],'#b3956b',.8);
      }
      if(['entryTable','desk','vanity'].includes(type)){
        const dw=type==='desk'?w*.26:w-10,dx=type==='desk'?w/2-dw-4:-w/2+5;
        box(dx,-h/2+2,14,dw,h-4,10,W);drawer(dx+1,h/2-1,16,dw-2,6);
      }
      if(type==='desk'){
        box(-w*.3,-h*.24,z+4,28,3,19,'#657862','metal');panel(-w*.3+3,-h*.24+3.1,z+7,22,13,G,{material:'glass'});box(-w*.3,-h*.24+3,z+4,28,14,1.5,'#abbba0','metal');book(w*.2,0,z+4,14,10);
      }else if(type==='vanity'){
        for(const xx of [-18,18])leg(xx,-h/2+5,z+4,12);
        box(-22,-h/2+4,z+11,44,4,32,W);panel(-18,-h/2+8.05,z+15,36,24,G,{material:'glass'});wire([p(-12,-h/2+8.2,z+18),p(10,-h/2+8.2,z+35)],'#edf5e8',1.2);
      }else if(['table','coffeeTable','bar'].includes(type)){book(-w*.25,-h*.22,z+4);cup(w*.22,h*.14,z+4);}
      if(type==='diningTable')for(const xx of [-w*.28,w*.28]){cylinder(xx,0,z+4.1,10,8,.5,C,'ceramic',20);cylinder(xx,0,z+4.7,7,5.5,.1,'#e0dfc6','ceramic',20);}
      // Reuse the approved tabletop drawing, including its grain and props.
      // The crop is bound to the physical top, not swapped when facing changes.
      if(['sideTable','bar','entryTable','bench'].includes(type)){
        const back=-h/2+(type==='bench'?-5:2),bottom=h/2-(type==='bench'?18:16);
        topTexture(-w/2,-h/2,z+4.1,w,h,{x:-w/2,y:back,width:w,height:bottom-back});
      }
      break;
    }
    case 'cabinet':case 'nightstand':case 'tvStand':case 'dresser':case 'wardrobe':case 'pantry':case 'upperCabinet':case 'bathroomCabinet':case 'filingCabinet':case 'bookcase':case 'shelf':{
      const tall=['wardrobe','pantry','shelf','bookcase'].includes(type),z=type==='shelf'?65:tall?53:type==='filingCabinet'?43:25;
      if(['shelf','bookcase'].includes(type)){
        legs(w,h,5);box(-w/2,-h/2,5,w,3,z,W);box(-w/2,-h/2,5,4,h,z,W);box(w/2-4,-h/2,5,4,h,z,W);
        for(let row=0;row<3;row++){
          const sz=6+row*(z/3);box(-w/2,-h/2,sz,w,h,3,W);
          if(type==='bookcase')for(let i=0;i<Math.floor((w-12)/8);i++)box(-w/2+7+i*8,0,sz+3,5.5,h/2-2,z/3-5,['#a0b294','#c6af88','#9fb4aa','#b8977e'][(i+row)%4],'fabric',{part:'book'});
        }
        box(-w/2-1,-h/2-1,z+5,w+2,h+2,4,'#d9bb90');
        const sourceTop=type==='shelf'?-h/2-36:-h/2-19;
        frontTexture(-w/2+4,h/2+.1,8,w-8,z-5,{x:-w/2+4,y:sourceTop,width:w-8,height:h/2-6-sourceTop});
        topTexture(-w/2-1,-h/2-1,z+9.1,w+2,h+2,{x:-w/2,y:-h/2-(type==='shelf'?50:31),width:w,height:13});
      }else{
        const sourceTop=type==='wardrobe'||type==='pantry'?-h/2-25:type==='upperCabinet'?-h/2-12:type==='filingCabinet'?-h/2-20: type==='cabinet'||type==='nightstand'?-h/2+3:-h/2-4;
        solidCase(z,sourceTop,h/2-3);
        if(type==='upperCabinet')box(-w/2,-h/2,0,w,h,4,W);
      }
      break;
    }
    case 'bed':case 'bunkBed':case 'crib':{
      const bunk=type==='bunkBed',crib=type==='crib',levels=bunk?[9,42]:[9];
      legs(w,h,bunk?66:crib?30:17);
      for(const z of levels){
        box(-w/2,-h/2,z,w,h,5,W);box(-w/2+4,-h/2+4,z+5,w-8,h-8,5,'#ece5d0','fabric');
        box(-w/2+7,-h/2+7,z+10,(w-16)*(type==='bed'?.48:1),18,3,'#f8f0dc','fabric');
        if(type==='bed')box(2,-h/2+7,z+10,w/2-9,18,3,'#f8f0dc','fabric');
        box(-w/2+4,-h/2+30,z+10,w-8,h-35,2,'#b4c39f','fabric');
        for(const yy of [-h/2,h/2-4])box(-w/2,yy,z+5,w,4,crib?21:10,W);
      }
      if(bunk){
        for(const xx of [-w/2+1,w/2-3]){box(xx,-h/2,56,3,h,3,W);box(xx,-h/2,65,3,h,2,W);}
        for(const xx of [w/2-16,w/2-3])box(xx,h/2+1,0,3,3,61,W);
        for(let zz=5;zz<61;zz+=9)box(w/2-16,h/2+1,zz,16,3,2.2,'#d8ba8c');
      }
      if(crib){for(const yy of [-h/2,h/2-2]){box(-w/2,yy,36,w,2,3,W);for(let xx=-w/2+4;xx<w/2;xx+=7)box(xx,yy,15,2,2,21,W);}for(const xx of [-w/2,w/2-2])box(xx,-h/2,36,2,h,3,W);}
      break;
    }
    case 'stove':case 'fridge':case 'dishwasher':case 'washer':case 'dryer':case 'microwave':case 'printer':{
      const fridge=type==='fridge',micro=type==='microwave',printer=type==='printer',z=fridge?64:micro?23:printer?17:36;
      box(-w/2,-h/2,2,w,h,z,'#b6c5ad','metal');
      const sourceTop=fridge?-h/2-30:micro?-h/2-7:printer?-h/2-7:type==='stove'?-7:-h/2-17;
      frontTexture(-w/2,h/2,2,w,z,{x:-w/2,y:sourceTop,width:w,height:h/2-sourceTop});
      if(type==='stove')for(const xx of [-w*.25,w*.25])for(const yy of [-h*.25,h*.25]){cylinder(xx,yy,z+2.1,7,6,.4,'#78836c','metal',16);cylinder(xx,yy,z+2.6,4,3,.1,'#b9c4aa','metal',16);}
      if(!printer){
        const crop=fridge?[-h/2-44,14]:type==='stove'?[-h/2-14,32]:micro?[-h/2-10,8]:[-h/2-20,type==='dishwasher'?10:11];
        topTexture(-w/2,-h/2,z+2.9,w,h,{x:-w/2,y:crop[0],width:w,height:crop[1]});
      }
      if(printer){box(-w*.32,-h/2+2,z,w*.64,3,18,'#d1d8bd','metal');panel(-w*.26,-h/2+5.1,z+2,w*.52,15,'#f4ecd6',{material:'paper'});}
      break;
    }
    case 'kitchenIsland':{
      box(-w/2+4,-h/2+3,0,w-8,h-6,28,'#b6c2a2','fabric');
      for(let i=0;i<3;i++){const sw=(w-15)/3;panel(-w/2+6+i*(sw+1),h/2-2.9,4,sw,20,'#bec8ac',{material:'fabric'});knob(-w/2+6+i*(sw+1)+sw/2,h/2-2.7,21);}
      box(-w/2,-h/2,28,w,h,4,'#e8e0c8','ceramic');book(w/2-32,-h/2+6,32,23,13);break;
    }
    case 'television':case 'art':case 'mirror':{
      const mirror=type==='mirror',art=type==='art',z=mirror?58:art?32:40,depth=4;
      if(!art){cylinder(0,3,0,w*.24,6,2,M,'metal');box(-3,0,1,6,4,9,M,'metal');}
      const base=art?0:8;
      box(-w/2,-depth/2,base,w,depth,z,mirror?'#bd9d76':art?W:'#566450',mirror||art?'wood':'metal');
      frontTexture(-w/2,depth/2,base,w,z,{x:-w/2,y:mirror?-54:art?-h/2-12:-h/2-30,width:w,height:mirror?58:art?h+12:h+16},mirror?'glass':undefined);
      break;
    }
    case 'plant':case 'fern':{
      cylinder(0,0,0,10,9,14,'#c7a478','wood',20);cylinder(0,0,13,12,11,2,'#dfc39b','wood',20);cylinder(0,0,15,9,8,.5,'#867d55','soil',16);
      const count=type==='fern'?10:7,reach=type==='fern'?18:21;
      for(let i=0;i<count;i++){
        const a=i*Math.PI*2/count,xx=Math.cos(a)*reach,yy=Math.sin(a)*reach*.8,zz=20+(i%3)*4;
        const leaf=(t,side)=>{const bulge=Math.sin(t*Math.PI)*5*side;return p(xx*t-Math.sin(a)*bulge,yy*t+Math.cos(a)*bulge,17+(zz-17)*t+Math.sin(t*Math.PI)*7);};
        const ring=[...Array.from({length:9},(_,j)=>leaf(j/8,1)),...Array.from({length:7},(_,j)=>leaf((7-j)/8,-1))];
        face(ring,i%2?'#9caf80':'#a9bc8c',null,{material:'leaf',width:.9});
        wire([p(0,0,17),leaf(.5,0),leaf(.9,0)],'#7f976b',.7);
      }
      break;
    }
    case 'lamp':{
      cylinder(0,0,0,11,8,2,'#bba77c','wood',20);cylinder(0,0,2,1.6,1.6,42,'#909c79','metal',10);
      const n=24;
      for(let i=0;i<n;i++){const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n;face([p(17*Math.cos(a),12*Math.sin(a),35),p(17*Math.cos(b),12*Math.sin(b),35),p(11*Math.cos(b),8*Math.sin(b),54),p(11*Math.cos(a),8*Math.sin(a),54)],shade('#e6cb91',Math.round(Math.cos(a)*-8)),p(Math.cos((a+b)/2),Math.sin((a+b)/2),.2),{material:'fabric',stroke:'none',width:0});}
      cylinder(0,0,54,11,8,.5,'#f0dba9','fabric',24);break;
    }
    case 'rug':{
      top(-w/2,-h/2,.1,w,h,'#b6c293',{material:'fabric'});topTexture(-w/2,-h/2,.15,w,h,{x:-w/2,y:-h/2,width:w,height:h});
      for(const side of [-1,1])for(let yy=-h/2+8;yy<h/2-5;yy+=8)wire([p(side*w/2,yy,.1),p(side*(w/2+4),yy,.1)],'#b6c293',1);break;
    }
    case 'books':book(-w/2,-h/2,0,w,h);book(-w/2+2,-h/2+1,4,w-3,h-2);break;
    case 'kettle':{
      cylinder(0,0,0,10,9,12,'#d9c18f','fabric',24);cylinder(0,0,12,8,7,2,'#e8d4a7','fabric',20);cylinder(0,0,14,2,2,2,'#a78e64','wood',12);
      wire([p(-8,0,9),p(-8,0,23),p(8,0,23),p(8,0,9)],'#8f916c',2.2);face([p(9,-3,4),p(18,-2,14),p(11,3,11)],'#e8d4a7',null,{material:'fabric'});break;
    }
    case 'toilet':{
      cylinder(0,5,0,10,14,8,'#c4d2c3','ceramic');cylinder(0,3,8,16,18,7,C,'ceramic');cylinder(0,4,15.2,11,13,.3,'#acc4b4','ceramic');cylinder(0,5,15.6,7,8,.1,'#dce5d4','ceramic');
      box(-w/2+2,-h/2,4,w-4,10,27,C,'ceramic');box(-w/2+1,-h/2-1,31,w-2,12,2,'#f1efdd','ceramic');knob(8,-h/2+11,28);break;
    }
    case 'sink':{
      box(-w/2+3,-h/2+2,0,w-6,h-4,22,W);drawer(-w/2+6,h/2-1.9,3,w-12,15);box(-w/2,-h/2,22,w,h,3,C,'ceramic');cylinder(0,0,25.1,w*.31,h*.27,.4,'#b6cfc0','glass');wire([p(0,-h/2+4,25),p(0,-h/2+4,38),p(0,-h/2+12,38),p(0,-h/2+12,35)],'#829f8b',2);break;
    }
    case 'bathtub':{
      legs(w*.75,h*.75,5);cylinder(0,0,4,w/2,h/2,15,'#c8d6c5','ceramic',32);cylinder(0,0,19,w/2+1,h/2+1,2,C,'ceramic',32);cylinder(0,0,21.1,w/2-7,h/2-6,.2,'#b6d0c2','glass',32);wire([p(w/2-16,-h/2+8,21),p(w/2-16,-h/2+8,31),p(w/2-23,-h/2+8,31)],'#8ba591',2.5);break;
    }
    case 'shower':{
      box(-w/2,-h/2,0,w,h,4,C,'ceramic');top(-w/2+5,-h/2+5,4.1,w-10,h-10,'#cadbcb',{material:'glass'});cylinder(0,0,4.2,3,3,.1,'#8daa91','metal',12);
      for(const xx of [-w/2,w/2])leg(xx,-h/2,4,51,'#92ac92');
      wire([p(-w/2,-h/2,55),p(w/2,-h/2,55),p(w/2,h/2,55),p(w/2,h/2,4)],'#9cb69c',2);
      panel(-w/2,-h/2+.05,4,w,50,G,{opacity:.3,material:'glass',width:1});face([p(w/2,-h/2,4),p(w/2,h/2,4),p(w/2,h/2,55),p(w/2,-h/2,55)],G,p(1,0,0),{opacity:.25,material:'glass',width:1});
      wire([p(-w/2+12,-h/2+4,5),p(-w/2+12,-h/2+4,47),p(-w/2+24,-h/2+4,47)],'#859f87',2);cylinder(-w/2+24,-h/2+4,46,6,4,1,'#c1d0b7','metal');break;
    }
    case 'towelRack':{
      const z=23;for(const xx of [-w/2+2,w/2-2])box(xx-1,-2,0,2,4,z,'#a2af8a','metal');box(-w/2,-2,z,w,3,2,'#a2af8a','metal');box(-11,-1,4,22,2,z-2,'#dce3ca','fabric');for(let xx=-8;xx<10;xx+=4)wire([p(xx,1.1,5),p(xx,1.1,z)],'#eff0dc',.7);break;
    }
    case 'hamper':case 'trashBin':{
      const color=type==='hamper'?'#c7b28b':'#a9b69c',material=type==='hamper'?'wood':'metal';cylinder(0,0,0,w/2-3,h/2-3,27,color,material);cylinder(0,0,27,w/2,h/2,3,shade(color,18),material);box(-5,-1,30,10,3,2,M,'metal');
      if(type==='hamper')for(let zz=5;zz<26;zz+=5){const ring=Array.from({length:25},(_,i)=>p((w/2-2.9)*Math.cos(i*Math.PI/12),(h/2-2.9)*Math.sin(i*Math.PI/12),zz));wire(ring,'#b3a07b',.7);}
      else box(-5,h/2-2,0,10,4,2,'#819475','metal');break;
    }
    case 'coatRack':{
      cylinder(0,0,0,2,2,57,W,'wood',12);for(let i=0;i<3;i++){const a=i*Math.PI*2/3,xx=Math.cos(a)*13,yy=Math.sin(a)*13;wire([p(0,0,4),p(xx,yy,0)],'#a2855f',3);wire([p(0,0,45),p(xx,yy,52),p(xx,yy,56)],'#a2855f',2.6);}cylinder(0,0,57,3,3,2,'#ddc29a','wood',12);box(-11,-3,24,12,3,22,'#a3b599','fabric');break;
    }
    case 'shoeRack':case 'coffeeCart':{
      const cart=type==='coffeeCart',z=cart?31:25;legs(w,h,z);
      for(const zz of [6,z])box(-w/2,-h/2,zz,w,h,3,'#d4b389');
      if(cart){for(const xx of [-w/2+6,w/2-6])for(const yy of [-h/2+5,h/2-5])cylinder(xx,yy,-2,3,3,3,'#829374','metal',12);box(-w/2+6,-h/2+4,z+3,18,12,16,'#82977c','metal');panel(-w/2+9,-h/2+16.1,z+7,12,8,G,{material:'glass'});cup(w/2-11,3,z+3);book(-7,-3,9,14,12);}
      else for(const zz of [9,z+3])for(let xx=-w/2+10;xx<w/2-5;xx+=22){box(xx-4,-3,zz,7,15,4,'#b3bd9e','fabric');box(xx-4,-3,zz+4,7,5,5,'#b3bd9e','fabric');}
      break;
    }
    case 'fireplace':{
      box(-w/2,-h/2,0,13,h,40,'#cbd0b8','ceramic');box(w/2-13,-h/2,0,13,h,40,'#cbd0b8','ceramic');box(-w/2,-h/2,35,w,h,8,'#d6d5bb','ceramic');box(-w/2-2,-h/2-1,43,w+4,h+2,5,'#d9bc92');box(-w/2-2,-h/2-1,0,w+4,h+2,4,'#c3c6aa','ceramic');panel(-w/2+12,-h/2+.1,4,w-24,31,'#657058');
      box(-15,-h/2+9,4,29,7,4,'#ad895d');face([p(-12,0,8),p(-7,0,20),p(0,0,15),p(5,0,28),p(12,0,9)],'#dfa965',null,{width:.8});break;
    }
    default:return null;
  }
  // Preserve the approved shallow top in the FRONT view with a camera
  // projection. The physical footprint stays intact in every direction.
  const depths={shelf:13,bookcase:13,cabinet:19,nightstand:15,tvStand:13,wardrobe:13,dresser:13,pantry:13,upperCabinet:13,bathroomCabinet:13,filingCabinet:8,fridge:14,washer:11,dryer:11,dishwasher:10,microwave:8,printer:14};
  const depthScale=(depths[type]??h)/h;
  Object.defineProperty(surfaces,'projection',{value:Object.freeze({depthScale,anchorY:(1-depthScale)*h/2})});
  return surfaces;
}

const meshes=new Map();
const finishMaterials=new Map();
export function furnitureFinishMaterials(type){
  if(!finishMaterials.has(type)){
    const mesh=furnitureGeometry(type,100,80)||[];
    finishMaterials.set(type,['wood','fabric','metal','ceramic','glass'].flatMap(material=>{
      const face=mesh.find(f=>!f.open&&f.material===material&&/^#[a-f\d]{6}$/i.test(f.fill));
      return face?[{material,color:face.fill}]:[];
    }));
  }
  return finishMaterials.get(type);
}
export function furnitureGeometry(type,w,h){
  const key=`${type}:${w}:${h}`;
  if(!meshes.has(key))meshes.set(key,buildFurnitureGeometry(type,w,h));
  return meshes.get(key);
}

export function furnitureGeometryBounds(surfaces,item={}){
  const points=surfaces.flatMap(s=>s.points.map(q=>projectFurniturePoint(q,furnitureAngle(item),item.flipped,surfaces.projection)));
  const minX=Math.min(...points.map(q=>q.x)),maxX=Math.max(...points.map(q=>q.x));
  const minY=Math.min(...points.map(q=>q.y)),maxY=Math.max(...points.map(q=>q.y));
  return {x:minX-4,y:minY-4,width:maxX-minX+8,height:maxY-minY+10};
}
