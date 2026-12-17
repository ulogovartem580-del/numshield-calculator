'use strict';
const byId=id=>document.getElementById(id);
const show=(id,on)=>{byId(id).hidden=!on};
const set=(id,txt)=>{byId(id).textContent=txt};
const format=(n,d=2)=>n.toLocaleString('ru-RU',{maximumFractionDigits:d});
const rub=n=>n===null?'По запросу':format(n)+' ₽';
const defs={
  visitors:[10000,'',0,1e9],
  calls:[1000,'',0,1e9],attempts:[1000,'',0,1e9],
  talks:[500,'',0,1e9],duration:[120,'мин:сек',0,86400],newLeads:[1000,'',0,1e9],
  contacts:[1000,'',0,1e7],price:[60000,'₽',2,1e8],conversion:[11,'%',2,100]
};
const riskKeys=['contacts','price','conversion'];
let customAttempts=false;
const timeLabel=seconds=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
function readDuration(raw){
  const pair=raw.match(/^(\d+):([0-5]\d)$/);
  if(pair)return Number(pair[1])*60+Number(pair[2]);
  if(/^\d+(?:\.\d{1,2})?$/.test(raw))return Math.round(Number(raw)*60);
  return NaN;
}
for(const [id,[val,unit,prec]] of Object.entries(defs)){
  const el=document.querySelector('[data-field='+id+']');
  const box=document.createElement('span');box.className='control';
  const input=document.createElement('input');
  input.id=id;input.type='text';input.inputMode=id==='duration'?'text':prec?'decimal':'numeric';
  input.autocomplete='off';input.value=id==='duration'?timeLabel(val):format(val);input.setAttribute('aria-describedby',id+'Error');
  box.append(input);
  if(unit){const suffix=document.createElement('span');suffix.textContent=unit;box.append(suffix)}
  const err=document.createElement('span');err.id=id+'Error';err.className='error';err.hidden=true;
  el.append(box,err);
  input.addEventListener('focus',()=>input.select());
  input.addEventListener('input',()=>{
    if(id==='attempts')customAttempts=true;
    if(id==='calls'&&!customAttempts)byId('attempts').value=input.value;
    render();
  });
  input.addEventListener('blur',()=>{
    const n=read(id);
    if(n!==null){
      input.value=id==='duration'?timeLabel(n):format(n);
      if(id==='calls'&&!customAttempts)byId('attempts').value=input.value;
    }
  });
}
function read(id){
  const [,unit,prec,limit]=defs[id], el=byId(id);
  const raw=el.value.trim().replace(/[\s\u00a0\u202f]/g,'').replace(',','.');
  const valid=prec?/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(raw):/^\d+$/.test(raw);
  const n=id==='duration'?readDuration(raw):Number(raw);
  let msg='';
  if(!raw)msg='Введите значение';
  else if(id==='duration'){
    if(!Number.isFinite(n))msg='Укажите минуты и секунды, например 1:30';
    else if(n>limit)msg='Максимум 1 440 минут';
  }
  else if(!valid)msg=prec?'Введите число с точностью до сотых':'Введите целое число от нуля';
  else if(n>limit)msg='Максимум '+format(limit)+' '+unit;
  el.setAttribute('aria-invalid',String(!!msg));
  set(id+'Error',msg);show(id+'Error',!!msg);
  return msg?null:n;
}
const switches=['site','incoming','outgoing','pool'];
for(const id of switches)byId(id).addEventListener('change',render);
function render(){
  const v=Object.fromEntries(switches.map(id=>[id,byId(id).checked]));
  const {site,incoming,outgoing,pool}=v, phone=incoming||outgoing, any=site||phone;
  const enabled={visitors:site||incoming,calls:outgoing,attempts:outgoing,talks:outgoing,duration:outgoing,newLeads:outgoing&&pool};
  show('pick',!any);show('volumes',any);show('connection',outgoing);
  show('dedicated',outgoing);show('poolDetails',outgoing&&pool);
  let invalid=false;
  for(const [id,active] of Object.entries(enabled)){
    byId(id).closest('label').hidden=!active;
    byId(id).disabled=!active;
    v[id]=active?read(id):0;
    if(v[id]===null)invalid=true;
  }
  const cost=invalid?null:pricing.cost(v);
  show('itemized',!!cost);
  const discounted=cost?.discount>0,credited=cost?.credit>0;
  show('discountOffer',discounted);
  show('creditOffer',credited);
  set('monthlyTitle',discounted?'Стоимость в месяц со скидкой':'Стоимость в месяц');
  set('beforeDiscount',discounted?rub(cost.subtotal):'');
  set('discountSum',discounted?'−'+rub(cost.discount):'');
  set('creditSum',credited?'+'+rub(cost.credit)+' на баланс':'');
  const sum=cost?rub(cost.monthly):'—';
  set('monthly',sum);set('miniSum',sum);
  const msg=!any?'Выберите контур защиты.':invalid?'Проверьте выделенные поля.':
    cost.monthly===null?'Свыше 1 500 000 посетителей в месяц стоимость защиты сайта рассчитывается индивидуально.':'';
  show('costError',!!msg);set('costError',msg);
  if(cost){
    show('webRow',site);show('linesRow',phone);show('commRow',outgoing);show('poolRow',outgoing&&pool);
    set('callTitle',incoming&&outgoing?'Защита звонков':incoming?'Входящие звонки':'Исходящие звонки');
    for(const [id,key] of Object.entries({webSum:'web',lineSum:'lines',commSum:'telecom',poolSum:'numbers',setupSum:'setup',firstSum:'first'}))set(id,rub(cost[key]));
  }
  for(const id of riskKeys)v[id]=read(id);
  const risk=riskKeys.every(id=>v[id]!==null)?pricing.loss(v):null;
  set('atRisk',risk?format(risk.contacts):'—');set('bookings',risk?format(risk.bookings):'—');
  const whole=risk?risk.kopecks/100n:0n;
  const cents=risk?Number(risk.kopecks%100n):0;
  const total=risk?format(whole)+(cents?','+String(cents).padStart(2,'0'):'')+' ₽':'—';
  set('riskSum',total);set('compareSum',total);
  let line='';
  if(!risk)line='Проверьте данные для расчёта потерь.';
  else if(!risk.revenue)line='При этих данных расчётная сумма под риском равна нулю.';
  else if(cost&&cost.monthly!==null){
    const percent=cost.monthly/risk.revenue*100;
    line='Затраты на защиту составят '+(percent<.01?'менее 0,01':format(percent))+'% от этой суммы.';
  }
  set('share',line);
}
render();
