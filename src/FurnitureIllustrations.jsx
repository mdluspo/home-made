import React from 'react';

// The added collection shares the original art's palette, rounded outlines and
// plan-aligned footprint. Every support runs into the surface it carries; tops
// overlap their fronts by a unit so there are no seams at catalogue-card scale.
const wood='#c7a277',light='#dfc59c',dark='#a7835e',cream='#eee5cd';
const line=(d,stroke='#9d805c',strokeWidth=1)=> <path key={d} d={d} fill="none" stroke={stroke} strokeWidth={strokeWidth}/>;
const rect=(x,y,width,height,fill,rx=2,props={})=><rect x={x} y={y} width={width} height={height} rx={rx} fill={fill} {...props}/>;
const legs=(xs,start,end)=>xs.map((x,i)=><g key={i}>{line(`M${x} ${start}V${end}`,'#967954',3.5)}{line(`M${x-.5} ${start}V${end-1}`,'#ccb287',.8)}</g>);
const grain=(x,y,w)=>line(`M${x} ${y}q${w*.25} -1 ${w*.5} 0m4 3h${w*.22}`,'#b9986e',.8);
const handle=(x,y,w=8)=> <g>{line(`M${x} ${y}v2h${w}v-2`,'#806d4d',1.4)}{line(`M${x+1} ${y+1}h${w-2}`,'#e9d6aa',.7)}</g>;
const drawer=(x,y,w,h)=><g>{rect(x,y,w,h,wood,1,{stroke:'#ac8b65',strokeWidth:.8})}{handle(x+w/2-4,y+3)}</g>;
const mug=(x,y)=><g transform={`translate(${x} ${y})`}>{line('M4-3q6-1 5 3t-5 1','#aa9771',1.2)}<path d="M-4-4v7q4 3 8 0v-7" fill={cream}/><ellipse cy="-4" rx="4" ry="1.9" fill="#b29a70"/><path d="M-3-4q3-1 6 0" fill="none" stroke="#e9ddbd" strokeWidth=".6"/></g>;

function tableArt(type,w,h){
  const x=-w/2,y=-h/2,bottom=h/2,round=type==='coffeeTable'||type==='diningTable';
  const top=bottom-16,back=y+2;
  return <>
    {legs([x+9,-x-9],round?(back+top)/2:top-2,bottom+2)}
    {legs([x+13,-x-13],back+4,top+5)}
    {type==='entryTable'&&<>{rect(x+6,top-6,w-12,13,dark,1,{className:'sprite-front-face'})}{drawer(x+8,top-4,w/2-10,9)}{drawer(2,top-4,w/2-10,9)}</>}
    {round?<>
      <path className="sprite-front-face" d={`M${x} ${back+(top-back)/2}v5a${w/2} ${(top-back)/2} 0 0 0 ${w} 0v-5Z`} fill={dark}/>
      <ellipse cy={(back+top)/2} rx={w/2} ry={(top-back)/2} fill={light}/>
      {line(`M${x+12} ${back+9}q${w/3} -3 ${w*.58} 0`,'#b5976e',.9)}
    </>:<>
      {rect(x,top-3,w,6,dark,2,{className:'sprite-front-face'})}
      {rect(x,back,w,top-back,light,3)}
      {line(`M${x+5} ${back+4}h${w-10}`,'#f0dfb9',1)}
      {grain(x+8,back+8,w-16)}
    </>}
    {type==='coffeeTable'&&<>{rect(-17,back+8,17,12,'#a0af98',1,{transform:`rotate(-8 -9 ${back+14})`})}{line(`M-13 ${back+12}h9`,'#ece7d0',.8)}{mug(14,top-7)}</>}
    {type==='diningTable'&&[-w*.31,w*.31].map(cx=><g key={cx}><ellipse cx={cx} cy={(back+top)/2} rx="10" ry="7" fill={cream}/><ellipse cx={cx} cy={(back+top)/2} rx="6.5" ry="4.5" fill="none" stroke="#c6ba98" strokeWidth=".7"/>{line(`M${cx-14} ${(back+top)/2-5}v10m28-10v10`,'#9ba28b',1)}</g>)}
    {type==='bar'&&<>{rect(x+16,back+4,18,7,'#aab996',1)}{mug(-x-22,back+8)}</>}
    {type==='entryTable'&&<><ellipse cx={x+16} cy={back+6} rx="8" ry="3" fill="#e7dbb8"/>{line(`M${x+11} ${back+6}h9`,'#a58a61',.8)}</>}
  </>;
}

function diningSeat(type,w,h){
  const x=-w/2,y=-h/2,ground=h/2,seat=ground-(type==='barStool'?20:13);
  return <>
    {legs([x+5,-x-5],seat-3,ground+1)}
    {type==='barStool'&&line(`M${x+5} ${ground-6}h${w-10}`,'#a1835e',2)}
    {line(`M${x+4} ${y-12}V${seat+2}m${w-8} 0V${y-12}`,'#a0825d',3.2)}
    {rect(x+2,y-16,w-4,20,wood,4)}
    {rect(x+6,y-12,w-12,12,'#e1c89e',2,{stroke:'#b79a70',strokeWidth:.8})}
    {line(`M${x+8} ${y-6}h${w-16}`,'#c4a77d',.8)}
    {rect(x+1,seat-4,w-2,7,dark,3,{className:'sprite-front-face'})}
    {rect(x,seat-14,w,12,'#e3c795',3)}
    {line(`M${x+4} ${seat-10}h${w-8}`,'#f5e6c1',.9)}
  </>;
}

function caseArt(type,w,h){
  const x=-w/2,bottom=h/2-4,tall=type==='wardrobe'||type==='pantry';
  const top=-h/2-(tall?37:type==='bookcase'?31:type==='upperCabinet'?24:16),frontTop=top+12;
  const doorCount=type==='wardrobe'||type==='upperCabinet'||type==='tvStand'?2:1;
  const inner=w-12,frontHeight=bottom-frontTop-4;
  return <>
    {type!=='upperCabinet'&&legs([x+6,-x-6],bottom-2,bottom+7)}
    {rect(x,frontTop-1,w,bottom-frontTop+3,dark,2,{className:'sprite-front-face'})}
    {type==='dresser'?<>
      {[0,1,2].map(i=><g key={i}>{drawer(x+5,frontTop+4+i*(frontHeight/3),w-10,frontHeight/3-2)}</g>)}
    </>:type==='tvStand'?<>
      {drawer(x+5,frontTop+4,w*.29,frontHeight-1)}
      {rect(x+w*.35,frontTop+4,w*.3,frontHeight-1,'#7e7056',1)}
      {rect(x+w*.38,bottom-9,w*.24,5,'#aeb49b',1)}
      {line(`M${x+w*.39} ${bottom-6}h${w*.12}`,'#e6ddbd',.7)}
      {drawer(x+w*.68,frontTop+4,w*.27,frontHeight-1)}
    </>:type==='bookcase'?<>
      {rect(x+5,frontTop+3,w-10,frontHeight,'#e0c9a1',0)}
      {[0,1,2].map(row=>{const sy=frontTop+6+row*(frontHeight/3);return <g key={row}>
        {Array.from({length:7},(_,i)=><g key={i}>{rect(x+9+i*(inner-6)/7,sy+(i%3),5.2,frontHeight/3-5,['#9cae93','#bd9c81','#a1b8af','#d3bc8a'][(i+row)%4],.5,{strokeWidth:.6})}{line(`M${x+11+i*(inner-6)/7} ${sy+6}v5`,'#e9dfbc',.6)}</g>)}
        {line(`M${x+5} ${sy+frontHeight/3-3}h${w-10}`,'#a2815c',2.7)}
      </g>;})}
    </>:type==='bathroomCabinet'?<>
      {rect(x+5,frontTop+3,w*.43,frontHeight,'#d5e6de',1)}
      {line(`M${x+9} ${frontTop+frontHeight*.7}l${w*.25} -15`,'#f5f8ed',1.3)}
      {rect(x+w*.55,frontTop+3,w*.35,frontHeight,wood,1)}
      {handle(x+w*.68,frontTop+frontHeight/2,5)}
    </>:Array.from({length:doorCount},(_,i)=>{const dw=inner/doorCount,dx=x+5+i*(dw+1);return <g key={i}>
      {rect(dx,frontTop+3,dw,frontHeight,wood,1,{stroke:'#967d58',strokeWidth:.8})}
      {rect(dx+3,frontTop+7,dw-6,Math.max(5,frontHeight-9),'none',1,{stroke:'#d9ba8d',strokeWidth:1})}
      {line(`M${doorCount===1?dx+dw-7:dx+(i===0?dw-6:5)} ${frontTop+frontHeight*.5}v7`,'#eee0b5',2.3)}
    </g>;})}
    {rect(x-1,top,w+2,13,light,2)}
    {grain(x+6,top+5,w-12)}
    {line(`M${x+4} ${top+2}h${w-8}`,'#f0ddba',.9)}
    {type==='pantry'&&line(`M${x+6} ${bottom-13}h${w-12}`,'#a58a62',1)}
  </>;
}

function upholstered(type,w,h){
  const x=-w/2,y=-h/2,bottom=h/2,ottoman=type==='ottoman';
  if(ottoman)return <>
    {legs([x+6,-x-6],bottom-7,bottom+2)}
    {rect(x+2,y+6,w-4,h-11,'#aa9072',7,{className:'sprite-front-face'})}
    {rect(x,y-8,w,h-9,'#c7b08c',8)}
    {rect(x+4,y-5,w-8,h-16,'none',6,{stroke:'#e7d4b1',strokeWidth:.8})}
    {line(`M-5 ${y+h*.4}h10M0 ${y+h*.4-3}v6`,'#ae9572',.7)}
  </>;
  const sectional=type==='sectional',front=sectional?bottom-18:bottom-7;
  return <>
    {legs([x+8,-x-8],front-2,bottom+1)}
    {rect(x+3,y+7,w-6,front-y-4,'#8c9e7c',5,{className:'sprite-front-face'})}
    {rect(x+4,y-18,w-8,30,'#a4b58f',6)}
    {line(`M${x+11} ${y-10}q${w*.35} -2 ${w-22} 0`,'#cbd5b5',1)}
    {rect(x+10,y+4,w-20,front-y-8,'#c0cbaa',5)}
    {sectional?<>
      {line(`M${x+w*.34} ${y-16}v${front-y+10}m${w*.3} ${-(front-y+10)}v${front-y+10}`,'#879b75',1)}
      {rect(-x-43,y+3,33,bottom-y-5,'#b4c39d',4)}
      {rect(-x-44,bottom-12,34,10,'#91a27f',3)}
      <path d={`M${x+17} ${y+8}l16-2 2 14-17 2Z`} fill="#e9d9b3"/>
      <path d={`M${x+w*.46} ${y+7}l17 2-3 14-16-2Z`} fill="#d1b295"/>
    </>:<>
      {rect(x+10,front-12,w-20,13,'#adbd96',3)}
      {line(`M${x+14} ${front-8}h${w-28}`,'#d8dfc1',.9)}
      {line(`M${x+10} ${y+6}h${w-20}`,'#899d78',1)}
    </>}
    {rect(x+1,y+2,9,front-y+1,'#a0b28a',4)}
    {rect(-x-10,y+2,9,sectional?bottom-y-4:front-y+1,'#a0b28a',4)}
    {line(`M${x+4} ${y+8}v${front-y-13}`,'#d0d9bb',.8)}
  </>;
}

export function furnitureIllustration(type,w,h){
  const x=-w/2,y=-h/2,bottom=h/2;
  switch(type){
    case 'coffeeTable':case 'sideTable':case 'entryTable':case 'diningTable':case 'bar':return tableArt(type,w,h);
    case 'diningChair':case 'barStool':return diningSeat(type,w,h);
    case 'tvStand':case 'wardrobe':case 'dresser':case 'pantry':case 'upperCabinet':case 'bathroomCabinet':case 'bookcase':return caseArt(type,w,h);
    case 'ottoman':case 'sectional':case 'recliner':return upholstered(type,w,h);
    case 'bench':return <>
      {legs([x+7,-x-7],bottom-16,bottom+2)}
      {legs([x+12,-x-12],y+4,bottom-3)}
      {rect(x+3,bottom-18,w-6,8,dark,1,{className:'sprite-front-face'})}
      {rect(x,y-5,w,h-13,light,2)}
      {[0,1,2].map(i=>line(`M${x+4} ${y+i*(h-13)/3}h${w-8}`,'#b09269',.9))}
      {line(`M${x+7} ${bottom-6}h${w-14}`,'#af8c64',2)}
    </>;
    case 'television':return <>
      <path d={`M-5 ${bottom-17}v12l-13 4h36l-13-4v-12Z`} fill="#7a8879" className="sprite-front-face"/>
      {rect(x,y-30,w,h+12,'#52604f',3)}
      {rect(x+3,y-27,w-6,h+5,'#8d9f94',1,{stroke:'#aebcad',strokeWidth:.8})}
      <path d={`M${x+5} ${y-25}h${w-10}v${h+1}Z`} fill="#b1c4b5" stroke="none" opacity=".34"/>
      {line(`M${x+9} ${y-22}h${w*.4}`,'#e1e9da',1)}
      <circle cx="0" cy={bottom-21} r=".8" fill="#d3dfba" stroke="none"/>
    </>;
    case 'kitchenIsland':return <>
      {rect(x+5,y+1,w-10,h-3,dark,2,{className:'sprite-front-face'})}
      {[0,1,2].map(i=>{const dw=(w-18)/3,dx=x+7+i*(dw+2);return <g key={i}>{rect(dx,y+8,dw,h-13,'#b9c3a4',1,{stroke:'#879977',strokeWidth:1})}{rect(dx+3,y+12,dw-6,h-21,'none',0,{stroke:'#d5ddbf',strokeWidth:.9})}{handle(dx+dw/2-4,y+10)}</g>;})}
      {rect(x,y-17,w,24,'#eee4cb',3)}
      {line(`M${x+4} ${y-13}h${w-8}`,'#fff7e1',1.2)}
      {grain(x+15,y-5,25)}
      {rect(-x-35,y-12,26,13,light,3,{strokeWidth:1})}
      {line(`M${-x-31} ${y-8}l13 5`,'#b39166',.7)}
    </>;
    case 'microwave':return <>
      {legs([x+6,-x-6],bottom-8,bottom)}
      {rect(x,y-6,w,h-1,'#9eac9c',2,{className:'sprite-front-face'})}
      {rect(x,y-10,w,8,'#dce0cf',2)}
      {rect(x+4,y-1,w-17,h-9,'#64796f',2)}
      {rect(x+7,y+2,w-23,h-15,'#8fa99a',1,{strokeWidth:.6})}
      {line(`M${x+10} ${y+5}l${w-30} -2`,'#c3d7c5',.9)}
      {line(`M${-x-12} ${y+1}v${h-13}`,'#e8e8d7',1.9)}
      {rect(-x-9,y,5,3,'#677d68',.5,{strokeWidth:.5})}
      <circle cx={-x-6.5} cy={bottom-10} r="2" fill="#d9dfc8" strokeWidth=".7"/>
    </>;
    case 'dishwasher':return <>
      {rect(x,y-17,w,h+16,'#a8b8a8',2,{className:'sprite-front-face'})}
      {rect(x,y-20,w,10,'#d8dfce',2)}
      {rect(x+4,y-6,w-8,h-1,'#c4d0bd',2,{stroke:'#8b9e88',strokeWidth:1})}
      {line(`M${x+7} ${y-2}h${w-14}`,'#f0ebd5',2)}
      {rect(x+6,y-16,11,3,'#768d7c',.6)}
      {[0,1,2].map(i=><circle key={i} cx={-x-6-i*4} cy={y-14} r=".9" fill="#82947c" stroke="none"/>)}
      {line(`M${x+3} ${bottom-4}h${w-6}`,'#809379',2)}
    </>;
    case 'washer':case 'dryer':return <>
      {rect(x,y-17,w,h+16,'#afbfad',2,{className:'sprite-front-face'})}
      {rect(x,y-20,w,11,'#d9dfce',2)}
      {rect(x+4,y-15,12,4,'#eee8d1',.7)}
      <circle cx={-x-8} cy={y-13} r="3" fill="#ebead8"/>
      <circle cx={-x-8} cy={y-13} r=".8" fill="#8ca183" stroke="none"/>
      <circle cy="2" r={w*.34} fill="#e4e8d8" stroke="#8b9f89"/>
      <circle cy="2" r={w*.26} fill={type==='washer'?'#8caaa0':'#b4c0aa'} strokeWidth="1"/>
      {type==='washer'?<path d={`M${-w*.21} 3q5-4 10 0t${w*.21} 0v5q-10 10-${w*.42} 0Z`} fill="#bdcfc1" stroke="none"/>:<>{line('M-7-2q7-5 14 0M-6 4q6-5 12 0','#e5e7cf',1.1)}</>}
      {line(`M${w*.24} 0v5`,'#f7efd5',2)}
      {line(`M${x+4} ${bottom-4}h${w-8}`,'#8f9f87',1.5)}
    </>;
    case 'filingCabinet':return <>
      {legs([x+5,-x-5],bottom-5,bottom+1)}
      {rect(x,y-24,w,h+20,'#9eafa0',2,{className:'sprite-front-face'})}
      {rect(x,y-28,w,8,'#c6d0bd',1)}
      {[0,1,2].map(i=><g key={i}>{rect(x+3,y-18+i*(h+13)/3,w-6,(h+13)/3-2,'#b5c4b1',1,{stroke:'#82947f',strokeWidth:.9})}{handle(-5,y-14+i*(h+13)/3,10)}{rect(-4,y-9+i*(h+13)/3,8,3,'#eee6c9',.4,{strokeWidth:.5})}</g>)}
    </>;
    case 'printer':return <>
      {rect(x+5,y-19,w-10,18,'#879888',2)}
      {rect(x+9,y-23,w-18,22,'#f5edda',.6,{stroke:'#b6b99e',strokeWidth:.8})}
      {line(`M${x+13} ${y-16}h${w-26}m-${w-26} 4h${w-30}`,'#c2c7b0',.8)}
      {rect(x,y-4,w,h+1,'#b6c6b1',3,{className:'sprite-front-face'})}
      {rect(x,y-7,w,12,'#d3dcc8',3)}
      {rect(x+4,y-3,w-14,5,'#eff0dd',1,{strokeWidth:.7})}
      <circle cx={-x-6} cy={y-1} r="1.5" fill="#7f9a7b"/>
      {rect(x+6,bottom-11,w-12,7,'#627766',1)}
      {rect(x+9,bottom-9,w-18,10,'#eee8d3',1,{stroke:'#b9bca2',strokeWidth:.7})}
    </>;
    case 'desk':case 'vanity':return <>
      {legs([x+6,-x-6],y+5,bottom+1)}
      {type==='desk'?<>
        {rect(-x-28,y+6,23,h-9,dark,1,{className:'sprite-front-face'})}
        {[0,1].map(i=><g key={i}>{drawer(-x-26,y+8+i*(h-15)/2,19,(h-15)/2-1)}</g>)}
      </>:<>
        {rect(x+4,y+5,w-8,10,dark,1,{className:'sprite-front-face'})}
        {drawer(x+6,y+6,w-12,8)}
      </>}
      {rect(x,y-7,w,18,light,2)}
      {line(`M${x+4} ${y-4}h${w-8}`,'#efddb7',1)}
      {type==='desk'?<>
        {rect(x+11,y-10,27,18,'#647865',2)}
        {rect(x+14,y-7,21,12,'#9fb7a7',1,{strokeWidth:.7})}
        {rect(x+9,y+8,31,3,'#a2b49b',1,{strokeWidth:.7})}
        {line(`M${x+14} ${y+9}h19`,'#dfe4cd',.7)}
        {rect(-x-22,y-2,12,8,'#ede4cb',.6,{transform:`rotate(5 ${-x-16} ${y+2})`,strokeWidth:.7})}
      </>:<>
        {line(`M-17 ${y-4}V${y-18}m34 0v14`,'#a38660',3)}
        {rect(-22,y-40,44,34,wood,12)}
        {rect(-18,y-36,36,26,'#c8dfd6',9,{stroke:'#93aa98',strokeWidth:.9})}
        {line(`M-11 ${y-17}l17-15m-9 18 14-15`,'#f4f8e9',1.2)}
        <ellipse cx={x+9} cy={y+3} rx="3" ry="2" fill="#c2aa8a"/>
      </>}
    </>;
    case 'officeChair':return <>
      {line(`M0 ${bottom-18}v13m0-2-11 6m11-6 11 6m-11-6 0-7`,'#7b8c74',3)}
      {[-11,0,11].map((cx,i)=><ellipse key={i} cx={cx} cy={bottom-1} rx="2.7" ry="1.8" fill="#6b7b63" strokeWidth=".8"/>)}
      {line(`M0 ${y-3}v${h-12}`,'#8d9c80',4)}
      {rect(x+4,y-21,w-8,29,'#9daf90',7)}
      {rect(x+7,y-18,w-14,20,'#b9c8a6',4,{stroke:'#829774',strokeWidth:.8})}
      {rect(x+2,1,w-4,10,'#849c77',5,{className:'sprite-front-face'})}
      {rect(x+1,-5,w-2,12,'#b8c8a6',5)}
      {line(`M${x+1} -2v12m${w-2}-12v12`,'#7a8e6c',2)}
      {line(`M${x-1} -2h7m${w-12} 0h7`,'#a4b58f',3)}
    </>;
    case 'toilet':return <>
      {rect(-9,-27,18,24,'#d8e1d2',2)}
      <path className="sprite-front-face" d={`M-10 1v${bottom-4}q10 6 20 0V1Z`} fill="#c5d2c4"/>
      <path d="M-15-5v13q15 15 30 0V-5Z" fill="#d8e1d2"/>
      <ellipse cy="-4" rx="15" ry="15" fill="#f0eee0"/>
      <ellipse cy="-4" rx="10" ry="10" fill="#a4bfb1" stroke="#a1b6a3" strokeWidth=".8"/>
      <ellipse cy="-3" rx="7" ry="7" fill="#d0ddd0" stroke="none"/>
      {rect(x+3,y-15,w-6,15,'#d4dece',3)}
      {rect(x+2,y-18,w-4,7,'#efefdf',2)}
      {rect(5,y-15,6,2,'#9baf98',.7,{strokeWidth:.5})}
      {line('M-10 5q10 8 20 0','#f6f3e4',1.2)}
    </>;
    case 'sink':return <>
      {rect(x+4,y+6,w-8,h-7,wood,2,{className:'sprite-front-face'})}
      {rect(x+7,y+9,w-14,h-14,'#cdb38a',1,{stroke:'#9c845d',strokeWidth:.8})}
      {line(`M0 ${y+10}v${h-15}`,'#b09268',.9)}
      {handle(-5,y+13,10)}
      {rect(x,y-9,w,18,'#f0edda',5)}
      <ellipse cy={y+1} rx={w*.31} ry="5.7" fill="#bfd3c6" stroke="#9db5a2" strokeWidth=".9"/>
      <ellipse cy={y+2} rx="1.2" ry=".9" fill="#8da48e" stroke="none"/>
      {line(`M0 ${y-1}v-11q0-5 5-5t5 4`,'#7d9988',2.5)}
      {line(`M-8 ${y-4}v-3m16 3v-3`,'#a8ba9f',2)}
    </>;
    case 'bathtub':return <>
      {legs([x+19,-x-19],bottom-16,bottom+1)}
      <path className="sprite-front-face" d={`M${x} ${y+4}v17q0 16 16 16h${w-32}q16 0 16-16V${y+4}Z`} fill="#c3d2c1"/>
      {rect(x,y-8,w,h-10,'#eeeedc',16)}
      {rect(x+7,y-3,w-14,h-20,'#a7c5b7',11,{stroke:'#a4b9a1',strokeWidth:.9})}
      {line(`M${x+14} ${y+5}q${w*.3} -4 ${w-29} 0`,'#d8e5d5',1.3)}
      {line(`M${-x-18} ${y+1}v-10q0-5-5-5h-4`,'#809c89',2.5)}
      <ellipse cx={x+17} cy={y+7} rx="1.7" ry="1" fill="#7f9b84" stroke="none"/>
    </>;
    case 'shower':return <>
      {rect(x,y-2,w,h+1,'#bacdbb',3,{className:'sprite-front-face'})}
      {rect(x,y-5,w,h-2,'#e4e8d7',4)}
      {rect(x+5,y,w-10,h-12,'#d0dfd2',3,{stroke:'#a3bba7',strokeWidth:.8})}
      {[0,1].map(i=>line(`M${x+6} ${y+14+i*14}h${w-12}m-${w*.68} -14v${h-14}`,'#b4c9b7',.6))}
      <ellipse cx="0" cy={bottom-14} rx="3" ry="2" fill="#9ab59e" strokeWidth=".8"/>
      <path d={`M${x+2} ${y+3}V${y-28}h${w-4}v${h+16}`} fill="#cae0d2" fillOpacity=".25" stroke="#8eac95" strokeWidth="1.7"/>
      {line(`M${x+3} ${y-27}h${w-6}`,'#e8f1df',.9)}
      {line(`M${-x-9} ${y-25}v${h+10}`,'#9cb9a0',1)}
      {line(`M${x+12} ${y-1}v-18q0-5 6-5h8`,'#809d86',2)}
      <ellipse cx={x+25} cy={y-23} rx="6" ry="2.5" fill="#b4c9ae"/>
      {line(`M${-x-15} ${y+2}v7`,'#809b80',2)}
    </>;
    case 'towelRack':return <>
      {[-1,1].map(side=><g key={side}><ellipse cx={side*(w/2-3)} cy={y-9} rx="2.5" ry="3.5" fill="#b5b993"/>{line(`M${side*(w/2-3)} ${y-9}v6`,'#919d79',2)}</g>)}
      {line(`M${x+2} ${y-4}h${w-4}`,'#94a07c',3)}
      {rect(-11,y-5,22,25,'#dce3ca',2,{className:'sprite-front-face',stroke:'#9eaf8e',strokeWidth:1})}
      {line(`M-7 ${y-2}v17m4-17v18m4-18v17`,'#eff0d9',.7)}
      {line(`M-9 ${y+16}H9`,'#afbf9f',1)}
      {line(`M-11 ${y-5}H11`,'#edf0d9',1.3)}
    </>;
    case 'coatRack':return <>
      {line(`M0 ${bottom-3}l-12 4m12-4 12 4m-12-4v-10`,'#937651',3.2)}
      {line(`M0 ${bottom-4}V${y-34}`,'#a3865f',4)}
      {line(`M0 ${y-14}l-11-7v-5m11 5 11-7v-4M0 ${y-4}l-10-5m10 0 10-6`,'#a3865f',2.8)}
      <circle cy={y-34} r="3" fill={light}/>
      <path className="sprite-front-face" d={`M-9 ${y-14}l-7 4-2 10 5 1 1-6-1 22h15L1 ${y-2}l4 6 4-3-8-13Z`} fill="#a4b59a" stroke="#7d9175" strokeWidth="1"/>
      {line(`M-5 ${y-10}v24`,'#d2ddbd',.8)}
    </>;
    case 'shoeRack':return <>
      {legs([x+4,-x-4],y-13,bottom+2)}
      {[y-4,bottom-6].map((sy,row)=><g key={row}>
        {rect(x+2,sy,w-4,5,dark,1,{className:'sprite-front-face'})}
        {rect(x+2,sy-7,w-4,8,light,1)}
        {[0,1,2].map(i=><g key={i} transform={`translate(${x+12+i*(w-16)/3} ${sy-7})`}><path d="M-5-3v4q6 3 12 0V-2L2-4V-8H-5Z" fill={['#a7b59c','#c6ae8b','#b0b5a0'][(i+row)%3]} strokeWidth=".8"/>{line('M-4 0H6','#eee0bc',.6)}</g>)}
      </g>)}
      {line(`M${x+3} ${y-13}h${w-6}`,'#b5986b',2)}
    </>;
    case 'fireplace':return <>
      {rect(x+4,y-24,w-8,h+22,'#b1b39b',2,{className:'sprite-front-face'})}
      {rect(x+10,y-19,w-20,h+17,'#d8d7be',2)}
      {line(`M${x+12} ${y-10}h${w-24}M${x+12} ${y+1}h${w-24}M${x+20} ${y-18}v8m22 0v11m22-19v8`,'#bfc1a7',.8)}
      <path d={`M${x+20} ${bottom-2}V${y+2}q${w/2-20} -22 ${w-40} 0v${bottom-y-4}Z`} fill="#626b54"/>
      {line(`M-14 ${bottom-8}l27-4m-23-1 22 7`,'#aa8154',3.5)}
      <path d={`M-11 ${bottom-10}q-2-10 6-16-1 8 5 5 7-11 5-15 15 15 6 26Z`} fill="#dba563" stroke="#b58c55" strokeWidth=".8"/>
      <path d={`M-4 ${bottom-10}q-3-8 4-12 0 6 5 5 3 5-1 7Z`} fill="#efcc82" stroke="none"/>
      {rect(x,y-31,w,9,light,2)}
      {rect(x-2,bottom-2,w+4,5,'#c4bea0',1)}
    </>;
    case 'hamper':case 'trashBin':return <>
      <path className="sprite-front-face" d={`M${x+2} ${y-5}l3 ${h-2}q${w/2-5} 6 ${w-10} 0l3 ${2-h}Z`} fill={type==='hamper'?'#c7b28b':'#a9b69c'}/>
      {type==='hamper'?<>
        {Array.from({length:5},(_,i)=>line(`M${x+5} ${y+3+i*6}h${w-10}`,'#a69570',.7))}
        {Array.from({length:4},(_,i)=>line(`M${x+7+i*6} ${y}l1 ${h-5}`,'#e7d8b7',.7))}
      </>:<>
        {line(`M${x+6} ${y+1}l2 ${h-9}m6-${h-9}v${h-7}m7-${h-7}l-1 ${h-8}`,'#cad4b9',1.2)}
        {rect(-5,bottom-5,10,3,'#7d9072',.8)}
      </>}
      <ellipse cy={y-5} rx={w/2-1} ry="5.7" fill={type==='hamper'?'#dfccaa':'#c5cfb5'}/>
      {line(`M-5 ${y-8}v-3H5v3`,'#8a906e',1.6)}
      {line(`M${x+5} ${y-4}q${w/2-5} 4 ${w-10} 0`,'#eee5c8',.8)}
    </>;
    case 'ironingBoard':return <>
      {line(`M${x+16} -4l${w-27} ${bottom+6}m-${w-26} 0 ${w-27}-${bottom+6}`,'#8e9e7c',3)}
      {line(`M${x+11} ${bottom+2}h15m${w-37} 0h15`,'#829573',2.5)}
      <path className="sprite-front-face" d={`M${x+2}-6q-4-7 6-10h${w-23}q9 0 15 9-5 5-15 5H${x+8}Z`} fill="#9eaf8a"/>
      <path d={`M${x+2}-9q-4-7 6-10h${w-23}q9 0 15 9-5 5-15 5H${x+8}Z`} fill="#c4d0a7"/>
      {line(`M${x+8} -15h${w-28}`,'#e8e9ca',1)}
      <path d={`M${x+10}-11l4-7h8l4 7Z`} fill="#e7dec2" strokeWidth=".9"/>
      {line(`M${x+16}-18v-3h6v5`,'#a2ae8e',1.5)}
    </>;
    case 'coffeeCart':return <>
      {legs([x+5,-x-5],y-10,bottom-1)}
      {[-1,1].map(side=><circle key={side} cx={side*(w/2-5)} cy={bottom+1} r="3" fill="#7d8e71" strokeWidth="1"/>)}
      {rect(x+3,bottom-10,w-6,5,dark,1,{className:'sprite-front-face'})}
      {rect(x+3,bottom-13,w-6,5,light,1)}
      {rect(x,y-4,w,5,dark,1)}
      {rect(x,y-11,w,8,light,2)}
      {rect(x+6,y-24,18,16,'#82977c',2)}
      {rect(x+9,y-21,12,4,'#c5d0af',.8)}
      {line(`M${x+13} ${y-16}v5`,'#586f52',2)}
      {mug(-x-12,y-7)}
      {rect(-8,bottom-20,16,8,'#b2bea0',1,{strokeWidth:.8})}
      {line(`M${x+3} ${y-9}v-9h6`,'#a4855d',2.5)}
    </>;
    case 'crib':return <>
      {legs([x+3,-x-3],y-8,bottom+2)}
      {rect(x,y-8,w,8,wood,2)}
      {rect(x+3,y+1,w-6,h-10,light,3,{className:'sprite-front-face'})}
      {rect(x+6,y+3,w-12,h-15,'#eee8d1',4)}
      {rect(x+9,y+5,18,10,'#f7f0db',3,{strokeWidth:.7})}
      <path d={`M${x+6} ${y+18}q${w*.3} -3 ${w-12} 0v${h-30}H${x+6}Z`} fill="#b4c3a0" strokeWidth=".9"/>
      {Array.from({length:7},(_,i)=>line(`M${x+4+i*(w-8)/6} ${y-6}V${bottom-2}`,'#ae9069',1.9))}
      {rect(x,bottom-5,w,5,wood,1)}
      {rect(x,y-9,w,5,light,1)}
      {line(`M${x+3} ${y-7}h${w-6}`,'#eddbb6',.8)}
    </>;
    case 'bunkBed':return <>
      {legs([x+3,-x-3],y-34,bottom+2)}
      {rect(x+3,y+24,w-6,h-30,wood,2,{className:'sprite-front-face'})}
      {rect(x+6,y+27,w-12,h-37,'#eee5ce',4)}
      {rect(x+9,y+30,w-18,11,'#faf1d9',3,{strokeWidth:.8})}
      {rect(x+6,y+45,w-12,h-55,'#b5c39f',2)}
      {rect(x,y-32,w,10,wood,2)}
      {rect(x+4,y-29,w-8,h*.58,'#eee5cf',3)}
      {rect(x+8,y-26,w-16,13,'#faf3df',3,{strokeWidth:.8})}
      {rect(x+4,y-9,w-8,h*.58-20,'#b8c8a3',2)}
      {rect(x,y-32+h*.58,w,5,dark,1)}
      {line(`M${x+2} ${y-38}v${h*.58+11}m${w-4} 0V${y-38}`,'#ac8c63',3)}
      {line(`M${x+2} ${y-38}h${w-4}M${x+2} ${y-30}h${w-4}`,'#c7a77a',2.4)}
      {line(`M${-x-17} ${y-26}v${h+27}m12-${h+27}v${h+27}`,'#a3845c',3)}
      {[0,1,2,3,4,5].map(i=>line(`M${-x-17} ${y-20+i*(h+13)/5}h12`,'#d6b88a',2.3))}
    </>;
    default:return null;
  }
}
