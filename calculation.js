'use strict';
// Стоимость для пансионатов из презентации. Суммы в рублях, ставки связи в рублях за единицу.
const pricing = (() => {
  const anchors = [[10000,11000],[20000,13200],[40000,16500],[60000,19800],[80000,23100],
    [100000,26400],[200000,30800],[300000,35200],[400000,39600],[500000,44000],
    [600000,48400],[700000,52800],[800000,57200],[900000,61600],[1000000,66000],[1500000,110000]];
  const rates = [[160000,.55],[100000,.66],[60000,.77],[30000,1.10],[20000,1.43],[15000,1.65],[10000,2.20],[0,3.30]];
  const money = n => Math.round((n + Number.EPSILON * Math.max(1,Math.abs(n))) * 100) / 100;
  function sitePrice(visitors) {
    if (visitors <= 10000) return 11000;
    for (let i=1;i<anchors.length;i++) {
      const [to, upper] = anchors[i], [from, lower] = anchors[i-1];
      if (visitors <= to) return money(lower + (visitors-from)*(upper-lower)/(to-from));
    }
    return null;
  }
  function cost(v) {
    const {site,incoming,outgoing} = v;
    const calls = incoming || outgoing;
    if (!site && !calls) return null;
    const web = site ? sitePrice(v.visitors) : 0;
    // Порог определяется по суммарному объёму, минимум применяется только один раз.
    const events = ((incoming ? v.visitors*9 : 0) + (outgoing ? v.calls*5 : 0))/10;
    const rate = rates.find(([min]) => events >= min)[1];
    const lines = calls ? Math.max(16500,money(events*rate)) : 0;
    // Длительность в секундах. Сумму округляем до копейки за весь объём разговоров.
    const voice = outgoing ? Number((BigInt(v.talks)*BigInt(v.duration)*140n+30n)/60n)/100 : 0;
    const marking = outgoing ? money(v.attempts*.60) : 0;
    const telecom = money(voice+marking);
    const numbers = outgoing && v.pool ? v.newLeads*5 : 0;
    // Условия «Долгожителя» зависят от месячного счёта до скидки, без интеграции.
    // Бонус зачисляется на баланс связи отдельно и не уменьшает сумму счёта.
    const setup = 10000;
    const items = {web,lines,telecom,voice,marking,numbers,setup};
    if(web===null)return {...items,subtotal:null,discount:0,credit:0,monthly:null,first:null};
    const baseKopecks = BigInt(Math.round((web+lines+telecom+numbers)*100));
    const aboveLimit = baseKopecks > 10000000n;
    const discountKopecks = aboveLimit ? (baseKopecks*15n+50n)/100n : 0n;
    const monthly = Number(baseKopecks-discountKopecks)/100;
    return {...items,subtotal:Number(baseKopecks)/100,discount:Number(discountKopecks)/100,
      credit:aboveLimit ? 0 : 10000,monthly,first:money(monthly+setup)};
  }
  function loss(v) {
    // Для оценки риска клиент вводит число новых лидов отдельно от объёма пула.
    // Считаем доли в базисных пунктах. Один раз округляем итог до копеек.
    const hundredths = n => BigInt(Math.round(n*100));
    const atRisk = BigInt(v.contacts)*2000n; // 20% в базисных пунктах.
    const potential = atRisk*hundredths(v.conversion);
    const kopecks = (potential*hundredths(v.price)+50000000n)/100000000n;
    return {contacts:Number(atRisk)/10000,bookings:Number(potential)/1e8,
      revenue:Number(kopecks)/100,kopecks};
  }
  return {cost,loss};
})();
