// Reviewed public procurement notices. Do not put recipient addresses in campaign fields.
export const briefs=[
  {
    company:'CDCPDA',due:'2026-12-18', opportunity:'Seattle community website redesign',
    listing:'https://centraldistrictcpda.org/wp-content/uploads/2026/11/Vendor-form.pdf',
    deadline:'18 Dec 2026 · cutoff time unspecified', expires:'2026-12-19T08:00:00Z',
    contact:'Tatjana Schipper',
    notes:'Questions and single-PDF proposals go to info@cdcpda.org. Check local eligibility, community experience and capacity for May 2027 delivery. Confirm cutoff before submitting.'
  },
  {
    company:'Lund',due:'2027-01-04',exact:true,opportunity:'Website redesign, development, hosting and ongoing support',
    listing:'https://lundvt.org/wordpress/wp-content/uploads/2026/11/Lund-Website-Redesign-RFP.pdf',
    deadline:'4 Jan 2027 · 10 am Eastern',expires:'2027-01-04T15:00:00Z',
    contact:'Eric Bronson',
    notes:'Send one PDF to both Eric Bronson (IT, ericb@lundvt.org) and Yvonne Lockerby (operations, yvonnel@lundvt.org). Questions closed Dec 7. Review Dec 14 answers, hosting and support requirements before bidding.'
  },
  {company:'Housing Assistance Council',opportunity:'Accessible website redesign and CMS training',due:'2026-12-15',
    deadline:'15 Dec 2026 · cutoff unspecified',expires:'2026-12-16T05:00:00Z',
    contact:'LT Martin, Communications Specialist',listing:'https://ruralhome.org/wp-content/uploads/2026/11/HAC-2026-Website-Redesign-RFP.pdf',
    notes:'Email lt@ruralhome.org with subject “RFP Submission: Ruralhome.org Website Redesign”. Prepare accessibility examples, staff training, SEO and analytics plans. Confirm the cutoff and international eligibility.'},
  {company:'City of Westport',opportunity:'Two-year tourism marketing, social and website program',due:'2026-12-29',
    deadline:'29 Dec 2026 · 4 pm Pacific',exact:true,expires:'2026-12-30T00:00:00Z',
    contact:'Thomas Cappa, City Administrator',listing:'https://cms8.revize.com/revize/westportwa/Westport_Tourism_Marketing_RFP_2027-2029.pdf',
    notes:'Questions due 15 Dec at 4 pm Pacific. Email one PDF to ca@ci.westport.wa.us and confirm receipt. Contact only the administrator. Check addenda, tourism experience and capacity for two annual plans.'},
  {company:'The Friends of the Saint Paul Public Library',opportunity:'WordPress redesign, copywriting, hosting and support',due:'2027-01-18',
    deadline:'18 Jan 2027 · cutoff unspecified',expires:'2027-01-19T06:00:00Z',
    contact:'RFP inbox on original notice',listing:'https://thefriends.org/2026/11/16/request-for-proposals-website-redesign/',
    notes:'Questions due 11 Dec 2026. Use the electronic submission link on the notice and subject “Proposal: Website Redesign”. Confirm contact address, hosting capability and June launch plan.'}
]
export function currentBriefs(now=Date.now()){
  return briefs.filter(b=>Date.parse(b.expires)>now)
}
export function researchRecord(b){
  return {due:b.due,company:b.company,people:[b.contact],opportunity:b.opportunity,listing:b.listing,
    source:'Public RFP',notes:b.deadline+' · '+b.notes,nextAction:'Check eligibility and submission instructions. Proposal only.'}
}

export function countdown(b,now=Date.now()){
  const ms=Date.parse(b.expires)-now
  if(ms<=0)return {label:'Closed',level:'closed'}
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(now)
  const days=Math.round((Date.parse(b.due)-Date.parse(today))/86400000)
  if(b.exact && ms<86400000){
    const minutes=Math.ceil(ms/60000)
    return {label:minutes<60?minutes+' min left':Math.floor(minutes/60)+'h '+minutes%60+'m left',level:'urgent'}
  }
  return {label:days<0?'Confirm cutoff':days===0?'Due today':days===1?'Due tomorrow':days+' days left',
    level:days<=3?'urgent':days<=10?'soon':'normal'}
}
