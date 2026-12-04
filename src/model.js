import polygonClipping from 'polygon-clipping';
import {validateDesign} from './design.js';
import {dividerControls,dividerId,dividerPoints,dividerPolylines} from './dividers.js';
import {exteriorSegments} from './architecture.js';
import {fenceWorldPoints,fenceLength,MAX_FENCE_LENGTH} from './fences.js';
import {furnitureAngle,furnitureGeometry,furnitureGeometryBounds} from './furnitureGeometry.js';

export const CATALOG = [
  { type:'fence',name:'Wooden fence',category:'Decor',color:'#bb966d',tag:'Click corners, double-click to finish',w:150,h:65 },
  { type: 'sofa', name: 'Sofa', category: 'Furniture', color: '#a9b68c', tag: 'A soft place to land', w: 180, h: 140 },
  { type: 'chair', name: 'Chair', category: 'Furniture', color: '#d6a374', tag: 'Just one more chapter', w: 95, h: 110 },
  { type: 'table', name: 'Table', category: 'Furniture', color: '#c39b70', tag: 'Made for slow mornings', w: 140, h: 100 },
  { type: 'shelf', name: 'Shelf', category: 'Furniture', color: '#bc966f', tag: 'Empty shelves for your own things', w: 125, h: 190 },
  { type: 'bed', name: 'Bed', category: 'Bedroom', color: '#d5b484', tag: 'Five more minutes', w: 180, h: 160 },
  { type: 'cabinet', name: 'Cabinet', category: 'Furniture', color: '#b99168', tag: 'Hide away little things', w: 150, h: 110 },
  { type: 'plant', name: 'Plant', category: 'Plants', color: '#85955e', tag: 'A little growing company', w: 85, h: 135 },
  { type: 'fern', name: 'Fern', category: 'Plants', color: '#8fa375', tag: 'Loves a sunny corner', w: 80, h: 100 },
  { type: 'lamp', name: 'Lamp', category: 'Lighting', color: '#e5c38a', tag: 'Let there be cozy', w: 80, h: 165 },
  { type: 'rug', name: 'Rug', category: 'Decor', color: '#b6bd8e', tag: 'A little softer underfoot', w: 260, h: 140 },
  { type: 'art', name: 'Art', category: 'Decor', color: '#c5a06d', tag: 'A window to somewhere', w: 90, h: 90 },
  { type: 'books', name: 'Books', category: 'Decor', color: '#a3a6a0', tag: 'Stories to get lost in', w: 65, h: 55 },
  { type: 'kettle', name: 'Kettle', category: 'Kitchen', color: '#cbb285', tag: 'Put the kettle on', w: 85, h: 70 },
  { type: 'stove', name: 'Stove', category: 'Kitchen', color: '#9ca9a3', tag: 'Something good is cooking', w: 125, h: 125 },
  { type: 'fridge', name: 'Refrigerator', category: 'Kitchen', color: '#9fac94', tag: 'Keep the good things fresh', w: 100, h: 175 },
  { type: 'nightstand', name: 'Nightstand', category: 'Bedroom', color: '#b99570', tag: 'Your book goes here', w: 85, h: 85 },
  { type: 'mirror', name: 'Mirror', category: 'Bedroom', color: '#b99570', tag: 'Hello, lovely', w: 80, h: 145 },
  { type: 'coffeeTable', name: 'Coffee table', category: 'Living room', color: '#bd966b', tag: 'For mugs and magazines', w: 125, h: 85 },
  { type: 'tvStand', name: 'TV stand', category: 'Living room', color: '#9b8062', tag: 'The quiet centre of the room', w: 155, h: 70 },
  { type: 'ottoman', name: 'Ottoman', category: 'Living room', color: '#b8a17d', tag: 'Put your feet up', w: 85, h: 70 },
  { type: 'bench', name: 'Bench', category: 'Living room', color: '#b38b62', tag: 'A useful place to pause', w: 130, h: 55 },
  { type: 'television', name: 'Television', category: 'Living room', color: '#65736a', tag: 'Movie night ready', w: 115, h: 50 },
  { type: 'diningChair', name: 'Dining chair', category: 'Dining', color: '#c39a6e', tag: 'Pull up a seat', w: 55, h: 62 },
  { type: 'barStool', name: 'Bar stool', category: 'Dining', color: '#b58b63', tag: 'A perch at the counter', w: 48, h: 58 },
  { type: 'kitchenIsland', name: 'Kitchen island', category: 'Kitchen', color: '#b99570', tag: 'The heart of the kitchen', w: 170, h: 90 },
  { type: 'dishwasher', name: 'Dishwasher', category: 'Kitchen', color: '#a8b5a4', tag: 'The after-dinner helper', w: 75, h: 70 },
  { type: 'microwave', name: 'Microwave', category: 'Kitchen', color: '#8d9b91', tag: 'Quick and easy', w: 70, h: 55 },
  { type: 'wardrobe', name: 'Wardrobe', category: 'Bedroom', color: '#a98261', tag: 'Room for all your clothes', w: 135, h: 55 },
  { type: 'dresser', name: 'Dresser', category: 'Bedroom', color: '#b48c67', tag: 'A drawer for everything', w: 125, h: 55 },
  { type: 'vanity', name: 'Vanity', category: 'Bedroom', color: '#bd9a74', tag: 'A little getting-ready corner', w: 105, h: 60 },
  { type: 'desk', name: 'Desk', category: 'Office', color: '#b18a63', tag: 'A place to focus', w: 135, h: 65 },
  { type: 'officeChair', name: 'Office chair', category: 'Office', color: '#7f927b', tag: 'Settle in and get things done', w: 62, h: 62 },
  { type: 'toilet', name: 'Toilet', category: 'Bathroom', color: '#e0e1d2', tag: 'A bathroom essential', w: 58, h: 72 },
  { type: 'sink', name: 'Bathroom sink', category: 'Bathroom', color: '#d8ddd1', tag: 'Freshen up', w: 78, h: 55 },
  { type: 'bathtub', name: 'Bathtub', category: 'Bathroom', color: '#d7dfd3', tag: 'Long, quiet soaks', w: 155, h: 72 },
  { type: 'shower', name: 'Shower', category: 'Bathroom', color: '#b9d0c4', tag: 'A bright start to the day', w: 90, h: 90 },
  { type: 'washer', name: 'Washing machine', category: 'Utility', color: '#b5c0b4', tag: 'Fresh clothes ahead', w: 70, h: 70 },
  { type: 'dryer', name: 'Dryer', category: 'Utility', color: '#c1c8b9', tag: 'Warm and cosy', w: 70, h: 70 },
  { type: 'coatRack', name: 'Coat rack', category: 'Entry', color: '#9d7d5e', tag: 'Drop your things here', w: 55, h: 105 },
  { type: 'shoeRack', name: 'Shoe rack', category: 'Entry', color: '#a78362', tag: 'A place for every pair', w: 115, h: 45 },
  { type: 'sectional', name: 'Sectional sofa', category: 'Living room', color: '#9eaf87', tag: 'Room to stretch out', w: 220, h: 150 },
  { type: 'recliner', name: 'Recliner', category: 'Living room', color: '#a88f75', tag: 'The best seat in the house', w: 95, h: 110 },
  { type: 'sideTable', name: 'Side table', category: 'Living room', color: '#b58a60', tag: 'A spot for the little things', w: 65, h: 65 },
  { type: 'fireplace', name: 'Fireplace', category: 'Living room', color: '#a47758', tag: 'Warmth for the room', w: 125, h: 55 },
  { type: 'diningTable', name: 'Dining table', category: 'Dining', color: '#bd966b', tag: 'Gather around', w: 190, h: 105 },
  { type: 'bar', name: 'Breakfast bar', category: 'Dining', color: '#ae835c', tag: 'Coffee and conversation', w: 180, h: 55 },
  { type: 'pantry', name: 'Pantry', category: 'Kitchen', color: '#ad835d', tag: 'A home for ingredients', w: 85, h: 55 },
  { type: 'upperCabinet', name: 'Wall cabinet', category: 'Kitchen', color: '#c3a078', tag: 'Keep the counters clear', w: 120, h: 42 },
  { type: 'coffeeCart', name: 'Coffee cart', category: 'Kitchen', color: '#b58a62', tag: 'A little caffeine station', w: 75, h: 55 },
  { type: 'bunkBed', name: 'Bunk bed', category: 'Bedroom', color: '#b99a73', tag: 'Double the sleeping space', w: 95, h: 145 },
  { type: 'crib', name: 'Crib', category: 'Bedroom', color: '#c7aa82', tag: 'A gentle little nest', w: 95, h: 70 },
  { type: 'hamper', name: 'Laundry hamper', category: 'Bedroom', color: '#b6a47f', tag: 'Keep laundry tucked away', w: 55, h: 55 },
  { type: 'bookcase', name: 'Bookcase', category: 'Office', color: '#a97d58', tag: 'More room for good stories', w: 105, h: 42 },
  { type: 'filingCabinet', name: 'Filing cabinet', category: 'Office', color: '#9ca99f', tag: 'Tame the paperwork', w: 55, h: 55 },
  { type: 'printer', name: 'Printer', category: 'Office', color: '#aeb8ab', tag: 'For the practical bits', w: 65, h: 48 },
  { type: 'bathroomCabinet', name: 'Bathroom cabinet', category: 'Bathroom', color: '#b59672', tag: 'Towels and toiletries', w: 85, h: 42 },
  { type: 'towelRack', name: 'Towel rack', category: 'Bathroom', color: '#9b9e84', tag: 'Keep things fresh and dry', w: 65, h: 28 },
  { type: 'trashBin', name: 'Trash bin', category: 'Utility', color: '#9ca497', tag: 'A place for the odds and ends', w: 48, h: 55 },
  { type: 'ironingBoard', name: 'Ironing board', category: 'Utility', color: '#a3b38c', tag: 'Smooth out the day', w: 125, h: 42 },
  { type: 'entryTable', name: 'Entry table', category: 'Entry', color: '#b28a62', tag: 'Welcome home', w: 135, h: 48 },
];
const FOOTPRINTS={fence:[80,8],sofa:[110,48],chair:[45,46],table:[64,52],shelf:[90,26],bed:[82,108],cabinet:[82,32],plant:[38,38],fern:[34,34],lamp:[26,26],rug:[140,95],art:[42,28],books:[25,19],kettle:[28,28],stove:[48,48],fridge:[45,48],nightstand:[36,32],mirror:[38,18],coffeeTable:[72,45],tvStand:[95,34],ottoman:[45,36],bench:[80,32],television:[76,24],diningChair:[30,34],barStool:[26,32],kitchenIsland:[110,48],dishwasher:[42,34],microwave:[52,28],wardrobe:[90,34],dresser:[78,34],vanity:[66,36],desk:[88,38],officeChair:[34,36],toilet:[36,42],sink:[48,30],bathtub:[100,42],shower:[58,58],washer:[44,42],dryer:[44,42],coatRack:[30,42],shoeRack:[78,28],sectional:[145,65],recliner:[58,48],sideTable:[38,38],fireplace:[82,34],diningTable:[120,62],bar:[115,32],pantry:[55,34],upperCabinet:[78,28],coffeeCart:[48,34],bunkBed:[62,98],crib:[62,44],hamper:[34,34],bookcase:[68,28],filingCabinet:[36,38],printer:[42,28],bathroomCabinet:[55,28],towelRack:[42,18],trashBin:[30,32],ironingBoard:[82,28],entryTable:[88,30]};
export const furnitureFootprint=type=>FOOTPRINTS[type]||[70,70];
const FURNITURE_RISE={fence:28,sofa:20,chair:18,table:14,shelf:52,bed:14,cabinet:18,plant:22,fern:15,lamp:44,rug:0,art:14,books:4,kettle:12,stove:16,fridge:46,nightstand:14,mirror:44,coffeeTable:12,tvStand:16,ottoman:12,bench:12,television:34,diningChair:16,barStool:18,kitchenIsland:16,dishwasher:24,microwave:12,wardrobe:40,dresser:16,vanity:44,desk:14,officeChair:25,toilet:22,sink:12,bathtub:10,shower:32,washer:24,dryer:24,coatRack:38,shoeRack:12,sectional:22,recliner:20,sideTable:14,fireplace:35,diningTable:15,bar:14,pantry:40,upperCabinet:28,coffeeCart:28,bunkBed:42,crib:16,hamper:19,bookcase:35,filingCabinet:32,printer:27,bathroomCabinet:18,towelRack:15,trashBin:19,ironingBoard:14,entryTable:14};
export function furnitureVisualBounds(type,item={}){
  const [w,h]=furnitureFootprint(type),rise=FURNITURE_RISE[type]||0,extra=type==='lamp'?7:4;
  const mesh=furnitureGeometry(type,w,h);if(mesh)return furnitureGeometryBounds(mesh,item);
  return {x:-w/2-extra,y:-h/2-rise-3,width:w+extra*2,height:h+rise+11};
}
export const makeId = () => globalThis.crypto.randomUUID();
export function initialHome() {
  return {
    name: 'My house', description: 'An empty space, ready to become your home.',
    geometryVersion: 2, floorNumberingVersion: 1, floor: 'oak', wallColor: '#e7e5cf', grid: true,
    boundary: [], sections: [], outlines: [], holes: [], walls: [], openings: [], stairs: [], custom: [],
    items: [], blueprints: [], floorBlueprints: {},
  };
}
// All geometry lives in a top-down plan. 50 drawing units = 1 metre.
// Decoration and exploration project this same plan into the illustrated room.
export const PLAN_UNIT = 50;
export const DEFAULT_BOUNDARY = [];
export const planToWorld = p => ({ x: 540 + (p.x - 540) * .78 - (p.y - 385) * .78, y: 445 + (p.x - 540) * .4 + (p.y - 385) * .4 });
export const worldToPlan = p => ({ x: 540 + ((p.x - 540) / .78 + (p.y - 445) / .4) / 2, y: 385 + ((p.y - 445) / .4 - (p.x - 540) / .78) / 2 });
export function migrateHome(home) {
  const withoutAnimals={...home,items:(home.items||[]).filter(i=>!['cat','petBed','petBowl'].includes(i.type))};
  if (home.geometryVersion === 2) return withoutAnimals.name === 'My little sanctuary' || withoutAnimals.name === 'Little sanctuary' ? { ...withoutAnimals, name: 'My house' } : withoutAnimals;
  const originalItems = withoutAnimals.items.filter(i => !i.id.endsWith('-initial'));
  return { ...home, name: home.name === 'My little sanctuary' || home.name === 'Little sanctuary' ? 'My house' : home.name, geometryVersion: 2,
    items: originalItems.map(i => ({ ...i, ...worldToPlan(i) })),
    boundary: home.boundary.map(worldToPlan),
    walls: home.walls.map(w => ({ ...w, points: w.points.map(worldToPlan) })),
    openings: home.openings.map(o => ({ ...o, ...worldToPlan(o) })),
    stairs: (home.stairs || []).map(s => ({ ...s, ...worldToPlan(s) })),
  };
}
export function planArea(points) {
  return Math.abs(points.reduce((sum, p, i) => { const n = points[(i + 1) % points.length]; return sum + p.x * n.y - n.x * p.y; }, 0)) / 2 / PLAN_UNIT ** 2;
}
export function rectangleFromPoints(a, b) {
  return [{ x: Math.min(a.x,b.x), y: Math.min(a.y,b.y) },{ x: Math.max(a.x,b.x), y: Math.min(a.y,b.y) },{ x: Math.max(a.x,b.x), y: Math.max(a.y,b.y) },{ x: Math.min(a.x,b.x), y: Math.max(a.y,b.y) }];
}
export function getSections(home){
  if(Array.isArray(home.sections)&&home.sections.length)return home.sections;
  return home.boundary.length>2?[{id:'original-floor',type:home.outlineType||'custom',points:home.boundary}]:[];
}
export function floorOutlines(home){
  return home.outlines?.length?home.outlines:home.boundary.length>2?[home.boundary]:[];
}
// A sheet's origin is allocated once, not recomputed from its moving/resized
// polygon. Geometry can then move relative to a stationary building reference.
export function withFloorOrigins(home){
  const origins={};
  floorOutlines(home).forEach((ring,i)=>{
    const level=home.floorLevels?.[i]??i+1,saved=home.floorOrigins?.[level];
    origins[level]=saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y)?saved:{x:Math.min(...ring.map(p=>p.x)),y:Math.min(...ring.map(p=>p.y))};
  });
  if(home.floorOrigins&&Object.keys(home.floorOrigins).length===Object.keys(origins).length&&Object.entries(origins).every(([level,p])=>p===home.floorOrigins[level]))return home;
  return {...home,floorOrigins:origins};
}
export function pointInHome(point,home){
  return floorOutlines(home).some(r=>pointInPolygon(point,r))&&!(home.holes||[]).some(r=>pointInPolygon(point,r));
}
const polygonOf=points=>[points.map(p=>[p.x,p.y])];
const ringsOf=geometry=>geometry.flatMap(poly=>poly.map(r=>r.slice(0,-1).map(([x,y])=>({x,y}))));
const inGeometry=(p,geometry)=>geometry.some(poly=>pointInPolygon(p,poly[0].map(([x,y])=>({x,y})))&&!poly.slice(1).some(r=>pointInPolygon(p,r.map(([x,y])=>({x,y})))));
function unionSections(sections){
  if(!sections.length)return [];
  return polygonClipping.union(...sections.map(s=>polygonOf(s.points)));
}
export function snapSection(section,others,tolerance=18){
  let best=null;
  const consider=(dx,dy)=>{const distance=Math.hypot(dx,dy);if(distance<tolerance&&distance>.00001&&(!best||distance<best.distance))best={dx,dy,distance};};
  const project=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return {x:a.x+t*dx,y:a.y+t*dy};};
  for(const other of others)for(let i=0;i<section.points.length;i++){
    const a=section.points[i],b=section.points[(i+1)%section.points.length];
    for(let j=0;j<other.points.length;j++){
      const c=other.points[j],d=other.points[(j+1)%other.points.length];
      if(distanceToSegment(a,c,d)<.0001||distanceToSegment(c,a,b)<.0001)return section;
      const p=project(a,c,d);consider(p.x-a.x,p.y-a.y);
      const q=project(c,a,b);consider(c.x-q.x,c.y-q.y);
    }
  }
  return best?{...section,points:section.points.map(p=>({x:p.x+best.dx,y:p.y+best.dy}))}:section;
}
export function addFloorSection(home,points,type='custom',origin=null,options={}){
  home=withFloorOrigins(home);
  const sections=getSections(home);
  const section=snapSection({id:makeId(),type,points,...(options.open?{open:true}:{})},sections);
  const nextLevel=nextFloorLevel(home);
  return {...home,sections:[...sections,section],...(origin?{floorOrigins:{...home.floorOrigins,[nextLevel]:{x:origin.x,y:origin.y}}}:{})};
}
export const nextFloorLevel=home=>Math.max(0,...[...(home.floorLevels||[]),...getSections(home).map(s=>s.level)].map(n=>Number.isSafeInteger(n)&&n>0?n:0))+1;
function sectionLayout(home){
  const sections=getSections(home).filter(s=>s.points.length>2&&planArea(s.points)>.01);
  let geometry=[];const joins=[];
  for(let si=0;si<sections.length;si++){
    const current=sections[si],previous=geometry;
    geometry=previous.length?polygonClipping.union(previous,polygonOf(current.points)):polygonClipping.union(polygonOf(current.points));
    for(const ring of ringsOf(previous))for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);if(length<.01)continue;
      const cuts=[0,1];
      current.points.forEach((c,j)=>{const d=current.points[(j+1)%current.points.length],hit=segmentCross(a,b,c,d);if(hit)cuts.push(hit.t);
        for(const p of [c,d])if(distanceToSegment(p,a,b)<.01){const t=((p.x-a.x)*dx+(p.y-a.y)*dy)/(length*length);if(t>0&&t<1)cuts.push(t);}
      });
      const ts=[...new Set(cuts.map(t=>Math.round(t*1e7)/1e7))].sort((x,y)=>x-y);
      for(let j=1;j<ts.length;j++){
        const p=lerpPoint(a,b,ts[j-1]),q=lerpPoint(a,b,ts[j]),m=lerpPoint(p,q,.5),nx=dy/length*1.5,ny=-dx/length*1.5;
        if(Math.hypot(q.x-p.x,q.y-p.y)<1||!inGeometry({x:m.x+nx,y:m.y+ny},geometry)||!inGeometry({x:m.x-nx,y:m.y-ny},geometry))continue;
        const owner=sections.slice(0,si).find(s=>s.points.some((c,k)=>distanceToSegment(m,c,s.points[(k+1)%s.points.length])<.1));
        if(owner?.open&&current.open)continue;
        const joinKey=[owner?.id||'original-floor',current.id].sort().join('|');
        if(home.removedJoins?.includes(joinKey))continue;
        joins.push({id:`join:${joinKey}:${i}:${j}`,source:'join',joinKey,curved:false,points:[p,q]});
      }
    }
  }
  const outlines=geometry.map(poly=>poly[0].slice(0,-1).map(([x,y])=>({x,y}))).sort((a,b)=>planArea(b)-planArea(a));
  const holes=geometry.flatMap(poly=>poly.slice(1).map(r=>r.slice(0,-1).map(([x,y])=>({x,y}))));
  // Render order is area-sorted; floor identity is not. Persist each section's
  // level and only allocate a number for a genuinely new detached component.
  const validLevel=n=>Number.isSafeInteger(n)&&n>0;
  let nextLevel=Math.max(1,...sections.map(s=>validLevel(s.level)?s.level+1:1));
  const components=outlines.map((ring,index)=>({index,ring,sections:[]}));
  // A shared corner is not ownership. Each section belongs to exactly one
  // component, chosen by actual overlapping area; otherwise touching corners
  // can assign the same section twice and burn new level numbers on every edit.
  for(const section of sections){
    let owner=null,best=0;
    for(const component of components){
      const overlap=polygonClipping.intersection(polygonOf(section.points),polygonOf(component.ring));
      const area=overlap.reduce((sum,poly)=>sum+planArea(poly[0].map(([x,y])=>({x,y}))),0);
      if(area>best){best=area;owner=component;}
    }
    owner?.sections.push(section);
  }
  const used=new Set(),floorLevels=[],sectionLevels=new Map();
  // Migrations and newly split components follow saved section order, never
  // their size or their current left/right position on the canvas.
  components.sort((a,b)=>Math.min(...a.sections.map(s=>sections.indexOf(s)))-Math.min(...b.sections.map(s=>sections.indexOf(s))));
  for(const component of components){
    const retained=component.sections.map(s=>s.level).filter(n=>validLevel(n)&&!used.has(n));
    const level=retained.length?Math.min(...retained):nextLevel++;
    used.add(level);floorLevels[component.index]=level;
    for(const section of component.sections)sectionLevels.set(section.id,level);
  }
  return {sections:sections.map(s=>({...s,level:sectionLevels.get(s.id)})),outlines,holes,boundary:outlines[0]||[],joins,floorLevels,nextLevel:Math.max(0,...used)+1};
}
const lerpPoint=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const closePoint=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<.05;
function segmentCross(a,b,c,d) {
  const rx=b.x-a.x,ry=b.y-a.y,sx=d.x-c.x,sy=d.y-c.y,den=rx*sy-ry*sx;
  if(Math.abs(den)<1e-8)return null;
  const t=((c.x-a.x)*sy-(c.y-a.y)*sx)/den,u=((c.x-a.x)*ry-(c.y-a.y)*rx)/den;
  return t>=-1e-7&&t<=1+1e-7&&u>=-1e-7&&u<=1+1e-7?{t:Math.max(0,Math.min(1,t)),u:Math.max(0,Math.min(1,u)),point:lerpPoint(a,b,t)}:null;
}
// Snap only within a small endpoint neighborhood, in either direction. Passing
// a divider never sends the endpoint across the remainder of the next room.
export function extendDivider(home,wall,{indices=null,tolerance=18}={}){
  if(wall.points.length<2)return wall;
  const rings=[...floorOutlines(home),...(home.holes||[])];
  const barriers=[...rings.map(r=>[...r,r[0]]),...home.walls.filter(w=>w.id!==wall.id).flatMap(dividerPolylines)];
  const extend=(end,neighbor)=>{
    if(barriers.some(ps=>ps.some((p,i)=>i>0&&distanceToSegment(end,ps[i-1],p)<.1)))return end;
    const length=Math.hypot(end.x-neighbor.x,end.y-neighbor.y);
    if(length<.001)return end;
    const ux=(end.x-neighbor.x)/length,uy=(end.y-neighbor.y)/length;
    const backward=Math.min(tolerance,length*.4),start={x:end.x-ux*backward,y:end.y-uy*backward},far={x:end.x+ux*tolerance,y:end.y+uy*tolerance};
    const hits=[];
    for(const ps of barriers)for(let i=1;i<ps.length;i++){
      const hit=segmentCross(start,far,ps[i-1],ps[i]);
      if(!hit)continue;
      const distance=Math.hypot(hit.point.x-end.x,hit.point.y-end.y);
      if(distance<tolerance&& !hits.some(h=>closePoint(h.point,hit.point)))hits.push({...hit,distance});
    }
    hits.sort((a,b)=>a.distance-b.distance);
    // An endpoint halfway between two nearby walls has no clear target.
    if(hits.length>1&&hits[0].distance>hits[1].distance*.65)return end;
    return hits[0]?.point||end;
  };
  const points=wall.points.map(p=>({...p}));
  const sampled=dividerPoints(wall);
  const firstNeighbor=sampled.find(p=>!closePoint(p,points[0]));
  const lastNeighbor=[...sampled].reverse().find(p=>!closePoint(p,points.at(-1)));
  if(firstNeighbor&&(!indices||indices.includes(0)))points[0]=extend(wall.points[0],firstNeighbor);
  if(lastNeighbor&&(!indices||indices.includes(points.length-1)))points[points.length-1]=extend(wall.points.at(-1),lastNeighbor);
  return {...wall,points};
}
export function addDivider(home,wall){
  const controls=wall.curveMode==='three-point'?dividerControls(wall):null;
  const straight=controls&&distanceToSegment(controls[1],controls[0],controls[2])<.05;
  const placed=extendDivider(home,wall);
  if(straight){const a=placed.points[0],b=placed.points.at(-1);placed.points=[a,{x:(a.x+b.x)/2,y:(a.y+b.y)/2},b];}
  return normalizePlan({...home,walls:[...home.walls,placed]});
}
function clipPolyline(points,boundary,holes=[]) {
  const pieces=[];let active=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    const cuts=[0,1];
    for(const ring of [boundary,...holes])ring.forEach((c,j)=>{const hit=segmentCross(a,b,c,ring[(j+1)%ring.length]);if(hit)cuts.push(hit.t);});
    const sorted=[...new Set(cuts.map(t=>Math.round(t*1e8)/1e8))].sort((x,y)=>x-y);
    for(let j=1;j<sorted.length;j++){
      const t0=sorted[j-1],t1=sorted[j];
      if(t1-t0<1e-6)continue;
      const p=lerpPoint(a,b,t0),q=lerpPoint(a,b,t1);
      const midpoint=lerpPoint(a,b,(t0+t1)/2);
      if(pointInPolygon(midpoint,boundary)&&!holes.some(r=>pointInPolygon(midpoint,r))){
        if(active.length&&!closePoint(active.at(-1),p)){if(active.length>1)pieces.push(active);active=[];}
        if(!active.length)active.push(p);active.push(q);
      }else if(active.length){if(active.length>1)pieces.push(active);active=[];}
    }
  }
  if(active.length>1)pieces.push(active);
  return pieces;
}
// Recover the identity of dividers saved by the old crossing-split format.
// Only pieces of the SAME placed object are joined; neighboring walls remain
// independent even when they happen to be collinear.
function restoreDividerWalls(source){
  const groups=new Map();
  for(const wall of source){const id=dividerId(wall);if(!groups.has(id))groups.set(id,[]);groups.get(id).push(wall);}
  return [...groups].flatMap(([id,members])=>{
    const chains=[];
    for(const wall of members){
      const points=wall.points.map(p=>({...p}));
      if(chains.some(chain=>chain.length===points.length&&chain.every((p,i)=>closePoint(p,points[i]))))continue;
      chains.push(points);
    }
    for(let i=0;i<chains.length;i++)for(let j=i+1;j<chains.length;){
      let a=chains[i],b=chains[j],merged=null;
      if(closePoint(a.at(-1),b[0]))merged=[...a,...b.slice(1)];
      else if(closePoint(a.at(-1),b.at(-1)))merged=[...a,...b.slice(0,-1).reverse()];
      else if(closePoint(a[0],b.at(-1)))merged=[...b,...a.slice(1)];
      else if(closePoint(a[0],b[0]))merged=[...b].reverse().concat(a.slice(1));
      if(merged){chains[i]=merged;chains.splice(j,1);j=i+1;}else j++;
    }
    return chains.map((points,i)=>{
      const wall={...members[0],id:i?`${id}~part${i}`:id,points:members[0].curved?points:points.filter((p,k)=>!k||k===points.length-1||distanceToSegment(p,points[k-1],points[k+1])>.05)};
      return wall.curveMode==='three-point'?{...wall,points:dividerControls(wall)}:wall;
    });
  });
}
// Persist one editable divider, not one object per crossing. Clipped paths
// supply the same floor-contained geometry to rendering and collisions.
export function normalizePlan(home) {
  // Upper floors may overhang lower ones. Never rescale user geometry or its
  // belongings; discard only warnings left by the previous auto-fit behavior.
  if(home.floorFitWarnings!==undefined){const {floorFitWarnings,...rest}=home;home=rest;}
  const {joins,...shape}=sectionLayout(home);
  home=withFloorOrigins({...home,...shape});
  if(home.floorNumberingVersion!==1){
    // One-time repair for plans saved with the old auto-allocation bug.
    // Preserve level order and all geometry, and remap references together.
    const levels=[...new Set(home.floorLevels)].sort((a,b)=>a-b),numbers=new Map(levels.map((n,i)=>[n,i+1]));
    const remap=n=>numbers.get(n)??n;
    const registration=value=>Object.fromEntries(Object.entries(value||{}).filter(([n])=>numbers.has(Number(n))).map(([n,p])=>[remap(Number(n)),p]));
    const destination=n=>numbers.get(n)??numbers.get(levels.find(level=>level>=n))??levels.length+1;
    const object=o=>({...o,...(o.level!=null?{level:remap(o.level)}:{}),...(o.toLevel!=null?{toLevel:destination(o.toLevel)}:{})});
    home={...home,floorNumberingVersion:1,nextLevel:levels.length+1,sections:home.sections.map(s=>({...s,level:remap(s.level)})),floorLevels:home.floorLevels.map(remap),floorOrigins:registration(home.floorOrigins),floorOffsets:registration(home.floorOffsets),items:home.items.map(object),openings:home.openings.map(object),stairs:(home.stairs||[]).map(object)};
  }
  if(!home.sections.length)return {...home,walls:[],openings:[]};
  const rings=[...home.outlines,...home.holes];
  const source=[...restoreDividerWalls(home.walls.filter(w=>w.source!=='join')),...joins];
  const walls=source.flatMap(w=>{
    const sampled=dividerPoints(w);
    const paths=home.outlines.flatMap(outline=>clipPolyline(sampled,outline,home.holes)).map(path=>path.filter((p,i)=>!i||!closePoint(p,path[i-1]))).filter(path=>path.length>1&&!path.slice(1).every((q,j)=>rings.some(ring=>ring.some((a,i)=>{const b=ring[(i+1)%ring.length];return distanceToSegment(path[j],a,b)<.05&&distanceToSegment(q,a,b)<.05;}))));
    if(!paths.length)return [];
    // Straight endpoints retract to the floor; curved objects retain exactly
    // their three editable controls even when their arc needs clipping.
    const points=!w.curved&&paths.length===1?paths[0]:w.points;
    return [{...w,points,paths}];
  });
  const edges=[...walls.flatMap(dividerPolylines),...exteriorSegments(home).map(e=>[e.a,e.b])];
  const alignedOpenings=home.openings.filter(o=>edges.some(ps=>ps.some((p,i)=>i>0&&distanceToSegment(o,ps[i-1],p)<14))).map(opening=>{
    if(edges.some(ps=>ps.some((p,i)=>i>0&&distanceToSegment(opening,ps[i-1],p)<.001)))return opening;
    let best=null;
    for(const points of edges)for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),t=Math.max(0,Math.min(1,((opening.x-a.x)*dx+(opening.y-a.y)*dy)/(length*length||1))),q={x:a.x+t*dx,y:a.y+t*dy},distance=Math.hypot(q.x-opening.x,q.y-opening.y),angle=Math.atan2(dy,dx)*180/Math.PI;
      const aligned=Math.abs(Math.cos((angle-(opening.angle||0))*Math.PI/180))>.96,score=distance+(distance<14&&!aligned?14:0);
      if(!best||score<best.score)best={a,b,t,length,angle,score};
    }
    if(!best)return opening;
    const clearance=Math.min(21/Math.max(best.length,21),.5),t=Math.max(clearance,Math.min(1-clearance,best.t));
    let angle=best.angle;if(Math.cos((angle-(opening.angle||0))*Math.PI/180)<0)angle+=angle>0?-180:180;
    return {...opening,x:best.a.x+t*(best.b.x-best.a.x),y:best.a.y+t*(best.b.y-best.a.y),angle};
  });
  const openings=[];
  for(const opening of alignedOpenings){
    if(opening.type==='door'){
      const nearby= openings.filter(o=>o.type==='door'&&Math.abs(Math.sin(((o.angle||0)-(opening.angle||0))*Math.PI/180))<.12&&Math.hypot(o.x-opening.x,o.y-opening.y)<100);
      if(nearby.some(o=>Math.hypot(o.x-opening.x,o.y-opening.y)<18)||nearby.length>=2)continue;
    }
    openings.push(opening);
  }
  const paired=new Set();
  for(let i=0;i<openings.length;i++){
    const first=openings[i];if(first.type!=='door'||paired.has(i))continue;
    const secondIndex=openings.findIndex((o,j)=>j>i&&!paired.has(j)&&o.type==='door'&&Math.abs(Math.sin(((o.angle||0)-(first.angle||0))*Math.PI/180))<.12&&Math.hypot(o.x-first.x,o.y-first.y)<100);
    if(secondIndex<0)continue;
    const second=openings[secondIndex],angle=(first.angle||0)*Math.PI/180,cx=(first.x+second.x)/2,cy=(first.y+second.y)/2,ux=Math.cos(angle)*21,uy=Math.sin(angle)*21;
    const left={x:cx-ux,y:cy-uy},right={x:cx+ux,y:cy+uy};
    const fits=p=>edges.some(points=>points.some((a,k)=>k>0&&distanceToSegment(p,points[k-1],a)<.5));
    if(fits(left)&&fits(right)){first.x=left.x;first.y=left.y;second.x=right.x;second.y=right.y;}
    paired.add(i);paired.add(secondIndex);
  }
  return {...home,walls,openings};
}
export function homeSpawn(home) {
  if (!home.boundary.length) return { x:540,y:385 };
  const minX=Math.min(...home.boundary.map(p=>p.x)),maxX=Math.max(...home.boundary.map(p=>p.x));
  const minY=Math.min(...home.boundary.map(p=>p.y)),maxY=Math.max(...home.boundary.map(p=>p.y));
  const center={x:(minX+maxX)/2,y:(minY+maxY)/2};
  if(canMove(center,home))return center;
  for(let y=minY+20;y<maxY;y+=20)for(let x=minX+20;x<maxX;x+=20)if(canMove({x,y},home))return {x,y};
  return center;
}
export function pointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
export function distanceToSegment(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
function openDoorway(point,a,b,openings){
  const angle=Math.atan2(b.y-a.y,b.x-a.x),ux=Math.cos(angle),uy=Math.sin(angle);
  const gaps=openings.filter(o=>o.type==='door'&&o.open&&Math.abs((o.x-a.x)*uy-(o.y-a.y)*ux)<2&&Math.abs(Math.cos((o.angle||0)*Math.PI/180-angle))>.96).map(o=>{
    const at=(o.x-a.x)*ux+(o.y-a.y)*uy,half=(o.doorSpan||42)/2;
    return [at-half,at+half];
  }).sort((x,y)=>x[0]-y[0]);
  const merged=[];
  for(const gap of gaps){const last=merged.at(-1);if(last&&gap[0]<=last[1]+.5)last[1]=Math.max(last[1],gap[1]);else merged.push([...gap]);}
  const at=(point.x-a.x)*ux+(point.y-a.y)*uy;
  return merged.some(([start,end])=>at>start+12&&at<end-12);
}
export function canMove(point, home) {
  if (!pointInHome(point, home)) return false;
  // The player has a radius, so the centre must stay clear of every contour.
  for(const ring of [...floorOutlines(home),...(home.holes||[])])for(let i=0;i<ring.length;i++){
    if(distanceToSegment(point,ring[i],ring[(i+1)%ring.length])<18)return false;
  }
  for (const wall of home.walls) {
    for(const path of dividerPolylines(wall))for (let i = 1; i < path.length; i++) {
      if (distanceToSegment(point, path[i - 1], path[i]) < 12+(wall.thickness||7)/2) {
        if(!openDoorway(point,path[i-1],path[i],home.openings))return false;
      }
    }
  }
  return !home.items.some(item=>{
    if(item.type==='fence'){const ps=fenceWorldPoints(item);return ps.some((p,i)=>i>0&&distanceToSegment(point,ps[i-1],p)<16);}
    if(!['sofa','chair','table','shelf','bed','cabinet','fridge','stove','nightstand'].includes(item.type))return false;
    const [w,h]=furnitureFootprint(item.type),angle=-furnitureAngle(item)*Math.PI/180,dx=point.x-item.x,dy=point.y-item.y;
    return Math.abs(dx*Math.cos(angle)-dy*Math.sin(angle))<w*item.scale/2+5&&Math.abs(dx*Math.sin(angle)+dy*Math.cos(angle))<h*item.scale/2+5;
  });
}
export function canTravel(from,to,home){
  if(!from||![from.x,from.y,to.x,to.y].every(Number.isFinite))return false;
  const length=Math.hypot(to.x-from.x,to.y-from.y);
  if(length>10000)return false;
  const steps=Math.max(1,Math.ceil(length/3));
  for(let i=1;i<=steps;i++)if(!canMove({x:from.x+(to.x-from.x)*i/steps,y:from.y+(to.y-from.y)*i/steps},home))return false;
  return true;
}
export function smoothPath(points, closed = false) {
  if (!points.length) return '';
  if (points.length === 2) return `M${points[0].x},${points[0].y} L${points[1].x},${points[1].y}`;
  let path = `M${points[0].x},${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const mid = { x: (points[i].x + points[i + 1].x) / 2, y: (points[i].y + points[i + 1].y) / 2 };
    path += ` Q${points[i].x},${points[i].y} ${mid.x},${mid.y}`;
  }
  const last = points.at(-1);
  return `${path} L${last.x},${last.y}${closed ? ' Z' : ''}`;
}
export function cleanPoints(points, straight = false) {
  if (points.length < 2) return points;
  if (straight) return [points[0], points.at(-1)].map(p => ({ x:p.x, y:p.y }));
  const cleaned = [points[0]];
  for (const p of points.slice(1)) if (Math.hypot(p.x - cleaned.at(-1).x, p.y - cleaned.at(-1).y) > 7) cleaned.push(p);
  cleaned.push(points.at(-1));
  return cleaned;
}
export function validateHome(home) {
  if (!home || typeof home.name !== 'string' || home.name.length > 80) return false;
  if (!['oak', 'birch', 'tile', 'rose'].includes(home.floor) || !/^#[0-9a-f]{6}$/i.test(home.wallColor)) return false;
  if (!Array.isArray(home.items) || home.items.length > 300 || !Array.isArray(home.walls) || home.walls.length > 100) return false;
  const finite = n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 10000;
  const point = p => p && finite(p.x) && finite(p.y);
  if (!Array.isArray(home.boundary) || home.boundary.length > 2000 || !home.boundary.every(point)) return false;
  if(home.sections!==undefined&&(!Array.isArray(home.sections)||home.sections.length>50||!home.sections.every(s=>typeof s.id==='string'&&Array.isArray(s.points)&&s.points.length>=3&&s.points.length<=2000&&s.points.every(point))))return false;
  if(home.sections?.some(s=>s.open!==undefined&&typeof s.open!=='boolean'))return false;
  if(home.removedJoins!==undefined&&(!Array.isArray(home.removedJoins)||home.removedJoins.length>500||!home.removedJoins.every(k=>typeof k==='string'&&k.length<300)))return false;
  if (!Array.isArray(home.openings) || home.openings.length > 200 || !home.openings.every(o => point(o) && ['door', 'window'].includes(o.type))) return false;
  if(home.stairs!==undefined&&(!Array.isArray(home.stairs)||home.stairs.length>100||!home.stairs.every(s=>typeof s.id==='string'&&point(s)&&(s.kind===undefined||['straight','single-winder','double-winder','spiral','half-landing','quarter-landing'].includes(s.kind))&&(s.rotation===undefined||finite(s.rotation))&&(s.scale===undefined||finite(s.scale)&&s.scale>0&&s.scale<=2))))return false;
  if(home.objectOrder!==undefined&&(!Array.isArray(home.objectOrder)||home.objectOrder.length>400||!home.objectOrder.every(id=>typeof id==='string'&&id.length<300)))return false;
  if([...home.items,...(home.stairs||[])].some(o=>o.aboveInteriorWalls!==undefined&&typeof o.aboveInteriorWalls!=='boolean'))return false;
  if(home.blueprints!==undefined&&(!Array.isArray(home.blueprints)||home.blueprints.length>50||!home.blueprints.every(b=>b&&typeof b.id==='string'&&b.id.length<300&&typeof b.sourceSectionId==='string'&&b.sourceSectionId.length<300&&point(b)&&Array.isArray(b.outline)&&b.outline.length>=3&&b.outline.length<=2000&&b.outline.every(point))))return false;
  if(home.floorBlueprints!==undefined&&(!home.floorBlueprints||typeof home.floorBlueprints!=='object'||Array.isArray(home.floorBlueprints)||Object.keys(home.floorBlueprints).length>50||Object.entries(home.floorBlueprints).some(([id,value])=>id.length>300||typeof value!=='string'||value.length>300)))return false;
  if(home.floorOffsets!==undefined&&(!home.floorOffsets||typeof home.floorOffsets!=='object'||Array.isArray(home.floorOffsets)||Object.entries(home.floorOffsets).some(([n,p])=>!Number.isSafeInteger(Number(n))||Number(n)<1||!point(p))))return false;
  if(home.floorOrigins!==undefined&&(!home.floorOrigins||typeof home.floorOrigins!=='object'||Array.isArray(home.floorOrigins)||Object.keys(home.floorOrigins).length>50||Object.entries(home.floorOrigins).some(([n,p])=>!Number.isSafeInteger(Number(n))||Number(n)<1||!point(p))))return false;
  if(home.floorFitWarnings!==undefined&&(!Array.isArray(home.floorFitWarnings)||home.floorFitWarnings.length>50||!home.floorFitWarnings.every(w=>w&&Number.isSafeInteger(w.level)&&w.level>0&&Number.isSafeInteger(w.belowLevel)&&w.belowLevel>0)))return false;
  if (!home.walls.every(w => typeof w.id === 'string' && Array.isArray(w.points) && w.points.length >= 2 && w.points.length <= 2000 && w.points.every(point))) return false;
  if(home.walls.some(w=>(w.curveMode!==undefined&&w.curveMode!=='three-point')||(w.curveMode==='three-point'&&(!w.curved||w.points.length!==3))||(w.paths!==undefined&&(!Array.isArray(w.paths)||w.paths.length>200||w.paths.some(path=>!Array.isArray(path)||path.length<2||path.length>10000||!path.every(point))))))return false;
  if (!Array.isArray(home.custom) || home.custom.length > 50 || !home.custom.every(c => typeof c.id === 'string' && typeof c.name === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(c.src) && c.src.length < 3000000 && (c.original===undefined||typeof c.original==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(c.original)&&c.original.length<3000000))) return false;
  return validateDesign(home)&&home.items.every(i => typeof i.id === 'string' && (CATALOG.some(c => c.type === i.type) || home.custom.some(c => c.id === i.type)) && point(i) && finite(i.rotation) && finite(i.scale) && i.scale > 0 && i.scale <= 3 && (i.type!=='fence'||Array.isArray(i.points)&&i.points.length>=2&&i.points.length<=200&&i.points.every(point)&&fenceLength(i.points)<=MAX_FENCE_LENGTH&&(i.fenceColor===undefined||/^#[0-9a-f]{6}$/i.test(i.fenceColor))));
}
