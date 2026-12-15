const $=id=>document.getElementById(id),screenCanvas=$('screen'),ctx=screenCanvas.getContext('2d')
let c=ctx,W,F,Y=236,sky,palm,seed=12,mode='menu',z=0,x=0,v=0,t=0,turn=0,countdown=0,spin=0,spinSide=1,shoulder=0,stage=0,traffic=[],time=0,hit=0,msg=0,record=0,passed=0
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const {sin,cos,abs,min,max,floor}=Math, clamp=(n,a,b)=>min(b,max(a,n))
function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(floor(x),floor(y),Math.ceil(w),Math.ceil(h))}
function poly(col,...p){c.fillStyle=col;c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fill()}
function gradient(y,h,...colors){
 let g=c.createLinearGradient(0,y,0,y+h)
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
}
function layer(w,h){let el=document.createElement('canvas');el.width=w;el.height=h;c=el.getContext('2d');return el}
// The Buenos Aires exit is a longer warm-up stretch before the first fork.
// The starting clock grows by the time that extra road takes at top speed.
const runUp=900,signLead=255,departureTime=34+Math.round((runUp-360)/71)
let first=0,openingSide=0,yaw=0,routes=[],drift=0,skid=false,rev=0,station=0

function makePalm(){
 palm=layer(300,360)
 for(let i=0;i<270;i++){
 let u=i/270,w=7+u*9,px=150+33*sin(u*3.14)
 rect(px-w,90+i,w*2,1,i%12<3?'#481637':'#281337')
 rect(px+w-4,90+i,4,1,'#99304b')
 }
 for(let j=0;j<14;j++){
 let side=j%2?1:-1,a=rand()*1.32-.49,len=65+rand()*93
 let col=['#064731','#006544','#0b9650','#4bb83a','#8cdc32'][j%5]
 for(let i=0;i<len;i++){
 let u=i/len,px=149+side*i*cos(a),py=92+i*sin(a)-sin(u*3.14)*42
 let w=sin(Math.PI*u)*20
 rect(px,py,3,3,col)
 if(i%4===0)poly(col,px,py,px+side*7,py,px+side*(w*.7+5),py+w*(.7+rand()))
 }}
 c=ctx
}
/* Panoramas are ordered by distance. Each stop describes a view, a landmark and roadside details. */
const journeys=[
 ['RN 9','blue','PAMPA HÚMEDA|field|silo|bale oak','VILLA MARÍA|plain|mill|fence cow','CÓRDOBA · LA CAÑADA|hills|arches|oak lamp'],
 ['RP 2','ocean','LAGUNA DE CHASCOMÚS|lagoon|pier|reed willow','DOLORES|field|farm|bale cow','MAR DEL PLATA · LA RAMBLA|ocean|casino|umbrella lamp'],
 ['RN 9','green','NORTE CORDOBÉS|dry|mesa|thorn rock','SANTIAGO DEL ESTERO|plain|rail|palm thorn','CASA HISTÓRICA|jungle|casa|cane flower'],
 ['RN 19','river','SAN FRANCISCO|field|farm|cow oak','SANTA FE · PUENTE COLGANTE|river|suspension|reed lamp','PARANÁ · BARRANCAS|lagoon|bluff|willow flower'],
 ['PAMPA','gold','LAS SIERRAS DE TANDIL|hills|rocks|rock oak','LLANURA PAMPEANA|plain|hay|fence cow','LAGUNA DON TOMÁS|lagoon|pier|reed willow'],
 ['RN 3','bay','MIRAMAR|ocean|pier|umbrella pine','TRES ARROYOS|field|silo|bale fence','INGENIERO WHITE|bay|port|lamp rock'],
 ['RN 9','salta','VALLE DE LERMA|hills|hacienda|thorn oak','CERRO SAN BERNARDO|valley|cable|flower lamp','SALTA · SAN FRANCISCO|city|salta|lamp flower'],
 ['JUJUY','ochre','YUNGAS|jungle|ravine|flower fern','QUEBRADA DE HUMAHUACA|canyon|adobe|cactus rock','PURMAMARCA · SIETE COLORES|rainbow|chapel|cactus llama'],
 ['RN 12','river','COSTA DEL PARANÁ|river|islands|reed willow','ESTEROS|marsh|herons|reed palm','PUENTE GRAL. BELGRANO|goldriver|bridge|lamp palm'],
 ['RN 14','red','RÍO URUGUAY|river|islands|reed palm','TIERRA COLORADA|jungle|yerba|fern flower','POSADAS · COSTANERA|sunriver|posadas|lamp palm'],
 ['CUYO','wine','SAN RAFAEL|dry|mesa|rock poplar','VALLE DE UCO|wine|vines|vine poplar','MENDOZA · CORDILLERA|andes|bodega|vine barrel'],
 ['SAN LUIS','green','CALDENAL|plain|hay|thorn fence','SIERRAS PUNTANAS|hills|rocks|rock oak','LA PUNTA · CABILDO|valley|cabildo|lamp flower'],
 ['RN 237','ice','VALLE DEL RÍO NEGRO|steppe|orchard|poplar fence','LAGO NAHUEL HUAPI|lake|sail|pine lupin','BARILOCHE · CENTRO CÍVICO|alpine|clock|pine chalet'],
 ['RN 3','bay','VIEDMA · RÍO NEGRO|lagoon|rail|willow reed','ESTEPA PATAGÓNICA|steppe|wind|rock shrub','GOLFO NUEVO|ocean|whale|shrub rock'],
 ['PATAGONIA','ice','ESTEPA AUSTRAL|steppe|wind|rock shrub','LAGO ARGENTINO|lake|sail|rock lupin','EL CALAFATE · PERITO MORENO|alpine|glacier|pine rock'],
 ['RN 3','ice','TIERRA DEL FUEGO|steppe|wind|shrub rock','LAGO FAGNANO|lake|sail|pine lupin','USHUAIA · CANAL BEAGLE|bay|beagle|pine chalet']
].map(([road,palette,...list])=>({road,palette,stops:list.map(s=>{
 const [name,view,icon,items]=s.split('|')
 return {name,view,icon,items:items.split(' ')}
})}))
const departure={name:'BUENOS AIRES',view:'capital',icon:'obelisk',items:['lamp','flag']}
const waters=new Set(['ocean','lagoon','river','bay','marsh','goldriver','sunriver','lake','alpine'])
const themes={
 field:['#1767be','#94e9ff','#fff3b9','#d5a649','#b8883a'],
 plain:['#397ac7','#b2e2f5','#ffe49a','#93b64d','#83a542'],
 hills:['#1666b6','#94e8ef','#ffdc9f','#7db552','#72a34c'],
 jungle:['#005788','#5cd1be','#ffef96','#b44a30','#96332d'],
 dry:['#175bac','#60c8f2','#fff8c4','#d29a60','#bb794d'],
 steppe:['#304e94','#85cbd9','#ffdeac','#bd905e','#a97c4b'],
 wine:['#543582','#ef8897','#ffe29b','#ae8843','#9e7637'],
 andes:['#32347b','#ed7583','#ffd287','#b38343','#a17338'],
 valley:['#4943a7','#fa9580','#ffe890','#7eae60','#699758'],
 city:['#1c2158','#c74881','#ffc671','#af7052','#955844'],
 rainbow:['#0952b2','#59cbfc','#fffac5','#ffbd6d','#ee9754'],
 canyon:['#285db4','#80d7fb','#ffe1a3','#e69158','#cb7046'],
 lake:['#1245a5','#55c4fa','#d3fffa','#3f9a80','#398673'],
 alpine:['#243a97','#85cbff','#ffdbd2','#488379','#356863'],
 bay:['#2c2360','#bd4a8f','#ffac59','#c89974','#996d60'],
 ocean:['#0269c3','#43cdef','#fff3c0','#f4be71','#de995a'],
 golden:['#4d277f','#ff6854','#ffcb5b','#dbac66','#c58658'],
 sunriver:['#102361','#a33489','#ff91a2','#b35136','#9f432d'],
 capital:['#2650bb','#56beff','#fff1b1','#4d8056','#35644b']
}
function regionRail(view){return ['andes','hills','valley','dry'].includes(view)}
function profile(view){
 return themes[view]||(['goldriver','sunriver'].includes(view)?themes.golden:['marsh','river','lagoon'].includes(view)?themes.hills:themes.plain)
}
let scenes=[],sceneNo=0,activeJourney
function makeSky(){
 const trip=legs(),dest=trip[stage]
 activeJourney=journeys[dest.id]
 if(stage>=3){
 const end=activeJourney.stops[2]
 const midpoint=dest.via[floor(dest.via.length/2)]
 const via=midpoint===undefined?activeJourney.stops[1]:journeys[midpoint].stops[2]
 activeJourney={road:'TRAMO '+(stage+1),stops:[
 {...journeys[trip[stage-1].id].stops[1],name:'SALIDA DE '+trip[stage-1].name},
 {...via,name:midpoint===undefined?'RUMBO A '+dest.name:'VÍA '+atlas[midpoint].name},end]}
 }
 const sequence=[stage?journeys[trip[stage-1].id].stops[2]:departure,...activeJourney.stops]
 scenes=sequence.map((stop,i)=>({...stop,at:[0,stage?35:115,500,968][i],image:panorama(stop)}))
 sceneNo=0;sky=scenes[0].image
}
function panorama(stop){
 const saved=c,view=stop.view,P=profile(view),water=waters.has(view)
 const img=layer(W+200,300)
 let state=17
 for(const a of view)state=(state*131+a.charCodeAt(0))%2147483647
 const rnd=()=> (state=state*16807%2147483647)/2147483647
 const width=W+200,alps=['alpine','lake','andes','wine'].includes(view),desert=['canyon','rainbow'].includes(view)
 rect(0,0,width,Y,gradient(0,Y,...P.slice(0,3)))
 const sunset=['bay','wine','andes','city','valley','goldriver','sunriver'].includes(view)
 const sx=100+W*(sunset?.31:.68),sy=sunset?153:100,r=sunset?49:23
 for(let y=-r;y<=r;y++){
 let dx=Math.sqrt(r*r-y*y);if(!sunset||y<0||y%7>1)rect(sx-dx,sy+y,2*dx,1,'#fff5b4')
 }
 for(let i=0;i<11;i++){
 let x=rnd()*width,y=55+rnd()*103
 for(let j=0;j<12;j++){
 let h=floor(4+sin(j*.28)*rnd()*(desert?5:21))
 rect(x+j*9,y-h,17,h,sunset?'#ffbfac5c':'#f4fdff96')
 rect(x+j*9,y,23,3,sunset?'#ffb594':'#afdef3')
 }}
 rect(0,Y,width,64,gradient(Y,64,...(sunset?['#ffb879','#c95884','#4c428b']:alps?['#195092','#008eb0','#63efdd']:['#235a95','#1bafc0','#78e6d9'])))
 for(let i=0;i<700;i++)rect(rnd()*width,Y+rnd()*63,rnd()*17,1,'#fffae978')
 if(alps){
 // Angular, snow-covered ridges with a cold shadow face.
 for(let k=0;k<2;k++){
 for(let x=-80;x<width+100;x+=75+rnd()*68){
 let h=65+rnd()*79-k*28
 if(view==='wine')h*=.66
 const a=x-125,b=x+135,y=Y-h
 poly(k?'#465884':'#767fa4',a,Y,x-47,y+h*.32,x,y,x+42,y+h*.24,b,Y)
 poly(k?'#283c6b':'#4c5681',x,y,x+42,y+h*.24,b,Y,x+21,Y,x-15,y+h*.36)
 poly(sunset?'#ffd3c4':'#fff7ff',x-66,y+h*.48,x-47,y+h*.32,x,y,x+42,y+h*.24,x+74,y+h*.51,x+32,y+h*.32,x+19,y+h*.41,x+7,y+h*.22,x-20,y+h*.45,x-19,y+h*.29)
 poly('#acb9e3',x,y,x+42,y+h*.24,x+74,y+h*.51,x+32,y+h*.32,x+19,y+h*.41)
 }}
 }
 for(let i=0;i<width;i++){
 let m=i/width,scale=W<480?1.5:1
 let a=i*scale
 if(desert){
 let h=88+sin(a*.018)*26+sin(a*.055)*8+cos(a*.007)*18+rnd()*4+53*max(0,1-abs(m-.65)*8)
 let band=view==='rainbow'?['#81365a','#ff9b69','#ffcf80','#cb5041','#95417b','#e99653','#7e7353']:['#84344a','#bf4b34','#ef8052','#9b4140']
 rect(i,Y-h,1,h,'#73354f')
 let bottom=Y
 for(let j=0;j<band.length;j++){
 let v=(j+1)/band.length,top=Y-h*v+sin(a*.017+v*3)*23*sin(v*Math.PI)
 rect(i,top,1,bottom-top+1,band[j]);bottom=top
 }
 if(sin(a*.21)+sin(a*.058)>1)rect(i,Y-h,1,h,'#58133639')
 }else{
 let amp={city:60,valley:86,hills:62,jungle:67,steppe:32,dry:39,alpine:33,lake:30,andes:38,wine:30}[view]||14
 let h=amp*(1+sin(a*.019)*.33+cos(a*.047)*.14)+rnd()*3
 if(water&&!alps)h*=clamp((.7-m)*3,0,1)
 let col=alps?'#24415e':sunset?'#643568':view==='steppe'||view==='dry'?'#ad6855':'#3b8091'
 rect(i,Y-h,1,h,col)
 rect(i,Y-h*.67,1,h*.67,alps?'#124c56':sunset?'#3b2b58':view==='jungle'?'#075146':'#307965')
 if((view==='jungle'||alps)&&rnd()>.5)rect(i,Y-h*.63-rnd()*10,2,12,'#184755')
 }}
 if(['capital','city','sunriver','goldriver','bay'].includes(view)){
 for(let i=0;i<70;i++){
 let x=rnd()*width,h=8+rnd()**2*53
 rect(x,Y-h,14,h,sunset?'#31264f':'#456d9f')
 for(let j=4;j<h;j+=5)if(rnd()>.25)rect(x+2,Y-j,9,2,sunset?'#ffb962':'#a3d8e6')
 }}
 c=saved;return img
}
function landmark(icon){
 const r=rect,p=poly,dark='#242042',cream='#ffdfab',red='#a33638',wood='#754037'
 function windows(x,y,n,gap=16){
 for(let j=0;j<n;j++){
 r(x+j*gap,y,8,13,dark);r(x+j*gap+1,y+2,5,8,'#ffc056')
 }}
 function roof(x,y,w,h,col=red){
 p(dark,x-w-4,y+3,x,y-h-3,x+w+4,y+3)
 p(col,x-w,y,x,y-h,x+w,y)
 }
 function wall(x,y,w,h,col){
 r(x,y,w,h,col);r(x+w-6,y,6,h,'#55254c50')
 }
 function tower(x,h,body,cap){
 wall(x-14,-h,28,h,body)
 for(let j=0;j<3;j++){
 r(x-17,-h+j*27,34,4,cream)
 r(x-5,-h+8+j*27,10,14,dark)
 }
 roof(x,-h,17,25,cap)
 }
 switch(icon){
 case 'glacier':
 for(let i=0;i<22;i++){
 const h=35+floor(13*sin(i*7)+9*cos(i*2))+min(i,22-i)*2
 r(-88+i*8,-h,9,h,'#419ccb');r(-88+i*8,-h,5,h-5,'#8de6ff');r(-88+i*8,-h,9,7,'#f3ffff')
 }
 r(-91,-4,184,5,'#d7faff');break
 case 'beagle':
 p(dark,-52,0,-29,-18,28,-15,54,0)
 for(let i=0;i<3;i++)wall(-17+i,-43-i*27,34-2*i,28,i===1?'#fff':red)
 r(-20,-103,40,7,dark);r(-12,-120,24,17,'#ffe85e');roof(0,-120,16,10,dark);break
 case 'obelisk':
 p('#fff4cd',-11,0,-6,-119,0,-136,6,-119,11,0)
 p('#b5abb1',0,0,0,-136,6,-119,11,0);r(-4,-116,3,7,dark);break
 case 'clock':
 for(let j of [-78,27]){
 wall(j,-43,61,44,'#c7a884');roof(j+30,-43,37,29,'#3b4161')
 windows(j+6,-34,3,18);r(j+22,-17,16,18,wood)
 }
 wall(-28,-87,56,89,'#b79377')
 for(let j=0;j<100;j++)r(-27+(j*19)%50,-84+(j*47)%80,5,3,'#875e575c')
 wall(-30,-107,60,37,wood);roof(0,-107,38,33,'#243455')
 p('#fff',-30,-113,0,-140,19,-124,5,-126,-5,-120,-12,-124)
 r(-10,-100,20,20,'#fff0bf');r(-1,-98,2,11,dark);r(0,-89,7,2,dark)
 r(-12,-34,24,36,dark);windows(-19,-62,3);break
 case 'bodega':case 'hacienda':case 'farm':case 'chalet':
 wall(-89,-41,179,42,icon==='chalet'?wood:'#e7b483')
 r(-93,-48,186,9,red);windows(-80,-34,4);windows(30,-34,4)
 wall(-28,-59,56,61,cream);roof(0,-59,33,19)
 r(-14,-32,28,34,wood);r(-10,-37,20,8,wood)
 if(icon==='bodega'){
 r(-30,-60,60,19,dark);c.font='19px Arcade';c.textAlign='center';c.fillStyle='#ffda72';c.fillText('BODEGA',0,-45)
 for(let i=0;i<4;i++)r(100+i*9,-70+i*11,7,71-i*11,'#365839')
 }
 break
 case 'casa':case 'cabildo':case 'arches':
 wall(-98,-43,196,45,'#fff1c8');r(-101,-48,202,6,red)
 for(let j=-82;j<=83;j+=27){
 r(j-7,-26,14,26,icon==='casa'?'#225d9e':dark)
 r(j-4,-30,8,5,dark)
 }
 if(icon==='casa'){
 wall(-22,-59,44,59,'#fffae4');r(-13,-39,26,39,'#1888bd')
 roof(0,-59,26,11,cream);r(-2,-39,3,39,'#19456b')
 }else if(icon==='cabildo')tower(0,83,'#fff2dc',red)
 else {tower(-49,78,'#d7a073',wood);tower(49,78,'#d7a073',wood);roof(0,-47,39,30)}
 break
 case 'salta':case 'chapel':
 if(icon==='salta'){
 wall(-71,-69,95,71,red);roof(-24,-69,50,27,'#f9ad55')
 for(let i=-66;i<25;i+=20)r(i,-66,5,66,'#ffde81')
 for(let i=0;i<3;i++)r(-71,-68+i*22,95,4,'#ffa847')
 tower(44,118,red,'#f7b041')
 r(42,-155,3,16,cream);r(38,-151,12,3,cream)
 }else{
 wall(-56,-46,93,48,cream);roof(-10,-46,50,21,'#b45731')
 tower(42,72,'#ffe9be','#cb6239')
 }
 r(-33,-33,19,35,wood);break
 case 'posadas':
 // The waterfront sculpture with its raised arm, on a red sandstone plinth.
 r(-57,-10,114,10,'#903733');r(-44,-18,88,10,'#c06540')
 p('#17214b',-26,-18,-17,-57,-32,-28,-41,-26,-30,-70,-12,-86,-12,-101,-5,-111,9,-108,13,-86,20,-79,38,-117,45,-113,36,-68,18,-57,34,-18)
 p('#d79885',-21,-18,-5,-62,-27,-69,2,-84,15,-58,7,-23,0,-52,-8,-18)
 r(-6,-105,13,16,'#98545e');r(38,-131,5,111,'#221b40')
 for(let j=0;j<7;j++)r(-18+j*4,-53+j*2,4,26,'#594361')
 break
 case 'bridge':case 'suspension':case 'rail':
 for(let j=-140;j<=140;j+=35)r(j,-17,6,21,dark)
 r(-162,-28,324,9,dark);r(-162,-28,324,3,'#ffd596')
 for(let j of [-79,79]){
 r(j-4,-105,8,92,cream)
 if(icon==='bridge')for(let k=-75;k<=75;k+=12)p('#ffdfa1',j,-99,j+k,-27,j+k+3,-27)
 }
 if(icon==='suspension')for(let j=-150;j<=150;j++){
 let y=-101+cos(j*.02)**2*61
 r(j,y,2,4,red);if(j%8===0)r(j,y,1,-27-y,cream)
 }
 if(icon==='rail')for(let j=-140;j<140;j+=35){
 p(red,j,-28,j+17,-55,j+35,-28);p(dark,j+5,-28,j+17,-48,j+30,-28)
 }
 break
 case 'casino':
 wall(-104,-63,208,64,'#ac593a')
 for(let j=0;j<3;j++){windows(-96,-56+17*j,12);r(-105,-62+17*j,210,3,cream)}
 for(let x of [-89,0,89]){wall(x-14,-80,28,81,'#bc603c');roof(x,-80,19,21,'#444562');windows(x-11,-64,2,13)}
 break
 case 'silo':case 'port':
 for(let j=0;j<4;j++){let x=j*31-63;wall(x,-80,30,82,'#d4c8aa');roof(x+15,-80,16,11,'#9b5b54');r(x+6,-77,6,77,'#ffeace')}
 if(icon==='port'){r(71,-115,6,116,red);r(54,-98,85,5,red);r(131,-94,2,56,dark)}
 break
 case 'mill':case 'wind':
 for(let x of (icon==='mill'?[0]:[-75,0,76])){
 p(cream,x-4,0,x,-87,x+4,0)
 c.save();c.translate(x,-87);c.rotate(t*(icon==='mill'?1.5:.62))
 const n=icon==='mill'?12:3
 for(let i=0;i<n;i++){p(icon==='mill'?dark:'#fff',0,0,5,-34,-2,-41);c.rotate(2*Math.PI/n)}
 c.restore()
 }
 break
 case 'cable':
 r(-116,-97,236,2,dark)
 for(let j=0;j<3;j++){let a=(t*14+80*j)%240-120;r(a,-97,2,14,dark);r(a-13,-85,26,22,red);r(a-10,-82,20,10,'#80e3fa')}
 break
 case 'whale':
 c.translate(0,4+10*sin(t*1.5))
 p('#17355a',-8,0,-14,-25,-50,-32,-67,-60,-34,-58,0,-39,34,-58,67,-60,50,-32,14,-25,8,0)
 for(let i=-4;i<=4;i++)r(i*8,-4+sin(t*3+i)*3,8,4,'#eeffff')
 break
 case 'islands':
 for(let j=0;j<5;j++){
 let a=j*39-90
 r(a,-6,50,6,'#053e3d');r(a+7,-15,33,12,'#297542');r(a+16,-22,13,9,'#409944')
 }
 break
 case 'sail':case 'pier':
 if(icon==='pier'){r(-90,-13,181,4,wood);for(let x=-80;x<90;x+=17)r(x,-11,3,14,wood)}
 for(let j of [-48,35]){
 p('#fffdeb',j,-76,j,-8,j-30,-8);p('#ff6552',j+3,-53,j+3,-8,j+25,-8)
 r(j-32,-6,62,7,dark)
 }
 break
 case 'rocks':
 p('#8f756e',-84,0,-38,-54,28,-52,70,0)
 p('#d0a084',-84,0,-38,-54,-12,-50,-34,-10)
 p('#7d5e5d',-36,-51,-63,-84,-20,-113,23,-98,38,-69,0,-52)
 p('#e0b69e',-63,-84,-20,-113,23,-98,-2,-85)
 break
 case 'ravine':
 for(let j of [-1,1])for(let i=0;i<5;i++){
 let a=j*(32+i*21),h=37+i*11
 r(a,-h,25,h,'#144e4b')
 for(let j=0;j<12;j++){
 let yy=-h+j*6,xx=a+sin(j*51+i)*10
 r(xx,yy,21,15,['#1a6257','#328557','#22674a'][j%3]);r(xx+3,yy-3,13,5,'#5da457')
 }
 }
 break
 case 'mesa':case 'bluff':
 for(let i=0;i<8;i++){
 let x=i*27-110,h=28+sin(i*.52)**2*62
 p('#ae593a',x,0,x+6,-h,x+29,-h-3,x+40,0);r(x+6,-h,16,h,'#e69b5a')
 }break
 case 'adobe':
 for(let i=0;i<6;i++){let x=i*30-88,h=i%2?34:49;wall(x,-h,31,h,'#f0985e');r(x-2,-h,34,3,wood);r(x+6,-20,9,20,wood)}
 break
 case 'orchard':case 'yerba':
 for(let j=-4;j<=4;j++){
 let a=j*23,h=icon==='yerba'?32:52
 h+=6*sin(j*23)
 r(a,-h,4,h,wood);r(a-11,-h,26,h-13,j%2?'#306c39':'#4c873c')
 r(a-7,-h-6,16,11,'#84aa38');r(a-15,-h+6,10,19,'#7aa841');r(a-5,-h+15,13,11,'#628b2c')
 if(icon==='orchard'){r(a-6,-h+8,5,5,'#ff4534');r(a+5,-h+15,5,5,'#ffde49')}
 }
 break
 case 'herons':
 for(let j=0;j<6;j++){
 let x=j*31-80,y=sin(j*26)*13-60,k=sin(t*4+j)*12
 p('#fff',x-17,y-k,x,y+5,x+16,y-k,x,y)
 }break
 default:
 for(let j=-4;j<=4;j++){
 let x=j*21
 p(icon==='hay'?'#ffb937':'#44652d',x*2,0,x*.6,-35,x*.6+9,-35,x*2+16,0)
 r(x*2,-25,3,26,wood)
 }
 }
}
function wayside(kind,n){
 const r=rect,p=poly,bark='#663638',green='#13674c',cream='#ffe1a1'
 switch(kind){
 case 'flag':
 r(0,-86,3,86,'#575374')
 for(let j=0;j<44;j++){let y=-84+sin(t*4+j*.14)*3;r(j,y,1,25,'#25bdff');r(j,y+8,1,9,'white');if(j>18&&j<25)r(j,y+10,1,5,'#ffb828')}
 break
 case 'lamp':r(0,-81,3,81,'#30304b');r(-4,-86,11,14,'#fff694');r(-6,-89,15,4,'#30304b');break
 case 'palm':c.drawImage(palm,-48,-111,96,112);break
 case 'pine':case 'poplar':
 r(-4,-62,8,62,bark)
 if(kind==='pine'){
 for(let j=0;j<4;j++){
 let y=-15-j*18,w=29-j*4
 p(['#09383a','#075551','#177359','#30926c'][j],-w,y,w,y,0,y-48)
 }
 }else{
 p('#2d5332',0,-110,-13,-45,-6,-12,7,-12,14,-58);p('#b0af39',0,-110,-14,-44,0,-15)
 }
 break
 case 'cactus':
 r(-6,-76,12,76,green);r(-5,-76,4,73,'#96ae4a')
 for(let j of [-1,1]){let y=j<0?-42:-28;r(min(0,j*20),y,21,8,green);r(j*18-4,y-20,9,24,green);r(j*18-4,y-22,7,5,'#fd7182')}
 break
 case 'fence':case 'vine':
 for(let j of [-29,28])r(j,-39,4,39,bark)
 for(let j of [-31,-16])r(-29,j,58,3,bark)
 if(kind==='vine')for(let j=-27;j<30;j+=6){
 r(j,-38+4*sin(j),8,16,'#54822c');r(j,-36+4*sin(j),5,7,'#a4be39')
 r(j,-23,4,7,'#722057')
 }break
 case 'barrel':case 'bale':
 r(-18,-31,36,31,kind==='bale'?'#ffbf39':bark)
 for(let j of [-28,-8])r(-18,j,36,4,kind==='bale'?cream:'#282845')
 break
 case 'llama':case 'cow':{
 const tall=kind==='llama'
 for(let j of [-18,-11,11,18])r(j,-25,4,25,bark)
 r(-20,-34,42,19,cream);r(-21,-33,17,14,bark)
 r(13,tall?-62:-38,9,tall?40:18,cream)
 r(14,tall?-64:-38,20,11,bark);r(15,tall?-70:-44,4,8,bark)
 if(tall){r(-10,-35,19,17,'#e12a6c');r(-10,-29,19,4,'#ffc540')}
 break}
 case 'umbrella':
 r(0,-49,3,49,bark);for(let j=-3;j<=3;j++)r(j*9,-53+abs(j)*4,10,19-abs(j)*4,j%2?'#fff':'#ff4143')
 break
 case 'rock':p('#594344',-22,0,-13,-17,6,-21,23,0);p('#9d7863',-22,0,-13,-17,6,-21,1,-5);break
 case 'oak':case 'willow':case 'thorn':
 r(-4,-53,8,53,bark)
 for(let j=-2;j<3;j++){let h=-80+j*j*5;r(j*13-9,h,21,kind==='willow'?53:32,green);r(j*13-9,h,19,12,kind==='thorn'?'#969333':'#619e46')}
 break
 case 'chalet':c.scale(.54,.54);landmark('chalet');break
 default:
 for(let j=-4;j<=4;j++){
 let h=(kind==='cane'?50:23)+sin(j*n)*8
 p('#376b2b',j*5,0,j*6,-h,j*5+5,0)
 if(kind==='flower'||kind==='lupin')r(j*6,-h,5,kind==='lupin'?13:5,j%2?'#ed83de':'#8c56ec')
 }
 }
}
function drawStopBoard(stop,side,s,y,px){
 c.save();c.translate(px+side*s*8.6,y);c.scale(s*.057,s*.057)
 for(let j of [-39,36])rect(j,-66,4,66,'#40334b')
 rect(-62,-90,124,44,'#12213e');rect(-60,-88,120,40,'#fff4d6')
 rect(-58,-86,116,36,'#733921')
 c.textAlign='center';c.font='15px Arcade';c.fillStyle='#ffdc6b';c.fillText(activeJourney.road,0,-72,100)
 c.font='18px Arcade';c.fillStyle='#fff';c.fillText(stop.name,0,-55,111)
 c.restore()
}

const pixels=document.createElement('canvas'),pc=pixels.getContext('2d')
function resize(){

 W=screenCanvas.width=Math.round(540*innerWidth/innerHeight);screenCanvas.height=540
 pixels.width=Math.round(W*.58);pixels.height=313;pc.imageSmoothingEnabled=false;F=min(640,W*.91);ctx.imageSmoothingEnabled=false;makeSky();makePalm()
}
// Both roads use the same world coordinates before and after the choice.
// The gantry is upstream. Route coordinates only change at the nose of the fork.
function branch(s,gate){
 return 34*blend((s-gate)/178)
}
function forkDistance(s){return s-clamp(Math.round(s/1500),0,atlas.length-2)*1500}
function path(s){
 const a=forkDistance(s)
 let p=(42*sin(s/102-1.6)+83*sin(s/179+.7)+13*sin(s/59-.3))*blend((a<0?-a-275:a-150)/360)
 if(s<0)return departureBends(s)
 p+=openingSide*branch(s,0)
 for(let i=0;i<routes.length;i++)p+=routes[i]*branch(s,(i+1)*1500)
 return p
}
// Gentle sweepers leaving the city: straight off the grid, straight again for the fork approach.
function departureBends(s){
 return (30*sin(s/131+.4)+12*sin(s/71-1))*blend((s+runUp-90)/170)*blend((-s-signLead-120)/170)
}
function junction(s){
 const a=forkDistance(s),gate=s-a
 if(a< -signLead||a>=570)return
 const side=gate===0?openingSide:routes[gate/1500-1]||0
 // Open two approach lanes without steering the camera until the player commits.
 const flare=4.2*blend((a+signLead)/205)*(1-blend(a/120))
 return {gate,side,spread:branch(s,gate),flare}
}
function blend(u){u=clamp(u,0,1);return u*u*(3-2*u)}
function height(s){
 if(s<0)return 0
 const a=forkDistance(s)
 return (6*sin(s/83)+2.4*sin(s/45))*blend((a<0?-a-275:a-160)/200)+3.6*blend(a/110)*(1-blend((a-150)/215))
}
const pitch=s=>(height(s+1)-height(s-1))/2
const slope=s=>(path(s+1)-path(s-1))/2
let origin,tangent,center,carY
function project(d){return center+(path(z+d)-origin-d*tangent-x)*F/d}
function road(){
 origin=path(z);tangent=slope(z);center=W/2+yaw*min(64,W*.10)
 carY=433;let scale=min(1,W/505),k=scale*1620
 let offset=clamp(-tangent*100,-95,95)
 let ground=height(z),tilt=pitch(z)
 let horizon=Y+tilt*F*.62
 let elevation=d=>horizon+(k-(height(z+d)-ground)*F)/d
 const local=z-stage*1500
 sceneNo=local>=968?3:local>=500?2:local>=scenes[1].at?1:0
 const scene=scenes[sceneNo],prior=scenes[max(0,sceneNo-1)]
 const mix=sceneNo?blend((local-scene.at)/124):1
 const prevGrass=!waters.has(prior.view),grass=!waters.has(scene.view)
 const bright=!['bay','city','sunriver','goldriver'].includes(scene.view),prevDay=!['bay','city','sunriver','goldriver'].includes(prior.view)
 sky=scene.image
 const old=prior.image
 let seaStart=540;for(let i=4;i<90;i++)seaStart=min(seaStart,floor(elevation(k/i)))
 const skyline=seaStart-Y
 offset=clamp(offset,-W*.09,W*.09)
 for(let [img,alpha] of [[old,1-mix],[sky,mix]]){
 if(alpha<=0)continue
 c.globalAlpha=img===old&&mix<1?1:alpha
 c.drawImage(img,-100+offset,skyline)
 if(skyline>0)c.drawImage(img,100,0,W,1,0,0,W,skyline+1)
 }
 c.globalAlpha=1
 for(let [part,opacity] of [[prior,1-mix],[scene,mix]]){
 if(opacity<=0)continue
 let place=scenes.indexOf(part)
 let u=stage&&place===0?1:clamp((local-part.at)/530,0,1)
 let side=place%2||stage&&place===0?1:-1
 if(['whale','sail','islands','pier'].includes(part.icon))side=1
 let size=min(1,W/740)*(.9+u*.41)
 if(W<480)size=max(size,.42)
 let xx=W*(.5+side*(.25+.095*u))+offset*.24
 c.save();c.globalAlpha=opacity;c.translate(xx,seaStart+1);c.scale(size,size)
 landmark(part.icon);c.restore()
 }
 function paintRoad(a,b){
 let rgb=a.map((val,i)=>Math.round(val+(b[i]-val)*mix))
 return 'rgb('+rgb.join(',')+')'
 }
 const gray=[[129,129,140],[121,121,133]],purple=[[74,66,95],[71,63,93]]
 const pavement=[0,1].map(i=>paintRoad((prevDay?gray:purple)[i],(bright?gray:purple)[i]))
 const soil=profile(scene.view),before=profile(prior.view)
 const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16))
 const edges=[3,4].map(i=>paintRoad(rgb(before[i]),rgb(soil[i])))
 function asphalt(p,w,y,n,lanes=true){
 let stripe=n%2
 rect(p-w*1.14,y,w*2.28,1,stripe?'#ff3038':'#fffad7')
 rect(p-w*1.07,y,w*2.14,1,'#35314a')
 rect(p-w*1.02,y,w*2.04,1,'#ffffff')
 rect(p-w,y,w*2,1,pavement[stripe])
 if(lanes&&n%4<2)for(let j of [-1,1])rect(p+j*w/3-w*.012,y,w*.024,1,'#fff')
 }
 let top=540
 // Draw uphill from the camera, retaining the nearest visible slice at each crest.
 let clip=[]
 for(let i=430;i>=4;i--){
 let d=k/i,p=project(d),w=F/d*5.5,n=1024+floor((z+d)/3),stripe=n%2
 let limit=max(0,floor(elevation(d)))
 clip[i]=top
 if(limit>=top)continue
 let fork=junction(z+d),sep=fork?fork.spread*F/d:0
 if(fork){p-=fork.side*sep;sep+=fork.flare*F/d}
 for(let y=limit;y<top;y++){
 rect(0,y,W,1,edges[stripe])
 if(y<seaStart+78&&y>=seaStart){
 let start=max(0,floor(p+sep+w*(1.48+max(0,y-seaStart-38)*.06)))
 if(start<W){
 let row=floor((y-seaStart)*.8)+Y
 if(!prevGrass&&mix<1)c.drawImage(old,start+100-offset,row,W-start,1,start,y,W-start,1)
 if(!grass){c.globalAlpha=mix;c.drawImage(sky,start+100-offset,row,W-start,1,start,y,W-start,1);c.globalAlpha=1}
 }}
 if(['wine','andes','field','jungle'].includes(scene.view)&&mix>.02){
 c.globalAlpha=mix
 let vines=scene.view==='wine'||scene.view==='andes'
 let tint=vines?['#587020','#7e9328']:scene.view==='field'?['#e1ba54','#edcc65']:['#a7432d','#ba542f']
 for(let edge of [-1,1])for(let row=0;row<8;row++){
 let width=w*(.16+row*.046)
 let start=p+edge*(sep+w*(1.45+row*.39+row*row*.034))
 if(start+width<0||start>W)continue
 rect(start,y,width,1,tint[stripe])
 if(vines&&n%4===0)rect(start,y,width*.25,1,'#423822')
 }
 c.globalAlpha=1
 }
 if(sep>=w){
 asphalt(p-sep,w,y,n);asphalt(p+sep,w,y,n)
 if(sep>w*1.14&&z+d-fork.gate<145)rect(p-sep+w*1.14,y,2*(sep-w*1.14),1,edges[1-stripe])
 }else if(fork&&sep>0){
 const a=z+d-fork.gate
 asphalt(p,w+sep,y,n,false)
 if(n%4<2)for(let j of [-1,1]){
 const line=w/3+sep
 rect(p+j*line-w*.012,y,w*.024,1,'#fff')
 }
 if(a> -203&&n%4<3)rect(p-w*.019,y,w*.038,1,'#ffec70')
 // Repeated paired arrows painted on the asphalt in world space.
 if(a> -188&&a<0){
 const u=(-a)%42
 if(u<13)for(let j of [-1,1]){
 const mid=p+j*(w*.58+(u<6?(6-u)*.026:0)*w)
 const half=w*(u<6?.051*u:.084)
 rect(mid-half,y,half*2,1,j<0?'#ffe272':'#83faff')
 }
 }
 }else asphalt(p,w,y,n)
 if(i<30)rect(0,y,W,1,'rgba(237,246,255,'+(.54-i*.018)+')')
 }
 top=limit
 }
 let objects=[]

 for(let gate=0;gate<=atlas.length;gate++){
 let d=gate*1500-z
 if(gate<atlas.length-1&&d>signLead+1&&d<signLead+300)objects.push({d:d-signLead,gate})
 if(gate&&d>1&&d<300)objects.push({d,gate,flag:true})
 }
 for(let n=Math.ceil(z/4);n*4<z+300;n++){
 let d=n*4-z
 if(d<.6)continue
 objects.push({d,n})
 }
 for(let car of traffic)if(car.z-z+car.length>.65&&car.z-z<300)objects.push({d:max(.65,car.z-z),car})
 objects.sort((a,b)=>b.d-a.d)
 for(let {d,n,car,gate,flag} of objects){
 let px=project(d),s=F/d,y=elevation(d)
 if(car?.length&&y>540){
 // Keep the side visible after the rear wheels pass below the frame.
 if(d<3&&abs(car.x-x)<1.32)continue
 }else if(y>540+s*9||y>(clip[floor(k/d)]??540)+2)continue
 const fork=junction(z+d)
 if(fork&&gate===undefined){
 const sep=fork.spread*s
 if(car){
 if(fork.side===0)px+=sep*(car.x<0?-1:1)
 else if(car.exit===(fork.gate||-1))px-=2*fork.side*sep
 }else{
 // Keep posts on the outside of the split until the median is wide enough.
 if(z+d-fork.gate<135)px+=(n%4<2?-1:1)*(sep+fork.flare*s)-fork.side*sep
 }
 }
 if(gate!==undefined){
 c.save();c.translate(px,y);c.scale(s/20,s/20)
 for(let j of [-126,120]){
 rect(j,-99,6,99,'#24133d')
 for(let a=0;a<8;a++)rect(j,-a*12-6,6,6,'#ffeaba')
 }
 rect(-128,-109,256,28,'#221339')
 rect(-128,-109,256,3,'#ff468b')
 rect(-128,-84,256,3,'#67faff')
 for(let j of [-125,95])for(let a=0;a<5;a++)for(let b=0;b<3;b++)if((a+b)%2===0)rect(j+a*6,-104+b*6,6,6,'#fff')
 c.fillStyle='#ffed87';c.textAlign='center';c.font='24px Arcade'
 if(flag)c.fillText(gate===atlas.length?'LLEGADA':gate+'/'+atlas.length+'   +'+bonus(gate)+' SEG',0,-88,184)
 else{
 let pair=destinations(gate)
 rect(-1,-104,2,18,'#fff')
 poly('#ffdf35',-90,-95,-81,-102,-81,-88);poly('#ffdf35',90,-95,81,-102,81,-88)
 c.fillStyle='#ffe272';c.fillText(pair[0],-42,-88,73)
 c.fillStyle='#77f7ff';c.fillText(pair[1],42,-88,73)
 }
 c.restore();continue
 }
 if(car){
 if(car.truck){
 drawTruck(car,elevation)
 }else if(car.bus){
 const far=car.z-z+coachLength,q=F/far,bend=junction(car.z+coachLength)
 let nose=project(far)+car.x*q
 if(bend&&(!bend.side||car.exit===(bend.gate||-1)))nose+=(1-bend.side)*bend.spread*q
 coach(car,px+car.x*s,y,s,nose,elevation(far),q)
 }else vehicle(px+car.x*s,y,s*2.14,car.col,false)
 continue
 }
 let right=px+7*s,left=px-7.5*s
 if(d>4&&(!grass||regionRail(scene.view))&&(!fork||z+d>fork.gate+135)){
 let next=project(d-4)+7*F/(d-4)
 rect(right-s*.08,y-s*.96,s*.17,s*.96,'#40183d')
 for(let [a,b,col] of [[.95,.79,'#ffeeb1'],[.79,.65,'#bf4962'],[.52,.41,'#ffe299']]){
 poly(col,right,y-a*s,next,elevation(d-4)-a*F/(d-4),next,elevation(d-4)-b*F/(d-4),right,y-b*s)
 }}
 const distance=Math.round(n*4-stage*1500)
 if(stage===0&&distance<0){departureProp(n*4,px,y,s);continue}
 if(z<0||distance<0||distance>=1496)continue
 const warning=bends.find(b=>n*4===b.warning)
 if(warning){bendSign(px,y,s,warning);continue}
 const block=distance<500?0:distance<968?1:2
 const stop=activeJourney.stops[block]
 const at=[316,736,1160][block]
 const signSide=block===1?1:-1
 if(distance===at){
 drawStopBoard(stop,signSide,s,y,px);continue
 }
 if(distance===188||distance===1316&&stage>=atlas.length-2){
 const side=distance===188?1:-1
 c.save();c.translate(px+s*side*8.5,y);c.scale(s*.056,s*.056)
 rect(-3,-74,6,74,'#384767')
 rect(-48,-90,96,37,'#fff');rect(-46,-88,92,33,'#116a50')
 c.fillStyle='#fff';c.font='17px Arcade';c.textAlign='center'
 c.fillText(legs()[stage].name,0,-74,86)
 c.fillText(Math.round(legs()[stage].km*(1-distance/1500))+' km',0,-59)
 c.restore();continue
 }
 const bend=bends.find(b=>abs(n*4-b.apex)<=40)
 if(bend){
 if((n*4-bend.apex)%20===0){
 c.save();c.translate(px-bend.dir*6.7*s,y);c.scale(bend.dir*s,s)
 c.fillStyle='#231834';c.fillRect(-.06,-1,.12,1)
 c.fillStyle='#ffde45';c.fillRect(-.59,-1.96,1.18,1.15)
 poly('#17142f',-.4,-1.86,.02,-1.86,.45,-1.39,.02,-.91,-.4,-.91,.02,-1.39)
 c.restore()
 }
 continue
 }
 if(bends.some(b=>abs(n*4-b.warning)<36))continue
 if(distance<155||abs(distance-at)<50||distance>1290)continue
 let noise=floor(100*(.5+.5*sin(n*14.12+stage*3)))
 if(noise<12&&abs(slope(z+d+30)-slope(z+d))>.13){
 let dir=slope(z+d+30)>slope(z+d)?1:-1
 let base=px-dir*7.6*s
 rect(base,y-1.9*s,.12*s,1.9*s,'#281638')
 rect(base-.55*s,y-2.15*s,1.2*s,1.05*s,'#ffdf55')
 c.save();c.translate(base,y-1.62*s);c.scale(dir*s,s)
 poly('#341536',-.38,-.4,0,-.4,.4,0,0,.4,-.38,.4,0,0);c.restore()
 }else if(noise>87||distance===244&&stage===0){
 let side=sin(n*31.7)>0?1:-1
 let kind=distance===244&&stage===0?'flag':stop.items[n%2]
 let base=px+side*s*(8+abs(sin(n))*4)
 if(base<-s*3||base>W+3*s)continue
 const size=s*(.033+.02*abs(cos(n*.17)))
 c.save();c.translate(base,y);c.scale(size,size);wayside(kind,n);c.restore()
 }
 }
}

// Street lamps, flags and a distance board along the way out of Buenos Aires.
function departureProp(at,px,y,s){
 if(at<-runUp+24||at>-signLead-30)return
 if(at===-runUp+300){
 c.save();c.translate(px-s*8.5,y);c.scale(s*.056,s*.056)
 rect(-3,-92,6,92,'#384767')
 rect(-58,-112,116,54,'#fff');rect(-56,-110,112,50,'#116a50')
 c.fillStyle='#fff';c.font='17px Arcade';c.textAlign='center'
 c.fillText('CÓRDOBA 700 km',0,-91,104)
 c.fillText('MAR DEL PLATA 400 km',0,-71,104)
 c.restore();return
 }
 const n=at/4
 let kind=n%28===0?'flag':n%7===0?'lamp':''
 if(!kind)return
 const side=n%14===0?-1:1
 const base=px+side*s*9.2
 if(base<-s*3||base>W+3*s)return
 const size=s*.042
 c.save();c.translate(base,y);c.scale(size,size);wayside(kind,n);c.restore()
}

const coachLength=11
function drawTruck(car,elevation){
 const ink='#15132a',metal='#8d99af',white='#fff7da',red='#ed3439'
 const tank=car.truck==='tank',paint=tank?'#097896':car.col
 const length=car.length
 // Each body follows its own section of the curve, including the drawbar.
 function axle(u){
 const d=max(.65,car.z+u-z),s=F/d,fork=junction(z+d)
 let p=project(d)+car.x*s
 if(fork&&(!fork.side||car.exit===(fork.gate||-1)))p+=(1-fork.side)*fork.spread*s
 return [p,elevation(d),s]
 }
 function section(lo,hi,type){
 if(car.z+hi-z<=.65)return
 const [p,y,s]=axle(lo),[nose,front,q]=axle(hi)
 if(max(p+1.4*s,nose+1.4*q)<0||min(p-1.4*s,nose-1.4*q)>W)return
 const side=nose>p?1:-1,a=p+side*1.31*s,b=nose+side*1.31*q
 const cab=type==='cab',bar=type==='bar'
 if((b-a)*side>0){
 function point(u,h){
 const f=u*s/((1-u)*q+u*s)
 return [a+(b-a)*f,y+(front-y)*f-h*(s+(q-s)*f)]
 }
 function band(l,r,top,base,col){
 poly(col,...point(l,top),...point(r,top),...point(r,base),...point(l,base))
 }
 band(0,1,.98,bar?.72:.46,ink)
 if(bar)return
 if(cab){
 band(0,1,3.54,.72,ink);band(.04,.96,3.45,.84,paint)
 band(.24,.96,3.09,2.1,ink);band(.29,.92,3.01,2.66,'#6187a8')
 band(.1,1,1.96,1.8,white);band(.25,.45,1.64,1.55,ink)
 }else if(tank){
 for(const [h,l,col] of [[3.52,1,ink],[3.43,1.1,metal],[3.24,2.55,white],[2.55,1.54,'#bccbdb'],[2.34,1.98,paint],[1.98,1.87,'#ffb317']])band(0,1,h,l,col)
 for(let i=0;i<5;i++)band(.03+i*.23,.045+i*.23,3.48,1.06,'#46546a')
 }else{
 band(0,1,3.68,.94,ink);band(0,1,3.57,1.06,paint)
 band(0,1,3.56,2.62,'#285440');band(0,1,3.42,3.29,'#548361')
 for(let i=0;i<8;i++){
 band(i/8,i/8+.017,2.68,1.03,ink)
 band(i/8+.022,i/8+.104,1.3,1.19,i%2?white:red)
 }
 }
 const r=.52/(hi-lo)
 for(const u of cab?[.62]:tank?[.08,.18,.28]:[.11,.26,.88]){
 band(u-r,u+r,.94,.04,ink);band(u-r*.6,u+r*.6,.76,.22,metal)
 band(u-r*.3,u+r*.3,.62,.35,ink)
 }
 }
 if(bar||car.z+lo-z<.65||p+1.4*s<0||p-1.4*s>W)return
 c.save();c.translate(p,y);c.scale(s/40,s/40)
 rect(-54,-4,108,6,'#13122d88')
 for(let j of [-50,30]){
 rect(j,-39,20,39,ink);rect(j+9,-25,2,24,'#484256')
 }
 rect(-52,-53,104,34,ink)
 if(type==='tank'){
 // Faceted metal end cap, safety stripe and access ladder.
 for(let i=-12;i<=12;i++){
 const w=Math.round(Math.sqrt(156-i*i))*4
 rect(-w,-92+i*4,2*w,4,ink)
 if(abs(i)<12)rect(4-w,-92+i*4,2*w-8,4,i< -8?metal:i< -4?white:i<4?'#d1e2eb':i<9?'#9aaabd':'#627087')
 }
 rect(-47,-95,94,14,paint);rect(-46,-81,92,4,'#ffb317')
 for(let j of [16,31])rect(j,-142,3,101,ink)
 for(let j=0;j<10;j++)rect(16,-139+j*10,18,3,'#45495c')
 rect(-12,-146,24,5,ink)
 poly(ink,-2,-76,11,-63,-2,-50,-15,-63)
 poly(red,-2,-73,8,-63,-2,-53,-12,-63)
 }else{
 rect(-53,-144,106,100,ink);rect(-49,-140,98,93,paint)
 rect(-50,-142,100,35,'#285440');rect(-46,-139,92,5,'#548361')
 for(let i=-100;i< -50;i+=15)rect(-49,i,98,3,'#15132a88')
 for(let j of [-47,-17,13,43])rect(j,-106,4,59,ink)
 rect(-52,-110,104,4,metal)
 }
 if(!cab){
 for(let j of [-47,27]){
 rect(j,-39,20,8,red);rect(j+3,-38,6,5,'#ffac34')
 }
 rect(-12,-38,24,8,white)
 for(let i=0;i<10;i++)rect(-50+i*10,-24,10,6,i%2?white:red)
 rect(-43,-75,22,22,ink);rect(-41,-73,18,18,white)
 if(s>8){
 c.fillStyle=ink;c.font='16px Arcade';c.textAlign='center';c.fillText('80',-32,-59)
 }
 }
 c.restore()
 }
 section(length-3,length,'cab')
 if(tank)section(0,length-3,'tank')
 else{
 section(10,length-3,'cargo')
 section(8.5,10,'bar')
 section(0,8.5,'cargo')
 }
}
const lines=[
 ['PAMPA','#134aa2','#39d9ef'],
 ['DEL SOL','#a92046','#ffae28'],
 ['EL SUR','#17665c','#b2e854']
]
function coach(car,px,y,s,nose,front,q){
 const [name,body,accent]=car.bus,ink='#12142b',white='#fff6df'
 const side=nose>px?1:-1
 const a=px+side*1.3*s,b=nose+side*1.3*q
 if(max(px+1.4*s,nose+1.4*q)<0||min(px-1.4*s,nose-1.4*q)>W)return
 // Interpolate in perspective along the visible side of the coach.
 if((b-a)*side>0){
 function point(u,h){
 const f=u*s/((1-u)*q+u*s)
 return [a+(b-a)*f,y+(front-y)*f-h*(s+(q-s)*f)]
 }
 function panel(l,r,top,base,color){
 poly(color,...point(l,top),...point(r,top),...point(r,base),...point(l,base))
 }
 panel(0,1,3.98,.17,ink)
 panel(0,1,3.91,.27,'#c1c4cf')
 panel(0,1,1.56,.28,body)
 panel(0,1,1.54,1.37,accent)
 for(let h of [3.8,2.7]){
 panel(0,1,h,h-.94,ink)
 for(let i=0;i<9;i++){
 panel((i+.08)/9,(i+.93)/9,h-.06,h-.83,'#293856')
 panel((i+.08)/9,(i+.93)/9,h-.06,h-.22,'#50678a')
 }
 }
 for(let u of [.16,.29,.85]){
 panel(u-.05,u+.05,.91,.08,ink)
 panel(u-.03,u+.03,.69,.27,'#8e92a1')
 }
 }
 c.save();c.translate(px,y);c.scale(s/40,s/40)
 rect(-54,-5,108,7,'#21152c99')
 for(let j of [-47,32])rect(j,-20,15,20,ink)
 rect(-53,-154,106,147,ink);rect(-49,-160,98,8,ink)
 rect(-51,-153,102,141,white);rect(-47,-158,94,8,white)
 rect(-49,-151,98,58,ink);rect(-45,-147,90,35,'#253858')
 poly('#42638a',-45,-147,13,-147,-22,-112,-45,-112)
 rect(-17,-155,34,3,'#ff453b')
 for(let j of [-44,-36,31,39])rect(j,-155,5,3,'#ffaf23')
 rect(-51,-62,102,50,body)
 poly(accent,-51,-50,51,-72,51,-63,-51,-41)
 poly(body,-51,-56,51,-78,51,-73,-51,-51)
 for(let i=0;i<5;i++)rect(-30,-42+i*4,60,2,ink)
 for(let j of [-48,38]){
 rect(j,-46,10,29,ink)
 for(let k=0;k<3;k++)rect(j+2,-44+9*k,6,6,k===0?'#ff9b23':'#ff3437')
 }
 rect(-49,-16,98,4,'#aaaabd');rect(-12,-21,24,9,white)
 rect(-43,-65,15,14,ink);rect(-42,-64,13,12,white)
 if(s>9){
 c.textAlign='center';c.font='15px Arcade';c.fillStyle='#ffcb52'
 c.fillText('CAMA',0,-96)
 c.font='23px Arcade';c.fillStyle=body;c.fillText(name,0,-74,86)
 c.font='11px Arcade';c.fillStyle=ink;c.fillText('90',-35,-54)
 }
 c.restore()
}
function vehicle(px,y,w,col,player){
 if(px+w<0||px-w>W||y>690)return
 c.save();c.translate(Math.round(px),Math.round(y));c.scale(w/200,w/200)
 if(player)c.transform(1,turn*.026,-turn*.09,1,0,0)
 let black='#170f28',trim='#5c1536',red=col,bright=player?'#ff7754':'#fff8'
 const r=rect
 r(-109,-9,218,11,'#21152cad');r(-98,-14,196,16,'#1c112a')
 for(let j of [-94,67]){r(j,-39,27,39,'#0e0b1c');r(j+3,-37,3,34,'#322138')}
 poly(black,-82,-66,-63,-103,62,-103,82,-66)
 poly(gradient(-100,35,'#312550','#7e4284','#ff896d'),-76,-67,-61,-99,60,-99,76,-67)
 r(-61,-102,122,3,'#ffb48a')
 if(player){
 for(let j of [-54,17]){
 r(j,-84,38,19,black);r(j+4,-87,30,4,black);r(j+5,-85,26,2,trim)
 }
 r(-18,-98,30,6,black)
 }else r(-61,-103,122,8,red)
 for(let j of [-1,1]){
 c.save();c.scale(j,1)
 r(77,-75,23,9,black);r(84,-78,18,8,red);r(85,-78,16,2,bright)
 c.restore()
 }
 poly(black,-102,-54,-83,-72,83,-72,102,-54,98,-16,88,-10,-88,-10,-98,-16)
 poly(red,-100,-55,-82,-70,82,-70,100,-55,96,-22,-96,-22)
 poly(bright,-100,-54,-82,-70,82,-70,100,-54,94,-54,79,-67,-79,-67,-95,-54)
 r(-98,-56,196,4,bright)
 for(let j=0;j<4;j++)r(-51-j*2,-67+j*3,102+j*4,2,trim)
 r(-96,-50,192,25,black)
 for(let j=0;j<6;j++)r(-88,-48+j*4,176,1,'#442034')
 for(let l of [-82,-59,59,82]){
 for(let [size,color] of [[10,'#120d21'],[8,'#ff284b'],[6,player&&braking()?'#fff5b4':'#a3103b'],[4,'#ff592f']]){
 r(l-size,-38-size+2,size*2,size*2-4,color);r(l-size+2,-38-size,size*2-4,size*2,color)
 }}
 r(-4,-43,8,9,'#ffce44');r(-97,-26,194,5,red);r(-92,-21,184,8,trim)
 r(-47,-21,94,10,black);r(-22,-29,44,17,'#171124');r(-20,-27,40,13,'#fff1c1')
 if(w>75){c.textAlign='center';c.fillStyle='#280f40';c.font='15px Arcade';c.fillText(player?'ASTRA':'RUN',0,-16)}
 for(let j of [-80,-66,66,80]){
 r(j-6,-18,12,9,'#9692a0');r(j-4,-17,8,7,black)
 }
 c.restore()
}
const keys=new Set(),braking=()=>keys.has('arrowdown')||keys.has('s')
const throttle=()=>keys.has('arrowup')||keys.has('w')

const colors=['#ffc029','#0399c7','#dbdbdf','#943aff','#0cd8ae']
function populate(){
 traffic=[]
 for(let i=0;i<34;i++){
 const bus=i%7===1?lines[floor(i/7)%lines.length]:null
 const truck=[3,13,24].includes(i)?'cargo':[6,18,28].includes(i)?'tank':null
 const length=truck==='cargo'?20:truck==='tank'?17:bus?coachLength:0
 const cruise=truck?22:bus?24:22+((i*7)%13)
 const col=truck?['#cb4327','#2674ab','#e99b2b'][floor(i/10)]:colors[i%5]
 traffic.push({bus,truck,length,x:length?3.58:((i*5+floor(i/3))%3-1)*3.58,z:425-runUp+i*64,v:cruise,cruise,col})
 }
}
function pixelPass(){
 pc.drawImage(screenCanvas,0,0,pixels.width,pixels.height)
 ctx.drawImage(pixels,0,0,W,540)
}
let cover,wordmark
function createWordmark(){
 const saved=c
 wordmark=layer(156,73)
 const glyphs={
 A:['0011100','0111110','1100011','1100011','1111111','1100011','1100011'],
 G:['0111110','1111111','1100000','1101111','1100011','1111111','0111110'],
 R:['1111110','1111111','1100011','1111110','1111100','1101110','1100111'],
 U:['1100011','1100011','1100011','1100011','1100011','1111111','0111110'],
 L:['1100000','1100000','1100000','1100000','1100000','1111111','1111111'],
 T:['1111111','1111111','0011100','0011100','0011100','0011100','0011100']}
 function letters(word,left,top,s,colors){
 for(let [offset,pad,tint] of [[6,2,'#170d3e'],[3,2,'#170d3e'],[0,2,'#170d3e'],[5,0,'#a72b59'],[3,0,'#ee3f36'],[1,0,'#ffc549'],[0,0,null]]){
 let cursor=left
 for(let ch of word){
 if(ch===' '){cursor+=s*3;continue}
 glyphs[ch].forEach((row,j)=>[...row].forEach((bit,i)=>{
 if(bit==='1')for(let k=0;k<s;k++){
 let shift=floor((7*s-j*s-k)*.22)
 rect(cursor+i*s+shift-pad,top+j*s+k+offset-pad,s+2*pad,1+2*pad,tint||colors[j])
 }
 }))
 cursor+=s*8
 }
 }
 }
 for(let j=0;j<3;j++){
 rect(1,38+j*6,27-j*4,5,['#54ccff','#fff','#54ccff'][j])
 rect(124+j*4,38+j*6,30-j*4,5,['#54ccff','#fff','#54ccff'][j])
 }
 letters('AGARRA LA',13,8,2,['#fffef3','#fffef3','#d7ffff','#aff7ff','#83e1ff','#5fcfff','#52afff'])
 poly('#170d3e',95,9,100,0,113,0,104,9)
 rect(102,2,7,2,'#fff');rect(100,4,6,2,'#fff')
 letters('RUTA',10,29,4,['#fffce2','#fff6a6','#ffe467','#ffcc3b','#ffab21','#ff8323','#fc572d'])
 for(let j=0;j<3;j++){
 let n=135-10*j
 rect(12,67+j*2,n,2,['#51ccfc','#fffdeb','#51ccfc'][j])
 }
 c=saved
}
function coverArt(){
 const saved=c
 cover=layer(W,540)
 const compact=W<610,sx=W*(compact?.76:.74),sy=compact?247:202,r=min(82,W*.158)
 rect(0,0,W,540,gradient(0,300,'#10194e','#293383','#97509a','#fc7380','#ffb253','#ffe991'))
 const halo=c.createRadialGradient(sx,sy,r*.7,sx,sy,r*2)
 halo.addColorStop(0,'#ffb239c9');halo.addColorStop(1,'#ff802100');rect(0,0,W,320,halo)
 for(let y=-floor(r);y<=r;y++){
 let dx=Math.sqrt(r*r-y*y)
 if(y<0||y%10>floor(y*.075))rect(sx-dx,sy+y,dx*2,1,y<1?'#fffbd1':y<24?'#fff49e':'#ffdf69')
 }
 let n=101
 const rnd=()=>{n=n*16807%2147483647;return n/2147483647}
 for(let i=0;i<90;i++)rect(rnd()*W,rnd()*129,1,1,'#fffbd889')
 for(let i=0;i<18;i++){
 let a=rnd()*W,b=74+rnd()*139
 if(abs(a-sx)<r*.7)continue
 for(let j=0;j<8;j++){
 let x=a+j*8,h=3+floor(sin(j*.45)*rnd()*14)
 rect(x,b-h,12,h,'#ff9b9d65');rect(x,b,15,2,'#ffdcac9c')
 }}
 for(let j=0;j<3;j++)for(let a=0;a<W;a++){
 let h=floor(224+j*24+sin(a*.027+j*5)*11+cos(a*.069+j)*4+sin(a*.149)*2+25*cos((a-sx)/W*7)+rnd()*2)
 if(compact)h+=17
 rect(a,h,1,max(1,310-h),['#b05581','#743974','#392356'][j])
 if(j===0)rect(a,h,1,3+6*sin(a*.08)**2,'#e87983')
 }
 for(let i=0;i<120;i++)rect(rnd()*W,267+rnd()*23,2,2,i%3?'#ffc68c':'#ff837a')
 rect(0,292,W,248,gradient(292,248,'#ff9356','#753361','#201938','#130e2d'))
 c=saved
}
// Project the lane, shoulder and car against the same horizon.
function coverDrive(width,seconds){
 const compact=width<610
 const rear=compact?109:154
 const size=compact?min(width*.55,179):min(width*.275,242)
 const laneWidth=size*1.53
 const phase=seconds*.63
 const vanishing=width*(compact?.39:.57)
 const bend=sin(phase)
 const rearX=width*(compact?.50:.741)+size*.092*bend
 // Use the same centreline for both axles and the road markings.
 function lane(d){
 const q=d/rear
 return vanishing+(rearX-vanishing)*q+size*.8*bend*q*(1-q)/(1+q*q)
 }
 const scale=size/200
 const frontD=rear*920/(920+263)
 const slope=(lane(rear)-lane(frontD))/(rear-frontD)
 const heading=-Math.atan(slope*rear/(920*scale))
 const span=d=>d/rear*laneWidth
 const mid=d=>lane(d)-(compact?0:span(d)*.5)
 const half=d=>span(d)*(compact?.5:1)
 function projectCar(a,h,d){
 const sn=sin(heading),cs=cos(heading)
 const ratio=920/(920+d*cs-a*sn)
 return [(a*cs+d*sn)*ratio,(ratio-1)*rear/scale-h*ratio]
 }
 return {rear,size,lane,mid,half,heading,compact,travel:seconds*3.2,projectCar}
}
function drawCover(){
 if(!cover||cover.width!==W)coverArt()
 if(!wordmark)createWordmark()
 c.drawImage(cover,0,0)
 const drive=coverDrive(W,t)
 const {compact,travel}=drive
 for(let i=0;i<7;i++){
 let x=(W*(.54+i*.029)+t*7)%(W+130)-30,y=119+sin(i*4)*16+cos(i*.9+t)*4
 if(compact)y+=77
 let a=sin(t*3+i*1.6)*3
 poly('#51285c',x-6,y-a,x,y,x+6,y-a,x,y+2)
 }
 for(let d=1;d<248;d++){
 let y=292+d,mid=drive.mid(d),w=drive.half(d)
 // A single distance clock moves the dashes, curbs and reflector posts.
 const band=drive.rear*3/d+travel
 rect(mid-w-d*.10,y,w*2+d*.20,1,floor(band*2)%2?'#ff6436':'#ffecb3')
 rect(mid-w,y,w*2,1,d<10?'#886082':d<31?'#644767':d<65?'#483358':d<130?'#362a50':'#272042')
 for(let side of [-1,1]){
 const stripe=1+d*.032
 rect(mid+side*w*.935-stripe/2,y,stripe,1,'#ffd9a1')
 }
 if(!compact&&band%1<.52)rect(mid-d*.027,y,1+d*.054,1,'#ffe4bf')
 }
 for(let side of [-1,1]){
 for(let i=12;i>=0;i--){
 let d=drive.rear*3/(2*(i+1)-(travel%2)),x=drive.mid(d)+side*(drive.half(d)+d*.27)
 if(d>440||x<0||x>W)continue
 rect(x,292+d*.53,d*.063,d*.47,'#170e37')
 rect(x,292+d*.56,d*.065,d*.11,'#ffea99')
 }}
 let a=W*(compact?.1:.92),b=300,h=min(W*.215,99)
 c.save();c.translate(a,b);c.scale(h/80,h/80)
 for(let i=0;i<2;i++)poly('#191634',-2,-79,2,-79,14-i*24,0,10-i*24,0)
 for(let i=1;i<5;i++)rect(-i*2,-80+i*16,i*4,2,'#191634')
 c.translate(0,-79);c.rotate(t*.65)
 for(let j=0;j<12;j++){poly('#191634',0,0,5,-25,-4,-25);c.rotate(Math.PI/6)}
 c.restore()
 sorento(drive.lane(drive.rear),292+drive.rear,drive.size,drive)
 pixelPass()
 if(mode==='menu'){
 let width=compact?min(W*.94,398):min(W*.485,510),height=width*73/156
 let x=(compact?W*.50:W*.29)-width/2,y=(compact?141:204)-height/2
 c.drawImage(wordmark,Math.round(x),Math.round(y),Math.round(width),Math.round(height))
 for(let i=0;i<3;i++){
 let r=Math.max(0,Math.sin(t*2.7+i*2.1)-.62)*width*.057
 if(r<1)continue
 let xx=x+width*[.14,.86,.54][i],yy=y+height*[.44,.83,.13][i]
 rect(xx-r,yy,2*r,1.5,'white');rect(xx,yy-r,1.5,2*r,'white')
 }
 }
}
function draw(){
 if(mode==='menu'){drawCover();return}
 road()
 
 if(mode==='drive'&&z+runUp<14){
 let bottom=Y+1620*min(1,W/505)/(15-z-runUp)
 for(let row=0;row<3;row++){
 let a=bottom+row*7,unit=(a-Y)*F*11/(1620*min(1,W/505))/36
 for(let j=-18;j<18;j++)rect(project(15-z-runUp)+j*unit,a,unit,7,Math.abs(j+row)%2?'#fff':'#181328')
 }
 }
 let width=min(mode==='drive'?179:203,W*.42)
 sorento(center+(hit>.6?sin(t*84)*6:0),mode==='drive'?carY+(shoulder>0&&v>5?sin(87*t)*3:0):384,width*.88)
 if(mode!=='drive')pixelPass()
 if(mode==='drive'){
 if(spin>0||skid||(abs(x)>5.25&&v>2))for(let j=0;j<22;j++){
 let a=(t*2+j*.239)%1,side=j%2?1:-1
 c.globalAlpha=(1-a)*.78
 rect(center+side*width*(.32+.4*a)-turn*60*a,carY-8+a*70+12*sin(j*27),8+24*a,6+17*a,abs(x)>5.4?'#f7ce74':'#fff')
 }
 c.globalAlpha=1

 pixelPass()
 const rpm=v/71
 c.save();c.translate(W/2,446)
 let scale=min(1,W/276)
 c.scale(scale,scale)
 rect(-125,-4,250,32,'#100e31ee')
 c.font='26px Arcade';c.textAlign='left'
 c.fillStyle='#fff'
 c.fillText(String(kmh()).padStart(3,'0')+' km/h',-117,17)
 for(let i=0;i<15;i++)rect(-15+i*6,5,4,14,i>=rpm*15?'#453e66':i<13?'#52ffed':'#ffcf46')
 for(const [size,col] of [[16,'#e13437'],[13,'#fff9ea']]){
 rect(101-size,12-size+5,size*2,size*2-10,col)
 rect(106-size,12-size,size*2-10,size*2,col)
 rect(103-size,14-size,size*2-4,size*2-4,col)
 }
 c.fillStyle='#141332';c.font='18px Arcade';c.textAlign='center'
 c.fillText('110',101,18,23)
 c.restore()
 if(countdown>-.72)lights()
 else if(msg<=0&&decisionAhead())drawChoice()
 else if(sceneNo&&z-stage*1500-scenes[sceneNo].at>90&&z-stage*1500-scenes[sceneNo].at<285&&msg<=0){
 const place=scenes[sceneNo]
 let width=min(250,W*.88)
 rect((W-width)/2,109,width,26,'#341d29ec')
 rect((W-width)/2,109,4,26,'#ffdc62')
 c.fillStyle='#fff5ca';c.textAlign='center';c.font='21px Arcade'
 c.fillText(place.name,W/2,129,width-10)
 }
 if(countdown<=0&&countdown>-.84&&throttle()){
 for(let j=0;j<48;j++){
 let p=-countdown,side=j%2?1:-1
 rect(W/2+side*(85+p*(60+j*13)),166-j%9*17*p+355*p*p,5,6,['#fff','#45efff','#ffe142'][j%3])
 }
 }
 if(hit>.77)rect(0,0,W,540,'#ff564933')
 }
}
let audio,master,engine,volume,muted=false,beat=0,tick=0
function audioOn(){
 if(!window.AudioContext)return
 if(!audio){
 audio=new AudioContext()
 master=audio.createGain();master.connect(audio.destination)
 volume=audio.createGain();volume.gain.value=0;volume.connect(master)
 engine=audio.createOscillator();engine.type='sawtooth';engine.connect(volume);engine.start()
 }
 audio.resume();master.gain.value=muted?0:1
}
function note(freq,end,duration,amp=.04,type='triangle'){
 if(!audio||muted)return
 let o=audio.createOscillator(),g=audio.createGain(),now=audio.currentTime
 o.type=type;o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(end,now+duration)
 g.gain.value=amp;g.gain.exponentialRampToValueAtTime(.0001,now+duration)
 o.connect(g).connect(master);o.start();o.stop(now+duration)
}
const radioNames=['Brisa FM','Neón 88','Ruta 9']
$('radio').onclick=()=>{
 station=(station+1)%3;beat=tick=0
 $('radio').textContent='♫ '+radioNames[station]
 audioOn();resetMix();if(audio)previewUntil=audio.currentTime+8
}
// Original 16-bar arrangements. Each phrase changes the lead, bass and drum fills.
const tunes=[
 {bpm:112,key:41,chords:[[0,4,7,11],[2,5,9,12],[4,7,11,14],[-3,0,4,7],[0,4,7,11],[4,7,11,14],[2,5,9,12],[-5,-1,2,5]],
  lead:[[0,16,3],[3,19,2],[6,21,4],[11,19,2],[14,16,2],[18,12,4],[23,14,2],[26,16,5]],
  answer:[[0,21,5],[6,19,2],[8,16,2],[11,14,4],[16,12,2],[19,16,3],[24,14,5]],
  bass:[0,3,6,10,12,15],chops:[2,7,10,14],kick:[0,6,8,11]},
 {bpm:126,key:45,chords:[[0,3,7,10],[-4,0,3,7],[-2,2,5,8],[-5,-2,2,5],[0,3,7,10],[3,7,10,14],[-4,0,3,7],[-2,2,5,10]],
  lead:[[0,12,2],[4,19,3],[8,15,2],[11,14,3],[16,12,2],[20,15,2],[22,19,2],[26,22,4]],
  answer:[[1,24,3],[6,22,3],[10,19,2],[14,15,4],[20,17,3],[24,14,2],[28,12,3]],
  bass:[0,2,4,6,8,10,12,14],chops:[2,6,10,14],kick:[0,4,8,12]},
 {bpm:102,key:43,chords:[[0,4,7,12],[-5,-1,2,7],[-3,0,4,7],[-7,-3,0,4],[0,4,7,11],[-3,0,4,7],[-7,-3,0,4],[-5,-1,2,5]],
  lead:[[0,19,4],[5,16,2],[8,14,3],[12,12,3],[16,14,2],[19,16,2],[22,19,3],[27,21,4]],
  answer:[[0,16,3],[4,12,2],[7,9,3],[12,12,4],[18,16,3],[23,14,3],[26,12,5]],
  bass:[0,5,8,11,14],chops:[3,6,11,14],kick:[0,3,8,10]}
]
let mixBus,hatNoise,previewUntil=0
function resetMix(){
 beat=tick=previewUntil=0
 if(!audio)return
 if(mixBus){
 const old=mixBus
 old.gain.setTargetAtTime(0,audio.currentTime,.018)
 setTimeout(()=>old.disconnect(),350)
 }
 mixBus=audio.createGain();mixBus.gain.value=.78;mixBus.connect(master)
 if(!hatNoise){
 hatNoise=audio.createBuffer(1,Math.floor(audio.sampleRate*.24),audio.sampleRate)
 const data=hatNoise.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 }
}
function voice(at,midi,length,level,type='triangle',end=0){
 const env=audio.createGain(),noise=type==='hat'||type==='snare'
 let source
 if(noise){
 source=audio.createBufferSource();source.buffer=hatNoise
 const filter=audio.createBiquadFilter();filter.type='highpass';filter.frequency.value=type==='hat'?6900:1600
 source.connect(filter).connect(env)
 }else{
 source=audio.createOscillator();source.type=type
 source.frequency.setValueAtTime(440*2**((midi-69)/12),at)
 if(end)source.frequency.exponentialRampToValueAtTime(end,at+length*.68)
 source.connect(env)
 }
 env.gain.setValueAtTime(.0001,at)
 env.gain.linearRampToValueAtTime(level,at+(noise?.002:.007))
 env.gain.exponentialRampToValueAtTime(level*.38,at+length*.61)
 env.gain.exponentialRampToValueAtTime(.0001,at+length)
 env.connect(mixBus);source.start(at);source.stop(at+length+.01)
}
function sequence(){
 if(!audio||muted)return
 if(!mixBus)resetMix()
 const song=tunes[station],unit=15/song.bpm,now=audio.currentTime
 if(tick<now-.09)tick=now+.01
 while(tick<now+.12){
 const step=beat%16,bar=floor(beat/16)%16,chord=song.chords[bar%8],key=song.key
 const at=max(now,tick)+(step%2&&station!==1?.012:0)
 const breakdown=bar===8||bar===9
 if(!breakdown&&song.kick.includes(step))voice(at,49,.19,.28,'sine',43)
 if(!breakdown&&(step===4||step===12||bar%4===3&&step===15)){
 voice(at,55,.11,.08,'sine',125);voice(at,0,.145,.075,'snare')
 }
 if(step%2===0||bar%4===3&&step>11)voice(at,0,step%4===2?.095:.041,step%4===2?.031:.016,'hat')
 if(song.bass.includes(step)){
 const root=key+chord[0]+(step===6||step===14?12:step===11||step===10&&station===0?7:0)
 voice(at,root,unit*2.35,.174);voice(at,root+12,unit*1.35,.048,'sine')
 }
 if(step===0)for(const n of chord)voice(at,key+n+12,unit*15,.027,'sine')
 if(song.chops.includes(step))chord.slice(1).forEach((n,i)=>voice(at+i*.009,key+n+12,unit*1.86,.033))
 if(station===1&&bar>=4)voice(at,key+24+chord[step%4],unit*.93,.012,'square')
 const phrase=bar%4<2?song.lead:song.answer
 for(const [pos,n,len] of phrase)if(beat%32===pos){
 const pitch=key+n+12+(bar===12||bar===13?12:0)
 voice(at,pitch,unit*len,.071)
 voice(at,pitch+12,unit*len*.7,station===1?.013:.018,station===1?'square':'sine')
 voice(at+unit*3,pitch,unit*len*.85,.017,'sine')
 if(bar>=4&&!breakdown)voice(at,pitch-12,unit*len,.033)
 }
 beat++;tick+=unit
 }
}
function music(){
 if(!audio)return
 engine.frequency.setTargetAtTime(35+(countdown>0&&throttle()?.7+.15*sin(t*16):v/topSpeed)*88,audio.currentTime,.065)
 volume.gain.setTargetAtTime(throttle()&&!braking()?.016:.007,audio.currentTime,.06)
 if(countdown<=0)sequence()
}
// Each segment is compressed to 1500 game units. Distances are approximate road kilometres.
// The first three forks use the original approach paths. Later legs use the road network.
const atlas=[
 ['CÓRDOBA',700,1,[232,119,215,107,196,104,181,91]],
 ['MAR DEL PLATA',410,0,[232,119,229,128,235,135,231,148]],
 ['TUCUMÁN',590,1,[181,91,178,78,185,69,166,54]],
 ['PARANÁ',390,0,[181,91,196,86,209,89,217,84]],
 ['SANTA ROSA',700,1,[231,148,212,137,191,137,164,130]],
 ['BAHÍA BLANCA',460,0,[231,148,222,155,201,155,193,151]],
 ['SALTA',310,1,[166,54,164,46,171,38,164,32]],
 ['JUJUY',350,1,[166,54,177,49,179,35,172,20]],
 ['CORRIENTES',590,0,[217,84,213,74,225,66,225,49]],
 ['POSADAS',760,0,[217,84,237,79,240,65,257,50]],
 ['MENDOZA',790,1,[164,130,148,120,139,112,139,93]],
 ['SAN LUIS',530,1,[164,130,170,114,158,103]],
 ['BARILOCHE',960,1,[193,151,179,158,145,158,133,173,113,180]],
 ['PTO. MADRYN',690,0,[193,151,186,165,164,175,155,193]],
 ['EL CALAFATE',1200,1,[113,180,118,208,109,225,112,248]],
 ['USHUAIA',1700,0,[155,193,142,209,148,222,133,250,134,264,139,277,151,284]]
].map(([name,km,land,path],id)=>({name,km,land:!!land,path,id}))

let explored={}
try{explored=JSON.parse(localStorage.sunsetArgentinaV2||'{}')||{}}catch{}
function choices(i){return i===0?2+first*2:6+first*4+(routes[0]>0?2:0)}
function decisionAhead(){
 return z<0?(-z<=signLead+66?-z:0):stage<atlas.length-2&&z>=(stage+1)*1500-signLead-66?(stage+1)*1500-z:0
}
function selectedSide(){return openingSide?(x<0?-1:1):(x>.15?1:-1)}
function destinations(gate){
 if(!gate)return ['CENTRO','COSTA']
 if(gate===1)return first?['CENTRO','SUR']:['NORTE','MESOPOTAMIA']
 if(gate>=3)return offers.map(l=>l.name)
 let j=choices(1)
 return [atlas[j].name,atlas[j+1].name]
}
function drawChoice(){
 const names=destinations(z<0?0:stage+1),side=selectedSide()
 c.save();c.translate(W/2,104)
 const scale=min(1,W/384)
 c.scale(scale,scale)
 rect(-178,0,356,42,'#171332')
 for(let j of [-1,1]){
 const col=j<0?'#ffe272':'#83faff',active=j===side
 rect(j*87-85,4,170,30,active?col:'#342853')
 c.fillStyle=active?'#171332':col;c.textAlign='center';c.font='23px Arcade'
 c.fillText(names[j<0?0:1],j*79,26,131)
 if(stage>=2){
 const option=offers[j<0?0:1]
 rect(j*87-36,40,72,19,'#171332')
 c.fillStyle=col;c.font='16px Arcade'
 c.fillText(option.km+' km',j*87,55,67)
 }
 c.fillStyle=active?'#171332':col
 poly(c.fillStyle,j*165,10,j*165,22,j*161,22,j*161,17,j*152,26,j*149,23,j*158,14,j*153,14,j*153,10)
 }
 const extent=172*min(1,decisionAhead()/signLead)
 rect(-extent,36,extent*2,4,side<0?'#ffe272':'#83faff')
 c.restore()
}
// Schematic two-way corridors. Intermediate points keep the map on land.
// Kilometres are approximate, independent of the arcade timer.
function roadNetwork(){
 const roads=atlas.map(()=>atlas.map(()=>null))
 function link(i,j,km,via=[]){
 const path=[...atlas[i].path.slice(-2),...via,...atlas[j].path.slice(-2)]
 const reverse=[]
 for(let a=path.length-2;a>=0;a-=2)reverse.push(path[a],path[a+1])
 roads[i][j]={km,path,via:[]}
 roads[j][i]={km,path:reverse,via:[]}
 }
 for(const [id,parent] of [0,0,1,1,2,2,3,3,4,4,5,5,12,13].entries()){
 const l=atlas[id+2]
 link(parent,l.id,l.km,l.path.slice(2,-2))
 }
 const links=[
 [0,4,610,[176,112]],[0,11,420,[168,92]],[0,10,650,[161,88]],
 [0,8,900,[201,67,211,65]],[0,1,1110,[199,109,218,122]],
 [1,3,840,[224,122,213,104]],[2,8,810,[187,54,213,48]],
 [2,10,970,[151,61,141,77]],[2,11,850,[164,74,164,92]],
 [3,4,740,[204,102,181,121]],[3,5,830,[205,108,193,131]],
 [4,5,320,[181,141]],[4,12,990,[152,153,132,161]],
 [4,13,960,[173,159,156,176]],[6,7,95],[6,8,840,[183,45,208,46]],
 [7,8,930,[192,39,212,44]],[8,9,310,[238,53,249,50]],
 [10,11,260,[148,102]],[10,12,1220,[138,122,124,147,119,164]],
 [12,13,850,[128,178,143,190]],[13,14,1370,[139,210,143,222,128,245]],
 [14,15,880,[134,259,139,276]]
 ]
 for(const edge of links)link(...edge)
 // Precompute shortest paths, including connections between distant remaining regions.
 for(let k=0;k<atlas.length;k++)for(let i=0;i<atlas.length;i++)for(let j=0;j<atlas.length;j++){
 const a=roads[i][k],b=roads[k][j]
 if(i===j||!a||!b||roads[i][j]&&roads[i][j].km<=a.km+b.km)continue
 roads[i][j]={km:a.km+b.km,path:a.path.concat(b.path.slice(2)),via:[...a.via,k,...b.via]}
 }
 return roads
}
const corridors=roadNetwork()
let itinerary=[],offers=[]
function nextStops(list){
 const current=list.at(-1),visited=new Set(list.map(l=>l.id))
 // Give the player a chance to keep exploring a region before heading back out.
 const region=[0,0,1,2,0,0,1,1,2,2,3,3,4,4,4,4]
 const rank=l=>l.km+400*l.via.filter(id=>!visited.has(id)).length
 -(region[current.id]===region[l.id]?500:0)
 -(current.id===9&&[2,6,7].includes(l.id)?200:0)
 const options=atlas.filter(l=>!visited.has(l.id)).map(l=>({...l,...corridors[current.id][l.id]}))
 // Prefer short trips without bypassing a pending destination. West goes on the left.
 return options.sort((a,b)=>rank(a)-rank(b)).slice(0,2)
 .sort((a,b)=>a.path.at(-2)-b.path.at(-2)||a.path.at(-1)-b.path.at(-1))
}
function commitLeg(side){
 if(side)routes.push(side)
 if(routes.length<2)return
 if(!itinerary.length)itinerary=legs()
 else itinerary.push(offers[side>0?1:0])
 offers=nextStops(itinerary)
}
function legs(){return itinerary.length?itinerary:[atlas[first],...routes.map((r,i)=>atlas[choices(i)+(r>0?1:0)])]}
function resetRoute(){itinerary=[];offers=[];routes=[]}
function mapNetwork(){
 if(!itinerary.length)return atlas
 const network=[...itinerary,...offers]
 const seen=new Set(network.map(l=>l.id))
 // Connect the remaining markers for the dashed map without choosing a future itinerary.
 while(seen.size<atlas.length){
 let best=null
 for(const from of seen)for(const l of atlas){
 if(seen.has(l.id))continue
 const road=corridors[from][l.id]
 if(!best||road.km<best.km)best={id:l.id,...road}
 }
 seen.add(best.id);network.push(best)
 }
 return network
}
function bonus(gate){return gate<4?24:gate<7?22:gate<10?21:20}
const topSpeed=71
function kmh(){return Math.round(v*110/topSpeed)}
function flags(){return clamp(floor(z/1500),0,atlas.length)}

function progress(i){return clamp(z/1500-i,0,1)}
function kilometres(){return Math.round(legs().reduce((s,l,i)=>s+l.km*progress(i),0))}
function travelled(){return ['BUENOS AIRES',...legs().filter((l,i)=>progress(i)===1).map(l=>l.name)]}
function coverage(){
 const total=atlas.reduce((sum,l)=>sum+l.km,0)
 const done=atlas.reduce((sum,l)=>sum+(explored[l.name]||0),0)
 return done>=total?100:Math.floor(done/total*100)
}
let mapTime=0,previousRoads={},terrain=null,historyPaths={},reportRoads=[]
try{historyPaths=JSON.parse(localStorage.kiaTourPaths||'null')||{}}catch{}
function rememberRoad(l,portion){
 if(portion<=0)return
 const key=l.path.join(',')
 historyPaths[key]=max(historyPaths[key]||0,portion)
}
if(!Object.keys(historyPaths).length)for(const l of atlas)rememberRoad(l,(explored[l.name]||0)/l.km)
function report(){
 reportRoads=mapNetwork()
 previousRoads={...explored}
 previousRoads.paths={...historyPaths}
 legs().forEach((l,i)=>rememberRoad(l,progress(i)))
 try{localStorage.kiaTourPaths=JSON.stringify(historyPaths)}catch{}
 legs().forEach((l,i)=>explored[l.name]=max(explored[l.name]||0,progress(i)*atlas[l.id].km))
 try{localStorage.sunsetArgentinaV2=JSON.stringify(explored)}catch{}
 const won=mode==='won'
 $('outcome').textContent=won?'¡VUELTA COMPLETA!':'TIEMPO AGOTADO'
 $('mileage').textContent=kilometres().toLocaleString('es-AR')+' KM'
 $('journey').textContent=won?'¿Superás tus '+points().toLocaleString('es-AR')+' puntos?':z<0?'¡La ruta te espera!':'Próximo desafío · '+legs()[stage].name
 shareFile=null
 mapTime=0;renderMap()
}
$('replay').onclick=()=>{mapTime=0;renderMap()}
function mapBase(){
 const saved=c
 terrain=layer(370,300)
 rect(0,0,370,300,'#102753')
 for(let j=0;j<370;j+=16)rect(j,0,1,300,'#162f5a')
 for(let j=0;j<300;j+=16)rect(0,j,370,1,'#162f5a')
 for(let i=0;i<80;i++)rect((i*137)%370,(i*43)%300,4,1,'#2c5484')
 // Scanline coastline, mountains, plains and ice.
 const outline=[151,24,164,9,175,15,186,10,208,27,222,39,216,47,236,48,249,51,265,36,270,46,256,57,246,61,239,73,230,79,230,93,226,104,229,115,239,122,235,130,243,135,237,147,224,153,196,156,194,163,189,170,175,176,160,174,157,182,163,185,173,183,173,191,164,189,158,198,154,207,144,210,144,217,155,221,157,229,146,238,141,248,144,254,137,261,142,268,131,271,122,267,110,269,101,263,106,254,98,250,101,239,97,229,104,221,101,207,108,197,105,185,111,172,111,160,120,152,119,141,128,134,126,126,133,117,127,99,131,88,124,80,136,68,135,59,148,49,143,39,151,35]
 function island(points){
 for(let y=4;y<294;y+=2){
 let xs=[]
 for(let i=0;i<points.length;i+=2){
 let j=(i+2)%points.length,a=points[i+1],b=points[j+1]
 if((a<=y)!==(b<=y))xs.push(2*Math.round((points[i]+(points[j]-points[i])*(y-a)/(b-a))/2))
 }
 xs.sort((a,b)=>a-b)
 for(let j=0;j<xs.length;j+=2){
 let l=xs[j],r=xs[j+1]
 rect(l-2,y,r-l+4,4,'#64d6ed')
 for(let x=l;x<r;x+=2){
 let noise=sin(x*21+y*81)*3+sin(y/7+x/11)*5
 let col=y+noise<54?'#af733c':y+noise<159?'#23745d':y+noise<235?'#886444':'#4085a0'
 if(x<l+9&&y<266)col=noise>1?'#ac9c87':'#635b6d'
 else if(x>210&&y<110)col='#1e6559'
 rect(x,y,2,2,col)
 }
 }}}
 island(outline);island([133,274,145,276,157,286,169,290,133,288])
 island([211,257,220,254,213,263,207,262]);island([220,262,229,255,231,261,223,264])
 for(let i=0;i<21;i++){
 let y=33+i*11,x=150-i*2.35+sin(i*4)*3
 for(let j=0;j<6;j++)rect(x-j,y+j*2,j*2+2,2,j<2?'#f9f8cf':j<4?'#a29ca3':'#63566e')
 }
 rect(15,14,39,24,'#65d6ff');rect(15,22,39,8,'#fff');rect(32,23,6,6,'#ffd44a')
 
 c=saved
}
function linePath(path,amount,ink,size,dashed=false){
 let steps=[]
 for(let a=2;a<path.length;a+=2){
 let x=path[a-2],y=path[a-1],dx=path[a]-x,dy=path[a+1]-y
 let n=Math.ceil(Math.hypot(dx,dy))
 for(let i=0;i<n;i++)steps.push([Math.round(x+i*dx/n),Math.round(y+i*dy/n)])
 }
 steps.push(path.slice(-2))
 let last=floor((steps.length-1)*clamp(amount,0,1))
 for(let i=0;i<=last;i++)if(!dashed||i%7<4)rect(steps[i][0]-size/2,steps[i][1]-size/2,size,size,ink)
 return steps[last]
}
function renderMap(){
 if(!terrain)mapBase()
 const saved=c;c=$('map').getContext('2d')
 c.drawImage(terrain,0,0);c.textAlign='left';c.fillStyle='#ffebae';c.font='16px Arcade';c.fillText('ARGENTINA',15,55,72)
 const current=legs(),elapsed=max(0,(mapTime-.3)/min(1.32,8/(flags()+1)))
 const network=reportRoads
 for(const l of network)linePath(l.path,1,'#070d26',6)
 for(const l of network)linePath(l.path,1,'#eee3ff',2,true)
 for(const [key,portion] of Object.entries(previousRoads.paths||{})){
 const path=key.split(',').map(Number)
 if(path.length>=4&&path.length%2===0&&path.every(Number.isFinite))linePath(path,portion,'#43ffff',3)
 }
 let tip=[232,119]
 current.forEach((l,i)=>{
 let portion=min(progress(i),elapsed-i)
 if(portion>0)tip=linePath(l.path,portion,'#ffdf36',4)
 })
 const labels=[
 [171,86,'right'],[244,153],[155,58,'right'],[232,92],[152,135,'right'],[202,171],
 [153,36,'right'],[188,20],[237,39],[271,55],[126,97,'right'],[146,115,'right'],
 [103,185,'right'],[170,199],[102,251,'right'],[165,289],[245,121]]
 const nodes=atlas.concat([{name:'BUENOS AIRES',path:[232,119]}])
 nodes.forEach((l,i)=>{
 let [x,y]=l.path.slice(-2),[lx,ly,align='left']=labels[i]
 let index=current.findIndex(item=>item.id===l.id)
 const reached=i===atlas.length||index>=0&&elapsed>=index+1&&progress(index)===1
 const col=reached?'#ffe751':previousRoads[l.name]>=l.km?'#43ffff':'#eee3ff'
 rect(x-5,y-5,10,10,'#071334');rect(x-3,y-3,6,6,col)
 c.textAlign=align;c.font='16px Arcade'
 c.lineWidth=3;c.strokeStyle='#071334';c.strokeText(l.name,lx,ly,99)
 c.fillStyle=col;c.fillText(l.name,lx,ly,99)
 })
 let [x,y]=tip
 if(mapTime%1<.7){rect(x-6,y-6,12,12,'#ffcb36');rect(x-4,y-4,8,8,'#fa302c')}
 rect(x-2,y-2,4,4,'#fff')
 c=saved
}

// Sample the road itself, away from junctions. Only the two strongest signed
// changes of heading in separate sections of each leg get a marked apex.
let bends=[],cleanTurns=0
function prepareBends(){
 bends=[ [388,584],[832,1036] ].map(([lo,hi])=>{
 let apex=0,turnRate=0
 for(let offset=lo;offset<=hi;offset+=4){
 const s=stage*1500+offset,rate=(slope(s+36)-slope(s-36))/72
 if(abs(rate)>abs(turnRate)){turnRate=rate;apex=s}
 }
 const speed=abs(turnRate)>.007?80:abs(turnRate)>.004?85:90
 let warning=apex-112
 if(warning-stage*1500===316||warning-stage*1500===736)warning-=12
 return {apex,warning,dir:Math.sign(turnRate),speed,target:speed*topSpeed/110,clean:true,done:false}
 })
}
function upcomingBend(){return bends.find(b=>!b.done&&z>=b.apex-184&&z<b.apex+36)}
function bendSign(px,y,s,b){
 // A roadside warning, fixed to the world. Tighter bends use a sharper arrow.
 c.save();c.translate(px+7.25*s,y);c.scale(s,s)
 c.fillStyle='#22203a';c.fillRect(-.08,-3,.16,3)
 c.fillStyle='#d7e2dc';c.fillRect(-.04,-2,.05,2)
 c.translate(0,-3.04);c.scale(b.dir,1)
 for(const [w,col] of [[1.52,'#241930'],[1.43,'#ffde45'],[1.32,'#241930'],[1.23,'#ffde45']]){
 poly(col,-w,0,0,-w,w,0,0,w)
 }
 const ink='#20162d'
 if(b.speed===80){
 poly(ink,-.52,.62,-.52,-.36,.2,-.36,.2,-.65,.78,-.19,.2,.27,.2,-.02,-.18,-.02,-.18,.62)
 }else{
 const h=b.speed===85?.12:.35
 poly(ink,-.52,.6,-.52,h,-.38,h-.34,.06,-.48,-.17,-.68,.64,-.68,.64,.12,.32,-.2,-.09,h-.09,-.18,h+.08,-.18,.6)
 }
 c.restore()
}
function startSpin(side){
 spin=1.16;spinSide=Math.sign(side)||1;hit=2;skid=true;shoulder=0
 note(890,96,.86,.06,'sawtooth');message('¡TROMPO!')
}
function lights(){
 c.save();c.translate(W/2,173)
 let size=min(1,W/330);c.scale(size,size)
 rect(-147,-57,294,119,'#0e1336');rect(-144,-54,288,4,'#68eaff')
 for(let j=0;j<12;j++)for(let row=0;row<2;row++)if((j+row)%2)for(let side of [-1,1])rect(side*1*(83+j*5)-(side<0?5:0),-40+row*5,5,5,'#fff')
 c.textAlign='center';c.font='22px Arcade';c.fillStyle='#fff'
 c.fillText('BUENOS AIRES',0,-29)
 for(let i=0;i<3;i++){
 let on=countdown<=3-i
 for(let [r,col] of [[22,'#060817'],[18,!on?'#47223c':countdown>0?'#fa203d':'#3bfd8a'],[12,!on?'#361a36':countdown>0?'#ff6460':'#baff6a']]){
 c.beginPath();c.arc((i-1)*63,1,r,0,Math.PI*2);c.fillStyle=col;c.fill()
 }}
 c.fillStyle='#ffec50';c.font='30px Arcade'
 c.fillText(countdown>0?'LARGADA EN '+Math.ceil(countdown):'¡YA!',0,49);c.restore()
}
function message(text){$('notice').textContent=text;msg=1.65}
function setMode(m){
 mode=m;keys.clear()
 const ended=m==='won'||m==='lost'
 $('summary').hidden=!ended
 document.body.classList.toggle('finished',ended);$('home').hidden=m==='menu'||m==='drive'
 $('paint').hidden=m!=='menu';document.body.classList.toggle('cover',m==='menu')
 $('actions').hidden=m!=='lost'&&m!=='won'
 $('gameName').hidden=m!=='menu'
 $('tagline').hidden=m==='drive'||m==='pause'
 $('tagline').textContent=m==='menu'?'Nueva Kia Sorento':'Kia Sorento · Agarrá la Ruta'
 document.querySelectorAll('.active').forEach(b=>b.classList.remove('active'))
 let play=m==='drive'
 document.body.classList.toggle('racing',play)
 $('bar').hidden=$('hud').hidden=$('pause').hidden=!play
 $('gameName').hidden=m!=='menu';$('go').hidden=play
 if(!play&&volume){volume.gain.cancelScheduledValues(audio.currentTime);volume.gain.value=0}
 if(m!=='pause'&&m!=='drive'||previewUntil)resetMix()
 if(play){message('');msg=0;return}
 if(m==='menu'){$('notice').textContent='';$('go').textContent='JUGÁ AHORA ▸';return}
 $('go').textContent=m==='pause'?'SEGUÍ ▸':'VOLVÉ A JUGAR ▸'
 let score=points()
 if(ended){
 record=max(record,score)
 try{localStorage.sorentoManualBest=record}catch{}
 report()
 if(audio&&!muted)(m==='won'?[60,64,67,72,76,79,84]:[67,64,60,62]).forEach((n,i)=>voice(audio.currentTime+.14*i,n,.65,.085))
 }
 $('notice').textContent=m==='pause'?'PAUSA':(m==='won'?'¡LLEGASTE!':'SE TERMINÓ EL TIEMPO')+'\n'+score+' PTS · '+passed+' SOBREPASOS\nRÉCORD '+record
}
function start(){
 audioOn()
 if(mode==='pause'){setMode('drive');return}
 drift=0;resetRoute();yaw=0;first=openingSide=x=turn=stage=hit=passed=0;z=-runUp;time=departureTime;countdown=3;spin=shoulder=0;skid=false;v=0;makeSky();populate()
 cleanTurns=0;prepareBends()
 setMode('drive');refreshHUD();note(360,360,.23,.09,'square')
}
function pause(){if(mode==='drive')setMode('pause');else if(mode==='pause')start()}
function update(dt){
 t+=dt
 if(mode==='menu'){if(audio&&audio.currentTime<previewUntil)sequence();return}
 if(mode!=='drive')return
 music(dt);let previous=countdown;countdown-=dt
 if(countdown>0){if(Math.ceil(previous)!==Math.ceil(countdown))note(360,360,.23,.09,'square');return}
 if(previous>0){note(860,860,.56,.11,'square');beat=tick=0}
 if(time<=dt){dt=time;time=0}else time-=dt
 hit-=dt;msg-=dt
 if(msg<0)$('notice').textContent=''
 let left=keys.has('arrowleft')||keys.has('a'),right=keys.has('arrowright')||keys.has('d')
 turn+=((right-left)-turn)*min(1,dt*9)
 const brake=braking(),gas=throttle()&&!brake
 const off=abs(x)>5.25
 const limit=off?22:topSpeed
 const bend=upcomingBend()
 const apex=bend?z-bend.apex:Infinity
 if(bend&&apex>=-46&&(off||hit>0||spin>0))bend.clean=false
 if(spin>0){
 spin=max(0,spin-dt)
 v=max(0,v-40*dt)
 x*=Math.exp(-dt*1.6);drift=turn=yaw=0
 }else{
 if(brake)v=max(0,v-38*dt)
 else if(v>limit)v=max(limit,v-dt*27)
 else if(gas)v=min(limit,v+(17-v*.105)*dt)
 else v=max(0,v-(4.8+.065*v)*dt)
 let curve=(slope(z+15)-slope(z))/15
 // Above the advisory speed, front grip falls and the car runs wide.
 // Grip returns progressively after the apex, so the exit can be taken on power.
 let slip=0
 if(bend&&abs(apex)<36){
 const load=blend((apex+36)/26)*(1-blend((apex+3)/39))
 slip=load*clamp((v-bend.target-1)/10,0,1)
 if(slip>0)v=max(bend.target,v-slip*dt*24)
 if(apex>=-15&&apex<=0&&(kmh()>bend.speed+2||v<bend.target-8))bend.clean=false
 }
 skid=slip>.28||abs(turn)>.6&&v>46&&brake
 const steering=turn*(6.4+v*.063)*(1-.48*slip)
 const push=curve*v*v*.18+(bend?bend.dir*slip*9:0)
 drift+=(steering-push-drift)*min(1,dt*(skid?7:16))
 yaw+=((turn*(skid?.34:.22)+clamp(curve*7,-.06,.06))-yaw)*(1-Math.exp(-dt*8))
 x+=dt*drift*min(1,v/12)
 x=clamp(x,-6.5,6.5)
 shoulder=abs(x)>5.25?shoulder+dt:0
 if(shoulder>0&&hit<=0){
 if(shoulder===dt&&v>14){note(106,45,.28,.05,'sawtooth');message('¡BANQUINA!');msg=.6}
 if((abs(x)>6.15&&v>43)||(shoulder>.34&&v>48))startSpin(x)
 }
 }
 z+=v*dt
 if(time<=0&&z<(stage+1)*1500){setMode('lost');note(245,55,.7);return}

 for(let car of traffic){
 let speed=car.cruise
 for(const ahead of traffic){
 if(car.x!==ahead.x||ahead.z<=car.z)continue
 const gap=ahead.z-car.z-(car.length||4)
 if(gap<36)speed=min(speed,ahead.v+max(0,gap-12)*.45)
 }
 car.v=min(speed,car.v+dt*4)
 car.z+=car.v*dt
 let d=car.z-z-8.22*min(1,W/505)
 let split=junction(car.z)
 let otherRoad=car.exit&&split&&(split.gate||-1)===car.exit&&split.spread>3
 const tail=d+car.length
 if(d>10||tail< -5||abs(x-car.x)>2.6)car.contact=false
 if(!otherRoad&&!car.contact&&d<3.6&&tail> -3.6&&abs(x-car.x)<(car.length?2.23:1.92)&&hit<=0){
 if(v-car.v>33&&abs(x-car.x)<1.25)startSpin(x-car.x)
 else{hit=1;v=min(v,18);note(130,20,.4,.15,'sawtooth');message('¡CUIDADO!')}
 car.contact=car.bump=true
 }
 if(tail< -4&&!car.done){car.done=true;if(!otherRoad&&!car.bump){passed++}}
 if(d< -80){
 car.exit=0;car.z+=2176;car.done=car.bump=false
 car.x=car.length?3.58:car.x===3.58?-3.58:car.x+3.58
 // Avoid spawning a vehicle inside a slower convoy.
 while(traffic.some(o=>o!==car&&o.x===car.x&&abs(o.z-car.z)<40))car.z+=42
 }
 }
 if(bend&&z>=bend.apex+36){
 bend.done=true
 if(bend.clean&&hit<=0&&spin<=0&&abs(x)<=5.25){
 cleanTurns++;time+=.5
 message('¡CURVA LIMPIA!  +0,5 S');msg=.95
 note(660,990,.17,.05,'square')
 }
 }
 if(!openingSide&&z>=0){
 openingSide=selectedSide()
 first=openingSide>0?1:0
 for(let car of traffic)if(car.z>0&&car.z<300&&(car.x<0?-1:1)!==openingSide)car.exit=-1
 makeSky()
 message(first?'COSTA · MAR DEL PLATA':'CENTRO · CÓRDOBA')
 }
 if(z>=(stage+1)*1500){
 const gate=(stage+1)*1500
 if(stage+1===atlas.length){z=gate;setMode('won');note(330,1320,.7);return}
 const choice=stage<atlas.length-2?selectedSide():0
 if(choice){
 for(let car of traffic)if(car.z>gate&&car.z<gate+300&&(car.x<0?-1:1)!==choice)car.exit=gate
 }
 commitLeg(choice)
 stage++;prepareBends();makeSky()
 const extra=bonus(stage)
 time+=extra
 message((stage===atlas.length-1?'ÚLTIMO TRAMO · '+legs()[stage].name:legs()[stage-1].name)+'   +'+extra+' SEG');note(520,1240,.5)
 }
 refreshHUD()
}
function refreshHUD(){
 $('stage').textContent=z<0?'BUENOS AIRES':legs()[stage].name
 $('speed').textContent=points()
 $('timerLabel').textContent='TIEMPO · '+flags()+'/'+atlas.length
 $('time').textContent=time.toFixed(1)
 $('time').style.color=time<6?'#ff6464':''
 $('distance').textContent=z<0?'SALIDA':Math.ceil(legs()[stage].km*(1-progress(stage)))+' km'
 $('bar').style.width=max(0,z)/(15*atlas.length)+'%'
}

$('go').onclick=()=>start();$('pause').onclick=pause
$('sound').onclick=()=>{
 muted=!muted;audioOn()
 $('waves').setAttribute('d',muted?'M15 9l7 7m0-7-7 7':'M15 8q4 4 0 8m3-11q7 7 0 14')
 note(440,880,.17)
}
if(!document.fullscreenEnabled)$('full').hidden=true
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
window.onkeydown=e=>{
 if($('sharePanel').open)return
 let k=e.key.toLowerCase()
 if(k===' '||k.startsWith('arrow'))e.preventDefault()
 if(e.repeat)return


 if(k==='escape'||k==='p'){pause();return}
 if(k===' '||k==='enter'){
 if(e.target.matches('button:focus-visible,a:focus-visible'))return
 e.preventDefault()
 if(mode!=='drive'){start();return}
 }
 keys.add(k)
}
window.onkeyup=e=>keys.delete(e.key.toLowerCase())
// Touch pads: each finger owns one pad and can slide between its two buttons
// (left/right, brake/accelerator) without lifting.
const touchKeys=new Map()
function syncTouch(){
 const held=new Set(touchKeys.values())
 for(const b of document.querySelectorAll('#mobile [data-key]')){
 const k=b.dataset.key,on=held.has(k)
 if(on&&!b.classList.contains('active')){keys.add(k);navigator.vibrate?.(8)}
 if(!on&&b.classList.contains('active'))keys.delete(k)
 b.classList.toggle('active',on)
 }
}
function padKey(pad,e){
 let best,gap=Infinity
 for(const b of pad.querySelectorAll('[data-key]')){
 const r=b.getBoundingClientRect(),dx=e.clientX<r.left?r.left-e.clientX:e.clientX>r.right?e.clientX-r.right:0
 if(dx<gap){gap=dx;best=b}
 }
 return best?.dataset.key
}
for(const pad of document.querySelectorAll('#mobile .pad')){
 pad.onpointerdown=e=>{e.preventDefault();pad.setPointerCapture(e.pointerId);touchKeys.set(e.pointerId,padKey(pad,e));syncTouch()}
 pad.onpointermove=e=>{if(touchKeys.has(e.pointerId)){touchKeys.set(e.pointerId,padKey(pad,e));syncTouch()}}
 pad.onlostpointercapture=pad.onpointercancel=e=>{touchKeys.delete(e.pointerId);syncTouch()}
 pad.oncontextmenu=e=>e.preventDefault()
}
window.onblur=()=>{if(mode==='drive')pause()}
window.onresize=resize
try{record=Number(localStorage.sorentoManualBest)||0}catch{}
let last=performance.now()
function frame(now){
 let dt=min(.08,(now-last)/1000);last=now
 if(mode==='won'||mode==='lost'){mapTime+=dt;renderMap()}else{update(dt);draw()}requestAnimationFrame(frame)
}



let paint=0
const paints=[
 ['Rojo atardecer','#db2536','#ff7368','#85132e'],
 ['Blanco espuma','#e9e9ee','#fff','#87859b'],
 ['Azul atlántico','#1c5795','#5bc3ef','#112b5a'],
 ['Verde médano','#507161','#acc0a0','#283d3d']]
function points(){return max(0,floor(z))+passed*100+cleanTurns*250+(mode==='won'?Math.ceil(max(0,time))*50:0)}
function changePaint(index){
 paint=index
 paints.forEach(([name,color],i)=>{
 const swatch=$('sw'+i)
 swatch.title=name;swatch.ariaLabel=name
 swatch.style.setProperty('--swatch',color)
 swatch.setAttribute('aria-pressed',String(i===paint))
 swatch.onclick=()=>changePaint(i)
 })
}
let brandPath
function badge(x,y,w){
 if(typeof Path2D==='undefined')return
 brandPath??=new Path2D($('kiaMark').getAttribute('d'))
 c.save();c.translate(x-w/2,y);c.scale(w/24,w/24);c.translate(0,-9.16)
 c.fillStyle='#fff';c.fill(brandPath);c.restore()
}
function sorento(px,y,w,drive=null){
 const [,body,light,shade]=paints[paint],ink='#0a0d19'
 const angle=mode==='drive'?(spin>0?spinSide*6.283185*blend(1-spin/1.16):yaw):drive?drive.heading:.24
 const sn=sin(angle),cs=cos(angle),side=sn<0?-1:1
 c.save();c.translate(px,y);c.scale(w/200,w/200)
 // Project each panel around the chassis centre. Z grows towards the front axle.
 function pt(a,h,d){
 if(drive)return drive.projectCar(a,h,d)
 let depth=d*cs-a*sn+165*(1-cs),scale=920/(920+depth)
 return [(a*cs+(d-(spin>0?165:105))*sn)*scale,(184-h)*scale-184]
 }
 function face(col,...vertices){poly(col,...vertices.flatMap(v=>pt(...v)))}
 function panel(col,d,l,r,b,h){
 face(col,[l,b,d],[r,b,d],[r,h,d],[l,h,d])
 }
 function flank(col,...points){face(col,...points.map(([a,h,d])=>[a*side,h,d]))}
 const glow=braking()&&mode==='drive'
 face('#1d183688',[-111,0,-12],[111,0,-12],[111,0,320],[-111,0,320])
 face(ink,[-96,4,0],[96,4,0],[96,4,330],[-96,4,330])
 for(let j of [-1,1]){
 panel(ink,36,j*81-14,j*81+14,-4,45)
 panel('#211e2c',38,j*81-9,j*81-6,-3,31)
 }
 // Roof, rails, glazing, sculpted shoulder and rocker panel.
 face(light,[-79,144,16],[79,144,16],[73,143,225],[-73,143,225])
 face('#222537',[-66,145,35],[66,145,35],[62,144,209],[-62,144,209])
 for(let j of [-1,1])face(ink,[j*66,148,19],[j*73,148,19],[j*71,147,205],[j*65,147,205])
 flank(ink,[88,22,0],[99,20,28],[99,20,327],[88,82,338],[76,141,226],[78,144,16],[95,89,0])
 flank(body,[91,29,1],[98,29,323],[96,86,329],[91,89,294],[79,144,219],[79,144,8],[91,85,0])
 flank('#101728',[89,90,8],[79,139,23],[79,138,215],[92,90,285])
 for(let [a,b] of [[36,95],[102,177],[185,230]]){
 flank(gradient(-148,54,'#111831','#43647f'),[89,95,a],[81,133,a],[81,133,b],[89,95,b+(b>200?42:0)])
 }
 flank(light,[94,89,1],[95,91,302],[96,86,312],[95,85,4])
 flank(shade,[96,32,1],[100,32,315],[99,51,312],[96,42,18])
 flank('#b7c7d7',[98,24,51],[100,24,271],[100,29,269],[98,28,54])
 for(let d of [112,201]){
 flank(ink,[97,73,d],[97,73,d+18],[97,77,d+18],[97,77,d])
 flank(shade,[96,34,d-5],[96,82,d-5],[96,83,d-3],[96,34,d-3])
 }
 for(let axle of [263,53]){
 function wheel(radius,color,offset){
 let ring=[]
 for(let i=0;i<24;i++){
 let a=Math.PI*2*i/24
 ring.push([offset,28+radius*cos(a),axle+radius*sin(a)])
 }
 flank(color,...ring)
 }
 wheel(36,ink,99);wheel(31,'#252231',100);wheel(21,'#b4beca',101);wheel(17,'#17182a',102)
 for(let i=0;i<5;i++){
 let a=i*1.257+(drive?drive.travel*3:z*.55)
 flank('#cdd3e0',[103,28,axle],[103,28+18*cos(a),axle+18*sin(a)],[103,28+18*cos(a+.45),axle+18*sin(a+.45)])
 }
 wheel(6,'#989bae',104)
 }
 for(let j of [-1,1]){
 panel(ink,186,j*104-12,j*104+12,84,95)
 panel(body,185,j*104-11,j*104+11,90,98)
 panel(light,184,j*104-10,j*104+10,96,98)
 }
 if(cs<0){
 face(ink,[-77,144,225],[77,144,225],[91,89,292],[-91,89,292])
 face(gradient(-150,60,'#192340','#54819e'),[-72,140,225],[72,140,225],[83,93,288],[-83,93,288])
 face(light,[-91,89,289],[91,89,289],[98,82,331],[-98,82,331])
 panel(ink,330,-98,98,17,82)
 panel(body,331,-98,98,30,44);panel(body,331,-98,98,76,83)
 for(let j of [-1,1]){
 panel(ink,264,j*82-13,j*82+13,0,26)
 panel('#fff8bf',332,j*81-13,j*81+13,68,74)
 panel('#fff',333,j*90-2,j*90+2,46,74)
 }
 for(let a=-58;a<=58;a+=7)panel('#465361',332,a,a+3,46,71)
 panel('#e6edf2',332,-23,23,26,38);panel('#9cabb6',332,-70,70,19,23)
 c.restore();return
 }
 // Rear hatch, sloped glass, roof spoiler and split vertical LEDs.
 face(ink,[-94,16,0],[94,16,0],[101,37,0],[99,88,0],[82,143,9],[69,148,12],[-69,148,12],[-82,143,9],[-99,88,0],[-101,37,0])
 face(gradient(-144,118,light,body,shade),[-98,33,0],[98,33,0],[97,89,0],[80,143,8],[-80,143,8],[-97,89,0])
 face(ink,[-95,87,0],[95,87,0],[80,141,9],[-80,141,9])
 face(gradient(-139,52,'#090f23','#28354d','#45576d'),[-85,93,0],[85,93,0],[74,136,9],[-74,136,9])
 face('#aac4d222',[-83,96,0],[-42,96,0],[0,135,9],[-72,135,9])
 for(let h of [99,106,113,120,127])panel('#10142a55',2,-74,74,h,h+.8)
 panel(ink,0,-45,10,94,97)
 panel(ink,0,-7,11,94,100)
 panel(ink,-5,-84,84,136,143)
 panel(body,-6,-84,84,140,146)
 panel(light,-6,-81,81,145,147)
 panel(glow?'#fff5b0':'#db1536',-6,-34,34,136,139)
 panel(light,0,-95,95,84,87)
 panel(shade,0,-93,93,81,84)
 panel(body,0,-69,69,39,81)
 for(let j of [-1,1]){
 const lamp=(col,...vs)=>face(col,...vs.map(([a,h,d])=>[a*j,h,d]))
 lamp(ink,[65,84,0],[98,84,0],[96,45,0],[73,45,0],[65,55,0])
 for(let a of [69,86]){
 lamp('#a20c32',[a,49,-1],[a+9,49,-1],[a+9,82,-1],[a,82,-1])
 lamp(glow?'#fffac1':'#ff343a',[a+1,51,-2],[a+6,51,-2],[a+6,81,-2],[a+1,81,-2])
 lamp('#ff9c89',[a+1,52,-2],[a+3,52,-2],[a+3,81,-2],[a+1,81,-2])
 }
 lamp('#ff4545',[68,78,-1],[95,78,-1],[95,82,-1],[68,82,-1])
 panel('#ed2940',-1,j*84-9,j*84+9,28,31)
 }
 panel(shade,0,-64,64,43,47)
 panel(ink,-1,-25,25,48,62)
 panel('#edf5f8',-2,-22,22,49,60)
 panel('#3465b6',-2,-22,22,58,60)
 let [cx,cy]=pt(0,79,0)
 c.save();c.translate(cx,cy);c.rotate(-sn*.11);c.scale(cs,1)
 badge(0,0,33)
 c.textAlign='center';c.font='11px Arcade';c.fillStyle='#132031';c.fillText('KIA AR',0,28)
 c.fillStyle='#fff';c.fillText('S O R E N T O',0,44)
 c.restore()
 face('#a6b0bd',[-78,27,-2],[-54,23,-2],[54,23,-2],[78,27,-2],[65,14,-2],[-65,14,-2])
 panel('#262939',-3,-48,48,17,21)
 c.restore()
}
function postcard(){
 let card=document.createElement('canvas');card.width=1080;card.height=1350
 c=card.getContext('2d')
 rect(0,0,1080,1350,'#071727')
 const savedTime=mapTime
 mapTime=12;renderMap();mapTime=savedTime
 c=card.getContext('2d');c.imageSmoothingEnabled=false
 badge(540,45,165)
 if(!wordmark)createWordmark()
 c.drawImage(wordmark,345,112,390,182)
 rect(62,321,956,778,'#6be7ff')
 c.drawImage($('map'),68,327,944,766)
 function label(txt,y,size,color='#fff'){
 c.textAlign='center';c.fillStyle=color;c.font=size+'px Arcade';c.fillText(txt,540,y,990)
 }
 label(kilometres().toLocaleString('es-AR')+' KM   ·   '+flags()+'/'+atlas.length+' BANDERAS',1202,94,'#ffde42')
 label('KIA SORENTO    /    ¿ME SUPERÁS?',1291,55)
 c=ctx
 return card
}
let shareFile=null
function shareText(){
 return 'Recorrí '+kilometres().toLocaleString('es-AR')+' km y pasé '+flags()+' de '+atlas.length+' banderas en Agarrá la Ruta de Kia Argentina. ¿Me superás?'
}
function prepareShare(){
 if(shareFile)return shareFile
 const data=postcard().toDataURL('image/png')
 $('preview').src=data
 const bytes=Uint8Array.from(atob(data.split(',')[1]),ch=>ch.charCodeAt(0))
 shareFile=new File([bytes],'Agarra-la-Ruta.png',{type:'image/png'})
 return shareFile
}
$('save').onclick=async()=>{
 const file=prepareShare()
 try{
 if(navigator.share&&navigator.canShare?.({files:[file]})){
 await navigator.share({title:'Agarrá la Ruta',text:shareText(),files:[file]})
 return
 }
 }catch(err){if(err.name==='AbortError')return}
 $('shareStatus').textContent='Compartí tu recorrido'
 $('sharePanel').showModal()
}
$('download').onclick=()=>{
 const link=document.createElement('a');link.download=shareFile.name;link.href=$('preview').src;link.click()
}
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(shareText());$('shareStatus').textContent='¡Texto copiado!'}
 catch{$('shareStatus').textContent=shareText()}
}
$('closeShare').onclick=()=>$('sharePanel').close()
$('home').onclick=()=>{resetRoute();yaw=0;openingSide=0;stage=z=x=turn=0;makeSky();populate();setMode('menu')}
changePaint(0);resize();populate();setMode('menu');requestAnimationFrame(frame)











