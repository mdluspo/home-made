// Bounds of the visible pixels inside the same centered, aspect-fit image
// canvas used by Decorate. Weak keys let removed projects/images be collected.
const measurements=new WeakMap();
function measurement(custom){
  if(!custom?.src)return null;
  let entry=measurements.get(custom);
  if(entry?.src===custom.src)return entry;
  entry={src:custom.src,width:1,height:1,crop:{x:0,y:0,width:1,height:1}};
  // Our exported stickers are PNGs. Read their dimensions immediately so the
  // first outline already respects aspect ratio, before decoding the pixels.
  if(custom.src.startsWith('data:image/png;base64,'))try{
    const start=custom.src.indexOf(',')+1,header=atob(custom.src.slice(start,start+32));
    const uint32=at=>((header.charCodeAt(at)<<24)|(header.charCodeAt(at+1)<<16)|(header.charCodeAt(at+2)<<8)|header.charCodeAt(at+3))>>>0;
    const width=uint32(16),height=uint32(20);
    if(width&&height){entry.width=width;entry.height=height;}
  }catch{/* Other or malformed images use their decoded dimensions below. */}
  measurements.set(custom,entry);return entry;
}
export function stickerImageBounds(custom,width=70,height=70){
  const entry=measurement(custom);
  if(!entry)return {x:-width/2,y:-height/2,width,height};
  const fit=Math.min(width/entry.width,height/entry.height),w=entry.width*fit,h=entry.height*fit,crop=entry.crop;
  return {x:-w/2+crop.x*w,y:-h/2+crop.y*h,width:crop.width*w,height:crop.height*h};
}
export function measureStickerBounds(custom){
  const entry=measurement(custom);if(!entry)return Promise.resolve();
  entry.promise ||= new Promise(resolve=>{
    const image=new Image();
    const finish=()=>{image.onload=null;image.onerror=null;resolve();};
    image.onerror=finish;
    image.onload=()=>{
      entry.width=image.naturalWidth;entry.height=image.naturalHeight;
      try{
        const canvas=document.createElement('canvas'),scale=Math.min(1,512/Math.max(entry.width,entry.height));
        canvas.width=Math.max(1,Math.round(entry.width*scale));canvas.height=Math.max(1,Math.round(entry.height*scale));
        const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0,canvas.width,canvas.height);
        const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;
        let left=canvas.width,top=canvas.height,right=-1,bottom=-1;
        for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(pixels[(y*canvas.width+x)*4+3]>8){
          left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
        }
        if(right>=left&&bottom>=top)entry.crop={x:left/canvas.width,y:top/canvas.height,width:(right-left+1)/canvas.width,height:(bottom-top+1)/canvas.height};
      }catch{/* Aspect-fit bounds remain available if pixel reads are blocked. */}
      finish();
    };
    image.src=entry.src;
  });
  return entry.promise;
}
