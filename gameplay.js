// HERO: missions, score and an inspectable economic consequence engine.
const MISSIONS=[
 {id:'first',name:'First term',brief:'Manage energy bills, trade and investment before your first election.',years:5,settings:{outputGap:0,shockMode:'events'}},
 {id:'sandbox',name:'Free play',brief:'Set your own targets. No surprise events.',years:5,settings:{outputGap:0,shockMode:'none'}},
 {id:'recovery',name:'Recession response',brief:'A recession hits in your first quarter. Get growth back to 1.8%.',years:5,settings:{outputGap:-2,shockMode:'events'}},
 {id:'stability',name:'Debt stabiliser',brief:'Keep debt below 95% of GDP as demand runs high.',years:10,settings:{outputGap:1,shockMode:'none'}},
 {id:'resilience',name:'Shock-proof Britain',brief:'Handle rising fuel bills, a credit crunch and a trade dispute.',years:10,settings:{outputGap:0,shockMode:'events'}}
];
let activeMission='first';
const storage={get(k,f){try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
let playerName=storage.get('chancellor-player','');
const clampScore=n=>Math.max(0,Math.min(100,Math.round(n)));
const condition=(id,name,tone,points,detail,severe=false)=>({id,name,tone,points,detail,severe});
function economicConditions(rows){
 const found=new Map(),startDebt=rows[0].debt/rows[0].gdp*100;
 rows.slice(1).forEach(r=>{
  const debt=r.debt/r.gdp*100,add=c=>{if(!found.has(c.id))found.set(c.id,{...c,year:r.year});};
  if(r.inflation>=50)add(condition('hyperinflation-risk','Hyperinflation warning','bad',-240,'Annual inflation has exceeded 50%. True hyperinflation is normally defined from monthly data, which this model does not contain.',true));
  else if(r.inflation>=15)add(condition('inflation-spiral','Inflation spiral','bad',-180,'Inflation has exceeded 15%; prices are no longer anchored.',true));
  else if(r.inflation>=7)add(condition('high-inflation','High inflation','bad',-70,'Household purchasing power is falling rapidly.'));
  if(r.growth>4&&r.inflation>4)add(condition('overheating','Overheated economy','bad',-55,'Demand is outrunning productive capacity.'));
  if(r.growth<0&&r.inflation>=4)add(condition('stagflation','Stagflation','bad',-90,'Output is shrinking while prices keep rising.'));
  else if(r.growth<1)add(condition('stagnation','Stagnation','bad',-35,'Growth is below 1%.'));
  if(r.bankRate>=8)add(condition('high-rates','Punishing interest rates','bad',-65,'The policy-rate proxy has reached 8%.'));
  if(r.sterlingIndex<=82)add(condition('sterling-crisis','Sterling devaluation','bad',-80,'The modelled sterling index is down at least 18%.'));
  if(r.unemployment>=12||r.growth<=-5)add(condition('depression','Depression conditions','bad',-220,'A deep output or employment collapse has developed.',true));
  else if(r.unemployment>=8)add(condition('unemployment','High unemployment','bad',-70,'The unemployment proxy has reached 8%.'));
  if(r.bankStress>=70)add(condition('banking-crisis','Banking crisis','bad',-170,'Rate, credit and recession stress have overwhelmed bank resilience.',true));
  else if(r.bankStress>=48)add(condition('bank-stress','Banks under stress','bad',-55,'Credit losses and funding pressure are building.'));
  if(r.householdStress>=65)add(condition('insolvency-wave','Mortgage & insolvency crisis','bad',-110,'Rates, prices and unemployment are pushing households into distress.'));
  else if(r.householdStress>=45)add(condition('mortgage-squeeze','Mortgage squeeze','bad',-45,'Debt servicing costs are severely pressuring households.'));
  if(debt>=140||r.riskPremium>=2.5)add(condition('debt-crisis','Debt sustainability crisis','bad',-200,'Debt and refinancing costs are reinforcing one another.',true));
  else if(r.riskPremium>=1)add(condition('gilt-selloff','Gilt sell-off','bad',-85,'Investors demand a material premium to hold new UK debt.'));
  if(r.fiscalLevel>.02&&settings.outputGap>0&&r.riskPremium>.25)add(condition('credibility-shock','Fiscal credibility shock','bad',-85,'A large expansion into a capacity-constrained economy has raised financing pressure.'));
  if(r.growth>=3&&r.inflation<=3&&r.unemployment<6)add(condition('productive-boom','Productive boom','good',70,'Strong growth is arriving without excessive inflation.'));
  if(r.growth>=1.2&&r.growth<=3&&r.inflation>=1&&r.inflation<=3&&r.unemployment<6)add(condition('soft-landing','Soft landing','good',40,'Growth, prices and employment are jointly stable.'));
  if(debt<=startDebt-5)add(condition('debt-turnaround','Debt turnaround','good',65,'Debt/GDP has fallen by at least five percentage points.'));
  if(r.marketConfidence>=82&&r.bankStress<20)add(condition('trusted-market','High market confidence','good',30,'Funding pressure is low and the financial system is resilient.'));
 });
 return [...found.values()].sort((a,b)=>a.year-b.year||a.points-b.points);
}
function immediatePolicyEvents(d=datum(),p=policy){
 const base=inputs(d,emptyPolicy()),changed=inputs(d,p),spend=(changed.total-base.total)/d.gdp,tax=(changed.revenue-base.revenue)/d.gdp,net=spend-tax,core=sum(['health','social','education','housing','order'].map(k=>p.spend[k]||0))/d.gdp,events=[];
 if(net>=.12)events.push({...condition('instant-fiscal-crash','Fiscal panic','bad',-320,'An unfunded package above 12% of GDP triggers a sterling and gilt-market emergency before the first week is over.',true),year:'HOUR 6'});
 else if(net>=.06&&settings.outputGap>0)events.push({...condition('instant-credibility','Credibility collapse','bad',-150,'A huge expansion into an economy already above capacity sends borrowing costs and inflation expectations sharply higher.'),year:'DAY 3'});
 if(tax>=.12)events.push({...condition('instant-tax-shock','Private-demand seizure','bad',-220,'An immediate tax rise above 12% of GDP freezes household and business spending.',true),year:'DAY 2'});
 if(core<=-.10)events.push({...condition('instant-service-shock','Public-service breakdown','bad',-220,'Cuts to core services above 10% of GDP overwhelm delivery and household resilience.',true),year:'DAY 7'});
 return events;
}
function scoreOutcome(r,b){
 const pcDelta=(r.realGdp/r.population/(b.realGdp/b.population)-1)*100,debt=r.debt/r.gdp*100;
 const serviceDelta=sum(['health','education','economic','housing','environment'].map(k=>policy.spend[k]||0));
 return {growth:clampScore(50+pcDelta*45),debt:clampScore(100-Math.max(0,debt-80)*3),prices:clampScore(100-Math.abs(r.inflation-settings.inflationTarget)*28),jobs:clampScore(100-Math.max(0,r.unemployment-3)*13),services:clampScore(50+serviceDelta/datum().gdp*850),confidence:clampScore(r.marketConfidence)};
}
function gameOutcome(rows,base){
 const events=[...immediatePolicyEvents(),...economicConditions(rows)],r=rows.at(-1),b=base.at(-1),s=scoreOutcome(r,b);let points=500;
 rows.slice(1).forEach((x,i)=>{const prev=rows[i],debt=x.debt/x.gdp*100,oldDebt=prev.debt/prev.gdp*100;points+=Math.round(8-Math.abs(x.inflation-settings.inflationTarget)*7+Math.max(-25,Math.min(25,(x.growth-1)*9))+Math.max(-20,Math.min(14,(6-x.unemployment)*4))+Math.max(-18,Math.min(18,(oldDebt-debt)*5))+(x.marketConfidence-60)/5);});
 points+=sum(events.map(e=>e.points));points=Math.max(0,Math.min(1000,Math.round(points)));
 const fatal=events.some(e=>e.severe),won=points>=700&&!fatal,lost=points<=250||fatal;
 return {points,events,s,won,lost,state:won?'YOU WIN':lost?'GOVERNMENT FALLS':'MANDATE IN PROGRESS'};
}
function saveScore(game,final,label){if(!playerName)return;const passed=result&&baseline?missionResult(result.at(-1),baseline.at(-1),game.s):null,state=game.lost?game.state:passed===false?'MISSION MISSED':game.state,mission=label||currentMission().name;recordScore({name:playerName,points:game.points,state,mission:mission+" forecast",from:year,to:final.year});}
function recordScore(entry){const scores=storage.get("chancellor-scores",[]);scores.push({...entry,at:Date.now()});storage.set('chancellor-scores',scores.sort((a,b)=>b.points-a.points||b.at-a.at).slice(0,50));}
function indicatorDashboard(rows,events){
 const r=rows.at(-1),p=rows.at(-2)||r,debt=r.debt/r.gdp*100,oldDebt=p.debt/p.gdp*100,items=[
  ['Growth',r.growth,p.growth,'%',r.growth>=1.2],['Inflation',r.inflation,p.inflation,'%',Math.abs(r.inflation-settings.inflationTarget)<=1.5],['Unemployment',r.unemployment,p.unemployment,'%',r.unemployment<6],['Debt / GDP',debt,oldDebt,'%',debt<=oldDebt],['Sterling',r.sterlingIndex,p.sterlingIndex,'',r.sterlingIndex>=90],['Confidence',r.marketConfidence,p.marketConfidence,'',r.marketConfidence>=65]
 ];
 const cards=items.map(([name,value,prior,suffix,good])=>{const delta=value-prior,arrow=Math.abs(delta)<.01?'→':delta>0?'↑':'↓';return `<div class="pulse-card ${good?'good':'bad'}"><span>${name}</span><strong>${fmt(value,1)}${suffix} <i>${arrow}</i></strong><small>${delta>=0?'+':''}${fmt(delta,1)} this year</small></div>`}).join('');
 const news=events.slice(0,4).map(e=>`<span class="news-item ${e.tone}"><b>${e.tone==='good'?'GOOD NEWS':'WARNING'} · ${e.year}</b>${e.name}</span>`).join('')||'<span class="news-item good"><b>STABLE</b>No major warning threshold crossed.</span>';
 return `<section class="economy-pulse"><div class="pulse-head"><div><div class="eyebrow">FORECAST</div><h3>Final year</h3></div><span>Latest simulated year</span></div><div class="pulse-grid">${cards}</div><div class="news-wire">${news}</div></section>`;
}
function resultShareText(game,r){return `Chancellor · ${game.points}/1,000 points. Growth ${fmt(r.growth,1)}%, inflation ${fmt(r.inflation,1)}%, debt ${fmt(r.debt/r.gdp*100,1)}% of GDP.`;}
function shareResult(network,game,r){const text=resultShareText(game,r),url=location.href.split('#')[0],links={x:`https://x.com/intent/post?text=${encodeURIComponent(text+' '+url)}`,facebook:`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`,linkedin:`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,whatsapp:`https://wa.me/?text=${encodeURIComponent(text+' '+url)}`};if(network==='native'&&navigator.share){navigator.share({title:'My Chancellor score',text,url}).catch(()=>{});return;}if(network==='copy'){navigator.clipboard?.writeText(`${text} ${url}`).then(()=>toast('Result copied')).catch(()=>toast('Copy failed'));return;}open(links[network]||links.x,'_blank','noopener,noreferrer,width=720,height=620');}
function missionResult(r,b,s){
 const debt=r.debt/r.gdp*100,baseDebt=b.debt/b.gdp*100,pc=(r.realGdp/r.population/(b.realGdp/b.population)-1)*100;
 if(activeMission==='recovery')return pc>=.3&&debt<105&&r.inflation<3.5;
 if(activeMission==='stability')return debt<baseDebt&&r.borrowing<b.borrowing&&s.services>=40;
 if(activeMission==='resilience')return debt<110&&Math.abs(r.inflation-settings.inflationTarget)<=1.5&&s.services>=35;
 return null;
}
function enhanceOutlook(){
 if(!result||!baseline)return;const r=result.at(-1),b=baseline.at(-1),game=gameOutcome(result,baseline),s=game.s,passed=missionResult(r,b,s);
 const initial=inputs(datum(),policy),baseInput=inputs(datum(),emptyPolicy()),fiscal=(initial.total-baseInput.total)-(initial.revenue-baseInput.revenue);
 const gdpDelta=r.realGdp-b.realGdp,interestDelta=r.interest-b.interest,debtDelta=r.debt-b.debt;
 const status=game.lost?'Economic crisis':passed===false?'Missed targets':game.won?'Election won':passed===true?'Targets met':'Forecast score';
 const explanation=[`Your budget changed the initial funding need by <b>${signed(fiscal)}</b> a year.`,`Demand, supply and rate feedback left real GDP <b>${gdpDelta>=0?'+':''}${cash(gdpDelta)}</b> versus unchanged policy in ${r.year}.`,`Debt changed by <b>${debtDelta>=0?'+':''}${cash(debtDelta)}</b>; annual interest changed by <b>${interestDelta>=0?'+':''}${cash(interestDelta)}</b>.`,`Bank Rate ended at <b>${fmt(r.bankRate,2)}%</b>, unemployment at <b>${fmt(r.unemployment,1)}%</b> and sterling at <b>${fmt(r.sterlingIndex,0)}</b> (start 100).`];
 const ledger=game.events.length?`<div class="consequence-ledger"><h4>Economic consequences</h4>${game.events.map(e=>`<div class="consequence ${e.tone}${e.severe?' critical':''}"><span>${e.year}</span><b>${e.name}</b><p>${e.detail}</p><strong>${e.points>0?'+':''}${e.points}</strong></div>`).join('')}</div>`:`<div class="event-tape"><b>No major events</b></div>`;
 const badge=game.lost?'DEFEAT':passed===false?'MISSION FAILED':game.won?'VICTORY':passed===true?'PASSED':'KEEP PLAYING';
 $('#outlookView').insertAdjacentHTML('beforeend',`<section class="debrief"><div class="debrief-head"><div><div class="eyebrow">POLICY DEBRIEF · ${game.points} POINTS</div><h3>${status}</h3></div><span class="mission-status ${game.lost||passed===false?'miss':''}">${badge}</span></div><div class="share-card"><div><span>Share forecast</span><b>${esc(playerName||"You")} scored ${game.points}/1,000</b></div><div class="share-actions"><button data-share="native">Share ↗</button><button data-share="x">𝕏</button><button data-share="facebook">Facebook</button><button data-share="linkedin">LinkedIn</button><button data-share="whatsapp">WhatsApp</button><button data-share="copy">Copy</button></div></div>${indicatorDashboard(result,game.events)}<div class="score-grid">${Object.entries(s).map(([k,v])=>`<div><span>${k}</span><strong>${v}</strong><i><b style="width:${v}%"></b></i></div>`).join('')}</div><div class="cause-chain">${explanation.map((x,i)=>`<div><span>0${i+1}</span><p>${x}</p></div>`).join('')}</div>${ledger}<details><summary>How the game decides</summary><p>Each year rewards growth near a sustainable range, inflation near target, employment, market confidence and falling debt/GDP. Recession, inflation, financial stress and rising debt subtract points. Extreme packages can trigger an immediate hours-or-days confidence, tax or service crisis. These rules are transparent educational stress tests, not event forecasts.</p></details></section>`);
 $$('#outlookView [data-share]').forEach(b=>b.onclick=()=>shareResult(b.dataset.share,game,r));

}
