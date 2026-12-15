(()=>{
const $=q=>document.querySelector(q);
const photos=[['/club/aerial.jpg','The courts from above','Four courts seen from above'],['/court-shot.jpg','Doubles under the lights','Players on a floodlit court'],['/hero-autumn.jpg.jpeg','Autumn in the park','Path through the trees at Fletcher Moss'],['/courts-aerial.jpg','Courtside in Didsbury','Daytime view across the net']];
let current=0;
document.querySelectorAll('.gallery button').forEach((b,i)=>b.onclick=()=>{
 current=(current+(i?1:-1)+photos.length)%photos.length;
 const [src,caption,alt]=photos[current];$('#photo').src=src;$('#photo').alt=alt;$('#caption').textContent=caption;
});
$('#toggle').onclick=()=>{
 const map=$('#map');if(!map.src)map.src=map.dataset.src;
 map.hidden=!map.hidden;$('#toggle').setAttribute('aria-expanded',!map.hidden);$('#toggle u').textContent=map.hidden?'Show map':'Hide map'
};
const london=opts=>new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',...opts});
const day=london({weekday:'short'}),clock=london({hour:'2-digit',hourCycle:'h23'}),date=london({day:'numeric',month:'short'});
const slots=[...document.querySelectorAll('.slot')];
let picked=null,weather;
function draw(){
 const now=Date.now(),hour=3600000;
 const dates=['Mon','Thu','Sat'].map((name,i)=>{
  for(let t=(Math.floor(now/hour)-1)*hour;t<now+169*hour;t+=hour)
   if(day.format(t)===name&&+clock.format(t)===(i===2?11:18)&&t+2*hour>now)return t;
 });
 const next=dates.indexOf(Math.min(...dates)),index=picked??next;
 slots.forEach((b,i)=>{
  b.classList.toggle('next',i===next);b.setAttribute('aria-pressed',index===i);
  b.querySelector('b').textContent=i===next?'Next up':date.format(dates[i]);
 });
 const ordered=slots.slice().sort((a,b)=>dates[slots.indexOf(a)]-dates[slots.indexOf(b)]);
 if($('.slots').firstElementChild!==ordered[0])$('.slots').append(...ordered);
 const start=dates[index];
 $('#date').textContent=day.format(start)+' '+date.format(start);
 const available=weather&&Math.abs(now-weather.checked)<0.5*hour;
 const rows=available?weather.hours.filter(r=>r.time>=start&&r.time<start+2*hour):[];
 const forecast=$('#weather'),wind=$('#wind');
 if(rows.length===2){
  forecast.textContent=' · '+rows.map(r=>london({hour:'numeric',hour12:true}).format(r.time)+' '+Math.round(r.p)+'% rain').join('  /  ');
  const info=[];
  if(rows.every(r=>Number.isFinite(r.temp)))info.push(Math.round(rows[0].temp)+'°C at the start');
  if(rows.every(r=>Number.isFinite(r.gust)))info.push('Gusts up to '+Math.round(Math.max(...rows.map(r=>r.gust)))+' mph');
  if(rows.every(r=>Number.isFinite(r.mm)))info.push((rows[0].mm+rows[1].mm).toFixed(1)+' mm forecast');
  info.push('Forecast from '+london({hour:'2-digit',minute:'2-digit'}).format(weather.checked)+' on '+date.format(weather.checked));
  wind.textContent=info.join(' · ');
 }else{
  forecast.textContent=' · '+(now>=start?'In progress':'Sign-up opens the night before');
  wind.textContent='Forecast unavailable for this session. Check WhatsApp for cancellations.';
 }
}
slots.forEach((b,i)=>b.onclick=()=>{picked=i;draw()});draw();
async function localWeather(get){
 const d=await get('https://api.open-meteo.com/v1/forecast?latitude=53.4099&longitude=-2.2298&timeformat=unixtime&wind_speed_unit=mph&past_hours=2&forecast_hours=170&current=weather_code&hourly=precipitation_probability,precipitation,wind_gusts_10m,temperature_2m&models=ukmo_seamless');
 const h=d.hourly;
 return {checked:Date.now(),current:d.current,hours:h.time.slice(1).map((t,i)=>({time:h.time[i]*1000,p:h.precipitation_probability[i+1],mm:h.precipitation[i+1],gust:h.wind_gusts_10m[i+1],temp:h.temperature_2m[i]})).filter(r=>Number.isFinite(r.p))};
}
document.addEventListener('clubforecast', async ({detail})=>{
 weather=detail;
 $('#rainAlertBanner').hidden=!(detail?.current?.precipitation_probability>=60);
 draw();
 // The club feed covers four days. Fill later slots from the UK model when available.
 try {
  const extra=await localWeather(async url=>{
    const response=await fetch(url,{signal:AbortSignal.timeout(7000)});
    if(!response.ok)throw Error();
    return response.json();
  });
  if(weather!==detail)return;
  const end=detail?.hours[detail.hours.length-1]?.time??0;
  weather=detail?{...detail,hours:detail.hours.concat(extra.hours.filter(r=>r.time>end))}:extra;
  draw();
 }catch{}
});
setInterval(draw,60000);
const gallery=$('.photo');
let touch;
gallery.addEventListener('touchstart',e=>{
 touch=e.touches.length===1&&!e.target.closest('button')?e.touches[0]:null;
},{passive:true});
gallery.addEventListener('touchcancel',()=>{touch=null});
gallery.addEventListener('touchend',e=>{
 if(!touch)return;
 const dx=e.changedTouches[0].clientX-touch.clientX;
 const dy=e.changedTouches[0].clientY-touch.clientY;
 touch=null;
 if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)
   document.querySelectorAll('.gallery button')[dx<0?1:0].click();
},{passive:true});
})();
