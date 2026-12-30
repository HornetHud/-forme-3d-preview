'use strict';
// Категория, название, стандартные размеры (см), демонстрационная цена сборки.
const catalog = {
 dining:['table','Обеденный стол',140,76,85,1500],
 round:['table','Круглый стол',105,75,105,1700],
 coffee:['table','Журнальный столик',100,44,55,1200],
 desk:['table','Письменный стол с тумбой',140,76,65,2400],
 vanity:['table','Туалетный столик с зеркалом',100,145,45,2800],
 console:['table','Консоль',105,82,32,1400],
 bar:['table','Барный стол',130,105,55,1700],
 trestle:['table','Стол на козлах',160,76,80,1900],
 straight:['kitchen','Прямая кухня',240,220,60,8500],
 island:['kitchen','Кухонный остров',150,90,90,4300],
 low:['kitchen','Напольный ряд',180,90,60,5200],
 pantry:['kitchen','Кухонный пенал',60,215,60,3100],
 double:['wardrobe','Двухдверный шкаф',100,210,55,3200],
 triple:['wardrobe','Трёхдверный шкаф',150,220,60,4300],
 sliding:['wardrobe','Шкаф-купе',200,230,65,5500],
 hall:['wardrobe','Прихожая с вешалкой',140,205,45,3700],
 open:['wardrobe','Открытая гардеробная',180,220,55,3900],
 dresser:['cabinet','Комод',90,95,45,1800],
 night:['cabinet','Прикроватная тумба',45,52,40,950],
 media:['cabinet','ТВ-тумба',165,50,42,1900],
 buffet:['cabinet','Буфет',120,180,48,3500],
 shoe:['cabinet','Обувница',85,105,32,1700],
 sideboard:['cabinet','Сервант на ножках',155,82,45,2300],
 book:['shelf','Книжный стеллаж',85,190,32,1800],
 cubes:['shelf','Стеллаж из кубов',145,145,35,2400],
 step:['shelf','Ступенчатый стеллаж',150,150,38,2600],
 wall:['shelf','Навесные полки',95,65,25,1300],
 rack:['shelf','Этажерка',75,105,35,1400],
 single:['bed','Односпальная кровать',90,89,200,2200],
 queen:['bed','Двуспальная кровать',160,105,200,3200],
 bunk:['bed','Двухъярусная кровать',98,178,200,4700],
 loft:['bed','Кровать-чердак со столом',95,190,200,5200],
 storage:['bed','Кровать с ящиками',140,96,200,3900],
 couch:['sofa','Двухместный диван',175,88,92,2500],
 three:['sofa','Трёхместный диван',225,90,95,3200],
 corner:['sofa','Угловой диван',255,92,165,4200],
 arm:['sofa','Кресло',90,94,88,1600],
 pouf:['sofa','Пуф',55,43,55,850],
 chair:['other','Стул со спинкой',46,87,48,800],
 stool:['other','Табурет',40,45,40,650],
 high:['other','Барный табурет',42,77,42,950],
 bench:['other','Скамья',125,46,42,1200],
 banquette:['other','Банкетка',105,49,42,1400],
 custom:['other','Другая мебель',100,100,50,2500]
};

const timber = {
 'Без текстуры':['#9eada4',0,0], 'Дуб':['#c69c70',19,6], 'Орех':['#896048',29,5],
 'Сосна':['#e6bd8b',24,3], 'Ясень':['#d7c3a5',17,8], 'Берёза':['#ead8bd',10,4],
 'Венге':['#51413a',25,10], 'Бук':['#d8a583',12,9], 'Вишня':['#a75e47',18,7],
 'Клён':['#e6c6a0',11,5], 'Тик':['#ae7646',30,8], 'Махагон':['#793d32',19,11]
};
const prints=['Без рисунка','Сердечки','Горошек','Ромбики','Шахматы','Полосы','Поперечные полосы','Диагональ','Ёлочка','Сетка','Кольца','Волны','Цветы','Звёзды','Крестики','Плюсы','Шевроны','Клетка','Конфетти','Лепестки','Треугольники','Арки'];
// Нормализованные координаты. Y направлен вверх, Z — к зрителю.
function furniture(id,parts) {
 const shapes=[], group=catalog[id][0];
 const box=(x,y,z,w,h,d,m=0,round=false)=>shapes.push({x,y,z,w,h,d,m,round});
 const legs=(h,s=.058,r=.43,q=.4)=>{for(const x of [-r,r])for(const z of [-q,q])box(x,0,z,s,h,s*1.35,0)};
 function doors(x,y,z,w,h,d,n=2,slide=false){
  box(x,y,z-.018,w,h,d-.036);
  for(let i=0;i<n;i++){
   const a=x-w/2+w*(i+.5)/n,b=z+d/2-(slide&&i%2?.032:.014);
   box(a,y+.005,b,w/n-.007,h-.01,.032,1);
   box(a+(i%2?-1:1)*w/n*.38,y+h*.4,b+.024,.012,h*.2,.018,2);
  }
 }
 function drawers(x,y,z,w,h,d,n){
  box(x,y,z-.02,w,h,d-.04);
  for(let i=0;i<n;i++){
   box(x,y+i*h/n+.006,z+d/2-.022,w-.012,h/n-.012,.04,1);
   box(x,y+(i+.46)*h/n,z+d/2+.008,w*.25,.016,.026,2);
  }
 }
 function shelves(x,y,w,h,cols,rows,depth=1,z=0){
  for(let i=0;i<=cols;i++)box(x+(w-.022)*(i/cols-.5),y,z,.022,h,depth);
  for(let j=0;j<=rows;j++)box(x,y+(h-.018)*j/rows,z,w,.018,depth,1);
 }
 if(group==='table'||group==='other'){
  const h=({vanity:.5,chair:.5,banquette:.8})[id]||.93;
  if(id==='custom')box(0,0,0,1,1,1,1);
  else {
   const circle=['round','high','stool'].includes(id);
   box(0,h,0,1,id==='vanity'||id==='chair'?.055:1-h,1,1,circle);
   if(id==='round'){
    box(0,0,0,.58,.06,.58,0,true);box(0,.06,0,.16,.87,.16,0,true);
   }else if(id==='trestle'){
    for(const x of [-.36,.36]){
     box(x,0,0,.085,.93,.8);box(x,.15,0,.18,.06,.9);
    }box(0,.28,0,.72,.055,.08);
   }else legs(h,group==='other'?.08:.047,.415,circle?.23:.39);
   if(id==='coffee')box(0,.22,0,.88,.06,.83);
   if(id==='bar'||id==='high'||id==='bench')box(0,.24,.39,.84,.05,.06);
   if(id==='desk')drawers(.32,.04,0,.32,.89,.97,3);
   if(id==='console'||id==='vanity')drawers(0,h-.14,0,.91,.14,.95,1);
   if(id==='vanity'){box(0,.55,-.43,.67,.45,.07);box(0,.58,-.38,.6,.4,.04,4)}
   if(id==='chair'){
    for(const x of [-.415,.415])box(x,.5,-.4,.08,.5,.09);
    box(0,.78,-.4,.9,.22,.07,1);
   }
  }
 }else if(group==='kitchen'){
  const plan=parts||Array.from({length:id==='pantry'?1:id==='island'?2:4},()=>({width:1,type:id==='pantry'?'tall':'base'}));
  const sum=plan.reduce((s,p)=>s+p.width,0);let a=-.5;
  plan.forEach(({width,type},i)=>{
   const w=width/sum,x=a+w/2;a+=w;
   const h=!parts&&['low','island'].includes(id)?.95:.39;
   if(type==='tall')doors(x,0,0,w,1,1,1);
   else if(type!=='upper'){
    box(x,0,-.035,w,.05,.86,2);
    if(i===1||id==='island')drawers(x,.05,0,w,h-.05,.96,3);
    else doors(x,.05,0,w,h-.05,.96,type==='corner'?2:1);
    box(x,h,0,w,h>.5?.05:.022,1,1);
   }
   if(type==='upper'||(!parts&&id==='straight'))doors(x,.635,-.2,w,.365,.6,1);
  });
 }else if(group==='wardrobe'){
  if(id==='open'||id==='hall'){
   if(id==='open')shelves(-.29,0,.42,1,2,5);else doors(-.29,0,0,.42,1,1,1);
   shelves(.21,0,.58,1,1,1);drawers(.21,.02,0,.54,.24,.98,2);
   box(.21,.815,0,.55,.014,.035,2);box(.21,.87,0,.55,.018,1,1);
  }else doors(0,0,0,1,1,1,id==='double'||id==='sliding'?2:3,id==='sliding');
 }else if(group==='cabinet'){
  legs(.16,.045);
  if(id==='buffet'){doors(0,.09,0,1,.36,1,3);shelves(0,.45,1,.55,2,3,.72,-.14)}
  else if(id==='media'){for(const x of [-.35,.35])doors(x,.16,0,.3,.84,1,1);shelves(0,.16,.4,.84,1,2)}
  else if(id==='sideboard')doors(0,.16,0,1,.84,1,3);
  else drawers(0,.1,0,1,.9,1,id==='night'?2:id==='shoe'?3:4);
 }else if(group==='shelf'){
  if(id==='step')for(let i=0;i<4;i++)shelves(i*.25-.375,0,.25,1-i*.25,1,4-i);
  else if(id==='wall'||id==='rack'){
   if(id==='rack')legs(1,.035,.47,.42);
   for(let i=0;i<=(id==='wall'?2:3);i++)box(0,.96*i/(id==='wall'?2:3),0,1,.04,1,1);
  }else shelves(0,0,1,1,id==='book'?1:4,id==='book'?5:4);
 }else if(group==='bed'){
  const tall=['bunk','loft'].includes(id);
  if(tall){
   legs(1,.055,.47,.47);
   for(const x of [-.48,.48])box(x,.95,0,.04,.05,.95);
   for(const z of [.19,.4])box(.5,0,z,.045,.95,.026);
   for(let k=1;k<=6;k++)box(.51,k*.135,.295,.042,.022,.21,2);
   if(id==='loft')box(0,.39,-.31,1,.028,.37,1);
  }else {legs(.22);box(0,0,-.475,1,1,.05,1)}
  for(const y of id==='loft'?[.75]:tall?[.12,.75]:[.21]){
   const h=tall?.07:.15;
   box(0,y,0,1,h,.95);box(0,y+h,0,.96,h,.94,3);
   box(0,y+2*h,.13,.98,h*.28,.69,1);
   const count=id==='single'||tall?1:2;
   for(let i=0;i<count;i++)box((i+.5)/count-.5,y+2*h,-.32,.81/count,h*.52,.17,3);
  }
  if(id==='storage')drawers(0,.015,0,1,.195,1,1);
 }else{
  if(id==="corner"){for(const x of [-.43,.43])for(const z of [-.44,0])box(x,0,z,.05,.15,.07);for(const x of [.18,.36])box(x,0,.43,.045,.15,.05)}else legs(.15);
  if(id==='pouf'){box(0,.13,0,1,.56,1);box(0,.69,0,1,.31,1,1)}
  else{
   const n=id==='arm'?1:id==='couch'?2:3,d=id==='corner'?.56:1;
   box(0,.14,(d-1)/2,1,.22,d);
   for(let i=0;i<n;i++){
    const x=(i+.5)*.8/n-.4,deep=id==='corner'&&i===n-1;
    if(deep)box(x,.14,.26,.8/n,.22,.48);
    box(x,.36,deep?.105:d*.6-.5,.8/n-.009,.19,deep?.79:d*.79,1);
    box(x,.36,-.4,.8/n-.009,.64,.2,1);
   }
   for(const x of [-.45,.45])box(x,.34,(d-1)/2,.1,.38,d);
  }
 }
 return shapes;
}

// Текстура строится в координатах поверхности, отдельно от камеры.
function motif(k,u,v){
 const x=u-Math.floor(u)-.5,y=v-Math.floor(v)-.5,a=Math.abs(x),b=Math.abs(y),r=x*x+y*y;
 switch(k){
 case 1:{const X=x*3.35,Y=-y*3.35+.14;return (X*X+Y*Y-1)**3<X*X*Y**3}
 case 2:return r<.052;
 case 3:return a+b<.34;
 case 4:return x*y>0;
 case 5:return a<.16;
 case 6:return b<.16;
 case 7:return Math.abs(x+y)<.13||Math.abs(x+y)>.87;
 case 8:return (Math.floor((y+a)*5)&1)===1;
 case 9:return a<.035||b<.035;
 case 10:return r>.07&&r<.13;
 case 11:return Math.abs(y-.2*Math.sin(x*6.283))<.055;
 case 12:return r<.08+.063*Math.cos(6*Math.atan2(x,y));
 case 13:return Math.sqrt(r)<.245+.116*Math.cos(5*Math.atan2(x,-y));
 case 14:return Math.abs(a-b)<.05&&a<.32;
 case 15:return Math.min(a,b)<.06&&Math.max(a,b)<.3;
 case 16:return Math.abs(y-a+.25)<.09;
 case 17:return a<.08||b<.08||Math.abs(a-.21)<.024||Math.abs(b-.21)<.024;
 case 18:return (x+.18)**2+(y-.2)**2<.009||(x-.23)**2+(y+.2)**2<.015||a<.05&&b<.16;
 case 19:return (x+.18)**2+(y+.18)**2<.19&&(x-.18)**2+(y-.18)**2<.19;
 case 20:return a<(y+.4)*.5&&y<.32;
 case 21:return y<0?r>.095&&r<.16:a>.31&&a<.4;
 default:return false;
 }
}
function renderScene(ctx,W,H,shapes,size,yaw,pitch,zoom,look){
 const [w,h,d]=size,sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
 const scale=zoom*Math.min(W*.82/(w*Math.abs(cy)+d*Math.abs(sy)),H*.75/(h*cp+(w*Math.abs(sy)+d*Math.abs(cy))*Math.abs(sp)));
 const frame=ctx.createImageData(W,H),pix=frame.data,depth=new Float32Array(W*H).fill(-Infinity);
 const colors=[look.body,look.face,look.hardware,'#eee9df','#aabfc3',look.ink].map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)));
 const [,grain,freq]=timber[look.wood],tile=look.tile;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const p=(y*W+x)*4,dx=(x-W/2)/(scale*Math.max(w,d)*.51),dy=(y-H/2-scale*h*cp*.5)/(H*.09);
  const c=241-12*y/H-45*Math.exp(-dx*dx-dy*dy);
  pix[p]=c;pix[p+1]=c+1;pix[p+2]=c-4;pix[p+3]=255;
 }
 function point(x,y,z,u,v){
  x*=w;y=(y-.5)*h;z*=d;
  const t=x*sy+z*cy;
  return [W/2+(x*cy-z*sy)*scale,H/2-(y*cp-t*sp)*scale,t*cp+y*sp,u,v];
 }
 function triangle(A,B,C,m,light,paint){
  const [x,y,z,u,v]=A,bx=B[0]-x,by=B[1]-y,cx=C[0]-x,cy=C[1]-y,det=bx*cy-cx*by;
  if(Math.abs(det)<.01)return;
  const l=Math.max(0,Math.floor(Math.min(x,B[0],C[0]))),r=Math.min(W-1,Math.ceil(Math.max(x,B[0],C[0]))),
   t=Math.max(0,Math.floor(Math.min(y,B[1],C[1]))),b=Math.min(H-1,Math.ceil(Math.max(y,B[1],C[1])));
  for(let j=t;j<=b;j++)for(let i=l;i<=r;i++){
   const k=((i-x)*cy-(j-y)*cx)/det,q=((j-y)*bx-(i-x)*by)/det;
   if(k<-.00001||q<-.00001||k+q>1.00001)continue;
   const a=j*W+i,D=z+k*(B[2]-z)+q*(C[2]-z);
   if(D<depth[a])continue;
   depth[a]=D;
   const U=u+k*(B[3]-u)+q*(C[3]-u),V=v+k*(B[4]-v)+q*(C[4]-v);
   const ink=paint&&look.print&&motif(look.print,U/tile,V/tile);
   const rgb=colors[ink?5:m];
   let tone=0;
   if(!ink&&m===1&&grain){
    const s=V*freq+.55*Math.sin(U*.054+V*.26)+.33*Math.sin(U*.109+V*.51);
    tone=grain*(.32*Math.sin(s)+.19*Math.sin(s*3.81)+.24*Math.sin(s*.32)+.12*Math.sin(U*55+V*97));
   }
   const p=a*4;
   for(let c=0;c<3;c++)pix[p+c]=(rgb[c]+tone)*light;
  }
 }
 for(const o of shapes){
  const {x,y,z,m}=o,X=o.w/2,Z=o.d/2,Y=y+o.h;
  function quad(a,b,c,e,L,paint=false){
   triangle(a,b,c,m,L,paint);triangle(a,c,e,m,L,paint);
  }
  const n=o.round?56:4;
  const ring=o.round?Array.from({length:n},(_,i)=>[Math.cos(i*2*Math.PI/n),Math.sin(i*2*Math.PI/n)]):[[-1,-1],[1,-1],[1,1],[-1,1]];
  const top=(a,b)=>point(x+a*X,sp>=0?Y:y,z+b*Z,(x+a*X)*w,(z+b*Z)*d);
  for(let i=0;i<n;i++){
   const [a,b]=ring[i],[c,e]=ring[(i+1)%n];
   triangle(top(0,0),top(a,b),top(c,e),m,sp>=0?1.08:.62,m===1&&sp>=0);
   const nx=e-b,nz=a-c,len=Math.hypot(nx,nz);
   if(nx*sy+nz*cy<=0)continue;
   const L=.81+.09*nz/len-.115*nx/len;
   const edge=(f,g,j)=>point(x+f*X,j,z+g*Z,nx?(z+g*Z)*d:(x+f*X)*w,-j*h);
   quad(edge(a,b,y),edge(c,e,y),edge(c,e,Y),edge(a,b,Y),L,m===1&&nz>0&&o.h*h>8);
  }
 }
 ctx.putImageData(frame,0,0);
}
