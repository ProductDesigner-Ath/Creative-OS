import React from 'react';

function recentActivity(events) {
  const today = new Date();
  const days = Array.from({length: 7}, (_, i) => {
    const day = new Date(today);
    day.setDate(today.getDate() - 6 + i);
    return {date: day, count: 0};
  });
  for (const event of events) {
    const date = new Date(event.at).toDateString();
    const day = days.find(item => item.date.toDateString() === date);
    if (day) day.count++;
  }
  return days;
}

export default function OverviewCards({data, go}) {
  const {leads, events} = data;
  const review = leads.filter(lead => lead.status === 'New').length;
  const due = leads.filter(lead => lead.emailStage === 'Follow-up due').length;
  const booked = leads.filter(lead => lead.status === 'Call booked').length;
  const days = recentActivity(events);
  const peak = Math.max(1, ...days.map(day => day.count));
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const counts = new Map();
  for (const lead of leads) {
    const market = lead.market || 'Unsorted';
    counts.set(market, (counts.get(market) || 0) + 1);
  }
  const markets = [...counts].sort((a,b) => b[1] - a[1]).slice(0,4);
  const points = days.map(({count}, i) => [i * 70, 94 - count * 86 / peak]);
  const path = points.map(([x,y],i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ');
  const dateLabel = date => date.toLocaleDateString(undefined,{month:'short', day:'numeric'});
  return <section className="overview-cards" aria-label="Workspace summary">
    <article className="overview-total">
      <span>Total leads</span>
      <strong>{leads.length.toLocaleString()}</strong>
      <button onClick={()=>go('leads')}>{review.toLocaleString()} to review <span aria-hidden="true">→</span></button>
    </article>
    <article className="overview-volume">
      <header>Top markets</header>
      <div className="overview-columns">
        {!markets.length && <small>Add leads to see your markets.</small>}
        {markets.map(([market,count]) => <div key={market} title={market+' · '+count}>
          <span>{count}</span>
          <i style={{height:Math.max(2, count / markets[0][1] * 58)+'%'}}/>
          <small>{market}</small>
        </div>)}
      </div>
    </article>
    <article className="overview-trend">
      <header><strong>{total}</strong> logged actions <small>{dateLabel(days[0].date)} – {dateLabel(days[6].date)}</small></header>
      <svg viewBox="0 0 420 100" preserveAspectRatio="none" role="img" aria-label={days.map(day=>dateLabel(day.date)+' '+day.count).join(', ')}>
        <defs><linearGradient id="activity-fill" x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".24"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
        {[8,36,65,94].map(y=><path key={y} d={'M0 '+y+' H420'} stroke="var(--divider)" strokeDasharray="3 4"/>)}
        <path d={path+' L420 100 H0 Z'} fill="url(#activity-fill)"/>
        <path d={path} fill="none" stroke="currentColor" strokeWidth="3" vectorEffect="non-scaling-stroke"/>
        {points.map(([x,y],i) => <circle key={x} cx={x} cy={y} r="5" fill="transparent" stroke="transparent" strokeWidth="12">
          <title>{dateLabel(days[i].date)} · {days[i].count} logged actions</title>
        </circle>)}
      </svg>
      {events.length >= 100 && <small>Based on the latest 100 entries</small>}
      <footer><button onClick={()=>go('emails')}>{due} follow-ups due ↗</button><button onClick={()=>go('meetings')}>{booked} calls booked ↗</button></footer>
    </article>
  </section>;
}
